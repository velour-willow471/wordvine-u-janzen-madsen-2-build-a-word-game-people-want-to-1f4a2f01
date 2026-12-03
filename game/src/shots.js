// Screenshot scenes (?shot=start|play|end&seed=N): each one plays the real
// game logic from a fixed seed, so the pictures are true renders of play.
import { startGame, submitGuess, useHint, tick } from './game.js';

function playMoves(game, count) {
  for (let step = 0; step < count; step++) {
    const { common, rest } = game.dictionary.growthsPreferred(game.currentWord);
    const pool = common.length > 0 ? common : rest;
    if (pool.length === 0) break;
    // Prefer the growth the vine can keep growing from: the deepest chain
    // first, alphabetical to stay deterministic.
    const sorted = [...pool].sort();
    const ranked = sorted
      .map((w) => [w, game.dictionary.maxReach(w)])
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    const next = ranked[0][0];
    submitGuess(game, next);
    if (game.screen !== 'play') break;
  }
  return game;
}

function playBadMoves(game, count) {
  for (let step = 0; step < count; step++) {
    submitGuess(game, 'zzzz');
    if (game.screen !== 'play') break;
  }
  return game;
}

export function applyShot(game, shot) {
  if (shot === 'start') {
    game.screen = 'title';
    game.best = 245;
    return game;
  }
  if (shot === 'play') {
    startGame(game);
    playMoves(game, 3);
    // Keep the real feedback of the last growth; a next word half-typed,
    // as if the player is mid-thought.
    const { common, rest } = game.dictionary.growthsPreferred(game.currentWord);
    const pool = common.length > 0 ? common : rest;
    if (pool.length > 0) {
      const next = [...pool].sort()[0];
      game.typed = next.slice(0, Math.max(2, next.length - 2));
    }
    game.timeLeftMs = 96000;
    game.endsAt = Date.now() + game.timeLeftMs;
    return game;
  }
  if (shot === 'end') {
    startGame(game);
    playMoves(game, 5);
    playBadMoves(game, 3);
    if (game.screen !== 'end') {
      game.endsAt = Date.now();
      tick(game, Date.now() + 1000);
    }
    return game;
  }
  if (shot === 'hint') {
    startGame(game);
    playMoves(game, 2);
    useHint(game);
    game.timeLeftMs = 105000;
    game.endsAt = Date.now() + game.timeLeftMs;
    return game;
  }
  return game;
}
