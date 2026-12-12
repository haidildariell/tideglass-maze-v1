// Keyboard and mouse input: swim keys, sonar, restart, click-to-chart walk.
import { BUTTONS, boardPointToTile } from './render.js';
import { findPath, tileKey } from './maze.js';
import { stepPlayer, pulseSonar, restartLevel, nextLevelOrFinish, say, pearlsHeld } from './state.js';
import * as sounds from './audio.js';

const KEY_TO_DIR = {
  arrowup: 'n', w: 'n', arrowright: 'e', d: 'e',
  arrowdown: 's', s: 's', arrowleft: 'w', a: 'w',
};

export function attachInput(canvas, game, hooks) {
  window.addEventListener('keydown', event => {
    const key = event.key.toLowerCase();
    if (KEY_TO_DIR[key] || key === ' ') event.preventDefault();
    handleKey(game, key, hooks);
  });
  canvas.addEventListener('pointerdown', event => {
    const rect = canvas.getBoundingClientRect();
    const px = (event.clientX - rect.left) * canvas.width / rect.width;
    const py = (event.clientY - rect.top) * canvas.height / rect.height;
    handlePointer(game, px, py, hooks);
  });
}

export function handleKey(game, key, hooks = {}) {
  if (key === 'm') { game.muted = !game.muted; say(game, game.muted ? 'Sound off.' : 'Sound on.'); return; }
  if (key === 'p') { game.paused = !game.paused; return; }
  if (key === 'r') { restartLevel(game); game.paused = false; hooks.onRestart?.(); return; }
  if (key === 'enter' && game.won) { nextLevelOrFinish(game); hooks.onNext?.(); return; }
  if (key === ' ') {
    if (pulseSonar(game)) sounds.soundSonar(game.muted);
    return;
  }
  const dir = KEY_TO_DIR[key];
  if (!dir) return;
  game.autoPath = [];
  const pearlsBefore = pearlsHeld(game);
  const tideBefore = game.tidePhase;
  if (stepPlayer(game, dir)) {
    if (pearlsHeld(game) > pearlsBefore) sounds.soundPearl(game.muted);
    else sounds.soundStep(game.muted);
    if (game.tidePhase !== tideBefore) sounds.soundTide(game.muted);
    if (game.won) sounds.soundWin(game.muted);
  } else {
    sounds.soundBlocked(game.muted);
  }
  hooks.onStep?.();
}

export function handlePointer(game, px, py, hooks = {}) {
  if (inside(px, py, BUTTONS.sonar)) {
    if (pulseSonar(game)) sounds.soundSonar(game.muted);
    return;
  }
  if (inside(px, py, BUTTONS.sound)) { game.muted = !game.muted; return; }
  if (game.won && !game.finished && inside(px, py, BUTTONS.next)) {
    nextLevelOrFinish(game); hooks.onNext?.(); return;
  }
  const tile = boardPointToTile(game, px, py);
  if (!tile || game.paused || game.won || game.lost) return;
  if (!game.explored.has(tileKey(tile.x, tile.y))) {
    say(game, 'That reef is uncharted — swim or sonar there first.');
    return;
  }
  queueAutoWalk(game, tile);
}

// Clicking a charted tile walks the diver along the real maze path,
// one counted step per tile, respecting closed tide gates.
export function queueAutoWalk(game, goal) {
  const path = findPath(game.maze, game.player, goal, game.tidePhase);
  if (!path || path.length < 2) {
    say(game, 'No open route there right now — the tide may turn it.');
    return false;
  }
  game.autoPath = path.slice(1);
  return true;
}

export function advanceAutoWalk(game) {
  if (!game.autoPath.length || game.paused || game.won || game.lost) return;
  const next = game.autoPath[0];
  const dx = next.x - game.player.x, dy = next.y - game.player.y;
  const dir = dx === 1 ? 'e' : dx === -1 ? 'w' : dy === 1 ? 's' : 'n';
  if (stepPlayer(game, dir)) {
    game.autoPath.shift();
    sounds.soundStep(game.muted);
    if (game.won) sounds.soundWin(game.muted);
  } else {
    game.autoPath = [];
  }
}

function inside(px, py, rect) {
  return px >= rect.x && px <= rect.x + rect.width && py >= rect.y && py <= rect.y + rect.height;
}
