// The look of each arena on the 3D board: ground, blocks, scenery and its special trick.
// makeTheme(id) returns { group, sky, light, bits, wall, stone, crate, update }.
//   wall / stone / crate: lists of parts { m, y, pick? }; the board puts every part on each matching square.
//   update({ snap, time, meSlot, spectator, effects }): moves the arena's special things each frame.
import { W, H, VENT_CYCLE, VENT_WARN, WAVE_ROWS } from '../game/constants.js';
import { inWave } from '../game/sim.js';
import { specialTiles } from './draw.js';
import { glint, rand, lam, color, tex, tiled, roundBox, leafy, lying, star, merge, coloured, instances, put, done } from './kit3d.js';

let T = null, glow = null;
const PI = Math.PI, CELLS = W * H;

/** three: the 3D library. glowTex: soft round glow picture. */
export function makeTheme(id, three, glowTex) {
  T = three; glow = glowTex;
  const group = new T.Group();
  const theme = { group, update() {}, ...MAKERS[id](group) };
  return theme;
}

// ---------- shared pieces ----------
const plane = (group, geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.receiveShadow = true; group.add(m); return m; };
const ground = (group, map) => plane(group, lying(90), lam({ map: tiled(map, 7, 7) }), 7, -0.06, 6);
const floor = (group, map) => plane(group, lying(W, H), lam({ map }), 7, 0, 6);
const box = (w, h, d) => new T.BoxGeometry(w, h, d);
const cyl = (a, b, h, n = 12) => new T.CylinderGeometry(a, b, h, n);
const ball = (r, n = 12) => new T.SphereGeometry(r, n, Math.ceil(n * 0.7));
const tilesOf = (arena, kind) => { const k = specialTiles(arena).kind, out = []; for (let i = 0; i < CELLS; i++) if (k[i] === kind) out.push(i); return out; };

// Two-tone checker floor; `detail(g, x, y, dark)` adds a quiet pattern to each 64-pixel square.
const checker = (a, b, detail) => tex(W * 64, H * 64, (g) => {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dark = (x + y) % 2 === 0; g.fillStyle = dark ? b : a; g.fillRect(x * 64, y * 64, 64, 64);
    if (detail) { g.save(); g.translate(x * 64, y * 64); detail(g, x, y, dark); g.restore(); }
  }
});
// Soft patches on one base colour, seamless, for the land around the board.
const patches = (base, light, dark) => tex(512, 512, (g) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let n = 0; n < 60; n++) {
    g.fillStyle = n % 2 ? light : dark;
    const x = rand(n, 5) * 512, y = rand(n, 6) * 512, r = 18 + rand(n, 7) * 45;
    for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { g.beginPath(); g.arc(x + ox, y + oy, r, 0, 7); g.fill(); }
  }
});
// Places beside the board for scenery: [x, z, size]. The sun's shadow stops near the board, so each gets a soft painted shadow.
const SPOTS = [[-3.4, 1.2, 1.15], [-6.2, 4.6, 1.4], [-3.6, 8.2, 1], [-7, 10.8, 1.3], [-10, 1, 1.5], [-11, 7.5, 1.3], [17.6, 0.6, 1.1], [20.4, 4, 1.4], [17.8, 7.4, 1], [21.4, 10.6, 1.35], [24.4, 1.6, 1.5], [25.6, 7.2, 1.3], [-14, 4, 1.5], [-15, 11, 1.3], [29, 4.5, 1.5], [30, 11, 1.2]];
function scenery(group, geo, mat, spots, { shade = '#1f5a24', wide = 2.6, turn = true, y = 0 } = {}) {
  const m = instances(group, geo, mat, spots.length, { cast: false });
  const s = instances(group, lying(1), new T.MeshBasicMaterial({ map: glow, color: shade, transparent: true, opacity: 0.6, depthWrite: false }), spots.length, { cast: false, receive: false });
  spots.forEach(([x, z, k, ry], n) => { put(m, n, x, y, z, k, k, k, ry ?? (turn ? n * 1.7 : 0)); put(s, n, x + 0.3 * k, 0.01, z, wide * k, 1, wide * 0.75 * k); });
  done(m, spots.length); done(s, spots.length); return m;
}
// Little things sprinkled on the land around the board.
function sprinkle(group, geo, n, colours, seed = 71) {
  const m = instances(group, geo, lam({ color: '#fff' }), n, { cast: false }); let c = 0;
  for (let k = 0; k < n * 4 && c < n; k++) {
    const x = -16 + rand(k, seed) * 46, z = -5 + rand(k, seed + 1) * 22;
    if (x > -1.6 && x < 15.6 && z > -1.6 && z < 13.6) continue;
    put(m, c, x, 0.02, z, 1, 1, 1, k); m.setColorAt(c, color(colours[k % colours.length])); c++;
  }
  done(m, c); return m;
}

// Round signs that always show on top: a number or a "!".
function badge(group, txt, bg, size) {
  const map = tex(128, 128, (g) => { g.beginPath(); g.arc(64, 64, 56, 0, 7); g.fillStyle = bg; g.fill(); g.lineWidth = 8; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.font = '900 84px "Baloo 2", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 64, 70); });
  const p = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthTest: false }));
  p.scale.setScalar(size); p.renderOrder = 9; p.visible = false; group.add(p); return p;
}

// ---------- Sunny Park ----------
const grassTex = () => tex(W * 64, H * 64, (g) => {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    g.fillStyle = (x + y) % 2 ? '#8fd45f' : '#70b648'; g.fillRect(x * 64, y * 64, 64, 64);
  }
  for (let n = 0; n < 2600; n++) { // a few soft blades, quiet enough not to distract
    const x = rand(n, 1) * W * 64, y = rand(n, 2) * H * 64;
    g.strokeStyle = n % 2 ? 'rgba(255,255,190,.13)' : 'rgba(20,80,20,.10)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(n, 3) * 4 - 2, y - 5 - rand(n, 4) * 5); g.stroke();
  }
});
const crateTex = () => tex(256, 256, (g) => {
  for (let k = 0; k < 4; k++) {
    g.fillStyle = ['#d7934d', '#cc8743', '#db9a55', '#c98240'][k]; g.fillRect(0, k * 64, 256, 64);
    for (let n = 0; n < 9; n++) {
      const y = k * 64 + 6 + rand(n, k + 3) * 52;
      g.strokeStyle = `rgba(110,55,20,${0.08 + rand(n, k) * 0.12})`; g.lineWidth = 1.5 + rand(n, k + 9) * 2;
      g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y + 5, 170, y - 5, 256, y + 2); g.stroke();
    }
    g.fillStyle = 'rgba(85,40,12,.6)'; g.fillRect(0, k * 64 - 2, 256, 4);
  }
  g.lineWidth = 36; g.strokeStyle = '#a9642c'; g.strokeRect(18, 18, 220, 220);
  g.lineWidth = 3; g.strokeStyle = 'rgba(75,35,10,.65)'; g.strokeRect(37, 37, 182, 182);
  g.lineWidth = 4; g.strokeStyle = 'rgba(255,215,150,.35)'; g.strokeRect(4, 4, 248, 248);
  for (const [x, y] of [[19, 19], [237, 19], [19, 237], [237, 237]]) {
    g.fillStyle = '#6a3c18'; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill();
    g.fillStyle = '#f0c98c'; g.beginPath(); g.arc(x - 2, y - 2, 2.5, 0, 7); g.fill();
  }
});
const stoneTex = (base, seed) => tex(128, 128, (g) => {
  g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  for (let n = 0; n < 130; n++) {
    g.fillStyle = n % 2 ? 'rgba(255,255,255,.07)' : 'rgba(60,50,80,.05)';
    g.beginPath(); g.arc(rand(n, seed) * 128, rand(n, seed + 1) * 128, 2 + rand(n, seed + 2) * 8, 0, 7); g.fill();
  }
});
const sunTex = () => tex(128, 128, (g) => { // the Sunny Park emblem carved into each stone
  g.translate(64, 64);
  for (const [off, col] of [[2.5, 'rgba(255,255,255,.75)'], [0, '#8d93a8']]) {
    g.save(); g.translate(off, off); g.fillStyle = col; g.beginPath(); g.arc(0, 0, 21, 0, 7); g.fill();
    for (let k = 0; k < 8; k++) { g.save(); g.rotate(k * Math.PI / 4); g.beginPath(); g.roundRect(-5, -50, 10, 20, 5); g.fill(); g.restore(); }
    g.restore();
  }
});
const meadowTex = () => tex(512, 512, (g) => {
  g.fillStyle = '#a5d973'; g.fillRect(0, 0, 512, 512);
  for (let n = 0; n < 60; n++) {
    g.fillStyle = n % 2 ? 'rgba(190,232,130,.35)' : 'rgba(112,180,80,.25)';
    const x = rand(n, 5) * 512, y = rand(n, 6) * 512, r = 18 + rand(n, 7) * 45;
    for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { g.beginPath(); g.arc(x + ox, y + oy, r, 0, 7); g.fill(); }
  }
});
function park(group) {
  ground(group, meadowTex()); floor(group, grassTex());
  const bushes = [], ballG = leafy(1), petal = new T.SphereGeometry(0.06, 8, 6);
  const lumps = [[0, 0.36, 0, 0.47, 1], [-0.24, 0.27, 0.2, 0.31, 0], [0.25, 0.28, 0.19, 0.31, 2], [-0.25, 0.32, -0.2, 0.3, 2], [0.24, 0.33, -0.2, 0.31, 0], [0.02, 0.62, 0.02, 0.3, 2]];
  for (const i of tilesOf('park', 'bush')) {
    const grp = new T.Group(), leaves = ['#3f9a45', '#4fb04f', '#5fc05a'].map(c => lam({ color: c, transparent: true }));
    const blooms = [lam({ color: '#fff', emissive: '#554', transparent: true }), lam({ color: '#ff8fc0', emissive: '#412', transparent: true })];
    lumps.forEach(([x, y, z, r, m], n) => {
      const b = new T.Mesh(ballG, leaves[m]); b.position.set(x, y, z); b.scale.setScalar(r); b.rotation.y = n * 1.7 + i; b.castShadow = b.receiveShadow = true; grp.add(b);
    });
    for (let n = 0; n < 5; n++) {
      const f = new T.Mesh(petal, blooms[n % 2]), a = rand(i, n) * 6.3;
      f.position.set(Math.cos(a) * 0.33, 0.55 + rand(n, i) * 0.16, Math.sin(a) * 0.26 + 0.12); grp.add(f);
    }
    grp.position.set(i % W, 0, (i / W) | 0); group.add(grp); bushes.push({ i, grp, mats: [...leaves, ...blooms], op: 1 });
  }
  const crown = leafy(3), part = (r, x, y, z) => { const g = crown.clone(); g.scale(r, r, r); return [g, ['#57b25a', '#68c463', '#4aa352', '#79cf69'][Math.round(r * 100) % 4], x, y, z]; };
  scenery(group, merge([[cyl(0.16, 0.24, 1.2, 8), '#96663f', 0, 0.5, 0], part(0.85, 0, 1.55, 0), part(0.6, -0.55, 1.2, 0.2), part(0.62, 0.55, 1.25, 0.15), part(0.55, 0.05, 2.1, -0.05)]), coloured(), SPOTS, { wide: 3.8 });
  sprinkle(group, ball(0.1, 8), 150, ['#ffffff', '#ffe16b', '#ff9ccf', '#b99cff']);
  return {
    sky: '#a5d973', light: ['#f4fbff', '#b6cf8e', 1.75, '#fff1d2', 2.35], bits: ['#7a431c', '#b9722f', '#3a2418'],
    wall: [{ m: instances(group, roundBox(1, 0.74, 1, 0.045), lam({ map: stoneTex('#c4a98a', 11) }), 60), y: 0.37 }, { m: instances(group, roundBox(1, 0.16, 1, 0.05), lam({ map: stoneTex('#f3e3c3', 21) }), 60), y: 0.8 }],
    stone: [
      { m: instances(group, roundBox(0.92, 0.6, 0.92, 0.09), lam({ map: stoneTex('#c3c8d8', 31) }), 60), y: 0.3 }, { m: instances(group, roundBox(0.76, 0.16, 0.76, 0.07), lam({ map: stoneTex('#e6e9f2', 41) }), 60), y: 0.65 },
      { m: instances(group, lying(0.6), lam({ map: sunTex(), transparent: true, depthWrite: false }), 60, { cast: false }), y: 0.735 },
    ],
    crate: [{ m: instances(group, roundBox(0.95, 0.72, 0.95, 0.055), lam({ map: crateTex() }), CELLS), y: 0.36 }],
    update({ snap, meSlot, spectator }) { // you can see through the bush you hide in; spectators faintly see everyone
      const at = p => Math.round(p.y) * W + Math.round(p.x);
      for (const b of bushes) {
        const mine = snap.players.some(p => p.slot === meSlot && p.alive && at(p) === b.i);
        const peek = spectator && snap.players.some(p => p.alive && at(p) === b.i);
        const op = mine ? 0.5 : peek ? 0.72 : 1;
        if (op === b.op) continue;
        b.op = op;
        for (const o of b.grp.children) o.renderOrder = op < 1 ? 4 : 0;
        for (const m of b.mats) { m.opacity = op; m.depthWrite = op === 1; }
      }
    },
  };
}

// ---------- Beach ----------
function island(m) { // rounded sand island, m squares wider than the board
  const s = new T.Shape(), a = W / 2 + m, b = H / 2 + m * 0.75, n = 90;
  for (let k = 0; k <= n; k++) {
    const t = k / n * 2 * PI, e = 0.42, c = Math.cos(t), q = Math.sin(t), wob = 1 + 0.015 * Math.sin(t * 7) + 0.012 * Math.sin(t * 11 + 1);
    s[k ? 'lineTo' : 'moveTo'](Math.sign(c) * Math.abs(c) ** e * a * wob, Math.sign(q) * Math.abs(q) ** e * b * wob);
  }
  const g = new T.ShapeGeometry(s); g.rotateX(-PI / 2); return g;
}
function beach(group) {
  const sea = plane(group, lying(120), lam({ map: tiled(tex(256, 256, (g) => {
    g.fillStyle = '#2fb6dd'; g.fillRect(0, 0, 256, 256); g.lineWidth = 5; g.lineCap = 'round';
    for (let n = 0; n < 12; n++) { const x = 20 + rand(n, 1) * 180, y = 14 + n * 20; g.strokeStyle = n % 2 ? 'rgba(255,255,255,.28)' : 'rgba(10,110,170,.18)'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 14, y - 9, x + 28, y); g.quadraticCurveTo(x + 42, y + 9, x + 54, y); g.stroke(); }
  }), 24, 24) }), 7, -0.1, 6);
  const shallow = plane(group, island(5.4), new T.MeshBasicMaterial({ color: '#7fe0ea', transparent: true, opacity: 0.75 }), 7, -0.08, 6);
  const foam = plane(group, island(4.6), new T.MeshBasicMaterial({ color: '#ffffff' }), 7, -0.06, 6);
  plane(group, island(4.2), lam({ color: '#f3d795' }), 7, -0.04, 6);
  floor(group, checker('#f9e3a8', '#eccb83', (g, x, y) => {
    g.lineWidth = 2.5; g.strokeStyle = 'rgba(176,120,50,.16)';
    for (let k = 0; k < 2; k++) { const v = 18 + k * 28 + rand(x, y + k) * 8; g.beginPath(); g.moveTo(6, v); g.quadraticCurveTo(20, v - 7, 32, v); g.quadraticCurveTo(46, v + 7, 58, v); g.stroke(); }
  }));
  // scenery
  const palm = []; // curved trunk, drooping leaves, coconuts
  for (let k = 0; k < 6; k++) palm.push([cyl(0.13, 0.17, 0.45, 8), k % 2 ? '#b98552' : '#a8743f', 0.04 * k * k * 0.5, 0.2 + k * 0.38, 0]);
  for (let k = 0; k < 8; k++) { const g = ball(1, 10); g.scale(0.85, 0.07, 0.25); g.translate(0.75, 0, 0); g.rotateZ(-0.38 + (k % 2) * 0.25); g.rotateY(k * PI / 4); palm.push([g, k % 2 ? '#46b04e' : '#63c955', 0.5, 2.4, 0]); }
  for (let k = 0; k < 3; k++) palm.push([ball(0.15, 8), '#7a4b28', 0.5 + Math.cos(k * 2.1) * 0.2, 2.2, Math.sin(k * 2.1) * 0.2]);
  scenery(group, merge(palm), coloured(), [[-2.9, 0.6, 0.95, 2.4], [-3.3, 10.6, 0.9, 1.2], [17.2, 2.2, 0.95, 0.4], [17.5, 11.2, 0.9, 5.4]], { shade: '#9a6a2a' });
  const brolly = [[cyl(0.04, 0.04, 1.6, 6), '#ffffff', 0, 0.8, 0]];
  for (let k = 0; k < 8; k++) brolly.push([new T.ConeGeometry(0.95, 0.45, 2, 1, true, k * PI / 4, PI / 4), k % 2 ? '#ffffff' : '#ff6b5a', 0, 1.6, 0]);
  brolly.push([box(0.75, 0.05, 1.5), '#4fb7ff', 0.9, 0.03, 0.4], [box(0.25, 0.06, 1.5), '#ffffff', 0.9, 0.035, 0.4]);
  scenery(group, merge(brolly), lam({ vertexColors: true, side: T.DoubleSide }), [[-3.5, 5.4, 1, 0.3], [17.4, 6.6, 1, 2.6]], { shade: '#9a6a2a', wide: 2.2 });
  const shells = merge([[star(0.2, 0.07), '#ff8f5a']]);
  const sh = instances(group, shells, coloured(), 8, { cast: false });
  [[-1.7, 3], [-2.2, 8.4], [-1.6, 12], [16, 4.8], [15.8, 9.2], [16.4, 0.2], [4, 13.6], [11, 13.9]].forEach(([x, z], k) => put(sh, k, x, 0, z, 1, 1, 1, k)); done(sh, 8);

  const planks = tex(128, 128, (g) => {
    for (let k = 0; k < 4; k++) { g.fillStyle = ['#e9bd7e', '#dcab69', '#f0c88d', '#d8a561'][k]; g.fillRect(k * 32, 0, 32, 128); g.fillStyle = 'rgba(110,65,20,.55)'; g.fillRect(k * 32, 0, 3, 128); }
    for (let n = 0; n < 14; n++) { g.fillStyle = 'rgba(130,80,30,.18)'; g.fillRect(rand(n, 1) * 124, rand(n, 2) * 90, 2.5, 30); }
  });
  const castle = [[roundBox(0.94, 0.5, 0.94, 0.05), '#dd9a4c', 0, 0.25, 0], [box(0.24, 0.22, 0.03), '#7a4318', 0, 0.13, 0.465], [cyl(0.12, 0.12, 0.03, 12).rotateX(PI / 2), '#7a4318', 0, 0.24, 0.465]];
  for (const x of [-1, 1]) for (const z of [-1, 1]) castle.push([cyl(0.14, 0.15, 0.66, 12), '#efb566', x * 0.32, 0.33, z * 0.32], [cyl(0.1, 0.1, 0.02, 12), '#c27f38', x * 0.32, 0.665, z * 0.32]);
  castle.push([cyl(0.2, 0.22, 0.3, 14), '#f7c67c', 0, 0.62, 0], [new T.ConeGeometry(0.28, 0.32, 14), '#f2503c', 0, 0.92, 0]);

  // the wave
  const stripes = tex(64, 64, (g) => { g.fillStyle = '#1f7dff'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#8fd0ff'; g.lineWidth = 14; for (const o of [-64, 0, 64]) { g.beginPath(); g.moveTo(o - 8, 72); g.lineTo(o + 72, -8); g.stroke(); } });
  const top = o => new T.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, ...o });
  const row = plane(group, lying(1), top({ map: tiled(stripes, 13, 1) }), 0, 0.03, 0); row.renderOrder = 1; row.material.depthTest = true; row.receiveShadow = false;
  const water = new T.Mesh(box(1, 1, 1), lam({ color: '#38aef0', emissive: '#0a3a66', transparent: true, opacity: 0.88, depthWrite: false })); water.renderOrder = 2; group.add(water);
  const crestG = cyl(0.5, 0.5, 1, 18); crestG.rotateZ(PI / 2);
  const crest = new T.Mesh(crestG, lam({ color: '#49b9f5', emissive: '#0a3a66', transparent: true, opacity: 0.92, depthWrite: false })); crest.renderOrder = 2; group.add(crest);
  const froth = instances(group, ball(0.5, 10), lam({ color: '#fff', emissive: '#777', transparent: true }), 80, { cast: false, receive: false, order: 6 });
  const tri = new T.Shape(); tri.moveTo(0.3, 0); tri.lineTo(-0.14, 0.24); tri.lineTo(-0.14, -0.24); const triG = new T.ShapeGeometry(tri); triG.rotateX(-PI / 2);
  const arrows = instances(group, triG, top({ color: '#fff' }), 8, { cast: false, receive: false, order: 6 });
  const nums = [1, 2, 3, 4].map(n => badge(group, String(n), '#1b5fd1', 1.15)), alerts = [0, 1, 2, 3].map(() => badge(group, '!', '#e5281e', 0.62));
  // u: squares along the row, d: squares in from the outer wall
  const spot = (side, u, d) => side === 'top' ? [0.5 + u, 0.5 + d] : side === 'bottom' ? [0.5 + u, H - 1.5 - d] : side === 'left' ? [0.5 + d, 0.5 + u] : [W - 1.5 - d, 0.5 + u];
  return {
    sky: '#2fb6dd', light: ['#f6fbff', '#e8cf9a', 1.6, '#fff0cf', 2.1], bits: ['#d9924a', '#f6c27c', '#b9722f'],
    wall: [{ m: instances(group, roundBox(1, 0.86, 1, 0.06), lam({ map: planks }), 60), y: 0.43 }, { m: instances(group, merge([[roundBox(1.03, 0.09, 1.03, 0.04), '#a87434', 0, 0.02, 0]]), coloured(), 60), y: 0.5 }],
    stone: [{ m: instances(group, merge([[roundBox(0.92, 0.62, 0.92, 0.17), '#8b95b5', 0, 0.31, 0], [roundBox(0.72, 0.2, 0.72, 0.09), '#a3adcb', 0, 0.6, 0], [star(0.3, 0.07), '#ff9748', 0, 0.695, 0.04], [star(0.16, 0.09), '#ffc07a', 0, 0.695, 0.04]]), coloured(), 60), y: 0 }],
    crate: [{ m: instances(group, merge(castle), coloured(), CELLS), y: 0 }],
    update({ snap, time, effects }) {
      sea.material.map.offset.set(time * 0.02 % 1, Math.sin(time * 0.5) * 0.05);
      const b = 1 + Math.sin(time * 1.3) * 0.012; foam.scale.set(b, 1, b); shallow.scale.set(2 - b, 1, 2 - b);
      const warn = snap.wave, hit = effects.waves[effects.waves.length - 1]; let n = 0;
      row.visible = water.visible = arrows.visible = !!warn; crest.visible = !!hit;
      nums.forEach((s, k) => { s.visible = !!warn && Math.min(4, Math.max(1, Math.ceil(warn[1] * 4))) === k + 1; });
      if (warn) {
        const [side, left] = warn, k = 1 - left, flat = side === 'top' || side === 'bottom', len = flat ? W - 2 : H - 2, pulse = 0.5 + 0.5 * Math.sin(time * (8 + k * 14));
        const [cx, cz] = spot(side, len / 2, WAVE_ROWS / 2);
        row.position.set(cx, 0.03, cz); row.scale.set(flat ? len : WAVE_ROWS, 1, flat ? WAVE_ROWS : len); row.material.map.repeat.set(flat ? len : WAVE_ROWS, flat ? WAVE_ROWS : len); row.material.map.offset.x = -(time * 1.2) % 1; row.material.opacity = 0.5 + 0.2 * k + 0.2 * pulse;
        const deep = 0.6 + k * 1.15, h = 0.98 + 0.12 * k + Math.sin(time * 5) * 0.03, [wx, wz] = spot(side, len / 2, -1.9 + deep / 2); // the sea climbs over the wall
        water.position.set(wx, h / 2 - 0.02, wz); water.scale.set(flat ? W + 0.4 : deep, h, flat ? deep : H + 0.4);
        for (let m = 0; m < len * 2; m++) { const [x, z] = spot(side, m / 2 + 0.25, -1.9 + deep + Math.sin(m * 1.9 + time * 6) * 0.06); put(froth, n++, x, h, z, 0.3 + 0.1 * Math.sin(m * 2.7 + time * 5)); }
        const dir = { top: -PI / 2, bottom: PI / 2, left: 0, right: PI }[side]; let a = 0;
        for (let m = 0; m < len; m += 2) { const [x, z] = spot(side, m + 0.5, WAVE_ROWS / 2 + Math.sin(time * 10) * 0.08); put(arrows, a++, x, 0.06, z, 1, 1, 1, dir); }
        done(arrows, a); arrows.material.opacity = 0.6 + 0.4 * pulse;
        nums.forEach(s => s.position.set(cx, 0.8, cz));
      }
      alerts.forEach((s, k) => { const p = warn && snap.players[k]; s.visible = !!p && p.alive && inWave(warn[0], Math.round(p.x), Math.round(p.y)); if (s.visible) s.position.set(p.x + (p.x > W / 2 ? -0.75 : 0.75), 1.5 + Math.abs(Math.sin(time * 8)) * 0.3, p.y + 0.3); });
      if (hit) { // a curling wave sweeps in, then drains away
        const k = Math.min(1, hit.t / 0.8), side = hit.side, flat = side === 'top' || side === 'bottom', len = flat ? W - 2 : H - 2;
        const reach = Math.sin(Math.min(1, k * 1.6) * PI / 2) * (WAVE_ROWS + 0.4), low = k < 0.5 ? 1 : 1 - (k - 0.5) / 0.5, [x, z] = spot(side, len / 2, reach - 0.35);
        crest.position.set(x, 0.1, z); crest.rotation.y = flat ? 0 : PI / 2; crest.scale.set(len, 1.5 * low + 0.02, 0.95);
        water.visible = low > 0.02; const [wx, wz] = spot(side, len / 2, reach / 2 - 0.25); water.position.set(wx, 0.16 * low, wz); water.scale.set(flat ? len : reach, 0.3 * low + 0.01, flat ? reach : len);
        for (let m = 0; m < len * 3 && n < 80; m++) { const [fx, fz] = spot(side, m / 3 + 0.17, reach + Math.sin(m * 2 + time * 8) * 0.12); put(froth, n++, fx, 0.15 + 0.5 * low * Math.abs(Math.sin(m * 1.3)), fz, (0.26 + 0.12 * Math.sin(m * 1.7)) * low + 0.01); }
      }
      done(froth, n);
    },
  };
}

// ---------- Candy Land ----------
function candy(group) {
  ground(group, patches('#c4efc2', 'rgba(255,255,255,.16)', 'rgba(255,180,215,.12)'));
  floor(group, checker('#fff3e2', '#ffd3e6'));
  // scenery: lollipops, cotton-candy trees, gumdrops
  const swirl = (a, b) => tex(128, 128, (g) => { g.fillStyle = a; g.fillRect(0, 0, 128, 128); g.strokeStyle = b; g.lineWidth = 11; g.beginPath(); for (let t = 0; t < 26; t += 0.15) { const r = 2 + t * 2.4; g.lineTo(64 + Math.cos(t) * r, 64 + Math.sin(t) * r); } g.stroke(); });
  const lolly = (spots, a, b) => {
    const disc = cyl(0.75, 0.75, 0.22, 28); disc.rotateX(PI / 2 - 0.5); disc.translate(0, 2, 0);
    scenery(group, cyl(0.06, 0.06, 1.6, 8), lam({ color: '#fff' }), spots, { y: 0.8, turn: false, shade: '#b04a80', wide: 1.5 });
    const m = instances(group, disc, lam({ map: swirl(a, b) }), spots.length, { cast: false }); spots.forEach(([x, z, k], n) => put(m, n, x, 0, z, k)); done(m, spots.length);
  };
  lolly([[-2.8, 0.8, 1], [17.6, 8, 1.1], [-7.2, 9.4, 1.4], [23, 1.4, 1.5]], '#ff5c9d', '#fff'); lolly([[16.9, 1.6, 1], [-3.4, 10.6, 1], [-8.5, 2.6, 1.4], [22.4, 10.4, 1.4]], '#8b6bff', '#ffe27a');
  const puff = leafy(2), p = (r, c, x, y, z) => { const g = puff.clone(); g.scale(r, r, r); return [g, c, x, y, z]; };
  scenery(group, merge([[cyl(0.14, 0.2, 1.1, 8), '#fff', 0, 0.5, 0], p(0.75, '#ffa3cd', 0, 1.5, 0), p(0.55, '#ffbddb', -0.5, 1.2, 0.2), p(0.55, '#ff8fc2', 0.5, 1.2, 0.15), p(0.45, '#ffd0e6', 0, 2, 0)]), coloured(), [[-4, 4.6, 1.1], [18.6, 4.8, 1.1], [-6.5, 6.4, 1.3], [21.5, 6.6, 1.3], [-12, 8, 1.5], [27, 5, 1.5], [-13, 2, 1.5], [27, 11, 1.4]], { shade: '#b04a80', wide: 3.2 });
  const gum = new T.SphereGeometry(0.3, 14, 8, 0, 2 * PI, 0, PI / 2); gum.scale(1, 1.25, 1);
  sprinkle(group, gum, 46, ['#ff6fa5', '#ffd24a', '#7ad8ff', '#a98bff', '#7fe08a'], 31);

  const wrap = tex(128, 128, (g) => { // glossy pink sweet with white ribbons
    g.fillStyle = '#ff4f9e'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#ff7db8'; g.fillRect(0, 0, 128, 16);
    g.fillStyle = '#fff'; g.fillRect(50, 0, 28, 128); g.fillRect(0, 50, 128, 28); g.fillStyle = 'rgba(255,120,180,.35)'; g.fillRect(62, 0, 4, 128); g.fillRect(0, 62, 128, 4);
  });
  const choc = [[roundBox(0.95, 0.6, 0.95, 0.05), '#6d3b1e', 0, 0.3, 0]], sq = roundBox(0.42, 0.14, 0.42, 0.05), fr = roundBox(0.4, 0.22, 0.06, 0.028);
  for (const x of [-0.225, 0.225]) { for (const z of [-0.225, 0.225]) choc.push([sq, '#8f5330', x, 0.64, z]); for (const y of [0.17, 0.43]) choc.push([fr, '#7d4626', x, y, 0.475]); }
  const icing = [[roundBox(1.02, 0.2, 1.02, 0.08), '#ffffff', 0, 0.78, 0]];
  for (const a of [0, 1, 2, 3]) for (const [k, u] of [[0, -0.34], [1, 0], [2, 0.34]]) { const g = ball(0.15, 7); g.scale(1, 1.1 + (k % 2) * 0.5, 0.45); g.translate(u, 0.68, 0.48); g.rotateY(a * PI / 2); icing.push([g, '#ffffff']); }
  const dots = []; for (let k = 0; k < 7; k++) { const g = box(0.14, 0.04, 0.05); g.rotateY(k * 1.3); dots.push([g, ['#ff5c9d', '#48c0ff', '#ffc933', '#7fd65a'][k % 4], rand(k, 4) * 0.7 - 0.35, 0.885, rand(k, 5) * 0.7 - 0.35]); }
  const pads = tilesOf('candy', 'jelly').map(i => {
    const m = new T.Mesh(roundBox(0.88, 0.3, 0.88, 0.14), new T.MeshPhongMaterial({ color: '#3fdc6c', specular: '#fff', shininess: 70, emissive: '#0c5a22', transparent: true, opacity: 0.9 }));
    const up = new T.Mesh(star(0.22, 0.02), new T.MeshBasicMaterial({ color: '#eaffea' })); up.position.y = 0.152; m.add(up);
    m.position.set(i % W, 0.15, (i / W) | 0); m.castShadow = true; m.renderOrder = 1; group.add(m); return { i, m };
  });
  return {
    sky: '#c4efc2', light: ['#ffffff', '#ffd9ea', 1.65, '#fff3e0', 2], bits: ['#6d3b1e', '#8f5330', '#4a2512'],
    wall: [{ m: instances(group, roundBox(0.99, 0.74, 0.99, 0.08), lam({ color: '#ff8fc4' }), 60), y: 0.37 }, { m: instances(group, merge([...icing, ...dots]), coloured(), 60), y: 0 }],
    stone: [{ m: instances(group, roundBox(0.92, 0.74, 0.92, 0.13), lam({ map: wrap }), 60), y: 0.37 }],
    crate: [{ m: instances(group, merge(choc), coloured(), CELLS), y: 0 }],
    update({ snap, time }) {
      for (const { i, m } of pads) {
        m.visible = snap.grid[i] === '0';
        const on = snap.players.some(q => q.alive && Math.abs(q.x - i % W) < 0.6 && Math.abs(q.y - ((i / W) | 0)) < 0.6), w = Math.sin(time * (on ? 22 : 4) + i) * (on ? 0.14 : 0.04);
        m.scale.set(1 + w, 1 - w * 1.6 - (on ? 0.2 : 0), 1 + w); m.position.y = 0.15 * m.scale.y;
      }
    },
  };
}

// ---------- Snow Village ----------
function snow(group) {
  ground(group, patches('#dfebfa', 'rgba(255,255,255,.32)', 'rgba(160,190,230,.13)'));
  floor(group, checker('#fbfdff', '#d3e2f5', (g, x, y) => { g.fillStyle = 'rgba(130,165,210,.20)'; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(8 + rand(x * 3 + k, y) * 48, 8 + rand(y * 3 + k, x) * 48, 1.6, 0, 7); g.fill(); } }));
  const pine = [[cyl(0.14, 0.18, 0.6, 8), '#7a5233', 0, 0.3, 0]];
  for (const [r, h, y] of [[0.85, 1, 0.95], [0.66, 0.9, 1.5], [0.45, 0.8, 2.05]]) pine.push([new T.ConeGeometry(r, h, 12), '#3f9478', 0, y, 0], [new T.ConeGeometry(r * 0.66, h * 0.62, 12), '#ffffff', 0, y + h * 0.21, 0]);
  scenery(group, merge(pine), coloured(), [[-2.9, 0.4, 1], [-5.6, 3, 1.3], [-3, 11, 1], [17.2, 1, 1], [19.8, 8.8, 1.2], [17.4, 11.4, 0.95], [-9.5, 6, 1.5], [-7.4, 11.5, 1.3], [23.6, 2.6, 1.5], [25, 9, 1.4], [-13, 1.5, 1.5], [29, 5, 1.5]], { shade: '#6f8fc0' });
  const roof = s => { const g = roundBox(1.25, 0.16, 2.1, 0.07); g.rotateZ(-s * 0.72); return [g, '#ffffff', s * 0.43, 1.5, 0]; };
  scenery(group, merge([[roundBox(1.5, 1.2, 1.7, 0.05), '#a9683a', 0, 0.6, 0], [box(0.95, 0.95, 1.66).rotateZ(PI / 4), '#965a30', 0, 1.18, 0], roof(1), roof(-1), [box(0.4, 0.7, 0.06), '#6b3d1e', 0, 0.36, 0.86], [box(0.3, 0.3, 0.06), '#ffe27a', -0.48, 0.72, 0.86], [box(0.3, 0.3, 0.06), '#ffe27a', 0.48, 0.72, 0.86], [box(0.3, 0.8, 0.3), '#c0563f', 0.5, 1.9, -0.4], [box(0.36, 0.1, 0.36), '#ffffff', 0.5, 2.3, -0.4]]), coloured(), [[-4.3, 6.8, 1.15, 0.35], [19, 4.4, 1.15, -0.35], [-11.5, 10.5, 1.4, 0.4], [28, 11, 1.4, -0.4]], { shade: '#6f8fc0', wide: 3 });
  const man = [[ball(0.42, 16), '#ffffff', 0, 0.36, 0], [ball(0.31, 16), '#ffffff', 0, 0.9, 0], [ball(0.23, 16), '#ffffff', 0, 1.32, 0], [new T.ConeGeometry(0.05, 0.28, 8).rotateX(PI / 2), '#ff8a2a', 0, 1.3, 0.32], [cyl(0.27, 0.27, 0.12, 16), '#e0433f', 0, 1.12, 0], [cyl(0.17, 0.17, 0.26, 14), '#333a55', 0, 1.62, 0], [cyl(0.28, 0.28, 0.04, 14), '#333a55', 0, 1.5, 0]];
  for (const [x, y, z] of [[-0.08, 1.4, 0.2], [0.08, 1.4, 0.2], [0, 0.98, 0.3], [0, 0.82, 0.31]]) man.push([ball(0.035, 6), '#222', x, y, z]);
  scenery(group, merge(man), coloured(), [[-2.6, 4, 1, 0.3], [16.9, 7, 1, -0.3]], { shade: '#6f8fc0', wide: 1.8 });

  const ice = tex(512, 512, (g) => { // 2×2 squares of deep, clear ice: blue with soft clouds, thin cracks and scratches
    g.fillStyle = '#3fb2f2'; g.fillRect(0, 0, 512, 512); g.lineCap = 'round';
    const all = fn => { for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { g.save(); g.translate(ox, oy); fn(); g.restore(); } };
    for (let n = 0; n < 12; n++) all(() => { const x = rand(n, 5) * 512, y = rand(n, 6) * 512, r = 60 + rand(n, 7) * 70, c = g.createRadialGradient(x, y, 0, x, y, r); c.addColorStop(0, n % 3 ? 'rgba(150,228,255,.55)' : 'rgba(14,112,196,.4)'); c.addColorStop(1, 'rgba(120,210,255,0)'); g.fillStyle = c; g.fillRect(x - r, y - r, r * 2, r * 2); });
    for (let n = 0; n < 7; n++) all(() => { let x = rand(n, 1) * 512, y = rand(n, 2) * 512, d = rand(n, 3) * 6.3; g.strokeStyle = 'rgba(235,252,255,.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { d += (rand(n, 10 + k) - 0.5) * 1.5; x += Math.cos(d) * 32; y += Math.sin(d) * 32; g.lineTo(x, y); } g.stroke(); });
    for (let n = 0; n < 10; n++) all(() => { const x = rand(n, 21) * 512, y = rand(n, 22) * 512; g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 60 + rand(n, 23) * 60, rand(n, 24) * 6, rand(n, 24) * 6 + 0.7); g.stroke(); });
  });
  const iceT = tilesOf('snow', 'ice');
  const pos = [], uv = [];
  for (const i of iceT) { const x = i % W, z = (i / W) | 0; for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) { pos.push(x - 0.5 + a, 0.006, z - 0.5 + b); uv.push((x + a) / 2, 1 - (z + b) / 2); } }
  const ig = new T.BufferGeometry(); ig.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); ig.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); ig.computeVertexNormals();
  // Light bands glide over the ice, so it reads as slippery from far away.
  const shineT = { value: 0 }, iceMat = new T.MeshPhongMaterial({ map: tiled(ice, 1, 1), specular: '#bfe9ff', shininess: 90 });
  iceMat.onBeforeCompile = s => {
    s.uniforms.uT = shineT;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vIce;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvIce = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vIce; uniform float uT;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float d = vIce.x + vIce.z * .75 + sin(vIce.z * 2.) * .12, a = fract(d * .24 - uT * .13), b = fract(d * .24 - uT * .13 + .09);
        totalEmissiveRadiance += vec3(.85, .97, 1.) * (smoothstep(.0, .06, a) * smoothstep(.17, .11, a) * .5 + smoothstep(.0, .02, b) * smoothstep(.05, .03, b) * .35); }`);
  };
  const iceM = new T.Mesh(ig, iceMat); iceM.receiveShadow = true; group.add(iceM);
  // A raised snowy edge where the ice meets the snow, and glints that flash on it.
  const isIce = new Set(iceT), edges = [];
  for (const i of iceT) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!isIce.has(i + dx + dz * W)) edges.push([i % W + dx * 0.47, ((i / W) | 0) + dz * 0.47, dx ? Math.PI / 2 : 0]);
  const rim = instances(group, roundBox(1.08, 0.09, 0.13, 0.04), lam({ color: '#ffffff' }), edges.length, { cast: false });
  edges.forEach(([x, z, r], k) => put(rim, k, x, 0.02, z, 1, 1, 1, r)); done(rim, edges.length);
  const gp = new T.PlaneGeometry(1, 1); gp.rotateX(-0.9);
  const glints = instances(group, gp, new T.MeshBasicMaterial({ map: glint(), transparent: true, depthWrite: false }), 14, { cast: false, receive: false, order: 2 });

  const frost = tex(128, 128, (g) => { const r = g.createLinearGradient(0, 0, 0, 128); r.addColorStop(0, '#a5dcff'); r.addColorStop(1, '#57abe8'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(22, 66); g.lineTo(48, 34); g.moveTo(78, 100); g.lineTo(106, 66); g.stroke(); });
  const brick = tex(128, 128, (g) => { g.fillStyle = '#4f9fdd'; g.fillRect(0, 0, 128, 128); for (let r = 0; r < 4; r++) for (let c = -1; c < 3; c++) { g.fillStyle = (r + c) % 2 ? '#83c8f5' : '#74bdee'; g.beginPath(); g.roundRect(c * 52 + (r % 2) * 26 + 2, r * 32 + 2, 48, 28, 6); g.fill(); } });
  const loop = s => { const g = new T.TorusGeometry(0.12, 0.05, 8, 14); g.scale(1.35, 1, 1); g.rotateX(-0.9); g.rotateY(s * 0.5); return [g, '#ffd23f', s * 0.17, 0.8, 0]; };
  const gift = [[roundBox(0.88, 0.5, 0.88, 0.04), '#e03b3b', 0, 0.25, 0], [roundBox(0.95, 0.2, 0.95, 0.04), '#f25050', 0, 0.6, 0], [roundBox(0.97, 0.21, 0.2, 0.02), '#ffd23f', 0, 0.602, 0], [roundBox(0.2, 0.21, 0.97, 0.02), '#ffd23f', 0, 0.602, 0], [roundBox(0.2, 0.5, 0.91, 0.02), '#f0bd2c', 0, 0.25, 0], loop(1), loop(-1), [ball(0.08, 10), '#ffe27a', 0, 0.8, 0]];
  const flakes = instances(group, ball(0.06, 6), new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.85, depthWrite: false }), 70, { cast: false, receive: false, order: 6 });
  return {
    sky: '#dfebfa', light: ['#f3f8ff', '#c3d6f2', 1.55, '#fff4e2', 1.8], bits: ['#e03b3b', '#ffd23f', '#b32626'],
    wall: [{ m: instances(group, roundBox(0.99, 0.74, 0.99, 0.07), lam({ map: frost }), 60), y: 0.37 }, { m: instances(group, roundBox(0.82, 0.18, 0.82, 0.09), lam({ color: '#fff' }), 60), y: 0.77 }],
    stone: [{ m: instances(group, roundBox(0.92, 0.6, 0.92, 0.08), lam({ map: brick }), 60), y: 0.3 }, { m: instances(group, merge([[roundBox(0.66, 0.2, 0.66, 0.1), '#ffffff', 0, 0.63, 0], [roundBox(0.4, 0.14, 0.4, 0.07), '#f2f8ff', 0, 0.74, 0], [box(0.3, 0.24, 0.02), '#24507f', 0, 0.12, 0.462], [cyl(0.15, 0.15, 0.02, 14).rotateX(PI / 2), '#24507f', 0, 0.24, 0.462]]), coloured(), 60), y: 0 }],
    crate: [{ m: instances(group, merge(gift), coloured(), CELLS), y: 0 }],
    update({ time }) { // gentle snowfall
      shineT.value = time % 1000;
      for (let k = 0; k < 14; k++) { const beat = time * 0.55 + k * 0.37, n = Math.floor(beat), q = Math.sin((beat - n) * Math.PI), i = iceT[Math.floor(rand(k, n) * iceT.length)]; put(glints, k, i % W + (rand(k, n + 1) - 0.5) * 0.7, 0.09, ((i / W) | 0) + (rand(k, n + 2) - 0.5) * 0.7, 0.001 + 0.42 * q * q); }
      done(glints, 14);
      for (let k = 0; k < 70; k++) { const f = (rand(k, 3) + time * (0.06 + rand(k, 4) * 0.05)) % 1; put(flakes, k, -9 + rand(k, 1) * 32 + Math.sin(time * 0.8 + k) * 0.4, 6 * (1 - f), -3 + rand(k, 2) * 18, 0.7 + rand(k, 5) * 0.7); }
      done(flakes, 70);
    },
  };
}

// ---------- Toy Room ----------
function toy(group) {
  ground(group, tex(512, 512, (g) => { // wooden room floor
    for (let r = 0; r < 8; r++) { g.fillStyle = r % 2 ? '#eec290' : '#e8b982'; g.fillRect(0, r * 64, 512, 64); g.fillStyle = 'rgba(140,85,35,.3)'; g.fillRect(0, r * 64, 512, 3); g.fillRect((r % 2 ? 130 : 370), r * 64, 3, 64); for (let n = 0; n < 5; n++) { g.fillStyle = 'rgba(160,100,45,.13)'; g.fillRect(rand(n, r) * 420, r * 64 + 10 + rand(r, n) * 44, 90, 3); } }
  }));
  plane(group, roundBox(W + 1.6, 0.06, H + 1.6, 0.03), lam({ color: '#fff3d6' }), 7, -0.045, 6);
  floor(group, checker('#9bdcf7', '#7cc6ec', (g) => { g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; g.setLineDash([6, 6]); g.strokeRect(5, 5, 54, 54); }));
  const COL = ['#ef4d4d', '#3f8cff', '#ffcb2e', '#45c466', '#a05cf0'];
  const stud = cyl(0.15, 0.15, 0.12, 14), lego = (c, nx, nz, x, y, z) => { const out = [[roundBox(nx * 0.5, 0.5, nz * 0.5, 0.04), c, x, y + 0.25, z]]; for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) out.push([stud, c, x + (a - (nx - 1) / 2) * 0.5, y + 0.55, z + (b - (nz - 1) / 2) * 0.5]); return out; };
  const room = { shade: '#8a5a28' };
  scenery(group, merge([...lego(COL[0], 4, 2, 0, 0, 0), ...lego(COL[1], 2, 2, -0.4, 0.5, 0), ...lego(COL[2], 2, 2, 0.45, 0, 1), ...lego(COL[3], 2, 2, -0.35, 1, 0)]), coloured(), [[-3.5, 1.4, 1.1, 0.4], [18.2, 10, 1.1, -0.5], [-8, 8.5, 1.4, 1], [23.5, 3, 1.4, 2]], { ...room, wide: 3 });
  const beach = []; for (let k = 0; k < 6; k++) beach.push([new T.SphereGeometry(0.7, 5, 12, k * PI / 3, PI / 3), k % 2 ? '#ffffff' : COL[k / 2], 0, 0.7, 0]);
  scenery(group, merge(beach).rotateX(0), coloured(), [[-3.2, 5.2, 1], [17.6, 1.6, 1], [-9, 3.4, 1.4], [23, 9.5, 1.4]], room);
  const rings = [[cyl(0.8, 0.85, 0.15, 20), '#fff3d6', 0, 0.08, 0], [ball(0.2, 12), COL[0], 0, 1.75, 0]]; [0.72, 0.62, 0.52, 0.42].forEach((r, k) => rings.push([new T.TorusGeometry(r * 0.72, 0.2, 10, 22).rotateX(PI / 2), COL[(k + 1) % 5], 0, 0.36 + k * 0.36, 0]));
  scenery(group, merge(rings), coloured(), [[-3.4, 9.6, 1], [18, 5.8, 1], [-12.5, 6, 1.4], [27.5, 6.5, 1.4]], room);
  const crayon = c => [[cyl(0.16, 0.16, 1.7, 12).rotateZ(PI / 2), c, 0, 0.17, 0], [new T.ConeGeometry(0.15, 0.35, 12).rotateZ(-PI / 2), c, 1.02, 0.17, 0], [cyl(0.165, 0.165, 0.9, 12).rotateZ(PI / 2), '#fff', 0, 0.17, 0]];
  COL.forEach((c, k) => scenery(group, merge(crayon(c)), coloured(), [[[-2.6, 12.4, 0.9, 0.5], [16.8, 12.6, 0.9, 2.2], [16.9, 3.9, 0.9, 1.2], [-2.7, 3.2, 0.9, 2.4], [-5.6, 12, 0.9, 1.4]][k]], { ...room, wide: 1.6 }));

  const letter = (bg, rim, ch) => tex(128, 128, (g) => { g.fillStyle = rim; g.fillRect(0, 0, 128, 128); g.fillStyle = bg; g.beginPath(); g.roundRect(14, 14, 100, 100, 12); g.fill(); g.fillStyle = 'rgba(0,0,0,.2)'; g.font = '900 92px "Baloo 2", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 67, 75); g.fillStyle = '#fff'; g.fillText(ch, 64, 71); });
  const abc = [['#ef5350', '#c93532', 'A'], ['#4a90f5', '#2c6fd0', 'B'], ['#4cc06a', '#2f9a4c', 'C']], cube = roundBox(0.94, 0.74, 0.94, 0.06);
  const starTex = tex(128, 128, (g) => { g.fillStyle = '#7a4be0'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#9a6cf5'; g.beginPath(); g.roundRect(12, 12, 104, 104, 14); g.fill(); g.fillStyle = '#ffd94a'; g.beginPath(); for (let k = 0; k < 10; k++) { const a = -PI / 2 + k * PI / 5, r = k % 2 ? 17 : 36; g.lineTo(64 + Math.cos(a) * r, 66 + Math.sin(a) * r); } g.closePath(); g.lineJoin = 'round'; g.lineWidth = 8; g.strokeStyle = '#ffd94a'; g.stroke(); g.fill(); });
  // train tracks: moving sleepers and arrows
  const track = tex(128, 128, (g) => {
    g.fillStyle = '#b98a58'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#7b4f2b'; for (const x of [8, 72]) { g.beginPath(); g.roundRect(x, 10, 22, 108, 5); g.fill(); }
    g.fillStyle = '#e9edf5'; g.fillRect(0, 24, 128, 11); g.fillRect(0, 93, 128, 11); g.fillStyle = '#8f97aa'; g.fillRect(0, 35, 128, 4); g.fillRect(0, 104, 128, 4);
    g.fillStyle = '#ffe14a'; g.strokeStyle = '#5a3413'; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); g.moveTo(82, 64); g.lineTo(48, 44); g.lineTo(48, 84); g.closePath(); g.stroke(); g.fill();
  });
  const belts = [[3, 1], [9, -1]].map(([z, d]) => { const t = track.clone(); tiled(t, 9 * d, 1); t.needsUpdate = true; const m = new T.Mesh(lying(9, 0.9), lam({ map: t })); m.position.set(7, 0.012, z); m.receiveShadow = true; group.add(m); return t; });
  return {
    sky: '#e8b982', light: ['#ffffff', '#f2d9b8', 1.65, '#fff0d6', 2.05], bits: ['#ef5350', '#4a90f5', '#4cc06a'],
    wall: [{ m: instances(group, roundBox(0.98, 0.86, 0.98, 0.07), lam({ map: starTex }), 60), y: 0.43 }],
    stone: [{ m: instances(group, merge([[roundBox(0.93, 0.62, 0.93, 0.05), '#ffc629', 0, 0.31, 0], ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => [cyl(0.15, 0.15, 0.13, 16), '#ffd85e', x * 0.22, 0.68, z * 0.22])]), coloured(), 60), y: 0 }],
    crate: abc.map((a, k) => ({ m: instances(group, cube, lam({ map: letter(...a) }), CELLS), y: 0.37, pick: i => Math.floor(rand(i, 9) * 3) === k })),
    update({ time }) { for (const t of belts) t.offset.x = -(time * 0.9) % 1; },
  };
}

// ---------- Lava Factory ----------
function lava(group) {
  const crust = tex(256, 256, (g) => {
    g.fillStyle = '#ff9a1f'; g.fillRect(0, 0, 256, 256);
    for (let n = 0; n < 34; n++) { const x = rand(n, 1) * 256, y = rand(n, 2) * 256, r = 10 + rand(n, 3) * 24; g.fillStyle = n % 3 ? '#ff5a12' : '#ffd84a'; for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { g.beginPath(); g.ellipse(x + ox, y + oy, r, r * 0.55, n, 0, 7); g.fill(); } }
  });
  tiled(crust, 0.35, 0.35);
  const hot = new T.MeshBasicMaterial({ map: crust });
  ground(group, patches('#5b4450', 'rgba(120,90,100,.35)', 'rgba(50,32,42,.35)'));
  floor(group, checker('#96919c', '#807b88', (g) => { for (const [x, y] of [[9, 9], [55, 9], [9, 55], [55, 55]]) { g.fillStyle = 'rgba(40,44,60,.45)'; g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.arc(x - 1, y - 1, 1.4, 0, 7); g.fill(); } g.strokeStyle = 'rgba(40,44,60,.22)'; g.lineWidth = 2; g.strokeRect(1, 1, 62, 62); }));
  // lava pools with stone rims
  const blob = (r, seed) => { const s = new T.Shape(); for (let k = 0; k <= 40; k++) { const a = k / 40 * 2 * PI, q = r * (1 + 0.13 * Math.sin(a * 3 + seed) + 0.07 * Math.sin(a * 5 + seed * 2)); s[k ? 'lineTo' : 'moveTo'](Math.cos(a) * q * 1.25, Math.sin(a) * q); } const g = new T.ShapeGeometry(s); g.rotateX(-PI / 2); return g; };
  [[-4.4, 3.4, 1.5], [18.8, 8.8, 1.6], [-4, 11, 1.2], [18.4, 1.2, 1.1], [-10, 8, 2.2], [25, 4.5, 2.2]].forEach(([x, z, r], k) => {
    plane(group, blob(r + 0.28, k), lam({ color: '#3a2a35' }), x, -0.03, z); plane(group, blob(r, k), hot, x, -0.02, z);
    const h = plane(group, lying(r * 5), new T.MeshBasicMaterial({ map: glow, color: '#ff7a1a', transparent: true, opacity: 0.35, depthWrite: false, blending: T.AdditiveBlending }), x, 0.02, z); h.receiveShadow = false;
  });
  const streak = (a, w) => { const g = box(w, 2.1, 0.12); g.rotateX(-0.72); g.translate(0, 1.15, 1.22); g.rotateY(a); return [g, '#ff8a1f']; };
  scenery(group, merge([[cyl(0.6, 2.2, 2.4, 14), '#4a3540', 0, 1.2, 0], [cyl(0.66, 0.62, 0.22, 14), '#6a4c55', 0, 2.42, 0], [cyl(0.48, 0.48, 0.04, 14), '#ffc93a', 0, 2.54, 0], streak(0.1, 0.34), streak(1.5, 0.28), streak(-1.2, 0.28)]), lam({ vertexColors: true, emissive: '#301008' }), [[-8.2, 3, 1.1, 0], [22.6, 8.4, 1.1, 0]], { shade: '#180a10', wide: 5 });
  const stacks = [[-3, 7.2, 1, 0.2], [17.4, 5.2, 1, -0.2], [-7, 12, 1.2, 0.4], [21.6, 1, 1.2, -0.4]];
  scenery(group, merge([[roundBox(1.5, 0.8, 1.1, 0.06), '#6d7690', 0, 0.4, 0], [box(1.54, 0.12, 1.14), '#ff9a2e', 0, 0.62, 0], [cyl(0.2, 0.26, 1.5, 12), '#525a73', -0.4, 1.4, 0], [cyl(0.25, 0.25, 0.14, 12), '#ff9a2e', -0.4, 2.1, 0], [cyl(0.16, 0.2, 1.1, 12), '#525a73', 0.35, 1.2, 0], [cyl(0.2, 0.2, 0.12, 12), '#ff9a2e', 0.35, 1.7, 0], [box(0.4, 0.3, 0.04), '#ffd84a', 0, 0.3, 0.56]]), coloured(), stacks, { shade: '#180a10' });
  const smoke = instances(group, leafy(4), lam({ color: '#d9d2dc', transparent: true, opacity: 0.55, depthWrite: false }), stacks.length * 4, { cast: false, receive: false, order: 5 });
  sprinkle(group, new T.DodecahedronGeometry(0.22), 60, ['#4a3540', '#6b5060', '#3c2b36'], 51);

  const steel = (base, line) => tex(128, 128, (g) => { g.fillStyle = line; g.fillRect(0, 0, 128, 128); g.fillStyle = base; g.beginPath(); g.roundRect(17, 17, 94, 94, 10); g.fill(); g.fillStyle = 'rgba(255,255,255,.09)'; g.fillRect(17, 17, 94, 30); for (const [x, y] of [[10, 10], [118, 10], [10, 118], [118, 118]]) { g.fillStyle = '#2a2d3a'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); } });
  const planks = tex(128, 128, (g) => { for (let k = 0; k < 4; k++) { g.fillStyle = ['#eab266', '#dda253', '#f0bd75', '#d5994a'][k]; g.fillRect(0, k * 32, 128, 32); g.fillStyle = 'rgba(105,55,15,.75)'; g.fillRect(0, k * 32, 128, 4); } for (let n = 0; n < 12; n++) { g.fillStyle = 'rgba(70,30,8,.25)'; g.fillRect(rand(n, 1) * 90, rand(n, 2) * 124, 34, 2); } });
  const straps = [-0.28, 0.28].map(x => [roundBox(0.11, 0.715, 0.91, 0.02), '#6b4a33', x, 0.36, 0]);
  // Vents: a striped metal frame and scorch marks always show where they are and how far they reach.
  const vents = tilesOf('lava', 'vent'), off = specialTiles('lava').offset, REACH = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
  const hazard = (a, b) => tex(128, 128, (g) => { g.fillStyle = a; g.fillRect(0, 0, 128, 128); g.strokeStyle = b; g.lineWidth = 22; for (let o = -128; o <= 128; o += 64) { g.beginPath(); g.moveTo(o - 12, 140); g.lineTo(o + 140, -12); g.stroke(); } });
  const base = instances(group, roundBox(0.96, 0.1, 0.96, 0.03), lam({ map: hazard('#ffcf24', '#2b2d38') }), vents.length);
  const well = instances(group, roundBox(0.72, 0.11, 0.72, 0.03), lam({ color: '#22242e' }), vents.length);
  const barG = merge([-0.24, -0.08, 0.08, 0.24].map(x => [box(0.06, 0.05, 0.66), '#8b93ab', x, 0, 0]));
  const scorch = instances(group, lying(1.1), new T.MeshBasicMaterial({ map: glow, color: '#1c1218', transparent: true, opacity: 0.55, depthWrite: false }), 20, { cast: false, receive: false });
  const lids = [], mouths = [], signs = []; let sc = 0;
  vents.forEach((i, k) => {
    const x = i % W, z = (i / W) | 0;
    put(base, k, x, 0.03, z); put(well, k, x, 0.035, z);
    mouths.push(plane(group, lying(0.64), new T.MeshBasicMaterial({ color: '#ff5a12' }), x, 0.094, z));
    const lid = new T.Mesh(barG, coloured()); lid.position.set(x, 0.115, z); lid.castShadow = true; group.add(lid); lids.push(lid);
    signs.push(badge(group, '!', '#e5281e', 0.95));
    for (const [dx, dz] of REACH.slice(1)) put(scorch, sc++, x + dx, 0.008, z + dz);
  });
  done(base, vents.length); done(well, vents.length); done(scorch, sc);
  const danger = instances(group, lying(0.98), new T.MeshBasicMaterial({ map: hazard('#ff2d12', '#ffd21f'), transparent: true, depthWrite: false }), 25, { cast: false, receive: false, order: 1 });
  const jetG = cyl(0.2, 0.3, 1, 14); jetG.translate(0, 0.5, 0);
  const jet = new T.Mesh(jetG, hot), jet2 = new T.Mesh(jetG, new T.MeshBasicMaterial({ color: '#fff3b0' })), burst = plane(group, lying(5), new T.MeshBasicMaterial({ map: glow, color: '#ff7a1a', transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending }), 0, 0.3, 0);
  burst.receiveShadow = false; burst.renderOrder = 4; group.add(jet, jet2);
  const blobs = instances(group, ball(0.5, 9), new T.MeshBasicMaterial({ color: '#fff' }), 130, { cast: false, receive: false }); blobs.setColorAt(0, color('#fff'));
  const low = new T.Color('#7a2410'), high = new T.Color('#fff0a0'), started = vents.map(() => -9);
  return {
    sky: '#5b4450', light: ['#fff0ea', '#a87468', 1.75, '#ffe2bd', 2.25], bits: ['#eab266', '#c98c43', '#6b4a33'],
    wall: [{ m: instances(group, roundBox(0.99, 0.84, 0.99, 0.06), lam({ map: steel('#4a5068', '#31364a') }), 60), y: 0.42 }, { m: instances(group, roundBox(1.01, 0.09, 1.01, 0.03), new T.MeshBasicMaterial({ color: '#ff8a24' }), 60, { cast: false, receive: false }), y: 0.5 }],
    stone: [{ m: instances(group, roundBox(0.93, 0.74, 0.93, 0.07), lam({ map: steel('#2f6fd6', '#cfe0fb') }), 60), y: 0.37 }, { m: instances(group, merge([[cyl(0.2, 0.22, 0.08, 6), '#e6eefc', 0, 0.76, 0]]), coloured(), 60), y: 0 }],
    crate: [{ m: instances(group, roundBox(0.88, 0.68, 0.88, 0.03), lam({ map: planks }), CELLS), y: 0.36 }, { m: instances(group, merge(straps), coloured(), CELLS), y: 0 }],
    update({ snap, time }) {
      crust.offset.set(time * 0.012 % 1, time * 0.02 % 1);
      let n = 0, b = 0, live = -1;
      const open = (x, z) => snap.grid[z * W + x] === '0';
      const drop = (x, y, z, s, hex) => { if (b < 130 && s > 0.01) { put(blobs, b, x, y, z, s); blobs.setColorAt(b++, color(hex)); } };
      vents.forEach((i, k) => {
        const x = i % W, z = (i / W) | 0, ph = (snap.tick + off[i]) % VENT_CYCLE, clear = open(x, z);
        const w = clear ? (ph - (VENT_CYCLE - VENT_WARN)) / VENT_WARN : 0; // 0 → 1 while it builds up
        mouths[k].material.color.lerpColors(low, high, w > 0 ? 0.4 + 0.35 * w + 0.25 * Math.sin(time * (12 + w * 26)) : 0.15 + 0.08 * Math.sin(time * 2 + k));
        const rattle = w > 0 ? w * 0.05 : 0; // the lid shakes harder and harder
        lids[k].position.set(x + Math.sin(time * 71) * rattle, 0.115 + Math.abs(Math.sin(time * 43)) * rattle * 2.2, z + Math.cos(time * 63) * rattle); lids[k].visible = clear;
        signs[k].visible = w > 0;
        if (w > 0) {
          signs[k].position.set(x, 1.15 + Math.abs(Math.sin(time * (5 + w * 6))) * 0.25, z);
          for (const [dx, dz] of REACH) if (open(x + dx, z + dz)) put(danger, n++, x + dx, dx || dz ? 0.018 : 0.088, z + dz);
          for (let q = 0; q < 7; q++) { const f = (time * (1.2 + w) + rand(q, k)) % 1, a = rand(q, k + 7) * 6.28; drop(x + Math.cos(a) * 0.22 * (1 + f * 0.5), 0.1 + f * (0.35 + w * 0.6), z + Math.sin(a) * 0.22, (0.07 + 0.1 * w) * (1 - f), q % 2 ? '#ffb52e' : '#ff6a1a'); }
        }
        if (ph < 12 && clear && time - started[k] > 2) started[k] = time;
        const t = time - started[k];
        if (t < 0 || t > 1.1) return;
        live = k; // erupting: a jet shoots up and lava rains on every square it burns
        const up = Math.min(1, t / 0.09) * (t < 0.45 ? 1 : Math.max(0, 1 - (t - 0.45) / 0.22)), wide = 1 + 0.12 * Math.sin(time * 50);
        jet.position.set(x, 0.06, z); jet.scale.set(wide * 1.25, 0.01 + up * 2.3, wide * 1.25); jet2.position.set(x, 0.07, z + 0.06); jet2.scale.set(wide * 0.75, 0.01 + up * 2.36, wide * 0.75);
        jet.visible = jet2.visible = up > 0.02; burst.position.set(x, 0.3, z); burst.material.opacity = 0.75 * Math.max(0, 1 - t / 0.75);
        const ways = REACH.filter(([dx, dz]) => open(x + dx, z + dz));
        for (let q = 0; q < 90; q++) {
          const f = t - rand(q, 1) * 0.3; if (f < 0) continue;
          const [dx, dz] = ways[q % ways.length], vy = 5.5 + rand(q, 2) * 3.5, land = vy / 9, g = Math.min(f, land), y = 0.2 + vy * g - 9 * g * g;
          const tx = dx + (rand(q, 3) - 0.5) * 0.8, tz = dz + (rand(q, 4) - 0.5) * 0.8, m = g / land, s = (0.13 + rand(q, 5) * 0.2) * (f > land ? Math.max(0, 1 - (f - land) / 0.15) : 1);
          drop(x + tx * m, Math.max(0.08, y), z + tz * m, s, m < 0.3 ? '#fff3b0' : m < 0.6 ? '#ffc02e' : m < 0.85 ? '#ff7a1a' : '#e23a10');
        }
      });
      if (live < 0) { jet.visible = jet2.visible = false; burst.material.opacity = 0; }
      done(danger, n); danger.material.opacity = 0.72 + 0.28 * Math.sin(time * 14); done(blobs, b);
      stacks.forEach(([x, z, s], k) => { for (let q = 0; q < 4; q++) { const f = (time * 0.22 + q / 4 + k * 0.13) % 1; put(smoke, k * 4 + q, x - 0.4 * s + f * 0.5, 2.2 * s + f * 1.6, z, (0.16 + f * 0.36) * (1 - f * f * 0.6)); } });
      done(smoke, stacks.length * 4);
    },
  };
}

const MAKERS = { park, beach, candy, snow, toy, lava };
