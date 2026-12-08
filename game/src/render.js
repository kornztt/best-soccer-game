// Drawing for Sunset Strikers: pitch, stands, players, ball, scoreboard
// and every screen, all on one canvas.

import {
  BALL_RADIUS,
  CANVAS_H,
  CANVAS_W,
  CENTER,
  FORMATION_KEYS,
  FORMATIONS,
  GOAL_DEPTH,
  GOAL_MOUTH,
  PITCH,
  PLAYER_RADIUS,
  TEAMS,
  clamp,
  formatClock,
  mulberry32,
} from './config.js';

const GREEN_A = '#2b9e4b';
const GREEN_B = '#279646';
const INK = '#0d2418';
const GOLD = '#ffd166';
// Dusk light: one low sun on the right, so every frame reads as a match
// played at sunset, not a flat green pitch. The sun warms the right side
// of the grass and throws long shadows to the lower left.
const SUN_X = 1080;
const SUN_Y = 50;
const SUN_R = 34;
const SKY_TOP = '#1b1035';
const SKY_MID = '#8a2f63';
const SKY_HORIZON = '#ff8a3d';
const DUSK_WASH = 'rgba(255,122,40,0.16)';
const CROWD_COLORS = ['#ff5d8f', '#ffd166', '#4cc9f0', '#80ed99', '#c77dff', '#ff9f1c', '#f15bb5', '#00f5d4'];
const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';

// Cup-final identity: this match is the Sunset Cup final, and the road
// that got the Foxes here is printed on the screen. Every themed cup in
// the band is only a colour; the bracket is the story, and it is the one
// thing no rival shows.
const CUP_DARK = '#8a5a00';
const ROAD = [
  { tag: 'QUARTER-FINAL · WON', line: 'FOX 3–1 CINDER', live: false },
  { tag: 'SEMI-FINAL · WON', line: 'FOX 2–0 TIDEPOOL', live: false },
  { tag: 'FINAL · LIVE', line: 'FOX vs SHK', live: true },
];

export function createRenderer(canvas, seed = 7) {
  const ctx = canvas.getContext('2d');
  const crowd = buildCrowd(seed);

  // Confetti dots for the crowd, scattered in the stands around the pitch
  // and nowhere on it, so the same seed always draws the same crowd.
  function buildCrowd(seedValue) {
    const rand = mulberry32(seedValue);
    const dots = [];
    for (let i = 0; i < 900 && dots.length < 520; i++) {
      const x = rand() * CANVAS_W;
      const y = rand() * CANVAS_H;
      if (x > PITCH.x - 10 && x < PITCH.x + PITCH.w + 10
        && y > PITCH.y - 10 && y < PITCH.y + PITCH.h + 10) continue;
      dots.push({
        x,
        y,
        color: CROWD_COLORS[(rand() * CROWD_COLORS.length) | 0],
        size: 2 + rand() * 3,
      });
    }
    return dots;
  }

  function text(str, x, y, size, color, weight = 'bold', align = 'center') {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  // The stadium at dusk: a purple sky falling to an orange horizon band,
  // one low sun with a glow sitting just above the pitch, and the crowd
  // as coloured dots in the stands below it.
  function drawStands() {
    const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    sky.addColorStop(0, SKY_TOP);
    sky.addColorStop(0.07, SKY_MID);
    sky.addColorStop(0.115, SKY_HORIZON);
    sky.addColorStop(0.13, '#ff7e2e');
    sky.addColorStop(0.9, '#1c0b28');
    sky.addColorStop(1, '#12081e');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    const glow = ctx.createRadialGradient(SUN_X, SUN_Y, 6, SUN_X, SUN_Y, 130);
    glow.addColorStop(0, 'rgba(255,190,100,0.65)');
    glow.addColorStop(0.5, 'rgba(255,140,60,0.22)');
    glow.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(SUN_X - 130, SUN_Y - 130, 260, 260);
    ctx.fillStyle = '#ffd9a0';
    ctx.beginPath();
    ctx.arc(SUN_X, SUN_Y, SUN_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3d0';
    ctx.beginPath();
    ctx.arc(SUN_X, SUN_Y, SUN_R * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (const y of [30, 62]) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_W, y);
      ctx.stroke();
    }
    for (const y of [CANVAS_H - 30, CANVAS_H - 62]) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_W, y);
      ctx.stroke();
    }
    for (const dot of crowd) {
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = dot.color;
      ctx.fillRect(dot.x, dot.y, dot.size, dot.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawPitch() {
    const stripe = PITCH.w / 12;
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 === 0 ? GREEN_A : GREEN_B;
      ctx.fillRect(PITCH.x + i * stripe, PITCH.y, stripe + 1, PITCH.h);
    }
    // Dusk wash: warm light from the low sun on the right fades across
    // the grass, so the pitch itself carries the sunset.
    const wash = ctx.createLinearGradient(PITCH.x, 0, PITCH.x + PITCH.w, 0);
    wash.addColorStop(0, 'rgba(255,122,40,0)');
    wash.addColorStop(0.7, 'rgba(255,122,40,0.07)');
    wash.addColorStop(1, DUSK_WASH);
    ctx.fillStyle = wash;
    ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    // Halfway line, centre circle and spot.
    ctx.beginPath();
    ctx.moveTo(CENTER.x, PITCH.y);
    ctx.lineTo(CENTER.x, PITCH.y + PITCH.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CENTER.x, CENTER.y, 88, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(CENTER.x, CENTER.y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes, arcs, spots and corners.
    for (const side of [1, -1]) {
      const edge = side === 1 ? PITCH.x : PITCH.x + PITCH.w;
      const boxW = side === 1 ? 170 : -170;
      const sixW = side === 1 ? 70 : -70;
      ctx.strokeRect(edge, CENTER.y - 150, boxW, 300);
      ctx.strokeRect(edge, CENTER.y - 90, sixW, 180);
      const spotX = edge + (side === 1 ? 118 : -118);
      ctx.beginPath();
      ctx.arc(spotX, CENTER.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(spotX, CENTER.y, 105, side === 1 ? -0.96 : Math.PI - 0.96, side === 1 ? 0.96 : Math.PI + 0.96);
      ctx.stroke();
    }
    // Corner arcs: only the quarter that falls inside the pitch.
    const corners = [
      [PITCH.x, PITCH.y, 0, Math.PI / 2],
      [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2, Math.PI],
      [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2, 0],
      [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI, Math.PI * 1.5],
    ];
    for (const [cx, cy, a0, a1] of corners) {
      ctx.beginPath();
      ctx.arc(cx, cy, 16, a0, a1);
      ctx.stroke();
    }
  }

  function drawGoal(side) {
    const left = side === 'left';
    const lineX = left ? PITCH.x : PITCH.x + PITCH.w;
    const outerX = left ? lineX - GOAL_DEPTH : lineX;
    const top = CENTER.y - GOAL_MOUTH / 2;
    // Net mesh, then the frame and posts.
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(outerX, top, GOAL_DEPTH, GOAL_MOUTH);
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1;
    for (let x = outerX + 8; x < outerX + GOAL_DEPTH; x += 8) {
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, top + GOAL_MOUTH);
      ctx.stroke();
    }
    for (let y = top + 9; y < top + GOAL_MOUTH; y += 9) {
      ctx.beginPath();
      ctx.moveTo(outerX, y);
      ctx.lineTo(outerX + GOAL_DEPTH, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 4;
    ctx.strokeRect(outerX, top, GOAL_DEPTH, GOAL_MOUTH);
    ctx.fillStyle = '#ffffff';
    for (const py of [top, top + GOAL_MOUTH]) {
      ctx.beginPath();
      ctx.arc(lineX, py, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlayers(match) {
    const all = [...match.teams.away.players, ...match.teams.home.players]
      .sort((a, b) => a.y - b.y);
    for (const p of all) {
      // Long dusk shadows: the low sun on the right throws every shadow
      // down to the left, so the light reads on the players too.
      ctx.fillStyle = 'rgba(0,0,0,0.30)';
      ctx.beginPath();
      ctx.ellipse(p.x - 24, p.y + 10, 26, 5, -0.12, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const p of all) {
      const team = TEAMS[p.team];
      if (p === match.activePlayer) {
        ctx.strokeStyle = 'rgba(255,209,102,0.35)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = GOLD;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = team.shirt;
      ctx.beginPath();
      if (p.dive > 0) ctx.ellipse(p.x, p.y, 22, 12, 0, 0, Math.PI * 2);
      else ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = team.trim;
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (p.dive > 0) ctx.ellipse(p.x, p.y, 22, 12, 0, 0, Math.PI * 2);
      else ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
      ctx.stroke();
      text(String(p.num), p.x, p.y + 1, 14, '#ffffff');
      // A tired player's stamina shows as a small bar under their feet.
      if (p.stamina < 70) {
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(p.x - 16, p.y + 21, 32, 5);
        ctx.fillStyle = p.stamina < 30 ? '#ff5a3c' : GOLD;
        ctx.fillRect(p.x - 16, p.y + 21, 32 * (p.stamina / 100), 5);
      }
    }
  }

  function drawBall(match) {
    const b = match.ball;
    const lift = b.z || 0;
    const speed = Math.hypot(b.vx, b.vy);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(b.x - 16, b.y + 7, 17 * (1 - Math.min(0.5, lift / 160)), 4, -0.12, 0, Math.PI * 2);
    ctx.fill();
    if (speed > 380) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      for (let i = 1; i <= 2; i++) {
        ctx.beginPath();
        ctx.arc(b.x - (b.vx / speed) * i * 14, b.y - lift - (b.vy / speed) * i * 14, 4 - i, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, b.y - lift, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(b.x, b.y - lift, BALL_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#222222';
    ctx.beginPath();
    ctx.arc(b.x, b.y - lift, 3, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.6;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * 5.5, b.y - lift + Math.sin(a) * 5.5, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawAim(match) {
    const p = match.activePlayer;
    if (!p || !p.hasBall || match.phase !== 'play') return;
    if (!match.mouseSeen && match.chargePower <= 0) return;
    const dx = match.aimX - p.x;
    const dy = match.aimY - p.y;
    const len = Math.hypot(dx, dy) || 1;
    const ex = p.x + (dx / len) * 90;
    const ey = p.y + (dy / len) * 90;
    ctx.strokeStyle = 'rgba(255,209,102,0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(p.x + (dx / len) * 24, p.y + (dy / len) * 24);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.setLineDash([]);
    if (match.chargePower > 0) {
      const w = 64;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(p.x - w / 2, p.y - 36, w, 9);
      ctx.fillStyle = match.chargePower < 0.5 ? '#7ed957' : match.chargePower < 0.8 ? GOLD : '#ff5a3c';
      ctx.fillRect(p.x - w / 2, p.y - 36, w * match.chargePower, 9);
    }
  }

  // A small gold cup: bowl, handles, stem and base, drawn in the sky
  // beside the scoreboard so the final reads at thumbnail size.
  function drawTrophy(cx, cy, s) {
    ctx.fillStyle = GOLD;
    ctx.strokeStyle = CUP_DARK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 11 * s, cy - 15 * s);
    ctx.lineTo(cx + 11 * s, cy - 15 * s);
    ctx.lineTo(cx + 8 * s, cy + 1 * s);
    ctx.quadraticCurveTo(cx, cy + 8 * s, cx - 8 * s, cy + 1 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx - 12 * s, cy - 8 * s, 5 * s, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 12 * s, cy - 8 * s, 5 * s, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
    ctx.fillRect(cx - 2 * s, cy + 6 * s, 4 * s, 6 * s);
    ctx.fillRect(cx - 9 * s, cy + 12 * s, 18 * s, 4 * s);
  }

  // One stop on the road to the cup: a small box with its round, its
  // result and a gold border when it is the live final.
  function drawRoadBox(cx, cy, w, h, stop) {
    roundRect(cx - w / 2, cy - h / 2, w, h, 10);
    ctx.fillStyle = stop.live ? 'rgba(60,44,8,0.92)' : 'rgba(10,32,20,0.85)';
    ctx.fill();
    ctx.strokeStyle = stop.live ? GOLD : 'rgba(255,255,255,0.45)';
    ctx.lineWidth = stop.live ? 3 : 2;
    ctx.stroke();
    text(stop.tag, cx, cy - 10, 11, stop.live ? GOLD : '#cfe3d4', 'bold');
    text(stop.line, cx, cy + 10, 16, '#ffffff');
  }

  // A chevron arrow between two road boxes, drawn with strokes so it
  // needs no special glyph.
  function drawChevron(x, y, s) {
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 5 * s, y - 8 * s);
    ctx.lineTo(x + 5 * s, y);
    ctx.lineTo(x - 5 * s, y + 8 * s);
    ctx.stroke();
  }

  function drawScoreboard(match) {
    roundRect(400, 22, 480, 56, 14);
    ctx.fillStyle = 'rgba(8,28,18,0.88)';
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2;
    ctx.stroke();
    text('FOX', 505, 52, 24, TEAMS.home.shirt, 'bold', 'right');
    text(match.half === 1 ? '1st HALF' : '2nd HALF', 560, 51, 14, '#cfe3d4', 'bold', 'center');
    text(`${match.score.home} – ${match.score.away}`, 640, 53, 30, '#ffffff');
    text(formatClock(match.clock), 725, 52, 22, GOLD);
    text('SHK', 775, 52, 24, TEAMS.away.shirt, 'bold', 'left');
    // The occasion, printed in the sky: the cup is named on the left
    // and gold cups flank the scoreboard, so every frame reads as a
    // final, not a friendly.
    text('SUNSET CUP', 110, 42, 16, GOLD, 'bold', 'left');
    text('FINAL', 110, 64, 13, '#ffffff', 'bold', 'left');
    drawTrophy(352, 50, 1.15);
    drawTrophy(928, 50, 1.15);
  }

  function drawBottomBar(match) {
    roundRect(65, 648, 1150, 40, 12);
    ctx.fillStyle = 'rgba(5,18,11,0.72)';
    ctx.fill();
    const p = match.activePlayer;
    const you = p ? `You: #${p.num} ${p.role}` : 'You: —';
    const stamina = p ? Math.round(p.stamina) : 100;
    text(
      `${you}  ·  Stamina ${stamina}%  ·  Shots FOX ${match.stats.homeShots} – ${match.stats.awayShots} SHK  ·  Passes ${match.stats.homePasses} – ${match.stats.awayPasses}`,
      85, 669, 15, '#d8e8dc', 'normal', 'left',
    );
    text('POWER SHOT: hold X, release to strike', 1195, 669, 14, GOLD, 'bold', 'right');
    text('SUNSET CUP · ROAD TO THE FINAL — QF 3–1 CINDER CITY · SF 2–0 TIDEPOOL UTD · FINAL vs SHARKS', 640, 706, 12, '#7fae8c', 'bold', 'center');
  }

  function dim(alpha) {
    ctx.fillStyle = `rgba(4,20,12,${alpha})`;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }

  function panel(x, y, w, h, border) {
    roundRect(x, y, w, h, 18);
    ctx.fillStyle = 'rgba(8,24,16,0.94)';
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  function drawTitle(match) {
    dim(0.55);
    text('SUNSET CUP · FINAL · SUNSET STADIUM', 640, 130, 28, GOLD);
    text('SUNSET STRIKERS', 640, 205, 76, '#ffffff');
    text('Sunset Cup final · 2 teams · 3 formations · 90 minutes · power shots at dusk', 640, 258, 21, GOLD, 'bold');
    text('Pick your shape, then outplay the Sharks — hold X to charge a Power Shot that bends past the keeper.', 640, 296, 16, '#ffffff', 'normal');
    // The road to the cup: three stops, the first two won, the last one
    // live — the bracket is the story no other themed cup shows.
    const roadCentres = [330, 640, 950];
    ROAD.forEach((stop, i) => drawRoadBox(roadCentres[i], 344, 250, 46, stop));
    drawChevron(485, 344, 1);
    drawChevron(795, 344, 1);
    const centres = [400, 640, 880];
    FORMATION_KEYS.forEach((key, i) => {
      const cx = centres[i];
      const chosen = match.formation === key;
      roundRect(cx - 100, 380, 200, 112, 14);
      ctx.fillStyle = chosen ? 'rgba(40,60,28,0.92)' : 'rgba(10,32,20,0.85)';
      ctx.fill();
      ctx.strokeStyle = chosen ? GOLD : 'rgba(255,255,255,0.45)';
      ctx.lineWidth = chosen ? 3 : 2;
      ctx.stroke();
      text(FORMATIONS[key].label, cx, 420, 19, '#ffffff');
      text(`Press ${i + 1}`, cx, 452, 14, '#cfe3d4', 'normal');
      text('to choose', cx, 472, 14, '#cfe3d4', 'normal');
    });
    text('Click or press ENTER to kick off', 640, 556, 24, GOLD);
    text('WASD / Arrows move · Space pass · X shoot (hold to charge) · Shift sprint · Click kicks toward the cursor · P pause', 640, 600, 14, '#bcd8c2', 'normal');
  }

  function drawCountdown(match) {
    const n = Math.max(1, Math.ceil(match.countdown));
    text(String(n), 640, 380, 130, '#ffffff');
    text('Get ready…', 640, 480, 20, '#cfe3d4', 'normal');
  }

  function drawGoalOverlay(match) {
    for (const pt of match.particles) {
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
    }
    panel(300, 248, 680, 152, '#ff6b35');
    text('GOAL!', 640, 320, 64, '#ff6b35');
    const scorer = match.goalScorer === 'home' ? 'Ember Foxes' : 'Harbor Sharks';
    text(`${scorer} score — FOX ${match.score.home} – ${match.score.away} SHK`, 640, 372, 22, '#ffffff', 'normal');
  }

  function drawHalftime(match) {
    dim(0.72);
    panel(340, 250, 600, 170, GOLD);
    text('HALF-TIME', 640, 322, 52, GOLD);
    text(`FOX ${match.score.home} – ${match.score.away} SHK`, 640, 372, 22, '#ffffff', 'normal');
    text('Press ENTER for the second half', 640, 470, 20, GOLD);
  }

  function drawFulltime(match) {
    dim(0.55);
    panel(320, 230, 640, 190, GOLD);
    text('FULL-TIME', 640, 308, 56, GOLD);
    const homeWin = match.score.home > match.score.away;
    const draw = match.score.home === match.score.away;
    text(`Ember Foxes ${match.score.home} – ${match.score.away} Harbor Sharks`, 640, 360, 22, '#ffffff', 'normal');
    text(draw ? "IT'S A DRAW!" : homeWin ? 'FOXES WIN!' : 'SHARKS WIN!', 640, 480, 36, '#ffffff');
    text(`Shots ${match.stats.homeShots} – ${match.stats.awayShots}  ·  Passes ${match.stats.homePasses} – ${match.stats.awayPasses}`, 640, 522, 18, '#ffffff', 'normal');
    text('Press R or ENTER to play again', 640, 560, 20, GOLD);
  }

  function drawPaused() {
    dim(0.6);
    text('PAUSED', 640, 340, 56, '#ffffff');
    text('Press P to resume', 640, 392, 20, '#cfe3d4', 'normal');
  }

  function draw(match) {
    drawStands();
    drawPitch();
    drawGoal('left');
    drawGoal('right');
    drawPlayers(match);
    drawBall(match);
    drawAim(match);
    drawScoreboard(match);
    drawBottomBar(match);
    if (match.phase === 'title') drawTitle(match);
    else if (match.phase === 'countdown') drawCountdown(match);
    else if (match.phase === 'goal') drawGoalOverlay(match);
    else if (match.phase === 'halftime') drawHalftime(match);
    else if (match.phase === 'fulltime') drawFulltime(match);
    else if (match.phase === 'paused') drawPaused();
  }

  return { draw };
}
