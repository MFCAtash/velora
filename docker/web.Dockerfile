# syntax=docker/dockerfile:1
# Web edge image: nginx serving the prerendered SSG build (ADR-003, option A).
#
# Prerendering fetches real catalog data from the Catalog API at build time, so `dist`
# must be produced first against a reachable API:
#   pnpm --dir src/Clients/web run build:ssg        # API_ORIGIN + SITE_ORIGIN must match Seo:BaseUrl
#   docker build -f docker/web.Dockerfile -t velora-web .
# CI runs this in the `lighthouse` job (PostgreSQL + API + build:ssg + SSR checks).
# Keep nginx.conf clean-URL resolution in sync with scripts/serve-ssg.mjs.

FROM nginx:1.27-alpine AS validate
COPY src/Clients/web/dist /usr/share/nginx/html
RUN test -f /usr/share/nginx/html/index.html \
    && test -f /usr/share/nginx/html/app-shell.html \
    && test -f /usr/share/nginx/html/ssg-manifest.json \
    && test -f /usr/share/nginx/html/vehicles/bmw-m5-g90-2026/index.html \
    || (echo "dist is not prerendered: run 'pnpm --dir src/Clients/web run build:ssg' with a reachable Catalog API first" >&2 && exit 1)

FROM nginx:1.27-alpine AS runtime
COPY docker/nginx/nginx.conf /etc/nginx/nginx.conf
COPY --from=validate /usr/share/nginx/html /usr/share/nginx/html
# Fail the image build on a broken config. Proxy targets are resolved at request time,
# so this does not require the API hostname to exist at build/startup.
RUN nginx -t
EXPOSE 80
