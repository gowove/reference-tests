# Wove reference tests

The shared tests for the twin reference apps: the same REST Countries app built in Nuxt 4 ([`gowove/reference-nuxt`](https://github.com/gowove/reference-nuxt)) and in Wove ([`gowove/reference-wove`](https://github.com/gowove/reference-wove)).

This repository holds:

- the shared end-to-end suite, tagged by phase and feature
- the [page spec](docs/page-spec.md) both apps are built from
- the fake REST Countries API and its recorded responses
- the k6 load-test scripts

Both apps run a pinned, tagged release of this repository through a reusable workflow.

The design behind it is in [`gowove/framework-design`](https://github.com/gowove/framework-design): decisions [0008](https://github.com/gowove/framework-design/blob/main/decisions/0008-test-projects.md), [0026](https://github.com/gowove/framework-design/blob/main/decisions/0026-shared-test-repository.md), [0045](https://github.com/gowove/framework-design/blob/main/decisions/0045-shared-suite-tags-markup-and-pinning.md) and [0046](https://github.com/gowove/framework-design/blob/main/decisions/0046-recorded-responses-and-fake-api.md). Decisions for this repository go through an RFC there ([decision 0047](https://github.com/gowove/framework-design/blob/main/decisions/0047-decisions-for-code-repositories.md)).

## License

[MIT](LICENSE)
