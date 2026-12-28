import { expect, test } from '@playwright/test';
import { applyExperienceCookie, applyFixedTheme, waitForStablePage } from './support';

const BLURHASH = 'LGF5]+Yk^6#M@-5c,1J5@[or[Q6.';

test('vehicle cards consume processed media variants, accent colour and decoded BlurHash', async ({ page }) => {
  await applyFixedTheme(page);
  await applyExperienceCookie(page);

  await page.addInitScript((blurhash: string) => {
    const original = window.fetch.bind(window);
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url =
        typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      const response = await original(input, init);
      if (
        response.ok &&
        url.includes('/api/v1/catalog/vehicles?') &&
        !url.includes('/search/') &&
        !url.includes('/by-slug/')
      ) {
        const payload = (await response.clone().json()) as {
          items?: Array<{ image?: Record<string, unknown> | null }>;
        };
        const first = payload.items?.[0];
        if (first?.image) {
          first.image = {
            ...first.image,
            accentColor: '#123456',
            blurhash,
            exifRemoved: true,
            variants: {
              sm: { src: '/favicon.svg?variant=240', width: 240, height: 160 },
              md: { src: '/favicon.svg?variant=640', width: 640, height: 420 },
              lg: { src: '/favicon.svg?variant=1080', width: 1080, height: 700 }
            }
          };
        }
        return new Response(JSON.stringify(payload), {
          status: response.status,
          headers: response.headers
        });
      }
      return response;
    };
  }, BLURHASH);

  await page.goto('/en');
  await waitForStablePage(page);

  const firstCard = page.locator('.vehicle-card').first();
  const media = firstCard.locator('.vehicle-media');
  await expect(media).toHaveAttribute('data-exif-removed', 'true');
  await expect(media).toHaveAttribute('style', /--media-accent:\s*#123456/i);
  const image = media.locator('img:not(.media-blurhash)').first();
  await expect(image).toHaveAttribute('srcset', /\/favicon\.svg\?variant=240 240w/);
  await expect(image).toHaveAttribute('srcset', /\/favicon\.svg\?variant=1080 1080w/);
  await expect(image).toHaveAttribute('src', '/favicon.svg?variant=1080');

  const placeholder = media.locator('img.media-blurhash');
  await expect(placeholder).toHaveCount(1, { timeout: 5_000 });
  await expect(placeholder).toHaveAttribute('src', /^data:image\/png;base64,/);
  await expect(placeholder).toHaveAttribute('aria-hidden', 'true');
});
