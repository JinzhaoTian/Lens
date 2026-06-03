use rusqlite::Connection;

/// Run all pending migrations.
/// Uses a `_migrations` table to track which migrations have been applied.
pub fn run_migrations(conn: &Connection) -> Result<(), String> {
    // Create migration tracking table if it doesn't exist
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS _migrations (
            version INTEGER PRIMARY KEY,
            applied_at TEXT NOT NULL DEFAULT (datetime('now'))
        );",
    )
    .map_err(|e| format!("Failed to create _migrations table: {}", e))?;

    // Get current migration version
    let current_version: i32 = conn
        .query_row(
            "SELECT COALESCE(MAX(version), 0) FROM _migrations",
            [],
            |row| row.get(0),
        )
        .map_err(|e| format!("Failed to query migration version: {}", e))?;

    // Apply any new migrations
    let migrations = get_migrations();
    for (version, sql) in &migrations {
        if *version > current_version {
            conn.execute_batch(sql)
                .map_err(|e| format!("Migration {} failed: {}", version, e))?;
            conn.execute(
                "INSERT INTO _migrations (version) VALUES (?1)",
                [version],
            )
            .map_err(|e| format!("Failed to record migration {}: {}", version, e))?;
            log::info!("Applied migration {}", version);
        }
    }

    Ok(())
}

/// Return all migrations sorted by version number.
/// Each migration is a (version_number, sql) tuple.
fn get_migrations() -> Vec<(i32, &'static str)> {
    vec![(1, include_str!("migrations/001_initial.sql"))]
}
