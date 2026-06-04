use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;

use tauri::{AppHandle, Emitter};
use walkdir::WalkDir;

use crate::formats;
use crate::models::file_entry::FileEntry;

/// Scan a directory recursively and index all supported image files.
/// Emits `scan-progress` events as it goes.
/// Returns the scanned file entries (no database write).
pub fn scan_directory(
    root_path: &str,
    cancellation_token: &Arc<AtomicBool>,
    app_handle: &AppHandle,
) -> Result<Vec<FileEntry>, String> {
    let root = Path::new(root_path);
    if !root.exists() {
        return Err(format!("Directory does not exist: {}", root_path));
    }

    // Count total files first for progress reporting
    let total_files = count_image_files(root);
    let mut processed = 0usize;
    let mut entries = Vec::with_capacity(total_files);

    let _ = app_handle.emit(
        "scan-progress",
        serde_json::json!({
            "current": 0,
            "total": total_files,
            "stage": "scanning"
        }),
    );

    for entry in WalkDir::new(root)
        .follow_links(false)
        .into_iter()
        .filter_map(|e| e.ok())
    {
        if cancellation_token.load(Ordering::SeqCst) {
            log::info!("Scan cancelled after processing {} files", processed);
            break;
        }

        let path = entry.path();

        // Skip directories and non-image files
        if !path.is_file() || !formats::is_supported_image_file(path) {
            continue;
        }

        // Skip sidecar files
        if formats::is_sidecar_file(path) {
            continue;
        }

        let file_entry = build_file_entry_from_path(path)?;
        entries.push(file_entry);
        processed += 1;

        // Emit progress periodically (every 50 files)
        if processed % 50 == 0 {
            let _ = app_handle.emit(
                "scan-progress",
                serde_json::json!({
                    "current": processed,
                    "total": total_files,
                    "stage": "scanning"
                }),
            );
        }
    }

    // Final progress update
    let _ = app_handle.emit(
        "scan-progress",
        serde_json::json!({
            "current": processed,
            "total": total_files,
            "stage": "complete"
        }),
    );

    log::info!(
        "Scan complete: {} files scanned in {}",
        processed,
        root_path
    );

    Ok(entries)
}

/// Normalize a path to use forward slashes (cross-platform compatibility).
pub fn normalize_path(path: &str) -> String {
    path.replace('\\', "/")
}

/// Build a FileEntry from filesystem path metadata (no EXIF extraction).
fn build_file_entry_from_path(path: &Path) -> Result<FileEntry, String> {
    let metadata = path
        .metadata()
        .map_err(|e| format!("Cannot read metadata for {:?}: {}", path, e))?;

    let filename = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("unknown")
        .to_string();

    let extension = path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_lowercase();

    let file_type = formats::get_file_type(path);
    let file_size = metadata.len() as i64;

    let modified_time = metadata
        .modified()
        .ok()
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);

    Ok(FileEntry {
        path: normalize_path(&path.to_string_lossy()),
        filename,
        extension,
        file_size,
        width: None,
        height: None,
        aspect_ratio: None,
        orientation: None,
        file_type,
        modified_time,
        capture_time: None,
        capture_year: None,
        capture_month: None,
        capture_day: None,
        camera_model: None,
        lens_model: None,
        focal_length: None,
        aperture: None,
        shutter_speed: None,
        iso: None,
        exposure_bias: None,
        white_balance: None,
        flash_fired: None,
        gps_lat: None,
        gps_lng: None,
        gps_alt: None,
        copyright: None,
        software: None,
        raw_pair_path: None,
        pair_type: None,
    })
}

/// Count image files in a directory tree (for progress reporting).
pub fn count_image_files(root: &Path) -> usize {
    WalkDir::new(root)
        .follow_links(false)
        .into_iter()
        .filter_map(|e| e.ok())
        .filter(|e| {
            let p = e.path();
            p.is_file() && formats::is_supported_image_file(p) && !formats::is_sidecar_file(p)
        })
        .count()
}
