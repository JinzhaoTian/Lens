/// File type detection tables and utilities.
/// Pattern adapted from RapidRAW's `formats.rs`.
use std::path::Path;

/// RAW image file extensions
pub const RAW_EXTENSIONS: &[&str] = &[
    "3fr", "ari", "arw", "bay", "braw", "cr2", "cr3", "crw", "cap", "dcr", "dng", "drf", "eip",
    "erf", "fff", "gpr", "iiq", "k25", "kdc", "mdc", "mef", "mos", "mrw", "nef", "nrw", "obm",
    "orf", "pef", "ptx", "pxn", "r3d", "raf", "raw", "rw2", "rwl", "rwz", "sr2", "srf", "srw",
    "tif", "x3f",
];

/// Standard image file extensions (non-RAW)
pub const IMAGE_EXTENSIONS: &[&str] = &[
    "jpg", "jpeg", "jpe", "jxl", "png", "avif", "heic", "heif", "webp", "tiff", "bmp", "gif",
];

/// JPEG file extensions (used for RAW+JPEG pairing)
pub const JPEG_EXTENSIONS: &[&str] = &["jpg", "jpeg", "jpe"];

/// TIFF file extensions
pub const TIFF_EXTENSIONS: &[&str] = &["tif", "tiff"];

/// XMP/XML sidecar extensions (metadata only, not images)
pub const SIDECAR_EXTENSIONS: &[&str] = &["xmp", "xml"];

/// Check if a path is a supported RAW file
#[allow(dead_code)]
pub fn is_raw_file(path: &Path) -> bool {
    match path.extension().and_then(|e| e.to_str()) {
        Some(ext) => RAW_EXTENSIONS.contains(&ext.to_lowercase().as_str()),
        None => false,
    }
}

/// Check if a path is a supported JPEG file
#[allow(dead_code)]
pub fn is_jpeg_file(path: &Path) -> bool {
    match path.extension().and_then(|e| e.to_str()) {
        Some(ext) => JPEG_EXTENSIONS.contains(&ext.to_lowercase().as_str()),
        None => false,
    }
}

/// Check if a path is a supported image file (of any type)
pub fn is_supported_image_file(path: &Path) -> bool {
    match path.extension().and_then(|e| e.to_str()) {
        Some(ext) => {
            let ext_lower = ext.to_lowercase();
            RAW_EXTENSIONS.contains(&ext_lower.as_str())
                || IMAGE_EXTENSIONS.contains(&ext_lower.as_str())
        }
        None => false,
    }
}

/// Check if a path is a sidecar file (XMP/XML)
pub fn is_sidecar_file(path: &Path) -> bool {
    match path.extension().and_then(|e| e.to_str()) {
        Some(ext) => SIDECAR_EXTENSIONS.contains(&ext.to_lowercase().as_str()),
        None => false,
    }
}

/// Get the file type string for a given path
pub fn get_file_type(path: &Path) -> String {
    match path.extension().and_then(|e| e.to_str()) {
        Some(ext) => {
            let ext_lower = ext.to_lowercase();
            if RAW_EXTENSIONS.contains(&ext_lower.as_str()) {
                "raw".to_string()
            } else if JPEG_EXTENSIONS.contains(&ext_lower.as_str()) {
                "jpeg".to_string()
            } else if TIFF_EXTENSIONS.contains(&ext_lower.as_str()) {
                "tiff".to_string()
            } else if ext_lower == "png" {
                "png".to_string()
            } else if IMAGE_EXTENSIONS.contains(&ext_lower.as_str()) {
                "other".to_string()
            } else {
                "unknown".to_string()
            }
        }
        None => "unknown".to_string(),
    }
}

/// Get a sorted list of all supported file extensions (for display/filtering)
pub fn get_supported_extensions() -> Vec<String> {
    let mut exts: Vec<String> = RAW_EXTENSIONS
        .iter()
        .chain(IMAGE_EXTENSIONS.iter())
        .map(|s| s.to_string())
        .collect();
    exts.sort();
    exts.dedup();
    exts
}

/// Get a comma-separated list of supported extensions (for file dialogs)
#[allow(dead_code)]
pub fn get_supported_extensions_string() -> String {
    get_supported_extensions().join(",")
}
