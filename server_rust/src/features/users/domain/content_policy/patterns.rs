//! Pola regex bersama untuk spam, sensitivitas, dan ekstensi berbahaya.
//! Dikompilasi sekali (OnceLock), bukan per pesan seperti versi Elixir lama.

use std::sync::OnceLock;

use regex::Regex;

fn compile(pattern: &str) -> Regex {
    Regex::new(pattern).expect("pola content policy valid")
}

pub fn spam_patterns() -> &'static [Regex] {
    static PATTERNS: OnceLock<Vec<Regex>> = OnceLock::new();
    PATTERNS.get_or_init(|| {
        vec![
            compile(r"(?i)free\s*(nitro|nectar|crypto|gift|robux)"),
            compile(r"(?i)claim\s*(your\s*)?(prize|gift|airdrop|reward)"),
            compile(r"(?i)airdrop.*(claim|connect|wallet)"),
            compile(r"(?i)steamcommun[il1]ty|disc0rd|antice[il1]gift"),
            compile(r"(?i)(bit\.ly|tinyurl\.com|t\.me/joinchat)"),
            compile(r"(?i)@everyone"),
        ]
    })
}

pub fn dangerous_extension() -> &'static Regex {
    static PATTERN: OnceLock<Regex> = OnceLock::new();
    PATTERN.get_or_init(|| compile(r"(?i)\.(exe|bat|cmd|scr|vbs|pif|msi)$"))
}

pub fn graphic_prefix() -> &'static Regex {
    static PATTERN: OnceLock<Regex> = OnceLock::new();
    PATTERN.get_or_init(|| compile(r"(?i)\b(gore|graphic|violence|blood)_"))
}

pub fn graphic_suffix() -> &'static Regex {
    static PATTERN: OnceLock<Regex> = OnceLock::new();
    PATTERN.get_or_init(|| compile(r"(?i)_(gore|graphic)\b"))
}

pub fn mature_prefix() -> &'static Regex {
    static PATTERN: OnceLock<Regex> = OnceLock::new();
    PATTERN.get_or_init(|| compile(r"(?i)\b(nsfw|mature|explicit|18\+|nude|porn)_"))
}

pub fn mature_suffix() -> &'static Regex {
    static PATTERN: OnceLock<Regex> = OnceLock::new();
    PATTERN.get_or_init(|| compile(r"(?i)_(nsfw|mature|explicit)\b"))
}

pub fn content_graphic() -> &'static Regex {
    static PATTERN: OnceLock<Regex> = OnceLock::new();
    PATTERN.get_or_init(|| compile(r"(?i)\[(graphic|gore)\]"))
}

pub fn content_mature() -> &'static Regex {
    static PATTERN: OnceLock<Regex> = OnceLock::new();
    PATTERN.get_or_init(|| compile(r"(?i)\[(nsfw|mature|18\+)\]"))
}

pub fn explicit_dm() -> &'static Regex {
    static PATTERN: OnceLock<Regex> = OnceLock::new();
    PATTERN.get_or_init(|| compile(r"(?i)\b(nsfw|porn|xxx|hentai|nude|onlyfans\.com|18\+)\b"))
}

pub fn matches_spam(text: &str) -> bool {
    spam_patterns().iter().any(|pattern| pattern.is_match(text))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_spam_patterns() {
        assert!(matches_spam("free nitro for everyone"));
        assert!(matches_spam("claim your airdrop now"));
        assert!(!matches_spam("halo, apa kabar?"));
    }

    #[test]
    fn detects_dangerous_extensions() {
        assert!(dangerous_extension().is_match("setup.EXE"));
        assert!(!dangerous_extension().is_match("foto.png"));
    }
}
