//! Klasifikasi sensitivitas pesan dan attachment. Fungsi murni: fakta
//! attachment masuk, level sensitivitas keluar.

use super::patterns;

pub const GRAPHIC: &str = "graphic";
pub const MATURE: &str = "mature";

#[derive(Debug, Default)]
pub struct AttachmentFacts {
    pub sensitivity: Option<String>,
    pub label: String,
    pub is_graphic: bool,
    pub is_mature: bool,
    pub is_nsfw: bool,
    pub is_sensitive: bool,
}

pub fn initial_level(explicit: Option<&str>) -> Option<&'static str> {
    match explicit {
        Some(GRAPHIC) => Some(GRAPHIC),
        Some(MATURE) => Some(MATURE),
        _ => None,
    }
}

pub fn attachment_level(facts: &AttachmentFacts) -> Option<&'static str> {
    if let Some(raw) = facts.sensitivity.as_deref() {
        if raw == GRAPHIC || raw == MATURE {
            return Some(if raw == GRAPHIC { GRAPHIC } else { MATURE });
        }
    }

    if facts.is_graphic
        || patterns::graphic_prefix().is_match(&facts.label)
        || patterns::graphic_suffix().is_match(&facts.label)
    {
        Some(GRAPHIC)
    } else if facts.is_mature
        || facts.is_nsfw
        || facts.is_sensitive
        || patterns::mature_prefix().is_match(&facts.label)
        || patterns::mature_suffix().is_match(&facts.label)
    {
        Some(MATURE)
    } else {
        None
    }
}

pub fn merge_level(
    current: Option<&'static str>,
    level: Option<&'static str>,
) -> Option<&'static str> {
    match level {
        Some(GRAPHIC) => Some(GRAPHIC),
        Some(MATURE) if current.is_none() => Some(MATURE),
        _ => current,
    }
}

pub fn content_level(
    content: &str,
    current: Option<&'static str>,
) -> Option<&'static str> {
    if patterns::content_graphic().is_match(content) {
        Some(GRAPHIC)
    } else if current.is_none() && patterns::content_mature().is_match(content) {
        Some(MATURE)
    } else {
        current
    }
}

pub fn dm_flag(
    content: &str,
    current: Option<&'static str>,
    scan_safe_dm: bool,
) -> (Option<&'static str>, Option<&'static str>) {
    if !scan_safe_dm {
        return (current, None);
    }

    let lower = content.to_lowercase();

    if patterns::matches_spam(content) || super::spam::has_char_run(content, 15) {
        (current, Some("suspicious"))
    } else if patterns::explicit_dm().is_match(&lower) {
        (current.or(Some(MATURE)), Some("explicit"))
    } else {
        (current, None)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn facts(label: &str) -> AttachmentFacts {
        AttachmentFacts {
            label: label.to_string(),
            ..Default::default()
        }
    }

    #[test]
    fn attachment_labels_decide_the_level() {
        assert_eq!(attachment_level(&facts("gore_photo.png")), Some(GRAPHIC));
        assert_eq!(attachment_level(&facts("photo_nsfw.png")), Some(MATURE));
        assert_eq!(attachment_level(&facts("cat.png")), None);
    }

    #[test]
    fn explicit_flag_wins_over_attachment_levels() {
        assert_eq!(initial_level(Some(GRAPHIC)), Some(GRAPHIC));
        assert_eq!(initial_level(Some("low")), None);
        assert_eq!(merge_level(Some(MATURE), Some(GRAPHIC)), Some(GRAPHIC));
        assert_eq!(merge_level(Some(MATURE), Some(MATURE)), Some(MATURE));
    }

    #[test]
    fn content_tags_raise_the_level() {
        assert_eq!(content_level("[gore]", None), Some(GRAPHIC));
        assert_eq!(content_level("[nsfw]", None), Some(MATURE));
        assert_eq!(content_level("[nsfw]", Some(GRAPHIC)), Some(GRAPHIC));
    }

    #[test]
    fn dm_scan_reports_flags() {
        assert_eq!(dm_flag("free nitro", None, true), (None, Some("suspicious")));
        assert_eq!(
            dm_flag("nude photo", None, true),
            (Some(MATURE), Some("explicit"))
        );
        assert_eq!(dm_flag("nude photo", None, false), (None, None));
    }
}
