// The countries API (decision 0049): serves the pre-built answers in data/.
// Run with `pnpm countries-api`. PORT sets the port (default 4000), and
// COUNTRIES_API_URL the public address used in flag URLs.
import { readdir, readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE_URL_TOKEN, codesKey, type Answer } from './answers.ts';
import { ANSWERS_DIR, answerKey, FLAGS_DIR } from './files.ts';

interface Loaded {
  status: number;
  body: string;
}

const filesIn = async (dir: string): Promise<string[]> =>
  (await readdir(dir, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name));

// Everything is read once at startup, so answers take the same time on every request.
const load = async (baseUrl: string) => {
  const answers = new Map<string, Loaded>();
  for (const file of await filesIn(ANSWERS_DIR)) {
    const answer = JSON.parse(await readFile(file, 'utf8')) as Answer;
    answers.set(answerKey(file), {
      status: answer.status,
      body: JSON.stringify(answer.body).replaceAll(BASE_URL_TOKEN, baseUrl),
    });
  }
  const flags = new Map<string, Buffer>();
  for (const file of await filesIn(FLAGS_DIR)) {
    flags.set(`/flags/${path.basename(file)}`, await readFile(file));
  }
  return { answers, flags };
};

const requestKey = (url: URL): string => {
  const codes = url.searchParams.get('codes');
  if (url.pathname === '/countries' && codes !== null) {
    return `/countries?codes=${codesKey(codes.split(','))}`;
  }
  return url.pathname;
};

export const startCountriesApi = async (options: {
  port: number;
  baseUrl?: string;
  // Counts requests per answer at GET /_stats, for the route-rule tests.
  stats?: boolean;
}): Promise<{ server: Server; url: string }> => {
  const baseUrl = options.baseUrl ?? `http://localhost:${String(options.port)}`;
  const { answers, flags } = await load(baseUrl);
  const counts = new Map<string, number>();

  const server = createServer((request, response) => {
    // Apps can call the countries API from the browser, for example on
    // client-side navigation. The data is public and read-only.
    response.setHeader('access-control-allow-origin', '*');
    const url = new URL(request.url ?? '/', 'http://localhost');
    if (request.method === 'OPTIONS') {
      response
        .writeHead(204, {
          'access-control-allow-methods': 'GET, HEAD',
          'access-control-max-age': '86400',
        })
        .end();
      return;
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { allow: 'GET, HEAD, OPTIONS' }).end();
      return;
    }
    if (options.stats && url.pathname === '/_stats') {
      response
        .writeHead(200, { 'content-type': 'application/json' })
        .end(JSON.stringify(Object.fromEntries(counts)));
      return;
    }
    const flag = flags.get(url.pathname);
    if (flag) {
      response.writeHead(200, { 'content-type': 'image/svg+xml' }).end(flag);
      return;
    }
    const key = requestKey(url);
    counts.set(key, (counts.get(key) ?? 0) + 1);
    const answer = answers.get(key);
    if (!answer) {
      // Loud on purpose: an unknown request usually means an app asks for
      // something the page spec doesn't list.
      console.error(`countries API: no answer for GET ${key}`);
      response
        .writeHead(404, { 'content-type': 'application/json' })
        .end(JSON.stringify({ error: 'Not found' }));
      return;
    }
    response.writeHead(answer.status, { 'content-type': 'application/json' }).end(answer.body);
  });

  await new Promise<void>((resolve) => server.listen(options.port, resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : options.port;
  return { server, url: `http://localhost:${String(port)}` };
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 4000);
  const { url } = await startCountriesApi({
    port,
    baseUrl: process.env.COUNTRIES_API_URL,
    stats: process.env.COUNTRIES_API_STATS === '1',
  });
  console.log(`countries API listening on ${url}`);
}
