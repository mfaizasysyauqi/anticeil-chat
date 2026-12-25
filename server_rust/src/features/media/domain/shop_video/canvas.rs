//! Domain layer media: canvas RGBA dengan compositing src-over untuk renderer
//! spec animasi shop.

pub type Color = [u8; 4];

pub const WHITE: Color = [255, 255, 255, 255];

pub fn parse_color(value: &str) -> Color {
    let hex = value.trim().trim_start_matches('#');
    let byte = |text: &str| u8::from_str_radix(text, 16).unwrap_or(255);

    match hex.len() {
        3 => {
            let digits: Vec<String> = hex.chars().map(|ch| format!("{ch}{ch}")).collect();
            [byte(&digits[0]), byte(&digits[1]), byte(&digits[2]), 255]
        }
        6 => [byte(&hex[0..2]), byte(&hex[2..4]), byte(&hex[4..6]), 255],
        8 => [
            byte(&hex[0..2]),
            byte(&hex[2..4]),
            byte(&hex[4..6]),
            byte(&hex[6..8]),
        ],
        _ => WHITE,
    }
}

pub fn parse_color_scaled(value: &str, alpha: f32) -> Color {
    let mut color = parse_color(value);
    color[3] = (color[3] as f32 * alpha.clamp(0.0, 1.0)).round() as u8;
    color
}

fn sample_stops(colors: &[Color], u: f32) -> Color {
    if colors.is_empty() {
        return WHITE;
    }
    if colors.len() == 1 {
        return colors[0];
    }
    let scaled = u.clamp(0.0, 1.0) * (colors.len() - 1) as f32;
    let index = (scaled.floor() as usize).min(colors.len() - 2);
    let local = scaled - index as f32;
    let (from, to) = (colors[index], colors[index + 1]);
    [0, 1, 2, 3].map(|channel| {
        (from[channel] as f32 + (to[channel] as f32 - from[channel] as f32) * local).round() as u8
    })
}

#[derive(Debug, Clone, PartialEq)]
pub struct Canvas {
    pub width: u32,
    pub height: u32,
    pub data: Vec<u8>,
}

impl Canvas {
    pub fn new(width: u32, height: u32) -> Self {
        Self {
            width,
            height,
            data: vec![0; (width * height * 4) as usize],
        }
    }

    pub fn filled(width: u32, height: u32, color: Color) -> Self {
        let mut canvas = Self::new(width, height);
        canvas.fill_rect(0.0, 0.0, width as f32, height as f32, color);
        canvas
    }

    pub fn set(&mut self, x: u32, y: u32, color: Color) {
        if x >= self.width || y >= self.height {
            return;
        }
        let index = ((y * self.width + x) * 4) as usize;
        self.data[index..index + 4].copy_from_slice(&color);
    }

    pub fn blend(&mut self, x: i64, y: i64, color: Color, coverage: f32) {
        if x < 0 || y < 0 || x >= self.width as i64 || y >= self.height as i64 {
            return;
        }
        let coverage = coverage.clamp(0.0, 1.0) * (color[3] as f32 / 255.0);
        if coverage <= 0.0 {
            return;
        }
        let index = ((y as u32 * self.width + x as u32) * 4) as usize;
        let target = &mut self.data[index..index + 4];
        let dst_alpha = target[3] as f32 / 255.0;
        let out_alpha = coverage + dst_alpha * (1.0 - coverage);
        if out_alpha <= 0.0 {
            return;
        }
        for channel in 0..3 {
            let src = color[channel] as f32;
            let dst = target[channel] as f32;
            target[channel] = (((src * coverage) + (dst * dst_alpha * (1.0 - coverage)))
                / out_alpha)
                .round()
                .clamp(0.0, 255.0) as u8;
        }
        target[3] = (out_alpha * 255.0).round() as u8;
    }

    pub fn fill_rect(&mut self, x0: f32, y0: f32, x1: f32, y1: f32, color: Color) {
        let (left, right) = (x0.min(x1), x0.max(x1));
        let (top, bottom) = (y0.min(y1), y0.max(y1));
        let start_x = left.floor().max(0.0) as i64;
        let end_x = right.ceil().min(self.width as f32) as i64;
        let start_y = top.floor().max(0.0) as i64;
        let end_y = bottom.ceil().min(self.height as f32) as i64;

        for y in start_y..end_y {
            let coverage_y = overlap(y as f32, top, bottom);
            if coverage_y <= 0.0 {
                continue;
            }
            for x in start_x..end_x {
                let coverage_x = overlap(x as f32, left, right);
                if coverage_x > 0.0 {
                    self.blend(x, y, color, coverage_x * coverage_y);
                }
            }
        }
    }

    pub fn fill_rounded_rect(
        &mut self,
        x0: f32,
        y0: f32,
        x1: f32,
        y1: f32,
        radius: f32,
        color: Color,
    ) {
        let radius = radius.min((x1 - x0) / 2.0).min((y1 - y0) / 2.0).max(0.0);
        let inside = |x: f32, y: f32| {
            let nearest_x = x.clamp(x0 + radius, x1 - radius);
            let nearest_y = y.clamp(y0 + radius, y1 - radius);
            let dx = x - nearest_x;
            let dy = y - nearest_y;
            dx * dx + dy * dy <= radius * radius && x >= x0 && x <= x1 && y >= y0 && y <= y1
        };
        const SAMPLES: i64 = 4;
        let start_x = x0.floor() as i64;
        let end_x = x1.ceil() as i64;
        let start_y = y0.floor() as i64;
        let end_y = y1.ceil() as i64;

        for y in start_y..end_y {
            for x in start_x..end_x {
                let mut hits = 0i64;
                for sy in 0..SAMPLES {
                    for sx in 0..SAMPLES {
                        let sample_x = x as f32 + (sx as f32 + 0.5) / SAMPLES as f32;
                        let sample_y = y as f32 + (sy as f32 + 0.5) / SAMPLES as f32;
                        if inside(sample_x, sample_y) {
                            hits += 1;
                        }
                    }
                }
                if hits > 0 {
                    self.blend(x, y, color, hits as f32 / (SAMPLES * SAMPLES) as f32);
                }
            }
        }
    }

    pub fn to_rgba_image(&self) -> image::RgbaImage {
        image::RgbaImage::from_raw(self.width, self.height, self.data.clone())
            .expect("ukuran canvas konsisten")
    }
}

fn overlap(position: f32, start: f32, end: f32) -> f32 {
    let low = position.max(start);
    let high = (position + 1.0).min(end);
    (high - low).clamp(0.0, 1.0)
}

pub fn gradient_canvas(width: u32, height: u32, colors: &[Color], angle: f32) -> Canvas {
    let radians = angle.to_radians();
    let (cosine, sine) = (radians.cos(), radians.sin());
    let corners = [(0.0, 0.0), (1.0, 0.0), (0.0, 1.0), (1.0, 1.0)];
    let projections: Vec<f32> = corners.iter().map(|(x, y)| x * cosine + y * sine).collect();
    let minimum = projections.iter().copied().fold(f32::MAX, f32::min);
    let span = (projections.iter().copied().fold(f32::MIN, f32::max) - minimum).max(1e-6);
    let mut canvas = Canvas::new(width, height);

    for y in 0..height {
        let py = if height > 1 {
            y as f32 / (height - 1) as f32
        } else {
            0.0
        };
        for x in 0..width {
            let px = if width > 1 {
                x as f32 / (width - 1) as f32
            } else {
                0.0
            };
            let projection = px * cosine + py * sine;
            canvas.set(x, y, sample_stops(colors, (projection - minimum) / span));
        }
    }

    canvas
}

pub fn cover_resize(source: &image::RgbaImage, width: u32, height: u32) -> image::RgbaImage {
    let ratio = (width as f32 / source.width() as f32).max(height as f32 / source.height() as f32);
    let scaled_width = ((source.width() as f32 * ratio) as u32).max(1);
    let scaled_height = ((source.height() as f32 * ratio) as u32).max(1);
    let resized = image::imageops::resize(
        source,
        scaled_width,
        scaled_height,
        image::imageops::FilterType::Lanczos3,
    );
    image::imageops::crop_imm(
        &resized,
        (scaled_width.saturating_sub(width)) / 2,
        (scaled_height.saturating_sub(height)) / 2,
        width,
        height,
    )
    .to_image()
}

pub fn blit(canvas: &mut Canvas, source: &image::RgbaImage, left: f32, top: f32, alpha: f32) {
    let alpha = alpha.clamp(0.0, 1.0);
    for (x, y, pixel) in source.enumerate_pixels() {
        let coverage = pixel[3] as f32 / 255.0 * alpha;
        if coverage <= 0.0 {
            continue;
        }
        canvas.blend(
            left as i64 + x as i64,
            top as i64 + y as i64,
            [pixel[0], pixel[1], pixel[2], 255],
            coverage,
        );
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_hex_colors() {
        assert_eq!(parse_color("#ff8000"), [255, 128, 0, 255]);
        assert_eq!(parse_color("fff"), [255, 255, 255, 255]);
        assert_eq!(parse_color("#00000080")[3], 128);
    }

    #[test]
    fn fills_rect_with_partial_edges() {
        let mut canvas = Canvas::new(4, 4);
        canvas.fill_rect(0.5, 0.5, 2.5, 2.5, [255, 0, 0, 255]);
        assert_eq!(canvas.data[3], 64);
        let center_index = ((1 * 4 + 1) * 4) as usize;
        assert_eq!(
            &canvas.data[center_index..center_index + 4],
            &[255, 0, 0, 255]
        );
        let outside_index = ((3 * 4 + 3) * 4) as usize;
        assert_eq!(canvas.data[outside_index], 0);
    }

    #[test]
    fn gradient_hits_both_ends() {
        let canvas = gradient_canvas(8, 8, &[[0, 0, 0, 255], [255, 255, 255, 255]], 90.0);
        assert_eq!(&canvas.data[0..3], &[0, 0, 0]);
        let bottom = ((7 * 8 + 0) * 4) as usize;
        assert_eq!(&canvas.data[bottom..bottom + 3], &[255, 255, 255]);
    }

    #[test]
    fn rounded_rect_leaves_corners_empty() {
        let mut canvas = Canvas::new(40, 20);
        canvas.fill_rounded_rect(0.0, 0.0, 40.0, 20.0, 10.0, [255, 255, 255, 255]);
        assert_eq!(canvas.data[3], 0);
        let center = ((10 * 40 + 20) * 4) as usize;
        assert_eq!(canvas.data[center + 3], 255);
    }

    #[test]
    fn blit_respects_alpha() {
        let source = image::RgbaImage::from_pixel(2, 2, image::Rgba([10, 20, 30, 128]));
        let mut canvas = Canvas::new(4, 4);
        blit(&mut canvas, &source, 0.0, 0.0, 1.0);
        assert!(canvas.data[3] > 0 && canvas.data[3] < 255);
        assert_eq!(canvas.data[0], 10);
    }
}
