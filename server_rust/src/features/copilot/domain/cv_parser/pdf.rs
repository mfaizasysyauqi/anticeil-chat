//! Ekstraksi teks dari buffer PDF: scan stream, inflate FlateDecode, lalu ambil
//! operator teks `Tj` / `TJ`. Port dari `Anticeil.Features.Copilot.CvParser`.

use std::io::Read;
use std::sync::OnceLock;

use flate2::read::ZlibDecoder;
use regex::Regex;

use super::docx::inflate_raw;
use super::text::clean_extracted_text;

pub fn extract_text_from_pdf_buffer(buf: &[u8]) -> String {
    let collected = scan_pdf_streams(buf, 0, Vec::new());
    let collected = if collected.is_empty() {
        extract_text_operators(&String::from_utf8_lossy(buf))
    } else {
        collected
    };
    clean_extracted_text(&collected.join(" "))
}

fn scan_pdf_streams(buf: &[u8], start: usize, mut collected: Vec<String>) -> Vec<String> {
    let mut cursor = start;
    while cursor < buf.len() {
        let rest = &buf[cursor..];
        let Some(stream_rel) = find_bytes(rest, b"stream") else {
            return collected;
        };
        let stream_index = cursor + stream_rel;
        let mut data_start = stream_index + 6;

        if data_start + 1 < buf.len() && &buf[data_start..data_start + 2] == b"\r\n" {
            data_start += 2;
        } else if data_start < buf.len() && buf[data_start] == b'\n' {
            data_start += 1;
        }

        let tail = &buf[data_start..];
        let Some(end_rel) = find_bytes(tail, b"endstream") else {
            return collected;
        };
        let end_index = data_start + end_rel;
        let raw_slice = &buf[data_start..end_index];
        let window_start = stream_index.saturating_sub(240);
        let header_window = String::from_utf8_lossy(&buf[window_start..stream_index]);

        let content = if header_window.to_ascii_lowercase().contains("flatedecode") {
            let inflated = inflate_zlib(raw_slice);
            if inflated.is_empty() {
                inflate_raw(raw_slice)
            } else {
                inflated
            }
        } else {
            raw_slice.to_vec()
        };

        if !content.is_empty() {
            let text = String::from_utf8_lossy(&content);
            if text.contains("Tj") || text.contains("TJ") {
                collected.extend(extract_text_operators(&text));
            }
        }

        cursor = end_index + 9;
    }

    collected
}

pub fn extract_text_operators(chunk: &str) -> Vec<String> {
    let mut parts: Vec<String> = tj_pattern()
        .find_iter(chunk)
        .filter_map(|matched| {
            let full = matched.as_str();
            let close = full.rfind(')')?;
            let decoded = decode_pdf_literal_string(full.get(1..close)?).trim().to_string();
            (!decoded.is_empty()).then_some(decoded)
        })
        .collect();

    for capture in tj_array_pattern().captures_iter(chunk) {
        let Some(group) = capture.get(1) else { continue };
        let joined: String = literal_pattern()
            .find_iter(group.as_str())
            .map(|matched| {
                let value = matched.as_str();
                decode_pdf_literal_string(&value[1..value.len() - 1])
            })
            .collect::<Vec<_>>()
            .join("");
        let trimmed = joined.trim().to_string();
        if !trimmed.is_empty() {
            parts.push(trimmed);
        }
    }

    parts
}

/// Decoder literal string PDF: escape `\\n`, `\\r`, `\\t`, `\\(`, `\\)`, `\\\\`,
/// dan kode oktal `\\ddd`.
pub fn decode_pdf_literal_string(raw: &str) -> String {
    let bytes = raw.as_bytes();
    let mut output: Vec<u8> = Vec::with_capacity(bytes.len());
    let mut index = 0usize;

    while index < bytes.len() {
        if bytes[index] == b'\\' && index + 1 < bytes.len() {
            let next = bytes[index + 1];
            match next {
                b'n' => output.push(b'\n'),
                b'r' => output.push(b'\r'),
                b't' => output.push(b'\t'),
                b'(' => output.push(b'('),
                b')' => output.push(b')'),
                b'\\' => output.push(b'\\'),
                b'0'..=b'7' => {
                    let mut value = 0u16;
                    let mut consumed = 0usize;
                    while consumed < 3
                        && index + 1 + consumed < bytes.len()
                        && (b'0'..=b'7').contains(&bytes[index + 1 + consumed])
                    {
                        value = value * 8 + (bytes[index + 1 + consumed] - b'0') as u16;
                        consumed += 1;
                    }
                    output.push(value as u8);
                    index += consumed;
                }
                other => output.push(other),
            }
            index += 2;
        } else {
            output.push(bytes[index]);
            index += 1;
        }
    }

    String::from_utf8_lossy(&output).to_string()
}

fn inflate_zlib(data: &[u8]) -> Vec<u8> {
    let mut output = Vec::new();
    if ZlibDecoder::new(data).read_to_end(&mut output).is_ok() {
        output
    } else {
        Vec::new()
    }
}

fn find_bytes(haystack: &[u8], needle: &[u8]) -> Option<usize> {
    if needle.is_empty() || haystack.len() < needle.len() {
        return None;
    }
    haystack.windows(needle.len()).position(|window| window == needle)
}

fn tj_pattern() -> &'static Regex {
    static PATTERN: OnceLock<Regex> = OnceLock::new();
    PATTERN.get_or_init(|| Regex::new(r"\((?:\\.|[^\\()])*\)\s*Tj").expect("valid Tj pattern"))
}

fn tj_array_pattern() -> &'static Regex {
    static PATTERN: OnceLock<Regex> = OnceLock::new();
    PATTERN.get_or_init(|| {
        Regex::new(r"\[((?:\((?:\\.|[^\\()])*\)|[^\]])*)\]\s*TJ").expect("valid TJ pattern")
    })
}

fn literal_pattern() -> &'static Regex {
    static PATTERN: OnceLock<Regex> = OnceLock::new();
    PATTERN.get_or_init(|| Regex::new(r"\((?:\\.|[^\\()])*\)").expect("valid literal pattern"))
}

#[cfg(test)]
mod tests {
    use std::io::Write;

    use flate2::write::ZlibEncoder;
    use flate2::Compression;

    use super::*;

    fn build_pdf(content: &str) -> Vec<u8> {
        let mut encoder = ZlibEncoder::new(Vec::new(), Compression::default());
        encoder.write_all(content.as_bytes()).expect("write");
        let compressed = encoder.finish().expect("finish");
        let mut buf = Vec::new();
        buf.extend_from_slice(b"%PDF-1.4\n1 0 obj\n<< /Filter /FlateDecode >>\nstream\n");
        buf.extend_from_slice(&compressed);
        buf.extend_from_slice(b"\nendstream\nendobj\n%%EOF");
        buf
    }

    #[test]
    fn extracts_tj_operators_from_flate_stream() {
        let pdf = build_pdf("BT (Hello CV) Tj ET");
        assert_eq!(extract_text_from_pdf_buffer(&pdf), "Hello CV");
    }

    #[test]
    fn extracts_tj_array_operators() {
        let pdf = build_pdf("BT [(Hello ) -20 (CV)] TJ ET");
        assert_eq!(extract_text_from_pdf_buffer(&pdf), "Hello CV");
    }

    #[test]
    fn decodes_escapes_and_octal() {
        assert_eq!(decode_pdf_literal_string(r"A\(B\)\\C\101"), "A(B)\\CA");
    }
}
