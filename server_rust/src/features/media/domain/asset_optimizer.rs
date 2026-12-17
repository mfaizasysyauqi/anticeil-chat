//! Domain layer media: optimasi aset gambar (resize + re-encode) sambil
//! mempertahankan format file agar referensi di kode tetap valid.

use std::io::Cursor;

use image::imageops::FilterType;
use image::{GenericImageView, ImageEncoder, ImageFormat};

pub const DEFAULT_MAX_DIMENSION: u32 = 512;
pub const MIN_MAX_DIMENSION: u32 = 16;
pub const MAX_MAX_DIMENSION: u32 = 4096;
const JPEG_QUALITY: u8 = 85;

#[derive(Debug, Clone, PartialEq)]
pub enum AssetStatus {
    Optimized,
    Unchanged,
    SkippedAnimated,
    SkippedUnsupported,
    Failed(String),
}

#[derive(Debug, Clone)]
pub struct AssetResult {
    pub status: AssetStatus,
    pub width: u32,
    pub height: u32,
    pub bytes: Option<Vec<u8>>,
}

const PNG_SIGNATURE: [u8; 8] = [0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A];

pub fn is_animated_png(input: &[u8]) -> bool {
    input.len() > 8
        && input.starts_with(&PNG_SIGNATURE)
        && input[..input.len().min(4096)]
            .windows(4)
            .any(|window| window == b"acTL")
}

pub fn optimize(input: &[u8], file_name: &str, max_dimension: u32) -> AssetResult {
    let max_dimension = max_dimension.clamp(MIN_MAX_DIMENSION, MAX_MAX_DIMENSION);
    let ext = file_name.rsplit('.').next().unwrap_or("").to_lowercase();

    let format = match ext.as_str() {
        "png" => ImageFormat::Png,
        "jpg" | "jpeg" => ImageFormat::Jpeg,
        _ => return skipped(AssetStatus::SkippedUnsupported),
    };

    if format == ImageFormat::Png && is_animated_png(input) {
        return skipped(AssetStatus::SkippedAnimated);
    }

    let decoded = match image::load_from_memory(input) {
        Ok(decoded) => decoded,
        Err(error) => return skipped(AssetStatus::Failed(error.to_string())),
    };

    let (width, height) = decoded.dimensions();

    let resized = if width <= max_dimension && height <= max_dimension {
        decoded
    } else {
        decoded.resize(max_dimension, max_dimension, FilterType::Lanczos3)
    };

    let (out_width, out_height) = resized.dimensions();

    let encoded = match format {
        ImageFormat::Jpeg => {
            let mut bytes = Vec::new();
            let rgb = resized.to_rgb8();

            image::codecs::jpeg::JpegEncoder::new_with_quality(&mut bytes, JPEG_QUALITY)
                .write_image(
                    rgb.as_raw(),
                    out_width,
                    out_height,
                    image::ExtendedColorType::Rgb8,
                )
                .map(|()| bytes)
                .map_err(|error| error.to_string())
        }
        _ => {
            let mut bytes = Vec::new();
            let rgba = resized.to_rgba8();

            image::codecs::png::PngEncoder::new_with_quality(
                &mut Cursor::new(&mut bytes),
                image::codecs::png::CompressionType::Best,
                image::codecs::png::FilterType::Adaptive,
            )
            .write_image(
                rgba.as_raw(),
                out_width,
                out_height,
                image::ExtendedColorType::Rgba8,
            )
            .map(|()| bytes)
            .map_err(|error| error.to_string())
        }
    };

    match encoded {
        Ok(bytes) => {
            let status = if bytes.len() < input.len() {
                AssetStatus::Optimized
            } else {
                AssetStatus::Unchanged
            };

            AssetResult {
                status,
                width: out_width,
                height: out_height,
                bytes: Some(bytes),
            }
        }

        Err(error) => AssetResult {
            status: AssetStatus::Failed(error),
            width: out_width,
            height: out_height,
            bytes: None,
        },
    }
}

fn skipped(status: AssetStatus) -> AssetResult {
    AssetResult {
        status,
        width: 0,
        height: 0,
        bytes: None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn rgba_png(width: u32, height: u32) -> Vec<u8> {
        let mut bytes = Vec::new();
        let image = image::RgbaImage::from_pixel(width, height, image::Rgba([120, 80, 40, 255]));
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

    #[test]
    fn resizes_and_reencodes_large_png() {
        let input = rgba_png(1024, 512);
        let result = optimize(&input, "big.png", 128);
        assert_eq!(result.status, AssetStatus::Optimized);
        assert_eq!((result.width, result.height), (128, 64));
        assert!(result.bytes.expect("bytes").len() < input.len());
    }

    #[test]
    fn keeps_small_png_unchanged_when_not_smaller() {
        let input = rgba_png(8, 8);
        let result = optimize(&input, "small.png", 512);
        assert!(matches!(result.status, AssetStatus::Unchanged | AssetStatus::Optimized));
        assert_eq!((result.width, result.height), (8, 8));
    }

    #[test]
    fn skips_unsupported_extensions() {
        let result = optimize(b"RIFF....WEBP", "anim.webp", 128);
        assert_eq!(result.status, AssetStatus::SkippedUnsupported);
    }

    #[test]
    fn skips_animated_png() {
        let mut input = rgba_png(8, 8);
        input.extend_from_slice(b"acTL");
        assert!(is_animated_png(&input));
        assert_eq!(
            optimize(&input, "anim.png", 128).status,
            AssetStatus::SkippedAnimated
        );
    }

    #[test]
    fn static_png_is_not_animated() {
        assert!(!is_animated_png(&rgba_png(8, 8)));
    }

    #[test]
    fn reports_decode_failures() {
        assert!(matches!(
            optimize(b"bukan gambar", "rusak.png", 128).status,
            AssetStatus::Failed(_)
        ));
    }
}
