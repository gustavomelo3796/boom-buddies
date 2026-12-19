// The rabbits you can ride: five of our own, each with its own colour and outfit. Same toy look and lean as the people.
import { merge } from './kit3d.js';
import { parts3D, FIGURE, TILT } from './people3d.js';

export const PET_SIZE = 2; // rabbits are this much bigger than they were built (user decision: easy to see on a phone)

/** A smooth tube along a few points that gets thinner: radius(0..1). */
function taper(T, pts, radius) {
  const path = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), N = 28, R = 18, g = new T.TubeGeometry(path, N, 1, R), p = g.attributes.position, v = new T.Vector3();
  for (let i = 0; i <= N; i++) { const c = path.getPointAt(i / N), r = radius(i / N); for (let j = 0; j <= R; j++) { const k = i * (R + 1) + j; v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c); p.setXYZ(k, v.x, v.y, v.z); } }
  g.computeVertexNormals(); return g;
}
/** A fluffy ball: many little puffs around a middle. */
function fluff(k, G, hex, [x, y, z], r, n = 60) {
  k.add(G.ball, hex, [x, y, z], r * 0.95);
  for (let i = 0; i < n; i++) { const h = 1 - (i + 0.5) / n * 2, q = Math.sqrt(1 - h * h), a = i * 2.4, o = r * (0.74 + (i % 3) * 0.03); k.add(G.blob, hex, [x + Math.cos(a) * q * o, y + h * o, z + Math.sin(a) * q * o], r * 0.34); }
}

/** One soft layer of a tutu around the body, standing out like a plate, with a wavy edge. Flatter below so it clears the floor. */
function tulle(T, z0, wide, back, phase) {
  const N = 112, M = 5, pos = [], idx = [], row = N + 1, half = row * (M + 1);
  for (const side of [0, 1]) for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
    const v = j / M, a = i / N * Math.PI * 2, R = wide * (1 - 0.2 * Math.max(0, -Math.sin(a))), r = 0.142 + (R - 0.142) * v + 0.006 * v * Math.cos(a * 28 + phase);
    pos.push(Math.cos(a) * r, 0.212 + Math.sin(a) * r, z0 - back * v ** 1.4 + 0.013 * v * Math.sin(a * 14 + phase) - side * 0.005);
  }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * row + i, b = a + 1, c = a + row, d = c + 1; idx.push(a, c, b, b, c, d, a + half, b + half, c + half, b + half, d + half, c + half); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// Outfits. h: on the head, b: on the body (added with the same tools as the rabbit itself).
const santa = ({ T, G, h }) => { // one soft hat that flops to the side, with a fluffy brim and ball
  for (let k = 0; k < 18; k++) { const a = k / 18 * 6.283; h.add(G.blob, '#ffffff', [Math.cos(a) * 0.09, 0.104, Math.sin(a) * 0.09], 0.031); }
  h.add(taper(T, [[0, 0.1, 0], [0.002, 0.152, 0.004], [0.034, 0.194, 0.022], [0.084, 0.188, 0.055], [0.118, 0.145, 0.085]], t => 0.094 * (1 - t) ** 0.8 + 0.017), '#e5252f');
  fluff(h, G, '#ffffff', [0.122, 0.132, 0.09], 0.037, 24);
};
const boxer = ({ G, b }) => { // big red gloves with white cuffs and a golden champion belt
  b.both(G.ball, '#e8202c', [0.102, 0.098, 0.235], [0.086, 0.078, 0.09]).both(G.blob, '#e8202c', [0.042, 0.128, 0.25], 0.038).both(G.ring(0.05, 0.02, 16), '#ffffff', [0.086, 0.144, 0.162], 1, [1.1, 0, 0]).both(G.box, '#ffffff', [0.102, 0.112, 0.322], [0.064, 0.015, 0.012]);
  b.add(G.ring(0.15, 0.014), '#e8202c', [0, 0.211, 0.045], [1, 0.95, 3.1]); // belt
  for (const z of [0.004, 0.086]) b.add(G.ring(0.152, 0.009), '#ffc93a', [0, 0.211, z], [1, 0.95, 1]);
  b.both(G.ball, '#ffc93a', [0.158, 0.225, 0.045], [0.02, 0.066, 0.066]).both(G.ball, '#fff0a8', [0.168, 0.225, 0.045], [0.016, 0.047, 0.047]).both(G.ball, '#e8202c', [0.178, 0.225, 0.045], [0.013, 0.026, 0.026]); // plates
};
const shades = ({ G, h, b }) => { // sunglasses and a pilot's leather jacket with a fluffy collar
  h.both(G.ball, '#101018', [0.06, 0.04, 0.118], [0.06, 0.044, 0.026]).add(G.box, '#101018', [0, 0.056, 0.138], [0.05, 0.015, 0.014]).both(G.box, '#101018', [0.122, 0.05, 0.055], [0.012, 0.016, 0.12]);
  h.both(G.ball, '#ffc93a', [0.06, 0.04, 0.113], [0.067, 0.051, 0.022]).both(G.box, '#bfe6ff', [0.047, 0.054, 0.143], [0.012, 0.028, 0.006], [0, 0, -0.5]);
  const L = '#9a5426', D = '#6b3614', W = '#fff1d6';
  b.add(G.ball, L, [0, 0.213, 0.04], [0.163, 0.152, 0.172]).add(G.ring(0.154, 0.017), D, [0, 0.211, -0.018], [1, 0.94, 1.5]); // jacket and hem
  for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283; b.add(G.blob, W, [Math.cos(a) * 0.102, 0.268 + Math.sin(a) * 0.066, 0.156 - Math.sin(a) * 0.05], 0.034); } // collar
  b.both(G.cap(0.041, 0.034), L, [0.075, 0.124, 0.147], 1, [-0.35, 0, 0]).both(G.ring(0.036, 0.013, 14), D, [0.075, 0.092, 0.159], 1, [1.25, 0, 0]); // sleeves
  b.both(G.ball, '#ffc93a', [0.157, 0.235, 0.045], [0.014, 0.03, 0.03]).both(G.ball, '#2f6bff', [0.166, 0.235, 0.045], [0.01, 0.018, 0.018]); // badges
};
const ballet = ({ T, G, h, b }) => { // ballerina: layered tutu, satin sash, ballet slippers with ribbons, tiara (no shirt: user decision)
  const S = '#ff4f9e', W = '#ffffff', Y = '#ffd23a';
  b.add(tulle(T, 0.012, 0.232, 0.035, 0), W).add(tulle(T, -0.018, 0.256, 0.045, 2), '#ffc9e1').add(tulle(T, -0.05, 0.272, 0.055, 4), W);
  for (let k = 0; k < 14; k++) { const a = (k + 0.5) / 14 * 6.283, r = 0.205 * (1 - 0.18 * Math.max(0, -Math.sin(a))); b.add(G.blob, Y, [Math.cos(a) * r, 0.212 + Math.sin(a) * r, -0.004], 0.009); } // gold dots
  b.add(G.ring(0.152, 0.013), S, [0, 0.212, 0.012], [1, 0.95, 2.8]); // sash
  b.both(G.ball, S, [0.075, 0.047, 0.179], [0.042, 0.033, 0.052]).both(G.ring(0.035, 0.008, 16), S, [0.075, 0.094, 0.156], 1, [1.25, 0.35, 0]).both(G.ring(0.035, 0.008, 16), S, [0.075, 0.094, 0.156], 1, [1.25, -0.35, 0]); // slippers and crossed ribbons
  h.add(G.ring(0.092, 0.009), Y, [0, 0.092, 0.012], [1, 1, 1], [1.25, 0, 0]); // tiara
  for (const [x, y, t] of [[0, 0.16, 0.062], [0.036, 0.146, 0.046], [-0.036, 0.146, 0.046], [0.066, 0.127, 0.032], [-0.066, 0.127, 0.032]]) { const z = 0.1 - Math.abs(x) * 0.5; h.add(G.cone(0.016, t), Y, [x, y - 0.018, z], 1, [0, 0, -x * 4]).add(G.blob, x ? W : S, [x * 1.1, y + t * 0.5 - 0.016, z], x ? 0.0105 : 0.016); }
};
const flowers = ({ G, h, b }) => { // flower crown, eyelashes, pearls and a bow
  const C = ['#ff6fb0', '#ffffff', '#b98cff', '#ff6fb0', '#ffffff'];
  C.forEach((c, k) => { const a = (k - 2) * 0.62, x = Math.sin(a) * 0.105, y = 0.085 + Math.cos(a) * 0.035, z = 0.07;
    for (let q = 0; q < 5; q++) { const t = q / 5 * 6.283; h.add(G.blob, c, [x + Math.cos(t) * 0.02, y + Math.sin(t) * 0.02, z], [0.0155, 0.0155, 0.011]); } h.add(G.blob, '#ffb400', [x, y, z + 0.012], 0.012);
    h.add(G.blob, '#39b36b', [x * 1.12, y - 0.016, z - 0.02], [0.03, 0.014, 0.014]); });
  for (const t of [-0.5, 0, 0.5]) h.both(G.box, '#2c2740', [0.083 + t * 0.018, 0.078 - Math.abs(t) * 0.012, 0.104], [0.006, 0.028, 0.006], [0, 0, -0.5 - t * 0.6]);
  for (let k = 0; k < 9; k++) { const a = (k - 4) * 0.33; b.add(G.blob, '#ffffff', [Math.sin(a) * 0.112, 0.262 - Math.cos(a) * 0.062, 0.19 + Math.cos(a) * 0.04], 0.0175); }
  b.both(G.ball, '#ff4f9e', [0.04, 0.325, -0.275], [0.04, 0.027, 0.018], [0, 0, 0.4]).add(G.blob, '#ff8cc4', [0, 0.322, -0.285], 0.018);
};
export const PETS = [
  { fur: '#9fdcff', deep: '#6fbdf0', dress: santa },
  { fur: '#41404f', deep: '#2b2a37', tip: '#e8202c', nose: '#ff8fa0', cream: '#d9d7e4', dress: boxer },
  { fur: '#2f6bff', deep: '#1f4ccc', dress: shades },
  { fur: '#ff9ccb', deep: '#f271ad', shoe: '#ff4f9e', dress: ballet },
  { fur: '#ffd84d', deep: '#f0b028', tip: '#ff6fb0', dress: flowers },
];

export function makePet(T, n) {
  const { G, maker, forward } = parts3D(T), { fur, deep, cream = '#fff6e6', tip = '#2c2740', nose = '#2c2740', shoe, dress } = PETS[n % PETS.length], dark = '#2c2740', peach = '#ffc3a0';
  const mat = new T.MeshPhongMaterial({ vertexColors: true, shininess: 24, specular: '#222' }); forward(mat);
  const mesh = (k, parent) => { const o = new T.Mesh(merge(k.list), mat); o.castShadow = true; parent.add(o); return o; };
  const root = new T.Group(), lean = new T.Group(), yaw = new T.Group(), body = new T.Group(), head = new T.Group();
  root.add(lean); lean.rotation.x = -TILT; lean.add(yaw); yaw.add(body);
  const b = maker();
  b.add(G.ball, fur, [0, 0.21, -0.02], [0.155, 0.145, 0.215]).add(G.ball, cream, [0, 0.185, 0.045], [0.128, 0.12, 0.165]);
  for (const [x, y, z, s] of [[0, 0.23, 0.17, 0.07], [0.055, 0.25, 0.15, 0.055], [-0.055, 0.25, 0.15, 0.055]]) b.add(G.blob, cream, [x, y, z], s); // chest fluff
  b.add(G.ball, fur, [0, 0.27, -0.235], [0.075, 0.085, 0.075]).add(G.cone(0.062, 0.15), tip, [0, 0.375, -0.265], 1, [-0.25, 0, 0]); // tail with a dark tip (user decision: keep this one)
  b.both(G.cap(0.032, 0.07), fur, [0.075, 0.1, 0.15], 1, [-0.35, 0, 0]).both(G.ball, cream, [0.075, 0.05, 0.175], [0.036, 0.028, 0.045]); // front paws
  // head: big cheeks, ears that stick out sideways so the rider stays in view
  head.position.set(0, 0.34, 0.2); body.add(head);
  const h = maker();
  h.add(G.ball, fur, [0, 0, 0], [0.135, 0.12, 0.125]).both(G.ball, cream, [0.042, -0.045, 0.085], [0.058, 0.048, 0.055]).add(G.ball, '#e2495a', [0, -0.088, 0.095], [0.034, 0.026, 0.026]);
  h.add(G.ball, nose, [0, -0.008, 0.14], [0.027, 0.019, 0.018]);
  h.both(G.ball, '#ffffff', [0.056, 0.04, 0.096], [0.036, 0.045, 0.028]).both(G.ball, dark, [0.053, 0.038, 0.113], [0.023, 0.034, 0.018]).both(G.blob, '#ffffff', [0.047, 0.055, 0.129], 0.009);
  h.both(G.blob, '#ff9d9d', [0.098, -0.02, 0.072], [0.026, 0.018, 0.02]);
  for (const x of [-0.03, 0, 0.03]) h.add(G.cone(0.022, 0.07), deep, [x, 0.125 - Math.abs(x) * 0.4, 0.02], 1, [0.2, 0, -x * 12]); // tuft
  dress({ T, G, h, b });
  mesh(b, body); mesh(h, head);
  const ears = [-1, 1].map(s => {
    const g = new T.Group(), k = maker(); g.position.set(s * 0.07, 0.08, -0.02);
    k.add(G.ball, fur, [0, 0.15, 0], [0.052, 0.165, 0.026]).add(G.ball, peach, [0, 0.135, 0.017], [0.029, 0.115, 0.014]).add(G.ball, tip, [0, 0.272, 0], [0.041, 0.06, 0.0245]);
    mesh(k, g); g.scale.setScalar(0.74); head.add(g); return g;
  });
  const legs = [-1, 1].map(s => {
    const g = new T.Group(), k = maker(); g.position.set(s * 0.13, 0.2, -0.1);
    k.add(G.ball, deep, [0, -0.04, 0.005], [0.068, 0.105, 0.105]).add(G.ball, deep, [s * 0.006, -0.125, 0.012], [0.047, 0.055, 0.07]); // thigh and ankle
    k.add(G.ball, shoe || cream, [s * 0.01, -0.158, 0.055], [0.053, 0.041, 0.105]); if (!shoe) for (const x of [-0.03, 0, 0.03]) k.add(G.blob, cream, [s * 0.01 + x, -0.158, 0.145 - Math.abs(x) * 0.5], [0.021, 0.027, 0.026]); // foot with toes
    mesh(k, g); body.add(g); return g;
  });
  root.scale.setScalar(FIGURE * PET_SIZE);
  return { root, yaw, body, head, ears, legs, mat, n, dispose() { root.traverse(o => { if (o.geometry) o.geometry.dispose(); }); mat.dispose(); } };
}

/** How high the animal (and its rider) is in this moment's hop. dist: squares covered, move: 0 standing .. 1 running. */
export const hopOf = (dist, move) => Math.abs(Math.sin(dist * Math.PI / 1.5)) * 0.17 * move;

/** yaw: where it looks. lost: 0..1 when it has just been hit and tumbles away. */
export function posePet(f, { yaw, dist, move, time, lost = 0, slide = null }) {
  const ph = Math.sin(dist * Math.PI / 1.5), air = Math.abs(ph) * move, idle = 1 - move, br = Math.sin(time * 3.2);
  f.yaw.rotation.y = yaw + lost * 7; f.body.position.y = (hopOf(dist, move) + Math.sin(Math.PI * Math.min(1, lost * 1.4)) * 0.6) / PET_SIZE;
  f.body.rotation.set(-Math.cos(dist * Math.PI * 2 / 1.5) * 0.13 * move - lost * 1.2, 0, 0); f.body.scale.set(1, 1 + br * 0.02 * idle, 1);
  f.head.rotation.x = 0.08 * air + br * 0.03 * idle;
  f.ears.forEach((e, k) => { const s = k ? -1 : 1; e.rotation.set(-0.15 - 0.25 * move, 0, s * (0.95 + air * 0.35 + (idle && Math.sin(time * 1.7 + k * 2) > 0.95 ? 0.2 : 0))); });
  for (const l of f.legs) l.rotation.x = air * 1.1;
  if (slide) { // all four feet out, wobbling
    f.body.rotation.set(-0.12, 0, Math.sin(time * 13) * 0.1); for (const l of f.legs) l.rotation.x = -0.75; f.ears.forEach((e, k) => { e.rotation.z += (k ? -1 : 1) * (0.3 + Math.sin(time * 17 + k) * 0.15); });
  } else for (const l of f.legs) l.rotation.z = 0;
  f.mat.emissive.setScalar(lost > 0 && lost < 0.25 ? 0.8 : 0);
  f.root.scale.setScalar(FIGURE * PET_SIZE * (lost > 0.55 ? Math.max(0.01, 1 - (lost - 0.55) / 0.45) : 1));
}
