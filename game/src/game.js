// Wordvine rules and state: no DOM here, so the same logic drives the game,
// the tests and the screenshot scenes. One game is one vine at a time.
//
// The twist: every word you play must grow the last word by exactly one
// letter, added anywhere inside it. CAT -> COAT -> COAST -> COASTS.
// A word that is not a one-letter growth, or not a real word, costs a leaf.
import { pick } from './random.js';

export const START_TIME_SECONDS = 120;
export const MAX_TIME_SECONDS = 150;
export const TIME_PER_WORD_SECONDS = 4;
export const START_LEAVES = 3;
export const POINTS_PER_LETTER = 10;
export const POINTS_PER_CHAIN_STEP = 5;
export const BLOOM_LENGTH = 8;
export const BLOOM_BONUS = 50;
export const HINT_COST = 15;
export const HINTS_PER_GAME = 3;

export function createGame(dictionary, rng) {
  return {
    dictionary,
    rng,
    screen: 'title', // title | play | pause | end
    score: 0,
    best: 0,
    chain: 0,
    longestChain: 0,
    leaves: START_LEAVES,
    hintsLeft: HINTS_PER_GAME,
    timeLeftMs: START_TIME_SECONDS * 1000,
    endsAt: 0,
    currentWord: '',
    vine: [], // words grown this vine, seed first
    moves: [], // { word, added, addedAt, points, chain } newest last
    typed: '',
    feedback: null, // { kind: 'good' | 'bad' | 'info', text }
    endReason: '',
    longestWord: '',
    wordsGrown: 0,
    bloomed: false,
    pausedAt: 0,
  };
}

// The letter added to make `next` from `word`, with its position, or null
// when `next` is not a one-letter growth of `word`.
export function addedLetter(word, next) {
  if (next.length !== word.length + 1) return null;
  for (let i = 0; i < next.length; i++) {
    if (next.slice(0, i) + next.slice(i + 1) === word) {
      return { letter: next[i], at: i };
    }
  }
  return null;
}

export function startGame(game) {
  const seed = game.dictionary.findSeed(game.rng);
  game.screen = 'play';
  game.score = 0;
  game.chain = 0;
  game.longestChain = 0;
  game.leaves = START_LEAVES;
  game.hintsLeft = HINTS_PER_GAME;
  game.timeLeftMs = START_TIME_SECONDS * 1000;
  game.endsAt = Date.now() + game.timeLeftMs;
  game.currentWord = seed;
  game.vine = [seed];
  game.moves = [];
  game.typed = '';
  game.longestWord = seed;
  game.wordsGrown = 0;
  game.bloomed = false;
  game.endReason = '';
  game.feedback = {
    kind: 'info',
    text: `Your seed word is ${seed.toUpperCase()} — grow it by adding one letter.`,
  };
  return game;
}

function loseLeaf(game, reason) {
  game.leaves -= 1;
  game.chain = 0;
  if (game.leaves <= 0) {
    endGame(game, reason);
  }
  return game;
}

export function endGame(game, reason) {
  game.screen = 'end';
  game.endReason = reason;
  game.timeLeftMs = Math.max(0, game.endsAt - Date.now());
  game.isNewBest = game.score > game.best && game.score > 0;
  game.best = Math.max(game.best, game.score);
  return game;
}

export function submitGuess(game, raw) {
  if (game.screen !== 'play') return game;
  const guess = raw.trim().toLowerCase();
  if (guess.length === 0) {
    game.feedback = { kind: 'info', text: 'Type a word, then press Enter.' };
    return game;
  }
  const current = game.currentWord;
  if (guess === current) {
    game.feedback = { kind: 'bad', text: `That is the same word — add one letter to ${current.toUpperCase()}.` };
    return loseLeaf(game, 'Out of leaves');
  }
  const added = addedLetter(current, guess);
  if (!added) {
    game.feedback = {
      kind: 'bad',
      text: `${guess.toUpperCase()} does not grow ${current.toUpperCase()} — keep every letter of it, in order, and add exactly one.`,
    };
    return loseLeaf(game, 'Out of leaves');
  }
  if (!game.dictionary.has(guess)) {
    game.feedback = { kind: 'bad', text: `${guess.toUpperCase()} is not in the dictionary — try another growth.` };
    return loseLeaf(game, 'Out of leaves');
  }
  game.chain += 1;
  game.longestChain = Math.max(game.longestChain, game.chain);
  let points = POINTS_PER_LETTER * guess.length + POINTS_PER_CHAIN_STEP * game.chain;
  let bloom = '';
  if (guess.length >= BLOOM_LENGTH && !game.bloomed) {
    game.bloomed = true;
    points += BLOOM_BONUS;
    bloom = ` Full bloom! +${BLOOM_BONUS}.`;
  }
  game.score += points;
  game.wordsGrown += 1;
  if (guess.length > game.longestWord.length) game.longestWord = guess;
  game.currentWord = guess;
  game.vine.push(guess);
  game.moves.push({ word: guess, added, points, chain: game.chain });
  game.endsAt += TIME_PER_WORD_SECONDS * 1000;
  const capAt = Date.now() + MAX_TIME_SECONDS * 1000;
  if (game.endsAt > capAt) game.endsAt = capAt;
  game.typed = '';
  const where = added.at === 0
    ? 'at the front'
    : added.at === guess.length - 1
      ? 'at the end'
      : `after ${guess[added.at - 1].toUpperCase()}`;
  game.feedback = {
    kind: 'good',
    text: `${guess.toUpperCase()} — added ${added.letter.toUpperCase()} ${where}. +${points} points.${bloom}`,
  };
  return game;
}

export function useHint(game) {
  if (game.screen !== 'play') return game;
  if (game.hintsLeft <= 0) {
    game.feedback = { kind: 'info', text: 'No hints left this game.' };
    return game;
  }
  const { common, rest } = game.dictionary.growthsPreferred(game.currentWord);
  const pool = common.length > 0 ? common : rest;
  // Prefer a hint the player can keep growing from, not a dead end: a hint
  // that itself grows at least twice more beats one that grows once.
  const deep = pool.filter((w) => game.dictionary.maxReach(w) >= w.length + 2);
  const shallow = pool.filter((w) => game.dictionary.maxReach(w) > w.length);
  const hint = pick(game.rng, deep.length > 0 ? deep : shallow.length > 0 ? shallow : pool);
  if (!hint) {
    game.feedback = { kind: 'info', text: `No growth exists for ${game.currentWord.toUpperCase()} — start a new vine.` };
    return game;
  }
  game.hintsLeft -= 1;
  game.score = Math.max(0, game.score - HINT_COST);
  game.typed = hint;
  game.feedback = {
    kind: 'info',
    text: `Hint: ${hint.toUpperCase()} grows ${game.currentWord.toUpperCase()} (−${HINT_COST} points). Press Enter to play it.`,
  };
  return game;
}

export function newVine(game) {
  if (game.screen !== 'play') return game;
  const seed = game.dictionary.findSeed(game.rng);
  game.currentWord = seed;
  game.vine = [seed];
  game.chain = 0;
  game.typed = '';
  game.feedback = {
    kind: 'info',
    text: `Fresh vine: ${seed.toUpperCase()} — grow it by adding one letter.`,
  };
  return game;
}

export function pauseGame(game) {
  if (game.screen !== 'play') return game;
  game.screen = 'pause';
  game.pausedAt = Date.now();
  game.timeLeftMs = Math.max(0, game.endsAt - Date.now());
  return game;
}

export function resumeGame(game) {
  if (game.screen !== 'pause') return game;
  game.screen = 'play';
  game.endsAt = Date.now() + game.timeLeftMs;
  return game;
}

// Advance the clock: returns true the moment time runs out.
export function tick(game, now = Date.now()) {
  if (game.screen !== 'play') return false;
  game.timeLeftMs = Math.max(0, game.endsAt - now);
  if (game.timeLeftMs <= 0) {
    endGame(game, 'Time ran out');
    return true;
  }
  return false;
}

export function timeLeftSeconds(game) {
  return Math.ceil(game.timeLeftMs / 1000);
}
