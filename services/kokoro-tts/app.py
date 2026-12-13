import io
import os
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
        "error": getattr(app.state, "error", None),
    }


@app.post("/v1/audio/speech")
def speech(request: SpeechRequest):
    if _kokoro is None:
        raise HTTPException(status_code=503, detail="MODEL_NOT_READY")

    voice = (request.voice or "af_heart").strip() or "af_heart"
    lang = request.language or VOICE_LANG.get(voice[:1], DEFAULT_LANG)
    speed = min(max(request.speed or 1.0, 0.5), 2.0)

    try:
        with _lock:
            samples, sample_rate = _kokoro.create(
                request.input, voice=voice, speed=speed, lang=lang
            )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"SYNTHESIS_FAILED: {exc}")

    buffer = io.BytesIO()
    sf.write(buffer, np.asarray(samples), sample_rate, format="WAV")
    return Response(content=buffer.getvalue(), media_type="audio/wav")


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=PORT)
