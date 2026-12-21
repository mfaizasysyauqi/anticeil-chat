//! Operasi media ffmpeg/ffprobe untuk step render Clip Studio.

use std::path::Path;
use std::process::Command;

pub fn extract_audio(input: &str, output: &str) -> Result<(), String> {
    run_ffmpeg(
        &[
            "-y".into(),
            "-i".into(),
            input.into(),
            "-vn".into(),
            "-acodec".into(),
            "aac".into(),
            "-b:a".into(),
            "48k".into(),
            "-ar".into(),
            "16000".into(),
            "-ac".into(),
            "1".into(),
            output.into(),
        ],
        None,
    )
}

pub fn cut_clip(
    input: &str,
    start: f64,
    duration: f64,
    output: &str,
    aspect: Option<&str>,
    camera_motion: Option<&str>,
) -> Result<(), String> {
    run_ffmpeg(
        &cut_args(input, start, duration, output, aspect, camera_motion),
        None,
    )
}

pub fn cut_args(
    input: &str,
    start: f64,
    duration: f64,
    output: &str,
    aspect: Option<&str>,
    camera_motion: Option<&str>,
) -> Vec<String> {
    let mut args: Vec<String> = vec![
        "-y".into(),
        "-ss".into(),
        start.to_string(),
        "-t".into(),
        duration.to_string(),
        "-i".into(),
        input.into(),
    ];

    if let Some(filter) = video_filter(aspect, camera_motion, duration) {
        args.push("-vf".into());
        args.push(filter);
    }

    args.extend([
        "-c:v".into(),
        "libx264".into(),
        "-preset".into(),
        "veryfast".into(),
        "-c:a".into(),
        "aac".into(),
        output.into(),
    ]);

    args
}

pub fn burn_subtitles(
    input: &str,
    subtitle: &str,
    output: &str,
    force_style: Option<&str>,
) -> Result<(), String> {
    let filter = subtitle_filter(subtitle, force_style);
    let dir = Path::new(subtitle).parent().map(Path::to_path_buf);

    run_ffmpeg(
        &[
            "-y".into(),
            "-i".into(),
            input.into(),
            "-vf".into(),
            filter,
            "-c:a".into(),
            "copy".into(),
            output.into(),
        ],
        dir.as_deref(),
    )
}

pub fn subtitle_filter(subtitle: &str, force_style: Option<&str>) -> String {
    let base = Path::new(subtitle)
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or("");

    let is_ass = Path::new(subtitle)
        .extension()
        .and_then(|ext| ext.to_str())
        .map(|ext| ext.eq_ignore_ascii_case("ass"))
        .unwrap_or(false);

    match (is_ass, force_style) {
        (false, Some(style)) if !style.is_empty() => {
            format!("subtitles='{base}':force_style='{style}'")
        }
        _ => format!("subtitles='{base}'"),
    }
}

pub fn aspect_filter(aspect: Option<&str>) -> Option<String> {
    let (width, height) = aspect_size(aspect?)?;

    Some(format!(
        "scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height}"
    ))
}

pub fn video_filter(
    aspect: Option<&str>,
    camera_motion: Option<&str>,
    duration: f64,
) -> Option<String> {
    let aspect_filter = aspect_filter(aspect);

    let zoom_filter = aspect
        .and_then(aspect_size)
        .and_then(|(width, height)| zoom_filter(camera_motion?, width, height, duration));

    match (aspect_filter, zoom_filter) {
        (Some(aspect_filter), Some(zoom_filter)) => Some(format!("{aspect_filter},{zoom_filter}")),
        (Some(aspect_filter), None) => Some(aspect_filter),
        (None, Some(zoom_filter)) => Some(zoom_filter),
        (None, None) => None,
    }
}

pub fn zoom_filter(
    camera_motion: &str,
    width: u32,
    height: u32,
    duration: f64,
) -> Option<String> {
    let duration = duration.max(0.1);
    let factor = match camera_motion {
        "zoom_in" => format!("(1+0.12*t/{duration})"),
        "zoom_out" => format!("(1.12-0.12*t/{duration})"),
        _ => return None,
    };

    Some(format!(
        "scale=w='trunc(iw*{factor}/2)*2':h='trunc(ih*{factor}/2)*2':eval=frame,crop={width}:{height}"
    ))
}

fn aspect_size(aspect: &str) -> Option<(u32, u32)> {
    match aspect {
        "9:16" => Some((1080, 1920)),
        "16:9" => Some((1920, 1080)),
        "1:1" => Some((1080, 1080)),
        "4:5" => Some((1080, 1350)),
        _ => None,
    }
}

pub fn probe_duration(path: &str) -> Result<f64, String> {
    let output = run_tool(
        "ffprobe",
        &[
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            path,
        ],
    )?;

    output
        .trim()
        .parse::<f64>()
        .map_err(|_| "invalid_duration".to_string())
}

pub fn probe_dimensions(path: &str) -> Result<(u32, u32), String> {
    let output = run_tool(
        "ffprobe",
        &[
            "-v",
            "error",
            "-select_streams",
            "v:0",
            "-show_entries",
            "stream=width,height",
            "-of",
            "csv=s=x:p=0",
            path,
        ],
    )?;

    let mut parts = output.trim().split('x');
    let width = parts.next().and_then(|value| value.parse::<u32>().ok());
    let height = parts.next().and_then(|value| value.parse::<u32>().ok());

    match (width, height) {
        (Some(width), Some(height)) => Ok((width, height)),
        _ => Err("invalid_dimensions".to_string()),
    }
}

fn run_tool(tool: &str, args: &[&str]) -> Result<String, String> {
    let output = Command::new(tool)
        .args(args)
        .output()
        .map_err(|error| format!("{tool}_unavailable: {error}"))?;

    if output.status.success() {
        Ok(String::from_utf8_lossy(&output.stdout).to_string())
    } else {
        let code = output.status.code().unwrap_or(-1);
        let stderr = String::from_utf8_lossy(&output.stderr);
        Err(format!("{tool}_failed ({code}): {}", tail(&stderr, 600)))
    }
}

fn run_ffmpeg(args: &[String], cwd: Option<&Path>) -> Result<(), String> {
    let mut command = Command::new("ffmpeg");
    command.args(args);
    if let Some(dir) = cwd {
        command.current_dir(dir);
    }

    let output = command
        .output()
        .map_err(|error| format!("ffmpeg_unavailable: {error}"))?;

    if output.status.success() {
        return Ok(());
    }

    let code = output.status.code().unwrap_or(-1);
    let stderr = String::from_utf8_lossy(&output.stderr);
    Err(format!("ffmpeg_failed ({code}): {}", tail(&stderr, 1_200)))
}

fn tail(text: &str, max_chars: usize) -> String {
    let chars: Vec<char> = text.chars().collect();
    if chars.len() <= max_chars {
        return text.to_string();
    }
    chars[chars.len() - max_chars..].iter().collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_cut_args_with_aspect_filter() {
        let args = cut_args("in.mp4", 1.5, 10.0, "out.mp4", Some("9:16"), None);
        assert!(args.windows(2).any(|pair| pair == ["-ss", "1.5"]));
        assert!(args
            .windows(2)
            .any(|pair| pair == ["-vf", "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920"]));
        assert_eq!(args.last().map(String::as_str), Some("out.mp4"));
    }

    #[test]
    fn appends_zoom_after_aspect_filter() {
        let args = cut_args("in.mp4", 0.0, 8.0, "out.mp4", Some("9:16"), Some("zoom_in"));
        let filter = args
            .windows(2)
            .find(|pair| pair[0] == "-vf")
            .map(|pair| pair[1].clone())
            .expect("filter");

        assert!(filter.starts_with("scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,scale=w='trunc(iw*(1+0.12*t/8)/2)*2'"));
        assert!(filter.ends_with(",crop=1080:1920"));
    }

    #[test]
    fn ignores_zoom_without_known_aspect() {
        assert_eq!(video_filter(None, Some("zoom_in"), 5.0), None);
        assert_eq!(video_filter(Some("3:2"), Some("zoom_in"), 5.0), None);
        assert_eq!(
            video_filter(Some("9:16"), Some("none"), 5.0),
            aspect_filter(Some("9:16"))
        );
    }

    #[test]
    fn omits_filter_for_unknown_aspect() {
        let args = cut_args("in.mp4", 0.0, 5.0, "out.mp4", Some("3:2"), None);
        assert!(!args.iter().any(|arg| arg == "-vf"));
    }

    #[test]
    fn uses_force_style_only_for_non_ass() {
        assert_eq!(subtitle_filter("clip.ass", Some("FontSize=20")), "subtitles='clip.ass'");
        assert_eq!(
            subtitle_filter("clip.srt", Some("FontSize=20")),
            "subtitles='clip.srt':force_style='FontSize=20'"
        );
        assert_eq!(subtitle_filter("clip.srt", None), "subtitles='clip.srt'");
    }

    #[test]
    fn truncates_long_tails() {
        assert_eq!(tail("abcdef", 3), "def");
        assert_eq!(tail("abc", 10), "abc");
    }
}
