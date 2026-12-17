//! Data layer media: decoding payload JSON untuk pembuatan thumbnail dan
//! encoding hasilnya kembali menjadi JSON.

use serde::Deserialize;
use serde_json::{json, Value};

use crate::features::media::domain::thumbnail::{self, DEFAULT_MAX_DIMENSION};

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MakeThumbnailPayload {
    #[serde(default, deserialize_with = "deserialize_bytes")]
    pub bytes: Vec<u8>,
    pub max_dimension: Option<u32>,
}

fn deserialize_bytes<'de, D>(deserializer: D) -> Result<Vec<u8>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    use serde::de::Error;

    let value = serde_json::Value::deserialize(deserializer)?;

    match value {
        serde_json::Value::String(encoded) => crate::shared::base64::decode(&encoded)
            .ok_or_else(|| D::Error::custom("base64 tidak valid")),

        serde_json::Value::Array(items) => items
            .into_iter()
            .map(|item| {
                item.as_u64()
                    .and_then(|number| u8::try_from(number).ok())
                    .ok_or_else(|| D::Error::custom("byte tidak valid"))
            })
            .collect(),

        _ => Err(D::Error::custom("format bytes tidak dikenal")),
    }
}

pub fn make_thumbnail(payload: MakeThumbnailPayload) -> Result<Value, String> {
    let max_dimension = payload.max_dimension.unwrap_or(DEFAULT_MAX_DIMENSION);
    let thumb = thumbnail::make_thumbnail(&payload.bytes, max_dimension)?;

    Ok(json!({
        "thumbnailBytes": thumb.bytes,
        "mime": thumb.mime,
        "width": thumb.width,
        "height": thumb.height,
    }))
}

#[cfg(test)]
mod tests {
    use image::ImageEncoder;

    use super::*;

    fn tiny_png() -> Vec<u8> {
        let mut bytes = Vec::new();
        let image = image::RgbaImage::from_pixel(32, 32, image::Rgba([1, 2, 3, 255]));
        image::codecs::png::PngEncoder::new(&mut bytes)
            .write_image(image.as_raw(), 32, 32, image::ExtendedColorType::Rgba8)
            .expect("encode png");
        bytes
    }

    #[test]
    fn encodes_thumbnail_result_as_json() {
        let payload: MakeThumbnailPayload = serde_json::from_value(json!({
            "bytes": tiny_png(),
            "maxDimension": 16
        }))
        .expect("payload");

        let result = make_thumbnail(payload).expect("thumbnail");
        assert_eq!(result["mime"], "image/png");
        assert_eq!(result["width"], 16);
        assert!(result["thumbnailBytes"].is_array());
    }

    #[test]
    fn accepts_base64_and_array_bytes() {
        let payload: MakeThumbnailPayload =
            serde_json::from_value(json!({ "bytes": "SGVsbG8=" })).expect("payload");
        assert_eq!(payload.bytes, b"Hello".to_vec());

        let payload: MakeThumbnailPayload =
            serde_json::from_value(json!({ "bytes": [72, 101, 108, 108, 111] })).expect("payload");
        assert_eq!(payload.bytes, b"Hello".to_vec());
    }

    #[test]
    fn rejects_invalid_image_payload() {
        let payload = MakeThumbnailPayload {
            bytes: b"bukan gambar".to_vec(),
            max_dimension: Some(64),
        };
        assert!(make_thumbnail(payload).is_err());
    }
}
