import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/game/constants.js';
import { createRound, step, snapshot } from '../js/game/sim.js';
import { createGuestView } from '../js/predict.js';

function open(arena = 'park') {
  const s = createRound({ arenaId: arena, seed: 5, players: [0, 1].map(slot => ({ slot, name: 'P' + slot, char: slot, outfit: 0 })) });
  s.grid = s.grid.map(g => g === C.BRICK ? C.FLOOR : g); s.hidden.fill(null);
  return s;
}
const go = (dx, dy, ax = 0, ay = 0, act = false) => ({ 0: { dx, dy, ax, ay, act } });

test('turning a little too early or too late still turns the corner', () => {
  for (let x = 1.05; x < 3; x += 0.1) {
    const s = open(), p = s.players[0]; p.x = x - 0.055; p.y = 1; p.moving = true; p.went = [1, 0]; p.dx = 1; p.dy = 0;
    step(s, go(1, 0));
    let t = 0; while (p.y < 2 && t < 90) { step(s, go(0, 1)); t++; }
    assert.ok(t < 48, `from x=${x.toFixed(2)} took ${t}`);
  }
});

test('standing still in front of a pillar and pushing it does not move you', () => {
  const s = open(), p = s.players[0]; p.x = 2; p.y = 1;
  for (let k = 0; k < 30; k++) step(s, go(0, 1));
  assert.deepEqual([p.x, p.y], [2, 1]);
});

test('a second held direction is used while the first is blocked, then the first is taken', () => {
  const s = open(), p = s.players[0]; p.x = 2; p.y = 1;
  let t = 0; while (p.y < 2 && t++ < 60) step(s, go(0, 1, 1, 0));
  assert.equal(p.x, 3); assert.ok(p.y >= 2);
});

test('a bomb press that comes a moment too early still counts', () => {
  const s = open(), p = s.players[0]; p.maxBombs = 2; p.x = 1; p.y = 1;
  step(s, go(1, 0, 0, 0, true)); assert.equal(s.bombs.length, 1);
  while (p.x < 1.4) step(s, go(1, 0));
  step(s, go(1, 0, 0, 0, true)); assert.equal(s.bombs.length, 1); // still on the first bomb's square
  for (let k = 0; k < 6; k++) step(s, go(1, 0));
  assert.equal(s.bombs.length, 2);
});

/** Plays host and guest with a slow, uneven connection. plan(t) gives the guest's input. */
function online(plan, { lag = 80, jitter = 30, ticks = 420, arena = 'park' } = {}) {
  const s = open(arena), g = createGuestView(0), T = 1000 / 60;
  let rng = 7; const rnd = () => (rng = (rng * 16807) % 2147483647) / 2147483647;
  const up = [], down = []; let upT = 0, downT = 0, q = 0, lastIn = '', press = 0, r = { dx: 0, dy: 0, ax: 0, ay: 0, p: 0, lastP: 0, q: 0, n: 0 };
  const out = { first: null, worst: 0, jump: 0, end: 0, bombEarly: null, backwards: 0 }; let seen = null, pressed = null, otherX = null;
  for (let t = 0; t < ticks; t++) {
    const now = t * T;
    while (up.length && up[0].at <= now) { const m = up.shift().m; if (m.q !== r.q) r.n = 0; Object.assign(r, m); }
    s.players[1].x = 1 + Math.min(10, t * 0.055); s.players[1].y = 11; // the other player walks evenly
    step(s, { 0: { dx: r.dx, dy: r.dy, ax: r.ax, ay: r.ay, act: r.p > r.lastP } }); r.lastP = r.p; r.n++;
    if (t % 3 === 0) { downT = Math.max(downT, now + lag + rnd() * jitter); down.push({ at: downT, s: JSON.parse(JSON.stringify(snapshot(s))), ack: [r.q, r.n] }); }
    while (down.length && down[0].at <= now) { const d = down.shift(); g.add(d.s, d.ack, now); }
    const i = { dx: 0, dy: 0, ax: 0, ay: 0, act: false, ...plan(t) };
    if (i.act) press++;
    const key = [i.dx, i.dy, i.ax, i.ay, press].join(); if (key !== lastIn) { q++; lastIn = key; upT = Math.max(upT, now + lag + rnd() * jitter); up.push({ at: upT, m: { dx: i.dx, dy: i.dy, ax: i.ax, ay: i.ay, p: press, q } }); }
    if (i.act) pressed = t;
    if (g.tick(i, q, i.act, now) && out.bombEarly == null) out.bombEarly = t - pressed;
    const v = g.view(now, T / 1000); if (!v) continue;
    const me = v.players[0];
    if (seen) { const d = Math.abs(me.x - seen.x) + Math.abs(me.y - seen.y); out.jump = Math.max(out.jump, d); if (out.first == null && d > 0.01) out.first = t; }
    seen = { x: me.x, y: me.y };
    if (t > 60 && otherX != null) { out.backwards = Math.max(out.backwards, Math.abs(v.players[1].x - otherX - 0.055)); }
    if (t > 60 && t < 180) otherX = v.players[1].x; else otherX = null;
    out.view = v;
  }
  out.end = Math.abs(seen.x - s.players[0].x) + Math.abs(seen.y - s.players[0].y);
  return out;
}

test('online guest: own character starts moving at once and ends exactly where the host says', () => {
  const r = online(t => t < 40 ? {} : t < 100 ? { dx: 1 } : t < 170 ? { dy: 1 } : t < 230 ? { dx: 1 } : t < 260 ? { dx: -1 } : {});
  assert.ok(r.first <= 41, `started at ${r.first}`);
  assert.ok(r.end < 0.02, `ended ${r.end} away`);
  assert.ok(r.jump < 0.12, `largest jump in one frame ${r.jump}`);
  assert.ok(r.backwards < 0.03, `others: unevenness ${r.backwards}`);
});

test('online guest: bomb appears at once and only once', () => {
  const r = online(t => ({ act: t === 60 }), { ticks: 120 });
  assert.equal(r.bombEarly, 0); assert.equal(r.view.bombs.length, 1);
});

test('online guest: ice and tracks agree with the host', () => {
  for (const arena of ['snow', 'toy']) {
    const r = online(t => t < 40 ? {} : t < 90 ? { dx: 1 } : t < 190 ? { dy: 1 } : t < 250 ? { dx: 1 } : {}, { arena, ticks: 600 });
    assert.ok(r.jump < 0.2, `${arena} jump ${r.jump}`);
    assert.ok(r.end < 0.15, `${arena} end ${r.end}`);
  }
});
