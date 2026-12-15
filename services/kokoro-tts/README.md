# Anticeil Kokoro TTS

Service TTS Kokoro-82M (ONNX, CPU) untuk suara preset Copilot/Live Dub.
Dipakai `anticeil-chat-api` lewat `KOKORO_TTS_URL`.

## API

OpenAI-compatible `POST /v1/audio/speech`:

```json
{
  "model": "kokoro",
  "input": "Teks yang diucapkan",
  "voice": "af_heart",
  "speed": 1.0,
  "response_format": "wav"
}
```

Respons: bytes audio `audio/wav`. `GET /health` melaporkan status model.

## Cache audio

Hasil sintesis disimpan di disk (`KOKORO_CACHE_DIR`, default `/cache`) dengan key
hash dari `voice|lang|speed|text`. Request yang sama (mis. pratinjau suara) hanya
disintesis sekali, setelah itu dibaca dari cache. Cache dibatasi
`KOKORO_CACHE_MAX_BYTES` (default 512 MB) dan entri terlama dihapus otomatis saat
melewati batas. Header respons `X-Kokoro-Cache: hit|miss` menunjukkan asalnya.
Set `KOKORO_CACHE=0` untuk mematikan cache.

## Model

- `kokoro-v1.0.onnx` (±311 MB)
- `voices-v1.0.bin` (±27 MB)

Diunduh dari release `thewh1teagle/kokoro-onnx` (`model-files-v1.0`) ke
`/home/ubuntu/kokoro-models` di VM, lalu di-mount ke container.

## Menjalankan

```bash
cd services/kokoro-tts
docker compose up -d --build
```

Env di `anticeil-chat-api`:

```
KOKORO_TTS_URL=http://anticeil-kokoro-tts:8880
```

`deploy-api.yml` sudah mengisi nilai itu otomatis.

## Catatan

- Kokoro-82M terutama mendukung English; voice lain memakai G2P sesuai prefix
  voice (`f` French, `j` Japanese, dst). Bahasa Indonesia belum didukung resmi
  oleh Kokoro - gunakan VoxCPM2 (`services/clone-tts`) untuk kualitas Indonesia.
- ONNX CPU: jauh lebih cepat daripada VoxCPM2 dan cocok untuk realtime.
