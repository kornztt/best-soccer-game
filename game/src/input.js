// Sunset Strikers: keyboard and mouse.
// One job: turn raw events into one clean state the match loop reads each
// frame — where the human wants to run, whether they are sprinting, and
// the edge of each action (pass, shoot, confirm, pause, click).

export function createInput(canvas) {
  const down = new Set();
  const state = {
    moveX: 0,
    moveY: 0,
    passPressed: false,
    shootHeld: false,
    shootReleased: false,
    shootPower: 0,
    sprint: false,
    mouseX: 640,
    mouseY: 360,
    mouseDown: false,
    mouseClicked: false,
    pausePressed: false,
    confirmPressed: false,
    anyKey: false,
  };

  // The power shot charges from the moment it starts, mouse or key alike,
  // and reaches full after 900 milliseconds of holding.
  const charge = { active: false, since: 0 };

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  function startCharge() {
    if (charge.active) return;
    charge.active = true;
    charge.since = performance.now();
  }

  function releaseCharge() {
    if (!charge.active) return;
    charge.active = false;
    state.shootHeld = false;
    state.shootReleased = true;
  }

  function isShootKey(key) {
    return key === 'x' || key === 'k';
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    down.add(key);
    state.anyKey = true;
    if (event.key === ' ') state.passPressed = true;
    if (isShootKey(key)) startCharge();
    if (key === 'p') state.pausePressed = true;
    if (event.key === 'Enter') state.confirmPressed = true;
  });

  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    down.delete(key);
    if (isShootKey(key)) releaseCharge();
  });

  window.addEventListener('blur', () => {
    down.clear();
    if (charge.active) releaseCharge();
  });

  canvas.addEventListener('mousemove', (event) => {
    const p = toCanvas(event);
    state.mouseX = p.x;
    state.mouseY = p.y;
  });

  canvas.addEventListener('mousedown', (event) => {
    const p = toCanvas(event);
    state.mouseX = p.x;
    state.mouseY = p.y;
    state.mouseDown = true;
    startCharge();
  });

  window.addEventListener('mouseup', (event) => {
    const p = toCanvas(event);
    state.mouseX = p.x;
    state.mouseY = p.y;
    state.mouseDown = false;
    if (charge.active) {
      releaseCharge();
      state.mouseClicked = true;
    }
  });

  // The game calls this once per frame: fold the held keys into a move
  // vector, read the sprint key, and work out the shot charge.
  state.update = function update() {
    let x = 0;
    let y = 0;
    if (down.has('a') || down.has('arrowleft')) x -= 1;
    if (down.has('d') || down.has('arrowright')) x += 1;
    if (down.has('w') || down.has('arrowup')) y -= 1;
    if (down.has('s') || down.has('arrowdown')) y += 1;
    const len = Math.hypot(x, y);
    state.moveX = len > 0 ? x / len : 0;
    state.moveY = len > 0 ? y / len : 0;
    state.sprint = down.has('shift');
    if (charge.active) {
      state.shootHeld = true;
      const held = (performance.now() - charge.since) / 900;
      state.shootPower = Math.min(1, Math.max(0, held));
    } else {
      state.shootPower = 0;
    }
    return state;
  };

  // The game calls this at the end of each frame to clear edge triggers.
  state.consumeEdges = function consumeEdges() {
    state.passPressed = false;
    state.shootReleased = false;
    state.mouseClicked = false;
    state.pausePressed = false;
    state.confirmPressed = false;
    state.anyKey = false;
  };

  return state;
}
