//! Domain layer media: pembuatan thumbnail dengan batas ukuran input, jumlah
//! piksel, dan dimensi output agar payload tak dipercaya tidak menghabiskan
//! resource worker.

use std::io::Cursor;

use image::imageops::FilterType;
use image::{GenericImageView, ImageEncoder, ImageFormat};

pub const DEFAULT_MAX_DIMENSION: u32 = 512;
pub const MIN_MAX_DIMENSION: u32 = 16;
pub const MAX_MAX_DIMENSION: u32 = 1024;
pub const MAX_INPUT_BYTES: usize = 20 * 1024 * 1024;
pub const MAX_INPUT_PIXELS: u64 = 40_000_000;
const JPEG_QUALITY: u8 = 82;

#[derive(Debug, Clone, PartialEq)]
pub struct Thumbnail {
    pub bytes: Vec<u8>,
    pub mime: &'static str,
    pub width: u32,
    pub height: u32,
}

pub fn clamp_max_dimension(value: u32) -> u32 {
    value.clamp(MIN_MAX_DIMENSION, MAX_MAX_DIMENSION)
}

pub fn validate_dimensions(width: u32, height: u32) -> Result<(), String> {
    if width == 0 || height == 0 {
        return Err("gambar tidak memiliki dimensi yang valid".to_string());
    }

    if u64::from(width) * u64::from(height) > MAX_INPUT_PIXELS {
        return Err(format!("dimensi gambar terlalu besar ({width}x{height})"));
    }

    Ok(())
}

pub fn make_thumbnail(input: &[u8], max_dimension: u32) -> Result<Thumbnail, String> {
    if input.is_empty() {
        return Err("payload gambar kosong".to_string());
    }

    if input.len() > MAX_INPUT_BYTES {
        return Err("ukuran gambar melebihi batas".to_string());
    }

    let max_dimension = clamp_max_dimension(max_dimension);

    let reader = image::ImageReader::new(Cursor::new(input))
        .with_guessed_format()
        .map_err(|error| error.to_string())?;

    let (width, height) = reader.into_dimensions().map_err(|error| error.to_string())?;
    validate_dimensions(width, height)?;

    let decoded = image::load_from_memory(input).map_err(|error| error.to_string())?;

    let (width, height) = decoded.dimensions();

    let resized = if width <= max_dimension && height <= max_dimension {
        decoded
    } else {
        decoded.resize(max_dimension, max_dimension, FilterType::Lanczos3)
    };

    let (out_width, out_height) = resized.dimensions();
    let mut bytes = Vec::new();

    if resized.color().has_alpha() {
        resized
            .write_to(&mut Cursor::new(&mut bytes), ImageFormat::Png)
            .map_err(|error| error.to_string())?;

        Ok(Thumbnail {
            bytes,
            mime: "image/png",
            width: out_width,
            height: out_height,
        })
    } else {
        let rgb = resized.to_rgb8();

        image::codecs::jpeg::JpegEncoder::new_with_quality(&mut bytes, JPEG_QUALITY)
            .write_image(
                rgb.as_raw(),
                out_width,
                out_height,
                image::ExtendedColorType::Rgb8,
            )
            .map_err(|error| error.to_string())?;

        Ok(Thumbnail {
            bytes,
            mime: "image/jpeg",
            width: out_width,
            height: out_height,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn rgba_png(width: u32, height: u32) -> Vec<u8> {
        let mut bytes = Vec::new();
        let image = image::RgbaImage::from_pixel(width, height, image::Rgba([200, 100, 50, 255]));
        image::codecs::png::PngEncoder::new(&mut bytes)
            .write_image(
                image.as_raw(),
                width,
                height,
                image::ExtendedColorType::Rgba8,
            )
            .expect("encode png");
        bytes
    }

    fn rgb_png(width: u32, height: u32) -> Vec<u8> {
        let mut bytes = Vec::new();
        let image = image::RgbImage::from_pixel(width, height, image::Rgb([10, 20, 30]));
        image::codecs::png::PngEncoder::new(&mut bytes)
            .write_image(image.as_raw(), width, height, image::ExtendedColorType::Rgb8)
            .expect("encode png");
        bytes
    }

    #[test]
    fn shrinks_large_images_keeping_aspect_ratio() {
        let thumb = make_thumbnail(&rgba_png(64, 32), 16).expect("thumbnail");
        assert_eq!((thumb.width, thumb.height), (16, 8));
        assert_eq!(thumb.mime, "image/png");
        assert!(!thumb.bytes.is_empty());
    }

    #[test]
    fn does_not_upscale_small_images() {
        let thumb = make_thumbnail(&rgba_png(8, 8), 512).expect("thumbnail");
        assert_eq!((thumb.width, thumb.height), (8, 8));
    }

    #[test]
    fn encodes_opaque_images_as_jpeg() {
        let thumb = make_thumbnail(&rgb_png(32, 32), 16).expect("thumbnail");
        assert_eq!(thumb.mime, "image/jpeg");
    }

    #[test]
    fn rejects_non_image_bytes() {
        assert!(make_thumbnail(b"bukan gambar", 64).is_err());
    }

    #[test]
    fn rejects_empty_input() {
        assert!(make_thumbnail(&[], 64).is_err());
    }

    #[test]
    fn rejects_oversized_dimensions() {
        assert!(validate_dimensions(10_000, 10_000).is_err());
        assert!(validate_dimensions(0, 10).is_err());
        assert!(validate_dimensions(100, 100).is_ok());
    }

    #[test]
    fn clamps_max_dimension() {
        assert_eq!(clamp_max_dimension(1), MIN_MAX_DIMENSION);
        assert_eq!(clamp_max_dimension(99_999), MAX_MAX_DIMENSION);
    }
}
