// Keyboard and mouse for walking the world. WASD or arrows move, Shift sprints, E interacts,
// the mouse looks around (pointer lock when the browser allows it, click-and-drag otherwise).

const MAP = {
  KeyW: 'forward',
  ArrowUp: 'forward',
  KeyS: 'back',
  ArrowDown: 'back',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  ShiftLeft: 'sprint',
  ShiftRight: 'sprint',
};

export function createInput(canvas) {
  const keys = { forward: false, back: false, left: false, right: false, sprint: false };
  const pressed = new Set();
  let enabled = false;
  let dx = 0;
  let dy = 0;
  let wheel = 0;
  let dragging = false;
  const listeners = { unlock: new Set(), lock: new Set(), escape: new Set() };

  const locked = () => document.pointerLockElement === canvas;

  function reset() {
    for (const k in keys) keys[k] = false;
    pressed.clear();
    dx = dy = wheel = 0;
    dragging = false;
  }

  window.addEventListener('keydown', (e) => {
    if (!enabled || e.repeat) return;
    const k = MAP[e.code];
    if (k) {
      keys[k] = true;
      e.preventDefault();
    }
    if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') pressed.add('interact');
    if (e.code === 'Escape') for (const fn of listeners.escape) fn();
  });
  window.addEventListener('keyup', (e) => {
    const k = MAP[e.code];
    if (k) keys[k] = false;
  });
  window.addEventListener('blur', reset);

  canvas.addEventListener('mousedown', (e) => {
    if (!enabled) return;
    pressed.add('click');
    if (!locked() && canvas.requestPointerLock) {
      const p = canvas.requestPointerLock();
      // some browsers return a promise that rejects when lock is refused: fall back to dragging
      if (p && p.catch) p.catch(() => {});
    }
    if (e.button === 0) dragging = true;
  });
  window.addEventListener('mouseup', () => (dragging = false));
  window.addEventListener('mousemove', (e) => {
    if (!enabled) return;
    if (locked() || dragging) {
      dx += e.movementX || 0;
      dy += e.movementY || 0;
    }
  });
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!enabled) return;
      wheel += Math.sign(e.deltaY);
    },
    { passive: true }
  );
  document.addEventListener('pointerlockchange', () => {
    const set = locked() ? listeners.lock : listeners.unlock;
    for (const fn of set) fn();
  });

  return {
    keys,
    get enabled() {
      return enabled;
    },
    get locked() {
      return locked();
    },
    setEnabled(on) {
      enabled = on;
      if (!on) {
        reset();
        if (locked()) document.exitPointerLock();
      }
    },
    requestLock() {
      if (enabled && !locked() && canvas.requestPointerLock) {
        const p = canvas.requestPointerLock();
        if (p && p.catch) p.catch(() => {});
      }
    },
    // mouse movement since the last call
    look() {
      const out = { dx, dy, wheel };
      dx = dy = wheel = 0;
      return out;
    },
    // true once per press
    take(name) {
      const had = pressed.has(name);
      pressed.delete(name);
      return had;
    },
    on(event, fn) {
      listeners[event]?.add(fn);
      return () => listeners[event]?.delete(fn);
    },
  };
}
