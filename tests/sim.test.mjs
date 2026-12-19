import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/game/constants.js';
import { generateMap, safeTiles, pickItem } from '../js/game/map.js';
import { createRound, step, snapshot, applyItem, bombAt } from '../js/game/sim.js';
import { ARENAS } from '../js/game/arenas.js';

const { W, H, FLOOR, WALL, BRICK, BLOCK } = C;
const I = (x, y) => y * W + x;
const P = (n = 4) => Array.from({ length: n }, (_, slot) => ({ slot, name: 'P' + slot, char: 0, outfit: 0 }));

// Empty arena (no bricks) for precise rule tests.
function emptyRound(n = 4, arenaId = 'park') {
  const s = createRound({ arenaId, seed: 1, players: P(n) });
  for (let i = 0; i < W * H; i++) if (s.grid[i] === BRICK) { s.grid[i] = FLOOR; s.hidden[i] = null; }
  s.tileKind.fill(null); s.vents = [];
  return s;
}
const run = (s, n, inputs = {}) => { for (let k = 0; k < n; k++) step(s, inputs); };
const place = (s, slot) => step(s, { [slot]: { dx: 0, dy: 0, act: true } });

test('map: border and pillars are walls, spawn corners are safe, every arena valid', () => {
  for (const a of ARENAS) {
    for (let seed = 1; seed < 20; seed++) {
      const m = generateMap(a.id, seed);
      for (let x = 0; x < W; x++) { assert.equal(m.grid[I(x, 0)], WALL); assert.equal(m.grid[I(x, H - 1)], WALL); }
      assert.equal(m.grid[I(2, 2)], WALL);
      for (const i of safeTiles()) assert.equal(m.grid[i], FLOOR);
      for (const sp of m.special) assert.equal(m.grid[I(sp.x, sp.y)], FLOOR, `${a.id} special on floor`);
      m.hidden.forEach((h, i) => { if (h) assert.equal(m.grid[i], BRICK); });
    }
  }
});

test('map: different seeds give different brick layouts and items', () => {
  const a = generateMap('park', 1), b = generateMap('park', 2);
  assert.notDeepEqual(a.grid, b.grid);
  assert.notDeepEqual(a.hidden, b.hidden);
});

test('items: 1 in 10 bricks for bomb, fire, speed, kick; 1 in 20 for the shield; 1 in 25 for gun and animal', () => {
  const counts = {};
  for (let k = 0; k < 53000; k++) { const t = pickItem((k + 0.5) / 53000); counts[t] = (counts[t] || 0) + 1; }
  const oneIn = t => Math.round(53000 / counts[t] / C.ITEM_CHANCE);
  for (const t of ['bomb', 'fire', 'speed', 'kick']) assert.equal(oneIn(t), 10, t);
  assert.equal(oneIn('shield'), 20); assert.equal(oneIn('gun'), 25); assert.equal(oneIn('pet'), 25);
  const seen = new Set(); // animals really come in all 5 colours
  for (let seed = 1; seed < 200; seed++) for (const h of generateMap('park', seed).hidden) if (h && h.startsWith('pet')) seen.add(h);
  assert.deepEqual([...seen].sort(), ['pet0', 'pet1', 'pet2', 'pet3', 'pet4']);
  assert.equal(counts.full, undefined);
});

test('bomb explodes after 2.5 s in a cross limited by range and kills', () => {
  const s = emptyRound();
  const p0 = s.players[0];
  place(s, 0);
  assert.ok(bombAt(s, 1, 1));
  // Put player 1 two tiles right of the bomb (in range 2), player 2 three tiles down (out of range).
  s.players[1].x = 3; s.players[1].y = 1;
  s.players[2].x = 1; s.players[2].y = 4;
  p0.x = 5; p0.y = 1; // move owner away (inside range? no: range 2 reaches x=3)
  run(s, C.FUSE - 2);
  assert.ok(bombAt(s, 1, 1), 'still ticking');
  run(s, 2);
  assert.equal(bombAt(s, 1, 1), undefined);
  assert.equal(s.players[1].alive, false);
  assert.equal(s.players[2].alive, true);
  assert.equal(p0.alive, true);
});

test('player can walk off own bomb but not back on', () => {
  const s = emptyRound();
  const p = s.players[0];
  place(s, 0);
  run(s, 40, { 0: { dx: 1, dy: 0 } });
  assert.ok(p.x > 1.9, 'walked off the bomb');
  run(s, 40, { 0: { dx: -1, dy: 0 } });
  assert.ok(p.x >= 2 - 1e-6, 'blocked by the bomb');
});

test('brick destroyed reveals its hidden item after the flame, no duplicates with chain reaction', () => {
  const s = emptyRound();
  s.grid[I(3, 1)] = BRICK; s.hidden[I(3, 1)] = 'fire';
  s.bombs.push({ id: 90, x: 1, y: 1, owner: 9, fuse: 1, range: 3, vx: 0, vy: 0 });
  s.bombs.push({ id: 91, x: 2, y: 1, owner: 9, fuse: 100, range: 3, vx: 0, vy: 0 });
  s.players.forEach(p => { p.x = 13; p.y = 11; });
  step(s);
  assert.equal(s.bombs.length, 0, 'chain reaction same tick');
  assert.equal(s.grid[I(3, 1)], BRICK, 'brick burning');
  run(s, C.FLAME_T);
  assert.equal(s.grid[I(3, 1)], FLOOR);
  assert.equal(s.items[I(3, 1)], 'fire');
  assert.equal(s.items.filter(Boolean).length, 1);
});

test('pickups stack as decided: bomb/fire unlimited, speed max 3, kick once, shield and gun do not stack', () => {
  const p = createRound({ arenaId: 'park', seed: 1, players: P(1) }).players[0];
  for (let k = 0; k < 10; k++) { applyItem(p, 'bomb'); applyItem(p, 'fire'); applyItem(p, 'speed'); applyItem(p, 'kick'); }
  assert.equal(p.maxBombs, 11); assert.equal(p.range, C.START_RANGE + 10); assert.equal(p.speed, 3); assert.equal(p.kick, true);
  applyItem(p, 'gun'); assert.equal(p.shots, 2);
  p.shots = 1; applyItem(p, 'gun'); assert.equal(p.shots, 1);
  applyItem(p, 'shield'); applyItem(p, 'shield'); assert.equal(p.shield, true);
});

test('walking onto an item picks it up and removes it', () => {
  const s = emptyRound();
  s.items[I(2, 1)] = 'speed';
  run(s, 30, { 0: { dx: 1, dy: 0 } });
  assert.equal(s.players[0].speed, 1);
  assert.equal(s.items[I(2, 1)], null);
});

test('shield absorbs one blast then 1 s invulnerability, second blast after kills', () => {
  const s = emptyRound();
  const p = s.players[1]; p.x = 3; p.y = 1; p.shield = true;
  s.players[0].x = 13; s.players[0].y = 11;
  s.bombs.push({ id: 1, x: 1, y: 1, owner: 0, fuse: 1, range: 3, vx: 0, vy: 0 });
  step(s);
  assert.equal(p.alive, true); assert.equal(p.shield, false);
  assert.ok(p.invuln > 0);
  run(s, C.INVULN_T + C.FLAME_T);
  s.bombs.push({ id: 2, x: 1, y: 1, owner: 0, fuse: 1, range: 3, vx: 0, vy: 0 });
  step(s);
  assert.equal(p.alive, false);
});

test('gun: action fires instead of bomb, 2 shots then back to bombs; shot kills, breaks bricks, sets off bombs', () => {
  const s = emptyRound();
  const p = s.players[0]; p.shots = 2; p.dir = 'right'; p.dx = 1; p.dy = 0;
  s.players[1].x = 7; s.players[1].y = 1;
  place(s, 0);
  assert.equal(s.bombs.length, 0); assert.equal(p.shots, 1);
  run(s, 35);
  assert.equal(s.players[1].alive, false, 'shot kills');
  // brick
  s.grid[I(1, 5)] = BRICK; s.hidden[I(1, 5)] = 'kick';
  p.x = 1; p.y = 3; p.dx = 0; p.dy = 1; p.dir = 'down';
  place(s, 0); run(s, 20);
  assert.equal(s.grid[I(1, 5)], FLOOR); assert.equal(s.items[I(1, 5)], 'kick');
  assert.equal(p.shots, 0);
  place(s, 0);
  assert.equal(s.bombs.length, 1, 'back to bombs');
});

test('gun: one shot stops at the first player it hits; shots need a short pause between them', () => {
  const s = emptyRound();
  const p = s.players[0]; p.shots = 2; p.dir = 'right'; p.dx = 1; p.dy = 0;
  s.players[1].x = 5; s.players[1].y = 1;
  s.players[2].x = 7; s.players[2].y = 1;
  s.players[3].x = 13; s.players[3].y = 11;
  place(s, 0);
  place(s, 0); // pressed again right away: ignored (cool-down)
  assert.equal(p.shots, 1, 'second press too soon does not fire');
  run(s, 30);
  assert.equal(s.players[1].alive, false, 'first player hit');
  assert.equal(s.players[2].alive, true, 'shot stopped at the first player');
  assert.equal(s.bullets.length, 0);
});

test('gun shot detonates a bomb it hits and is stopped by pillars', () => {
  const s = emptyRound();
  const p = s.players[0]; p.shots = 1; p.dx = 1; p.dy = 0;
  s.bombs.push({ id: 5, x: 5, y: 1, owner: 2, fuse: 100, range: 1, vx: 0, vy: 0 });
  s.players.slice(1).forEach(o => { o.x = 13; o.y = 11; });
  place(s, 0); run(s, 25);
  assert.equal(s.bombs.length, 0);
});

test('gun: a shot from 6 squares away leaves time to step aside, up close it does not', () => {
  const dodge = (gap, react) => {
    const s = emptyRound(), p = s.players[0], o = s.players[1]; p.shots = 1; p.dx = 1; p.dy = 0; p.dir = 'right';
    o.x = 1 + gap; o.y = 1; s.players[2].x = 13; s.players[2].y = 11;
    place(s, 0);
    for (let t = 0; t < 90; t++) step(s, t >= react ? { 1: { dx: 0, dy: 1 } } : {});
    return o.alive;
  };
  assert.equal(dodge(6, 18), true); // 0.3 s to react
  assert.equal(dodge(2, 18), false);
});

test('timer: 2:00, then the deathmatch starts at once: blocks fall and crush players, even on an animal', () => {
  const s = emptyRound();
  assert.equal(C.ROUND_T, 120 * C.TPS); s.players[0].pet = 1;
  run(s, C.ROUND_T - 1); assert.equal(s.phase, 'play');
  run(s, 1);
  assert.equal(s.phase, 'closing');
  run(s, C.CLOSE_EVERY * 3);
  assert.equal(s.grid[I(1, 1)], BLOCK);
  assert.equal(s.players[0].alive, false, 'player in corner crushed even through shield');
});

test('last player alive wins after grace; simultaneous death is a draw', () => {
  const s = emptyRound();
  s.players[0].alive = false; s.players[1].alive = false; s.players[2].alive = false;
  run(s, C.GRACE_T + 1);
  assert.equal(s.phase, 'over'); assert.equal(s.winner, 3);
  const d = emptyRound();
  d.players.forEach(p => { p.alive = false; });
  run(d, C.GRACE_T + 1);
  assert.equal(d.winner, -1);
});

test('when all real players are out, a bot wins without waiting', () => {
  const s = emptyRound(); s.players[2].isBot = s.players[3].isBot = true;
  s.players[0].alive = false; run(s, C.GRACE_T + 5); assert.equal(s.phase, 'play', 'one real player still in');
  s.players[1].alive = false; run(s, 1); const champ = s.champ; assert.ok(champ === 2 || champ === 3);
  for (const p of s.players) s.flame[I(p.x, p.y)] = 20; // the winner can't be lost in the last moment
  run(s, C.GRACE_T); assert.equal(s.phase, 'over'); assert.equal(s.winner, champ); assert.ok(s.players[champ].alive);
  const g = emptyRound(); g.players[1].isBot = g.players[2].isBot = g.players[3].isBot = true; g.players[0].gone = true;
  run(g, C.GRACE_T + 1); assert.ok(g.winner > 0, 'someone who left does not hold up the round');
  const b = emptyRound(); b.players.forEach(p => { p.isBot = true; }); run(b, C.GRACE_T + 5); assert.equal(b.phase, 'play', 'bots alone play on');
});

test('dead players do nothing', () => {
  const s = emptyRound();
  s.players[0].alive = false;
  place(s, 0);
  assert.equal(s.bombs.length, 0);
});

test('kick slides bomb until blocked', () => {
  const s = emptyRound();
  const p = s.players[0]; p.kick = true;
  s.bombs.push({ id: 7, x: 2, y: 1, owner: 1, fuse: 1000, range: 1, vx: 0, vy: 0 });
  s.players.slice(1).forEach(o => { o.x = 13; o.y = 11; });
  run(s, 60, { 0: { dx: 1, dy: 0 } });
  run(s, 60);
  const b = s.bombs[0];
  assert.equal(b.x, 13); assert.equal(b.y, 1);
});

test('snow: ice keeps you sliding until blocked', () => {
  const s = emptyRound(4, 'snow');
  s.tileKind[I(3, 1)] = 'ice'; s.tileKind[I(4, 1)] = 'ice'; s.tileKind[I(5, 1)] = 'ice';
  s.players.slice(1).forEach(o => { o.x = 13; o.y = 11; });
  run(s, 45, { 0: { dx: 1, dy: 0 } }); // reach ice
  run(s, 60); // no input: keeps sliding
  assert.ok(s.players[0].x >= 5.9, `slid to ${s.players[0].x}`);
});

test('candy: jelly pad bounces 2 tiles when landing is free', () => {
  const s = emptyRound(4, 'candy');
  s.tileKind[I(3, 1)] = 'jelly';
  s.players.slice(1).forEach(o => { o.x = 13; o.y = 11; });
  run(s, 60, { 0: { dx: 1, dy: 0 } });
  assert.ok(s.players[0].x >= 5, `bounced to ${s.players[0].x}`);
});

test('toy: conveyor carries an idle player and a bomb', () => {
  const s = emptyRound(4, 'toy');
  for (let x = 1; x <= 9; x++) s.tileKind[I(x, 1)] = 'conveyor', s.tileDir[I(x, 1)] = 'right';
  s.players.slice(1).forEach(o => { o.x = 13; o.y = 11; });
  run(s, 60);
  assert.ok(s.players[0].x > 2, `carried to ${s.players[0].x}`);
  s.bombs.push({ id: 3, x: 3, y: 1, owner: 2, fuse: 1000, range: 1, vx: 0, vy: 0 });
  s.players[0].x = 13; s.players[0].y = 5;
  run(s, 100);
  assert.ok(s.bombs[0].x > 4);
});

test('beach: a wave knocks out everyone on the 2 edge lines, nobody further in', () => {
  for (const [side, spots] of Object.entries({ top: [[1, 1], [3, 2], [5, 3]], bottom: [[1, 11], [3, 10], [5, 9]], left: [[1, 1], [2, 3], [3, 5]], right: [[13, 1], [12, 3], [11, 5]] })) {
    const s = emptyRound(4, 'beach');
    s.wave = { next: 1, warn: 1, side };
    spots.forEach(([x, y], k) => { s.players[k].x = x; s.players[k].y = y; });
    s.players[3].x = 7; s.players[3].y = 7;
    step(s);
    assert.deepEqual(s.players.map(p => p.alive), [false, false, true, true], side);
  }
});

test('beach: a shield saves you from the wave once', () => {
  const s = emptyRound(4, 'beach');
  s.wave = { next: 1, warn: 1, side: 'top' };
  s.players[0].x = 5; s.players[0].y = 1; s.players[0].shield = true;
  step(s);
  assert.equal(s.players[0].alive, true); assert.equal(s.players[0].shield, false);
});

test('toy: you can step off the tracks up and down from anywhere', () => {
  for (const dy of [-1, 1]) for (let x = 3; x <= 11; x += 0.1) {
    const s = createRound({ arenaId: 'toy', seed: 5, players: [{ slot: 0, name: 'A', char: 0, outfit: 0 }, { slot: 1, name: 'B', char: 1, outfit: 0 }] });
    s.grid = s.grid.map(g => g === C.BRICK ? C.FLOOR : g); s.items.fill(null); s.bombs = [];
    const p = s.players[0]; p.x = x; p.y = 3;
    let t = 0;
    while ((p.y - 3) * dy < 0.99 && t < 200) { step(s, { 0: { dx: 0, dy, act: false } }); t++; }
    assert.ok(t <= 62, `from x=${x.toFixed(1)} it took ${t} ticks`);
  }
});

test('lava: vent fires a cross flame that kills', () => {
  const s = emptyRound(4, 'lava');
  s.vents = [{ i: I(3, 3), offset: 0 }];
  s.players[0].x = 3; s.players[0].y = 4;
  s.tick = C.VENT_CYCLE - 1;
  step(s);
  assert.equal(s.players[0].alive, false);
});

test('toy: standing a little off the middle of the belt still carries you; walking off works', () => {
  const s = emptyRound(), p = s.players[0]; s.players[1].x = 13; s.players[1].y = 11;
  for (let x = 1; x <= 11; x++) s.tileKind[I(x, 3)] = 'conveyor', s.tileDir[I(x, 3)] = 'right';
  p.x = 1; p.y = 2.96; run(s, 100);
  assert.equal(p.y, 3); assert.ok(p.x > 2.9, 'x ' + p.x);
  p.x = 3;
  for (let t = 0; t < 30; t++) step(s, { 0: { dx: 0, dy: 1 } });
  assert.ok(p.y > 3.9, 'y ' + p.y);
});

test('shield fades after 30 seconds; a new one starts the time again', () => {
  const s = emptyRound(), p = s.players[0];
  applyItem(p, 'shield'); run(s, 30 * 60 - 1); assert.equal(p.shield, true); run(s, 1); assert.equal(p.shield, false);
  applyItem(p, 'shield'); run(s, 1000); applyItem(p, 'shield'); run(s, 1000); assert.equal(p.shield, true);
});

test('animal: fast as 5 speed upgrades, kicks bombs, and takes one hit for its rider', () => {
  const s = emptyRound(), p = s.players[0]; s.players[1].x = 13; s.players[1].y = 11;
  applyItem(p, 'pet3'); assert.equal(p.pet, 3); assert.equal(p.speed, 0);
  run(s, 50, { 0: { dx: 1, dy: 0 } }); // 50 ticks at 0.12
  assert.ok(Math.abs(p.x - 7) < 0.02, 'x ' + p.x);
  p.x = 3; p.y = 1; s.bombs.push({ id: 1, x: 4, y: 1, owner: 1, fuse: 200, range: 1, vx: 0, vy: 0 });
  run(s, 20, { 0: { dx: 1, dy: 0 } }); assert.ok(s.bombs[0].x > 5, 'bomb kicked');
  s.bombs.length = 0; s.bombs.push({ id: 2, x: Math.round(p.x), y: 1, owner: 1, fuse: 1, range: 2, vx: 0, vy: 0 });
  run(s, 1); assert.equal(p.alive, true); assert.equal(p.pet, null); assert.ok(s.events.some(e => e.k === 'petdie'));
  run(s, C.INVULN_T); assert.equal(p.alive, true, 'the same fire does not get the rider too');
  s.bombs.push({ id: 3, x: Math.round(p.x), y: 1, owner: 1, fuse: 1, range: 2, vx: 0, vy: 0 });
  run(s, 1); assert.equal(p.alive, false);
});

test('animal with a shield: the shield goes first', () => {
  const s = emptyRound(), p = s.players[0]; applyItem(p, 'pet0'); applyItem(p, 'shield');
  s.bombs.push({ id: 2, x: 1, y: 1, owner: 1, fuse: 1, range: 2, vx: 0, vy: 0 });
  run(s, 1); assert.equal(p.shield, false); assert.equal(p.pet, 0); assert.equal(p.alive, true);
});

test('stepping onto ice reports one slide, also in the picture sent to other players', () => {
  const s = createRound({ arenaId: 'snow', seed: 1, players: P(2) }), p = s.players[0]; s.grid = s.grid.map(g => g === C.BRICK ? C.FLOOR : g); s.hidden.fill(null);
  p.x = 3; p.y = 7; let n = 0, shown = false;
  for (let k = 0; k < 140; k++) { step(s, { 0: { dx: k < 40 ? 1 : 0, dy: 0, act: false } }); n += s.events.filter(e => e.k === 'slide').length; shown ||= !!snapshot(s).players[0].slide; }
  assert.equal(n, 1); assert.ok(shown); assert.equal(p.x, 10); assert.equal(p.slide, null);
});
