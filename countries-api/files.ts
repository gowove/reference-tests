// Where each answer is stored under data/.
import path from 'node:path';

export const DATA_DIR = path.join(import.meta.dirname, '..', 'data');
export const ANSWERS_DIR = path.join(DATA_DIR, 'answers');
export const FLAGS_DIR = path.join(DATA_DIR, 'flags');

// '/countries'               -> countries.json
// '/countries/swe'           -> countries/swe.json
// '/countries?codes=fin,nor' -> countries-codes/fin,nor.json
// '/regions/europe'          -> regions/europe.json
export const answerFile = (key: string): string => {
  const codes = /^\/countries\?codes=(.+)$/.exec(key);
  const relative = codes ? `countries-codes/${codes[1] ?? ''}` : key.slice(1);
  return path.join(ANSWERS_DIR, `${relative}.json`);
};

export const answerKey = (file: string): string => {
  const relative = path
    .relative(ANSWERS_DIR, file)
    .split(path.sep)
    .join('/')
    .replace(/\.json$/, '');
  const codes = /^countries-codes\/(.+)$/.exec(relative);
  return codes ? `/countries?codes=${codes[1] ?? ''}` : `/${relative}`;
};
