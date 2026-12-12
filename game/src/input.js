// Keyboard and mouse, unified: WASD / arrows walk, Shift sprints, and
// holding the mouse in the maze walks the keeper toward the pointer
// (click-to-move), so the game is fully playable either way. One-shot keys
// (pause, hint, restart, mute, confirm) are queued for the main loop.

const KEY_DIRS = {
  ArrowUp: { x: 0, y: -1 }, KeyW: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 }, KeyS: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 }, KeyA: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 }, KeyD: { x: 1, y: 0 },
};

const KEY_ACTIONS = {
  KeyP: 'pause', Escape: 'pause',
  KeyH: 'hint',
  KeyR: 'restart',
  KeyM: 'mute',
  Enter: 'confirm', Space: 'confirm',
  KeyN: 'next',
};

export class Input {
  constructor(canvas, toLogical) {
    this.canvas = canvas;
    this.toLogical = toLogical;
    this.held = new Set();
    this.actions = [];
    this.pointer = null;       // logical canvas coords while held down
    this.pointerClicked = null; // one-frame click for buttons
    this.sprint = false;

    window.addEventListener('keydown', (event) => {
      if (KEY_DIRS[event.code] || event.code === 'Space') event.preventDefault();
      if (event.repeat) return;
      this.held.add(event.code);
      if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') this.sprint = true;
      const action = KEY_ACTIONS[event.code];
      if (action) this.actions.push(action);
    });
    window.addEventListener('keyup', (event) => {
      this.held.delete(event.code);
      if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') this.sprint = false;
    });
    canvas.addEventListener('pointerdown', (event) => {
      const point = this.toLogical(event);
      this.pointer = point;
      this.pointerClicked = point;
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', (event) => {
      if (this.pointer) this.pointer = this.toLogical(event);
    });
    const release = () => { this.pointer = null; };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    // Losing focus must never leave a key or the pointer stuck down.
    window.addEventListener('blur', () => {
      this.held.clear();
      this.sprint = false;
      this.pointer = null;
    });
  }

  /** Movement vector for this frame; pointer steering wins over keys. */
  movement(playerScreen) {
    if (this.pointer && playerScreen) {
      const dx = this.pointer.x - playerScreen.x;
      const dy = this.pointer.y - playerScreen.y;
      if (Math.hypot(dx, dy) > 14) {
        return { x: dx, y: dy, sprint: this.sprint };
      }
      return { x: 0, y: 0, sprint: false };
    }
    let x = 0;
    let y = 0;
    for (const code of this.held) {
      const dir = KEY_DIRS[code];
      if (dir) {
        x += dir.x;
        y += dir.y;
      }
    }
    return { x, y, sprint: this.sprint };
  }

  takeActions() {
    const actions = this.actions;
    this.actions = [];
    return actions;
  }

  takeClick() {
    const click = this.pointerClicked;
    this.pointerClicked = null;
    return click;
  }
}

export function pointInRect(point, rect) {
  return point && point.x >= rect.x && point.x <= rect.x + rect.w
    && point.y >= rect.y && point.y <= rect.y + rect.h;
}
