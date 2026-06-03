use rusqlite::{Connection, Result as SqliteResult};
use std::path::Path;
use std::sync::{Arc, Mutex};

pub type DbPool = Arc<Mutex<Connection>>;

/// Initialize a SQLite connection with optimal settings for Lens.
/// Enables WAL mode, foreign keys, and sets busy timeout.
pub fn init_connection(db_path: &Path) -> SqliteResult<Connection> {
    // Ensure parent directory exists
    if let Some(parent) = db_path.parent() {
        std::fs::create_dir_all(parent).ok();
    }

    let conn = Connection::open(db_path)?;

    // Performance and integrity pragmas
    conn.execute_batch(
        "
        PRAGMA journal_mode=WAL;
        PRAGMA foreign_keys=ON;
        PRAGMA busy_timeout=5000;
        PRAGMA synchronous=NORMAL;
        PRAGMA cache_size=-8000;       -- 8MB page cache
        PRAGMA temp_store=MEMORY;
        PRAGMA mmap_size=268435456;    -- 256MB memory-mapped I/O
        ",
    )?;

    Ok(conn)
}

/// Create a shared DB pool (single connection for MVP).
/// Thread-safe via Arc<Mutex<Connection>>.
pub fn create_pool(db_path: &Path) -> SqliteResult<DbPool> {
    let conn = init_connection(db_path)?;
    Ok(Arc::new(Mutex::new(conn)))
}

/// Acquire the DB lock and execute a closure with the connection.
/// Helper to reduce boilerplate in command handlers.
pub fn with_db<F, T>(pool: &DbPool, f: F) -> Result<T, String>
where
    F: FnOnce(&Connection) -> Result<T, String>,
{
    let conn = pool
        .lock()
        .map_err(|e| format!("Failed to acquire DB lock: {}", e))?;
    f(&*conn)
}
