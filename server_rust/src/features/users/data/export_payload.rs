//! Data layer users: payload generik untuk redaksi paket ekspor.

use serde_json::{json, Value};

use crate::features::users::domain::export_redaction;

pub fn redact_export(payload: &Value) -> Value {
    let record = payload.get("record").unwrap_or(&Value::Null);
    json!({ "record": export_redaction::redact(record) })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn redacts_record_from_payload() {
        let result = redact_export(&json!({
            "record": { "account": { "passwordHash": "x", "email": "a@b.c" } }
        }));

        assert_eq!(result, json!({ "record": { "account": { "email": "a@b.c" } } }));
    }

    #[test]
    fn missing_record_becomes_null() {
        assert_eq!(redact_export(&json!({})), json!({ "record": null }));
    }
}
