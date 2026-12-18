#!/usr/bin/env node
// DAST-lite: deterministic, unauthenticated probes against the running API and preview.
//
// It is deliberately narrow and safe (GET/POST with inert payloads). It covers the
// regressions that matter most for this app: missing authz on private routes, stack-trace
// leakage, reflected script injection, path traversal out of the static root, CORS
// wildcards and RFC 9457 handling for unknown APIs. A full ZAP/staging scan is still
// required before launch (docs/security/quality-gates.md).
//
// Usage:
//   node tools/security/dast-lite.mjs [--api http://127.0.0.1:5080] [--web http://127.0.0.1:4173]
import { headerFailures } from './lib/headers.mjs';

function parseArguments(argv) {
  const options = {
    api: process.env.VELORA_API_URL ?? 'http://127.0.0.1:5080',
    web: process.env.VELORA_WEB_URL ?? null,
  };
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === '--api') options.api = argv[++index];
    else if (argv[index] === '--web') options.web = argv[++index];
    else if (argv[index] === '--no-web') options.web = null;
    else throw new Error(`unknown argument: ${argv[index]}`);
  }
  return options;
}

async function request(url, init = {}) {
  const response = await fetch(url, {
    redirect: 'manual',
    signal: AbortSignal.timeout(15_000),
    ...init,
  });
  const text = (await response.text()).slice(0, 200_000);
  const headers = new Map([...response.headers].map(([key, value]) => [key.toLowerCase(), value]));
  return { status: response.status, headers, text };
}

function report(results, name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`dast-lite: ${ok ? 'OK  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
}

function hasHeaderLeak(text) {
  return /(Exception|StackTrace|Npgsql|ConnectionStrings|Password=velora)/i.test(text);
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  const results = [];
  const api = options.api.replace(/\/+$/, '');
  const web = options.web?.replace(/\/+$/, '');

  const privateRoutes = [
    '/api/v1/auth/me',
    '/api/v1/audit/events',
    '/api/v1/commerce/sales/leads/export.csv',
    '/api/v1/catalog/me/collections',
  ];
  for (const route of privateRoutes) {
    const response = await request(`${api}${route}`);
    report(results, `private route ${route} requires auth`, response.status === 401 || response.status === 403, `status ${response.status}`);
    report(results, `private route ${route} leaks no internals`, !hasHeaderLeak(response.text));
  }

  const unknown = await request(`${api}/api/v1/definitely-not-a-route`);
  report(results, 'unknown API route is RFC 9457 404', unknown.status === 404 && (unknown.headers.get('content-type') ?? '').includes('application/problem+json'), `status ${unknown.status}`);
  report(results, 'unknown API route leaks no internals', !hasHeaderLeak(unknown.text));

  const malformed = await request(`${api}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{"email":',
  });
  report(results, 'malformed JSON is rejected without 5xx', malformed.status >= 400 && malformed.status < 500, `status ${malformed.status}`);
  report(results, 'malformed JSON leaks no internals', !hasHeaderLeak(malformed.text));

  const xssPayload = '<script>alert(1)</script>';
  const suggestions = await request(`${api}/api/v1/catalog/vehicles/search/suggestions?q=${encodeURIComponent(xssPayload)}`);
  report(results, 'search suggestions answer without 5xx', suggestions.status >= 200 && suggestions.status < 500, `status ${suggestions.status}`);
  report(results, 'search suggestions never reflect raw script', !suggestions.text.toLowerCase().includes(xssPayload.toLowerCase()));

  const cors = await request(`${api}/api/v1/catalog/vehicles?page=1&pageSize=1`, {
    headers: { origin: 'https://evil.example' },
  });
  const allowOrigin = cors.headers.get('access-control-allow-origin');
  report(results, 'CORS never allows an arbitrary origin', allowOrigin !== '*' && allowOrigin !== 'https://evil.example', `access-control-allow-origin=${allowOrigin ?? 'absent'}`);

  const traversalApi = await request(`${api}/api/v1/catalog/vehicles/..%2F..%2F..%2Fappsettings.json`);
  report(results, 'API path traversal is not served', traversalApi.status !== 200 && !traversalApi.text.includes('ConnectionStrings'), `status ${traversalApi.status}`);

  if (web) {
    const traversalWeb = await request(`${web}/assets/..%2F..%2F..%2Fpackage.json`);
    const escaped = !traversalWeb.text.includes('devDependencies') && !traversalWeb.text.includes('"@lhci/cli"');
    report(results, 'web path traversal stays inside dist', escaped, `status ${traversalWeb.status}`);

    const home = await request(`${web}/`);
    report(results, 'preview home serves HTML with security headers', home.status === 200 && (home.headers.get('content-type') ?? '').includes('text/html') && headerFailures((name) => home.headers.get(name) ?? null, 'web', { requireHsts: true }).length === 0, `status ${home.status}`);

    const missing = await request(`${web}/this-route-does-not-exist`);
    report(results, 'unknown web route serves the SPA shell (no directory listing)', missing.status === 200 && !missing.text.toLowerCase().includes('index of /'), `status ${missing.status}`);
  } else {
    console.log('dast-lite: web surface skipped (pass --web <origin> to check it)');
  }

  const failures = results.filter((result) => !result.ok);
  if (failures.length > 0) {
    console.error(`dast-lite: FAIL (${failures.length} of ${results.length} checks)`);
    process.exit(1);
  }
  console.log(`dast-lite: OK (${results.length} checks)`);
}

main().catch((error) => {
  console.error(`dast-lite: ERROR ${error.stack ?? error.message}`);
  process.exit(1);
});