// Keyboard + touch controls. Exposes the current direction and a press counter for the action button.
export function createInput({ stick, knob, actBtn, onChange = () => {} }) {
  const st = { dx: 0, dy: 0, presses: 0 };
  const held = []; // keyboard directions, most recent last
  const KEYS = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
  let touchDir = [0, 0];
  let enabled = false;

  function refresh() {
    const k = held[held.length - 1];
    const d = k ? KEYS[k] : touchDir;
    if (st.dx !== d[0] || st.dy !== d[1]) { st.dx = d[0]; st.dy = d[1]; onChange(); }
  }
  addEventListener('keydown', e => {
    if (!enabled) return;
    if (KEYS[e.code]) { if (!held.includes(e.code)) held.push(e.code); refresh(); e.preventDefault(); }
    if ((e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyJ' || e.code === 'KeyX') && !e.repeat) { st.presses++; onChange(); e.preventDefault(); }
  });
  addEventListener('keyup', e => {
    const i = held.indexOf(e.code);
    if (i >= 0) { held.splice(i, 1); refresh(); }
  });
  addEventListener('blur', () => { held.length = 0; touchDir = [0, 0]; refresh(); });

  // Joystick
  let stickId = null;
  function stickMove(e) {
    const r = stick.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let x = e.clientX - cx, y = e.clientY - cy;
    const max = r.width / 2;
    const len = Math.hypot(x, y);
    if (len > max) { x = x / len * max; y = y / len * max; }
    knob.style.transform = `translate(${x}px, ${y}px)`;
    if (len < max * 0.25) touchDir = [0, 0];
    else if (Math.abs(x) > Math.abs(y)) touchDir = [Math.sign(x), 0];
    else touchDir = [0, Math.sign(y)];
    refresh();
  }
  stick.addEventListener('pointerdown', e => { stickId = e.pointerId; stick.setPointerCapture(e.pointerId); stickMove(e); e.preventDefault(); });
  stick.addEventListener('pointermove', e => { if (e.pointerId === stickId) stickMove(e); });
  const stickEnd = e => { if (e.pointerId !== stickId) return; stickId = null; knob.style.transform = ''; touchDir = [0, 0]; refresh(); };
  stick.addEventListener('pointerup', stickEnd);
  stick.addEventListener('pointercancel', stickEnd);
  actBtn.addEventListener('pointerdown', e => { if (enabled) { st.presses++; onChange(); } e.preventDefault(); if (navigator.vibrate) navigator.vibrate(15); });

  return {
    state: st,
    setEnabled(v) { enabled = v; if (!v) { held.length = 0; touchDir = [0, 0]; refresh(); } },
  };
}

export const isTouch = () => matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
