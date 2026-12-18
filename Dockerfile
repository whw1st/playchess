# Stage 1: Build static assets with Vite
FROM node:20-alpine AS builder

WORKDIR /app

# Optional China npm mirror for faster builds on Alibaba Cloud ECS
ARG NPM_REGISTRY=https://registry.npmmirror.com
ENV NODE_OPTIONS="--max-old-space-size=1024"

COPY package.json package-lock.json ./
RUN npm config set registry ${NPM_REGISTRY} && npm ci --no-audit --no-fund

COPY index.html vite.config.js ./
COPY src ./src
RUN npm run build

# Stage 2: Lightweight Nginx static server (~45MB final image, ideal for 2C2G ECS)
FROM nginx:1.27-alpine

RUN rm -f /etc/nginx/conf.d/default.conf
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/healthz || exit 1

CMD ["nginx", "-g", "daemon off;"]
