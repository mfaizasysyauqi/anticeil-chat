//! Utilitas teks untuk pipeline CV: pembersihan, pemotongan per karakter, dan
//! decoding base64 tanpa dependency tambahan.

/// Membersihkan teks hasil ekstraksi: normalisasi CRLF, buang karakter kontrol,
/// rapatkan spasi/tab dan baris kosong berlebih, lalu trim.
pub fn clean_extracted_text(input: &str) -> String {
    let normalized = input.replace("\r\n", "\n");
    let mut sanitized = String::with_capacity(normalized.len());
    for ch in normalized.chars() {
        let code = ch as u32;
        if ch == '\n' || ch == '\t' || code >= 0x20 {
            sanitized.push(ch);
        } else {
            sanitized.push(' ');
        }
    }

    let mut collapsed = String::with_capacity(sanitized.len());
    let mut pending_spaces = 0usize;
    let mut pending_newlines = 0usize;
    for ch in sanitized.chars() {
        match ch {
            ' ' | '\t' => pending_spaces += 1,
            '\n' => {
                pending_spaces = 0;
                pending_newlines += 1;
            }
            _ => {
                if pending_newlines > 0 {
                    let keep = pending_newlines.min(2);
                    for _ in 0..keep {
                        collapsed.push('\n');
                    }
                } else if pending_spaces > 0 && !collapsed.is_empty() {
                    collapsed.push(' ');
                }
                pending_spaces = 0;
                pending_newlines = 0;
                collapsed.push(ch);
            }
        }
    }

    collapsed.trim().to_string()
}

/// Memotong string hingga `max` karakter (bukan byte) agar aman untuk UTF-8.
pub fn truncate_chars(input: &str, max: usize) -> String {
    input.chars().take(max).collect()
}

/// Decoder base64 standar yang mengabaikan whitespace dan padding.
pub fn decode_base64(input: &str) -> Option<Vec<u8>> {
    let mut output = Vec::with_capacity(input.len() * 3 / 4);
    let mut buffer: u32 = 0;
    let mut bits = 0u32;

    for byte in input.bytes() {
        let value = match byte {
            b'A'..=b'Z' => byte - b'A',
            b'a'..=b'z' => byte - b'a' + 26,
            b'0'..=b'9' => byte - b'0' + 52,
            b'+' => 62,
            b'/' => 63,
            b'=' => break,
            b' ' | b'\t' | b'\r' | b'\n' => continue,
            _ => return None,
        } as u32;

        buffer = (buffer << 6) | value;
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            output.push((buffer >> bits) as u8);
            buffer &= (1 << bits) - 1;
        }
    }

    Some(output)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn collapses_whitespace_and_control_chars() {
        let cleaned = clean_extracted_text("Hello\r\n\r\n\r\n  World\u{0}\t  again  ");
        assert_eq!(cleaned, "Hello\n\nWorld again");
    }

    #[test]
    fn truncates_by_characters_not_bytes() {
        assert_eq!(truncate_chars("halo dunia", 4), "halo");
        assert_eq!(truncate_chars("日本語テスト", 2), "日本");
    }

    #[test]
    fn decodes_base64_with_whitespace_and_padding() {
        assert_eq!(decode_base64("SGVsbG8="), Some(b"Hello".to_vec()));
        assert_eq!(decode_base64("SGVs\nbG8"), Some(b"Hello".to_vec()));
        assert_eq!(decode_base64("!!"), None);
    }
}
