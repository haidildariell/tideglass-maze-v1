// Game state and rules: steps, oxygen, sonar, tide, pearls, score.
import { LEVELS, RULES } from './config.js';
import { generateTideMaze, placeTreasures, canStep, tileKey, DIRS } from './maze.js';

export function createGame(seed = 7) {
  const game = {
    seed, levelIndex: 0, totalScore: 0, totalSteps: 0, totalSeconds: 0,
    muted: false, paused: false, finished: false, message: '',
    messageUntil: 0, particles: [], sonarRing: null, autoPath: [],
  };
  startLevel(game, 0);
  return game;
}

export function startLevel(game, levelIndex) {
  const level = LEVELS[levelIndex];
  game.levelIndex = levelIndex;
  game.level = level;
  game.maze = generateTideMaze(level, game.seed + levelIndex * 1013);
  game.start = { x: 0, y: level.rows - 1 };
  game.exit = { x: level.cols - 1, y: 0 };
  const placed = placeTreasures(game.maze, game.start, game.exit,
    RULES.pearlsNeeded, RULES.airBubbles, game.seed + levelIndex * 77);
  game.pearls = placed.pearls.map(p => ({ ...p, taken: false }));
  game.bubbles = placed.bubbles.map(p => ({ ...p, taken: false }));
  game.player = { ...game.start };
  game.renderPos = { ...game.start };
  game.facing = 'east';
  game.steps = 0;
  game.seconds = 0;
  game.oxygen = level.oxygen;
  game.oxygenMax = level.oxygen;
  game.tidePhase = 0;
  game.stepsToTide = RULES.tidePeriodSteps;
  game.explored = new Set();
  game.autoPath = [];
  game.won = false;
  game.lost = false;
  game.levelScore = 0;
  revealAround(game, game.player, RULES.sightRadius);
  say(game, `Chart ${levelIndex + 1}: ${level.name}. Find 3 pearls, then reach the golden EXIT gate.`);
  return game;
}

export function say(game, text) {
  game.message = text;
  game.messageUntil = performance.now() + 4200;
}

export function revealAround(game, center, radius) {
  for (let y = center.y - radius; y <= center.y + radius; y++)
    for (let x = center.x - radius; x <= center.x + radius; x++) {
      if (x < 0 || y < 0 || x >= game.maze.cols || y >= game.maze.rows) continue;
      if (Math.abs(x - center.x) + Math.abs(y - center.y) <= radius + 1)
        game.explored.add(tileKey(x, y));
    }
}

export function pearlsHeld(game) { return game.pearls.filter(p => p.taken).length; }
export function exitUnlocked(game) { return pearlsHeld(game) >= RULES.pearlsNeeded; }
export function exploredPercent(game) {
  return Math.round(100 * game.explored.size / (game.maze.cols * game.maze.rows));
}

export function computeScore(game) {
  const base = 1000 + game.levelIndex * 500;
  const chartBonus = exploredPercent(game) * 4;
  const pearlBonus = pearlsHeld(game) * 250;
  const timeCost = Math.floor(game.seconds) * 2;
  const stepCost = game.steps;
  return Math.max(0, base + chartBonus + pearlBonus - timeCost - stepCost);
}

// One counted step. Returns true when the diver actually moved.
export function stepPlayer(game, dirName) {
  if (game.won || game.lost || game.paused || game.finished) return false;
  const dir = DIRS.find(d => d.wall === dirName);
  game.facing = dir.name;
  if (!canStep(game.maze, game.player.x, game.player.y, dir, game.tidePhase)) {
    say(game, 'Glass wall or a closed tide gate blocks that way.');
    spawnBubbles(game, game.player, 3);
    return false;
  }
  game.player = { x: game.player.x + dir.dx, y: game.player.y + dir.dy };
  game.steps++;
  game.oxygen = Math.max(0, game.oxygen - RULES.oxygenPerStep);
  revealAround(game, game.player, RULES.sightRadius);
  collectAtPlayer(game);
  advanceTide(game);
  checkEndOfLevel(game);
  return true;
}

function collectAtPlayer(game) {
  for (const pearl of game.pearls) {
    if (!pearl.taken && pearl.x === game.player.x && pearl.y === game.player.y) {
      pearl.taken = true;
      spawnSparkles(game, pearl, 16);
      say(game, exitUnlocked(game)
        ? 'Third pearl! The golden EXIT gate is open — swim for it!'
        : `Pearl charted (${pearlsHeld(game)}/3). The EXIT gate needs all three.`);
    }
  }
  for (const bubble of game.bubbles) {
    if (!bubble.taken && bubble.x === game.player.x && bubble.y === game.player.y) {
      bubble.taken = true;
      game.oxygen = Math.min(game.oxygenMax, game.oxygen + RULES.oxygenPerBubble);
      spawnBubbles(game, bubble, 14);
      say(game, `Air pocket! Oxygen refilled (+${RULES.oxygenPerBubble}).`);
    }
  }
}

// Every few steps the tide turns: half the gates seal, the others open.
export function advanceTide(game) {
  game.stepsToTide--;
  if (game.stepsToTide > 0) return;
  toggleTideGates(game);
}

export function toggleTideGates(game) {
  game.tidePhase = 1 - game.tidePhase;
  game.stepsToTide = RULES.tidePeriodSteps;
  say(game, game.tidePhase
    ? 'The tide turns — coral gates open, kelp gates seal shut.'
    : 'The tide turns back — kelp gates open, coral gates seal shut.');
}

// Sonar charts a wide radius at once, paid for in seconds on the clock.
export function pulseSonar(game) {
  if (game.won || game.lost || game.paused || game.finished) return false;
  game.seconds += RULES.sonarCostSeconds;
  revealAround(game, game.player, RULES.sonarRadius);
  game.sonarRing = { x: game.player.x, y: game.player.y, born: performance.now() };
  say(game, `Sonar pulse charts the reef (+${RULES.sonarCostSeconds}s on the clock).`);
  return true;
}

function checkEndOfLevel(game) {
  if (game.player.x === game.exit.x && game.player.y === game.exit.y) {
    if (exitUnlocked(game)) {
      game.won = true;
      game.levelScore = computeScore(game) + Math.round(game.oxygen);
      game.totalScore += game.levelScore;
      game.totalSteps += game.steps;
      game.totalSeconds += Math.floor(game.seconds);
      spawnSparkles(game, game.exit, 42);
      say(game, game.levelIndex >= LEVELS.length - 1
        ? 'The Sunken Atlas is complete. Every chart is drawn!'
        : `Chart ${game.levelIndex + 1} complete! Press Enter for the next reef.`);
    } else {
      say(game, `The EXIT gate is sealed: ${pearlsHeld(game)}/3 pearls. Chart the reef first.`);
    }
  }
  if (!game.won && game.oxygen <= 0) {
    game.lost = true;
    say(game, 'Out of oxygen! Press R to redraw this chart.');
  }
}

export function nextLevelOrFinish(game) {
  if (!game.won) return;
  if (game.levelIndex >= LEVELS.length - 1) { game.finished = true; return; }
  startLevel(game, game.levelIndex + 1);
}

export function restartLevel(game) {
  const keepScore = game.totalScore;
  startLevel(game, game.levelIndex);
  game.totalScore = keepScore;
  game.finished = false;
}

export function spawnBubbles(game, at, count) {
  for (let i = 0; i < count; i++)
    game.particles.push({
      x: at.x + 0.5 + (Math.random() - 0.5) * 0.6, y: at.y + 0.5,
      vx: (Math.random() - 0.5) * 0.4, vy: -0.6 - Math.random() * 0.8,
      life: 1, kind: 'bubble', size: 2 + Math.random() * 4,
    });
}

export function spawnSparkles(game, at, count) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    game.particles.push({
      x: at.x + 0.5, y: at.y + 0.5,
      vx: Math.cos(angle) * (0.5 + Math.random()), vy: Math.sin(angle) * (0.5 + Math.random()) - 0.4,
      life: 1, kind: 'spark', size: 2 + Math.random() * 3,
    });
  }
}

export function tickParticles(game, dt) {
  for (const p of game.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * 0.9;
  }
  game.particles = game.particles.filter(p => p.life > 0);
}

export function formatClock(totalSeconds) {
  const s = Math.floor(totalSeconds);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
