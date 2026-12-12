//! Heuristik spam pesan: pola teks, pengulangan karakter, dan ekstensi
//! attachment berbahaya.

use super::patterns;

pub fn detect_spam(content: &str, attachment_names: &[String], explicit_spam: bool) -> bool {
    if explicit_spam {
        return true;
    }

    let text = content.trim();
    if !text.is_empty() && (patterns::matches_spam(text) || has_char_run(text, 15)) {
        return true;
    }

    attachment_names
        .iter()
        .any(|name| !name.is_empty() && patterns::dangerous_extension().is_match(name))
}

/// Padanan `(.)\1{14,}`: karakter yang sama berulang minimal `min` kali.
pub fn has_char_run(text: &str, min: usize) -> bool {
    let mut last: Option<char> = None;
    let mut run = 0usize;

    for ch in text.chars() {
        if Some(ch) == last {
            run += 1;
        } else {
            last = Some(ch);
            run = 1;
        }

        if run >= min {
            return true;
        }
    }

    false
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn flags_explicit_spam() {
        assert!(detect_spam("halo", &[], true));
    }

    #[test]
    fn flags_spam_patterns_and_runs() {
        assert!(detect_spam("free nitro", &[], false));
        assert!(detect_spam(&"a".repeat(16), &[], false));
        assert!(!detect_spam("pesan biasa", &[], false));
    }

    #[test]
    fn flags_dangerous_attachments() {
        let names = vec!["virus.exe".to_string()];
        assert!(detect_spam("halo", &names, false));
    }
}
