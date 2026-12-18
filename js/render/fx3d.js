// Impact effects for the 3D board: flash, shock ring, sparks, smoke, scorch marks, sparkles and a light screen shake.
// Every particle is one soft quad; all of them are drawn in two calls (standing ones facing the camera, flat ones on the floor).
const MAX = 520, FLAT_MAX = 260;

const VS = flat => `attribute vec4 aPos; attribute vec4 aCol; attribute vec3 aExt; varying vec2 vP; varying vec4 vC; varying float vK;
void main(){ vP = position.xy * 2.; vC = aCol; vK = aExt.z; float c = cos(aExt.x), s = sin(aExt.x); vec2 q = position.xy * vec2(aExt.y, 1.); q = vec2(c*q.x - s*q.y, s*q.x + c*q.y) * aPos.w;
${flat ? 'gl_Position = projectionMatrix * viewMatrix * vec4(aPos.x + q.x, aPos.y, aPos.z - q.y, 1.);' : 'vec4 m = viewMatrix * vec4(aPos.xyz, 1.); m.xy += q; gl_Position = projectionMatrix * m;'} }`;
// Kinds: 0 soft round, 1 scorch with a ragged edge, 2 ring, 3 four-pointed sparkle. Colours are premultiplied: alpha 0 means it only adds light.
const FS = `varying vec2 vP; varying vec4 vC; varying float vK;
void main(){ float r = length(vP), a;
  if (vK < .5) { a = clamp(1. - r, 0., 1.); a *= a * (3. - 2.*a); }
  else if (vK < 1.5) { float t = atan(vP.y, vP.x), e = .78 + .10*sin(t*5. + vC.r*90.) + .07*sin(t*11.) + .05*sin(t*17. + 1.); a = smoothstep(e, e*.35, r); }
  else if (vK < 2.5) { a = smoothstep(.16, 0., abs(r - .82)); }
  else if (vK > 3.5) { a = step(abs(vP.x), .55) * step(abs(vP.y), .9); }
  else { float s = abs(vP.x) * abs(vP.y); a = clamp(1. - r, 0., 1.) * smoothstep(.07, 0., s); }
  if (a < .004) discard; gl_FragColor = vC * a; }`;

export function makeFx(T, scene) {
  const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const layer = (flat, max, order) => {
    const g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1);
    g.index = q.index; g.setAttribute('position', q.attributes.position);
    const at = (n, s) => { const a = new T.InstancedBufferAttribute(new Float32Array(max * s), s); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    const L = { pos: at('aPos', 4), col: at('aCol', 4), ext: at('aExt', 3), n: 0, max, g };
    const mat = new T.ShaderMaterial({ vertexShader: VS(flat), fragmentShader: FS, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, side: T.DoubleSide });
    const m = new T.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = order; scene.add(m);
    return L;
  };
  const up = layer(false, MAX, 6), flat = layer(true, FLAT_MAX, 0);
  const c = new T.Color(), hex = {};
  const rgb = h => hex[h] || (hex[h] = (c.set(h).convertLinearToSRGB(), [c.r, c.g, c.b]));
  // alpha: how strong; solid: 1 covers what is behind, 0 only adds light
  const draw = (L, x, y, z, size, h, alpha, solid, kind = 0, rot = 0, stretch = 1) => {
    if (L.n >= L.max || alpha <= 0.003) return;
    const [r, g, b] = rgb(h), n = L.n++;
    L.pos.setXYZW(n, x, y, z, size); L.col.setXYZW(n, r * alpha, g * alpha, b * alpha, alpha * solid); L.ext.setXYZ(n, rot, stretch, kind);
  };
  let parts = [], shakes = [], thin = 1; const marks = new Map();
  const R = (a, b) => a + Math.random() * (b - a);
  const add = o => { if (parts.length < 900) parts.push(o); };
  // p: { t0, life, delay, x,y,z, vx,vy,vz, g (gravity), s0,s1 (size), h (colour), h2, a (alpha), solid, kind, streak }

  return {
    clear() { parts = []; shakes = []; marks.clear(); },
    /** A bomb went off here. near: 0..1, how close to the player on this device. */
    blast(x, z, time, near) {
      add({ t0: time, life: 0.16, x, y: 0.6, z, s0: 3.2, s1: 4.6, h: '#fff6d0', a: 0.95 });
      add({ t0: time, life: 0.3, x, y: 0.5, z, s0: 2.4, s1: 3.4, h: '#ff9a2a', a: 0.6 });
      add({ t0: time, life: 0.34, x, y: 0.05, z, s0: 0.6, s1: 4.4, h: '#ffe9b0', a: 0.85, kind: 2, floor: true });
      for (let k = 0; k < 20 * thin; k++) {
        const a = R(0, 6.28), v = R(2.5, 6.5);
        add({ t0: time, life: R(0.3, 0.62), x, y: 0.4, z, vx: Math.cos(a) * v, vy: R(2, 6.5), vz: Math.sin(a) * v, g: 13, s0: R(0.12, 0.2), s1: 0.04, h: k % 3 ? '#ffc840' : '#fff3c0', h2: '#ff5a14', a: 1, streak: true });
      }
      for (let k = 0; k < 8 * thin; k++) {
        const a = R(0, 6.28), d = R(0.1, 0.7);
        add({ t0: time + R(0.12, 0.34), life: R(0.7, 1.2), x: x + Math.cos(a) * d, y: 0.3, z: z + Math.sin(a) * d, vx: Math.cos(a) * 0.35, vy: R(0.7, 1.3), vz: Math.sin(a) * 0.35, s0: 0.5, s1: R(1.1, 1.6), h: '#4a4450', h2: '#b9b3bd', a: 0.42, solid: 1 });
      }
      if (!calm) shakes.push({ t0: time, amp: 0.045 + 0.075 * near });
    },
    /** Fire covered this square: leave a dark mark that slowly fades. */
    scorch(i, x, z, time) { marks.set(i, { x, z, t0: time, s: R(0.95, 1.2), r: R(0, 6.28) }); },
    /** Someone picked up a power-up of this colour. */
    pickup(x, z, h, time) {
      add({ t0: time, life: 0.4, x, y: 0.06, z, s0: 0.5, s1: 2.3, h, a: 0.95, kind: 2, floor: true });
      add({ t0: time, life: 0.3, x, y: 0.6, z, s0: 1.8, s1: 0.9, h, a: 0.7 });
      for (let k = 0; k < 14 * thin; k++) {
        const a = k / 14 * 6.28, v = R(0.8, 1.7);
        add({ t0: time + R(0, 0.12), life: R(0.45, 0.8), x: x + Math.cos(a) * 0.25, y: R(0.2, 0.7), z: z + Math.sin(a) * 0.25, vx: Math.cos(a) * v, vy: R(1, 2.6), vz: Math.sin(a) * v, g: 2.5, s0: R(0.34, 0.55), s1: 0.05, h: k % 2 ? '#ffffff' : h, a: 1, kind: 3 });
      }
    },
    /** A shield broke. */
    shield(x, z, time) {
      add({ t0: time, life: 0.35, x, y: 0.6, z, s0: 1, s1: 2.6, h: '#8ff0ff', a: 0.9, kind: 2 });
      for (let k = 0; k < 12 * thin; k++) { const a = R(0, 6.28), v = R(1.5, 3.5); add({ t0: time, life: R(0.3, 0.6), x, y: 0.7, z, vx: Math.cos(a) * v, vy: R(0.5, 3), vz: Math.sin(a) * v, g: 8, s0: 0.3, s1: 0.05, h: '#c9f8ff', a: 1, kind: 3 }); }
    },
    /** Someone was knocked out. */
    knock(x, z, time, me) {
      add({ t0: time, life: 0.14, x, y: 0.7, z, s0: 2.6, s1: 3, h: '#ffffff', a: 0.9 });
      add({ t0: time, life: 0.4, x, y: 0.7, z, s0: 0.6, s1: 3, h: '#ffffff', a: 0.9, kind: 2 });
      for (let k = 0; k < 10 * thin; k++) { const a = k / 10 * 6.28; add({ t0: time, life: R(0.4, 0.7), x, y: 0.8, z, vx: Math.cos(a) * 2.4, vy: R(1, 3), vz: Math.sin(a) * 2.4, g: 7, s0: 0.5, s1: 0.1, h: k % 2 ? '#ffe25a' : '#ffffff', a: 1, kind: 3 }); }
      if (!calm) shakes.push({ t0: time, amp: me ? 0.15 : 0.06 });
    },
    /** A bomb was put down: a small ring of dust. */
    land(x, z, time) {
      for (let k = 0; k < 6 * thin; k++) { const a = k / 6 * 6.28 + 0.4; add({ t0: time, life: 0.34, x: x + Math.cos(a) * 0.32, y: 0.1, z: z + Math.sin(a) * 0.32, vx: Math.cos(a) * 0.9, vy: 0.25, vz: Math.sin(a) * 0.9, s0: 0.2, s1: 0.46, h: '#e9e2d4', a: 0.5, solid: 1 }); }
    },
    /** Paper confetti over a winner. */
    confetti(x, z, time) {
      const C = ['#ff4d6d', '#ffd23f', '#3ccf6a', '#3d9bff', '#b36bff', '#ffffff'];
      for (let k = 0; k < 22 * thin; k++) add({ t0: time + R(0, 0.35), life: R(1.3, 2), x: x + R(-1.8, 1.8), y: R(2.2, 3), z: z + R(-1.2, 0.8), vx: R(-0.4, 0.4), vy: -R(0.9, 1.7), vz: 0, s0: 0.11, s1: 0.11, h: C[k % 6], a: 1, solid: 1, kind: 4, turn: R(-9, 9) });
    },
    /** Dust behind fast feet. */
    step(x, z, time) { add({ t0: time, life: 0.35, x: x + R(-0.08, 0.08), y: 0.08, z, vy: 0.4, s0: 0.16, s1: 0.4, h: '#f3eee2', a: 0.45, solid: 1 }); },
    /** How far the camera is knocked about right now: [sideways, up]. */
    shake(time) {
      let x = 0, y = 0;
      shakes = shakes.filter(s => time - s.t0 < 0.36);
      for (const s of shakes) { const t = Math.max(0, time - s.t0), k = s.amp * Math.pow(1 - t / 0.36, 2); x += Math.sin(t * 95 + s.t0 * 7) * k; y += Math.cos(t * 78 + s.t0 * 5) * k; }
      const m = Math.min(1, 0.17 / Math.max(1e-6, Math.hypot(x, y))); return [x * m, y * m];
    },
    update(time, quality) {
      thin = quality ? 1 : 0.5; up.n = flat.n = 0;
      for (const [i, m] of marks) {
        const k = (time - m.t0) / 9; if (k >= 1 || k < 0) { marks.delete(i); continue; }
        draw(flat, m.x, 0.012, m.z, m.s * 1.15, '#1d1512', 0.5 * Math.min(1, (1 - k) * 2), 1, 1, m.r);
      }
      parts = parts.filter(p => time - p.t0 < p.life);
      for (const p of parts) {
        const t = time - p.t0; if (t < 0) continue;
        const k = t / p.life, e = 1 - (1 - k) * (1 - k), drag = p.solid ? (1 - Math.exp(-2 * t)) / 2 : t;
        const x = p.x + (p.vx || 0) * drag, z = p.z + (p.vz || 0) * drag; let y = p.y + (p.vy || 0) * t - (p.g || 0) * t * t / 2; if (y < 0.06 && p.g) y = 0.06;
        const a = p.a * (p.solid ? Math.min(1, k * 6) * (1 - k) : 1 - k * k);
        const size = p.s0 + (p.s1 - p.s0) * e, h = p.h2 && k > 0.45 ? p.h2 : p.h;
        if (p.streak) { const vy = p.vy - p.g * t, sx = p.vx, sy = vy * 0.47 - p.vz * 0.88; draw(up, x, y, z, size, h, a, 0, 0, Math.atan2(sy, sx), 3.2); }
        else draw(p.floor ? flat : up, x, y, z, size, h, a, p.solid || 0, p.kind || 0, p.kind === 3 ? t * 5 : (p.turn || 0) * t);
      }
      for (const L of [up, flat]) { L.g.instanceCount = L.n; L.pos.needsUpdate = L.col.needsUpdate = L.ext.needsUpdate = true; }
    },
  };
}
