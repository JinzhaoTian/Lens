use serde::{Deserialize, Serialize};
use std::path::PathBuf;

/// Application settings stored in `{app_data_dir}/settings.json`.
/// Pattern adapted from RapidRAW's `app_settings.rs`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    /// Root folders added by the user (top-level in folder tree)
    #[serde(default)]
    pub root_folders: Vec<String>,

    /// Folders pinned to the sidebar
    #[serde(default)]
    pub pinned_folders: Vec<String>,

    /// Last opened folder path
    pub last_folder_path: Option<String>,

    /// UI theme: "dark" or "light"
    #[serde(default = "default_theme")]
    pub theme: String,

    /// Thumbnail resolution (max dimension in pixels)
    #[serde(default = "default_thumbnail_resolution")]
    pub thumbnail_resolution: u32,

    /// Number of thumbnail worker threads
    #[serde(default = "default_worker_threads")]
    pub thumbnail_worker_threads: usize,

    /// Number of items in the LRU memory cache
    #[serde(default = "default_cache_size")]
    pub image_cache_size: usize,

    /// Whether to show file extensions in the grid view
    #[serde(default = "default_true")]
    pub show_file_extensions: bool,

    /// Sort criteria: "capture_time", "filename", "modified_time", "file_size"
    #[serde(default = "default_sort_by")]
    pub default_sort_by: String,

    /// Sort order: "asc" or "desc"
    #[serde(default = "default_sort_order")]
    pub default_sort_order: String,
}

fn default_theme() -> String {
    "dark".to_string()
}

fn default_thumbnail_resolution() -> u32 {
    512
}

fn default_worker_threads() -> usize {
    4
}

fn default_cache_size() -> usize {
    200
}

fn default_true() -> bool {
    true
}

fn default_sort_by() -> String {
    "capture_time".to_string()
}

fn default_sort_order() -> String {
    "desc".to_string()
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            root_folders: vec![],
            pinned_folders: vec![],
            last_folder_path: None,
            theme: default_theme(),
            thumbnail_resolution: default_thumbnail_resolution(),
            thumbnail_worker_threads: default_worker_threads(),
            image_cache_size: default_cache_size(),
            show_file_extensions: true,
            default_sort_by: default_sort_by(),
            default_sort_order: default_sort_order(),
        }
    }
}

impl AppSettings {
    /// Load settings from the app data directory
    pub fn load(app_data_dir: &PathBuf) -> Self {
        let settings_path = app_data_dir.join("settings.json");
        match std::fs::read_to_string(&settings_path) {
            Ok(json) => serde_json::from_str(&json).unwrap_or_default(),
            Err(_) => Self::default(),
        }
    }

    /// Save settings to the app data directory
    pub fn save(&self, app_data_dir: &PathBuf) -> Result<(), String> {
        std::fs::create_dir_all(app_data_dir)
            .map_err(|e| format!("Failed to create config dir: {}", e))?;
        let settings_path = app_data_dir.join("settings.json");
        let json = serde_json::to_string_pretty(self)
            .map_err(|e| format!("Failed to serialize settings: {}", e))?;
        std::fs::write(&settings_path, json)
            .map_err(|e| format!("Failed to write settings: {}", e))?;
        Ok(())
    }
}
