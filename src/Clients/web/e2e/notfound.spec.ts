import { test } from '@playwright/test';
import { NotFoundPage } from './pages/MarketplacePage';

test('unknown route renders 404', async ({ page }) => {
  const notFound = new NotFoundPage(page);
  await notFound.goto('/this-route-does-not-exist');
  await notFound.expectNotFound();
});
