#!/usr/bin/env node
// Verifies the security headers actually sent by the running API and the SSG preview.
//
// Usage:
//   node tools/security/check-headers.mjs [--api http://127.0.0.1:5080] [--web http://127.0.0.1:4173]
//        [--media https://cdn.example.com/media/processed/example.webp] [--api-env development|production]
//
// API HSTS is emitted only outside Development, so local/CI runs (which boot the API in
// Development) must declare that explicitly; the default stays strict (production).
// The preview server mirrors the nginx edge headers so this gate exercises the same policy
// locally and in CI. It does not replace a full DAST scan; see docs/security/quality-gates.md.
import { headerFailures } from './lib/headers.mjs';

function parseArguments(argv) {
  const options = {
    api: process.env.VELORA_API_URL ?? 'http://127.0.0.1:5080',
    web: process.env.VELORA_WEB_URL ?? null,
    media: process.env.VELORA_MEDIA_URL ?? null,
    apiEnv: 'production',
  };
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === '--api') options.api = argv[++index];
    else if (argv[index] === '--web') options.web = argv[++index];
    else if (argv[index] === '--media') options.media = argv[++index];
    else if (argv[index] === '--no-web') options.web = null;
    else if (argv[index] === '--api-env') options.apiEnv = argv[++index];
    else throw new Error(`unknown argument: ${argv[index]}`);
  }
  if (!['development', 'production'].includes(options.apiEnv)) {
    throw new Error('--api-env must be "development" or "production"');
  }
  return options;
}

const apiPaths = ['/health/live', '/api/v1/catalog/vehicles?page=1&pageSize=1'];
// Documents plus real static assets: the SPA HTML shell, the unhashed bootstrap script, the
// PWA manifest and offline fallback all travel through the same nginx/edge header policy.
const webPaths = ['/', '/en', '/theme-init.js', '/manifest.webmanifest', '/offline.html'];

async function inspectSurface(name, origin, paths, requireHsts) {
  const failures = [];
  for (const path of paths) {
    const url = new URL(path, origin).href;
    let response;
    try {
      response = await fetch(url, { redirect: 'manual' });
    } catch (error) {
      failures.push(`${name} ${path}: request failed (${error.message})`);
      console.error(`security-headers: FAIL ${name} ${path} — ${error.message}`);
      continue;
    }
    const headers = new Map([...response.headers].map(([key, value]) => [key.toLowerCase(), value]));
    const pathFailures = headerFailures((header) => headers.get(header) ?? null, name, { requireHsts });
    if (!response.ok) pathFailures.push(`${name} ${path}: expected 2xx, got ${response.status}`);

    if (pathFailures.length === 0) {
      console.log(`security-headers: OK   ${name} ${path} (${response.status})`);
    } else {
      for (const failure of pathFailures) {
        console.error(`security-headers: FAIL ${path}: ${failure}`);
        failures.push(failure);
      }
    }
  }
  return failures;
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  const failures = [];

  const requireApiHsts = options.apiEnv !== 'development';
  if (!requireApiHsts) console.log('security-headers: API HSTS skipped (--api-env development)');
  failures.push(...(await inspectSurface('api', options.api, apiPaths, requireApiHsts)));
  if (options.web) failures.push(...(await inspectSurface('web', options.web, webPaths, true)));
  else console.log('security-headers: web surface skipped (pass --web <origin> to check it)');

  if (options.media) {
    // Media is checked at its real origin (CloudFront/CDN or the local /media/processed path)
    // because static media can be served outside the SPA's header location.
    const parsed = new URL(options.media);
    failures.push(...(await inspectSurface('media', parsed.origin, [parsed.pathname + parsed.search], true)));
  } else {
    console.log('security-headers: media surface skipped (pass --media <url> to check it)');
  }

  if (failures.length > 0) {
    console.error(`security-headers: FAIL (${failures.length} problem(s))`);
    process.exit(1);
  }
  console.log('security-headers: OK');
}

main();