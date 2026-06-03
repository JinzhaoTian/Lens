//! Thumbnail generation pipeline.
//! Handles image loading, resizing, and WebP encoding.
//! The main generation logic is in lib.rs; this module provides helpers.
#![allow(dead_code)]

use image::GenericImageView;

/// Generate a thumbnail from an image file, returning WebP bytes.
/// Size is the max dimension in pixels.
pub fn generate_thumbnail(path: &str, max_size: u32) -> Result<Vec<u8>, String> {
    let img = image::ImageReader::open(path)
        .map_err(|e| format!("Failed to open image {}: {}", path, e))?
        .decode()
        .map_err(|e| format!("Failed to decode image {}: {}", path, e))?;

    let (w, h) = img.dimensions();
    let (nw, nh) = if w > h {
        (max_size, (h as f64 * max_size as f64 / w as f64) as u32)
    } else {
        ((w as f64 * max_size as f64 / h as f64) as u32, max_size)
    };

    let resized = img.resize_exact(nw, nh, image::imageops::FilterType::Lanczos3);
    let rgba = resized.to_rgba8();

    let encoder = webp::Encoder::from_rgba(&rgba, nw, nh);
    Ok(encoder.encode(80.0).to_vec())
}

/// Compute a BLAKE3 hash for a file path + modification time + size.
/// Used as the thumbnail cache key.
pub fn compute_thumbnail_hash(path: &str, mtime: u64, max_size: u32) -> String {
    let hash_input = format!("{}:{}:{}", path, mtime, max_size);
    blake3::hash(hash_input.as_bytes()).to_hex().to_string()
}
