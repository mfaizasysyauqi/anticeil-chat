//! Domain layer media: render frame dari spec animasi shop. Matematika animasi
//! adalah port dari `tools/shop-video-python/spec.py` supaya kedua implementasi
//! berperilaku sama.

use std::collections::HashMap;
use std::path::{Path, PathBuf};

use super::canvas::{blit, cover_resize, gradient_canvas, parse_color, parse_color_scaled, Canvas};
use super::spec::{Background, Layer, ShopVideoSpec};
use super::text::TextRenderer;

pub const SLIDE_DISTANCE: f32 = 0.06;
pub const FLOAT_AMPLITUDE: f32 = 0.008;
pub const FLOAT_SPEED: f32 = 0.5;
pub const MIN_TEXT_PX: f32 = 8.0;

#[derive(Debug, Clone, Copy)]
pub struct LayerState {
    pub dx: f32,
    pub dy: f32,
    pub scale: f32,
    pub alpha: f32,
}

impl LayerState {
    pub fn base(alpha: f32) -> Self {
        Self {
            dx: 0.0,
            dy: 0.0,
            scale: 1.0,
            alpha: alpha.clamp(0.0, 1.0),
        }
    }

    pub fn merge(self, other: Self) -> Self {
        Self {
            dx: self.dx + other.dx,
            dy: self.dy + other.dy,
            scale: self.scale * other.scale,
            alpha: (self.alpha * other.alpha).clamp(0.0, 1.0),
        }
    }
}

fn out_cubic(p: f32) -> f32 {
    1.0 - (1.0 - p).powi(3)
}

fn out_back(p: f32) -> f32 {
    let c1 = 1.70158f32;
    let c3 = c1 + 1.0;
    1.0 + c3 * (p - 1.0).powi(3) + c1 * (p - 1.0).powi(2)
}

pub fn preset_state(name: &str, p: f32) -> LayerState {
    let p = p.clamp(0.0, 1.0);
    let mut state = LayerState::base(p);

    match name {
        "slide_up" => state.dy = (1.0 - out_cubic(p)) * SLIDE_DISTANCE,
        "slide_down" => state.dy = -(1.0 - out_cubic(p)) * SLIDE_DISTANCE,
        "slide_left" => state.dx = (1.0 - out_cubic(p)) * SLIDE_DISTANCE,
        "slide_right" => state.dx = -(1.0 - out_cubic(p)) * SLIDE_DISTANCE,
        "pop" => {
            state.scale = 0.6 + 0.4 * out_back(p);
            state.alpha = (p * 2.0).clamp(0.0, 1.0);
        }
        "zoom_in" => state.scale = 1.3 - 0.3 * out_cubic(p),
        "zoom_out" => state.scale = 0.7 + 0.3 * out_cubic(p),
        _ => {}
    }

    state
}

fn anim_state(anim: &super::spec::Anim, progress: f32) -> LayerState {
    preset_state(anim.preset.as_deref().unwrap_or("fade"), progress)
}

pub fn layer_state(layer: &Layer, start: f32, end: f32, t: f32) -> LayerState {
    let mut state = LayerState::base(layer.opacity.unwrap_or(1.0));

    if let Some(enter) = &layer.enter {
        let dur = enter.dur.unwrap_or(0.4).max(1e-3);
        let delay = enter.delay.unwrap_or(0.0);
        state = state.merge(anim_state(enter, (t - start - delay) / dur));
    }

    if let Some(leave) = &layer.out {
        let dur = leave.dur.unwrap_or(0.3).max(1e-3);
        state = state.merge(anim_state(leave, (end - t) / dur));
    }

    if layer.float_loop {
        state.dy += ((t - start) * std::f32::consts::TAU * FLOAT_SPEED).sin() * FLOAT_AMPLITUDE;
    }

    state
}

pub fn resolve_asset(root: &Path, src: &str) -> PathBuf {
    let path = Path::new(src);
    if path.is_absolute() {
        path.to_path_buf()
    } else {
        root.join(path)
    }
}

fn image_sources(spec: &ShopVideoSpec) -> Vec<String> {
    let mut sources: Vec<String> = Vec::new();
    let mut push = |src: &str| {
        if !sources.iter().any(|existing| existing == src) {
            sources.push(src.to_string());
        }
    };

    if let Background::Image { src } = &spec.background {
        push(src);
    }

    let scene_layers = spec.scenes.iter().flat_map(|scene| scene.layers.iter());
    for layer in spec.layers.iter().chain(scene_layers) {
        if layer.kind == "image" {
            if let Some(src) = &layer.src {
                push(src);
            }
        }
    }

    sources
}

fn spec_needs_text(spec: &ShopVideoSpec) -> bool {
    let scene_layers = spec.scenes.iter().flat_map(|scene| scene.layers.iter());
    spec.layers.iter().chain(scene_layers).any(Layer::uses_text)
}

pub struct RenderContext {
    pub spec: ShopVideoSpec,
    root: PathBuf,
    text: Option<TextRenderer>,
    images: HashMap<String, image::RgbaImage>,
    background: Canvas,
}

impl RenderContext {
    pub fn new(spec: ShopVideoSpec, root: &Path) -> Result<Self, String> {
        spec.validate()?;

        let font_path = spec.font.as_deref().map(|font| resolve_asset(root, font));
        let text = match TextRenderer::load(font_path.as_deref()) {
            Ok(renderer) => Some(renderer),
            Err(error) => {
                if spec_needs_text(&spec) {
                    return Err(error);
                }
                None
            }
        };

        let mut images = HashMap::new();
        for src in image_sources(&spec) {
            let path = resolve_asset(root, &src);
            let bytes = std::fs::read(&path)
                .map_err(|error| format!("gagal membaca {}: {error}", path.display()))?;
            let decoded = image::load_from_memory(&bytes)
                .map_err(|error| format!("{}: {error}", path.display()))?
                .to_rgba8();
            images.insert(src, decoded);
        }

        let background = build_background(&spec, &images)?;

        Ok(Self {
            spec,
            root: root.to_path_buf(),
            text,
            images,
            background,
        })
    }

    pub fn root(&self) -> &Path {
        &self.root
    }

    pub fn render_frame(&self, t: f32) -> Canvas {
        let mut canvas = self.background.clone();
        let duration = self.spec.duration();

        for layer in &self.spec.layers {
            self.draw_layer(&mut canvas, layer, 0.0, duration, t);
        }

        for scene in &self.spec.scenes {
            if t >= scene.start && t < scene.end {
                for layer in &scene.layers {
                    self.draw_layer(&mut canvas, layer, scene.start, scene.end, t);
                }
            }
        }

        canvas
    }

    fn draw_layer(&self, canvas: &mut Canvas, layer: &Layer, start: f32, end: f32, t: f32) {
        let state = layer_state(layer, start, end, t);
        if state.alpha <= 0.004 {
            return;
        }
        let cx = (layer.x + state.dx) * canvas.width as f32;
        let cy = (layer.y + state.dy) * canvas.height as f32;

        match layer.kind.as_str() {
            "image" => self.draw_image(canvas, layer, cx, cy, state),
            "badge" => self.draw_badge(canvas, layer, cx, cy, state),
            _ => self.draw_text(canvas, layer, cx, cy, state),
        }
    }

    fn draw_image(&self, canvas: &mut Canvas, layer: &Layer, cx: f32, cy: f32, state: LayerState) {
        let Some(source) = layer.src.as_ref().and_then(|src| self.images.get(src)) else {
            return;
        };
        let target_width = ((layer.w.unwrap_or(0.5) * canvas.width as f32) * state.scale).max(1.0);
        let ratio = target_width / source.width() as f32;
        let target_height = (source.height() as f32 * ratio).max(1.0);
        let resized = image::imageops::resize(
            source,
            target_width as u32,
            target_height as u32,
            image::imageops::FilterType::Lanczos3,
        );
        blit(
            canvas,
            &resized,
            cx - target_width / 2.0,
            cy - target_height / 2.0,
            state.alpha,
        );
    }

    fn draw_text(&self, canvas: &mut Canvas, layer: &Layer, cx: f32, cy: f32, state: LayerState) {
        let Some(text_renderer) = &self.text else {
            return;
        };
        let text = layer.text.as_deref().unwrap_or("");
        let px = (layer.size.unwrap_or(0.06) * canvas.width as f32 * state.scale).max(MIN_TEXT_PX);
        let lines: Vec<&str> = text.split('\n').collect();
        let line_height = px * layer.line_height.unwrap_or(1.2);
        let weight = layer.weight.as_deref();
        let (ascent, _descent) = text_renderer.line_metrics(px, weight);
        let total = line_height * lines.len() as f32;
        let top = cy - (total + px) / 2.0;
        let color = parse_color_scaled(layer.color.as_deref().unwrap_or("#f8fafc"), state.alpha);

        for (index, line) in lines.iter().enumerate() {
            let line_width = text_renderer.line_width(line, px, weight);
            let x = match layer.align.as_deref() {
                Some("left") => cx,
                Some("right") => cx - line_width,
                _ => cx - line_width / 2.0,
            };
            let baseline = top + index as f32 * line_height + ascent;
            text_renderer.draw_line(canvas, line, px, x, baseline, color, weight);
        }
    }

    fn draw_badge(&self, canvas: &mut Canvas, layer: &Layer, cx: f32, cy: f32, state: LayerState) {
        let Some(text_renderer) = &self.text else {
            return;
        };
        let text = layer.text.as_deref().unwrap_or("");
        let px = (layer.size.unwrap_or(0.045) * canvas.width as f32 * state.scale).max(MIN_TEXT_PX);
        let text_width = text_renderer.line_width(text, px, Some("bold"));
        let (ascent, descent) = text_renderer.line_metrics(px, Some("bold"));

        let width = text_width + px * 0.62 * 2.0;
        let height = (ascent + descent.abs()) + px * 0.34 * 2.0;
        let left = cx - width / 2.0;
        let top = cy - height / 2.0;
        let radius = height / 2.0;

        let background = parse_color_scaled(layer.bg.as_deref().unwrap_or("#e2b84a"), state.alpha);

        if let Some(border) = &layer.border {
            canvas.fill_rounded_rect(
                left,
                top,
                left + width,
                top + height,
                radius,
                parse_color_scaled(border, state.alpha),
            );
            let inset = (px / 14.0).max(2.0);
            canvas.fill_rounded_rect(
                left + inset,
                top + inset,
                left + width - inset,
                top + height - inset,
                (height - inset * 2.0) / 2.0,
                background,
            );
        } else {
            canvas.fill_rounded_rect(left, top, left + width, top + height, radius, background);
        }

        let color = parse_color_scaled(layer.color.as_deref().unwrap_or("#0f172a"), state.alpha);
        let baseline = cy + (ascent + descent) / 2.0;
        text_renderer.draw_line(
            canvas,
            text,
            px,
            cx - text_width / 2.0,
            baseline,
            color,
            Some("bold"),
        );
    }
}

fn build_background(
    spec: &ShopVideoSpec,
    images: &HashMap<String, image::RgbaImage>,
) -> Result<Canvas, String> {
    let [width, height] = spec.size;

    Ok(match &spec.background {
        Background::Image { src } => {
            let source = images
                .get(src)
                .ok_or_else(|| format!("gambar background tidak ditemukan: {src}"))?;
            let covered = cover_resize(source, width, height);
            let mut canvas = Canvas::new(width, height);
            blit(&mut canvas, &covered, 0.0, 0.0, 1.0);
            canvas
        }
        Background::Gradient { colors, angle } => {
            let stops: Vec<_> = colors.iter().map(|color| parse_color(color)).collect();
            gradient_canvas(width, height, &stops, *angle)
        }
        Background::Solid { color } => Canvas::filled(width, height, parse_color(color)),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::features::media::domain::shop_video::spec::ShopVideoSpec;

    fn spec(value: serde_json::Value) -> ShopVideoSpec {
        serde_json::from_value(value).expect("spec")
    }

    #[test]
    fn preset_math_matches_reference() {
        let settled = preset_state("pop", 1.0);
        assert!((settled.scale - 1.0).abs() < 0.01);
        assert_eq!(settled.alpha, 1.0);

        let hidden = preset_state("slide_up", 0.0);
        assert!((hidden.dy - SLIDE_DISTANCE).abs() < 1e-6);
        assert_eq!(hidden.alpha, 0.0);

        let fade = preset_state("fade", 0.5);
        assert_eq!(fade.alpha, 0.5);
        assert_eq!(fade.scale, 1.0);
    }

    #[test]
    fn layer_state_combines_in_and_out() {
        let layer = Layer {
            kind: "text".to_string(),
            src: None,
            w: None,
            text: Some("Halo".to_string()),
            size: None,
            color: None,
            weight: None,
            align: None,
            line_height: None,
            bg: None,
            border: None,
            x: 0.5,
            y: 0.5,
            opacity: None,
            float_loop: false,
            enter: Some(super::super::spec::Anim {
                preset: Some("fade".to_string()),
                dur: Some(1.0),
                delay: None,
            }),
            out: Some(super::super::spec::Anim {
                preset: Some("fade".to_string()),
                dur: Some(1.0),
                delay: None,
            }),
        };
        let middle = layer_state(&layer, 0.0, 4.0, 2.0);
        assert!((middle.alpha - 1.0).abs() < 1e-6);
        let end = layer_state(&layer, 0.0, 4.0, 3.5);
        assert!(end.alpha < 1.0);
        let start = layer_state(&layer, 0.0, 4.0, 0.25);
        assert!(start.alpha < 1.0);
    }

    #[test]
    fn renders_solid_background_frames() {
        let spec = spec(serde_json::json!({
            "size": [32, 48],
            "duration": 1,
            "background": { "type": "solid", "color": "#ff0000" },
            "scenes": [{ "start": 0, "end": 1, "layers": [] }]
        }));
        let context = RenderContext::new(spec, Path::new(".")).expect("context");
        let canvas = context.render_frame(0.5);
        assert_eq!((canvas.width, canvas.height), (32, 48));
        assert_eq!(&canvas.data[0..3], &[255, 0, 0]);
    }

    #[test]
    fn renders_image_layers_from_disk() {
        let dir = std::env::temp_dir().join("anticeil_shop_video_test");
        std::fs::create_dir_all(&dir).expect("dir");
        let asset = dir.join("dot.png");
        image::RgbaImage::from_pixel(4, 4, image::Rgba([0, 255, 0, 255]))
            .save(&asset)
            .expect("save");

        let spec = spec(serde_json::json!({
            "size": [40, 40],
            "duration": 1,
            "background": { "type": "solid", "color": "#000000" },
            "layers": [{ "type": "image", "src": "dot.png", "w": 0.5, "x": 0.5, "y": 0.5 }]
        }));
        let context = RenderContext::new(spec, &dir).expect("context");
        let canvas = context.render_frame(0.5);
        let center = ((20 * 40 + 20) * 4) as usize;
        assert_eq!(canvas.data[center + 1], 255);

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn rejects_missing_image_assets() {
        let spec = spec(serde_json::json!({
            "duration": 1,
            "layers": [{ "type": "image", "src": "tidak_ada.png" }]
        }));
        assert!(RenderContext::new(spec, Path::new(".")).is_err());
    }
}
