#!/usr/bin/env python3
from __future__ import annotations

import re
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
CONSTANTS = ROOT / "src/shared/contracts/profile/profile-constants.ts"
MEDIA_DIR = ROOT / "public/shop/blender"
OUTPUT_DIR = MEDIA_DIR / "thumbs"


def effect_ids():
    text = CONSTANTS.read_text(encoding="utf-8")
    block = re.search(r"export const EFFECT_OPTIONS = \[(.*?)\];", text, re.S)
    if not block:
        return []
    return [item for item in re.findall(r"id: '([^']+)'", block.group(1)) if item != "none"]


def best_frame(path):
    image = Image.open(path)
    best_index = 0
    best_score = -1
    for index in range(image.n_frames):
        image.seek(index)
        alpha = np.array(image.convert("RGBA"), dtype=np.int64)[..., 3]
        score = int(alpha.sum())
        if score > best_score:
            best_index = index
            best_score = score
    image.seek(best_index)
    return image.convert("RGBA"), best_index, best_score


def main():
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    for effect_id in effect_ids():
        source = MEDIA_DIR / f"{effect_id}.apng"
        if not source.exists():
            print(f"skip {effect_id}: {source.name} tidak ada")
            continue
        frame, index, score = best_frame(source)
        target = OUTPUT_DIR / f"{effect_id}.png"
        frame.save(target, optimize=True)
        print({"id": effect_id, "frame": index, "alpha": score, "kb": round(target.stat().st_size / 1024, 1)})


if __name__ == "__main__":
    main()
