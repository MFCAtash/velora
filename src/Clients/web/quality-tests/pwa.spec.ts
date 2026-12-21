import { expect, test } from '@playwright/test';

interface CacheSnapshot {
  name: string;
  urls: string[];
}

test('service worker controls the app and precaches the shell only', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => navigator.serviceWorker?.controller != null, undefined, { timeout: 45_000 });

  const caches = await page.evaluate(async (): Promise<CacheSnapshot[]> => {
    const names = await window.caches.keys();
    const shellNames = names.filter((name) => name.startsWith('velora-shell-'));
    return Promise.all(
      shellNames.map(async (name) => {
        const cache = await window.caches.open(name);
        const requests = await cache.keys();
        return { name, urls: requests.map((request) => new URL(request.url).pathname) };
      })
    );
  });

  expect(caches).toHaveLength(1);
  const [shell] = caches;
  expect(shell.name).toMatch(/^velora-shell-[0-9a-f]{16}$/);
  expect(shell.urls).toContain('/index.html');
  expect(shell.urls).toContain('/offline.html');
  expect(shell.urls.some((url) => url.startsWith('/assets/') && url.endsWith('.js'))).toBeTruthy();
  expect(shell.urls.some((url) => url.startsWith('/assets/') && url.endsWith('.css'))).toBeTruthy();
  expect(shell.urls).not.toContain('/mockServiceWorker.js');
  expect(shell.urls.filter((url) => url.startsWith('/api/'))).toEqual([]);
});

test('offline navigation falls back to the cached app shell', async ({ page, context }) => {
  await page.goto('/');
  await page.waitForFunction(() => navigator.serviceWorker?.controller != null, undefined, { timeout: 45_000 });

  await context.setOffline(true);
  try {
    const response = await page.goto('/en/catalog');
    expect(response?.ok()).toBeTruthy();
    await expect(page.locator('body')).toBeVisible();
    // The shell is served from the cache, not the network error page.
    await expect(page.locator('text=ERR_INTERNET_DISCONNECTED')).toHaveCount(0);
  } finally {
    await context.setOffline(false);
  }
});

test('activate removes old versioned caches', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => navigator.serviceWorker?.controller != null, undefined, { timeout: 45_000 });

  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    await registration?.unregister();
    await window.caches.open('velora-shell-stale-version');
  });

  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker?.controller != null, undefined, { timeout: 45_000 });

  const names = await page.evaluate(() => window.caches.keys());
  expect(names.filter((name) => name === 'velora-shell-stale-version')).toEqual([]);
});