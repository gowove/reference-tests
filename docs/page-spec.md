# Page spec

What each page of the reference app shows. Both apps, [`gowove/reference-nuxt`](https://github.com/gowove/reference-nuxt) and [`gowove/reference-wove`](https://github.com/gowove/reference-wove), are built from this spec, and the shared suite tests it ([decision 0045](https://github.com/gowove/framework-design/blob/main/decisions/0045-shared-suite-tags-markup-and-pinning.md)).

## Rules for every page

- **Language:** all text is English, exactly as written here.
- **Numbers:** formatted as en-US, with comma separators (`10,379,295`). Area is shown in km² (`450,295 km²`).
- **Title:** every page has a `<title>`, given below. Pages end it with ` – Countries` (an en dash).
- **Markup:** the suite finds elements by accessible role and visible text, so headings, links, tables and lists must be real HTML elements (`h1`, `a`, `table`, `ul`). `data-testid` is used only where this spec names one.
- **Data:** pages get their data from REST Countries v3.1 through the API base URL setting. In tests it points to the fake API, which only answers the requests listed under each page ([decision 0046](https://github.com/gowove/framework-design/blob/main/decisions/0046-recorded-responses-and-fake-api.md)).
- **Country codes:** URLs use the lowercase `cca3` code, for example `/countries/swe`. The API is called with the same code.
- **Sorting:** country lists are sorted by common name, in English alphabetical order (`localeCompare` with `en`).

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

## The country table

Used by All countries, One region and Search.

- A `table` with the column headers **Flag**, **Country**, **Region** and **Population**.
- One row per country:
  - **Flag:** the flag image (`flags.png`), with `flags.alt` as its alt text, or `Flag of <common name>` when the API gives none.
  - **Country:** the common name, as a link to `/countries/<code>`.
  - **Region:** the region name, as a link to `/regions/<region, lowercase>`.
  - **Population:** the population, formatted.

## Home

- **URL:** `/`
- **Title:** `Countries of the world – Countries`
- **Data:** none.
- **Shows:**
  - `h1`: **Countries of the world**
  - A paragraph: **Browse every country, with data from REST Countries.**
  - A link **All countries** to `/countries`.
  - An `h2` **Regions**, then a list of links, in this order: **Africa**, **Americas**, **Antarctic**, **Asia**, **Europe**, **Oceania**, each to `/regions/<region, lowercase>`.

## All countries

- **URL:** `/countries`
- **Title:** `All countries – Countries`
- **Data:** `GET /v3.1/all?fields=name,cca3,flags,region,population`
- **Shows:**
  - `h1`: **All countries**
  - The country table, with every country.
- **Route rule (phase 3):** cached, stale-while-revalidate.

## One country

- **URL:** `/countries/[code]`
- **Title:** `<common name> – Countries`, and a meta description: `<common name>: capital, population, languages and neighbours.`
- **Data**, in two loaders:
  - **country** (required): `GET /v3.1/alpha/<code>?fields=name,cca3,flags,capital,region,subregion,population,area,languages,currencies,borders`
  - **neighbours** (not required): `GET /v3.1/alpha?codes=<border codes, comma-separated>&fields=name,cca3`, only when the country has borders.
- **Shows:**
  - `h1`: the common name.
  - The flag image, as in the country table.
  - A description list (`dl`) with these terms, in this order:
    - **Official name**
    - **Capital:** the capitals, comma-separated, or **None**
    - **Region:** a link, as in the country table
    - **Subregion**, or **None**
    - **Population**
    - **Area**
    - **Languages:** comma-separated, sorted, or **None**
    - **Currencies:** `<name> (<code>)`, comma-separated, sorted by code, or **None**
  - An `h2` **Neighbours**, then:
    - a list of links to the neighbours' pages, sorted by common name; or
    - **No neighbours** when the country has no borders; or
    - **Neighbours couldn't be loaded.** when the neighbours loader fails. The rest of the page still shows.
- **Unknown code:** when the API answers 404, the Not found page.
- **The code `err`:** the fake API answers 500, and the app shows the Error page.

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
- **Data:** `GET /v3.1/region/<region>?fields=name,cca3,flags,region,population`
- **Shows:**
  - `h1`: the region name, capitalised as in the API (**Europe**).
  - The country table, with the region's countries.
- **Unknown region:** the Not found page.

## About

- **URL:** `/about/[...slug]`. Three pages exist:

| URL                   | `h1`               | Text                                                                          |
| --------------------- | ------------------ | ----------------------------------------------------------------------------- |
| `/about`              | **About**          | **This app is the reference app for Wove, built twice: in Nuxt and in Wove.** |
| `/about/data`         | **About the data** | **Country data comes from REST Countries.**                                   |
| `/about/data/sources` | **Sources**        | **REST Countries is a free API with data about every country.**               |

- **Title:** `<h1> – Countries`
- **Data:** none. Each page's text comes from a Markdown file in the app, with exactly the text above.
- **Shows:** the `h1`, then the text as a paragraph. `/about` also links to **About the data**, and `/about/data` links to **Sources**.
- **Unknown slug:** the Not found page.
- **Route rule (phase 3):** static.

## Search

- **URL:** `/search`, with the search text in `?q=`.
- **Title:** `Search – Countries`
- **Data:** the browser calls the app's own API route, `GET /api/countries`, once. The app answers it from `GET /v3.1/all?fields=name,cca3,flags,region,population`, as JSON:

  ```json
  [
    {
      "code": "swe",
      "name": "Sweden",
      "flag": { "url": "…", "alt": "…" },
      "region": "Europe",
      "population": 10379295
    }
  ]
  ```

- **Shows:**
  - `h1`: **Search**
  - A search box, labelled **Search countries**.
  - As the user types, the country table, filtered to countries whose common name contains the text, ignoring case. The URL's `?q=` follows the text, and loading `/search?q=swe` fills in the box and shows the results.
  - **No countries match.** when nothing matches.
  - With an empty box, the table with every country.
- **Route rule (phase 3):** client-only.
