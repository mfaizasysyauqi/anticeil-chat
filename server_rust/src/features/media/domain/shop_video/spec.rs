//! Domain layer media: schema spec animasi shop (JSON deklaratif, sama dengan
//! `tools/shop-video-python`) plus validasi batas resource agar payload tak
//! dipercaya tidak menghabiskan memori worker.

use std::path::{Path, PathBuf};

use serde::Deserialize;

pub const DEFAULT_WIDTH: u32 = 1080;
pub const DEFAULT_HEIGHT: u32 = 1920;
pub const DEFAULT_FPS: u32 = 30;
pub const MAX_DIMENSION: u32 = 4096;
pub const MAX_FPS: u32 = 60;
pub const MAX_DURATION_SECONDS: f32 = 60.0;
pub const MAX_FRAMES: u32 = MAX_FPS * MAX_DURATION_SECONDS as u32;

fn default_size() -> [u32; 2] {
    [DEFAULT_WIDTH, DEFAULT_HEIGHT]
}

fn default_fps() -> u32 {
    DEFAULT_FPS
}

fn default_half() -> f32 {
    0.5
}

fn default_layer_kind() -> String {
    "text".to_string()
}

fn default_angle() -> f32 {
    90.0
}

fn default_gradient_colors() -> Vec<String> {
    vec!["#0f172a".to_string(), "#1e293b".to_string()]
}

fn default_solid_color() -> String {
    "#0f172a".to_string()
}

pub fn find_root(start: &Path) -> PathBuf {
    for candidate in [start.to_path_buf()]
        .into_iter()
        .chain(start.ancestors().skip(1).map(Path::to_path_buf))
    {
        if candidate.join("package.json").exists() {
            return candidate;
        }
    }
    std::env::current_dir().unwrap_or_else(|_| PathBuf::from("."))
}

#[derive(Debug, Clone, Deserialize)]
pub struct ShopVideoSpec {
    #[serde(default)]
    pub name: Option<String>,
    #[serde(default = "default_size")]
    pub size: [u32; 2],
    #[serde(default = "default_fps")]
    pub fps: u32,
    #[serde(default)]
    pub duration: Option<f32>,
    #[serde(default)]
    pub font: Option<String>,
    #[serde(default)]
    pub background: Background,
    #[serde(default)]
    pub layers: Vec<Layer>,
    #[serde(default)]
    pub scenes: Vec<Scene>,
}

impl ShopVideoSpec {
    pub fn name(&self) -> &str {
        self.name.as_deref().unwrap_or("shop-video")
    }

    pub fn duration(&self) -> f32 {
        if let Some(duration) = self.duration {
            return duration;
        }
        if self.scenes.is_empty() {
            return 2.0;
        }
        self.scenes
            .iter()
            .map(|scene| scene.end)
            .fold(0.0, f32::max)
    }

    pub fn frame_count(&self) -> u32 {
        ((self.duration() * self.fps as f32).round() as u32).min(MAX_FRAMES)
    }

    pub fn validate(&self) -> Result<(), String> {
        let [width, height] = self.size;

        if width == 0 || height == 0 || width > MAX_DIMENSION || height > MAX_DIMENSION {
            return Err(format!("ukuran canvas tidak valid: {width}x{height}"));
        }

        if self.fps == 0 || self.fps > MAX_FPS {
            return Err(format!("fps tidak valid: {}", self.fps));
        }

        let duration = self.duration();

        if !duration.is_finite() || duration <= 0.0 || duration > MAX_DURATION_SECONDS {
            return Err(format!("durasi tidak valid: {duration}"));
        }

        for scene in &self.scenes {
            if !scene.start.is_finite() || !scene.end.is_finite() || scene.end <= scene.start {
                return Err(format!("scene tidak valid: {}..{}", scene.start, scene.end));
            }
        }

        Ok(())
    }
}

#[derive(Debug, Clone, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum Background {
    Solid {
        #[serde(default = "default_solid_color")]
        color: String,
    },
    Gradient {
        #[serde(default = "default_gradient_colors")]
        colors: Vec<String>,
        #[serde(default = "default_angle")]
        angle: f32,
    },
    Image {
        src: String,
    },
}

impl Default for Background {
    fn default() -> Self {
        Self::Solid {
            color: default_solid_color(),
        }
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct Layer {
    #[serde(rename = "type", default = "default_layer_kind")]
    pub kind: String,
    #[serde(default)]
    pub src: Option<String>,
    #[serde(default)]
    pub w: Option<f32>,
    #[serde(default)]
    pub text: Option<String>,
    #[serde(default)]
    pub size: Option<f32>,
    #[serde(default)]
    pub color: Option<String>,
    #[serde(default)]
    pub weight: Option<String>,
    #[serde(default)]
    pub align: Option<String>,
    #[serde(default)]
    pub line_height: Option<f32>,
    #[serde(default)]
    pub bg: Option<String>,
    #[serde(default)]
    pub border: Option<String>,
    #[serde(default = "default_half")]
    pub x: f32,
    #[serde(default = "default_half")]
    pub y: f32,
    #[serde(default)]
    pub opacity: Option<f32>,
    #[serde(default, rename = "float")]
    pub float_loop: bool,
    #[serde(default, rename = "in")]
    pub enter: Option<Anim>,
    #[serde(default)]
    pub out: Option<Anim>,
}

impl Layer {
    pub fn uses_text(&self) -> bool {
        self.kind != "image"
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct Anim {
    #[serde(default)]
    pub preset: Option<String>,
    #[serde(default)]
    pub dur: Option<f32>,
    #[serde(default)]
    pub delay: Option<f32>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct Scene {
    pub start: f32,
    pub end: f32,
    #[serde(default)]
    pub layers: Vec<Layer>,
}

#[cfg(test)]
mod tests {
    use super::*;

    fn parse(value: serde_json::Value) -> ShopVideoSpec {
        serde_json::from_value(value).expect("spec")
    }

    #[test]
    fn applies_defaults() {
        let spec = parse(serde_json::json!({}));
        assert_eq!(spec.size, [DEFAULT_WIDTH, DEFAULT_HEIGHT]);
        assert_eq!(spec.fps, DEFAULT_FPS);
        assert_eq!(spec.duration(), 2.0);
        assert!(matches!(spec.background, Background::Solid { .. }));
    }

    #[test]
    fn derives_duration_from_scenes() {
        let spec = parse(serde_json::json!({
            "scenes": [
                { "start": 0, "end": 2.5, "layers": [] },
                { "start": 2.5, "end": 8, "layers": [] }
            ]
        }));
        assert_eq!(spec.duration(), 8.0);
        assert_eq!(spec.frame_count(), 240);
    }

    #[test]
    fn parses_layers_with_animation_aliases() {
        let spec = parse(serde_json::json!({
            "scenes": [{
                "start": 0, "end": 1,
                "layers": [{
                    "type": "image", "src": "a.png", "w": 0.5, "float": true,
                    "in": { "preset": "pop", "dur": 0.4 },
                    "out": { "preset": "fade", "dur": 0.2 }
                }]
            }]
        }));
        let layer = &spec.scenes[0].layers[0];
        assert!(layer.float_loop);
        assert_eq!(
            layer.enter.as_ref().and_then(|anim| anim.preset.as_deref()),
            Some("pop")
        );
        assert_eq!(
            layer.out.as_ref().and_then(|anim| anim.preset.as_deref()),
            Some("fade")
        );
    }

    #[test]
    fn validates_resource_bounds() {
        assert!(parse(serde_json::json!({})).validate().is_ok());
        assert!(parse(serde_json::json!({ "size": [0, 100] }))
            .validate()
            .is_err());
        assert!(parse(serde_json::json!({ "size": [5000, 100] }))
            .validate()
            .is_err());
        assert!(parse(serde_json::json!({ "fps": 0 })).validate().is_err());
        assert!(parse(serde_json::json!({ "fps": 120 })).validate().is_err());
        assert!(parse(serde_json::json!({ "duration": 120 }))
            .validate()
            .is_err());
        assert!(parse(serde_json::json!({
            "scenes": [{ "start": 2, "end": 1, "layers": [] }]
        }))
        .validate()
        .is_err());
    }
}
