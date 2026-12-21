# Changelog

Changes to this fork of [sam-paech/slop-score](https://github.com/sam-paech/slop-score). Format:
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added
- `data/manifest.json`: every data file and pattern set with its source, method, tokenizer, license, entry
  count and checksum. `js/metrics.js` loads the word lists, human profile and word frequencies through it, so
  an unlisted file is never used, and several list files of one kind are merged. `tests/manifest.test.mjs` fails
  when a file in `data/` has no entry, a count or checksum doesn't match, or an entry's link into
  `docs/sources.md` is broken.

## [fixed-slop-score] - 2026-12-19

Upstream slop-score with its bugs fixed, so it behaves as designed. Base: upstream `289264a` (tag
`sam-slop-score`). Scores differ from the published ones; compare like with like.

### Fixed
- Slop trigrams are matched on stopword-free tokens, the way the list was built. Before, most of the 430
  entries could never match.
- Words and trigrams are tokenized like the list builder: the 179-word NLTK stopword list, clitics split off
  ("couldn't" -> "could", "Aelara's" -> "aelara"), NFKC normalization.
- The 35 stage-2 (POS) "not X, but Y" patterns can match: be/do/have stay as text in the tagged stream,
  adjacent tokens stay adjacent, and `LEMMA_SAME_VERB` runs on a lemma stream.
- `RE_NOT_DASH` matches single-spaced text.
- `generate-leaderboard.mjs` uses the POS tagger like the page does, and keeps the cached human baseline when
  `human_writing_samples/` is missing instead of crashing.
- `bench-model.mjs` keeps to its worker limit and refuses to overwrite a results file it can't parse; writes
  are atomic.

### Changed
- `data/leaderboard_results.json` regenerated with the fixes. Per model vs the published data: trigram rates
  x1.2 to x3.9, word rates within 2.5%, not-x-but-y rates x0.78 to x1.24 (overlapping matches are merged, and the
  new stage-2 spans join some stage-1 matches). The commit that regenerated it (`0771384`) understates the
  not-x-but-y change; these numbers are correct.
- The human-baseline row is unchanged: its texts aren't published, so it still holds the values the unfixed
  code produced.

### Added
- `npm test` (Node's built-in runner) with regression tests for each fix.
- `docs/sources.md`: where every list, pattern set and baseline comes from, and what couldn't be traced.
- `setPosTagger()` in `js/pos-tagger.js`, to use a local tagger instead of the CDN.

### Not changed
- Tokenization of accented letters (`[a-zA-Z']+` splits "café"): the list builder does the same, so it only
  changes if the lists are rebuilt.
- The public page (`slop-score.html`) and its display bugs.
