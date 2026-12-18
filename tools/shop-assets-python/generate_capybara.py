#!/usr/bin/env python3
from __future__ import annotations

import argparse
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

FRAME_COUNT = 64
FRAME_MS = 50
SUPERSAMPLE = 4
OUTPUT_DIR = Path(__file__).resolve().parents[2] / "public" / "shop" / "blender"

FUR = (166, 112, 74, 255)
FUR_SHADE = (124, 79, 50, 255)
FUR_LIGHT = (198, 152, 112, 255)
MUZZLE = (201, 158, 122, 255)
EAR_INNER = (206, 142, 108, 255)
EYE = (44, 27, 18, 255)
NOSE = (86, 54, 38, 255)
ORANGE = (245, 158, 11, 255)
ORANGE_DEEP = (217, 119, 6, 255)
ORANGE_LIGHT = (251, 191, 36, 255)
ORANGE_FLESH = (253, 230, 138, 255)
ORANGE_RIND = (234, 88, 12, 255)
WATER = (34, 211, 238, 255)
WATER_DEEP = (8, 145, 178, 255)
LILY = (52, 211, 153, 255)
LILY_DEEP = (5, 150, 105, 255)
STEAM = (248, 250, 252, 255)
WOOD = (150, 94, 56, 255)
WOOD_LIGHT = (196, 138, 92, 255)
WOOD_DARK = (104, 61, 35, 255)
CREAM = (255, 247, 237, 255)
PAW = (122, 78, 49, 255)


def mix(color_a, color_b, u):
    return tuple(round(a + (b - a) * u) for a, b in zip(color_a, color_b))


def with_alpha(color, alpha):
    return (color[0], color[1], color[2], round(alpha))


def ease(t):
    return t * t * (3.0 - 2.0 * t)


def loop_phase(index, count=FRAME_COUNT):
    return index / count


def once_phase(index, count=FRAME_COUNT):
    return index / (count - 1)


class Canvas:
    def __init__(self, size):
        self.size = size
        self.img = Image.new("RGBA", (size[0] * SUPERSAMPLE, size[1] * SUPERSAMPLE), (0, 0, 0, 0))
        self.draw = ImageDraw.Draw(self.img)

    def _box(self, box):
        return tuple(round(v * SUPERSAMPLE) for v in box)

    def _width(self, width):
        return max(1, round(width * SUPERSAMPLE))

    def ellipse(self, box, fill=None, outline=None, width=1):
        self.draw.ellipse(self._box(box), fill=fill, outline=outline, width=self._width(width))

    def rounded_rectangle(self, box, radius, fill=None, outline=None, width=1):
        self.draw.rounded_rectangle(
            self._box(box),
            radius=radius * SUPERSAMPLE,
            fill=fill,
            outline=outline,
            width=self._width(width),
        )

    def line(self, points, fill, width=1):
        self.draw.line(
            [(x * SUPERSAMPLE, y * SUPERSAMPLE) for x, y in points],
            fill=fill,
            width=self._width(width),
            joint="curve",
        )

    def polygon(self, points, fill):
        self.draw.polygon([(x * SUPERSAMPLE, y * SUPERSAMPLE) for x, y in points], fill=fill)

    def pieslice(self, box, start, end, fill):
        self.draw.pieslice(self._box(box), start, end, fill=fill)

    def arc(self, box, start, end, fill, width=1):
        self.draw.arc(self._box(box), start, end, fill=fill, width=self._width(width))

    def composite(self, layer, strength=1.0):
        if layer is None:
            return
        if strength < 1.0:
            arr = np.array(layer.convert("RGBA"), dtype=np.float32)
            arr[..., 3] *= strength
            layer = Image.fromarray(arr.clip(0, 255).astype(np.uint8), "RGBA")
        if layer.size != self.img.size:
            layer = layer.resize(self.img.size, Image.LANCZOS)
        self.img = Image.alpha_composite(self.img, layer)
        self.draw = ImageDraw.Draw(self.img)

    def finish(self):
        return self.img.resize(self.size, Image.LANCZOS)


def grid(size):
    width, height = size
    yy, xx = np.mgrid[0:height, 0:width].astype(np.float32)
    return xx, yy


def rgba_from_alpha(alpha, color):
    height, width = alpha.shape
    out = np.zeros((height, width, 4), dtype=np.float32)
    out[..., 0] = color[0]
    out[..., 1] = color[1]
    out[..., 2] = color[2]
    out[..., 3] = np.clip(alpha, 0.0, 1.0) * 255.0
    return Image.fromarray(out.astype(np.uint8), "RGBA")


def radial_glow(size, center, radius, color, strength=1.0, power=2.0):
    xx, yy = grid(size)
    cx, cy = center
    dist = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2) / max(radius, 1e-3)
    alpha = np.clip(1.0 - dist, 0.0, 1.0) ** power * strength
    return rgba_from_alpha(alpha, color)


def vertical_gradient(size, top_color, bottom_color):
    width, height = size
    ramp = np.linspace(0.0, 1.0, height, dtype=np.float32)[:, None]
    out = np.zeros((height, width, 4), dtype=np.float32)
    for channel in range(3):
        out[..., channel] = top_color[channel] + (bottom_color[channel] - top_color[channel]) * ramp
    out[..., 3] = 255.0
    return Image.fromarray(out.astype(np.uint8), "RGBA")


def rounded_mask(size, radius):
    mask = Image.new("L", size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size[0] - 1, size[1] - 1), radius=radius, fill=255)
    return mask


def water_band(size, surface_y, bottom_y, phase, color, amplitude=5.0, wavelength=80.0, alpha=0.55):
    xx, yy = grid(size)
    surface = surface_y + amplitude * np.sin(2.0 * math.pi * (xx / wavelength - phase))
    depth = np.clip((yy - surface) / max(bottom_y - surface_y, 1.0), 0.0, 1.0)
    inside = (yy >= surface) & (yy <= bottom_y)
    shimmer = 0.55 + 0.45 * np.sin(2.0 * math.pi * ((yy - surface) / 9.0 - phase * 2.0))
    alpha_field = inside * (0.30 + 0.70 * depth) * shimmer * alpha
    return rgba_from_alpha(alpha_field, color)


def steam_wisps(size, t, sources, color=STEAM, alpha=0.30):
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    for source_index, (sx, sy, radius) in enumerate(sources):
        for puff in range(3):
            u = (t + puff / 3.0 + source_index * 0.17) % 1.0
            x = sx + math.sin((u + source_index) * 2.0 * math.pi) * radius * 0.45
            y = sy - u * radius * 2.6
            puff_alpha = math.sin(math.pi * u) ** 1.4 * alpha
            puff_radius = radius * (0.45 + 0.55 * u)
            blob = radial_glow(size, (x, y), puff_radius, color, strength=puff_alpha, power=1.5)
            layer = Image.alpha_composite(layer, blob)
    return layer


def sparkle_field(size, t, seeds, color=(255, 255, 255), alpha=0.8):
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    for index, (sx, sy, radius, speed) in enumerate(seeds):
        twinkle = 0.5 + 0.5 * math.sin(2.0 * math.pi * (t * speed + index * 0.37))
        glow = radial_glow(size, (sx, sy), radius, color, strength=twinkle * alpha, power=1.8)
        layer = Image.alpha_composite(layer, glow)
    return layer


def draw_orange(c, cx, cy, radius, rotation=0.0, alpha=255):
    c.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=with_alpha(ORANGE_RIND, alpha))
    inner = radius * 0.86
    c.ellipse((cx - inner, cy - inner, cx + inner, cy + inner), fill=with_alpha(ORANGE_FLESH, alpha))
    for segment in range(6):
        angle = rotation + segment * math.pi / 3.0
        x2 = cx + math.cos(angle) * inner * 0.82
        y2 = cy + math.sin(angle) * inner * 0.82
        c.line(((cx, cy), (x2, y2)), fill=with_alpha(ORANGE, alpha), width=max(1.0, radius * 0.09))
    c.ellipse(
        (cx - radius * 0.16, cy - radius * 0.16, cx + radius * 0.16, cy + radius * 0.16),
        fill=with_alpha(ORANGE_LIGHT, alpha),
    )


def draw_lily(c, cx, cy, radius, rotation=0.0, alpha=255):
    box = (cx - radius, cy - radius * 0.66, cx + radius, cy + radius * 0.66)
    c.ellipse(box, fill=with_alpha(LILY, alpha))
    notch = math.degrees(rotation) % 360
    c.pieslice(box, notch - 22, notch + 22, fill=with_alpha(mix(WATER, WATER_DEEP, 0.5), 190))
    c.arc(box, notch + 28, notch + 332, fill=with_alpha(LILY_DEEP, alpha), width=max(1.0, radius * 0.12))


def draw_paw(c, cx, cy, radius, color=PAW):
    c.ellipse(
        (cx - radius * 0.52, cy - radius * 0.10, cx + radius * 0.52, cy + radius * 0.72),
        fill=color,
    )
    for dx, dy in ((-0.52, -0.48), (-0.18, -0.68), (0.18, -0.68), (0.52, -0.48)):
        px = cx + dx * radius
        py = cy + dy * radius
        c.ellipse((px - radius * 0.20, py - radius * 0.20, px + radius * 0.20, py + radius * 0.20), fill=color)


def draw_bubble(c, cx, cy, radius, alpha=200):
    c.ellipse(
        (cx - radius, cy - radius, cx + radius, cy + radius),
        fill=(255, 255, 255, round(alpha * 0.18)),
        outline=with_alpha((255, 255, 255), alpha),
        width=max(1.0, radius * 0.14),
    )
    c.ellipse(
        (cx - radius * 0.45, cy - radius * 0.55, cx - radius * 0.10, cy - radius * 0.20),
        fill=with_alpha((255, 255, 255), alpha * 0.9),
    )


def draw_capybara(c, cx, cy, radius, wiggle=0.0, squash=1.0):
    r = radius
    bob = wiggle * r * 0.05
    head_w = 2.45 * r
    head_h = 1.15 * r * squash
    for side in (-1, 1):
        ex = cx + side * 1.00 * r + wiggle * side * r * 0.05
        ey = cy - 0.55 * r * squash + bob
        ear_r = 0.09 * r
        c.ellipse((ex - ear_r, ey - ear_r, ex + ear_r, ey + ear_r), fill=FUR_SHADE)
        c.ellipse(
            (ex - ear_r * 0.5, ey - ear_r * 0.5, ex + ear_r * 0.5, ey + ear_r * 0.5),
            fill=EAR_INNER,
        )
    c.rounded_rectangle(
        (cx - head_w / 2, cy - head_h / 2 + bob, cx + head_w / 2, cy + head_h / 2 + bob),
        radius=0.5 * r,
        fill=FUR,
    )
    c.ellipse(
        (cx - 1.05 * r, cy + 0.05 * r + bob, cx + 1.05 * r, cy + 0.68 * r + bob),
        fill=MUZZLE,
    )
    for side in (-1, 1):
        ex = cx + side * 0.55 * r
        ey = cy - 0.12 * r + bob
        c.ellipse((ex - 0.075 * r, ey - 0.09 * r, ex + 0.075 * r, ey + 0.09 * r), fill=EYE)
        c.ellipse(
            (ex - 0.02 * r, ey - 0.065 * r, ex + 0.02 * r, ey - 0.02 * r),
            fill=(255, 255, 255, 230),
        )
    c.ellipse(
        (cx - 0.22 * r, cy + 0.20 * r + bob, cx + 0.22 * r, cy + 0.36 * r + bob),
        fill=NOSE,
    )
    for side in (-1, 1):
        nx = cx + side * 0.08 * r
        c.ellipse(
            (nx - 0.03 * r, cy + 0.25 * r + bob, nx + 0.03 * r, cy + 0.31 * r + bob),
            fill=(30, 18, 12, 255),
        )
    c.line(
        ((cx, cy + 0.36 * r + bob), (cx, cy + 0.45 * r + bob)),
        fill=NOSE,
        width=0.04 * r,
    )
    c.arc(
        (cx - 0.12 * r, cy + 0.38 * r + bob, cx + 0.12 * r, cy + 0.52 * r + bob),
        20,
        160,
        fill=NOSE,
        width=0.035 * r,
    )


def ear_art(angle):
    size = (64, 80)
    ec = Canvas(size)
    cx, cy = size[0] / 2, size[1] / 2 + 4
    ear_w, ear_h = 16, 20
    ec.ellipse((cx - ear_w, cy - ear_h, cx + ear_w, cy + ear_h), fill=FUR_SHADE)
    ec.ellipse((cx - ear_w + 3, cy - ear_h + 2, cx + ear_w - 3, cy + ear_h - 4), fill=FUR)
    ec.ellipse((cx - 8, cy - 9, cx + 8, cy + 7), fill=EAR_INNER)
    ec.ellipse((cx - 5, cy + 1, cx + 5, cy + 6), fill=with_alpha((58, 32, 20), 100))
    ec.ellipse((cx - 3, cy - 7, cx + 1, cy - 2), fill=with_alpha(FUR_LIGHT, 140))
    return ec.finish().rotate(angle, expand=True, resample=Image.BICUBIC)


def build_ear_deco(t):
    c = Canvas((320, 320))
    wiggle = math.sin(2.0 * math.pi * t) * 0.6
    bob = math.sin(2.0 * math.pi * t + 0.8) * 4.0
    for side in (-1, 1):
        ear = ear_art(-side * 16)
        layer = Image.new("RGBA", (320, 320), (0, 0, 0, 0))
        px = 160 + side * 50 + wiggle * side * 4 - ear.width / 2
        py = 42 - wiggle * 2 - ear.height / 2
        layer.paste(ear, (round(px), round(py)), ear)
        c.composite(layer)
    draw_orange(c, 160, 24 + bob, 14, rotation=t * 2.0 * math.pi)
    draw_paw(c, 62, 224 + bob * 0.6, 16, color=PAW)
    draw_paw(c, 258, 206 - bob * 0.6, 12, color=with_alpha(PAW, 180))
    c.composite(sparkle_field((320, 320), t, ((84, 96, 9, 1.0), (244, 118, 12, 1.4), (206, 256, 8, 0.8))))
    c.composite(steam_wisps((320, 320), t, ((160, 70, 26),), alpha=0.18))
    return c.finish()


def build_pool_frame(t):
    c = Canvas((300, 420))
    rail = 8
    left, top, right, bottom = 25 - rail, 35 - rail, 275 + rail, 385 + rail
    c.rounded_rectangle((left, top, right, bottom), radius=20, outline=WOOD_DARK, width=rail)
    c.rounded_rectangle((left, top, right, bottom), radius=20, outline=WOOD, width=5)
    c.rounded_rectangle(
        (left + 3, top + 3, right - 3, bottom - 3), radius=17, outline=WOOD_LIGHT, width=1.5
    )
    for index, y in enumerate((140, 210, 280)):
        x = 21 if index % 2 == 0 else 279
        draw_paw(c, x, y, 8, color=with_alpha(PAW, 120))
    bob = math.sin(2.0 * math.pi * t) * 4.0
    draw_capybara(c, 150, 18 + bob * 0.4, 13, wiggle=math.sin(2.0 * math.pi * t))
    draw_orange(c, 21, 31 + bob, 15, rotation=t * 2.0 * math.pi)
    draw_lily(c, 279, 31 - bob, 17, rotation=t * 2.0 * math.pi)
    draw_lily(c, 21, 389 - bob, 15, rotation=-t * 2.0 * math.pi)
    draw_orange(c, 279, 389 + bob, 13, rotation=-t * 2.0 * math.pi)
    c.composite(steam_wisps((300, 420), t, ((86, 60, 26), (214, 60, 24)), alpha=0.22))
    c.composite(sparkle_field((300, 420), t, ((70, 120, 8, 0.9), (232, 170, 10, 1.1), (150, 320, 7, 0.7))))
    return c.finish()


def build_river_plate(t):
    c = Canvas((480, 96))
    c.composite(water_band((480, 96), 58, 94, t, WATER, amplitude=4.0, wavelength=110.0, alpha=0.5))
    c.composite(water_band((480, 96), 74, 94, t + 0.35, WATER_DEEP, amplitude=3.0, wavelength=70.0, alpha=0.30))
    bob = math.sin(2.0 * math.pi * t) * 3.0
    draw_capybara(c, 398, 52 + bob, 24, wiggle=math.sin(2.0 * math.pi * t))
    draw_orange(c, 430, 26 + bob, 10, rotation=t * 2.0 * math.pi)
    draw_lily(c, 44, 78 + bob * 0.4, 16, rotation=t * 2.0 * math.pi)
    draw_lily(c, 346, 84 - bob * 0.4, 10, rotation=-t * 2.0 * math.pi)
    draw_bubble(c, 300, 44 + bob, 4, alpha=160)
    draw_bubble(c, 316, 30 - bob, 3, alpha=140)
    c.composite(steam_wisps((480, 96), t, ((400, 16, 14),), alpha=0.18))
    c.composite(sparkle_field((480, 96), t, ((90, 24, 7, 1.2), (240, 16, 6, 0.8), (452, 70, 6, 1.0))))
    return c.finish()


def build_splash_effect(t):
    c = Canvas((300, 420))
    envelope = math.sin(math.pi * t) ** 0.75
    if envelope <= 0.0:
        return c.finish()
    cx, cy = 150, 330
    ripple = Image.new("RGBA", (300, 420), (0, 0, 0, 0))
    for ring in range(3):
        u = (t * 1.6 + ring / 3.0) % 1.0
        radius = 30 + u * 130
        alpha = (1.0 - u) ** 1.6 * 0.85
        ring_layer = Image.new("RGBA", (300, 420), (0, 0, 0, 0))
        draw = ImageDraw.Draw(ring_layer)
        draw.ellipse((cx - radius, cy - radius * 0.32, cx + radius, cy + radius * 0.32), outline=with_alpha(WATER, alpha * 255), width=max(1, round(3.0 * (1 - u))))
        ripple = Image.alpha_composite(ripple, ring_layer)
    c.composite(ripple, strength=envelope)
    c.composite(radial_glow((300, 420), (cx, cy), 150, WATER, strength=0.50 * envelope, power=2.0))
    for index in range(9):
        seed = (index * 37) % 100 / 100
        u = (t * 1.3 + seed) % 1.0
        bx = cx + math.sin(seed * 2.0 * math.pi + t * 2.0) * (18 + u * 80)
        by = 360 - u * 240
        draw_bubble(c, bx, by, 2.5 + u * 5.0, alpha=round(230 * envelope * (1.0 - u) + 60))
    for index in range(5):
        seed = (index * 53) % 100 / 100
        u = (t + seed) % 1.0
        ox = 50 + ((index * 71) % 200) + math.sin(u * 2.0 * math.pi + index) * 16
        oy = 330 - u * 230
        draw_orange(c, ox, oy, 9 + (index % 3) * 3, rotation=u * 2.0 * math.pi, alpha=round(255 * envelope * (1.0 - u * 0.5)))
    draw_capybara(c, 150, 352 - 8 * envelope, 32, wiggle=math.sin(2.0 * math.pi * t))
    c.composite(steam_wisps((300, 420), t, ((110, 210, 30), (190, 250, 34)), alpha=0.22), strength=envelope)
    c.composite(sparkle_field((300, 420), t, ((60, 260, 9, 1.2), (238, 300, 10, 0.9), (150, 120, 8, 1.4), (210, 220, 7, 0.7))), strength=envelope)
    result = c.finish()
    if envelope < 1.0:
        arr = np.array(result, dtype=np.float32)
        arr[..., 3] *= envelope
        result = Image.fromarray(arr.clip(0, 255).astype(np.uint8), "RGBA")
    return result


def build_bundle_icon(t):
    size = (320, 320)
    c = Canvas(size)
    background = vertical_gradient(size, (253, 232, 196), (125, 211, 222))
    rounded = Image.new("RGBA", size, (0, 0, 0, 0))
    rounded.paste(background, (0, 0), rounded_mask(size, 44))
    c.composite(rounded)
    c.composite(water_band(size, 208, 320, t, WATER_DEEP, amplitude=6.0, wavelength=90.0, alpha=0.45))
    c.composite(water_band(size, 244, 320, t + 0.3, WATER, amplitude=4.0, wavelength=60.0, alpha=0.55))
    bob = math.sin(2.0 * math.pi * t) * 4.0
    draw_lily(c, 52, 268 + bob * 0.4, 22, rotation=t * 2.0 * math.pi)
    draw_lily(c, 268, 286 - bob * 0.4, 16, rotation=-t * 2.0 * math.pi)
    draw_capybara(c, 150, 138 + bob, 58, wiggle=math.sin(2.0 * math.pi * t))
    draw_orange(c, 160, 58 + bob * 1.2, 22, rotation=t * 2.0 * math.pi)
    c.composite(steam_wisps(size, t, ((120, 70, 26), (200, 64, 24)), alpha=0.24))
    c.composite(sparkle_field(size, t, ((64, 84, 10, 1.1), (256, 96, 11, 0.8), (232, 232, 8, 1.3), (84, 240, 9, 0.9))))
    return c.finish()


ASSETS = {
    "capybara_ear_deco": {"size": (320, 320), "builder": build_ear_deco, "effect": False},
    "capybara_pool_frame": {"size": (300, 420), "builder": build_pool_frame, "effect": False},
    "capybara_river_plate": {"size": (480, 96), "builder": build_river_plate, "effect": False, "frames": 24},
    "capybara_splash_fx": {"size": (300, 420), "builder": build_splash_effect, "effect": True, "frames": 48},
    "capybara_bundle": {"size": (320, 320), "builder": build_bundle_icon, "effect": False, "frames": 32},
}


def render_frames(spec):
    builder = spec["builder"]
    effect = spec["effect"]
    count = spec.get("frames", FRAME_COUNT)
    frames = []
    for index in range(count):
        t = once_phase(index, count) if effect else loop_phase(index, count)
        frames.append(builder(t))
    return frames


def save_asset(asset_id, spec):
    frames = render_frames(spec)
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    apng_path = OUTPUT_DIR / f"{asset_id}.apng"
    webp_path = OUTPUT_DIR / f"{asset_id}.webp"
    png_path = OUTPUT_DIR / f"{asset_id}.png"
    frames[0].save(
        apng_path,
        save_all=True,
        append_images=frames[1:],
        duration=FRAME_MS,
        loop=0,
        disposal=0,
        blend=0,
        compress_level=9,
    )
    frames[0].save(
        webp_path,
        save_all=True,
        append_images=frames[1:],
        duration=FRAME_MS,
        loop=0,
        quality=82,
        method=4,
    )
    if spec["effect"]:
        Image.new("RGBA", spec["size"], (0, 0, 0, 0)).save(png_path, optimize=True)
    else:
        frames[len(frames) // 4].save(png_path, optimize=True)
    return {"id": asset_id, "frames": len(frames), "size": spec["size"]}


def main():
    parser = argparse.ArgumentParser(description="Generate the Capybara Onsen shop cosmetics with Pillow and NumPy.")
    parser.add_argument("assets", nargs="*", default=sorted(ASSETS.keys()))
    args = parser.parse_args()
    for asset_id in args.assets:
        if asset_id not in ASSETS:
            raise SystemExit(f"Unknown asset: {asset_id}")
        print(save_asset(asset_id, ASSETS[asset_id]))


if __name__ == "__main__":
    main()
