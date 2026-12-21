#!/usr/bin/env python3
from __future__ import annotations

import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from spec import active_scenes, layer_state, resolve_asset

FONT_FALLBACKS = {
    "bold": [
        "C:/Windows/Fonts/segoeuib.ttf",
        "C:/Windows/Fonts/arialbd.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ],
    "regular": [
        "C:/Windows/Fonts/segoeui.ttf",
        "C:/Windows/Fonts/arial.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ],
}


def parse_color(value: str, alpha: int = 255) -> tuple[int, int, int, int]:
    value = value.strip().lstrip("#")
    if len(value) == 8:
        return tuple(int(value[i : i + 2], 16) for i in (0, 2, 4, 6))
    if len(value) == 6:
        return (*tuple(int(value[i : i + 2], 16) for i in (0, 2, 4)), alpha)
    if len(value) == 3:
        return (*tuple(int(ch * 2, 16) for ch in value), alpha)
    return (255, 255, 255, alpha)


def gradient_image(size: tuple[int, int], colors: list[tuple], angle: float) -> Image.Image:
    width, height = size
    radians = math.radians(angle)
    xs = np.linspace(0, 1, width, dtype=np.float32)[None, :]
    ys = np.linspace(0, 1, height, dtype=np.float32)[:, None]
    projection = xs * math.cos(radians) + ys * math.sin(radians)
    span = max(float(projection.max() - projection.min()), 1e-6)
    projection = (projection - projection.min()) / span
    stops = np.array([[c[0], c[1], c[2]] for c in colors], dtype=np.float32)
    positions = np.linspace(0, 1, len(stops))
    channels = [np.interp(projection, positions, stops[:, index]) for index in range(3)]
    return Image.fromarray(np.stack(channels, axis=-1).astype(np.uint8), "RGB")


def cover_resize(image: Image.Image, size: tuple[int, int]) -> Image.Image:
    width, height = size
    ratio = max(width / image.width, height / image.height)
    resized = image.resize((max(1, int(image.width * ratio)), max(1, int(image.height * ratio))), Image.LANCZOS)
    left = (resized.width - width) // 2
    top = (resized.height - height) // 2
    return resized.crop((left, top, left + width, top + height))


class RenderContext:
    def __init__(self, spec: dict, root: Path):
        self.spec = spec
        self.root = root
        self.width, self.height = spec["size"]
        self._images: dict[str, Image.Image] = {}
        self._fonts: dict[tuple[str, int], ImageFont.FreeTypeFont] = {}
        self.background = self._build_background()

    def image(self, src: str) -> Image.Image:
        key = str(resolve_asset(self.root, src).resolve())
        if key not in self._images:
            self._images[key] = Image.open(key).convert("RGBA")
        return self._images[key]

    def font(self, weight: str, px: int) -> ImageFont.FreeTypeFont:
        key = (weight, px)
        if key not in self._fonts:
            self._fonts[key] = self._load_font(weight, px)
        return self._fonts[key]

    def _load_font(self, weight: str, px: int) -> ImageFont.FreeTypeFont:
        candidates: list[str] = []
        custom = self.spec.get("font")
        if custom:
            candidates.append(str(resolve_asset(self.root, custom)))
        candidates.extend(FONT_FALLBACKS.get(weight, FONT_FALLBACKS["regular"]))
        for candidate in candidates:
            if Path(candidate).exists():
                return ImageFont.truetype(candidate, px)
        return ImageFont.load_default(px)

    def _build_background(self) -> Image.Image:
        background = self.spec.get("background") or {"type": "solid", "color": "#0f172a"}
        kind = background.get("type", "solid")
        if kind == "image":
            return cover_resize(self.image(background["src"]).convert("RGB"), (self.width, self.height))
        if kind == "gradient":
            colors = [parse_color(color) for color in background.get("colors", ["#0f172a", "#1e293b"])]
            return gradient_image((self.width, self.height), colors, background.get("angle", 90))
        return Image.new("RGB", (self.width, self.height), parse_color(background.get("color", "#0f172a")))


def text_surface(ctx: RenderContext, layer: dict) -> Image.Image:
    text = layer.get("text", "")
    px = max(8, int(layer.get("size", 0.06) * ctx.width))
    font = ctx.font(layer.get("weight", "regular"), px)
    lines = text.split("\n")
    line_height = int(px * layer.get("line_height", 1.2))
    probe = ImageDraw.Draw(Image.new("RGBA", (1, 1)))
    widths = [probe.textlength(line, font=font) for line in lines]
    surface = Image.new("RGBA", (max(1, int(max(widths))) + px, line_height * len(lines) + px), (0, 0, 0, 0))
    draw = ImageDraw.Draw(surface)
    color = parse_color(layer.get("color", "#f8fafc"))
    align = layer.get("align", "center")
    for index, line in enumerate(lines):
        if align == "left":
            x = 0
        elif align == "right":
            x = surface.width - widths[index]
        else:
            x = (surface.width - widths[index]) / 2
        draw.text((x, index * line_height), line, font=font, fill=color)
    return surface


def badge_surface(ctx: RenderContext, layer: dict) -> Image.Image:
    text = layer.get("text", "")
    px = max(8, int(layer.get("size", 0.045) * ctx.width))
    font = ctx.font("bold", px)
    probe = ImageDraw.Draw(Image.new("RGBA", (1, 1)))
    text_width = probe.textlength(text, font=font)
    bbox = probe.textbbox((0, 0), text, font=font)
    text_height = bbox[3] - bbox[1]
    pad_x = int(px * 0.62)
    pad_y = int(px * 0.34)
    width = int(text_width + pad_x * 2)
    height = int(text_height + pad_y * 2)
    surface = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(surface)
    radius = height // 2
    draw.rounded_rectangle((0, 0, width - 1, height - 1), radius=radius, fill=parse_color(layer.get("bg", "#e2b84a")))
    border = layer.get("border")
    if border:
        draw.rounded_rectangle((0, 0, width - 1, height - 1), radius=radius, outline=parse_color(border), width=max(2, px // 14))
    draw.text(((width - text_width) / 2, (height - text_height) / 2 - bbox[1]), text, font=font, fill=parse_color(layer.get("color", "#0f172a")))
    return surface


def layer_surface(ctx: RenderContext, layer: dict) -> Image.Image | None:
    kind = layer.get("type", "text")
    if kind == "image":
        image = ctx.image(layer["src"])
        target_width = max(1, int(layer.get("w", 0.5) * ctx.width))
        ratio = target_width / image.width
        return image.resize((target_width, max(1, int(image.height * ratio))), Image.LANCZOS)
    if kind == "text":
        return text_surface(ctx, layer)
    if kind == "badge":
        return badge_surface(ctx, layer)
    return None


def place(canvas: Image.Image, surface: Image.Image, cx: float, cy: float, scale: float, alpha: float) -> None:
    if scale != 1:
        surface = surface.resize((max(1, int(surface.width * scale)), max(1, int(surface.height * scale))), Image.LANCZOS)
    if alpha < 1:
        arr = np.asarray(surface, dtype=np.float32)
        arr[..., 3] *= alpha
        surface = Image.fromarray(arr.astype(np.uint8), "RGBA")
    canvas.paste(surface, (int(cx - surface.width / 2), int(cy - surface.height / 2)), surface)


def draw_layer(ctx: RenderContext, canvas: Image.Image, layer: dict, start: float, end: float, t: float) -> None:
    state = layer_state(layer, start, end, t)
    if state["alpha"] <= 0.004:
        return
    surface = layer_surface(ctx, layer)
    if surface is None:
        return
    cx = (layer.get("x", 0.5) + state["dx"]) * ctx.width
    cy = (layer.get("y", 0.5) + state["dy"]) * ctx.height
    place(canvas, surface, cx, cy, state["scale"], state["alpha"])


def render_frame(ctx: RenderContext, t: float) -> Image.Image:
    canvas = ctx.background.copy()
    for layer in ctx.spec["layers"]:
        draw_layer(ctx, canvas, layer, 0.0, ctx.spec["duration"], t)
    for scene in active_scenes(ctx.spec, t):
        for layer in scene.get("layers", []):
            draw_layer(ctx, canvas, layer, scene["start"], scene["end"], t)
    return canvas


def render_frames(ctx: RenderContext):
    total = int(round(ctx.spec["duration"] * ctx.spec["fps"]))
    for index in range(total):
        yield index, render_frame(ctx, index / ctx.spec["fps"])
