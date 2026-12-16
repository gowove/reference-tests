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
