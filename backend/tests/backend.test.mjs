import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import worker, { setTestConfig } from '../.test-build/index.mjs';

const origin = 'https://sucram14.github.io';
const key = 'fixture-only-test-key';
const originalFetch = globalThis.fetch;
let calls = [];
const fixture = async name => JSON.parse(await readFile(new URL('fixtures/' + name, import.meta.url), 'utf8'));
const request = (path, init = {}) => new Request('https://via.example' + path, { ...init, headers: { origin, 'cf-connecting-ip': crypto.randomUUID(), ...init.headers } });
const plan = { from: { name: 'Tikkurila', lat: 60.2922, lon: 25.0441 }, to: { name: 'Kamppi', lat: 60.1696, lon: 24.9334 } };
beforeEach(() => {
  calls = [];
  setTestConfig({ DIGITRANSIT_KEY: key, ALLOWED_ORIGINS: origin });
  globalThis.fetch = async (url, init) => { calls.push({ url: String(url), init }); throw new Error('Unexpected upstream request in test'); };
});
afterEach(() => { globalThis.fetch = originalFetch; });

test('health reports setup without revealing credentials', async () => {
  setTestConfig({});
  const response = await worker.fetch(request('/api/health'));
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.configured, false);
  assert.equal(body.mode, 'setup-required');
  setTestConfig({ DIGITRANSIT_KEY: key });
  const configured = await worker.fetch(request('/api/health'));
  assert.equal((await configured.text()).includes(key), false);
});

test('missing key is an explicit 503 and never produces sample journeys', async () => {
  setTestConfig({});
  const response = await worker.fetch(request('/api/plan', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(plan) }));
  assert.equal(response.status, 503);
  const body = await response.json();
  assert.equal(body.error.code, 'NO_KEY');
  assert.equal(body.itineraries, undefined);
  assert.equal(calls.length, 0);
  assert.equal(response.headers.get('access-control-allow-origin'), origin);
});

test('street-address geocoding forwards the full query and server-only key', async () => {
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    return Response.json(await fixture(String(url).includes('/autocomplete') ? 'geocode-turku-autocomplete.json' : 'geocode-turku-search.json'));
  };
  const response = await worker.fetch(request('/api/geocode?q=Kauppatori%2C%20Turku&lang=fi'));
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.ok(body.places.length > 0);
  assert.ok(calls.every(c => c.init.headers['digitransit-subscription-key'] === key));
  assert.ok(calls.every(c => new URL(c.url).searchParams.get('text') === 'Kauppatori, Turku'));
  assert.ok(calls.every(c => !c.url.includes(key)));
  assert.equal(JSON.stringify(body).includes(key), false);
});

test('plan serves validated provider results including walking legs and fares', async () => {
  globalThis.fetch = async (url, init) => { calls.push({ url: String(url), init }); return Response.json(await fixture('digitransit-plan-hsl.json')); };
  const response = await worker.fetch(request('/api/plan', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...plan, when: { type: 'arrive', at: '2027-01-15T18:00' } }) }));
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.ok(body.itineraries.length > 0);
  assert.ok(body.itineraries[0].legs.some(l => l.transit));
  assert.ok(body.source.includes('Digitransit'));
  assert.ok(body.fetchedAt);
  assert.equal(JSON.parse(calls[0].init.body).variables.dateTime.latestArrival, '2027-01-15T18:00:00+02:00');
});

test('coordinates outside coverage and invalid query input are rejected', async () => {
  const outside = await worker.fetch(request('/api/plan', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...plan, to: { name: 'Berlin', lat: 52.52, lon: 13.4 } }) }));
  assert.equal(outside.status, 422);
  const invalid = await worker.fetch(request('/api/departures?lat=abc&lon=24.9&lang=en'));
  assert.equal(invalid.status, 400);
  assert.equal(calls.length, 0);
});

test('JSON body and method limits are enforced', async () => {
  const headers = { 'content-type': 'application/json' };
  assert.equal((await worker.fetch(request('/api/plan', { method: 'POST', headers, body: '{invalid' }))).status, 400);
  assert.equal((await worker.fetch(request('/api/plan', { method: 'POST', headers, body: JSON.stringify({ value: 'x'.repeat(33000) }) }))).status, 400);
  assert.equal((await worker.fetch(request('/api/plan'))).status, 405);
  assert.equal((await worker.fetch(request('/api/unknown'))).status, 404);
});

test('CORS requires an exact allowed origin and JSON-only preflights', async () => {
  const preflight = await worker.fetch(request('/api/plan', { method: 'OPTIONS', headers: { 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type' } }));
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), origin);
  assert.equal(preflight.headers.has('access-control-allow-credentials'), false);
  assert.equal((await worker.fetch(request('/api/health', { headers: { origin: origin + '.evil.example' } }))).status, 403);
  assert.equal((await worker.fetch(request('/api/plan', { method: 'OPTIONS', headers: { 'access-control-request-method': 'DELETE' } }))).status, 403);
});

test('abuse is limited before upstream traffic', async () => {
  const headers = { 'cf-connecting-ip': 'rate-limit-fixture' };
  for (let i = 0; i < 120; i++) await worker.fetch(request('/api/geocode?q=x&lang=en', { headers }));
  const response = await worker.fetch(request('/api/geocode?q=x&lang=en', { headers }));
  assert.equal(response.status, 429);
  assert.ok(Number(response.headers.get('retry-after')) > 0);
});
