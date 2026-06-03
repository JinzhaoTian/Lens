//! FTS5 full-text search helpers.
//! Will be expanded with query building in a future iteration.
#![allow(dead_code)]

/// Build a sanitized FTS5 query string from user input.
pub fn sanitize_fts_query(input: &str) -> String {
    // Escape special FTS5 characters and trim
    let sanitized = input
        .replace('*', "")
        .replace('"', "")
        .replace('\'', "")
        .trim()
        .to_string();

    // Add wildcard suffix for prefix matching
    if !sanitized.is_empty() {
        format!("{}*", sanitized)
    } else {
        sanitized
    }
}
