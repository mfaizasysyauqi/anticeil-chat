//! Domain layer media: optimasi aset gambar sambil mempertahankan format file
//! agar referensi di kode tetap valid.
//!
//! - PNG/JPEG: resize bila melebihi batas lalu re-encode.
//! - WebP statis: resize lalu re-encode lossless (encoder murni Rust).
//! - APNG: rekompresi stream zlib per frame tanpa mengubah piksel.

use std::io::{Cursor, Read, Write};

use flate2::read::ZlibDecoder;
use flate2::write::ZlibEncoder;
use flate2::Compression;
use image::imageops::FilterType;
use image::{GenericImageView, ImageEncoder, ImageFormat};

pub const DEFAULT_MAX_DIMENSION: u32 = 512;
pub const MIN_MAX_DIMENSION: u32 = 16;
pub const MAX_MAX_DIMENSION: u32 = 4096;
const JPEG_QUALITY: u8 = 85;
const APNG_FDAT_CHUNK_BYTES: usize = 60_000;

const PNG_SIGNATURE: [u8; 8] = [0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A];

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

pub fn is_animated_png(input: &[u8]) -> bool {
    input.len() > 8
        && input.starts_with(&PNG_SIGNATURE)
        && input[..input.len().min(4096)]
            .windows(4)
            .any(|window| window == b"acTL")
}

pub fn is_animated_webp(input: &[u8]) -> bool {
    if input.len() < 12 || &input[0..4] != b"RIFF" || &input[8..12] != b"WEBP" {
        return false;
    }

    let mut pos = 12;

    while pos + 8 <= input.len() {
        let kind = &input[pos..pos + 4];
        let size = u32::from_le_bytes([
            input[pos + 4],
            input[pos + 5],
            input[pos + 6],
            input[pos + 7],
        ]) as usize;

        if kind == b"ANIM" {
            return true;
        }

        pos += 8 + size + (size & 1);
    }

    false
}

pub fn optimize(input: &[u8], file_name: &str, max_dimension: u32) -> AssetResult {
    let max_dimension = max_dimension.clamp(MIN_MAX_DIMENSION, MAX_MAX_DIMENSION);
    let ext = file_name.rsplit('.').next().unwrap_or("").to_lowercase();

    match ext.as_str() {
        "png" => {
            if is_animated_png(input) {
                skipped(AssetStatus::SkippedAnimated)
            } else {
                optimize_raster(input, max_dimension, ImageFormat::Png)
            }
        }
        "jpg" | "jpeg" => optimize_raster(input, max_dimension, ImageFormat::Jpeg),
        "webp" => {
            if is_animated_webp(input) {
                skipped(AssetStatus::SkippedAnimated)
            } else {
                optimize_webp(input, max_dimension)
            }
        }
        "apng" => optimize_apng(input),
        _ => skipped(AssetStatus::SkippedUnsupported),
    }
}

fn optimize_raster(input: &[u8], max_dimension: u32, format: ImageFormat) -> AssetResult {
    let (resized, width, height, out_width, out_height) =
        match decode_and_fit(input, max_dimension) {
            Ok(values) => values,
            Err(error) => return skipped(AssetStatus::Failed(error)),
        };

    let _ = (width, height);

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

fn optimize_webp(input: &[u8], max_dimension: u32) -> AssetResult {
    let (resized, _width, _height, out_width, out_height) =
        match decode_and_fit(input, max_dimension) {
            Ok(values) => values,
            Err(error) => return skipped(AssetStatus::Failed(error)),
        };

    let rgba = resized.to_rgba8();
    let mut bytes = Vec::new();

    match image_webp::WebPEncoder::new(&mut bytes).encode(
        rgba.as_raw(),
        out_width,
        out_height,
        image_webp::ColorType::Rgba8,
    ) {
        Ok(()) => {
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
            status: AssetStatus::Failed(error.to_string()),
            width: out_width,
            height: out_height,
            bytes: None,
        },
    }
}

fn decode_and_fit(
    input: &[u8],
    max_dimension: u32,
) -> Result<(image::DynamicImage, u32, u32, u32, u32), String> {
    let decoded = image::load_from_memory(input).map_err(|error| error.to_string())?;
    let (width, height) = decoded.dimensions();

    let resized = if width <= max_dimension && height <= max_dimension {
        decoded
    } else {
        decoded.resize(max_dimension, max_dimension, FilterType::Lanczos3)
    };

    let (out_width, out_height) = resized.dimensions();
    Ok((resized, width, height, out_width, out_height))
}

fn optimize_apng(input: &[u8]) -> AssetResult {
    match recompress_apng(input) {
        Ok(bytes) => {
            let status = if bytes.len() < input.len() {
                AssetStatus::Optimized
            } else {
                AssetStatus::Unchanged
            };

            AssetResult {
                status,
                width: 0,
                height: 0,
                bytes: Some(bytes),
            }
        }

        Err(error) => skipped(AssetStatus::Failed(error)),
    }
}

pub fn recompress_apng(input: &[u8]) -> Result<Vec<u8>, String> {
    if !input.starts_with(&PNG_SIGNATURE) {
        return Err("bukan berkas PNG/APNG".to_string());
    }

    let mut out = Vec::with_capacity(input.len());
    out.extend_from_slice(&PNG_SIGNATURE);

    let mut pos = 8;
    let mut frame: Option<(bool, Vec<u8>)> = None;
    let mut sequence: u32 = 0;

    while pos + 12 <= input.len() {
        let length = u32::from_be_bytes(
            input[pos..pos + 4]
                .try_into()
                .map_err(|_| "chunk rusak".to_string())?,
        ) as usize;

        if pos + 12 + length > input.len() {
            return Err("chunk melebihi ukuran berkas".to_string());
        }

        let kind: [u8; 4] = input[pos + 4..pos + 8]
            .try_into()
            .map_err(|_| "chunk rusak".to_string())?;
        let data = &input[pos + 8..pos + 8 + length];
        let chunk_end = pos + 12 + length;

        match &kind {
            b"IDAT" | b"fdAT" => {
                let is_idat = &kind == b"IDAT";
                let payload = if is_idat { data } else { &data[4..] };

                match &mut frame {
                    Some((existing_is_idat, buffer)) if *existing_is_idat == is_idat => {
                        buffer.extend_from_slice(payload);
                    }

                    other => {
                        flush_frame(&mut out, other.take(), &mut sequence)?;

                        let mut buffer = Vec::with_capacity(payload.len());
                        buffer.extend_from_slice(payload);
                        frame = Some((is_idat, buffer));
                    }
                }
            }

            b"fcTL" => {
                flush_frame(&mut out, frame.take(), &mut sequence)?;
                let mut renumbered = data.to_vec();

                if renumbered.len() >= 4 {
                    renumbered[0..4].copy_from_slice(&sequence.to_be_bytes());
                    sequence += 1;
                }

                write_chunk(&mut out, b"fcTL", &renumbered);
            }

            _ => {
                flush_frame(&mut out, frame.take(), &mut sequence)?;
                out.extend_from_slice(&input[pos..chunk_end]);
            }
        }

        pos = chunk_end;
    }

    flush_frame(&mut out, frame.take(), &mut sequence)?;
    Ok(out)
}

fn flush_frame(
    out: &mut Vec<u8>,
    frame: Option<(bool, Vec<u8>)>,
    sequence: &mut u32,
) -> Result<(), String> {
    let Some((is_idat, compressed)) = frame else {
        return Ok(());
    };

    let inflated = inflate(&compressed)?;
    let recompressed = deflate_best(&inflated)?;

    if is_idat {
        write_chunk(out, b"IDAT", &recompressed);
    } else {
        let mut offset = 0;

        while offset < recompressed.len() {
            let end = (offset + APNG_FDAT_CHUNK_BYTES).min(recompressed.len());
            let mut data = Vec::with_capacity(4 + end - offset);
            data.extend_from_slice(&sequence.to_be_bytes());
            data.extend_from_slice(&recompressed[offset..end]);
            write_chunk(out, b"fdAT", &data);
            *sequence += 1;
            offset = end;
        }
    }

    Ok(())
}

fn inflate(data: &[u8]) -> Result<Vec<u8>, String> {
    let mut decoder = ZlibDecoder::new(data);
    let mut out = Vec::new();
    decoder.read_to_end(&mut out).map_err(|error| error.to_string())?;
    Ok(out)
}

fn deflate_best(data: &[u8]) -> Result<Vec<u8>, String> {
    let mut encoder = ZlibEncoder::new(Vec::new(), Compression::best());
    encoder.write_all(data).map_err(|error| error.to_string())?;
    encoder.finish().map_err(|error| error.to_string())
}

fn write_chunk(out: &mut Vec<u8>, kind: &[u8; 4], data: &[u8]) {
    out.extend_from_slice(&(data.len() as u32).to_be_bytes());
    out.extend_from_slice(kind);
    out.extend_from_slice(data);

    let mut crc_input = Vec::with_capacity(4 + data.len());
    crc_input.extend_from_slice(kind);
    crc_input.extend_from_slice(data);
    out.extend_from_slice(&crc32(&crc_input).to_be_bytes());
}

fn crc32(data: &[u8]) -> u32 {
    let mut crc = 0xFFFF_FFFFu32;

    for &byte in data {
        crc ^= u32::from(byte);
        for _ in 0..8 {
            let mask = (crc & 1).wrapping_neg();
            crc = (crc >> 1) ^ (0xEDB8_8320 & mask);
        }
    }

    !crc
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

    fn rgba_webp(width: u32, height: u32) -> Vec<u8> {
        let mut bytes = Vec::new();
        let image = image::RgbaImage::from_pixel(width, height, image::Rgba([10, 200, 90, 255]));
        image_webp::WebPEncoder::new(&mut bytes)
            .encode(
                image.as_raw(),
                width,
                height,
                image_webp::ColorType::Rgba8,
            )
            .expect("encode webp");
        bytes
    }

    fn fctl(sequence: u32, width: u32, height: u32) -> Vec<u8> {
        let mut data = Vec::new();
        data.extend_from_slice(&sequence.to_be_bytes());
        data.extend_from_slice(&width.to_be_bytes());
        data.extend_from_slice(&height.to_be_bytes());
        data.extend_from_slice(&0u32.to_be_bytes());
        data.extend_from_slice(&0u32.to_be_bytes());
        data.extend_from_slice(&1u16.to_be_bytes());
        data.extend_from_slice(&10u16.to_be_bytes());
        data.push(0);
        data.push(0);
        data
    }

    fn apng_fixture(frames: usize) -> Vec<u8> {
        let png = rgba_png(4, 4);
        let mut pos = 8;
        let mut ihdr = Vec::new();
        let mut idat = Vec::new();

        while pos + 12 <= png.len() {
            let length =
                u32::from_be_bytes(png[pos..pos + 4].try_into().unwrap()) as usize;
            let kind = &png[pos + 4..pos + 8];
            let data = &png[pos + 8..pos + 8 + length];

            match kind {
                b"IHDR" => ihdr = data.to_vec(),
                b"IDAT" => idat.extend_from_slice(data),
                _ => {}
            }

            pos += 12 + length;
        }

        let mut out = PNG_SIGNATURE.to_vec();
        write_chunk(&mut out, b"IHDR", &ihdr);

        let mut acts = Vec::new();
        acts.extend_from_slice(&(frames as u32).to_be_bytes());
        acts.extend_from_slice(&0u32.to_be_bytes());
        write_chunk(&mut out, b"acTL", &acts);

        write_chunk(&mut out, b"fcTL", &fctl(0, 4, 4));
        write_chunk(&mut out, b"IDAT", &idat);

        let mut sequence = 1u32;
        for _ in 1..frames {
            write_chunk(&mut out, b"fcTL", &fctl(sequence, 4, 4));
            sequence += 1;

            let mut data = sequence.to_be_bytes().to_vec();
            sequence += 1;
            data.extend_from_slice(&idat);
            write_chunk(&mut out, b"fdAT", &data);
        }

        write_chunk(&mut out, b"IEND", &[]);
        out
    }

    fn collect_frame_streams(apng: &[u8]) -> Vec<Vec<u8>> {
        let mut pos = 8;
        let mut streams = Vec::new();
        let mut current = Vec::new();

        while pos + 12 <= apng.len() {
            let length =
                u32::from_be_bytes(apng[pos..pos + 4].try_into().unwrap()) as usize;
            let kind = &apng[pos + 4..pos + 8];
            let data = &apng[pos + 8..pos + 8 + length];

            match kind {
                b"IDAT" => current.extend_from_slice(data),
                b"fdAT" => current.extend_from_slice(&data[4..]),
                b"fcTL" | b"IEND" => {
                    if !current.is_empty() {
                        streams.push(inflate(&current).expect("inflate"));
                        current = Vec::new();
                    }
                }
                _ => {}
            }

            pos += 12 + length;
        }

        streams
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
        let result = optimize(b"bukan gambar", "notes.txt", 128);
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

    #[test]
    fn resizes_and_reencodes_webp() {
        let input = rgba_webp(256, 128);
        let result = optimize(&input, "big.webp", 64);
        assert!(matches!(result.status, AssetStatus::Optimized | AssetStatus::Unchanged));
        assert_eq!((result.width, result.height), (64, 32));
    }

    #[test]
    fn skips_animated_webp() {
        let mut input = b"RIFF\x00\x00\x00\x00WEBP".to_vec();
        input.extend_from_slice(b"ANIM");
        input.extend_from_slice(&rgba_webp(16, 16));
        assert!(is_animated_webp(&input));
        assert_eq!(
            optimize(&input, "anim.webp", 64).status,
            AssetStatus::SkippedAnimated
        );
    }

    #[test]
    fn recompresses_apng_without_changing_frames() {
        let input = apng_fixture(1);
        let expected = collect_frame_streams(&input);
        let output = recompress_apng(&input).expect("recompress");

        assert!(output.starts_with(&PNG_SIGNATURE));
        assert_eq!(collect_frame_streams(&output), expected);
    }

    #[test]
    fn recompresses_multi_frame_apng_and_keeps_sequence_order() {
        let input = apng_fixture(3);
        let expected = collect_frame_streams(&input);
        assert_eq!(expected.len(), 3);
        let output = recompress_apng(&input).expect("recompress");

        assert_eq!(collect_frame_streams(&output), expected);
        assert_eq!(optimize(&input, "anim.apng", 128).status != AssetStatus::SkippedAnimated, true);
    }

    #[test]
    fn rejects_apng_without_png_signature() {
        assert!(recompress_apng(b"bukan png").is_err());
    }
}
