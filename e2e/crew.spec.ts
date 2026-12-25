import type { Page } from '@playwright/test';
import { card, crewRoom, expect, phoneNumber, preorder, test } from './site.ts';

test.describe('wrong password', () => {
  test.use({ allow: [/status of 401/] });

  test('the crew room stays shut', async ({ page }) => {
    await page.goto('/crew');
    await page.getByLabel('Crew password').fill('not the password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText("That's not the password.")).toBeVisible();
    expect((await page.request.get('/api/admin/orders')).status()).toBe(401);
  });
});

test('the crew moves an order along and the buyer sees it', async ({ page }) => {
  const number = await preorder(page, phoneNumber());
  await crewRoom(page);
  await page.getByLabel('Search by order number, name or phone').fill(number);
  const row = page.getByRole('listitem').filter({ hasText: number });
  await expect(page.getByText('1 order', { exact: true })).toBeVisible();
  await row.getByRole('button', { name: 'Mark as paid' }).click();
  await row.getByRole('button', { name: 'Mark as on the way' }).click();
  await expect(row.getByRole('button', { name: 'Mark as delivered' })).toBeVisible();

  await page.goto('/order');
  await expect(page.getByText('Your jelly has left the building.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cancel this order' })).toBeHidden();

  await crewRoomAgain(page);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByLabel('Crew password')).toBeVisible();
});

test('the crew drives the auto and sells a flavour out', async ({ page }) => {
  await crewRoom(page);
  await page.getByRole('button', { name: 'Trip' }).click();
  await page.getByLabel('The auto is in').selectOption('delhi');
  await expect(page.getByText('Saved').first()).toBeVisible();
  await page.getByRole('button', { name: 'Drive to Jaipur' }).click();
  await expect(page.getByRole('button', { name: 'Drive to Kota' })).toBeVisible();
  await page.getByRole('button', { name: 'Flavours' }).click();
  const currant = page.getByRole('listitem').filter({ hasText: 'Black Currant' });
  await currant.getByRole('button', { name: 'Mark sold out' }).click();
  await expect(currant.getByRole('button', { name: 'Put back on sale' })).toBeVisible();

  await page.goto('/');
  await card(page, 'Black Currant').scrollIntoViewIfNeeded();
  await expect(card(page, 'Black Currant').getByRole('button', { name: 'Sold out' }).first()).toBeDisabled();
  await page.locator('#map').scrollIntoViewIfNeeded();
  await expect(page.getByText("Right now it's in Jaipur.")).toBeVisible();

  await crewRoomAgain(page);
  await page.getByRole('button', { name: 'Flavours' }).click();
  await currant.getByRole('button', { name: 'Put back on sale' }).click();
  await expect(currant.getByRole('button', { name: 'Mark sold out' })).toBeVisible();
});

/** Already signed in, so there is no password to type. */
async function crewRoomAgain(page: Page): Promise<void> {
  await page.goto('/crew');
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
}
