FROM python:3.11-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends libsndfile1 \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app.py .

ENV KOKORO_MODEL_PATH=/models/kokoro-v1.0.onnx
ENV KOKORO_VOICES_PATH=/models/voices-v1.0.bin
ENV KOKORO_CACHE_DIR=/cache
ENV PORT=8880

EXPOSE 8880

CMD ["python", "app.py"]
