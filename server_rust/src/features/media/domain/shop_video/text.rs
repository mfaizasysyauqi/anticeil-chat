//! Domain layer media: rasterisasi teks untuk renderer spec animasi shop
//! memakai `ab_glyph`, dengan fallback font sistem yang sama seperti tool Python.

use std::path::{Path, PathBuf};

use ab_glyph::{Font, FontArc, PxScale, ScaleFont};

use super::canvas::{Canvas, Color};

pub const REGULAR_FALLBACKS: [&str; 5] = [
    "C:/Windows/Fonts/segoeui.ttf",
    "C:/Windows/Fonts/arial.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/usr/share/fonts/TTF/DejaVuSans.ttf",
    "/usr/share/fonts/dejavu/DejaVuSans.ttf",
];

pub const BOLD_FALLBACKS: [&str; 5] = [
    "C:/Windows/Fonts/segoeuib.ttf",
    "C:/Windows/Fonts/arialbd.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/TTF/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf",
];

pub struct TextRenderer {
    regular: FontArc,
    bold: FontArc,
}

impl TextRenderer {
    pub fn load(custom: Option<&Path>) -> Result<Self, String> {
        let regular = load_font(custom, &REGULAR_FALLBACKS)?;
        let bold = load_font(custom, &BOLD_FALLBACKS).unwrap_or_else(|_| regular.clone());
        Ok(Self { regular, bold })
    }

    fn font_for(&self, weight: Option<&str>) -> &FontArc {
        match weight {
            Some("bold") => &self.bold,
            _ => &self.regular,
        }
    }

    pub fn line_width(&self, text: &str, px: f32, weight: Option<&str>) -> f32 {
        let scaled = self.font_for(weight).as_scaled(PxScale::from(px));
        text.chars()
            .map(|ch| scaled.h_advance(scaled.glyph_id(ch)))
            .sum()
    }

    pub fn line_metrics(&self, px: f32, weight: Option<&str>) -> (f32, f32) {
        let scaled = self.font_for(weight).as_scaled(PxScale::from(px));
        (scaled.ascent(), scaled.descent())
    }

    pub fn draw_line(
        &self,
        canvas: &mut Canvas,
        text: &str,
        px: f32,
        x: f32,
        baseline: f32,
        color: Color,
        weight: Option<&str>,
    ) {
        let font = self.font_for(weight);
        let scaled = font.as_scaled(PxScale::from(px));
        let mut cursor = x;

        for ch in text.chars() {
            let glyph_id = scaled.glyph_id(ch);
            let glyph = glyph_id.with_scale_and_position(px, ab_glyph::point(cursor, baseline));

            if let Some(outlined) = font.outline_glyph(glyph) {
                let bounds = outlined.px_bounds();
                outlined.draw(|gx, gy, coverage| {
                    canvas.blend(
                        bounds.min.x as i64 + gx as i64,
                        bounds.min.y as i64 + gy as i64,
                        color,
                        coverage,
                    );
                });
            }

            cursor += scaled.h_advance(glyph_id);
        }
    }
}

fn load_font(custom: Option<&Path>, fallbacks: &[&str]) -> Result<FontArc, String> {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Some(path) = custom {
        candidates.push(path.to_path_buf());
    }
    candidates.extend(fallbacks.iter().map(PathBuf::from));

    for candidate in candidates {
        if !candidate.exists() {
            continue;
        }
        let bytes = std::fs::read(&candidate).map_err(|error| error.to_string())?;
        if let Ok(font) = FontArc::try_from_vec(bytes) {
            return Ok(font);
        }
    }

    Err("font tidak ditemukan (set \"font\" di spec)".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn loads_a_font_when_one_exists_on_the_system() {
        match TextRenderer::load(None) {
            Ok(renderer) => {
                assert!(renderer.line_width("Halo", 32.0, Some("bold")) > 0.0);
                let (ascent, descent) = renderer.line_metrics(32.0, None);
                assert!(ascent + descent.abs() > 0.0);
            }
            Err(_) => eprintln!("tidak ada font sistem; tes rasterisasi dilewati"),
        }
    }

    #[test]
    fn draws_glyph_pixels_when_font_available() {
        let Ok(renderer) = TextRenderer::load(None) else {
            return;
        };
        let mut canvas = Canvas::new(64, 32);
        renderer.draw_line(
            &mut canvas,
            "A",
            24.0,
            4.0,
            24.0,
            [255, 255, 255, 255],
            None,
        );
        assert!(canvas.data.chunks(4).any(|pixel| pixel[3] > 0));
    }
}
