# syntax=docker/dockerfile:1

# ---------- 前端构建 ----------
FROM node:20-alpine AS web
WORKDIR /web
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.ts tsconfig.json tsconfig.app.json tsconfig.node.json tailwind.config.js postcss.config.js ./
COPY src ./src
COPY public ./public
RUN npm run build

# ---------- FastAPI 运行时 ----------
FROM python:3.13-slim
ENV PYTHONUNBUFFERED=1
WORKDIR /app/server

COPY server/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY server/ ./
COPY --from=web /web/dist /app/dist
COPY --from=web /web/src/assets /app/src/assets

EXPOSE 8000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
