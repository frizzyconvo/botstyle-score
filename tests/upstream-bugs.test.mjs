// Regression tests for the upstream bugs (A1-A5). Tests marked `todo` describe the correct
// behavior and fail today; remove the `todo` when the matching fix lands.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { quiet, useLocalPosTagger } from './helpers.mjs';
import { loadSlopSets, computeSlopIndex } from '../js/metrics.js';
import { wordsOnlyLower, alphaTokens, normalizeText } from '../js/utils.js';
import { extractContrastMatches } from '../js/contrast-detector.js';
import { tagStreamWithOffsets } from '../js/pos-tagger.js';
import { STAGE1_REGEXES } from '../js/regexes-stage1.js';
import { STAGE2_REGEXES } from '../js/regexes-stage2.js';

before(async () => {
  await loadSlopSets();
  useLocalPosTagger();
});

const slop = (text) => computeSlopIndex(alphaTokens(wordsOnlyLower(text)), true);
const hitList = (hits) => hits.map(([phrase]) => phrase);
const stage1 = (text) =>
  Object.entries(STAGE1_REGEXES)
    .filter(([, re]) => [...normalizeText(text).matchAll(re)].length > 0)
    .map(([name]) => name);

// Baseline: behavior that works today and must keep working.
test('slop words are counted', () => {
  assert.deepEqual(hitList(slop('A rich tapestry of light.').wordHits), ['tapestry']);
});

test('stage-1 "not X, but Y" matches', () => {
  assert.ok(stage1('It was not a choice, but a necessity.').includes('RE_NOT_BUT'));
});

test('contrast detector runs with the local POS tagger', () => {
  const matches = quiet(() => extractContrastMatches('It was not a choice, but a necessity.'));
  assert.equal(matches.length, 1);
});

// A1: the trigram list is stopword-free, but matching keeps stopwords.
test('A1: trigram matches across stopwords ("took a deep breath")', () => {
  assert.ok(hitList(slop('She took a deep breath.').trigramHits).includes('took deep breath'));
});

// A2: contractions and possessives are tokenized differently from the lists.
test('A2: "couldn\'t help but feel" matches "could help feel"', () => {
  assert.ok(hitList(slop("She couldn't help but feel watched.").trigramHits).includes('could help feel'));
});

test('A2: possessive "Aelara\'s" matches the slop word "aelara"', () => {
  assert.ok(hitList(slop("Aelara's sword gleamed.").wordHits).includes('aelara'));
});

// A3: no stage-2 pattern can match the tagged stream.
test('A3: a stage-2 pattern matches its own example', () => {
  const { stream } = quiet(() => tagStreamWithOffsets(normalizeText('"It doesn\'t react. It whispers."'), 'verb'));
  const fired = Object.entries(STAGE2_REGEXES).filter(([, re]) => [...stream.matchAll(re)].length > 0);
  assert.ok(fired.length > 0, `tagged stream: ${stream}`);
});

// A4: RE_NOT_DASH needs two whitespace runs after "not" unless just/only/merely follows.
test('A4: dash form matches with single spaces', { todo: 'A4' }, () => {
  assert.ok(stage1("This isn't a game\u2014it is a war.").includes('RE_NOT_DASH'));
});

// A5: the tokenizer only knows a-z, so accented words break apart.
test('A5: accented words stay whole', { todo: 'A5' }, () => {
  assert.deepEqual(wordsOnlyLower('Café naïve résumé'), ['café', 'naïve', 'résumé']);
});

test('A3: LEMMA_SAME_VERB matches the same verb twice ("doesn\'t react ... reacts")', () => {
  const { stream } = quiet(() => tagStreamWithOffsets(normalizeText('It doesn\'t react to light. It reacts to sound.'), 'lemma'));
  assert.ok([...stream.matchAll(STAGE2_REGEXES.LEMMA_SAME_VERB)].length > 0, `lemma stream: ${stream}`);
});
