# Wove reference tests

The shared tests for the twin reference apps: the same countries app built in Nuxt 4 ([`gowove/reference-nuxt`](https://github.com/gowove/reference-nuxt)) and in Wove ([`gowove/reference-wove`](https://github.com/gowove/reference-wove)).

This repository holds:

- the shared end-to-end suite, tagged by phase and feature
- the [page spec](docs/page-spec.md) both apps are built from
- the [shared stylesheet](styles/styles.css) both apps serve
- the countries API and its data, built from the open dataset [mledoze/countries](https://github.com/mledoze/countries)
- the k6 load-test scripts

Both apps run a pinned, tagged release of this repository through a reusable workflow.

The design behind it is in [`gowove/framework-design`](https://github.com/gowove/framework-design): decisions [0008](https://github.com/gowove/framework-design/blob/main/decisions/0008-test-projects.md), [0026](https://github.com/gowove/framework-design/blob/main/decisions/0026-shared-test-repository.md), [0045](https://github.com/gowove/framework-design/blob/main/decisions/0045-shared-suite-tags-markup-and-pinning.md) and [0049](https://github.com/gowove/framework-design/blob/main/decisions/0049-countries-data-and-api.md). Decisions for this repository go through an RFC there ([decision 0047](https://github.com/gowove/framework-design/blob/main/decisions/0047-decisions-for-code-repositories.md)).

## Running the suite against an app

Each reference app sets itself up and builds itself in its own workflow, then runs the suite with this repository's composite action, pinned to a release ([decision 0050](https://github.com/gowove/framework-design/blob/main/decisions/0050-run-suite-action.md)):

```yaml
- uses: gowove/reference-tests/.github/actions/run-suite@v0.1.0
  with:
    start-command: node .output/server/index.mjs
    app-url: http://localhost:3000
    phase: 1
    browsers: chromium
```

The action starts the countries API and the app, with `COUNTRIES_API_URL` set, waits for both, and runs every test tagged `@phase1` up to the given phase. Without `phase`, it runs the whole suite. `browsers` takes `chromium`, `firefox` and `webkit`, separated by spaces.

To run the suite locally, start the countries API with `COUNTRIES_API_STATS=1` (the route-rule tests read its request counts) and your app, then:

```sh
REFERENCE_APP_URL=http://localhost:3000 COUNTRIES_API_URL=http://localhost:4000 PHASE=1 pnpm test --project=chromium
```

## Load tests

The same [k6 script](load/pages.js) runs against both apps (decision 0013). [`load/run.ts`](load/run.ts) starts the countries API and one or two apps on the same machine, warms them up, and alternates rounds A, B, A, B (decision 0016). It reports requests per second, p50, p95 and p99 response times and peak memory, as medians with their spread, and the ratios of B against A that the load-test budgets use: throughput at least 0.95×, p95 at most 1.05× and memory at most 0.9× (decisions 0036 and 0053). Budgets only fail the run with `LOAD_ENFORCE_BUDGETS=1`.

k6 itself is downloaded at a pinned version and checked against its published SHA-256 (decision 0048):

```sh
pnpm load:install   # k6 into .k6/
LOAD_A_NAME=nuxt LOAD_A_CWD=../reference-nuxt LOAD_A_URL=http://localhost:3000 \
LOAD_A_START='NUXT_PUBLIC_COUNTRIES_API_URL=$COUNTRIES_API_URL exec node .output/server/index.mjs' \
pnpm load
```

Add the same variables with `LOAD_B_` for a second app. `LOAD_ROUNDS`, `LOAD_VUS`, `LOAD_DURATION` and `PHASE` change the load. Start each server directly (with `exec`, not through `pnpm start`), so its memory isn't mixed with a wrapper's. Results go to `load-results/`.

In CI, the [`load-test` action](.github/actions/load-test/action.yml) does the same and uploads the results. Absolute numbers from shared runners are indicative only; the same app measured against itself varies by about 5%.

## The countries API

The reference apps get their data from the countries API, served from the pre-built files in [`data/`](data/):

```sh
pnpm install
pnpm countries-api        # listens on http://localhost:4000
```

`PORT` changes the port, and `COUNTRIES_API_URL` sets the public address used in flag URLs. The requests and answers are listed in the [page spec](docs/page-spec.md#the-countries-api).

To update the data, change the commit and hash in [`countries-api/source.ts`](countries-api/source.ts), run `pnpm build:data`, and commit the result. CI checks that `data/` matches the pinned dataset.

## License

The code is under the [MIT](LICENSE) license. The country data in `data/` is under the [Open Database License](data/LICENSE), from [mledoze/countries](https://github.com/mledoze/countries).
