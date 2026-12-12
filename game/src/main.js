// Lantern Maze entry point: canvas setup and scaling, the fixed-step game
// loop, screen flow (title -> play -> pause / level clear -> next level),
// button and key actions, event sounds and particles, and the ?shot= scenes
// the screenshots are rendered from. No network, no assets, no build step.

import { GardenAudio } from './audio.js';
import { BEST_KEY, FIELD, LEVELS, PALETTE, STEP } from './config.js';
import { Input, pointInRect } from './input.js';
import {
  BUTTONS, Particles, SCREEN_CLEAR, SCREEN_PAUSE, SCREEN_PLAY, SCREEN_TITLE,
  drawScene, levelButton, playerScreen,
} from './render.js';
import { stageShot } from './shots.js';
import { World } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 20261212;

const world = new World(seed);
const audio = new GardenAudio();
const particles = new Particles();
let screen = SCREEN_TITLE;
let best = Number(window.localStorage.getItem(BEST_KEY)) || 0;

function resize() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.width = Math.round(FIELD.width * scale * (window.devicePixelRatio || 1));
  canvas.height = Math.round(FIELD.height * scale * (window.devicePixelRatio || 1));
  canvas.style.width = `${Math.round(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.round(FIELD.height * scale)}px`;
}
window.addEventListener('resize', resize);
resize();

// The clock is the game: never let it run while the tab is hidden.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === SCREEN_PLAY) screen = SCREEN_PAUSE;
});

function toLogical(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
    y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
  };
}
const input = new Input(canvas, toLogical);

function announce(text) {
  status.textContent = text;
}

function startRun(levelIndex) {
  world.totalScore = 0;
  world.startLevel(levelIndex);
  screen = SCREEN_PLAY;
  audio.ensureStarted();
  audio.play('click');
  announce(`Level ${levelIndex + 1}: ${world.recipe.name}. ${world.objective()}.`);
}

function nextLevel() {
  const next = world.levelIndex + 1;
  if (next >= LEVELS.length) {
    if (world.totalScore > best) {
      best = world.totalScore;
      window.localStorage.setItem(BEST_KEY, String(best));
    }
    startRun(0);
    return;
  }
  world.startLevel(next);
  screen = SCREEN_PLAY;
  audio.play('click');
  announce(`Level ${next + 1}: ${world.recipe.name}. ${world.objective()}.`);
}

const EVENT_FX = {
  star: ['#fde047', 'Star collected.'],
  key: ['#fbbf24', 'Brass key found. Unlock the vine gate.'],
  gate: ['#a3e635', 'The vine gate swings open.'],
  oil: ['#fb923c', 'Lantern oil refilled.'],
  portal: ['#c084fc', 'Through the moon portal.'],
  wisp: ['#f472b6', 'A thorn wisp stings you: +5 seconds.'],
  exit: ['#67e8f9', 'Level clear!'],
  hint: ['#ffd166', 'The moon moth shows the way.'],
};

function handleEvents(events) {
  for (const event of events) {
    audio.play(event);
    const fx = EVENT_FX[event];
    if (fx) {
      particles.burst(world.player.x, world.player.y - 0.3, fx[0], event === 'exit' ? 46 : 18);
      announce(fx[1]);
    }
    if (event === 'exit') {
      screen = SCREEN_CLEAR;
      if (world.totalScore > best) {
        best = world.totalScore;
        window.localStorage.setItem(BEST_KEY, String(best));
      }
    }
  }
}

function handleActions() {
  for (const action of input.takeActions()) {
    if (action === 'mute') {
      audio.ensureStarted();
      announce(audio.toggleMute() ? 'Sound off.' : 'Sound on.');
    } else if (action === 'pause' && (screen === SCREEN_PLAY || screen === SCREEN_PAUSE)) {
      screen = screen === SCREEN_PLAY ? SCREEN_PAUSE : SCREEN_PLAY;
    } else if (action === 'hint' && screen === SCREEN_PLAY) {
      const event = world.useHint();
      if (event) handleEvents([event]);
      else announce('No hints left this level.');
    } else if (action === 'restart' && screen !== SCREEN_TITLE) {
      world.startLevel(world.levelIndex);
      screen = SCREEN_PLAY;
      announce('Level restarted.');
    } else if (action === 'confirm' && screen === SCREEN_TITLE) {
      startRun(world.levelIndex);
    } else if ((action === 'confirm' || action === 'next') && screen === SCREEN_CLEAR) {
      nextLevel();
    }
  }
  const click = input.takeClick();
  if (!click) return;
  audio.ensureStarted();
  if (screen === SCREEN_TITLE) {
    if (pointInRect(click, BUTTONS.play)) startRun(world.levelIndex);
    LEVELS.forEach((level, i) => {
      if (pointInRect(click, levelButton(i))) startRun(i);
    });
  } else if (screen === SCREEN_CLEAR && pointInRect(click, BUTTONS.next)) {
    nextLevel();
  } else if (screen === SCREEN_PLAY || screen === SCREEN_PAUSE) {
    if (pointInRect(click, BUTTONS.hint) && screen === SCREEN_PLAY) {
      const event = world.useHint();
      if (event) handleEvents([event]);
    } else if (pointInRect(click, BUTTONS.pause)) {
      screen = screen === SCREEN_PLAY ? SCREEN_PAUSE : SCREEN_PLAY;
    } else if (pointInRect(click, BUTTONS.restart)) {
      world.startLevel(world.levelIndex);
      screen = SCREEN_PLAY;
    }
  }
}

function draw(now) {
  ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
  drawScene(ctx, world, {
    screen,
    now,
    particles,
    best,
    muted: audio.muted,
    palette: PALETTE,
  });
}

// Screenshot mode: stage one deterministic scene, draw it once, stop. The
// frame is a real render of the game's own code, exactly as a player sees it.
const shot = params.get('shot');
if (shot) {
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  canvas.style.width = `${FIELD.width}px`;
  canvas.style.height = `${FIELD.height}px`;
  screen = stageShot(shot, world, particles);
  draw(12.5);
  document.title = `Lantern Maze — ${shot}`;
} else {
  let last = performance.now();
  let accumulator = 0;
  const frame = (nowMs) => {
    const now = nowMs / 1000;
    accumulator += Math.min(0.1, (nowMs - last) / 1000);
    last = nowMs;
    handleActions();
    while (accumulator >= STEP) {
      if (screen === SCREEN_PLAY) {
        handleEvents(world.step(STEP, input.movement(playerScreen(world))));
      }
      particles.update(STEP);
      accumulator -= STEP;
    }
    draw(now);
    window.requestAnimationFrame(frame);
  };
  window.requestAnimationFrame(frame);
}
