-- Lens Initial Schema
-- Creates all core tables for P0 MVP

-- Files table: EXIF metadata and file properties
CREATE TABLE IF NOT EXISTS files (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    path TEXT NOT NULL UNIQUE,
    filename TEXT NOT NULL,
    extension TEXT NOT NULL,
    file_size INTEGER NOT NULL DEFAULT 0,
    width INTEGER,
    height INTEGER,
    aspect_ratio REAL,
    orientation INTEGER DEFAULT 1,
    file_type TEXT NOT NULL DEFAULT 'other',
    modified_time INTEGER NOT NULL,
    capture_time TEXT,
    capture_year INTEGER,
    capture_month INTEGER,
    capture_day INTEGER,
    camera_model TEXT,
    lens_model TEXT,
    focal_length TEXT,
    aperture TEXT,
    shutter_speed TEXT,
    iso INTEGER,
    exposure_bias TEXT,
    white_balance TEXT,
    flash_fired INTEGER DEFAULT 0,
    gps_lat REAL,
    gps_lng REAL,
    gps_alt REAL,
    copyright TEXT,
    software TEXT,
    raw_pair_path TEXT,
    pair_type TEXT,
    thumbnail_hash TEXT,
    indexed_at INTEGER NOT NULL DEFAULT (unixepoch())
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_files_path ON files(path);
CREATE INDEX IF NOT EXISTS idx_files_folder ON files(path);
CREATE INDEX IF NOT EXISTS idx_files_capture_time ON files(capture_time);
CREATE INDEX IF NOT EXISTS idx_files_camera_model ON files(camera_model);
CREATE INDEX IF NOT EXISTS idx_files_lens_model ON files(lens_model);
CREATE INDEX IF NOT EXISTS idx_files_file_type ON files(file_type);
CREATE INDEX IF NOT EXISTS idx_files_pair_type ON files(pair_type);
CREATE INDEX IF NOT EXISTS idx_files_modified_time ON files(modified_time);
CREATE INDEX IF NOT EXISTS idx_files_gps ON files(gps_lat, gps_lng);

-- User-applied metadata (flags, ratings, color labels)
CREATE TABLE IF NOT EXISTS file_metadata (
    file_id INTEGER PRIMARY KEY REFERENCES files(id) ON DELETE CASCADE,
    pick_status INTEGER DEFAULT 0,
    rating INTEGER DEFAULT 0 CHECK(rating >= 0 AND rating <= 10),
    color_label INTEGER DEFAULT 0 CHECK(color_label >= 0 AND color_label <= 5),
    last_viewed_time INTEGER,
    edited INTEGER DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_metadata_pick_status ON file_metadata(pick_status);
CREATE INDEX IF NOT EXISTS idx_metadata_rating ON file_metadata(rating);
CREATE INDEX IF NOT EXISTS idx_metadata_color_label ON file_metadata(color_label);

-- Keywords vocabulary
CREATE TABLE IF NOT EXISTS keywords (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE
);

-- Photo-keyword junction table
CREATE TABLE IF NOT EXISTS photo_keywords (
    file_id INTEGER NOT NULL REFERENCES files(id) ON DELETE CASCADE,
    keyword_id INTEGER NOT NULL REFERENCES keywords(id) ON DELETE CASCADE,
    PRIMARY KEY (file_id, keyword_id)
);

CREATE INDEX IF NOT EXISTS idx_photo_keywords_keyword ON photo_keywords(keyword_id);
CREATE INDEX IF NOT EXISTS idx_photo_keywords_file ON photo_keywords(file_id);

-- Smart collections (saved filters)
CREATE TABLE IF NOT EXISTS smart_collections (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    rules_json TEXT NOT NULL,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    last_refresh_time INTEGER
);

-- Smart collection cache (for performance)
CREATE TABLE IF NOT EXISTS smart_collection_cache (
    collection_id INTEGER NOT NULL REFERENCES smart_collections(id) ON DELETE CASCADE,
    file_id INTEGER NOT NULL REFERENCES files(id) ON DELETE CASCADE,
    PRIMARY KEY (collection_id, file_id)
);

-- FTS5 full-text search virtual table
CREATE VIRTUAL TABLE IF NOT EXISTS files_fts USING fts5(
    filename,
    camera_model,
    lens_model,
    copyright,
    software,
    content='files',
    content_rowid='id',
    tokenize='unicode61'
);

-- Triggers to keep FTS5 in sync with files table
CREATE TRIGGER IF NOT EXISTS files_ai AFTER INSERT ON files BEGIN
    INSERT INTO files_fts(rowid, filename, camera_model, lens_model, copyright, software)
    VALUES (new.id, new.filename, new.camera_model, new.lens_model, new.copyright, new.software);
END;

CREATE TRIGGER IF NOT EXISTS files_ad AFTER DELETE ON files BEGIN
    INSERT INTO files_fts(files_fts, rowid, filename, camera_model, lens_model, copyright, software)
    VALUES('delete', old.id, old.filename, old.camera_model, old.lens_model, old.copyright, old.software);
END;

CREATE TRIGGER IF NOT EXISTS files_au AFTER UPDATE ON files BEGIN
    INSERT INTO files_fts(files_fts, rowid, filename, camera_model, lens_model, copyright, software)
    VALUES('delete', old.id, old.filename, old.camera_model, old.lens_model, old.copyright, old.software);
    INSERT INTO files_fts(rowid, filename, camera_model, lens_model, copyright, software)
    VALUES (new.id, new.filename, new.camera_model, new.lens_model, new.copyright, new.software);
END;
