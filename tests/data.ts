// Expected values come from the countries API's built answers (data/), so the
// tests and the countries API can't disagree.
import { readFileSync } from 'node:fs';
import path from 'node:path';

export interface Flag {
  url: string;
  alt: string;
}

export interface CountrySummary {
  code: string;
  name: string;
  flag: Flag;
  region: string;
  area: number;
}

export interface CountryDetails extends CountrySummary {
  officialName: string;
  capital: string[];
  subregion: string | null;
  languages: string[];
  currencies: { code: string; name: string }[];
  borders: string[];
}

const answer = (file: string): unknown => {
  const full = path.join(import.meta.dirname, '..', 'data', 'answers', `${file}.json`);
  return (JSON.parse(readFileSync(full, 'utf8')) as { body: unknown }).body;
};

export const allCountries = (): CountrySummary[] => answer('countries') as CountrySummary[];

export const country = (code: string): CountryDetails =>
  answer(`countries/${code}`) as CountryDetails;

// en-US, as the page spec says.
export const formatNumber = (value: number): string => value.toLocaleString('en-US');
export const formatArea = (value: number): string => `${formatNumber(value)} km²`;

// The countries the detail tests use, each chosen for an edge case:
// swe: two neighbours; isl: no neighbours; ata: no capital, subregion,
// languages or currencies; zaf: two capitals, many languages and currencies.
export const DETAIL_COUNTRIES = ['swe', 'isl', 'ata', 'zaf'] as const;

export const regionAnswer = (region: string): { name: string; countries: CountrySummary[] } =>
  answer(`regions/${region}`) as { name: string; countries: CountrySummary[] };

// The countries API, for the route-rule tests (set by the run-suite action).
export const countriesApiUrl = process.env.COUNTRIES_API_URL ?? 'http://localhost:4000';

// How often the app has asked the countries API for each answer (COUNTRIES_API_STATS=1).
export const apiRequestCount = async (key: string): Promise<number> => {
  const response = await fetch(`${countriesApiUrl}/_stats`);
  if (!response.ok) throw new Error('Start the countries API with COUNTRIES_API_STATS=1');
  const stats = (await response.json()) as Record<string, number>;
  return stats[key] ?? 0;
};
