import { expect, test } from '@playwright/test';

const backend = 'https://via-finland-api-sucram14.agreeablepartridge16.chatgpt.site';
const places = [
  { name: 'Mannerheimintie 1', label: 'Mannerheimintie 1, Helsinki', kind: 'address', lat: 60.1682, lon: 24.9418 },
  { name: 'Piispansilta 9', label: 'Piispansilta 9, Espoo', kind: 'address', lat: 60.1615, lon: 24.7388 },
];

test.beforeEach(async ({ page }) => {
  await page.route('https://tiles.openfreemap.org/**', route => route.abort());
  await page.route(backend + '/api/health', route => route.fulfill({ json: { configured: true } }));
  await page.route(backend + '/api/geocode?**', route => {
    const text = new URL(route.request().url()).searchParams.get('q') || '';
    return route.fulfill({ json: { places: places.filter(p => p.label.toLowerCase().includes(text.toLowerCase())) } });
  });
});

test('default live service resolves specific street addresses and submits their coordinates', async ({ page }) => {
  let submitted: { from: typeof places[number]; to: typeof places[number] } | undefined;
  await page.route(backend + '/api/plan', route => {
    submitted = route.request().postDataJSON();
    return route.fulfill({ json: { itineraries: [], issues: [], router: 'finland', source: 'Recorded test provider', fetchedAt: new Date().toISOString() } });
  });
  await page.goto('/');
  const from = page.getByRole('combobox', { name: 'From', exact: true });
  await from.fill('Mannerheimintie 1');
  await page.getByRole('option', { name: /Mannerheimintie 1, Helsinki/ }).click();
  await expect(from).toHaveValue('Mannerheimintie 1, Helsinki');
  const to = page.getByRole('combobox', { name: 'To', exact: true });
  await to.fill('Piispansilta 9');
  await page.getByRole('option', { name: /Piispansilta 9, Espoo/ }).click();
  await page.getByRole('button', { name: 'Find my way', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your connections' })).toBeVisible();
  expect(submitted?.from.lat).toBe(places[0]!.lat);
  expect(submitted?.to.lon).toBe(places[1]!.lon);
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'From', exact: true })).toHaveValue('Mannerheimintie 1, Helsinki');
  await expect(page.getByRole('combobox', { name: 'To', exact: true })).toHaveValue('Piispansilta 9, Espoo');
});

test('an old blank preview setting adopts the live service automatically', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('via-pages:backend', JSON.stringify('')));
  await page.goto('/');
  await expect(page.getByText('Finland public transport', { exact: true })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'To', exact: true })).toHaveAttribute('placeholder', 'Street address, number and city');
});

test('address lookup failures never show canned station results as live matches', async ({ page }) => {
  await page.route(backend + '/api/geocode?**', route => route.fulfill({ status: 503, json: { error: { code: 'NO_KEY', message: 'Digitransit is not activated yet.' } } }));
  await page.goto('/');
  await page.getByRole('combobox', { name: 'To', exact: true }).fill('Helsinki');
  await expect(page.getByRole('alert')).toHaveText('Digitransit is not activated yet.');
  await expect(page.getByRole('listbox', { name: 'To', exact: true }).getByRole('option')).toHaveCount(0);
});

test('server setup is shown honestly without sample route fallback', async ({ page }) => {
  await page.route(backend + '/api/health', route => route.fulfill({ json: { configured: false } }));
  await page.route(backend + '/api/plan', route => route.fulfill({ status: 503, json: { error: { code: 'NO_KEY', message: 'The server needs its Digitransit key.' } } }));
  await page.goto('/');
  await expect(page.getByText('Live data setup required', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Helsinki Airport.*City to sky/ }).click();
  await expect(page.getByRole('alert')).toHaveText('The server needs its Digitransit key.');
  await expect(page.locator('.route-card')).toHaveCount(0);
});
