// Draws a snapshot of the match onto a canvas. Works the same for host and guests.
import { W, H, FLOOR, WALL, BRICK, BLOCK, FUSE, DIRS, VENT_CYCLE, VENT_WARN } from '../game/constants.js';
import { getArena } from '../game/arenas.js';
import { drawCharacter, drawPortrait, SLOT_COLORS, CHARACTERS, shade } from './characters.js';
import { art, drawObj } from './art.js';

const OUT = '#2b1d14';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }

// Static special-tile info per arena (same on host and guests).
const specialCache = {};
export function specialTiles(arenaId) {
  if (!specialCache[arenaId]) {
    const kind = new Array(W * H).fill(null), dir = new Array(W * H).fill(null), offset = new Array(W * H).fill(0);
    for (const s of getArena(arenaId).special()) { const i = s.y * W + s.x; kind[i] = s.kind; dir[i] = s.dir || null; offset[i] = s.offset || 0; }
    specialCache[arenaId] = { kind, dir, offset };
  }
  return specialCache[arenaId];
}

export function layout(cw, ch, topBar) {
  const tile = Math.floor(Math.min(cw / W, (ch - topBar) / H));
  const ox = Math.floor((cw - tile * W) / 2);
  const oy = topBar + Math.floor((ch - topBar - tile * H) / 2);
  return { tile, ox, oy };
}

// ---------- tiles ----------
function drawFloor(ctx, pal, x, y, t, i) {
  ctx.fillStyle = (Math.floor(i / W) + i) % 2 ? pal.floorA : pal.floorB;
  ctx.fillRect(x, y, t, t);
}

function drawPillar(ctx, pal, x, y, t, border, arenaId) {
  const pic = art(`${arenaId}/${border ? 'wall' : 'pillar'}`) || (border && art(`${arenaId}/pillar`));
  if (pic) {
    // Candy cubes look like an optical illusion when they overlap: keep each one inside its square.
    if (arenaId === 'candy') { drawFit(ctx, pic, x, y, t, border ? 1 : 0.92); return; }
    drawObj(ctx, pic, x, y, t, border ? 1.02 : 0.96, 0, !border); return;
  }
  const top = border ? shade(pal.border, 25) : pal.wallTop, side = border ? pal.border : pal.wall;
  ctx.fillStyle = side; ctx.fillRect(x, y, t, t);
  ctx.fillStyle = top; ctx.fillRect(x + 2, y + 2, t - 4, t * 0.72);
  ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, t - 1, t - 1);
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x + 4, y + 4, t * 0.3, 3);
}

function drawFit(ctx, pic, x, y, t, k) {
  const sz = t * k, r = Math.min(sz / pic.w, sz / pic.h), w = pic.w * r, h = pic.h * r;
  ctx.drawImage(pic.c, x + (t - w) / 2, y + (t - h) / 2, w, h);
}

function drawBrick(ctx, arenaId, pal, x, y, t, burnK) {
  ctx.save();
  if (burnK > 0) { // breaking: shrink + flash
    const s = 1 - (1 - burnK) * 0.6;
    ctx.translate(x + t / 2, y + t / 2); ctx.scale(s, s); ctx.translate(-x - t / 2, -y - t / 2);
    ctx.globalAlpha = burnK;
  }
  const pic = art(`${arenaId}/brick`);
  if (pic) { if (arenaId === 'candy') drawFit(ctx, pic, x, y, t, 0.86); else drawObj(ctx, pic, x, y, t, 0.9); ctx.restore(); return; }
  const p = t * 0.06;
  switch (arenaId) {
    case 'park': // wooden crate
      rr(ctx, x + p, y + p, t - 2 * p, t - 2 * p, t * 0.08); ctx.fillStyle = pal.brick; ctx.fill(); ctx.strokeStyle = pal.brickLine; ctx.lineWidth = t * 0.06; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + p * 2, y + p * 2); ctx.lineTo(x + t - p * 2, y + t - p * 2); ctx.moveTo(x + t - p * 2, y + p * 2); ctx.lineTo(x + p * 2, y + t - p * 2); ctx.stroke();
      break;
    case 'beach': // sandcastle block
      ctx.fillStyle = pal.brick; ctx.fillRect(x + p, y + t * 0.25, t - 2 * p, t * 0.7);
      for (let k = 0; k < 3; k++) ctx.fillRect(x + p + k * (t - 2 * p) / 3 + 1, y + p, (t - 2 * p) / 3 - 4, t * 0.25);
      ctx.fillStyle = pal.brickLine; ctx.fillRect(x + t * 0.42, y + t * 0.55, t * 0.16, t * 0.4);
      break;
    case 'candy': // chocolate bar
      rr(ctx, x + p, y + p, t - 2 * p, t - 2 * p, t * 0.1); ctx.fillStyle = pal.brick; ctx.fill();
      ctx.fillStyle = shade(pal.brick, 25);
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { rr(ctx, x + p * 2 + a * (t / 2 - p), y + p * 2 + b * (t / 2 - p), t / 2 - p * 2.5, t / 2 - p * 2.5, 3); ctx.fill(); }
      break;
    case 'snow': // gift box
      ctx.fillStyle = pal.brick; ctx.fillRect(x + p, y + p, t - 2 * p, t - 2 * p);
      ctx.fillStyle = pal.brickLine; ctx.fillRect(x + t * 0.42, y + p, t * 0.16, t - 2 * p); ctx.fillRect(x + p, y + t * 0.42, t - 2 * p, t * 0.16);
      circle(ctx, x + t * 0.38, y + t * 0.2, t * 0.1); ctx.fill(); circle(ctx, x + t * 0.62, y + t * 0.2, t * 0.1); ctx.fill();
      break;
    case 'toy': { // letter block
      const cols = ['#e45b5b', '#4aa3ff', '#3ccf6a', '#ffb32c'];
      rr(ctx, x + p, y + p, t - 2 * p, t - 2 * p, t * 0.12); ctx.fillStyle = cols[(x + y) / t % 4 | 0] || pal.brick; ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.font = `bold ${t * 0.5}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('ABCD'[((x / t) + (y / t)) % 4 | 0], x + t / 2, y + t / 2 + 1);
      break;
    }
    default: // metal crate
      rr(ctx, x + p, y + p, t - 2 * p, t - 2 * p, t * 0.08); ctx.fillStyle = pal.brick; ctx.fill(); ctx.strokeStyle = pal.brickLine; ctx.lineWidth = t * 0.07; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + p, y + t / 2); ctx.lineTo(x + t - p, y + t / 2); ctx.stroke();
  }
  ctx.restore();
}

function drawBlock(ctx, x, y, t) {
  const pic = art('shared/block');
  if (pic) { drawObj(ctx, pic, x, y, t, 1.04); return; }
  ctx.fillStyle = '#5c5f66'; ctx.fillRect(x, y, t, t);
  ctx.fillStyle = '#7d8189'; ctx.fillRect(x + 3, y + 3, t - 6, t * 0.7);
  ctx.fillStyle = '#5c5f66';
  for (const [a, b] of [[0.22, 0.22], [0.78, 0.22], [0.22, 0.6], [0.78, 0.6]]) { circle(ctx, x + t * a, y + t * b, t * 0.05); ctx.fill(); }
}

function drawSpecialFloor(ctx, kind, dir, x, y, t, time, glow) {
  switch (kind) {
    case 'ice': {
      const pic = art('snow/ice');
      if (pic) { const q = pic.w / 4, cx = Math.round(x / t) % 4, cy = Math.round(y / t) % 4; ctx.drawImage(pic.c, cx * q, cy * q, q, q, x, y, t, t); break; }
      ctx.fillStyle = '#bfe8ff'; ctx.fillRect(x, y, t, t);
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + t * 0.2, y + t * 0.35); ctx.lineTo(x + t * 0.45, y + t * 0.15); ctx.moveTo(x + t * 0.5, y + t * 0.8); ctx.lineTo(x + t * 0.8, y + t * 0.55); ctx.stroke();
      break;
    }
    case 'jelly': {
      const wob = 1 + Math.sin(time * 5 + x) * 0.05;
      const pic = art('candy/jelly');
      if (pic) { ctx.save(); ctx.translate(x + t / 2, y + t / 2); ctx.scale(wob, 2 - wob); const w = t * 0.95, h = w * pic.h / pic.w; ctx.drawImage(pic.c, -w / 2, -h / 2, w, h); ctx.restore(); break; }
      ctx.save(); ctx.translate(x + t / 2, y + t / 2); ctx.scale(wob, 2 - wob);
      rr(ctx, -t * 0.4, -t * 0.4, t * 0.8, t * 0.8, t * 0.25); ctx.fillStyle = '#5be37a'; ctx.fill(); ctx.strokeStyle = '#2b9a48'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.6)'; rr(ctx, -t * 0.28, -t * 0.3, t * 0.25, t * 0.12, 4); ctx.fill();
      ctx.restore();
      break;
    }
    case 'conveyor': {
      ctx.fillStyle = '#8b6b4a'; ctx.fillRect(x, y + t * 0.12, t, t * 0.76);
      ctx.fillStyle = '#c7c7c7'; ctx.fillRect(x, y + t * 0.18, t, t * 0.08); ctx.fillRect(x, y + t * 0.74, t, t * 0.08);
      const [dx] = DIRS[dir];
      const shift = ((time * 1.8) % 1) * t * 0.5 * dx;
      ctx.fillStyle = '#6b4a2a';
      for (let k = -1; k < 3; k++) { const sx = x + k * t * 0.5 + shift; if (sx > x - t * 0.1 && sx < x + t) ctx.fillRect(Math.max(x, sx), y + t * 0.26, t * 0.1, t * 0.48); }
      ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath();
      const cx = x + t / 2, cy = y + t / 2;
      ctx.moveTo(cx + dx * t * 0.18, cy); ctx.lineTo(cx - dx * t * 0.1, cy - t * 0.14); ctx.lineTo(cx - dx * t * 0.1, cy + t * 0.14); ctx.fill();
      break;
    }
    case 'vent': {
      const pic = art('lava/vent');
      if (pic) {
        const w = t * 0.92, h = w * pic.h / pic.w; ctx.drawImage(pic.c, x + (t - w) / 2, y + (t - h) / 2, w, h);
        if (glow) { ctx.fillStyle = `rgba(255,${120 + 80 * Math.sin(time * 30)},40,.55)`; rr(ctx, x + t * 0.15, y + t * 0.15, t * 0.7, t * 0.7, t * 0.1); ctx.fill(); ctx.fillStyle = 'rgba(255,120,30,.25)'; ctx.fillRect(x - t, y, t * 3, t); ctx.fillRect(x, y - t, t, t * 3); }
        break;
      }
      ctx.fillStyle = '#2a2a2e'; rr(ctx, x + t * 0.1, y + t * 0.1, t * 0.8, t * 0.8, t * 0.12); ctx.fill();
      ctx.fillStyle = glow ? `rgba(255,${120 + 80 * Math.sin(time * 30)},40,1)` : '#7a2a12';
      for (let k = 0; k < 3; k++) ctx.fillRect(x + t * 0.2, y + t * (0.24 + k * 0.2), t * 0.6, t * 0.09);
      if (glow) { ctx.fillStyle = 'rgba(255,120,30,.25)'; ctx.fillRect(x - t, y, t * 3, t); ctx.fillRect(x, y - t, t, t * 3); }
      break;
    }
  }
}

function drawBush(ctx, x, y, t, alpha) {
  ctx.save(); ctx.globalAlpha = alpha;
  const pic = art('park/bush');
  if (pic) { drawObj(ctx, pic, x, y, t, 1.15, 0, false); ctx.restore(); return; }
  const cols = ['#2e8b3d', '#3aa64a', '#4cbf5b'];
  for (const [a, b, r, c] of [[0.25, 0.55, 0.32, 0], [0.75, 0.55, 0.32, 0], [0.5, 0.35, 0.36, 1], [0.35, 0.3, 0.22, 2], [0.68, 0.32, 0.2, 2]]) {
    circle(ctx, x + t * a, y + t * b - t * 0.15, t * r); ctx.fillStyle = cols[c]; ctx.fill();
  }
  ctx.restore();
}

// ---------- items ----------
export function drawItem(ctx, type, cx, cy, s, time = 0) {
  const bob = Math.sin(time * 4) * s * 0.03;
  const ipic = art('shared/item-' + type);
  if (ipic) { const w = s * 0.86, h = w * ipic.h / ipic.w; ctx.drawImage(ipic.c, cx - w / 2, cy + bob - h / 2, w, h); return; }
  ctx.save(); ctx.translate(cx, cy + bob);
  const bgs = { bomb: '#3d6be0', fire: '#e8572a', speed: '#2bb36a', kick: '#9b4dff', shield: '#2ab7d9', gun: '#e0a21b' };
  rr(ctx, -s * 0.4, -s * 0.4, s * 0.8, s * 0.8, s * 0.14); ctx.fillStyle = bgs[type] || '#888'; ctx.fill();
  ctx.lineWidth = s * 0.05; ctx.strokeStyle = '#fff'; ctx.stroke();
  ctx.lineWidth = Math.max(1.5, s * 0.04); ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
  switch (type) {
    case 'bomb':
      circle(ctx, 0, s * 0.04, s * 0.2); ctx.fillStyle = '#222'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(s * 0.1, -s * 0.12); ctx.quadraticCurveTo(s * 0.2, -s * 0.28, s * 0.28, -s * 0.22); ctx.strokeStyle = '#f2d14b'; ctx.lineWidth = s * 0.05; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = `bold ${s * 0.26}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('+', -s * 0.2, -s * 0.2);
      break;
    case 'fire':
      ctx.beginPath(); ctx.moveTo(0, -s * 0.3); ctx.quadraticCurveTo(s * 0.28, 0, s * 0.14, s * 0.24); ctx.quadraticCurveTo(0, s * 0.32, -s * 0.14, s * 0.24); ctx.quadraticCurveTo(-s * 0.28, 0, 0, -s * 0.3);
      ctx.fillStyle = '#ffd84a'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -s * 0.06); ctx.quadraticCurveTo(s * 0.12, s * 0.1, 0, s * 0.22); ctx.quadraticCurveTo(-s * 0.12, s * 0.1, 0, -s * 0.06); ctx.fillStyle = '#ff7a1a'; ctx.fill();
      break;
    case 'speed':
      ctx.beginPath(); ctx.moveTo(s * 0.06, -s * 0.3); ctx.lineTo(-s * 0.16, s * 0.04); ctx.lineTo(0, s * 0.04); ctx.lineTo(-s * 0.06, s * 0.3); ctx.lineTo(s * 0.18, -s * 0.06); ctx.lineTo(s * 0.02, -s * 0.06); ctx.closePath();
      ctx.fillStyle = '#fff36b'; ctx.fill(); ctx.stroke();
      break;
    case 'kick':
      ctx.beginPath(); ctx.moveTo(-s * 0.16, -s * 0.28); ctx.lineTo(-s * 0.02, -s * 0.28); ctx.lineTo(-s * 0.02, s * 0.04); ctx.lineTo(s * 0.26, s * 0.08); ctx.lineTo(s * 0.26, s * 0.24); ctx.lineTo(-s * 0.18, s * 0.24); ctx.closePath();
      ctx.fillStyle = '#ff9a3c'; ctx.fill(); ctx.stroke();
      break;
    case 'shield':
      ctx.beginPath(); ctx.moveTo(0, -s * 0.3); ctx.lineTo(s * 0.24, -s * 0.2); ctx.quadraticCurveTo(s * 0.22, s * 0.18, 0, s * 0.3); ctx.quadraticCurveTo(-s * 0.22, s * 0.18, -s * 0.24, -s * 0.2); ctx.closePath();
      ctx.fillStyle = '#e9fbff'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -s * 0.2); ctx.lineTo(0, s * 0.2); ctx.moveTo(-s * 0.15, -s * 0.05); ctx.lineTo(s * 0.15, -s * 0.05); ctx.strokeStyle = '#2ab7d9'; ctx.lineWidth = s * 0.06; ctx.stroke();
      break;
    case 'gun': // friendly toy blaster
      ctx.fillStyle = '#ff5a8a';
      rr(ctx, -s * 0.26, -s * 0.14, s * 0.46, s * 0.18, s * 0.05); ctx.fill(); ctx.stroke();
      rr(ctx, -s * 0.2, -s * 0.02, s * 0.13, s * 0.26, s * 0.04); ctx.fill(); ctx.stroke();
      circle(ctx, s * 0.24, -s * 0.05, s * 0.06); ctx.fillStyle = '#5be0ff'; ctx.fill(); ctx.stroke();
      break;
  }
  ctx.restore();
}

// Where the fuse tip sits in the bomb picture (fraction of width from centre, fraction of height from top).
const BOMB_FUSE = [0.3, 0.07];

function drawBomb(ctx, cx, cy, t, fuse, time) {
  const k = fuse / FUSE;
  const pulse = 1 + Math.sin(time * (k < 0.3 ? 30 : 12)) * 0.06;
  const r = t * 0.34 * pulse;
  const bpic = art('shared/bomb');
  if (bpic) {
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(cx, cy + t * 0.32, t * 0.3, t * 0.1, 0, 0, Math.PI * 2); ctx.fill();
    const red = k < 0.3 && Math.sin(time * 30) > 0 && art('shared/bomb-red');
    const w = t * 0.86 * pulse, h = w * bpic.h / bpic.w, top = cy + t * 0.38 - h;
    ctx.drawImage((red || bpic).c, cx - w / 2, top, w, h);
    const sp = t * (0.07 + Math.random() * 0.05);
    circle(ctx, cx + w * BOMB_FUSE[0], top + h * BOMB_FUSE[1], sp); ctx.fillStyle = Math.random() < 0.5 ? '#ffd84a' : '#ff7a1a'; ctx.fill();
    return;
  }
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(cx, cy + t * 0.3, t * 0.3, t * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  circle(ctx, cx, cy + t * 0.04, r);
  const g = ctx.createRadialGradient(cx - r * 0.4, cy - r * 0.35, r * 0.1, cx, cy, r);
  g.addColorStop(0, k < 0.3 && Math.sin(time * 30) > 0 ? '#ff6a5a' : '#5a5f7a'); g.addColorStop(1, '#14161f');
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = OUT; ctx.stroke();
  ctx.fillStyle = '#8a8fa8'; ctx.fillRect(cx - t * 0.07, cy - r - t * 0.02, t * 0.14, t * 0.1);
  ctx.beginPath(); ctx.moveTo(cx, cy - r - t * 0.02); ctx.quadraticCurveTo(cx + t * 0.12, cy - r - t * 0.14, cx + t * 0.18, cy - r - t * 0.1);
  ctx.strokeStyle = '#d9b56b'; ctx.lineWidth = 3; ctx.stroke();
  const sp = t * (0.08 + Math.random() * 0.05);
  circle(ctx, cx + t * 0.18, cy - r - t * 0.1, sp); ctx.fillStyle = Math.random() < 0.5 ? '#ffd84a' : '#ff7a1a'; ctx.fill();
}

function drawFlame(ctx, x, y, t, time, i, flameSet) {
  const f = 0.9 + Math.sin(time * 40 + i) * 0.07;
  const cx = x + t / 2, cy = y + t / 2;
  // Connect to neighbouring flame squares so blasts look like one cross.
  const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const layers = [['#e8401a', 0.48], ['#ff8a1a', 0.38], ['#ffd23f', 0.26], ['#fff8d0', 0.13]];
  for (const [col, r] of layers) {
    ctx.fillStyle = col;
    const rr2 = t * r * f;
    ctx.beginPath(); ctx.arc(cx, cy, rr2, 0, Math.PI * 2); ctx.fill();
    for (const [dx, dy] of nb) {
      const j = i + dx + dy * W;
      if (!flameSet.has(j)) continue;
      if (dx) ctx.fillRect(dx > 0 ? cx : cx - t / 2, cy - rr2, t / 2, rr2 * 2);
      else ctx.fillRect(cx - rr2, dy > 0 ? cy : cy - t / 2, rr2 * 2, t / 2);
    }
  }
}

// Darken bright floors a little so blocks stand out.
const PLAIN_FLOOR = new Set(['candy']);
const FLOOR_TINT = { beach: 'rgba(150,95,40,.28)', snow: 'rgba(60,100,160,.16)', candy: 'rgba(160,60,110,.12)' };

// ---------- the whole scene ----------
/**
 * view: { snap, meSlot, time, effects } ; returns nothing.
 */
export function drawWorld(ctx, cw, chh, view) {
  const { snap, meSlot, time } = view;
  const arena = getArena(snap.arenaId), pal = arena.palette;
  const top = view.topBar;
  const { tile: t, ox, oy } = layout(cw, chh, top);
  const sp = specialTiles(snap.arenaId);

  // background
  const bgPic = art(`${snap.arenaId}/bg`);
  if (bgPic) {
    const k = Math.max(cw / bgPic.w, chh / bgPic.h), w = bgPic.w * k, h = bgPic.h * k;
    ctx.drawImage(bgPic.c, (cw - w) / 2, (chh - h) / 2, w, h);
  } else {
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, cw, chh);
    ctx.fillStyle = 'rgba(255,255,255,.12)';
    for (let k = 0; k < 12; k++) { circle(ctx, ((k * 263 + time * 8) % (cw + 200)) - 100, top + ((k * 97) % Math.max(1, chh - top)), 30 + (k % 3) * 18); ctx.fill(); }
  }
  ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(ox + 6, oy + 8, t * W, t * H);

  const grid = snap.grid;
  const burns = new Set(snap.burns);
  // floors
  // Candy Land: a plain two-tone floor reads much more clearly than its busy picture.
  const floorPic = PLAIN_FLOOR.has(snap.arenaId) ? null : art(`${snap.arenaId}/floor`);
  if (floorPic) ctx.drawImage(floorPic.c, ox, oy, t * W, t * H);
  if (floorPic && FLOOR_TINT[snap.arenaId]) { ctx.fillStyle = FLOOR_TINT[snap.arenaId]; ctx.fillRect(ox, oy, t * W, t * H); }
  for (let i = 0; i < W * H; i++) {
    const x = ox + (i % W) * t, y = oy + Math.floor(i / W) * t;
    if (grid[i] === '1' && !isBorder(i)) { /* pillar drawn later */ }
    if (floorPic) { if ((Math.floor(i / W) + i) % 2) { ctx.fillStyle = 'rgba(0,0,0,.05)'; ctx.fillRect(x, y, t, t); } }
    else drawFloor(ctx, pal, x, y, t, i);
    if (sp.kind[i] && sp.kind[i] !== 'bush') {
      const glow = sp.kind[i] === 'vent' && ((snap.tick + sp.offset[i]) % VENT_CYCLE) >= VENT_CYCLE - VENT_WARN;
      drawSpecialFloor(ctx, sp.kind[i], sp.dir[i], x, y, t, time, glow);
    }
  }
  // closing warning
  if (snap.closeNext >= 0) {
    const x = ox + (snap.closeNext % W) * t, y = oy + Math.floor(snap.closeNext / W) * t;
    ctx.fillStyle = `rgba(0,0,0,${0.25 + 0.15 * Math.sin(time * 20)})`; ctx.fillRect(x, y, t, t);
  }
  // wave warning
  if (snap.wave) {
    ctx.fillStyle = `rgba(40,140,255,${0.25 + 0.2 * Math.sin(time * 14)})`;
    const side = snap.wave;
    if (side === 'top') ctx.fillRect(ox + t, oy + t, t * (W - 2), t);
    if (side === 'bottom') ctx.fillRect(ox + t, oy + t * (H - 2), t * (W - 2), t);
    if (side === 'left') ctx.fillRect(ox + t, oy + t, t, t * (H - 2));
    if (side === 'right') ctx.fillRect(ox + t * (W - 2), oy + t, t, t * (H - 2));
  }
  for (const fx of view.effects.waves) {
    const k = fx.t / 0.6, side = fx.side;
    ctx.fillStyle = `rgba(120,200,255,${0.7 * (1 - k)})`;
    if (side === 'top' || side === 'bottom') ctx.fillRect(ox + t, oy + (side === 'top' ? t : t * (H - 3)), t * (W - 2), t * 2);
    else ctx.fillRect(ox + (side === 'left' ? t : t * (W - 3)), oy + t, t * 2, t * (H - 2));
  }
  // items
  for (const [i, type] of snap.items) drawItem(ctx, type, ox + (i % W) * t + t / 2, oy + Math.floor(i / W) * t + t / 2, t, time + i);

  // Sort everything that stands up by row for a simple depth effect.
  const drawables = [];
  for (let i = 0; i < W * H; i++) {
    const g = grid[i];
    if (g === '0') continue;
    drawables.push({ y: Math.floor(i / W), z: 0, fn: () => {
      const x = ox + (i % W) * t, y = oy + Math.floor(i / W) * t;
      if (g === '1') drawPillar(ctx, pal, x, y, t, isBorder(i), snap.arenaId);
      else if (g === '2') drawBrick(ctx, snap.arenaId, pal, x, y, t, burns.has(i) ? 0.5 + 0.5 * Math.sin(time * 40) : 0);
      else if (g === '3') drawBlock(ctx, x, y, t);
    } });
  }
  for (const b of snap.bombs) drawables.push({ y: b[2], z: 1, fn: () => drawBomb(ctx, ox + b[1] * t + t / 2, oy + b[2] * t + t / 2, t, b[3], time) });
  // Out of the round (or just watching): you can faintly see who is hiding in a bush.
  const spectator = !snap.players.some(q => q.slot === meSlot && q.alive);
  for (const p of snap.players) {
    if (!p.alive && p.deadT > 70) continue;
    const i = Math.round(p.y) * W + Math.round(p.x);
    const hidden = sp.kind[i] === 'bush' && p.slot !== meSlot && p.alive && !p.jump;
    if (hidden && !spectator) continue;
    drawables.push({ y: p.y + 0.01, z: 2, fn: () => drawPlayer(ctx, p, ox, oy, t, time, p.slot === meSlot) });
  }
  drawables.sort((a, b) => a.y - b.y || a.z - b.z);
  for (const d of drawables) d.fn();

  // bushes on top (see-through for yourself)
  for (let i = 0; i < W * H; i++) {
    if (sp.kind[i] !== 'bush') continue;
    const mine = snap.players.find(p => p.slot === meSlot && p.alive && Math.round(p.y) * W + Math.round(p.x) === i);
    const peek = spectator && snap.players.some(p => p.alive && Math.round(p.y) * W + Math.round(p.x) === i);
    drawBush(ctx, ox + (i % W) * t, oy + Math.floor(i / W) * t, t, mine ? 0.55 : peek ? 0.82 : 1);
  }
  // flames
  const flameSet = new Set(snap.flames);
  for (const i of snap.flames) drawFlame(ctx, ox + (i % W) * t, oy + Math.floor(i / W) * t, t, time, i, flameSet);
  // bullets
  for (const u of snap.bullets) {
    const x = ox + u[1] * t + t / 2, y = oy + u[2] * t + t / 2;
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(u[4], u[3]));
    ctx.fillStyle = 'rgba(91,224,255,.35)'; rr(ctx, -t * 0.45, -t * 0.12, t * 0.6, t * 0.24, t * 0.12); ctx.fill();
    ctx.fillStyle = '#fff'; rr(ctx, -t * 0.12, -t * 0.08, t * 0.3, t * 0.16, t * 0.08); ctx.fill();
    ctx.restore();
  }
  // particles
  for (const fx of view.effects.puffs) {
    const k = fx.t / fx.life;
    ctx.globalAlpha = 1 - k; ctx.fillStyle = fx.color;
    circle(ctx, ox + fx.x * t + t / 2, oy + fx.y * t + t / 2 - k * t * 0.8, t * 0.15 * (1 + k)); ctx.fill();
  }
  ctx.globalAlpha = 1;
  return { t, ox, oy };
}

function isBorder(i) {
  const x = i % W, y = Math.floor(i / W);
  return x === 0 || y === 0 || x === W - 1 || y === H - 1;
}

const DIR_V = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

// Toy blaster held in front of the character, with a muzzle flash right after a shot.
function drawGun(ctx, p, cx, footY, t) {
  const v = DIR_V[p.dir] || [0, 1];
  const recoil = p.act && p.act[0] === 'shot' ? Math.pow(p.act[1] / 14, 2) : 0;
  const gx = cx + v[0] * t * (0.42 - recoil * 0.15) + (v[0] ? 0 : t * 0.28);
  const gy = footY - t * 0.55 + v[1] * t * 0.05;
  const pic = art('shared/blaster');
  ctx.save(); ctx.translate(gx, gy);
  if (v[0] < 0) ctx.scale(-1, 1);
  if (v[1]) ctx.rotate(v[1] * Math.PI / 2 * 0.6);
  if (pic) { const w = t * 0.5, h = w * pic.h / pic.w; ctx.drawImage(pic.c, -w / 2, -h / 2, w, h); }
  else drawItem(ctx, 'gun', 0, 0, t * 0.5, 0);
  if (recoil > 0.3) { // muzzle flash
    ctx.fillStyle = '#fff7b0'; drawStar(ctx, t * 0.32, -t * 0.02, t * 0.14 * recoil, '#ffe25a');
  }
  ctx.restore();
}

function drawPlayer(ctx, p, ox, oy, t, time, isMe) {
  const cx = ox + p.x * t + t / 2;
  let footY = oy + p.y * t + t * 0.88;
  const jumpH = p.jump ? Math.sin(Math.PI * p.jump) * t * 0.9 : 0;
  // shadow + player color ring
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(cx, footY - t * 0.02, t * 0.32 * (1 - jumpH / t * 0.4), t * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = SLOT_COLORS[p.slot]; ctx.lineWidth = Math.max(2, t * 0.06);
  ctx.beginPath(); ctx.ellipse(cx, footY - t * 0.02, t * 0.34, t * 0.12, 0, 0, Math.PI * 2); ctx.stroke();
  if (!p.alive) {
    const k = Math.min(1, p.deadT / 70);
    drawCharacter(ctx, p.char, p.outfit, cx, footY, t, p.dir, time, { dead: k });
    if (k > 0.25 && k < 0.95) { // dizzy stars where the head landed
      const side = p.dir === 'left' ? 1 : p.dir === 'right' ? -1 : 0;
      const hx = cx + side * t * 0.9, hy = footY - (side ? t * 0.35 : t * 1.0);
      ctx.save(); ctx.globalAlpha = k > 0.75 ? (0.95 - k) / 0.2 : 1;
      for (let n = 0; n < 3; n++) {
        const a = time * 6 + n * 2.1;
        drawStar(ctx, hx + Math.cos(a) * t * 0.32, hy + Math.sin(a) * t * 0.1, t * 0.09, '#ffd84a');
      }
      ctx.restore();
    }
    return;
  }
  if (p.invuln > 0 && Math.floor(time * 16) % 2 === 0) return;
  // dust puffs behind running feet
  if (p.moving && p.speed >= 2 && !p.jump) {
    const back = DIR_V[p.dir] || [0, 0];
    for (let n = 0; n < 2; n++) {
      const k = (time * 3 + n * 0.5) % 1;
      ctx.fillStyle = `rgba(255,255,255,${0.45 * (1 - k)})`;
      circle(ctx, cx - back[0] * t * (0.25 + k * 0.35), footY - back[1] * t * (0.2 + k * 0.3) - k * t * 0.12, t * (0.06 + k * 0.08)); ctx.fill();
    }
  }
  const holdGun = p.shots > 0 || (p.act && p.act[0] === 'shot');
  if (holdGun && p.dir === 'up') drawGun(ctx, p, cx, footY - jumpH, t);
  drawCharacter(ctx, p.char, p.outfit, cx, footY - jumpH, t, p.dir, time, { moving: p.moving, speed: p.speed, act: p.act, walkDist: p.x + p.y });
  if (holdGun && p.dir !== 'up') drawGun(ctx, p, cx, footY - jumpH, t);
  if (p.shield) {
    const r = t * 0.62;
    circle(ctx, cx, footY - jumpH - t * 0.6, r);
    const g = ctx.createRadialGradient(cx - r * 0.3, footY - jumpH - t * 0.8, r * 0.1, cx, footY - jumpH - t * 0.6, r);
    g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(0.8, 'rgba(91,224,255,.18)'); g.addColorStop(1, 'rgba(91,224,255,.55)');
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(160,240,255,.9)'; ctx.lineWidth = 2; ctx.stroke();
  }
  if (isMe) { // little arrow above your own head
    const y = footY - jumpH - t * 1.55 + Math.sin(time * 6) * 3;
    ctx.fillStyle = SLOT_COLORS[p.slot]; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx - t * 0.13, y); ctx.lineTo(cx + t * 0.13, y); ctx.lineTo(cx, y + t * 0.15); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}

// ---------- HUD ----------
export function drawHud(ctx, cw, top, snap, stars, roundsToWin, time) {
  ctx.fillStyle = 'rgba(20,24,48,.88)'; ctx.fillRect(0, 0, cw, top);
  const n = snap.players.length;
  const timerW = Math.min(150, cw * 0.18);
  const chipW = (cw - timerW - 16) / 4;
  // timer
  const sec = Math.ceil(snap.timer / 60);
  const txt = snap.phase === 'closing' ? '!!' : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  const tx = cw / 2;
  rr(ctx, tx - timerW / 2, 4, timerW, top - 8, 10);
  ctx.fillStyle = snap.phase === 'play' ? '#2c3570' : '#b8262b'; ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `bold ${Math.floor(top * 0.42)}px "Baloo 2", system-ui, sans-serif`;
  ctx.fillText(txt, tx, top * (snap.phase === 'play' ? 0.52 : 0.6));
  if (snap.phase !== 'play') { ctx.font = `bold ${Math.floor(top * 0.2)}px system-ui, sans-serif`; ctx.fillText(snap.phase === 'overtime' ? 'OVERTIME' : 'WALLS CLOSING', tx, top * 0.22); }
  // player chips: slots 0,1 left of the timer, 2,3 right
  for (let k = 0; k < 4; k++) {
    const p = snap.players.find(q => q.slot === k);
    const x = k < 2 ? 4 + k * chipW : tx + timerW / 2 + 4 + (k - 2) * chipW;
    rr(ctx, x, 4, chipW - 6, top - 8, 10);
    ctx.fillStyle = p ? (p.alive ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.35)') : 'rgba(255,255,255,.04)'; ctx.fill();
    ctx.strokeStyle = SLOT_COLORS[k]; ctx.lineWidth = 2; ctx.stroke();
    if (!p) continue;
    const ps = top - 12;
    ctx.save(); rr(ctx, x + 4, 6, ps, ps, 8); ctx.clip();
    ctx.fillStyle = CHARACTERS[p.char].color; ctx.fillRect(x + 4, 6, ps, ps);
    drawPortrait(ctx, p.char, p.outfit, x + 4 + ps / 2, 6, ps * 0.8);
    ctx.restore();
    if (!p.alive) { ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(x + 4, 6, ps, ps); ctx.fillStyle = '#fff'; ctx.font = `bold ${ps * 0.5}px sans-serif`; ctx.fillText('✕', x + 4 + ps / 2, 6 + ps / 2); }
    const lx = x + ps + 10, avail = chipW - ps - 20;
    ctx.textAlign = 'left'; ctx.fillStyle = '#fff';
    ctx.font = `bold ${Math.floor(top * 0.26)}px system-ui, sans-serif`;
    ctx.fillText(fit(ctx, p.name, avail), lx, top * 0.3);
    // stars
    const st = stars[k] || 0;
    for (let s2 = 0; s2 < roundsToWin; s2++) drawStar(ctx, lx + 8 + s2 * 15, top * 0.62, 6, s2 < st ? '#ffd23f' : 'rgba(255,255,255,.25)');
    // stats (only if room)
    if (avail > 120) {
      ctx.font = `${Math.floor(top * 0.2)}px system-ui, sans-serif`; ctx.fillStyle = '#cfe0ff';
      let s = `💣${p.maxBombs} 🔥${p.range} 👟${p.speed}`;
      if (p.kick) s += ' 🦶'; if (p.shield) s += ' 🛡️'; if (p.shots) s += ` 🔫${p.shots}`;
      ctx.fillText(fit(ctx, s, avail - roundsToWin * 15 - 4), lx + roundsToWin * 15 + 4, top * 0.64);
    }
  }
}

// Phone layout: timer on the arena's top wall, two player cards in each side column.
export function drawHudSide(ctx, cw, ch, a, safe, snap, stars, roundsToWin, time) {
  const { t, ox, oy } = a;
  // timer pill over the top wall
  const sec = Math.ceil(snap.timer / 60);
  const txt = snap.phase === 'closing' ? '!!' : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  const pw = t * 3.4, ph = t * 0.9, px = ox + (W * t - pw) / 2, py = oy + t * 0.05;
  rr(ctx, px, py, pw, ph, ph / 2);
  ctx.fillStyle = snap.phase === 'play' ? 'rgba(30,40,90,.92)' : 'rgba(190,35,40,.95)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const label = snap.phase === 'overtime' ? 'OVERTIME ' : snap.phase === 'closing' ? 'CLOSING ' : '';
  ctx.font = `bold ${Math.floor(ph * 0.62)}px "Baloo 2", system-ui, sans-serif`;
  ctx.fillText(fit(ctx, label + txt, pw - 10), px + pw / 2, py + ph * 0.55);
  // side columns
  const colL = [safe.left + 6, ox - 6], colR = [ox + W * t + 6, cw - safe.right - 6];
  const chipH = Math.round(Math.min(58, Math.max(40, ch * 0.13)));
  for (let k = 0; k < 4; k++) {
    const [x0, x1] = k < 2 ? colL : colR;
    const w = x1 - x0;
    if (w < 40) continue;
    const y = Math.max(6, safe.top + 6) + (k % 2) * (chipH + 6);
    drawChip(ctx, x0, y, w, chipH, snap.players.find(q => q.slot === k), k, stars, roundsToWin);
  }
}

function drawChip(ctx, x, y, w, h, p, k, stars, roundsToWin) {
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = p ? (p.alive ? 'rgba(20,28,64,.82)' : 'rgba(0,0,0,.55)') : 'rgba(20,28,64,.4)'; ctx.fill();
  ctx.strokeStyle = SLOT_COLORS[k]; ctx.lineWidth = 3; ctx.stroke();
  if (!p) return;
  const ps = h - 10;
  ctx.save(); rr(ctx, x + 5, y + 5, ps, ps, 9); ctx.clip();
  ctx.fillStyle = CHARACTERS[p.char].color; ctx.fillRect(x + 5, y + 5, ps, ps);
  drawPortrait(ctx, p.char, p.outfit, x + 5 + ps / 2, y + 5, ps);
  ctx.restore();
  if (!p.alive) { ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(x + 5, y + 5, ps, ps); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `bold ${ps * 0.55}px sans-serif`; ctx.fillText('✕', x + 5 + ps / 2, y + 5 + ps / 2); }
  const lx = x + ps + 11, avail = w - ps - 16;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
  ctx.font = `bold ${Math.floor(h * 0.3)}px "Baloo 2", system-ui, sans-serif`;
  ctx.fillText(fit(ctx, p.name, avail), lx, y + h * 0.3);
  const st = stars[k] || 0, sr = Math.max(5, h * 0.1);
  for (let s2 = 0; s2 < roundsToWin; s2++) drawStar(ctx, lx + sr + s2 * sr * 2.4, y + h * 0.7, sr, s2 < st ? '#ffd23f' : 'rgba(255,255,255,.25)');
  const left = avail - roundsToWin * sr * 2.4 - 4;
  if (left > 50) {
    ctx.font = `${Math.floor(h * 0.22)}px system-ui, sans-serif`; ctx.fillStyle = '#cfe0ff';
    let s = `💣${p.maxBombs} 🔥${p.range}`;
    if (left > 80) s += ` 👟${p.speed}`;
    if (p.kick) s += ' 🦶'; if (p.shield) s += ' 🛡️'; if (p.shots) s += ` 🔫${p.shots}`;
    ctx.fillText(fit(ctx, s, left), lx + roundsToWin * sr * 2.4 + 2, y + h * 0.7);
  }
}

function fit(ctx, s, w) {
  if (ctx.measureText(s).width <= w) return s;
  while (s.length > 1 && ctx.measureText(s + '…').width > w) s = s.slice(0, -1);
  return s + '…';
}

export function drawStar(ctx, x, y, r, color) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rad = k % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); }
  ctx.closePath(); ctx.fillStyle = color; ctx.fill();
}
