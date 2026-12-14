//! Presentation layer users: event `compute.request` untuk op `users.*`
//! menjadi `compute.result`.

use serde_json::Value;

use crate::core::error::{ComputeError, ComputeResult};
use crate::features::users::data::export_payload;

pub fn handle(op: &str, payload: Value) -> ComputeResult<Value> {
    match op {
        "users.redact_export" => Ok(export_payload::redact_export(&payload)),
        _ => Err(ComputeError::InvalidPayload(format!(
            "unknown users op: {op}"
        ))),
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn dispatches_export_redaction() {
        let result = handle(
            "users.redact_export",
            json!({ "record": { "token": "x", "userId": "u1" } }),
        )
        .expect("redact");

        assert_eq!(result["record"], json!({ "userId": "u1" }));
    }

    #[test]
    fn rejects_unknown_users_ops() {
        assert!(handle("users.unknown", json!({})).is_err());
    }
}
