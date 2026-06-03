use serde::{Deserialize, Serialize};

/// User-applied metadata for a photo.
/// Separate from EXIF/file data — this is what the user sets (flags, ratings, etc.)
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileMetadata {
    pub file_id: i64,
    pub pick_status: i32,   // 0=unflagged, 1=picked, 2=rejected
    pub rating: i32,        // 0-10 (10 = 5 stars)
    pub color_label: i32,   // 0=none, 1=red, 2=yellow, 3=green, 4=blue, 5=purple
    pub last_viewed_time: Option<i64>,
    pub edited: bool,
}

impl Default for FileMetadata {
    fn default() -> Self {
        Self {
            file_id: 0,
            pick_status: 0,
            rating: 0,
            color_label: 0,
            last_viewed_time: None,
            edited: false,
        }
    }
}
