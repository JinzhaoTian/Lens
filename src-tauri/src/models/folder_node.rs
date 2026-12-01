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
    pub is_scanned: bool, // whether this directory contains supported image files
}
