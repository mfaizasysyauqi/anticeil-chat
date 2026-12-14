//! Data layer media: decoding payload JSON menjadi input domain dan encoding
//! hasil deteksi kembali menjadi JSON.

use serde::Deserialize;
use serde_json::{json, Value};

use crate::features::media::domain::file_signature::{self, FileCategory};

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DetectTypePayload {
    #[serde(default)]
    pub head_bytes: Vec<u8>,
    pub declared_mime: Option<String>,
    pub filename: Option<String>,
}

pub fn detect_type(payload: DetectTypePayload) -> Value {
    let detected = file_signature::detect(&payload.head_bytes);
    let declared = payload.declared_mime.as_deref().and_then(normalize_mime);

    let matches_declared = match (declared.as_deref(), detected.mime) {
        (Some(declared), Some(mime)) => Some(mime_matches(declared, mime)),
        _ => None,
    };

    json!({
        "detectedMime": detected.mime,
        "extension": detected.extension,
        "category": detected.category.as_str(),
        "matchesDeclared": matches_declared,
        "declaredMime": declared,
        "isExecutable": detected.category == FileCategory::Executable,
        "isText": detected.category == FileCategory::Text,
        "filename": payload.filename,
    })
}

fn normalize_mime(raw: &str) -> Option<String> {
    let base = raw.split(';').next().unwrap_or("").trim().to_lowercase();
    if base.is_empty()
        || base == "application/octet-stream"
        || base == "binary/octet-stream"
        || base == "*/*"
    {
        return None;
    }

    Some(match base.as_str() {
        "image/jpg" => "image/jpeg".to_string(),
        "audio/mp3" | "audio/mpeg3" => "audio/mpeg".to_string(),
        "audio/x-wav" => "audio/wav".to_string(),
        "application/x-pdf" => "application/pdf".to_string(),
        "text/json" => "application/json".to_string(),
        _ => base,
    })
}

fn mime_matches(declared: &str, detected: &str) -> bool {
    if declared == detected {
        return true;
    }

    match detected {
        "text/plain" => declared.starts_with("text/"),
        "application/zip" => {
            declared.contains("zip")
                || declared.contains("officedocument")
                || declared.contains("epub")
        }
        "video/webm" => declared == "audio/webm",
        "video/mp4" => declared == "audio/mp4" || declared == "video/m4v",
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_png_from_payload_json() {
        let payload: DetectTypePayload = serde_json::from_value(json!({
            "headBytes": [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A],
            "declaredMime": "image/png",
            "filename": "cat.png"
        }))
        .expect("payload");

        let result = detect_type(payload);
        assert_eq!(result["detectedMime"], "image/png");
        assert_eq!(result["category"], "image");
        assert_eq!(result["matchesDeclared"], true);
        assert_eq!(result["isExecutable"], false);
    }

    #[test]
    fn flags_spoofed_media_as_mismatch() {
        let payload: DetectTypePayload = serde_json::from_value(json!({
            "headBytes": [60, 104, 116, 109, 108, 62],
            "declaredMime": "image/png"
        }))
        .expect("payload");

        let result = detect_type(payload);
        assert_eq!(result["detectedMime"], "text/html");
        assert_eq!(result["matchesDeclared"], false);
    }

    #[test]
    fn normalizes_common_mime_aliases() {
        let payload: DetectTypePayload = serde_json::from_value(json!({
            "headBytes": [0xFF, 0xD8, 0xFF, 0xE0],
            "declaredMime": "image/jpg"
        }))
        .expect("payload");

        let result = detect_type(payload);
        assert_eq!(result["detectedMime"], "image/jpeg");
        assert_eq!(result["matchesDeclared"], true);
    }

    #[test]
    fn generic_declared_mime_has_no_match_verdict() {
        let payload: DetectTypePayload = serde_json::from_value(json!({
            "headBytes": [0x25, 0x50, 0x44, 0x46, 0x2D],
            "declaredMime": "application/octet-stream"
        }))
        .expect("payload");

        let result = detect_type(payload);
        assert_eq!(result["detectedMime"], "application/pdf");
        assert_eq!(result["matchesDeclared"], Value::Null);
    }

    #[test]
    fn reports_executables() {
        let payload: DetectTypePayload = serde_json::from_value(json!({
            "headBytes": [0x4D, 0x5A, 0x90, 0x00]
        }))
        .expect("payload");

        let result = detect_type(payload);
        assert_eq!(result["isExecutable"], true);
        assert_eq!(result["matchesDeclared"], Value::Null);
    }
}
