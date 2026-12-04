# syntax=docker/dockerfile:1
# Build context: gốc repo — docker build -f apps/web/Dockerfile .
ARG NODE_IMAGE=node:22-slim@sha256:de170b39439eb0e5a3444ad7d60b015614a381e10fecae2e30ec9e735122f38d
ARG NGINX_IMAGE=nginxinc/nginx-unprivileged:1.29-alpine-slim@sha256:59678856b05324b7f6371f26eb1520be7fcd8bdc8ab380fc4913db8503e5a842

# ---------------------------------------------------------------------------
# Stage 1: build SPA tĩnh bằng Vite
# ---------------------------------------------------------------------------
FROM ${NODE_IMAGE} AS build
# Compile cache của Node (Corepack bật) ghi file không tất định → phá tính tái lập digest.
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 NODE_DISABLE_COMPILE_CACHE=1
WORKDIR /app
RUN corepack enable

COPY package.json yarn.lock .yarnrc.yml ./
COPY .yarn/patches .yarn/patches
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/worker/package.json apps/worker/
COPY packages/contracts/package.json packages/contracts/
COPY packages/crypto/package.json packages/crypto/
COPY packages/web-push/package.json packages/web-push/
RUN yarn workspaces focus @angia/web

COPY tsconfig.base.json ./
COPY packages/contracts packages/contracts
COPY apps/web apps/web
RUN yarn workspace @angia/contracts build && yarn workspace @angia/web build

# ---------------------------------------------------------------------------
# Stage 2: nginx không đặc quyền phục vụ file tĩnh (API do Caddy định tuyến riêng)
# ---------------------------------------------------------------------------
FROM ${NGINX_IMAGE} AS runtime
LABEL org.opencontainers.image.source=https://github.com/trinhquocthinh/angia
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
COPY legal/terms.md /usr/share/nginx/html/legal/
COPY legal/privacy.md /usr/share/nginx/html/legal/
COPY legal/terms-v0-1-draft.md /usr/share/nginx/html/legal/
COPY legal/privacy-v0-1-draft.md /usr/share/nginx/html/legal/
COPY legal/terms-v0-2-draft.md /usr/share/nginx/html/legal/
COPY legal/privacy-v0-2-draft.md /usr/share/nginx/html/legal/
COPY legal/terms-v1-0.md /usr/share/nginx/html/legal/
COPY legal/privacy-v1-0.md /usr/share/nginx/html/legal/
COPY legal/terms-v1-1.md /usr/share/nginx/html/legal/
COPY legal/privacy-v1-1.md /usr/share/nginx/html/legal/
USER 10001:0
EXPOSE 8080
