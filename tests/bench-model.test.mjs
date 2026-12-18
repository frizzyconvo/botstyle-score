// Regression tests for bench-model.mjs (D1, D2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runPool, readResults, writeResults } from '../bench-model.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// D1: the worker limit must hold for the whole run.
test('D1: runPool never exceeds the worker limit and runs every item', async () => {
  let active = 0, peak = 0;
  const done = [];
  await runPool([...Array(20).keys()], 3, async (i) => {
    active++;
    peak = Math.max(peak, active);
    await sleep(5 + (i % 4) * 3);
    active--;
    done.push(i);
  });
  assert.equal(peak, 3);
  assert.equal(done.length, 20);
});

// D2: an unreadable results file must not be treated as empty and overwritten.
test('D2: readResults refuses an unreadable results file', () => {
  const file = join(mkdtempSync(join(tmpdir(), 'bench-')), 'r.json');
  writeFileSync(file, '{"model": {"samples": [');
  assert.throws(() => readResults(file), /unreadable/);
});

test('D2: writeResults leaves valid JSON and no temp file', () => {
  const file = join(mkdtempSync(join(tmpdir(), 'bench-')), 'r.json');
  writeResults(file, { m: { samples: [1] } });
  assert.deepEqual(JSON.parse(readFileSync(file, 'utf-8')), { m: { samples: [1] } });
  assert.equal(existsSync(`${file}.tmp`), false);
});
