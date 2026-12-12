//! Data layer content policy: payload JSON -> fakta domain -> JSON hasil.

use serde::Deserialize;
use serde_json::{json, Map, Value};

use crate::features::users::domain::content_policy::{sensitivity, spam};

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SpamPayload {
    pub content: Option<Value>,
    pub attachments: Option<Value>,
    pub explicit_spam: Option<bool>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClassifyPayload {
    pub content: Option<Value>,
    pub attachments: Option<Value>,
    pub explicit_sensitivity: Option<Value>,
    pub scan_safe_dm: Option<bool>,
}

pub fn detect_spam(payload: SpamPayload) -> Value {
    let content = value_to_string(payload.content.as_ref().unwrap_or(&Value::Null));
    let names = attachment_names(payload.attachments.as_ref());
    let spam = spam::detect_spam(&content, &names, payload.explicit_spam.unwrap_or(false));
    json!({ "spam": spam })
}

pub fn classify(payload: ClassifyPayload) -> Value {
    let attachments = match payload.attachments {
        Some(Value::Array(items)) => items,
        _ => Vec::new(),
    };

    let explicit = payload.explicit_sensitivity.as_ref().and_then(Value::as_str);
    let mut level = sensitivity::initial_level(explicit);
    let mut annotated = Vec::with_capacity(attachments.len());

    for attachment in attachments {
        match attachment {
            Value::Object(mut map) => {
                let attachment_level = sensitivity::attachment_level(&attachment_facts(&map));
                level = sensitivity::merge_level(level, attachment_level);

                if let Some(found) = attachment_level {
                    map.insert(
                        "sensitivity".to_string(),
                        Value::String(found.to_string()),
                    );
                }

                annotated.push(Value::Object(map));
            }
            other => annotated.push(other),
        }
    }

    let content = payload.content.as_ref().and_then(Value::as_str);

    let (level, flag) = match content {
        Some(content) => {
            let level = sensitivity::content_level(content, level);
            sensitivity::dm_flag(content, level, payload.scan_safe_dm.unwrap_or(false))
        }
        None => (level, None),
    };

    json!({
        "sensitivity": level,
        "annotatedAttachments": annotated,
        "dmSafetyFlag": flag,
    })
}

fn attachment_facts(map: &Map<String, Value>) -> sensitivity::AttachmentFacts {
    let name = map.get("name").map(value_to_string).unwrap_or_default();
    let url = map.get("url").map(value_to_string).unwrap_or_default();

    sensitivity::AttachmentFacts {
        sensitivity: map.get("sensitivity").and_then(Value::as_str).map(str::to_string),
        label: format!("{name} {url}").to_lowercase(),
        is_graphic: is_true(map, "isGraphic"),
        is_mature: is_true(map, "isMature"),
        is_nsfw: is_true(map, "isNsfw"),
        is_sensitive: is_true(map, "isSensitive"),
    }
}

fn attachment_names(attachments: Option<&Value>) -> Vec<String> {
    match attachments {
        Some(Value::Array(items)) => items
            .iter()
            .map(|item| match item {
                Value::Object(map) => map
                    .get("name")
                    .or_else(|| map.get("url"))
                    .map(value_to_string)
                    .unwrap_or_default(),
                _ => String::new(),
            })
            .collect(),
        _ => Vec::new(),
    }
}

fn is_true(map: &Map<String, Value>, key: &str) -> bool {
    map.get(key).and_then(Value::as_bool).unwrap_or(false)
}

fn value_to_string(value: &Value) -> String {
    match value {
        Value::Null => String::new(),
        Value::String(text) => text.clone(),
        other => other.to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_spam_from_payload() {
        let payload: SpamPayload = serde_json::from_value(json!({
            "content": "free nitro",
            "attachments": [],
            "explicitSpam": false
        }))
        .expect("payload");
        assert_eq!(detect_spam(payload)["spam"], true);
    }

    #[test]
    fn classifies_and_annotates_attachments() {
        let payload: ClassifyPayload = serde_json::from_value(json!({
            "content": "[nsfw] lihat ini",
            "attachments": [
                { "name": "photo", "url": "gore_1.png", "extra": "kept" },
                "passthrough"
            ],
            "scanSafeDm": true
        }))
        .expect("payload");

        let result = classify(payload);
        assert_eq!(result["sensitivity"], "graphic");
        assert_eq!(result["annotatedAttachments"][0]["sensitivity"], "graphic");
        assert_eq!(result["annotatedAttachments"][0]["extra"], "kept");
        assert_eq!(result["annotatedAttachments"][1], "passthrough");
        assert_eq!(result["dmSafetyFlag"], "explicit");
    }

    #[test]
    fn flags_safe_dm_content() {
        let payload: ClassifyPayload = serde_json::from_value(json!({
            "content": "nude photo",
            "scanSafeDm": true
        }))
        .expect("payload");

        let result = classify(payload);
        assert_eq!(result["sensitivity"], "mature");
        assert_eq!(result["dmSafetyFlag"], "explicit");
    }
}
