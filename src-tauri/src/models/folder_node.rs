use serde::{Deserialize, Serialize};

/// Represents a folder in the folder tree view.
/// Mirrors the filesystem structure with additional metadata.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FolderNode {
    pub name: String,
    pub path: String,
    pub children: Vec<FolderNode>,
    pub image_count: Option<i32>, // lazy loaded
    pub is_expanded: bool,
    pub is_pinned: bool,
    pub is_scanned: bool, // whether this directory has been scanned into the DB
}

impl FolderNode {
    #[allow(dead_code)]
    pub fn new(name: String, path: String) -> Self {
        Self {
            name,
            path,
            children: vec![],
            image_count: None,
            is_expanded: false,
            is_pinned: false,
            is_scanned: true,
        }
    }
}

/// Flat structure for folder scan results
#[derive(Debug, Clone, Serialize, Deserialize)]
#[allow(dead_code)]
pub struct FolderInfo {
    pub path: String,
    pub name: String,
    pub parent_path: Option<String>,
    pub image_count: usize,
}
