// The match drawn as a real 3D board (Three.js): blocks with light and shadows, a tilted camera that follows the action.
// Characters are real 3D figures (people3d.js); their pictures are used instead if one can't be built. If 3D can't start, main.js keeps using the 2D board.
import { W, H, FUSE, SHIELD_WARN } from '../game/constants.js';
import { SLOT_COLORS, CHARACTERS } from './characters.js';
import { paintPlayer, specialTiles } from './draw.js';
import { drawItemIcon, ITEM_COLORS, itemKind } from './icons.js';
import { setThree, glint, rand, lam, color, tex, roundBox, lying, instances, put } from './kit3d.js';
import { makeTheme } from './themes3d.js';
import { makeFx } from './fx3d.js';
import { makePerson, posePerson } from './people3d.js';
import { makePet, posePet, hopOf } from './pet3d.js';

const THREE_URL = 'https://unpkg.com/three@0.170.0/build/three.module.min.js';
const ELEV = 62 * Math.PI / 180;       // camera height angle
const SUN = [-8, 14, 2.5];             // where the light comes from, relative to the board's middle
const PX = 96, CW = 288, CH = 224;     // character picture: pixels per square, size
let T = null, canvas = null, R = null, ready = false, failed = false, scene, cam, B = null;
let quality = 2, slow = 0, dprNow = 0, sizeKey = '';

/** True when this arena can be shown in 3D; gets it ready. Any problem means the 2D board is used instead. */
export function has3D(arenaId) {
  if (!ready || failed) return false;
  if (arenaId !== B.arena) try { useArena(arenaId); } catch (e) { console.warn('3D arena failed, using the 2D board.', e); failed = true; }
  return !failed;
}

/** 3D works here (whatever arena is showing). */
export const is3D = () => ready && !failed;

/** Loads the 3D library and prepares the board. Safe to call early; the 2D board stays in use if 3D is not available. */
export async function init3D(cv) {
  try {
    T = await import(THREE_URL); setThree(T);
    canvas = cv;
    R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); failed = true; });
    build();
    useArena('park');
    R.compile(scene, cam);
    ready = true;
  } catch (e) { console.warn('3D board not available, using the 2D board.', e); failed = true; }
}

const isEdge = i => { const x = i % W, y = (i / W) | 0; return x === 0 || y === 0 || x === W - 1 || y === H - 1; };
const inst = (geo, mat, n, o) => instances(scene, geo, mat, n, o);

const stoneTex = (base, seed) => tex(128, 128, (g) => {
  g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  for (let n = 0; n < 130; n++) {
    g.fillStyle = n % 2 ? 'rgba(255,255,255,.07)' : 'rgba(60,50,80,.05)';
    g.beginPath(); g.arc(rand(n, seed) * 128, rand(n, seed + 1) * 128, 2 + rand(n, seed + 2) * 8, 0, 7); g.fill();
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

// Shield: a thin bubble that glows at its edge.
const BUBBLE_VS = 'varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(normalMatrix * normal); vec4 m = modelViewMatrix * vec4(position, 1.); vP = normalize(-m.xyz); gl_Position = projectionMatrix * m; vec4 q = projectionMatrix * vec4(m.xy, m.z + .5, 1.); gl_Position.z = q.z / q.w * gl_Position.w; }';
const BUBBLE_FS = `uniform float uT; varying vec3 vN; varying vec3 vP;
void main(){ float f = 1. - abs(dot(vN, vP)), s = smoothstep(.93, .99, dot(vN, normalize(vec3(-.5, .65, .6)))); gl_FragColor = vec4(mix(vec3(.36,.85,1.), vec3(1.), max(s, f*f*f)), .10 + .75*f*f + .8*s + .05*sin(uT*5.)); }`;
const arrowTex = hex => tex(64, 64, g => { g.beginPath(); g.moveTo(8, 14); g.lineTo(56, 14); g.lineTo(32, 54); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 9; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = hex; g.fill(); });

/** The 3D figure for a player, made the first time that character is seen. Null when it can't be built. */
function personFor(m, p) {
  const who = p.char + '|' + p.outfit;
  if (m.who === who) return m.person;
  if (m.person) { scene.remove(m.person.root); m.person.root.traverse(o => { if (o.geometry) o.geometry.dispose(); }); for (const q of m.person.mats) q.dispose(); m.person.open.dispose(); m.person.shut.dispose(); }
  m.who = who; m.person = null;
  try { m.person = makePerson(T, CHARACTERS[p.char % CHARACTERS.length].id, p.outfit); scene.add(m.person.root); } catch (e) { console.warn('3D figure failed, using the picture.', e); }
  return m.person;
}

/** The animal a player rides, and the one that has just been hit (it tumbles away). Returns the hop height while riding. */
function ridePet(m, p, lift, time, show) {
  const was = m.pet && !m.lost ? m.pet : null, riding = p && p.alive && p.pet != null;
  if (was && !riding) { m.lost = { t0: time, x: was.root.position.x, z: was.root.position.z, yaw: was.yaw.rotation.y }; }
  if (riding && (m.lost || !m.pet || m.pet.n !== p.pet)) { dropPet(m); m.pet = makePet(T, p.pet); scene.add(m.pet.root); }
  if (!m.pet) return null;
  if (m.lost) {
    const k = (time - m.lost.t0) / 0.75;
    if (k >= 1 || k < 0) { dropPet(m); return null; }
    posePet(m.pet, { yaw: m.lost.yaw, dist: 0, move: 0, time, lost: Math.max(0.001, k) }); m.pet.root.visible = true; return null;
  }
  const a = m.person && m.person.a, dist = a ? a.dist : 0, move = a && !p.slide ? a.move : 0;
  posePet(m.pet, { yaw: a ? a.yaw : 0, dist, move, time, slide: p.slide }); m.pet.root.position.set(p.x, lift, p.y + 0.2); m.pet.root.visible = show;
  return hopOf(dist, move);
}
function dropPet(m) { if (m.pet) { scene.remove(m.pet.root); m.pet.dispose(); } m.pet = m.lost = null; }

// ---------- build once ----------
function build() {
  scene = new T.Scene(); scene.background = new T.Color();
  cam = new T.PerspectiveCamera(17, 1, 4, 220);
  B = {
    v: new T.Vector3(), themes: {}, theme: null, arena: '', grid: '', gridKey: '', tick: -1, fires: new Map(), bits: [], items: new Map(), bombs: new Map(), players: [], falling: new Map(), bullets: [],
    focus: new T.Vector3(7, 0, 6), zoom: 1, fit: null,
  };

  B.hemi = new T.HemisphereLight(); scene.add(B.hemi);
  const sun = new T.DirectionalLight(); sun.position.set(7 + SUN[0], SUN[1], 6 + SUN[2]); sun.target.position.set(7, 0, 6);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.025; sun.shadow.radius = 2.5;
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 11, bottom: -11, near: 2, far: 34 });
  scene.add(sun, sun.target); B.sun = sun;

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
  for (const m of [B.bit, B.puff]) m.setColorAt(0, color('#fff'));

  B.fx = makeFx(T, scene); B.icons = [];
  // power-up tiles
  B.itemBase = roundBox(0.84, 0.16, 0.84, 0.07); B.itemFace = lying(0.8); B.itemMat = {};
  for (const k of Object.keys(ITEM_COLORS)) B.itemMat[k] = [lam({ color: ITEM_COLORS[k] }), new T.MeshBasicMaterial({ map: tex(256, 256, g => drawItemIcon(g, k, 0, 0, 256)), transparent: true })];

  // bomb parts
  B.bombG = new T.SphereGeometry(0.39, 32, 24); B.capG = new T.CylinderGeometry(0.125, 0.145, 0.15, 18);
  B.ropeG = new T.TubeGeometry(new T.QuadraticBezierCurve3(new T.Vector3(0, 0.44, 0), new T.Vector3(0, 0.66, 0), new T.Vector3(0.2, 0.68, 0)), 10, 0.04, 8);
  B.metal = new T.MeshPhongMaterial({ color: '#8d94ad', shininess: 60 }); B.rope = lam({ color: '#f3dcaa' });
  B.shineG = new T.CircleGeometry(1, 20); B.shineM = new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.9, depthWrite: false });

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
    const bubble = new T.Mesh(B.bubbleG ||= new T.SphereGeometry(0.62, 28, 20), new T.ShaderMaterial({ vertexShader: BUBBLE_VS, fragmentShader: BUBBLE_FS, transparent: true, depthWrite: false, uniforms: { uT: B.fireMat.uniforms.uT } })); bubble.renderOrder = 5;
    const arrow = new T.Sprite(new T.SpriteMaterial({ map: arrowTex(SLOT_COLORS[k]), transparent: true, depthTest: false })); arrow.renderOrder = 8; arrow.scale.setScalar(0.34);
    for (const m of [pic, caster, ring, blob, bubble, arrow]) { m.visible = false; scene.add(m); }
    B.players.push({ g: c.getContext('2d'), t, pic, caster, ring, blob, bubble, arrow, person: null, who: '' });
  }
}

/** Shows one arena's look, building it the first time it is needed. */
function useArena(id) {
  if (B.theme) B.theme.group.visible = false;
  const th = B.themes[id] || (B.themes[id] = makeTheme(id, T, B.glow));
  if (!th.group.parent) scene.add(th.group);
  th.group.visible = true; B.theme = th; B.arena = id; B.grid = '';
  const [sky, land, hi, sun, si] = th.light;
  scene.background.set(th.sky); B.hemi.color.set(sky); B.hemi.groundColor.set(land); B.hemi.intensity = hi; B.sun.color.set(sun); B.sun.intensity = si;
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
const CLOSE = 1.65; // how much closer the camera is on phones
/** near: phones. The camera stays close to your own character (meSlot); once you are out it shows the whole board. */
function follow(snap, dt, playing, time, near, meSlot) {
  let zoom = 1, fx = 7, fz = 6;
  const live = snap.players.filter(p => p.alive), lim = (a, m) => Math.max(-m, Math.min(m, a));
  const me = near && snap.tick > 0 && snap.phase !== 'over' && live.find(p => p.slot === meSlot);
  if (me) { // your place on the screen matches your place on the board, so you are never under the thumbs or the player cards
    zoom = CLOSE; fx += (me.x - 7) * (1 - 1 / zoom); fz += (me.y - 6) * (1 - 1 / zoom) - 0.8 * (1 - (me.y - 1) / 10); // a little extra room under the cards
  } else if (!near && playing && live.length) { // move in as far as possible with everyone alive (and the squares around them) in view
    const xs = live.map(p => p.x), ys = live.map(p => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    zoom = Math.max(1, Math.min(1.2, W / (x1 - x0 + 7), H / (y1 - y0 + 7)));
    fx += lim((x0 + x1) / 2 - 7, W / 2 * (1 - 1 / zoom)); fz += lim((y0 + y1) / 2 - 6, H / 2 * (1 - 1 / zoom));
  }
  const champ = snap.phase === 'over' && snap.winner >= 0 && snap.players.find(p => p.slot === snap.winner && p.alive);
  if (champ) { // go in on the winner while they celebrate
    zoom = 2.3; fx = champ.x + (B.side ? 3.2 : 0); fz = champ.y - 0.95 + B.down;
    if (time > (B.party || 0)) { B.party = time + 0.35; B.fx.confetti(champ.x, champ.y, time); }
  }
  const e = 1 - Math.exp(-dt * (champ ? 3 : 1.5));
  B.focus.lerp(B.v.set(fx, 0, fz), me ? 1 - Math.exp(-dt * 4) : e); B.zoom += (zoom - B.zoom) * e;
  place(B.v.copy(B.focus), B.fit.dist / B.zoom);
}

// ---------- every frame ----------
/** view: { snap, meSlot, time, effects, dt, playing }. rect: where the board should sit. Returns { t, ox, oy } for the HUD. */
export function render3D(cw, ch, rect, view) {
  const { snap, time, dt } = view;
  tuneQuality(dt);
  const dpr = Math.min(devicePixelRatio || 1, [1, 1.5, 2][quality]), key = cw + 'x' + ch;
  if (dprNow !== dpr || sizeKey !== key) { R.setPixelRatio(dpr); R.setSize(cw, ch, false); dprNow = dpr; sizeKey = key; }
  if (snap.tick < B.tick) { B.grid = ''; B.fires.clear(); B.bits.length = 0; B.falling.clear(); B.focus.set(7, 0, 6); B.zoom = 1; B.fx.clear(); } // a new round
  if (snap.tick === 0 && B.tick !== 0) { // round starts: begin close to your own character, then pull back
    const me = snap.players.find(p => p.slot === view.meSlot); B.focus.set(me ? me.x : 7, 0, me ? me.y : 6); B.zoom = 2.1; B.party = 0;
  }
  B.down = view.result === 'below' ? 1.1 : view.result ? 0.5 : 0; B.side = view.result === 'side'; B.tick = snap.tick;
  const fit = fit3D(cw, ch, rect);
  if (view.look) place(B.v.set(view.look.x, 0, view.look.z), fit.dist / view.look.zoom); // a fixed picture (How to Play)
  else follow(snap, dt, view.playing, time, view.near, view.meSlot);
  B.fireMat.uniforms.uT.value = time % 1000;
  updateGrid(snap, time); updateFire(snap, time); updateItems(snap, time); updateBombs(snap, time); updatePlayers(snap, view); updateSmall(snap, view); B.fx.update(time, quality);
  if (!view.dry) { R.render(scene, cam); warmed.add(B.arena); }
  return fit;
}

const warmed = new Set(); let warming = false;
/** Gets one arena ready on the graphics card while the player is still in the menus, so a match starts without a pause. */
export async function warm3D(ids, cw, ch, rect, snapFor, idle) {
  const id = ids.find(a => !warmed.has(a));
  if (!ready || failed || warming || !id || !idle()) return;
  warming = true;
  try {
    if (!has3D(id)) return;
    const view = { snap: snapFor(id), meSlot: 0, time: performance.now() / 1000, dt: 0.016, effects: { waves: [], puffs: [], hits: [] }, playing: false, dry: true };
    render3D(cw, ch, rect, view); await R.compileAsync(scene, cam);
    if (idle() && B.arena === id) { view.dry = false; render3D(cw, ch, rect, view); }
  } catch (e) { console.warn('Could not prepare the arena early.', e); } finally { warming = false; }
}

function updateGrid(snap, time) {
  const key = snap.grid + snap.burns.join();
  if (key !== B.gridKey || !B.grid) {
    const burning = new Set(snap.burns);
    if (B.grid) for (let i = 0; i < W * H; i++) {
      if (B.grid[i] === '2' && snap.grid[i] === '0') breakCrate(i, time);
      if (B.grid[i] !== '3' && snap.grid[i] === '3') B.falling.set(i, time);
    }
    const all = [...B.theme.wall, ...B.theme.stone, ...B.theme.crate];
    for (const q of all) q.m.count = 0;
    for (let i = 0; i < W * H; i++) {
      const g = snap.grid[i], parts = g === '1' ? (isEdge(i) ? B.theme.wall : B.theme.stone) : g === '2' && !burning.has(i) ? B.theme.crate : null;
      if (parts) for (const q of parts) if (!q.pick || q.pick(i)) put(q.m, q.m.count++, i % W, q.y, (i / W) | 0);
    }
    for (const q of all) q.m.instanceMatrix.needsUpdate = true;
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
    B.bits.push({ t0: time, x: x + Math.cos(a) * 0.25, y: 0.3, z: z + Math.sin(a) * 0.25, vx: Math.cos(a) * v, vy: 2.5 + rand(n, i + 5) * 2.5, vz: Math.sin(a) * v, s: 0.1 + rand(i + n, 8) * 0.13, c: B.theme.bits[n % 3] });
  }
}

const FADE = 0.2;
function updateFire(snap, time) {
  const burning = new Set(snap.burns), now = new Set([...snap.flames, ...snap.burns]);
  for (const i of now) { const f = B.fires.get(i); if (!f || f.off) { B.fires.set(i, { t0: time, off: 0, brick: burning.has(i) }); B.fx.scorch(i, i % W, (i / W) | 0, time); } }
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

/** Slowly turning sun rays under a waiting rabbit, and stars that twinkle around it: hard to miss, easy on the eyes. */
function petShine(g) {
  const S = B.shine ||= { rays: new T.MeshBasicMaterial({ transparent: true, depthWrite: false, map: tex(256, 256, c => {
    c.translate(128, 128);
    const r = c.createRadialGradient(0, 0, 10, 0, 0, 126); r.addColorStop(0, 'rgba(255,246,190,1)'); r.addColorStop(0.5, 'rgba(255,222,90,.85)'); r.addColorStop(1, 'rgba(255,205,60,0)'); c.fillStyle = r;
    for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 126, a - 0.17, a + 0.17); c.fill(); }
    c.beginPath(); c.arc(0, 0, 62, 0, 7); c.fill();
  }) }), star: glint(), geo: lying(1) };
  const rays = new T.Mesh(S.geo, S.rays); rays.position.set(0, 0.02, -0.14); rays.renderOrder = 1; g.add(rays);
  const stars = [0, 1, 2, 3].map(() => { const s = new T.Sprite(new T.SpriteMaterial({ map: S.star, transparent: true, depthTest: false, depthWrite: false })); s.renderOrder = 7; g.add(s); return s; });
  return { rays, stars };
}
const STAR_AT = [[-0.38, 0.5, 0], [0.4, 0.34, 0.05], [0.26, 0.72, -0.1], [-0.3, 0.16, 0.2]];
function moveShine({ rays, stars }, time, i) {
  rays.rotation.y = time * 0.5; rays.scale.setScalar(1.45 + Math.sin(time * 2.6 + i) * 0.12);
  stars.forEach((s, k) => { const t = (time * 0.75 + k * 0.27 + i * 0.1) % 1, q = Math.max(0, Math.sin(t * Math.PI * 2)); s.position.set(...STAR_AT[k]); s.scale.setScalar(0.001 + 0.34 * q); s.material.rotation = t; });
}

function updateItems(snap, time) {
  const seen = new Set();
  for (const [i, type] of snap.items) {
    const k = i + type; seen.add(k);
    let g = B.items.get(k);
    if (type.startsWith('pet')) { // the animal itself sits there, waiting for someone
      if (!g) { g = new T.Group(); g.userData = { t0: time, pet: makePet(T, +type.slice(3) || 0), shine: petShine(g) }; g.add(g.userData.pet.root); scene.add(g); B.items.set(k, g); }
      const age = Math.min(1, (time - g.userData.t0) / 0.3), j = Math.max(0, Math.sin(time * 5 + i));
      posePet(g.userData.pet, { yaw: 0, dist: j * 0.75, move: j > 0 ? 0.8 : 0, time }); g.userData.pet.head.rotation.x -= 0.22; // looks up at the players
      moveShine(g.userData.shine, time, i);
      g.position.set(i % W, 0, ((i / W) | 0) + 0.2); g.scale.setScalar(1.15 * (0.1 + 0.9 * age)); continue;
    }
    if (!g) {
      g = new T.Group(); const a = new T.Mesh(B.itemBase, B.itemMat[type][0]), b = new T.Mesh(B.itemFace, B.itemMat[type][1]);
      a.castShadow = true; b.position.y = 0.084; g.add(a, b); g.userData.t0 = time; scene.add(g); B.items.set(k, g);
    }
    const age = Math.min(1, (time - g.userData.t0) / 0.3), pop = age < 1 ? 0.1 + 0.9 * age + Math.sin(age * Math.PI) * 0.35 : 1;
    g.position.set(i % W, 0.26 + Math.sin(time * 3.2 + i) * 0.035, ((i / W) | 0) + 0.02); g.rotation.x = 0.3; g.scale.setScalar(pop);
  }
  for (const [k, g] of B.items) if (!seen.has(k)) { scene.remove(g); if (g.userData.pet) { g.userData.pet.dispose(); for (const s of g.userData.shine.stars) s.material.dispose(); } B.items.delete(k); }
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
      grp.add(ball, tilt, shine, dot); scene.add(grp); b = { grp, mat, spark, t0: time }; B.bombs.set(id, b); B.fx.land(x, z, time);
    }
    const k = fuse / FUSE, age = time - b.t0, last = Math.max(0, 1 - fuse / 24);
    const beat = Math.sin(time * (k < 0.3 ? 22 : 9)), land = age < 0.22 ? 1 + 0.25 * Math.sin(age / 0.22 * Math.PI * 2) * (1 - age / 0.22) : 1;
    const s = 1.04 + beat * 0.075 + last * 0.16;
    b.grp.position.set(x, 0.39 * s, z + 0.06); b.grp.scale.set(s / land, s * land, s / land);
    b.mat.emissive.set(k < 0.3 && beat > 0 ? '#c81e10' : '#000');
    b.spark.scale.setScalar(0.42 + Math.random() * 0.3);
  }
  for (const [id, b] of B.bombs) if (!seen.has(id)) {
    const x = Math.round(b.grp.position.x), z = Math.round(b.grp.position.z - 0.06);
    if (snap.flames.includes(z * W + x)) B.fx.blast(x, z, time);
    scene.remove(b.grp); b.mat.dispose(); b.spark.material.dispose(); B.bombs.delete(id);
  }
}

/** The shield blinks for its last seconds, faster at the very end. */
export const shieldShown = p => p.shield && !(p.shieldT > 0 && p.shieldT <= SHIELD_WARN && Math.floor(p.shieldT / (p.shieldT < 90 ? 5 : 10)) % 2);

function updatePlayers(snap, view) {
  const { meSlot, time } = view, stretch = 1 / Math.cos(ELEV), S = 1; // stretched so the tilted camera sees the picture undistorted
  const spectator = !snap.players.some(q => q.slot === meSlot && q.alive);
  const kind = specialTiles(snap.arenaId).kind, at = p => Math.round(p.y) * W + Math.round(p.x);
  B.players.forEach((m, k) => {
    const p = snap.players.find(q => q.slot === k);
    const hidden = p && p.alive && kind[at(p)] === 'bush' && k !== meSlot && !spectator;
    const show = !!p && !hidden && (p.alive || p.deadT <= 70);
    for (const o of [m.pic, m.caster, m.ring, m.blob, m.bubble, m.arrow]) o.visible = false;
    const f = p && personFor(m, p); if (f) f.root.visible = false;
    const lift = p && p.jump ? Math.sin(Math.PI * p.jump) * 0.9 : 0, hop = f ? ridePet(m, p, lift, time, show) : null;
    if (!show) return;
    if (f) {
      posePerson(f, p, time, snap.phase === 'over' && snap.winner === k, hop);
      f.root.position.set(p.x, lift, p.y + 0.2);
      m.ring.position.set(p.x, 0.025, p.y + 0.16); m.ring.visible = p.alive; m.blob.position.set(p.x, 0.02, p.y + 0.16); m.blob.visible = p.alive && quality === 0;
      m.bubble.visible = p.alive && shieldShown(p); m.bubble.position.set(p.x, lift + 0.5, p.y - 0.08);
      m.arrow.visible = p.alive && k === meSlot; m.arrow.position.set(p.x, lift + (hop == null ? 1.32 : 1.46) + Math.sin(time * 6) * 0.04, p.y - 0.55);
      if (p.slide && p.alive && time - (m.dust || 0) > 0.045) { // ice chips fly up behind someone sliding
        m.dust = time; const [sx, sz] = p.slide;
        for (const q of [-1, 1]) B.bits.push({ x: p.x - sx * 0.22 + sz * q * 0.16, y: 0.08, z: p.y + 0.16 - sz * 0.22 + sx * q * 0.16, vx: -sx * 0.7 + sz * q * (0.6 + Math.random()), vy: 1.1 + Math.random() * 1.1, vz: -sz * 0.7 + sx * q * (0.6 + Math.random()), s: 0.05 + Math.random() * 0.05, c: Math.random() < 0.5 ? '#ffffff' : '#a9e6ff', t0: time });
      } else if (p.moving && p.alive && !p.jump && (p.speed >= 2 || hop != null) && time - (m.dust || 0) > 0.13) { m.dust = time; B.fx.step(p.x, p.y + 0.2, time); }
      return;
    }
    m.pic.visible = m.caster.visible = m.ring.visible = m.blob.visible = true;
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
  B.theme.update({ snap, time, meSlot, spectator, effects: view.effects });
}

function updateSmall(snap, { time, effects }) {
  let n = 0;
  for (let k = B.bits.length - 1; k >= 0; k--) {
    const b = B.bits[k], t = time - b.t0;
    if (t > 0.6 || t < 0) { B.bits.splice(k, 1); continue; }
    if (n >= 240) continue;
    const s = b.s * (1 - Math.max(0, t - 0.35) / 0.25);
    put(B.bit, n, b.x + b.vx * t, Math.max(0.05, b.y + b.vy * t - 9 * t * t), b.z + b.vz * t, s, s * 0.7, s * 1.3, t * 9 + k); B.bit.setColorAt(n, color(b.c)); n++;
  }
  B.bit.count = n; B.bit.instanceMatrix.needsUpdate = B.bit.instanceColor.needsUpdate = true;
  n = 0;
  for (const h of effects.hits) { // one-time moments reported by the game
    if (h.seen) continue; h.seen = true;
    if (h.k === 'die') B.fx.knock(h.x, h.y, time, h.me);
    else if (h.k === 'shield') B.fx.shield(h.x, h.y, time);
    else if (h.k === 'petdie') B.fx.knock(h.x, h.y, time);
    else {
      B.fx.pickup(h.x, h.y, ITEM_COLORS[itemKind(h.item)] || '#ffe27a', time);
      const m = new T.Sprite(new T.SpriteMaterial({ map: B.itemMat[itemKind(h.item)][1].map, transparent: true, depthTest: false })); m.renderOrder = 8; scene.add(m); B.icons.push({ m, x: h.x, z: h.y, t0: time });
    }
  }
  B.icons = B.icons.filter(q => { // the power-up's picture floats up from whoever took it
    const k = (time - q.t0) / 0.85; if (k >= 1 || k < 0) { scene.remove(q.m); q.m.material.dispose(); return false; }
    q.m.position.set(q.x, 1.35 + 0.75 * (1 - (1 - k) * (1 - k)), q.z); q.m.scale.setScalar(0.62 * Math.min(1, k * 7)); q.m.material.opacity = Math.min(1, (1 - k) * 2.5); return true;
  });
  for (const f of effects.puffs) {
    if (n >= 120) break; if (f.only2D) continue;
    const k = f.t / f.life; put(B.puff, n, f.x, 0.5 + k * 0.9, f.y, 0.24 * (1 - k * k)); B.puff.setColorAt(n, color(f.color)); n++;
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
export const debug3D = { setQuality, get state() { return { cam: cam && cam.position.toArray(), ready, failed, quality, dprNow, warmed: [...warmed], mem: R && { ...R.info.memory }, calls: R?.info.render.calls, tris: R?.info.render.triangles, zoom: B?.zoom }; } };
