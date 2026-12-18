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

AVATAR_CX = 160
AVATAR_CY = 160
AVATAR_R = 120

CAT_FUR = (244, 226, 204, 255)
CAT_SHADE = (214, 188, 160, 255)
CAT_INNER = (246, 178, 186, 255)
CAT_DARK = (70, 52, 48, 255)
GOLD = (226, 178, 74, 255)
GOLD_LIGHT = (250, 222, 150, 255)
GLASS = (125, 211, 252, 255)
FOX_WHITE = (248, 244, 238, 255)
FOX_RED = (200, 52, 60, 255)
FOX_DARK = (48, 28, 30, 255)
ICE = (186, 230, 253, 255)
ICE_LIGHT = (240, 249, 255, 255)
ICE_DEEP = (56, 189, 248, 255)


def draw_zzz(c, cx, cy, size, alpha=255):
    c.line(
        (
            (cx - size, cy - size),
            (cx + size, cy - size),
            (cx - size, cy + size),
            (cx + size, cy + size),
        ),
        fill=with_alpha((255, 255, 255), alpha),
        width=max(1.2, size * 0.28),
    )


def draw_cat_ear(c, cx, cy, w, h, inner_scale, wiggle):
    tip_x = cx + wiggle * w * 0.18
    c.pieslice((cx - w, cy - h * 0.15, cx + w, cy + h * 0.95), 180, 360, fill=CAT_FUR)
    c.polygon(
        [(cx - w, cy + h * 0.40), (tip_x, cy - h), (cx + w, cy + h * 0.40)],
        fill=CAT_FUR,
    )
    c.polygon(
        [
            (cx - w * inner_scale, cy + h * 0.30),
            (tip_x, cy - h * inner_scale * 1.15),
            (cx + w * inner_scale, cy + h * 0.30),
        ],
        fill=CAT_INNER,
    )


def thick_curve(c, points, width, color):
    for x, y in points:
        c.ellipse((x - width / 2, y - width / 2, x + width / 2, y + width / 2), fill=color)


def build_sleepy_kitty(t):
    c = Canvas((320, 320))
    wiggle = math.sin(2.0 * math.pi * t)
    draw_cat_ear(c, 112, 54, 42, 48, 0.55, wiggle)
    draw_cat_ear(c, 208, 54, 42, 48, 0.55, -wiggle)
    spiral = []
    for step in range(30):
        u = step / 29
        angle = -0.9 + u * 3.4 + wiggle * 0.12
        radius = 40 - u * 26
        spiral.append((268 + radius * math.cos(angle), 236 + radius * math.sin(angle)))
    for step, point in enumerate(spiral):
        u = step / (len(spiral) - 1)
        width = 16 - u * 7
        color = CAT_SHADE if step < len(spiral) - 4 else CAT_INNER
        c.ellipse(
            (point[0] - width / 2, point[1] - width / 2, point[0] + width / 2, point[1] + width / 2),
            fill=color,
        )
    tip = spiral[-1]
    c.ellipse((tip[0] - 5, tip[1] - 5, tip[0] + 5, tip[1] + 5), fill=CAT_INNER)
    for index in range(3):
        u = (t + index / 3.0) % 1.0
        draw_zzz(
            c,
            236 + u * 26,
            118 - u * 62,
            4 + index * 2,
            alpha=round(220 * math.sin(math.pi * u)),
        )
    c.composite(sparkle_field((320, 320), t, ((92, 96, 8, 1.0), (232, 84, 7, 1.3), (178, 262, 6, 0.8))))
    return c.finish()


def build_astral_loupe(t):
    c = Canvas((320, 320))
    twinkle = 0.5 + 0.5 * math.sin(2.0 * math.pi * t)
    c.arc((44, 44, 276, 276), 210, 330, fill=with_alpha(GOLD, 150), width=3)
    for index in range(9):
        angle = math.radians(215 + index * 13.5)
        x = AVATAR_CX + math.cos(angle) * 116
        y = AVATAR_CY + math.sin(angle) * 116
        c.line(((x, y), (x + math.cos(angle) * 7, y + math.sin(angle) * 7)), fill=with_alpha(GOLD, 170), width=2)
    ring_x, ring_y, ring_r = 244, 124, 44
    c.ellipse(
        (ring_x - ring_r, ring_y - ring_r, ring_x + ring_r, ring_y + ring_r),
        fill=with_alpha(GLASS, 55),
    )
    c.ellipse(
        (ring_x - ring_r, ring_y - ring_r, ring_x + ring_r, ring_y + ring_r),
        outline=GOLD,
        width=7,
    )
    c.ellipse(
        (ring_x - ring_r + 4, ring_y - ring_r + 4, ring_x + ring_r - 4, ring_y + ring_r - 4),
        outline=GOLD_LIGHT,
        width=2,
    )
    c.polygon(
        [
            (ring_x, ring_y - 26 - twinkle * 6),
            (ring_x + 5, ring_y - 5),
            (ring_x + 26 + twinkle * 6, ring_y),
            (ring_x + 5, ring_y + 5),
            (ring_x, ring_y + 26 + twinkle * 6),
            (ring_x - 5, ring_y + 5),
            (ring_x - 26 - twinkle * 6, ring_y),
            (ring_x - 5, ring_y - 5),
        ],
        fill=with_alpha((255, 250, 220, 255), round(200 + 55 * twinkle)),
    )
    chain_x, chain_y = ring_x - 6, ring_y + ring_r + 2
    for index in range(7):
        u = index / 6
        lx = chain_x + math.sin(u * math.pi * 1.2 + t * 2.0 * math.pi) * 10 + u * 26
        ly = chain_y + u * 84
        c.ellipse(
            (lx - 6, ly - 6, lx + 6, ly + 6),
            outline=with_alpha(GOLD, 220),
            width=2.5,
        )
    c.composite(radial_glow((320, 320), (ring_x, ring_y), 70, GOLD, strength=0.30 * twinkle, power=1.8))
    c.composite(sparkle_field((320, 320), t, ((84, 84, 8, 1.1), (206, 216, 9, 0.9), (128, 246, 6, 1.2))))
    return c.finish()


def draw_fox_ear(c, cx, cy, w, h, side, wiggle):
    tip_x = cx + side * w * 0.25 + wiggle * 4
    c.polygon(
        [(cx - w, cy + h * 0.45), (tip_x, cy - h), (cx + w, cy + h * 0.45)],
        fill=FOX_WHITE,
    )
    c.polygon(
        [
            (cx - w * 0.62, cy + h * 0.32),
            (tip_x, cy - h * 0.62),
            (cx + w * 0.62, cy + h * 0.32),
        ],
        fill=FOX_RED,
    )


def build_kitsune_mask(t):
    c = Canvas((320, 320))
    wiggle = math.sin(2.0 * math.pi * t)
    draw_fox_ear(c, 128, 52, 22, 34, -1, wiggle * 0.6)
    draw_fox_ear(c, 192, 52, 22, 34, 1, -wiggle * 0.6)
    c.ellipse((110, 58, 210, 138), fill=FOX_WHITE)
    c.arc((110, 58, 210, 138), 0, 180, fill=with_alpha(FOX_RED, 200), width=3)
    for side in (-1, 1):
        ex = 160 + side * 30
        c.polygon(
            [(ex - 16, 96), (ex + 16, 88), (ex + 8, 106), (ex - 14, 108)],
            fill=with_alpha(FOX_RED, 180),
        )
        c.polygon(
            [(ex - 12, 100), (ex + 12, 94), (ex + 5, 104), (ex - 9, 106)],
            fill=FOX_DARK,
        )
        c.ellipse((ex - 2, 98, ex + 4, 103), fill=with_alpha(ICE_LIGHT, 230))
        c.line(
            ((ex + side * 10, 112), (ex + side * 28, 110)),
            fill=with_alpha(FOX_DARK, 150),
            width=1.5,
        )
    c.polygon([(153, 118), (167, 118), (160, 129)], fill=FOX_RED)
    c.ellipse((154, 132, 166, 142), fill=GOLD)
    c.composite(radial_glow((320, 320), (160, 100), 90, FOX_RED, strength=0.14 + 0.06 * wiggle, power=1.9))
    c.composite(sparkle_field((320, 320), t, ((84, 110, 8, 1.2), (240, 128, 9, 0.9), (196, 266, 6, 1.0))))
    return c.finish()


def draw_ice_spike(c, cx, base_y, w, h, lean, alpha=255):
    c.polygon(
        [
            (cx - w, base_y),
            (cx + lean, base_y - h),
            (cx + w, base_y),
        ],
        fill=with_alpha(ICE, alpha),
    )
    c.polygon(
        [
            (cx - w * 0.3, base_y),
            (cx + lean, base_y - h * 0.92),
            (cx + w * 0.25, base_y),
        ],
        fill=with_alpha(ICE_LIGHT, round(alpha * 0.85)),
    )


def draw_snowflake(c, cx, cy, r, color, alpha=255, rotation=0.0):
    for arm in range(6):
        angle = rotation + arm * math.pi / 3
        x = cx + math.cos(angle) * r
        y = cy + math.sin(angle) * r
        c.line(((cx, cy), (x, y)), fill=with_alpha(color, alpha), width=max(1.0, r * 0.12))
        for branch in (0.55, 0.8):
            bx = cx + math.cos(angle) * r * branch
            by = cy + math.sin(angle) * r * branch
            for spread in (-0.55, 0.55):
                c.line(
                    (
                        (bx, by),
                        (
                            bx + math.cos(angle + spread) * r * 0.24,
                            by + math.sin(angle + spread) * r * 0.24,
                        ),
                    ),
                    fill=with_alpha(color, alpha),
                    width=max(1.0, r * 0.08),
                )


def build_frost_tiara(t):
    c = Canvas((320, 320))
    shimmer = 0.5 + 0.5 * math.sin(2.0 * math.pi * t * 2)
    c.arc((58, 54, 262, 258), 205, 335, fill=with_alpha(ICE, 170), width=5)
    c.arc((58, 54, 262, 258), 205, 335, fill=with_alpha(ICE_LIGHT, 200), width=1.5)
    draw_ice_spike(c, 132, 98, 10, 30, -2)
    draw_ice_spike(c, 188, 98, 10, 30, 2)
    draw_ice_spike(c, 160, 100, 14, 46, 0)
    draw_snowflake(c, 160, 40, 16, ICE_LIGHT, alpha=round(200 + 55 * shimmer), rotation=t * math.pi / 3)
    draw_snowflake(c, 106, 84, 7, ICE, alpha=round(160 + 60 * shimmer), rotation=-t * math.pi / 2)
    draw_snowflake(c, 214, 84, 7, ICE, alpha=round(160 + 60 * shimmer), rotation=t * math.pi / 2)
    for index in range(6):
        u = (t + index / 6.0) % 1.0
        sx = 160 + math.sin(index * 2.4 + t * 2.0 * math.pi) * 88
        sy = 70 + u * 100
        c.polygon(
            [(sx, sy - 3), (sx + 3, sy), (sx, sy + 3), (sx - 3, sy)],
            fill=with_alpha(ICE_LIGHT, round(180 * math.sin(math.pi * u))),
        )
    c.composite(radial_glow((320, 320), (160, 46), 50, ICE_DEEP, strength=0.30 * shimmer, power=1.8))
    c.composite(sparkle_field((320, 320), t, ((90, 80, 8, 1.1), (232, 96, 7, 0.9), (160, 40, 9, 1.3), (204, 240, 6, 0.8))))
    return c.finish()


JADE = (52, 168, 120, 255)
JADE_LIGHT = (134, 239, 172, 255)
JADE_DARK = (16, 104, 78, 255)
POT = (163, 219, 184, 255)
POT_LIGHT = (214, 250, 232, 255)
TRUNK = (96, 66, 52, 255)
LILY = (74, 222, 128, 255)
LILY_DARK = (22, 163, 74, 255)
SPROUT = (163, 245, 187, 255)
POND = (34, 211, 238, 255)


def draw_foliage(c, cx, cy, r, sway):
    c.ellipse((cx - r * 1.1 + sway, cy - r * 0.7, cx + r * 0.5 + sway, cy + r * 0.7), fill=JADE)
    c.ellipse((cx - r * 0.2 + sway, cy - r * 0.95, cx + r * 1.2 + sway, cy + r * 0.45), fill=JADE)
    c.ellipse((cx - r * 0.4 + sway, cy - r * 0.2, cx + r * 0.9 + sway, cy + r * 0.9), fill=JADE)
    c.ellipse((cx - r * 0.62 + sway, cy - r * 0.42, cx + r * 0.12 + sway, cy + r * 0.16), fill=JADE_LIGHT)
    c.ellipse((cx + r * 0.3 + sway, cy - r * 0.5, cx + r * 0.86 + sway, cy - r * 0.06), fill=JADE_LIGHT)


def build_jade_bonsai(t):
    c = Canvas((320, 320))
    sway = math.sin(2.0 * math.pi * t) * 3.0
    c.line(((106, 250), (98, 222), (108, 198), (96, 176)), fill=TRUNK, width=8)
    c.line(((108, 198), (128, 186)), fill=TRUNK, width=5)
    c.line(((102, 218), (86, 208)), fill=TRUNK, width=5)
    draw_foliage(c, 90, 164, 26, sway)
    draw_foliage(c, 128, 176, 20, -sway * 0.8)
    draw_foliage(c, 84, 196, 18, sway * 0.6)
    c.polygon([(60, 252), (152, 252), (140, 292), (72, 292)], fill=POT)
    c.rounded_rectangle((54, 242, 158, 264), radius=10, fill=POT)
    c.rounded_rectangle((62, 247, 150, 255), radius=4, fill=POT_LIGHT)
    for index in range(3):
        u = (t + index / 3.0) % 1.0
        lx = 70 + index * 28 + math.sin(u * 2.0 * math.pi + index) * 10
        ly = 236 - u * 90
        c.ellipse(
            (lx - 4, ly - 3, lx + 4, ly + 3),
            fill=with_alpha(JADE_LIGHT, round(220 * math.sin(math.pi * u))),
        )
    c.composite(sparkle_field((320, 320), t, ((80, 140, 7, 1.0), (236, 130, 8, 1.2), (150, 286, 6, 0.8))))
    return c.finish()


def draw_frog(c, cx, cy, r, t):
    breathe = 1.0 + 0.04 * math.sin(2.0 * math.pi * t * 2.0)
    for side in (-1, 1):
        lx = cx + side * r * 0.72
        c.ellipse(
            (lx - r * 0.32, cy + r * 0.08, lx + r * 0.32, cy + r * 0.55),
            fill=(34, 197, 94, 255),
        )
        for toe in (-1, 0, 1):
            tx = lx + toe * r * 0.15
            c.ellipse(
                (tx - r * 0.06, cy + r * 0.48, tx + r * 0.06, cy + r * 0.62),
                fill=(34, 197, 94, 255),
            )
    c.ellipse(
        (cx - r * 0.74, cy - r * 0.30 * breathe, cx + r * 0.74, cy + r * 0.52 * breathe),
        fill=(74, 222, 128, 255),
    )
    c.ellipse(
        (cx - r * 0.46, cy + r * 0.02, cx + r * 0.46, cy + r * 0.48),
        fill=(187, 247, 208, 255),
    )
    for side in (-1, 1):
        fx = cx + side * r * 0.32
        c.rounded_rectangle(
            (fx - r * 0.10, cy + r * 0.28, fx + r * 0.10, cy + r * 0.58),
            radius=r * 0.10,
            fill=(74, 222, 128, 255),
        )
        for toe in (-1, 0, 1):
            tx = fx + toe * r * 0.09
            c.ellipse(
                (tx - r * 0.045, cy + r * 0.52, tx + r * 0.045, cy + r * 0.62),
                fill=(74, 222, 128, 255),
            )
    for side in (-1, 1):
        ex = cx + side * r * 0.40
        ey = cy - r * 0.42
        c.ellipse(
            (ex - r * 0.28, ey - r * 0.28, ex + r * 0.28, ey + r * 0.28),
            fill=(74, 222, 128, 255),
        )
        c.ellipse(
            (ex - r * 0.16, ey - r * 0.16, ex + r * 0.16, ey + r * 0.16),
            fill=(255, 255, 255, 255),
        )
        c.ellipse(
            (ex - r * 0.09, ey - r * 0.06, ex + r * 0.09, ey + r * 0.12),
            fill=(15, 23, 42, 255),
        )
        c.ellipse(
            (ex - r * 0.05, ey - r * 0.02, ex - r * 0.01, ey + r * 0.02),
            fill=(255, 255, 255, 230),
        )
    c.arc(
        (cx - r * 0.34, cy - r * 0.12, cx + r * 0.34, cy + r * 0.22),
        20,
        160,
        fill=(22, 101, 52, 255),
        width=2,
    )
    for side in (-1, 1):
        nx = cx + side * r * 0.10
        c.ellipse((nx - 1.2, cy - r * 0.10 - 1.2, nx + 1.2, cy - r * 0.10 + 1.2), fill=(22, 101, 52, 255))


def build_pond_sprout(t):
    c = Canvas((320, 320))
    bob = math.sin(2.0 * math.pi * t) * 2.0
    for ring in range(2):
        u = (t + ring * 0.5) % 1.0
        rr = 20 + u * 52
        c.arc(
            (196 - rr, 288 - rr * 0.3, 196 + rr, 288 + rr * 0.3),
            0,
            360,
            fill=with_alpha(POND, round(140 * (1.0 - u))),
            width=1.3,
        )
    c.ellipse((128, 268, 190, 296), fill=with_alpha(LILY, 220))
    c.arc((128, 268, 190, 296), 30, 330, fill=with_alpha(LILY_DARK, 160), width=1.5)
    draw_frog(c, 160, 264 + bob * 0.5, 26, t)
    pad_x, pad_y, pad_r = 240, 274 + bob, 40
    c.ellipse(
        (pad_x - pad_r, pad_y - pad_r * 0.44, pad_x + pad_r, pad_y + pad_r * 0.44),
        fill=LILY,
    )
    c.arc(
        (pad_x - pad_r, pad_y - pad_r * 0.44, pad_x + pad_r, pad_y + pad_r * 0.44),
        26,
        334,
        fill=LILY_DARK,
        width=2,
    )
    sway = math.sin(2.0 * math.pi * t + 0.4) * 3.0
    c.line(((pad_x - 8, pad_y - 2), (pad_x - 10 + sway, pad_y - 30)), fill=LILY_DARK, width=4)
    c.ellipse((pad_x - 30 + sway, pad_y - 46, pad_x - 8 + sway, pad_y - 18), fill=(251, 207, 232, 255))
    c.ellipse((pad_x - 12 + sway, pad_y - 56, pad_x + 10 + sway, pad_y - 26), fill=(244, 114, 182, 255))
    c.ellipse((pad_x - 24 + sway, pad_y - 42, pad_x - 4 + sway, pad_y - 26), fill=(253, 242, 248, 255))
    c.line(((pad_x + 14, pad_y - 2), (pad_x + 16 + sway * 0.5, pad_y - 22)), fill=LILY_DARK, width=3)
    c.ellipse((pad_x + 6 + sway * 0.5, pad_y - 34, pad_x + 22 + sway * 0.5, pad_y - 16), fill=SPROUT)
    c.ellipse((pad_x + 14 + sway * 0.5, pad_y - 40, pad_x + 30 + sway * 0.5, pad_y - 24), fill=SPROUT)
    c.composite(sparkle_field((320, 320), t, ((120, 160, 6, 1.1), (250, 200, 7, 0.9), (150, 292, 5, 1.0))))
    return c.finish()


ASSETS = {
    "froggy_lily": {"size": (320, 320), "builder": build_pond_sprout},
    "jade_bonsai": {"size": (320, 320), "builder": build_jade_bonsai},
    "stellar_monocle": {"size": (320, 320), "builder": build_astral_loupe},
}


def render_frames(spec):
    return [spec["builder"](index / 64) for index in range(64)]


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
    frames[len(frames) // 4].save(png_path, optimize=True)
    return {"id": asset_id, "frames": len(frames), "size": spec["size"]}


def main():
    parser = argparse.ArgumentParser(description="Generate avatar decorations with Pillow and NumPy.")
    parser.add_argument("assets", nargs="*", default=sorted(ASSETS.keys()))
    args = parser.parse_args()
    for asset_id in args.assets:
        if asset_id not in ASSETS:
            raise SystemExit(f"Unknown asset: {asset_id}")
        print(save_asset(asset_id, ASSETS[asset_id]))


if __name__ == "__main__":
    main()
