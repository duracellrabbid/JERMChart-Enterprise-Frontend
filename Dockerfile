# Multi-stage hardened rootless container for JERMChart Enterprise Frontend
FROM node:22-alpine AS builder

WORKDIR /app

# Copy package manifests for outer shell and submodule
COPY package.json package-lock.json ./
COPY client/package.json client/package-lock.json ./client/

# Install dependencies in client submodule and outer shell
RUN npm --prefix client ci
RUN npm ci

# Copy full application sources (including client submodule)
COPY client/ ./client/
COPY public/ ./public/
COPY tsconfig.json vite.config.ts eslint.config.js index.html super-admin.html ./
COPY src/ ./src/

# Compile production bundle
RUN npm run build

# Stage 2: Minimal rootless Nginx server
FROM nginx:alpine

# Copy custom Nginx configuration with SPA fallback and API reverse proxy
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy compiled frontend assets from builder
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=10s --timeout=3s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
