#!/usr/bin/env python3
"""Generator banner Live Dub, satu keluarga visual dengan banner app lain.

Menulis `public/images/apps/live-dub-banner.svg`. Untuk PNG, buka SVG di
browser (1200x675) lalu screenshot, atau pakai rasterizer SVG pilihanmu.
"""

from __future__ import annotations

from pathlib import Path

OUTPUT_DIR = Path(__file__).resolve().parents[2] / "public" / "images" / "apps"
WIDTH = 1200
HEIGHT = 675

BG_GRADIENT = """<linearGradient id="dub-bg" x1="0" y1="0" x2="1200" y2="675" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#0d0618"/>
      <stop offset="52%" stop-color="#16092b"/>
      <stop offset="100%" stop-color="#0a0510"/>
    </linearGradient>"""

CYAN_GLOW = """<radialGradient id="dub-cyan-glow" cx="0.26" cy="0.38" r="0.56">
      <stop offset="0%" stop-color="#8b5cf6" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="#8b5cf6" stop-opacity="0"/>
    </radialGradient>"""

TEAL_GLOW = """<radialGradient id="dub-teal-glow" cx="0.78" cy="0.62" r="0.52">
      <stop offset="0%" stop-color="#ec4899" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#ec4899" stop-opacity="0"/>
    </radialGradient>"""

SOURCE_WAVE = """<linearGradient id="dub-source-wave" x1="110" y1="0" x2="500" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#a78bfa" stop-opacity="0.25"/>
      <stop offset="50%" stop-color="#8b5cf6" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#a78bfa" stop-opacity="0.6"/>
    </linearGradient>"""

TARGET_WAVE = """<linearGradient id="dub-target-wave" x1="110" y1="0" x2="500" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#ec4899" stop-opacity="0.3"/>
      <stop offset="55%" stop-color="#f472b6" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#f9a8d4" stop-opacity="0.65"/>
    </linearGradient>"""

GRID = """<g stroke="#c4b5fd" stroke-opacity="0.06" stroke-width="1">
    <path d="M0 135H1200M0 270H1200M0 405H1200M0 540H1200"/>
    <path d="M200 0V675M400 0V675M600 0V675M800 0V675M1000 0V675"/>
  </g>"""

SOURCE_HEIGHTS = (22, 44, 68, 34, 88, 52, 26, 64, 92, 40, 22)
TARGET_HEIGHTS = (18, 36, 58, 80, 46, 24, 66, 94, 56, 32, 20)


def waveform(x_start: int, y_center: int, heights: tuple, gradient: str) -> str:
    bars = "".join(
        f'<line x1="{x_start + index * 35}" y1="{y_center - height / 2}" x2="{x_start + index * 35}" y2="{y_center + height / 2}" />'
        for index, height in enumerate(heights)
    )
    return f'<g stroke="url(#{gradient})" stroke-linecap="round" stroke-width="6">{bars}</g>'


def language_chip(x: int, y: int, label: str, accent: str) -> str:
    return f"""<rect x="{x}" y="{y}" width="54" height="26" rx="13" fill="{accent}" fill-opacity="0.16" stroke="{accent}" stroke-opacity="0.5"/>
    <text x="{x + 27}" y="{y + 18}" text-anchor="middle" font-family="Inter, Segoe UI, sans-serif" font-size="13" font-weight="700" fill="{accent}">{label}</text>"""


def dub_card() -> str:
    return f"""<g transform="translate(530, 148)">
    <rect width="530" height="378" rx="22" fill="#120b20" fill-opacity="0.86" stroke="#a78bfa" stroke-opacity="0.38" stroke-width="1.5"/>
    <rect x="24" y="24" width="150" height="28" rx="8" fill="#8b5cf6" fill-opacity="0.18" stroke="#a78bfa" stroke-opacity="0.5"/>
    <circle cx="44" cy="38" r="5" fill="#a78bfa"/>
    <rect x="58" y="34" width="96" height="8" rx="4" fill="#ddd6fe" fill-opacity="0.55"/>
    <rect x="442" y="26" width="56" height="24" rx="12" fill="#ec4899" fill-opacity="0.3" stroke="#ec4899"/>
    <circle cx="485" cy="38" r="8" fill="#f9a8d4"/>

    <rect x="24" y="72" width="482" height="84" rx="14" fill="#1b1330" stroke="#334155"/>
    {language_chip(44, 92, "ID", "#c4b5fd")}
    <rect x="112" y="92" width="250" height="11" rx="5.5" fill="#e2e8f0" fill-opacity="0.28"/>
    <rect x="112" y="114" width="180" height="9" rx="4.5" fill="#94a3b8" fill-opacity="0.24"/>
    <g stroke="#c4b5fd" stroke-opacity="0.65" stroke-width="4" stroke-linecap="round">
      <line x1="392" y1="96" x2="392" y2="128"/>
      <line x1="406" y1="88" x2="406" y2="136"/>
      <line x1="420" y1="100" x2="420" y2="124"/>
      <line x1="434" y1="92" x2="434" y2="132"/>
      <line x1="448" y1="102" x2="448" y2="122"/>
    </g>

    <circle cx="265" cy="184" r="22" fill="#171033" stroke="#a78bfa" stroke-opacity="0.45"/>
    <path d="M 258 178 L 272 184 L 258 190" fill="none" stroke="#c4b5fd" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M 272 196 L 258 202 L 272 208" fill="none" stroke="#f9a8d4" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" transform="translate(0 -10)"/>

    <rect x="24" y="220" width="482" height="84" rx="14" fill="#1a1030" stroke="#ec4899" stroke-opacity="0.45"/>
    {language_chip(44, 240, "EN", "#f472b6")}
    <rect x="112" y="240" width="286" height="11" rx="5.5" fill="#f9a8d4" fill-opacity="0.5"/>
    <rect x="112" y="262" width="205" height="9" rx="4.5" fill="#f9a8d4" fill-opacity="0.32"/>
    <g stroke="#f472b6" stroke-opacity="0.7" stroke-width="4" stroke-linecap="round">
      <line x1="408" y1="244" x2="408" y2="276"/>
      <line x1="422" y1="236" x2="422" y2="284"/>
      <line x1="436" y1="248" x2="436" y2="272"/>
      <line x1="450" y1="240" x2="450" y2="280"/>
      <line x1="464" y1="250" x2="464" y2="270"/>
    </g>

    <rect x="24" y="320" width="482" height="38" rx="12" fill="#130c22" stroke="#334155"/>
    <rect x="38" y="334" width="42" height="10" rx="5" fill="#ec4899" fill-opacity="0.5"/>
    <rect x="90" y="334" width="210" height="10" rx="5" fill="#e2e8f0" fill-opacity="0.22"/>
    <circle cx="330" cy="339" r="4" fill="#a78bfa"/>
    <circle cx="346" cy="339" r="4" fill="#c4b5fd"/>
    <circle cx="362" cy="339" r="4" fill="#ec4899"/>
    <rect x="382" y="331" width="110" height="16" rx="8" fill="#a78bfa" fill-opacity="0.14"/>
  </g>"""


def build_svg() -> str:
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {WIDTH} {HEIGHT}" fill="none" role="img" aria-label="Live Dub">
  <defs>
    {BG_GRADIENT}
    {CYAN_GLOW}
    {TEAL_GLOW}
    {SOURCE_WAVE}
    {TARGET_WAVE}
  </defs>

  <rect width="{WIDTH}" height="{HEIGHT}" fill="url(#dub-bg)"/>
  <rect width="{WIDTH}" height="{HEIGHT}" fill="url(#dub-cyan-glow)"/>
  <rect width="{WIDTH}" height="{HEIGHT}" fill="url(#dub-teal-glow)"/>
  {GRID}

  <g transform="translate(0, -74)">
    {waveform(145, 340, SOURCE_HEIGHTS, "dub-source-wave")}
  </g>
  <g transform="translate(0, 66)">
    {waveform(145, 340, TARGET_HEIGHTS, "dub-target-wave")}
  </g>

  {dub_card()}
</svg>
"""


def main() -> int:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    target = OUTPUT_DIR / "live-dub-banner.svg"
    target.write_text(build_svg(), encoding="utf-8")
    print(f"ditulis: {target}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
