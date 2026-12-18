// Bots: stay out of danger, break bricks, grab power-ups, hunt players. Three levels, see LEVELS.
import * as C from './constants.js';
import { bombAt, inWave, speedOf } from './sim.js';

const { W, H, FLOOR, WALL, BRICK, BLOCK } = C;
const idx = (x, y) => y * W + x;
const D4 = Object.values(C.DIRS);

/** ticks until each tile is on fire (Infinity = safe). extraBomb = hypothetical {x,y,range,fuse}. */
export function dangerMap(s, extraBomb = null, unseen = null) {
  const danger = new Array(W * H).fill(Infinity);
  for (let i = 0; i < W * H; i++) if (s.flame[i] > 0) danger[i] = 0;
  const bombs = s.bombs.filter(b => !unseen || !unseen(b)).map(b => ({ x: Math.round(b.x), y: Math.round(b.y), range: b.range, t: b.fuse }));
  if (extraBomb) bombs.push({ ...extraBomb });
  // Chain reactions: a bomb inside another's blast goes off no later than that one.
  for (let pass = 0; pass < 3; pass++) {
    for (const a of bombs) for (const b of bombs) {
      if (a === b || b.t <= a.t) continue;
      if (blastCovers(s, a, b.x, b.y)) b.t = a.t;
    }
  }
  for (const b of bombs) forBlast(s, b.x, b.y, b.range, i => { danger[i] = Math.min(danger[i], b.t); });
  for (const v of s.vents || []) {
    const t = (s.tick + v.offset) % C.VENT_CYCLE;
    const until = C.VENT_CYCLE - t;
    if (until <= C.VENT_WARN + 40) forBlast(s, v.i % W, (v.i / W) | 0, 1, i => { danger[i] = Math.min(danger[i], until); });
  }
  if (s.arenaId === 'beach' && s.wave.warn > 0) {
    for (let i = 0; i < W * H; i++) if (inWave(s.wave.side, i % W, (i / W) | 0)) danger[i] = Math.min(danger[i], s.wave.warn);
  }
  if (s.closing) {
    let n = 0;
    for (let k = s.closing.i; k < s.closing.order.length && n < 10; k++) {
      const i = s.closing.order[k];
      if (s.grid[i] === WALL) continue;
      danger[i] = Math.min(danger[i], n * C.CLOSE_EVERY);
      n++;
    }
  }
  return danger;
}

function forBlast(s, x, y, range, fn) {
  fn(idx(x, y));
  for (const [dx, dy] of D4) {
    for (let r = 1; r <= range; r++) {
      const nx = x + dx * r, ny = y + dy * r;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) break;
      const g = s.grid[idx(nx, ny)];
      if (g === WALL || g === BLOCK || g === BRICK) break;
      fn(idx(nx, ny));
    }
  }
}

function blastCovers(s, b, x, y) {
  let hitIt = false;
  forBlast(s, b.x, b.y, b.range, i => { if (i === idx(x, y)) hitIt = true; });
  return hitIt;
}

/** BFS over walkable tiles. Returns {dist, prev}. */
function bfs(s, sx, sy, danger, perTile, avoidDanger) {
  const dist = new Array(W * H).fill(-1), prev = new Array(W * H).fill(-1);
  const start = idx(sx, sy);
  dist[start] = 0;
  const q = [start];
  while (q.length) {
    const i = q.shift();
    const x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of D4) {
      let nx = x + dx, ny = y + dy, ni = idx(nx, ny);
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || dist[ni] >= 0) continue;
      if (s.grid[ni] !== FLOOR || bombAt(s, nx, ny)) continue;
      // Ice and tracks move you in ways this simple planner can't predict.
      const kind = s.tileKind[ni];
      if (kind === 'ice' || (kind === 'conveyor' && s.phase !== 'closing')) continue; // in the deathmatch better a track than a wall
      if (kind === 'jelly') {
        // A jelly pad bounces you 2 squares further the way you walked onto it.
        const lx = nx + dx * 2, ly = ny + dy * 2, li = idx(lx, ly);
        if (lx >= 0 && ly >= 0 && lx < W && ly < H && s.grid[li] === FLOOR && !bombAt(s, lx, ly)) {
          if (dist[li] >= 0 || s.tileKind[li] === 'jelly') continue;
          // don't jump into a dead-end pocket you could never bomb your way out of
          let open = 0;
          for (const [ex, ey] of D4) { const ei = idx(lx + ex, ly + ey); if (s.grid[ei] === FLOOR) open++; }
          if (open < 2) continue;
          nx = lx; ny = ly; ni = li;
        }
      }
      const arrive = (dist[i] + 1) * perTile;
      // Never walk into a square that will be burning when we get there.
      if (danger[ni] <= arrive + 20 && danger[ni] >= arrive - perTile - 35) continue;
      if (avoidDanger && danger[ni] !== Infinity) continue;
      dist[ni] = dist[i] + 1; prev[ni] = i;
      q.push(ni);
    }
  }
  return { dist, prev };
}

function firstStep(prev, start, target) {
  let cur = target;
  while (prev[cur] !== -1 && prev[cur] !== start) cur = prev[cur];
  return cur;
}

function stepToward(p, ti) {
  const tx = ti % W, ty = (ti / W) | 0;
  const cx = Math.round(p.x), cy = Math.round(p.y);
  if (tx !== cx) return { dx: Math.sign(tx - cx), dy: 0 };
  if (ty !== cy) return { dx: 0, dy: Math.sign(ty - cy) };
  // Same square: settle on its centre.
  const ox = cx - p.x, oy = cy - p.y;
  if (Math.abs(ox) > 0.02) return { dx: Math.sign(ox), dy: 0 };
  if (Math.abs(oy) > 0.02) return { dx: 0, dy: Math.sign(oy) };
  return { dx: 0, dy: 0 };
}

function clearLine(s, x0, y0, x1, y1) {
  if (x0 !== x1 && y0 !== y1) return false;
  const dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0);
  let x = x0 + dx, y = y0 + dy;
  while (x !== x1 || y !== y1) {
    if (s.grid[idx(x, y)] !== FLOOR || bombAt(s, x, y)) return false;
    x += dx; y += dy;
  }
  return true;
}

// Small repeatable random numbers so each bot behaves differently (no two bots mirroring each other).
function rnd(a, b, c) {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// Better mixed, for small chances asked again every tick (rnd is too uneven for that).
function luck(a, b, c) {
  let h = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b * 31 + c + 7, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d); h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// Each bot has its own personality: how keen it is to bomb, to chase, and to pick up items.
const PERSONALITY = [
  { bomb: 0.35, chase: 1.0, greed: 6, react: 45 },
  { bomb: 0.2, chase: 0.6, greed: 9, react: 60 },
  { bomb: 0.5, chase: 1.4, greed: 4, react: 70 },
  { bomb: 0.28, chase: 0.8, greed: 7, react: 52 },
];
/** How good the bots are. 'extreme' plays at full strength; the others are the same bot with human weaknesses.
 *  late: extra ticks before it notices someone's bomb. bomb, chase, greed: multiply its personality. bombs: most it puts down at once.
 *  traps: attacks the moment someone can't get away. aim: chance per tick to fire when someone is in line.
 *  polite: doesn't bomb a brick while a player stands in the way of the blast.
 *  idle: how often it stops to think. calm: ticks at the start without attacking anyone. */
export const LEVELS = {
  normal: { late: 62, bomb: 0.05, chase: 0.1, greed: 0.2, bombs: 1, traps: false, aim: 0.02, idle: 0.5, calm: 30 * C.TPS, polite: true },
  hard: { late: 35, bomb: 0.15, chase: 0.35, greed: 0.6, bombs: 2, traps: false, aim: 0.08, idle: 0.2, calm: 10 * C.TPS },
  extreme: { late: 0, bomb: 1, chase: 1, greed: 1, bombs: Infinity, traps: true, aim: 1, idle: 0, calm: 0 },
};
// Memory per round: each bot's current plans (where it is fleeing or roaming to, when it may attack again).
const memo = new WeakMap();

export function botInput(s, slot, level = 'extreme') {
  const p = s.players.find(q => q.slot === slot);
  const none = { dx: 0, dy: 0, act: false };
  if (!p || !p.alive || p.jump) return none;
  const cx = Math.round(p.x), cy = Math.round(p.y), me = idx(cx, cy);
  const perTile = Math.ceil(1 / speedOf(p));
  const lv = LEVELS[level] || LEVELS.extreme, pe = PERSONALITY[slot % 4];
  const me_ = { bomb: pe.bomb * lv.bomb, chase: pe.chase * lv.chase, greed: pe.greed * lv.greed, react: pe.react + lv.late }, maxBombs = Math.min(p.maxBombs, lv.bombs), calm = s.tick < lv.calm;
  // Like a person, a bot needs a moment to notice a bomb someone else just put down.
  const danger = dangerMap(s, null, b => b.owner !== slot && C.FUSE - b.fuse < me_.react);
  const enemies = s.players.filter(q => q.alive && q.slot !== slot);
  let mm = memo.get(s); if (!mm) memo.set(s, mm = {});
  const mem = mm[slot] || (mm[slot] = { flee: -1, roam: -1, roamUntil: 0, nextAttack: 0, n: 0, wait: 0, waitAgain: 0 });
  const spots = enemies.map(e => [Math.round(e.x), Math.round(e.y)]);
  // Keep some space: standing on or right beside another player is a bad spot.
  const crowd = i => {
    let c = 0;
    for (const [ex, ey] of spots) { const d = Math.abs(ex - i % W) + Math.abs(ey - ((i / W) | 0)); c += d === 0 ? 10 : d === 1 ? 4 : 0; }
    return c;
  };

  // Two players on one square going the same way look like one: the later one lets the other go first.
  if (s.tick >= mem.waitAgain && enemies.some(e => e.slot < slot && Math.abs(e.x - p.x) + Math.abs(e.y - p.y) < 0.6)) {
    mem.wait = s.tick + perTile + 4; mem.waitAgain = s.tick + perTile * 3;
  }
  const waiting = s.tick < mem.wait;

  // 1. Get out of danger. Pick a safe square once and stick to it; each bot likes different squares,
  //    so two bots in the same place run different ways.
  if (danger[me] !== Infinity) {
    const { dist, prev } = bfs(s, cx, cy, danger, perTile, false);
    const ok = i => i >= 0 && dist[i] >= 0 && danger[i] === Infinity;
    if (!ok(mem.flee)) {
      mem.n++;
      let best = -1, bs = Infinity;
      for (let i = 0; i < W * H; i++) {
        if (!ok(i)) continue;
        const sc = dist[i] + crowd(i) + rnd(i, slot, mem.n) * 3;
        if (sc < bs) { bs = sc; best = i; }
      }
      mem.flee = best;
    }
    if (mem.flee < 0) return { ...stepToward(p, me), act: false };
    if (waiting && danger[me] > (dist[mem.flee] + 1) * perTile + 45) return { ...stepToward(p, me), act: false };
    return { ...stepToward(p, firstStep(prev, me, mem.flee)), act: false };
  }
  mem.flee = -1;

  // 2. Shoot a player in a clear straight line.
  if (p.shots > 0) {
    if (!calm) for (const e of enemies) {
      const ex = Math.round(e.x), ey = Math.round(e.y);
      if ((ex === cx || ey === cy) && Math.abs(ex - cx) + Math.abs(ey - cy) <= 8 && clearLine(s, cx, cy, ex, ey)) {
        const dx = Math.sign(ex - cx), dy = Math.sign(ey - cy);
        if (p.dx === dx && p.dy === dy) return { dx: 0, dy: 0, act: p.gunCd === 0 && (lv.aim >= 1 || luck(s.tick, slot, 9) < lv.aim) };
        return { dx, dy, act: false };
      }
    }
    // No one in line: shoot the nearest brick in a straight line to open paths.
    let best = null;
    for (const [dx, dy] of D4) {
      for (let r = 1; r <= 5; r++) {
        const x = cx + dx * r, y = cy + dy * r, i = idx(x, y);
        if (x < 0 || y < 0 || x >= W || y >= H) break;
        const g = s.grid[i];
        if (g === BRICK) { if (!s.burn[i] && (!best || r < best.r)) best = { dx, dy, r }; break; }
        if (g !== FLOOR || bombAt(s, x, y)) break;
      }
    }
    if (best) {
      if (p.dx === best.dx && p.dy === best.dy) return { dx: 0, dy: 0, act: p.gunCd === 0 };
      return { dx: best.dx, dy: best.dy, act: false };
    }
  }

  // 3. Drop a bomb next to a brick or a player, only with a way out.
  const myBombs = s.bombs.filter(b => b.owner === slot).length;
  let leave = false; // a polite bot looks for another brick when someone stands in the way here
  const centred = Math.abs(p.x - cx) < 0.15 && Math.abs(p.y - cy) < 0.15;
  if (p.shots === 0 && myBombs < maxBombs && centred && !bombAt(s, cx, cy)) {
    let worth = false;
    for (const [dx, dy] of D4) if (s.grid[idx(cx + dx, cy + dy)] === BRICK && !s.burn[idx(cx + dx, cy + dy)]) worth = true;
    // A player in reach of the blast (but not on this very square, or both would just keep bombing each other).
    const inReach = ([ex, ey]) => {
      const d = Math.abs(ex - cx) + Math.abs(ey - cy);
      return d > 0 && d <= p.range && (ex === cx || ey === cy) && clearLine(s, cx, cy, ex, ey);
    };
    const aim = spots.filter(inReach);
    leave = !!lv.polite && worth && aim.length > 0;
    const attack = !calm && aim.length > 0 && (s.tick + slot) % 6 === 0;
    if ((worth && !(lv.polite && aim.length) && (lv.bomb < 1 ? luck : rnd)(s.tick, slot, 3) < me_.bomb) || attack) {
      const d2 = dangerMap(s, { x: cx, y: cy, range: p.range, t: C.FUSE });
      const canEscape = (x, y, pt) => {
        const { dist } = bfs(s, x, y, d2, pt, false);
        for (let i = 0; i < W * H; i++) if (dist[i] > 0 && d2[i] === Infinity && dist[i] * pt < C.FUSE - 30) return true;
        return false;
      };
      // Attack when the timing is right, or at once if it would trap someone.
      const go = (worth && !lv.polite) || (worth && !aim.length) || s.tick >= mem.nextAttack || lv.traps && aim.some(([ex, ey]) => !canEscape(ex, ey, perTile));
      if (go && canEscape(cx, cy, perTile)) {
        if (aim.length) mem.nextAttack = s.tick + Math.round((25 + rnd(s.tick, slot, 5) * 80) / me_.chase);
        return { dx: 0, dy: 0, act: true };
      }
    }
  }

  // Easier bots stop now and then, as if thinking.
  const beat = (s.tick / 45) | 0;
  if (waiting || (s.phase !== 'closing' && luck(beat, slot, 11) < lv.idle)) return { ...stepToward(p, me), act: false };

  // 4. Walk somewhere useful, staying out of future blasts.
  const { dist, prev } = bfs(s, cx, cy, danger, perTile, true);
  // Between attacks, roam to a spot of its own: near the action, but not on top of anyone.
  if (mem.roam < 0 || mem.roam === me || dist[mem.roam] < 0 || s.tick > mem.roamUntil) {
    mem.n++;
    let best = -1, bs = -Infinity;
    for (let i = 0; i < W * H; i++) {
      if (dist[i] < 3) continue;
      const sc = rnd(i, slot, mem.n) * 10 - crowd(i) - Math.abs(dist[i] - 5) * 0.4
        - Math.min(...spots.map(([ex, ey]) => Math.abs(ex - i % W) + Math.abs(ey - ((i / W) | 0))), 20) * 0.9;
      if (sc > bs) { bs = sc; best = i; }
    }
    mem.roam = best; mem.roamUntil = s.tick + 300;
  }
  const ready = !calm && s.tick >= mem.nextAttack && myBombs < maxBombs;
  let target = -1, bestScore = Infinity;
  for (let i = 0; i < W * H; i++) {
    if (dist[i] < 0 || (leave && i === me)) continue;
    const x = i % W, y = (i / W) | 0;
    let score = i === mem.roam ? dist[i] * 0.5 + 6 : Infinity;
    if (s.items[i]) score = Math.min(score, dist[i] - me_.greed);
    if (p.shots > 0) {
      // Hunting with the gun: get in a straight clear line with someone.
      for (const [ex, ey] of spots) {
        const d = Math.abs(ex - x) + Math.abs(ey - y);
        if ((ex === x || ey === y) && d <= 8 && d > 1 && clearLine(s, x, y, ex, ey)) score = Math.min(score, dist[i] - 2);
      }
    } else {
      for (const [dx, dy] of D4) {
        const ni = idx(x + dx, y + dy);
        if (s.grid[ni] === BRICK && !s.burn[ni]) score = Math.min(score, dist[i] + 1);
      }
      // Attacking: line up from a couple of squares away, never on top of the other player.
      if (ready) for (const [ex, ey] of spots) {
        const d = Math.abs(ex - x) + Math.abs(ey - y);
        if ((ex === x || ey === y) && d >= 2 && d <= p.range && clearLine(s, x, y, ex, ey)) score = Math.min(score, (dist[i] + 2) / me_.chase);
      }
    }
    score += crowd(i) + rnd(i, slot, (s.tick / 120) | 0) * 2.5; // personal taste, changes every 2 seconds
    if (score < bestScore) { bestScore = score; target = i; }
  }
  if (target < 0) {
    // Nothing reachable: move toward the nearest enemy area anyway.
    const e = enemies[0];
    if (!e) return none;
    let best = me, bd = Infinity;
    for (let i = 0; i < W * H; i++) if (dist[i] >= 0) {
      const d = Math.abs((i % W) - Math.round(e.x)) + Math.abs(((i / W) | 0) - Math.round(e.y));
      if (d < bd) { bd = d; best = i; }
    }
    target = best;
  }
  if (target === me) return { ...stepToward(p, me), act: false };
  return { ...stepToward(p, firstStep(prev, me, target)), act: false };
}
