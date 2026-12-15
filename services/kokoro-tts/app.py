import hashlib
import io
import os
import tempfile
import threading
from contextlib import asynccontextmanager

import numpy as np
import soundfile as sf
import uvicorn
from fastapi import FastAPI, HTTPException
from fastapi.responses import Response
from kokoro_onnx import Kokoro
from pydantic import BaseModel, Field

MODEL_PATH = os.getenv("KOKORO_MODEL_PATH", "/models/kokoro-v1.0.onnx")
VOICES_PATH = os.getenv("KOKORO_VOICES_PATH", "/models/voices-v1.0.bin")
PORT = int(os.getenv("PORT", "8880"))
DEFAULT_LANG = os.getenv("KOKORO_LANG", "en-us")
CACHE_DIR = os.getenv("KOKORO_CACHE_DIR", "/cache")
CACHE_ENABLED = os.getenv("KOKORO_CACHE", "1").strip().lower() not in {"0", "false", "off"}
CACHE_MAX_BYTES = int(os.getenv("KOKORO_CACHE_MAX_BYTES", str(512 * 1024 * 1024)))
CACHE_PRUNE_EVERY = 64

VOICE_LANG = {
    "a": "en-us",
    "b": "en-gb",
    "e": "es",
    "f": "fr-fr",
    "h": "hi",
    "i": "it",
    "j": "ja",
    "p": "pt-br",
    "z": "zh",
}

_kokoro = None
_lock = threading.Lock()
_write_count = 0


def _cache_key(text: str, voice: str, speed: float, lang: str) -> str:
    raw = "\x1f".join([voice, lang, f"{speed:.3f}", text])
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def _cache_path(key: str) -> str:
    return os.path.join(CACHE_DIR, key[:2], f"{key}.wav")


def _read_cache(key: str) -> bytes | None:
    if not CACHE_ENABLED:
        return None
    try:
        with open(_cache_path(key), "rb") as handle:
            return handle.read()
    except OSError:
        return None


def _write_cache(key: str, payload: bytes) -> None:
    global _write_count
    if not CACHE_ENABLED:
        return
    path = _cache_path(key)
    try:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        fd, tmp_path = tempfile.mkstemp(dir=os.path.dirname(path), suffix=".tmp")
        with os.fdopen(fd, "wb") as handle:
            handle.write(payload)
        os.replace(tmp_path, path)
    except OSError as exc:
        print(f"[kokoro-tts] cache write failed: {exc}", flush=True)
        return
    _write_count += 1
    if _write_count % CACHE_PRUNE_EVERY == 0:
        _prune_cache()


def _prune_cache() -> None:
    if not CACHE_ENABLED or CACHE_MAX_BYTES <= 0 or not os.path.isdir(CACHE_DIR):
        return
    entries = []
    total = 0
    for root, _dirs, files in os.walk(CACHE_DIR):
        for name in files:
            if not name.endswith(".wav"):
                continue
            full = os.path.join(root, name)
            try:
                stat = os.stat(full)
            except OSError:
                continue
            entries.append((stat.st_mtime, stat.st_size, full))
            total += stat.st_size
    if total <= CACHE_MAX_BYTES:
        return
    target = int(CACHE_MAX_BYTES * 0.8)
    for _mtime, size, full in sorted(entries):
        if total <= target:
            break
        try:
            os.remove(full)
            total -= size
        except OSError:
            continue


@asynccontextmanager
async def lifespan(app):
    global _kokoro
    app.state.error = None
    try:
        _kokoro = Kokoro(MODEL_PATH, VOICES_PATH)
    except Exception as exc:
        app.state.error = str(exc)
        print(f"[kokoro-tts] model load failed: {exc}", flush=True)
    yield


app = FastAPI(title="Anticeil Kokoro TTS", lifespan=lifespan)


class SpeechRequest(BaseModel):
    model: str | None = None
    input: str = Field(min_length=1)
    voice: str = "af_heart"
    response_format: str = "wav"
    speed: float = 1.0
    language: str | None = None


@app.get("/health")
def health():
    return {
        "ok": _kokoro is not None,
        "model": MODEL_PATH,
        "cache": CACHE_DIR if CACHE_ENABLED else None,
        "error": getattr(app.state, "error", None),
    }


@app.post("/v1/audio/speech")
def speech(request: SpeechRequest):
    if _kokoro is None:
        raise HTTPException(status_code=503, detail="MODEL_NOT_READY")

    voice = (request.voice or "af_heart").strip() or "af_heart"
    lang = request.language or VOICE_LANG.get(voice[:1], DEFAULT_LANG)
    speed = min(max(request.speed or 1.0, 0.5), 2.0)

    key = _cache_key(request.input, voice, speed, lang)
    cached = _read_cache(key)
    if cached is not None:
        return Response(content=cached, media_type="audio/wav", headers={"X-Kokoro-Cache": "hit"})

    try:
        with _lock:
            samples, sample_rate = _kokoro.create(
                request.input, voice=voice, speed=speed, lang=lang
            )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"SYNTHESIS_FAILED: {exc}")

    buffer = io.BytesIO()
    sf.write(buffer, np.asarray(samples), sample_rate, format="WAV")
    payload = buffer.getvalue()
    _write_cache(key, payload)
    return Response(content=payload, media_type="audio/wav", headers={"X-Kokoro-Cache": "miss"})


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=PORT)
