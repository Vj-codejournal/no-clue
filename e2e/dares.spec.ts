import { crewRoom, expect, landedOn, phoneNumber, preorder, test } from './site.ts';

test.describe('wrong papers', () => {
  test.use({ allow: [/status of 404/] });

  test('the chest stays shut without a matching order and phone', async ({ page }) => {
    await page.goto('/#dares');
    const box = page.locator('#dares');
    await expect(box.getByRole('heading', { name: 'Buyers only, boss' })).toBeVisible();
    await box.getByRole('button', { name: 'I already ordered' }).click();
    await box.getByRole('button', { name: 'Open the chest' }).click();
    await expect(box.getByLabel('Order number')).toBeFocused();
    await box.getByLabel('Order number').fill('NK-222222');
    await box.getByLabel('Phone number you ordered with').fill(phoneNumber());
    await box.getByRole('button', { name: 'Open the chest' }).click();
    await expect(box.getByText(/don't match an order/)).toBeVisible();
  });
});

test('a buyer sends a dare, the crew picks it and it goes up on the wall', async ({ page, browser, baseURL }) => {
  const phone = phoneNumber();
  const dare = `Dance on platform ${phone.slice(-4)} with a coolie`;
  await preorder(page, phone);
  await page.getByRole('link', { name: 'Now dare the crew' }).click();
  await landedOn(page, 'dares');
  const box = page.locator('#dares');
  await expect(box.getByRole('heading', { name: 'Your move, Asha' })).toBeVisible();
  // The open lid reaches above its card, but not into the words.
  const clear = await box.evaluate(async (dares) => {
    const card = dares.querySelector('[data-state="write"]');
    const chest = card?.querySelector(':scope > img');
    const words = dares.querySelector('h2 + p');
    if (!card || !chest || !words) throw new Error('The words or the chest are missing');
    await Promise.all(card.getAnimations().map((a) => a.finished));
    const [lid, text] = [chest.getBoundingClientRect(), words.getBoundingClientRect()];
    return lid.left >= text.right || lid.top >= text.bottom;
  });
  expect(clear).toBe(true);

  const text = box.getByLabel('I dare the crew to…');
  await text.fill('x'.repeat(81));
  await expect(box.getByText('1 character too many')).toBeVisible();
  await expect(box.getByRole('button', { name: 'Send dare' })).toBeDisabled();
  await text.fill(dare);
  await box.getByRole('button', { name: 'Send dare' }).click();
  await expect(box.getByRole('heading', { name: 'On its way to the crew' })).toBeVisible();

  const crewContext = await browser.newContext({ ...(baseURL && { baseURL }), extraHTTPHeaders: { 'x-forwarded-for': `10.9.${phone.slice(-2)}.1` } });
  const crew = await crewContext.newPage();
  await crewRoom(crew);
  await crew.getByRole('button', { name: 'Dares' }).click();
  const row = crew.getByRole('listitem').filter({ hasText: dare });
  await row.getByLabel('What happens with it?').selectOption('event:goa');
  await row.getByRole('button', { name: 'Save' }).click();
  await expect(row).toBeHidden();
  await crewContext.close();

  await page.reload();
  await expect(box.getByRole('heading', { name: 'They picked your dare!' })).toBeVisible();
  await expect(box.getByText(/It happens in Goa on/)).toBeVisible();
  const note = page.getByRole('region', { name: 'The dare wall' }).getByRole('article').filter({ hasText: dare });
  await expect(note).toContainText('Dared by Asha');
  await expect(note).toContainText('Event in Goa');

  await box.getByRole('button', { name: 'Send another dare' }).click();
  await expect(box.getByText('2 dares left')).toBeVisible();
});
