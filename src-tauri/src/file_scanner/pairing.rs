use std::collections::HashMap;
use std::path::Path;

use crate::db::connection::{with_db, DbPool};
use crate::db::repositories::file_repo::FileRepository;
use crate::formats;

/// Normalize a path to use forward slashes (cross-platform DB consistency).
fn normalize(path: &str) -> String {
    path.replace('\\', "/")
}

/// Detect RAW+JPEG pairs in a directory and update the database.
/// Two files form a pair if they have the same stem (filename without extension)
/// and one is a RAW file while the other is a JPEG.
pub fn pair_raw_jpeg_in_directory(pool: &DbPool, directory: &str) -> Result<usize, String> {
    let dir_path = Path::new(directory);

    // Collect image files in the directory (non-recursive)
    let entries: Vec<_> = std::fs::read_dir(dir_path)
        .map_err(|e| format!("Cannot read directory: {}", e))?
        .filter_map(|e| e.ok())
        .filter(|e| {
            let p = e.path();
            p.is_file() && formats::is_supported_image_file(&p)
        })
        .collect();

    // Group by stem (filename without extension)
    let mut stem_groups: HashMap<String, Vec<&std::fs::DirEntry>> = HashMap::new();

    for entry in &entries {
        let path = entry.path();
        let stem = get_file_stem(&path);
        stem_groups.entry(stem).or_default().push(entry);
    }

    let mut paired = 0usize;

    with_db(pool, |conn| {
        for (_stem, group) in &stem_groups {
            if group.len() < 2 {
                // Single file, mark as standalone
                for entry in group {
                    let path = entry.path();
                    let path_str = normalize(&path.to_string_lossy());
                    let file_type = if formats::is_raw_file(&path) {
                        "raw"
                    } else if formats::is_jpeg_file(&path) {
                        "jpeg"
                    } else {
                        "standalone"
                    };
                    FileRepository::update_pairing(conn, &path_str, None, file_type)?;
                }
                continue;
            }

            // Find RAW and JPEG files in the group
            let mut raw_entry: Option<&std::fs::DirEntry> = None;
            let mut jpeg_entries: Vec<&std::fs::DirEntry> = Vec::new();

            for entry in group {
                if formats::is_raw_file(&entry.path()) {
                    raw_entry = Some(entry);
                } else if formats::is_jpeg_file(&entry.path()) {
                    jpeg_entries.push(entry);
                }
            }

            // Pair RAW with JPEG(s)
            if let Some(raw) = raw_entry {
                // Pair with the largest JPEG (likely highest quality)
                jpeg_entries.sort_by_key(|e| {
                    e.path()
                        .metadata()
                        .map(|m| m.len())
                        .unwrap_or(0)
                });
                jpeg_entries.reverse();

                let raw_path = normalize(&raw.path().to_string_lossy());

                for jpeg in &jpeg_entries {
                    let jpeg_path = normalize(&jpeg.path().to_string_lossy());

                    // Cross-link them
                    FileRepository::update_pairing(conn, &raw_path, Some(&jpeg_path), "raw")?;
                    FileRepository::update_pairing(conn, &jpeg_path, Some(&raw_path), "jpeg")?;
                    paired += 1;
                }
            } else {
                // No RAW in group, mark all as standalone
                for entry in group {
                    let path_str = entry.path().to_string_lossy().to_string();
                    FileRepository::update_pairing(conn, &path_str, None, "standalone")?;
                }
            }
        }

        Ok(paired)
    })
}

/// Get the stem of a file path (filename without extension).
fn get_file_stem(path: &Path) -> String {
    path.file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("unknown")
        .to_lowercase()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_get_file_stem() {
        let p = Path::new("/photos/DSC_0001.NEF");
        assert_eq!(get_file_stem(p), "dsc_0001");

        let p = Path::new("/photos/DSC_0001.JPG");
        assert_eq!(get_file_stem(p), "dsc_0001");

        let p = Path::new("IMG_1234.CR3");
        assert_eq!(get_file_stem(p), "img_1234");
    }
}
