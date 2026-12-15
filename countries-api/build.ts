// Builds data/ from the pinned dataset: one JSON file per answer, the flags,
// and the dataset's license. Run with `pnpm build:data`.
import { createHash } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { buildAnswers, type SourceCountry } from './answers.ts';
import { answerFile, DATA_DIR, FLAGS_DIR } from './files.ts';
import { DATASET_COMMIT, DATASET_REPOSITORY, DATASET_SHA256, rawUrl } from './source.ts';

const download = async (file: string): Promise<Buffer> => {
  const response = await fetch(rawUrl(file));
  if (!response.ok) throw new Error(`Downloading ${file} failed: HTTP ${String(response.status)}`);
  return Buffer.from(await response.arrayBuffer());
};

const source = await download('countries.json');
const hash = createHash('sha256').update(source).digest('hex');
if (hash !== DATASET_SHA256) {
  throw new Error(`countries.json has SHA-256 ${hash}, expected ${DATASET_SHA256}`);
}
const countries = JSON.parse(source.toString('utf8')) as SourceCountry[];

await rm(DATA_DIR, { recursive: true, force: true });

const answers = buildAnswers(countries);
for (const [key, answer] of answers) {
  const file = answerFile(key);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(answer, null, 2)}\n`);
}

await mkdir(FLAGS_DIR, { recursive: true });
const codes = countries.map((c) => c.cca3.toLowerCase());
for (let i = 0; i < codes.length; i += 20) {
  await Promise.all(
    codes.slice(i, i + 20).map(async (code) => {
      await writeFile(path.join(FLAGS_DIR, `${code}.svg`), await download(`data/${code}.svg`));
    }),
  );
}

await writeFile(path.join(DATA_DIR, 'LICENSE'), await download('LICENSE'));
await writeFile(
  path.join(DATA_DIR, 'README.md'),
  `# Country data

Built by \`pnpm build:data\` from [${DATASET_REPOSITORY}](https://github.com/${DATASET_REPOSITORY}) at commit [\`${DATASET_COMMIT.slice(0, 7)}\`](https://github.com/${DATASET_REPOSITORY}/tree/${DATASET_COMMIT}). Don't edit these files by hand.

This data is made available under the [Open Database License](LICENSE) (ODbL), as is the dataset it's built from. The rest of this repository is under the MIT license.
`,
);

console.log(`Built ${String(answers.size)} answers and ${String(codes.length)} flags.`);
