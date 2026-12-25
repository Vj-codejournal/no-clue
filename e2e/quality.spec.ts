import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { card, crewRoom, expect, phoneNumber, preorder, pretend, test } from './site.ts';

/** WCAG 2.2 AA, on the page as it is now. */
async function accessible(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
}

/** Scrolls the whole page, so everything that waits to be seen has loaded and settled. */
async function seeAll(page: Page): Promise<void> {
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 2) {
      scrollTo({ top: y, behavior: 'instant' });
      await new Promise((r) => setTimeout(r, 120));
    }
  });
  await page.waitForTimeout(1_500);
}

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.describe('before the script has loaded', () => {
  test.use({ javaScriptEnabled: false });

  test('the first screen is already there', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
    await expect(page.getByRole('link', { name: /^Pre-order/ }).first()).toHaveAttribute('href', '#pouches');
    // Its sizes come from a file, because the security policy blocks style="" in the page.
    const auto = await page.locator('[data-scene="hero-auto"] img').first().boundingBox();
    expect(auto?.width).toBeGreaterThan(200);
    await page.goto('/checkout');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(0);
  });
});

test('small movements cost nothing: no script runs for them, and out of sight they are off', async ({ page }) => {
  await page.addInitScript(() => {
    const heard = new Set<string>();
    (window as unknown as { heard: Set<string> }).heard = heard;
    // eslint-disable-next-line @typescript-eslint/unbound-method -- the proxy passes the element along
    EventTarget.prototype.addEventListener = new Proxy(EventTarget.prototype.addEventListener, {
      apply(listen, target, args: Parameters<EventTarget['addEventListener']>) {
        heard.add(args[0]);
        Reflect.apply(listen, target, args);
      },
    });
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'The dare wall' })).toBeAttached();
  const heard = await page.evaluate(() => [...(window as unknown as { heard: Set<string> }).heard]);
  expect(heard).toContain('animationend');
  expect(heard).not.toContain('animationiteration');

  /** Loops that are running, split into those the visitor can see and those far away. */
  const loops = () =>
    page.evaluate(() => {
      const found: { near: number; far: string[] } = { near: 0, far: [] };
      for (const animation of document.getAnimations()) {
        const { effect } = animation;
        if (!(effect instanceof KeyframeEffect) || !effect.target || effect.getTiming().iterations !== Infinity) continue;
        const { top, bottom } = effect.target.getBoundingClientRect();
        if (bottom > -300 && top < innerHeight + 300) found.near += 1;
        else found.far.push(animation instanceof CSSAnimation ? animation.animationName : '');
      }
      return found;
    });
  for (const part of [0, 0.5, 1]) {
    await page.evaluate((y) => scrollTo({ top: y * document.documentElement.scrollHeight, behavior: 'instant' }), part);
    await expect.poll(async () => (await loops()).far).toEqual([]);
    expect((await loops()).near).toBeGreaterThan(0);
  }
});

test.describe('without motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('every page is accessible', async ({ page }) => {
    await page.goto('/');
    await seeAll(page);
    await accessible(page);
    await card(page, 'Orange').getByRole('button', { name: "What's inside", exact: true }).click();
    await card(page, 'Lychee').getByRole('button', { name: /^Pre-order/ }).first().click();
    await page.getByRole('button', { name: 'I already ordered' }).click();
    await accessible(page);
    await page.getByRole('button', { name: /^Mumbai,/ }).click();
    await accessible(page);
    await page.goto('/checkout');
    await page.getByRole('button', { name: /^Place pre-order/ }).click();
    await accessible(page);
    await preorder(page, phoneNumber());
    await accessible(page);
    await page.getByRole('link', { name: 'Now dare the crew' }).click();
    await expect(page.getByRole('heading', { name: 'Your move, Asha' })).toBeVisible();
    await accessible(page);
    await page.goto('/nowhere');
    await accessible(page);
    await crewRoom(page);
    for (const tab of ['Orders', 'Dares', 'Trip', 'Flavours']) {
      await page.getByRole('button', { name: tab, exact: true }).click();
      await accessible(page);
    }
  });

  test('nothing on the home page keeps moving', async ({ page }) => {
    await page.goto('/');
    await seeAll(page);
    const moving = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);
    expect(moving).toBe(0);
  });
});

test('nothing sticks out sideways, down to the narrowest phone', async ({ page }) => {
  await pretend(page, () => ({ preorders: 12_345 }));
  for (const width of [320, 360, 390, 768, 1024, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ['/', '/checkout', '/order', '/crew', '/nowhere']) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      expect([width, path, await sideways(page)]).toEqual([width, path, 0]);
    }
  }
});

test('nothing jumps while the page loads and scrolls', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium reports layout shifts');
  await page.addInitScript(() => {
    const shifts: { value: number; what: string }[] = [];
    Object.assign(window, { shifts });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as unknown as { value: number; sources: { node: Element | null }[] }[]) {
        shifts.push({ value: entry.value, what: entry.sources.map((x) => (x.node)?.className ?? '?').join(', ') });
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto('/');
  await seeAll(page);
  const shifts = await page.evaluate(() => (window as unknown as { shifts: { value: number; what: string }[] }).shifts);
  const total = shifts.reduce((sum, x) => sum + x.value, 0);
  expect(total, JSON.stringify(shifts.filter((x) => x.value > 0.002))).toBeLessThan(0.05);
});

test('the keyboard reaches everything, starting with a skip link', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari only tabs to links when the visitor turns that on');
  await page.goto('/');
  await expect(card(page, 'Orange')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to the page' })).toBeFocused();
  await expect(page.getByRole('link', { name: 'Skip to the page' })).toBeInViewport();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: /^Pre-order, ₹/ })).toBeFocused();
});
