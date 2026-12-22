// Keyboard + mouse input. Keys are tracked as a set; menus also get clicks
// in canvas coordinates so buttons work at any window size.

export function makeInput(canvas) {
  const keys = new Set();
  const clicks = [];
  const pressed = new Set();
  let mouse = { x: 0, y: 0 };

  function canvasPos(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width * canvas.width,
      y: (event.clientY - rect.top) / rect.height * canvas.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (!keys.has(key)) pressed.add(key);
    keys.add(key);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', (event) => { mouse = canvasPos(event); });
  canvas.addEventListener('click', (event) => clicks.push(canvasPos(event)));
  canvas.addEventListener('touchstart', (event) => {
    const t = event.touches[0];
    if (t) clicks.push(canvasPos(t));
  }, { passive: true });

  return {
    keys,
    get mouse() { return mouse; },
    drive() {
      const up = keys.has('w') || keys.has('arrowup');
      const down = keys.has('s') || keys.has('arrowdown');
      const left = keys.has('a') || keys.has('arrowleft');
      const right = keys.has('d') || keys.has('arrowright');
      return {
        throttle: up ? 1 : down ? -1 : 0,
        steer: (left ? -1 : 0) + (right ? 1 : 0),
        drift: keys.has('shift') || keys.has(' '),
        item: pressed.has('e') || pressed.has('x') || pressed.has('control'),
      };
    },
    wasPressed(key) { return pressed.has(key); },
    takeClicks() { return clicks.splice(0, clicks.length); },
    endFrame() { pressed.clear(); },
  };
}

export function pointInRect(p, r) {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}
