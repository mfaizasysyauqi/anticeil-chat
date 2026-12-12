//! Pipeline ekstraksi teks CV: DOCX/PDF/teks mentah menjadi teks bersih.
//! Ini murni komputasi CPU (inflate, scan byte, regex) sehingga dijalankan di
//! worker Rust, sementara IO (LLM, cache) tetap di Elixir.

pub mod docx;
pub mod pdf;
pub mod summary;
pub mod text;

use serde::Deserialize;
use serde_json::{json, Value};

use crate::core::error::{ComputeError, ComputeResult};

use self::text::{clean_extracted_text, decode_base64, truncate_chars};

const MAX_TEXT_CHARS: usize = 24_000;
const MIN_STRUCTURED_CHARS: usize = 20;

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CvExtractInput {
    pub raw_text: Option<String>,
    pub file_base64: Option<String>,
    pub file_name: Option<String>,
    pub mime_type: Option<String>,
}

pub fn dispatch(op: &str, payload: Value) -> ComputeResult<Value> {
    match op {
        "cv.extract" => {
            let input: CvExtractInput = serde_json::from_value(payload)
                .map_err(|error| ComputeError::InvalidPayload(error.to_string()))?;
            Ok(json!({ "text": extract_raw_cv_text(&input) }))
        }
        "cv.summary" => {
            let text = payload.get("text").and_then(Value::as_str).unwrap_or_default();
            let file_name = payload.get("fileName").and_then(Value::as_str);
            Ok(summary::build_heuristic_cv_summary(text, file_name))
        }
        _ => Err(ComputeError::InvalidPayload(format!("unknown cv op: {op}"))),
    }
}

pub fn extract_raw_cv_text(input: &CvExtractInput) -> String {
    if let Some(raw) = input.raw_text.as_deref() {
        if !raw.trim().is_empty() {
            return truncate_chars(&clean_extracted_text(raw), MAX_TEXT_CHARS);
        }
    }

    let Some(file_base64) = input.file_base64.as_deref() else {
        return String::new();
    };
    let Some(buffer) = decode_base64(strip_data_url(file_base64).trim()) else {
        return String::new();
    };

    let lower_name = input.file_name.as_deref().unwrap_or_default().to_lowercase();
    let lower_mime = input.mime_type.as_deref().unwrap_or_default().to_lowercase();

    let is_docx = lower_name.ends_with(".docx")
        || lower_mime.contains("wordprocessingml")
        || buffer.starts_with(&[0x50, 0x4B, 0x03, 0x04]);
    let is_pdf = lower_name.ends_with(".pdf")
        || lower_mime.contains("pdf")
        || buffer.starts_with(b"%PDF-");

    if is_docx {
        let text = docx::extract_text_from_docx_buffer(&buffer);
        if text.chars().count() >= MIN_STRUCTURED_CHARS {
            return truncate_chars(&text, MAX_TEXT_CHARS);
        }
    } else if is_pdf {
        let text = pdf::extract_text_from_pdf_buffer(&buffer);
        if text.chars().count() >= MIN_STRUCTURED_CHARS {
            return truncate_chars(&text, MAX_TEXT_CHARS);
        }
    }

    plain_fallback(&buffer)
}

fn plain_fallback(buffer: &[u8]) -> String {
    truncate_chars(
        &clean_extracted_text(&String::from_utf8_lossy(buffer)),
        MAX_TEXT_CHARS,
    )
}

fn strip_data_url(value: &str) -> &str {
    let trimmed = value.trim();
    match trimmed.find(";base64,") {
        Some(index) if trimmed.starts_with("data:") => &trimmed[index + ";base64,".len()..],
        _ => trimmed,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn prefers_raw_text_and_cleans_it() {
        let input = CvExtractInput {
            raw_text: Some("  Halo\r\n\r\n\r\nCV  ".to_string()),
            ..Default::default()
        };
        assert_eq!(extract_raw_cv_text(&input), "Halo\n\nCV");
    }

    #[test]
    fn decodes_base64_plain_text_fallback() {
        let input = CvExtractInput {
            file_base64: Some("data:text/plain;base64,SGVsbG8gQ1Y=".to_string()),
            file_name: Some("cv.txt".to_string()),
            ..Default::default()
        };
        assert_eq!(extract_raw_cv_text(&input), "Hello CV");
    }

    #[test]
    fn returns_empty_without_input() {
        assert_eq!(extract_raw_cv_text(&CvExtractInput::default()), "");
    }

    #[test]
    fn dispatch_routes_cv_ops() {
        let extracted = dispatch("cv.extract", json!({ "rawText": "Halo CV" })).expect("extract");
        assert_eq!(extracted["text"], "Halo CV");

        let summarized = dispatch("cv.summary", json!({ "text": "Budi\nEngineer" })).expect("summary");
        assert_eq!(summarized["headline"], "Budi");

        assert!(dispatch("cv.unknown", json!({})).is_err());
    }
}
