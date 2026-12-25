import { card, counter, expect, fillDetails, orderNumber, phoneNumber, preorder, preorders, test } from './site.ts';

test('a visitor reserves a box, finds it again and cancels it', async ({ page }) => {
  const before = await preorders(page);
  const phone = phoneNumber();
  await page.goto('/#pouches');

  const orange = card(page, 'Orange');
  await orange.getByRole('button', { name: /^Pre-order/ }).first().click();
  await expect(orange.getByText('In your jhola!')).toBeVisible();
  await orange.getByRole('button', { name: 'One Orange box more' }).click();
  await expect(orange.getByText('2 boxes of Orange')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Cart, 2 boxes' })).toBeVisible();
  await orange.getByRole('link', { name: 'Go to checkout' }).first().click();

  // The cart is still there after a reload.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Your jhola' })).toBeVisible();
  await expect(page.getByText('₹840').first()).toBeVisible();

  await fillDetails(page, phone);
  await page.getByRole('button', { name: 'Place pre-order, ₹840' }).click();
  await expect(page.getByRole('heading', { name: 'Shaadi mubarak, Asha!' })).toBeVisible();
  await expect(counter(page)).toContainText(String(before + 1));
  await expect(page.getByRole('link', { name: 'Cart, empty' })).toBeVisible();
  const number = await orderNumber(page);

  // Someone else on this phone can't see it, until they type the number and the phone.
  await page.getByRole('button', { name: 'Forget this order on this phone' }).click();
  await expect(page.getByRole('heading', { name: 'Find your order' })).toBeVisible();
  await page.getByLabel('Order number').fill(number.toLowerCase());
  await page.getByLabel('Phone number you ordered with').fill(`+91 ${phone}`);
  await page.getByRole('button', { name: 'Find it' }).click();
  await expect(page.getByText(number)).toBeVisible();
  await expect(page.getByText('Going to Pune')).toBeVisible();

  await page.getByRole('button', { name: 'Cancel this order' }).click();
  const ask = page.getByRole('dialog', { name: 'Cancel this order?' });
  await ask.getByRole('button', { name: 'Keep my order' }).click();
  await expect(ask).toBeHidden();
  await page.getByRole('button', { name: 'Cancel this order' }).click();
  await ask.getByRole('button', { name: 'Yes, cancel it' }).click();
  await expect(page.getByText('This order is cancelled. Nothing was charged.')).toBeVisible();
  await expect(counter(page)).toContainText(String(before));
});

test('the checkout says what is wrong, field by field', async ({ page }) => {
  await page.goto('/checkout');
  await expect(page.getByText('Nothing in here yet')).toBeVisible();
  await page.getByRole('link', { name: 'Pick a flavour' }).click();
  await card(page, 'Lychee').getByRole('button', { name: /^Pre-order/ }).first().click();
  await page.getByRole('link', { name: 'Cart, 1 box' }).click();

  const place = page.getByRole('button', { name: /^Place pre-order/ });
  await place.click();
  await expect(page.getByLabel('Full name')).toBeFocused();
  await expect(page.getByText('Fill this in.').first()).toBeVisible();

  await fillDetails(page, '12345');
  await page.getByLabel('PIN code').fill('0123');
  await place.click();
  const phone = page.getByLabel('Mobile number');
  await expect(phone).toBeFocused();
  await expect(phone).toHaveAccessibleDescription(/10-digit Indian mobile number/);
  await expect(page.getByLabel('PIN code')).toHaveAccessibleDescription('A PIN code has 6 digits.');

  // A fixed field stops complaining as soon as the visitor moves on.
  await phone.fill('98765 43210');
  await page.getByLabel('City or town').focus();
  await expect(phone).not.toHaveAttribute('aria-invalid', 'true');
});

test.describe('when the connection drops', () => {
  test.use({ allow: [/ERR_FAILED|ERR_CONNECTION|Failed to load|NetworkError|access control|Load failed/] });

  test('pressing the button twice still makes one order', async ({ page }) => {
    const before = await preorders(page);
    await page.goto('/#pouches');
    await card(page, 'Orange').getByRole('button', { name: /^Pre-order/ }).first().click();
    await page.getByRole('link', { name: 'Cart, 1 box' }).click();
    await fillDetails(page, phoneNumber());
    // The order arrives, but the answer gets lost on the way back.
    await page.route('**/api/orders', async (route) => {
      await route.fetch();
      await route.abort();
    }, { times: 1 });
    const place = page.getByRole('button', { name: /^Place pre-order/ });
    await place.click();
    await expect(page.getByText(/Can't reach the auto/).first()).toBeVisible();
    await place.click();
    await expect(page.getByRole('heading', { name: 'Shaadi mubarak, Asha!' })).toBeVisible();
    expect(await preorders(page)).toBe(before + 1);
  });

  test('the home page offers to try again', async ({ page }) => {
    let broken = true;
    await page.route('**/api/campaign', (route) => (broken ? route.abort() : route.continue()));
    await page.goto('/');
    const retry = page.getByRole('button', { name: 'Try again' }).first();
    await expect(retry).toBeVisible({ timeout: 20_000 });
    broken = false;
    await retry.click();
    await expect(card(page, 'Orange')).toBeVisible();
  });
});

test('the order number copies', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium lets a test read the clipboard');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const number = await preorder(page, phoneNumber());
  await page.getByRole('button', { name: 'Copy' }).click();
  await expect(page.getByText('Order number copied')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(number);
});
