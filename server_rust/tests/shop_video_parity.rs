//! Uji paritas golden-image: render Rust harus mendekati golden yang dirender
//! oleh implementasi Python (tools/shop-video-python).
//!
//! Perbedaan yang diterima: resampling gambar di Rust (`image` crate) dan
//! Python (PIL) memakai kernel Lanczos yang berbeda, jadi tepi gambar bertepi
//! tinggi tidak akan identik piksel-per-piksel. Latar belakang, posisi, dan
//! warna harus tetap hampir identik.

use std::path::Path;

use anticeil_compute::features::media::domain::shop_video::render::RenderContext;
use anticeil_compute::features::media::domain::shop_video::spec::ShopVideoSpec;

const MAX_MEAN_DIFF: f64 = 2.5;
const GROSS_CHANNEL_DIFF: f32 = 64.0;
const MAX_GROSS_RATIO: f32 = 0.02;
const MAX_BACKGROUND_DIFF: f32 = 12.0;
const MAX_LAYER_MEAN_DIFF: f64 = 12.0;

// Area layer gambar di fixture spec (dot 48x48 di sekitar titik (48, 52)), diberi margin.
const IMAGE_REGION: (u32, u32, u32, u32) = (20, 24, 76, 80);

fn inside_region(x: u32, y: u32) -> bool {
    let (x0, y0, x1, y1) = IMAGE_REGION;
    x >= x0 && x < x1 && y >= y0 && y < y1
}

#[test]
fn rust_render_matches_python_golden() {
    let fixtures = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures/shop_video");
    let raw = std::fs::read_to_string(fixtures.join("spec.json")).expect("spec terbaca");
    let spec: ShopVideoSpec = serde_json::from_str(&raw).expect("spec valid");
    let context = RenderContext::new(spec, &fixtures).expect("context render");
    let rendered = context.render_frame(0.5).to_rgba_image();

    let golden = image::open(fixtures.join("golden_poster.png"))
        .expect("golden terbaca")
        .to_rgba8();
    assert_eq!(rendered.dimensions(), golden.dimensions());

    let mut total_diff = 0.0f64;
    let mut channel_count = 0usize;
    let mut gross = 0usize;
    let mut background_max = 0.0f32;
    let mut layer_total = 0.0f64;
    let mut layer_channels = 0usize;

    for (x, y, actual) in rendered.enumerate_pixels() {
        let expected = golden.get_pixel(x, y);
        let mut worst = 0.0f32;

        for channel in 0..4 {
            let diff = (actual[channel] as f32 - expected[channel] as f32).abs();
            worst = worst.max(diff);
            total_diff += diff as f64;
            channel_count += 1;
            if inside_region(x, y) {
                layer_total += diff as f64;
                layer_channels += 1;
            }
        }

        if worst > GROSS_CHANNEL_DIFF {
            gross += 1;
        }
        if !inside_region(x, y) {
            background_max = background_max.max(worst);
        }
    }

    let mean_diff = total_diff / channel_count as f64;
    let gross_ratio = gross as f32 / (rendered.width() * rendered.height()) as f32;
    let layer_mean = layer_total / layer_channels as f64;

    assert!(
        mean_diff < MAX_MEAN_DIFF,
        "rata-rata beda kanal terlalu tinggi: {mean_diff:.3}"
    );
    assert!(
        gross_ratio < MAX_GROSS_RATIO,
        "terlalu banyak piksel berbeda ekstrem: {gross_ratio:.3}"
    );
    assert!(
        background_max <= MAX_BACKGROUND_DIFF,
        "latar belakang menyimpang: {background_max}"
    );
    assert!(
        layer_mean < MAX_LAYER_MEAN_DIFF,
        "area gambar menyimpang: {layer_mean:.2}"
    );
}
