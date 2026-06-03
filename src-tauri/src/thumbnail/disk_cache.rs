//! Disk-based thumbnail cache.
//! Stores thumbnails as WebP files keyed by BLAKE3 hash.
#![allow(dead_code)]

use std::path::PathBuf;

/// Thumbnail disk cache manager.
pub struct DiskCache {
    cache_dir: PathBuf,
}

impl DiskCache {
    /// Create a new disk cache rooted at the given directory.
    pub fn new(cache_dir: PathBuf) -> Self {
        let thumb_dir = cache_dir.join("thumbnails");
        std::fs::create_dir_all(&thumb_dir).ok();
        Self {
            cache_dir: thumb_dir,
        }
    }

    /// Check if a thumbnail exists for the given hash.
    pub fn has(&self, hash: &str) -> bool {
        self.get_path(hash).exists()
    }

    /// Get cached thumbnail data for the given hash.
    pub fn get(&self, hash: &str) -> Option<Vec<u8>> {
        std::fs::read(self.get_path(hash)).ok()
    }

    /// Store thumbnail data with the given hash.
    pub fn put(&self, hash: &str, data: &[u8]) -> Result<(), String> {
        std::fs::write(self.get_path(hash), data)
            .map_err(|e| format!("Failed to write thumbnail cache: {}", e))
    }

    /// Get the filesystem path for a given hash.
    fn get_path(&self, hash: &str) -> PathBuf {
        self.cache_dir.join(format!("{}.webp", hash))
    }
}
