use std::collections::HashMap;
use std::path::Path;

use crate::models::file_entry::FileEntry;

/// Detect RAW+JPEG pairs in a directory and update entries in-place.
/// Two files form a pair if they have the same stem (filename without extension)
/// and one is a RAW file while the other is a JPEG.
/// Returns the number of pairs formed.
pub fn pair_raw_jpeg_in_memory(entries: &mut [FileEntry]) -> usize {
    // Group entries by stem (filename without extension)
    let mut stem_groups: HashMap<String, Vec<usize>> = HashMap::new();

    for (i, entry) in entries.iter().enumerate() {
        let stem = get_stem_from_filename(&entry.filename);
        stem_groups.entry(stem).or_default().push(i);
    }

    let mut paired = 0usize;

    for (_stem, indices) in &stem_groups {
        if indices.len() < 2 {
            // Single file, mark as standalone
            for &idx in indices {
                entries[idx].pair_type = Some(match entries[idx].file_type.as_str() {
                "raw" => "raw".to_string(),
                "jpeg" => "jpeg".to_string(),
                _ => "standalone".to_string(),
            });
            }
            continue;
        }

        // Find RAW and JPEG indices in the group
        let mut raw_idx: Option<usize> = None;
        let mut jpeg_indices: Vec<usize> = Vec::new();

        for &idx in indices {
            match entries[idx].file_type.as_str() {
                "raw" => raw_idx = Some(idx),
                "jpeg" => jpeg_indices.push(idx),
                _ => {}
            }
        }

        // Pair RAW with JPEG(s)
        if let Some(raw_i) = raw_idx {
            // Sort JPEGs by file size (largest first = likely highest quality)
            jpeg_indices.sort_by_key(|&i| std::cmp::Reverse(entries[i].file_size as u64));

            let raw_path = entries[raw_i].path.clone();

            for &jpeg_i in &jpeg_indices {
                let jpeg_path = entries[jpeg_i].path.clone();

                // Cross-link them
                entries[raw_i].raw_pair_path = Some(jpeg_path.clone());
                entries[raw_i].pair_type = Some("raw".to_string());
                entries[jpeg_i].raw_pair_path = Some(raw_path.clone());
                entries[jpeg_i].pair_type = Some("jpeg".to_string());
                paired += 1;
            }
        } else {
            // No RAW in group, mark all as standalone
            for &idx in indices {
                entries[idx].pair_type = Some("standalone".to_string());
            }
        }
    }

    paired
}

/// Get the stem from a filename (without extension).
fn get_stem_from_filename(filename: &str) -> String {
    let path = Path::new(filename);
    path.file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("unknown")
        .to_lowercase()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_get_stem() {
        assert_eq!(get_stem_from_filename("DSC_0001.NEF"), "dsc_0001");
        assert_eq!(get_stem_from_filename("DSC_0001.JPG"), "dsc_0001");
        assert_eq!(get_stem_from_filename("IMG_1234.CR3"), "img_1234");
    }

    #[test]
    fn test_pairing_basic() {
        let mut entries = vec![
            FileEntry {
                path: "/p/DSC_0001.NEF".into(),
                filename: "DSC_0001.NEF".into(),
                extension: "nef".into(),
                file_size: 30000000,
                width: None, height: None, aspect_ratio: None, orientation: None,
                file_type: "raw".into(), modified_time: 0,
                capture_time: None, capture_year: None, capture_month: None, capture_day: None,
                camera_model: None, lens_model: None, focal_length: None, aperture: None,
                shutter_speed: None, iso: None, exposure_bias: None, white_balance: None,
                flash_fired: None, gps_lat: None, gps_lng: None, gps_alt: None,
                copyright: None, software: None,
                raw_pair_path: None, pair_type: None,
            },
            FileEntry {
                path: "/p/DSC_0001.JPG".into(),
                filename: "DSC_0001.JPG".into(),
                extension: "jpg".into(),
                file_size: 8000000,
                width: None, height: None, aspect_ratio: None, orientation: None,
                file_type: "jpeg".into(), modified_time: 0,
                capture_time: None, capture_year: None, capture_month: None, capture_day: None,
                camera_model: None, lens_model: None, focal_length: None, aperture: None,
                shutter_speed: None, iso: None, exposure_bias: None, white_balance: None,
                flash_fired: None, gps_lat: None, gps_lng: None, gps_alt: None,
                copyright: None, software: None,
                raw_pair_path: None, pair_type: None,
            },
        ];

        let count = pair_raw_jpeg_in_memory(&mut entries);
        assert_eq!(count, 1);
        assert_eq!(entries[0].pair_type.as_deref(), Some("raw"));
        assert_eq!(entries[0].raw_pair_path.as_deref(), Some("/p/DSC_0001.JPG"));
        assert_eq!(entries[1].pair_type.as_deref(), Some("jpeg"));
        assert_eq!(entries[1].raw_pair_path.as_deref(), Some("/p/DSC_0001.NEF"));
    }
}
