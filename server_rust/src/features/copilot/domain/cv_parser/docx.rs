//! Ekstraksi teks dari buffer DOCX (ZIP lokal + inflate DEFLATE + strip XML Word).
//! Port dari `Anticeil.Features.Copilot.CvParser` sisi Elixir.

use std::io::Read;

use flate2::read::DeflateDecoder;

use super::text::clean_extracted_text;

const LOCAL_FILE_HEADER: u32 = 0x0403_4B50;

pub fn extract_text_from_docx_buffer(buf: &[u8]) -> String {
    let mut offset = 0usize;
    while offset + 30 < buf.len() {
        if read_u32le(buf, offset) != LOCAL_FILE_HEADER {
            match find_next_pk(buf, offset + 1) {
                Some(next) if next > offset => offset = next,
                _ => return String::new(),
            }
            continue;
        }

        let compression_method = read_u16le(buf, offset + 8);
        let compressed_size = read_u32le(buf, offset + 18) as usize;
        let file_name_len = read_u16le(buf, offset + 26) as usize;
        let extra_len = read_u16le(buf, offset + 28) as usize;
        let name_start = offset + 30;
        let data_start = name_start + file_name_len + extra_len;

        if name_start + file_name_len > buf.len() || data_start > buf.len() {
            return String::new();
        }

        let file_name = &buf[name_start..name_start + file_name_len];
        let data_end = if compressed_size > 0 {
            (data_start + compressed_size).min(buf.len())
        } else {
            find_next_pk(buf, data_start).unwrap_or(buf.len())
        };
        let slice_end = if data_end > data_start { data_end } else { buf.len() };

        if file_name == b"word/document.xml" {
            let compressed = &buf[data_start..slice_end];
            let xml = match compression_method {
                0 => compressed.to_vec(),
                8 => inflate_raw(compressed),
                _ => Vec::new(),
            };

            if xml.is_empty() {
                return String::new();
            }

            let raw = String::from_utf8_lossy(&xml);
            return clean_extracted_text(&strip_word_xml(&raw));
        }

        offset = if slice_end > offset { slice_end } else { offset + 4 };
    }

    String::new()
}

fn strip_word_xml(xml: &str) -> String {
    let lower = xml.to_ascii_lowercase();
    let bytes = xml.as_bytes();
    let mut output = String::with_capacity(xml.len());
    let mut index = 0usize;

    while index < bytes.len() {
        if bytes[index] == b'<' {
            if let Some(end) = lower[index..].find('>') {
                let tag = &lower[index..index + end + 1];
                if tag == "</w:p>" || tag == "</w:tr>" {
                    output.push('\n');
                } else {
                    output.push(' ');
                }
                index += end + 1;
                continue;
            }
        }

        let next = lower[index..]
            .find('<')
            .map(|position| index + position)
            .unwrap_or(bytes.len());
        output.push_str(&decode_entities(&xml[index..next]));
        index = next;
    }

    output
}

fn decode_entities(input: &str) -> String {
    input
        .replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
}

fn find_next_pk(buf: &[u8], from: usize) -> Option<usize> {
    if from >= buf.len() {
        return None;
    }
    find_bytes(&buf[from..], &[0x50, 0x4B, 0x03, 0x04])
        .or_else(|| find_bytes(&buf[from..], &[0x50, 0x4B]))
        .map(|position| from + position)
}

fn find_bytes(haystack: &[u8], needle: &[u8]) -> Option<usize> {
    if needle.is_empty() || haystack.len() < needle.len() {
        return None;
    }
    haystack.windows(needle.len()).position(|window| window == needle)
}

fn read_u32le(buf: &[u8], offset: usize) -> u32 {
    u32::from_le_bytes([
        buf[offset],
        buf[offset + 1],
        buf[offset + 2],
        buf[offset + 3],
    ])
}

fn read_u16le(buf: &[u8], offset: usize) -> u16 {
    u16::from_le_bytes([buf[offset], buf[offset + 1]])
}

pub fn inflate_raw(data: &[u8]) -> Vec<u8> {
    let mut output = Vec::new();
    if DeflateDecoder::new(data).read_to_end(&mut output).is_ok() {
        output
    } else {
        Vec::new()
    }
}

#[cfg(test)]
mod tests {
    use std::io::Write;

    use flate2::write::DeflateEncoder;
    use flate2::Compression;

    use super::*;

    fn build_docx(document_xml: &str) -> Vec<u8> {
        let mut encoder = DeflateEncoder::new(Vec::new(), Compression::default());
        encoder.write_all(document_xml.as_bytes()).expect("write");
        let compressed = encoder.finish().expect("finish");
        let name = b"word/document.xml";
        let mut buf = Vec::new();
        buf.extend_from_slice(&LOCAL_FILE_HEADER.to_le_bytes());
        buf.extend_from_slice(&20u16.to_le_bytes());
        buf.extend_from_slice(&0u16.to_le_bytes());
        buf.extend_from_slice(&8u16.to_le_bytes());
        buf.extend_from_slice(&0u32.to_le_bytes());
        buf.extend_from_slice(&0u32.to_le_bytes());
        buf.extend_from_slice(&(compressed.len() as u32).to_le_bytes());
        buf.extend_from_slice(&(document_xml.len() as u32).to_le_bytes());
        buf.extend_from_slice(&(name.len() as u16).to_le_bytes());
        buf.extend_from_slice(&0u16.to_le_bytes());
        buf.extend_from_slice(name);
        buf.extend_from_slice(&compressed);
        buf
    }

    #[test]
    fn extracts_text_from_deflated_document_xml() {
        let xml = "<w:document><w:body><w:p><w:r><w:t>Halo</w:t></w:r><w:tab/><w:r><w:t>CV</w:t></w:r></w:p></w:body></w:document>";
        let text = extract_text_from_docx_buffer(&build_docx(xml));
        assert_eq!(text, "Halo CV");
    }

    #[test]
    fn decodes_word_entities() {
        let xml = "<w:p><w:r><w:t>A &amp; B &lt;dev&gt;</w:t></w:r></w:p>";
        assert_eq!(extract_text_from_docx_buffer(&build_docx(xml)), "A & B <dev>");
    }

    #[test]
    fn returns_empty_for_non_docx_buffer() {
        assert_eq!(extract_text_from_docx_buffer(b"not a zip"), "");
    }
}
