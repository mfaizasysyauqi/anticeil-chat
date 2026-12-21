//! Presentation layer media: CLI `render-shop-video` untuk merender spec
//! animasi shop menjadi poster atau semua frame PNG.

use std::fs;
use std::path::{Path, PathBuf};

use crate::features::media::domain::shop_video::render::RenderContext;
use crate::features::media::domain::shop_video::spec::{find_root, ShopVideoSpec};

const USAGE: &str =
    "usage: anticeil-compute render-shop-video --spec <spec.json> [--root <dir>] [--out <dir>] [--frames]";

pub fn run(args: &[String]) -> i32 {
    let mut spec_path: Option<PathBuf> = None;
    let mut root: Option<PathBuf> = None;
    let mut out_dir = PathBuf::from("out_rust");
    let mut all_frames = false;
    let mut index = 0;

    while index < args.len() {
        match args[index].as_str() {
            "--spec" => {
                index += 1;
                spec_path = args.get(index).map(PathBuf::from);
            }
            "--root" => {
                index += 1;
                if let Some(value) = args.get(index) {
                    root = Some(PathBuf::from(value));
                }
            }
            "--out" => {
                index += 1;
                if let Some(value) = args.get(index) {
                    out_dir = PathBuf::from(value);
                }
            }
            "--frames" => all_frames = true,
            _ => {}
        }
        index += 1;
    }

    let Some(spec_path) = spec_path else {
        eprintln!("{USAGE}");
        return 2;
    };

    let Ok(raw) = fs::read_to_string(&spec_path) else {
        eprintln!("spec tidak bisa dibaca: {}", spec_path.display());
        return 2;
    };

    let spec: ShopVideoSpec = match serde_json::from_str(&raw) {
        Ok(spec) => spec,
        Err(error) => {
            eprintln!("spec tidak valid: {error}");
            return 2;
        }
    };

    let root = root.unwrap_or_else(|| find_root(spec_path.parent().unwrap_or(Path::new("."))));

    let context = match RenderContext::new(spec, &root) {
        Ok(context) => context,
        Err(error) => {
            eprintln!("gagal menyiapkan render: {error}");
            return 1;
        }
    };

    if let Err(error) = fs::create_dir_all(&out_dir) {
        eprintln!("gagal membuat direktori output: {error}");
        return 1;
    }

    let frame_count = context.spec.frame_count();
    let name = context.spec.name().to_string();
    let fps = context.spec.fps;
    let indices: Vec<u32> = if all_frames {
        (0..frame_count).collect()
    } else {
        vec![frame_count / 2]
    };

    for frame in indices {
        let canvas = context.render_frame(frame as f32 / fps as f32);
        let file = if all_frames {
            out_dir.join(format!("{name}_{frame:04}.png"))
        } else {
            out_dir.join(format!("{name}.png"))
        };
        if let Err(error) = canvas.to_rgba_image().save(&file) {
            eprintln!("gagal menyimpan {}: {error}", file.display());
            return 1;
        }
    }

    println!("{frame_count} frame, output: {}", out_dir.display());
    0
}
