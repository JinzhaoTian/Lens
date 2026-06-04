use serde::{Deserialize, Serialize};

/// Represents a single image file in the library.
/// Pure in-memory representation — no database backing.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileEntry {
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
}
