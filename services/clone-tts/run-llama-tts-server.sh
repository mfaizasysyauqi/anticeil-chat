#!/usr/bin/env bash
set -euo pipefail

BIN_DIR="${BIN_DIR:-$HOME/llama.cpp-omni/build/bin}"
MODEL_DIR="${MODEL_DIR:-$HOME/voxcpm-gguf}"
BASE_LM="${BASE_LM:-$MODEL_DIR/voxcpm2-q4_k.gguf}"
ACOUSTIC="${ACOUSTIC:-$MODEL_DIR/voxcpm2-q4_k-audiovae-f16.gguf}"
PORT="${PORT:-8090}"

exec "$BIN_DIR/llama-tts-server" \
  --voxcpm2-base-lm "$BASE_LM" \
  --voxcpm2-acoustic "$ACOUSTIC" \
  --port "$PORT" \
  "$@"
