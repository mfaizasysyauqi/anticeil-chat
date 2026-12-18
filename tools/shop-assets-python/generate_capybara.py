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
MUZZLE = (224, 188, 152, 255)
EAR_INNER = (206, 142, 108, 255)
EYE = (44, 27, 18, 255)
NOSE = (86, 54, 38, 255)
BLUSH = (234, 150, 130, 120)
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
    head_width = radius * 2.0
    head_height = radius * 1.55 * squash
    ear_radius = radius * 0.24
    ear_y = cy - head_height * 0.36
    for side in (-1, 1):
        ex = cx + side * radius * 0.64 + wiggle * side * radius * 0.12
        ey = ear_y - wiggle * radius * 0.10
        c.ellipse((ex - ear_radius, ey - ear_radius, ex + ear_radius, ey + ear_radius), fill=FUR_SHADE)
        c.ellipse(
            (ex - ear_radius * 0.55, ey - ear_radius * 0.55, ex + ear_radius * 0.55, ey + ear_radius * 0.55),
            fill=EAR_INNER,
        )
    c.ellipse(
        (cx - head_width / 2, cy - head_height / 2, cx + head_width / 2, cy + head_height / 2),
        fill=FUR,
    )
    c.ellipse(
        (cx - head_width * 0.40, cy - head_height * 0.30, cx - head_width * 0.16, cy + head_height * 0.04),
        fill=with_alpha(FUR_LIGHT, 70),
    )
    muzzle_w = head_width * 0.33
    c.ellipse(
        (cx - muzzle_w, cy + head_height * 0.16, cx + muzzle_w, cy + head_height * 0.52),
        fill=MUZZLE,
    )
    for side in (-1, 1):
        ex = cx + side * radius * 0.36
        ey = cy - radius * 0.05
        c.ellipse((ex - radius * 0.085, ey - radius * 0.11, ex + radius * 0.085, ey + radius * 0.11), fill=EYE)
        c.ellipse(
            (ex - radius * 0.02, ey - radius * 0.07, ex + radius * 0.035, ey - radius * 0.015),
            fill=(255, 255, 255, 230),
        )
    c.ellipse((cx - radius * 0.10, cy + radius * 0.22, cx + radius * 0.10, cy + radius * 0.36), fill=NOSE)
    c.arc((cx - radius * 0.15, cy + radius * 0.28, cx + radius * 0.15, cy + radius * 0.46), 20, 160, fill=NOSE, width=radius * 0.05)
    for side in (-1, 1):
        bx = cx + side * radius * 0.54
        by = cy + radius * 0.24
        c.ellipse((bx - radius * 0.14, by - radius * 0.07, bx + radius * 0.14, by + radius * 0.07), fill=BLUSH)


def build_ear_deco(t):
    c = Canvas((320, 320))
    wiggle = math.sin(2.0 * math.pi * t) * 0.6
    bob = math.sin(2.0 * math.pi * t + 0.8) * 4.0
    for side in (-1, 1):
        ex = 160 + side * 46 + wiggle * side * 6
        ey = 50 - wiggle * 3
        c.ellipse((ex - 26, ey - 26, ex + 26, ey + 26), fill=FUR_SHADE)
        c.ellipse((ex - 15, ey - 15, ex + 15, ey + 15), fill=EAR_INNER)
        c.ellipse((ex - 6, ey - 9, ex + 2, ey - 1), fill=with_alpha(FUR_LIGHT, 150))
    draw_orange(c, 160, 24 + bob, 14, rotation=t * 2.0 * math.pi)
    draw_paw(c, 62, 224 + bob * 0.6, 16, color=PAW)
    draw_paw(c, 258, 206 - bob * 0.6, 12, color=with_alpha(PAW, 180))
    c.composite(sparkle_field((320, 320), t, ((84, 96, 9, 1.0), (244, 118, 12, 1.4), (206, 256, 8, 0.8))))
    c.composite(steam_wisps((320, 320), t, ((160, 70, 26),), alpha=0.18))
    return c.finish()


def build_pool_frame(t):
    c = Canvas((300, 420))
    left, top, right, bottom = 30, 42, 270, 378
    c.rounded_rectangle((left, top, right, bottom), radius=12, outline=WOOD_DARK, width=8)
    c.rounded_rectangle((left, top, right, bottom), radius=12, outline=WOOD, width=5)
    c.rounded_rectangle((left + 2, top + 2, right - 2, bottom - 2), radius=10, outline=WOOD_LIGHT, width=1.5)
    shimmer = 0.5 + 0.5 * math.sin(2.0 * math.pi * t)
    c.composite(
        water_band((300, 420), 340, bottom - 4, t, WATER, amplitude=3.0, wavelength=70.0, alpha=0.35 + 0.16 * shimmer)
    )
    for index, y in enumerate((128, 196, 264)):
        side = -1 if index % 2 == 0 else 1
        x = 22 if side < 0 else 278
        draw_paw(c, x, y, 9, color=with_alpha(PAW, 120))
    bob = math.sin(2.0 * math.pi * t) * 4.0
    draw_orange(c, 22, 34 + bob, 15, rotation=t * 2.0 * math.pi)
    draw_orange(c, 278, 386 - bob, 13, rotation=-t * 2.0 * math.pi)
    draw_lily(c, 278, 30 - bob * 0.5, 17, rotation=t * 2.0 * math.pi)
    draw_lily(c, 22, 388 + bob * 0.5, 15, rotation=-t * 2.0 * math.pi)
    peek = 40 + math.sin(2.0 * math.pi * t + 0.4) * 2.0
    capy = Canvas((300, 420))
    draw_capybara(capy, 150, peek, 22, wiggle=math.sin(2.0 * math.pi * t))
    peek_layer = Image.new("RGBA", (300, 420), (0, 0, 0, 0))
    peek_layer.paste(capy.finish().crop((0, 0, 300, 46)), (0, 0))
    c.composite(peek_layer)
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
    draw_capybara(c, 150, 414 - 6 * envelope, 30, wiggle=math.sin(2.0 * math.pi * t))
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
    draw_capybara(c, 160, 150 + bob, 62, wiggle=math.sin(2.0 * math.pi * t) * 0.8)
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
