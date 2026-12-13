FROM python:3.11-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app.py .

ENV VOXCPM_SERVER_URL=http://127.0.0.1:8090
ENV PORT=8070

EXPOSE 8070

CMD ["python", "app.py"]
