// The little scenes on the How to Play page must really show what the text says.
import test from 'node:test';
import assert from 'node:assert/strict';
import { startScene, stepScene } from '../js/help.js';

function play(id) {
  const s = startScene(id), log = [], ev = new Set();
  let end = false;
  for (let n = 0; n < 600 && !end; n++) { end = stepScene(id, s); for (const e of s.events) ev.add(e.k); log.push(s.players.map(p => ({ x: p.x, y: p.y, jump: !!p.jump, alive: p.alive, i: Math.round(p.y) * 15 + Math.round(p.x) }))); }
  assert.ok(end && s.phase === 'play', id + ' loops before the round ends');
  return { s, log, ev, last: log.at(-1) };
}
test('park: the rival goes through the bushes and comes out', () => {
  const { s, log, last } = play('park');
  assert.ok(log.filter(f => s.tileKind[f[1].i] === 'bush').length > 120); assert.ok(last[1].x < 2.5 && last[1].y > 6.5, JSON.stringify(last[1]));
});
test('beach: the hero gets out, the one who stays is knocked out', () => { const { last, ev } = play('beach'); assert.ok(ev.has('wave')); assert.equal(last[0].alive, true); assert.equal(last[1].alive, false); });
test('candy: both jump over the brick', () => { const { log, last } = play('candy'); for (const k of [0, 1]) assert.ok(log.some(f => f[k].jump)); assert.ok(last[0].x >= 7 && last[1].x <= 7); });
test('snow: the hero slides on after letting go', () => { const { log, last } = play('snow'); assert.ok(log[61][0].x < 7); assert.equal(log[180][0].x, 10, 'stops on the first square after the ice'); assert.equal(last[0].x, 4); });
test('toy: the track carries the hero and the bomb, then the hero steps off', () => { const { s, log, last } = play('toy'); assert.ok(log[300][0].x > 6, 'x ' + log[300][0].x); assert.ok(s.bombs[0].x > 8); assert.ok(last[0].y > 3.5); });
test('lava: the hero gets away, the one who stays is burnt', () => { const { last, ev } = play('lava'); assert.ok(ev.has('vent')); assert.equal(last[0].alive, true); assert.equal(last[1].alive, false); });
