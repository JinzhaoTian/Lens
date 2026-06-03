use rusqlite::{params, Connection};

use crate::models::file_entry::{FileEntry, NewFileEntry};
use crate::models::file_metadata::FileMetadata;

/// Repository for files table CRUD operations.
pub struct FileRepository;

impl FileRepository {
    /// Insert or update a file entry. Returns the file id.
    /// Uses INSERT OR REPLACE based on the UNIQUE path constraint.
    pub fn upsert(conn: &Connection, file: &NewFileEntry) -> Result<i64, String> {
        conn.execute(
            "INSERT INTO files (
                path, filename, extension, file_size, width, height, aspect_ratio,
                orientation, file_type, modified_time, capture_time, capture_year,
                capture_month, capture_day, camera_model, lens_model, focal_length,
                aperture, shutter_speed, iso, exposure_bias, white_balance, flash_fired,
                gps_lat, gps_lng, gps_alt, copyright, software,
                raw_pair_path, pair_type, thumbnail_hash
            ) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17,?18,?19,?20,?21,?22,?23,?24,?25,?26,?27,?28,?29,?30,?31)
            ON CONFLICT(path) DO UPDATE SET
                filename=excluded.filename, extension=excluded.extension,
                file_size=excluded.file_size, width=excluded.width, height=excluded.height,
                aspect_ratio=excluded.aspect_ratio, orientation=excluded.orientation,
                file_type=excluded.file_type, modified_time=excluded.modified_time,
                capture_time=excluded.capture_time, capture_year=excluded.capture_year,
                capture_month=excluded.capture_month, capture_day=excluded.capture_day,
                camera_model=excluded.camera_model, lens_model=excluded.lens_model,
                focal_length=excluded.focal_length, aperture=excluded.aperture,
                shutter_speed=excluded.shutter_speed, iso=excluded.iso,
                exposure_bias=excluded.exposure_bias, white_balance=excluded.white_balance,
                flash_fired=excluded.flash_fired, gps_lat=excluded.gps_lat,
                gps_lng=excluded.gps_lng, gps_alt=excluded.gps_alt,
                copyright=excluded.copyright, software=excluded.software,
                raw_pair_path=excluded.raw_pair_path, pair_type=excluded.pair_type,
                thumbnail_hash=excluded.thumbnail_hash",
            params![
                file.path, file.filename, file.extension, file.file_size,
                file.width, file.height, file.aspect_ratio, file.orientation,
                file.file_type, file.modified_time, file.capture_time, file.capture_year,
                file.capture_month, file.capture_day, file.camera_model, file.lens_model,
                file.focal_length, file.aperture, file.shutter_speed, file.iso,
                file.exposure_bias, file.white_balance, file.flash_fired,
                file.gps_lat, file.gps_lng, file.gps_alt, file.copyright, file.software,
                file.raw_pair_path, file.pair_type, file.thumbnail_hash,
            ],
        )
        .map_err(|e| format!("Failed to upsert file {}: {}", file.path, e))?;

        Ok(conn.last_insert_rowid())
    }

    /// Find a file entry by its absolute path
    pub fn find_by_path(conn: &Connection, path: &str) -> Result<Option<FileEntry>, String> {
        let mut stmt = conn
            .prepare(
                "SELECT f.*, m.pick_status, m.rating, m.color_label
                 FROM files f
                 LEFT JOIN file_metadata m ON f.id = m.file_id
                 WHERE f.path = ?1",
            )
            .map_err(|e| format!("Prepare failed: {}", e))?;

        let mut rows = stmt
            .query_map(params![path], Self::row_to_entry)
            .map_err(|e| format!("Query failed: {}", e))?;

        match rows.next() {
            Some(result) => Ok(Some(result.map_err(|e| format!("Row mapping failed: {}", e))?)),
            None => Ok(None),
        }
    }

    /// Find a file by its database id
    #[allow(dead_code)]
    pub fn find_by_id(conn: &Connection, id: i64) -> Result<Option<FileEntry>, String> {
        let mut stmt = conn
            .prepare(
                "SELECT f.*, m.pick_status, m.rating, m.color_label
                 FROM files f
                 LEFT JOIN file_metadata m ON f.id = m.file_id
                 WHERE f.id = ?1",
            )
            .map_err(|e| format!("Prepare failed: {}", e))?;

        let mut rows = stmt
            .query_map(params![id], Self::row_to_entry)
            .map_err(|e| format!("Query failed: {}", e))?;

        match rows.next() {
            Some(result) => Ok(Some(result.map_err(|e| format!("Row mapping failed: {}", e))?)),
            None => Ok(None),
        }
    }

    /// List files in a directory (non-recursive).
    /// Supports sorting and filtering via SQL WHERE/ORDER BY.
    pub fn list_in_folder(
        conn: &Connection,
        folder_path: &str,
        sort_by: &str,
        sort_order: &str,
        filter_pick: Option<i32>,
        filter_rating_min: Option<i32>,
        filter_file_type: Option<&str>,
        search_query: Option<&str>,
    ) -> Result<Vec<FileEntry>, String> {
        let mut sql = String::from(
            "SELECT f.*, m.pick_status, m.rating, m.color_label
             FROM files f
             LEFT JOIN file_metadata m ON f.id = m.file_id
             WHERE 1=1",
        );

        let mut param_values: Vec<Box<dyn rusqlite::types::ToSql>> = vec![];

        // Filter by directory: files directly in this folder (not subfolders).
        // All paths are normalized to use `/` as separator.
        if !folder_path.is_empty() {
            let folder_normalized = folder_path.replace('\\', "/");
            let prefix = folder_normalized.trim_end_matches('/').to_string();
            let prefix_param = format!("{}/", prefix);

            // Match files where path starts with folder prefix, but the
            // remainder (after the prefix) contains no `/` — i.e., the file
            // is directly in this folder, not a subfolder.
            sql.push_str(&format!(
                " AND f.path LIKE ?{} || '%' AND substr(f.path, {}) NOT LIKE '%/%'",
                param_values.len() + 1,
                prefix_param.len() + 1
            ));
            param_values.push(Box::new(prefix_param));
        }

        // Filter by pick status
        if let Some(pick) = filter_pick {
            if pick >= 0 {
                let idx = param_values.len() + 1;
                sql.push_str(&format!(" AND COALESCE(m.pick_status, 0) = ?{}", idx));
                param_values.push(Box::new(pick));
            }
        }

        // Filter by minimum rating
        if let Some(rating) = filter_rating_min {
            if rating > 0 {
                let idx = param_values.len() + 1;
                sql.push_str(&format!(" AND COALESCE(m.rating, 0) >= ?{}", idx));
                param_values.push(Box::new(rating));
            }
        }

        // Filter by file type
        if let Some(ft) = filter_file_type {
            if ft != "all" {
                let idx = param_values.len() + 1;
                sql.push_str(&format!(" AND f.file_type = ?{}", idx));
                param_values.push(Box::new(ft.to_string()));
            }
        }

        // FTS5 search
        if let Some(query) = search_query {
            if !query.is_empty() {
                sql.push_str(
                    " AND f.id IN (SELECT rowid FROM files_fts WHERE files_fts MATCH ?",
                );
                let idx = param_values.len() + 1;
                sql.push_str(&format!("?{}", idx));
                sql.push(')');
                param_values.push(Box::new(query.to_string()));
            }
        }

        // Sorting
        let sort_col = match sort_by {
            "capture_time" => "COALESCE(f.capture_time, f.modified_time)",
            "filename" => "f.filename",
            "file_size" => "f.file_size",
            "rating" => "COALESCE(m.rating, 0)",
            "pick_status" => "COALESCE(m.pick_status, 0)",
            "modified_time" => "f.modified_time",
            _ => "COALESCE(f.capture_time, f.modified_time)",
        };
        let order = if sort_order == "asc" { "ASC" } else { "DESC" };

        sql.push_str(&format!(" ORDER BY {} {}", sort_col, order));

        // Execute
        let mut stmt = conn
            .prepare(&sql)
            .map_err(|e| format!("Prepare list query failed: {}", e))?;

        let param_refs: Vec<&dyn rusqlite::types::ToSql> = param_values.iter().map(|p| p.as_ref()).collect();

        let rows = stmt
            .query_map(param_refs.as_slice(), Self::row_to_entry)
            .map_err(|e| format!("List query failed: {}", e))?;

        let mut results = Vec::new();
        for row in rows {
            results.push(row.map_err(|e| format!("Row mapping failed: {}", e))?);
        }

        Ok(results)
    }

    /// Delete file record by path(s). Returns count deleted.
    pub fn delete_by_paths(conn: &Connection, paths: &[String]) -> Result<usize, String> {
        let mut count = 0;
        for path in paths {
            let affected = conn
                .execute("DELETE FROM files WHERE path = ?1", params![path])
                .map_err(|e| format!("Failed to delete {}: {}", path, e))?;
            count += affected;
        }
        Ok(count)
    }

    /// Get statistics for a folder (counts by type, pick status)
    #[allow(dead_code)]
    pub fn get_folder_stats(
        conn: &Connection,
        folder_path: &str,
    ) -> Result<FolderStats, String> {
        let prefix = format!("{}/", folder_path.trim_end_matches('/'));
        let pattern = format!("{}%", &prefix);

        let total: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM files WHERE path LIKE ?1 AND path NOT LIKE ?2 || '%/' || '%'",
                params![&pattern, &prefix],
                |row| row.get(0),
            )
            .map_err(|e| format!("Stats query failed: {}", e))?;

        let picked: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM files f
                 LEFT JOIN file_metadata m ON f.id = m.file_id
                 WHERE f.path LIKE ?1 AND f.path NOT LIKE ?2 || '%/' || '%'
                 AND m.pick_status = 1",
                params![&pattern, &prefix],
                |row| row.get(0),
            )
            .map_err(|e| format!("Stats query failed: {}", e))?;

        let rejected: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM files f
                 LEFT JOIN file_metadata m ON f.id = m.file_id
                 WHERE f.path LIKE ?1 AND f.path NOT LIKE ?2 || '%/' || '%'
                 AND m.pick_status = 2",
                params![&pattern, &prefix],
                |row| row.get(0),
            )
            .map_err(|e| format!("Stats query failed: {}", e))?;

        Ok(FolderStats {
            total: total as usize,
            picked: picked as usize,
            rejected: rejected as usize,
        })
    }

    /// Search using FTS5
    pub fn search_fts(
        conn: &Connection,
        query: &str,
        limit: usize,
    ) -> Result<Vec<(FileEntry, f64)>, String> {
        let sql = format!(
            "SELECT f.*, m.pick_status, m.rating, m.color_label, fts.rank
             FROM files_fts fts
             JOIN files f ON f.id = fts.rowid
             LEFT JOIN file_metadata m ON f.id = m.file_id
             WHERE files_fts MATCH ?1
             ORDER BY rank
             LIMIT {}",
            limit
        );

        let mut stmt = conn.prepare(&sql).map_err(|e| format!("FTS prepare: {}", e))?;

        let rows = stmt
            .query_map(params![query], |row| {
                let entry = Self::row_to_entry(row)?;
                let rank: f64 = row.get(column_count(row) - 1)?;
                Ok((entry, rank))
            })
            .map_err(|e| format!("FTS query failed: {}", e))?;

        let mut results = Vec::new();
        for row in rows {
            results.push(row.map_err(|e| format!("FTS row: {}", e))?);
        }

        Ok(results)
    }

    /// Update pairing info for a file
    pub fn update_pairing(
        conn: &Connection,
        path: &str,
        pair_path: Option<&str>,
        pair_type: &str,
    ) -> Result<(), String> {
        conn.execute(
            "UPDATE files SET raw_pair_path = ?1, pair_type = ?2 WHERE path = ?3",
            params![pair_path, pair_type, path],
        )
        .map_err(|e| format!("Update pairing failed for {}: {}", path, e))?;
        Ok(())
    }

    /// Update thumbnail hash for a file
    pub fn update_thumbnail_hash(
        conn: &Connection,
        path: &str,
        hash: &str,
    ) -> Result<(), String> {
        conn.execute(
            "UPDATE files SET thumbnail_hash = ?1 WHERE path = ?2",
            params![hash, path],
        )
        .map_err(|e| format!("Update thumbnail hash failed: {}", e))?;
        Ok(())
    }

    /// Upsert user metadata (pick_status, rating, color_label)
    pub fn upsert_metadata(conn: &Connection, file_id: i64, metadata: &FileMetadata) -> Result<(), String> {
        conn.execute(
            "INSERT INTO file_metadata (file_id, pick_status, rating, color_label, last_viewed_time, edited)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)
             ON CONFLICT(file_id) DO UPDATE SET
                pick_status=excluded.pick_status,
                rating=excluded.rating,
                color_label=excluded.color_label,
                last_viewed_time=excluded.last_viewed_time,
                edited=excluded.edited",
            params![
                file_id,
                metadata.pick_status,
                metadata.rating,
                metadata.color_label,
                metadata.last_viewed_time,
                metadata.edited as i32,
            ],
        )
        .map_err(|e| format!("Upsert metadata failed for {}: {}", file_id, e))?;
        Ok(())
    }

    /// Get metadata for a file
    pub fn get_metadata(conn: &Connection, file_id: i64) -> Result<Option<FileMetadata>, String> {
        let mut stmt = conn
            .prepare(
                "SELECT file_id, pick_status, rating, color_label, last_viewed_time, edited
                 FROM file_metadata WHERE file_id = ?1",
            )
            .map_err(|e| format!("Prepare metadata query: {}", e))?;

        let mut rows = stmt
            .query_map(params![file_id], |row| {
                Ok(FileMetadata {
                    file_id: row.get(0)?,
                    pick_status: row.get(1)?,
                    rating: row.get(2)?,
                    color_label: row.get(3)?,
                    last_viewed_time: row.get(4)?,
                    edited: row.get::<_, i32>(5)? != 0,
                })
            })
            .map_err(|e| format!("Metadata query failed: {}", e))?;

        match rows.next() {
            Some(result) => Ok(Some(result.map_err(|e| format!("Row: {}", e))?)),
            None => Ok(None),
        }
    }

    /// Set pick status for multiple files at once
    pub fn set_pick_status_bulk(
        conn: &Connection,
        file_ids: &[i64],
        status: i32,
    ) -> Result<(), String> {
        for id in file_ids {
            conn.execute(
                "INSERT INTO file_metadata (file_id, pick_status) VALUES (?1, ?2)
                 ON CONFLICT(file_id) DO UPDATE SET pick_status=excluded.pick_status",
                params![id, status],
            )
            .map_err(|e| format!("Set pick status failed for {}: {}", id, e))?;
        }
        Ok(())
    }

    /// Get all unique camera models in the database
    #[allow(dead_code)]
    pub fn get_camera_models(conn: &Connection) -> Result<Vec<String>, String> {
        let mut stmt = conn
            .prepare("SELECT DISTINCT camera_model FROM files WHERE camera_model IS NOT NULL ORDER BY camera_model")
            .map_err(|e| format!("Prepare: {}", e))?;

        let rows = stmt
            .query_map([], |row| row.get(0))
            .map_err(|e| format!("Query: {}", e))?;

        let mut results = Vec::new();
        for row in rows {
            let val: String = row.map_err(|e| format!("Row: {}", e))?;
            results.push(val);
        }
        Ok(results)
    }

    /// Helper to map a rusqlite Row to FileEntry
    fn row_to_entry(row: &rusqlite::Row) -> rusqlite::Result<FileEntry> {
        // Column indices: 0-28 are files.*, 29-31 are metadata fields
        Ok(FileEntry {
            id: row.get(0)?,
            path: row.get(1)?,
            filename: row.get(2)?,
            extension: row.get(3)?,
            file_size: row.get(4)?,
            width: row.get(5)?,
            height: row.get(6)?,
            aspect_ratio: row.get(7)?,
            orientation: row.get(8)?,
            file_type: row.get(9)?,
            modified_time: row.get(10)?,
            capture_time: row.get(11)?,
            capture_year: row.get(12)?,
            capture_month: row.get(13)?,
            capture_day: row.get(14)?,
            camera_model: row.get(15)?,
            lens_model: row.get(16)?,
            focal_length: row.get(17)?,
            aperture: row.get(18)?,
            shutter_speed: row.get(19)?,
            iso: row.get(20)?,
            exposure_bias: row.get(21)?,
            white_balance: row.get(22)?,
            flash_fired: row.get::<_, Option<i32>>(23)?.map(|v| v != 0),
            gps_lat: row.get(24)?,
            gps_lng: row.get(25)?,
            gps_alt: row.get(26)?,
            copyright: row.get(27)?,
            software: row.get(28)?,
            raw_pair_path: row.get(29)?,
            pair_type: row.get(30)?,
            thumbnail_hash: row.get(31)?,
            indexed_at: row.get(32)?,
            pick_status: row.get(33)?,
            rating: row.get(34)?,
            color_label: row.get(35)?,
        })
    }
}

/// Simple stats for a folder
#[derive(Debug, Clone)]
#[allow(dead_code)]
pub struct FolderStats {
    pub total: usize,
    pub picked: usize,
    pub rejected: usize,
}

/// Need to know how many columns are in our row
fn column_count(row: &rusqlite::Row) -> usize {
    // The FTS query returns all files columns + metadata columns + rank
    // We use a pragmatic approach: just try to get columns
    row.as_ref().column_count()
}
