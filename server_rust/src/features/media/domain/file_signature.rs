//! Deteksi tipe file dari magic bytes header. Fungsi murni tanpa I/O.

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum FileCategory {
    Image,
    Video,
    Audio,
    Document,
    Archive,
    Text,
    Executable,
    Unknown,
}

impl FileCategory {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Image => "image",
            Self::Video => "video",
            Self::Audio => "audio",
            Self::Document => "document",
            Self::Archive => "archive",
            Self::Text => "text",
            Self::Executable => "executable",
            Self::Unknown => "unknown",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DetectedFile {
    pub mime: Option<&'static str>,
    pub extension: Option<&'static str>,
    pub category: FileCategory,
}

impl DetectedFile {
    fn new(mime: &'static str, extension: &'static str, category: FileCategory) -> Self {
        Self {
            mime: Some(mime),
            extension: Some(extension),
            category,
        }
    }

    fn unknown() -> Self {
        Self {
            mime: None,
            extension: None,
            category: FileCategory::Unknown,
        }
    }
}

pub fn detect(head: &[u8]) -> DetectedFile {
    if head.is_empty() {
        return DetectedFile::unknown();
    }

    if let Some(executable) = detect_executable(head) {
        return executable;
    }

    if let Some(container) = detect_riff(head).or_else(|| detect_iso_bmff(head)) {
        return container;
    }

    if let Some(known) = detect_known(head) {
        return known;
    }

    if is_probably_text(head) {
        return detect_text_format(head);
    }

    DetectedFile::unknown()
}

fn detect_executable(head: &[u8]) -> Option<DetectedFile> {
    const SIGNATURES: &[(&[u8], &str, &str)] = &[
        (b"MZ", "application/x-msdownload", "exe"),
        (&[0x7F, b'E', b'L', b'F'], "application/x-elf", "elf"),
        (&[0xFE, 0xED, 0xFA, 0xCE], "application/x-mach-binary", "macho"),
        (&[0xCE, 0xFA, 0xED, 0xFE], "application/x-mach-binary", "macho"),
        (&[0xFE, 0xED, 0xFA, 0xCF], "application/x-mach-binary", "macho"),
        (&[0xCF, 0xFA, 0xED, 0xFE], "application/x-mach-binary", "macho"),
        (&[0xCA, 0xFE, 0xBA, 0xBE], "application/x-mach-binary", "macho"),
    ];

    if starts_with(head, b"#!") {
        return Some(DetectedFile::new(
            "application/x-sh",
            "sh",
            FileCategory::Executable,
        ));
    }

    SIGNATURES.iter().find_map(|(signature, mime, extension)| {
        starts_with(head, signature).then(|| {
            DetectedFile::new(mime, extension, FileCategory::Executable)
        })
    })
}

fn detect_riff(head: &[u8]) -> Option<DetectedFile> {
    if !starts_with(head, b"RIFF") || head.len() < 12 {
        return None;
    }

    match &head[8..12] {
        b"WEBP" => Some(DetectedFile::new("image/webp", "webp", FileCategory::Image)),
        b"WAVE" => Some(DetectedFile::new("audio/wav", "wav", FileCategory::Audio)),
        b"AVI " => Some(DetectedFile::new("video/x-msvideo", "avi", FileCategory::Video)),
        _ => None,
    }
}

fn detect_iso_bmff(head: &[u8]) -> Option<DetectedFile> {
    if head.len() < 12 || &head[4..8] != b"ftyp" {
        return None;
    }

    match &head[8..12] {
        b"avif" | b"avis" => Some(DetectedFile::new("image/avif", "avif", FileCategory::Image)),
        b"heic" | b"heix" | b"hevc" | b"mif1" | b"msf1" => {
            Some(DetectedFile::new("image/heic", "heic", FileCategory::Image))
        }
        b"qt  " => Some(DetectedFile::new("video/quicktime", "mov", FileCategory::Video)),
        b"M4A " | b"M4B " => Some(DetectedFile::new("audio/mp4", "m4a", FileCategory::Audio)),
        _ => Some(DetectedFile::new("video/mp4", "mp4", FileCategory::Video)),
    }
}

fn detect_known(head: &[u8]) -> Option<DetectedFile> {
    const SIGNATURES: &[(&[u8], &str, &str, FileCategory)] = &[
        (&[0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A], "image/png", "png", FileCategory::Image),
        (&[0xFF, 0xD8, 0xFF], "image/jpeg", "jpg", FileCategory::Image),
        (b"GIF87a", "image/gif", "gif", FileCategory::Image),
        (b"GIF89a", "image/gif", "gif", FileCategory::Image),
        (b"BM", "image/bmp", "bmp", FileCategory::Image),
        (&[0x49, 0x49, 0x2A, 0x00], "image/tiff", "tiff", FileCategory::Image),
        (&[0x4D, 0x4D, 0x00, 0x2A], "image/tiff", "tiff", FileCategory::Image),
        (&[0x00, 0x00, 0x01, 0x00], "image/x-icon", "ico", FileCategory::Image),
        (&[0x1A, 0x45, 0xDF, 0xA3], "video/webm", "webm", FileCategory::Video),
        (&[0x00, 0x00, 0x01, 0xBA], "video/mpeg", "mpeg", FileCategory::Video),
        (&[0x00, 0x00, 0x01, 0xB3], "video/mpeg", "mpeg", FileCategory::Video),
        (b"FLV", "video/x-flv", "flv", FileCategory::Video),
        (b"OggS", "audio/ogg", "ogg", FileCategory::Audio),
        (b"fLaC", "audio/flac", "flac", FileCategory::Audio),
        (b"ID3", "audio/mpeg", "mp3", FileCategory::Audio),
        (&[0xFF, 0xFB], "audio/mpeg", "mp3", FileCategory::Audio),
        (&[0xFF, 0xF3], "audio/mpeg", "mp3", FileCategory::Audio),
        (&[0xFF, 0xF2], "audio/mpeg", "mp3", FileCategory::Audio),
        (&[0xFF, 0xF1], "audio/aac", "aac", FileCategory::Audio),
        (&[0xFF, 0xF9], "audio/aac", "aac", FileCategory::Audio),
        (b"MThd", "audio/midi", "midi", FileCategory::Audio),
        (b"%PDF-", "application/pdf", "pdf", FileCategory::Document),
        (b"PK\x03\x04", "application/zip", "zip", FileCategory::Archive),
        (b"PK\x05\x06", "application/zip", "zip", FileCategory::Archive),
        (b"PK\x07\x08", "application/zip", "zip", FileCategory::Archive),
        (b"Rar!", "application/vnd.rar", "rar", FileCategory::Archive),
        (
            &[0x37, 0x7A, 0xBC, 0xAF, 0x27, 0x1C],
            "application/x-7z-compressed",
            "7z",
            FileCategory::Archive,
        ),
        (&[0x1F, 0x8B], "application/gzip", "gz", FileCategory::Archive),
    ];

    SIGNATURES
        .iter()
        .find_map(|(signature, mime, extension, category)| {
            starts_with(head, signature)
                .then(|| DetectedFile::new(mime, extension, *category))
        })
}

fn detect_text_format(head: &[u8]) -> DetectedFile {
    let text = String::from_utf8_lossy(head);
    let trimmed = text
        .trim_start_matches('\u{feff}')
        .trim_start()
        .to_lowercase();

    if trimmed.starts_with("<svg") || (trimmed.starts_with("<?xml") && trimmed.contains("<svg")) {
        return DetectedFile::new("image/svg+xml", "svg", FileCategory::Image);
    }
    if trimmed.starts_with("<!doctype html") || trimmed.starts_with("<html") {
        return DetectedFile::new("text/html", "html", FileCategory::Text);
    }
    if trimmed.starts_with("<?xml") {
        return DetectedFile::new("application/xml", "xml", FileCategory::Text);
    }
    if trimmed.starts_with('{') || trimmed.starts_with('[') {
        return DetectedFile::new("application/json", "json", FileCategory::Text);
    }

    DetectedFile::new("text/plain", "txt", FileCategory::Text)
}

fn is_probably_text(head: &[u8]) -> bool {
    if head.contains(&0) {
        return false;
    }

    match std::str::from_utf8(head) {
        Ok(text) => control_ratio_is_low(text),
        Err(error) => {
            error.error_len().is_none()
                && error.valid_up_to() > 0
                && std::str::from_utf8(&head[..error.valid_up_to()])
                    .map(control_ratio_is_low)
                    .unwrap_or(false)
        }
    }
}

fn control_ratio_is_low(text: &str) -> bool {
    let mut controls = 0usize;
    let mut total = 0usize;

    for character in text.chars() {
        total += 1;
        if character.is_control() && character != '\n' && character != '\r' && character != '\t' {
            controls += 1;
        }
    }

    total == 0 || controls * 50 <= total
}

fn starts_with(head: &[u8], signature: &[u8]) -> bool {
    head.len() >= signature.len() && &head[..signature.len()] == signature
}

#[cfg(test)]
mod tests {
    use super::*;

    fn detected(head: &[u8]) -> (&'static str, &'static str, FileCategory) {
        let file = detect(head);
        (
            file.mime.expect("mime"),
            file.extension.expect("extension"),
            file.category,
        )
    }

    #[test]
    fn detects_images() {
        assert_eq!(
            detected(&[0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A, 0x00]),
            ("image/png", "png", FileCategory::Image)
        );
        assert_eq!(
            detected(&[0xFF, 0xD8, 0xFF, 0xE0]),
            ("image/jpeg", "jpg", FileCategory::Image)
        );
        assert_eq!(detected(b"GIF89a..."), ("image/gif", "gif", FileCategory::Image));
        assert_eq!(
            detected(b"RIFF\x00\x00\x00\x00WEBP..."),
            ("image/webp", "webp", FileCategory::Image)
        );
        assert_eq!(
            detected(b"\x00\x00\x00\x18ftypavif"),
            ("image/avif", "avif", FileCategory::Image)
        );
    }

    #[test]
    fn detects_video_and_audio() {
        assert_eq!(
            detected(b"\x00\x00\x00\x18ftypmp42"),
            ("video/mp4", "mp4", FileCategory::Video)
        );
        assert_eq!(
            detected(&[0x1A, 0x45, 0xDF, 0xA3, 0x01]),
            ("video/webm", "webm", FileCategory::Video)
        );
        assert_eq!(
            detected(b"RIFF\x00\x00\x00\x00WAVEfmt "),
            ("audio/wav", "wav", FileCategory::Audio)
        );
        assert_eq!(detected(b"OggS..."), ("audio/ogg", "ogg", FileCategory::Audio));
        assert_eq!(detected(b"ID3..."), ("audio/mpeg", "mp3", FileCategory::Audio));
    }

    #[test]
    fn detects_documents_and_archives() {
        assert_eq!(
            detected(b"%PDF-1.7 ..."),
            ("application/pdf", "pdf", FileCategory::Document)
        );
        assert_eq!(
            detected(b"PK\x03\x04..."),
            ("application/zip", "zip", FileCategory::Archive)
        );
        assert_eq!(
            detected(&[0x1F, 0x8B, 0x08]),
            ("application/gzip", "gz", FileCategory::Archive)
        );
    }

    #[test]
    fn detects_executables() {
        assert_eq!(
            detected(b"MZ\x90\x00"),
            ("application/x-msdownload", "exe", FileCategory::Executable)
        );
        assert_eq!(
            detected(&[0x7F, b'E', b'L', b'F', 0x02]),
            ("application/x-elf", "elf", FileCategory::Executable)
        );
        assert_eq!(
            detected(&[0xCF, 0xFA, 0xED, 0xFE]),
            ("application/x-mach-binary", "macho", FileCategory::Executable)
        );
        assert_eq!(
            detected(b"#!/bin/sh"),
            ("application/x-sh", "sh", FileCategory::Executable)
        );
    }

    #[test]
    fn detects_text_formats() {
        assert_eq!(
            detected(b"  <svg xmlns=\"http://www.w3.org/2000/svg\">"),
            ("image/svg+xml", "svg", FileCategory::Image)
        );
        assert_eq!(
            detected(b"<!DOCTYPE html><html>"),
            ("text/html", "html", FileCategory::Text)
        );
        assert_eq!(
            detected(b"<?xml version=\"1.0\"?>"),
            ("application/xml", "xml", FileCategory::Text)
        );
        assert_eq!(
            detected(b"{\"a\": 1}"),
            ("application/json", "json", FileCategory::Text)
        );
        assert_eq!(
            detected(b"halo dunia"),
            ("text/plain", "txt", FileCategory::Text)
        );
    }

    #[test]
    fn tolerates_truncated_utf8_and_unknown_binaries() {
        let truncated = [b'h', b'a', 0xC3];
        assert_eq!(detect(&truncated).mime, Some("text/plain"));
        assert_eq!(detect(&[0x01, 0x02, 0x03]).category, FileCategory::Unknown);
        assert_eq!(detect(&[]).category, FileCategory::Unknown);
    }
}
