// Where the joystick and the bomb button sit on a phone. Everyone can place them where their thumbs are (Controller Settings).
import { toApp } from './phone.js';

const KEY = 'bb-controls', SIZE = { stick: [0.2, 0.62], act: [0.16, 0.56] }; // smallest and biggest, as a part of the screen's height
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function loadControls() {
  try {
    const c = JSON.parse(localStorage.getItem(KEY));
    return c && ['stick', 'act'].every(k => c[k] && ['x', 'y', 's'].every(q => Number.isFinite(c[k][q]))) ? c : null;
  } catch { return null; }
}
export const saveControls = c => { try { c ? localStorage.setItem(KEY, JSON.stringify(c)) : localStorage.removeItem(KEY); } catch { /* private mode: lasts until the page closes */ } };

/** Saved place (parts of the screen: middle x, y and size by height) to pixels, always fully on the screen. */
export function toPixels(c, w, h, safe) {
  const out = {};
  for (const k of ['stick', 'act']) {
    const s = Math.round(h * clamp(c[k].s, ...SIZE[k])), r = s / 2 + 4;
    out[k] = { s, x: Math.round(clamp(c[k].x * w, safe.left + r, w - safe.right - r)), y: Math.round(clamp(c[k].y * h, safe.top + r, h - safe.bottom - r)) };
  }
  return out;
}
export const toParts = (p, w, h) => Object.fromEntries(['stick', 'act'].map(k => [k, { x: p[k].x / w, y: p[k].y / h, s: p[k].s / h }]));

/** '' when the place is fine, otherwise what is wrong. (w, h): screen. The Leave and Sound buttons sit at the bottom in the middle. */
export function problem(p, w, h) {
  if (Math.hypot(p.stick.x - p.act.x, p.stick.y - p.act.y) < (p.stick.s + p.act.s) / 2 + 6) return 'Keep the joystick and the bomb button apart.';
  for (const k of ['stick', 'act']) {
    const c = p[k], dx = c.x - clamp(c.x, w / 2 - 20, w / 2 + 60), dy = c.y - clamp(c.y, h - 44, h);
    if (Math.hypot(dx, dy) < c.s / 2) return 'Leave room for the ✕ and sound buttons at the bottom.';
  }
  return '';
}

/** Puts the two buttons on the screen. board: [left, right] edges of the arena; a button over it becomes see-through. */
export function placeControls({ stick, knob, act }, p, board) {
  for (const [el, c] of [[stick, p.stick], [act, p.act]]) {
    Object.assign(el.style, { width: c.s + 'px', height: c.s + 'px', left: Math.round(c.x - c.s / 2) + 'px', top: Math.round(c.y - c.s / 2) + 'px', right: 'auto', bottom: 'auto' });
    const over = Math.min(c.x + c.s / 2, board[1]) - Math.max(c.x - c.s / 2, board[0]);
    el.classList.toggle('over', over > c.s * 0.2);
  }
  const ks = Math.round(p.stick.s * 0.44);
  Object.assign(knob.style, { width: ks + 'px', height: ks + 'px', margin: `${-ks / 2}px 0 0 ${-ks / 2}px` });
  act.style.fontSize = Math.round(p.act.s * 0.42) + 'px';
}

/** The settings screen. layout(): { w, h, safe, usual (pixels), board: {x, y, t} }. done(): leave the screen. */
export function createControlsEditor({ root, layout, done, click }) {
  const $ = q => root.querySelector(q), el = { stick: $('.stick'), knob: $('.knob'), act: $('.act') }, pad = $('.pad'), board = $('.mock');
  let parts = null, L = null, drag = null; // parts null: the usual places
  const now = () => parts ? toPixels(parts, L.w, L.h, L.safe) : L.usual;
  function draw() {
    L = layout();
    Object.assign(board.style, { left: L.board.x + 'px', top: L.board.y + 'px', width: L.board.t * 15 + 'px', height: L.board.h + 'px', backgroundSize: `${L.board.t * 2}px ${L.board.h / 6.5}px` });
    const p = now(), bad = problem(p, L.w, L.h);
    placeControls(el, p, [L.board.x, L.board.x + L.board.t * 15]);
    for (const k of ['stick', 'act']) {
      el[k].classList.toggle('bad', !!bad);
      const [a, b] = SIZE[k], s = p[k].s / L.h;
      $(`[data-size="${k}"] b`).textContent = Math.round(s / (L.usual[k].s / L.h) * 100) + '%';
      $(`[data-size="${k}"] [data-d="-1"]`).disabled = s <= a + 0.001; $(`[data-size="${k}"] [data-d="1"]`).disabled = s >= b - 0.001;
    }
    $('.tip').textContent = bad || 'Drag them where your thumbs feel good.'; $('.tip').classList.toggle('warn', !!bad);
    $('.save').disabled = !!bad;
  }
  const change = (k, f) => { const p = structuredClone(now()); f(p[k]); parts = toParts(p, L.w, L.h); parts = toParts(toPixels(parts, L.w, L.h, L.safe), L.w, L.h); draw(); };
  for (const k of ['stick', 'act']) {
    el[k].addEventListener('pointerdown', e => { if (drag) return; const p = now()[k]; drag = { id: e.pointerId, k, x: e.clientX, y: e.clientY, from: { x: p.x, y: p.y } }; el[k].setPointerCapture(e.pointerId); pad.classList.add('faded'); e.preventDefault(); });
    el[k].addEventListener('pointermove', e => { if (!drag || drag.id !== e.pointerId) return; const [dx, dy] = toApp(e.clientX - drag.x, e.clientY - drag.y); change(k, c => { c.x = drag.from.x + dx; c.y = drag.from.y + dy; }); });
    for (const t of ['pointerup', 'pointercancel']) el[k].addEventListener(t, e => { if (drag && drag.id === e.pointerId) { drag = null; pad.classList.remove('faded'); } });
    for (const b of root.querySelectorAll(`[data-size="${k}"] button`)) b.onclick = () => { click(); change(k, c => { c.s *= 1 + 0.1 * b.dataset.d; }); };
  }
  $('.reset').onclick = () => { click(); parts = null; draw(); };
  $('.cancel').onclick = () => { click(); done(); };
  $('.save').onclick = () => { click(); saveControls(parts); done(true); };
  return { open() { parts = loadControls(); drag = null; pad.classList.remove('faded'); draw(); }, draw };
}
