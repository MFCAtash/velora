import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

interface StorybookEntry {
  id: string;
  title: string;
  name: string;
  type?: string;
}

interface StorybookIndex {
  entries: Record<string, StorybookEntry>;
}

test('every story has no serious/critical axe violations', async ({ page, request }) => {
  const response = await request.get('/index.json');
  expect(response.ok()).toBeTruthy();
  const index = (await response.json()) as StorybookIndex;
  const stories = Object.values(index.entries).filter((entry) => entry.type !== 'docs');
  expect(stories.length).toBeGreaterThan(0);

  for (const story of stories) {
    await test.step(`${story.title} / ${story.name}`, async () => {
      await page.goto(`/iframe.html?id=${encodeURIComponent(story.id)}&viewMode=story`);
      await page.waitForSelector('#storybook-root', { state: 'attached', timeout: 30_000 });
      await page.waitForTimeout(400);

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();

      const blocking = results.violations.filter(
        (violation) => violation.impact === 'serious' || violation.impact === 'critical'
      );

      expect(
        blocking.map((violation) => ({ id: violation.id, impact: violation.impact, nodes: violation.nodes.length })),
        `serious/critical violations in story ${story.id}`
      ).toEqual([]);
    });
  }
});