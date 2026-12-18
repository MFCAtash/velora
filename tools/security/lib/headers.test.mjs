import assert from 'node:assert/strict';
import { test } from 'node:test';
import { headerFailures, parseCsp } from './headers.mjs';

const webHeaders = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': "camera=(), microphone=(), geolocation=()",
  'strict-transport-security': 'max-age=63072000; includeSubDomains; preload',
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-resource-policy': 'same-site',
  'content-security-policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
};

const apiHeaders = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'geolocation=(), camera=(), microphone=(), payment=(), usb=(), interest-cohort=()',
  'strict-transport-security': 'max-age=63072000; includeSubDomains; preload',
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-resource-policy': 'same-site',
  'content-security-policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
};

const lookup = (headers) => (name) => headers[name] ?? null;

test('parses CSP directives case-insensitively', () => {
  const csp = parseCsp("Default-Src 'self'; SCRIPT-SRC 'self' 'sha256-abc'");
  assert.deepEqual(csp.get('default-src'), ["'self'"]);
  assert.deepEqual(csp.get('script-src'), ["'self'", "'sha256-abc'"]);
  assert.equal(csp.get('style-src'), undefined);
});

test('accepts compliant API and web headers', () => {
  assert.deepEqual(headerFailures(lookup(apiHeaders), 'api'), []);
  assert.deepEqual(headerFailures(lookup(webHeaders), 'web'), []);
});

test('API HSTS is production-only when the checker is told it is development', () => {
  const development = { ...apiHeaders };
  delete development['strict-transport-security'];
  assert.deepEqual(headerFailures(lookup(development), 'api', { requireHsts: false }), []);
  assert.ok(headerFailures(lookup(development), 'api', { requireHsts: true }).some((failure) => failure.includes('strict-transport-security')));
});

test('reports missing headers, unsafe script sources and server leakage', () => {
  const broken = {
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'SAMEORIGIN',
    'referrer-policy': 'unsafe-url',
    'permissions-policy': '',
    'strict-transport-security': 'max-age=3600',
    server: 'Kestrel',
    'content-security-policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; frame-ancestors 'self'",
  };
  const failures = headerFailures(lookup(broken), 'web');
  assert.ok(failures.some((failure) => failure.includes('x-frame-options')));
  assert.ok(failures.some((failure) => failure.includes('referrer-policy')));
  assert.ok(failures.some((failure) => failure.includes('strict-transport-security')));
  assert.ok(failures.some((failure) => failure.includes('server')));
  assert.ok(failures.some((failure) => failure.includes("'unsafe-inline'")));
  assert.ok(failures.some((failure) => failure.includes('frame-ancestors')));
  assert.ok(failures.some((failure) => failure.includes('cross-origin-opener-policy')));
});