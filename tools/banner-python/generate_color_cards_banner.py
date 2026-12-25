#!/usr/bin/env python3
"""Generator banner Color Cards, satu keluarga visual dengan banner app lain.

Menulis `public/images/apps/color-cards-banner.svg`. Untuk PNG, buka SVG di
browser (1200x675) lalu screenshot, atau pakai rasterizer SVG pilihanmu.
"""

from __future__ import annotations

from pathlib import Path

OUTPUT_DIR = Path(__file__).resolve().parents[2] / "public" / "images" / "apps"
WIDTH = 1200
HEIGHT = 675

CARD_COLORS = [
    ("#ef4444", "7"),
    ("#f59e0b", "⇄"),
    ("#22c55e", "+2"),
    ("#3b82f6", "★"),
]

BG_GRADIENT = """<linearGradient id="kw-bg" x1="0" y1="0" x2="1200" y2="675" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#060913"/>
      <stop offset="50%" stop-color="#0b1326"/>
      <stop offset="100%" stop-color="#070a12"/>
    </linearGradient>"""

PRIMARY_GLOW = """<radialGradient id="kw-glow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(640 330) rotate(12) scale(520 340)">
      <stop offset="0%" stop-color="#8b5cf6" stop-opacity="0.25"/>
      <stop offset="60%" stop-color="#6366f1" stop-opacity="0.08"/>
      <stop offset="100%" stop-color="#6366f1" stop-opacity="0"/>
    </radialGradient>"""

DOT_PATTERN = """<pattern id="kw-dots" width="28" height="28" patternUnits="userSpaceOnUse">
      <circle cx="14" cy="14" r="1.2" fill="#94a3b8" fill-opacity="0.16"/>
    </pattern>"""


def card(x: float, y: float, rotation: float, color: str, label: str, scale: float = 1.0) -> str:
    width, height = 180 * scale, 270 * scale
    return f"""<g transform="translate({x} {y}) rotate({rotation})">
      <rect x="{-width / 2}" y="{-height / 2}" width="{width}" height="{height}" rx="{18 * scale}" fill="{color}" stroke="#f8fafc" stroke-width="{6 * scale}"/>
      <ellipse cx="0" cy="0" rx="{width * 0.34}" ry="{height * 0.4}" fill="#f8fafc" fill-opacity="0.92" transform="rotate(24)"/>
      <text x="0" y="{14 * scale}" text-anchor="middle" font-family="Inter, Segoe UI, sans-serif" font-size="{64 * scale}" font-weight="900" fill="{color}">{label}</text>
    </g>"""


def build_svg() -> str:
    cards = "".join(
        card(560 + index * 78, 340 - index * 18, -20 + index * 14, color, label, 1.0)
        for index, (color, label) in enumerate(CARD_COLORS)
    )

    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {WIDTH} {HEIGHT}" fill="none" role="img" aria-label="Color Cards">
  <defs>
    {BG_GRADIENT}
    {PRIMARY_GLOW}
    {DOT_PATTERN}
  </defs>

  <rect width="{WIDTH}" height="{HEIGHT}" fill="url(#kw-bg)"/>
  <rect width="{WIDTH}" height="{HEIGHT}" fill="url(#kw-dots)"/>
  <rect width="{WIDTH}" height="{HEIGHT}" fill="url(#kw-glow)"/>

  <ellipse cx="640" cy="560" rx="320" ry="46" fill="#020617" fill-opacity="0.7"/>
  <ellipse cx="640" cy="560" rx="320" ry="46" stroke="#334155" stroke-opacity="0.5"/>

  {cards}

  <g opacity="0.9">
    <rect x="120" y="540" width="220" height="40" rx="20" fill="#0f172a" stroke="#8b5cf6" stroke-opacity="0.35"/>
    <circle cx="144" cy="560" r="5" fill="#a78bfa"/>
    <rect x="158" y="555" width="120" height="10" rx="5" fill="#e2e8f0" fill-opacity="0.5"/>
    <rect x="290" y="555" width="32" height="10" rx="5" fill="#a78bfa" fill-opacity="0.6"/>
  </g>
</svg>
"""


def main() -> int:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    target = OUTPUT_DIR / "color-cards-banner.svg"
    target.write_text(build_svg(), encoding="utf-8")
    print(f"ditulis: {target}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
