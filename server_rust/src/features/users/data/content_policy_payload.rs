//! Data layer content policy: payload JSON -> fakta domain -> JSON hasil.

use serde::Deserialize;
use serde_json::{json, Map, Value};

use crate::features::users::domain::content_policy::{automod, sensitivity, spam};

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

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EvaluateMessagePayload {
    pub content: Option<String>,
    #[serde(default)]
    pub attachments: Vec<Value>,
    #[serde(default)]
    pub is_privileged: bool,
    pub hub_invite_code: Option<String>,
    pub hub_invite_vanity: Option<String>,
    #[serde(default)]
    pub safety: AutomodSafetyPayload,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct AutomodSafetyPayload {
    pub block_everyone_mentions: bool,
    pub restrict_everyone_mention: bool,
    pub custom_blocklist: Vec<String>,
    pub block_flagged_words: bool,
    pub block_severe_profanity: bool,
    pub block_known_spam: bool,
    pub filter_invites: bool,
    pub block_spam_repeated: bool,
    pub filter_explicit_media: bool,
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

pub fn evaluate_message(payload: EvaluateMessagePayload) -> Value {
    let content = payload.content.unwrap_or_default();
    let rules = automod::AutomodRules {
        block_everyone_mentions: payload.safety.block_everyone_mentions,
        restrict_everyone_mention: payload.safety.restrict_everyone_mention,
        custom_blocklist: payload.safety.custom_blocklist,
        block_flagged_words: payload.safety.block_flagged_words,
        block_severe_profanity: payload.safety.block_severe_profanity,
        block_known_spam: payload.safety.block_known_spam,
        filter_invites: payload.safety.filter_invites,
        block_spam_repeated: payload.safety.block_spam_repeated,
        filter_explicit_media: payload.safety.filter_explicit_media,
    };

    let input = automod::AutomodInput {
        content: &content,
        attachments: &payload.attachments,
        is_privileged: payload.is_privileged,
        hub_invite_code: payload.hub_invite_code.as_deref().unwrap_or_default(),
        hub_invite_vanity: payload.hub_invite_vanity.as_deref().unwrap_or_default(),
        rules,
    };

    let verdict = automod::evaluate(&input);
    let explicit_media = is_explicit_media(&input, &payload.attachments);

    json!({
        "blockedRule": verdict.blocked_rule,
        "matchedKeyword": verdict.matched_keyword,
        "charFlood": verdict.char_flood,
        "explicitMedia": explicit_media,
    })
}

fn is_explicit_media(input: &automod::AutomodInput<'_>, attachments: &[Value]) -> bool {
    if !input.rules.filter_explicit_media || input.is_privileged || attachments.is_empty() {
        return false;
    }

    let labelled = attachments.iter().any(|attachment| {
        let name = attachment.get("name").and_then(Value::as_str).unwrap_or_default();
        let url = attachment.get("url").and_then(Value::as_str).unwrap_or_default();
        automod::explicit_media_label().is_match(&format!("{name} {url}"))
    });

    if labelled {
        return true;
    }

    let classified = classify(ClassifyPayload {
        content: Some(Value::String(input.content.to_string())),
        attachments: Some(Value::Array(attachments.to_vec())),
        explicit_sensitivity: None,
        scan_safe_dm: Some(true),
    });

    matches!(classified["sensitivity"].as_str(), Some("graphic") | Some("mature"))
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

    #[test]
    fn evaluates_automod_message_from_payload() {
        let payload: EvaluateMessagePayload = serde_json::from_value(json!({
            "content": "hai @everyone",
            "safety": { "blockEveryoneMentions": true }
        }))
        .expect("payload");

        let result = evaluate_message(payload);
        assert_eq!(result["blockedRule"], "blockEveryoneMentions");
        assert_eq!(result["matchedKeyword"], "@everyone");
    }

    #[test]
    fn automod_keeps_rate_signals() {
        let payload: EvaluateMessagePayload = serde_json::from_value(json!({
            "content": "aaaaaaaaaaaa",
            "attachments": [{ "name": "clip", "url": "nsfw_1.mp4" }],
            "safety": { "filterExplicitMedia": true }
        }))
        .expect("payload");

        let result = evaluate_message(payload);
        assert_eq!(result["charFlood"], true);
        assert_eq!(result["explicitMedia"], true);
        assert_eq!(result["blockedRule"], Value::Null);
    }
}
