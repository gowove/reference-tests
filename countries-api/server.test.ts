// Runs against the built data in data/, so it also checks that data/ is complete.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { startCountriesApi } from './server.ts';

let url = '';
let close: () => void = () => undefined;

before(async () => {
  const started = await startCountriesApi({
    port: 0,
    baseUrl: 'http://countries.test',
    stats: true,
  });
  url = started.url;
  close = () => started.server.close();
});
after(() => {
  close();
});

const get = (path: string): Promise<Response> => fetch(`${url}${path}`);

test('lists about 250 countries, with absolute flag URLs', async () => {
  const response = await get('/countries');
  assert.equal(response.status, 200);
  const body = (await response.json()) as { code: string; flag: { url: string } }[];
  assert.ok(body.length >= 240);
  const sweden = body.find((c) => c.code === 'swe');
  assert.equal(sweden?.flag.url, 'http://countries.test/flags/swe.svg');
});

test('answers one country', async () => {
  const response = await get('/countries/swe');
  assert.equal(response.status, 200);
  const body = (await response.json()) as { name: string; borders: string[] };
  assert.equal(body.name, 'Sweden');
  assert.deepEqual(body.borders, ['fin', 'nor']);
});

test('answers neighbours in any order of codes', async () => {
  const a: unknown = await (await get('/countries?codes=nor,fin')).json();
  const b: unknown = await (await get('/countries?codes=fin,nor')).json();
  assert.deepEqual(a, b);
});

test('answers a region', async () => {
  const body = (await (await get('/regions/europe')).json()) as { name: string };
  assert.equal(body.name, 'Europe');
});

test('answers 404 for an unknown country or region', async () => {
  assert.equal((await get('/countries/xyz')).status, 404);
  assert.equal((await get('/regions/atlantis')).status, 404);
});

test('answers 500 for the reserved code err', async () => {
  assert.equal((await get('/countries/err')).status, 500);
});

test('serves flag images', async () => {
  const response = await get('/flags/swe.svg');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'image/svg+xml');
});

test('allows calls from any origin', async () => {
  const response = await get('/countries/swe');
  assert.equal(response.headers.get('access-control-allow-origin'), '*');
  const preflight = await fetch(`${url}/countries/swe`, { method: 'OPTIONS' });
  assert.equal(preflight.status, 204);
});

test('counts requests per answer', async () => {
  const before = (await (await get('/_stats')).json()) as Record<string, number>;
  await get('/regions/oceania');
  await get('/regions/oceania');
  const after = (await (await get('/_stats')).json()) as Record<string, number>;
  assert.equal((after['/regions/oceania'] ?? 0) - (before['/regions/oceania'] ?? 0), 2);
});

test('refuses other methods', async () => {
  assert.equal((await fetch(`${url}/countries`, { method: 'POST' })).status, 405);
});
