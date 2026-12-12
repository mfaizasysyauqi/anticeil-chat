//! Data layer CV: decoding payload JSON menjadi input domain dan encoding
//! hasil domain kembali menjadi JSON.

use serde::Deserialize;
use serde_json::{json, Value};

use crate::features::copilot::domain::cv_parser::{
    self, summary::build_heuristic_cv_summary, CvTextInput,
};

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CvExtractPayload {
    pub raw_text: Option<String>,
    pub file_base64: Option<String>,
    pub file_name: Option<String>,
    pub mime_type: Option<String>,
}

pub fn extract(payload: CvExtractPayload) -> Value {
    let input = CvTextInput {
        raw_text: payload.raw_text.as_deref(),
        file_base64: payload.file_base64.as_deref(),
        file_name: payload.file_name.as_deref(),
        mime_type: payload.mime_type.as_deref(),
    };

    json!({ "text": cv_parser::extract_raw_cv_text(&input) })
}

pub fn summarize(payload: &Value) -> Value {
    let text = payload.get("text").and_then(Value::as_str).unwrap_or_default();
    let file_name = payload.get("fileName").and_then(Value::as_str);
    build_heuristic_cv_summary(text, file_name)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_from_payload_json() {
        let payload: CvExtractPayload =
            serde_json::from_value(json!({ "rawText": "Halo CV" })).expect("payload");
        assert_eq!(extract(payload)["text"], "Halo CV");
    }

    #[test]
    fn summarizes_from_payload_json() {
        let summary = summarize(&json!({ "text": "Budi\nEngineer", "fileName": "cv.pdf" }));
        assert_eq!(summary["headline"], "Budi");
        assert_eq!(summary["fileName"], "cv.pdf");
    }
}
