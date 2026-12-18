#!/usr/bin/env python3
from __future__ import annotations

import argparse
import math

import numpy as np
from generate_capybara import (
    FRAME_MS,
    OUTPUT_DIR,
    Canvas,
    radial_glow,
    sparkle_field,
    with_alpha,
    mix,
)
from PIL import Image

PETAL = (251, 207, 232, 255)
PETAL_LIGHT = (252, 231, 243, 255)
PETAL_DEEP = (244, 114, 182, 255)
CYAN = (34, 211, 238, 255)
CYAN_DEEP = (8, 145, 178, 255)
SOUL_DARK = (8, 47, 73, 255)
BONE = (226, 232, 240, 255)
BONE_SHADE = (148, 163, 184, 255)
SUN = (251, 191, 36, 255)
SUN_CORE = (254, 240, 138, 255)
CORAL = (251, 113, 133, 255)
AQUA = (34, 211, 238, 255)


def petal_art(size_px, color=PETAL):
    span = int(size_px * 2.4) + 4
    ec = Canvas((span, span))
    cx = cy = span / 2
    ec.ellipse(
        (cx - size_px * 0.5, cy - size_px * 0.75, cx + size_px * 0.5, cy + size_px * 0.55),
        fill=color,
    )
    ec.ellipse(
        (cx - size_px * 0.22, cy - size_px * 0.05, cx + size_px * 0.22, cy + size_px * 0.5),
        fill=mix(color, PETAL_LIGHT, 0.55),
    )
    ec.polygon(
        [
            (cx - size_px * 0.16, cy - size_px * 0.85),
            (cx + size_px * 0.16, cy - size_px * 0.85),
            (cx, cy - size_px * 0.3),
        ],
        fill=(0, 0, 0, 0),
    )
    return ec.finish()


def draw_star(c, cx, cy, r, color, alpha=255):
    c.polygon(
        [
            (cx, cy - r),
            (cx + r * 0.22, cy - r * 0.22),
            (cx + r, cy),
            (cx + r * 0.22, cy + r * 0.22),
            (cx, cy + r),
            (cx - r * 0.22, cy + r * 0.22),
            (cx - r, cy),
            (cx - r * 0.22, cy - r * 0.22),
        ],
        fill=with_alpha(color, alpha),
    )


def draw_butterfly(c, cx, cy, r, flap, color=PETAL_DEEP, alpha=255):
    flap = max(0.25, flap)
    for side in (-1, 1):
        wx = cx + side * r * 0.5 * flap
        c.ellipse(
            (wx - r * 0.55 * flap, cy - r * 0.8, wx + r * 0.55 * flap, cy - r * 0.05),
            fill=with_alpha(color, alpha),
        )
        c.ellipse(
            (wx - r * 0.42 * flap, cy, wx + r * 0.42 * flap, cy + r * 0.55),
            fill=with_alpha(mix(color, (255, 255, 255, 255), 0.35), alpha),
        )
    c.rounded_rectangle(
        (cx - r * 0.07, cy - r * 0.5, cx + r * 0.07, cy + r * 0.55),
        radius=r * 0.07,
        fill=with_alpha((62, 42, 58, 255), alpha),
    )
    for side in (-1, 1):
        c.line(
            ((cx, cy - r * 0.45), (cx + side * r * 0.3, cy - r * 1.0)),
            fill=with_alpha((62, 42, 58, 255), alpha),
            width=max(1.0, r * 0.05),
        )
        c.ellipse(
            (cx + side * r * 0.3 - r * 0.06, cy - r * 1.06, cx + side * r * 0.3 + r * 0.06, cy - r * 0.94),
            fill=with_alpha(color, alpha),
        )


def butterfly_art(r, flap, color):
    span = int(r * 2.8) + 6
    bc = Canvas((span, span))
    draw_butterfly(bc, span / 2, span / 2, r, flap, color=color)
    return bc.finish()


def petal_butterfly_position(u):
    x = 150 + 58 * math.sin(2.0 * math.pi * u) + (u - 0.5) * 70
    y = 392 - u * 330
    return x, y


def paste_tinted(base, art, position, opacity=1.0):
    if opacity <= 0.0:
        return
    if opacity < 1.0:
        arr = np.array(art, dtype=np.float32)
        arr[..., 3] *= opacity
        art = Image.fromarray(arr.clip(0, 255).astype(np.uint8), "RGBA")
    base.paste(art, (round(position[0]), round(position[1])), art)


def build_petal_effect(t):
    size = (300, 420)
    c = Canvas(size)
    envelope = math.sin(math.pi * t) ** 0.75
    if envelope <= 0.0:
        return c.finish()

    c.composite(radial_glow(size, (80, 340), 120, PETAL_DEEP, strength=0.18 * envelope, power=1.8))
    c.composite(radial_glow(size, (230, 90), 100, PETAL, strength=0.22 * envelope, power=1.8))

    for index in range(16):
        seed = (index * 37) % 100 / 100
        u = (t * 0.9 + seed) % 1.0
        sway = math.sin(u * 2.0 * math.pi + index * 1.7)
        px = 10 + ((index * 67) % 250) + sway * 30 + u * 40
        py = 405 - u * 370
        size_px = 8 + (index % 4) * 4
        angle = u * 300 + index * 47
        color = (PETAL_DEEP, PETAL, PETAL_LIGHT)[index % 3]
        art = petal_art(size_px, color).rotate(angle, expand=True, resample=Image.BICUBIC)
        layer = Image.new("RGBA", size, (0, 0, 0, 0))
        fade = math.sin(math.pi * u) * envelope
        paste_tinted(layer, art, (px, py), fade)
        c.composite(layer)

    bx, by = petal_butterfly_position(t)
    ahead_x, ahead_y = petal_butterfly_position(min(1.0, t + 0.01))
    behind_x, behind_y = petal_butterfly_position(max(0.0, t - 0.01))
    heading = math.degrees(math.atan2(ahead_y - behind_y, ahead_x - behind_x))
    flap = abs(math.sin(2.0 * math.pi * t * 4.0))
    art = butterfly_art(15, flap, PETAL_DEEP).rotate(-heading - 90, expand=True, resample=Image.BICUBIC)
    butterfly_layer = Image.new("RGBA", size, (0, 0, 0, 0))
    paste_tinted(butterfly_layer, art, (bx - art.width / 2, by - art.height / 2), envelope)
    c.composite(butterfly_layer)

    for index, (sx, sy, sr) in enumerate(((52, 300, 11), (238, 246, 9), (150, 120, 10), (206, 340, 7), (96, 150, 8))):
        twinkle = 0.5 + 0.5 * math.sin(2.0 * math.pi * (t * 1.4 + index * 0.29))
        draw_star(c, sx, sy, sr * (0.7 + 0.3 * twinkle), (255, 251, 235, 255), round(255 * twinkle * envelope))

    c.composite(sparkle_field(size, t, ((70, 300, 9, 1.1), (240, 250, 8, 0.8), (160, 140, 7, 1.3))), strength=envelope)

    result = c.finish()
    if envelope < 1.0:
        arr = np.array(result, dtype=np.float32)
        arr[..., 3] *= envelope
        result = Image.fromarray(arr.clip(0, 255).astype(np.uint8), "RGBA")
    return result


def draw_wisp(c, cx, cy, r, t, alpha=1.0):
    flicker = 0.82 + 0.18 * math.sin(2.0 * math.pi * (t * 4.0 + r))
    ink = alpha * flicker

    cloak = [(cx - r * 0.5, cy + r * 0.1)]
    for step in range(8):
        x = cx - r * 0.5 + step * (r / 7.0)
        y = cy + r * (0.85 + (0.4 if step % 2 else 0.0)) + math.sin(2.0 * math.pi * (t + step * 0.13)) * r * 0.14
        cloak.append((x, y))
    cloak.append((cx + r * 0.5, cy + r * 0.1))
    c.polygon(cloak, fill=with_alpha(CYAN, round(150 * ink)))

    for index in range(3):
        x0 = cx + (index - 1) * r * 0.34
        tendril = [(x0, cy + r * 0.4)]
        for step in range(1, 5):
            tendril.append(
                (
                    x0 + math.sin(2.0 * math.pi * (t + step * 0.18 + index * 0.3) * 0.8) * r * 0.22,
                    cy + r * (0.4 + step * 0.38),
                )
            )
        c.line(tendril, fill=with_alpha(CYAN, round(110 * ink)), width=max(1.4, r * 0.05))

    cranium = [
        (cx - r * 0.54, cy - r * 0.10),
        (cx - r * 0.60, cy - r * 0.55),
        (cx - r * 0.36, cy - r * 0.92),
        (cx, cy - r * 1.02),
        (cx + r * 0.36, cy - r * 0.92),
        (cx + r * 0.60, cy - r * 0.55),
        (cx + r * 0.54, cy - r * 0.10),
        (cx + r * 0.38, cy + r * 0.22),
        (cx - r * 0.38, cy + r * 0.22),
    ]
    c.polygon(cranium, fill=with_alpha(BONE, round(255 * ink)))

    for side in (-1, 1):
        ex = cx + side * r * 0.27
        c.ellipse(
            (ex - r * 0.19, cy - r * 0.56, ex + r * 0.19, cy - r * 0.12),
            fill=with_alpha(SOUL_DARK, round(255 * ink)),
        )
        c.ellipse(
            (ex - r * 0.06, cy - r * 0.38, ex + r * 0.06, cy - r * 0.24),
            fill=with_alpha(CYAN, round(235 * ink)),
        )

    c.polygon(
        [
            (cx - r * 0.10, cy + r * 0.0),
            (cx + r * 0.10, cy + r * 0.0),
            (cx, cy + r * 0.18),
        ],
        fill=with_alpha(SOUL_DARK, round(255 * ink)),
    )

    c.rounded_rectangle(
        (cx - r * 0.30, cy + r * 0.14, cx + r * 0.30, cy + r * 0.32),
        radius=r * 0.06,
        fill=with_alpha(BONE_SHADE, round(255 * ink)),
    )

    for step in range(5):
        tx = cx - r * 0.24 + step * r * 0.12
        c.line(
            ((tx, cy + r * 0.14), (tx, cy + r * 0.32)),
            fill=with_alpha(SOUL_DARK, round(210 * ink)),
            width=max(1.0, r * 0.022),
        )


def build_soul_effect(t):
    size = (300, 420)
    c = Canvas(size)
    envelope = math.sin(math.pi * t) ** 0.75
    if envelope <= 0.0:
        return c.finish()

    cx = 150 + math.sin(2.0 * math.pi * (t * 0.8 + 0.1)) * 22
    cy = 330 - t * 150
    r = 42 + 4 * math.sin(2.0 * math.pi * t)

    c.composite(radial_glow(size, (cx, cy), 140, CYAN_DEEP, strength=0.32 * envelope, power=1.8))
    draw_wisp(c, cx - 62 - 6 * math.sin(2.0 * math.pi * t), cy + 70, r * 0.42, t + 0.3, alpha=envelope * 0.35)
    draw_wisp(c, cx + 58, cy - 48, r * 0.32, t + 0.6, alpha=envelope * 0.28)
    draw_wisp(c, cx, cy, r, t, alpha=envelope)

    for index, (sx, sy, sr) in enumerate(((58, 300, 8), (246, 260, 7), (150, 110, 8), (210, 350, 6), (90, 190, 6))):
        twinkle = 0.5 + 0.5 * math.sin(2.0 * math.pi * (t * 1.6 + index * 0.31))
        draw_star(c, sx, sy, sr * (0.7 + 0.3 * twinkle), (224, 251, 255, 255), round(220 * twinkle * envelope))

    for index in range(10):
        seed = (index * 41) % 100 / 100
        u = (t * 1.2 + seed) % 1.0
        sx = cx + math.sin(u * 2.0 * math.pi + index) * 70
        sy = cy + 40 - u * 220
        c.ellipse(
            (sx - 2.4, sy - 2.4, sx + 2.4, sy + 2.4),
            fill=with_alpha(CYAN, round(200 * envelope * (1.0 - u))),
        )

    c.composite(sparkle_field(size, t, ((60, 330, 9, 1.2), (245, 300, 8, 0.9), (150, 120, 7, 1.4))), strength=envelope)

    result = c.finish()
    if envelope < 1.0:
        arr = np.array(result, dtype=np.float32)
        arr[..., 3] *= envelope
        result = Image.fromarray(arr.clip(0, 255).astype(np.uint8), "RGBA")
    return result


def draw_burst(c, cx, cy, t, alpha=255, count=18):
    for index in range(count):
        angle = math.radians(6 + index * (168 / (count - 1)))
        pulse = 0.6 + 0.4 * math.sin(2.0 * math.pi * (t * 1.8 + index * 0.09))
        length = 120 + 230 * pulse
        start_x = cx + math.cos(angle) * 8
        start_y = cy + math.sin(angle) * 8
        end_x = cx + math.cos(angle) * length
        end_y = cy + math.sin(angle) * length
        c.line(
            ((start_x, start_y), (end_x, end_y)),
            fill=with_alpha(SUN, round(alpha * (0.22 + 0.38 * pulse))),
            width=max(1.2, 4.0 * pulse),
        )


def droplet_art(size_px, color=AQUA):
    span = int(size_px * 2.4) + 4
    dc = Canvas((span, span))
    cx = cy = span / 2
    dc.ellipse(
        (cx - size_px * 0.45, cy - size_px * 0.2, cx + size_px * 0.45, cy + size_px * 0.6),
        fill=color,
    )
    dc.polygon(
        [
            (cx - size_px * 0.45, cy + size_px * 0.05),
            (cx + size_px * 0.45, cy + size_px * 0.05),
            (cx, cy - size_px * 0.75),
        ],
        fill=color,
    )
    dc.ellipse(
        (cx - size_px * 0.16, cy + size_px * 0.1, cx + size_px * 0.02, cy + size_px * 0.32),
        fill=with_alpha((255, 255, 255, 255), 190),
    )
    return dc.finish()


def build_sunburst_effect(t):
    size = (300, 420)
    c = Canvas(size)
    envelope = math.sin(math.pi * t) ** 0.75
    if envelope <= 0.0:
        return c.finish()

    origin_x, origin_y = 150, 16
    c.composite(radial_glow(size, (origin_x, origin_y), 150, SUN, strength=0.28 * envelope, power=1.7))
    draw_burst(c, origin_x, origin_y, t, alpha=round(255 * envelope))

    for index in range(12):
        seed = (index * 43) % 100 / 100
        u = (t * 1.1 + seed) % 1.0
        px = origin_x + (seed - 0.5) * 240 + math.sin(u * 2.0 * math.pi + index) * 16
        py = origin_y + u * 400
        fade = math.sin(math.pi * u) * envelope
        art = droplet_art(6 + (index % 3) * 2, color=AQUA if index % 2 else CORAL)
        rotated = art.rotate(-40, expand=True, resample=Image.BICUBIC)
        layer = Image.new("RGBA", size, (0, 0, 0, 0))
        paste_tinted(layer, rotated, (px, py), fade)
        c.composite(layer)

    for index in range(6):
        seed = (index * 29) % 100 / 100
        u = (t * 0.9 + seed) % 1.0
        px = origin_x + (seed - 0.5) * 260 + math.sin(u * 2.0 * math.pi + index) * 18
        py = origin_y + u * 360
        petal = petal_art(6 + (index % 2) * 3, CORAL).rotate(u * 240 + index * 30, expand=True, resample=Image.BICUBIC)
        layer = Image.new("RGBA", size, (0, 0, 0, 0))
        paste_tinted(layer, petal, (px, py), math.sin(math.pi * u) * envelope)
        c.composite(layer)

    c.composite(sparkle_field(size, t, ((70, 300, 9, 1.1), (230, 190, 8, 0.9), (160, 120, 7, 1.3))), strength=envelope)

    result = c.finish()
    if envelope < 1.0:
        arr = np.array(result, dtype=np.float32)
        arr[..., 3] *= envelope
        result = Image.fromarray(arr.clip(0, 255).astype(np.uint8), "RGBA")
    return result


ASSETS = {
    "spring_petal_fx": {"size": (300, 420), "builder": build_petal_effect, "effect": True, "frames": 48},
    "skeleton_soul_fx": {"size": (300, 420), "builder": build_soul_effect, "effect": True, "frames": 48},
    "summer_sunburst_fx": {"size": (300, 420), "builder": build_sunburst_effect, "effect": True, "frames": 48},
}


def render_frames(spec):
    builder = spec["builder"]
    count = spec.get("frames", 48)
    return [builder(index / (count - 1)) for index in range(count)]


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
    parser = argparse.ArgumentParser(description="Generate the Petal Breeze and Soul Wisp effects with Pillow and NumPy.")
    parser.add_argument("assets", nargs="*", default=sorted(ASSETS.keys()))
    args = parser.parse_args()
    for asset_id in args.assets:
        if asset_id not in ASSETS:
            raise SystemExit(f"Unknown asset: {asset_id}")
        print(save_asset(asset_id, ASSETS[asset_id]))


if __name__ == "__main__":
    main()
