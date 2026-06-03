//! EXIF metadata extraction from image files.
//! Full EXIF via rawler will be added in a future iteration.
#![allow(dead_code)]

use std::path::Path;
use crate::models::file_entry::NewFileEntry;

/// Extract EXIF metadata from an image file and populate a NewFileEntry.
/// For MVP, this extracts dimensions using the `image` crate.
/// Full EXIF extraction via rawler will be added in a future iteration.
pub fn extract_exif(file_entry: &mut NewFileEntry) -> Result<(), String> {
    let path = Path::new(&file_entry.path);

    // Extract dimensions using the image crate (works for most formats)
    if let Ok(reader) = image::ImageReader::open(path) {
        if let Ok(img) = reader.into_dimensions() {
            file_entry.width = Some(img.0 as i32);
            file_entry.height = Some(img.1 as i32);
            if img.0 > 0 && img.1 > 0 {
                file_entry.aspect_ratio = Some(img.0 as f64 / img.1 as f64);
            }
        }
    }

    Ok(())
}

/// Quick check if a file is readable as an image.
pub fn is_readable_image(path: &Path) -> bool {
    image::ImageReader::open(path).is_ok()
}
