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
    rounded_mask,
    sparkle_field,
    vertical_gradient,
    with_alpha,
)
from PIL import Image

WHITE = (248, 250, 252, 255)
MINT = (204, 251, 241, 255)
TEAL = (45, 212, 191, 255)
TEAL_DEEP = (13, 148, 136, 255)
RED = (239, 68, 68, 255)
RED_DEEP = (185, 28, 28, 255)
INK = (15, 23, 42, 255)
AMBER = (251, 191, 36, 255)


def draw_cross(c, cx, cy, size, color=RED, alpha=255):
    arm = size * 0.34
    c.rounded_rectangle(
        (cx - arm, cy - size, cx + arm, cy + size),
        radius=arm * 0.5,
        fill=with_alpha(color, alpha),
    )
    c.rounded_rectangle(
        (cx - size, cy - arm, cx + size, cy + arm),
        radius=arm * 0.5,
        fill=with_alpha(color, alpha),
    )


def draw_heart(c, cx, cy, r, color=RED, alpha=255):
    c.ellipse((cx - r, cy - r * 0.9, cx, cy + r * 0.1), fill=with_alpha(color, alpha))
    c.ellipse((cx, cy - r * 0.9, cx + r, cy + r * 0.1), fill=with_alpha(color, alpha))
    c.polygon(
        [
            (cx - r * 0.96, cy - r * 0.10),
            (cx + r * 0.96, cy - r * 0.10),
            (cx, cy + r * 1.05),
        ],
        fill=with_alpha(color, alpha),
    )


def draw_pill(c, cx, cy, w, h, color_a=WHITE, color_b=TEAL, alpha=255):
    c.rounded_rectangle(
        (cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2),
        radius=h / 2,
        fill=with_alpha(color_a, alpha),
    )
    c.rounded_rectangle(
        (cx, cy - h / 2, cx + w / 2, cy + h / 2),
        radius=h / 2,
        fill=with_alpha(color_b, alpha),
    )
    c.line(((cx, cy - h / 2 + 1), (cx, cy + h / 2 - 1)), fill=with_alpha(TEAL_DEEP, alpha), width=1)


def draw_bandaid(c, cx, cy, w, h, alpha=255):
    c.rounded_rectangle(
        (cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2),
        radius=h * 0.4,
        fill=with_alpha((253, 224, 171), alpha),
    )
    c.rounded_rectangle(
        (cx - w * 0.16, cy - h / 2, cx + w * 0.16, cy + h / 2),
        radius=h * 0.2,
        fill=with_alpha((251, 191, 36), alpha),
    )
    for side in (-1, 1):
        for offset in (-1, 1):
            dx = cx + side * w * 0.28
            dy = cy + offset * h * 0.16
            c.ellipse(
                (dx - h * 0.05, dy - h * 0.05, dx + h * 0.05, dy + h * 0.05),
                fill=with_alpha((180, 130, 40), alpha),
            )


def draw_ekg(c, points, color=RED, width=2.5, alpha=255):
    c.line(points, fill=with_alpha(color, alpha), width=width)


def catmull_rom(anchors, samples=14):
    padded = [anchors[0]] + list(anchors) + [anchors[-1]]
    points = []
    for index in range(len(padded) - 3):
        p0, p1, p2, p3 = padded[index : index + 4]
        for step in range(samples):
            s = step / samples
            points.append(
                tuple(
                    0.5
                    * (
                        2 * p1[axis]
                        + (-p0[axis] + p2[axis]) * s
                        + (2 * p0[axis] - 5 * p1[axis] + 4 * p2[axis] - p3[axis]) * s * s
                        + (-p0[axis] + 3 * p1[axis] - 3 * p2[axis] + p3[axis]) * s * s * s
                    )
                    for axis in (0, 1)
                )
            )
    points.append(padded[-2])
    return points


def draw_avatar_mask_tie(c, cx, cy, w, h, side, avatar_cx, avatar_cy, avatar_r, alpha=255):
    radius = h * 0.34
    corner_x = cx + side * (w / 2 - radius + radius * 0.707)
    corner_y = cy + h / 2 - radius + radius * 0.707
    anchors = (
        (cx + side * (w / 2 - 14), cy - h * 0.40),
        (avatar_cx + side * avatar_r, avatar_cy),
        (corner_x, corner_y),
    )
    c.line(
        catmull_rom(anchors),
        fill=with_alpha(TEAL_DEEP, round(alpha * 0.85)),
        width=max(1.2, h * 0.045),
    )


def draw_surgical_mask(c, cx, cy, w, h, shift=0.0, alpha=255, ties=True):
    left, right = cx - w / 2, cx + w / 2
    top, bottom = cy - h / 2, cy + h / 2
    if ties:
        for side in (-1, 1):
            outer = cx + side * w * 0.76
            inner = cx + side * (w * 0.5 - 14)
            c.arc(
                (min(inner, outer), cy - h * 0.34, max(inner, outer), cy + h * 0.34),
                40 if side < 0 else 220,
                320 if side < 0 else 140,
                fill=with_alpha(TEAL_DEEP, round(alpha * 0.85)),
                width=max(1.0, h * 0.045),
            )
    c.rounded_rectangle(
        (left, top, right, bottom),
        radius=h * 0.34,
        fill=with_alpha(WHITE, alpha),
    )
    c.rounded_rectangle(
        (left + 2, top + 2, right - 2, top + h * 0.20),
        radius=h * 0.08,
        fill=with_alpha(MINT, alpha),
    )
    for index in range(3):
        y = top + h * (0.40 + index * 0.19) + shift * h * 0.02
        c.line(
            ((left + w * 0.08, y), (right - w * 0.08, y)),
            fill=with_alpha(TEAL_DEEP, round(alpha * 0.45)),
            width=max(1.0, h * 0.03),
        )
    c.line(
        ((left + w * 0.08, bottom - h * 0.12), (right - w * 0.08, bottom - h * 0.12)),
        fill=with_alpha(TEAL_DEEP, round(alpha * 0.45)),
        width=max(1.0, h * 0.03),
    )
    draw_cross(c, right - w * 0.16, cy + h * 0.22, h * 0.13, color=RED, alpha=alpha)


def medic_glow(size, t, centers, color=TEAL, alpha=0.30):
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    for index, (sx, sy, radius) in enumerate(centers):
        pulse = 0.55 + 0.45 * math.sin(2.0 * math.pi * (t * 1.2 + index * 0.21))
        dx = math.sin(2.0 * math.pi * (t + index * 0.17)) * radius * 0.22
        dy = math.cos(2.0 * math.pi * (t * 0.8 + index * 0.29)) * radius * 0.16
        layer = Image.alpha_composite(
            layer,
            radial_glow(size, (sx + dx, sy + dy), radius, color, strength=alpha * pulse, power=1.7),
        )
    return layer


def heartbeat_rings(size, t, center, color=RED, alpha=0.8):
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    cx, cy = center
    for ring in range(3):
        u = (t * 1.5 + ring / 3.0) % 1.0
        radius = 26 + u * 110
        ring_alpha = (1.0 - u) ** 1.7 * alpha
        ring_layer = Image.new("RGBA", size, (0, 0, 0, 0))
        from PIL import ImageDraw

        ImageDraw.Draw(ring_layer).ellipse(
            (cx - radius, cy - radius * 0.34, cx + radius, cy + radius * 0.34),
            outline=with_alpha(color, round(ring_alpha * 255)),
            width=max(1, round(2.5 * (1 - u))),
        )
        layer = Image.alpha_composite(layer, ring_layer)
    return layer


def build_medic_mask_deco(t):
    c = Canvas((320, 320))
    wiggle = math.sin(2.0 * math.pi * t)
    for side in (-1, 1):
        draw_avatar_mask_tie(c, 160, 212 + wiggle * 2, 150, 74, side, 160, 160, 120)
    draw_surgical_mask(c, 160, 212 + wiggle * 2, 150, 74, shift=wiggle, alpha=255, ties=False)
    c.composite(medic_glow((320, 320), t, ((160, 200, 70), (60, 120, 34), (260, 120, 34)), alpha=0.18))
    c.composite(sparkle_field((320, 320), t, ((70, 250, 8, 1.0), (252, 240, 9, 1.3), (170, 300, 7, 0.8))))
    return c.finish()


def build_cross_frame(t):
    c = Canvas((300, 420))
    rail = 8
    left, top, right, bottom = 25 - rail, 35 - rail, 275 + rail, 385 + rail
    c.rounded_rectangle((left, top, right, bottom), radius=20, outline=TEAL_DEEP, width=rail)
    c.rounded_rectangle((left, top, right, bottom), radius=20, outline=WHITE, width=5)
    c.rounded_rectangle(
        (left + 3, top + 3, right - 3, bottom - 3), radius=17, outline=TEAL, width=1.5
    )
    for index, y in enumerate(range(top + 50, bottom - 40, 80)):
        x = left + 2 if index % 2 == 0 else right - 2
        c.line(((x, y), (x, y + 14)), fill=with_alpha(RED, 140), width=2)
        c.line(((x - 4, y + 7), (x + 4, y + 7)), fill=with_alpha(RED, 140), width=2)
    bob = math.sin(2.0 * math.pi * t) * 3.0
    c.ellipse((132, 4 + bob * 0.4, 168, 40 + bob * 0.4), fill=WHITE)
    draw_cross(c, 150, 22 + bob * 0.4, 12, color=RED)
    draw_heart(c, 18, 38 + bob, 13, color=RED)
    draw_heart(c, 282, 384 - bob, 12, color=RED)
    draw_pill(c, 284, 34 - bob, 30, 14, color_b=TEAL)
    draw_pill(c, 16, 386 + bob, 26, 13, color_b=(96, 165, 250))
    draw_bandaid(c, 282, 200 + bob, 34, 16)
    draw_bandaid(c, 18, 240 - bob, 30, 15)
    c.composite(medic_glow((300, 420), t, ((150, 400, 70), (30, 300, 34), (270, 120, 34)), alpha=0.22))
    c.composite(sparkle_field((300, 420), t, ((90, 160, 8, 0.9), (220, 260, 10, 1.2), (150, 330, 7, 0.7))))
    return c.finish()


def build_pulse_plate(t):
    c = Canvas((480, 96))
    band = np.array(vertical_gradient((480, 96), (226, 248, 244), (13, 148, 136)), dtype=np.float32)
    band[..., 3] *= np.linspace(0.10, 0.72, 96, dtype=np.float32)[:, None]
    c.composite(Image.fromarray(band.clip(0, 255).astype(np.uint8), "RGBA"))
    phase = (t * 2.0) % 1.0
    baseline = 58
    points = []
    for x in range(0, 300, 10):
        u = x / 300.0
        y = baseline
        local = (u - phase) % 0.35
        if local < 0.03:
            y = baseline - 10
        elif local < 0.06:
            y = baseline + 12
        elif local < 0.09:
            y = baseline - 22
        elif local < 0.12:
            y = baseline + 8
        points.append((x, y))
    draw_ekg(c, points, color=RED, width=2.2, alpha=210)
    bob = math.sin(2.0 * math.pi * t) * 3.0
    c.ellipse((374, 18 + bob, 434, 78 + bob), fill=with_alpha(WHITE, 210))
    draw_cross(c, 404, 48 + bob, 18, color=RED)
    draw_pill(c, 340, 24 + bob * 0.5, 30, 13, color_b=TEAL)
    draw_heart(c, 348, 74 - bob * 0.5, 10, color=RED, alpha=230)
    draw_bandaid(c, 56, 46, 44, 20, alpha=220)
    c.composite(medic_glow((480, 96), t, ((404, 60, 46), (120, 80, 60), (260, 70, 50)), alpha=0.18))
    c.composite(sparkle_field((480, 96), t, ((120, 20, 6, 1.1), (300, 72, 5, 0.9), (452, 30, 6, 1.0))))
    return c.finish()


def ekg_offset(u):
    if u < 0.20:
        return 0.0
    if u < 0.24:
        return -0.10
    if u < 0.29:
        return 0.85
    if u < 0.34:
        return -0.35
    if u < 0.40:
        return 0.12
    return 0.0


def ekg_points(width, baseline, amplitude, phase, step=3):
    points = []
    for x in range(0, width + step, step):
        u = (x / 110.0 + phase) % 1.0
        points.append((x, baseline - amplitude * ekg_offset(u)))
    return points


def build_heal_effect(t):
    c = Canvas((300, 420))
    envelope = math.sin(math.pi * t) ** 0.75
    if envelope <= 0.0:
        return c.finish()

    beat = abs(math.sin(2.0 * math.pi * t * 3.0)) ** 4
    heart_y = 156
    heart_r = 30 * (1.0 + 0.16 * beat)

    c.composite(heartbeat_rings((300, 420), t, (150, heart_y), color=RED, alpha=0.45), strength=envelope)
    c.composite(
        medic_glow((300, 420), t, ((150, heart_y, 90), (250, 300, 40), (50, 320, 40)), alpha=0.30),
        strength=envelope,
    )
    draw_heart(c, 150, heart_y, heart_r, color=RED)

    baseline = 300
    phase = t * 1.6
    draw_ekg(c, ekg_points(300, baseline, 24, phase), color=TEAL_DEEP, width=2.0, alpha=110)
    head = ((t * 1.6) % 1.0) * 300 + 60
    window = [(x, y) for (x, y) in ekg_points(300, baseline, 24, phase) if head - 80 <= x <= head]
    if len(window) > 1:
        draw_ekg(c, window, color=RED, width=3.0, alpha=235)

    for index, (px, py, size_px, speed) in enumerate(
        ((60, 380, 8, 0.6), (150, 400, 10, 0.5), (240, 390, 7, 0.7), (110, 250, 6, 0.4))
    ):
        u = (t * speed + index * 0.21) % 1.0
        x = px + math.sin(2.0 * math.pi * (t + index)) * size_px * 1.6
        y = py - u * size_px * 12.0
        fade = math.sin(math.pi * u) * envelope
        draw_cross(c, x, y, size_px * 0.55, color=TEAL, alpha=round(190 * fade))

    for index in range(3):
        seed = (index * 41) % 100 / 100
        u = (t + seed) % 1.0
        px = 60 + ((index * 83) % 180) + math.sin(u * 2.0 * math.pi + index) * 12
        py = 380 - u * 220
        draw_pill(
            c,
            px,
            py,
            20,
            10,
            color_b=TEAL if index % 2 == 0 else (96, 165, 250),
            alpha=round(220 * envelope * (1.0 - u * 0.5)),
        )

    c.composite(sparkle_field((300, 420), t, ((60, 300, 9, 1.2), (240, 260, 10, 0.9), (150, 120, 8, 1.4))), strength=envelope)

    result = c.finish()
    if envelope < 1.0:
        arr = np.array(result, dtype=np.float32)
        arr[..., 3] *= envelope
        result = Image.fromarray(arr.clip(0, 255).astype(np.uint8), "RGBA")
    return result


def build_medic_bundle(t):
    size = (320, 320)
    c = Canvas(size)
    background = vertical_gradient(size, (240, 253, 250), (45, 212, 191))
    rounded = Image.new("RGBA", size, (0, 0, 0, 0))
    rounded.paste(background, (0, 0), rounded_mask(size, 44))
    c.composite(rounded)
    bob = math.sin(2.0 * math.pi * t) * 4.0
    c.composite(medic_glow(size, t, ((160, 260, 90), (70, 120, 44), (250, 140, 44)), alpha=0.26))
    draw_cross(c, 160, 56 + bob, 26, color=RED)
    draw_surgical_mask(c, 160, 208 + bob, 190, 96, shift=math.sin(2.0 * math.pi * t), alpha=255)
    draw_heart(c, 42, 96 + bob * 0.5, 16, color=RED, alpha=230)
    draw_pill(c, 276, 110 - bob * 0.5, 36, 16, color_b=(96, 165, 250))
    points = [(20, 292)]
    for x in range(20, 300, 12):
        u = (x - 20) / 280.0
        y = 292
        local = (u - (t * 2.0) % 1.0) % 0.3
        if local < 0.03:
            y = 282
        elif local < 0.06:
            y = 302
        elif local < 0.08:
            y = 274
        points.append((x, y))
    draw_ekg(c, points, color=WHITE, width=2.5, alpha=230)
    c.composite(sparkle_field(size, t, ((70, 60, 9, 1.1), (250, 60, 10, 0.8), (230, 270, 8, 1.3), (80, 260, 7, 0.9))))
    return c.finish()


ASSETS = {
    "medic_mask_deco": {"size": (320, 320), "builder": build_medic_mask_deco, "effect": False},
    "medic_cross_frame": {"size": (300, 420), "builder": build_cross_frame, "effect": False},
    "medic_pulse_plate": {"size": (480, 96), "builder": build_pulse_plate, "effect": False, "frames": 24},
    "medic_heal_fx": {"size": (300, 420), "builder": build_heal_effect, "effect": True, "frames": 48},
    "medic_rescue_bundle": {"size": (320, 320), "builder": build_medic_bundle, "effect": False, "frames": 32},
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
    parser = argparse.ArgumentParser(description="Generate the Medic shop cosmetics with Pillow and NumPy.")
    parser.add_argument("assets", nargs="*", default=sorted(ASSETS.keys()))
    args = parser.parse_args()
    for asset_id in args.assets:
        if asset_id not in ASSETS:
            raise SystemExit(f"Unknown asset: {asset_id}")
        print(save_asset(asset_id, ASSETS[asset_id]))


if __name__ == "__main__":
    main()
