// Sharks and supporting Foxes for Sunset Strikers.
// One job: decide where every player who is not the human runs, and what
// the AI carrier does with the ball. Nobody here ever steals the ball off
// a carrier's foot by touch: the ball changes hands on loose balls, on
// intercepted passes, on keeper parries and at kickoffs.

import {
  CENTER,
  GOAL_MOUTH,
  PITCH,
  PLAYER_BASE_SPEED,
  PLAYER_SPRINT_SPEED,
  SHOT_MAX_SPEED,
  SHOT_MIN_SPEED,
  TEAMS,
  clamp,
} from './config.js';
import { kickBall, nearestPlayer, passTo, spotFor } from './physics.js';

// Run every AI player one step: the human's active player is skipped.
export function updateAI(match, dt, now) {
  for (const key of ['home', 'away']) {
    for (const p of match.teams[key].players) {
      if (p === match.activePlayer) continue;
      if (p.role === 'GK') keeperThink(match, p, dt, now);
      else if (p.hasBall) carrierThink(match, p, dt, now);
      else if (!match.ball.owner) chaseThink(match, p, dt);
      else if (match.ball.owner.team === p.team) supportThink(match, p, dt);
      else pressThink(match, p, dt);
    }
  }
}

// Steer a player toward a point, easing off as they arrive.
function runAt(p, tx, ty, speed) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 6) {
    p.vx = 0;
    p.vy = 0;
    return;
  }
  const s = Math.min(speed, d * 4);
  p.vx = (dx / d) * s;
  p.vy = (dy / d) * s;
}

function stop(p) {
  p.vx = 0;
  p.vy = 0;
}

// The carrier dribbles upfield, shoots when close, and slips a pass to a
// teammate who has got themselves open further up.
function carrierThink(match, p, dt, now) {
  const goalX = p.team === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  const goalY = CENTER.y;
  const distGoal = Math.hypot(goalX - p.x, goalY - p.y);
  if (distGoal < 360) {
    const aimY = goalY + (Math.random() - 0.5) * GOAL_MOUTH * 0.7;
    const speed = SHOT_MIN_SPEED + Math.random() * (SHOT_MAX_SPEED - SHOT_MIN_SPEED - 160);
    kickBall(match, p, goalX, aimY, speed, 120 + Math.random() * 120);
    if (p.team === 'home') match.stats.homeShots += 1;
    else match.stats.awayShots += 1;
    return;
  }
  const mate = bestPassTarget(match, p);
  if (mate && Math.random() < dt * 0.5) {
    passTo(match, p, mate);
    return;
  }
  // Dribble toward goal, sidestepping a defender who gets too close.
  let ty = goalY + Math.sin(now * 0.7 + p.runPhase) * 60;
  const foeKey = p.team === 'home' ? 'away' : 'home';
  const foe = nearestPlayer(match, foeKey, p.x, p.y);
  if (foe && Math.hypot(foe.x - p.x, foe.y - p.y) < 55) {
    ty = p.y + (p.y < foe.y ? -90 : 90);
  }
  runAt(p, goalX, ty, PLAYER_BASE_SPEED * 0.92);
}

// The best pass: a teammate further upfield than the carrier, with a lane
// no opponent stands in. Returns null when nobody qualifies.
export function bestPassTarget(match, p) {
  const attack = TEAMS[p.team].attacks;
  const foeKey = p.team === 'home' ? 'away' : 'home';
  let best = null;
  let bestScore = -Infinity;
  for (const m of match.teams[p.team].players) {
    if (m === p || m.role === 'GK') continue;
    const progress = (m.x - p.x) * attack;
    if (progress < 40) continue;
    const dist = Math.hypot(m.x - p.x, m.y - p.y);
    if (dist > 520) continue;
    let blocked = false;
    for (const foe of match.teams[foeKey].players) {
      const t = clamp(
        ((foe.x - p.x) * (m.x - p.x) + (foe.y - p.y) * (m.y - p.y)) / (dist * dist),
        0,
        1,
      );
      const cx = p.x + (m.x - p.x) * t;
      const cy = p.y + (m.y - p.y) * t;
      if (Math.hypot(foe.x - cx, foe.y - cy) < 42) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;
    const score = progress - dist * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

// A loose ball: the closest outfielder of each side chases it, but nobody
// chases a ball that is flying too fast to trap.
function chaseThink(match, p, dt) {
  const mates = match.teams[p.team].players
    .filter((m) => m.role !== 'GK' && m !== match.activePlayer)
    .sort((a, b) => Math.hypot(a.x - match.ball.x, a.y - match.ball.y)
      - Math.hypot(b.x - match.ball.x, b.y - match.ball.y));
  const ballSpeed = Math.hypot(match.ball.vx, match.ball.vy);
  if (mates[0] === p && ballSpeed < 500) {
    runAt(p, match.ball.x, match.ball.y, PLAYER_SPRINT_SPEED * 0.9);
  } else {
    const s = spotFor(match, p.team, p.index);
    runAt(p, s.x, s.y, PLAYER_BASE_SPEED * 0.85);
  }
}

// My team has the ball: push upfield, drifting toward the play.
function supportThink(match, p, dt) {
  const s = spotFor(match, p.team, p.index);
  const attack = TEAMS[p.team].attacks;
  const tx = s.x + attack * 70 + (match.ball.x - s.x) * 0.25;
  const ty = s.y + (match.ball.y - s.y) * 0.25;
  runAt(p, tx, ty, PLAYER_BASE_SPEED * 0.85);
}

// The other team has the ball: the closest defender closes down and holds
// off at arm's length, the next cuts the lane, the rest hold the shape.
function pressThink(match, p, dt) {
  const carrier = match.ball.owner;
  const mates = match.teams[p.team].players
    .filter((m) => m.role !== 'GK' && m !== match.activePlayer)
    .sort((a, b) => Math.hypot(a.x - carrier.x, a.y - carrier.y)
      - Math.hypot(b.x - carrier.x, b.y - carrier.y));
  const rank = mates.indexOf(p);
  if (rank === 0) {
    const d = Math.hypot(carrier.x - p.x, carrier.y - p.y);
    if (d > 46) runAt(p, carrier.x, carrier.y, PLAYER_BASE_SPEED);
    else stop(p);
  } else if (rank === 1) {
    runAt(p, carrier.x + (p.team === 'home' ? 60 : -60), carrier.y, PLAYER_BASE_SPEED * 0.9);
  } else {
    const s = spotFor(match, p.team, p.index);
    runAt(p, s.x, s.y, PLAYER_BASE_SPEED * 0.85);
  }
}

// The keeper: shuffle along the line tracking the ball, come out a little
// when the play is far away, and dive only after a beat when a fast ball
// is flying at the goal. A keeper with the ball plays it out to a defender.
function keeperThink(match, p, dt, now) {
  const ball = match.ball;
  const ownGoalX = p.team === 'home' ? PITCH.x : PITCH.x + PITCH.w;
  if (p.hasBall) {
    p.holdT += dt;
    stop(p);
    if (p.holdT > 0.8) {
      const mate = nearestPlayer(match, p.team, p.x + (p.team === 'home' ? 200 : -200), p.y, p);
      if (mate) passTo(match, p, mate);
      p.holdT = 0;
    }
    return;
  }
  p.holdT = 0;
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const headingAtMe = ball.owner === null && ballSpeed > 380
    && ((p.team === 'home' && ball.vx < 0) || (p.team === 'away' && ball.vx > 0));
  if (headingAtMe && p.reactAt < 0) p.reactAt = now + 0.28;
  if (headingAtMe && now >= p.reactAt) {
    // Dive for where the ball will meet the line.
    const t = (ownGoalX - ball.x) / (ball.vx || 1);
    const interceptY = ball.y + ball.vy * Math.max(0, t);
    const lineX = p.team === 'home' ? ownGoalX + 30 : ownGoalX - 30;
    runAt(p, lineX, clamp(interceptY, CENTER.y - 90, CENTER.y + 90), 430);
    if (Math.hypot(ball.x - p.x, ball.y - p.y) < 26 && ball.z < 30) {
      // Parry it wide and high instead of catching it clean.
      ball.vx = -ball.vx * 0.45;
      ball.vy = (ball.y - p.y) * 8 + (Math.random() - 0.5) * 120;
      ball.vz = 140;
      ball.passTarget = null;
      p.reactAt = -1;
      p.dive = 0.5;
    }
    return;
  }
  if (!headingAtMe) p.reactAt = -1;
  const distGoal = Math.abs(ball.x - ownGoalX);
  const comeOut = clamp((distGoal - 260) / 6, 0, 90);
  const gx = p.team === 'home' ? ownGoalX + 34 + comeOut : ownGoalX - 34 - comeOut;
  const gy = clamp(ball.y, CENTER.y - 75, CENTER.y + 75);
  runAt(p, gx, gy, 250);
}
