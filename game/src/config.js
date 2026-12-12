// Lantern Maze — every tuning number, colour and level recipe in one place.
// The playfield is a fixed 1280x720 logical canvas; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, hudHeight: 62, panelX: 936 };
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 0.31,          // in maze tiles
  speed: 4.35,           // tiles per second
  sprintSpeed: 6.1,      // holding Shift, drains lantern oil faster
  lanternRadius: 4.6,    // tiles of warm light around the keeper
};

export const SCORE = {
  star: 150,
  key: 250,
  gate: 300,
  oil: 60,
  portal: 100,
  levelClear: 1000,
  parSecondBonus: 12,    // points per second under par at the exit
  wispPenaltySeconds: 5, // a thorn wisp touch adds this to the clock
};

export const HINTS_PER_LEVEL = 3;   // moon-moth path hints (H key / button)
export const HINT_SECONDS = 4.5;

// Level recipes: the maze grows, braids more loops, then earns its tools —
// a locked vine gate and its key from level 2, moon portals from level 3,
// patrolling thorn wisps from level 2 up, more of them every level after.
export const LEVELS = [
  { name: 'First Hedge',        cols: 11, rows: 8,  braid: 0.10, stars: 5,  gates: 0, portals: 0, wisps: 0, oil: 2, par: 75 },
  { name: 'The Locked Garden',  cols: 13, rows: 9,  braid: 0.12, stars: 7,  gates: 1, portals: 0, wisps: 1, oil: 2, par: 125 },
  { name: 'Moon Portals',       cols: 15, rows: 10, braid: 0.16, stars: 9,  gates: 1, portals: 1, wisps: 2, oil: 3, par: 155 },
  { name: 'Thorn Hollow',       cols: 17, rows: 11, braid: 0.18, stars: 11, gates: 1, portals: 1, wisps: 3, oil: 3, par: 185 },
  { name: 'The Deep Hedge',     cols: 19, rows: 12, braid: 0.20, stars: 13, gates: 1, portals: 2, wisps: 4, oil: 4, par: 225 },
  { name: 'Keeper of the Moon', cols: 21, rows: 13, braid: 0.22, stars: 15, gates: 1, portals: 2, wisps: 5, oil: 4, par: 265 },
];

export const PALETTE = {
  night: '#0b1026',
  nightDeep: '#070a1a',
  panel: '#131a38',
  panelEdge: '#2b3768',
  hedgeDark: '#14532d',
  hedge: '#1d7a44',
  hedgeLight: '#34b36b',
  hedgeTop: '#5fd68b',
  path: '#2a2f55',
  pathLight: '#363d6e',
  pathEdge: '#1c2145',
  lantern: '#ffd166',
  lanternCore: '#fff3c4',
  keeper: '#ffb703',
  keeperCloak: '#7c3aed',
  exit: '#67e8f9',
  exitCore: '#ecfeff',
  key: '#fbbf24',
  gate: '#a16207',
  star: '#fde047',
  oil: '#fb923c',
  portal: '#c084fc',
  wisp: '#f472b6',
  text: '#f1f5ff',
  muted: '#9aa7d0',
  good: '#4ade80',
  danger: '#fb7185',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const BEST_KEY = 'lantern-maze.best';
