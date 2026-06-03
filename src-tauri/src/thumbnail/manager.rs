//! Thumbnail generation manager.
//! Shared queue + Condvar pattern adapted from RapidRAW.
#![allow(dead_code)]

use std::collections::{HashSet, VecDeque};
use std::sync::{Condvar, Mutex};

/// Manages the thumbnail generation queue and progress tracking.
pub struct ThumbnailManager {
    /// Queue of paths needing thumbnail generation. LIFO via pop_back.
    pub queue: Mutex<VecDeque<String>>,
    /// Set of paths currently being processed.
    pub processing_now: Mutex<HashSet<String>>,
    /// Condvar for notifying workers of new work.
    pub condvar: Condvar,
    /// Progress tracking: (completed, total)
    pub progress: Mutex<(usize, usize)>,
}

impl ThumbnailManager {
    pub fn new() -> Self {
        Self {
            queue: Mutex::new(VecDeque::new()),
            processing_now: Mutex::new(HashSet::new()),
            condvar: Condvar::new(),
            progress: Mutex::new((0, 0)),
        }
    }

    /// Add a path to the queue and notify one worker.
    pub fn enqueue(&self, path: &str) {
        if let Ok(mut queue) = self.queue.lock() {
            // Avoid duplicate entries
            if !queue.contains(&path.to_string()) {
                queue.push_back(path.to_string());
            }
        }
        self.condvar.notify_one();
    }

    /// Add multiple paths to the queue.
    pub fn enqueue_batch(&self, paths: &[String]) {
        if let Ok(mut queue) = self.queue.lock() {
            for path in paths {
                if !queue.contains(path) {
                    queue.push_back(path.clone());
                }
            }
        }
        self.condvar.notify_all();
    }

    /// Clear the queue (e.g., on cancellation).
    pub fn clear(&self) {
        if let Ok(mut queue) = self.queue.lock() {
            queue.clear();
        }
        if let Ok(mut progress) = self.progress.lock() {
            *progress = (0, 0);
        }
    }
}
