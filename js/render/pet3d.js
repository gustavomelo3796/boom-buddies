// The rabbits you can ride: five of our own, each with its own colour and outfit. Same toy look and lean as the people.
import { merge } from './kit3d.js';
import { parts3D, FIGURE, TILT } from './people3d.js';

export const PET_SIZE = 2; // rabbits are this much bigger than they were built (user decision: easy to see on a phone)

// Outfits. h: on the head, b: on the body (added with the same tools as the rabbit itself).
const santa = ({ G, h }) => {
  h.add(G.ring(0.088, 0.03), '#ffffff', [0, 0.105, 0], [1, 1, 1.1], [Math.PI / 2, 0, 0]);
  h.add(G.cone(0.098, 0.12), '#e5252f', [0.006, 0.158, 0], 1, [-0.12, 0, -0.2]).add(G.cone(0.05, 0.13), '#e5252f', [0.062, 0.196, -0.005], 1, [0, 0, -1.45]).add(G.ball, '#ffffff', [0.13, 0.186, 0.01], 0.037);
};
const boxer = ({ G, b }) => { // big red gloves with white cuffs
  b.both(G.ball, '#e8202c', [0.088, 0.085, 0.225], [0.066, 0.06, 0.07]).both(G.blob, '#e8202c', [0.045, 0.105, 0.235], 0.03).both(G.ring(0.04, 0.016, 16), '#ffffff', [0.08, 0.125, 0.165], 1, [1.1, 0, 0]).both(G.box, '#ffffff', [0.088, 0.1, 0.291], [0.05, 0.012, 0.01]);
};
const shades = ({ G, h }) => {
  h.both(G.ball, '#101018', [0.06, 0.04, 0.118], [0.06, 0.044, 0.026]).add(G.box, '#101018', [0, 0.056, 0.138], [0.05, 0.015, 0.014]).both(G.box, '#101018', [0.122, 0.05, 0.055], [0.012, 0.016, 0.12]);
  h.both(G.ball, '#ffc93a', [0.06, 0.04, 0.113], [0.067, 0.051, 0.022]).both(G.box, '#bfe6ff', [0.047, 0.054, 0.143], [0.012, 0.028, 0.006], [0, 0, -0.5]);
};
const coat = ({ G, b }) => { // long plum coat, white fur collar and hem, gold buttons
  b.add(G.ball, '#7a1fa8', [0, 0.215, -0.03], [0.17, 0.153, 0.205]).add(G.ball, '#7a1fa8', [0, 0.2, 0.06], [0.142, 0.128, 0.165]);
  for (let k = 0; k < 11; k++) { const a = k / 11 * 6.283; b.add(G.blob, '#ffffff', [Math.cos(a) * 0.1, 0.275 + Math.sin(a) * 0.065, 0.155 - Math.sin(a) * 0.055], 0.044); }
  for (let k = 0; k < 13; k++) { const a = k / 13 * 6.283; b.add(G.blob, '#ffffff', [Math.cos(a) * 0.15, 0.2 + Math.sin(a) * 0.135, -0.135], 0.034); }
  for (const y of [0.21, 0.155]) b.both(G.blob, '#ffd23a', [0.032, y, 0.222 - (0.21 - y) * 0.25], 0.016);
  b.both(G.cap(0.041, 0.05), '#7a1fa8', [0.075, 0.12, 0.148], 1, [-0.35, 0, 0]).both(G.ring(0.038, 0.016, 14), '#ffffff', [0.075, 0.083, 0.163], 1, [1.25, 0, 0]);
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
  { fur: '#ff9ccb', deep: '#f271ad', dress: coat },
  { fur: '#ffd84d', deep: '#f0b028', tip: '#ff6fb0', dress: flowers },
];

export function makePet(T, n) {
  const { G, maker, forward } = parts3D(T), { fur, deep, cream = '#fff6e6', tip = '#2c2740', nose = '#2c2740', dress } = PETS[n % PETS.length], dark = '#2c2740', peach = '#ffc3a0';
  const mat = new T.MeshPhongMaterial({ vertexColors: true, shininess: 24, specular: '#222' }); forward(mat);
  const mesh = (k, parent) => { const o = new T.Mesh(merge(k.list), mat); o.castShadow = true; parent.add(o); return o; };
  const root = new T.Group(), lean = new T.Group(), yaw = new T.Group(), body = new T.Group(), head = new T.Group();
  root.add(lean); lean.rotation.x = -TILT; lean.add(yaw); yaw.add(body);
  const b = maker();
  b.add(G.ball, fur, [0, 0.21, -0.02], [0.155, 0.145, 0.215]).add(G.ball, cream, [0, 0.185, 0.045], [0.128, 0.12, 0.165]);
  for (const [x, y, z, s] of [[0, 0.23, 0.17, 0.07], [0.055, 0.25, 0.15, 0.055], [-0.055, 0.25, 0.15, 0.055]]) b.add(G.blob, cream, [x, y, z], s); // chest fluff
  b.add(G.ball, fur, [0, 0.27, -0.235], [0.075, 0.085, 0.075]).add(G.cone(0.062, 0.15), tip, [0, 0.375, -0.265], 1, [-0.25, 0, 0]); // tail with a dark tip
  b.both(G.cap(0.032, 0.07), fur, [0.075, 0.1, 0.15], 1, [-0.35, 0, 0]).both(G.ball, cream, [0.075, 0.05, 0.175], [0.036, 0.028, 0.045]); // front paws
  // head: big cheeks, ears that stick out sideways so the rider stays in view
  head.position.set(0, 0.34, 0.2); body.add(head);
  const h = maker();
  h.add(G.ball, fur, [0, 0, 0], [0.135, 0.12, 0.125]).both(G.ball, cream, [0.042, -0.045, 0.085], [0.058, 0.048, 0.055]).add(G.ball, '#e2495a', [0, -0.088, 0.095], [0.034, 0.026, 0.026]);
  h.add(G.ball, nose, [0, -0.008, 0.14], [0.027, 0.019, 0.018]);
  h.both(G.ball, '#ffffff', [0.056, 0.04, 0.096], [0.036, 0.045, 0.028]).both(G.ball, dark, [0.053, 0.038, 0.113], [0.023, 0.034, 0.018]).both(G.blob, '#ffffff', [0.047, 0.055, 0.129], 0.009);
  h.both(G.blob, '#ff9d9d', [0.098, -0.02, 0.072], [0.026, 0.018, 0.02]);
  for (const x of [-0.03, 0, 0.03]) h.add(G.cone(0.022, 0.07), deep, [x, 0.125 - Math.abs(x) * 0.4, 0.02], 1, [0.2, 0, -x * 12]); // tuft
  dress({ G, h, b });
  mesh(b, body); mesh(h, head);
  const ears = [-1, 1].map(s => {
    const g = new T.Group(), k = maker(); g.position.set(s * 0.07, 0.08, -0.02);
    k.add(G.ball, fur, [0, 0.15, 0], [0.052, 0.165, 0.026]).add(G.ball, peach, [0, 0.135, 0.017], [0.029, 0.115, 0.014]).add(G.ball, tip, [0, 0.272, 0], [0.041, 0.06, 0.0245]);
    mesh(k, g); g.scale.setScalar(0.74); head.add(g); return g;
  });
  const legs = [-1, 1].map(s => {
    const g = new T.Group(), k = maker(); g.position.set(s * 0.13, 0.2, -0.1);
    k.add(G.ball, deep, [0, -0.04, 0.005], [0.068, 0.105, 0.105]).add(G.ball, cream, [s * 0.01, -0.168, 0.065], [0.05, 0.032, 0.115]);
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
