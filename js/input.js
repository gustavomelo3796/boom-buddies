import { isTouch, toApp } from './phone.js';
import { arrowAt, paintPad } from './controls.js';
// Keyboard + touch controls. Exposes the current direction and a press counter for the action button.
export function createInput({ stick, actBtn, onChange = () => {} }) {
  const st = { dx: 0, dy: 0, ax: 0, ay: 0, presses: 0 }; // (dx, dy): where to go. (ax, ay): second choice when that way is blocked
  const held = []; // keyboard directions, most recent last
  const KEYS = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
  const BOMB = ['Space', 'Enter', 'NumpadEnter', 'KeyJ', 'KeyX'];
  // Some keyboards (on-screen ones, some tablets) send only the letter, not which key it is.
  const NAMES = { ' ': 'Space', w: 'KeyW', a: 'KeyA', s: 'KeyS', d: 'KeyD' };
  const codeOf = e => e.code || NAMES[(e.key || '').toLowerCase()] || e.key;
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
    if (!enabled || e.ctrlKey || e.metaKey || e.altKey) return; // leave the browser's own shortcuts alone
    const c = codeOf(e);
    if (KEYS[c]) { if (!held.includes(c)) held.push(c); refresh(); e.preventDefault(); }
    if (BOMB.includes(c)) { if (!e.repeat) { st.presses++; onChange(); } e.preventDefault(); }
  });
  addEventListener('keyup', e => {
    const c = codeOf(e), i = held.indexOf(c);
    if (enabled && BOMB.includes(c)) e.preventDefault(); // or Space would also press the last button clicked with the mouse
    if (i >= 0) { held.splice(i, 1); refresh(); }
  });
  addEventListener('blur', () => { held.length = 0; press([0, 0]); refresh(); });

  // Arrow pad: the whole side of the screen around it works, the thumb can slide from one arrow to another.
  paintPad(stick);
  let stickId = null;
  function press(d) {
    if (d[0] === touchDir[0] && d[1] === touchDir[1]) return;
    touchDir = [d[0], d[1], 0, 0]; stick.dataset.dir = d[0] ? (d[0] > 0 ? 'right' : 'left') : d[1] ? (d[1] > 0 ? 'down' : 'up') : '';
    if ((d[0] || d[1]) && navigator.vibrate) navigator.vibrate(8);
    refresh();
  }
  const middle = () => { const r = stick.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width / 2]; };
  function stickMove(e) { const [cx, cy, r] = middle(); press(arrowAt(...toApp(e.clientX - cx, e.clientY - cy), r, touchDir)); }
  const zone = stick.parentElement;
  zone.addEventListener('pointerdown', e => {
    if (stickId !== null || actBtn.contains(e.target)) return;
    const [cx, cy, r] = middle(), far = Math.hypot(e.clientX - cx, e.clientY - cy) - r;
    const b = actBtn.getBoundingClientRect(), farB = Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2) - b.width / 2;
    if (far > 0 && far > farB) return; // closer to the bomb button
    stickId = e.pointerId; zone.setPointerCapture(e.pointerId); stickMove(e); e.preventDefault();
  });
  zone.addEventListener('pointermove', e => { if (e.pointerId === stickId) stickMove(e); });
  const stickEnd = e => { if (e.pointerId !== stickId) return; stickId = null; press([0, 0]); };
  zone.addEventListener('pointerup', stickEnd);
  zone.addEventListener('pointercancel', stickEnd);
  actBtn.addEventListener('pointerdown', e => { if (enabled) { st.presses++; onChange(); } e.preventDefault(); if (navigator.vibrate) navigator.vibrate(15); });

  return {
    state: st,
    setEnabled(v) { enabled = v; if (!v) { held.length = 0; press([0, 0]); refresh(); } },
  };
}

export { isTouch };
