// The Wordvine dictionary: a plain word list (words.txt, one word per line)
// plus the smaller common-words list (common.txt) that hints and seeds prefer.
// The lists are data, loaded over the same static server as the page; the
// game itself never reaches the network. If the lists cannot load (for
// example a file:// open), a small built-in fallback keeps the game playable.
import { pick } from './random.js';

// Words the game can always fall back on when words.txt fails to load.
// They are ordinary common words, chosen so every one grows at least once.
export const FALLBACK_WORDS = [
  'cat', 'coat', 'coast', 'coasts', 'art', 'hart', 'heart', 'hearts',
  'sun', 'sung', 'sung', 'sunny', 'one', 'tone', 'tones', 'stones',
  'and', 'band', 'bands', 'hand', 'hands', 'land', 'lands',
  'for', 'four', 'ford', 'fork', 'form', 'forms', 'are', 'bare',
  'care', 'cares', 'dare', 'fare', 'all', 'ball', 'call', 'fall',
  'hall', 'was', 'wars', 'ways', 'wash', 'can', 'scan', 'clan',
  'cant', 'has', 'hats', 'hash', 'our', 'four', 'hour', 'pour',
  'tour', 'may', 'many', 'mary', 'the', 'thee', 'them', 'then',
  'new', 'knew', 'news', 'not', 'note', 'notes', 'use', 'used',
  'user', 'users', 'out', 'outs', 'shout', 'see', 'seen', 'sees',
  'seed', 'seeds', 'his', 'hits', 'this', 'who', 'show', 'shows',
  'how', 'hows', 'know', 'known', 'but', 'bust', 'burn', 'turn',
];

export class Dictionary {
  constructor(words, commonWords) {
    this.words = new Set(words);
    this.common = new Set(commonWords);
  }

  has(word) {
    return this.words.has(word);
  }

  isCommon(word) {
    return this.common.has(word);
  }

  // Every word made by adding exactly one letter anywhere in `word`.
  growths(word) {
    const out = [];
    for (let i = 0; i <= word.length; i++) {
      for (let code = 97; code <= 122; code++) {
        const next = word.slice(0, i) + String.fromCharCode(code) + word.slice(i);
        if (this.words.has(next)) out.push(next);
      }
    }
    return out;
  }

  // Growths that are everyday words first, then the rest: hints stay readable.
  growthsPreferred(word) {
    const all = this.growths(word);
    const common = all.filter((w) => this.common.has(w));
    const rest = all.filter((w) => !this.common.has(w));
    return { common, rest, all };
  }

  // How far a word can grow, counting only the longest chain it can reach.
  // Breadth-first, capped so a lookup stays instant. With onlyCommon, the
  // chain must stay on everyday words: the test a seed has to pass, so the
  // obvious path a player sees goes deep instead of dying on a name.
  maxReach(word, cap = 9, onlyCommon = false) {
    let frontier = [word];
    const seen = new Set([word]);
    let reached = word.length;
    for (let len = word.length + 1; len <= cap; len++) {
      const next = [];
      for (const cur of frontier) {
        for (const g of this.growths(cur)) {
          if (g.length === len && !seen.has(g) && (!onlyCommon || this.common.has(g))) {
            seen.add(g);
            next.push(g);
          }
        }
      }
      if (next.length === 0) break;
      reached = len;
      frontier = next;
    }
    return reached;
  }

  // A starting word: a common 3-letter word with room to grow, whose
  // everyday-word path runs at least to 7 letters, so a new player is not
  // stranded a few moves in.
  findSeed(rng) {
    const threes = [...this.common].filter((w) => w.length === 3);
    for (let tries = 0; tries < 80; tries++) {
      const seed = pick(rng, threes);
      if (!seed) break;
      if (this.growths(seed).length >= 2 && this.maxReach(seed, 9, true) >= 7) return seed;
    }
    return 'cat';
  }
}

async function loadList(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`could not load ${url}: ${response.status}`);
  const text = await response.text();
  return text.split(/\r?\n/).map((w) => w.trim().toLowerCase()).filter(Boolean);
}

export async function loadDictionary() {
  try {
    const [words, common] = await Promise.all([
      loadList('words.txt'),
      loadList('common.txt'),
    ]);
    return new Dictionary(words, common);
  } catch {
    return new Dictionary(FALLBACK_WORDS, FALLBACK_WORDS);
  }
}
