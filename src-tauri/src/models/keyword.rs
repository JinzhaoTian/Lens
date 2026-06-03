use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Keyword {
    pub id: Option<i64>,
    pub name: String,
    pub photo_count: Option<i32>,
}
