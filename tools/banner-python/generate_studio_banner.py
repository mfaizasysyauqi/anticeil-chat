#!/usr/bin/env python3
"""Generator banner Clip Studio dalam gaya yang sama dengan banner aplikasi lain.

Menulis `public/images/apps/clip-studio-banner.svg`. Untuk PNG, buka SVG di
browser (1200x675) lalu screenshot, atau pakai rasterizer SVG pilihanmu.
"""

from __future__ import annotations

from pathlib import Path

OUTPUT_DIR = Path(__file__).resolve().parents[2] / "public" / "images" / "apps"
WIDTH = 1200
HEIGHT = 675

BG_GRADIENT = """<linearGradient id="studio-bg" x1="0" y1="0" x2="1200" y2="675" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#060913"/>
      <stop offset="50%" stop-color="#0b1326"/>
      <stop offset="100%" stop-color="#070a12"/>
    </linearGradient>"""

CYAN_GLOW = """<radialGradient id="studio-cyan-glow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(420 250) rotate(10) scale(480 280)">
      <stop offset="0%" stop-color="#06b6d4" stop-opacity="0.30"/>
      <stop offset="60%" stop-color="#0ea5e9" stop-opacity="0.08"/>
      <stop offset="100%" stop-color="#0ea5e9" stop-opacity="0"/>
    </radialGradient>"""

VIOLET_GLOW = """<radialGradient id="studio-violet-glow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(960 180) rotate(-15) scale(360 240)">
      <stop offset="0%" stop-color="#6366f1" stop-opacity="0.20"/>
      <stop offset="100%" stop-color="#4f46e5" stop-opacity="0"/>
    </radialGradient>"""

DOT_PATTERN = """<pattern id="studio-dots" width="28" height="28" patternUnits="userSpaceOnUse">
      <circle cx="14" cy="14" r="1.2" fill="#94a3b8" fill-opacity="0.16"/>
    </pattern>"""

ACCENT_GRADIENT = """<linearGradient id="studio-accent" x1="120" y1="0" x2="560" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.9"/>
      <stop offset="100%" stop-color="#10b981" stop-opacity="0.9"/>
    </linearGradient>"""

SCENE_GRADIENT = """<linearGradient id="studio-scene" x1="120" y1="130" x2="680" y2="445" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#0c4a6e"/>
      <stop offset="55%" stop-color="#312e81"/>
      <stop offset="100%" stop-color="#701a75"/>
    </linearGradient>"""

WAVE_GRADIENT = """<linearGradient id="studio-wave" x1="120" y1="0" x2="1080" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.9"/>
      <stop offset="100%" stop-color="#14b8a6" stop-opacity="0.9"/>
    </linearGradient>"""


def window_chrome() -> str:
    dots = "".join(
        f'<circle cx="{120 + index * 20}" cy="102" r="5" fill="{color}" />'
        for index, color in enumerate(("#f87171", "#fbbf24", "#34d399"))
    )
    return f"""{dots}
    <text x="230" y="107" font-family="Inter, Segoe UI, sans-serif" font-size="15" font-weight="600" fill="#cbd5e1">Clip Studio</text>
    <rect x="866" y="86" width="132" height="32" rx="16" fill="#0f172a" stroke="#22d3ee" stroke-opacity="0.3"/>
    <circle cx="886" cy="102" r="4" fill="#34d399"/>
    <text x="898" y="107" font-family="Inter, Segoe UI, sans-serif" font-size="13" fill="#a5f3fc">Atlas Director</text>
    <rect x="1006" y="86" width="84" height="32" rx="16" fill="#0f172a" stroke="#38bdf8" stroke-opacity="0.28"/>
    <text x="1022" y="107" font-family="Inter, Segoe UI, sans-serif" font-size="13" fill="#e2e8f0">MP4</text>"""


def preview_panel() -> str:
    caption_lines = "".join(
        f'<rect x="{168 + index * 0}" y="{386 + index * 18}" width="{width}" height="8" rx="4" fill="#e2e8f0" fill-opacity="{opacity}"/>'
        for index, (width, opacity) in enumerate(((300, 0.5), (210, 0.3)))
    )
    return f"""<rect x="120" y="130" width="560" height="315" rx="16" fill="url(#studio-scene)" stroke="#38bdf8" stroke-opacity="0.25"/>
    <circle cx="560" cy="205" r="58" fill="#fbbf24" fill-opacity="0.85"/>
    <circle cx="560" cy="205" r="78" fill="#fbbf24" fill-opacity="0.16"/>
    <path d="M120 400 C 240 330, 360 410, 480 350 C 560 310, 640 350, 680 322 L 680 445 L 120 445 Z" fill="#0b1326" fill-opacity="0.85"/>
    <path d="M120 420 C 260 370, 420 430, 560 380 C 610 362, 660 372, 680 362 L 680 445 L 120 445 Z" fill="#060913" fill-opacity="0.9"/>
    <rect x="148" y="152" width="92" height="26" rx="13" fill="#060913" fill-opacity="0.55"/>
    <text x="164" y="170" font-family="Inter, Segoe UI, sans-serif" font-size="12" fill="#bae6fd">00:12:04</text>
    <circle cx="404" cy="252" r="40" fill="#060913" fill-opacity="0.55" stroke="#7dd3fc" stroke-opacity="0.8" stroke-width="1.5"/>
    <path d="M 394 232 L 424 252 L 394 272 Z" fill="#e0f2fe"/>
    <rect x="148" y="366" width="504" height="56" rx="12" fill="#060913" fill-opacity="0.62"/>
    {caption_lines}"""


def director_panel() -> str:
    bullets = "".join(
        f'<circle cx="748" cy="{248 + index * 34}" r="4.5" fill="{color}"/>'
        f'<rect x="766" y="{243 + index * 34}" width="{width}" height="9" rx="4.5" fill="#e2e8f0" fill-opacity="0.26"/>'
        for index, (width, color) in enumerate(((250, "#22d3ee"), (200, "#38bdf8"), (230, "#10b981")))
    )
    return f"""<rect x="700" y="130" width="380" height="315" rx="16" fill="#0d131d" fill-opacity="0.9" stroke="#22d3ee" stroke-opacity="0.28" stroke-width="1.5"/>
    <circle cx="736" cy="164" r="14" fill="#0ea5e9" fill-opacity="0.22" stroke="#38bdf8" stroke-opacity="0.6"/>
    <path d="M 730 158 L 742 164 L 730 170 Z" fill="#7dd3fc"/>
    <text x="760" y="170" font-family="Inter, Segoe UI, sans-serif" font-size="15" font-weight="700" fill="#e2e8f0">Atlas</text>
    <rect x="720" y="192" width="340" height="44" rx="10" fill="#131c2b" stroke="#334155"/>
    <rect x="736" y="208" width="230" height="9" rx="4.5" fill="#38bdf8" fill-opacity="0.4"/>
    <rect x="736" y="222" width="160" height="7" rx="3.5" fill="#94a3b8" fill-opacity="0.3"/>
    {bullets}
    <rect x="720" y="352" width="162" height="34" rx="17" fill="#06b6d4" fill-opacity="0.16" stroke="#22d3ee" stroke-opacity="0.5"/>
    <text x="742" y="373" font-family="Inter, Segoe UI, sans-serif" font-size="13" fill="#a5f3fc">Buat scene</text>
    <rect x="894" y="352" width="166" height="34" rx="17" fill="#182232" stroke="#38bdf8" stroke-opacity="0.25"/>
    <text x="916" y="373" font-family="Inter, Segoe UI, sans-serif" font-size="13" fill="#cbd5e1">Tambah caption</text>
    <rect x="720" y="402" width="340" height="8" rx="4" fill="#131c2b"/>
    <rect x="720" y="402" width="216" height="8" rx="4" fill="url(#studio-accent)"/>"""


def timeline() -> str:
    video_clips = "".join(
        f'<rect x="{188 + index * 212}" y="512" width="196" height="30" rx="8" fill="{fill}" stroke="{stroke}" stroke-opacity="0.45"/>'
        for index, (fill, stroke) in enumerate(
            (("#0e7490", "#22d3ee"), ("#1d4ed8", "#60a5fa"), ("#6d28d9", "#a78bfa"))
        )
    )
    captions = "".join(
        f'<rect x="{200 + index * 250}" y="{590}" width="150" height="14" rx="7" fill="#38bdf8" fill-opacity="0.35"/>'
        for index in range(3)
    )
    ticks = "".join(
        f'<line x1="{140 + index * 80}" y1="482" x2="{140 + index * 80}" y2="490" stroke="#475569" stroke-width="1"/>'
        for index in range(12)
    )
    wave_bars = "".join(
        f'<line x1="{150 + index * 24}" y1="{560 - height / 2}" x2="{150 + index * 24}" y2="{560 + height / 2}" stroke="url(#studio-wave)" stroke-width="3" stroke-linecap="round"/>'
        for index, height in enumerate((6, 12, 18, 10, 22, 14, 8, 16, 24, 12, 6, 18, 10, 20, 14, 8, 16, 6, 12, 22, 10, 14, 18, 8, 12, 20, 6, 16, 10, 14, 8, 18, 12, 6, 20, 10))
    )
    return f"""<rect x="120" y="462" width="960" height="160" rx="16" fill="#0b111d" fill-opacity="0.92" stroke="#38bdf8" stroke-opacity="0.18"/>
    <text x="144" y="502" font-family="Inter, Segoe UI, sans-serif" font-size="13" font-weight="600" fill="#94a3b8">Timeline</text>
    <text x="1010" y="502" font-family="Inter, Segoe UI, sans-serif" font-size="12" fill="#64748b">00:00 / 00:20</text>
    {ticks}
    <rect x="140" y="506" width="920" height="1" fill="#1e293b"/>
    {video_clips}
    <rect x="188" y="546" width="920" height="24" rx="8" fill="#0f172a"/>
    {wave_bars}
    {captions}
    <line x1="512" y1="480" x2="512" y2="612" stroke="#fbbf24" stroke-width="1.6"/>
    <circle cx="512" cy="480" r="5" fill="#fbbf24"/>"""


def build_svg() -> str:
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {WIDTH} {HEIGHT}" fill="none" role="img" aria-label="Clip Studio">
  <defs>
    {BG_GRADIENT}
    {CYAN_GLOW}
    {VIOLET_GLOW}
    {DOT_PATTERN}
    {ACCENT_GRADIENT}
    {SCENE_GRADIENT}
    {WAVE_GRADIENT}
  </defs>

  <rect width="{WIDTH}" height="{HEIGHT}" fill="url(#studio-bg)"/>
  <rect width="{WIDTH}" height="{HEIGHT}" fill="url(#studio-dots)"/>
  <rect width="{WIDTH}" height="{HEIGHT}" fill="url(#studio-cyan-glow)"/>
  <rect width="{WIDTH}" height="{HEIGHT}" fill="url(#studio-violet-glow)"/>

  <rect x="90" y="70" width="1020" height="560" rx="24" fill="#0b111d" fill-opacity="0.92" stroke="#22d3ee" stroke-opacity="0.22"/>
  {window_chrome()}
  {preview_panel()}
  {director_panel()}
  {timeline()}
</svg>
"""


def main() -> int:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    target = OUTPUT_DIR / "clip-studio-banner.svg"
    target.write_text(build_svg(), encoding="utf-8")
    print(f"ditulis: {target}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
