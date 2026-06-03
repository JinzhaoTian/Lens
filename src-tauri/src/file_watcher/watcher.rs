//! File system watcher - receives events via channel and debounces them.
//! The actual watcher loop is in lib.rs.
//! This module will be expanded in a future iteration to use the `notify` crate directly.
#![allow(dead_code)]

use std::path::PathBuf;

/// Event types from the file watcher
#[derive(Debug, Clone)]
pub enum WatcherEvent {
    FileCreated(PathBuf),
    FileModified(PathBuf),
    FileRemoved(PathBuf),
    FolderCreated(PathBuf),
    FolderRemoved(PathBuf),
}
