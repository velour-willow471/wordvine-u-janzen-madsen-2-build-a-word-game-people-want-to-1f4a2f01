// Wordvine bootstrap: load the dictionary, build the game, wire the keys
// and buttons, keep the clock ticking, and paint every change.
import { createGame, startGame, submitGuess, useHint, newVine, pauseGame, resumeGame, tick } from './game.js';
import { loadDictionary } from './dictionary.js';
import { makeRng } from './random.js';
import { render } from './render.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = params.get('seed');
const shot = params.get('shot');
const rng = makeRng(seed ?? undefined);

const input = document.getElementById('guess-input');

async function boot() {
  const dictionary = await loadDictionary();
  const game = createGame(dictionary, rng);
  game.best = Number(localStorage.getItem('wordvine-best') ?? 0) || 0;

  const paint = () => render(game);

  function submit() {
    const typed = input.value;
    submitGuess(game, typed);
    input.value = game.typed;
    paint();
  }

  document.getElementById('btn-start').addEventListener('click', () => {
    startGame(game);
    paint();
    input.focus();
  });
  document.getElementById('btn-submit').addEventListener('click', submit);
  document.getElementById('btn-hint').addEventListener('click', () => {
    useHint(game);
    input.value = game.typed;
    paint();
    input.focus();
  });
  document.getElementById('btn-vine').addEventListener('click', () => {
    newVine(game);
    input.value = '';
    paint();
    input.focus();
  });
  document.getElementById('btn-pause').addEventListener('click', () => {
    pauseGame(game);
    paint();
  });
  document.getElementById('btn-resume').addEventListener('click', () => {
    resumeGame(game);
    paint();
    input.focus();
  });
  document.getElementById('btn-restart').addEventListener('click', () => {
    startGame(game);
    paint();
    input.focus();
  });
  document.getElementById('btn-quit').addEventListener('click', () => {
    game.screen = 'title';
    paint();
  });
  document.getElementById('btn-again').addEventListener('click', () => {
    startGame(game);
    paint();
    input.focus();
  });
  document.getElementById('btn-title').addEventListener('click', () => {
    game.screen = 'title';
    paint();
  });

  input.addEventListener('input', () => {
    game.typed = input.value;
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      submit();
    } else if (event.key === 'Escape') {
      // Esc pauses (and frees the H / N / P shortcuts, which type letters
      // while the typing box has focus). Stop it here: the document handler
      // would otherwise resume the game in the same keypress.
      event.preventDefault();
      event.stopPropagation();
      input.blur();
      pauseGame(game);
      paint();
    }
  });
  // Clicking the word box takes focus off the typing box, so H / N / P work.
  document.querySelector('.word-box').addEventListener('click', () => input.blur());

  document.addEventListener('keydown', (event) => {
    if (event.target === input && event.key !== 'Escape') return;
    const key = event.key.toLowerCase();
    if (game.screen === 'title' && (key === 'enter' || key === ' ')) {
      event.preventDefault();
      startGame(game);
      paint();
      input.focus();
    } else if (game.screen === 'play' && key === 'h') {
      useHint(game);
      input.value = game.typed;
      paint();
      input.focus();
    } else if (game.screen === 'play' && key === 'n') {
      newVine(game);
      input.value = '';
      paint();
      input.focus();
    } else if (game.screen === 'play' && (key === 'p' || key === 'escape')) {
      pauseGame(game);
      paint();
    } else if (game.screen === 'pause' && (key === 'p' || key === 'escape' || key === 'enter')) {
      resumeGame(game);
      paint();
      input.focus();
    } else if (game.screen === 'end' && key === 'r') {
      startGame(game);
      paint();
      input.focus();
    }
  });

  // The clock: 4 ticks a second is plenty for a seconds display.
  setInterval(() => {
    if (game.screen !== 'play') return;
    if (tick(game)) {
      localStorage.setItem('wordvine-best', String(game.best));
    }
    paint();
  }, 250);

  if (shot) {
    applyShot(game, shot);
    if (game.screen === 'play') {
      game.endsAt = Date.now() + game.timeLeftMs;
    }
  }
  paint();
  if (game.screen === 'play') input.focus();
}

boot();
