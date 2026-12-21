#!/usr/bin/env python3
from __future__ import annotations

import json
import math
from pathlib import Path

DEFAULT_FPS = 30
DEFAULT_SIZE = (1080, 1920)

SLIDE_DISTANCE = 0.06
FLOAT_AMPLITUDE = 0.008
FLOAT_SPEED = 0.5

PRESETS = (
    "fade",
    "slide_up",
    "slide_down",
    "slide_left",
    "slide_right",
    "pop",
    "zoom_in",
    "zoom_out",
)


def find_root(start: Path) -> Path:
    for candidate in [start, *start.parents]:
        if (candidate / "package.json").exists():
            return candidate
    return Path.cwd()


def load_spec(path: Path) -> dict:
    data = json.loads(path.read_text(encoding="utf-8"))
    data.setdefault("version", 1)
    data.setdefault("name", path.stem)
    data.setdefault("size", list(DEFAULT_SIZE))
    data.setdefault("fps", DEFAULT_FPS)
    data.setdefault("layers", [])
    data.setdefault("scenes", [])
    data["scenes"] = sorted(data["scenes"], key=lambda scene: scene["start"])
    if not data.get("duration"):
        data["duration"] = max((scene["end"] for scene in data["scenes"]), default=2.0)
    return data


def resolve_asset(root: Path, src: str) -> Path:
    path = Path(src)
    return path if path.is_absolute() else root / path


def clamp(value: float, low: float = 0.0, high: float = 1.0) -> float:
    return max(low, min(high, value))


def out_cubic(p: float) -> float:
    return 1 - (1 - p) ** 3


def out_back(p: float) -> float:
    c1 = 1.70158
    c3 = c1 + 1
    return 1 + c3 * (p - 1) ** 3 + c1 * (p - 1) ** 2


def preset_state(name: str, p: float) -> dict:
    p = clamp(p)
    state = {"dx": 0.0, "dy": 0.0, "scale": 1.0, "alpha": p}
    if name == "fade":
        return state
    if name == "slide_up":
        state["dy"] = (1 - out_cubic(p)) * SLIDE_DISTANCE
        return state
    if name == "slide_down":
        state["dy"] = -(1 - out_cubic(p)) * SLIDE_DISTANCE
        return state
    if name == "slide_left":
        state["dx"] = (1 - out_cubic(p)) * SLIDE_DISTANCE
        return state
    if name == "slide_right":
        state["dx"] = -(1 - out_cubic(p)) * SLIDE_DISTANCE
        return state
    if name == "pop":
        state["scale"] = 0.6 + 0.4 * out_back(p)
        state["alpha"] = clamp(p * 2)
        return state
    if name == "zoom_in":
        state["scale"] = 1.3 - 0.3 * out_cubic(p)
        return state
    if name == "zoom_out":
        state["scale"] = 0.7 + 0.3 * out_cubic(p)
        return state
    return state


def merge(base: dict, extra: dict) -> dict:
    return {
        "dx": base["dx"] + extra["dx"],
        "dy": base["dy"] + extra["dy"],
        "scale": base["scale"] * extra["scale"],
        "alpha": clamp(base["alpha"] * extra["alpha"]),
    }


def layer_state(layer: dict, start: float, end: float, t: float) -> dict:
    state = {"dx": 0.0, "dy": 0.0, "scale": 1.0, "alpha": clamp(layer.get("opacity", 1.0))}
    enter = layer.get("in")
    if enter:
        dur = max(enter.get("dur", 0.4), 1e-3)
        delay = enter.get("delay", 0.0)
        state = merge(state, preset_state(enter.get("preset", "fade"), (t - start - delay) / dur))
    leave = layer.get("out")
    if leave:
        dur = max(leave.get("dur", 0.3), 1e-3)
        state = merge(state, preset_state(leave.get("preset", "fade"), (end - t) / dur))
    if layer.get("float"):
        state["dy"] += math.sin((t - start) * 2 * math.pi * FLOAT_SPEED) * FLOAT_AMPLITUDE
    return state


def active_scenes(spec: dict, t: float) -> list[dict]:
    return [scene for scene in spec["scenes"] if scene["start"] <= t < scene["end"]]
