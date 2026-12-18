import { assetList, hasAsset } from './manifest.js';
// Picture art for arenas, bombs and power-ups (assets/art/<group>/<name>.png|jpg).
// Anything missing simply falls back to the drawn-in-code version.
const arts = new Map(); // 'park/brick' -> { c: canvas|img, w, h }

export function art(key) { return arts.get(key) || null; }

const LIST = {
  shared: ['bomb', 'block', 'blaster', 'item-bomb', 'item-fire', 'item-speed', 'item-kick', 'item-shield', 'item-gun'],
  park: ['floor', 'bg', 'pillar', 'wall', 'brick', 'bush'],
  beach: ['floor', 'bg', 'pillar', 'wall', 'brick'],
  candy: ['floor', 'bg', 'pillar', 'wall', 'brick', 'jelly'],
  snow: ['floor', 'bg', 'pillar', 'wall', 'brick', 'ice'],
  toy: ['floor', 'bg', 'pillar', 'wall', 'brick'],
  lava: ['floor', 'bg', 'pillar', 'wall', 'brick', 'vent'],
};
const FLAT = new Set(['floor', 'bg', 'ice']);
// Solid blocks that look too much like the breakable ones get darkened.
const DARKEN = { 'lava/pillar': 0.45 };
const OUTLINE = new Set(['pillar', 'wall', 'brick', 'block', 'bomb', 'bush']);

// Crop away fully transparent edges so pictures line up with the tiles.
function trim(img) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    if (d[(y * c.width + x) * 4 + 3] > 12) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) return null;
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const o = document.createElement('canvas'); o.width = w; o.height = h;
  o.getContext('2d').drawImage(c, x0, y0, w, h, 0, 0, w, h);
  return { c: o, w, h };
}

// Add a soft dark cartoon outline around a cut-out picture so it stands out from the floor.
function outlined(pic) {
  const k = Math.max(2, Math.round(pic.w * 0.018));
  const o = document.createElement('canvas'); o.width = pic.w + k * 2; o.height = pic.h + k * 2;
  const g = o.getContext('2d');
  const dark = tinted(pic, '#2a1a10', 1);
  g.globalAlpha = 0.7;
  for (let a = 0; a < 16; a++) g.drawImage(dark.c, k + Math.cos(a / 8 * Math.PI) * k, k + Math.sin(a / 8 * Math.PI) * k);
  g.globalAlpha = 1; g.drawImage(pic.c, k, k);
  return { c: o, w: o.width, h: o.height };
}

// A red-tinted copy (used for the bomb's last-second flash).
function tinted(pic, color, alpha) {
  const o = document.createElement('canvas'); o.width = pic.w; o.height = pic.h;
  const g = o.getContext('2d');
  g.drawImage(pic.c, 0, 0);
  g.globalCompositeOperation = 'source-atop'; g.globalAlpha = alpha; g.fillStyle = color; g.fillRect(0, 0, pic.w, pic.h);
  return { c: o, w: pic.w, h: pic.h };
}

async function loadAll() {
  if (typeof Image === 'undefined' || typeof document === 'undefined') return;
  const list = await assetList;
  for (const [group, names] of Object.entries(LIST)) for (const name of names) {
    if (!hasAsset(list, `art/${group}/${name}.${name === 'bg' ? 'jpg' : 'png'}`)) continue;
    const img = new Image();
    img.onload = () => {
      const key = `${group}/${name}`;
      let pic = FLAT.has(name) ? { c: img, w: img.width, h: img.height } : trim(img);
      if (!pic) return;
      if (DARKEN[`${group}/${name}`]) pic = tinted(pic, '#120808', DARKEN[`${group}/${name}`]);
      if (OUTLINE.has(name)) pic = outlined(pic);
      arts.set(key, pic);
      if (key === 'shared/bomb') arts.set('shared/bomb-red', tinted(pic, '#ff3b2f', 0.55));
    };
    img.src = `assets/art/${group}/${name}.${name === 'bg' ? 'jpg' : 'png'}`;
  }
}
loadAll();

// Draw a standing object picture on tile (x, y): full tile wide, feet on the tile's bottom edge.
export function drawObj(ctx, pic, x, y, t, scale = 1, lift = 0, shadow = true) {
  let w = t * scale, h = w * pic.h / pic.w;
  if (h > t * 1.12 * scale) { h = t * 1.12 * scale; w = h * pic.w / pic.h; } // keep tall pictures from covering the row above
  if (shadow) { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(x + t * 0.55, y + t * 0.9, t * 0.5, t * 0.2, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.drawImage(pic.c, x + (t - w) / 2, y + t - h + t * 0.04 - lift, w, h);
}
