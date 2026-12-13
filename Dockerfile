FROM node:24-alpine AS frontend
WORKDIR /app
RUN npm install -g pnpm@11.25.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY index.html tsconfig.json vite.config.ts ./
COPY src ./src
COPY public ./public
RUN pnpm build

FROM python:3.12-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1 MODEL_DEVICE=cpu MODEL_CPU_THREADS=2
COPY Model/requirements-api.txt ./Model/requirements-api.txt
RUN pip install --no-cache-dir torch==2.15.0 --index-url https://download.pytorch.org/whl/cpu \
    && pip install --no-cache-dir -r Model/requirements-api.txt
COPY Model/__init__.py Model/api.py Model/ranker.py Model/thermal.py ./Model/
COPY Model/saved_models/minilm_esci_light ./Model/saved_models/minilm_esci_light
COPY --from=frontend /app/dist ./dist
EXPOSE 8000
CMD ["sh", "-c", "exec uvicorn Model.api:app --host 0.0.0.0 --port ${PORT:-8000}"]
