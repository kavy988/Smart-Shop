FROM node:24-alpine AS frontend
WORKDIR /app
RUN npm install -g pnpm@11.25.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY app ./app
RUN pnpm build

FROM python:3.12-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1 MODEL_DEVICE=cpu MODEL_CPU_THREADS=2
COPY environment/requirements.txt ./environment/requirements.txt
RUN pip install --no-cache-dir -r environment/requirements.txt
COPY backend ./backend
COPY Model/saved_models/minilm_esci_light ./Model/saved_models/minilm_esci_light
COPY --from=frontend /app/app/dist ./app/dist
EXPOSE 8000
CMD ["sh", "-c", "exec uvicorn backend.api:app --host 0.0.0.0 --port ${PORT:-8000}"]
