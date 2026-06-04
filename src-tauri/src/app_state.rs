use std::path::PathBuf;
use std::sync::atomic::AtomicBool;
use std::sync::{Arc, Mutex};

use crate::state::folder_state::FolderState;
use lru::LruCache;

pub use crate::file_watcher::watcher::WatcherEvent;

/// Central application state, accessible via Tauri's state management.
/// Pattern adapted from RapidRAW's `app_state.rs`.
#[allow(dead_code)]
pub struct AppState {
    /// In-memory state for the currently open folder.
    pub folder_state: Mutex<FolderState>,

    /// Thumbnail pipeline state
    pub thumbnail_manager: Arc<ThumbnailManager>,
    pub thumbnail_cancellation_token: Arc<AtomicBool>,

    /// LRU memory cache for thumbnails (200 items)
    pub thumbnail_memory_cache: Mutex<LruCache<String, Vec<u8>>>,

    /// File scanner state
    pub scan_cancellation_token: Arc<AtomicBool>,

    /// File watcher event channel (sender stored here for commands that need to trigger watches)
    pub watcher_events_tx: Mutex<Option<std::sync::mpsc::Sender<WatcherEvent>>>,

    /// Worker thread handles
    pub thumbnail_worker_handles: Mutex<Option<Vec<std::thread::JoinHandle<()>>>>,
    pub watcher_worker_handle: Mutex<Option<std::thread::JoinHandle<()>>>,

    /// App initialization flags
    pub window_setup_complete: AtomicBool,
    pub initial_folder_path: Mutex<Option<String>>,

    /// App data directory
    pub app_data_dir: Mutex<Option<PathBuf>>,
    pub app_cache_dir: Mutex<Option<PathBuf>>,
}

impl AppState {
    pub fn new() -> Self {
        Self {
            folder_state: Mutex::new(FolderState::new()),
            thumbnail_manager: Arc::new(ThumbnailManager::new()),
            thumbnail_cancellation_token: Arc::new(AtomicBool::new(false)),
            thumbnail_memory_cache: Mutex::new(LruCache::new(
                std::num::NonZeroUsize::new(200).unwrap(),
            )),
            scan_cancellation_token: Arc::new(AtomicBool::new(false)),
            watcher_events_tx: Mutex::new(None),
            thumbnail_worker_handles: Mutex::new(None),
            watcher_worker_handle: Mutex::new(None),
            window_setup_complete: AtomicBool::new(false),
            initial_folder_path: Mutex::new(None),
            app_data_dir: Mutex::new(None),
            app_cache_dir: Mutex::new(None),
        }
    }
}

/// Thumbnail generation manager, shared across worker threads.
/// Adapted from RapidRAW's ThumbnailManager pattern (`app_state.rs:91-106`).
pub struct ThumbnailManager {
    /// Queue of paths needing thumbnail generation. LIFO via pop_back.
    pub queue: Mutex<std::collections::VecDeque<String>>,
    /// Set of paths currently being processed (prevents duplicate work).
    pub processing_now: Mutex<std::collections::HashSet<String>>,
    /// Condvar for notifying workers of new work.
    pub condvar: std::sync::Condvar,
    /// Progress tracking: (current, total)
    pub progress: Mutex<(usize, usize)>,
}

impl ThumbnailManager {
    pub fn new() -> Self {
        Self {
            queue: Mutex::new(std::collections::VecDeque::new()),
            processing_now: Mutex::new(std::collections::HashSet::new()),
            condvar: std::sync::Condvar::new(),
            progress: Mutex::new((0, 0)),
        }
    }
}
