// The pinned mledoze/countries dataset (decision 0049). Updating it is a
// deliberate pull request: change the commit and the hash, then run
// `pnpm build:data` and commit the result.
export const DATASET_REPOSITORY = 'mledoze/countries';
export const DATASET_COMMIT = 'f25f71e68111ea6f28144aa7dd83a56685419057';
// SHA-256 of countries.json at that commit, so a changed file fails the build.
export const DATASET_SHA256 = '6db7a7c8b1e7dd64e35532c22d40b26284f481382c53171941df60e1aeb36467';

export const rawUrl = (path: string): string =>
  `https://raw.githubusercontent.com/${DATASET_REPOSITORY}/${DATASET_COMMIT}/${path}`;
