//! Lens - High-performance local photo management application.
//! Tauri v2 backend with SQLite, file scanning, thumbnail generation, and file watching.

#[global_allocator]
static GLOBAL: mimalloc::MiMalloc = mimalloc::MiMalloc;

mod app_settings;
mod app_state;
mod db;
mod exif_extractor;
mod file_scanner;
mod file_watcher;
mod formats;
mod models;
mod query_engine;
mod thumbnail;

use std::sync::atomic::Ordering;
use std::sync::Arc;

use tauri::{AppHandle, Emitter, Manager};

use app_settings::AppSettings;
use app_state::{AppState, ThumbnailManager};
use file_watcher::watcher::WatcherEvent;
use db::connection::{create_pool, with_db, DbPool};
use db::repositories::file_repo::FileRepository;
use db::schema;
use models::file_entry::FileEntry;
use models::file_metadata::FileMetadata;
use models::folder_node::FolderNode;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Tauri Commands: System
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/// Called by the frontend when it has finished loading.
/// Triggers backend initialization that depends on the frontend being ready.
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
/// If root_path is None, returns all system drives/root directories.
#[tauri::command]
fn get_folder_tree(
    _app_handle: AppHandle,
    root_path: Option<String>,
) -> Result<Vec<FolderNode>, String> {
    if let Some(path) = root_path.clone() {
        // Return subdirectories of the given path
        let children = scan_subdirectories(&path)?;
        Ok(children)
    } else {
        // Return root-level: either all drives (Windows) or root directory
        get_root_directories()
    }
}

/// Open a folder and return the list of image files in it.
#[tauri::command]
fn open_folder(
    app_handle: AppHandle,
    path: String,
    sort_by: Option<String>,
    sort_order: Option<String>,
    filter_pick: Option<i32>,
    filter_rating_min: Option<i32>,
    filter_file_type: Option<String>,
    search_query: Option<String>,
) -> Result<Vec<FileEntry>, String> {
    let state = app_handle.state::<AppState>();
    let pool = get_pool(&state)?;

    with_db(&pool, |conn| {
        FileRepository::list_in_folder(
            conn,
            &path,
            &sort_by.unwrap_or_else(|| "capture_time".to_string()),
            &sort_order.unwrap_or_else(|| "desc".to_string()),
            filter_pick,
            filter_rating_min,
            filter_file_type.as_deref(),
            search_query.as_deref(),
        )
    })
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
    let parent = old
        .parent()
        .ok_or("Cannot rename root directory")?;
    let new_path = parent.join(&new_name);
    std::fs::rename(&old, &new_path)
        .map_err(|e| format!("Failed to rename folder: {}", e))?;
    Ok(new_path.to_string_lossy().to_string())
}

/// Move a folder to a new location.
#[tauri::command]
fn move_folder(src_path: String, dest_path: String) -> Result<(), String> {
    // For now, simple rename (same volume). Cross-volume move requires copy+delete.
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

/// Set pick status for one or more files. P=1, X=2, U=0.
#[tauri::command]
fn set_pick_status(
    app_handle: AppHandle,
    paths: Vec<String>,
    status: i32,
) -> Result<(), String> {
    let state = app_handle.state::<AppState>();
    let pool = get_pool(&state)?;

    with_db(&pool, |conn| {
        // Resolve paths to file IDs
        let mut file_ids = Vec::new();
        for path in &paths {
            if let Some(entry) = FileRepository::find_by_path(conn, path)? {
                file_ids.push(entry.id);
                // Also pair if exists
                if let Some(ref pair_path) = entry.raw_pair_path {
                    if let Some(pair) = FileRepository::find_by_path(conn, pair_path)? {
                        file_ids.push(pair.id);
                    }
                }
            }
        }
        FileRepository::set_pick_status_bulk(conn, &file_ids, status)
    })
}

/// Set rating for one or more files (0-10).
#[tauri::command]
fn set_rating(app_handle: AppHandle, paths: Vec<String>, rating: i32) -> Result<(), String> {
    let state = app_handle.state::<AppState>();
    let pool = get_pool(&state)?;
    let rating = rating.clamp(0, 10);

    with_db(&pool, |conn| {
        for path in &paths {
            if let Some(entry) = FileRepository::find_by_path(conn, path)? {
                let mut meta = FileRepository::get_metadata(conn, entry.id)?
                    .unwrap_or_else(|| FileMetadata {
                        file_id: entry.id,
                        ..Default::default()
                    });
                meta.rating = rating;
                FileRepository::upsert_metadata(conn, entry.id, &meta)?;
            }
        }
        Ok(())
    })
}

/// Set color label for one or more files (0-5).
#[tauri::command]
fn set_color_label(app_handle: AppHandle, paths: Vec<String>, label: i32) -> Result<(), String> {
    let state = app_handle.state::<AppState>();
    let pool = get_pool(&state)?;
    let label = label.clamp(0, 5);

    with_db(&pool, |conn| {
        for path in &paths {
            if let Some(entry) = FileRepository::find_by_path(conn, path)? {
                let mut meta = FileRepository::get_metadata(conn, entry.id)?
                    .unwrap_or_else(|| FileMetadata {
                        file_id: entry.id,
                        ..Default::default()
                    });
                meta.color_label = label;
                FileRepository::upsert_metadata(conn, entry.id, &meta)?;
            }
        }
        Ok(())
    })
}

/// Delete files by moving to the system recycle bin.
/// Returns counts of successful and failed deletions.
#[tauri::command]
fn delete_files(
    app_handle: AppHandle,
    paths: Vec<String>,
) -> Result<serde_json::Value, String> {
    let state = app_handle.state::<AppState>();
    let pool = get_pool(&state)?;

    let mut success = 0usize;
    let mut failed = Vec::new();

    with_db(&pool, |conn| {
        // Start transaction for atomicity
        conn.execute("BEGIN IMMEDIATE", [])
            .map_err(|e| format!("Transaction start failed: {}", e))?;

        for path in &paths {
            // Move to recycle bin
            match trash::delete(std::path::Path::new(path)) {
                Ok(_) => {
                    // Remove from database
                    if let Err(e) = FileRepository::delete_by_paths(conn, &[path.clone()]) {
                        failed.push(serde_json::json!({"path": path, "error": e}));
                    } else {
                        success += 1;
                    }
                }
                Err(e) => {
                    failed.push(serde_json::json!({"path": path, "error": e.to_string()}));
                }
            }
        }

        if failed.is_empty() {
            conn.execute("COMMIT", []).map_err(|e| format!("Commit failed: {}", e))?;
        } else {
            // If some failed, we still commit the successful ones (files are already in trash)
            conn.execute("COMMIT", []).map_err(|e| format!("Commit failed: {}", e))?;
        }

        Ok(serde_json::json!({
            "success": success,
            "failed": failed
        }))
    })
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Tauri Commands: Thumbnails
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/// Get a thumbnail for a file. Returns base64-encoded WebP data.
/// Checks: memory cache → disk cache → generates new thumbnail.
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

    if let Some(hash) = get_thumbnail_hash(&app_handle, &path)? {
        let disk_path = cache_dir.join("thumbnails").join(format!("{}.webp", hash));
        if disk_path.exists() {
            if let Ok(data) = std::fs::read(&disk_path) {
                let b64 = base64_data_uri(&data);
                // Update memory cache
                if let Ok(mut cache) = state.thumbnail_memory_cache.lock() {
                    cache.put(path.clone(), data);
                }
                return Ok(Some(b64));
            }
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

    // Reset token if previously cancelled
    reset_thumbnail_token(&app_handle);

    for path in paths {
        // Skip if already in memory cache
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

    // Clear the queue and progress
    if let Ok(mut queue) = state.thumbnail_manager.queue.lock() {
        queue.clear();
    }
    if let Ok(mut progress) = state.thumbnail_manager.progress.lock() {
        *progress = (0, 0);
    }

    // Wake workers so they notice the cancellation
    state.thumbnail_manager.condvar.notify_all();

    // NOTE: token stays true — workers check it on wakeup and exit.
    // A new preload_thumbnails call will reset it.
    Ok(())
}

/// Reset the thumbnail cancellation token (called before new work).
fn reset_thumbnail_token(app_handle: &AppHandle) {
    let state = app_handle.state::<AppState>();
    state.thumbnail_cancellation_token.store(false, Ordering::SeqCst);
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Tauri Commands: Search & Smart Collections
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/// Full-text search using FTS5.
#[tauri::command]
fn search(app_handle: AppHandle, query: String) -> Result<Vec<FileEntry>, String> {
    let state = app_handle.state::<AppState>();
    let pool = get_pool(&state)?;

    with_db(&pool, |conn| {
        let results = FileRepository::search_fts(conn, &query, 200)?;
        Ok(results.into_iter().map(|(entry, _)| entry).collect())
    })
}

/// Get all smart collections.
#[tauri::command]
fn get_smart_collections(_app_handle: AppHandle) -> Result<Vec<models::smart_collection::SmartCollection>, String> {
    // Stub: return empty for MVP
    Ok(vec![])
}

/// Save a smart collection.
#[tauri::command]
fn save_smart_collection(
    _app_handle: AppHandle,
    collection: models::smart_collection::SmartCollection,
) -> Result<(), String> {
    // Stub for MVP
    log::info!("Save smart collection: {}", collection.name);
    Ok(())
}

/// Get all known keywords.
#[tauri::command]
fn get_all_keywords(_app_handle: AppHandle) -> Result<Vec<models::keyword::Keyword>, String> {
    // Stub: return empty for MVP
    Ok(vec![])
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Tauri Commands: File Scanner
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/// Scan a folder and index all supported image files.
/// Emits `scan-progress` events during the scan.
#[tauri::command]
fn scan_folder(app_handle: AppHandle, path: String) -> Result<usize, String> {
    let state = app_handle.state::<AppState>();
    let pool = get_pool(&state)?;
    let app_handle_clone = app_handle.clone();

    // Normalize path to use forward slashes (cross-platform consistency)
    let normalized_path = path.replace('\\', "/");
    let path_clone = normalized_path.clone();

    // Reset cancellation token
    state.scan_cancellation_token.store(false, Ordering::SeqCst);

    // Perform scan synchronously (scanner emits progress events)
    let count = file_scanner::scanner::scan_directory(
        &path, // scanner uses OS-native path for filesystem ops
        &pool,
        &state.scan_cancellation_token,
        &app_handle,
    )?;

    // Run pairing after scan (uses OS path for filesystem, normalizes internally for DB)
    file_scanner::pairing::pair_raw_jpeg_in_directory(&pool, &path)?;

    // Emit completion
    let _ = app_handle_clone.emit("scan-complete", serde_json::json!({
        "path": path_clone,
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

/// Get the database pool from app state.
fn get_pool(state: &AppState) -> Result<DbPool, String> {
    let guard = state.db_pool.lock().map_err(|e| format!("Lock: {}", e))?;
    guard
        .as_ref()
        .cloned()
        .ok_or_else(|| "Database not initialized".to_string())
}

/// Get thumbnail hash for a file from the database.
fn get_thumbnail_hash(app_handle: &AppHandle, path: &str) -> Result<Option<String>, String> {
    let state = app_handle.state::<AppState>();
    let pool = get_pool(&state)?;

    with_db(&pool, |conn| {
        if let Some(entry) = FileRepository::find_by_path(conn, path)? {
            Ok(entry.thumbnail_hash)
        } else {
            Ok(None)
        }
    })
}

/// Queue a path for thumbnail generation.
fn queue_thumbnail(manager: &Arc<ThumbnailManager>, path: &str) {
    if let Ok(mut queue) = manager.queue.lock() {
        queue.push_back(path.to_string());
    }
    manager.condvar.notify_one();
}

/// Base64 encode bytes to a data URI string (data:image/webp;base64,...).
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
            // Skip hidden directories
            if let Some(name) = entry_path.file_name().and_then(|n| n.to_str()) {
                if name.starts_with('.') || name.starts_with('$') {
                    continue;
                }

                let has_images = has_image_files(&entry_path);
                children.push(FolderNode {
                    name: name.to_string(),
                    path: entry_path.to_string_lossy().to_string(),
                    children: vec![],
                    image_count: None, // Lazy-loaded
                    is_expanded: false,
                    is_pinned: false,
                    is_scanned: has_images,
                });
            }
        }
    }

    // Sort: folders with images first, then alphabetical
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
        // List all available drives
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

        // Add home directory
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
    // Panic hook for crash logging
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

            // Setup logging with file + stdout + timestamps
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
                .chain(fern::log_file(&log_file).unwrap_or_else(|e| panic!("Cannot open log file {:?}: {}", log_file, e)))
                .apply()
                .ok();

            log::info!("App data dir: {:?}", app_data_dir);
            log::info!("App cache dir: {:?}", app_cache_dir);

            *state.app_data_dir.lock().unwrap() = Some(app_data_dir.clone());
            *state.app_cache_dir.lock().unwrap() = Some(app_cache_dir.clone());

            // Load settings to get configurable values
            let settings = AppSettings::load(&app_data_dir);

            // Initialize database
            let db_path = app_data_dir.join("lens.db");
            log::info!("Database path: {:?}", db_path);
            let pool = create_pool(&db_path)
                .map_err(|e| format!("Failed to create database pool: {}", e))?;

            // Run migrations
            with_db(&pool, |conn| schema::run_migrations(conn))?;

            // Set LRU cache size from settings
            if let Ok(mut cache) = state.thumbnail_memory_cache.lock() {
                let size = settings.image_cache_size.clamp(50, 1000);
                cache.resize(std::num::NonZeroUsize::new(size).unwrap());
            }

            *state.db_pool.lock().unwrap() = Some(pool);

            // Start thumbnail workers using configurable thread count
            let num_threads = settings.thumbnail_worker_threads.clamp(1, 16);
            start_thumbnail_workers(&app_handle, num_threads);

            // Start file watcher
            start_file_watcher(&app_handle);

            log::info!("Lens backend initialized successfully.");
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
            set_pick_status,
            set_rating,
            set_color_label,
            delete_files,
            // Thumbnails
            get_thumbnail,
            preload_thumbnails,
            cancel_thumbnail_generation,
            // Search
            search,
            get_smart_collections,
            save_smart_collection,
            get_all_keywords,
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
/// Pattern adapted from RapidRAW's `start_thumbnail_workers` (`file_management.rs:1435`).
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
        // Check cancellation
        if cancellation_token.load(Ordering::SeqCst) {
            break;
        }

        // Wait for work — blocking condvar pattern (matches RapidRAW)
        let path = {
            let mut queue = manager.queue.lock().unwrap();
            loop {
                if let Some(path) = queue.pop_back() {
                    let processing = manager.processing_now.lock().unwrap();
                    if !processing.contains(&path) {
                        break Some(path);
                    }
                    // Already being processed, continue searching
                    continue;
                }
                // Block until notified (no timeout polling)
                queue = manager.condvar.wait(queue).unwrap();
                // After wakeup, check cancellation
                if cancellation_token.load(Ordering::SeqCst) {
                    return;
                }
            }
        };

        let path = match path {
            Some(p) => p,
            None => continue,
        };

        // Mark as processing
        {
            let mut processing = manager.processing_now.lock().unwrap();
            processing.insert(path.clone());
        }

        // Generate thumbnail (placeholder for now — Phase 4 will implement)
        match generate_thumbnail_internal(&app_handle, &path) {
            Ok(data) => {
                // Update progress
                if let Ok(mut progress) = manager.progress.lock() {
                    progress.0 += 1;
                }

                // Emit event to frontend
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

        // Remove from processing
        {
            let mut processing = manager.processing_now.lock().unwrap();
            processing.remove(&path);
        }
    }
}

/// Generate a thumbnail for a single file.
/// Uses settings for resolution, encodes as WebP, caches to disk.
fn generate_thumbnail_internal(app_handle: &AppHandle, path: &str) -> Result<Vec<u8>, String> {
    use image::GenericImageView;

    let img = image::open(path)
        .map_err(|e| format!("Failed to open image {}: {}", path, e))?;

    let (w, h) = img.dimensions();
    // Use settings resolution (read from AppState which was loaded during setup)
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

    // Encode as WebP
    let encoder = webp::Encoder::from_rgba(&rgba, nw, nh);
    let webp_data = encoder.encode(80.0);

    // Cache to disk
    let state = app_handle.state::<AppState>();
    if let Ok(cache_dir) = state.app_cache_dir.lock() {
        if let Some(ref dir) = *cache_dir {
            let thumb_dir = dir.join("thumbnails");
            std::fs::create_dir_all(&thumb_dir).ok();

            // Compute hash
            let metadata = std::fs::metadata(path).ok();
            let mtime = metadata
                .and_then(|m| m.modified().ok())
                .map(|t| {
                    t.duration_since(std::time::UNIX_EPOCH)
                        .unwrap_or_default()
                        .as_secs()
                })
                .unwrap_or(0);

            let hash_input = format!("{}:{}:512", path, mtime);
            let hash = blake3::hash(hash_input.as_bytes()).to_hex().to_string();

            let disk_path = thumb_dir.join(format!("{}.webp", hash));
            std::fs::write(&disk_path, &*webp_data).ok();

            // Update DB with hash
            if let Ok(pool) = get_pool(&state) {
                with_db(&pool, |conn| {
                    FileRepository::update_thumbnail_hash(conn, path, &hash)
                })
                .ok();
            }

            // Update memory cache
            if let Ok(mut cache) = state.thumbnail_memory_cache.lock() {
                cache.put(path.to_string(), webp_data.to_vec());
            }
        }
    }

    Ok(webp_data.to_vec())
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// File Watcher
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/// Start the file system watcher that monitors for external changes.
/// Receives events on a channel and debounces them before emitting to frontend.
fn start_file_watcher(app_handle: &AppHandle) {
    use std::collections::HashMap;
    use std::time::Instant;

    let app_handle = app_handle.clone();
    let state = app_handle.state::<AppState>();

    // Create channel for watcher events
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

                    // Only care about image files for file events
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
                    // Flush any pending events that haven't been updated recently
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
