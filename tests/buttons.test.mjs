import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
// controls.js only needs toApp from phone.js, which wants a browser
register('data:text/javascript,' + encodeURIComponent("export async function resolve(s,c,n){return s==='./phone.js'?{url:'data:text/javascript,export const toApp=(x,y)=>[x,y]',shortCircuit:true}:n(s,c)}"));
const { arrowAt, toPixels, toParts, problem, loadControls, saveControls } = await import('../js/controls.js');
const safe = { top: 0, right: 20, bottom: 10, left: 50 };

test('saved button places come back the same, and stay on any screen', () => {
  const p = { stick: { x: 200, y: 250, s: 140 }, act: { x: 700, y: 240, s: 110 } };
  assert.deepEqual(toPixels(toParts(p, 844, 390), 844, 390, safe), p);
  for (const [w, h] of [[568, 320], [844, 390], [1180, 820]]) for (const x of [-1, 0, 0.5, 1, 3]) for (const y of [-1, 0, 1, 3]) for (const s of [0, 0.3, 9]) {
    const q = toPixels({ stick: { x, y, s }, act: { x, y, s } }, w, h, safe);
    for (const c of [q.stick, q.act]) { assert.ok(c.x - c.s / 2 >= safe.left && c.x + c.s / 2 <= w - safe.right); assert.ok(c.y - c.s / 2 >= 0 && c.y + c.s / 2 <= h - safe.bottom); assert.ok(c.s >= h * 0.15); }
  }
});

test('places that overlap, or cover the leave and sound buttons, are refused', () => {
  const act = { x: 760, y: 320, s: 110 };
  assert.equal(problem({ stick: { x: 200, y: 300, s: 140 }, act }, 844, 390), '');
  assert.match(problem({ stick: { x: 680, y: 300, s: 140 }, act }, 844, 390), /apart/);
  assert.match(problem({ stick: { x: 430, y: 310, s: 140 }, act }, 844, 390), /sound/);
});

test('the arrow pad only ever gives one of four directions', () => {
  for (let a = 0; a < 360; a++) { const [x, y] = arrowAt(Math.cos(a / 57.3) * 60, Math.sin(a / 57.3) * 60, 70); assert.equal(Math.abs(x) + Math.abs(y), 1); }
  assert.deepEqual(arrowAt(0, -50, 70), [0, -1]); assert.deepEqual(arrowAt(-50, 8, 70), [-1, 0]);
  assert.deepEqual(arrowAt(2, 2, 70), [0, 0]); assert.deepEqual(arrowAt(2, 2, 70, [1, 0]), [1, 0]); // the middle
  assert.deepEqual(arrowAt(40, 44, 70, [1, 0]), [1, 0]); assert.deepEqual(arrowAt(30, 50, 70, [1, 0]), [0, 1]); // no flicker, but turns
});

test('broken saved places are ignored', () => {
  const m = {}; globalThis.localStorage = { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; }, removeItem: k => { delete m[k]; } };
  for (const v of ['{', 'null', '{}', '{"stick":{"x":1,"y":1,"s":1}}', '{"stick":{"x":null,"y":1,"s":1},"act":{"x":1,"y":1,"s":1}}']) { m['bb-controls'] = v; assert.equal(loadControls(), null); }
  const c = { stick: { x: .2, y: .5, s: .3 }, act: { x: .8, y: .5, s: .3 } }; saveControls(c); assert.deepEqual(loadControls(), c); saveControls(null); assert.equal(loadControls(), null);
});
