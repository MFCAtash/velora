import { expect, type Locator, type Page } from '@playwright/test';

/** Page object for the marketplace home. */
export class MarketplacePage {
  readonly page: Page;
  readonly heroTitle: Locator;
  readonly catalog: Locator;
  readonly marketplace: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heroTitle = page.getByRole('heading', { level: 1 });
    this.catalog = page.locator('#catalog');
    this.marketplace = page.locator('#marketplace');
  }

  async goto(): Promise<void> {
    await this.page.goto('/');
  }

  async expectHome(): Promise<void> {
    await expect(this.heroTitle).toBeVisible();
    await expect(this.catalog).toBeVisible();
  }
}

/** Page object for 404. */
export class NotFoundPage {
  readonly page: Page;
  readonly title: Locator;

  constructor(page: Page) {
    this.page = page;
    this.title = page.getByRole('heading', { level: 1, name: '404' });
  }

  async goto(path: string): Promise<void> {
    await this.page.goto(path);
  }

  async expectNotFound(): Promise<void> {
    await expect(this.title).toBeVisible();
  }
}
