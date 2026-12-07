// Match state, ball and player physics for Sunset Strikers.
// One job: own the match object and move it one step at a time.

import {
  BALL_FRICTION,
  BALL_RADIUS,
  BALL_STOP,
  CENTER,
  FORMATIONS,
  GOAL_DEPTH,
  GOAL_MOUTH,
  KICK_RANGE,
  PASS_SPEED,
  PITCH,
  PLAYER_RADIUS,
  TEAMS,
  clamp,
} from './config.js';

// Roles by formation, index 0 is always the goalkeeper.
const ROLES = {
  balanced: ['GK', 'DEF', 'MID', 'FWD', 'FWD'],
  attacking: ['GK', 'MID', 'FWD', 'FWD', 'FWD'],
  defensive: ['GK', 'DEF', 'DEF', 'MID', 'FWD'],
};

const CROWD_COLORS = ['#ff5d8f', '#ffd166', '#4cc9f0', '#80ed99', '#c77dff', '#ff9f1c', '#f15bb5', '#00f5d4'];

function makePlayer(teamKey, index, role) {
  return {
    team: teamKey,
    index,
    num: index + 1,
    role,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    faceX: TEAMS[teamKey].attacks,
    faceY: 0,
    hasBall: false,
    stamina: 100,
    homeX: 0,
    homeY: 0,
    dive: 0,
    reactAt: -1,
    holdT: 0,
    runPhase: Math.random() * Math.PI * 2,
  };
}

// A fresh match: title screen, clock at zero, nobody has scored yet.
export function createMatch(formationKey = 'balanced') {
  const match = {
    phase: 'title',
    clock: 0,
    half: 1,
    score: { home: 0, away: 0 },
    stats: { homeShots: 0, awayShots: 0, homePasses: 0, awayPasses: 0 },
    formation: formationKey,
    teams: { home: { key: 'home', players: [] }, away: { key: 'away', players: [] } },
    ball: {
      x: CENTER.x, y: CENTER.y, z: 0,
      vx: 0, vy: 0, vz: 0,
      owner: null, passTarget: null, passFromX: 0, passFromY: 0,
    },
    activePlayer: null,
    kickoffTeam: 'home',
    goalScorer: null,
    goalTimer: 0,
    goalAge: 0,
    countdown: 0,
    pausedFrom: 'play',
    particles: [],
    chargePower: 0,
    aimX: CENTER.x,
    aimY: CENTER.y,
    mouseSeen: false,
    staged: false,
  };
  for (const key of ['home', 'away']) {
    for (let i = 0; i < 5; i++) {
      match.teams[key].players.push(makePlayer(key, i, ROLES[formationKey][i]));
    }
  }
  lineUp(match, 'home');
  return match;
}

// Where a player stands in the team's shape: formation spots are fractions
// measured from the team's own goal toward the goal it attacks.
export function spotFor(match, teamKey, index) {
  const form = FORMATIONS[match.formation];
  const spot = form.spots[index];
  const fx = spot[0];
  const fy = spot[1];
  const attacks = TEAMS[teamKey].attacks;
  const px = attacks === 1 ? PITCH.x + fx * PITCH.w : PITCH.x + (1 - fx) * PITCH.w;
  return { x: px, y: PITCH.y + fy * PITCH.h };
}

// Line both teams up for a kickoff: the kicking team's second forward takes
// the ball at the centre spot, everyone else at their shape.
export function lineUp(match, kickingTeam) {
  for (const key of ['home', 'away']) {
    match.teams[key].players.forEach((p, i) => {
      const s = spotFor(match, key, i);
      p.x = s.x;
      p.y = s.y;
      p.vx = 0;
      p.vy = 0;
      p.homeX = s.x;
      p.homeY = s.y;
      p.hasBall = false;
      p.stamina = 100;
      p.dive = 0;
      p.reactAt = -1;
      p.holdT = 0;
      p.faceX = TEAMS[key].attacks;
      p.faceY = 0;
    });
  }
  const kicker = match.teams[kickingTeam].players[4];
  kicker.x = CENTER.x - TEAMS[kickingTeam].attacks * 24;
  kicker.y = CENTER.y;
  match.ball.x = kicker.x + TEAMS[kickingTeam].attacks * 20;
  match.ball.y = CENTER.y;
  match.ball.z = 0;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.vz = 0;
  match.ball.passTarget = null;
  giveBall(match, kicker);
  match.kickoffTeam = kickingTeam;
  match.activePlayer = kickingTeam === 'home'
    ? kicker
    : nearestPlayer(match, 'home', CENTER.x, CENTER.y);
}

// Hand the ball to a player: it rides at their feet from here on.
export function giveBall(match, player) {
  if (match.ball.owner) match.ball.owner.hasBall = false;
  match.ball.owner = player;
  player.hasBall = true;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.vz = 0;
  match.ball.z = 0;
  match.ball.passTarget = null;
}

// The closest player of one team to a point, skipping one if asked.
export function nearestPlayer(match, teamKey, x, y, exclude = null) {
  let best = null;
  let bestD = Infinity;
  for (const p of match.teams[teamKey].players) {
    if (p === exclude) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

// Strike the ball toward a point: it leaves the foot loose, with lift.
export function kickBall(match, player, tx, ty, speed, lift = 0) {
  const dx = tx - match.ball.x;
  const dy = ty - match.ball.y;
  const len = Math.hypot(dx, dy) || 1;
  player.hasBall = false;
  match.ball.owner = null;
  match.ball.passTarget = null;
  match.ball.vx = (dx / len) * speed;
  match.ball.vy = (dy / len) * speed;
  match.ball.vz = lift;
  match.ball.z = 0;
}

// Play a pass to a teammate: the ball travels, and the receiver is expected
// to trap it on arrival. Counts as a pass the moment it is played.
export function passTo(match, from, to) {
  if (!from.hasBall || !to || to === from) return false;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return false;
  from.hasBall = false;
  match.ball.owner = null;
  match.ball.passTarget = to;
  match.ball.passFromX = from.x;
  match.ball.passFromY = from.y;
  match.ball.vx = (dx / dist) * PASS_SPEED;
  match.ball.vy = (dy / dist) * PASS_SPEED;
  match.ball.vz = 0;
  match.ball.z = 0;
  if (from.team === 'home') match.stats.homePasses += 1;
  else match.stats.awayPasses += 1;
  return true;
}

// Move the ball one step. Returns 'home' or 'away' when it crosses a goal
// line inside the mouth, low enough to count, and null otherwise.
export function updateBall(match, dt) {
  const b = match.ball;
  if (b.owner) {
    // Dribbled: the ball rides just ahead of the carrier's facing.
    b.x = b.owner.x + b.owner.faceX * 20;
    b.y = b.owner.y + b.owner.faceY * 20;
    b.z = 0;
    b.vx = 0;
    b.vy = 0;
    b.vz = 0;
    return null;
  }

  const drag = Math.pow(BALL_FRICTION, dt * 60);
  b.vx *= drag;
  b.vy *= drag;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  if (b.z > 0 || b.vz !== 0) {
    b.vz -= 520 * dt;
    b.z += b.vz * dt;
    if (b.z <= 0) {
      b.z = 0;
      b.vz = b.vz < -60 ? -b.vz * 0.4 : 0;
    }
  }
  const speed = Math.hypot(b.vx, b.vy);
  if (speed < BALL_STOP && b.z === 0) {
    b.vx = 0;
    b.vy = 0;
  }

  const inMouth = b.y > CENTER.y - GOAL_MOUTH / 2 && b.y < CENTER.y + GOAL_MOUTH / 2;
  if (match.phase === 'play' && inMouth && b.z < 40) {
    if (b.x + BALL_RADIUS >= PITCH.x + PITCH.w) return 'home';
    if (b.x - BALL_RADIUS <= PITCH.x) return 'away';
  }

  // Touchlines always bounce; the goal lines bounce everywhere except
  // inside the mouth, where the ball runs into the net instead.
  if (b.y - BALL_RADIUS < PITCH.y) {
    b.y = PITCH.y + BALL_RADIUS;
    b.vy = Math.abs(b.vy) * 0.55;
  }
  if (b.y + BALL_RADIUS > PITCH.y + PITCH.h) {
    b.y = PITCH.y + PITCH.h - BALL_RADIUS;
    b.vy = -Math.abs(b.vy) * 0.55;
  }
  if (!inMouth || b.z >= 40) {
    if (b.x - BALL_RADIUS < PITCH.x) {
      b.x = PITCH.x + BALL_RADIUS;
      b.vx = Math.abs(b.vx) * 0.55;
    }
    if (b.x + BALL_RADIUS > PITCH.x + PITCH.w) {
      b.x = PITCH.x + PITCH.w - BALL_RADIUS;
      b.vx = -Math.abs(b.vx) * 0.55;
    }
  } else {
    // In the net: hold the ball against the back of it.
    if (b.x < PITCH.x - GOAL_DEPTH) b.x = PITCH.x - GOAL_DEPTH;
    if (b.x > PITCH.x + PITCH.w + GOAL_DEPTH) b.x = PITCH.x + PITCH.w + GOAL_DEPTH;
  }

  // After a goal the ball keeps rolling for half a second, then settles.
  if (match.phase === 'goal' && match.goalAge > 0.5) {
    b.vx *= 0.82;
    b.vy *= 0.82;
  }

  // Trapping only happens in open play, on the ground.
  if (match.phase === 'play' && b.z < 12) {
    if (b.passTarget) {
      const t = b.passTarget;
      if (Math.hypot(b.x - t.x, b.y - t.y) < 30) {
        giveBall(match, t);
        return null;
      }
      // An opponent steps into the lane once the ball is well clear.
      const flown = Math.hypot(b.x - b.passFromX, b.y - b.passFromY);
      if (flown > 80) {
        const foeKey = t.team === 'home' ? 'away' : 'home';
        const foe = nearestPlayer(match, foeKey, b.x, b.y);
        if (foe && Math.hypot(b.x - foe.x, b.y - foe.y) < 20) {
          giveBall(match, foe);
          return null;
        }
      }
    }
    // A slow loose ball is trapped by the nearest player in reach.
    if (speed < 260) {
      const nearHome = nearestPlayer(match, 'home', b.x, b.y);
      const nearAway = nearestPlayer(match, 'away', b.x, b.y);
      const dHome = nearHome ? Math.hypot(b.x - nearHome.x, b.y - nearHome.y) : Infinity;
      const dAway = nearAway ? Math.hypot(b.x - nearAway.x, b.y - nearAway.y) : Infinity;
      if (Math.min(dHome, dAway) < KICK_RANGE) {
        giveBall(match, dHome <= dAway ? nearHome : nearAway);
      }
    }
  }
  return null;
}

// Move every player one step from their velocity, keep them on the pitch,
// and push overlapping players gently apart.
export function stepPlayers(match, dt) {
  const all = [...match.teams.home.players, ...match.teams.away.players];
  for (const p of all) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = clamp(p.x, PITCH.x + 6, PITCH.x + PITCH.w - 6);
    p.y = clamp(p.y, PITCH.y + 6, PITCH.y + PITCH.h - 6);
    const moving = Math.hypot(p.vx, p.vy);
    if (moving > 30) {
      p.faceX = p.vx / moving;
      p.faceY = p.vy / moving;
    }
    p.runPhase += dt * moving * 0.06;
    if (p.dive > 0) p.dive = Math.max(0, p.dive - dt);
  }
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i];
      const b = all[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_RADIUS * 2 - 4;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

// A burst of confetti at a goal, thrown out from one point.
export function burstConfetti(match, cx, cy, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 60 + Math.random() * 260;
    match.particles.push({
      x: cx + (Math.random() - 0.5) * 120,
      y: cy + (Math.random() - 0.5) * 60,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 80,
      color: CROWD_COLORS[(Math.random() * CROWD_COLORS.length) | 0],
      size: 3 + Math.random() * 5,
      life: 1.6 + Math.random() * 1.2,
    });
  }
}

// Confetti scattered over the whole pitch, for a frozen goal scene.
export function scatterConfetti(match, n) {
  for (let i = 0; i < n; i++) {
    match.particles.push({
      x: PITCH.x + Math.random() * PITCH.w,
      y: PITCH.y + Math.random() * PITCH.h,
      vx: 0,
      vy: 0,
      color: CROWD_COLORS[(Math.random() * CROWD_COLORS.length) | 0],
      size: 2 + Math.random() * 4,
      life: 999,
    });
  }
}

// Let the confetti fall and fade; dead pieces drop out.
export function updateParticles(match, dt) {
  for (const pt of match.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 160 * dt;
    pt.life -= dt;
  }
  match.particles = match.particles.filter((pt) => pt.life > 0);
}
