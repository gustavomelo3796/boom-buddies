import { isTouch, toApp } from './phone.js';
// Keyboard + touch controls. Exposes the current direction and a press counter for the action button.
export function createInput({ stick, knob, actBtn, onChange = () => {} }) {
  const st = { dx: 0, dy: 0, ax: 0, ay: 0, presses: 0 }; // (dx, dy): where to go. (ax, ay): second choice when that way is blocked
  const held = []; // keyboard directions, most recent last
  const KEYS = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
  let touchDir = [0, 0, 0, 0];
  let enabled = false;

  function refresh() {
    const k = held[held.length - 1];
    let d = touchDir;
    if (k) { // newest key first; another key still held is the second choice
      const [x, y] = KEYS[k], other = held.slice(0, -1).reverse().map(c => KEYS[c]).find(q => !!q[0] !== !!x);
      d = [x, y, ...(other || [0, 0])];
    }
    if (st.dx !== d[0] || st.dy !== d[1] || st.ax !== d[2] || st.ay !== d[3]) { [st.dx, st.dy, st.ax, st.ay] = d; onChange(); }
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
  addEventListener('blur', () => { held.length = 0; touchDir = [0, 0, 0, 0]; refresh(); });

  // Joystick: the whole side of the screen around it works, the thumb never has to hit the circle exactly.
  let stickId = null, ax0 = 0, ay0 = 0;
  function stickMove(e) {
    const max = stick.getBoundingClientRect().width / 2;
    let [x, y] = toApp(e.clientX - ax0, e.clientY - ay0);
    const len = Math.hypot(x, y);
    if (len > max * 1.15) { // dragged far out: the middle follows the thumb, so turning back is instant
      const k = 1 - max * 1.15 / len; ax0 += (e.clientX - ax0) * k; ay0 += (e.clientY - ay0) * k;
    }
    if (len > max) { x = x / len * max; y = y / len * max; }
    knob.style.transform = `translate(${x}px, ${y}px)`;
    if (len < max * 0.2) touchDir = [0, 0, 0, 0];
    else {
      const X = Math.abs(x), Y = Math.abs(y), wasX = touchDir[0] !== 0, wasY = touchDir[1] !== 0;
      const across = X * (wasX ? 1.2 : 1) > Y * (wasY ? 1.2 : 1); // a little slack so it doesn't flicker on the diagonal
      const sx = Math.sign(x), sy = Math.sign(y), slant = Math.min(X, Y) > Math.max(X, Y) * 0.4;
      touchDir = across ? [sx, 0, 0, slant ? sy : 0] : [0, sy, slant ? sx : 0, 0];
    }
    refresh();
  }
  const zone = stick.parentElement;
  zone.addEventListener('pointerdown', e => {
    if (stickId !== null || actBtn.contains(e.target)) return;
    const r = stick.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const near = Math.hypot(e.clientX - cx, e.clientY - cy) < r.width * 0.65;
    const b = actBtn.getBoundingClientRect(), far = Math.hypot(e.clientX - cx, e.clientY - cy) - r.width / 2, farB = Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2) - b.width / 2;
    if (!near && far > farB) return; // closer to the bomb button
    ax0 = near ? cx : e.clientX; ay0 = near ? cy : e.clientY;
    stickId = e.pointerId; zone.setPointerCapture(e.pointerId); stickMove(e); e.preventDefault();
  });
  zone.addEventListener('pointermove', e => { if (e.pointerId === stickId) stickMove(e); });
  const stickEnd = e => { if (e.pointerId !== stickId) return; stickId = null; knob.style.transform = ''; touchDir = [0, 0, 0, 0]; refresh(); };
  zone.addEventListener('pointerup', stickEnd);
  zone.addEventListener('pointercancel', stickEnd);
  actBtn.addEventListener('pointerdown', e => { if (enabled) { st.presses++; onChange(); } e.preventDefault(); if (navigator.vibrate) navigator.vibrate(15); });

  return {
    state: st,
    setEnabled(v) { enabled = v; if (!v) { held.length = 0; touchDir = [0, 0, 0, 0]; refresh(); } },
  };
}

export { isTouch };
