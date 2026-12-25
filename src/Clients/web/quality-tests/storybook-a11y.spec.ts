import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

interface StorybookEntry {
  id: string;
  title: string;
  name: string;
  type?: string;
}

interface StorybookIndex {
  entries: Record<string, StorybookEntry>;
}

interface StorybookScenario {
  name: string;
  theme: string;
  locale: 'fa' | 'en';
  dir: 'rtl' | 'ltr';
}

/**
 * The default Storybook globals are Persian/RTL + Obsidian Gold. These scenarios prove the
 * same stories also pass axe in English/LTR and in both light palettes; the decorator reads
 * the same toolbar globals from the iframe URL, so the assertions below catch a silently
 * ignored `globals` parameter.
 */
const scenarios: StorybookScenario[] = [
  { name: 'Persian, Obsidian (default)', theme: 'obsidian', locale: 'fa', dir: 'rtl' },
  { name: 'English, Pearl Daylight (light)', theme: 'pearl-daylight', locale: 'en', dir: 'ltr' },
  { name: 'Persian, Ivory Sand (light)', theme: 'ivory-sand', locale: 'fa', dir: 'rtl' }
];

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function waitForStorybookAxeIdle(page: Page): Promise<void> {
  // The Storybook a11y addon auto-runs axe inside the preview iframe. Wait for
  // that run to finish so our explicit AxeBuilder pass does not collide with it.
  await page.waitForFunction(
    () => {
      const axe = (window as unknown as { axe?: { _running?: boolean } }).axe;
      return !axe || axe._running !== true;
    },
    undefined,
    { timeout: 30_000 }
  );
}

async function analyzeStory(page: Page) {
  // The addon's auto-run can start just after our idle check and before the
  // explicit run; axe rejects a concurrent run, so retry that transient race.
  for (let attempt = 0; ; attempt += 1) {
    await waitForStorybookAxeIdle(page);
    try {
      return await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!message.includes('Axe is already running') || attempt >= 5) throw error;
      await page.waitForTimeout(250 * (attempt + 1));
    }
  }
}

async function storyUrl(page: Page, storyId: string, scenario: StorybookScenario): Promise<string> {
  const params = new URLSearchParams({ id: storyId, viewMode: 'story' });
  if (scenario.theme !== 'obsidian' || scenario.locale !== 'fa') {
    params.set('globals', `theme:${scenario.theme};locale:${scenario.locale}`);
  }
  return `/iframe.html?${params.toString()}`;
}

for (const scenario of scenarios) {
  test(`every story has no serious/critical axe violations — ${scenario.name}`, async ({ page, request }) => {
    // Every story in the index is visited sequentially in this scenario, so the
    // per-test budget scales with the Storybook surface rather than the 90s
    // default meant for a single story.
    test.setTimeout(300_000);
    const response = await request.get('/index.json');
    expect(response.ok()).toBeTruthy();
    const index = (await response.json()) as StorybookIndex;
    const stories = Object.values(index.entries).filter((entry) => entry.type !== 'docs');
    expect(stories.length).toBeGreaterThan(0);

    for (const story of stories) {
      await test.step(`${story.title} / ${story.name}`, async () => {
        await page.goto(await storyUrl(page, story.id, scenario));
        await page.waitForSelector('#storybook-root', { state: 'attached', timeout: 30_000 });
        await page.waitForTimeout(400);

        await expect
          .poll(() =>
            page.evaluate(() => ({
              theme: document.documentElement.dataset.theme,
              lang: document.documentElement.lang,
              dir: document.documentElement.dir
            }))
          )
          .toEqual({ theme: scenario.theme, lang: scenario.locale, dir: scenario.dir });

        const results = await analyzeStory(page);

        const blocking = results.violations.filter(
          (violation) => violation.impact === 'serious' || violation.impact === 'critical'
        );

        expect(
          blocking.map((violation) => ({
            id: violation.id,
            impact: violation.impact,
            nodes: violation.nodes.map((node) => ({ target: node.target.join(' '), summary: node.failureSummary }))
          })),
          `serious/critical violations in story ${story.id} (${scenario.name})`
        ).toEqual([]);
      });
    }
  });
}
