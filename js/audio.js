// Tiny synthesized sound effects (no audio files).
let ac = null, master = null, musicBus = null, musicDuck = null, room = null, hiss = null;
const VOLUME = 0.42;
let muted = localStorage.getItem('bb-mute') === '1';
export function unlockAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    buildMixer(muted ? 0 : VOLUME);
    if (wanted) startMusic(wanted);
  } catch { ac = null; }
}
// Everything goes: sound -> master volume -> limiter (so many blasts at once never crackle) -> speakers.
function buildMixer(volume) {
  const limit = ac.createDynamicsCompressor();
  limit.threshold.value = -9; limit.ratio.value = 8; limit.attack.value = 0.002; limit.release.value = 0.18;
  limit.connect(ac.destination);
  master = ac.createGain(); master.gain.value = volume; master.connect(limit);
  musicDuck = ac.createGain(); musicDuck.connect(master);
  musicBus = ac.createGain(); musicBus.gain.value = 0.22; musicBus.connect(musicDuck);
  // two seconds of noise shared by every hiss, crack and roar
  hiss = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const h = hiss.getChannelData(0); for (let i = 0; i < h.length; i++) h[i] = Math.random() * 2 - 1;
  // a short outdoor echo that gives blasts some size
  const len = Math.floor(ac.sampleRate * 0.7), ir = ac.createBuffer(2, len, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.5); }
  room = ac.createConvolver(); room.buffer = ir;
  const wet = ac.createGain(); wet.gain.value = 0.3; room.connect(wet); wet.connect(master);
}

/** Turn the music down for a moment so an important sound stands out, then bring it back. */
function duck(level, hold, back = 0.25) {
  const g = musicDuck.gain, t = ac.currentTime;
  if (t < duckEnd && level >= duckLevel) return; // already lower than that
  g.cancelScheduledValues(t); g.setTargetAtTime(level, t, 0.015); g.setTargetAtTime(1, t + hold, back);
  duckEnd = t + hold; duckLevel = level;
}
let duckEnd = 0, duckLevel = 1;

export const isMuted = () => muted;
export function setMuted(m) {
  muted = m; localStorage.setItem('bb-mute', m ? '1' : '0');
  if (master) master.gain.setTargetAtTime(m ? 0 : VOLUME, ac.currentTime, 0.05);
}
// Pause everything while the app is in the background.
document.addEventListener('visibilitychange', () => { if (!ac) return; document.hidden ? ac.suspend() : ac.resume(); });

function tone(freq, dur, type = 'square', vol = 0.2, slideTo = null, delay = 0, at = null, out = null) {
  if (!ac) return;
  const t = at ?? ac.currentTime + delay;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(out || master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.4, freq = 800, delay = 0, at = null, out = null, type = 'lowpass') {
  if (!ac) return;
  const t = at ?? ac.currentTime + delay;
  const src = ac.createBufferSource(); src.buffer = hiss;
  const f = ac.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); if (type === 'lowpass') f.frequency.exponentialRampToValueAtTime(80, t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f); f.connect(g); g.connect(out || master); src.start(t, Math.random() * Math.max(0, 1.95 - dur), dur + 0.02);
}

const rnd = (a, b) => a + Math.random() * (b - a);

// A small real-sounding blast: sharp crack, roar that darkens, chest thump, then bits of debris landing.
function boom(n) {
  const k = rnd(0.88, 1.14), v = Math.min(1.25, 0.9 + n * 0.1), t = ac.currentTime;
  const bus = ac.createGain(); bus.gain.value = v; bus.connect(master); bus.connect(room);
  noise(0.035, 0.95, 2200, 0, t, bus, 'highpass');            // crack
  const src = ac.createBufferSource(), f = ac.createBiquadFilter(), d = ac.createWaveShaper(), g = ac.createGain();
  src.buffer = hiss; f.type = 'lowpass'; f.Q.value = 0.8;
  f.frequency.setValueAtTime(5200 * k, t); f.frequency.exponentialRampToValueAtTime(900 * k, t + 0.12); f.frequency.exponentialRampToValueAtTime(140, t + 0.75);
  d.curve = GRIT;                                               // pushes the roar hard, like a real blast on a small speaker
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.75, t + 0.008); g.gain.exponentialRampToValueAtTime(0.22, t + 0.2); g.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
  src.connect(f); f.connect(d); d.connect(g); g.connect(bus); src.start(t, rnd(0, 1), 0.9);
  tone(150 * k, 0.4, 'sine', 0.95, 38, 0, t, bus);              // thump
  tone(290 * k, 0.13, 'triangle', 0.4, 70, 0, t, bus);          // the part of the thump a phone can play
  for (let i = 0; i < 7; i++) noise(rnd(0.02, 0.05), rnd(0.05, 0.16), rnd(900, 3200), 0, t + rnd(0.22, 0.75), bus, 'bandpass'); // debris
}
const GRIT = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 3.2));

// A soft bell: one note with two quieter overtones.
function bell(note, dur, vol, at) {
  const f = N(note);
  tone(f, dur, 'sine', vol, null, 0, at); tone(f * 2, dur * 0.6, 'sine', vol * 0.35, null, 0, at); tone(f * 3.01, dur * 0.3, 'sine', vol * 0.16, null, 0, at);
}

// Falling "waaah" with a wobble in it.
function wail(from, to, dur, vol, at) {
  const o = ac.createOscillator(), lfo = ac.createOscillator(), depth = ac.createGain(), f = ac.createBiquadFilter(), g = ac.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + dur);
  lfo.frequency.value = 11; depth.gain.value = from * 0.06; lfo.connect(depth); depth.connect(o.frequency);
  f.type = 'lowpass'; f.frequency.setValueAtTime(2600, at); f.frequency.exponentialRampToValueAtTime(500, at + dur);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.02); g.gain.setValueAtTime(vol, at + dur * 0.5); g.gain.exponentialRampToValueAtTime(0.001, at + dur);
  o.connect(f); f.connect(g); g.connect(master); o.start(at); lfo.start(at); o.stop(at + dur + 0.02); lfo.stop(at + dur + 0.02);
}

const GAP = { boom: 0.05, crack: 0.06, thud: 0.05, vent: 0.1, place: 0.03 }; // the same sound twice at once is just noise
let last = {};
/** Play a sound. mine: it happened to the player on this device (others' pickups and knock-outs are quieter). n: how many blasts. */
export function sfx(kind, { mine = true, n = 1 } = {}) {
  if (!ac) return;
  const t = ac.currentTime;
  if (last[kind] != null && t - last[kind] < (GAP[kind] || 0)) return;
  last[kind] = t;
  switch (kind) {
    case 'place': { // heavy iron ball set down, then the fuse catches
      const k = rnd(0.94, 1.06);
      tone(230 * k, 0.13, 'sine', 0.6, 82); tone(430 * k, 0.05, 'triangle', 0.28, 190);
      noise(0.025, 0.4, 1700, 0, null, null, 'bandpass'); tone(1320 * k, 0.07, 'sine', 0.05);
      noise(0.3, 0.1, 5200, 0.07, null, null, 'highpass');
    } break;
    case 'boom': duck(0.35, 0.22); boom(n); break;
    case 'pickup': { // bright rising bells with a sparkle on top
      const v = mine ? 0.3 : 0.08;
      if (mine) duck(0.5, 0.25);
      [76, 81, 88].forEach((m, i) => bell(m, i === 2 ? 0.45 : 0.16, v, t + i * 0.065));
      if (mine) for (let i = 0; i < 5; i++) tone(rnd(3200, 5200), 0.06, 'sine', 0.035, null, 0.16 + i * 0.045);
    } break;
    case 'die': { // starts just after the blast so it is never buried by it
      const at = t + 0.14, v = mine ? 0.34 : 0.17;
      duck(mine ? 0.12 : 0.35, mine ? 1.1 : 0.5, mine ? 0.5 : 0.3);
      tone(520, 0.07, 'square', v * 0.5, 900, 0, at);
      wail(760, 170, mine ? 0.7 : 0.45, v, at + 0.06);
      if (mine) { tone(120, 0.16, 'sine', 0.6, 55, 0, at + 0.78); noise(0.1, 0.3, 700, 0, at + 0.78); } // hits the floor
    } break;
    case 'shot': tone(1800, 0.12, 'square', 0.13, 260); noise(0.1, 0.35, 5000, 0, null, null, 'highpass'); tone(140, 0.08, 'sine', 0.3, 60); break;
    case 'shield': duck(0.5, 0.25); tone(900, 0.3, 'sine', 0.25, 1800); bell(93, 0.4, 0.12, t + 0.04); break;
    case 'slide': noise(0.45, mine ? 0.3 : 0.1, 5200, 0, null, null, 'highpass'); tone(1500, 0.4, 'sine', mine ? 0.07 : 0.02, 700); break; // skates on ice
    case 'kick': tone(300, 0.07, 'square', 0.15, 500); break;
    case 'crack': for (let i = 0; i < 4; i++) noise(0.045, 0.3, rnd(700, 2600), i * rnd(0.018, 0.035), null, null, 'bandpass'); break; // splintering
    case 'thud': noise(0.2, 0.5, 300); break;
    case 'bounce': tone(300, 0.2, 'sine', 0.3, 900); break;
    case 'wave': duck(0.35, 0.6); noise(1.1, 0.55, 1400); noise(0.6, 0.25, 5000, 0.15, null, null, 'highpass'); tone(110, 0.5, 'sine', 0.3, 50); break;
    case 'wavewarn': [0, 1, 2, 3, 3.33, 3.66].forEach((d, i) => tone(i > 2 ? 880 : 660, 0.12, 'square', 0.1, null, d)); noise(1.9, 0.12, 900); break;
    case 'vent': noise(0.55, 0.28, 1500); tone(95, 0.35, 'sine', 0.25, 190); for (let i = 0; i < 3; i++) tone(rnd(160, 260), 0.07, 'sine', 0.14, rnd(380, 520), 0.15 + i * 0.1); break; // gush and blobs
    case 'petdie': duck(0.5, 0.35); tone(900, 0.1, 'square', 0.14, 1400); tone(1300, 0.35, 'triangle', 0.22, 300, 0.1); noise(0.12, 0.2, 1800, 0.02); break;
    case 'shieldend': tone(1100, 0.35, 'sine', mine ? 0.18 : 0.06, 420); break;
    case 'hurry': [0, 0.16, 0.32].forEach(d => tone(740, 0.1, 'square', 0.13, null, d)); break;
    case 'closing': [440, 440, 660].forEach((f, i) => tone(f, 0.15, 'square', 0.15, null, i * 0.18)); break;
    case 'count': tone(660, 0.12, 'square', 0.15); break;
    case 'go': tone(990, 0.3, 'square', 0.18); break;
    case 'win': [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'square', 0.14, null, i * 0.12)); break;
    case 'click': tone(800, 0.04, 'square', 0.08); break;
  }
}

/** For checking: renders a sound without playing it (it starts at 0.5 s). Returns an AudioBuffer. */
export async function renderSound(play, secs = 1.5) {
  const off = new OfflineAudioContext(1, Math.ceil(44100 * (secs + 0.5)), 44100);
  let nodes = null;
  const inside = fn => { // borrow the mixer variables just while fn runs
    const keep = [ac, master, musicBus, musicDuck, room, hiss, last, duckEnd, duckLevel];
    ac = off; last = {}; duckEnd = 0; duckLevel = 1;
    if (nodes) [master, musicBus, musicDuck, room, hiss] = nodes;
    try { fn(); nodes = [master, musicBus, musicDuck, room, hiss]; } finally { [ac, master, musicBus, musicDuck, room, hiss, last, duckEnd, duckLevel] = keep; }
  };
  inside(() => buildMixer(VOLUME));
  off.suspend(0.5).then(() => { try { inside(play); } finally { off.resume(); } });
  return off.startRendering();
}

// ---------- music: an original bouncy chiptune loop (64 sixteenth-steps) ----------
const N = n => 440 * Math.pow(2, (n - 69) / 12);
const _ = null;
// lead melody (MIDI notes), 4 bars of 16 steps
const LEAD = [
  72, _, 76, 79, _, 76, 72, _, 74, _, 77, 81, _, 77, 74, _,
  76, _, 79, 84, _, 79, 76, _, 74, _, 71, 67, _, 69, 71, _,
  72, _, 76, 79, _, 81, 79, _, 77, _, 76, 74, _, 76, 77, _,
  79, _, _, 76, _, _, 72, _, 74, _, _, 71, _, _, 72, _,
];
// second section for variety
const LEAD_B = [
  81, _, 79, _, 77, _, 76, _, 77, _, 76, _, 74, _, 72, _,
  74, _, 76, 77, _, 76, 74, _, 71, _, 72, 74, _, 72, 71, _,
  69, _, 72, 76, _, 72, 69, _, 77, _, 76, 74, _, 72, 74, _,
  76, _, 74, _, 71, _, 67, _, 69, _, 71, _, 72, _, _, _,
];
const ROOTS = [48, 50, 48, 43, 48, 53, 43, 48];          // C Dm C G C F G C (half bars)
const ROOTS_B = [53, 48, 50, 43, 45, 53, 43, 48];        // F C Dm G Am F G C
const MODES = { menu: { bpm: 112, drums: false, wave: 'triangle' }, game: { bpm: 138, drums: true, wave: 'square' }, fast: { bpm: 168, drums: true, wave: 'square' } };
let wanted = null, timer = 0, stepN = 0, nextT = 0, mode = null;

function playStep(k, t) {
  const sec = Math.floor(k / 64) % 2, i = k % 64, m = MODES[mode];
  const lead = (sec ? LEAD_B : LEAD)[i], root = (sec ? ROOTS_B : ROOTS)[i >> 3];
  const sp = 60 / m.bpm / 4;
  if (lead) { tone(N(lead), sp * 1.7, m.wave, 0.16, null, 0, t, musicBus); tone(N(lead + 12), sp * 0.9, 'triangle', 0.04, null, 0, t, musicBus); }
  if (i % 2 === 0) tone(N(root + (i % 4 === 2 ? 12 : 0)), sp * 1.6, 'triangle', 0.32, null, 0, t, musicBus); // bouncing bass
  if (i % 16 === 8 && !lead) tone(N(root + 19), sp * 2, 'triangle', 0.08, null, 0, t, musicBus);
  if (!m.drums) return;
  if (i % 8 === 0) tone(150, 0.12, 'sine', 0.55, 45, 0, t, musicBus); // kick
  if (i % 8 === 4) noise(0.12, 0.3, 3000, 0, t, musicBus); // snare
  if (i % 2 === 1) noise(0.03, 0.12, 7000, 0, t, musicBus, 'highpass'); // hi-hat
}

function startMusic(m) {
  if (!ac) return;
  if (mode === m && timer) return;
  mode = m; clearInterval(timer);
  stepN = 0; nextT = ac.currentTime + 0.08;
  timer = setInterval(() => {
    if (ac.state !== 'running') return;
    const sp = 60 / MODES[mode].bpm / 4;
    if (nextT < ac.currentTime - 0.5) nextT = ac.currentTime + 0.05; // after a pause, don't burst
    while (nextT < ac.currentTime + 0.15) { playStep(stepN++, nextT); nextT += sp; }
  }, 40);
}

/** 'menu', 'game', 'fast' (deathmatch) or null to stop. */
export function music(m) {
  wanted = m;
  if (!m) { clearInterval(timer); timer = 0; mode = null; return; }
  startMusic(m);
}
