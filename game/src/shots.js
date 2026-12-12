// Deterministic screenshot staging: real mid-run states, never empty menus.
import { startLevel, revealAround, say } from './state.js';
import { findPath } from './maze.js';
import { RULES } from './config.js';

// Walk the diver along a real route so the chart fills exactly as in play.
function stageAlongRoute(game, fraction) {
  const route = findPath(game.maze, game.start, game.exit, game.tidePhase)
    || findPath(game.maze, game.start, game.exit, 1 - game.tidePhase);
  const stop = Math.min(route.length - 1, Math.max(4, Math.floor(route.length * fraction)));
  for (let i = 0; i <= stop; i++) revealAround(game, route[i], RULES.sightRadius);
  game.player = { ...route[stop] };
  game.renderPos = { ...game.player };
  game.facing = 'east';
  return route;
}

export function applyShotMode(game, shot) {
  if (shot === 'cover') {
    startLevel(game, 1);
    stageAlongRoute(game, 0.52);
    revealAround(game, game.player, 5);
    game.pearls[0].taken = true;
    game.pearls[1].taken = true;
    game.steps = 87;
    game.seconds = 74;
    game.oxygen = 138;
    game.stepsToTide = 4;
    say(game, 'Two pearls charted — one more opens the golden EXIT gate!');
  } else if (shot === 'play' || shot === 'sonar') {
    startLevel(game, 1);
    stageAlongRoute(game, 0.38);
    game.pearls[0].taken = true;
    game.steps = 54;
    game.seconds = 63;
    game.oxygen = 121;
    revealAround(game, game.player, RULES.sonarRadius);
    game.sonarRing = { x: game.player.x, y: game.player.y, born: performance.now() - 320 };
    say(game, 'Sonar pulse charts the reef (+5s on the clock).');
  } else if (shot === 'tide') {
    startLevel(game, 2);
    stageAlongRoute(game, 0.34);
    game.pearls[0].taken = true;
    game.steps = 96;
    game.seconds = 88;
    game.oxygen = 164;
    game.tidePhase = 1; // coral gates open, kelp gates sealed shut
    game.stepsToTide = 2;
    revealAround(game, game.player, 6);
    for (const pearl of game.pearls) revealAround(game, pearl, 3);
    revealAround(game, game.exit, 3);
    say(game, 'The tide turns — kelp gates seal shut, coral gates open.');
  } else if (shot === 'win') {
    startLevel(game, 2);
    const route = stageAlongRoute(game, 1);
    for (const node of route) revealAround(game, node, 4);
    for (const pearl of game.pearls) { pearl.taken = true; revealAround(game, pearl, 3); }
    game.player = { ...game.exit };
    game.renderPos = { ...game.exit };
    game.steps = 214;
    game.seconds = 186;
    game.oxygen = 92;
    game.won = true;
    game.finished = true;
    game.levelScore = 2840;
    game.totalScore = 7915;
    game.totalSteps = 512;
    game.totalSeconds = 431;
    say(game, 'The Sunken Atlas is complete. Every chart is drawn!');
  }
  game.frozenShot = true; // render holds the sonar ring mid-pulse for the shot
  game.messageUntil = performance.now() + 60000;
  return game;
}

export function shotFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return { shot: params.get('shot'), seed: Number(params.get('seed') || 7) };
}
