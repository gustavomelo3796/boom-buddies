// One standard bot: stays out of danger, breaks bricks, grabs power-ups, hunts players.
import * as C from './constants.js';
import { ventGlowing, bombAt } from './sim.js';

const { W, H, FLOOR, WALL, BRICK, BLOCK } = C;
const idx = (x, y) => y * W + x;
const D4 = Object.values(C.DIRS);

/** ticks until each tile is on fire (Infinity = safe). extraBomb = hypothetical {x,y,range,fuse}. */
export function dangerMap(s, extraBomb = null) {
  const danger = new Array(W * H).fill(Infinity);
  for (let i = 0; i < W * H; i++) if (s.flame[i] > 0) danger[i] = 0;
  const bombs = s.bombs.map(b => ({ x: Math.round(b.x), y: Math.round(b.y), range: b.range, t: b.fuse }));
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
      if (kind === 'ice' || kind === 'conveyor') continue;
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
// Each bot has its own personality: how keen it is to bomb, to chase, and to pick up items.
const PERSONALITY = [
  { bomb: 0.35, chase: 1.0, greed: 6 },
  { bomb: 0.2, chase: 0.6, greed: 9 },
  { bomb: 0.5, chase: 1.4, greed: 4 },
  { bomb: 0.28, chase: 0.8, greed: 7 },
];
// Memory per round: where each bot has been standing, to notice when it is going round in circles.
const memo = new WeakMap();

export function botInput(s, slot) {
  const p = s.players.find(q => q.slot === slot);
  const none = { dx: 0, dy: 0, act: false };
  if (!p || !p.alive || p.jump) return none;
  const cx = Math.round(p.x), cy = Math.round(p.y), me = idx(cx, cy);
  const perTile = Math.ceil(1 / (C.BASE_SPEED + p.speed * C.SPEED_STEP));
  const danger = dangerMap(s);
  const enemies = s.players.filter(q => q.alive && q.slot !== slot);
  const me_ = PERSONALITY[slot % 4];
  let mm = memo.get(s); if (!mm) memo.set(s, mm = {});
  const mem = mm[slot] || (mm[slot] = { visits: new Map(), wander: -1, until: 0 });
  if (s.tick % 30 === 0) { // every half second, remember the square; forget old ones slowly
    mem.visits.set(me, (mem.visits.get(me) || 0) + 1);
    if (s.tick % 600 === 0) mem.visits.clear();
  }
  // Going in circles in the same few squares: wander somewhere new for a few seconds.
  if ((mem.visits.get(me) || 0) > 8 && s.tick > mem.until) {
    mem.visits.clear();
    mem.wander = Math.floor(rnd(s.tick, slot, 7) * W * H); mem.until = s.tick + 240;
  }

  // 1. Get out of danger.
  if (danger[me] !== Infinity) {
    const { dist, prev } = bfs(s, cx, cy, danger, perTile, false);
    let best = -1;
    for (let i = 0; i < W * H; i++) if (dist[i] >= 0 && danger[i] === Infinity && (best < 0 || dist[i] < dist[best])) best = i;
    if (best < 0) return { ...stepToward(p, me), act: false };
    return { ...stepToward(p, best === me ? me : firstStep(prev, me, best)), act: false };
  }

  // 2. Shoot a player in a clear straight line.
  if (p.shots > 0) {
    for (const e of enemies) {
      const ex = Math.round(e.x), ey = Math.round(e.y);
      if ((ex === cx || ey === cy) && Math.abs(ex - cx) + Math.abs(ey - cy) <= 8 && clearLine(s, cx, cy, ex, ey)) {
        const dx = Math.sign(ex - cx), dy = Math.sign(ey - cy);
        if (p.dx === dx && p.dy === dy) return { dx: 0, dy: 0, act: p.gunCd === 0 };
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
  const centred = Math.abs(p.x - cx) < 0.15 && Math.abs(p.y - cy) < 0.15;
  if (p.shots === 0 && myBombs < p.maxBombs && centred && !bombAt(s, cx, cy)) {
    let worth = false;
    for (const [dx, dy] of D4) if (s.grid[idx(cx + dx, cy + dy)] === BRICK && !s.burn[idx(cx + dx, cy + dy)]) worth = true;
    for (const e of enemies) {
      const ex = Math.round(e.x), ey = Math.round(e.y);
      if ((ex === cx || ey === cy) && Math.abs(ex - cx) + Math.abs(ey - cy) <= p.range && clearLine(s, cx, cy, ex, ey)) worth = true;
    }
    if (worth && rnd(s.tick, slot, 3) < me_.bomb) {
      const d2 = dangerMap(s, { x: cx, y: cy, range: p.range, t: C.FUSE });
      const { dist } = bfs(s, cx, cy, d2, perTile, false);
      let escape = false;
      for (let i = 0; i < W * H; i++) if (dist[i] > 0 && d2[i] === Infinity && dist[i] * perTile < C.FUSE - 30) { escape = true; break; }
      if (escape) return { dx: 0, dy: 0, act: true };
    }
  }

  // 4. Walk somewhere useful, staying out of future blasts.
  const { dist, prev } = bfs(s, cx, cy, danger, perTile, true);
  let target = -1, bestScore = Infinity;
  for (let i = 0; i < W * H; i++) {
    if (dist[i] < 0) continue;
    let score = Infinity;
    if (s.items[i]) score = dist[i] - me_.greed;
    else {
      const x = i % W, y = (i / W) | 0;
      if (p.shots > 0) {
        // Hunting with the gun: get in a straight clear line with someone.
        for (const e of enemies) {
          const ex = Math.round(e.x), ey = Math.round(e.y);
          const d = Math.abs(ex - x) + Math.abs(ey - y);
          if ((ex === x || ey === y) && d <= 8 && d > 0 && clearLine(s, x, y, ex, ey)) score = Math.min(score, dist[i] - 2);
          else score = Math.min(score, dist[i] + d * 0.7 + 4);
        }
      } else {
        for (const [dx, dy] of D4) {
          const ni = idx(x + dx, y + dy);
          if (s.grid[ni] === BRICK && !s.burn[ni]) { score = Math.min(score, dist[i] + 1); }
        }
        for (const e of enemies) {
          const ex = Math.round(e.x), ey = Math.round(e.y);
          const d = Math.abs(ex - x) + Math.abs(ey - y);
          if (d <= 2) score = Math.min(score, dist[i] + (3 + d) / me_.chase);
        }
      }
    }
    if (mem.wander >= 0 && s.tick < mem.until) { // wandering: head for the chosen area
      const wx = mem.wander % W, wy = (mem.wander / W) | 0;
      score = Math.min(score, dist[i] * 0.3 + Math.abs((i % W) - wx) + Math.abs(((i / W) | 0) - wy));
    }
    // a little personal randomness (changes every 2 seconds) so bots pick different targets
    score += rnd(i, slot, (s.tick / 120) | 0) * 2.5;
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
