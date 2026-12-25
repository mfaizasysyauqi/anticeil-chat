#!/usr/bin/env python3
"""Pilih frame terbaik dari setiap bundle animasi untuk thumbnail PNG-nya.

Bundle disimpan sebagai APNG/WebP beranimasi; thumbnail statis sebaiknya
menampilkan momen paling hidup (efek paling terlihat), bukan frame tetap.
Skor memakai alpha tertimbang luminansi sehingga efek yang bercahaya menang.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image

MEDIA_DIR = Path(__file__).resolve().parents[2] / "public/shop/blender"


def best_frame(path: Path):
    image = Image.open(path)
    best_index = 0
    best_score = -1.0

    for index in range(image.n_frames):
        image.seek(index)
        arr = np.asarray(image.convert("RGBA"), dtype=np.float32)
        alpha = arr[..., 3] / 255.0
        luminance = arr[..., :3].mean(axis=-1) / 255.0
        score = float((alpha * (0.35 + luminance)).sum())
        if score > best_score:
            best_index = index
            best_score = score

    image.seek(best_index)
    return image.convert("RGBA"), best_index, best_score


def main() -> int:
    sources = sorted(MEDIA_DIR.glob("*_bundle.apng"))
    if not sources:
        print("tidak ada bundle ditemukan")
        return 1

    for source in sources:
        frame, index, score = best_frame(source)
        target = source.with_suffix(".png")
        frame.save(target, optimize=True)
        print(
            {
                "id": source.stem,
                "frame": index,
                "score": round(score),
                "kb": round(target.stat().st_size / 1024, 1),
            }
        )

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
