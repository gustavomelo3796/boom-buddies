// Small building tools shared by the 3D board and the arena designs. setThree() must run first.
let T = null, tmp = null;
export function setThree(three) {
  T = three;
  tmp = { m: new T.Matrix4(), q: new T.Quaternion(), v: new T.Vector3(), s: new T.Vector3(), up: new T.Vector3(0, 1, 0), c: new T.Color() };
}

export const rand = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
export const lam = o => new T.MeshLambertMaterial(o);
export const color = hex => tmp.c.set(hex);

/** A texture painted with normal canvas drawing. */
export function tex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'));
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
export const tiled = (t, x, y) => { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(x, y); return t; };

/** A box with rounded edges: grid lines at the edge of each bevel, so faces stay flat. */
export function roundBox(w, h, d, r) {
  const S = 4, g = new T.BoxGeometry(w, h, d, S, S, S), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  const v = new T.Vector3(), c = new T.Vector3(), clamp = (a, m) => Math.max(-m, Math.min(m, a));
  const snap = (k, s) => { k = Math.round(k * S); return k === 0 ? 0 : k === 1 ? r / s : k === 2 ? 0.5 : k === 3 ? 1 - r / s : 1; };
  const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]], per = (S + 1) * (S + 1);
  for (let i = 0; i < p.count; i++) {
    const [fu, fv] = faces[(i / per) | 0];
    uv.setXY(i, snap(uv.getX(i), fu), snap(uv.getY(i), fv));
    v.fromBufferAttribute(p, i);
    v.set((snap(v.x / w + 0.5, w) - 0.5) * w, (snap(v.y / h + 0.5, h) - 0.5) * h, (snap(v.z / d + 0.5, d) - 0.5) * d);
    c.set(clamp(v.x, w / 2 - r), clamp(v.y, h / 2 - r), clamp(v.z, d / 2 - r));
    v.sub(c).normalize();
    n.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r);
  }
  return g;
}
/** A lumpy ball that reads as clipped leaves, cotton candy or smoke. */
export function leafy(seed) {
  const g = new T.SphereGeometry(1, 18, 13), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + 0.09 * Math.sin(x * 9 + seed) * Math.sin(y * 8 + seed * 2) + 0.06 * Math.sin(z * 11 + seed) * Math.sin(x * 7 - y * 5);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals(); return g;
}
/** A flat plane lying on the ground. */
export const lying = (w, d = w) => { const g = new T.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); return g; };
/** A thick five-pointed star lying on its back. */
export function star(r, thick = 0.06, inner = 0.5) {
  const s = new T.Shape();
  for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? r * inner : r; s[k ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
  const g = new T.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false }); g.rotateX(-Math.PI / 2); return g;
}
/** Joins shapes into one, each with its own colour. Items: [geometry, colour, x, y, z]. Use with coloured(). */
export function merge(list) {
  const pos = [], nor = [], col = [], c = new T.Color(), lo = new T.Color(), hi = new T.Color();
  for (const [g0, hex, x = 0, y = 0, z = 0] of list) {
    const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, n = g.attributes.normal, two = Array.isArray(hex); let y0 = 0, y1 = 1;
    if (two) { g.computeBoundingBox(); y0 = g.boundingBox.min.y; y1 = g.boundingBox.max.y; lo.set(hex[0]); hi.set(hex[1]); } else c.set(hex); // two colours: [bottom, top], blended
    for (let i = 0; i < p.count; i++) {
      if (two) c.lerpColors(lo, hi, (p.getY(i) - y0) / (y1 - y0 || 1));
      pos.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.r, c.g, c.b); }
  }
  const out = new T.BufferGeometry();
  for (const [k, a] of [['position', pos], ['normal', nor], ['color', col]]) out.setAttribute(k, new T.Float32BufferAttribute(a, 3));
  return out;
}
export const coloured = () => lam({ vertexColors: true });

/** A four-pointed glint of light. */
export const glint = () => tex(64, 64, g => {
  g.translate(32, 32); const r = g.createRadialGradient(0, 0, 0, 0, 0, 14); r.addColorStop(0, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(-32, -32, 64, 64);
  g.fillStyle = '#fff'; g.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, q = k % 2 ? 4 : 31; g[k ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } g.fill();
});

/** Many copies of one shape drawn together. */
export function instances(parent, geo, mat, n, { cast = true, receive = true, order = 0 } = {}) {
  const m = new T.InstancedMesh(geo, mat, n);
  m.castShadow = cast; m.receiveShadow = receive; m.frustumCulled = false; m.count = 0; m.renderOrder = order;
  parent.add(m); return m;
}
export function put(m, k, x, y, z, sx = 1, sy = sx, sz = sx, ry = 0) {
  tmp.q.setFromAxisAngle(tmp.up, ry); tmp.m.compose(tmp.v.set(x, y, z), tmp.q, tmp.s.set(sx, sy, sz)); m.setMatrixAt(k, tmp.m);
}
export const done = (m, n) => { m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; };
