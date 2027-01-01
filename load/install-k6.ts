// Downloads the pinned k6 release to .k6/k6 and checks its SHA-256.
// Run with `pnpm load:install`. Linux on x86-64 only, like the CI runners.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { K6_SHA256_LINUX_AMD64, K6_VERSION } from './k6-version.ts';

export const K6_DIR = path.join(import.meta.dirname, '..', '.k6');
export const K6_BINARY = path.join(K6_DIR, 'k6');

const installedVersion = (): string => {
  try {
    return execFileSync(K6_BINARY, ['version'], { encoding: 'utf8' });
  } catch {
    return '';
  }
};

if (existsSync(K6_BINARY) && installedVersion().includes(`k6 ${K6_VERSION} `)) {
  console.log(`k6 ${K6_VERSION} is already installed in .k6/`);
} else {
  if (process.platform !== 'linux' || process.arch !== 'x64') {
    throw new Error('The pinned k6 download is for Linux on x86-64 only.');
  }
  const name = `k6-${K6_VERSION}-linux-amd64`;
  const url = `https://github.com/grafana/k6/releases/download/${K6_VERSION}/${name}.tar.gz`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Downloading k6 failed: HTTP ${String(response.status)}`);
  const archive = Buffer.from(await response.arrayBuffer());
  const hash = createHash('sha256').update(archive).digest('hex');
  if (hash !== K6_SHA256_LINUX_AMD64) {
    throw new Error(`k6 archive has SHA-256 ${hash}, expected ${K6_SHA256_LINUX_AMD64}`);
  }
  await rm(K6_DIR, { recursive: true, force: true });
  await mkdir(K6_DIR, { recursive: true });
  const archivePath = path.join(K6_DIR, `${name}.tar.gz`);
  await writeFile(archivePath, archive);
  execFileSync('tar', ['-xzf', archivePath, '-C', K6_DIR, '--strip-components=1', `${name}/k6`]);
  await rm(archivePath);
  console.log(installedVersion().trim());
}
