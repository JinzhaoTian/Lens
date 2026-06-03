use serde::{Deserialize, Serialize};

/// Represents a single image file in the library.
/// Maps directly to the `files` table in SQLite.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileEntry {
    pub id: i64,
    pub path: String,
    pub filename: String,
    pub extension: String,
    pub file_size: i64,
    pub width: Option<i32>,
    pub height: Option<i32>,
    pub aspect_ratio: Option<f64>,
    pub orientation: Option<i32>,
    pub file_type: String, // "raw", "jpeg", "tiff", "png", "other"
    pub modified_time: i64,
    pub capture_time: Option<String>, // ISO 8601
    pub capture_year: Option<i32>,
    pub capture_month: Option<i32>,
    pub capture_day: Option<i32>,
    pub camera_model: Option<String>,
    pub lens_model: Option<String>,
    pub focal_length: Option<String>,
    pub aperture: Option<String>,
    pub shutter_speed: Option<String>,
    pub iso: Option<i32>,
    pub exposure_bias: Option<String>,
    pub white_balance: Option<String>,
    pub flash_fired: Option<bool>,
    pub gps_lat: Option<f64>,
    pub gps_lng: Option<f64>,
    pub gps_alt: Option<f64>,
    pub copyright: Option<String>,
    pub software: Option<String>,
    pub raw_pair_path: Option<String>,
    pub pair_type: Option<String>, // "raw", "jpeg", "standalone"
    pub thumbnail_hash: Option<String>,
    pub indexed_at: i64,
    // User metadata (joined from file_metadata)
    pub pick_status: Option<i32>,
    pub rating: Option<i32>,
    pub color_label: Option<i32>,
}

impl FileEntry {
    /// Check if this file is part of a RAW+JPEG pair
    #[allow(dead_code)]
    pub fn is_paired(&self) -> bool {
        self.raw_pair_path.is_some()
    }

    /// Check if this is a RAW file
    #[allow(dead_code)]
    pub fn is_raw(&self) -> bool {
        self.pair_type.as_deref() == Some("raw")
    }

    /// Check if this is a JPEG file
    #[allow(dead_code)]
    pub fn is_jpeg(&self) -> bool {
        self.pair_type.as_deref() == Some("jpeg")
    }
}

/// Unindexed file entry (before DB insert, no id)
#[derive(Debug, Clone)]
pub struct NewFileEntry {
    pub path: String,
    pub filename: String,
    pub extension: String,
    pub file_size: i64,
    pub width: Option<i32>,
    pub height: Option<i32>,
    pub aspect_ratio: Option<f64>,
    pub orientation: Option<i32>,
    pub file_type: String,
    pub modified_time: i64,
    pub capture_time: Option<String>,
    pub capture_year: Option<i32>,
    pub capture_month: Option<i32>,
    pub capture_day: Option<i32>,
    pub camera_model: Option<String>,
    pub lens_model: Option<String>,
    pub focal_length: Option<String>,
    pub aperture: Option<String>,
    pub shutter_speed: Option<String>,
    pub iso: Option<i32>,
    pub exposure_bias: Option<String>,
    pub white_balance: Option<String>,
    pub flash_fired: Option<bool>,
    pub gps_lat: Option<f64>,
    pub gps_lng: Option<f64>,
    pub gps_alt: Option<f64>,
    pub copyright: Option<String>,
    pub software: Option<String>,
    pub raw_pair_path: Option<String>,
    pub pair_type: Option<String>,
    pub thumbnail_hash: Option<String>,
}
