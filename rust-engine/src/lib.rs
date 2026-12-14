//! HEILOS InfraWeave native analysis engine. All functions are deterministic and local.
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use serde_json::Value;

pub mod classifier;
pub mod geography;
pub mod scoring;
pub mod similarity;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct InteropResult {
    pub score: u32,
    pub classification: String,
}

/// Validate a portable workspace object before bulk processing.
pub fn validate_workspace(value: &Value) -> Result<(), String> {
    let object = value.as_object().ok_or("workspace root must be a JSON object")?;
    if object.get("app").and_then(Value::as_str) != Some("HEILOS InfraWeave") {
        return Err("app must equal HEILOS InfraWeave".into());
    }
    if object.get("schemaVersion").and_then(Value::as_u64) != Some(1) {
        return Err("only schemaVersion 1 is supported".into());
    }
    for key in ["reports", "assets", "departments", "workOrders"] {
        if !object.get(key).map(Value::is_array).unwrap_or(false) {
            return Err(format!("{key} must be an array"));
        }
    }
    Ok(())
}

pub fn parse_reference_time(value: &str) -> Result<DateTime<Utc>, String> {
    DateTime::parse_from_rfc3339(value)
        .map(|dt| dt.with_timezone(&Utc))
        .map_err(|err| format!("invalid reference timestamp: {err}"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn validates_versioned_workspace() {
        let good = json!({"app":"HEILOS InfraWeave","schemaVersion":1,"reports":[],"assets":[],"departments":[],"workOrders":[]});
        assert!(validate_workspace(&good).is_ok());
        assert!(validate_workspace(&json!({"app":"other"})).is_err());
    }
}
