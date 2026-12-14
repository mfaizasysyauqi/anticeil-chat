//! Data layer community: payload HTML menjadi item YouTube lalu JSON hasil.

use serde::Deserialize;
use serde_json::{json, Value};

use crate::features::community::domain::youtube_search;

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExtractYoutubePayload {
    pub html: Option<String>,
}

pub fn extract_youtube_items(payload: ExtractYoutubePayload) -> Value {
    let items = youtube_search::extract_items(payload.html.as_deref().unwrap_or_default());
    json!({ "items": items })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_items_from_payload_json() {
        let payload: ExtractYoutubePayload = serde_json::from_value(json!({
            "html": "<script>ytInitialData = {\"contents\":{\"twoColumnSearchResultsRenderer\":{\"primaryContents\":{\"sectionListRenderer\":{\"contents\":[{\"itemSectionRenderer\":{\"contents\":[{\"videoRenderer\":{\"videoId\":\"v1\",\"title\":{\"runs\":[{\"text\":\"Judul\"}]}}}]}}]}}}}}};</script>"
        }))
        .expect("payload");

        let result = extract_youtube_items(payload);
        assert_eq!(result["items"][0]["id"], "v1");
        assert_eq!(result["items"][0]["title"], "Judul");
        assert_eq!(result["items"][0]["uploadedAt"], "");
    }

    #[test]
    fn returns_empty_items_without_html() {
        let result = extract_youtube_items(ExtractYoutubePayload::default());
        assert_eq!(result["items"], json!([]));
    }
}
