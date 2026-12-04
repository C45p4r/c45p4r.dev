/**
 * M1 acceptance: Work is reachable by driving, by the visor, by keyboard only, in
 * Simple (Lite) view and without JavaScript; its panel is a modal dialog, and Esc
 * goes back to the road.
 */
import { expect, test, type Page } from '@playwright/test';

const DRIVE = '/?view=drive&seed=1997&tier=medium&intro=0';

async function driveLive(page: Page) {
  await page.waitForSelector('html[data-drive="live"]', { state: 'attached', timeout: 45_000 });
}

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

test('keyboard only: Tab to the Work paper, Enter, then Esc back to the road', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(DRIVE);
  await driveLive(page);

  await page.keyboard.press('Tab'); // skip link
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-visor-link="work"]')).toBeFocused();
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(/\/work$/);
  const dialog = page.getByRole('dialog', { name: /Work/ });
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((d) => d.matches(':modal'))).toBe(true);
  await expect(page.locator('#panel-title')).toBeFocused();
  expect(await page.evaluate(() => window.__drive!.sim.phase)).toBe('parked');

  // Focus stays inside the dialog.
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Tab');
    const inside = await page.evaluate(() => !!document.activeElement?.closest('dialog') || document.activeElement === document.body);
    expect(inside).toBe(true);
  }

  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('[data-visor-link="work"]')).toBeFocused();
  await expect.poll(() => page.evaluate(() => window.__drive!.sim.phase)).toMatch(/rejoining|cruise/);
  expect(errors).toEqual([]);
});

test('driving: the Work lane past the gantry parks the car and opens Work', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = collectErrors(page);
  await page.goto(DRIVE);
  await driveLive(page);
  // Put the car in lane 1 shortly before the next gantry (as if it had changed lanes).
  await page.evaluate(() => {
    const s = window.__drive!.sim;
    s.s = s.s - (s.s % 600) + 600 + 300;
    s.from = s.to = 1;
    s.t = 1;
    s.lastInput = s.time;
    s.autopilot = false;
    s.attitudeReady = false;
  });
  await expect(page).toHaveURL(/\/work$/, { timeout: 30_000 });
  await expect(page.getByRole('dialog', { name: /Work/ })).toBeVisible();
  const snap = await page.evaluate(() => window.__drive!.snapshot());
  expect(snap.phase).toBe('parked');
  expect(snap.gear).toBe('P');
  expect(snap.speedKmh).toBe(0);
  expect(errors).toEqual([]);
});

test('Simple view: the visor paper opens Work over the poster', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?view=simple');
  await expect(page.locator('html')).toHaveAttribute('data-view', 'simple');
  await expect(page.locator('canvas')).toHaveCount(0);
  await page.locator('[data-visor-link="work"]').click();
  await expect(page).toHaveURL(/\/work$/);
  await expect(page.getByRole('dialog', { name: /Work/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/$/);
  expect(errors).toEqual([]);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('Work reads as a plain page and the visor is plain links', async ({ page }) => {
    await page.goto('/work');
    await expect(page.getByRole('dialog', { name: /Work/ })).toBeVisible();
    await expect(page.getByText('No projects are published yet.')).toBeVisible();
    const nav = page.getByRole('navigation', { name: 'Pages' });
    for (const name of ['Work', 'Notes', 'CV', 'About', 'Contact']) {
      await expect(nav.getByRole('link', { name, exact: true })).toBeVisible();
    }
    await expect(page.getByRole('link', { name: /Close/ })).toHaveAttribute('href', '/');
  });
});
