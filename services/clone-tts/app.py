import base64
import os
import subprocess
import tempfile

import httpx
import uvicorn
from fastapi import FastAPI, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field

UPSTREAM_URL = os.getenv("VOXCPM_SERVER_URL", "http://127.0.0.1:8090").rstrip("/")
UPSTREAM_MODEL = os.getenv("VOXCPM_SERVER_MODEL", "voxcpm")
PORT = int(os.getenv("PORT", "8070"))
UPSTREAM_TIMEOUT = float(os.getenv("VOXCPM_SERVER_TIMEOUT", "300"))

app = FastAPI(title="Anticeil Clone TTS Adapter")

MIME_EXTENSIONS = {
    "audio/webm": "webm",
    "audio/ogg": "ogg",
    "audio/mp4": "m4a",
    "audio/mpeg": "mp3",
    "audio/wav": "wav",
    "audio/x-wav": "wav",
}


class SpeechRequest(BaseModel):
    model: str | None = None
    input: str = Field(min_length=1)
    language: str = "id"
    referenceAudio: str = Field(min_length=1)
    referenceMimeType: str = "audio/webm"


@app.get("/health")
def health():
    try:
        upstream = httpx.get(f"{UPSTREAM_URL}/v1/audio/speech/models", timeout=5)
        upstream_ok = upstream.status_code < 400
        upstream_body = upstream.json() if upstream_ok else None
    except Exception:
        upstream_ok = False
        upstream_body = None
    return {"ok": upstream_ok, "upstream": UPSTREAM_URL, "models": upstream_body}


def decode_reference(reference_audio, mime_type, workdir):
    raw = base64.b64decode(reference_audio)
    clean_mime = (mime_type or "").split(";")[0].strip().lower()
    extension = MIME_EXTENSIONS.get(clean_mime, "webm")
    source_path = os.path.join(workdir, f"reference_input.{extension}")
    target_path = os.path.join(workdir, "reference.wav")
    with open(source_path, "wb") as handle:
        handle.write(raw)
    subprocess.run(
        ["ffmpeg", "-y", "-i", source_path, "-ac", "1", "-ar", "16000", target_path],
        check=True,
        capture_output=True,
    )
    return target_path


@app.post("/v1/audio/speech")
def speech(request: SpeechRequest):
    with tempfile.TemporaryDirectory() as workdir:
        try:
            reference_path = decode_reference(
                request.referenceAudio, request.referenceMimeType, workdir
            )
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"INVALID_REFERENCE_AUDIO: {exc}")

        with open(reference_path, "rb") as handle:
            reference_wav = base64.b64encode(handle.read()).decode()

        try:
            upstream = httpx.post(
                f"{UPSTREAM_URL}/v1/audio/speech",
                json={
                    "model": UPSTREAM_MODEL,
                    "input": request.input,
                    "voice": "default",
                    "response_format": "wav",
                    "reference_audio": reference_wav,
                },
                timeout=UPSTREAM_TIMEOUT,
            )
        except Exception as exc:
            raise HTTPException(status_code=502, detail=f"UPSTREAM_UNREACHABLE: {exc}")

    if upstream.status_code >= 400:
        raise HTTPException(status_code=502, detail=f"UPSTREAM_ERROR_{upstream.status_code}")

    return Response(content=upstream.content, media_type="audio/wav")


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=PORT)
