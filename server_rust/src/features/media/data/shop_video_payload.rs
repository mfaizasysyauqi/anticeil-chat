//! Data layer media: payload op `media.render_shop_video` - merender satu frame
//! spec animasi shop dan mengembalikannya sebagai PNG base64.

use std::path::PathBuf;

use image::ImageEncoder;
use serde::Deserialize;
use serde_json::{json, Value};

use crate::features::media::domain::shop_video::render::RenderContext;
use crate::features::media::domain::shop_video::spec::ShopVideoSpec;
use crate::shared::base64;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RenderShopVideoPayload {
    pub spec: ShopVideoSpec,
    #[serde(default)]
    pub root: Option<String>,
    #[serde(default)]
    pub frame: Option<u32>,
}

pub fn render_shop_video(payload: RenderShopVideoPayload) -> Result<Value, String> {
    let root = payload
        .root
        .map(PathBuf::from)
        .unwrap_or_else(|| std::env::current_dir().unwrap_or_else(|_| PathBuf::from(".")));

    let context = RenderContext::new(payload.spec, &root)?;
    let frame_count = context.spec.frame_count();
    let frame = payload
        .frame
        .unwrap_or(frame_count / 2)
        .min(frame_count.saturating_sub(1));
    let canvas = context.render_frame(frame as f32 / context.spec.fps as f32);
    let image = canvas.to_rgba_image();

    let mut png = Vec::new();
    image::codecs::png::PngEncoder::new(&mut png)
        .write_image(
            image.as_raw(),
            image.width(),
            image.height(),
            image::ExtendedColorType::Rgba8,
        )
        .map_err(|error| error.to_string())?;

    Ok(json!({
        "png": base64::encode(&png),
        "width": image.width(),
        "height": image.height(),
        "frame": frame,
        "frameCount": frame_count,
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tiny_spec() -> Value {
        json!({
            "name": "tiny",
            "size": [16, 24],
            "fps": 10,
            "duration": 1,
            "background": { "type": "solid", "color": "#102030" },
            "scenes": []
        })
    }

    #[test]
    fn renders_poster_frame_as_base64_png() {
        let payload: RenderShopVideoPayload =
            serde_json::from_value(json!({ "spec": tiny_spec(), "root": "." })).expect("payload");
        let result = render_shop_video(payload).expect("render");

        assert_eq!(result["width"], 16);
        assert_eq!(result["height"], 24);
        assert_eq!(result["frame"], 5);
        assert_eq!(result["frameCount"], 10);

        let png = base64::decode(result["png"].as_str().expect("png")).expect("base64");
        let decoded = image::load_from_memory(&png).expect("png valid");
        assert_eq!((decoded.width(), decoded.height()), (16, 24));
    }

    #[test]
    fn rejects_invalid_spec() {
        let payload: RenderShopVideoPayload = serde_json::from_value(json!({
            "spec": { "size": [0, 10] },
            "root": "."
        }))
        .expect("payload");
        assert!(render_shop_video(payload).is_err());
    }
}
