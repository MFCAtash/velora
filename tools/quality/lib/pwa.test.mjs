import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  buildServiceWorkerSource,
  collectPrecacheUrls,
  computeVersion,
  writeServiceWorker
} from '../../../src/Clients/web/scripts/build-service-worker.mjs';

function makeDist() {
  const root = mkdtempSync(path.join(tmpdir(), 'velora-sw-'));
  mkdirSync(path.join(root, 'assets'));
  writeFileSync(path.join(root, 'index.html'), '<!doctype html><div id="root"></div>');
  writeFileSync(path.join(root, 'app-shell.html'), '<!doctype html><div id="root"></div>');
  writeFileSync(path.join(root, 'offline.html'), '<!doctype html><p>offline</p>');
  writeFileSync(path.join(root, 'manifest.webmanifest'), '{"name":"VELORA"}');
  writeFileSync(path.join(root, 'favicon.svg'), '<svg></svg>');
  writeFileSync(path.join(root, 'icon-192.png'), 'png');
  writeFileSync(path.join(root, 'icon-512.png'), 'png');
  writeFileSync(path.join(root, 'maskable-512.png'), 'png');
  writeFileSync(path.join(root, 'apple-touch-icon.png'), 'png');
  writeFileSync(path.join(root, 'theme-init.js'), 'document.documentElement.dataset.x="1";');
  writeFileSync(path.join(root, 'velora-watermark.svg'), '<svg></svg>');
  // The MSW worker is development-only and must never enter the precache.
  writeFileSync(path.join(root, 'mockServiceWorker.js'), 'self.addEventListener("fetch",()=>{});');
  writeFileSync(path.join(root, 'assets', 'app-abc123.js'), 'console.log(1);');
  writeFileSync(path.join(root, 'assets', 'app-def456.css'), ':root{}');
  return root;
}

test('precache contains the app shell and hashed assets only', () => {
  const dist = makeDist();
  const urls = collectPrecacheUrls(dist);
  assert.ok(urls.includes('/index.html'));
  assert.ok(urls.includes('/app-shell.html'));
  assert.ok(urls.includes('/offline.html'));
  assert.ok(urls.includes('/manifest.webmanifest'));
  assert.ok(urls.includes('/assets/app-abc123.js'));
  assert.ok(urls.includes('/assets/app-def456.css'));
  assert.ok(!urls.includes('/mockServiceWorker.js'), 'MSW worker must not be precached');
  for (const url of urls) {
    assert.ok(url.startsWith('/'), `unexpected precache URL: ${url}`);
    assert.ok(!url.startsWith('/api/'), `API responses must never be precached: ${url}`);
    assert.ok(!url.endsWith('/sw.js'), 'the service worker must not precache itself');
  }
});

test('version changes when a shell asset changes', () => {
  const dist = makeDist();
  const urls = collectPrecacheUrls(dist);
  const before = computeVersion(urls, dist);
  writeFileSync(path.join(dist, 'assets', 'app-abc123.js'), 'console.log(2);');
  const after = computeVersion(urls, dist);
  assert.notEqual(before, after);
  assert.match(before, /^[0-9a-f]{16}$/);
});

test('generated worker never intercepts /api and falls back to the shell', () => {
  const source = buildServiceWorkerSource('abc123', ['/index.html', '/offline.html']);
  assert.match(source, /velora-shell-/);
  assert.match(source, /url\.pathname\.startsWith\('\/api\/'\)/);
  assert.match(source, /caches\.match\('\/app-shell\.html'\)\) \?\? \(await caches\.match\('\/index\.html'\)\)/);
  assert.match(source, /caches\.match\('\/offline\.html'\)/);
  assert.match(source, /caches\.keys\(\)/);
  assert.doesNotMatch(source, /mockServiceWorker/);
  assert.doesNotMatch(source, /localStorage|sessionStorage|indexedDB/);
});

test('generated worker keeps the opt-in offline pack cache separate from the shell', () => {
  const source = buildServiceWorkerSource('abc123', ['/index.html', '/offline.html']);
  assert.match(source, /OFFLINE_PACK_PREFIX = 'velora-offline-pack-'/);
  assert.match(source, /name\.startsWith\('velora-shell-'\) && name !== CACHE_NAME/);
  assert.match(source, /PUBLIC_ARTICLE_ROUTE = \/\^\\\/\(\?:en\\\/\)\?articles/);
  assert.match(source, /hasActiveOfflinePack\(\)/);
  assert.match(source, /__velora_offline_pack__\/meta\.json/);
  assert.doesNotMatch(source, /caches\.delete\(name\)\s*\)\s*\)\s*\.then\(\(\) => self\.clients\.claim\(\)\)/);
});

test('writeServiceWorker creates dist/sw.js', () => {
  const dist = makeDist();
  const result = writeServiceWorker(dist);
  assert.equal(path.basename(result.target), 'sw.js');
  assert.ok(result.urls.length > 0);
});