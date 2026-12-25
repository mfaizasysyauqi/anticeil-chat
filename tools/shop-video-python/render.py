#!/usr/bin/env python3
from __future__ import annotations

import argparse
import subprocess
from pathlib import Path

from preview import build_preview_html
from renderer import RenderContext, render_frames
from spec import find_root, load_spec

DEFAULT_FORMATS = "mp4,poster"


def start_ffmpeg(path: Path, ctx: RenderContext) -> subprocess.Popen:
    cmd = [
        "ffmpeg", "-y", "-loglevel", "error",
        "-f", "rawvideo", "-pix_fmt", "rgb24",
        "-s", f"{ctx.width}x{ctx.height}", "-r", str(ctx.spec["fps"]), "-i", "-",
        "-an", "-c:v", "libx264", "-preset", "medium", "-crf", "20",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(path),
    ]
    return subprocess.Popen(cmd, stdin=subprocess.PIPE)


def run_render(spec: dict, root: Path, out_dir: Path, formats: set[str]) -> Path:
    ctx = RenderContext(spec, root)
    out_dir.mkdir(parents=True, exist_ok=True)
    name = spec["name"]
    fps = spec["fps"]
    total = int(round(spec["duration"] * fps))
    poster_index = min(total - 1, int(round(total / 2)))
    stacked: list = []
    needs_stack = bool(formats & {"webp", "apng"})
    mp4_process = start_ffmpeg(out_dir / f"{name}.mp4", ctx) if "mp4" in formats else None
    for index, frame in render_frames(ctx):
        if mp4_process is not None:
            mp4_process.stdin.write(frame.tobytes())
        if index == poster_index and "poster" in formats:
            frame.save(out_dir / f"{name}.png")
        if needs_stack:
            stacked.append(frame.convert("RGBA"))
        if index % fps == 0:
            print(f"frame {index}/{total}", flush=True)
    if mp4_process is not None:
        mp4_process.stdin.close()
        if mp4_process.wait() != 0:
            raise SystemExit("ffmpeg gagal membuat MP4")
    if stacked:
        duration_ms = int(1000 / fps)
        if "webp" in formats:
            stacked[0].save(out_dir / f"{name}.webp", save_all=True, append_images=stacked[1:], duration=duration_ms, loop=0, quality=90)
        if "apng" in formats:
            stacked[0].save(out_dir / f"{name}.apng", save_all=True, append_images=stacked[1:], duration=duration_ms, loop=0)
    return out_dir


def main() -> int:
    parser = argparse.ArgumentParser(description="Render spec animasi shop menjadi video atau gambar.")
    sub = parser.add_subparsers(dest="command", required=True)

    render_parser = sub.add_parser("render", help="Render spec menjadi MP4/WebP/APNG/poster.")
    render_parser.add_argument("spec")
    render_parser.add_argument("--out", default="out")
    render_parser.add_argument("--formats", default=DEFAULT_FORMATS)

    preview_parser = sub.add_parser("preview", help="Buat preview HTML yang bisa dibuka di browser.")
    preview_parser.add_argument("spec")
    preview_parser.add_argument("--out", default="out/preview.html")

    args = parser.parse_args()
    spec_path = Path(args.spec).resolve()
    spec = load_spec(spec_path)
    root = find_root(spec_path.parent)

    if args.command == "preview":
        out = Path(args.out)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(build_preview_html(spec, root), encoding="utf-8")
        print(f"Preview: {out.resolve()}")
        return 0

    formats = {item.strip() for item in args.formats.split(",") if item.strip()}
    out_dir = run_render(spec, root, Path(args.out), formats)
    print(f"Selesai: {out_dir.resolve()}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
