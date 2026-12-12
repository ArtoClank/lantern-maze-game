// The rules of a run: smooth keeper movement with wall collision, the clock
// and step counter, lantern oil, pickups, the locked vine gate, moon portals,
// thorn wisps, the explored map that fills as you walk, and the exit.
// Rendering and input live elsewhere; this file only moves the world.

import { HINTS_PER_LEVEL, HINT_SECONDS, PLAYER, SCORE } from './config.js';
import { findPath, generateMaze, isFloor, tileIndex } from './maze.js';

export const EVENT_STAR = 'star';
export const EVENT_KEY = 'key';
export const EVENT_GATE = 'gate';
export const EVENT_OIL = 'oil';
export const EVENT_PORTAL = 'portal';
export const EVENT_WISP = 'wisp';
export const EVENT_EXIT = 'exit';
export const EVENT_HINT = 'hint';

export class World {
  constructor(seed = 20261212) {
    this.seed = seed;
    this.totalScore = 0;
    this.levelIndex = 0;
    this.startLevel(0);
  }

  startLevel(levelIndex) {
    this.levelIndex = levelIndex;
    this.maze = generateMaze(levelIndex, this.seed);
    this.player = {
      x: this.maze.start.x + 0.5,
      y: this.maze.start.y + 0.5,
      vx: 0,
      vy: 0,
      facing: 1,
      walkPhase: 0,
      moving: false,
    };
    this.time = 0;
    this.steps = 0;
    this.lastTile = { x: this.maze.start.x, y: this.maze.start.y };
    this.score = 0;
    this.starsTaken = 0;
    this.hasKey = false;
    this.oil = 100;
    this.hintsLeft = HINTS_PER_LEVEL;
    this.hintPath = null;
    this.hintTimer = 0;
    this.portalCooldown = 0;
    this.wispCooldown = 0;
    this.flashTimer = 0;
    this.cleared = false;
    this.clearBonus = 0;
    this.rating = 0;
    this.explored = new Set();
    this.floorTiles = 0;
    for (let i = 0; i < this.maze.tiles.length; i += 1) {
      if (this.maze.tiles[i] === 0) this.floorTiles += 1;
    }
    this.revealAroundPlayer();
  }

  get recipe() {
    return this.maze.recipe;
  }

  exploredPercent() {
    let floors = 0;
    for (const idx of this.explored) {
      if (this.maze.tiles[idx] === 0) floors += 1;
    }
    return Math.min(100, Math.round((floors / this.floorTiles) * 100));
  }

  objective() {
    if (this.cleared) return 'Through the moon gate!';
    if (this.maze.gate && !this.maze.gate.open && !this.hasKey) return 'Find the brass key';
    if (this.maze.gate && !this.maze.gate.open) return 'Unlock the vine gate';
    return 'Reach the glowing exit';
  }

  lanternRadius() {
    const oilScale = 0.45 + 0.55 * Math.min(1, this.oil / 55);
    return PLAYER.lanternRadius * oilScale;
  }

  revealAroundPlayer() {
    // The map reveals a tighter ring than the visible lantern glow, so it
    // genuinely fills in over the course of a run instead of all at once.
    const radius = 3;
    const cx = Math.floor(this.player.x);
    const cy = Math.floor(this.player.y);
    for (let y = cy - radius; y <= cy + radius; y += 1) {
      for (let x = cx - radius; x <= cx + radius; x += 1) {
        if (x < 0 || y < 0 || x >= this.maze.width || y >= this.maze.height) continue;
        const dx = x + 0.5 - this.player.x;
        const dy = y + 0.5 - this.player.y;
        if (dx * dx + dy * dy <= (radius + 0.4) * (radius + 0.4)) {
          this.explored.add(tileIndex(this.maze, x, y));
        }
      }
    }
  }

  solidAt(x, y) {
    const tx = Math.floor(x);
    const ty = Math.floor(y);
    if (!isFloor(this.maze, tx, ty)) return true;
    const gate = this.maze.gate;
    return Boolean(gate && !gate.open && gate.x === tx && gate.y === ty);
  }

  collides(x, y) {
    const r = PLAYER.radius;
    return this.solidAt(x - r, y - r) || this.solidAt(x + r, y - r)
      || this.solidAt(x - r, y + r) || this.solidAt(x + r, y + r);
  }

  useHint() {
    if (this.hintsLeft <= 0 || this.cleared) return null;
    const from = { x: Math.floor(this.player.x), y: Math.floor(this.player.y) };
    const gate = this.maze.gate;
    const needKey = gate && !gate.open && !this.hasKey;
    const target = needKey ? this.maze.key : this.maze.exit;
    const blocked = new Set();
    for (const portal of this.maze.portals) {
      blocked.add(tileIndex(this.maze, portal.a.x, portal.a.y));
      blocked.add(tileIndex(this.maze, portal.b.x, portal.b.y));
    }
    if (gate && !gate.open && !this.hasKey) {
      blocked.add(tileIndex(this.maze, gate.x, gate.y));
    }
    const path = findPath(this.maze, from, target, blocked);
    if (!path) return null;
    this.hintsLeft -= 1;
    this.hintPath = path;
    this.hintTimer = HINT_SECONDS;
    return EVENT_HINT;
  }

  /** Advance the run by dt seconds under `input` {x, y, sprint}; returns events. */
  step(dt, input) {
    const events = [];
    if (this.cleared) return events;
    this.time += dt;
    this.portalCooldown = Math.max(0, this.portalCooldown - dt);
    this.wispCooldown = Math.max(0, this.wispCooldown - dt);
    this.flashTimer = Math.max(0, this.flashTimer - dt);
    if (this.hintTimer > 0) {
      this.hintTimer -= dt;
      if (this.hintTimer <= 0) this.hintPath = null;
    }

    const length = Math.hypot(input.x, input.y);
    const speed = input.sprint && length > 0 ? PLAYER.sprintSpeed : PLAYER.speed;
    const vx = length > 0 ? (input.x / length) * speed : 0;
    const vy = length > 0 ? (input.y / length) * speed : 0;
    this.player.moving = length > 0;
    if (vx !== 0) this.player.facing = vx > 0 ? 1 : -1;
    // Axis-separated movement: slide along hedges instead of sticking.
    const nextX = this.player.x + vx * dt;
    if (!this.collides(nextX, this.player.y)) this.player.x = nextX;
    const nextY = this.player.y + vy * dt;
    if (!this.collides(this.player.x, nextY)) this.player.y = nextY;
    this.player.vx = vx;
    this.player.vy = vy;
    if (this.player.moving) this.player.walkPhase += dt * (input.sprint ? 13 : 10);

    this.oil = Math.max(0, this.oil - dt * (input.sprint && length > 0 ? 1.45 : 0.55));

    const tile = { x: Math.floor(this.player.x), y: Math.floor(this.player.y) };
    if (tile.x !== this.lastTile.x || tile.y !== this.lastTile.y) {
      this.steps += 1;
      this.lastTile = tile;
    }
    this.revealAroundPlayer();
    this.updateWisps(dt, events);
    this.collect(events);
    return events;
  }

  updateWisps(dt, events) {
    for (const wisp of this.maze.wisps) {
      wisp.at += wisp.dir * wisp.speed * dt;
      if (wisp.at >= wisp.route.length - 1) {
        wisp.at = wisp.route.length - 1;
        wisp.dir = -1;
      } else if (wisp.at <= 0) {
        wisp.at = 0;
        wisp.dir = 1;
      }
      const i = Math.floor(wisp.at);
      const next = wisp.route[Math.min(i + 1, wisp.route.length - 1)];
      const frac = wisp.at - i;
      wisp.x = wisp.route[i].x + (next.x - wisp.route[i].x) * frac + 0.5;
      wisp.y = wisp.route[i].y + (next.y - wisp.route[i].y) * frac + 0.5;
      const dx = wisp.x - this.player.x;
      const dy = wisp.y - this.player.y;
      if (this.wispCooldown <= 0 && dx * dx + dy * dy < 0.42 * 0.42) {
        this.wispCooldown = 2.6;
        this.flashTimer = 0.45;
        this.time += SCORE.wispPenaltySeconds;
        this.score = Math.max(0, this.score - 100);
        // Knocked back the way you came, so one wisp cannot sting twice.
        const push = 0.85 / Math.max(0.2, Math.hypot(dx, dy));
        const backX = this.player.x - dx * push;
        const backY = this.player.y - dy * push;
        if (!this.collides(backX, this.player.y)) this.player.x = backX;
        if (!this.collides(this.player.x, backY)) this.player.y = backY;
        events.push(EVENT_WISP);
      }
    }
  }

  near(tile, distance) {
    if (!tile) return false;
    const dx = tile.x + 0.5 - this.player.x;
    const dy = tile.y + 0.5 - this.player.y;
    return dx * dx + dy * dy < distance * distance;
  }

  collect(events) {
    const maze = this.maze;
    for (const star of maze.stars) {
      if (!star.taken && this.near(star, 0.55)) {
        star.taken = true;
        this.starsTaken += 1;
        this.score += SCORE.star;
        events.push(EVENT_STAR);
      }
    }
    for (const flask of maze.oils) {
      if (!flask.taken && this.near(flask, 0.55)) {
        flask.taken = true;
        this.oil = Math.min(100, this.oil + 38);
        this.score += SCORE.oil;
        events.push(EVENT_OIL);
      }
    }
    if (maze.key && !this.hasKey && this.near(maze.key, 0.6)) {
      this.hasKey = true;
      this.score += SCORE.key;
      events.push(EVENT_KEY);
    }
    if (maze.gate && !maze.gate.open && this.hasKey && this.near(maze.gate, 1.35)) {
      maze.gate.open = true;
      this.score += SCORE.gate;
      events.push(EVENT_GATE);
    }
    if (this.portalCooldown <= 0) {
      for (const portal of maze.portals) {
        const from = this.near(portal.a, 0.45) ? portal.b : this.near(portal.b, 0.45) ? portal.a : null;
        if (from) {
          this.player.x = from.x + 0.5;
          this.player.y = from.y + 0.5;
          this.portalCooldown = 1.2;
          this.score += SCORE.portal;
          this.revealAroundPlayer();
          events.push(EVENT_PORTAL);
          break;
        }
      }
    }
    if (this.near(maze.exit, 0.55)) {
      this.cleared = true;
      const parBonus = Math.max(0, Math.round(this.recipe.par - this.time)) * SCORE.parSecondBonus;
      this.clearBonus = SCORE.levelClear + parBonus;
      this.score += this.clearBonus;
      this.totalScore += this.score;
      const starShare = maze.stars.length ? this.starsTaken / maze.stars.length : 1;
      this.rating = 1 + (this.time <= this.recipe.par ? 1 : 0) + (starShare >= 0.6 ? 1 : 0);
      events.push(EVENT_EXIT);
    }
  }
}

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}
