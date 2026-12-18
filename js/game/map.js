import { W, H, FLOOR, WALL, BRICK, SPAWNS, ITEM_CHANCE, ITEM_WEIGHTS, PET_COLORS } from './constants.js';
import { createRng } from './rng.js';
import { getArena } from './arenas.js';

export function isPillar(x, y) {
  return x === 0 || y === 0 || x === W - 1 || y === H - 1 || (x % 2 === 0 && y % 2 === 0);
}

export function safeTiles() {
  const out = new Set();
  for (const [sx, sy] of SPAWNS) {
    const dx = sx === 1 ? 1 : -1, dy = sy === 1 ? 1 : -1;
    out.add(sy * W + sx); out.add(sy * W + sx + dx); out.add((sy + dy) * W + sx);
  }
  return out;
}

export function pickItem(r) {
  const total = ITEM_WEIGHTS.reduce((a, [, w]) => a + w, 0);
  let v = r * total;
  for (const [type, w] of ITEM_WEIGHTS) { if (v < w) return type; v -= w; }
  return ITEM_WEIGHTS[0][0];
}

export function generateMap(arenaId, seed) {
  const arena = getArena(arenaId);
  const rand = createRng(seed);
  const grid = new Array(W * H).fill(FLOOR);
  const hidden = new Array(W * H).fill(null);
  const special = arena.special();
  const specialSet = new Set(special.map(s => s.y * W + s.x));
  const safe = safeTiles();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (isPillar(x, y)) { grid[i] = WALL; continue; }
    if (safe.has(i) || specialSet.has(i)) continue;
    if (rand() < arena.density) {
      grid[i] = BRICK;
      if (rand() < ITEM_CHANCE) {
        hidden[i] = pickItem(rand());
        if (hidden[i] === 'pet') hidden[i] += Math.floor(rand() * PET_COLORS); // 'pet0'..'pet4': which rabbit
      }
    }
  }
  return { w: W, h: H, grid, hidden, special };
}
