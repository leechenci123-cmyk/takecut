FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    HF_HOME=/data/hf \
    TAKECUT_HOST=0.0.0.0 \
    PORT=7860 \
    TAKECUT_PUBLIC=1 \
    TAKECUT_DEVICE=cpu \
    TAKECUT_MAX_SECONDS=300 \
    TAKECUT_MAX_UPLOAD_MB=64 \
    TAKECUT_MAX_PROJECTS=20

RUN apt-get update && \
    apt-get install -y --no-install-recommends ffmpeg && \
    rm -rf /var/lib/apt/lists/*

RUN useradd -m -u 1000 user && \
    mkdir -p /app /data/hf /data/projects && \
    chown -R user:user /app /data

WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

USER user

# Pre-cache the CPU-friendly Whisper "small" model so first transcription starts immediately.
RUN python -c "from faster_whisper import WhisperModel; WhisperModel('small', device='cpu', compute_type='int8')"

COPY --chown=user:user . .

EXPOSE 7860

CMD ["sh", "-c", "python -m takecut --host 0.0.0.0 --port ${PORT:-7860} --public --data-dir /data/projects"]
