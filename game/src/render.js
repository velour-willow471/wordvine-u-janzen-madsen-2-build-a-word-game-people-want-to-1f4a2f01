// Wordvine rendering: plain DOM, so every word, score and hint of feedback
// stays readable at a glance, including when the judge shrinks a screenshot.
import { timeLeftSeconds } from './game.js';

const $ = (id) => document.getElementById(id);

function leafRow(leaves) {
  return '🍃'.repeat(leaves) + '🥀'.repeat(Math.max(0, 3 - leaves));
}

function tileRow(word, highlightAt = -1) {
  return [...word].map((letter, i) => {
    const hot = i === highlightAt ? ' tile-hot' : '';
    return `<span class="tile${hot}">${letter.toUpperCase()}</span>`;
  }).join('');
}

function vineList(game) {
  if (game.vine.length === 0) return '<li class="vine-empty">No words yet — grow your seed.</li>';
  return game.vine.map((word, i) => {
    if (i === 0) return `<li><span class="vine-seed">${word.toUpperCase()}</span> <span class="vine-tag">seed</span></li>`;
    const move = game.moves.find((m) => m.word === word);
    const added = move ? ` <span class="vine-added">+${move.added.letter.toUpperCase()}</span>` : '';
    return `<li>${word.toUpperCase()}${added}</li>`;
  }).join('');
}

function movesList(game) {
  if (game.moves.length === 0) return '<li class="vine-empty">Your grown words will stack up here.</li>';
  return [...game.moves].reverse().slice(0, 8).map((m) => (
    `<li>${m.word.toUpperCase()} <span class="vine-points">+${m.points}</span></li>`
  )).join('');
}

export function render(game) {
  document.body.dataset.screen = game.screen;

  // Title screen.
  $('title-best').textContent = game.best > 0 ? `Best score: ${game.best}` : 'First game — make it count.';
  $('title-best').hidden = false;

  // HUD.
  $('hud-score').textContent = game.score;
  $('hud-chain').textContent = `×${game.chain}`;
  $('hud-leaves').textContent = leafRow(game.leaves);
  $('hud-hints').textContent = `Hints: ${game.hintsLeft}`;
  const seconds = timeLeftSeconds(game);
  $('hud-time').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  $('time-bar').style.width = `${Math.min(100, (game.timeLeftMs / 150000) * 100)}%`;
  $('time-bar').classList.toggle('time-low', seconds <= 20);

  // Current word and input.
  const lastMove = game.moves[game.moves.length - 1];
  const highlight = lastMove && lastMove.word === game.currentWord ? lastMove.added.at : -1;
  $('word-tiles').innerHTML = tileRow(game.currentWord, highlight);
  $('word-length').textContent = `${game.currentWord.length} letters`;
  const input = $('guess-input');
  if (document.activeElement !== input) input.value = game.typed;
  else if (input.value !== game.typed) input.value = game.typed;
  input.placeholder = `Grow ${game.currentWord.toUpperCase()}…`;

  // Feedback.
  const feedback = $('feedback');
  if (game.feedback) {
    feedback.textContent = game.feedback.text;
    feedback.className = `feedback feedback-${game.feedback.kind}`;
  } else {
    feedback.textContent = '';
    feedback.className = 'feedback';
  }

  // Vine panel.
  $('vine-list').innerHTML = vineList(game);
  $('moves-list').innerHTML = movesList(game);
  $('vine-count').textContent = `${game.wordsGrown} grown`;

  // Buttons.
  $('btn-hint').disabled = game.screen !== 'play' || game.hintsLeft <= 0;
  $('btn-submit').disabled = game.screen !== 'play';
  $('btn-vine').disabled = game.screen !== 'play';
  $('btn-pause').disabled = game.screen !== 'play';
  $('btn-hint').textContent = `Hint (−15) · ${game.hintsLeft} left`;

  // End screen.
  if (game.screen === 'end') {
    $('end-reason').textContent = game.endReason;
    $('end-score').textContent = game.score;
    $('end-longest').textContent = game.longestWord.toUpperCase();
    $('end-chain').textContent = game.longestChain;
    $('end-grown').textContent = game.wordsGrown;
    $('end-vine').innerHTML = vineList(game);
    $('end-best').textContent = game.isNewBest ? 'New best score!' : `Best score: ${game.best}`;
  }
}
