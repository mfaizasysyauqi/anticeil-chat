#!/usr/bin/env python3
from __future__ import annotations

import argparse
import math

from generate_capybara import FRAME_MS, OUTPUT_DIR, Canvas

FRAME_COUNT = 24
SIZE = (320, 320)

FUR = (255, 250, 244, 255)
FUR_SHADE = (233, 221, 206, 255)
PATCH_ORANGE = (246, 166, 98, 255)
PATCH_DARK = (58, 48, 44, 255)
EAR_INNER = (246, 178, 186, 255)
EYE = (44, 27, 18, 255)
NOSE = (232, 130, 140, 255)
COLLAR = (220, 38, 38, 255)
GOLD = (234, 179, 8, 255)
GOLD_LIGHT = (250, 204, 60, 255)
GOLD_DARK = (161, 98, 7, 255)
SHADOW = (10, 14, 25, 60)
PAW_PAD = (246, 178, 186, 255)


def wave(phase):
    return math.sin(2 * math.pi * phase)


def eyes_closed(phase):
    return 0.44 <= phase <= 0.52


def draw_tail(c):
    points = [(112, 268), (88, 266), (68, 252), (60, 230), (66, 210)]
    for index in range(len(points) - 1):
        c.line([points[index], points[index + 1]], fill=FUR_SHADE, width=14 - index * 1.5)
    tip = points[-1]
    c.ellipse((tip[0] - 7, tip[1] - 7, tip[0] + 7, tip[1] + 7), fill=FUR_SHADE)
    c.ellipse((tip[0] - 3, tip[1] - 1, tip[0] + 3, tip[1] + 5), fill=PAW_PAD)


def draw_ear(c, base_left, tip, base_right, inner_scale=0.55):
    c.polygon([base_left, tip, base_right], fill=FUR)
    center = ((base_left[0] + base_right[0]) / 2, (base_left[1] + base_right[1]) / 2)
    inner_tip = (center[0] + (tip[0] - center[0]) * inner_scale, center[1] + (tip[1] - center[1]) * inner_scale)
    inner_left = (center[0] + (base_left[0] - center[0]) * inner_scale, center[1] + (base_left[1] - center[1]) * inner_scale)
    inner_right = (center[0] + (base_right[0] - center[0]) * inner_scale, center[1] + (base_right[1] - center[1]) * inner_scale)
    c.polygon([inner_left, inner_tip, inner_right], fill=EAR_INNER)


def draw_face(c, phase):
    closed = eyes_closed(phase)
    for eye_x in (138, 182):
        if closed:
            c.line([(eye_x - 9, 134), (eye_x + 9, 134)], fill=EYE, width=2.5)
        else:
            c.ellipse((eye_x - 8, 124, eye_x + 8, 144), fill=EYE)
            c.ellipse((eye_x - 2, 126, eye_x + 4, 133), fill=(255, 255, 255, 255))
    c.polygon([(154, 150), (166, 150), (160, 157)], fill=NOSE)
    c.arc((146, 156, 160, 168), 20, 150, fill=EYE, width=2)
    c.arc((160, 156, 174, 168), 30, 160, fill=EYE, width=2)
    for side in (-1, 1):
        for offset, dy in ((-6, -2), (2, 4), (8, 10)):
            c.line(
                [(160 + side * 64, 148 + dy), (160 + side * 92, 146 + dy + offset * 0.4)],
                fill=(120, 90, 70, 190),
                width=1.4,
            )


def draw_coin(c):
    c.ellipse((128, 196, 192, 254), fill=GOLD_DARK)
    c.ellipse((131, 199, 189, 251), fill=GOLD)
    c.ellipse((136, 204, 184, 246), fill=GOLD_LIGHT)
    c.ellipse((151, 214, 169, 236), fill=GOLD_DARK)
    c.polygon([(160, 219), (166, 225), (160, 231), (154, 225)], fill=GOLD_LIGHT)
    c.ellipse((141, 207, 153, 214), fill=(255, 255, 255, 150))


def build_frame(phase):
    c = Canvas(SIZE)
    sway = wave(phase) * 7
    bob = wave(phase) * 1.5

    c.ellipse((92, 272, 228, 290), fill=SHADOW)
    draw_tail(c)

    c.ellipse((98, 168 + bob, 222, 286 + bob), fill=FUR)
    c.pieslice((98, 168 + bob, 222, 286 + bob), 120, 220, fill=PATCH_ORANGE)
    c.ellipse((140, 236 + bob, 196, 280 + bob), fill=FUR)

    draw_coin(c)

    c.ellipse((104, 150 + bob, 216, 190 + bob), fill=COLLAR)
    c.ellipse((150, 176 + bob, 170, 196 + bob), fill=GOLD)
    c.line([(160, 178 + bob), (160, 190 + bob)], fill=GOLD_DARK, width=2)
    c.ellipse((154, 180 + bob, 158, 184 + bob), fill=GOLD_LIGHT)

    c.ellipse((106, 208 + bob, 142, 234 + bob), fill=FUR)
    c.line([(112, 218 + bob), (122, 216 + bob)], fill=FUR_SHADE, width=2)
    c.line([(110, 224 + bob), (122, 223 + bob)], fill=FUR_SHADE, width=2)

    draw_ear(c, (118, 100), (98, 58), (152, 82))
    draw_ear(c, (202, 100), (222, 58), (168, 82))
    c.ellipse((108, 84, 212, 188), fill=FUR)
    c.pieslice((108, 84, 212, 188), 190, 280, fill=PATCH_ORANGE)
    c.pieslice((108, 84, 212, 188), 320, 30, fill=PATCH_DARK)
    c.ellipse((116, 96, 150, 118), fill=PATCH_ORANGE)
    draw_face(c, phase)

    shoulder = (208, 190 + bob)
    paw = (236 + sway, 120 + bob - abs(sway) * 0.6)
    c.line([shoulder, ((shoulder[0] + paw[0]) / 2 + 6, (shoulder[1] + paw[1]) / 2), paw], fill=FUR_SHADE, width=16)
    c.ellipse((paw[0] - 17, paw[1] - 17, paw[0] + 17, paw[1] + 17), fill=FUR)
    for offset in (-7, 0, 7):
        c.line([(paw[0] + offset, paw[1] - 10), (paw[0] + offset, paw[1] - 2)], fill=FUR_SHADE, width=2)
    c.ellipse((paw[0] - 5, paw[1] + 2, paw[0] + 5, paw[1] + 11), fill=PAW_PAD)

    return c.finish()


def render_frames(count=FRAME_COUNT):
    return [build_frame(index / count) for index in range(count)]


def save_asset(asset_id, frames):
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    frames[0].save(
        OUTPUT_DIR / f"{asset_id}.apng",
        save_all=True,
        append_images=frames[1:],
        duration=FRAME_MS,
        loop=0,
        disposal=0,
        blend=0,
        compress_level=9,
    )
    frames[0].save(
        OUTPUT_DIR / f"{asset_id}.webp",
        save_all=True,
        append_images=frames[1:],
        duration=FRAME_MS,
        loop=0,
        quality=82,
        method=4,
    )
    frames[len(frames) // 4].save(OUTPUT_DIR / f"{asset_id}.png", optimize=True)
    return {"id": asset_id, "frames": len(frames), "size": SIZE}


def main():
    parser = argparse.ArgumentParser(description="Generate a lucky cat (maneki-neko) animation with Pillow.")
    parser.add_argument("asset", nargs="?", default="lucky_cat")
    args = parser.parse_args()
    print(save_asset(args.asset, render_frames()))


if __name__ == "__main__":
    main()
