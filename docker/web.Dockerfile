# syntax=docker/dockerfile:1
# Builds the React SPA and serves it with the same nginx config used for the edge
# (static assets + reverse proxy to the API). Keep this in sync with docker/nginx/nginx.conf.

FROM node:22-alpine AS build
WORKDIR /src
ENV CI=true
RUN corepack enable

# Copy the workspace manifests first so dependency installs stay cacheable.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY src/Clients/web/package.json src/Clients/web/
COPY tools/link-check/package.json tools/link-check/
COPY tools/vehicle-data/package.json tools/vehicle-data/
RUN pnpm install --frozen-lockfile --filter @velora/web...

COPY src/Clients/web src/Clients/web
# Vehicle images + manifests served at /media and copied into dist/media by the Vite media plugin.
COPY data/media data/media
RUN pnpm --dir src/Clients/web run build

FROM nginx:1.27-alpine AS runtime
COPY docker/nginx/nginx.conf /etc/nginx/nginx.conf
COPY --from=build /src/src/Clients/web/dist /usr/share/nginx/html
EXPOSE 80
