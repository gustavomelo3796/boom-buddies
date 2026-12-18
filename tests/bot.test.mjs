import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/game/constants.js';
import { createRound, step } from '../js/game/sim.js';
import { botInput, dangerMap } from '../js/game/bot.js';
import { ARENAS } from '../js/game/arenas.js';

const { W } = C;
const players = () => [0, 1, 2, 3].map(slot => ({ slot, name: 'B' + slot, char: slot, outfit: 0, isBot: true }));

function play(arenaId, seed, maxTicks) {
  const s = createRound({ arenaId, seed, players: players() });
  let bombs = 0;
  for (let t = 0; t < maxTicks && s.phase !== 'over'; t++) {
    const inputs = {};
    for (const p of s.players) inputs[p.slot] = botInput(s, p.slot);
    step(s, inputs);
    bombs += s.events.filter(e => e.k === 'place').length;
  }
  return { s, bombs };
}

test('bot standing in a blast line walks out of it', () => {
  const s = createRound({ arenaId: 'park', seed: 3, players: players() });
  s.grid = s.grid.map(g => (g === C.BRICK ? C.FLOOR : g));
  s.bombs.push({ id: 1, x: 1, y: 1, owner: 1, fuse: 120, range: 3, vx: 0, vy: 0 });
  for (let t = 0; t < 125; t++) step(s, { 0: botInput(s, 0) });
  assert.equal(s.players[0].alive, true);
});

test('danger map marks the blast cross and leaves other squares safe', () => {
  const s = createRound({ arenaId: 'park', seed: 3, players: players() });
  s.bombs.push({ id: 1, x: 1, y: 1, owner: 1, fuse: 50, range: 2, vx: 0, vy: 0 });
  const d = dangerMap(s);
  assert.equal(d[1 * W + 1], 50);
  assert.equal(d[1 * W + 13], Infinity);
});

test('4 bots play full rounds on every arena without errors, place bombs and finish', () => {
  for (const a of ARENAS) {
    for (const seed of [1, 2]) {
      const { s, bombs } = play(a.id, seed, C.ROUND_T + C.OVERTIME_T + 200 * C.CLOSE_EVERY + 200);
      assert.equal(s.phase, 'over', `${a.id} round finished`);
      assert.ok(bombs > 10, `${a.id} bots placed bombs (${bombs})`);
    }
  }
});

test('bots do not blow themselves up in the first 20 seconds most of the time', () => {
  let survivors = 0, total = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const { s } = play('park', seed, 20 * C.TPS);
    // count deaths caused at all — with 4 bots fighting some deaths are normal, but not everyone
    survivors += s.players.filter(p => p.alive).length; total += 4;
  }
  assert.ok(survivors / total > 0.5, `survival ${survivors}/${total}`);
});

test('bot with the gun keeps moving and uses its shots (does not freeze)', async () => {
  const { createRound, step } = await import('../js/game/sim.js');
  const { botInput } = await import('../js/game/bot.js');
  const players = [0, 1, 2, 3].map(slot => ({ slot, name: 'B' + slot, char: 0, outfit: 0, isBot: true }));
  const s = createRound({ arenaId: 'park', seed: 7, players });
  const b = s.players[0]; b.shots = 2;
  const start = [b.x, b.y];
  let moved = false;
  for (let t = 0; t < 900 && b.alive; t++) {
    const inputs = {};
    for (const q of s.players) inputs[q.slot] = q.slot === 0 ? botInput(s, 0) : { dx: 0, dy: 0, act: false };
    step(s, inputs);
    if (b.x !== start[0] || b.y !== start[1]) moved = true;
    if (b.shots === 0) break;
  }
  assert.ok(moved, 'bot moved');
  assert.equal(b.shots, 0, 'bot used both shots within 15 seconds');
});

test('bots on Candy Land use jelly pads instead of getting stuck at them', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const players = [0, 1, 2, 3].map(slot => ({ slot, name: 'B' + slot, char: 0, outfit: 0, isBot: true }));
    const s = createRound({ arenaId: 'candy', seed, players });
    let bounces = 0;
    for (let t = 0; t < 60 * 90 && s.phase !== 'over'; t++) {
      const inputs = {};
      for (const q of s.players) inputs[q.slot] = botInput(s, q.slot);
      step(s, inputs);
      bounces += s.events.filter(e => e.k === 'bounce').length;
    }
    assert.ok(bounces > 0, `seed ${seed}: bots bounced on jelly`);
  }
});
