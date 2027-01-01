// Turns the dataset into the countries API's answers (docs/page-spec.md).

// The parts of a mledoze/countries entry the answers use.
export interface SourceCountry {
  cca3: string;
  name: { common: string; official: string };
  capital?: string[];
  region: string;
  subregion?: string;
  area: number;
  languages?: Record<string, string>;
  currencies?: Record<string, { name: string }>;
  borders?: string[];
}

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

export interface CountryDetails {
  code: string;
  name: string;
  officialName: string;
  flag: Flag;
  capital: string[];
  region: string;
  subregion: string | null;
  area: number;
  languages: string[];
  currencies: { code: string; name: string }[];
  borders: string[];
}

export interface Answer {
  status: number;
  body: unknown;
}

// Flag URLs are absolute, but the countries API's address is only known when it
// starts, so built answers hold this token and the server replaces it.
export const BASE_URL_TOKEN = '{{COUNTRIES_API_URL}}';

const byText = (a: string, b: string): number => a.localeCompare(b, 'en');

const flag = (country: SourceCountry): Flag => ({
  url: `${BASE_URL_TOKEN}/flags/${country.cca3.toLowerCase()}.svg`,
  alt: `Flag of ${country.name.common}`,
});

export const summary = (country: SourceCountry): CountrySummary => ({
  code: country.cca3.toLowerCase(),
  name: country.name.common,
  flag: flag(country),
  region: country.region,
  area: country.area,
});

export const details = (country: SourceCountry): CountryDetails => ({
  code: country.cca3.toLowerCase(),
  name: country.name.common,
  officialName: country.name.official,
  flag: flag(country),
  capital: country.capital ?? [],
  region: country.region,
  subregion: country.subregion ? country.subregion : null,
  area: country.area,
  languages: Object.values(country.languages ?? {}).sort(byText),
  currencies: Object.entries(country.currencies ?? {})
    .map(([code, currency]) => ({ code, name: currency.name }))
    .sort((a, b) => byText(a.code, b.code)),
  borders: (country.borders ?? []).map((code) => code.toLowerCase()).sort(byText),
});

// A list request with several codes is looked up with its codes sorted, so the
// order the app asks in doesn't matter.
export const codesKey = (codes: string[]): string => [...codes].sort(byText).join(',');

// Every answer, keyed by request: a path, plus `?codes=` for the neighbours list.
export const buildAnswers = (source: SourceCountry[]): Map<string, Answer> => {
  const countries = [...source].sort((a, b) => byText(a.name.common, b.name.common));
  const byCode = new Map(countries.map((c) => [c.cca3.toLowerCase(), c]));
  const answers = new Map<string, Answer>();

  answers.set('/countries', { status: 200, body: countries.map(summary) });

  for (const country of countries) {
    const d = details(country);
    answers.set(`/countries/${d.code}`, { status: 200, body: d });
    if (d.borders.length > 0) {
      // Like every list, sorted by common name (not by code).
      const neighbours = d.borders
        .map((code) => byCode.get(code))
        .filter((c): c is SourceCountry => c !== undefined)
        .sort((a, b) => byText(a.name.common, b.name.common));
      answers.set(`/countries?codes=${codesKey(d.borders)}`, {
        status: 200,
        body: neighbours.map(summary),
      });
    }
  }

  // The reserved code that makes the Error page testable (docs/page-spec.md).
  answers.set('/countries/err', { status: 500, body: { error: 'Internal server error' } });

  // The reserved code whose neighbours can't be loaded (docs/page-spec.md): a
  // made-up country whose only border is err, and whose neighbours request fails.
  answers.set('/countries/nbr', {
    status: 200,
    body: {
      code: 'nbr',
      name: 'Testland',
      officialName: 'Republic of Testland',
      flag: { url: `${BASE_URL_TOKEN}/flags/swe.svg`, alt: 'Flag of Testland' },
      capital: [],
      region: 'Europe',
      subregion: null,
      area: 1,
      languages: [],
      currencies: [],
      borders: ['err'],
    } satisfies CountryDetails,
  });
  answers.set(`/countries?codes=err`, { status: 500, body: { error: 'Internal server error' } });

  const regions = [...new Set(countries.map((c) => c.region))].sort(byText);
  for (const region of regions) {
    answers.set(`/regions/${region.toLowerCase()}`, {
      status: 200,
      body: {
        name: region,
        countries: countries.filter((c) => c.region === region).map(summary),
      },
    });
  }

  return answers;
};
