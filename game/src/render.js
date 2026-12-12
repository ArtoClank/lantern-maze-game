// Canvas rendering: the lantern-lit hedge maze with a following camera, the
// keeper and her swinging lantern, glowing exit, key, vine gate, moon
// portals and thorn wisps; the HUD (clock, steps, stars, score, oil); the
// side panel whose map fills in as you explore; and the title, pause and
// level-complete screens. Everything is drawn in paths — no image files.

import { FIELD, FONT, LEVELS, PALETTE } from './config.js';
import { formatTime } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_CLEAR = 'clear';

export const TILE = 56;
const VIEW = { x: 0, y: FIELD.hudHeight, w: FIELD.panelX, h: FIELD.height - FIELD.hudHeight };

export const BUTTONS = {
  play: { x: 330, y: 468, w: 276, h: 62 },
  next: { x: 452, y: 520, w: 276, h: 60 },
  hint: { x: 962, y: 618, w: 92, h: 44 },
  pause: { x: 1064, y: 618, w: 92, h: 44 },
  restart: { x: 1166, y: 618, w: 92, h: 44 },
};

export function levelButton(index) {
  return { x: 238 + index * 78, y: 556, w: 64, h: 46 };
}

function hash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) >>> 0;
  h = Math.imul(h ^ (h >> 13), 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

export class Particles {
  constructor() {
    this.list = [];
  }

  burst(x, y, colour, count = 16, speed = 2.2) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.85);
      this.list.push({
        x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 0.7,
        life: 0.55 + Math.random() * 0.55, age: 0, colour,
        size: 0.045 + Math.random() * 0.075,
      });
    }
  }

  update(dt) {
    for (const p of this.list) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 1.6 * dt;
    }
    this.list = this.list.filter((p) => p.age < p.life);
  }

  draw(ctx, cam) {
    for (const p of this.list) {
      const alpha = 1 - p.age / p.life;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc((p.x - cam.x) * TILE, VIEW.y + (p.y - cam.y) * TILE, p.size * TILE, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

export function cameraFor(world) {
  const viewTilesX = VIEW.w / TILE;
  const viewTilesY = VIEW.h / TILE;
  const clamp = (value, size, view) => (size <= view
    ? (size - view) / 2
    : Math.min(Math.max(value, 0), size - view));
  return {
    x: clamp(world.player.x - viewTilesX / 2, world.maze.width, viewTilesX),
    y: clamp(world.player.y - viewTilesY / 2, world.maze.height, viewTilesY),
  };
}

export function playerScreen(world) {
  const cam = cameraFor(world);
  return {
    x: (world.player.x - cam.x) * TILE,
    y: VIEW.y + (world.player.y - cam.y) * TILE,
  };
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

function drawBackdrop(ctx, now) {
  const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  grad.addColorStop(0, '#101736');
  grad.addColorStop(0.55, PALETTE.night);
  grad.addColorStop(1, PALETTE.nightDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Moon and fixed stars over the garden wall.
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.arc(1188, 34, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#101736';
  ctx.beginPath();
  ctx.arc(1197, 28, 14, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 70; i += 1) {
    const x = hash(i, 7) * FIELD.width;
    const y = hash(i, 13) * 120;
    ctx.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(now * 0.7 + i));
    ctx.fillStyle = '#e0e7ff';
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function drawFloorTile(ctx, sx, sy, tx, ty) {
  const alt = (tx + ty) % 2 === 0;
  const grad = ctx.createLinearGradient(sx, sy, sx + TILE, sy + TILE);
  grad.addColorStop(0, alt ? '#343b73' : '#3b427c');
  grad.addColorStop(1, alt ? '#2b3163' : '#31386c');
  ctx.fillStyle = grad;
  ctx.fillRect(sx, sy, TILE, TILE);
  ctx.strokeStyle = 'rgba(18,22,52,0.55)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(sx + 2.5, sy + 2.5, TILE - 5, TILE - 5);
  ctx.strokeStyle = 'rgba(165,180,252,0.13)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(sx + 3, sy + TILE - 3);
  ctx.lineTo(sx + 3, sy + 3);
  ctx.lineTo(sx + TILE - 3, sy + 3);
  ctx.stroke();
  // Pebbles and grass tufts, fixed per tile so the garden never shimmers.
  for (let i = 0; i < 3; i += 1) {
    const px = sx + 8 + hash(tx, ty, i) * (TILE - 16);
    const py = sy + 8 + hash(ty, tx, i + 9) * (TILE - 16);
    ctx.fillStyle = i === 0 ? 'rgba(148,163,255,0.35)' : 'rgba(74,222,128,0.28)';
    ctx.beginPath();
    ctx.ellipse(px, py, 3.4, 2.1, hash(tx, ty, i + 3) * 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHedgeTile(ctx, sx, sy, tx, ty, maze) {
  const grad = ctx.createLinearGradient(sx, sy, sx, sy + TILE);
  grad.addColorStop(0, PALETTE.hedge);
  grad.addColorStop(1, PALETTE.hedgeDark);
  ctx.fillStyle = grad;
  ctx.fillRect(sx, sy, TILE, TILE);
  // Leafy crown: many small leaf clusters, brighter where the tile meets a
  // path, with deep shadow pockets between them so the hedge has depth.
  const nearPath = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
    const nx = tx + dx;
    const ny = ty + dy;
    return nx >= 0 && ny >= 0 && nx < maze.width && ny < maze.height
      && maze.tiles[ny * maze.width + nx] === 0;
  });
  for (let i = 0; i < 18; i += 1) {
    const cx = sx + 4 + hash(tx, ty, i + 20) * (TILE - 8);
    const cy = sy + 4 + hash(ty, tx, i + 30) * (TILE - 10);
    const r = 4.5 + hash(tx, ty, i + 40) * 7;
    ctx.fillStyle = i % 3 === 0 ? '#166534' : i % 2 ? PALETTE.hedgeLight : PALETTE.hedge;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * 0.78, hash(tx, ty, i + 50) * 3, 0, Math.PI * 2);
    ctx.fill();
    if (nearPath && i % 2 === 0) {
      ctx.fillStyle = 'rgba(134,239,172,0.75)';
      ctx.beginPath();
      ctx.ellipse(cx - r * 0.3, cy - r * 0.4, r * 0.38, r * 0.26, -0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // A few night flowers in the hedge.
  if (hash(tx, ty, 77) > 0.72) {
    const fx = sx + 12 + hash(tx, ty, 78) * (TILE - 24);
    const fy = sy + 12 + hash(tx, ty, 79) * (TILE - 24);
    ctx.fillStyle = hash(tx, ty, 80) > 0.5 ? '#f9a8d4' : '#fde68a';
    for (let p = 0; p < 5; p += 1) {
      const a = (p / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(fx + Math.cos(a) * 4, fy + Math.sin(a) * 4, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fff7ed';
    ctx.beginPath();
    ctx.arc(fx, fy, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStar(ctx, sx, sy, now, scale = 1) {
  const pulse = 1 + Math.sin(now * 3.4 + sx) * 0.12;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(Math.sin(now * 1.6 + sx * 0.01) * 0.25);
  ctx.scale(scale * pulse, scale * pulse);
  ctx.shadowColor = PALETTE.star;
  ctx.shadowBlur = 16;
  ctx.fillStyle = PALETTE.star;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? 13 : 5.6;
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawKey(ctx, sx, sy, now) {
  const bob = Math.sin(now * 2.6) * 3;
  ctx.save();
  ctx.translate(sx, sy + bob);
  ctx.rotate(-0.6 + Math.sin(now * 1.8) * 0.12);
  ctx.shadowColor = PALETTE.key;
  ctx.shadowBlur = 18;
  ctx.strokeStyle = PALETTE.key;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(-8, 0, 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(20, 0);
  ctx.moveTo(14, 0);
  ctx.lineTo(14, 8);
  ctx.moveTo(20, 0);
  ctx.lineTo(20, 10);
  ctx.stroke();
  ctx.restore();
}

function drawFlask(ctx, sx, sy, now) {
  const bob = Math.sin(now * 2.2 + sx) * 2.5;
  ctx.save();
  ctx.translate(sx, sy + bob);
  ctx.shadowColor = PALETTE.oil;
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#9a3412';
  roundRect(ctx, -5, -16, 10, 7, 2);
  ctx.fill();
  const grad = ctx.createLinearGradient(0, -10, 0, 16);
  grad.addColorStop(0, '#fdba74');
  grad.addColorStop(1, PALETTE.oil);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-4, -9);
  ctx.lineTo(4, -9);
  ctx.quadraticCurveTo(13, 2, 11, 10);
  ctx.quadraticCurveTo(9, 17, 0, 17);
  ctx.quadraticCurveTo(-9, 17, -11, 10);
  ctx.quadraticCurveTo(-13, 2, -4, -9);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(-4, 4, 2.6, 5, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGate(ctx, sx, sy, gate, now) {
  // A woven vine gate with a brass lock; swings open once unlocked.
  ctx.save();
  ctx.translate(sx, sy);
  if (gate.open) ctx.globalAlpha = 0.35;
  ctx.strokeStyle = '#65a30d';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 16, -26);
    ctx.bezierCurveTo(i * 16 + 12, -8, i * 16 - 12, 8, i * 16, 26);
    ctx.stroke();
  }
  ctx.strokeStyle = '#3f6212';
  ctx.lineWidth = 4;
  for (const y of [-16, 0, 16]) {
    ctx.beginPath();
    ctx.moveTo(-26, y);
    ctx.quadraticCurveTo(0, y + 7, 26, y);
    ctx.stroke();
  }
  if (!gate.open) {
    const sway = Math.sin(now * 2) * 1.5;
    ctx.translate(sway, 2);
    ctx.shadowColor = PALETTE.key;
    ctx.shadowBlur = 12;
    ctx.fillStyle = PALETTE.key;
    roundRect(ctx, -11, -4, 22, 19, 4);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -5, 8, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.arc(0, 4, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-1.6, 4, 3.2, 7);
  }
  ctx.restore();
}

function drawPortal(ctx, sx, sy, now, colour) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.shadowColor = colour;
  ctx.shadowBlur = 22;
  for (let ring = 0; ring < 3; ring += 1) {
    ctx.strokeStyle = ring === 1 ? '#e9d5ff' : colour;
    ctx.globalAlpha = 0.9 - ring * 0.22;
    ctx.lineWidth = 4 - ring;
    ctx.beginPath();
    ctx.ellipse(0, 0, 17 - ring * 4.5, 23 - ring * 5, Math.sin(now * 2 + ring) * 0.16, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 6; i += 1) {
    const a = now * 2.6 + (i / 6) * Math.PI * 2;
    ctx.fillStyle = '#f5d0fe';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 15, Math.sin(a) * 20, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawExit(ctx, sx, sy, now) {
  const pulse = 1 + Math.sin(now * 2.8) * 0.07;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(pulse, pulse);
  // Stone arch with a swirling moonlit doorway and a hanging EXIT sign.
  ctx.shadowColor = PALETTE.exit;
  ctx.shadowBlur = 30;
  const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
  grad.addColorStop(0, PALETTE.exitCore);
  grad.addColorStop(0.55, PALETTE.exit);
  grad.addColorStop(1, 'rgba(8,145,178,0.15)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 2, 19, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#a5f3fc';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 2, 19, 26, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(236,254,255,0.85)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 2, 10, now * 2.2, now * 2.2 + 4.2);
  ctx.stroke();
  ctx.fillStyle = '#164e63';
  roundRect(ctx, -24, -40, 48, 17, 5);
  ctx.fill();
  ctx.strokeStyle = PALETTE.exit;
  ctx.lineWidth = 1.6;
  roundRect(ctx, -24, -40, 48, 17, 5);
  ctx.stroke();
  ctx.fillStyle = '#ecfeff';
  ctx.font = `800 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', 0, -31);
  ctx.restore();
}

function drawWisp(ctx, sx, sy, now, seed) {
  const flicker = 1 + Math.sin(now * 11 + seed * 7) * 0.12;
  ctx.save();
  ctx.translate(sx, sy + Math.sin(now * 3.1 + seed) * 3);
  ctx.scale(flicker, flicker);
  ctx.shadowColor = PALETTE.wisp;
  ctx.shadowBlur = 20;
  const grad = ctx.createRadialGradient(0, 2, 2, 0, 0, 19);
  grad.addColorStop(0, '#fdf2f8');
  grad.addColorStop(0.45, PALETTE.wisp);
  grad.addColorStop(1, 'rgba(190,24,93,0.1)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -21);
  ctx.quadraticCurveTo(14, -4, 11, 8);
  ctx.quadraticCurveTo(8, 19, 0, 19);
  ctx.quadraticCurveTo(-8, 19, -11, 8);
  ctx.quadraticCurveTo(-14, -4, 0, -21);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#500724';
  ctx.beginPath();
  ctx.arc(-4.5, 1, 2.5, 0, Math.PI * 2);
  ctx.arc(4.5, 1, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#500724';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 9, 4, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  ctx.restore();
}

function drawKeeper(ctx, sx, sy, world, now) {
  const player = world.player;
  const bob = player.moving ? Math.abs(Math.sin(player.walkPhase)) * 3.4 : Math.sin(now * 2.2) * 1.1;
  const swing = player.moving ? Math.sin(player.walkPhase) * 0.32 : Math.sin(now * 1.7) * 0.1;
  ctx.save();
  ctx.translate(sx, sy);
  // Shadow.
  ctx.fillStyle = 'rgba(2,6,23,0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 19, 15, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(0, -bob);
  ctx.scale(player.facing, 1);
  // Cloak.
  const cloak = ctx.createLinearGradient(0, -16, 0, 20);
  cloak.addColorStop(0, '#8b5cf6');
  cloak.addColorStop(1, PALETTE.keeperCloak);
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.quadraticCurveTo(15, -6, 13, 18);
  ctx.quadraticCurveTo(6, 13, 0, 18);
  ctx.quadraticCurveTo(-6, 13, -13, 18);
  ctx.quadraticCurveTo(-15, -6, 0, -17);
  ctx.fill();
  ctx.fillStyle = PALETTE.lantern;
  ctx.fillRect(-9, 4, 18, 3.4);
  // Hood and face.
  ctx.fillStyle = '#6d28d9';
  ctx.beginPath();
  ctx.arc(0, -13, 11.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(2.5, -12, 7.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#451a03';
  ctx.beginPath();
  ctx.arc(5.4, -13, 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(4.6, -8.6, 3, 0.15, Math.PI * 0.75);
  ctx.stroke();
  // Arm out to the lantern, swinging as she walks.
  const handX = 17 + Math.sin(swing) * 5;
  const handY = 1 + Math.cos(swing) * 3;
  ctx.strokeStyle = '#6d28d9';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(7, -2);
  ctx.quadraticCurveTo(14, 0, handX, handY);
  ctx.stroke();
  const lanternX = handX + Math.sin(swing) * 6;
  const lanternY = handY + 13;
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.lineTo(lanternX, lanternY - 8);
  ctx.stroke();
  ctx.shadowColor = PALETTE.lantern;
  ctx.shadowBlur = 26;
  ctx.fillStyle = PALETTE.lanternCore;
  roundRect(ctx, lanternX - 6.5, lanternY - 8, 13, 16, 3);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 2.2;
  roundRect(ctx, lanternX - 6.5, lanternY - 8, 13, 16, 3);
  ctx.stroke();
  ctx.fillStyle = PALETTE.lantern;
  ctx.beginPath();
  ctx.ellipse(lanternX, lanternY, 3.6, 5.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMaze(ctx, world, now, particles) {
  const maze = world.maze;
  const cam = cameraFor(world);
  const x0 = Math.max(0, Math.floor(cam.x));
  const y0 = Math.max(0, Math.floor(cam.y));
  const x1 = Math.min(maze.width - 1, Math.ceil(cam.x + VIEW.w / TILE));
  const y1 = Math.min(maze.height - 1, Math.ceil(cam.y + VIEW.h / TILE));
  const toScreen = (tx, ty) => ({
    x: (tx - cam.x) * TILE,
    y: VIEW.y + (ty - cam.y) * TILE,
  });

  ctx.save();
  ctx.beginPath();
  ctx.rect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  ctx.clip();
  ctx.fillStyle = '#0d3b21';
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  for (let ty = y0; ty <= y1; ty += 1) {
    for (let tx = x0; tx <= x1; tx += 1) {
      const s = toScreen(tx, ty);
      if (maze.tiles[ty * maze.width + tx] === 0) drawFloorTile(ctx, s.x, s.y, tx, ty);
      else drawHedgeTile(ctx, s.x, s.y, tx, ty, maze);
    }
  }

  // Start lantern post.
  const startS = toScreen(maze.start.x + 0.5, maze.start.y + 0.5);
  ctx.fillStyle = 'rgba(255,209,102,0.16)';
  ctx.beginPath();
  ctx.arc(startS.x, startS.y, 30, 0, Math.PI * 2);
  ctx.fill();

  if (world.hintPath) {
    ctx.fillStyle = PALETTE.lantern;
    world.hintPath.forEach((tile, i) => {
      if (i % 2 === 1) return;
      const s = toScreen(tile.x + 0.5, tile.y + 0.5);
      ctx.globalAlpha = 0.55 + 0.4 * Math.sin(now * 6 - i * 0.55);
      ctx.beginPath();
      ctx.arc(s.x, s.y, 5.2, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  for (const portal of maze.portals) {
    for (const end of [portal.a, portal.b]) {
      const s = toScreen(end.x + 0.5, end.y + 0.5);
      drawPortal(ctx, s.x, s.y, now, PALETTE.portal);
    }
  }
  for (const star of maze.stars) {
    if (star.taken) continue;
    const s = toScreen(star.x + 0.5, star.y + 0.5);
    drawStar(ctx, s.x, s.y + Math.sin(now * 2.4 + star.x) * 2.5, now);
  }
  for (const flask of maze.oils) {
    if (flask.taken) continue;
    const s = toScreen(flask.x + 0.5, flask.y + 0.5);
    drawFlask(ctx, s.x, s.y, now);
  }
  if (maze.key && !world.hasKey) {
    const s = toScreen(maze.key.x + 0.5, maze.key.y + 0.5);
    ctx.fillStyle = 'rgba(251,191,36,0.18)';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 30 + Math.sin(now * 3) * 4, 0, Math.PI * 2);
    ctx.fill();
    drawKey(ctx, s.x, s.y, now);
  }
  if (maze.gate) {
    const s = toScreen(maze.gate.x + 0.5, maze.gate.y + 0.5);
    drawGate(ctx, s.x, s.y, maze.gate, now);
  }
  const exitS = toScreen(maze.exit.x + 0.5, maze.exit.y + 0.5);
  drawExit(ctx, exitS.x, exitS.y, now);

  // Lantern darkness: warm light near the keeper, deep night at the edges,
  // but the hedge shapes stay readable so the maze reads at a glance.
  const playerS = playerScreen(world);
  const radius = world.lanternRadius() * TILE;
  const dark = ctx.createRadialGradient(playerS.x, playerS.y, radius * 0.35, playerS.x, playerS.y, radius * 1.75);
  dark.addColorStop(0, 'rgba(255,190,80,0.10)');
  dark.addColorStop(0.45, 'rgba(10,12,38,0.05)');
  dark.addColorStop(0.78, 'rgba(6,8,30,0.40)');
  dark.addColorStop(1, 'rgba(4,6,24,0.66)');
  ctx.fillStyle = dark;
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);

  // Fireflies drifting in the lit ring.
  for (let i = 0; i < 26; i += 1) {
    const a = hash(i, 91) * Math.PI * 2 + now * (0.05 + hash(i, 92) * 0.08);
    const r = radius * (0.35 + hash(i, 93) * 0.95);
    const fx = playerS.x + Math.cos(a) * r;
    const fy = playerS.y + Math.sin(a) * r * 0.72 + Math.sin(now * 1.7 + i) * 6;
    ctx.globalAlpha = 0.25 + 0.65 * Math.abs(Math.sin(now * 1.9 + i * 1.7));
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The exit beacon shines through the dark; off-screen it becomes an arrow.
  if (exitS.x > -40 && exitS.x < VIEW.w + 40 && exitS.y > VIEW.y - 40 && exitS.y < FIELD.height + 40) {
    drawExit(ctx, exitS.x, exitS.y, now);
  } else {
    const angle = Math.atan2(exitS.y - playerS.y, exitS.x - playerS.x);
    const ax = Math.min(Math.max(playerS.x + Math.cos(angle) * 250, 46), VIEW.w - 46);
    const ay = Math.min(Math.max(playerS.y + Math.sin(angle) * 215, VIEW.y + 46), FIELD.height - 46);
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(angle);
    ctx.shadowColor = PALETTE.exit;
    ctx.shadowBlur = 16;
    ctx.fillStyle = PALETTE.exit;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, -13);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-12, 13);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ecfeff';
    ctx.font = `800 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', ax, ay + 34);
  }

  maze.wisps.forEach((wisp, i) => {
    const s = toScreen(wisp.x, wisp.y);
    drawWisp(ctx, s.x, s.y, now, i + 1);
  });
  particles.draw(ctx, cam);
  drawKeeper(ctx, playerS.x, playerS.y, world, now);

  if (world.flashTimer > 0) {
    ctx.fillStyle = `rgba(244,114,182,${world.flashTimer * 0.5})`;
    ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  }
  ctx.restore();
}

function hudStat(ctx, x, label, value, colour) {
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText(label, x, 22);
  ctx.fillStyle = colour;
  ctx.font = `800 27px ${FONT}`;
  ctx.fillText(value, x, 50);
}

function drawHud(ctx, world, ui) {
  ctx.fillStyle = 'rgba(10,14,36,0.92)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.hudHeight);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, FIELD.hudHeight - 2, FIELD.width, 2);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.lantern;
  ctx.font = `900 25px ${FONT}`;
  ctx.fillText('LANTERN MAZE', 18, 30);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 14px ${FONT}`;
  ctx.fillText(`Level ${world.levelIndex + 1} · ${world.recipe.name}`, 19, 52);

  hudStat(ctx, 292, 'TIME', formatTime(world.time), PALETTE.text);
  hudStat(ctx, 408, 'STEPS', String(world.steps), PALETTE.text);
  hudStat(ctx, 524, 'STARS', `${world.starsTaken}/${world.maze.stars.length}`, PALETTE.star);
  hudStat(ctx, 650, 'SCORE', String(world.score + (world.cleared ? 0 : 0)), PALETTE.good);

  // Lantern oil bar.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText('LANTERN OIL', 782, 22);
  ctx.fillStyle = '#1e293b';
  roundRect(ctx, 782, 30, 128, 15, 7);
  ctx.fill();
  const oilGrad = ctx.createLinearGradient(782, 0, 910, 0);
  oilGrad.addColorStop(0, PALETTE.oil);
  oilGrad.addColorStop(1, PALETTE.lantern);
  ctx.fillStyle = world.oil < 22 ? PALETTE.danger : oilGrad;
  if (world.oil > 1) {
    roundRect(ctx, 782, 30, Math.max(12, 128 * (world.oil / 100)), 15, 7);
    ctx.fill();
  }
  if (world.maze.key) {
    ctx.globalAlpha = world.hasKey ? 1 : 0.28;
    drawKey(ctx, 946, 32, ui.now);
    ctx.globalAlpha = 1;
    ctx.fillStyle = world.hasKey ? PALETTE.key : PALETTE.muted;
    ctx.font = `800 13px ${FONT}`;
    ctx.fillText(world.hasKey ? 'KEY HELD' : 'KEY LOST', 972, 52);
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 14px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(ui.muted ? 'M · sound off' : 'M · sound on', 1118, 38);
}

function drawButton(ctx, rect, label, primary = false) {
  const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
  if (primary) {
    grad.addColorStop(0, '#f59e0b');
    grad.addColorStop(1, '#d97706');
  } else {
    grad.addColorStop(0, '#26315f');
    grad.addColorStop(1, '#1a2247');
  }
  ctx.fillStyle = grad;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();
  ctx.strokeStyle = primary ? '#fde68a' : PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.stroke();
  ctx.fillStyle = primary ? '#451a03' : PALETTE.text;
  ctx.font = `800 ${rect.h > 50 ? 24 : 16}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

function drawMinimap(ctx, world, now) {
  const maze = world.maze;
  const box = { x: 962, y: 108, w: 292, h: 252 };
  ctx.fillStyle = '#0a0f2a';
  roundRect(ctx, box.x, box.y, box.w, box.h, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, box.x, box.y, box.w, box.h, 12);
  ctx.stroke();
  const cell = Math.min((box.w - 16) / maze.width, (box.h - 16) / maze.height);
  const ox = box.x + (box.w - cell * maze.width) / 2;
  const oy = box.y + (box.h - cell * maze.height) / 2;
  for (let ty = 0; ty < maze.height; ty += 1) {
    for (let tx = 0; tx < maze.width; tx += 1) {
      const idx = ty * maze.width + tx;
      if (!world.explored.has(idx)) continue;
      ctx.fillStyle = maze.tiles[idx] === 0 ? '#8b93c9' : '#1d7a44';
      ctx.fillRect(ox + tx * cell, oy + ty * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  const dot = (tile, colour, r) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(ox + (tile.x + 0.5) * cell, oy + (tile.y + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  // The way out is always marked; the key appears once its corner is explored.
  ctx.save();
  ctx.translate(ox + (maze.exit.x + 0.5) * cell, oy + (maze.exit.y + 0.5) * cell);
  ctx.rotate(Math.PI / 4);
  ctx.shadowColor = PALETTE.exit;
  ctx.shadowBlur = 10;
  ctx.fillStyle = PALETTE.exit;
  ctx.fillRect(-6, -6, 12, 12);
  ctx.restore();
  if (maze.key && !world.hasKey && world.explored.has(maze.key.y * maze.width + maze.key.x)) {
    dot(maze.key, PALETTE.key, 5);
  }
  if (maze.gate && !maze.gate.open) dot(maze.gate, '#d97706', 5);
  for (const star of maze.stars) {
    if (!star.taken && world.explored.has(star.y * maze.width + star.x)) dot(star, PALETTE.star, 3);
  }
  const pulse = 6 + Math.sin(now * 4.5) * 1.6;
  ctx.strokeStyle = PALETTE.lantern;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(ox + world.player.x * cell, oy + world.player.y * cell, pulse, 0, Math.PI * 2);
  ctx.stroke();
  dot({ x: world.player.x - 0.5, y: world.player.y - 0.5 }, PALETTE.lanternCore, 4.4);
}

function drawPanel(ctx, world, ui) {
  ctx.fillStyle = 'rgba(13,18,44,0.96)';
  ctx.fillRect(FIELD.panelX, FIELD.hudHeight, FIELD.width - FIELD.panelX, FIELD.height - FIELD.hudHeight);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(FIELD.panelX, FIELD.hudHeight, 2, FIELD.height - FIELD.hudHeight);

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `900 21px ${FONT}`;
  ctx.fillText('GARDEN MAP', 962, 94);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 14px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(`${world.exploredPercent()}% explored`, 1254, 94);
  drawMinimap(ctx, world, ui.now);

  // Explored bar: the map visibly fills as the run goes on.
  ctx.fillStyle = '#1e293b';
  roundRect(ctx, 962, 372, 292, 12, 6);
  ctx.fill();
  ctx.fillStyle = PALETTE.good;
  if (world.exploredPercent() > 2) {
    roundRect(ctx, 962, 372, 292 * (world.exploredPercent() / 100), 12, 6);
    ctx.fill();
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.lantern;
  ctx.font = `900 16px ${FONT}`;
  ctx.fillText('OBJECTIVE', 962, 418);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 21px ${FONT}`;
  ctx.fillText(world.objective(), 962, 446);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 14.5px ${FONT}`;
  ctx.fillText(`Par ${formatTime(world.recipe.par)} · hints left ${world.hintsLeft}`, 962, 470);

  // Legend.
  const legend = [
    [PALETTE.exit, 'Exit — always marked'],
    [PALETTE.key, 'Brass key opens the vine gate'],
    [PALETTE.star, 'Star +150'],
    [PALETTE.wisp, 'Thorn wisp: +5s if it touches you'],
  ];
  legend.forEach(([colour, label], i) => {
    const y = 502 + i * 27;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(972, y - 5, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c7cff5';
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText(label, 990, y);
  });

  drawButton(ctx, BUTTONS.hint, `Hint (H)`);
  drawButton(ctx, BUTTONS.pause, 'Pause');
  drawButton(ctx, BUTTONS.restart, 'Restart');
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 13.5px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('WASD / arrows / hold mouse · Shift sprints', 1108, 690);
  ctx.fillText('P pause · R restart · M mute', 1108, 710);
}

function drawTitle(ctx, world, ui) {
  ctx.fillStyle = 'rgba(5,7,24,0.55)';
  ctx.fillRect(0, FIELD.hudHeight, FIELD.panelX, FIELD.height - FIELD.hudHeight);
  const panel = { x: 128, y: 108, w: 680, h: 522 };
  ctx.fillStyle = 'rgba(13,18,44,0.94)';
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 22);
  ctx.fill();
  ctx.strokeStyle = PALETTE.lantern;
  ctx.lineWidth = 2.5;
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 22);
  ctx.stroke();

  ctx.textAlign = 'center';
  drawStar(ctx, 468, 158, ui.now, 1.15);
  ctx.fillStyle = PALETTE.lantern;
  ctx.font = `900 64px ${FONT}`;
  ctx.shadowColor = 'rgba(255,209,102,0.55)';
  ctx.shadowBlur = 24;
  ctx.fillText('LANTERN MAZE', 468, 232);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#c7cff5';
  ctx.font = `600 20px ${FONT}`;
  ctx.fillText('Guide the keeper through the moonlit hedge.', 468, 268);
  ctx.fillText('Find the brass key, open the vine gate,', 468, 296);
  ctx.fillText('and reach the glowing exit — against the clock.', 468, 324);

  const features = [
    '6 growing mazes · keys, gates & moon portals',
    'Map fills as you explore · thorn wisps patrol',
    'Timed & step-counted · stars, oil, hints, score',
  ];
  ctx.font = `700 17px ${FONT}`;
  features.forEach((line, i) => {
    ctx.fillStyle = i === 1 ? PALETTE.exit : PALETTE.good;
    ctx.fillText(line, 468, 364 + i * 29);
  });

  drawButton(ctx, BUTTONS.play, '▶  PLAY', true);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 14px ${FONT}`;
  ctx.fillText('or start at a level:', 468, 548);
  LEVELS.forEach((level, i) => {
    const rect = levelButton(i);
    drawButton(ctx, rect, String(i + 1), i === world.levelIndex);
  });
  ctx.fillStyle = '#c7cff5';
  ctx.font = `600 15px ${FONT}`;
  ctx.fillText('WASD / arrows / hold mouse to walk · Shift sprints · H hint', 468, 622);
  if (ui.best > 0) {
    ctx.fillStyle = PALETTE.star;
    ctx.font = `800 16px ${FONT}`;
    ctx.fillText(`Best total score: ${ui.best}`, 468, 646);
  }
}

function drawClear(ctx, world, ui) {
  ctx.fillStyle = 'rgba(5,7,24,0.58)';
  ctx.fillRect(0, FIELD.hudHeight, FIELD.panelX, FIELD.height - FIELD.hudHeight);
  const panel = { x: 238, y: 128, w: 560, h: 472 };
  ctx.fillStyle = 'rgba(13,18,44,0.95)';
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 22);
  ctx.fill();
  ctx.strokeStyle = PALETTE.exit;
  ctx.lineWidth = 2.5;
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 22);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.exit;
  ctx.font = `900 46px ${FONT}`;
  ctx.shadowColor = 'rgba(103,232,249,0.6)';
  ctx.shadowBlur = 22;
  ctx.fillText('LEVEL CLEAR!', 518, 196);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#c7cff5';
  ctx.font = `700 19px ${FONT}`;
  ctx.fillText(`Level ${world.levelIndex + 1} · ${world.recipe.name}`, 518, 228);

  for (let i = 0; i < 3; i += 1) {
    ctx.globalAlpha = i < world.rating ? 1 : 0.22;
    drawStar(ctx, 438 + i * 80, 282, ui.now + i, 2.1);
  }
  ctx.globalAlpha = 1;

  const rows = [
    ['Time', `${formatTime(world.time)}  (par ${formatTime(world.recipe.par)})`],
    ['Steps', String(world.steps)],
    ['Stars', `${world.starsTaken} / ${world.maze.stars.length}`],
    ['Map explored', `${world.exploredPercent()}%`],
    ['Clear bonus', `+${world.clearBonus}`],
    ['Level score', String(world.score)],
    ['Total score', String(world.totalScore)],
  ];
  rows.forEach(([label, value], i) => {
    const y = 340 + i * 27;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText(label, 338, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 18px ${FONT}`;
    ctx.fillText(value, 698, y);
  });

  const last = world.levelIndex >= LEVELS.length - 1;
  drawButton(ctx, BUTTONS.next, last ? '↻  PLAY AGAIN' : 'NEXT LEVEL  ▶', true);
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(5,7,24,0.62)';
  ctx.fillRect(0, FIELD.hudHeight, FIELD.panelX, FIELD.height - FIELD.hudHeight);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `900 52px ${FONT}`;
  ctx.fillText('PAUSED', FIELD.panelX / 2, 350);
  ctx.fillStyle = '#c7cff5';
  ctx.font = `700 19px ${FONT}`;
  ctx.fillText('Press P or click Pause to keep walking', FIELD.panelX / 2, 392);
}

/** Draw one whole frame: backdrop, maze, HUD, map panel and any screen. */
export function drawScene(ctx, world, ui) {
  drawBackdrop(ctx, ui.now);
  drawMaze(ctx, world, ui.now, ui.particles);
  drawPanel(ctx, world, ui);
  drawHud(ctx, world, ui);
  if (ui.screen === SCREEN_TITLE) drawTitle(ctx, world, ui);
  else if (ui.screen === SCREEN_CLEAR) drawClear(ctx, world, ui);
  else if (ui.screen === SCREEN_PAUSE) drawPause(ctx);
}
