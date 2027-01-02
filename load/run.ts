// Runs the reference app's load test against one app, or two side by side
// (decision 0016): both apps run on the same machine, and the rounds alternate
// A, B, A, B... Results are medians and spread over the rounds, and ratios of
// B against A. Run with `pnpm load`.
//
// Each app is described by environment variables, for example:
//   LOAD_A_NAME=nuxt LOAD_A_START="pnpm start" LOAD_A_CWD=../reference-nuxt
//   LOAD_A_URL=http://localhost:3000
// and the same with LOAD_B_ for a second app. See README.md.
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { cpus, totalmem, release, type } from 'node:os';
import { mkdir, readFile, writeFile, appendFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { K6_BINARY } from './install-k6.ts';
import { treeRssBytes } from './process-memory.ts';

const ROOT = path.join(import.meta.dirname, '..');
const env = process.env;

interface App {
  side: 'A' | 'B';
  name: string;
  start: string;
  cwd: string;
  url: string;
  process?: ChildProcess;
}

interface Round {
  side: 'A' | 'B';
  round: number;
  requestsPerSecond: number;
  p50: number;
  p95: number;
  p99: number;
  failedRate: number;
  peakRssBytes: number;
}

const appFrom = (side: 'A' | 'B'): App | undefined => {
  const start = env[`LOAD_${side}_START`];
  if (!start) return undefined;
  return {
    side,
    name: env[`LOAD_${side}_NAME`] ?? side,
    start,
    cwd: path.resolve(env[`LOAD_${side}_CWD`] ?? '.'),
    url: env[`LOAD_${side}_URL`] ?? 'http://localhost:3000',
  };
};

const rounds = Number(env.LOAD_ROUNDS ?? 3);
const vus = env.LOAD_VUS ?? '20';
const duration = env.LOAD_DURATION ?? '30s';
const warmup = env.LOAD_WARMUP ?? '10s';
const phase = env.PHASE ?? '3';
const resultsDir = path.resolve(env.LOAD_RESULTS_DIR ?? path.join(ROOT, 'load-results'));
const countriesApiPort = env.COUNTRIES_API_PORT ?? '4000';
const countriesApiUrl = `http://localhost:${countriesApiPort}`;
const enforceBudgets = env.LOAD_ENFORCE_BUDGETS === '1';

const apps = [appFrom('A'), appFrom('B')].filter((a): a is App => a !== undefined);
if (apps.length === 0) throw new Error('Set at least LOAD_A_START (see load/run.ts).');

const started: ChildProcess[] = [];

const startProcess = (command: string, cwd: string, extraEnv: Record<string, string>) => {
  // Its own process group, so the whole tree can be stopped at the end.
  const child = spawn('bash', ['-c', command], {
    cwd,
    env: { ...env, ...extraEnv },
    detached: true,
    stdio: 'ignore',
  });
  started.push(child);
  return child;
};

const stopAll = () => {
  for (const child of started) {
    if (child.pid !== undefined) {
      try {
        process.kill(-child.pid, 'SIGTERM');
      } catch {
        // Already gone.
      }
    }
  }
};
process.on('exit', stopAll);

const waitFor = async (url: string, seconds: number): Promise<void> => {
  for (let i = 0; i < seconds * 2; i++) {
    try {
      await fetch(url);
      return;
    } catch {
      await sleep(500);
    }
  }
  throw new Error(`Nothing answered at ${url} within ${String(seconds)} seconds`);
};

const runK6 = async (app: App, runDuration: string, summaryFile: string): Promise<number> => {
  let peak = 0;
  const pid = app.process?.pid;
  const sampler = setInterval(() => {
    if (pid !== undefined) peak = Math.max(peak, treeRssBytes(pid));
  }, 200);
  await new Promise<void>((resolve, reject) => {
    const k6 = spawn(
      K6_BINARY,
      [
        'run',
        '--quiet',
        '--summary-export',
        summaryFile,
        '-e',
        `BASE_URL=${app.url}`,
        '-e',
        `VUS=${vus}`,
        '-e',
        `DURATION=${runDuration}`,
        '-e',
        `PHASE=${phase}`,
        path.join(ROOT, 'load', 'pages.js'),
      ],
      // No usage statistics to Grafana, and only errors on the console.
      { stdio: ['ignore', 'ignore', 'inherit'], env: { ...env, K6_NO_USAGE_REPORT: 'true' } },
    );
    k6.on('error', reject);
    k6.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`k6 failed against ${app.name} (exit ${String(code)})`));
    });
  });
  clearInterval(sampler);
  return peak;
};

interface K6Summary {
  metrics: {
    http_reqs: { rate: number };
    http_req_duration: { med: number; 'p(95)': number; 'p(99)': number };
    http_req_failed: { value: number };
  };
}

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? (sorted[middle] ?? 0)
    : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
};

const machine = () => ({
  cpu: cpus()[0]?.model ?? 'unknown',
  cores: cpus().length,
  memoryBytes: totalmem(),
  os: `${type()} ${release()}`,
  node: process.version,
  k6: execFileSync(K6_BINARY, ['version'], { encoding: 'utf8' }).trim(),
  runner: env.RUNNER_NAME
    ? `GitHub Actions (${env.RUNNER_OS ?? ''}, ${env.RUNNER_ARCH ?? ''})`
    : 'local',
});

// Start the countries API and the apps.
await mkdir(resultsDir, { recursive: true });
startProcess('node countries-api/server.ts', ROOT, {
  PORT: countriesApiPort,
  COUNTRIES_API_URL: countriesApiUrl,
});
await waitFor(`${countriesApiUrl}/countries/swe`, 30);
for (const app of apps) {
  app.process = startProcess(app.start, app.cwd, { COUNTRIES_API_URL: countriesApiUrl });
  await waitFor(`${app.url}/`, 120);
}

// Warm up each app, then alternate the rounds.
for (const app of apps) {
  console.log(`Warming up ${app.name}...`);
  await runK6(app, warmup, path.join(resultsDir, `warmup-${app.side}.json`));
}
const results: Round[] = [];
for (let round = 1; round <= rounds; round++) {
  for (const app of apps) {
    console.log(`Round ${String(round)} of ${String(rounds)}: ${app.name}`);
    const file = path.join(resultsDir, `round-${String(round)}-${app.side}.json`);
    const peakRssBytes = await runK6(app, duration, file);
    const summary = JSON.parse(await readFile(file, 'utf8')) as K6Summary;
    results.push({
      side: app.side,
      round,
      requestsPerSecond: summary.metrics.http_reqs.rate,
      p50: summary.metrics.http_req_duration.med,
      p95: summary.metrics.http_req_duration['p(95)'],
      p99: summary.metrics.http_req_duration['p(99)'],
      failedRate: summary.metrics.http_req_failed.value,
      peakRssBytes,
    });
  }
}
stopAll();

// Summarise.
const sides = apps.map((app) => {
  const mine = results.filter((r) => r.side === app.side);
  const stat = (key: keyof Round) => {
    const values = mine.map((r) => Number(r[key]));
    return { median: median(values), min: Math.min(...values), max: Math.max(...values) };
  };
  return {
    side: app.side,
    name: app.name,
    requestsPerSecond: stat('requestsPerSecond'),
    p50: stat('p50'),
    p95: stat('p95'),
    p99: stat('p99'),
    peakRssBytes: stat('peakRssBytes'),
  };
});

const [a, b] = sides;
const ratios =
  a && b
    ? {
        throughput: b.requestsPerSecond.median / a.requestsPerSecond.median,
        p95: b.p95.median / a.p95.median,
        memory: b.peakRssBytes.median / a.peakRssBytes.median,
      }
    : undefined;
// Decisions 0036 and 0053: B (Wove) must reach parity with A (Nuxt), within a
// margin for the ~5% noise of shared runners.
export const BUDGETS = { throughput: 0.95, p95: 1.05, memory: 0.9 };
const budgets = ratios
  ? {
      throughput: ratios.throughput >= BUDGETS.throughput,
      p95: ratios.p95 <= BUDGETS.p95,
      memory: ratios.memory <= BUDGETS.memory,
    }
  : undefined;

const summary = {
  date: new Date().toISOString(),
  settings: { rounds, vus, duration, warmup, phase },
  machine: machine(),
  sides,
  ratios,
  budgets,
  rounds: results,
};
await writeFile(path.join(resultsDir, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);

const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(0)} MB`;
const ms = (value: number) => `${value.toFixed(1)} ms`;
const spread = (s: { median: number; min: number; max: number }, f: (n: number) => string) =>
  `${f(s.median)} (${f(s.min)}–${f(s.max)})`;
const lines = [
  '## Load test',
  '',
  `${String(rounds)} rounds of ${duration} at ${vus} virtual users, phase ${phase} pages, on ${summary.machine.runner}: ${summary.machine.cpu}, ${String(summary.machine.cores)} cores. Absolute numbers are indicative only (decision 0016).`,
  '',
  '| App | Requests/s | p50 | p95 | p99 | Peak memory |',
  '| --- | --- | --- | --- | --- | --- |',
  ...sides.map(
    (s) =>
      `| ${s.name} | ${spread(s.requestsPerSecond, (n) => n.toFixed(0))} | ${ms(s.p50.median)} | ${spread(s.p95, ms)} | ${ms(s.p99.median)} | ${spread(s.peakRssBytes, mb)} |`,
  ),
  '',
  ...(ratios && budgets && a && b
    ? [
        `**${b.name} against ${a.name}:** throughput ${ratios.throughput.toFixed(2)}× (budget at least ${String(BUDGETS.throughput)}×: ${budgets.throughput ? 'meets' : 'misses'}), p95 ${ratios.p95.toFixed(2)}× (at most ${String(BUDGETS.p95)}×: ${budgets.p95 ? 'meets' : 'misses'}), memory ${ratios.memory.toFixed(2)}× (at most ${String(BUDGETS.memory)}×: ${budgets.memory ? 'meets' : 'misses'}).`,
        '',
      ]
    : []),
];
await writeFile(path.join(resultsDir, 'summary.md'), lines.join('\n'));
if (env.GITHUB_STEP_SUMMARY) await appendFile(env.GITHUB_STEP_SUMMARY, `${lines.join('\n')}\n`);
console.log(lines.join('\n'));

if (enforceBudgets && budgets && !Object.values(budgets).every(Boolean)) {
  console.error('A load-test budget was missed (decisions 0036 and 0053).');
  process.exitCode = 1;
}
