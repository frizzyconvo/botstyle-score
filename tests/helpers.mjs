// Test helpers: run the browser modules under Node.
import { readFileSync } from 'node:fs';
import winkPosTagger from 'wink-pos-tagger';
import { setPosTagger } from '../js/pos-tagger.js';

const ROOT = new URL('../', import.meta.url);

// js/metrics.js loads its lists with fetch('./data/...'); serve those paths from disk.
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, ...rest) => {
  if (typeof url === 'string' && url.startsWith('./')) {
    const body = readFileSync(new URL(url, ROOT), 'utf8');
    return { ok: true, status: 200, json: async () => JSON.parse(body), text: async () => body };
  }
  return realFetch(url, ...rest);
};

export function useLocalPosTagger() {
  setPosTagger(winkPosTagger());
}

// The contrast detector logs every step; silence it while fn runs.
export function quiet(fn) {
  const saved = {};
  for (const k of ['log', 'group', 'groupEnd', 'warn', 'error']) {
    saved[k] = console[k];
    console[k] = () => {};
  }
  try {
    return fn();
  } finally {
    Object.assign(console, saved);
  }
}
