//! Presentation layer content policy: event `compute.request` untuk op
//! `content.*` menjadi `compute.result`.

use serde_json::Value;

use crate::core::error::{ComputeError, ComputeResult};
use crate::features::users::data::content_policy_payload::{
    self, ClassifyPayload, SpamPayload,
};

pub fn handle(op: &str, payload: Value) -> ComputeResult<Value> {
    match op {
        "content.detect_spam" => {
            let payload: SpamPayload = serde_json::from_value(payload)
                .map_err(|error| ComputeError::InvalidPayload(error.to_string()))?;
            Ok(content_policy_payload::detect_spam(payload))
        }
        "content.classify_sensitivity" => {
            let payload: ClassifyPayload = serde_json::from_value(payload)
                .map_err(|error| ComputeError::InvalidPayload(error.to_string()))?;
            Ok(content_policy_payload::classify(payload))
        }
        _ => Err(ComputeError::InvalidPayload(format!(
            "unknown content op: {op}"
        ))),
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn dispatches_spam_detection() {
        let result = handle("content.detect_spam", json!({ "content": "free nitro" }))
            .expect("spam");
        assert_eq!(result["spam"], true);
    }

    #[test]
    fn dispatches_sensitivity_classification() {
        let result = handle(
            "content.classify_sensitivity",
            json!({ "content": "[gore]", "attachments": [] }),
        )
        .expect("classify");
        assert_eq!(result["sensitivity"], "graphic");
    }

    #[test]
    fn rejects_unknown_content_ops() {
        assert!(handle("content.unknown", json!({})).is_err());
    }
}
