// All drawing: bright glass-reef board, cartographer panel, HUD, minimap.
import { VIEW, BOARD, PANEL, PALETTE, RULES, font } from './config.js';
import { tileKey, gateOnPassage, isGateOpen } from './maze.js';
import { pearlsHeld, exitUnlocked, exploredPercent, computeScore, formatClock } from './state.js';
import { hashTile } from './rng.js';

export const BUTTONS = {
  sonar: { x: PANEL.x + 18, y: 596, width: 154, height: 40, label: 'SONAR +5s' },
  sound: { x: PANEL.x + 184, y: 596, width: 154, height: 40, label: 'SOUND' },
  next: { x: BOARD.x + BOARD.width / 2 - 130, y: 452, width: 260, height: 52, label: 'NEXT CHART' },
};

export function tileSize(game) {
  return Math.min(BOARD.width / game.maze.cols, BOARD.height / game.maze.rows);
}
export function boardOrigin(game) {
  const size = tileSize(game);
  return {
    x: BOARD.x + (BOARD.width - size * game.maze.cols) / 2,
    y: BOARD.y + (BOARD.height - size * game.maze.rows) / 2,
    size,
  };
}
export function boardPointToTile(game, px, py) {
  const o = boardOrigin(game);
  const x = Math.floor((px - o.x) / o.size);
  const y = Math.floor((py - o.y) / o.size);
  if (x < 0 || y < 0 || x >= game.maze.cols || y >= game.maze.rows) return null;
  return { x, y };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawGame(ctx, game, now) {
  drawSeaBackdrop(ctx, now);
  drawHeaderStrip(ctx, game);
  drawMazeBoard(ctx, game, now);
  drawSidePanel(ctx, game, now);
  if (game.won || game.lost || game.paused || game.finished) drawOverlay(ctx, game);
}

function drawSeaBackdrop(ctx, now) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#0e7d94');
  grad.addColorStop(0.55, PALETTE.midWater);
  grad.addColorStop(1, PALETTE.deepWater);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.save();
  ctx.globalAlpha = 0.13;
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 7; i++) {
    const x = 60 + i * 185 + Math.sin(now / 2400 + i) * 18;
    ctx.beginPath();
    ctx.moveTo(x, 0); ctx.lineTo(x + 46, 0); ctx.lineTo(x + 150, VIEW.height); ctx.lineTo(x + 40, VIEW.height);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawHeaderStrip(ctx, game) {
  ctx.fillStyle = PALETTE.foam;
  ctx.font = font(800, 30);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('TIDEGLASS CARTOGRAPHER', 20, 30);
  ctx.font = font(600, 17);
  ctx.fillStyle = '#bff1f7';
  ctx.fillText(`Chart ${game.levelIndex + 1}/3 · ${game.level.name}`, 452, 31);
}

function drawMazeBoard(ctx, game, now) {
  const o = boardOrigin(game);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  roundRect(ctx, BOARD.x - 6, BOARD.y - 6, BOARD.width + 12, BOARD.height + 12, 18);
  ctx.fillStyle = '#07566b';
  ctx.fill();
  ctx.restore();
  for (const tile of game.maze.tiles) drawTileFloor(ctx, game, tile, o);
  drawExitGate(ctx, game, o, now);
  for (const bubble of game.bubbles) if (!bubble.taken) drawAirBubble(ctx, game, bubble, o, now);
  for (const pearl of game.pearls) if (!pearl.taken) drawPearl(ctx, game, pearl, o, now);
  drawAutoPath(ctx, game, o);
  for (const tile of game.maze.tiles) drawTileWalls(ctx, game, tile, o);
  for (const gate of game.maze.gates) drawTideGate(ctx, game, gate, o, now);
  drawExitTag(ctx, game, o);
  drawSonarRing(ctx, game, o, now);
  drawDiver(ctx, game, o, now);
  drawParticles(ctx, game, o);
  drawBoardMessage(ctx, game, now);
}

function drawTileFloor(ctx, game, tile, o) {
  const px = o.x + tile.x * o.size, py = o.y + tile.y * o.size;
  const seen = game.explored.has(tileKey(tile.x, tile.y));
  if (seen) {
    ctx.fillStyle = (tile.x + tile.y) % 2 ? PALETTE.sand : '#fff0c4';
    ctx.fillRect(px, py, o.size, o.size);
    const h = hashTile(tile.x, tile.y, game.seed);
    if (h > 0.88) { // coral sprig decoration
      ctx.strokeStyle = PALETTE.coral; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      const cx = px + o.size * (0.3 + h * 0.4), cy = py + o.size * 0.78;
      ctx.beginPath();
      ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - o.size * 0.3);
      ctx.moveTo(cx, cy - o.size * 0.16); ctx.lineTo(cx - o.size * 0.14, cy - o.size * 0.3);
      ctx.moveTo(cx, cy - o.size * 0.2); ctx.lineTo(cx + o.size * 0.14, cy - o.size * 0.34);
      ctx.stroke();
    } else if (h < 0.07) { // kelp tuft
      ctx.strokeStyle = PALETTE.kelp; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      const cx = px + o.size * 0.72, cy = py + o.size * 0.86;
      ctx.beginPath();
      ctx.moveTo(cx, cy); ctx.quadraticCurveTo(cx - 4, cy - o.size * 0.3, cx + 2, cy - o.size * 0.44);
      ctx.moveTo(cx + 5, cy); ctx.quadraticCurveTo(cx + 9, cy - o.size * 0.24, cx + 4, cy - o.size * 0.36);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = (tile.x + tile.y) % 2 ? PALETTE.dimTile : '#0c6176';
    ctx.fillRect(px, py, o.size, o.size);
    ctx.fillStyle = 'rgba(190,240,250,0.20)';
    const h = hashTile(tile.x, tile.y, game.seed ^ 55);
    ctx.beginPath();
    ctx.arc(px + o.size * (0.25 + h * 0.5), py + o.size * (0.3 + h * 0.4), 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTileWalls(ctx, game, tile, o) {
  const px = o.x + tile.x * o.size, py = o.y + tile.y * o.size, s = o.size;
  const seen = game.explored.has(tileKey(tile.x, tile.y));
  const edges = [];
  if (tile.walls.n) edges.push([px, py, px + s, py]);
  if (tile.walls.w) edges.push([px, py, px, py + s]);
  if (tile.walls.e && tile.x === game.maze.cols - 1) edges.push([px + s, py, px + s, py + s]);
  if (tile.walls.s && tile.y === game.maze.rows - 1) edges.push([px, py + s, px + s, py + s]);
  ctx.lineCap = 'round';
  for (const [x1, y1, x2, y2] of edges) {
    ctx.strokeStyle = seen ? 'rgba(6,74,94,0.55)' : 'rgba(10,90,110,0.8)';
    ctx.lineWidth = Math.max(5, s * 0.2);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = seen ? PALETTE.glassWall : PALETTE.dimWall;
    ctx.lineWidth = Math.max(3, s * 0.13);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = seen ? PALETTE.glassEdge : 'rgba(160,225,240,0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x1, y1 - 1); ctx.lineTo(x2, y2 - 1); ctx.stroke();
  }
}

function drawTideGate(ctx, game, gate, o, now) {
  const open = isGateOpen(gate, game.tidePhase);
  const color = gate.phase === 0 ? PALETTE.kelp : PALETTE.coral;
  const dark = gate.phase === 0 ? '#178a6e' : PALETTE.coralDark;
  let x1, y1, x2, y2;
  if (gate.dir === 'e') { x1 = x2 = o.x + (gate.x + 1) * o.size; y1 = o.y + gate.y * o.size; y2 = y1 + o.size; }
  else { y1 = y2 = o.y + (gate.y + 1) * o.size; x1 = o.x + gate.x * o.size; x2 = x1 + o.size; }
  ctx.lineCap = 'round';
  if (open) {
    ctx.strokeStyle = color; ctx.lineWidth = 4;
    for (const t of [0.06, 0.94]) {
      ctx.beginPath();
      ctx.arc(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = color; ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2;
    ctx.setLineDash([4, 5]);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.setLineDash([]);
  } else {
    ctx.strokeStyle = dark; ctx.lineWidth = Math.max(7, o.size * 0.24);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(4, o.size * 0.14);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    for (const t of [0.28, 0.5, 0.72]) {
      ctx.beginPath();
      ctx.arc(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  void now;
}

function drawExitGate(ctx, game, o, now) {
  const px = o.x + game.exit.x * o.size, py = o.y + game.exit.y * o.size, s = o.size;
  const unlocked = exitUnlocked(game);
  const pulse = 0.5 + 0.5 * Math.sin(now / 380);
  ctx.save();
  const beam = ctx.createLinearGradient(px + s / 2, py - s * 1.6, px + s / 2, py + s);
  beam.addColorStop(0, 'rgba(255,217,92,0)');
  beam.addColorStop(1, `rgba(255,217,92,${0.35 + pulse * 0.25})`);
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(px + s * 0.18, py + s); ctx.lineTo(px + s * 0.5, py - s * 1.5); ctx.lineTo(px + s * 0.82, py + s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = unlocked ? '#ffe9a3' : '#ffd97a';
  roundRect(ctx, px + 2, py + 2, s - 4, s - 4, 8); ctx.fill();
  ctx.strokeStyle = PALETTE.goldDark; ctx.lineWidth = 3.5;
  roundRect(ctx, px + 2, py + 2, s - 4, s - 4, 8); ctx.stroke();
  // conch shell spiral
  ctx.strokeStyle = '#c47b12'; ctx.lineWidth = 2.6;
  for (let r = s * 0.3; r > 3; r -= s * 0.09) {
    ctx.beginPath(); ctx.arc(px + s / 2, py + s * 0.42, r, Math.PI * 0.2, Math.PI * 1.75); ctx.stroke();
  }
  ctx.fillStyle = PALETTE.ink;
  ctx.font = font(900, Math.max(13, s * 0.34));
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', px + s / 2, py + s * 0.82);
  if (!unlocked) {
    ctx.font = font(800, Math.max(10, s * 0.24));
    ctx.fillStyle = PALETTE.coralDark;
    ctx.fillText(`${pearlsHeld(game)}/3`, px + s / 2, py + s * 0.16);
  }
  ctx.restore();
}

// Big readable EXIT tag with an arrow, so the goal reads at thumbnail size.
function drawExitTag(ctx, game, o) {
  const px = o.x + game.exit.x * o.size, py = o.y + game.exit.y * o.size;
  const label = exitUnlocked(game) ? 'EXIT OPEN →' : `EXIT · ${pearlsHeld(game)}/3 pearls →`;
  ctx.save();
  ctx.font = font(900, 17);
  const w = ctx.measureText(label).width + 22;
  const x = px - w - 8, y = py + o.size / 2 - 15;
  ctx.fillStyle = PALETTE.gold;
  roundRect(ctx, x, y, w, 30, 15); ctx.fill();
  ctx.strokeStyle = PALETTE.goldDark; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + 16);
  ctx.restore();
}

function drawPearl(ctx, game, pearl, o, now) {
  const cx = o.x + (pearl.x + 0.5) * o.size, cy = o.y + (pearl.y + 0.5) * o.size;
  const seen = game.explored.has(tileKey(pearl.x, pearl.y));
  const bob = Math.sin(now / 450 + pearl.x) * 2;
  ctx.save();
  if (!seen) ctx.globalAlpha = 0.55;
  const glow = ctx.createRadialGradient(cx, cy + bob, 2, cx, cy + bob, o.size * 0.62);
  glow.addColorStop(0, 'rgba(255,255,255,0.95)');
  glow.addColorStop(0.45, 'rgba(255,214,240,0.55)');
  glow.addColorStop(1, 'rgba(255,214,240,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy + bob, o.size * 0.62, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f7b8d8'; // shell
  ctx.beginPath(); ctx.ellipse(cx, cy + o.size * 0.24, o.size * 0.3, o.size * 0.15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.pearl;
  ctx.beginPath(); ctx.arc(cx, cy + bob, o.size * 0.21, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#d9a7c7'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath(); ctx.arc(cx - o.size * 0.07, cy + bob - o.size * 0.08, o.size * 0.06, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawAirBubble(ctx, game, bubble, o, now) {
  const cx = o.x + (bubble.x + 0.5) * o.size, cy = o.y + (bubble.y + 0.5) * o.size;
  const seen = game.explored.has(tileKey(bubble.x, bubble.y));
  ctx.save();
  if (!seen) ctx.globalAlpha = 0.45;
  for (const [dx, dy, r] of [[-0.14, 0.12, 0.17], [0.1, -0.02, 0.23], [0.02, -0.26, 0.13]]) {
    const wob = Math.sin(now / 500 + bubble.x * 2 + dx * 9) * 1.6;
    ctx.fillStyle = 'rgba(170,235,255,0.75)';
    ctx.beginPath(); ctx.arc(cx + dx * o.size, cy + dy * o.size + wob, r * o.size, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(cx + dx * o.size - r * o.size * 0.35, cy + dy * o.size + wob - r * o.size * 0.35, r * o.size * 0.28, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawAutoPath(ctx, game, o) {
  if (!game.autoPath.length) return;
  ctx.fillStyle = 'rgba(255,107,107,0.9)';
  for (const node of game.autoPath) {
    ctx.beginPath();
    ctx.arc(o.x + (node.x + 0.5) * o.size, o.y + (node.y + 0.5) * o.size, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSonarRing(ctx, game, o, now) {
  if (!game.sonarRing) return;
  const age = game.frozenShot ? 0.45 : (now - game.sonarRing.born) / 1100;
  if (age > 1) { game.sonarRing = null; return; }
  const cx = o.x + (game.sonarRing.x + 0.5) * o.size;
  const cy = o.y + (game.sonarRing.y + 0.5) * o.size;
  ctx.save();
  ctx.strokeStyle = `rgba(0,190,220,${0.95 * (1 - age * 0.55)})`;
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(cx, cy, age * RULES.sonarRadius * o.size, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = `rgba(255,255,255,${0.7 * (1 - age)})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(cx, cy, age * RULES.sonarRadius * o.size * 0.72, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawDiver(ctx, game, o, now) {
  const cx = o.x + (game.renderPos.x + 0.5) * o.size;
  const cy = o.y + (game.renderPos.y + 0.5) * o.size + Math.sin(now / 420) * 1.6;
  const s = o.size;
  const flip = game.facing === 'west' ? -1 : 1;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(flip, 1);
  ctx.fillStyle = 'rgba(6,48,61,0.25)';
  ctx.beginPath(); ctx.ellipse(0, s * 0.36, s * 0.3, s * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.gold; // air tank
  roundRect(ctx, -s * 0.34, -s * 0.18, s * 0.2, s * 0.44, 5); ctx.fill();
  ctx.fillStyle = '#ff8c42'; // suit body
  roundRect(ctx, -s * 0.2, -s * 0.08, s * 0.42, s * 0.42, 9); ctx.fill();
  ctx.strokeStyle = '#e56b1f'; ctx.lineWidth = 3; // legs + fins
  ctx.lineCap = 'round';
  const kick = Math.sin(now / 160) * s * 0.07;
  ctx.beginPath();
  ctx.moveTo(-s * 0.05, s * 0.34); ctx.lineTo(-s * 0.12, s * 0.5 + kick);
  ctx.moveTo(s * 0.14, s * 0.34); ctx.lineTo(s * 0.2, s * 0.5 - kick);
  ctx.stroke();
  ctx.fillStyle = PALETTE.coral;
  ctx.beginPath(); ctx.ellipse(-s * 0.16, s * 0.53 + kick, s * 0.13, s * 0.06, 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(s * 0.25, s * 0.53 - kick, s * 0.13, s * 0.06, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe0bd'; // face
  ctx.beginPath(); ctx.arc(s * 0.06, -s * 0.26, s * 0.24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(170,235,255,0.55)'; // glass helmet
  ctx.beginPath(); ctx.arc(s * 0.06, -s * 0.27, s * 0.31, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.fillStyle = PALETTE.ink; // eyes
  ctx.beginPath(); ctx.arc(s * 0.16, -s * 0.28, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(s * 0.13, -s * 0.18, s * 0.09, 0.15 * Math.PI, 0.75 * Math.PI); ctx.stroke();
  ctx.restore();
  // name tag ring so the player is unmissable at thumbnail size
  ctx.save();
  ctx.strokeStyle = PALETTE.coral; ctx.lineWidth = 3;
  ctx.setLineDash([6, 5]);
  ctx.beginPath(); ctx.arc(cx, cy, s * 0.52, now / 900, now / 900 + Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawParticles(ctx, game, o) {
  for (const p of game.particles) {
    const px = o.x + p.x * o.size, py = o.y + p.y * o.size;
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life);
    if (p.kind === 'bubble') {
      ctx.strokeStyle = '#dff7ff'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(px, py, p.size, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath(); ctx.arc(px, py, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

function drawBoardMessage(ctx, game, now) {
  if (!game.message || now > game.messageUntil) return;
  ctx.save();
  ctx.font = font(700, 19);
  const w = Math.min(BOARD.width - 40, ctx.measureText(game.message).width + 36);
  const x = BOARD.x + (BOARD.width - w) / 2, y = BOARD.y + BOARD.height - 52;
  ctx.fillStyle = 'rgba(6,48,61,0.88)';
  roundRect(ctx, x, y, w, 40, 12); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(game.message, BOARD.x + BOARD.width / 2, y + 21, w - 24);
  ctx.restore();
}

function drawSidePanel(ctx, game, now) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 5;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 18);
  ctx.fillStyle = PALETTE.panel; ctx.fill();
  ctx.restore();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2.5;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 18); ctx.stroke();

  const left = PANEL.x + 18;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = font(900, 25);
  ctx.fillText('CARTOGRAPHER', left, 46);
  ctx.fillStyle = '#c9f4fa';
  ctx.font = font(600, 16.5);
  ctx.fillText('Goal: 3 pearls → golden EXIT gate.', left, 76);
  ctx.fillText('Wrong turns cost oxygen + time.', left, 98);

  drawHudGrid(ctx, game, left, 122);
  drawOxygenBar(ctx, game, left, 252);
  drawTideStatus(ctx, game, left, 292);
  drawExploredMap(ctx, game, left, 330);
  drawLegend(ctx, game, left, 512);
  drawButton(ctx, BUTTONS.sonar, `SONAR +${RULES.sonarCostSeconds}s`, '#0e7d94');
  drawButton(ctx, BUTTONS.sound, game.muted ? 'SOUND OFF' : 'SOUND ON', '#0e7d94');
  ctx.fillStyle = '#9fd8e4';
  ctx.font = font(600, 15);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('WASD / arrows swim · click charted tile', left, 660);
  ctx.fillText('Space sonar · R restart · P pause', left, 682);
  void now;
}

function hudCell(ctx, x, y, label, value, color = '#ffffff') {
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  roundRect(ctx, x, y, 154, 56, 10); ctx.fill();
  ctx.fillStyle = '#8fd4e2';
  ctx.font = font(800, 13);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 12, y + 15);
  ctx.fillStyle = color;
  ctx.font = font(900, 27);
  ctx.fillText(value, x + 12, y + 39);
}

function drawHudGrid(ctx, game, left, top) {
  hudCell(ctx, left, top, 'TIME', formatClock(game.seconds), PALETTE.gold);
  hudCell(ctx, left + 166, top, 'STEPS', String(game.steps));
  hudCell(ctx, left, top + 64, 'PEARLS', `${pearlsHeld(game)} / 3`, '#ffd6f2');
  hudCell(ctx, left + 166, top + 64, 'SCORE', String(game.totalScore + (game.won ? 0 : computeScore(game))));
}

function drawOxygenBar(ctx, game, left, top) {
  const ratio = game.oxygen / game.oxygenMax;
  ctx.fillStyle = '#8fd4e2';
  ctx.font = font(800, 13);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(`OXYGEN  ${Math.ceil(game.oxygen)}`, left, top);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, left, top + 12, 320, 18, 9); ctx.fill();
  ctx.fillStyle = ratio > 0.35 ? PALETTE.kelp : PALETTE.coral;
  if (ratio > 0) { roundRect(ctx, left, top + 12, Math.max(18, 320 * ratio), 18, 9); ctx.fill(); }
}

function drawTideStatus(ctx, game, left, top) {
  const openName = game.tidePhase === 0 ? 'KELP gates OPEN' : 'CORAL gates OPEN';
  const openColor = game.tidePhase === 0 ? PALETTE.kelp : PALETTE.coral;
  ctx.fillStyle = openColor;
  ctx.beginPath(); ctx.arc(left + 9, top + 10, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = font(800, 16.5);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(`${openName} · turns in ${game.stepsToTide} steps`, left + 26, top + 11);
}

// The chart fills in as the diver swims — bright where explored.
export function drawExploredMap(ctx, game, left, top) {
  ctx.fillStyle = '#8fd4e2';
  ctx.font = font(800, 13);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(`CHARTED MAP — ${exploredPercent(game)}% explored`, left, top);
  const mapW = 320, mapH = 148;
  const cw = mapW / game.maze.cols, ch = mapH / game.maze.rows;
  ctx.fillStyle = '#062f3d';
  roundRect(ctx, left - 4, top + 12, mapW + 8, mapH + 8, 10); ctx.fill();
  for (const tile of game.maze.tiles) {
    const seen = game.explored.has(tileKey(tile.x, tile.y));
    ctx.fillStyle = seen ? PALETTE.sand : '#0d4a5c';
    ctx.fillRect(left + tile.x * cw + 0.5, top + 16 + tile.y * ch + 0.5, cw - 1, ch - 1);
  }
  for (const pearl of game.pearls) {
    if (pearl.taken) continue;
    ctx.fillStyle = '#ff8fd0';
    ctx.beginPath();
    ctx.arc(left + (pearl.x + 0.5) * cw, top + 16 + (pearl.y + 0.5) * ch, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(left + game.exit.x * cw - 1, top + 16 + game.exit.y * ch - 1, cw + 2, ch + 2);
  ctx.fillStyle = PALETTE.coral;
  ctx.beginPath();
  ctx.arc(left + (game.player.x + 0.5) * cw, top + 16 + (game.player.y + 0.5) * ch, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
}

function legendChip(ctx, x, y, color, label) {
  ctx.fillStyle = color;
  roundRect(ctx, x, y - 9, 18, 18, 5); ctx.fill();
  ctx.fillStyle = '#e6fbff';
  ctx.font = font(700, 15.5);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 25, y);
}

function drawLegend(ctx, game, left, top) {
  legendChip(ctx, left, top, '#ffd6f2', 'Pearl (need 3)');
  legendChip(ctx, left + 168, top, PALETTE.gold, 'EXIT gate');
  legendChip(ctx, left, top + 30, '#aeeaff', 'Air = oxygen');
  legendChip(ctx, left + 168, top + 30, PALETTE.coral, 'You / coral gate');
  legendChip(ctx, left, top + 60, PALETTE.kelp, 'Kelp gate');
  legendChip(ctx, left + 168, top + 60, PALETTE.sand, 'Charted reef');
  void game;
}

function drawButton(ctx, button, label, color) {
  ctx.fillStyle = color;
  roundRect(ctx, button.x, button.y, button.width, button.height, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = font(900, 18);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, button.x + button.width / 2, button.y + button.height / 2 + 1);
}

function drawOverlay(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,40,54,0.62)';
  roundRect(ctx, BOARD.x, BOARD.y, BOARD.width, BOARD.height, 18); ctx.fill();
  const cx = BOARD.x + BOARD.width / 2;
  ctx.fillStyle = 'rgba(8,63,82,0.96)';
  roundRect(ctx, cx - 300, 196, 600, 330, 22); ctx.fill();
  ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  let title, lines;
  if (game.finished) {
    title = 'ATLAS COMPLETE!';
    lines = [`All 3 charts drawn`, `Total score ${game.totalScore}`, `Total steps ${game.totalSteps} · Total time ${formatClock(game.totalSeconds)}`, 'Press R to chart the reef again'];
  } else if (game.won) {
    title = `CHART ${game.levelIndex + 1} COMPLETE!`;
    lines = [`Time ${formatClock(game.seconds)} · Steps ${game.steps}`, `Pearls ${pearlsHeld(game)}/3 · Charted ${exploredPercent(game)}%`, `Level score ${game.levelScore} · Total ${game.totalScore}`, 'The next reef is bigger, with more tide gates.'];
  } else if (game.lost) {
    title = 'OUT OF OXYGEN';
    lines = [`Time ${formatClock(game.seconds)} · Steps ${game.steps}`, `Pearls ${pearlsHeld(game)}/3 · Charted ${exploredPercent(game)}%`, 'Air bubbles refill oxygen — chart smarter.', 'Press R to redraw this chart'];
  } else {
    title = 'PAUSED';
    lines = ['The tide waits for no cartographer…', 'Press P to keep swimming'];
  }
  ctx.fillStyle = PALETTE.gold;
  ctx.font = font(900, 44);
  ctx.fillText(title, cx, 252);
  ctx.fillStyle = '#ffffff';
  ctx.font = font(700, 24);
  lines.forEach((line, i) => ctx.fillText(line, cx, 308 + i * 38));
  if (game.won && !game.finished)
    drawButton(ctx, BUTTONS.next, game.levelIndex >= 2 ? 'FINISH ATLAS' : 'NEXT CHART →', '#d64550');
  ctx.restore();
}
