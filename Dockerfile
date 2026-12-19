# Stage 1: Build static frontend with Vite
FROM node:20-alpine AS builder

WORKDIR /app

ARG NPM_REGISTRY=https://registry.npmmirror.com
ENV NODE_OPTIONS="--max-old-space-size=1024"

COPY package.json package-lock.json ./
RUN npm config set registry ${NPM_REGISTRY} && npm ci --no-audit --no-fund

COPY index.html vite.config.js ./
COPY public ./public
COPY src ./src
RUN npm run build

# Stage 2: Lightweight Node.js Static + WebSocket Server (ideal for 2C2G ECS)
FROM node:20-alpine

WORKDIR /app

ARG NPM_REGISTRY=https://registry.npmmirror.com
ENV NODE_ENV=production
ENV PORT=80

COPY package.json package-lock.json ./
RUN npm config set registry ${NPM_REGISTRY} && npm ci --omit=dev --no-audit --no-fund

COPY --from=builder /app/dist ./dist
COPY server ./server

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/healthz || exit 1

CMD ["node", "server/index.js"]
