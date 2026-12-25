import { expect, test } from '@playwright/test';

test('map fills its panel after the lazy map stylesheet loads', async ({ page }, testInfo) => {
  await page.route('https://tiles.openfreemap.org/**', route => route.abort());
  await page.goto('/');
  if (testInfo.project.name === 'mobile') await page.getByRole('button', { name: 'Map', exact: true }).click();
  const canvas = page.locator('.map-canvas.maplibregl-map');
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveCSS('position', 'absolute');
  const bounds = await canvas.boundingBox();
  expect(bounds!.height).toBeGreaterThan(500);
  expect(bounds!.width).toBeGreaterThan(200);
});
