// Procedural hedge mazes: a recursive-backtracker carve, a braid pass that
// knocks loops into dead ends (so a wrong turn costs time, not the run), and
// placement of the exit, key, vine gate, stars, oil flasks, moon portals and
// thorn-wisp patrols — all placed by breadth-first search so every level is
// provably solvable: the key is always reachable before its gate.

import { LEVELS } from './config.js';
import { chance, makeRandom, shuffle } from './random.js';

export const TILE_WALL = 1;
export const TILE_FLOOR = 0;

const DIRS = [
  { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 },
];

export function tileIndex(maze, x, y) {
  return y * maze.width + x;
}

export function isFloor(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.width && y < maze.height
    && maze.tiles[tileIndex(maze, x, y)] === TILE_FLOOR;
}

/** Breadth-first distances over floor tiles; `blocked` is a Set of indices. */
export function bfsDistances(maze, from, blocked) {
  const dist = new Int32Array(maze.width * maze.height).fill(-1);
  const queue = [from];
  dist[tileIndex(maze, from.x, from.y)] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const cur = queue[head];
    const d = dist[tileIndex(maze, cur.x, cur.y)];
    for (const dir of DIRS) {
      const nx = cur.x + dir.x;
      const ny = cur.y + dir.y;
      if (!isFloor(maze, nx, ny)) continue;
      const idx = tileIndex(maze, nx, ny);
      if (dist[idx] !== -1 || (blocked && blocked.has(idx))) continue;
      dist[idx] = d + 1;
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

/** Shortest floor path from `from` to `to` (list of tiles), or null. */
export function findPath(maze, from, to, blocked) {
  const prev = new Int32Array(maze.width * maze.height).fill(-2);
  const queue = [from];
  prev[tileIndex(maze, from.x, from.y)] = -1;
  for (let head = 0; head < queue.length; head += 1) {
    const cur = queue[head];
    if (cur.x === to.x && cur.y === to.y) break;
    for (const dir of DIRS) {
      const nx = cur.x + dir.x;
      const ny = cur.y + dir.y;
      if (!isFloor(maze, nx, ny)) continue;
      const idx = tileIndex(maze, nx, ny);
      if (prev[idx] !== -2 || (blocked && blocked.has(idx))) continue;
      prev[idx] = tileIndex(maze, cur.x, cur.y);
      queue.push({ x: nx, y: ny });
    }
  }
  const target = tileIndex(maze, to.x, to.y);
  if (prev[target] === -2) return null;
  const path = [];
  for (let at = target; at !== -1; at = prev[at]) {
    path.push({ x: at % maze.width, y: Math.floor(at / maze.width) });
  }
  return path.reverse();
}

function carveMaze(recipe, rng) {
  const { cols, rows } = recipe;
  const width = cols * 2 + 1;
  const height = rows * 2 + 1;
  const tiles = new Uint8Array(width * height).fill(TILE_WALL);
  const seen = new Uint8Array(cols * rows);
  const stack = [{ cx: 0, cy: rows - 1 }];
  seen[(rows - 1) * cols] = 1;
  tiles[(rows * 2 - 1) * width + 1] = TILE_FLOOR;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ cx: cur.cx + d.x, cy: cur.cy + d.y, dx: d.x, dy: d.y }))
      .filter((n) => n.cx >= 0 && n.cy >= 0 && n.cx < cols && n.cy < rows && !seen[n.cy * cols + n.cx]);
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const next = options[Math.floor(rng() * options.length)];
    seen[next.cy * cols + next.cx] = 1;
    tiles[(cur.cy * 2 + 1 + next.dy) * width + (cur.cx * 2 + 1 + next.dx)] = TILE_FLOOR;
    tiles[(next.cy * 2 + 1) * width + (next.cx * 2 + 1)] = TILE_FLOOR;
    stack.push(next);
  }
  // Braid: open a share of dead ends into loops.
  for (let cy = 0; cy < rows; cy += 1) {
    for (let cx = 0; cx < cols; cx += 1) {
      const x = cx * 2 + 1;
      const y = cy * 2 + 1;
      const open = DIRS.filter((d) => tiles[(y + d.y) * width + (x + d.x)] === TILE_FLOOR);
      if (open.length !== 1 || !chance(rng, recipe.braid)) continue;
      const closed = DIRS.filter((d) => {
        const nx = x + d.x * 2;
        const ny = y + d.y * 2;
        return nx > 0 && ny > 0 && nx < width - 1 && ny < height - 1
          && tiles[(y + d.y) * width + (x + d.x)] === TILE_WALL;
      });
      if (closed.length === 0) continue;
      const d = closed[Math.floor(rng() * closed.length)];
      tiles[(y + d.y) * width + (x + d.x)] = TILE_FLOOR;
    }
  }
  return { width, height, tiles, cols, rows };
}

function cellCentres(maze) {
  const cells = [];
  for (let cy = 0; cy < maze.rows; cy += 1) {
    for (let cx = 0; cx < maze.cols; cx += 1) {
      cells.push({ x: cx * 2 + 1, y: cy * 2 + 1 });
    }
  }
  return cells;
}

function spreadPick(rng, candidates, count, minGap) {
  const pool = shuffle(rng, candidates.slice());
  const chosen = [];
  for (const cell of pool) {
    if (chosen.length >= count) break;
    if (chosen.every((c) => Math.abs(c.x - cell.x) + Math.abs(c.y - cell.y) >= minGap)) {
      chosen.push(cell);
    }
  }
  for (const cell of pool) {
    if (chosen.length >= count) break;
    if (!chosen.includes(cell)) chosen.push(cell);
  }
  return chosen;
}

/**
 * Build one level. Returns the tile maze plus every placed thing:
 * start, exit, gate (or null), key (or null), stars, oils, portal pairs and
 * wisp patrol routes (each a ping-pong list of tiles).
 */
function findGateTile(maze, start, exit, solution) {
  for (let i = Math.floor(solution.length * 0.72); i > solution.length * 0.38; i -= 1) {
    const tile = solution[i];
    const blocked = new Set([tileIndex(maze, tile.x, tile.y)]);
    if (findPath(maze, start, exit, blocked) === null) {
      return { x: tile.x, y: tile.y, open: false };
    }
  }
  return null;
}

export function generateMaze(levelIndex, seed) {
  const recipe = LEVELS[Math.min(levelIndex, LEVELS.length - 1)];
  const rng = makeRandom(seed * 2654435761 + levelIndex * 40503 + 97);
  // A braided maze sometimes has no single tile whose blocking seals the
  // exit; re-carve (the rng stream continues, so still deterministic) until
  // a level that promises a gate really has one.
  let maze = null;
  let start = null;
  let exit = null;
  let solution = null;
  let gate = null;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    maze = carveMaze(recipe, rng);
    start = { x: 1, y: maze.height - 2 };
    exit = { x: maze.width - 2, y: 1 };
    solution = findPath(maze, start, exit, null);
    gate = recipe.gates > 0 ? findGateTile(maze, start, exit, solution) : null;
    if (recipe.gates === 0 || gate) break;
  }
  const onSolution = new Set(solution.map((t) => tileIndex(maze, t.x, t.y)));

  // The brass key hides in a far dead end on the start side of the gate.
  let key = null;
  if (gate) {
    const blocked = new Set([tileIndex(maze, gate.x, gate.y)]);
    const dist = bfsDistances(maze, start, blocked);
    let best = null;
    let bestScore = -1;
    for (const cell of cellCentres(maze)) {
      const d = dist[tileIndex(maze, cell.x, cell.y)];
      if (d < 6) continue;
      const neighbours = DIRS.filter((dir) => isFloor(maze, cell.x + dir.x, cell.y + dir.y)).length;
      const score = d + (neighbours === 1 ? 14 : 0) + (onSolution.has(tileIndex(maze, cell.x, cell.y)) ? -10 : 6);
      if (score > bestScore) {
        bestScore = score;
        best = cell;
      }
    }
    key = best;
  }

  const reserved = new Set([tileIndex(maze, start.x, start.y), tileIndex(maze, exit.x, exit.y)]);
  if (gate) reserved.add(tileIndex(maze, gate.x, gate.y));
  if (key) reserved.add(tileIndex(maze, key.x, key.y));
  const distFromStart = bfsDistances(maze, start, null);
  const freeCells = cellCentres(maze).filter((cell) => {
    const idx = tileIndex(maze, cell.x, cell.y);
    return !reserved.has(idx) && distFromStart[idx] >= 5;
  });

  const stars = spreadPick(rng, freeCells, recipe.stars, 5)
    .map((cell) => ({ x: cell.x, y: cell.y, taken: false }));
  const starSet = new Set(stars.map((s) => tileIndex(maze, s.x, s.y)));
  const oils = spreadPick(rng, freeCells.filter((c) => !starSet.has(tileIndex(maze, c.x, c.y))), recipe.oil, 7)
    .map((cell) => ({ x: cell.x, y: cell.y, taken: false }));

  // Moon portals: pairs of distant cell centres on the start side of the
  // vine gate (so they shortcut the hunt, never bypass the lock), kept off
  // the solution path so walking the route never teleports you by accident.
  const portals = [];
  const beforeGate = gate
    ? bfsDistances(maze, start, new Set([tileIndex(maze, gate.x, gate.y)]))
    : null;
  const strictPool = freeCells.filter((c) => {
    const idx = tileIndex(maze, c.x, c.y);
    return !starSet.has(idx) && !onSolution.has(idx)
      && (!beforeGate || beforeGate[idx] >= 0);
  });
  // Fallback pool if the strict one cannot place a pair: any free cell, but
  // a pair may still never straddle the gate (one end each side would
  // bypass the lock), which portalsPass enforces below.
  const loosePool = freeCells.filter((c) => !starSet.has(tileIndex(maze, c.x, c.y)));
  let portalPool = strictPool.slice();
  // A portal tile must never be the only way through: with every portal
  // (and the locked gate) treated as blocked, key and exit stay reachable
  // on foot, so no player is forced through a moon gate. Candidate pairs are
  // tried farthest-first until one passes that test.
  const portalsPass = (candidate) => {
    if (beforeGate) {
      const aBefore = beforeGate[tileIndex(maze, candidate.a.x, candidate.a.y)] >= 0;
      const bBefore = beforeGate[tileIndex(maze, candidate.b.x, candidate.b.y)] >= 0;
      if (aBefore !== bBefore) return false;
    }
    const blocked = new Set();
    for (const portal of [...portals, candidate]) {
      blocked.add(tileIndex(maze, portal.a.x, portal.a.y));
      blocked.add(tileIndex(maze, portal.b.x, portal.b.y));
    }
    const gateBlocked = new Set(blocked);
    if (gate) gateBlocked.add(tileIndex(maze, gate.x, gate.y));
    const keyOk = !key || findPath(maze, start, key, gateBlocked) !== null;
    const exitOk = findPath(maze, start, exit, blocked) !== null;
    return keyOk && exitOk;
  };
  for (let i = 0; i < recipe.portals; i += 1) {
    let placed = false;
    for (let attempt = 0; attempt < 48 && !placed; attempt += 1) {
      if (portalPool.length <= 4) {
        // Strict pool exhausted: widen to the loose pool, minus used ends.
        const used = new Set(portals.flatMap((p) => [tileIndex(maze, p.a.x, p.a.y), tileIndex(maze, p.b.x, p.b.y)]));
        portalPool = loosePool.filter((c) => !used.has(tileIndex(maze, c.x, c.y)));
        if (portalPool.length <= 4) break;
      }
      const a = portalPool[Math.floor(rng() * portalPool.length)];
      const far = portalPool
        .filter((c) => c !== a)
        .sort((p, q) => (Math.abs(q.x - a.x) + Math.abs(q.y - a.y)) - (Math.abs(p.x - a.x) + Math.abs(p.y - a.y)));
      for (const b of far.slice(0, 6)) {
        if (portalsPass({ a, b })) {
          portals.push({ a, b });
          portalPool.splice(portalPool.indexOf(a), 1);
          portalPool.splice(portalPool.indexOf(b), 1);
          placed = true;
          break;
        }
      }
      if (!placed) portalPool.splice(portalPool.indexOf(a), 1);
    }
  }

  // Thorn wisps patrol a real corridor route back and forth.
  const wisps = [];
  for (let i = 0; i < recipe.wisps; i += 1) {
    const from = freeCells[Math.floor(rng() * freeCells.length)];
    const dist = bfsDistances(maze, from, null);
    let to = from;
    let bestD = 0;
    for (const cell of cellCentres(maze)) {
      const d = dist[tileIndex(maze, cell.x, cell.y)];
      if (d > bestD && d <= 26) {
        bestD = d;
        to = cell;
      }
    }
    const route = findPath(maze, from, to, null) || [from];
    wisps.push({ route, at: rng() * route.length, dir: 1, speed: 1.55 + levelIndex * 0.16, x: from.x, y: from.y });
  }

  return { ...maze, recipe, start, exit, gate, key, stars, oils, portals, wisps, solutionLength: solution.length };
}
