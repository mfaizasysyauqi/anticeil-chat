//! Presentation layer media: CLI `optimize-assets` untuk memproses aset gambar
//! di sebuah direktori (dry-run secara default, `--write` untuk menyimpan).

use std::fs;
use std::path::{Path, PathBuf};

use crate::features::media::domain::asset_optimizer::{self, AssetStatus, DEFAULT_MAX_DIMENSION};

pub fn run(args: &[String]) -> i32 {
    let mut dir: Option<PathBuf> = None;
    let mut max_dimension = DEFAULT_MAX_DIMENSION;
    let mut write = false;
    let mut index = 0;

    while index < args.len() {
        match args[index].as_str() {
            "--dir" => {
                index += 1;
                dir = args.get(index).map(PathBuf::from);
            }
            "--max" => {
                index += 1;
                max_dimension = args
                    .get(index)
                    .and_then(|value| value.parse().ok())
                    .unwrap_or(DEFAULT_MAX_DIMENSION);
            }
            "--write" => write = true,
            _ => {}
        }
        index += 1;
    }

    let Some(dir) = dir else {
        eprintln!("usage: anticeil-compute optimize-assets --dir <dir> [--max 512] [--write]");
        return 2;
    };

    if !dir.is_dir() {
        eprintln!("direktori tidak ditemukan: {}", dir.display());
        return 2;
    }

    let mut files = Vec::new();
    collect_images(&dir, &mut files);
    files.sort();

    let mut total_original = 0u64;
    let mut total_optimized = 0u64;
    let mut written = 0usize;

    for path in files {
        let Ok(input) = fs::read(&path) else {
            continue;
        };

        let name = path.file_name().and_then(|value| value.to_str()).unwrap_or("");
        let result = asset_optimizer::optimize(&input, name, max_dimension);

        let label = match &result.status {
            AssetStatus::Optimized => "optimized",
            AssetStatus::Unchanged => "unchanged",
            AssetStatus::SkippedAnimated => "skip (animasi)",
            AssetStatus::SkippedUnsupported => "skip (format)",
            AssetStatus::Failed(_) => "gagal",
        };

        let optimized_len = match (&result.status, result.bytes.as_ref()) {
            (AssetStatus::Optimized, Some(bytes)) => bytes.len(),
            _ => input.len(),
        };
        total_original += input.len() as u64;
        total_optimized += optimized_len as u64;

        println!(
            "{:<60} {:<18} {:>8} -> {:>8} bytes ({})",
            relative(&dir, &path).display(),
            label,
            input.len(),
            optimized_len,
            format_dimensions(result.width, result.height)
        );

        if write {
            if let (AssetStatus::Optimized, Some(bytes)) = (&result.status, result.bytes) {
                if fs::write(&path, &bytes).is_ok() {
                    written += 1;
                }
            }
        }
    }

    let saved = total_original.saturating_sub(total_optimized);
    let percent = if total_original == 0 {
        0.0
    } else {
        saved as f64 * 100.0 / total_original as f64
    };

    println!(
        "\ntotal: {total_original} -> {total_optimized} bytes (hemat {saved} bytes, {percent:.1}%){}",
        if write {
            format!(", {written} file ditulis")
        } else {
            ", mode dry-run (tambahkan --write untuk menyimpan)".to_string()
        }
    );

    0
}

fn collect_images(dir: &Path, out: &mut Vec<PathBuf>) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };

    for entry in entries.flatten() {
        let path = entry.path();

        if path.is_dir() {
            collect_images(&path, out);
        } else if let Some(ext) = path.extension().and_then(|value| value.to_str()) {
            if matches!(ext.to_lowercase().as_str(), "png" | "jpg" | "jpeg" | "webp" | "apng") {
                out.push(path);
            }
        }
    }
}

fn relative(base: &Path, path: &Path) -> PathBuf {
    path.strip_prefix(base).unwrap_or(path).to_path_buf()
}

fn format_dimensions(width: u32, height: u32) -> String {
    if width == 0 || height == 0 {
        "-".to_string()
    } else {
        format!("{width}x{height}")
    }
}
