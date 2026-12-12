// Entry point: canvas setup, main loop, clock, smooth tile-to-tile swimming.
import { VIEW, RULES } from './config.js';
import { createGame, tickParticles, spawnBubbles } from './state.js';
import { drawGame } from './render.js';
import { attachInput, advanceAutoWalk } from './input.js';
import { applyShotMode, shotFromUrl } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const { shot, seed } = shotFromUrl();
const game = createGame(Number.isFinite(seed) && seed > 0 ? seed : 7);
if (shot) applyShotMode(game, shot);
attachInput(canvas, game, {});

let lastTime = performance.now();
let autoWalkTimer = 0;
let bubbleTimer = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (!shot && !game.paused && !game.won && !game.lost && !game.finished) {
    game.seconds += dt;
    autoWalkTimer += dt * 1000;
    if (autoWalkTimer >= RULES.stepMillis) {
      autoWalkTimer = 0;
      advanceAutoWalk(game);
    }
  }
  // Smooth swim: render position eases toward the logical tile.
  const ease = Math.min(1, dt * 11);
  game.renderPos.x += (game.player.x - game.renderPos.x) * ease;
  game.renderPos.y += (game.player.y - game.renderPos.y) * ease;
  bubbleTimer += dt;
  if (bubbleTimer > 0.9) {
    bubbleTimer = 0;
    spawnBubbles(game, game.player, 1);
  }
  tickParticles(game, dt);
  drawGame(ctx, game, now);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
