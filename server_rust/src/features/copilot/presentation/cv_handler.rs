//! Presentation layer CV: menerima event `compute.request` untuk op `cv.*`,
//! memanggil data layer, dan mengembalikan `compute.result`.

use serde_json::Value;

use crate::core::error::{ComputeError, ComputeResult};
use crate::features::copilot::data::cv_payload::{self, CvExtractPayload};

pub fn handle(op: &str, payload: Value) -> ComputeResult<Value> {
    match op {
        "cv.extract" => {
            let payload: CvExtractPayload = serde_json::from_value(payload)
                .map_err(|error| ComputeError::InvalidPayload(error.to_string()))?;
            Ok(cv_payload::extract(payload))
        }
        "cv.summary" => Ok(cv_payload::summarize(&payload)),
        _ => Err(ComputeError::InvalidPayload(format!("unknown cv op: {op}"))),
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn dispatches_cv_extract() {
        let extracted = handle("cv.extract", json!({ "rawText": "Halo CV" })).expect("extract");
        assert_eq!(extracted["text"], "Halo CV");
    }

    #[test]
    fn dispatches_cv_summary() {
        let summarized = handle("cv.summary", json!({ "text": "Budi\nEngineer" })).expect("summary");
        assert_eq!(summarized["headline"], "Budi");
    }

    #[test]
    fn rejects_unknown_cv_ops() {
        assert!(handle("cv.unknown", json!({})).is_err());
    }
}
