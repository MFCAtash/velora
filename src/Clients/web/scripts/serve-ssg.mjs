#!/usr/bin/env node
/**
 * Minimal static server for the prerendered build (ADR-003 PoC + local preview).
 *
 * `vite preview` always falls back to the root `index.html`; this server resolves clean
 * URLs to the per-route `index.html` emitted by `scripts/prerender.mjs`, falls back to the
 * clean `app-shell.html` (empty root) for non-prerendered routes, proxies `/api` to the
 * Catalog API, and gzips text responses. Production hosting (ADR-009) must provide the same
 * clean-URL mapping.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, request as httpRequest } from 'node:http';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { expiredCookieHeader, guardPaletteRequest } from './lib/palette-guard.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const web = resolve(here, '..');
const dist = resolve(web, 'dist');
const port = Number(process.env.PORT ?? 4173);
const host = process.env.HOST ?? '127.0.0.1';
const apiOrigin = new URL(process.env.API_ORIGIN ?? 'http://127.0.0.1:5080');

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.map': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2'
};

const compressible = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.xml', '.txt', '.map']);
const cache = new Map();

// Mirrors docker/nginx/nginx.conf so the preview and CI exercise the headers production
// serves. scripts/../../tools/security/check-headers.mjs asserts this policy.
const securityHeaders = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'strict-transport-security': 'max-age=63072000; includeSubDomains; preload',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-resource-policy': 'same-site',
  'content-security-policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
};

function withSecurityHeaders(headers) {
  return { ...securityHeaders, ...headers };
}

function loadFile(file) {
  const cached = cache.get(file);
  if (cached) return cached;

  const extension = extname(file).toLowerCase();
  const raw = readFileSync(file);
  const body = compressible.has(extension) && raw.length > 1024 ? gzipSync(raw) : null;
  const entry = {
    raw,
    gzipped: body,
    type: mimeTypes[extension] ?? 'application/octet-stream',
    compressible: compressible.has(extension)
  };
  cache.set(file, entry);
  return entry;
}

function resolveStatic(pathname) {
  let relative;
  try {
    relative = decodeURIComponent(pathname).replace(/^\/+/, '');
  } catch {
    return null;
  }

  const candidate = resolve(dist, relative);
  if (candidate !== dist && !candidate.startsWith(dist + sep)) return null;

  if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  const indexFile = resolve(candidate, 'index.html');
  if (existsSync(indexFile) && statSync(indexFile).isFile()) return indexFile;
  return null;
}

function sendStatic(request, response, file, extraHeaders = {}) {
  const entry = loadFile(file);
  const useGzip = entry.gzipped !== null && /\bgzip\b/.test(request.headers['accept-encoding'] ?? '');
  const body = useGzip ? entry.gzipped : entry.raw;
  const extension = extname(file).toLowerCase();

  response.writeHead(200, withSecurityHeaders({
    'content-type': entry.type,
    'content-length': body.length,
    'cache-control':
      extension === '.html'
        ? 'no-cache'
        : file.includes(`${sep}assets${sep}`) || file.includes(`${sep}ssg-data${sep}`)
          ? 'public, max-age=31536000, immutable'
          : 'public, max-age=3600',
    ...(entry.compressible ? { vary: 'Accept-Encoding' } : {}),
    ...(useGzip ? { 'content-encoding': 'gzip' } : {}),
    ...extraHeaders
  }));
  response.end(body);
}

// Server guard for saved palette cookies: invalid values are expired at the edge instead of
// being left for client JavaScript to ignore. Shared palette links are canonicalized below.
function paletteGuardHeaders(request, rejectedCookies) {
  if (rejectedCookies.length === 0) return {};
  const forwardedProto = String(request.headers['x-forwarded-proto'] ?? '').split(',')[0].trim();
  const secure = Boolean(request.socket.encrypted) || forwardedProto === 'https';
  return { 'set-cookie': rejectedCookies.map((name) => expiredCookieHeader(name, { secure })) };
}

function proxyApi(request, response) {
  const target = new URL(request.url ?? '/', apiOrigin);
  const upstream = httpRequest(
    {
      hostname: target.hostname,
      port: target.port || 80,
      path: target.pathname + target.search,
      method: request.method,
      headers: { ...request.headers, host: target.host }
    },
    (upstreamResponse) => {
      response.writeHead(upstreamResponse.statusCode ?? 502, upstreamResponse.headers);
      upstreamResponse.pipe(response);
    }
  );

  upstream.on('error', () => {
    response.writeHead(502, withSecurityHeaders({ 'content-type': 'application/json; charset=utf-8' }));
    response.end('{"error":"api_unreachable"}');
  });
  request.pipe(upstream);
}

const server = createServer((request, response) => {
  const url = new URL(request.url ?? '/', `http://${request.headers.host ?? `${host}:${port}`}`);
  if (url.pathname.startsWith('/api/')) {
    proxyApi(request, response);
    return;
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, withSecurityHeaders({ allow: 'GET, HEAD' }));
    response.end();
    return;
  }

  const guard = guardPaletteRequest({
    pathname: url.pathname,
    search: url.search,
    cookieHeader: request.headers.cookie
  });
  const guardHeaders = paletteGuardHeaders(request, guard.rejectedCookies);

  // Canonicalize shared Theme Studio links before serving HTML: unknown palette/recipe ids
  // are dropped and recipe/palette mismatches are corrected with a 302 redirect.
  if (guard.location) {
    response.writeHead(302, withSecurityHeaders({
      location: guard.location,
      'cache-control': 'no-store',
      ...guardHeaders
    }));
    response.end();
    return;
  }

  const spaShell = resolve(dist, 'app-shell.html');
  const file = resolveStatic(url.pathname) ?? (existsSync(spaShell) ? spaShell : resolve(dist, 'index.html'));
  sendStatic(request, response, file, guardHeaders);
});

server.listen(port, host, () => {
  console.log(`SSG preview: http://${host}:${port} (dist ${dist}; API ${apiOrigin.origin})`);
});
