//! Lens - High-performance local photo management application.
//! Tauri v2 backend with in-memory file catalog, file scanning, thumbnail generation, and file watching.

#[global_allocator]
static GLOBAL: mimalloc::MiMalloc = mimalloc::MiMalloc;

mod app_settings;
mod app_state;
mod exif_extractor;
mod file_scanner;
mod file_watcher;
mod formats;
mod models;
mod state;
mod thumbnail;

use std::sync::atomic::Ordering;
use std::sync::Arc;

use tauri::{AppHandle, Emitter, Manager};

use app_settings::AppSettings;
use app_state::{AppState, ThumbnailManager};
use file_watcher::watcher::WatcherEvent;
use models::file_entry::FileEntry;
use models::folder_node::FolderNode;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Tauri Commands: System
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/// Called by the frontend when it has finished loading.
#[tauri::command]
fn frontend_ready(app_handle: AppHandle) -> Result<(), String> {
    let state = app_handle.state::<AppState>();
    state.window_setup_complete.store(true, Ordering::SeqCst);
    log::info!("Frontend ready signal received.");
    Ok(())
}

/// Load application settings from disk.
#[tauri::command]
fn load_settings(app_handle: AppHandle) -> Result<AppSettings, String> {
    let state = app_handle.state::<AppState>();
    let data_dir = state
        .app_data_dir
        .lock()
        .map_err(|e| format!("Lock error: {}", e))?;
    let dir = data_dir
        .as_ref()
        .ok_or("App data dir not initialized")?
        .clone();
    Ok(AppSettings::load(&dir))
}

/// Save application settings to disk.
#[tauri::command]
fn save_settings(app_handle: AppHandle, settings: AppSettings) -> Result<(), String> {
    let state = app_handle.state::<AppState>();
    let data_dir = state
        .app_data_dir
        .lock()
        .map_err(|e| format!("Lock error: {}", e))?;
    let dir = data_dir
        .as_ref()
        .ok_or("App data dir not initialized")?
        .clone();
    settings.save(&dir)
}

/// Get the list of supported file extensions.
#[tauri::command]
fn get_supported_file_types() -> Vec<String> {
    formats::get_supported_extensions()
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Tauri Commands: Folder Operations
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/// Get the folder tree starting from a root path.
#[tauri::command]
fn get_folder_tree(
    _app_handle: AppHandle,
    root_path: Option<String>,
) -> Result<Vec<FolderNode>, String> {
    if let Some(path) = root_path.clone() {
        let children = scan_subdirectories(&path)?;
        Ok(children)
    } else {
        get_root_directories()
    }
}

/// Open a folder and return the list of image files in it.
/// Reads from in-memory folder state (filled by scan_folder).
#[tauri::command]
fn open_folder(
    app_handle: AppHandle,
    path: String,
    sort_by: Option<String>,
    sort_order: Option<String>,
    filter_file_type: Option<String>,
    search_query: Option<String>,
) -> Result<Vec<FileEntry>, String> {
    let state = app_handle.state::<AppState>();
    let folder_state = state
        .folder_state
        .lock()
        .map_err(|e| format!("Lock error: {}", e))?;

    let normalize = |p: &str| p.replace('\\', "/").trim_end_matches('/').to_string();
    let requested = normalize(&path);
    let current = folder_state
        .folder_path
        .as_ref()
        .map(|p| normalize(p))
        .unwrap_or_default();

    if requested != current {
        // Folder not scanned yet — return empty (frontend should call scan_folder first)
        return Ok(vec![]);
    }

    let entries: Vec<FileEntry> = folder_state.entries.clone();
    drop(folder_state);

    // Filter
    let filtered: Vec<FileEntry> = entries
        .into_iter()
        .filter(|e| {
            // File type filter
            if let Some(ref ft) = filter_file_type {
                if ft != "all" && &e.file_type != ft {
                    return false;
                }
            }
            // Search query (client-side)
            if let Some(ref q) = search_query {
                let q = q.to_lowercase();
                if !q.is_empty() {
                    let in_filename = e.filename.to_lowercase().contains(&q);
                    let in_camera = e
                        .camera_model
                        .as_ref()
                        .map(|c| c.to_lowercase().contains(&q))
                        .unwrap_or(false);
                    let in_lens = e
                        .lens_model
                        .as_ref()
                        .map(|l| l.to_lowercase().contains(&q))
                        .unwrap_or(false);
                    if !in_filename && !in_camera && !in_lens {
                        return false;
                    }
                }
            }
            true
        })
        .collect();

    // Sort
    let sort_key = sort_by.unwrap_or_else(|| "capture_time".to_string());
    let ascending = sort_order.as_deref() == Some("asc");

    let mut sorted = filtered;
    sorted.sort_by(|a, b| {
        let cmp = match sort_key.as_str() {
            "filename" => a.filename.to_lowercase().cmp(&b.filename.to_lowercase()),
            "file_size" => a.file_size.cmp(&b.file_size),
            "modified_time" => a.modified_time.cmp(&b.modified_time),
            _ => {
                // Default: capture_time (fallback to modified_time)
                let a_time = a.capture_time.as_deref().unwrap_or("");
                let b_time = b.capture_time.as_deref().unwrap_or("");
                let time_cmp = a_time.cmp(b_time);
                if time_cmp == std::cmp::Ordering::Equal {
                    a.modified_time.cmp(&b.modified_time)
                } else {
                    time_cmp
                }
            }
        };
        if ascending {
            cmp
        } else {
            cmp.reverse()
        }
    });

    Ok(sorted)
}

/// Create a new folder on the filesystem.
#[tauri::command]
fn create_folder(parent_path: String, name: String) -> Result<String, String> {
    let new_path = std::path::Path::new(&parent_path).join(&name);
    std::fs::create_dir(&new_path)
        .map_err(|e| format!("Failed to create folder: {}", e))?;
    Ok(new_path.to_string_lossy().to_string())
}

/// Rename a folder on the filesystem.
#[tauri::command]
fn rename_folder(path: String, new_name: String) -> Result<String, String> {
    let old = std::path::Path::new(&path);
    let parent = old.parent().ok_or("Cannot rename root directory")?;
    let new_path = parent.join(&new_name);
    std::fs::rename(&old, &new_path)
        .map_err(|e| format!("Failed to rename folder: {}", e))?;
    Ok(new_path.to_string_lossy().to_string())
}

/// Move a folder to a new location.
#[tauri::command]
fn move_folder(src_path: String, dest_path: String) -> Result<(), String> {
    std::fs::rename(&src_path, &dest_path)
        .map_err(|e| format!("Failed to move folder: {}", e))?;
    Ok(())
}

/// Delete a folder by moving to recycle bin.
#[tauri::command]
fn delete_folder(path: String) -> Result<(), String> {
    trash::delete(&path).map_err(|e| format!("Failed to delete folder: {}", e))?;
    Ok(())
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Tauri Commands: File Operations
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/// Rename a single file on the filesystem and update in-memory state.
#[tauri::command]
fn rename_file(
    app_handle: AppHandle,
    old_path: String,
    new_name: String,
) -> Result<String, String> {
    let old = std::path::Path::new(&old_path);
    let parent = old.parent().ok_or("Cannot rename root file")?;
    let new_path = parent.join(&new_name);
    let new_path_str = new_path.to_string_lossy().to_string();

    std::fs::rename(&old_path, &new_path_str)
        .map_err(|e| format!("Failed to rename file: {}", e))?;

    // Update in-memory state
    let state = app_handle.state::<AppState>();
    if let Ok(mut folder_state) = state.folder_state.lock() {
        let ext = new_path
            .extension()
            .and_then(|e| e.to_str())
            .unwrap_or("")
            .to_lowercase();
        let normalized_new = new_path_str.replace('\\', "/");
        let normalized_old = old_path.replace('\\', "/");

        folder_state.update_entry_path(&normalized_old, &normalized_new, &new_name, &ext);
    }

    let _ = app_handle.emit(
        "files-changed",
        serde_json::json!({ "paths": [&old_path] }),
    );

    Ok(new_path_str)
}

/// Delete files by moving to the system recycle bin.
/// Returns counts of successful and failed deletions.
#[tauri::command]
fn delete_files(
    app_handle: AppHandle,
    paths: Vec<String>,
) -> Result<serde_json::Value, String> {
    let state = app_handle.state::<AppState>();
    let mut success = 0usize;
    let mut failed = Vec::new();

    for path in &paths {
        match trash::delete(std::path::Path::new(path)) {
            Ok(_) => {
                success += 1;
            }
            Err(e) => {
                failed.push(serde_json::json!({"path": path, "error": e.to_string()}));
            }
        }
    }

    // Remove successfully deleted files from in-memory state
    if success > 0 {
        let succeeded: Vec<String> = paths
            .iter()
            .filter(|p| !failed.iter().any(|f| f["path"].as_str() == Some(p.as_str())))
            .cloned()
            .collect();

        if let Ok(mut folder_state) = state.folder_state.lock() {
            folder_state.remove_by_paths(&succeeded);
        }
    }

    if success > 0 || !failed.is_empty() {
        let _ = app_handle.emit(
            "files-changed",
            serde_json::json!({ "paths": &paths }),
        );
    }

    Ok(serde_json::json!({
        "success": success,
        "failed": failed
    }))
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Tauri Commands: Thumbnails
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/// Get a thumbnail for a file. Returns base64-encoded WebP data.
#[tauri::command]
fn get_thumbnail(app_handle: AppHandle, path: String) -> Result<Option<String>, String> {
    let state = app_handle.state::<AppState>();

    // Check memory cache first
    if let Ok(mut cache) = state.thumbnail_memory_cache.lock() {
        if let Some(data) = cache.get(&path) {
            let b64 = base64_data_uri(data);
            return Ok(Some(b64));
        }
    }

    // Check disk cache
    let cache_dir = state
        .app_cache_dir
        .lock()
        .map_err(|e| format!("Lock error: {}", e))?
        .clone()
        .ok_or("Cache dir not initialized")?;

    let hash = compute_thumbnail_hash(&path);
    let disk_path = cache_dir.join("thumbnails").join(format!("{}.webp", hash));
    if disk_path.exists() {
        if let Ok(data) = std::fs::read(&disk_path) {
            let b64 = base64_data_uri(&data);
            if let Ok(mut cache) = state.thumbnail_memory_cache.lock() {
                cache.put(path.clone(), data);
            }
            return Ok(Some(b64));
        }
    }

    // Queue generation
    queue_thumbnail(&state.thumbnail_manager, &path);
    Ok(None)
}

/// Preload a batch of thumbnails in the background.
#[tauri::command]
fn preload_thumbnails(app_handle: AppHandle, paths: Vec<String>) -> Result<(), String> {
    let state = app_handle.state::<AppState>();
    reset_thumbnail_token(&app_handle);

    for path in paths {
        if let Ok(cache) = state.thumbnail_memory_cache.lock() {
            if cache.contains(&path) {
                continue;
            }
        }
        queue_thumbnail(&state.thumbnail_manager, &path);
    }

    Ok(())
}

/// Cancel all pending thumbnail generation.
#[tauri::command]
fn cancel_thumbnail_generation(app_handle: AppHandle) -> Result<(), String> {
    let state = app_handle.state::<AppState>();
    state.thumbnail_cancellation_token.store(true, Ordering::SeqCst);

    if let Ok(mut queue) = state.thumbnail_manager.queue.lock() {
        queue.clear();
    }
    if let Ok(mut progress) = state.thumbnail_manager.progress.lock() {
        *progress = (0, 0);
    }
    state.thumbnail_manager.condvar.notify_all();
    Ok(())
}

/// Reset the thumbnail cancellation token.
fn reset_thumbnail_token(app_handle: &AppHandle) {
    let state = app_handle.state::<AppState>();
    state.thumbnail_cancellation_token.store(false, Ordering::SeqCst);
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Tauri Commands: File Scanner
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/// Scan a folder and index all supported image files.
/// Emits `scan-progress` events during the scan.
/// Stores results in in-memory folder state.
#[tauri::command]
fn scan_folder(app_handle: AppHandle, path: String) -> Result<usize, String> {
    let state = app_handle.state::<AppState>();
    let app_handle_clone = app_handle.clone();

    let normalized_path = path.replace('\\', "/");
    let path_clone = normalized_path.clone();

    // Reset cancellation token
    state.scan_cancellation_token.store(false, Ordering::SeqCst);

    // Perform scan (scanner emits progress events internally)
    let mut entries = file_scanner::scanner::scan_directory(
        &path,
        &state.scan_cancellation_token,
        &app_handle,
    )?;

    // Run pairing in memory
    let paired = file_scanner::pairing::pair_raw_jpeg_in_memory(&mut entries);
    log::info!("RAW+JPEG pairs formed: {}", paired);

    let count = entries.len();

    // Store in folder state
    {
        let mut folder_state = state
            .folder_state
            .lock()
            .map_err(|e| format!("Lock error: {}", e))?;
        folder_state.set_entries(path_clone.clone(), entries);
    }

    // Emit completion
    let _ = app_handle_clone.emit("scan-complete", serde_json::json!({
        "path": path_clone.clone(),
        "count": count
    }));

    // Notify UI to refresh
    let _ = app_handle_clone.emit("files-changed", serde_json::json!({
        "folder": path_clone
    }));

    Ok(count)
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Helper Functions
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/// Compute a deterministic thumbnail hash from file path + mtime.
fn compute_thumbnail_hash(path: &str) -> String {
    let mtime = std::fs::metadata(path)
        .ok()
        .and_then(|m| m.modified().ok())
        .map(|t| {
            t.duration_since(std::time::UNIX_EPOCH)
                .unwrap_or_default()
                .as_secs()
        })
        .unwrap_or(0);
    let hash_input = format!("{}:{}:512", path, mtime);
    blake3::hash(hash_input.as_bytes()).to_hex().to_string()
}

/// Queue a path for thumbnail generation.
fn queue_thumbnail(manager: &Arc<ThumbnailManager>, path: &str) {
    if let Ok(mut queue) = manager.queue.lock() {
        queue.push_back(path.to_string());
    }
    manager.condvar.notify_one();
}

/// Base64 encode bytes to a data URI string.
fn base64_data_uri(data: &[u8]) -> String {
    use base64::Engine;
    let b64 = base64::engine::general_purpose::STANDARD.encode(data);
    format!("data:image/webp;base64,{}", b64)
}

/// Scan immediate subdirectories of a path.
fn scan_subdirectories(path: &str) -> Result<Vec<FolderNode>, String> {
    let read_dir =
        std::fs::read_dir(path).map_err(|e| format!("Cannot read directory '{}': {}", path, e))?;

    let mut children = Vec::new();
    for entry in read_dir {
        let entry = entry.map_err(|e| format!("Entry error: {}", e))?;
        let entry_path = entry.path();

        if entry_path.is_dir() {
            if let Some(name) = entry_path.file_name().and_then(|n| n.to_str()) {
                if name.starts_with('.') || name.starts_with('$') {
                    continue;
                }

                let has_images = has_image_files(&entry_path);
                children.push(FolderNode {
                    name: name.to_string(),
                    path: entry_path.to_string_lossy().to_string(),
                    children: vec![],
                    image_count: None,
                    is_expanded: false,
                    is_pinned: false,
                    is_scanned: has_images,
                });
            }
        }
    }

    children.sort_by(|a, b| {
        b.is_scanned
            .cmp(&a.is_scanned)
            .then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase()))
    });

    Ok(children)
}

/// Quick check if a directory contains any supported image files.
fn has_image_files(dir: &std::path::Path) -> bool {
    if let Ok(entries) = std::fs::read_dir(dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_file() && formats::is_supported_image_file(&path) {
                return true;
            }
        }
    }
    false
}

/// Get root directories (drives on Windows, root on Unix).
fn get_root_directories() -> Result<Vec<FolderNode>, String> {
    let mut roots = Vec::new();

    #[cfg(target_os = "windows")]
    {
        for drive_letter in b'A'..=b'Z' {
            let drive = format!("{}:\\", drive_letter as char);
            let path = std::path::Path::new(&drive);
            if path.exists() {
                roots.push(FolderNode {
                    name: format!("Local Disk ({}:)", drive_letter as char),
                    path: drive,
                    children: vec![],
                    image_count: None,
                    is_expanded: false,
                    is_pinned: false,
                    is_scanned: true,
                });
            }
        }
    }

    #[cfg(not(target_os = "windows"))]
    {
        let root = std::path::Path::new("/");
        if root.exists() {
            roots.push(FolderNode {
                name: "/".to_string(),
                path: "/".to_string(),
                children: vec![],
                image_count: None,
                is_expanded: false,
                is_pinned: false,
                is_scanned: true,
            });
        }

        if let Ok(home) = std::env::var("HOME") {
            roots.push(FolderNode {
                name: "Home".to_string(),
                path: home,
                children: vec![],
                image_count: None,
                is_expanded: false,
                is_pinned: false,
                is_scanned: true,
            });
        }
    }

    Ok(roots)
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Application Entry Point
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    std::panic::set_hook(Box::new(|info| {
        let backtrace = std::backtrace::Backtrace::force_capture();
        log::error!("PANIC: {}\n{:?}", info, backtrace);
        eprintln!("PANIC: {}\n{:?}", info, backtrace);
    }));

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_os::init())
        .manage(AppState::new())
        .setup(|app| {
            let app_handle = app.handle().clone();
            let state = app.state::<AppState>();

            // Initialize app directories
            let app_data_dir = app
                .path()
                .app_data_dir()
                .expect("Failed to get app data dir");
            let app_cache_dir = app
                .path()
                .app_cache_dir()
                .expect("Failed to get app cache dir");
            let app_log_dir = app
                .path()
                .app_log_dir()
                .expect("Failed to get app log dir");

            // Setup logging
            let log_file = app_log_dir.join("lens.log");
            let _ = std::fs::create_dir_all(&app_log_dir);
            fern::Dispatch::new()
                .format(|out, message, record| {
                    out.finish(format_args!(
                        "{} [{} {}] {}",
                        chrono::Local::now().format("%Y-%m-%d %H:%M:%S"),
                        record.level(),
                        record.target(),
                        message
                    ))
                })
                .level(log::LevelFilter::Info)
                .chain(std::io::stdout())
                .chain(fern::log_file(&log_file).unwrap_or_else(|e| {
                    panic!("Cannot open log file {:?}: {}", log_file, e)
                }))
                .apply()
                .ok();

            *state.app_data_dir.lock().unwrap() = Some(app_data_dir.clone());
            *state.app_cache_dir.lock().unwrap() = Some(app_cache_dir.clone());

            // Load settings
            let settings = AppSettings::load(&app_data_dir);

            // Set LRU cache size from settings
            if let Ok(mut cache) = state.thumbnail_memory_cache.lock() {
                let size = settings.image_cache_size.clamp(50, 1000);
                cache.resize(std::num::NonZeroUsize::new(size).unwrap());
            }

            // Start thumbnail workers
            let num_threads = settings.thumbnail_worker_threads.clamp(1, 16);
            start_thumbnail_workers(&app_handle, num_threads);

            // Start file watcher
            start_file_watcher(&app_handle);

            log::info!("Lens backend initialized successfully (in-memory mode).");
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            // System
            frontend_ready,
            load_settings,
            save_settings,
            get_supported_file_types,
            // Folder operations
            get_folder_tree,
            open_folder,
            create_folder,
            rename_folder,
            move_folder,
            delete_folder,
            // File operations
            rename_file,
            delete_files,
            // Thumbnails
            get_thumbnail,
            preload_thumbnails,
            cancel_thumbnail_generation,
            // Scanner
            scan_folder,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Worker Threads
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/// Start the thumbnail generation worker threads.
fn start_thumbnail_workers(app_handle: &AppHandle, num_threads: usize) {
    let state = app_handle.state::<AppState>();
    let manager = state.thumbnail_manager.clone();
    let cancellation_token = state.thumbnail_cancellation_token.clone();

    let mut handles = Vec::new();

    for _ in 0..num_threads {
        let manager = manager.clone();
        let token = cancellation_token.clone();
        let app = app_handle.clone();

        let handle = std::thread::spawn(move || {
            thumbnail_worker_loop(manager, token, app);
        });

        handles.push(handle);
    }

    *state.thumbnail_worker_handles.lock().unwrap() = Some(handles);
    log::info!("Started {} thumbnail worker threads", num_threads);
}

/// Individual thumbnail worker loop.
fn thumbnail_worker_loop(
    manager: Arc<ThumbnailManager>,
    cancellation_token: Arc<std::sync::atomic::AtomicBool>,
    app_handle: AppHandle,
) {
    loop {
        if cancellation_token.load(Ordering::SeqCst) {
            break;
        }

        let path = {
            let mut queue = manager.queue.lock().unwrap();
            loop {
                if let Some(path) = queue.pop_back() {
                    let processing = manager.processing_now.lock().unwrap();
                    if !processing.contains(&path) {
                        break Some(path);
                    }
                    continue;
                }
                queue = manager.condvar.wait(queue).unwrap();
                if cancellation_token.load(Ordering::SeqCst) {
                    return;
                }
            }
        };

        let path = match path {
            Some(p) => p,
            None => continue,
        };

        {
            let mut processing = manager.processing_now.lock().unwrap();
            processing.insert(path.clone());
        }

        match generate_thumbnail_internal(&app_handle, &path) {
            Ok(data) => {
                if let Ok(mut progress) = manager.progress.lock() {
                    progress.0 += 1;
                }
                let _ = app_handle.emit(
                    "thumbnail-generated",
                    serde_json::json!({
                        "path": &path,
                        "data": base64_data_uri(&data),
                    }),
                );
            }
            Err(e) => {
                log::warn!("Thumbnail generation failed for {}: {}", path, e);
            }
        }

        {
            let mut processing = manager.processing_now.lock().unwrap();
            processing.remove(&path);
        }
    }
}

/// Generate a thumbnail for a single file.
fn generate_thumbnail_internal(app_handle: &AppHandle, path: &str) -> Result<Vec<u8>, String> {
    use image::GenericImageView;

    let img =
        image::open(path).map_err(|e| format!("Failed to open image {}: {}", path, e))?;

    let (w, h) = img.dimensions();
    let state = app_handle.state::<AppState>();
    let max_dim = state
        .app_data_dir
        .lock()
        .ok()
        .and_then(|d| d.clone())
        .map(|dir| AppSettings::load(&dir).thumbnail_resolution)
        .unwrap_or(512);
    let (nw, nh) = if w > h {
        (max_dim, (h as f64 * max_dim as f64 / w as f64) as u32)
    } else {
        ((w as f64 * max_dim as f64 / h as f64) as u32, max_dim)
    };

    let resized = img.resize_exact(nw, nh, image::imageops::FilterType::Lanczos3);
    let rgba = resized.to_rgba8();

    let encoder = webp::Encoder::from_rgba(&rgba, nw, nh);
    let webp_data = encoder.encode(80.0);

    // Cache to disk (hash is deterministic from path + mtime)
    let state = app_handle.state::<AppState>();
    if let Ok(cache_dir) = state.app_cache_dir.lock() {
        if let Some(ref dir) = *cache_dir {
            let thumb_dir = dir.join("thumbnails");
            std::fs::create_dir_all(&thumb_dir).ok();

            let hash = compute_thumbnail_hash(path);
            let disk_path = thumb_dir.join(format!("{}.webp", hash));
            std::fs::write(&disk_path, &*webp_data).ok();
        }
    }

    // Update memory cache
    if let Ok(mut cache) = state.thumbnail_memory_cache.lock() {
        cache.put(path.to_string(), webp_data.to_vec());
    }

    Ok(webp_data.to_vec())
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// File Watcher
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/// Start the file system watcher that monitors for external changes.
fn start_file_watcher(app_handle: &AppHandle) {
    use std::collections::HashMap;
    use std::time::Instant;

    let app_handle = app_handle.clone();
    let state = app_handle.state::<AppState>();

    let (tx, rx) = std::sync::mpsc::channel::<WatcherEvent>();
    *state.watcher_events_tx.lock().unwrap() = Some(tx);

    std::thread::spawn(move || {
        let mut pending: HashMap<String, Vec<String>> = HashMap::new();
        let mut last_flush = Instant::now();
        let debounce_ms = 200;

        loop {
            match rx.recv_timeout(std::time::Duration::from_millis(500)) {
                Ok(event) => {
                    let path = match &event {
                        WatcherEvent::FileCreated(p)
                        | WatcherEvent::FileModified(p)
                        | WatcherEvent::FileRemoved(p) => p.to_string_lossy().to_string(),
                        WatcherEvent::FolderCreated(p)
                        | WatcherEvent::FolderRemoved(p) => p.to_string_lossy().to_string(),
                    };

                    if matches!(
                        &event,
                        WatcherEvent::FileCreated(_)
                            | WatcherEvent::FileModified(_)
                            | WatcherEvent::FileRemoved(_)
                    ) && !formats::is_supported_image_file(std::path::Path::new(&path))
                    {
                        continue;
                    }

                    let event_type = match &event {
                        WatcherEvent::FileCreated(_) => "created",
                        WatcherEvent::FileModified(_) => "modified",
                        WatcherEvent::FileRemoved(_) => "removed",
                        WatcherEvent::FolderCreated(_) => "folder_created",
                        WatcherEvent::FolderRemoved(_) => "folder_removed",
                    };

                    pending
                        .entry(path)
                        .or_default()
                        .push(event_type.to_string());

                    let now = Instant::now();
                    let elapsed = now.duration_since(last_flush).as_millis() as u64;

                    if elapsed >= debounce_ms {
                        emit_file_changes(&app_handle, &pending);
                        pending.clear();
                        last_flush = now;
                    }
                }
                Err(std::sync::mpsc::RecvTimeoutError::Timeout) => {
                    if !pending.is_empty() {
                        let now = Instant::now();
                        let elapsed = now.duration_since(last_flush).as_millis() as u64;
                        if elapsed >= debounce_ms {
                            emit_file_changes(&app_handle, &pending);
                            pending.clear();
                            last_flush = now;
                        }
                    }
                }
                Err(std::sync::mpsc::RecvTimeoutError::Disconnected) => {
                    log::info!("File watcher channel disconnected, shutting down.");
                    break;
                }
            }
        }
    });

    log::info!("File watcher worker started");
}

/// Emit file change events to the frontend.
fn emit_file_changes(
    app_handle: &AppHandle,
    pending: &std::collections::HashMap<String, Vec<String>>,
) {
    if pending.is_empty() {
        return;
    }

    let paths: Vec<&str> = pending.keys().map(|s| s.as_str()).collect();
    log::info!("File changes detected: {} paths", paths.len());

    let _ = app_handle.emit(
        "files-changed",
        serde_json::json!({
            "paths": paths,
        }),
    );
}
