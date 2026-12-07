// Sunset Strikers: loop and match flow.
// One job: read input, drive the phases, and hand the renderer a match.

import {
  CANVAS_H,
  CANVAS_W,
  CENTER,
  FORMATION_KEYS,
  FORMATIONS,
  FULL_MINUTES,
  HALF_MINUTES,
  MATCH_SECONDS_PER_MINUTE,
  PITCH,
  PLAYER_BASE_SPEED,
  PLAYER_SPRINT_SPEED,
  SHOT_MAX_SPEED,
  SHOT_MIN_SPEED,
  TEAMS,
  clamp,
} from './config.js';
import { createInput } from './input.js';
import {
  burstConfetti,
  createMatch,
  giveBall,
  kickBall,
  lineUp,
  nearestPlayer,
  passTo,
  scatterConfetti,
  spotFor,
  stepPlayers,
  updateBall,
  updateParticles,
} from './physics.js';
import { bestPassTarget, updateAI } from './ai.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';

const canvas = document.getElementById('game');
const input = createInput(canvas);
const audio = createAudio();
const match = createMatch('balanced');
const renderer = createRenderer(canvas, seedFromUrl());

let last = performance.now();
let nowSec = 0;
let peakPower = 0;
let staged = false;

canvas.addEventListener('mousemove', () => {
  match.mouseSeen = true;
});

// Formation keys and the play-again key: input.js only tracks movement,
// pass, shoot and pause, so these live on their own listener.
window.addEventListener('keydown', (event) => {
  if (match.phase === 'title' && ['1', '2', '3'].includes(event.key)) {
    const key = FORMATION_KEYS[Number(event.key) - 1];
    if (key && key !== match.formation) {
      match.formation = key;
      lineUp(match, 'home');
      audio.click();
    }
  }
  if (match.phase === 'fulltime' && (event.key === 'r' || event.key === 'R')) {
    startMatch();
  }
});

applyShotParam();

// The debug handle the automated probe and the screenshot states use.
window.__soccer = {
  phase: () => match.phase,
  score: () => ({ home: match.score.home, away: match.score.away }),
  clock: () => match.clock,
  match: () => match,
  forceFullTime: () => {
    match.clock = FULL_MINUTES;
    match.half = 2;
    match.phase = 'fulltime';
    audio.whistle('full');
  },
};

function seedFromUrl() {
  const seed = Number(new URLSearchParams(location.search).get('seed'));
  return Number.isFinite(seed) ? seed : 7;
}

// A fresh match: reset everything, home kicks off, three-second countdown.
function startMatch() {
  match.score.home = 0;
  match.score.away = 0;
  match.stats.homeShots = 0;
  match.stats.awayShots = 0;
  match.stats.homePasses = 0;
  match.stats.awayPasses = 0;
  match.clock = 0;
  match.half = 1;
  match.goalScorer = null;
  match.particles = [];
  match.goalAge = 0;
  lineUp(match, 'home');
  match.phase = 'countdown';
  match.countdown = 3;
  audio.unlock();
  audio.whistle('kickoff');
}

function onGoal(scorer) {
  match.score[scorer] += 1;
  match.goalScorer = scorer;
  match.goalTimer = 2.8;
  match.goalAge = 0;
  match.phase = 'goal';
  burstConfetti(match, match.ball.x, match.ball.y, 130);
  audio.goal();
}

// Move the human's player, pass, and fire the charged shot.
function driveHuman(dt) {
  const p = match.activePlayer;
  if (!p) return;
  const moving = input.moveX !== 0 || input.moveY !== 0;
  const sprinting = input.sprint && p.stamina > 0 && moving;
  const speed = sprinting ? PLAYER_SPRINT_SPEED : PLAYER_BASE_SPEED;
  p.vx = input.moveX * speed;
  p.vy = input.moveY * speed;
  if (sprinting) p.stamina = Math.max(0, p.stamina - 24 * dt);
  else p.stamina = Math.min(100, p.stamina + 14 * dt);

  // The shot flies at the cursor, clamped onto the pitch.
  match.aimX = clamp(input.mouseX, PITCH.x, PITCH.x + PITCH.w);
  match.aimY = clamp(input.mouseY, PITCH.y, PITCH.y + PITCH.h);
  if (input.shootHeld) peakPower = Math.max(peakPower, input.shootPower);
  match.chargePower = input.shootHeld ? input.shootPower : 0;

  if (input.passPressed && p.hasBall) {
    const target = humanPassTarget(p);
    if (target && passTo(match, p, target)) audio.pass();
  }
  if (input.shootReleased && p.hasBall) {
    const power = Math.max(0.15, peakPower);
    const shotSpeed = SHOT_MIN_SPEED + power * (SHOT_MAX_SPEED - SHOT_MIN_SPEED);
    kickBall(match, p, match.aimX, match.aimY, shotSpeed, 90 + power * 190);
    if (p.team === 'home') match.stats.homeShots += 1;
    else match.stats.awayShots += 1;
    audio.shoot();
  }
  if (input.shootReleased) peakPower = 0;
}

// The human's pass: the best open teammate ahead, or the nearest teammate
// when nobody is ahead, so Space always plays a pass.
function humanPassTarget(p) {
  const open = bestPassTarget(match, p);
  if (open) return open;
  let best = null;
  let bestD = Infinity;
  for (const m of match.teams[p.team].players) {
    if (m === p) continue;
    const d = Math.hypot(m.x - p.x, m.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = m;
    }
  }
  return best;
}

// Control follows the ball: the carrier when we have it, otherwise the Fox
// nearest the ball.
function switchActive() {
  const ball = match.ball;
  if (ball.owner && ball.owner.team === 'home') {
    match.activePlayer = ball.owner;
    return;
  }
  const near = nearestPlayer(match, 'home', ball.x, ball.y);
  if (near) match.activePlayer = near;
}

function update(dt) {
  const phase = match.phase;
  if (phase === 'title') {
    if (input.confirmPressed || input.mouseClicked) startMatch();
    return;
  }
  if (phase === 'countdown') {
    match.countdown -= dt;
    if (match.countdown <= 0) {
      match.phase = 'play';
      match.countdown = 0;
    }
    return;
  }
  if (phase === 'play') {
    if (input.pausePressed) {
      match.pausedFrom = 'play';
      match.phase = 'paused';
      return;
    }
    match.clock += dt * MATCH_SECONDS_PER_MINUTE;
    if (match.half === 1 && match.clock >= HALF_MINUTES) {
      match.clock = HALF_MINUTES;
      match.phase = 'halftime';
      audio.whistle('half');
      return;
    }
    if (match.half === 2 && match.clock >= FULL_MINUTES) {
      match.clock = FULL_MINUTES;
      match.phase = 'fulltime';
      audio.whistle('full');
      return;
    }
    driveHuman(dt);
    updateAI(match, dt, nowSec);
    stepPlayers(match, dt);
    const scorer = updateBall(match, dt);
    if (scorer) onGoal(scorer);
    switchActive();
    return;
  }
  if (phase === 'goal') {
    match.goalAge += dt;
    updateParticles(match, dt);
    updateBall(match, dt);
    match.goalTimer -= dt;
    if (match.goalTimer <= 0) {
      const conceding = match.goalScorer === 'home' ? 'away' : 'home';
      lineUp(match, conceding);
      match.goalScorer = null;
      match.goalAge = 0;
      match.phase = 'countdown';
      match.countdown = 3;
    }
    return;
  }
  if (phase === 'halftime') {
    if (input.confirmPressed || input.mouseClicked) {
      match.half = 2;
      lineUp(match, 'away');
      match.phase = 'countdown';
      match.countdown = 3;
      audio.whistle('kickoff');
    }
    return;
  }
  if (phase === 'fulltime') {
    if (input.confirmPressed || input.mouseClicked) startMatch();
    return;
  }
  if (phase === 'paused') {
    if (input.pausePressed) match.phase = match.pausedFrom || 'play';
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - last) / 1000, 0, 1 / 30);
  last = now;
  nowSec = now / 1000;
  input.update();
  if (!staged) update(dt);
  renderer.draw(match);
  input.consumeEdges();
}

// ---- Staged states for the screenshots (?shot=start|play|goal|end) ----
// These freeze the match: the loop renders them but never updates them.

function place(teamKey, num, x, y) {
  const p = match.teams[teamKey].players[num - 1];
  p.x = x;
  p.y = y;
  p.vx = 0;
  p.vy = 0;
  p.hasBall = false;
  return p;
}

function stagePlay() {
  match.phase = 'play';
  match.clock = 23.22;
  match.half = 1;
  match.score.home = 0;
  match.score.away = 0;
  place('home', 1, 90, 320);
  place('home', 2, 385, 270);
  place('home', 3, 315, 455);
  place('home', 4, 648, 225);
  const carrier = place('home', 5, 418, 240);
  place('away', 1, 1060, 320);
  place('away', 2, 782, 245);
  place('away', 3, 438, 272);
  place('away', 4, 413, 258);
  place('away', 5, 400, 500);
  giveBall(match, carrier);
  match.ball.x = 437;
  match.ball.y = 245;
  match.activePlayer = carrier;
}

function stageGoal() {
  match.phase = 'goal';
  match.clock = 57.47;
  match.half = 2;
  match.score.home = 1;
  match.score.away = 0;
  match.stats.homeShots = 4;
  match.stats.awayShots = 2;
  match.stats.homePasses = 28;
  match.stats.awayPasses = 21;
  match.goalScorer = 'home';
  place('home', 1, 90, 320);
  place('home', 2, 385, 270);
  place('home', 3, 315, 455);
  place('home', 4, 810, 270);
  place('home', 5, 640, 480);
  place('away', 1, 1060, 460);
  place('away', 2, 782, 245);
  place('away', 3, 795, 460);
  place('away', 4, 413, 258);
  place('away', 5, 400, 500);
  match.ball.owner = null;
  match.ball.x = 1170;
  match.ball.y = 320;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.z = 0;
  match.ball.vz = 0;
  match.activePlayer = match.teams.home.players[3];
  scatterConfetti(match, 140);
}

function stageEnd() {
  match.phase = 'fulltime';
  match.clock = 90;
  match.half = 2;
  match.score.home = 2;
  match.score.away = 1;
  match.stats.homeShots = 11;
  match.stats.awayShots = 8;
  match.stats.homePasses = 46;
  match.stats.awayPasses = 39;
  for (const key of ['home', 'away']) {
    match.teams[key].players.forEach((p, i) => {
      const s = spotFor(match, key, i);
      p.x = s.x;
      p.y = s.y;
      p.vx = 0;
      p.vy = 0;
      p.hasBall = false;
    });
  }
  match.ball.owner = null;
  match.ball.x = CENTER.x;
  match.ball.y = CENTER.y;
  match.ball.z = 0;
  match.activePlayer = match.teams.home.players[3];
}

function applyShotParam() {
  const q = new URLSearchParams(location.search);
  const shot = q.get('shot');
  if (!shot) return;
  staged = true;
  match.staged = true;
  if (shot === 'play') stagePlay();
  else if (shot === 'goal') stageGoal();
  else if (shot === 'end') stageEnd();
  // 'start' is the plain title screen.
}

requestAnimationFrame(frame);
