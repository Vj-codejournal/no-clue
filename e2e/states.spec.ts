import type { Page } from '@playwright/test';
import { card, counter, expect, landedOn, pretend, test } from './site.ts';

test.describe('the progress bar', () => {
  const bar = (page: Page) => page.getByRole('banner').getByRole('button', { name: /See every milestone/ });

  test('at the start', async ({ page }) => {
    await pretend(page, () => ({ preorders: 0 }));
    await page.goto('/');
    await expect(counter(page)).toHaveText('0 pre-orders');
    await expect(bar(page)).toContainText('100 more for free sticker sheet');
  });

  test('partway, with every milestone in a list', async ({ page }) => {
    await pretend(page, () => ({ preorders: 640 }));
    await page.goto('/');
    await expect(bar(page)).toContainText('360 more for secret flavour reveal');
    await bar(page).click();
    const list = page.getByRole('banner').getByRole('list');
    await expect(list.getByRole('listitem')).toHaveCount(6);
    await expect(list.getByRole('listitem').filter({ hasText: 'Secret flavour reveal' })).toContainText('360 to go');
    await page.keyboard.press('Escape');
    await expect(list).toBeHidden();
  });

  test('the moment a milestone is hit', async ({ page }) => {
    let now = 999;
    await pretend(page, () => ({ preorders: now }));
    await page.goto('/');
    await expect(counter(page)).toHaveText('999 pre-orders');
    now = 1000;
    const party = page.getByRole('dialog', { name: '1,000 pre-orders!' });
    // The page asks for new numbers every 15 seconds.
    await expect(party).toBeVisible({ timeout: 20_000 });
    await expect(party).toContainText('Unlocked: Secret flavour reveal');
    await party.getByRole('button', { name: 'Keep it rolling' }).click();
    await expect(party).toBeHidden();
    await expect(bar(page)).toContainText('1,500 more for free jelly day');
  });

  test('all done, and it stays on screen', async ({ page }) => {
    await pretend(page, () => ({ preorders: 5000 }));
    await page.goto('/');
    await expect(bar(page)).toContainText('Every milestone hit');
    await page.getByRole('contentinfo').scrollIntoViewIfNeeded();
    await expect(bar(page)).toBeInViewport({ ratio: 1 });
  });
});

test('the map follows the auto, and a stamp shows its city', async ({ page }) => {
  await pretend(page, () => ({ currentStopId: 'mumbai' }));
  await page.goto('/#map');
  const map = page.getByRole('region', { name: "Where's the auto?" });
  await expect(map.getByText("Right now it's in Mumbai.")).toBeVisible();
  await expect(map.getByRole('article')).toContainText('Next stop');
  await expect(map.getByRole('article')).toContainText('Pune');
  await map.getByRole('button', { name: /^Kochi, coming up/ }).click();
  await expect(page.getByRole('dialog', { name: 'Kochi' })).toContainText('Stop 14 of 16, coming up');
  await page.getByRole('button', { name: 'Previous stop' }).click();
  await expect(page.getByRole('dialog', { name: 'Pondicherry' })).toBeVisible();
  await page.getByRole('button', { name: 'Show it on the map' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(map.getByRole('article').getByRole('heading', { name: 'Pondicherry' })).toBeInViewport();
  await map.getByRole('button', { name: 'See the whole route' }).click();
  await expect(map.getByRole('button', { name: 'Follow the auto' })).toBeVisible();
});

test('the gate opens for the auto, again on every press', async ({ page }) => {
  await page.goto('/');
  const gate = page.getByRole('button', { name: 'Open the gate' });
  await gate.scrollIntoViewIfNeeded();
  // Once on its own.
  await expect(page.getByText('Chalo, chalo!')).toBeVisible();
  await expect(page.getByText('Phatak band hai!')).toBeVisible({ timeout: 10_000 });
  await gate.click();
  await expect(page.getByText('Chalo, chalo!')).toBeVisible();
  await expect(page.getByText('Phatak band hai!')).toBeVisible({ timeout: 10_000 });
});

test('the horn honks, and its words fit on the screen', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Honk the horn$/ }).click();
  const bubble = page.locator('[data-on] > span', { hasText: 'पों पों!' });
  const fits = await bubble.evaluate((el) => {
    // It pops up and shrinks away again, so it is measured halfway, at its full size.
    for (const pop of el.getAnimations()) {
      pop.pause();
      pop.currentTime = 750;
    }
    const { left, right, width } = el.getBoundingClientRect();
    return width > 40 && left >= 0 && right <= document.documentElement.clientWidth;
  });
  expect(fits).toBe(true);
});

test('the dare wall has a free spot that leads to the dare box', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Write a dare' }).click();
  await expect(page.getByRole('heading', { name: 'Dare the crew' })).toBeInViewport();
});

test('the end of the road', async ({ page }) => {
  await pretend(page, () => ({ currentStopId: 'kanyakumari' }));
  await page.goto('/#map');
  await expect(page.getByText('It made it all the way to Kanyakumari!')).toBeVisible();
});

test('a card turns over and back, from the keyboard', async ({ page }) => {
  await page.goto('/#pouches');
  const orange = card(page, 'Orange');
  await orange.getByRole('button', { name: "What's inside", exact: true }).focus();
  await page.keyboard.press('Enter');
  const back = orange.getByRole('button', { name: 'Back to the pouch' });
  await expect(back).toBeFocused();
  await expect(orange.getByText('4 Orange, 1 Black Currant, 1 Lychee')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(orange.getByRole('button', { name: "What's inside", exact: true })).toBeFocused();
});

test('a wrong address leads back home', async ({ page }) => {
  await page.goto('/no-such-road');
  await expect(page.getByRole('heading', { name: 'Galat mod!' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to the yatra' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('crossing India');
});

test('nothing lies over a button or a link', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'The dare wall' }).getByRole('article').first()).toBeAttached();
  const covered = await page.evaluate(() => {
    const controls = [...document.querySelectorAll<HTMLElement>('main a[href], main button:enabled')];
    return controls.flatMap((control) => {
      if (control.closest('[inert]')) return [];
      control.scrollIntoView({ block: 'center', behavior: 'instant' });
      const { left, top, width, height } = control.getBoundingClientRect();
      const [x, y] = [left + width / 2, top + height / 2];
      const hit = document.elementFromPoint(x, y);
      const outside = x < 0 || x > innerWidth;
      return outside || control.contains(hit) ? [] : [control.textContent.trim() || control.ariaLabel];
    });
  });
  expect(covered).toEqual([]);
});

test('a link to a section lands right on it', async ({ page }) => {
  for (const section of ['map', 'pouches', 'dares'] as const) {
    await page.goto('about:blank');
    await page.goto(`/#${section}`);
    await landedOn(page, section);
  }
  await page.reload();
  await landedOn(page, 'dares');
  await page.getByRole('region', { name: 'The dare wall' }).getByRole('link', { name: 'Write a dare' }).click();
  await landedOn(page, 'dares');
  await page.goto('/');
  await page.getByRole('link', { name: "Where's the auto?" }).click();
  await landedOn(page, 'map');
  await page.goto('/');
  await page.getByRole('main').getByRole('link', { name: /^Pre-order/ }).first().click();
  await landedOn(page, 'pouches');
});
