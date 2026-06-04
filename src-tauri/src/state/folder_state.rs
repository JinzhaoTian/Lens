use crate::models::file_entry::FileEntry;

/// In-memory state for the currently open folder.
/// Replaces the SQLite-backed file catalog for browse/delete/rename operations.
pub struct FolderState {
    /// The absolute path of the currently open folder.
    pub folder_path: Option<String>,
    /// File entries in the current folder (non-recursive).
    pub entries: Vec<FileEntry>,
}

impl FolderState {
    pub fn new() -> Self {
        Self {
            folder_path: None,
            entries: Vec::new(),
        }
    }

    #[allow(dead_code)]
    pub fn clear(&mut self) {
        self.folder_path = None;
        self.entries.clear();
    }

    /// Replace all entries with a new scan result.
    pub fn set_entries(&mut self, folder_path: String, entries: Vec<FileEntry>) {
        self.folder_path = Some(folder_path);
        self.entries = entries;
    }

    /// Remove entries matching any of the given paths.
    pub fn remove_by_paths(&mut self, paths: &[String]) {
        let path_set: std::collections::HashSet<&str> = paths.iter().map(|p| p.as_str()).collect();
        self.entries.retain(|e| !path_set.contains(e.path.as_str()));
    }

    /// Update the path of a single entry (for rename).
    pub fn update_entry_path(&mut self, old_path: &str, new_path: &str, new_filename: &str, new_extension: &str) {
        if let Some(entry) = self.entries.iter_mut().find(|e| e.path == old_path) {
            entry.path = new_path.to_string();
            entry.filename = new_filename.to_string();
            entry.extension = new_extension.to_string();
        }
    }
}
