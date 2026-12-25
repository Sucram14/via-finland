import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
  await page.route('https://tiles.openfreemap.org/**', route => route.abort());
  await page.goto('/?preview=1');
});

test('home works without an API key and has no horizontal overflow', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'One way to get there.' })).toBeVisible();
  await expect(page.getByText('Preview mode', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  if (process.env.VIA_SCREENSHOTS) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `docs/screens/pages-home-${page.viewportSize()!.width}.png` });
  }
});

test('place suggestions support keyboard input, swapping and a sample search', async ({ page }) => {
  const destination = page.getByRole('combobox', { name: 'To', exact: true });
  await destination.fill('Airport');
  await expect(page.getByRole('option', { name: /Helsinki Airport/ })).toBeVisible();
  await destination.press('ArrowDown'); await destination.press('Enter');
  await page.getByRole('button', { name: 'Swap origin and destination' }).click();
  await expect(page.getByRole('combobox', { name: 'From', exact: true })).toHaveValue('Helsinki Airport');
  await page.getByRole('button', { name: 'Find my way' }).click();
  await expect(page.getByRole('heading', { name: 'Your connections' })).toBeVisible();
  await expect(page.locator('.route-card')).toHaveCount(3);
  if (process.env.VIA_SCREENSHOTS) {
    await page.locator('.results').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `docs/screens/pages-results-${page.viewportSize()!.width}.png` });
  }
});

test('sample details, calendar download, save, reload and removal', async ({ page }) => {
  await page.getByRole('button', { name: /Helsinki Airport.*City to sky/ }).click();
  await page.locator('.route-open').first().click();
  await expect(page.getByText('ILLUSTRATIVE SAMPLE', { exact: true })).toBeVisible();
  await expect(page.getByText(/Accessibility: unknown/)).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Add to calendar' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('via-journey.ics');
  await page.getByRole('button', { name: 'Save journey', exact: true }).click();
  await page.getByRole('link', { name: /Saved/ }).click();
  await expect(page.locator('.route-card')).toHaveCount(1);
  await page.reload();
  await expect(page.locator('.route-card')).toHaveCount(1);
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'A place for your next journey.' })).toBeVisible();
});

test('shared endpoints survive reload', async ({ page }) => {
  await page.goto('/?preview=1#plan?from=Helsinki+Central&to=Tampere');
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'To', exact: true })).toHaveValue('Tampere');
  await page.getByRole('button', { name: 'Find my way' }).click();
  await expect(page.locator('.route-card')).toHaveCount(3);
});

test('mode preferences affect the sample and step-free is not falsely claimed', async ({ page }) => {
  await page.getByRole('button', { name: /Helsinki Airport.*City to sky/ }).click();
  await page.getByRole('button', { name: 'Bus', exact: true }).click();
  await page.getByRole('button', { name: 'Find my way' }).click();
  await expect(page.locator('.route-card')).toHaveCount(1);
  await page.getByRole('button', { name: 'Journey options' }).click();
  await page.getByRole('checkbox', { name: 'Step-free journey' }).check();
  await page.getByRole('button', { name: 'Find my way' }).click();
  await expect(page.getByRole('heading', { name: 'No connections to show' })).toBeVisible();
});

test('arrival time controls respect Finnish wall time', async ({ page }) => {
  await page.getByRole('button', { name: /Tampere.*change of scenery/ }).click();
  await page.getByRole('combobox', { name: 'Journey time' }).selectOption('arrive');
  await page.getByLabel('Date and time · Finland', { exact: true }).fill('2027-01-15T15:00');
  await page.getByRole('button', { name: 'Find my way' }).click();
  await expect(page.locator('.route-times').first()).toContainText('15:00');
});

test('departures are explicitly labelled samples', async ({ page }) => {
  await page.getByRole('link', { name: 'Departures', exact: true }).click();
  await page.getByRole('button', { name: 'Show departures' }).click();
  await expect(page.locator('.departure-list article')).toHaveCount(3);
  await expect(page.locator('.departure-list').getByText('Sample', { exact: true })).toHaveCount(3);
});

test('multi-stop plan persists and each leg opens a search', async ({ page }) => {
  await page.getByRole('link', { name: 'My trips', exact: true }).click();
  await page.getByRole('button', { name: 'Add a stop', exact: true }).click();
  await expect(page.locator('.trip-stop')).toHaveCount(4);
  await page.reload();
  await expect(page.locator('.trip-stop')).toHaveCount(4);
  await page.getByRole('button', { name: 'Plan this leg', exact: true }).first().click();
  await expect(page.locator('.route-card')).toHaveCount(3);
});

test('core navigation is translated and language persists', async ({ page }) => {
  await page.getByRole('combobox', { name: 'Language' }).selectOption('fi');
  await expect(page.getByRole('button', { name: 'Hae reitti' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('link', { name: 'Lähdöt' })).toBeVisible();
  await page.getByRole('combobox', { name: 'Kieli' }).selectOption('sv');
  await expect(page.getByRole('button', { name: 'Hitta min väg' })).toBeVisible();
});

test('backend errors stay errors instead of falling back to fabricated live results', async ({ page }) => {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByLabel('Live backend URL').fill('https://backend.example');
  await page.getByRole('button', { name: 'Save connection' }).click();
  await page.route('https://backend.example/api/plan', route => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: { code: 'NO_KEY', message: 'The Digitransit API key is not configured on the server.' } }) }));
  await page.getByRole('button', { name: /Helsinki Airport.*City to sky/ }).click();
  await expect(page.getByRole('alert')).toContainText('API key is not configured');
  await expect(page.locator('.route-card')).toHaveCount(0);
});

test('backend source and empty results are displayed without sample substitution', async ({ page }) => {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByLabel('Live backend URL').fill('https://backend.example');
  await page.getByRole('button', { name: 'Save connection' }).click();
  await page.route('https://backend.example/api/plan', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ itineraries: [], issues: ['OUTSIDE_SERVICE_PERIOD'], router: 'hsl', source: 'Test provider', fetchedAt: new Date().toISOString() }) }));
  await page.getByRole('button', { name: /Tampere.*change of scenery/ }).click();
  await expect(page.getByText(/Data source: Test provider/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'No connections to show' })).toBeVisible();
});

test('home passes automated accessibility checks', async ({ page }) => {
  const results = await new AxeBuilder({ page }).disableRules(['color-contrast']).analyze();
  expect(results.violations).toEqual([]);
});

test('phone map opens and returns to the planner', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile');
  await page.getByRole('button', { name: 'Map', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Back to journey' })).toBeVisible();
  await page.getByRole('button', { name: 'Back to journey' }).click();
  await expect(page.getByRole('button', { name: 'Find my way' })).toBeVisible();
});

test.describe('offline support', () => {
  test.use({ serviceWorkers: 'allow' });
  test('saved journeys and the complete application shell reload offline', async ({ page, context }) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.getByRole('button', { name: /Helsinki Airport.*City to sky/ }).click();
    await page.getByRole('button', { name: 'Save journey', exact: true }).first().click();
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.evaluate(async () => {
      if (!navigator.serviceWorker.controller) await new Promise<void>(resolve => navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true }));
    });
    await page.getByRole('link', { name: /Saved/ }).click();
    await expect(page.locator('.route-card')).toHaveCount(1);
    await context.setOffline(true);
    await page.reload();
    expect(errors).toEqual([]);
    await expect(page.locator('.route-card')).toHaveCount(1);
    await expect(page.getByText(/You’re offline/)).toBeVisible();
  });
});
