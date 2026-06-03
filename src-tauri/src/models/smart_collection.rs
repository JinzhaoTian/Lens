use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SmartCollection {
    pub id: Option<i64>,
    pub name: String,
    pub rules_json: String,  // JSON-encoded filter criteria
    pub created_at: Option<i64>,
    pub last_refresh_time: Option<i64>,
    pub cached_count: Option<i32>,
}
