# Game server image. Build from the repo root (the server needs the shared package):
#   docker build -f server/Dockerfile .
# or use Docker Compose: docker compose up --build
FROM node:24-slim AS deps
WORKDIR /app
# Corepack would otherwise ask before downloading pnpm, which blocks a non-interactive build
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
# Only the manifests first, so dependency installs are cached between code changes
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY shared/package.json shared/
COPY server/package.json server/
RUN pnpm install --frozen-lockfile --prod --filter "@taxibe/server..."

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=deps /app ./
COPY shared/src shared/src
COPY shared/config shared/config
COPY shared/data shared/data
COPY server/src server/src
# Game server port (shared/config/server/network.json defaultPort, or SERVER_PORT)
EXPOSE 2567
# Never run as root
USER node
CMD ["node", "server/src/index.ts"]
