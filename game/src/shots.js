// The screenshot scenes behind ?shot=cover|title|gate|win. Each one plays the
// real rules forward with a pathfinding autopilot — it walks the keeper to
// the key, through the gate and to the exit exactly as a player would — so
// every frame is what a real run looks like, and a seed always frames alike.

import { STEP } from './config.js';
import { findPath, tileIndex } from './maze.js';
import { SCREEN_CLEAR, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Walk toward `target` tile for up to `seconds` of game time. */
function walkTo(world, target, seconds, stopWhen) {
  let elapsed = 0;
  let repath = 0;
  let path = null;
  while (elapsed < seconds && !world.cleared) {
    if (stopWhen && stopWhen(world)) break;
    if (Math.hypot(target.x + 0.5 - world.player.x, target.y + 0.5 - world.player.y) < 0.42) break;
    repath -= STEP;
    if (!path || path.length < 2 || repath <= 0) {
      const from = { x: Math.floor(world.player.x), y: Math.floor(world.player.y) };
      const gate = world.maze.gate;
      // The autopilot walks like a careful player: no portal shortcuts, and
      // never through the locked gate before the key is in hand.
      const blocked = new Set();
      for (const portal of world.maze.portals) {
        blocked.add(tileIndex(world.maze, portal.a.x, portal.a.y));
        blocked.add(tileIndex(world.maze, portal.b.x, portal.b.y));
      }
      if (gate && !gate.open && !world.hasKey) {
        blocked.add(tileIndex(world.maze, gate.x, gate.y));
      }
      path = findPath(world.maze, from, target, blocked);
      repath = 0.3;
      if (!path) break;
    }
    const waypoint = path[Math.min(1, path.length - 1)];
    const dx = waypoint.x + 0.5 - world.player.x;
    const dy = waypoint.y + 0.5 - world.player.y;
    if (Math.hypot(dx, dy) < 0.09 && path.length > 1) path = path.slice(1);
    world.step(STEP, { x: dx, y: dy, sprint: false });
    elapsed += STEP;
  }
  return elapsed;
}

/** Play the current level's objective: key first if the gate is locked. */
function playObjective(world, seconds, stopWhen) {
  let left = seconds;
  const maze = world.maze;
  if (maze.gate && maze.key && !world.hasKey) {
    left -= walkTo(world, maze.key, left, stopWhen);
  }
  if (left > 0) walkTo(world, maze.exit, left, stopWhen);
}

/**
 * Stage `world` into the named scene and return the screen to draw.
 * cover: deep into Moon Portals, map half filled, hint moth showing the way.
 * title: the title screen over a partly explored garden.
 * gate:  key in hand, locked vine gate just ahead.
 * win:   level 1 walked to the exit, level-clear screen up.
 */
export function stageShot(name, world, particles) {
  if (name === 'title') {
    world.startLevel(2);
    playObjective(world, 11);
    return SCREEN_TITLE;
  }
  if (name === 'gate') {
    world.startLevel(1);
    walkTo(world, world.maze.key, 60);
    const gate = world.maze.gate;
    walkTo(world, gate, 60, (w) => Math.hypot(gate.x + 0.5 - w.player.x, gate.y + 0.5 - w.player.y) < 2.35);
    return SCREEN_PLAY;
  }
  if (name === 'win') {
    world.startLevel(0);
    playObjective(world, 120);
    if (particles) {
      particles.burst(world.player.x, world.player.y, '#67e8f9', 42, 3.2);
      particles.burst(world.player.x, world.player.y, '#ffd166', 30, 2.4);
      particles.update(0.22);
    }
    return SCREEN_CLEAR;
  }
  // cover (default): key in hand, map well filled, keeper mid-garden so the
  // lantern ring, corridors and hint trail all read in one frame.
  world.startLevel(2);
  playObjective(world, 70, (w) => w.hasKey && w.exploredPercent() >= 42
    && w.player.x > 8 && w.player.x < w.maze.width - 8
    && w.player.y > 4.5 && w.player.y < w.maze.height - 4.5);
  world.useHint();
  return SCREEN_PLAY;
}
