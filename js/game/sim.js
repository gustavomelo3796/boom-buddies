// Authoritative game simulation. Runs only on the room host (and in tests).
import * as C from './constants.js';
import { generateMap } from './map.js';
import { nextRand } from './rng.js';

const { W, H, FLOOR, WALL, BRICK, BLOCK } = C;
const inB = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
const idx = (x, y) => y * W + x;
const dirName = (dx, dy) => (dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up');

export function createRound({ arenaId, seed, players }) {
  const map = generateMap(arenaId, seed);
  const tileKind = new Array(W * H).fill(null);
  const tileDir = new Array(W * H).fill(null);
  const vents = [];
  for (const sp of map.special) {
    const i = idx(sp.x, sp.y);
    tileKind[i] = sp.kind;
    if (sp.dir) tileDir[i] = sp.dir;
    if (sp.kind === 'vent') vents.push({ i, offset: sp.offset });
  }
  return {
    tick: 0, phase: 'play', timer: C.ROUND_T, arenaId, rs: (seed ^ 0x9e3779b9) >>> 0,
    grid: map.grid, hidden: map.hidden, items: new Array(W * H).fill(null),
    flame: new Array(W * H).fill(0), burn: new Array(W * H).fill(0),
    tileKind, tileDir, vents,
    bombs: [], bullets: [], nextId: 1,
    players: players.map(pl => {
      const [x, y] = C.SPAWNS[pl.slot];
      return {
        slot: pl.slot, name: pl.name, char: pl.char, outfit: pl.outfit, isBot: !!pl.isBot,
        x, y, dir: 'down', dx: 0, dy: 1, moving: false, alive: true, deadT: 0,
        maxBombs: 1, range: C.START_RANGE, speed: 0, kick: false, shield: false, shieldT: 0, pet: null, invuln: 0, shots: 0,
        slide: null, jump: null, lastTile: idx(x, y), actK: null, actT: 0, gunCd: 0, want: 0, went: null,
      };
    }),
    closing: null, wave: { next: C.WAVE_EVERY, warn: 0, side: null },
    ending: 0, winner: null, champ: null, events: [],
  };
}

const rand = s => nextRand(s);

export function bombAt(s, x, y) {
  return s.bombs.find(b => Math.round(b.x) === x && Math.round(b.y) === y);
}

function passableFor(s, p, tx, ty) {
  if (!inB(tx, ty) || s.grid[idx(tx, ty)] !== FLOOR) return false;
  const b = bombAt(s, tx, ty);
  if (b && !(Math.abs(p.x - b.x) < 1 && Math.abs(p.y - b.y) < 1)) return false;
  return true;
}

// The way ahead is blocked. Guide the player sideways into an opening next to it instead of stopping dead:
// towards the side they already lean to, or (at a pillar) on in the direction they were just running, so turning early works.
function guide(s, p, dx, dy, speed) {
  const cx = Math.round(p.x), cy = Math.round(p.y), off = dx ? p.y - cy : p.x - cx;
  const pillar = inB(cx + dx, cy + dy) && s.grid[idx(cx + dx, cy + dy)] === WALL;
  const ways = [];
  if (Math.abs(off) >= (pillar ? 0.15 : 0.35)) ways.push(Math.sign(off));
  const ran = p.went ? (dx ? p.went[1] : p.went[0]) : 0;
  if (pillar && ran && !p.isBot && !ways.includes(ran)) ways.push(ran);
  for (const n of ways) {
    const sx = dx ? cx : cx + n, sy = dx ? cy + n : cy;
    if (!passableFor(s, p, sx, sy) || !passableFor(s, p, sx + dx, sy + dy)) continue;
    const d = n * Math.min(Math.abs(n - off), speed);
    if (dx) p.y += d; else p.x += d;
    return dx ? [0, n] : [n, 0];
  }
  return null;
}

// Move along one axis. Returns the direction the player really went, or null.
function tryAxis(s, p, dx, dy, speed) {
  const cx = Math.round(p.x), cy = Math.round(p.y), across = dx ? 'y' : 'x', along = dx ? 'x' : 'y';
  const mid = dx ? cy : cx, start = dx ? cx : cy, d = dx || dy;
  const off = p[across] - mid, blocked = !passableFor(s, p, cx + dx, cy + dy);
  if (Math.abs(off) > 1e-6) { // line up with the row first
    if (blocked) return guide(s, p, dx, dy, speed);
    p[across] -= Math.sign(off) * Math.min(Math.abs(off), speed);
    return Math.abs(off) > 0.2 ? (dx ? [0, -Math.sign(off)] : [-Math.sign(off), 0]) : [dx, dy];
  }
  let to = p[along] + d * speed;
  if ((to - start) * d > 0 && blocked) {
    if (Math.abs(p[along] - start) < 1e-6) { maybeKick(s, p, cx + dx, cy + dy, dx, dy); return guide(s, p, dx, dy, speed); }
    to = start;
  }
  p[along] = to; p[across] = mid;
  return [dx, dy];
}

function maybeKick(s, p, tx, ty, dx, dy) {
  if (!p.kick && p.pet == null) return;
  const b = bombAt(s, tx, ty);
  if (b && !b.vx && !b.vy) { b.vx = dx * C.KICK_SPEED; b.vy = dy * C.KICK_SPEED; b.conv = false; s.events.push({ k: 'kick' }); p.actK = 'kick'; p.actT = 18; }
}

/** Squares per tick. Riding an animal is faster than any speed upgrade. */
export const speedOf = p => C.BASE_SPEED + (p.pet != null ? C.PET_SPEED_LVL : p.speed) * C.SPEED_STEP;

/** One tick of walking. (inDx, inDy) is the way to go; (ax, ay) is used when that way is blocked (a second key held). */
export function movePlayer(s, p, inDx, inDy, ax = 0, ay = 0) {
  const speed = speedOf(p);
  const here = idx(Math.round(p.x), Math.round(p.y));
  let dx = inDx, dy = inDy;
  const onIce = s.tileKind[here] === 'ice';
  const centered = Math.abs(p.x - Math.round(p.x)) < 1e-6 && Math.abs(p.y - Math.round(p.y)) < 1e-6;
  // Leaving the ice, keep sliding until the middle of the snow square.
  if (!onIce && centered) p.slide = null;
  if (p.slide) { dx = p.slide[0]; dy = p.slide[1]; ax = ay = 0; }
  if (!p.moving) p.went = null;
  p.moving = false;
  if (dx || dy) {
    // Try the newly pressed axis first so turning at corners feels natural.
    const order = [];
    if (dx && dy) {
      if (p.dx !== 0) order.push([0, dy], [dx, 0]); else order.push([dx, 0], [0, dy]);
    } else order.push([dx, dy]);
    if (ax || ay) order.push([ax, ay]);
    for (const [mx, my] of order) {
      p.dir = dirName(mx, my); p.dx = mx; p.dy = my;
      const went = tryAxis(s, p, mx, my, speed);
      if (went) { p.moving = true; p.went = went; p.dir = dirName(went[0], went[1]); break; } // face the way you really move
    }
    if (!p.moving) { [p.dx, p.dy] = order[0]; p.dir = dirName(p.dx, p.dy); }
    const now = idx(Math.round(p.x), Math.round(p.y));
    if (!p.moving) p.slide = null;
    else if (s.tileKind[now] === 'ice' || p.slide) p.slide = [p.dx, p.dy];
    if (p.slide && s.tileKind[now] !== 'ice') { // off the ice: the slide ends in the middle of the first normal square
      const k = p.dx ? 'x' : 'y', c = Math.round(p[k]);
      if ((p[k] - c) * (p.dx || p.dy) >= -1e-6) { p[k] = c; p.slide = null; }
    }
  }
  // Conveyor belts drift the player without changing where they face.
  const cur = idx(Math.round(p.x), Math.round(p.y));
  if (s.tileKind[cur] === 'conveyor') {
    const [cdx, cdy] = C.DIRS[s.tileDir[cur]];
    // Never fight someone who is stepping across or off the belt; it only carries you along its middle.
    const crossing = p.moving && (cdx ? p.dy : p.dx) !== 0;
    const middle = Math.abs(cdx ? p.y - Math.round(p.y) : p.x - Math.round(p.x)) < 1e-6;
    if (!crossing && middle) tryAxis(s, p, cdx, cdy, C.CONVEYOR_SPEED);
    else if (!p.moving) { // standing a little off the middle: the belt draws you in, then carries you
      const k = cdx ? 'y' : 'x', off = Math.round(p[k]) - p[k];
      p[k] = Math.abs(off) <= C.CONVEYOR_SPEED ? Math.round(p[k]) : p[k] + Math.sign(off) * C.CONVEYOR_SPEED;
    }
  }
}

function placeOrFire(s, p) {
  const cx = Math.round(p.x), cy = Math.round(p.y);
  if (p.shots > 0) {
    if (p.gunCd > 0) return false; // short pause between shots so each one is a separate shot
    p.shots--; p.gunCd = C.GUN_COOLDOWN;
    s.bullets.push({ id: s.nextId++, x: p.x + p.dx * 0.3, y: p.y + p.dy * 0.3, dx: p.dx, dy: p.dy, owner: p.slot });
    s.events.push({ k: 'shot' });
    p.actK = 'shot'; p.actT = 14;
    return true;
  }
  const active = s.bombs.filter(b => b.owner === p.slot).length;
  if (active >= p.maxBombs || bombAt(s, cx, cy) || s.grid[idx(cx, cy)] !== FLOOR) return false;
  s.bombs.push({ id: s.nextId++, x: cx, y: cy, owner: p.slot, fuse: C.FUSE, range: p.range, vx: 0, vy: 0, conv: false });
  s.events.push({ k: 'place', slot: p.slot });
  p.actK = 'place'; p.actT = 14;
  return true;
}

export function applyItem(p, type) {
  if (type.startsWith('pet')) { p.pet = +type.slice(3) || 0; return; } // already riding: just a change of colour, not a second life
  switch (type) {
    case 'bomb': p.maxBombs++; break;
    case 'fire': p.range++; break;
    case 'speed': if (p.speed < C.MAX_SPEED_LVL) p.speed++; break;
    case 'kick': p.kick = true; break;
    case 'shield': p.shield = true; p.shieldT = C.SHIELD_T; break; // one at a time; a new one starts the 30 seconds again
    case 'gun': if (p.shots === 0) p.shots = C.GUN_SHOTS; break;
  }
}

function hit(s, p, unstoppable = false) {
  if (!p.alive || p.jump || p.slot === s.champ) return;
  if (!unstoppable) {
    if (p.invuln > 0) return;
    if (p.shield) { p.shield = false; p.shieldT = 0; p.invuln = C.INVULN_T; s.events.push({ k: 'shield', slot: p.slot }); return; }
    if (p.pet != null) { p.pet = null; p.invuln = C.INVULN_T; s.events.push({ k: 'petdie', slot: p.slot }); return; } // the animal takes the hit
  }
  p.alive = false; p.deadT = 0; p.moving = false; p.pet = null;
  s.events.push({ k: 'die', slot: p.slot });
}

function setFlame(s, i, queue) {
  s.flame[i] = C.FLAME_T;
  s.items[i] = null;
  const x = i % W, y = (i / W) | 0;
  const b = bombAt(s, x, y);
  if (b && b.fuse > 0) { b.fuse = 0; queue.push(b); }
}

function explode(s, b, queue) {
  const bx = Math.round(b.x), by = Math.round(b.y);
  s.bombs.splice(s.bombs.indexOf(b), 1);
  setFlame(s, idx(bx, by), queue);
  for (const [dx, dy] of Object.values(C.DIRS)) {
    for (let r = 1; r <= b.range; r++) {
      const x = bx + dx * r, y = by + dy * r;
      if (!inB(x, y)) break;
      const i = idx(x, y), g = s.grid[i];
      if (g === WALL || g === BLOCK) break;
      if (g === BRICK) {
        if (s.burn[i] === 0) s.burn[i] = C.FLAME_T;
        break;
      }
      setFlame(s, i, queue);
    }
  }
}

function runExplosions(s) {
  const queue = s.bombs.filter(b => b.fuse <= 0);
  let booms = 0;
  while (queue.length) {
    const b = queue.shift();
    if (!s.bombs.includes(b)) continue;
    explode(s, b, queue);
    booms++;
  }
  if (booms) s.events.push({ k: 'boom', n: booms });
}

function bombFree(s, b, tx, ty) {
  if (!inB(tx, ty) || s.grid[idx(tx, ty)] !== FLOOR) return false;
  if (s.bombs.some(o => o !== b && Math.round(o.x) === tx && Math.round(o.y) === ty)) return false;
  if (s.players.some(p => p.alive && !p.jump && Math.round(p.x) === tx && Math.round(p.y) === ty)) return false;
  return true;
}

function moveBombs(s) {
  for (const b of s.bombs) {
    const cx = Math.round(b.x), cy = Math.round(b.y);
    const atCenter = Math.abs(b.x - cx) < 1e-6 && Math.abs(b.y - cy) < 1e-6;
    if (atCenter) {
      const kind = s.tileKind[idx(cx, cy)];
      if (!b.vx && !b.vy && kind === 'conveyor') {
        const [dx, dy] = C.DIRS[s.tileDir[idx(cx, cy)]];
        b.vx = dx * C.CONVEYOR_SPEED; b.vy = dy * C.CONVEYOR_SPEED; b.conv = true;
      } else if (b.conv && kind !== 'conveyor') { b.vx = 0; b.vy = 0; b.conv = false; }
      if (b.vx || b.vy) {
        if (!bombFree(s, b, cx + Math.sign(b.vx), cy + Math.sign(b.vy))) { b.vx = 0; b.vy = 0; b.conv = false; continue; }
      } else continue;
    }
    const tx = Math.round(b.x) + Math.sign(b.vx) * (atCenter ? 1 : 0);
    const ty = Math.round(b.y) + Math.sign(b.vy) * (atCenter ? 1 : 0);
    const targetX = atCenter ? tx : (b.vx > 0 ? Math.ceil(b.x) : b.vx < 0 ? Math.floor(b.x) : b.x);
    const targetY = atCenter ? ty : (b.vy > 0 ? Math.ceil(b.y) : b.vy < 0 ? Math.floor(b.y) : b.y);
    b.x += b.vx; b.y += b.vy;
    if ((b.vx > 0 && b.x >= targetX) || (b.vx < 0 && b.x <= targetX)) b.x = targetX;
    if ((b.vy > 0 && b.y >= targetY) || (b.vy < 0 && b.y <= targetY)) b.y = targetY;
  }
}

function moveBullets(s) {
  const queue = [];
  for (const u of [...s.bullets]) {
    let gone = false;
    for (let k = 0; k < 4 && !gone; k++) {
      u.x += u.dx * C.BULLET_SPEED / 4; u.y += u.dy * C.BULLET_SPEED / 4;
      const tx = Math.round(u.x), ty = Math.round(u.y);
      if (!inB(tx, ty)) { gone = true; break; }
      const i = idx(tx, ty), g = s.grid[i];
      if (g === WALL || g === BLOCK) { gone = true; break; }
      if (g === BRICK) { if (s.burn[i] === 0) s.burn[i] = 1; gone = true; s.events.push({ k: 'crack' }); break; }
      const b = bombAt(s, tx, ty);
      if (b) { b.fuse = 0; queue.push(b); gone = true; break; }
      for (const p of s.players) {
        if (p.slot === u.owner || !p.alive || p.jump) continue;
        if (Math.abs(p.x - u.x) < 0.45 && Math.abs(p.y - u.y) < 0.45) { hit(s, p); gone = true; break; }
      }
    }
    if (gone) s.bullets.splice(s.bullets.indexOf(u), 1);
  }
}

function spiralOrder() {
  const out = [];
  let x0 = 1, y0 = 1, x1 = W - 2, y1 = H - 2;
  while (x0 <= x1 && y0 <= y1) {
    for (let x = x0; x <= x1; x++) out.push(idx(x, y0));
    for (let y = y0 + 1; y <= y1; y++) out.push(idx(x1, y));
    if (y1 > y0) for (let x = x1 - 1; x >= x0; x--) out.push(idx(x, y1));
    if (x1 > x0) for (let y = y1 - 1; y > y0; y--) out.push(idx(x0, y));
    x0++; y0++; x1--; y1--;
  }
  return out;
}

function nextClosing(s) {
  const c = s.closing;
  while (c.i < c.order.length && s.grid[c.order[c.i]] === WALL) c.i++;
  return c.i < c.order.length ? c.order[c.i] : -1;
}

function dropBlock(s) {
  const i = nextClosing(s);
  if (i < 0) return;
  s.closing.i++;
  s.grid[i] = BLOCK; s.items[i] = null; s.hidden[i] = null; s.burn[i] = 0; s.flame[i] = 0;
  const x = i % W, y = (i / W) | 0;
  s.bombs = s.bombs.filter(b => !(Math.round(b.x) === x && Math.round(b.y) === y));
  for (const p of s.players) if (p.alive && Math.round(p.x) === x && Math.round(p.y) === y) hit(s, p, true);
  s.events.push({ k: 'thud' });
}

/** Is this square one of the lines a wave from that side floods? */
export function inWave(side, x, y) {
  const d = { top: y, bottom: H - 1 - y, left: x, right: W - 1 - x }[side];
  return d >= 1 && d <= C.WAVE_ROWS;
}

function updateWave(s) {
  const w = s.wave;
  if (w.warn > 0) {
    if (--w.warn === 0) {
      for (const p of s.players) if (inWave(w.side, Math.round(p.x), Math.round(p.y))) hit(s, p); // a shield saves you, like with fire
      s.events.push({ k: 'wave', side: w.side });
      w.next = C.WAVE_EVERY;
    }
  } else if (--w.next <= 0) {
    w.side = ['top', 'bottom', 'left', 'right'][Math.floor(rand(s) * 4)];
    w.warn = C.WAVE_WARN;
    s.events.push({ k: 'wavewarn', side: w.side });
  }
}

export function ventGlowing(tick, offset) {
  const t = (tick + offset) % C.VENT_CYCLE;
  return t >= C.VENT_CYCLE - C.VENT_WARN;
}

function updateVents(s, queue) {
  for (const v of s.vents) {
    if ((s.tick + v.offset) % C.VENT_CYCLE !== 0) continue;
    const x = v.i % W, y = (v.i / W) | 0;
    if (s.grid[v.i] !== FLOOR) continue;
    setFlame(s, v.i, queue);
    for (const [dx, dy] of Object.values(C.DIRS)) {
      const nx = x + dx, ny = y + dy;
      if (inB(nx, ny) && s.grid[idx(nx, ny)] === FLOOR) setFlame(s, idx(nx, ny), queue);
    }
    s.events.push({ k: 'vent' });
  }
}

function checkJelly(s, p) {
  const cx = Math.round(p.x), cy = Math.round(p.y), here = idx(cx, cy);
  const entered = here !== p.lastTile;
  p.lastTile = here;
  if (!entered || s.tileKind[here] !== 'jelly') return;
  const tx = cx + p.dx * 2, ty = cy + p.dy * 2;
  if (!inB(tx, ty) || s.grid[idx(tx, ty)] !== FLOOR || bombAt(s, tx, ty)) return;
  p.jump = { fx: cx, fy: cy, tx, ty, t: 0 };
  p.slide = null;
  s.events.push({ k: 'bounce' });
}

/**
 * Advance one tick. inputs: { [slot]: { dx, dy, act } } where act is true on the tick the button was pressed.
 */
export function step(s, inputs = {}) {
  s.events = [];
  if (s.phase === 'over') return;
  s.tick++;

  // Clock
  if (s.phase === 'play') {
    if (--s.timer === C.HURRY_T) s.events.push({ k: 'hurry' });
    if (s.timer <= 0) { s.phase = 'closing'; s.timer = 0; s.closing = { order: spiralOrder(), i: 0 }; s.events.push({ k: 'closing' }); }
  } else if (s.phase === 'closing') {
    if (s.tick % C.CLOSE_EVERY === 0) dropBlock(s);
  }

  // Players
  for (const p of s.players) {
    if (!p.alive) { p.deadT++; continue; }
    if (p.invuln > 0) p.invuln--;
    if (p.shield && p.shieldT > 0 && --p.shieldT === 0) { p.shield = false; s.events.push({ k: 'shieldend', slot: p.slot }); }
    if (p.actT > 0 && --p.actT === 0) p.actK = null;
    if (p.gunCd > 0) p.gunCd--;
    const inp = inputs[p.slot] || { dx: 0, dy: 0, act: false };
    if (inp.act) p.want = C.ACT_BUFFER; else if (p.want > 0) p.want--; // a press that comes a moment too early still counts
    if (p.jump) {
      p.jump.t++;
      const k = p.jump.t / C.JUMP_T;
      p.x = p.jump.fx + (p.jump.tx - p.jump.fx) * Math.min(1, k);
      p.y = p.jump.fy + (p.jump.ty - p.jump.fy) * Math.min(1, k);
      if (p.jump.t >= C.JUMP_T) { p.x = p.jump.tx; p.y = p.jump.ty; p.lastTile = idx(p.x, p.y); p.jump = null; }
      continue;
    }
    if (p.want > 0 && placeOrFire(s, p)) p.want = 0;
    const slid = p.slide;
    movePlayer(s, p, inp.dx | 0, inp.dy | 0, inp.ax | 0, inp.ay | 0);
    if (p.slide && !slid) s.events.push({ k: 'slide', slot: p.slot });
    checkJelly(s, p);
    const i = idx(Math.round(p.x), Math.round(p.y));
    if (s.items[i]) { applyItem(p, s.items[i]); s.events.push({ k: 'pickup', item: s.items[i], slot: p.slot }); s.items[i] = null; }
  }

  // Bullets, then bombs
  moveBullets(s);
  moveBombs(s);
  for (const b of s.bombs) b.fuse--;
  const ventQueue = [];
  if (s.vents.length) updateVents(s, ventQueue);
  for (const b of ventQueue) b.fuse = 0;
  runExplosions(s);

  // Flames and burning bricks
  for (let i = 0; i < W * H; i++) {
    if (s.flame[i] > 0) s.flame[i]--;
    if (s.burn[i] > 0 && --s.burn[i] === 0) {
      s.grid[i] = FLOOR; s.items[i] = s.hidden[i]; s.hidden[i] = null;
    }
  }

  if (s.arenaId === 'beach') updateWave(s);

  // Damage from flames
  for (const p of s.players) {
    if (p.alive && s.flame[idx(Math.round(p.x), Math.round(p.y))] > 0) hit(s, p);
  }

  // Round end
  if (s.players.length >= 2) {
    const alive = s.players.filter(p => p.alive);
    if (alive.length <= 1 && !s.ending) s.ending = C.GRACE_T;
    // Every real player is out: nobody waits for the bots to finish, one of them wins now. (gone: left the room)
    if (!s.ending && s.players.some(p => !p.isBot) && alive.every(p => p.isBot || p.gone)) {
      const bots = alive.filter(p => p.isBot);
      if (bots.length) { s.champ = bots[Math.floor(rand(s) * bots.length)].slot; s.ending = C.GRACE_T; }
    }
  } else if (s.players.every(p => !p.alive) && !s.ending) s.ending = C.GRACE_T;
  if (s.ending && --s.ending === 0) {
    const alive = s.players.filter(p => p.alive);
    s.winner = s.champ ?? (alive.length === 1 ? alive[0].slot : -1);
    s.phase = 'over';
    s.events.push({ k: 'roundover', winner: s.winner });
  }
}

export function closingNext(s) {
  return s.closing ? nextClosing(s) : -1;
}

/** Compact, JSON-friendly view of the state for rendering / network. */
export function snapshot(s) {
  const r2 = v => Math.round(v * 100) / 100;
  const items = [], flames = [], burns = [];
  for (let i = 0; i < W * H; i++) {
    if (s.items[i]) items.push([i, s.items[i]]);
    if (s.flame[i]) flames.push(i);
    if (s.burn[i]) burns.push(i);
  }
  return {
    tick: s.tick, phase: s.phase, timer: s.timer, arenaId: s.arenaId,
    grid: s.grid.join(''), items, flames, burns,
    bombs: s.bombs.map(b => [b.id, r2(b.x), r2(b.y), b.fuse, b.owner]),
    bullets: s.bullets.map(u => [u.id, r2(u.x), r2(u.y), u.dx, u.dy]),
    players: s.players.map(p => ({
      slot: p.slot, name: p.name, char: p.char, outfit: p.outfit, x: r2(p.x), y: r2(p.y), dir: p.dir,
      moving: p.moving, alive: p.alive, deadT: p.deadT, shield: p.shield, shieldT: p.shieldT, pet: p.pet, invuln: p.invuln, shots: p.shots,
      maxBombs: p.maxBombs, range: p.range, speed: p.speed, kick: p.kick, jump: p.jump ? p.jump.t / C.JUMP_T : 0,
      act: p.actK ? [p.actK, p.actT] : null, slide: p.slide, went: p.went,
    })),
    closeNext: closingNext(s), wave: s.wave.warn ? [s.wave.side, s.wave.warn / C.WAVE_WARN] : null,
    ending: s.ending, winner: s.winner,
  };
}
