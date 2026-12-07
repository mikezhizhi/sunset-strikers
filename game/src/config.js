// Sunset Strikers — shared tuning: pitch, teams, physics and match rules.
// Every number here is picked for a fast, readable 5-a-side arcade match.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// The pitch sits inside the stands; the crowd bands run along the top/bottom.
export const PITCH = { x: 64, y: 76, w: 1152, h: 568 };
export const GOAL_MOUTH = 150; // height of the goal opening, in px
export const GOAL_DEPTH = 30;

export const MATCH_SECONDS = 120; // 2:00 on the clock
export const WIN_GOALS = 3; // first to 3 ends the match early
export const GOAL_FREEZE_MS = 2400; // celebration before the next kick-off

export const BALL_R = 9;
export const PLAYER_R = 15;

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Sunset Strikers',
    short: 'SUN',
    shirt: '#ff7a1a',
    shirtDark: '#d95d00',
    shorts: '#fff3e0',
    sock: '#ff7a1a',
    skin: ['#f2c89b', '#c98d5f', '#8a5a33', '#f7d7b0'],
  },
  away: {
    key: 'away',
    name: 'Azure Waves',
    short: 'AZU',
    shirt: '#1e6fff',
    shirtDark: '#0d47c2',
    shorts: '#eaf2ff',
    sock: '#1e6fff',
    skin: ['#f2c89b', '#c98d5f', '#8a5a33', '#f7d7b0'],
  },
};

// Formation slots as fractions of the pitch (x from own goal, y across).
// Each side has a keeper plus two defenders and two forwards.
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.28, y: 0.28 },
  { role: 'DF', x: 0.28, y: 0.72 },
  { role: 'FW', x: 0.58, y: 0.32 },
  { role: 'FW', x: 0.58, y: 0.68 },
];

export const PHYSICS = {
  playerAccel: 1500, // px/s^2
  playerMaxSpeed: 235,
  sprintMultiplier: 1.45,
  playerDrag: 4.2, // exponential damping per second
  ballDrag: 0.55,
  ballStopSpeed: 6,
  kickPower: 620, // shot speed px/s
  passPower: 430,
  dribblePush: 170,
  maxShotSpeed: 900,
};

export const STAMINA = {
  max: 100,
  sprintDrain: 34, // per second while sprinting
  regen: 16, // per second while not sprinting
  tiredBelow: 25, // under this, top speed sags
};

// Keys: move with WASD or arrows, shoot with Space or J, pass with K or X,
// sprint with Shift, pause with P, confirm with Enter, restart with R.
export const KEYS = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  shoot: ['Space', 'KeyJ'],
  pass: ['KeyK', 'KeyX'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  pause: ['KeyP'],
  confirm: ['Enter', 'Space'],
  restart: ['KeyR'],
  mute: ['KeyM'],
};

export const BEST_KEY = 'sunset-strikers-best';
