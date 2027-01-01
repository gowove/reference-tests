import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildAnswers, codesKey, type SourceCountry } from './answers.ts';

const country = (
  cca3: string,
  name: string,
  extra: Partial<SourceCountry> = {},
): SourceCountry => ({
  cca3,
  name: { common: name, official: `Official ${name}` },
  region: 'Europe',
  area: 100,
  ...extra,
});

const source: SourceCountry[] = [
  country('SWE', 'Sweden', {
    borders: ['NOR', 'FIN'],
    capital: ['Stockholm'],
    subregion: 'Northern Europe',
    languages: { swe: 'Swedish' },
    currencies: { SEK: { name: 'Swedish krona' } },
  }),
  country('FIN', 'Finland', { borders: ['SWE'] }),
  country('NOR', 'Norway', { borders: ['SWE', 'AAA'] }),
  // Its code sorts first, its name last: lists must sort by name.
  country('AAA', 'Zland', { borders: ['NOR'] }),
  country('ATA', 'Antarctica', { region: 'Antarctic', subregion: '' }),
];

const answers = buildAnswers(source);

test('lists every country, sorted by name', () => {
  const body = answers.get('/countries')?.body as { name: string }[];
  assert.deepEqual(
    body.map((c) => c.name),
    ['Antarctica', 'Finland', 'Norway', 'Sweden', 'Zland'],
  );
});

test('gives a country its details, with lowercase, sorted borders', () => {
  assert.deepEqual(answers.get('/countries/swe'), {
    status: 200,
    body: {
      code: 'swe',
      name: 'Sweden',
      officialName: 'Official Sweden',
      flag: { url: '{{COUNTRIES_API_URL}}/flags/swe.svg', alt: 'Flag of Sweden' },
      capital: ['Stockholm'],
      region: 'Europe',
      subregion: 'Northern Europe',
      area: 100,
      languages: ['Swedish'],
      currencies: [{ code: 'SEK', name: 'Swedish krona' }],
      borders: ['fin', 'nor'],
    },
  });
});

test('uses null and empty lists for missing values', () => {
  const body = answers.get('/countries/ata')?.body as Record<string, unknown>;
  assert.equal(body.subregion, null);
  assert.deepEqual(body.capital, []);
  assert.deepEqual(body.languages, []);
  assert.deepEqual(body.currencies, []);
  assert.deepEqual(body.borders, []);
  assert.equal(answers.has(`/countries?codes=`), false);
});

test('answers the neighbours list under its sorted codes', () => {
  const body = answers.get(`/countries?codes=${codesKey(['nor', 'fin'])}`)?.body as {
    name: string;
  }[];
  assert.deepEqual(
    body.map((c) => c.name),
    ['Finland', 'Norway'],
  );
});

test('sorts a neighbours list by name, not by code', () => {
  const body = answers.get(`/countries?codes=${codesKey(['aaa', 'swe'])}`)?.body as {
    name: string;
  }[];
  assert.deepEqual(
    body.map((c) => c.name),
    ['Sweden', 'Zland'],
  );
});

test('answers Testland (nbr), whose neighbours request fails', () => {
  const body = answers.get('/countries/nbr')?.body as { name: string; borders: string[] };
  assert.equal(body.name, 'Testland');
  assert.deepEqual(body.borders, ['err']);
  assert.equal(answers.get('/countries?codes=err')?.status, 500);
  const list = answers.get('/countries')?.body as { code: string }[];
  assert.equal(
    list.some((c) => c.code === 'nbr'),
    false,
  );
});

test('answers 500 for the reserved code err', () => {
  assert.equal(answers.get('/countries/err')?.status, 500);
});

test('groups countries by region, under the lowercase region', () => {
  const body = answers.get('/regions/antarctic')?.body as { name: string; countries: unknown[] };
  assert.equal(body.name, 'Antarctic');
  assert.equal(body.countries.length, 1);
});
