//! Presentation layer media: event `compute.request` untuk op `media.*`
//! menjadi `compute.result`.

use serde_json::Value;

use crate::core::error::{ComputeError, ComputeResult};
use crate::features::media::data::detect_payload::{self, DetectTypePayload};
use crate::features::media::data::shop_video_payload::{self, RenderShopVideoPayload};
use crate::features::media::data::thumbnail_payload::{self, MakeThumbnailPayload};

pub fn handle(op: &str, payload: Value) -> ComputeResult<Value> {
    match op {
        "media.detect_type" => {
            let payload: DetectTypePayload = serde_json::from_value(payload)
                .map_err(|error| ComputeError::InvalidPayload(error.to_string()))?;
            Ok(detect_payload::detect_type(payload))
        }
        "media.make_thumbnail" => {
            let payload: MakeThumbnailPayload = serde_json::from_value(payload)
                .map_err(|error| ComputeError::InvalidPayload(error.to_string()))?;
            thumbnail_payload::make_thumbnail(payload).map_err(ComputeError::InvalidPayload)
        }
        "media.render_shop_video" => {
            let payload: RenderShopVideoPayload = serde_json::from_value(payload)
                .map_err(|error| ComputeError::InvalidPayload(error.to_string()))?;
            shop_video_payload::render_shop_video(payload).map_err(ComputeError::InvalidPayload)
        }
        _ => Err(ComputeError::InvalidPayload(format!(
            "unknown media op: {op}"
        ))),
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn dispatches_media_detection() {
        let result = handle(
            "media.detect_type",
            json!({ "headBytes": [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A] }),
        )
        .expect("detect");
        assert_eq!(result["detectedMime"], "image/png");
    }

    #[test]
    fn rejects_unknown_media_ops() {
        assert!(handle("media.unknown", json!({})).is_err());
    }
}
