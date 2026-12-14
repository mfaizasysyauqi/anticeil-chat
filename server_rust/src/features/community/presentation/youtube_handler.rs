//! Presentation layer community: event `compute.request` untuk op
//! `community.*` menjadi `compute.result`.

use serde_json::Value;

use crate::core::error::{ComputeError, ComputeResult};
use crate::features::community::data::youtube_payload::{self, ExtractYoutubePayload};

pub fn handle(op: &str, payload: Value) -> ComputeResult<Value> {
    match op {
        "community.youtube_extract" => {
            let payload: ExtractYoutubePayload = serde_json::from_value(payload)
                .map_err(|error| ComputeError::InvalidPayload(error.to_string()))?;
            Ok(youtube_payload::extract_youtube_items(payload))
        }
        _ => Err(ComputeError::InvalidPayload(format!(
            "unknown community op: {op}"
        ))),
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn dispatches_youtube_extraction() {
        let result = handle(
            "community.youtube_extract",
            json!({ "html": "<script>ytInitialData = {\"contents\":{\"twoColumnSearchResultsRenderer\":{\"primaryContents\":{\"sectionListRenderer\":{\"contents\":[{\"itemSectionRenderer\":{\"contents\":[{\"videoRenderer\":{\"videoId\":\"v9\"}}]}}]}}}}}};</script>" }),
        )
        .expect("extract");

        assert_eq!(result["items"][0]["id"], "v9");
    }

    #[test]
    fn rejects_unknown_community_ops() {
        assert!(handle("community.unknown", json!({})).is_err());
    }
}
