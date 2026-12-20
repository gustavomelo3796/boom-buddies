// The cast as real 3D figures, built from simple shapes: jointed legs and arms, a painted face that blinks, hats and hair.
// RULE: every figure shares one skeleton and one scale, so everybody is the same size (a little more than one square with a hat).
import { merge, rand, tex, star } from './kit3d.js';

export const TILT = 0.66;            // figures lean back this much so the high camera sees their faces
export const FIGURE = 0.93;    // the one size for everybody
const HIP = 0.29, KNEE = 0.15, SHOULDER = 0.5, NECK = 0.57, HEAD = 0.235, R = 0.255;
let T = null, G = null;

function shapes() {
  const cap = (r, l) => new T.CapsuleGeometry(r, l, 4, 11);
  return { ball: new T.SphereGeometry(1, 16, 12), blob: new T.SphereGeometry(1, 9, 7), cap, cyl: (a, b, h, n = 16) => new T.CylinderGeometry(a, b, h, n), ring: (r, t, n = 28) => new T.TorusGeometry(r, t, 8, n), cone: (r, h) => new T.ConeGeometry(r, h, 10), box: new T.BoxGeometry(1, 1, 1) };
}
/** Collects coloured shapes and joins them into one mesh. add(shape, colour, [x,y,z], [sx,sy,sz] or size, [rx,ry,rz, order]) */
function maker() {
  const list = [], m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), w = new T.Vector3();
  return {
    list,
    add(g, hex, at = [0, 0, 0], size = 1, rot = [0, 0, 0]) {
      const s = Array.isArray(size) ? size : [size, size, size];
      list.push([g.clone().applyMatrix4(m.compose(v.set(...at), q.setFromEuler(e.set(rot[0], rot[1], rot[2], rot[3] || 'XYZ')), w.set(...s))), hex]); return this;
    },
    both(g, hex, at, size, rot = [0, 0, 0]) { // mirrored left and right
      this.add(g, hex, at, size, rot); return this.add(g, hex, [-at[0], at[1], at[2]], size, [rot[0], -rot[1], -rot[2], rot[3]]);
    },
  };
}
/** A surface from a formula: f(u, v) -> [x, y, z], u around (closed), v outwards. */
function surface(f, nu = 48, nv = 5) {
  const pos = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...f(i / nu * Math.PI * 2, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d, a, b, c, b, d, c); }
  // two sides: give each its own points so light falls right on both
  const n = pos.length / 3, half = idx.length / 2, up = [], down = [];
  for (let k = 0; k < idx.length; k += 12) { up.push(...idx.slice(k, k + 6)); down.push(...idx.slice(k + 6, k + 12).map(i => i + n)); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([...pos, ...pos], 3)); g.setIndex([...up, ...down]); g.computeVertexNormals();
  return half ? g : g;
}

// ---------- faces ----------
const K = 269; // pixels per radian on the face
function paintFace(f, closed) {
  return tex(512, 384, (g) => {
    const X = a => 256 + a * K, Y = a => 192 - a * K, el = (x, y, rx, ry, r = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, r, 0, 7); };
    g.lineCap = g.lineJoin = 'round';
    if (f.mask) { // ninja mask over the lower half
      g.fillStyle = f.mask; g.beginPath(); g.moveTo(0, 384); g.lineTo(0, Y(-0.13)); g.quadraticCurveTo(X(0), Y(-0.02), 512, Y(-0.13)); g.lineTo(512, 384); g.fill();
    } else if (f.cheek !== 0) for (const s of [-1, 1]) {
      const c = g.createRadialGradient(X(s * 0.62), Y(-0.22), 4, X(s * 0.62), Y(-0.22), 52); c.addColorStop(0, f.cheek || 'rgba(255,105,105,.6)'); c.addColorStop(1, 'rgba(255,110,110,0)');
      g.fillStyle = c; g.fillRect(X(s * 0.62) - 60, Y(-0.22) - 60, 120, 120);
    }
    if (f.freckles) { g.fillStyle = 'rgba(190,95,50,.75)'; for (const s of [-1, 1]) for (const [a, b] of [[0.42, -0.2], [0.52, -0.14], [0.56, -0.26], [0.66, -0.2], [0.47, -0.3], [0.2, -0.16]]) { el(X(s * a), Y(b), 4.5, 4.5); g.fill(); } }
    for (const s of [-1, 1]) {
      const x = X(s * 0.4), y = Y(0.02), rx = 50, ry = 62;
      if (closed) {
        g.strokeStyle = '#2a1a16'; g.lineWidth = 12; g.beginPath(); g.arc(x, y - 16, 42, 0.35, Math.PI - 0.35); g.stroke();
      } else {
        el(x, y, rx, ry); g.fillStyle = '#fff'; g.fill(); g.save(); g.clip();
        const ix = x - s * 7, iy = y + 2, c = g.createRadialGradient(ix, iy + 14, 4, ix, iy, 40); c.addColorStop(0, f.eyeLight); c.addColorStop(1, f.eye);
        el(ix, iy, 38, 43); g.fillStyle = c; g.fill(); g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,.45)'; g.stroke();
        el(ix, iy, 20, 24); g.fillStyle = '#0d0b12'; g.fill();
        g.fillStyle = 'rgba(40,20,40,.22)'; g.fillRect(x - 60, y - 66, 120, 22); g.restore();
        g.fillStyle = '#fff'; el(ix - 13, iy - 17, 12, 14); g.fill(); el(ix + 14, iy + 18, 6, 7); g.fill();
        g.strokeStyle = '#1c1114'; g.lineWidth = f.lashes ? 12 : 8; g.beginPath(); g.ellipse(x, y, rx, ry, 0, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
        if (f.lashes) { g.lineWidth = 8; for (const [a, l] of [[0.1, 20], [0.3, 20], [0.52, 16]]) { const t = Math.PI * 1.5 + s * (Math.PI / 2 - a); const px = x + Math.cos(t) * rx, py = y + Math.sin(t) * ry; g.beginPath(); g.moveTo(px, py); g.lineTo(px + s * l, py - l * 0.75); g.stroke(); } }
      }
      // brow
      g.strokeStyle = f.brow; g.lineWidth = f.browW || 17; g.beginPath();
      const by = Y(0.35);
      if (f.angry) { g.moveTo(x + s * 50, by - 14); g.lineTo(x - s * 42, by + 34); } else { g.moveTo(x + s * 46, by + 10); g.quadraticCurveTo(x + s * 4, by - 22, x - s * 40, by + 2); }
      g.stroke();
    }
    if (f.mask) { g.strokeStyle = '#fff'; g.lineWidth = 10; g.beginPath(); g.arc(X(0), Y(-0.27), 40, 0.35, Math.PI - 0.35); g.stroke(); return; }
    if (f.smile) { // small closed smile
      g.strokeStyle = '#8f3038'; g.lineWidth = 9; g.beginPath(); g.moveTo(X(-0.17), Y(-0.36)); g.quadraticCurveTo(X(0), Y(-0.5), X(0.17), Y(-0.36)); g.stroke(); return;
    }
    // open smile with teeth and tongue
    const mx = X(0), my = Y(f.mouthY ?? -0.4), mw = f.mouthW || 62;
    g.save(); g.beginPath(); g.moveTo(mx - mw, my - 12); g.quadraticCurveTo(mx, my + 8, mx + mw, my - 12); g.bezierCurveTo(mx + mw * 0.85, my + 58, mx - mw * 0.85, my + 58, mx - mw, my - 12); g.closePath();
    g.fillStyle = '#6d1420'; g.fill(); g.clip(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(mx, my - 10, mw * 0.9, 19, 0, 0, 7); g.fill(); g.fillStyle = '#ff7c86'; g.beginPath(); g.ellipse(mx, my + 44, mw * 0.5, 18, 0, 0, 7); g.fill(); g.restore();
    g.strokeStyle = '#5a1a1c'; g.lineWidth = 6; g.beginPath(); g.moveTo(mx - mw - 4, my - 16); g.quadraticCurveTo(mx, my + 8, mx + mw + 4, my - 16); g.stroke();
  });
}
function faceGeometry() {
  const g = new T.PlaneGeometry(1, 1, 20, 16), p = g.attributes.position, n = g.attributes.normal, r = R * 1.012;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2 * 256 / K, v = p.getY(i) * 2 * 192 / K, x = Math.sin(u) * Math.cos(v), y = Math.sin(v), z = Math.cos(u) * Math.cos(v); p.setXYZ(i, x * r, y * r * 0.96, z * r); n.setXYZ(i, x, y, z); }
  return g;
}

// ---------- building blocks ----------
function headBase(h, skin, { ears = true, nose = skin, noseSize = 0.034 } = {}) {
  h.add(G.ball, skin, [0, 0, 0], [R, R * 0.96, R]);
  if (ears) h.both(G.ball, skin, [R * 0.98, -0.02, -0.01], [0.04, 0.062, 0.05]);
  if (nose) h.add(G.ball, nose, [0, -0.045, R * 0.985], [noseSize * 1.1, noseSize, noseSize]);
}
// Hair covering the back and top, leaving the face free.
function hairCap(h, hex, { r = 1.07, back = 0.62, len = 1.72 } = {}) {
  h.add(new T.SphereGeometry(R * r, 24, 14, 0, Math.PI * 2, 0, len), hex, [0, 0.004, -0.012], [1.02, 1, 1.02], [-back, 0, 0]);
}
function fringe(h, hex, list) { for (const [x, y, z, sx, sy, sz, rz = 0] of list) h.add(G.ball, hex, [x, y, z], [sx, sy, sz], [0, 0, rz]); }
function chain(h, hex, pts, n, r0, r1, shape = G.blob) { // a tail or braid: beads along a curve
  const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), v = new T.Vector3();
  for (let k = 0; k < n; k++) { const t = k / (n - 1), r = r0 + (r1 - r0) * t; c.getPoint(t, v); h.add(shape, hex, [v.x, v.y, v.z], [r, r * 1.08, r]); }
}
function torso(b, hex, { top = 0.115, waist = 0.135, hem = 0.15, low = 0.27, flat = 0.82 } = {}) {
  const p = [[0, 0.575], [top * 0.6, 0.57], [top, 0.535], [(top + waist) / 2, 0.46], [waist, 0.38], [hem, low], [hem * 0.9, low - 0.012], [0, low - 0.012]].reverse();
  b.add(new T.LatheGeometry(p.map(([x, y]) => new T.Vector2(x, y)), 26), hex, [0, 0, 0], [1, 1, flat]);
}
const buttons = (b, hex, xs, ys, z, s = 0.013) => { for (const x of xs) for (const y of ys) b.add(G.blob, hex, [x, y, z], [s, s, s * 0.7]); };
function arm(a, { sleeve, fore, hand, cuff, short, band, slim }) { // hangs down from the shoulder
  a.add(G.cap(0.047, 0.07), sleeve, [0, -0.05, 0]);
  a.add(G.cap(short ? 0.034 : 0.044, 0.07), short ? fore : sleeve, [0, -0.135, 0.006]);
  if (cuff) a.add(G.cyl(0.05, 0.053, 0.035), cuff, [0, -0.175, 0.008]);
  if (band) a.add(G.cyl(0.05, 0.05, 0.022), band, [0, -0.1, 0.002]);
  a.add(G.ball, hand, [0, -0.222, 0.012], [0.043, 0.047, 0.043]); a.add(G.blob, hand, [0, -0.205, 0.05], [0.017, 0.022, 0.017]);
}
function thigh(l, hex, r = 0.062) { l.add(G.cap(r, 0.09), hex, [0, -0.065, 0]); }
function shin(l, { leg, shoe, sole, r = 0.057, flare = 0, cuff, boot, band, ribbon, leafy, stripes, foot = 1 }) { // hangs down from the knee
  l.add(G.cyl(r, r + flare, 0.13), leg, [0, -0.05, 0]); l.add(G.ball, leg, [0, 0.01, 0], [r, r * 0.8, r]);
  if (cuff) l.add(G.cyl(r + flare + 0.012, r + flare + 0.012, 0.03), cuff, [0, -0.095, 0]);
  if (boot) { l.add(G.cyl(0.066, 0.06, 0.1), shoe, [0, -0.06, 0]); l.add(G.ring(0.064, 0.011), boot, [0, -0.012, 0], 1, [Math.PI / 2, 0, 0]); }
  if (band) l.add(G.cyl(r + 0.006, r + 0.006, 0.02), band, [0, -0.04, 0]);
  if (ribbon) for (const q of [-0.4, 0.4]) l.add(G.ring(r + 0.004, 0.009, 18), ribbon, [0, -0.045, 0], 1, [Math.PI / 2, q, 0]);
  if (stripes) for (const y of [0.03, -0.018, -0.062]) l.add(G.cyl(r + 0.004, r + 0.004, 0.022), stripes, [0, y, 0]);
  if (leafy) { l.add(G.cyl(0.058, 0.056, 0.08), shoe, [0, -0.065, 0]); for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283; l.add(G.blob, leafy, [Math.sin(a) * 0.062, -0.028, Math.cos(a) * 0.062], [0.026, 0.034, 0.01], [0.55, a, 0, 'YXZ']); } }
  l.add(G.ball, shoe, [0, -0.105, 0.028 * foot], [0.063 * foot, 0.045, 0.092 * foot]);
  l.add(G.cyl(0.062, 0.064, 0.022), sole || shoe, [0, -0.135, 0.028 * foot], [foot, 1, 1.45 * foot]);
}
const starFlat = r => star(r, 0.02, 0.48);

/** A smooth tube along a few points that gets thinner: radius(0..1). */
export function taper(T, pts, radius, N = 28, R = 18) {
  const path = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), g = new T.TubeGeometry(path, N, 1, R), p = g.attributes.position, v = new T.Vector3();
  for (let i = 0; i <= N; i++) { const c = path.getPointAt(i / N), r = radius(i / N); for (let j = 0; j <= R; j++) { const k = i * (R + 1) + j; v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c); p.setXYZ(k, v.x, v.y, v.z); } }
  g.computeVertexNormals(); return g;
}

const on = (az, el, r = R * 1.07) => [Math.sin(az) * Math.cos(el) * r, Math.sin(el) * r, Math.cos(az) * Math.cos(el) * r]; // a point on the head
const locks = h => (c, pts, r, end = 0.008) => h.add(taper(T, pts, t => r * (1 - t ** 3) * Math.min(1, 0.45 + t * 2.2) + end, 26, 7), c); // one lock of hair along a few points
function sideFringe(lock, hair, light) { // big fringe swept to one side from a parting
  for (let k = 4; k >= 0; k--) { const e = k * 0.14;
    lock(k % 2 ? light : hair, [on(0.5, 1.04 + e * 0.5), on(0.08, 0.8 + e), on(-0.45, 0.6 + e), on(-0.92, 0.36 + e), on(-1.28, 0.04 + e * 0.8, R * 1.09), on(-1.48, -0.26 + e * 0.5, R * 1.1)], 0.04); }
  for (let k = 3; k >= 0; k--) { const e = k * 0.15; lock(k % 2 ? light : hair, [on(0.44, 1.06 + e * 0.5), on(0.78, 0.76 + e), on(1.1, 0.42 + e), on(1.34, 0.06 + e * 0.8, R * 1.09), on(1.48, -0.26 + e * 0.5, R * 1.1)], 0.037); }
}
function straightHair(lock, under, hair, light, low) { // long, smooth and loose, down to `low`
  const fall = (a, r, c, size, d) => { const x = Math.sin(a), y = Math.cos(a), at = (q, h) => [x * q * r, h, y * q * r - 0.025 - Math.max(0, 0.05 - h) * 0.1]; lock(c, [at(0.03, 0.225), at(0.17, 0.2), at(0.255, 0.07), at(0.275, -0.06), at(0.272, -0.18), at(0.262, low * 0.8), at(0.245, low - d)], size, 0.022); };
  for (let k = 0; k < 9; k++) fall(1.6 + k / 8 * (Math.PI * 2 - 3.2), 0.9, under, 0.066, 0);
  for (let k = 0; k < 17; k++) fall(1.36 + k / 16 * (Math.PI * 2 - 2.72), 1, k % 3 === 1 ? light : hair, 0.047, (k % 2) * 0.006);
}
const badge = r => { const g = star(r, 0.016, 0.5); g.rotateX(Math.PI / 2); return g; }; // a star facing forward
function moon(r) { // a crescent
  const c = new T.Shape(); c.absarc(0, 0, r, 0.7, Math.PI * 2 - 0.7, false); c.absarc(r * 0.5, 0, r * 0.7, Math.PI * 2 - 1.18, 1.18, true);
  return new T.ExtrudeGeometry(c, { depth: r * 0.3, bevelEnabled: true, bevelSize: r * 0.08, bevelThickness: r * 0.08, bevelSegments: 1, curveSegments: 10 });
}
const GIRL = { nose: '#ffc3b0', noseSize: 0.026 }, SKIN = '#ffdac6', sweet = (eye, eyeLight, brow) => ({ eye, eyeLight, brow, browW: 14, lashes: true, smile: true, cheek: 'rgba(255,105,125,.75)' });
function neckline(b, strap) { b.add(G.ball, SKIN, [0, 0.56, 0.018], [0.074, 0.044, 0.073]).add(G.cyl(0.038, 0.042, 0.06), SKIN, [0, 0.58, 0]); if (strap) b.both(G.cap(0.008, 0.05), strap, [0.062, 0.55, 0.064], 1, [-0.5, 0, -0.2]); }

// ---------- the cast ----------
const CAST = {
  rosa(o, m) {
    const pink = o === 1, jacket = pink ? '#ff9fcb' : '#fbfbff', hat = pink ? '#ffb3d6' : '#ffffff', hair = '#6b3a20';
    headBase(m.head, '#ffd9bd');
    hairCap(m.head, hair, { r: 1.08 });
    for (let k = 0; k < 46; k++) { // curls: a cloud around the sides and back
      const a = 0.95 + rand(k, 3) * 4.4, y = 0.13 - rand(k, 5) * 0.36, r = 0.285 + rand(k, 9) * 0.06 - Math.max(0, y) * 0.35;
      m.head.add(G.blob, k % 3 ? hair : '#7d4728', [Math.sin(a) * r, y, Math.cos(a) * r - 0.02], 0.056 + rand(k, 7) * 0.024);
    }
    fringe(m.head, hair, [[-0.09, 0.185, 0.17, 0.13, 0.062, 0.07, 0.35], [0.1, 0.19, 0.165, 0.12, 0.06, 0.07, -0.4], [0.02, 0.215, 0.15, 0.11, 0.06, 0.08]]);
    m.head.add(G.cyl(0.175, 0.165, 0.12), hat, [0, 0.285, -0.03], 1, [-0.06, 0, 0]);
    for (let k = 0; k < 7; k++) { const a = k / 7 * 6.28; m.head.add(G.ball, hat, [Math.sin(a) * 0.125, 0.385, Math.cos(a) * 0.125 - 0.04], [0.1, 0.105, 0.1]); }
    m.head.add(G.ball, hat, [0, 0.44, -0.04], [0.15, 0.09, 0.15]);
    torso(m.body, jacket, { hem: 0.175 });
    if (pink) { m.body.add(G.ball, '#ffffff', [0, 0.36, 0.055], [0.125, 0.14, 0.1]); m.body.both(G.box, '#ffffff', [0.06, 0.5, 0.085], [0.02, 0.1, 0.02]); }
    else buttons(m.body, '#33343f', [-0.04, 0.04], [0.33, 0.39, 0.45], 0.118);
    const scarf = pink ? '#ff6fae' : '#e2322f';
    m.body.add(G.ring(0.09, 0.03), scarf, [0, 0.56, 0.005], 1, [Math.PI / 2, 0, 0]); m.body.both(G.ball, scarf, [0.035, 0.5, 0.11], [0.03, 0.045, 0.018], [0, 0, 0.5]); m.body.add(G.blob, scarf, [0, 0.535, 0.11], 0.026);
    const legs = pink ? '#ffffff' : '#585b66', shoe = pink ? '#ff6fae' : '#1d1e26';
    return { arm: { sleeve: jacket, hand: '#ffd9bd', cuff: jacket }, thigh: [legs], shin: { leg: legs, shoe, cuff: legs, flare: 0.006 },
      face: { eye: '#3d1d0d', eyeLight: '#8a4c22', brow: '#4a2513', lashes: true } };
  },
  lila(o, m) { // fairy: one long red braid, flower crown, petal dress, see-through wings, leaf boots
    const hair = ['#d8281c', '#b91a14'], light = ['#ee4630', '#cf2a1c'], mint = ['#7fdca6', '#a9efc6'], leaf = '#46bf5c', petal = ['#ffd21f', '#ffe867'];
    headBase(m.head, SKIN, GIRL); hairCap(m.head, ['#b91a14', '#d8281c'], { r: 1.07 });
    const lock = locks(m.head);
    for (let k = 0; k < 15; k++) { const a = 1.42 + k / 14 * 3.3, b = a + (4.45 - a) * 0.5; lock(k % 3 === 1 ? light : hair, [on(a, 1.35), on(a, 0.75, R * 1.09), on(a, 0.15, R * 1.11), on(b, -0.35, R * 1.08), [-0.2, -0.135, 0.0]], 0.05, 0.014); } // all swept over to the braid
    sideFringe(lock, hair, light);
    for (let k = 0; k < 6; k++) for (const q of [-1, 1]) { const t = k / 5, w = 0.06 - t * 0.014; m.head.add(G.ball, q > 0 ? hair : light, [-0.235 - Math.sin(t * 2.6) * 0.02 + q * w * 0.5, -0.12 - t * 0.265 - (q > 0 ? 0.026 : 0), 0.075 + t * 0.035], [w * 0.92, w * 0.72, w], [0, 0, q * 0.7]); }
    m.head.add(G.cyl(0.028, 0.028, 0.024), leaf, [-0.245, -0.43, 0.11]); lock(hair, [[-0.245, -0.43, 0.11], [-0.25, -0.475, 0.115], [-0.235, -0.525, 0.12]], 0.044, 0.004);
    m.head.add(new T.TorusGeometry(R * 1.17, 0.014, 6, 30, Math.PI), leaf, [0, 0, 0.0], [1, 1, 1.4], [0.06, 0, 0]);
    const tint = ['#ff6fae', '#38c3e8', '#ff8a3c', '#ffd21f', '#c98bf2', '#ff6fae', '#a6e34a'];
    for (let k = 0; k < 7; k++) { const a = Math.PI * (0.14 + k / 6 * 0.72), big = k === 3 ? 1.25 : 1, x = Math.cos(a) * 0.307, y = Math.sin(a) * 0.307, z = 0.035;
      for (let n = 0; n < 5; n++) { const u = n / 5 * 6.283 + 0.3; m.head.add(G.blob, tint[k], [x + Math.cos(u) * 0.029 * big, y + Math.sin(u) * 0.029 * big, z], [0.023 * big, 0.023 * big, 0.014]); }
      m.head.add(G.blob, k === 3 ? '#ff9a2e' : '#ffe14d', [x, y, z + 0.011], [0.016 * big, 0.016 * big, 0.012]);
      if (k < 6) { const b = a + Math.PI * 0.06; m.head.add(G.blob, leaf, [Math.cos(b) * 0.325, Math.sin(b) * 0.325, z - 0.012], [0.014, 0.034, 0.01], [0, 0, b - Math.PI / 2]); } }
    torso(m.body, mint, { top: 0.102, waist: 0.094, hem: 0.12, low: 0.3 }); neckline(m.body, '#7fdca6');
    for (let k = 0; k < 3; k++) m.body.both(G.blob, petal, [0.128 + k * 0.016, 0.535 - k * 0.012, 0.035 - k * 0.035], [0.042, 0.018, 0.03], [0, 0, -0.5]);
    m.body.add(G.cyl(0.098, 0.105, 0.028), leaf, [0, 0.388, 0], [1, 1, 0.84]);
    const bloom = (n, r, y, drop, c, ph, point) => m.body.add(surface((u, v) => { const e = Math.abs(Math.cos(u * n / 2 + ph)), w = point ? e : Math.sqrt(e), q = 0.08 + (r - 0.08) * v * (0.86 + 0.14 * w); return [Math.sin(u) * q, y - drop * v ** 1.5 * (0.6 + 0.4 * w) + 0.01 * v * w, Math.cos(u) * q * 0.95]; }, n * 10, 5), c); // a flower turned upside down
    bloom(8, 0.215, 0.365, 0.125, ['#8fe6b4', '#bff5d5'], 0.8); bloom(8, 0.235, 0.378, 0.11, petal, 0); bloom(9, 0.155, 0.39, 0.05, ['#46bf5c', '#86e08f'], 0.4, true);
    return { out: 0.36, wings: true, arm: { sleeve: SKIN, hand: SKIN, slim: 0.84 }, thigh: [SKIN, 0.052], hips: '#ffe15a', shin: { leg: SKIN, shoe: ['#35ad4d', '#69d676'], sole: '#2b8f3f', r: 0.047, foot: 0.96, leafy: ['#35ad4d', '#8be88f'] }, face: sweet('#157a2b', '#6fe650', '#a3301a') };
  },
  roxy(o, m) { // pop star: long straight blonde hair, star clip, sparkling blue dress, headset microphone, dark blue boots
    const hair = ['#e9a92c', '#f7c750'], light = ['#f5bd42', '#ffdd7c'], blue = ['#1257e0', '#2f8dff'], navy = ['#16265e', '#26408f'];
    headBase(m.head, SKIN, GIRL); hairCap(m.head, ['#e0a02a', '#f2bd45'], { r: 1.07 });
    const lock = locks(m.head); straightHair(lock, ['#cf8c1e', '#dd9d2c'], hair, light, -0.36);
    for (const q of [-1, 1]) lock(light, [[q * 0.235, 0.08, 0.06], [q * 0.262, -0.02, 0.07], [q * 0.262, -0.14, 0.07], [q * 0.25, -0.24, 0.06], [q * 0.235, -0.32, 0.05]], 0.044, 0.014);
    sideFringe(lock, hair, light);
    m.head.add(badge(0.082), '#ffe02e', [0.19, 0.2, 0.17], 1, [-0.45, 0.65, -0.2, 'YXZ']);
    m.head.add(G.cyl(0.044, 0.044, 0.04), '#1b1c26', [-0.298, -0.03, 0.075], 1, [0, 0, Math.PI / 2]); m.head.add(G.cyl(0.026, 0.026, 0.046), '#4a4e63', [-0.302, -0.03, 0.075], 1, [0, 0, Math.PI / 2]); // headset microphone
    m.head.add(taper(T, [[-0.298, -0.05, 0.09], [-0.27, -0.11, 0.16], [-0.2, -0.135, 0.215], [-0.125, -0.13, 0.25]], () => 0.007, 14, 6), '#1b1c26'); m.head.add(G.ball, '#1b1c26', [-0.118, -0.128, 0.256], 0.023);
    torso(m.body, blue, { top: 0.102, waist: 0.094, hem: 0.12, low: 0.3 }); neckline(m.body, '#2f8dff');
    m.body.add(G.cyl(0.097, 0.103, 0.026), '#0f45bd', [0, 0.388, 0], [1, 1, 0.84]);
    const skirt = (u, v) => { const q = 0.085 + 0.125 * v + 0.009 * v * Math.cos(u * 12); return [Math.sin(u) * q, 0.382 - 0.12 * v ** 1.3, Math.cos(u) * q * 0.95]; };
    m.body.add(surface(skirt, 84, 4), blue);
    const bit = new T.OctahedronGeometry(1); // sequins catching the light
    for (let k = 0; k < 90; k++) { const u = k * 2.39996, v = 0.12 + 0.86 * Math.sqrt(rand(k, 3)), [x, y, z] = skirt(u, v); m.body.add(bit, ['#8fd0ff', '#ffffff', '#4aa6ff'][k % 3], [x * 1.02, y + 0.003, z * 1.02], 0.0075); }
    for (let k = 0; k < 46; k++) { const u = k * 2.39996, t = rand(k, 5), y = 0.41 + t * 0.105, q = 0.0955 + t * 0.006; m.body.add(bit, ['#8fd0ff', '#ffffff', '#4aa6ff'][k % 3], [Math.sin(u) * q, y, Math.cos(u) * q * 0.84], 0.007); }
    return { out: 0.3, arm: { sleeve: SKIN, hand: SKIN, slim: 0.84 }, thigh: [SKIN, 0.052], hips: '#1257e0', shin: { leg: navy, shoe: navy, sole: '#0e1a45', boot: '#3b5bc0', r: 0.05, foot: 0.96 }, face: sweet('#0d5fc9', '#4fc8ff', '#c98a25') };
  },
  luna(o, m) { // little witch: long straight black hair, moon clip, floppy hat and dress with gold stars, striped socks
    const hair = ['#17161f', '#262532'], light = ['#22212d', '#3a394b'], robe = ['#5a24b8', '#7c3fe0'], gold = '#ffd130', white = '#f6f1ff';
    headBase(m.head, SKIN, GIRL); hairCap(m.head, '#1b1a24', { r: 1.07 });
    const lock = locks(m.head); straightHair(lock, '#121119', hair, light, -0.38);
    for (const q of [-1, 1]) lock(hair, [[q * 0.235, 0.08, 0.06], [q * 0.262, -0.02, 0.07], [q * 0.262, -0.14, 0.07], [q * 0.252, -0.24, 0.06], [q * 0.24, -0.35, 0.05]], 0.044, 0.016);
    for (let k = 0; k < 9; k++) { const a = -0.98 + k / 8 * 1.96; lock(k % 2 ? light : hair, [on(a * 0.6, 1.05), on(a * 0.9, 0.82, R * 1.1), on(a, 0.58, R * 1.1), on(a, 0.37, R * 1.08)], 0.036, 0.016); } // straight fringe
    m.head.add(moon(0.058), gold, [-0.25, 0.1, 0.135], 1, [-0.1, -0.95, 0.25]);
    const tilt = [-0.16, 0, 0]; // hat: a wide soft brim and a tip that flops over
    const brim = (from, up) => surface((u, w) => { const v = from + (1 - from) * w, q = 0.16 + 0.235 * v; return [Math.sin(u) * q, up - 0.03 * v * v + 0.018 * v * Math.sin(u * 2 + 0.8), Math.cos(u) * q * 0.96]; }, 48, from ? 1 : 4);
    m.head.add(brim(0, 0), robe, [0, 0.232, -0.04], 1, tilt).add(brim(0.93, 0.004), '#9a66f2', [0, 0.232, -0.04], 1, tilt);
    m.head.add(taper(T, [[0, 0.212, -0.04], [0, 0.3, -0.058], [0.01, 0.385, -0.075], [0.05, 0.46, -0.08], [0.125, 0.485, -0.07], [0.18, 0.435, -0.055]], t => 0.238 * (1 - t) ** 0.85 + 0.014, 26, 18), robe);
    m.head.add(G.cyl(0.226, 0.256, 0.046), '#3f1690', [0, 0.25, -0.046], 1, tilt);
    for (const [x, y, z, r, rx, ry, rz] of [[-0.082, 0.335, 0.132, 0.04, -0.5, -0.4, 0.2], [0.085, 0.362, 0.108, 0.036, -0.5, 0.45, -0.2], [0.018, 0.425, 0.09, 0.028, -0.6, 0, 0.1], [0.02, 0.34, -0.272, 0.04, -0.4, Math.PI, 0], [-0.196, 0.335, -0.065, 0.034, -0.62, -1.57, 0.2], [0.2, 0.335, -0.065, 0.034, -0.62, 1.57, 0.2]]) m.head.add(badge(r), gold, [x, y, z], 1, [rx, ry, rz, 'YXZ']);
    torso(m.body, robe, { top: 0.104, waist: 0.094, hem: 0.12, low: 0.3 }); neckline(m.body, '#7c3fe0');
    m.body.add(G.cyl(0.098, 0.104, 0.03), '#3f1690', [0, 0.388, 0], [1, 1, 0.84]); m.body.both(badge(0.024), gold, [0.034, 0.478, 0.084], 1, [-0.1, 0.3, 0]);
    const skirt = (u, v) => { const q = 0.085 + 0.14 * v + 0.01 * v * Math.cos(u * 10); return [Math.sin(u) * q, 0.382 - 0.125 * v ** 1.3, Math.cos(u) * q * 0.95]; };
    m.body.add(surface(skirt, 80, 4), robe);
    for (let k = 0; k < 7; k++) { const u = (k + 0.5) / 7 * 6.283, [x, y, z] = skirt(u, 0.68); m.body.add(badge(0.027), gold, [x * 1.03, y + 0.006, z * 1.03], 1, [-0.75, u, 0, 'YXZ']); }
    return { out: 0.3, arm: { sleeve: robe, hand: SKIN, cuff: '#7c3fe0', slim: 0.88 }, thigh: [white, 0.05], hips: '#5a24b8', shin: { leg: white, shoe: ['#42179a', '#6a30cc'], sole: '#2c0d6e', r: 0.048, foot: 0.96, stripes: '#6a30cc' }, face: sweet('#667085', '#d3dce8', '#22212d') };
  },
  marco(o, m) {
    const hair = '#3a2013', coat = '#2f69da', gold = '#f6c440', black = '#25242c';
    headBase(m.head, '#ffd0ad', { nose: '#ffb795', noseSize: 0.045 });
    hairCap(m.head, hair, { r: 1.05 });
    for (let k = 0; k < 15; k++) { const a = -1.75 + k / 14 * 3.5; m.head.add(G.ball, hair, [Math.sin(a) * 0.205, -0.155 - Math.cos(a) * 0.06 + (Math.abs(a) > 1.2 ? 0.09 : 0), Math.cos(a) * 0.185 + 0.035], [0.066, 0.078, 0.06]); }
    m.head.add(G.ball, hair, [0, -0.245, 0.15], [0.11, 0.07, 0.08]); m.head.both(G.ball, hair, [0.062, -0.088, 0.25], [0.07, 0.026, 0.028], [0, 0.25, 0.22]);
    const edge = u => ({ r: 0.375 + 0.075 * Math.cos(3 * (u - Math.PI / 3)), y: 0.235 - 0.19 * (0.5 + 0.5 * Math.cos(3 * (u - Math.PI / 3))) });
    const at = (u, v) => { const e = edge(u), r = 0.2 + (e.r - 0.2) * Math.min(1, v * 1.5), y = e.y * Math.pow(v, 1.6); return [Math.sin(u) * r, y, Math.cos(u) * r * 0.86]; };
    m.head.add(surface(at, 60, 7), black, [0, 0.16, -0.03], 1, [-0.06, 0, 0]);
    m.head.add(new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({ length: 60 }, (_, k) => new T.Vector3(...at(k / 60 * 6.2832, 1))), true), 90, 0.014, 6, true), gold, [0, 0.16, -0.03], 1, [-0.06, 0, 0]);
    m.head.add(G.ball, black, [0, 0.2, -0.04], [0.22, 0.19, 0.22]); m.head.add(G.cyl(0.235, 0.24, 0.04), '#d8342c', [0, 0.155, -0.022], [1, 1, 1.02], [-0.06, 0, 0]);
    m.head.add(starFlat(0.085), gold, [0, 0.29, 0.262], 1, [Math.PI / 2 - 0.12, 0, 0]);
    torso(m.body, coat, { top: 0.12, waist: 0.145, hem: 0.195, low: 0.215 });
    m.body.add(G.ball, black, [0, 0.4, 0.06], [0.062, 0.2, 0.085]); m.body.add(G.ball, '#f4ead6', [0, 0.54, 0.075], [0.045, 0.045, 0.04]);
    m.body.add(G.cyl(0.152, 0.156, 0.036), '#6b3c1c', [0, 0.365, 0], [1, 1, 0.86]); m.body.add(G.box, gold, [0, 0.365, 0.138], [0.062, 0.055, 0.014]); m.body.add(G.box, '#6b3c1c', [0, 0.365, 0.143], [0.032, 0.027, 0.014]);
    buttons(m.body, gold, [-0.09, 0.09], [0.29, 0.43, 0.49], 0.107, 0.014); m.body.both(G.ball, '#3c7bf0', [0.07, 0.545, 0.05], [0.055, 0.02, 0.05], [0.3, 0, 0.45]);
    return { arm: { sleeve: coat, hand: '#ffd0ad', cuff: '#3c7bf0' }, thigh: [black], shin: { leg: black, shoe: '#1c1b22', boot: '#34323e' },
      face: { eye: '#4a240f', eyeLight: '#95552a', brow: '#2e180d', browW: 21, mouthY: -0.47, mouthW: 44 } };
  },
  walt(o, m) {
    const white = '#fbfbfd', straw = '#f0c56c', blue = '#3a8fe0';
    headBase(m.head, '#ffd2b8', { nose: '#ff9d8a', noseSize: 0.052 });
    for (const s of [-1, 1]) for (let k = 0; k < 6; k++) m.head.add(G.blob, white, [s * (0.225 - k * 0.012), 0.1 - k * 0.045, -0.06 - k * 0.028], [0.058, 0.055, 0.066]);
    for (let k = 0; k < 9; k++) m.head.add(G.blob, white, [(-1 + k / 4) * 0.17, -0.05 - rand(k) * 0.06, -0.2], [0.07, 0.085, 0.06]);
    for (let k = 0; k < 13; k++) { const a = -1.5 + k / 12 * 3; m.head.add(G.ball, white, [Math.sin(a) * 0.2, -0.165 - Math.cos(a) * 0.055 + (Math.abs(a) > 1.2 ? 0.07 : 0), Math.cos(a) * 0.185 + 0.03], [0.068, 0.078, 0.06]); }
    m.head.add(G.ball, white, [0, -0.25, 0.145], [0.115, 0.075, 0.08]); m.head.both(G.ball, white, [0.068, -0.092, 0.25], [0.085, 0.036, 0.036], [0, 0.25, -0.25]);
    const brim = (r0, r1) => surface((u, v) => { const r = r0 + (r1 - r0) * v; return [Math.sin(u) * r * 1.05, -0.035 * v + 0.016 * Math.sin(u * 5) * v, Math.cos(u) * r]; });
    m.head.add(brim(0.15, 0.4), straw, [0, 0.18, -0.03], 1, [-0.1, 0, 0]); m.head.add(G.cyl(0.17, 0.215, 0.13), straw, [0, 0.245, -0.04], 1, [-0.1, 0, 0]); m.head.add(G.ball, straw, [0, 0.3, -0.046], [0.172, 0.06, 0.172]);
    m.head.add(G.cyl(0.208, 0.22, 0.045), '#c0803a', [0, 0.208, -0.036], 1, [-0.1, 0, 0]); for (const r of [0.28, 0.35]) m.head.add(G.ring(r, 0.006, 40), '#d6a64c', [0, 0.172, -0.03], [1.05, 1, 1], [Math.PI / 2 - 0.1, 0, 0]);
    torso(m.body, '#39ab4c', { waist: 0.15, hem: 0.155, low: 0.3 }); m.body.add(G.cyl(0.156, 0.158, 0.1), blue, [0, 0.31, 0], [1, 1, 0.84]);
    m.body.add(new T.CylinderGeometry(0.135, 0.178, 0.27, 20, 1, false, -1.05, 2.1), '#ffd02e', [0, 0.375, 0], [1, 1, 0.9]); m.body.add(G.box, '#f2b91c', [0, 0.36, 0.146], [0.1, 0.07, 0.016]);
    m.body.both(G.box, blue, [0.075, 0.535, 0.055], [0.032, 0.075, 0.1], [0.35, 0, 0]); m.body.both(G.blob, '#ffe27a', [0.072, 0.5, 0.118], 0.017);
    return { arm: { sleeve: '#39ab4c', short: true, fore: '#ffd2b8', hand: '#ffd2b8' }, thigh: [blue, 0.066], shin: { leg: blue, shoe: '#8a5230', sole: '#5b331c', cuff: '#5aa9f0', r: 0.06 },
      face: { eye: '#1c5fc4', eyeLight: '#6db6ff', brow: '#ffffff', browW: 24, mouthY: -0.48, mouthW: 40 } };
  },
  kenji(o, m) {
    const black = '#25262f', hood = '#26333c', teal = '#2cb9ad', tip = '#1f6a72';
    headBase(m.head, '#ffd6b6', { nose: null });
    m.head.add(new T.SphereGeometry(R * 1.008, 24, 10, 0, 6.2832, Math.PI / 2 + 0.5, Math.PI / 2 - 0.5), '#202029', [0, 0, 0], [1, 0.96, 1]); // mask under the chin
    m.head.add(new T.SphereGeometry(R * 1.14, 28, 18, 0, 6.2832, 0, Math.PI - 0.86), hood, [0, 0.006, -0.004], [1.02, 1, 1], [-Math.PI / 2, 0, 0]);
    m.head.add(new T.TorusGeometry(R * 1.14 * Math.sin(0.86), 0.022, 10, 36), black, [0, 0.006, R * 1.14 * Math.cos(0.86)], [1.02, 1, 1]);
    fringe(m.head, '#1d1c2c', [[-0.075, 0.155, 0.195, 0.075, 0.05, 0.04, 0.5], [0.0, 0.165, 0.2, 0.06, 0.055, 0.04, 0.1], [0.08, 0.15, 0.195, 0.075, 0.048, 0.04, -0.55]]);
    for (const [x, y, z, s] of [[0.1, 0.27, 0.05, 1], [-0.1, 0.27, 0.05, 1], [0, 0.3, -0.04, 1.15], [0.21, 0.2, -0.04, 1], [-0.21, 0.2, -0.04, 1], [0.28, 0.06, -0.08, 0.9], [-0.28, 0.06, -0.08, 0.9], [0.12, 0.2, -0.2, 1.05], [-0.12, 0.2, -0.2, 1.05], [0, 0.08, -0.29, 1.05], [0.17, 0.03, -0.24, 0.9], [-0.17, 0.03, -0.24, 0.9]]) {
      const q = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(x, y, z - 0.03).normalize()));
      m.head.add(G.cone(0.085 * s, 0.2 * s), tip, [x * 1.02, y * 1.02, z * 1.02], 1, [q.x, q.y, q.z]);
    }
    torso(m.body, black, { waist: 0.135, hem: 0.165, low: 0.25 });
    m.body.add(G.box, '#3a3c49', [0.03, 0.48, 0.1], [0.022, 0.16, 0.02], [0, 0, 0.5]); m.body.add(G.box, '#3a3c49', [-0.03, 0.48, 0.099], [0.022, 0.16, 0.02], [0, 0, -0.5]);
    m.body.add(G.cyl(0.146, 0.15, 0.05), teal, [0, 0.355, 0], [1, 1, 0.86]); m.body.both(G.box, teal, [0.028, 0.28, -0.135], [0.03, 0.12, 0.014], [0, 0, 0.25]); m.body.add(G.blob, teal, [0, 0.352, -0.135], 0.032);
    return { arm: { sleeve: black, hand: '#ffd6b6', cuff: '#33343f' }, thigh: [black], shin: { leg: black, shoe: '#1b1b22', band: '#3a3c49' },
      face: { eye: '#145fd0', eyeLight: '#6fc2ff', brow: '#17141c', browW: 22, angry: true, mask: '#202029' } };
  },
  bella(o, m) { // ballerina: brown wavy hair to the chest with a side fringe, hair band with a big satin bow, light tutu and slippers
    const skin = '#ffdac6', top = ['#ee6cc0', '#fb96d6'], satin = '#dd4fb4', bow = ['#ee4fb2', '#ff92d6'], tights = ['#fbbccb', '#ffdbe0'];
    const under = ['#6e4220', '#5f381b'], hair = ['#8f5829', '#74441f'], light = ['#a3682f', '#825026'];
    headBase(m.head, skin, { nose: '#ffc3b0', noseSize: 0.026 });
    hairCap(m.head, ['#7a4a23', '#8a5529'], { r: 1.07 });
    const lock = locks(m.head);
    const fall = (a, r, c, size, len, curl) => { // one lock from the crown down over the back: soft waves, the end flicks outwards
      const x = Math.sin(a), y = Math.cos(a), w = (x > 0 ? -1 : 1) * curl, at = (q, h, t = 0) => [x * q * r + y * t, h, y * q * r - 0.025 - Math.max(0, 0.05 - h) * 0.1 - x * t];
      lock(c, [at(0.03, 0.225), at(0.17, 0.2), at(0.258, 0.07), at(0.292, -0.02, -w * 0.7), at(0.272, -0.09, w), at(0.3, -0.17 - len * 0.5, -w), at(0.292, -0.24 - len, w * 0.7), at(0.308, -0.292 - len), at(0.35, -0.304 - len), at(0.382, -0.278 - len)], size);
    };
    for (let k = 0; k < 11; k++) fall(1.6 + k / 10 * (Math.PI * 2 - 3.2), 0.92, under, 0.062, 0, 0.014); // darker hair underneath gives depth
    for (let k = 0; k < 17; k++) fall(1.4 + k / 16 * (Math.PI * 2 - 2.8), 1, k % 3 === 1 ? light : hair, 0.048, (k * 7 % 5) * 0.006, 0.032);
    for (const q of [-1, 1]) { lock(light, [[q * 0.23, 0.08, 0.06], [q * 0.262, -0.02, 0.075], [q * 0.25, -0.1, 0.08], [q * 0.285, -0.18, 0.07], [q * 0.262, -0.25, 0.06], [q * 0.22, -0.275, 0.05]], 0.052, 0.016); lock(under, [[q * 0.2, 0.04, 0.03], [q * 0.22, -0.1, 0.03], [q * 0.22, -0.2, 0.02], [q * 0.2, -0.27, 0.02]], 0.06, 0.02); } // full curls beside the face
    for (const q of [-1, 1]) lock(hair, [[q * 0.2, 0.12, 0.0], [q * 0.275, 0.02, 0.02], [q * 0.3, -0.06, 0.03], [q * 0.345, -0.1, 0.03], [q * 0.385, -0.08, 0.03], [q * 0.385, -0.045, 0.03]], 0.04); // a curl flicking out at each side
    sideFringe(lock, hair, light);
    m.head.add(new T.TorusGeometry(R * 1.2, 0.016, 8, 34, Math.PI), bow, [0, 0, -0.016], [1, 1, 1.4], [-0.12, 0, 0]); // hair band
    for (const q of [-1, 1]) m.head.add(G.ball, bow, [q * 0.094, 0.342, -0.02], [0.092, 0.072, 0.046], [0, q * -0.25, q * 0.3]).add(G.ball, satin, [q * 0.09, 0.34, 0.011], [0.054, 0.032, 0.022], [0, q * -0.25, q * 0.3]).add(G.cap(0.012, 0.05), '#ffd0ee', [q * 0.1, 0.378, 0.012], 1, [0.2, 0, q * -1.25]); // big satin bow with a shine
    m.head.add(G.ball, ['#f065bd', '#ffa8de'], [0, 0.326, 0.008], [0.034, 0.038, 0.034]);
    torso(m.body, top, { top: 0.102, waist: 0.094, hem: 0.12, low: 0.3 });
    m.body.add(G.ball, skin, [0, 0.56, 0.018], [0.074, 0.044, 0.073]).add(G.cyl(0.038, 0.042, 0.06), skin, [0, 0.58, 0]).both(G.cap(0.008, 0.05), '#f77fcb', [0.062, 0.55, 0.064], 1, [-0.5, 0, -0.2]); // neckline and straps
    m.body.both(G.ball, bow, [0.027, 0.492, 0.087], [0.027, 0.019, 0.012], [0, 0, 0.35]).both(G.cap(0.007, 0.02), satin, [0.013, 0.47, 0.087], 1, [0, 0, 0.4]).add(G.blob, '#ffc4e8', [0, 0.49, 0.097], 0.011); // little bow
    m.body.add(G.cyl(0.098, 0.105, 0.032), satin, [0, 0.385, 0], [1, 1, 0.84]);
    for (const [r, y, drop, ph, c] of [[0.232, 0.378, 0.05, 0, ['#ffd6ec', '#ff9ad4']], [0.243, 0.366, 0.07, 2, ['#ffc2e4', '#f583c8']], [0.228, 0.352, 0.085, 4, ['#ffe2f2', '#ffa6da']]]) // three light layers of tulle
      m.body.add(surface((u, v) => { const q = 0.078 + (r - 0.078) * v + 0.005 * v * Math.cos(u * 34 + ph); return [Math.sin(u) * q, y - drop * v ** 1.8 + 0.009 * v * Math.sin(u * 17 + ph), Math.cos(u) * q * 0.95]; }, 102, 4), c);
    return { out: 0.3, arm: { sleeve: top, hand: skin, slim: 0.84 }, thigh: [tights, 0.052], hips: satin, shin: { leg: tights, shoe: ['#ea4fb4', '#ff86d2'], sole: '#cf3f9d', ribbon: '#f05fbd', r: 0.047, foot: 0.96 },
      face: { eye: '#8f4a12', eyeLight: '#f0a21e', brow: '#5a3820', browW: 14, lashes: true, smile: true, cheek: 'rgba(255,105,125,.75)' } };
  },
};

/** Builds one figure. Returns the group and its joints. */
/** The building tools, for other figures in the same style. */
export function parts3D(three) { if (T !== three) { T = three; G = shapes(); } return { G, maker, forward }; }

export function makePerson(three, id, outfit) {
  if (T !== three) { T = three; G = shapes(); }
  const m = { head: maker(), body: maker() }, d = CAST[id](outfit, m);
  const skin = new T.MeshPhongMaterial({ vertexColors: true, shininess: 28, specular: '#2a2a2a' });
  forward(skin);
  const mesh = (k, parent) => { const o = new T.Mesh(merge(k.list), skin); o.castShadow = true; parent.add(o); return o; };
  const root = new T.Group(), lean = new T.Group(), yaw = new T.Group(), body = new T.Group(), chest = new T.Group(), head = new T.Group();
  root.add(lean); lean.rotation.x = -TILT; lean.add(yaw); yaw.add(body); body.add(chest); chest.add(head); head.position.y = NECK;
  const hat = new T.Group(); hat.position.y = HEAD; head.add(hat);
  if (d.hips || d.thigh) m.body.add(G.ball, d.hips || d.thigh[0], [0, HIP + 0.015, 0], [0.118, 0.06, 0.1]);
  mesh(m.head, hat); mesh(m.body, chest);
  const open = paintFace(d.face, false), shut = paintFace(d.face, true);
  const fm = new T.MeshPhongMaterial({ map: open, transparent: true, shininess: 20, specular: '#1a1a1a' }); forward(fm);
  const face = new T.Mesh(faceGeometry(), fm); face.renderOrder = 3; hat.add(face);
  const wings = [];
  let film = null;
  if (d.wings) { // see-through wings with a pearly rim and a few sparkles
    film = new T.MeshPhongMaterial({ color: '#d9fbff', transparent: true, opacity: 0.42, shininess: 120, specular: '#ffffff', depthWrite: false, side: T.DoubleSide }); forward(film);
    for (const q of [-1, 1]) {
      const g = new T.Group(), rim = maker(), glassy = maker(); g.position.set(q * 0.035, 0.47, -0.115); g.scale.setScalar(1.28); chest.add(g); wings.push(g);
      for (const [x, y, rx, ry, a] of [[0.2, 0.15, 0.085, 0.215, -0.85], [0.215, 0.015, 0.06, 0.17, -1.4], [0.14, -0.1, 0.052, 0.13, -2.2]]) {
        glassy.add(new T.CircleGeometry(1, 22), '#ffffff', [q * x, y, 0], [rx, ry, 1], [0, 0, q * a]); rim.add(new T.TorusGeometry(1, 0.07, 5, 26), '#f4e9ff', [q * x, y, 0], [rx, ry, 0.12], [0, 0, q * a]);
        for (let n = 0; n < 3; n++) rim.add(G.blob, '#ffffff', [q * (x + (n - 1) * 0.055), y + (n - 1) * 0.02 + (n % 2) * 0.02, 0], [0.008, 0.008, 0.006]);
      }
      mesh(rim, g); const f2 = new T.Mesh(merge(glassy.list), film); f2.renderOrder = 4; g.add(f2);
    }
  }
  const limbs = { arms: [], legs: [], knees: [] };
  for (const s of [-1, 1]) {
    const a = new T.Group(), am = maker(); a.position.set(s * (0.15 + (d.wide || 0)), SHOULDER, 0); arm(am, d.arm); mesh(am, a); if (d.arm.slim) a.scale.set(d.arm.slim, 1, d.arm.slim); chest.add(a); limbs.arms.push(a);
    const l = new T.Group(), lm = maker(), k = new T.Group(), km = maker();
    l.position.set(s * (0.072 + (d.wide ? 0.03 : 0)), HIP, 0); thigh(lm, ...d.thigh); mesh(lm, l); k.position.y = -(HIP - KNEE); shin(km, d.shin); mesh(km, k); l.add(k); body.add(l); limbs.legs.push(l); limbs.knees.push(k);
  }
  // toy blaster, held in the right hand
  const gun = new T.Group(), gm = maker(); gm.add(G.box, '#ff5f9e', [0, 0.03, 0.06], [0.06, 0.07, 0.2]); gm.add(G.cyl(0.03, 0.036, 0.12), '#4fdcff', [0, 0.035, 0.2], 1, [Math.PI / 2, 0, 0]); gm.add(G.box, '#ffd23a', [0, -0.035, 0.01], [0.045, 0.09, 0.05]); gm.add(G.ball, '#b8f4ff', [0, 0.085, 0.05], 0.038);
  mesh(gm, gun); gun.position.set(0, -0.235, 0.02); gun.rotation.x = Math.PI / 2; gun.visible = false; limbs.arms[0].add(gun);
  root.scale.setScalar(FIGURE); root.visible = false;
  return { root, lean, yaw, body, chest, head, hat, face, gun, ...limbs, wings, mats: film ? [skin, fm, film] : [skin, fm], open, shut, out: d.out || 0, a: null, blink: Math.random() * 3 };
}

// Figures lean back over the block behind them; counting them as slightly nearer keeps that block from cutting into a hat.
function forward(mat) {
  mat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 near = projectionMatrix * vec4(mvPosition.xy, mvPosition.z + 0.42, 1.); gl_Position.z = near.z / near.w * gl_Position.w; }');
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.2;'); // faces stay bright under a hat
  };
}

const YAW = { down: 0, right: 1.25, up: Math.PI, left: -1.25 }, ease = k => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k);

/** Puts a figure into the right pose for this moment. cheer: this player has just won. ride: sitting on an animal, which is this high in its hop. */
export function posePerson(f, p, time, cheer, ride = null) {
  let a = f.a;
  if (!a || time - a.t > 0.5 || time < a.t) a = f.a = { x: p.x, y: p.y, dist: 0, move: 0, t: time, yaw: YAW[p.dir], air: false, land: 9 };
  const dt = Math.min(0.1, time - a.t), step = Math.abs(p.x - a.x) + Math.abs(p.y - a.y); a.t = time;
  if (step < 1.2) a.dist += step; a.x = p.x; a.y = p.y;
  a.move += ((p.moving && p.alive ? 1 : 0) - a.move) * (1 - Math.exp(-dt * (p.moving ? 16 : 11)));
  const want = cheer ? 0 : YAW[p.dir] || 0; let turn = want - a.yaw; turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2; a.yaw += turn * (1 - Math.exp(-dt * 17));
  if (a.air && !p.jump) a.land = 0; a.air = !!p.jump; a.land += dt;

  const m = a.move, run = p.speed >= 2, ph = a.dist / (run ? 1.2 : 1.0) * Math.PI * 2, sn = Math.sin(ph), cs = Math.cos(ph), amp = run ? 0.95 : 0.78;
  const idle = 1 - m, br = Math.sin(time * 2.4 + p.slot) * idle;
  const L = [{ a: -sn * amp * m, k: Math.max(0, cs) * (run ? 1.5 : 1.15) * m }, { a: sn * amp * m, k: Math.max(0, -cs) * (run ? 1.5 : 1.15) * m }]; // a: thigh swing (minus = forward), k: knee bend
  const A = [{ x: sn * amp * 0.95 * m, z: 0.16 + br * 0.03 }, { x: -sn * amp * 0.95 * m, z: 0.16 + br * 0.03 }];
  let up = (1 - Math.abs(sn)) * (run ? 0.05 : 0.034) * m, lean = (run ? 0.2 : 0.09) * m, twist = sn * 0.16 * m, sy = 1 + br * 0.012, sxz = 1 - br * 0.006, spin = 0, fall = 0, nod = 0, roll = Math.sin(time * 1.3 + p.slot) * 0.025 * idle, white = 0, size = 1;
  const skate = !!p.slide && p.alive && ride == null; let head = 0;
  if (skate) { // sliding on ice like on a surfboard: side-on, feet wide, knees bent, arms out, trying to stay up
    const w = Math.sin(time * 11), w2 = Math.sin(time * 7.3 + 1);
    L[0] = { a: -0.45, k: 0.75 }; L[1] = { a: -0.45, k: 0.75 }; A[0] = { x: -0.15 + w2 * 0.2, z: 1.5 + w * 0.45 }; A[1] = { x: -0.15 - w2 * 0.2, z: 1.5 - w * 0.45 };
    spin = p.dir === 'left' ? 0.95 : p.dir === 'right' ? -0.95 : p.dir === 'up' ? -0.9 : 0.9; head = -spin * 0.75;
    up = -0.07; lean = 0.12 + w2 * 0.05; twist = 0; roll = (p.dir === 'right' ? 0.16 : p.dir === 'left' ? -0.16 : 0) + w * 0.12; sy = sxz = 1;
  }
  const act = p.act && p.alive ? p.act : null, gun = p.shots > 0 || !!(act && act[0] === 'shot');
  if (gun) { const kick = act && act[0] === 'shot' ? Math.pow(act[1] / 14, 2) : 0; A[0].x = -1.5 - kick * 0.5; A[0].z = 0.02; lean -= kick * 0.16; }
  if (act && act[0] === 'place') { // bend down and set the bomb on the ground
    const c = Math.sin(Math.PI * (1 - act[1] / 14)); lean += 0.5 * c; up -= 0.075 * c; for (const q of L) { q.a = q.a * (1 - c) - 0.75 * c; q.k = q.k * (1 - c) + 1.5 * c; } for (const q of A) { q.x = q.x * (1 - c) - 1.15 * c; q.z *= 1 - c; }
  } else if (act && act[0] === 'kick') {
    const k = 1 - act[1] / 18, s = k < 0.3 ? -ease(k / 0.3) * 0.7 : k < 0.5 ? -0.7 + ease((k - 0.3) / 0.2) * 2.1 : 1.4 * (1 - ease((k - 0.5) / 0.5));
    L[1].a = -s; L[1].k = k < 0.3 ? 1.1 * ease(k / 0.3) : 0.1; L[0].a = 0; L[0].k = 0.15; lean = -0.22 * Math.max(0, s); A[0].x = -0.7 * s; A[1].x = 0.7 * s; A[0].z = A[1].z = 0.5;
  }
  if (p.jump) { // bounced by a jelly pad: tuck and spread
    const c = Math.sin(Math.PI * p.jump); for (const q of L) { q.a = -0.9 * c; q.k = 1.5 * c; } for (const q of A) { q.x = -0.4 * c; q.z = 0.2 + 1.9 * c; } sy = 1 + 0.1 * c; lean = 0.1;
  } else if (a.land < 0.22) { const c = Math.sin(Math.PI * a.land / 0.22); sy *= 1 - 0.18 * c; sxz *= 1 + 0.1 * c; }
  if (cheer) { // winner: jump and wave both arms
    const j = Math.abs(Math.sin(time * 6)); up = j * 0.2; lean = 0; for (const [k, q] of A.entries()) { q.x = -0.1; q.z = 2.5 + Math.sin(time * 12 + k * 2) * 0.3; } for (const q of L) { q.a = -0.5 * j; q.k = 1 * j; } sy = 1 + 0.06 * (j - 0.5); roll = Math.sin(time * 6) * 0.1;
  }
  const sit = ride != null && p.alive;
  if (sit) { // legs around the animal, body still
    for (const q of L) { q.a = -0.8; q.k = 1.1; } up = 0.56 + ride / 0.9; twist = 0; roll = 0; sy = sxz = 1; lean = cheer ? 0 : 0.1 * m;
    if (!cheer && !gun) for (const q of A) { q.x = -0.75 - ride; q.z = 0.1; }
  }
  if (!p.alive) { // knocked up in the air, then flat on the back, then gone
    const k = Math.min(1, p.deadT / 70); up = k < 0.3 ? Math.sin(Math.PI * k / 0.3) * 0.45 : 0; fall = ease((k - 0.06) / 0.26); spin = 0.5 * fall; white = k < 0.14 ? 1 : 0;
    for (const [n, q] of A.entries()) { q.x = -0.5; q.z = 0.2 + 1.5 * fall + Math.sin(time * 20 + n) * 0.15 * (1 - fall); } for (const [n, q] of L.entries()) { q.a = (n ? -0.5 : 0.1) * (k < 0.3 ? 1 : 0.4); q.k = 0.4; } size = k > 0.78 ? 1 - ease((k - 0.78) / 0.22) : 1; lean = 0; nod = -0.1;
  }
  f.yaw.rotation.y = a.yaw + spin; f.body.position.set(0, up + fall * 0.1, 0); f.body.rotation.set(-fall * 1.35, 0, roll); f.body.scale.set(sxz, sy, sxz);
  f.chest.rotation.set(lean, twist, 0); f.chest.position.set(0, HIP - HIP * Math.cos(lean), -HIP * Math.sin(lean)); f.head.rotation.set(nod - lean * 0.75 + br * 0.015, -twist * 0.8 + head, -roll * 0.6);
  for (let n = 0; n < 2; n++) { const s = n ? 1 : -1; f.legs[n].rotation.set(L[n].a, 0, sit ? s * 1.05 : skate ? s * 0.5 : 0); f.knees[n].rotation.x = L[n].k; f.arms[n].rotation.set(A[n].x, 0, s * (A[n].z + (p.alive && !gun && !cheer && !sit && !skate && !act ? f.out : 0))); }
  for (const [n, w] of f.wings.entries()) w.rotation.y = (n ? 1 : -1) * (0.28 + Math.sin(time * (m > 0.2 || p.jump ? 22 : 5)) * (m > 0.2 || p.jump ? 0.3 : 0.14)); // fluttering
  f.gun.visible = gun && p.alive;
  if (time > f.blink + 0.13) f.blink = time + 1.6 + Math.random() * 3;
  const shut = !p.alive || (time >= f.blink && time < f.blink + 0.13), tx = shut ? f.shut : f.open; if (f.mats[1].map !== tx) f.mats[1].map = tx;
  for (const q of f.mats) q.emissive.setScalar(white * 0.9);
  f.root.scale.setScalar(FIGURE * size * (sit ? 0.9 : 1));
  f.root.visible = !(p.alive && !cheer && p.invuln > 0 && Math.floor(time * 16) % 2 === 0);
}
export const CAST_IDS = Object.keys(CAST);
