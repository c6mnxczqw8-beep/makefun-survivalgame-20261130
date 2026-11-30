// Ember Isle's input: keyboard movement, mouse aim, and the one-shot actions.
// main.js polls this every frame: moveAxes() for WASD/arrows, aim for the mouse
// position in canvas pixels, swinging() while the axe is held down, and
// takeActions() for the edge-triggered keys (start, pick, eat, build, restart).
//
// Keys: WASD or arrows to move; mouse to aim; click or Space to swing the axe;
// E to pick berries; F to eat; B to raise a campfire; V to raise a wall;
// Enter (or a click) to start from the title screen; R to try again after
// the island claims you.

const MOVE_KEYS = {
  KeyW: { x: 0, y: -1 },
  KeyA: { x: -1, y: 0 },
  KeyS: { x: 0, y: 1 },
  KeyD: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowDown: { x: 0, y: 1 },
  ArrowRight: { x: 1, y: 0 },
};

// One-shot actions, each bound to the key that fires it. takeActions() hands
// out every action pressed since the last poll, then clears the queue.
const ACTION_KEYS = {
  Enter: 'start',
  KeyE: 'gather',
  KeyF: 'eat',
  KeyB: 'buildFire',
  KeyV: 'buildWall',
  KeyR: 'restart',
};

export function createInput(canvas) {
  const held = new Set();
  const queued = new Set();
  const mouse = { x: 0, y: 0, down: false };
  const aim = { x: 640, y: 360 };

  function trackMouse(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
    mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
    aim.x = mouse.x;
    aim.y = mouse.y;
  }

  window.addEventListener('keydown', (event) => {
    if (MOVE_KEYS[event.code]) {
      held.add(event.code);
      event.preventDefault();
    }
    if (event.code === 'Space') {
      held.add('Space');
      event.preventDefault();
    }
    const action = ACTION_KEYS[event.code];
    if (action && !event.repeat) queued.add(action);
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('mousemove', trackMouse);
  canvas.addEventListener('mousedown', (event) => {
    trackMouse(event);
    mouse.down = true;
    queued.add('start');
  });
  window.addEventListener('mouseup', () => {
    mouse.down = false;
  });

  return {
    // Where the survivor is aiming, in canvas pixels.
    aim,
    // True while the mouse button or Space is held: the axe keeps swinging.
    swinging() {
      return mouse.down || held.has('Space');
    },
    // The movement vector from the held keys, normalised to length 1.
    moveAxes() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const dir = MOVE_KEYS[code];
        if (dir) {
          x += dir.x;
          y += dir.y;
        }
      }
      const len = Math.hypot(x, y);
      if (len > 1) {
        x /= len;
        y /= len;
      }
      return { x, y };
    },
    // Every one-shot action pressed since the last call, then cleared.
    takeActions() {
      const out = {
        start: false,
        gather: false,
        eat: false,
        buildFire: false,
        buildWall: false,
        restart: false,
      };
      for (const action of queued) out[action] = true;
      queued.clear();
      return out;
    },
  };
}
