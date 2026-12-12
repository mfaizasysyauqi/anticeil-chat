//! Domain CV parser: ekstraksi teks dari DOCX/PDF/teks mentah menjadi teks
//! bersih. Murni komputasi CPU tanpa pengetahuan tentang envelope event.

pub mod docx;
pub mod pdf;
pub mod summary;
pub mod text;

use self::text::{clean_extracted_text, decode_base64, truncate_chars};

pub const MAX_TEXT_CHARS: usize = 24_000;
const MIN_STRUCTURED_CHARS: usize = 20;

#[derive(Debug, Default)]
pub struct CvTextInput<'a> {
    pub raw_text: Option<&'a str>,
    pub file_base64: Option<&'a str>,
    pub file_name: Option<&'a str>,
    pub mime_type: Option<&'a str>,
}

pub fn extract_raw_cv_text(input: &CvTextInput<'_>) -> String {
    if let Some(raw) = input.raw_text {
        if !raw.trim().is_empty() {
            return truncate_chars(&clean_extracted_text(raw), MAX_TEXT_CHARS);
        }
    }

    let Some(file_base64) = input.file_base64 else {
        return String::new();
    };
    let Some(buffer) = decode_base64(strip_data_url(file_base64).trim()) else {
        return String::new();
    };

    let lower_name = input.file_name.unwrap_or_default().to_lowercase();
    let lower_mime = input.mime_type.unwrap_or_default().to_lowercase();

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
        let input = CvTextInput {
            raw_text: Some("  Halo\r\n\r\n\r\nCV  "),
            ..Default::default()
        };
        assert_eq!(extract_raw_cv_text(&input), "Halo\n\nCV");
    }

    #[test]
    fn decodes_base64_plain_text_fallback() {
        let input = CvTextInput {
            file_base64: Some("data:text/plain;base64,SGVsbG8gQ1Y="),
            file_name: Some("cv.txt"),
            ..Default::default()
        };
        assert_eq!(extract_raw_cv_text(&input), "Hello CV");
    }

    #[test]
    fn returns_empty_without_input() {
        assert_eq!(extract_raw_cv_text(&CvTextInput::default()), "");
    }
}
