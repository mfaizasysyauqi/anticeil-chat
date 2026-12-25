#!/usr/bin/env python3
from __future__ import annotations

import argparse
import math

from generate_capybara import FRAME_MS, OUTPUT_DIR, Canvas

FRAME_COUNT = 24
SIZE = (320, 320)
GROUND_Y = 246

FUR = (246, 166, 98, 255)
FUR_DARK = (205, 123, 56, 255)
FUR_LIGHT = (253, 214, 168, 255)
BELLY = (255, 240, 222, 255)
STRIPE = (188, 102, 44, 255)
EAR_INNER = (246, 178, 186, 255)
EYE = (44, 27, 18, 255)
NOSE = (232, 130, 140, 255)
SHADOW = (10, 14, 25, 70)


def wave(phase, offset=0.0):
    return math.sin(2 * math.pi * (phase + offset))


def draw_leg(c, hip, length, angle, lift, width, color, paw_color):
    foot = (hip[0] + math.sin(angle) * length, hip[1] + math.cos(angle) * length - lift)
    knee = ((hip[0] + foot[0]) / 2 + math.cos(angle) * 9, (hip[1] + foot[1]) / 2)
    c.line([hip, knee, foot], fill=color, width=width)
    c.ellipse(
        (foot[0] - width, foot[1] - width * 0.5, foot[0] + width, foot[1] + width * 0.75),
        fill=paw_color,
    )


def draw_tail(c, phase, root):
    points = []
    for step in range(9):
        u = step / 8
        points.append((root[0] - u * 54, root[1] - u * 30 + wave(phase, u * 0.35) * 12 * u))
    for index in range(len(points) - 1):
        c.line([points[index], points[index + 1]], fill=FUR_DARK, width=14 - index * 1.2)
    tip = points[-1]
    c.ellipse((tip[0] - 7, tip[1] - 7, tip[0] + 7, tip[1] + 7), fill=FUR_LIGHT)


def draw_head(c, center, tilt):
    hx, hy = center
    c.polygon([(hx - 26, hy - 18), (hx - 34, hy - 44), (hx - 8, hy - 32)], fill=FUR_DARK)
    c.polygon([(hx + 6, hy - 30), (hx - 2, hy - 58), (hx + 26, hy - 38)], fill=FUR)
    c.polygon([(hx - 1, hy - 33), (hx - 2, hy - 51), (hx + 16, hy - 38)], fill=EAR_INNER)
    c.ellipse((hx - 34, hy - 34, hx + 34, hy + 34), fill=FUR)
    c.pieslice((hx - 36, hy - 12, hx - 8, hy + 16), 90, 270, fill=FUR_LIGHT)
    c.pieslice((hx + 8, hy - 12, hx + 36, hy + 16), 270, 90, fill=FUR_LIGHT)
    c.ellipse((hx + 4, hy - 8, hx + 16, hy + 6), fill=EYE)
    c.ellipse((hx + 8, hy - 6, hx + 12, hy - 1), fill=(255, 255, 255, 255))
    c.polygon([(hx + 24, hy + 4), (hx + 18, hy + 10), (hx + 28, hy + 12)], fill=NOSE)
    c.arc((hx + 12, hy + 12, hx + 24, hy + 22), 20, 170, fill=EYE, width=2)
    for side in (-1, 1):
        c.line(
            [(hx + 20, hy + 12), (hx + 20 + side * 26, hy + 6 + side * 8)],
            fill=(120, 90, 70, 200),
            width=1.4,
        )
        c.line(
            [(hx + 20, hy + 14), (hx + 20 + side * 26, hy + 16 + side * 8)],
            fill=(120, 90, 70, 200),
            width=1.4,
        )
    c.arc((hx - 12, hy - 26, hx + 12, hy - 14), 210, 330, fill=STRIPE, width=4)
    c.line([(hx - 2, hy - 30), (hx + 2 + tilt * 2, hy - 20)], fill=STRIPE, width=4)


def build_frame(phase):
    c = Canvas(SIZE)
    bob = wave(phase) * 4
    stretch = wave(phase, 0.25) * 6

    shadow_w = 66 + wave(phase) * 5
    c.ellipse((160 - shadow_w, GROUND_Y - 7, 160 + shadow_w, GROUND_Y + 7), fill=SHADOW)

    front_angle = wave(phase) * 0.55
    back_angle = -front_angle
    front_lift = max(0.0, math.cos(2 * math.pi * phase)) * 13
    back_lift = max(0.0, -math.cos(2 * math.pi * phase)) * 13

    far_back_hip = (118, 196 + bob)
    far_front_hip = (206, 196 + bob)
    draw_leg(c, far_back_hip, 46, back_angle * 0.85, back_lift * 0.8, 9, FUR_DARK, (122, 78, 49, 255))
    draw_leg(c, far_front_hip, 46, front_angle * 0.85, front_lift * 0.8, 9, FUR_DARK, (122, 78, 49, 255))

    draw_tail(c, phase, (96 - stretch, 172 + bob))

    body_top = 146 + bob
    body_bottom = 210 + bob
    front_x = 232 + stretch
    back_x = 90 - stretch
    c.ellipse((back_x, body_top, front_x, body_bottom), fill=FUR)
    c.ellipse((back_x + 22, body_bottom - 30, front_x - 28, body_bottom - 2), fill=BELLY)
    for index, x in enumerate((122, 150, 178)):
        c.arc((x, body_top + 2 + index % 2 * 6, x + 40, body_top + 40), 210, 330, fill=STRIPE, width=6)

    head_center = (240 + stretch * 0.7, 148 + bob * 0.8)
    draw_head(c, head_center, wave(phase, 0.1))

    near_back_hip = (124, 200 + bob)
    near_front_hip = (212, 200 + bob)
    draw_leg(c, near_back_hip, 46, back_angle, back_lift, 10, FUR, (141, 90, 56, 255))
    draw_leg(c, near_front_hip, 46, front_angle, front_lift, 10, FUR, (141, 90, 56, 255))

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
    parser = argparse.ArgumentParser(description="Generate a running cat animation with Pillow.")
    parser.add_argument("asset", nargs="?", default="running_cat")
    args = parser.parse_args()
    frames = render_frames()
    print(save_asset(args.asset, frames))


if __name__ == "__main__":
    main()
