// pos-tagger.js - POS tagging utilities using wink-pos-tagger

let winkPOS = null;

export async function initPosTagger() {
  // Try multiple CDN sources in order
  const cdnUrls = [
    { url: 'https://esm.sh/wink-pos-tagger@2.2.2', type: 'esm' },
    { url: 'https://cdn.skypack.dev/wink-pos-tagger@2.2.2', type: 'esm' },
    { url: 'https://unpkg.com/wink-pos-tagger@2.2.2/dist/wink-pos-tagger.min.js', type: 'umd' },
    { url: 'https://cdn.jsdelivr.net/npm/wink-pos-tagger@2.2.2/dist/wink-pos-tagger.min.js', type: 'umd' },
  ];

  let lastError = null;

  for (const { url, type } of cdnUrls) {
    try {
      console.log(`Attempting to load wink-pos-tagger from: ${url} (${type})`);

      if (type === 'esm') {
        // ESM import
        const module = await import(url);
        // Try different export patterns
        if (module.default) {
          winkPOS = typeof module.default === 'function' ? module.default() : module.default;
        } else if (module.winkPOS) {
          winkPOS = typeof module.winkPOS === 'function' ? module.winkPOS() : module.winkPOS;
        } else {
          throw new Error('Could not find winkPOS export in module');
        }
      } else {
        // UMD/script tag approach
        await loadScript(url);
        if (window.winkPOS) {
          winkPOS = typeof window.winkPOS === 'function' ? window.winkPOS() : window.winkPOS;
        } else {
          throw new Error('winkPOS not found in window after loading script');
        }
      }

      // Verify it's initialized
      if (!winkPOS) {
        throw new Error('winkPOS is null after loading');
      }

      // Debug: Log the actual API
      console.log('winkPOS object:', winkPOS);
      console.log('winkPOS methods:', Object.keys(winkPOS));

      if (typeof winkPOS.tagSentence !== 'function') {
        console.error('Available methods:', Object.getOwnPropertyNames(winkPOS));
        console.error('Prototype methods:', Object.getOwnPropertyNames(Object.getPrototypeOf(winkPOS)));
        throw new Error('winkPOS loaded but tagSentence method not found');
      }

      console.log('✓ wink-pos-tagger loaded successfully from:', url);

      // Test it works
      const testResult = winkPOS.tagSentence("The cat sat.");
      console.log('✓ Test tagging result:', testResult);

      return true;
    } catch (e) {
      console.warn(`Failed to load from ${url}:`, e.message);
      lastError = e;
    }
  }

  // All CDN sources failed
  const errorMsg = `Failed to load wink-pos-tagger from all ${cdnUrls.length} CDN sources. Stage2 contrast patterns will be disabled. Last error: ${lastError?.message || lastError}`;
  console.error(errorMsg);
  console.error('Tried CDNs:', cdnUrls.map(c => c.url).join(', '));
  throw new Error(errorMsg);
}

function loadScript(url) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load script: ${url}`));
    document.head.appendChild(script);
  });
}

// Use an already-loaded tagger instead of the CDN (Node scripts and tests).
export function setPosTagger(tagger) {
  winkPOS = tagger;
}

export function hasPosTagger() {
  return winkPOS !== null;
}

// Map wink-pos tags to our simplified tags
const VERB_TAGS = new Set(['VB', 'VBD', 'VBG', 'VBN', 'VBP', 'VBZ']);
const NOUN_TAGS = new Set(['NN', 'NNS', 'NNP', 'NNPS']);
const ADJ_TAGS = new Set(['JJ', 'JJR', 'JJS']);
const ADV_TAGS = new Set(['RB', 'RBR', 'RBS']);

// The stage-2 patterns were written for a tagger that marks be/do/have as auxiliaries (AUX),
// not VERB: they spell out "was not just VERB", "doesn't VERB", "It's". Keep these as text.
const AUX_LEMMAS = new Set(['be', 'do', 'have']);

// Verbs that RE_LEMMA_SAME_VERB looks for as an upper-case lemma ("REACT ... REACT").
const PATTERN_LEMMAS = new Set([
  'react', 'speak', 'listen', 'learn', 'signal', 'warn', 'die', 'live', 'test', 'teach',
  'amplify', 'interpret', 'translate', 'decode', 'emit'
]);

// posType: 'verb' | 'noun' | 'adj' | 'adv' | 'all' | 'lemma' ('lemma' = 'verb', except the
// PATTERN_LEMMAS verbs become their upper-case lemma).
function mapToken(token, posType) {
  const posTag = token.pos; // Use 'pos' field, not 'tag'
  const value = token.value;
  if (!posTag) return value;
  const isVerb = VERB_TAGS.has(posTag) && !AUX_LEMMAS.has(token.lemma);
  if ((posType === 'verb' || posType === 'all') && isVerb) return 'VERB';
  if (posType === 'lemma' && isVerb) {
    return PATTERN_LEMMAS.has(token.lemma) ? token.lemma.toUpperCase() : 'VERB';
  }
  if ((posType === 'noun' || posType === 'all') && NOUN_TAGS.has(posTag)) return 'NOUN';
  if ((posType === 'adj' || posType === 'all') && ADJ_TAGS.has(posTag)) return 'ADJ';
  if ((posType === 'adv' || posType === 'all') && ADV_TAGS.has(posTag)) return 'ADV';
  return value;
}

export function tagWithPos(text, posType = 'verb') {
  if (!winkPOS) return text;
  return winkPOS.tagSentence(text).map(t => mapToken(t, posType)).join(' ');
}

export function tagStreamWithOffsets(text, posType = 'verb') {
  if (!winkPOS) {
    console.warn('⚠ tagStreamWithOffsets called but POS tagger not available');
    return { stream: text, pieces: [[0, text.length, 0, text.length]] };
  }

  if (typeof winkPOS.tagSentence !== 'function') {
    console.error('❌ winkPOS exists but tagSentence is not a function!', winkPOS);
    return { stream: text, pieces: [[0, text.length, 0, text.length]] };
  }

  const tagged = winkPOS.tagSentence(text);

  if (!Array.isArray(tagged)) {
    console.error('❌ tagSentence did not return an array!', typeof tagged, tagged);
    return { stream: text, pieces: [[0, text.length, 0, text.length]] };
  }
  console.log('POS Tagger output:', tagged.length, 'tokens');
  console.log('Sample tokens:', tagged.slice(0, 10).map(t => `${t.value}/${t.tag}`).join(' '));

  // Debug: Check if we're finding any verbs using the 'pos' field
  const verbTokens = tagged.filter(t => t.pos && VERB_TAGS.has(t.pos));
  const totalWords = tagged.filter(t => t.tag === 'word').length;
  const verbPercentage = totalWords > 0 ? ((verbTokens.length / totalWords) * 100).toFixed(1) : 0;

  console.log(`Verb tokens found: ${verbTokens.length} out of ${totalWords} words (${verbPercentage}%)`);
  if (verbTokens.length > 0) {
    console.log('Sample verbs:', verbTokens.slice(0, 10).map(t => `${t.value}/${t.pos}`).join(', '));

    // Show POS tag distribution
    const posDistribution = {};
    verbTokens.forEach(t => {
      posDistribution[t.pos] = (posDistribution[t.pos] || 0) + 1;
    });
    console.log('Verb tag distribution:', posDistribution);

    if (verbPercentage > 25) {
      console.warn(`⚠ Suspiciously high verb percentage (${verbPercentage}%)! Check VERB_TAGS.`);
    }
  } else {
    console.warn('⚠ No verb tokens found!');
    console.log('Tag field values:', Array.from(new Set(tagged.map(t => t.tag))).join(', '));
    console.log('POS field values (first 20):', Array.from(new Set(tagged.slice(0, 20).map(t => t.pos).filter(Boolean))).join(', '));
  }

  const parts = [];
  const pieces = [];
  let streamPos = 0;
  let rawPos = 0;

  for (let i = 0; i < tagged.length; i++) {
    const token = tagged[i];
    const value = token.value;

    // Find token in original text
    const tokenStart = text.indexOf(value, rawPos);
    if (tokenStart === -1) {
      // Fallback if we can't find it
      rawPos += value.length;
      continue;
    }

    const out = mapToken(token, posType);

    parts.push(out);
    const outLen = out.length;
    pieces.push([streamPos, streamPos + outLen, tokenStart, tokenStart + value.length]);
    streamPos += outLen;
    rawPos = tokenStart + value.length;

    // Add space between tokens (except last)
    if (i < tagged.length - 1) {
      // Check if there's whitespace in original
      const nextToken = tagged[i + 1];
      const nextPos = text.indexOf(nextToken.value, rawPos);
      if (nextPos > rawPos) {
        const whitespace = text.substring(rawPos, nextPos);
        parts.push(whitespace);
        pieces.push([streamPos, streamPos + whitespace.length, rawPos, nextPos]);
        streamPos += whitespace.length;
        rawPos = nextPos;
      }
      // Adjacent tokens ("does" + "n't", "react" + ".") stay adjacent, as in the raw text.
    }
  }

  return {
    stream: parts.join(''),
    pieces: pieces
  };
}
