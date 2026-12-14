//! Redaksi rekursif paket ekspor data pengguna: key sensitif dibuang di semua
//! kedalaman, key yang aman tetap dipertahankan. Fungsi murni tanpa I/O.

use std::sync::OnceLock;

use regex::Regex;
use serde_json::{Map, Value};

pub fn redact(value: &Value) -> Value {
    match value {
        Value::Object(map) => redact_map(map),
        Value::Array(items) => Value::Array(items.iter().map(redact).collect()),
        other => other.clone(),
    }
}

fn redact_map(map: &Map<String, Value>) -> Value {
    let mut redacted = Map::new();

    for (key, value) in map {
        if is_sensitive(key) && !is_allowed(key) {
            continue;
        }

        redacted.insert(key.clone(), redact(value));
    }

    Value::Object(redacted)
}

fn is_sensitive(key: &str) -> bool {
    sensitive_pattern().is_match(key)
}

fn is_allowed(key: &str) -> bool {
    allowed_pattern().is_match(key)
}

fn sensitive_pattern() -> &'static Regex {
    static PATTERN: OnceLock<Regex> = OnceLock::new();
    PATTERN.get_or_init(|| {
        Regex::new(r"(?i)token|password|secret|hash|key").expect("pola redaksi valid")
    })
}

fn allowed_pattern() -> &'static Regex {
    static PATTERN: OnceLock<Regex> = OnceLock::new();
    PATTERN.get_or_init(|| {
        Regex::new(r"(?i)user_id|id|keybind|hotkey|name|title").expect("pola redaksi valid")
    })
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn drops_sensitive_keys_at_every_depth() {
        let redacted = redact(&json!({
            "profile": { "token": "abc", "bio": "halo" },
            "sessions": [
                { "sessionToken": "abc", "createdAt": "2026-01-01" }
            ]
        }));

        assert_eq!(
            redacted,
            json!({
                "profile": { "bio": "halo" },
                "sessions": [ { "createdAt": "2026-01-01" } ]
            })
        );
    }

    #[test]
    fn keeps_allowed_keys() {
        let source = json!({
            "userId": "u1",
            "id": "x",
            "hotkey": "Ctrl+K",
            "keybind": "K",
            "name": "Rina",
            "title": "Mod"
        });

        assert_eq!(redact(&source), source);
    }

    #[test]
    fn drops_nested_keys_inside_kept_values() {
        let redacted = redact(&json!({
            "settings": { "raw": { "apiKey": "secret", "theme": "dark" } }
        }));

        assert_eq!(redacted, json!({ "settings": { "raw": { "theme": "dark" } } }));
    }

    #[test]
    fn passes_scalars_and_null_through() {
        assert_eq!(redact(&json!(null)), json!(null));
        assert_eq!(redact(&json!("token")), json!("token"));
        assert_eq!(redact(&json!(7)), json!(7));
    }
}
