// What a guest sees. Their own character moves at once (the same movement rules run here, then get corrected by the host),
// and everyone else is shown a tenth of a second late so their movement is perfectly even. No DOM here, so it can be tested.
import { movePlayer } from './game/sim.js';
import { getArena } from './game/arenas.js';
import { W, H, TPS, FUSE, FLOOR } from './game/constants.js';

const TICK = 1000 / TPS, DELAY = 6; // ticks shown late for the others

export function createGuestView(slot) {
  let snaps = [], base = null, me = null, world = null, history = [], err = [0, 0];
  let ghosts = [], alias = new Map(), quiet = 0, want = 0, tiles = null, latest = null, shown = null;

  const reset = () => { snaps = []; base = null; me = null; history = []; err = [0, 0]; ghosts = []; alias.clear(); quiet = 0; want = 0; };
  const mine = s => s.players.find(p => p.slot === slot);
  const free = p => p && p.alive && !p.jump;

  function makeWorld(s) {
    if (!tiles || tiles.id !== s.arenaId) {
      tiles = { id: s.arenaId, kind: new Array(W * H).fill(null), dir: new Array(W * H).fill(null) };
      for (const q of getArena(s.arenaId).special()) { tiles.kind[q.y * W + q.x] = q.kind; tiles.dir[q.y * W + q.x] = q.dir || null; }
    }
    world = { grid: Array.from(s.grid, Number), bombs: s.bombs.map(b => ({ x: b[1], y: b[2], vx: 0, vy: 0 })), tileKind: tiles.kind, tileDir: tiles.dir, events: [] };
    for (const g of ghosts) world.bombs.push({ x: g.x, y: g.y, vx: 0, vy: 0 });
  }

  /** A snapshot from the host. ack: [number of our last input it used, for how many ticks]. */
  function add(s, ack, now) {
    const last = snaps[snaps.length - 1];
    if (last && s.tick < last.s.tick) reset();
    if (last && s.tick === last.s.tick) snaps.pop();
    snaps.push({ s, at: now }); if (snaps.length > 40) snaps.shift();
    const o = now - s.tick * TICK;
    base = base == null || base - o > 400 ? o : base + Math.max(-3, (o - base) * 0.02);
    latest = s;
    // our bomb has arrived: the real one takes over from the one shown early
    ghosts = ghosts.filter(g => {
      const real = s.bombs.find(b => b[4] === slot && !alias.has(b[0]) && Math.abs(b[1] - g.x) + Math.abs(b[2] - g.y) < 1.2);
      if (real) alias.set(real[0], g.id);
      return !real && now < g.until;
    });
    makeWorld(s);
    const p = mine(s);
    if (!free(p)) { if (me && p) { err = [0, 0]; } me = null; return; }
    const before = me;
    me = { x: p.x, y: p.y, dir: p.dir, dx: p.dir === 'right' ? 1 : p.dir === 'left' ? -1 : 0, dy: p.dir === 'down' ? 1 : p.dir === 'up' ? -1 : 0, moving: p.moving, went: p.went, slide: p.slide, speed: p.speed, pet: p.pet, kick: false, slot };
    if (ack) { // start from the host's position and redo everything we pressed since then
      const i = history.findIndex(h => h.q === ack[0]);
      if (i >= 0) {
        let run = 0; while (i + run < history.length && history[i + run].q === ack[0]) run++;
        history.splice(0, Math.max(0, i - 1));
        const from = Math.min(i, 1) + Math.min(run, ack[1]);
        for (let k = from; k < history.length; k++) move(history[k]);
      }
    }
    if (before) { // hide the correction by easing it away
      const ex = before.x + err[0] - me.x, ey = before.y + err[1] - me.y;
      err = Math.abs(ex) + Math.abs(ey) > 1.6 ? [0, 0] : [ex, ey];
    } else if (shown && Math.abs(shown.x - me.x) + Math.abs(shown.y - me.y) < 1.2) err = [shown.x - me.x, shown.y - me.y];
  }

  const move = h => movePlayer(world, me, h.dx, h.dy, h.ax, h.ay);

  /** One 60th of a second with this input. Returns true when a bomb was put down early (play its sound). */
  function tick(input, q, pressed, now) {
    if (!me) return false;
    const h = { q, dx: input.dx, dy: input.dy, ax: input.ax, ay: input.ay };
    history.push(h); if (history.length > 180) history.shift();
    if (pressed) want = 9; else if (want > 0) want--;
    let placed = false;
    const p = mine(latest);
    if (want > 0 && p && !p.shots) {
      const x = Math.round(me.x), y = Math.round(me.y);
      const own = latest.bombs.filter(b => b[4] === slot).length + ghosts.length;
      if (own < p.maxBombs && world.grid[y * W + x] === FLOOR && !world.bombs.some(b => Math.round(b.x) === x && Math.round(b.y) === y)) {
        ghosts.push({ id: -now, x, y, t0: now, until: now + 700 }); world.bombs.push({ x, y, vx: 0, vy: 0 });
        want = 0; quiet++; placed = true;
      }
    }
    move(h);
    return placed;
  }

  /** The picture to draw now, or null before the first snapshot. */
  function view(now, dt) {
    if (!latest) return null;
    const t = (now - base) / TICK - DELAY;
    let a = snaps[0].s, b = a;
    for (const q of snaps) { if (q.s.tick <= t) { a = q.s; b = a; } else { b = q.s; break; } }
    const k = b.tick > a.tick ? Math.max(0, Math.min(1, (t - a.tick) / (b.tick - a.tick))) : 0;
    const mix = (p, q) => Math.abs(p - q) > 1.5 ? q : p + (q - p) * k;
    const fade = Math.exp(-dt * 11); err[0] *= fade; err[1] *= fade;
    const players = latest.players.map(p => {
      if (p.slot === slot && me) { shown = { x: me.x + err[0], y: me.y + err[1] }; return { ...p, ...shown, dir: me.dir, moving: me.moving, slide: me.slide }; }
      const u = a.players.find(q => q.slot === p.slot), v = b.players.find(q => q.slot === p.slot);
      const r = u && v && p.alive ? { ...p, x: mix(u.x, v.x), y: mix(u.y, v.y), jump: p.jump && v.jump >= u.jump ? u.jump + (v.jump - u.jump) * k : v.jump } : p;
      if (p.slot === slot) shown = { x: r.x, y: r.y };
      return r;
    });
    const bombs = latest.bombs.map(q => {
      const u = a.bombs.find(z => z[0] === q[0]), v = b.bombs.find(z => z[0] === q[0]);
      return [alias.get(q[0]) ?? q[0], u && v ? mix(u[1], v[1]) : q[1], u && v ? mix(u[2], v[2]) : q[2], q[3], q[4]];
    });
    for (const g of ghosts) bombs.push([g.id, g.x, g.y, FUSE - (now - g.t0) / TICK, slot]);
    const bullets = latest.bullets.map(q => {
      const u = a.bullets.find(z => z[0] === q[0]), v = b.bullets.find(z => z[0] === q[0]);
      return u && v ? [q[0], mix(u[1], v[1]), mix(u[2], v[2]), q[3], q[4]] : q;
    });
    return { ...latest, players, bombs, bullets };
  }

  return { add, tick, view, reset, /** True when the host's "bomb placed" is one we already played. */ heard: () => quiet > 0 && !!quiet-- };
}
