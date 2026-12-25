import { randomInt } from 'node:crypto';
import type { Campaign } from '@by/shared';
import { expect, test as base, type Page } from '@playwright/test';

/** Only opens the throwaway server that the tests start. */
export const ADMIN_PASSWORD = 'e2e-crew-password';

const address = () => [10, randomInt(256), randomInt(256), randomInt(1, 255)].join('.');

/**
 * Every test visits from its own network address and fails on anything the
 * browser complains about: script errors, blocked content, missing files.
 */
export const test = base.extend<{ complaints: string[]; allow: RegExp[] }>({
  extraHTTPHeaders: async ({}, use) => use({ 'x-forwarded-for': address() }),
  /** Complaints a test causes on purpose. */
  allow: [[], { option: true }],
  complaints: [
    async ({ page, allow }, use) => {
      const complaints: string[] = [];
      page.on('pageerror', (error) => complaints.push(error.message));
      page.on('console', (message) => {
        // Safari's words for a request that was still running when the visitor left the page.
        const cutOff = /\/api\/\w+ due to access control checks/.test(message.text());
        if (message.type() === 'error' && !cutOff) complaints.push(message.text());
      });
      await use(complaints);
      expect(complaints.filter((text) => !allow.some((pattern) => pattern.test(text)))).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export const phoneNumber = () => `9${String(randomInt(1e9)).padStart(9, '0')}`;

export const counter = (page: Page) => page.getByRole('banner').getByText(/pre-orders?$/).first();
export async function preorders(page: Page): Promise<number> {
  const { preorders: n } = (await (await page.request.get('/api/campaign')).json()) as Campaign;
  return n;
}

export const card = (page: Page, flavour: string) => page.getByRole('article', { name: flavour, exact: true });

/** Buys one box of Orange through the pages, like a visitor, and returns the order number. */
export async function preorder(page: Page, phone: string): Promise<string> {
  await page.goto('/#pouches');
  await card(page, 'Orange').getByRole('button', { name: /^Pre-order/ }).first().click();
  await card(page, 'Orange').getByRole('link', { name: 'Go to checkout' }).first().click();
  await fillDetails(page, phone);
  await page.getByRole('button', { name: /^Place pre-order/ }).click();
  await expect(page).toHaveURL(/\/order$/);
  return orderNumber(page);
}

export async function orderNumber(page: Page): Promise<string> {
  return page.getByText(/^NK-[0-9A-Z]{6}$/).first().innerText();
}

export async function fillDetails(page: Page, phone: string): Promise<void> {
  await page.getByLabel('Full name').fill('Asha Rao');
  await page.getByLabel('Mobile number').fill(phone);
  await page.getByLabel('House, street and area').fill('12 MG Road');
  await page.getByLabel('PIN code').fill('411001');
  await page.getByLabel('City or town').fill('Pune');
  await page.getByLabel('State', { exact: true }).selectOption('Maharashtra');
}

export async function crewRoom(page: Page): Promise<void> {
  await page.goto('/crew');
  await page.getByLabel('Crew password').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Crew room' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
}

/** Shows the page as it will look with other numbers, by changing the server's answer on its way in. */
export async function pretend(page: Page, change: () => Partial<Campaign>): Promise<void> {
  await page.route('**/api/campaign', async (route) => {
    // Playwright can't unpack zstd, which Firefox asks for first.
    const response = await route.fetch({ headers: { ...route.request().headers(), 'accept-encoding': 'gzip' } });
    await route.fulfill({ response, json: { ...((await response.json()) as Campaign), ...change() } });
  });
}

/** The section starts right below the header, with the whole page drawn. Drawing it late moves what's below. */
export async function landedOn(page: Page, section: 'map' | 'pouches' | 'dares'): Promise<void> {
  await expect(page.getByRole('region', { name: 'The dare wall' }).getByRole('article').first()).toBeAttached();
  const gap = () =>
    page.evaluate((id) => {
      const [top, header] = [document.getElementById(id), document.querySelector('header')].map((e) => e?.getBoundingClientRect());
      return top && header ? top.top - header.bottom : NaN;
    }, section);
  await expect.poll(gap, { message: `the gap between the header and #${section}` }).toBeGreaterThanOrEqual(0);
  await expect.poll(gap, { message: `the gap between the header and #${section}` }).toBeLessThan(30);
}
