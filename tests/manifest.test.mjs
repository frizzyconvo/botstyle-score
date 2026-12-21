// data/manifest.json must list every data file with a matching count and checksum, and point to a
// section of docs/sources.md. A list edited without updating its record fails here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { STAGE1_REGEXES } from '../js/regexes-stage1.js';
import { STAGE2_REGEXES } from '../js/regexes-stage2.js';

const ROOT = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT));
const manifest = JSON.parse(read('data/manifest.json'));
const KINDS = ['words', 'bigrams', 'trigrams', 'patterns', 'profile', 'frequencies', 'prompts', 'leaderboard', 'sample'];
const USES = ['score', 'display', 'leaderboard', 'none'];
const REQUIRED = ['id', 'file', 'kind', 'used_for', 'source', 'source_url', 'method', 'license', 'added', 'doc'];

function count(e) {
  if (e.kind === 'patterns') {
    return Object.keys(e.file.includes('stage1') ? STAGE1_REGEXES : STAGE2_REGEXES).length;
  }
  if (e.kind === 'profile') {
    const p = JSON.parse(read(e.file))['human-authored'];
    return p.top_bigrams.length + p.top_trigrams.length;
  }
  if (e.kind === 'sample') return read(e.file).toString().split('\n').length - 1;
  return JSON.parse(read(e.file)).length;
}

// GitHub heading anchors: lowercase, punctuation dropped, spaces to hyphens.
const slug = (h) => h.trim().toLowerCase().replace(/[^\w\- ]/g, '').replace(/ /g, '-');
const anchors = new Set(
  read('docs/sources.md').toString().split('\n').filter((l) => /^#{2,3} /.test(l)).map((l) => slug(l.replace(/^#+ /, '')))
);

test('ids are unique and every entry has the required fields', () => {
  const ids = manifest.entries.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const e of manifest.entries) {
    for (const k of REQUIRED) assert.ok(e[k], `${e.id}: missing ${k}`);
    assert.ok(KINDS.includes(e.kind), `${e.id}: unknown kind ${e.kind}`);
    assert.ok(USES.includes(e.used_for), `${e.id}: unknown used_for ${e.used_for}`);
  }
});

test('every file in data/ has a manifest entry', () => {
  const listed = new Set(manifest.entries.map((e) => e.file));
  for (const f of readdirSync(new URL('data/', ROOT))) {
    if (f === 'manifest.json') continue;
    assert.ok(listed.has(`data/${f}`), `data/${f} has no entry in data/manifest.json`);
  }
});

test('counts and checksums match the files', () => {
  for (const e of manifest.entries) {
    if (e.generated) continue;
    assert.equal(createHash('sha256').update(read(e.file)).digest('hex'), e.sha256, `${e.id}: checksum changed`);
    if (e.entries !== null) assert.equal(count(e), e.entries, `${e.id}: entry count changed`);
  }
});

test('every entry links to a section of docs/sources.md', () => {
  for (const e of manifest.entries) {
    const [file, anchor] = e.doc.split('#');
    assert.equal(file, 'docs/sources.md', e.id);
    assert.ok(anchors.has(anchor), `${e.id}: no heading for #${anchor}`);
  }
});
