// Maze generation and route finding for the tideglass reef.
import { makeSeededRng, rngInt, shuffleWithRng } from './rng.js';

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { name: 'east', dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { name: 'south', dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { name: 'west', dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function tileKey(x, y) { return x + ',' + y; }
export function inBounds(maze, x, y) { return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows; }
export function tileAt(maze, x, y) { return maze.tiles[y * maze.cols + x]; }

// Recursive-backtracker carving: one perfect maze, then a few loops knocked
// through so tide gates can genuinely change which route is best.
export function generateTideMaze(level, seed) {
  const rng = makeSeededRng(seed);
  const tiles = [];
  for (let y = 0; y < level.rows; y++)
    for (let x = 0; x < level.cols; x++)
      tiles.push({ x, y, walls: { n: true, e: true, s: true, w: true }, visited: false });
  const maze = { cols: level.cols, rows: level.rows, tiles, gates: [], seed };
  const stack = [tileAt(maze, 0, level.rows - 1)];
  stack[0].visited = true;
  while (stack.length) {
    const current = stack[stack.length - 1];
    const options = DIRS.filter(d => {
      const nx = current.x + d.dx, ny = current.y + d.dy;
      return inBounds(maze, nx, ny) && !tileAt(maze, nx, ny).visited;
    });
    if (!options.length) { stack.pop(); continue; }
    const dir = options[rngInt(rng, options.length)];
    const next = tileAt(maze, current.x + dir.dx, current.y + dir.dy);
    current.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    next.visited = true;
    stack.push(next);
  }
  knockThroughLoops(maze, level.loops, rng);
  placeTideGates(maze, level.gates, rng);
  return maze;
}

function knockThroughLoops(maze, count, rng) {
  let knocked = 0, guard = 0;
  while (knocked < count && guard++ < 400) {
    const x = rngInt(rng, maze.cols), y = rngInt(rng, maze.rows);
    const dir = DIRS[rngInt(rng, 4)];
    const nx = x + dir.dx, ny = y + dir.dy;
    if (!inBounds(maze, nx, ny)) continue;
    const a = tileAt(maze, x, y), b = tileAt(maze, nx, ny);
    if (!a.walls[dir.wall]) continue;
    a.walls[dir.wall] = false;
    b.walls[dir.opposite] = false;
    knocked++;
  }
}

// A tide gate sits on an open passage; when the tide turns it seals shut.
function placeTideGates(maze, count, rng) {
  const passages = [];
  for (const t of maze.tiles) {
    if (!t.walls.e && t.x + 1 < maze.cols) passages.push({ x: t.x, y: t.y, dir: 'e' });
    if (!t.walls.s && t.y + 1 < maze.rows) passages.push({ x: t.x, y: t.y, dir: 's' });
  }
  const spread = shuffleWithRng(passages, rng)
    .filter(p => p.x > 1 && p.y > 1 && p.x < maze.cols - 2 && p.y < maze.rows - 2);
  for (const p of spread) {
    if (maze.gates.length >= count) break;
    if (maze.gates.some(g => Math.abs(g.x - p.x) + Math.abs(g.y - p.y) < 4)) continue;
    // A gate may change the best route, never strand the diver: both tide
    // phases must keep every tile reachable with this gate added.
    const candidate = { ...p, phase: maze.gates.length % 2 };
    maze.gates.push(candidate);
    const start = { x: 0, y: maze.rows - 1 };
    const total = maze.cols * maze.rows;
    const connected = [0, 1].every(phase => bfsDistances(maze, start, phase).size === total);
    if (!connected) maze.gates.pop();
  }
}

export function gateOnPassage(maze, x, y, dirName) {
  return maze.gates.find(g =>
    (g.x === x && g.y === y && g.dir === dirName) ||
    (dirName === 'w' && g.x === x - 1 && g.y === y && g.dir === 'e') ||
    (dirName === 'n' && g.x === x && g.y === y - 1 && g.dir === 's')) || null;
}

// Tide phase 0 or 1; a gate is open when its own phase matches the tide.
export function isGateOpen(gate, tidePhase) { return gate.phase === tidePhase; }

export function canStep(maze, x, y, dir, tidePhase) {
  const tile = tileAt(maze, x, y);
  if (tile.walls[dir.wall]) return false;
  const nx = x + dir.dx, ny = y + dir.dy;
  if (!inBounds(maze, nx, ny)) return false;
  const gate = gateOnPassage(maze, x, y, dir.wall);
  if (gate && !isGateOpen(gate, tidePhase)) return false;
  return true;
}

export function bfsDistances(maze, start, tidePhase = -1) {
  const dist = new Map([[tileKey(start.x, start.y), 0]]);
  const queue = [start];
  while (queue.length) {
    const cur = queue.shift();
    const d = dist.get(tileKey(cur.x, cur.y));
    for (const dir of DIRS) {
      const nx = cur.x + dir.dx, ny = cur.y + dir.dy;
      if (!inBounds(maze, nx, ny) || dist.has(tileKey(nx, ny))) continue;
      if (tidePhase >= 0 ? !canStep(maze, cur.x, cur.y, dir, tidePhase)
                          : tileAt(maze, cur.x, cur.y).walls[dir.wall]) continue;
      dist.set(tileKey(nx, ny), d + 1);
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

export function findPath(maze, start, goal, tidePhase) {
  const prev = new Map([[tileKey(start.x, start.y), null]]);
  const queue = [start];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x === goal.x && cur.y === goal.y) break;
    for (const dir of DIRS) {
      const nx = cur.x + dir.dx, ny = cur.y + dir.dy;
      if (!inBounds(maze, nx, ny) || prev.has(tileKey(nx, ny))) continue;
      if (!canStep(maze, cur.x, cur.y, dir, tidePhase)) continue;
      prev.set(tileKey(nx, ny), cur);
      queue.push({ x: nx, y: ny });
    }
  }
  if (!prev.has(tileKey(goal.x, goal.y))) return null;
  const path = [];
  let node = goal;
  while (node) { path.unshift(node); node = prev.get(tileKey(node.x, node.y)); }
  return path;
}

// Pearls and air bubbles go on far, spread-out tiles so the chart must be
// genuinely explored instead of rushed in a straight line.
export function placeTreasures(maze, start, exit, pearlCount, bubbleCount, seed) {
  const rng = makeSeededRng(seed ^ 0x9e3779b9);
  const dist = bfsDistances(maze, start);
  const far = maze.tiles
    .filter(t => dist.get(tileKey(t.x, t.y)) > 6)
    .filter(t => !(t.x === exit.x && t.y === exit.y))
    .sort((a, b) => dist.get(tileKey(b.x, b.y)) - dist.get(tileKey(a.x, a.y)));
  const pickSpread = (pool, count, taken) => {
    const picked = [];
    for (const t of shuffleWithRng(pool.slice(0, Math.max(24, pool.length >> 1)), rng)) {
      if (picked.length >= count) break;
      if (taken.some(p => Math.abs(p.x - t.x) + Math.abs(p.y - t.y) < 5)) continue;
      picked.push({ x: t.x, y: t.y });
      taken.push({ x: t.x, y: t.y });
    }
    return picked;
  };
  const taken = [{ ...exit }];
  const pearls = pickSpread(far, pearlCount, taken);
  const bubbles = pickSpread(far, bubbleCount, taken);
  return { pearls, bubbles };
}
