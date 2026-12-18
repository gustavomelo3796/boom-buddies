// The match drawn as a real 3D board (Three.js): blocks with light and shadows, a tilted camera that follows the action.
// Characters are still our drawn pictures, standing up on the board. If 3D can't start, main.js keeps using the 2D board.
import { W, H, FUSE } from '../game/constants.js';
import { SLOT_COLORS } from './characters.js';
import { paintPlayer, specialTiles } from './draw.js';
import { drawItemIcon, ITEM_COLORS } from './icons.js';

const THREE_URL = 'https://unpkg.com/three@0.170.0/build/three.module.min.js';
const ARENAS_3D = new Set(['park']);
const ELEV = 62 * Math.PI / 180;       // camera height angle
const BLOCK_H = 0.72;
const SUN = [-8, 14, 2.5];             // where the light comes from, relative to the board's middle
const PX = 96, CW = 288, CH = 224;     // character picture: pixels per square, size
let T = null, canvas = null, R = null, ready = false, failed = false, scene, cam, B = null;
let quality = 2, slow = 0, dprNow = 0, sizeKey = '';

export const has3D = arenaId => ready && !failed && ARENAS_3D.has(arenaId);

/** Loads the 3D library and prepares the board. Safe to call early; the 2D board stays in use if 3D is not available. */
export async function init3D(cv) {
  try {
    T = await import(THREE_URL);
    canvas = cv;
    R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); failed = true; });
    build();
    R.compile(scene, cam);
    ready = true;
  } catch (e) { console.warn('3D board not available, using the 2D board.', e); failed = true; }
}

// ---------- small helpers ----------
const rand = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
function tex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'));
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
// A box with rounded edges: grid lines at the edge of each bevel, so faces stay flat.
function roundBox(w, h, d, r) {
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
const isEdge = i => { const x = i % W, y = (i / W) | 0; return x === 0 || y === 0 || x === W - 1 || y === H - 1; };
function inst(geo, mat, n, { cast = true, receive = true } = {}) {
  const m = new T.InstancedMesh(geo, mat, n);
  m.castShadow = cast; m.receiveShadow = receive; m.frustumCulled = false; m.count = 0;
  scene.add(m); return m;
}
const put = (m, k, x, y, z, sx = 1, sy = sx, sz = sx, ry = 0) => {
  B.q.setFromAxisAngle(B.up, ry); B.m.compose(B.v.set(x, y, z), B.q, B.s.set(sx, sy, sz)); m.setMatrixAt(k, B.m);
};

// ---------- pictures painted in code ----------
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
const glowTex = () => tex(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
});

// Fire: glowing, rolling pattern that starts bright yellow, burns to orange and fades. aFire = (age in seconds, opacity).
const FIRE_VS = `attribute vec2 aFire; varying vec3 vW; varying vec2 vF; varying float vUp;
void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position,1.); vW = w.xyz; vF = aFire; vUp = normal.y; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FIRE_FS = `uniform float uT; varying vec3 vW; varying vec2 vF; varying float vUp;
float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){
  vec2 p = vW.xz*3.1 + vec2(0., vW.y*2.5);
  float a = n(p + vec2(uT*1.3,-uT*2.1)), b = n(p*2.1 - vec2(uT*2.2, uT*1.1) + a*1.8);
  float ridge = 1. - abs(2.*(a*.6+b*.4) - 1.);
  vec3 hot = mix(vec3(1.,.80,.10), vec3(1.,.99,.72), smoothstep(.45,.95,ridge));
  vec3 burn = mix(vec3(.93,.25,.02), vec3(1.,.78,.14), smoothstep(.42,.97,ridge));
  vec3 c = mix(hot, burn, smoothstep(.05,.45,vF.x)) * mix(.86, 1.06, clamp(vUp,0.,1.));
  gl_FragColor = vec4(c, vF.y);
}`;

// ---------- build once ----------
function build() {
  scene = new T.Scene(); scene.background = new T.Color('#a5d973');
  cam = new T.PerspectiveCamera(17, 1, 4, 220);
  B = {
    m: new T.Matrix4(), q: new T.Quaternion(), v: new T.Vector3(), s: new T.Vector3(), up: new T.Vector3(0, 1, 0), col: new T.Color(),
    grid: '', gridKey: '', tick: -1, fires: new Map(), bits: [], items: new Map(), bombs: new Map(), players: [], falling: new Map(), bullets: [],
    focus: new T.Vector3(7, 0, 6), zoom: 1, fit: null,
  };

  scene.add(new T.HemisphereLight('#f4fbff', '#b6cf8e', 1.75));
  const sun = new T.DirectionalLight('#fff1d2', 2.35); sun.position.set(7 + SUN[0], SUN[1], 6 + SUN[2]); sun.target.position.set(7, 0, 6);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.025; sun.shadow.radius = 2.5;
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 11, bottom: -11, near: 2, far: 34 });
  scene.add(sun, sun.target); B.sun = sun;

  const lam = o => new T.MeshLambertMaterial(o);
  const flat = (geo, mat, y) => { const m = new T.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.set(7, y, 6); m.receiveShadow = true; scene.add(m); return m; };
  // ground
  const mt = meadowTex(); mt.wrapS = mt.wrapT = T.RepeatWrapping; mt.repeat.set(7, 7);
  flat(new T.PlaneGeometry(90, 90), lam({ map: mt }), -0.06);
  flat(new T.PlaneGeometry(W, H), lam({ map: grassTex() }), 0);

  // garden wall
  B.wall = inst(roundBox(1, 0.74, 1, 0.045), lam({ map: stoneTex('#c4a98a', 11) }), 60);
  B.cap = inst(roundBox(1, 0.16, 1, 0.05), lam({ map: stoneTex('#f3e3c3', 21) }), 60);
  // carved stones
  B.stone = inst(roundBox(0.92, 0.6, 0.92, 0.09), lam({ map: stoneTex('#c3c8d8', 31) }), 60);
  B.stoneTop = inst(roundBox(0.76, 0.16, 0.76, 0.07), lam({ map: stoneTex('#e6e9f2', 41) }), 60);
  const lying = s => { const g = new T.PlaneGeometry(s, s); g.rotateX(-Math.PI / 2); return g; };
  B.sunMark = inst(lying(0.6), lam({ map: sunTex(), transparent: true, depthWrite: false }), 60, { cast: false });
  // crates
  B.crate = inst(roundBox(0.95, BLOCK_H, 0.95, 0.055), lam({ map: crateTex() }), W * H);
  // closing blocks
  B.block = inst(roundBox(0.97, 0.8, 0.97, 0.08), lam({ map: stoneTex('#6d6488', 51) }), W * H);
  B.warn = new T.Mesh(lying(1), new T.MeshBasicMaterial({ color: '#ff2a1a', transparent: true, depthWrite: false })); B.warn.visible = false; scene.add(B.warn);

  // fire
  const fg = new T.BoxGeometry(1, 1, 1);
  B.fireAttr = new T.InstancedBufferAttribute(new Float32Array(W * H * 2), 2); B.fireAttr.setUsage(T.DynamicDrawUsage); fg.setAttribute('aFire', B.fireAttr);
  B.fireMat = new T.ShaderMaterial({ vertexShader: FIRE_VS, fragmentShader: FIRE_FS, uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false });
  B.fire = inst(fg, B.fireMat, W * H, { cast: false, receive: false }); B.fire.renderOrder = 2;
  B.glow = glowTex();
  B.halo = inst(lying(1), new T.MeshBasicMaterial({ map: B.glow, color: '#ff8a20', transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, opacity: 0.34 }), W * H, { cast: false, receive: false }); B.halo.renderOrder = 4;
  // flying pieces and puffs
  B.bit = inst(new T.BoxGeometry(1, 1, 1), lam({ color: '#fff' }), 240);
  B.puff = inst(new T.SphereGeometry(0.5, 10, 8), lam({ color: '#fff', emissive: '#555', transparent: true, opacity: 0.85 }), 120, { cast: false, receive: false }); B.puff.renderOrder = 5;
  for (const m of [B.bit, B.puff]) m.setColorAt(0, B.col.set('#fff'));

  // power-up tiles
  B.itemBase = roundBox(0.84, 0.16, 0.84, 0.07); B.itemFace = lying(0.8); B.itemMat = {};
  for (const k of Object.keys(ITEM_COLORS)) B.itemMat[k] = [lam({ color: ITEM_COLORS[k] }), new T.MeshBasicMaterial({ map: tex(256, 256, g => drawItemIcon(g, k, 0, 0, 256)), transparent: true })];

  // bomb parts
  B.bombG = new T.SphereGeometry(0.39, 32, 24); B.capG = new T.CylinderGeometry(0.125, 0.145, 0.15, 18);
  B.ropeG = new T.TubeGeometry(new T.QuadraticBezierCurve3(new T.Vector3(0, 0.44, 0), new T.Vector3(0, 0.66, 0), new T.Vector3(0.2, 0.68, 0)), 10, 0.04, 8);
  B.metal = new T.MeshPhongMaterial({ color: '#8d94ad', shininess: 60 }); B.rope = lam({ color: '#f3dcaa' });
  B.shineG = new T.CircleGeometry(1, 20); B.shineM = new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.9, depthWrite: false });

  buildBushes(lam); buildScenery(lam);

  // players: a picture facing the camera, plus an invisible copy facing the sun that only throws the shadow
  for (let k = 0; k < 4; k++) {
    const c = document.createElement('canvas'); c.width = CW; c.height = CH;
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = T.LinearFilter;
    const g = new T.PlaneGeometry(CW / PX, CH / PX); g.translate(0, CH / PX / 2, 0);
    const pic = new T.Mesh(g, new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, alphaTest: 0.02 })); pic.renderOrder = 3;
    const caster = new T.Mesh(g, new T.MeshBasicMaterial({ map: t, alphaTest: 0.5, colorWrite: false, depthWrite: false, side: T.DoubleSide })); caster.castShadow = true; caster.rotation.y = Math.atan2(SUN[0], SUN[2]);
    const ring = new T.Mesh(new T.RingGeometry(0.33, 0.42, 36), new T.MeshBasicMaterial({ color: SLOT_COLORS[k], transparent: true, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.renderOrder = 1;
    const blob = new T.Mesh(new T.CircleGeometry(0.36, 24), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.2, depthWrite: false })); blob.rotation.x = -Math.PI / 2;
    pic.matrixAutoUpdate = false;
    for (const m of [pic, caster, ring, blob]) { m.visible = false; scene.add(m); }
    B.players.push({ g: c.getContext('2d'), t, pic, caster, ring, blob });
  }
}

function leafy(seed) { // a lumpy ball that reads as clipped leaves
  const g = new T.SphereGeometry(1, 18, 13), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + 0.09 * Math.sin(x * 9 + seed) * Math.sin(y * 8 + seed * 2) + 0.06 * Math.sin(z * 11 + seed) * Math.sin(x * 7 - y * 5);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals(); return g;
}
function buildBushes(lam) {
  B.bushes = [];
  const kind = specialTiles('park').kind, ball = leafy(1), petal = new T.SphereGeometry(0.06, 8, 6);
  const lumps = [[0, 0.36, 0, 0.47, 1], [-0.24, 0.27, 0.2, 0.31, 0], [0.25, 0.28, 0.19, 0.31, 2], [-0.25, 0.32, -0.2, 0.3, 2], [0.24, 0.33, -0.2, 0.31, 0], [0.02, 0.62, 0.02, 0.3, 2]];
  for (let i = 0; i < W * H; i++) {
    if (kind[i] !== 'bush') continue;
    const grp = new T.Group(), leaves = ['#3f9a45', '#4fb04f', '#5fc05a'].map(color => lam({ color, transparent: true }));
    const blooms = [lam({ color: '#fff', emissive: '#554', transparent: true }), lam({ color: '#ff8fc0', emissive: '#412', transparent: true })];
    lumps.forEach(([x, y, z, r, m], n) => {
      const b = new T.Mesh(ball, leaves[m]); b.position.set(x, y, z); b.scale.setScalar(r); b.rotation.y = n * 1.7 + i; b.castShadow = b.receiveShadow = true; grp.add(b);
    });
    for (let n = 0; n < 5; n++) {
      const f = new T.Mesh(petal, blooms[n % 2]), a = rand(i, n) * 6.3;
      f.position.set(Math.cos(a) * 0.33, 0.55 + rand(n, i) * 0.16, Math.sin(a) * 0.26 + 0.12); grp.add(f);
    }
    grp.position.set(i % W, 0, (i / W) | 0); scene.add(grp); B.bushes.push({ i, grp, mats: [...leaves, ...blooms], op: 1 });
  }
}
function buildScenery(lam) {
  const trees = [[-3.4, 1.2, 1.15], [-6.2, 4.6, 1.4], [-3.6, 8.2, 1], [-7, 10.8, 1.3], [-10, 1, 1.5], [-11, 7.5, 1.3], [17.6, 0.6, 1.1], [20.4, 4, 1.4], [17.8, 7.4, 1], [21.4, 10.6, 1.35], [24.4, 1.6, 1.5], [25.6, 7.2, 1.3], [-14, 4, 1.5], [-15, 11, 1.3], [29, 4.5, 1.5], [30, 11, 1.2]];
  // The sun's shadow only reaches around the board, so trees get a soft painted shadow instead.
  const trunk = inst(new T.CylinderGeometry(0.16, 0.24, 1.2, 8), lam({ color: '#96663f' }), trees.length, { cast: false }), crown = inst(leafy(3), lam({ color: '#fff' }), trees.length * 4, { cast: false });
  const sg = new T.PlaneGeometry(1, 1); sg.rotateX(-Math.PI / 2);
  const shade = inst(sg, new T.MeshBasicMaterial({ map: B.glow, color: '#1f5a24', transparent: true, opacity: 0.6, depthWrite: false }), trees.length, { cast: false, receive: false });
  const cols = ['#57b25a', '#68c463', '#4aa352', '#79cf69']; let n = 0;
  trees.forEach(([x, z, s], k) => {
    put(trunk, k, x, 0.5 * s, z, s); put(shade, k, x + 0.6 * s, 0.01, z - 0.1, 3.8 * s, 1, 2.8 * s);
    for (const [dx, y, dz, r] of [[0, 1.55, 0, 0.85], [-0.55, 1.2, 0.2, 0.6], [0.55, 1.25, 0.15, 0.62], [0.05, 2.1, -0.05, 0.55]]) {
      put(crown, n, x + dx * s, y * s, z + dz * s, r * s, r * s, r * s, n); crown.setColorAt(n, B.col.set(cols[(k + n) % 4])); n++;
    }
  });
  trunk.count = shade.count = trees.length; crown.count = n;
  const petals = inst(new T.SphereGeometry(0.1, 8, 6), lam({ color: '#fff' }), 150, { cast: false }); n = 0;
  for (let k = 0; k < 400 && n < 150; k++) {
    const x = -16 + rand(k, 71) * 46, z = -5 + rand(k, 72) * 22;
    if (x > -1.6 && x < 15.6 && z > -1.6 && z < 13.6) continue;
    put(petals, n, x, 0.02, z, 1, 0.8, 1); petals.setColorAt(n, B.col.set(['#ffffff', '#ffe16b', '#ff9ccf', '#b99cff'][k % 4])); n++;
  }
  petals.count = n;
}

// ---------- camera ----------
function place(look, dist) {
  cam.position.set(look.x, look.y + Math.sin(ELEV) * dist, look.z + Math.cos(ELEV) * dist); cam.lookAt(look); cam.updateMatrixWorld();
}
function bounds(cw, ch) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const x of [-0.5, W - 0.5]) for (const z of [-0.5, H - 0.5]) for (const y of [0, 0.9]) {
    B.v.set(x, y, z).project(cam); const px = (B.v.x + 1) / 2 * cw, py = (1 - B.v.y) / 2 * ch;
    x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
  }
  return { x0, x1, y0, y1 };
}
/** Finds the camera distance that makes the whole board fill `rect`. Returns the board's place on screen for the HUD. */
export function fit3D(cw, ch, rect) {
  const key = [cw, ch, rect.x, rect.y, rect.w, rect.h].join();
  if (B.fit && B.fit.key === key) return B.fit;
  cam.clearViewOffset(); cam.aspect = cw / ch; cam.updateProjectionMatrix();
  const mid = new T.Vector3(7, 0, 6); let lo = 10, hi = 160, b;
  for (let k = 0; k < 26; k++) { const d = (lo + hi) / 2; place(mid, d); b = bounds(cw, ch); if (b.x1 - b.x0 > rect.w || b.y1 - b.y0 > rect.h) lo = d; else hi = d; }
  place(mid, hi); b = bounds(cw, ch);
  const dx = (b.x0 + b.x1) / 2 - (rect.x + rect.w / 2), dy = (b.y0 + b.y1) / 2 - (rect.y + rect.h / 2);
  cam.setViewOffset(cw, ch, dx, dy, cw, ch);
  return B.fit = { key, dist: hi, t: (b.x1 - b.x0) / W, ox: b.x0 - dx, oy: b.y0 - dy };
}
function follow(snap, dt, playing) {
  let zoom = 1, fx = 7, fz = 6;
  const live = snap.players.filter(p => p.alive), lim = (a, m) => Math.max(-m, Math.min(m, a));
  if (playing && live.length) { // move in as far as possible with everyone alive (and the squares around them) in view
    const xs = live.map(p => p.x), ys = live.map(p => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    zoom = Math.max(1, Math.min(1.2, W / (x1 - x0 + 7), H / (y1 - y0 + 7)));
    fx += lim((x0 + x1) / 2 - 7, W / 2 * (1 - 1 / zoom)); fz += lim((y0 + y1) / 2 - 6, H / 2 * (1 - 1 / zoom));
  }
  const e = 1 - Math.exp(-dt * 1.5);
  B.focus.lerp(B.v.set(fx, 0, fz), e); B.zoom += (zoom - B.zoom) * e;
  place(B.focus, B.fit.dist / B.zoom);
}

// ---------- every frame ----------
/** view: { snap, meSlot, time, effects, dt, playing }. rect: where the board should sit. Returns { t, ox, oy } for the HUD. */
export function render3D(cw, ch, rect, view) {
  const { snap, time, dt } = view;
  tuneQuality(dt);
  const dpr = Math.min(devicePixelRatio || 1, [1, 1.5, 2][quality]), key = cw + 'x' + ch;
  if (dprNow !== dpr || sizeKey !== key) { R.setPixelRatio(dpr); R.setSize(cw, ch, false); dprNow = dpr; sizeKey = key; }
  if (snap.tick < B.tick) { B.grid = ''; B.fires.clear(); B.bits.length = 0; B.falling.clear(); B.focus.set(7, 0, 6); B.zoom = 1; } // a new round
  B.tick = snap.tick;
  const fit = fit3D(cw, ch, rect);
  follow(snap, dt, view.playing);
  B.fireMat.uniforms.uT.value = time % 1000;
  updateGrid(snap, time); updateFire(snap, time); updateItems(snap, time); updateBombs(snap, time); updatePlayers(snap, view); updateSmall(snap, view);
  R.render(scene, cam);
  return fit;
}

function updateGrid(snap, time) {
  const key = snap.grid + snap.burns.join();
  if (key !== B.gridKey || !B.grid) {
    const burning = new Set(snap.burns);
    if (B.grid) for (let i = 0; i < W * H; i++) {
      if (B.grid[i] === '2' && snap.grid[i] === '0') breakCrate(i, time);
      if (B.grid[i] !== '3' && snap.grid[i] === '3') B.falling.set(i, time);
    }
    let w = 0, s = 0, c = 0;
    for (let i = 0; i < W * H; i++) {
      const x = i % W, z = (i / W) | 0, g = snap.grid[i];
      if (g === '1' && isEdge(i)) { put(B.wall, w, x, 0.37, z, 1, 1, 1, (i % 4) * Math.PI / 2); put(B.cap, w, x, 0.8, z); w++; }
      else if (g === '1') { put(B.stone, s, x, 0.3, z); put(B.stoneTop, s, x, 0.65, z); put(B.sunMark, s, x, 0.735, z); s++; }
      else if (g === '2' && !burning.has(i)) { put(B.crate, c, x, BLOCK_H / 2, z); c++; }
    }
    for (const [m, n] of [[B.wall, w], [B.cap, w], [B.stone, s], [B.stoneTop, s], [B.sunMark, s], [B.crate, c]]) { m.count = n; m.instanceMatrix.needsUpdate = true; }
    B.grid = snap.grid; B.gridKey = key; B.blocksDirty = true;
  }
  if (B.blocksDirty || B.falling.size) { // closing blocks drop from the sky
    let n = 0;
    for (let i = 0; i < W * H; i++) {
      if (snap.grid[i] !== '3') continue;
      const t0 = B.falling.get(i); let y = 0.4;
      if (t0 != null) { const k = (time - t0) / 0.16; if (k >= 1) B.falling.delete(i); else y += 5 * (1 - k * k); }
      put(B.block, n++, i % W, y, (i / W) | 0);
    }
    B.block.count = n; B.block.instanceMatrix.needsUpdate = true; B.blocksDirty = false;
  }
  B.warn.visible = snap.closeNext >= 0;
  if (B.warn.visible) { B.warn.position.set(snap.closeNext % W, 0.03, (snap.closeNext / W) | 0); B.warn.material.opacity = 0.45 + 0.25 * Math.sin(time * 20); }
}

function breakCrate(i, time) {
  const x = i % W, z = (i / W) | 0;
  for (let n = 0; n < 9; n++) {
    const a = rand(i, n) * 6.28, v = 1 + rand(n, i) * 1.8;
    B.bits.push({ t0: time, x: x + Math.cos(a) * 0.25, y: 0.3, z: z + Math.sin(a) * 0.25, vx: Math.cos(a) * v, vy: 2.5 + rand(n, i + 5) * 2.5, vz: Math.sin(a) * v, s: 0.1 + rand(i + n, 8) * 0.13, c: ['#7a431c', '#b9722f', '#3a2418'][n % 3] });
  }
}

const FADE = 0.2;
function updateFire(snap, time) {
  const burning = new Set(snap.burns), now = new Set([...snap.flames, ...snap.burns]);
  for (const i of now) { const f = B.fires.get(i); if (!f || f.off) B.fires.set(i, { t0: time, off: 0, brick: burning.has(i) }); }
  let n = 0;
  for (const [i, f] of B.fires) {
    if (!now.has(i) && !f.off) f.off = time;
    const out = f.off ? (time - f.off) / FADE : 0;
    if (out >= 1) { B.fires.delete(i); continue; }
    const age = time - f.t0, x = i % W, z = (i / W) | 0;
    const h = f.brick ? Math.max(0.1, 0.86 * (1 - Math.max(0, age - 0.28) * 2.4)) * (1 - out) + 0.06 : 0.1; // a brick is a cube of fire that burns down
    const w = f.brick ? 1.02 + 0.04 * Math.sin(age * 40) : 1.002; // squares touch, so a blast is one solid shape
    put(B.fire, n, x, h / 2 + 0.01, z, w, h, w);
    B.fireAttr.setXY(n, age, Math.min(1, 0.55 + age * 9) * (1 - out));
    put(B.halo, n, x, 0.35, z, 2.5 * (1 - out));
    n++;
  }
  B.fire.count = B.halo.count = n;
  B.fire.instanceMatrix.needsUpdate = B.halo.instanceMatrix.needsUpdate = B.fireAttr.needsUpdate = true;
}

function updateItems(snap, time) {
  const seen = new Set();
  for (const [i, type] of snap.items) {
    const k = i + type; seen.add(k);
    let g = B.items.get(k);
    if (!g) {
      g = new T.Group(); const a = new T.Mesh(B.itemBase, B.itemMat[type][0]), b = new T.Mesh(B.itemFace, B.itemMat[type][1]);
      a.castShadow = true; b.position.y = 0.084; g.add(a, b); g.userData.t0 = time; scene.add(g); B.items.set(k, g);
    }
    const age = Math.min(1, (time - g.userData.t0) / 0.3), pop = age < 1 ? 0.1 + 0.9 * age + Math.sin(age * Math.PI) * 0.35 : 1;
    g.position.set(i % W, 0.26 + Math.sin(time * 3.2 + i) * 0.035, ((i / W) | 0) + 0.02); g.rotation.x = 0.3; g.scale.setScalar(pop);
  }
  for (const [k, g] of B.items) if (!seen.has(k)) { scene.remove(g); B.items.delete(k); }
}

function updateBombs(snap, time) {
  const seen = new Set();
  for (const [id, x, z, fuse] of snap.bombs) {
    seen.add(id);
    let b = B.bombs.get(id);
    if (!b) {
      const grp = new T.Group(), tilt = new T.Group(), mat = new T.MeshPhongMaterial({ color: '#23263c', specular: '#8fa4e0', shininess: 45 });
      const ball = new T.Mesh(B.bombG, mat), cap = new T.Mesh(B.capG, B.metal), rope = new T.Mesh(B.ropeG, B.rope), shine = new T.Mesh(B.shineG, B.shineM), dot = new T.Mesh(B.shineG, B.shineM);
      cap.position.y = 0.41; tilt.rotation.set(-0.85, 0, -0.5); // cap and fuse stick out of the outline, up and to the right as the camera sees it
      const spark = new T.Sprite(new T.SpriteMaterial({ map: B.glow, color: '#ffb020', transparent: true, depthWrite: false, blending: T.AdditiveBlending })); spark.position.set(0.21, 0.68, 0);
      for (const [m, a, b2, w, h] of [[shine, -0.46, 0.42, 0.095, 0.06], [dot, -0.68, 0.1, 0.03, 0.03]]) { // painted highlights, on the side facing the camera
        const up = [0, Math.cos(ELEV), -Math.sin(ELEV)], to = [0, Math.sin(ELEV), Math.cos(ELEV)], c = Math.sqrt(1 - a * a - b2 * b2);
        m.position.set(a, up[1] * b2 + to[1] * c, up[2] * b2 + to[2] * c); m.lookAt(m.position.x * 2, m.position.y * 2, m.position.z * 2); m.rotateZ(0.7); m.position.multiplyScalar(0.396); m.scale.set(w, h, 1); m.renderOrder = 1;
      }
      for (const m of [ball, cap, rope]) m.castShadow = true;
      tilt.add(cap, rope, spark);
      grp.add(ball, tilt, shine, dot); scene.add(grp); b = { grp, mat, spark, t0: time }; B.bombs.set(id, b);
    }
    const k = fuse / FUSE, age = time - b.t0, last = Math.max(0, 1 - fuse / 24);
    const beat = Math.sin(time * (k < 0.3 ? 22 : 9)), land = age < 0.22 ? 1 + 0.25 * Math.sin(age / 0.22 * Math.PI * 2) * (1 - age / 0.22) : 1;
    const s = 1.04 + beat * 0.075 + last * 0.16;
    b.grp.position.set(x, 0.39 * s, z + 0.06); b.grp.scale.set(s / land, s * land, s / land);
    b.mat.emissive.set(k < 0.3 && beat > 0 ? '#c81e10' : '#000');
    b.spark.scale.setScalar(0.42 + Math.random() * 0.3);
  }
  for (const [id, b] of B.bombs) if (!seen.has(id)) { scene.remove(b.grp); b.mat.dispose(); b.spark.material.dispose(); B.bombs.delete(id); }
}

function updatePlayers(snap, view) {
  const { meSlot, time } = view, stretch = 1 / Math.cos(ELEV), S = 1; // stretched so the tilted camera sees the picture undistorted
  const spectator = !snap.players.some(q => q.slot === meSlot && q.alive);
  const kind = specialTiles(snap.arenaId).kind, at = p => Math.round(p.y) * W + Math.round(p.x);
  B.players.forEach((m, k) => {
    const p = snap.players.find(q => q.slot === k);
    const hidden = p && p.alive && kind[at(p)] === 'bush' && k !== meSlot && !spectator;
    const show = !!p && !hidden && (p.alive || p.deadT <= 70);
    for (const o of [m.pic, m.caster, m.ring, m.blob]) o.visible = show;
    if (!show) return;
    m.g.clearRect(0, 0, CW, CH);
    paintPlayer(m.g, p, CW / 2, CH - 12, PX, time, k === meSlot);
    m.t.needsUpdate = true;
    const jump = p.jump ? Math.sin(Math.PI * p.jump) * 0.9 : 0, foot = 12 / PX * S;
    // Lean the picture back towards the middle just enough to cancel perspective, so everyone stands straight on screen.
    const px = p.x, py = jump * 0.8 - foot * stretch + 0.02, pz = p.y + 0.26;
    const depth = (cam.position.y - py) * Math.sin(ELEV) + (cam.position.z - pz) * Math.cos(ELEV), lean = -(px - cam.position.x) * Math.sin(ELEV) / depth;
    m.pic.matrix.set(S, lean * S * stretch, 0, px, 0, S * stretch, 0, py, 0, 0, 1, pz, 0, 0, 0, 1); m.pic.matrixWorldNeedsUpdate = true;
    m.caster.position.set(p.x, jump - foot, p.y + 0.12); m.caster.scale.setScalar(S); m.caster.visible = quality > 0;
    m.ring.position.set(p.x, 0.025, p.y + 0.12); m.ring.visible = p.alive;
    m.blob.position.set(p.x, 0.02, p.y + 0.12); m.blob.visible = p.alive && quality === 0;
  });
  for (const b of B.bushes) {
    const mine = snap.players.some(p => p.slot === meSlot && p.alive && at(p) === b.i);
    const peek = spectator && snap.players.some(p => p.alive && at(p) === b.i);
    const op = mine ? 0.5 : peek ? 0.72 : 1;
    if (op === b.op) continue;
    b.op = op;
    for (const o of b.grp.children) o.renderOrder = op < 1 ? 4 : 0;
    for (const m of b.mats) { m.opacity = op; m.depthWrite = op === 1; }
  }
}

function updateSmall(snap, { time, effects }) {
  let n = 0;
  for (let k = B.bits.length - 1; k >= 0; k--) {
    const b = B.bits[k], t = time - b.t0;
    if (t > 0.6 || t < 0) { B.bits.splice(k, 1); continue; }
    if (n >= 240) continue;
    const s = b.s * (1 - Math.max(0, t - 0.35) / 0.25);
    put(B.bit, n, b.x + b.vx * t, Math.max(0.05, b.y + b.vy * t - 9 * t * t), b.z + b.vz * t, s, s * 0.7, s * 1.3, t * 9 + k); B.bit.setColorAt(n, B.col.set(b.c)); n++;
  }
  B.bit.count = n; B.bit.instanceMatrix.needsUpdate = B.bit.instanceColor.needsUpdate = true;
  n = 0;
  for (const f of effects.puffs) {
    if (n >= 120) break;
    const k = f.t / f.life; put(B.puff, n, f.x, 0.5 + k * 0.9, f.y, 0.24 * (1 - k * k)); B.puff.setColorAt(n, B.col.set(f.color)); n++;
  }
  B.puff.count = n; B.puff.instanceMatrix.needsUpdate = B.puff.instanceColor.needsUpdate = true;
  snap.bullets.forEach((u, k) => {
    let m = B.bullets[k];
    if (!m) {
      m = new T.Mesh(new T.CapsuleGeometry(0.09, 0.34, 4, 10), new T.MeshBasicMaterial({ color: '#eaffff' }));
      m.add(new T.Sprite(new T.SpriteMaterial({ map: B.glow, color: '#3fd8ff', transparent: true, depthWrite: false, blending: T.AdditiveBlending }))); scene.add(m); B.bullets[k] = m;
    }
    m.position.set(u[1], 0.45, u[2]); m.rotation.set(u[4] ? Math.PI / 2 : 0, 0, u[3] ? Math.PI / 2 : 0);
  });
  B.bullets.forEach((m, k) => { m.visible = k < snap.bullets.length; });
}

// If the device can't keep up, step down: first a lower resolution, then no shadows. (30 a second is fine: phones do that to save battery.)
function tuneQuality(dt) {
  if (document.hidden || dt > 0.09) return;
  slow = Math.max(0, slow + (dt > 1 / 27 ? dt : -dt * 0.5));
  if (slow > 2.5 && quality > 0) setQuality(quality - 1);
}
function setQuality(q) { quality = q; slow = 0; if (B) B.sun.castShadow = q > 0; }
export const debug3D = { setQuality, get state() { return { ready, failed, quality, dprNow, calls: R?.info.render.calls, tris: R?.info.render.triangles, zoom: B?.zoom }; } };
