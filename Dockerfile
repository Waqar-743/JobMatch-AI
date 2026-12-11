# ---- Build the React frontend ----
FROM node:22-alpine AS frontend
WORKDIR /frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
# Same-origin API: the backend below serves this build.
ENV VITE_API_URL=""
RUN npm run build

# ---- Python API ----
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY app/ app/
COPY migrations/ migrations/
COPY alembic.ini .
COPY --from=frontend /frontend/dist frontend/dist
RUN useradd --create-home appuser
USER appuser
ENV PORT=8000
EXPOSE 8000
# One worker: live progress and rate limits are kept in process memory.
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT} --proxy-headers --forwarded-allow-ips='*'"]
