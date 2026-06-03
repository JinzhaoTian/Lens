//! Query engine for building SQL queries with filters and sorting.
//! Will be expanded with full FilterState support in a future iteration.
#![allow(dead_code)]

/// Filter criteria for photo queries
#[derive(Debug, Clone, Default)]
pub struct FilterState {
    pub pick_status: Option<i32>,
    pub min_rating: Option<i32>,
    pub color_labels: Vec<i32>,
    pub file_types: Vec<String>,
    pub date_from: Option<i64>,
    pub date_to: Option<i64>,
    pub camera_models: Vec<String>,
    pub lens_models: Vec<String>,
    pub iso_min: Option<i32>,
    pub iso_max: Option<i32>,
}
