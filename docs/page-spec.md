# Page spec

What each page of the reference app shows. Both apps, [`gowove/reference-nuxt`](https://github.com/gowove/reference-nuxt) and [`gowove/reference-wove`](https://github.com/gowove/reference-wove), are built from this spec, and the shared suite tests it ([decision 0045](https://github.com/gowove/framework-design/blob/main/decisions/0045-shared-suite-tags-markup-and-pinning.md)).

## Rules for every page

- **Language:** all text is English, exactly as written here.
- **Numbers:** formatted as en-US, with comma separators. Area is shown in km² (`450,295 km²`).
- **Title:** every page has a `<title>`, given below. Pages end it with ` – Countries` (an en dash).
- **Markup:** the suite finds elements by accessible role and visible text, so headings, links, tables and lists must be real HTML elements (`h1`, `a`, `table`, `ul`). `data-testid` is used only where this spec names one.
- **Styling:** every page links the shared stylesheet, [`styles/styles.css`](../styles/styles.css), served by the app as it is, and no other CSS ([decision 0051](https://github.com/gowove/framework-design/blob/main/decisions/0051-shared-stylesheet.md)). It styles HTML elements only, so the markup above is all it needs.
- **Data:** pages get their data from the countries API, at the address in the `COUNTRIES_API_URL` setting ([decision 0050](https://github.com/gowove/framework-design/blob/main/decisions/0050-run-suite-action.md)). It only answers the requests listed under each page; see [The countries API](#the-countries-api) ([decision 0049](https://github.com/gowove/framework-design/blob/main/decisions/0049-countries-data-and-api.md)).
- **Country codes:** URLs use the lowercase three-letter code (`cca3`), for example `/countries/swe`. The countries API is called with the same code.
- **Sorting:** the countries API answers lists already sorted (countries by common name, languages by name, currencies by code). Pages keep that order.

## Phases

| Page          | URL                 | Phase                                  |
| ------------- | ------------------- | -------------------------------------- |
| Home          | `/`                 | 1                                      |
| All countries | `/countries`        | 1 (render), 3 (cached route rule)      |
| One country   | `/countries/[code]` | 1                                      |
| Not found     | any unknown URL     | 1                                      |
| Error         | `/countries/err`    | 1                                      |
| One region    | `/regions/[region]` | 2                                      |
| About         | `/about/[...slug]`  | 2 (render), 3 (static route rule)      |
| Search        | `/search`           | 2 (render), 3 (client-only route rule) |

## The countries API

Served by `gowove/reference-tests` from the pinned mledoze/countries dataset. Every answer is JSON, and allows calls from any origin, so apps can also call it from the browser. A flag is always `{ "url": "<absolute URL of /flags/<code>.svg>", "alt": "Flag of <common name>" }`.

**A country in a list:**

```json
{
  "code": "swe",
  "name": "Sweden",
  "flag": { "url": "http://localhost:4000/flags/swe.svg", "alt": "Flag of Sweden" },
  "region": "Europe",
  "area": 450295
}
```

| Request                        | Answer                                                                         |
| ------------------------------ | ------------------------------------------------------------------------------ |
| `GET /countries`               | Every country, as a list.                                                      |
| `GET /countries?codes=fin,nor` | The named countries, as a list.                                                |
| `GET /countries/<code>`        | One country, with its details (below). 404 for an unknown code; 500 for `err`. |
| `GET /regions/<region>`        | `{ "name": "Europe", "countries": [ … ] }`. 404 for an unknown region.         |
| `GET /flags/<code>.svg`        | The flag image.                                                                |

**One country's details:**

```json
{
  "code": "swe",
  "name": "Sweden",
  "officialName": "Kingdom of Sweden",
  "flag": { "url": "http://localhost:4000/flags/swe.svg", "alt": "Flag of Sweden" },
  "capital": ["Stockholm"],
  "region": "Europe",
  "subregion": "Northern Europe",
  "area": 450295,
  "languages": ["Swedish"],
  "currencies": [{ "code": "SEK", "name": "Swedish krona" }],
  "borders": ["fin", "nor"]
}
```

`subregion` can be `null`; `capital`, `languages`, `currencies` and `borders` can be empty.

## The country table

Used by All countries, One region and Search.

- A `table` with the column headers **Flag**, **Country**, **Region** and **Area**.
- One row per country:
  - **Flag:** the flag image (`flag.url`), with `flag.alt` as its alt text.
  - **Country:** the common name, as a link to `/countries/<code>`.
  - **Region:** the region name, as a link to `/regions/<region, lowercase>`.
  - **Area:** the area, formatted, in km².

## Home

- **URL:** `/`
- **Title:** `Countries of the world – Countries`
- **Data:** none.
- **Shows:**
  - `h1`: **Countries of the world**
  - A paragraph: **Browse every country, with open data from mledoze/countries.**
  - A link **All countries** to `/countries`.
  - An `h2` **Regions**, then a list of links, in this order: **Africa**, **Americas**, **Antarctic**, **Asia**, **Europe**, **Oceania**, each to `/regions/<region, lowercase>`.

## All countries

- **URL:** `/countries`
- **Title:** `All countries – Countries`
- **Data:** `GET /countries`
- **Shows:**
  - `h1`: **All countries**
  - The country table, with every country.
- **Route rule (phase 3):** cached, stale-while-revalidate, for 60 seconds: within that time, repeated requests don't reach the countries API.

## One country

- **URL:** `/countries/[code]`
- **Title:** `<common name> – Countries`, and a meta description: `<common name>: capital, area, languages and neighbours.`
- **Data**, in two loaders:
  - **country** (required): `GET /countries/<code>`
  - **neighbours** (not required): `GET /countries?codes=<border codes, comma-separated>`, only when the country has borders.
- **Shows:**
  - `h1`: the common name.
  - The flag image, as in the country table.
  - A description list (`dl`) with these terms, in this order:
    - **Official name**
    - **Capital:** the capitals, comma-separated, or **None**
    - **Region:** a link, as in the country table
    - **Subregion**, or **None**
    - **Area**
    - **Languages:** comma-separated, or **None**
    - **Currencies:** `<name> (<code>)`, comma-separated, or **None**
  - An `h2` **Neighbours**, then:
    - a list of links to the neighbours' pages; or
    - **No neighbours** when the country has no borders; or
    - **Neighbours couldn't be loaded.** when the neighbours loader fails. The rest of the page still shows.
- **Unknown code:** when the countries API answers 404, the Not found page.
- **The code `err`:** the countries API answers 500, and the app shows the Error page.
- **The code `nbr`:** the countries API answers a made-up country, Testland, whose only border is `err`; its neighbours request answers 500, so the page shows **Neighbours couldn't be loaded.** Testland is in no list.

## Not found

- **When:** a URL that matches no route, an unknown country code, an unknown region, or an unknown about page.
- **Status:** 404
- **Title:** `Page not found – Countries`
- **Shows:**
  - `h1`: **Page not found**
  - A paragraph: **The page you asked for doesn't exist.**
  - A link **Go to the home page** to `/`.

## Error

- **When:** a required loader fails, for example `/countries/err`. Not linked from any page, so static builds don't reach it.
- **Status:** 500
- **Title:** `Something went wrong – Countries`
- **Shows:**
  - `h1`: **Something went wrong**
  - A paragraph: **We couldn't load this page. Please try again later.**
  - A link **Go to the home page** to `/`.

## One region

- **URL:** `/regions/[region]`, with the region in lowercase: `africa`, `americas`, `antarctic`, `asia`, `europe` or `oceania`.
- **Title:** `<Region> – Countries`, for example `Europe – Countries`
- **Data:** `GET /regions/<region>`
- **Shows:**
  - `h1`: the region's `name` (**Europe**).
  - The country table, with the region's countries.
- **Unknown region:** when the countries API answers 404, the Not found page.

## About

- **URL:** `/about/[...slug]`. Three pages exist:

| URL                   | `h1`               | Text                                                                            |
| --------------------- | ------------------ | ------------------------------------------------------------------------------- |
| `/about`              | **About**          | **This app is the reference app for Wove, built twice: in Nuxt and in Wove.**   |
| `/about/data`         | **About the data** | **Country data comes from the mledoze/countries dataset.**                      |
| `/about/data/sources` | **Sources**        | **The mledoze/countries dataset is open data under the Open Database License.** |

- **Title:** `<h1> – Countries`
- **Data:** none. Each page's text comes from a Markdown file in the app, with exactly the text above.
- **Shows:** the `h1`, then the text as a paragraph. `/about` also links to **About the data**, and `/about/data` links to **Sources**.
- **Unknown slug:** the Not found page.
- **Route rule (phase 3):** static: rendered during the build, and served the same on every request.

## Search

- **URL:** `/search`, with the search text in `?q=`.
- **Title:** `Search – Countries`
- **Data:** the browser calls the app's own API route, `GET /api/countries`, once. The app answers it from `GET /countries`, with the same list:

  ```json
  [
    {
      "code": "swe",
      "name": "Sweden",
      "flag": { "url": "http://localhost:4000/flags/swe.svg", "alt": "Flag of Sweden" },
      "region": "Europe",
      "area": 450295
    }
  ]
  ```

- **Shows:**
  - `h1`: **Search**
  - A search box, labelled **Search countries**.
  - As the user types, the country table, filtered to countries whose common name contains the text, ignoring case. The URL's `?q=` follows the text, and loading `/search?q=swe` fills in the box and shows the results.
  - **No countries match.** when nothing matches.
  - With an empty box, the table with every country.
- **Route rule (phase 3):** client-only: the HTML from the server holds no results; the browser renders them.
