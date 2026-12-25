//! Presentation layer studio: event `compute.request` untuk op `studio.*`
//! menjadi `compute.result`.

use serde_json::{json, Value};

use crate::core::error::{ComputeError, ComputeResult};
use crate::features::studio::data::render_payload::{
    BurnSubtitlesPayload, CutClipPayload, ExtractAudioPayload, ProbePayload,
};
use crate::features::studio::domain::ffmpeg;

pub fn handle(op: &str, payload: Value) -> ComputeResult<Value> {
    match op {
        "studio.extract_audio" => {
            let payload: ExtractAudioPayload = parse(payload)?;
            ffmpeg::extract_audio(&payload.input_path, &payload.output_path)
                .map_err(ComputeError::InvalidPayload)?;
            Ok(json!({ "audioPath": payload.output_path }))
        }
        "studio.cut_clip" => {
            let payload: CutClipPayload = parse(payload)?;
            ffmpeg::cut_clip(
                &payload.input_path,
                payload.start,
                payload.duration,
                &payload.output_path,
                payload.aspect.as_deref(),
                payload.camera_motion.as_deref(),
            )
            .map_err(ComputeError::InvalidPayload)?;
            Ok(json!({
                "clipPath": payload.output_path,
                "start": payload.start,
                "duration": payload.duration,
                "aspect": payload.aspect,
                "cameraMotion": payload.camera_motion,
            }))
        }
        "studio.burn_subtitles" => {
            let payload: BurnSubtitlesPayload = parse(payload)?;
            ffmpeg::burn_subtitles(
                &payload.input_path,
                &payload.subtitle_path,
                &payload.output_path,
                payload.force_style.as_deref(),
            )
            .map_err(ComputeError::InvalidPayload)?;
            Ok(json!({ "videoPath": payload.output_path }))
        }
        "studio.probe_duration" => {
            let payload: ProbePayload = parse(payload)?;
            let duration =
                ffmpeg::probe_duration(&payload.path).map_err(ComputeError::InvalidPayload)?;
            Ok(json!({ "duration": duration }))
        }
        "studio.probe_dimensions" => {
            let payload: ProbePayload = parse(payload)?;
            let (width, height) =
                ffmpeg::probe_dimensions(&payload.path).map_err(ComputeError::InvalidPayload)?;
            Ok(json!({ "width": width, "height": height }))
        }
        _ => Err(ComputeError::InvalidPayload(format!(
            "unknown studio op: {op}"
        ))),
    }
}

fn parse<T: serde::de::DeserializeOwned>(payload: Value) -> ComputeResult<T> {
    serde_json::from_value(payload).map_err(|error| ComputeError::InvalidPayload(error.to_string()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_unknown_studio_ops() {
        assert!(handle("studio.unknown", json!({})).is_err());
    }

    #[test]
    fn validates_payload_shape() {
        assert!(handle("studio.extract_audio", json!({ "inputPath": "a.mp4" })).is_err());
    }

    #[test]
    fn probes_dimensions_of_fixture_when_available() {
        let fixture = concat!(env!("CARGO_MANIFEST_DIR"), "/../../public/videos/streamer-10s.mp4");
        if !std::path::Path::new(fixture).exists() {
            return;
        }
        let result = handle("studio.probe_dimensions", json!({ "path": fixture })).expect("probe");
        assert_eq!(result["width"], 960);
        assert_eq!(result["height"], 540);
    }
}
