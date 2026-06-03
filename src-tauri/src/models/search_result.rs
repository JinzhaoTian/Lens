use serde::{Deserialize, Serialize};
use super::file_entry::FileEntry;

/// Result from FTS5 full-text search
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
#[allow(dead_code)]
pub struct SearchResult {
    pub file: FileEntry,
    pub rank: f64,          // FTS5 relevance rank
    pub snippet: String,    // Matching snippet from FTS5
}
