// Sunset Strikers: every number the game agrees on.
// One job: hold the pitch, the teams, the clock and the tunables in one
// place, so the loop, the physics, the AI and the renderer all read the
// same values.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// The pitch: a 1088 by 532 rectangle, centred on the canvas with a 96
// pixel margin all round.
export const PITCH = { x: 96, y: 96, w: 1088, h: 528 };

// The middle of the pitch: the kickoff spot, the centre circle, and the
// middle of both goals.
export const CENTER = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };

// The goals: a 150 pixel mouth, with 26 pixels of net behind the line.
export const GOAL_MOUTH = 150;
export const GOAL_DEPTH = 26;

// The ball: 9 pixels across its radius, a little drag every frame, and a
// speed below which a rolling ball is called dead.
export const BALL_RADIUS = 9;
export const BALL_FRICTION = 0.985;
export const BALL_STOP = 12;

// A loose ball is trapped inside 34 pixels; a pass leaves the foot at 520.
export const KICK_RANGE = 34;
export const PASS_SPEED = 520;

// The players: a 15 pixel radius, 205 a second on a run, 285 on a sprint.
export const PLAYER_RADIUS = 15;
export const PLAYER_BASE_SPEED = 205;
export const PLAYER_SPRINT_SPEED = 285;

// The shots: a tap is 560, a full power bar is 980.
export const SHOT_MIN_SPEED = 560;
export const SHOT_MAX_SPEED = 980;

// The match: 90 minutes over two 45 minute halves, one game minute a
// real second.
export const FULL_MINUTES = 90;
export const HALF_MINUTES = 45;
export const MATCH_SECONDS_PER_MINUTE = 1;

// The teams: the Ember Foxes attack to the right, the Harbor Sharks to
// the left.
export const TEAMS = {
  home: {
    key: 'home', name: 'Ember Foxes', short: 'FOX',
    shirt: '#e8542f', trim: '#ffd166', shorts: '#7a1f0d', attacks: 1,
  },
  away: {
    key: 'away', name: 'Harbor Sharks', short: 'SHK',
    shirt: '#1f7a8c', trim: '#a8e6e1', shorts: '#0d3b46', attacks: -1,
  },
};

// The shapes, picked with keys 1 to 3 on the title screen. Each spot is a
// fraction measured from the team's own goal toward the goal it attacks.
export const FORMATION_KEYS = ['balanced', 'attacking', 'defensive'];

export const FORMATIONS = {
  balanced: {
    label: 'Balanced 1-2-2',
    spots: [[0.05, 0.5], [0.28, 0.28], [0.28, 0.72], [0.62, 0.3], [0.62, 0.7]],
  },
  attacking: {
    label: 'Attacking 1-1-3',
    spots: [[0.05, 0.5], [0.3, 0.5], [0.6, 0.2], [0.68, 0.5], [0.6, 0.8]],
  },
  defensive: {
    label: 'Defensive 1-3-1',
    spots: [[0.05, 0.5], [0.24, 0.2], [0.24, 0.5], [0.24, 0.8], [0.58, 0.5]],
  },
};

// Keep a value inside its bounds.
export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// The clock on the scoreboard: whole minutes, then whole seconds.
export function formatClock(clock) {
  const minutes = Math.floor(clock);
  const seconds = Math.floor((clock - minutes) * 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

// A small seeded generator, so the crowd is the same every load.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
