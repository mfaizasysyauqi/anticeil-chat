#!/usr/bin/env python3
from __future__ import annotations

import argparse
import math
from pathlib import Path

import numpy as np
from generate_capybara import (
    FRAME_MS,
    OUTPUT_DIR,
    Canvas,
    radial_glow,
    sparkle_field,
    steam_wisps,
    vertical_gradient,
    rounded_mask,
    mix,
    with_alpha,
)
from PIL import Image

SOOT = (26, 22, 28, 255)
CLOAK = (44, 36, 46, 255)
LEATHER = (78, 54, 40, 255)
LEATHER_LIGHT = (120, 86, 62, 255)
BONE = (226, 210, 178, 255)
BONE_SHADE = (188, 168, 132, 255)
IRON = (84, 88, 94, 255)
IRON_LIGHT = (150, 156, 162, 255)
MIASMA = (132, 204, 22, 255)
MIASMA_DEEP = (58, 92, 20, 255)
PLAGUE = (126, 34, 206, 255)
EMBER = (245, 158, 11, 255)
PARCHMENT = (212, 190, 146, 255)
LENS = (14, 22, 16, 255)


def draw_hat(c, cx, cy, r):
    c.ellipse((cx - r * 1.45, cy - r * 0.16, cx + r * 1.45, cy + r * 0.20), fill=(20, 16, 22, 255))
    c.ellipse((cx - r * 1.42, cy - r * 0.20, cx + r * 1.42, cy + r * 0.10), fill=SOOT)
    c.rounded_rectangle(
        (cx - r * 0.58, cy - r * 0.95, cx + r * 0.58, cy + r * 0.06),
        radius=r * 0.22,
        fill=CLOAK,
    )
    c.rounded_rectangle(
        (cx - r * 0.60, cy - r * 0.22, cx + r * 0.60, cy + r * 0.06),
        radius=r * 0.08,
        fill=LEATHER,
    )
    c.rounded_rectangle(
        (cx - r * 0.16, cy - r * 0.20, cx + r * 0.16, cy + r * 0.04),
        radius=r * 0.05,
        fill=EMBER,
    )


def draw_goggles(c, cx, cy, r, glint):
    for side in (-1, 1):
        gx = cx + side * r * 0.42
        c.ellipse((gx - r * 0.31, cy - r * 0.32, gx + r * 0.31, cy + r * 0.12), fill=IRON)
        c.ellipse(
            (gx - r * 0.31, cy - r * 0.32, gx + r * 0.31, cy + r * 0.12),
            outline=IRON_LIGHT,
            width=r * 0.035,
        )
        c.ellipse((gx - r * 0.22, cy - r * 0.25, gx + r * 0.22, cy + r * 0.05), fill=LENS)
        c.ellipse(
            (gx - r * 0.10, cy - r * 0.20, gx + r * 0.05, cy - r * 0.06),
            fill=with_alpha(MIASMA, round(150 + 100 * glint)),
        )


def draw_beak(c, cx, cy, r):
    c.polygon(
        [(cx - r * 0.28, cy), (cx + r * 0.28, cy), (cx, cy + r * 1.18)],
        fill=BONE,
    )
    c.polygon(
        [(cx - r * 0.12, cy + r * 0.12), (cx + r * 0.12, cy + r * 0.12), (cx, cy + r * 1.06)],
        fill=BONE_SHADE,
    )
    for step in range(3):
        y = cy + r * (0.30 + step * 0.26)
        half = r * (0.20 - step * 0.05)
        c.line(((cx - half, y), (cx + half, y)), fill=with_alpha(LEATHER, 160), width=1.4)
    c.ellipse(
        (cx - r * 0.05, cy + r * 0.62, cx + r * 0.05, cy + r * 0.74),
        fill=(92, 74, 54, 255),
    )


def draw_plague_face(c, cx, cy, r, hat=True, glint=0.5):
    if hat:
        draw_hat(c, cx, cy - r * 0.55, r)
    c.ellipse((cx - r * 0.95, cy - r * 0.55, cx + r * 0.95, cy + r * 1.05), fill=LEATHER)
    c.ellipse(
        (cx - r * 0.95, cy - r * 0.55, cx + r * 0.95, cy + r * 1.05),
        outline=LEATHER_LIGHT,
        width=r * 0.04,
    )
    c.rounded_rectangle(
        (cx - r * 0.98, cy - r * 0.22, cx + r * 0.98, cy - r * 0.08),
        radius=r * 0.05,
        fill=(52, 38, 30, 255),
    )
    draw_goggles(c, cx, cy - r * 0.05, r, glint)
    draw_beak(c, cx, cy + r * 0.15, r)


def draw_herb(c, cx, cy, r, rotation=0.0, alpha=255):
    c.line(((cx, cy + r), (cx, cy - r)), fill=with_alpha(MIASMA_DEEP, alpha), width=max(1.0, r * 0.10))
    for index in range(4):
        u = 0.15 + index * 0.22
        y = cy + r * (0.9 - u * 1.8)
        side = -1 if index % 2 == 0 else 1
        angle = rotation + side * 0.9
        lx = cx + math.cos(angle) * r * 0.55
        ly = y + math.sin(angle) * r * 0.30
        c.ellipse(
            (lx - r * 0.44, ly - r * 0.22, lx + r * 0.44, ly + r * 0.22),
            fill=with_alpha(MIASMA, alpha),
        )
        c.ellipse(
            (lx - r * 0.30, ly - r * 0.10, lx + r * 0.14, ly + r * 0.08),
            fill=with_alpha(mix(MIASMA, (255, 255, 255, 255), 0.25), alpha),
        )
        c.line(((cx, y), (lx, ly)), fill=with_alpha(MIASMA_DEEP, alpha), width=max(1.0, r * 0.08))


def draw_feather(c, cx, cy, length, angle, color=CLOAK, alpha=255):
    ux, uy = math.cos(angle), math.sin(angle)
    px, py = -uy, ux
    half = length / 2
    width = length * 0.16
    outline = []
    for step in range(13):
        u = step / 12
        along = -half + length * u
        taper = math.sin(math.pi * u) ** 0.7
        outline.append((cx + ux * along + px * width * taper, cy + uy * along + py * width * taper))
    for step in range(12, -1, -1):
        u = step / 12
        along = -half + length * u
        taper = math.sin(math.pi * u) ** 0.7
        outline.append((cx + ux * along - px * width * taper, cy + uy * along - py * width * taper))
    c.polygon(outline, fill=with_alpha(color, alpha))
    c.line(
        ((cx - ux * half, cy - uy * half), (cx + ux * half, cy + uy * half)),
        fill=with_alpha(IRON_LIGHT, alpha // 2),
        width=1.2,
    )


def miasma_layer(size, t, centers, color=MIASMA, alpha=0.30):
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    for index, (sx, sy, radius) in enumerate(centers):
        drift_x = math.sin(2.0 * math.pi * (t + index * 0.23)) * radius * 0.30
        drift_y = math.cos(2.0 * math.pi * (t * 0.7 + index * 0.31)) * radius * 0.18
        pulse = 0.6 + 0.4 * math.sin(2.0 * math.pi * (t * 1.3 + index * 0.17))
        blob = radial_glow(size, (sx + drift_x, sy + drift_y), radius, color, strength=alpha * pulse, power=1.7)
        layer = Image.alpha_composite(layer, blob)
    return layer


def ember_field(size, t, seeds, color=EMBER, alpha=0.9):
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    for index, (sx, sy, radius, speed) in enumerate(seeds):
        u = (t * speed + index * 0.19) % 1.0
        x = sx + math.sin(2.0 * math.pi * (t + index)) * radius * 2.2
        y = sy - u * radius * 9.0
        flicker = 0.55 + 0.45 * math.sin(2.0 * math.pi * (t * 3 + index))
        layer = Image.alpha_composite(layer, radial_glow(size, (x, y), radius, color, strength=flicker * alpha))
    return layer


def stigma_marks(c, left, top, right, bottom, t):
    for index, y in enumerate(range(top + 40, bottom - 30, 74)):
        x = left if index % 2 == 0 else right
        pulse = 0.45 + 0.55 * (0.5 + 0.5 * math.sin(2.0 * math.pi * (t + index * 0.2)))
        c.line(((x, y), (x, y + 18)), fill=with_alpha(BONE_SHADE, round(120 * pulse)), width=2)
        c.line(((x - 4, y + 9), (x + 4, y + 9)), fill=with_alpha(BONE_SHADE, round(120 * pulse)), width=1.5)


def build_mask_deco(t):
    c = Canvas((320, 320))
    wiggle = math.sin(2.0 * math.pi * t)
    glint = 0.5 + 0.5 * math.sin(2.0 * math.pi * (t * 2 + 0.2))
    draw_hat(c, 160, 62 - wiggle * 2, 34)
    c.rounded_rectangle(
        (55, 132 - wiggle * 2, 265, 150 - wiggle * 2),
        radius=6,
        fill=(52, 38, 30, 255),
    )
    draw_goggles(c, 160, 136 - wiggle * 2, 58, glint)
    draw_beak(c, 160, 158 - wiggle * 2, 58)
    c.composite(miasma_layer((320, 320), t, ((160, 250, 52), (70, 130, 34), (250, 150, 30)), alpha=0.22))
    c.composite(sparkle_field((320, 320), t, ((80, 200, 8, 1.0), (246, 118, 10, 1.3), (206, 236, 7, 0.8))))
    return c.finish()


def build_ward_frame(t):
    c = Canvas((300, 420))
    rail = 8
    left, top, right, bottom = 25 - rail, 35 - rail, 275 + rail, 385 + rail
    c.rounded_rectangle((left, top, right, bottom), radius=20, outline=(20, 16, 22, 255), width=rail)
    c.rounded_rectangle((left, top, right, bottom), radius=20, outline=LEATHER, width=5)
    c.rounded_rectangle(
        (left + 3, top + 3, right - 3, bottom - 3), radius=17, outline=LEATHER_LIGHT, width=1.5
    )
    stigma_marks(c, left + 1, top, right - 1, bottom, t)
    bob = math.sin(2.0 * math.pi * t) * 3.0
    draw_plague_face(c, 150, 16 + bob * 0.4, 20, hat=True, glint=0.5 + 0.5 * math.sin(2.0 * math.pi * t))
    draw_herb(c, 16, 40 + bob, 20, rotation=0.5)
    draw_herb(c, 284, 50 - bob, 17, rotation=-0.6)
    draw_herb(c, 18, 380 - bob, 17, rotation=0.3)
    draw_feather(c, 284, 372 + bob, 34, -1.1)
    draw_feather(c, 12, 210 - bob, 30, 1.2)
    draw_feather(c, 288, 210 + bob, 28, -1.2)
    c.composite(miasma_layer((300, 420), t, ((150, 390, 80), (30, 260, 46), (270, 300, 46)), alpha=0.26))
    c.composite(ember_field((300, 420), t, ((60, 380, 5, 0.6), (240, 360, 4, 0.8), (150, 410, 6, 0.5))))
    c.composite(steam_wisps((300, 420), t, ((110, 70, 24), (190, 64, 22)), color=with_alpha(MIASMA, 255), alpha=0.16))
    return c.finish()


def build_miasma_plate(t):
    c = Canvas((480, 96))
    band = np.array(vertical_gradient((480, 96), (36, 30, 40), (18, 14, 20)), dtype=np.float32)
    band[..., 3] *= np.linspace(0.0, 0.78, 96, dtype=np.float32)[:, None]
    c.composite(Image.fromarray(band.clip(0, 255).astype(np.uint8), "RGBA"))
    c.line(((0, 70), (480, 70)), fill=with_alpha(LEATHER, 120), width=2)
    bob = math.sin(2.0 * math.pi * t) * 3.0
    draw_herb(c, 34, 74 + bob * 0.5, 24, rotation=0.4)
    draw_herb(c, 74, 82 - bob * 0.5, 17, rotation=-0.5, alpha=200)
    draw_plague_face(c, 396, 52 + bob, 28, hat=True, glint=0.5 + 0.5 * math.sin(2.0 * math.pi * t))
    c.composite(miasma_layer((480, 96), t, ((404, 84, 44), (120, 90, 60), (260, 88, 56)), alpha=0.20))
    c.composite(ember_field((480, 96), t, ((150, 80, 4, 0.7), (330, 70, 4, 0.5), (440, 90, 5, 0.6))))
    c.composite(sparkle_field((480, 96), t, ((120, 26, 6, 1.1), (300, 16, 5, 0.9), (452, 60, 6, 1.0))))
    return c.finish()


def build_miasma_effect(t):
    c = Canvas((300, 420))
    envelope = math.sin(math.pi * t) ** 0.75
    if envelope <= 0.0:
        return c.finish()
    c.composite(
        miasma_layer(
            (300, 420),
            t,
            ((150, 360, 110), (60, 260, 60), (240, 280, 64), (150, 170, 50)),
            color=MIASMA,
            alpha=0.42,
        ),
        strength=envelope,
    )
    c.composite(
        miasma_layer((300, 420), t + 0.4, ((90, 330, 70), (220, 350, 74)), color=PLAGUE, alpha=0.30),
        strength=envelope,
    )
    for index in range(7):
        seed = (index * 37) % 100 / 100
        u = (t * 1.2 + seed) % 1.0
        hx = 40 + ((index * 67) % 220) + math.sin(u * 2.0 * math.pi + index) * 12
        hy = 380 - u * 260
        draw_herb(
            c,
            hx,
            hy,
            8 + (index % 3) * 2,
            rotation=u * 2.0 * math.pi,
            alpha=round(200 * envelope),
        )
    face_y = 340 - 20 * envelope
    draw_goggles(c, 150, face_y, 32, 0.5 + 0.5 * math.sin(2.0 * math.pi * t))
    draw_beak(c, 150, face_y + 12, 32)
    c.composite(ember_field((300, 420), t, ((70, 390, 5, 0.7), (230, 380, 4, 0.6), (160, 400, 6, 0.5))), strength=envelope)
    c.composite(sparkle_field((300, 420), t, ((60, 300, 9, 1.2), (240, 260, 10, 0.9), (150, 120, 8, 1.4))), strength=envelope)
    result = c.finish()
    if envelope < 1.0:
        arr = np.array(result, dtype=np.float32)
        arr[..., 3] *= envelope
        result = Image.fromarray(arr.clip(0, 255).astype(np.uint8), "RGBA")
    return result


def build_plague_bundle(t):
    size = (320, 320)
    c = Canvas(size)
    background = vertical_gradient(size, (58, 46, 62), (16, 20, 14))
    rounded = Image.new("RGBA", size, (0, 0, 0, 0))
    rounded.paste(background, (0, 0), rounded_mask(size, 44))
    c.composite(rounded)
    c.composite(miasma_layer(size, t, ((100, 250, 70), (230, 240, 60)), alpha=0.35))
    bob = math.sin(2.0 * math.pi * t) * 4.0
    draw_herb(c, 44, 250 + bob * 0.4, 22, rotation=0.5)
    draw_herb(c, 278, 268 - bob * 0.4, 18, rotation=-0.6)
    draw_plague_face(c, 160, 130 + bob, 64, hat=True, glint=0.5 + 0.5 * math.sin(2.0 * math.pi * t))
    c.composite(ember_field(size, t, ((70, 300, 5, 0.7), (250, 290, 5, 0.5), (160, 310, 6, 0.6))))
    c.composite(sparkle_field(size, t, ((60, 90, 10, 1.1), (262, 100, 11, 0.8), (236, 210, 8, 1.3))))
    return c.finish()


ASSETS = {
    "plague_mask_deco": {"size": (320, 320), "builder": build_mask_deco, "effect": False},
    "plague_ward_frame": {"size": (300, 420), "builder": build_ward_frame, "effect": False},
    "plague_miasma_plate": {"size": (480, 96), "builder": build_miasma_plate, "effect": False, "frames": 24},
    "plague_miasma_fx": {"size": (300, 420), "builder": build_miasma_effect, "effect": True, "frames": 48},
    "plague_doctor_bundle": {"size": (320, 320), "builder": build_plague_bundle, "effect": False, "frames": 32},
}


def render_frames(spec):
    builder = spec["builder"]
    effect = spec["effect"]
    count = spec.get("frames", 64)
    frames = []
    for index in range(count):
        t = index / (count - 1) if effect else index / count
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
    parser = argparse.ArgumentParser(description="Generate the Plague Doctor shop cosmetics with Pillow and NumPy.")
    parser.add_argument("assets", nargs="*", default=sorted(ASSETS.keys()))
    args = parser.parse_args()
    for asset_id in args.assets:
        if asset_id not in ASSETS:
            raise SystemExit(f"Unknown asset: {asset_id}")
        print(save_asset(asset_id, ASSETS[asset_id]))


if __name__ == "__main__":
    main()
