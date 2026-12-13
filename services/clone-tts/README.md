# Anticeil Clone TTS

Voice cloning open source untuk custom voice & community voice, tanpa OpenAI/Gemini/ElevenLabs.

## Arsitektur

```text
anticeil-chat-api (Elixir, network anticeil_activepieces)
  -> CLONE_TTS_URL = http://anticeil-clone-tts:8070
       adapter FastAPI (container anticeil-clone-tts)
       - terima referenceAudio base64 (webm/ogg/mp4/mp3/wav)
       - konversi ke WAV mono 16 kHz via ffmpeg
       - teruskan ke llama-tts-server
  -> anticeil-voxcpm-tts:8090 (GGUF VoxCPM2 via llama.cpp-omni)
```

Penting: jangan memakai `network_mode: host`. Firewall VM (chain INPUT) menolak
port host yang tidak di-whitelist, sehingga container tidak bisa mencapai service
di host. Semua service harus di network docker yang sama.

## Adapter API

`POST /v1/audio/speech`

```json
{
  "model": "voxcpm2",
  "input": "Teks yang akan diucapkan",
  "language": "id",
  "referenceAudio": "<base64 sampel suara>",
  "referenceMimeType": "audio/webm"
}
```

Respons: bytes audio `audio/wav`. `GET /health` melaporkan status upstream.

## Model server

Bobot GGUF yang dipakai (Apache-2.0, dari `DennisHuang648/VoxCPM2-GGUF`):

- `VoxCPM2-BaseLM-Q8_0.gguf` (BaseLM, ±1,7 GB)
- `VoxCPM2-Acoustic-F16.gguf` (Acoustic, ±1,7 GB)

GGUF dari `bluryar/VoxCPM-GGUF` tidak kompatibel dengan build ini
(`wrong number of tensors; expected 813, got 254`).

Build di Linux/ARM:

```bash
git clone --depth 1 https://github.com/tc-mb/llama.cpp-omni.git
cd llama.cpp-omni
cmake -B build -S . -DCMAKE_BUILD_TYPE=Release
cmake --build build -j"$(nproc)" --target llama-tts-server
```

Jika build gagal karena `duplicate explicit instantiation` di `src/llama-model-loader.cpp`
(GCC 13, `LLAMA_MAX_LAYERS` = 512), terapkan patch dari repo ini:

```bash
patch -p1 < ../services/clone-tts/patches/llama-model-loader-duplicate-instantiation.patch
cmake --build build -j"$(nproc)" --target llama-tts-server
```

Jalankan model server sebagai container (port 8090 hanya di network docker):

```bash
docker run -d --name anticeil-voxcpm-tts --restart unless-stopped \
  --network anticeil_activepieces \
  -v /home/ubuntu/llama.cpp-omni/build/bin:/home/ubuntu/llama.cpp-omni/build/bin:ro \
  -v /home/ubuntu/voxcpm-gguf:/models:ro \
  anticeil-voxcpm-tts \
  /home/ubuntu/llama.cpp-omni/build/bin/llama-tts-server \
  --voxcpm2-base-lm /models/VoxCPM2-BaseLM-Q8_0.gguf \
  --voxcpm2-acoustic /models/VoxCPM2-Acoustic-F16.gguf \
  --voxcpm2-n-gpu-layers 0 --host 0.0.0.0 --port 8090 -t 2
```

Image `anticeil-voxcpm-tts` cukup `ubuntu:24.04` + `libgomp1` (glibc harus sama dengan host).

Adapter:

```bash
cd services/clone-tts
docker compose up -d --build
```

Env di `anticeil-chat-api`:

```
CLONE_TTS_URL=http://anticeil-clone-tts:8070
CLONE_TTS_MODEL=voxcpm2
CLONE_TTS_TIMEOUT_MS=600000
```

`deploy-api.yml` sudah mengisi `CLONE_TTS_URL` dan `CLONE_TTS_TIMEOUT_MS` otomatis.

## Performa terukur (VM ARM 2 vCPU, CPU-only)

- TTS biasa: audio 4,16 dtk → 186 dtk proses (RTF ±45x)
- Cloning: audio 1,76 dtk → 100 dtk proses (RTF ±57x)

Cocok untuk pembuatan klip suara pendek; **tidak** untuk Live Dub realtime.
Kokoro tetap default untuk suara preset.
