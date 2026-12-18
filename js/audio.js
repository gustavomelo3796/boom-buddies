// Tiny synthesized sound effects (no audio files).
let ac = null, master = null, musicBus = null;
let muted = localStorage.getItem('bb-mute') === '1';
export function unlockAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ac.destination);
    musicBus = ac.createGain(); musicBus.gain.value = 0.22; musicBus.connect(master);
    if (wanted) startMusic(wanted);
  } catch { ac = null; }
}
export const isMuted = () => muted;
export function setMuted(m) {
  muted = m; localStorage.setItem('bb-mute', m ? '1' : '0');
  if (master) master.gain.setTargetAtTime(m ? 0 : 0.5, ac.currentTime, 0.05);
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
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buf;
  const f = ac.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); if (type === 'lowpass') f.frequency.exponentialRampToValueAtTime(80, t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f); f.connect(g); g.connect(out || master); src.start(t);
}

let lastBoom = 0;
export function sfx(kind) {
  if (!ac) return;
  switch (kind) {
    case 'place': tone(180, 0.1, 'sine', 0.4, 110); tone(520, 0.05, 'triangle', 0.12, 380); break;
    case 'boom': if (ac.currentTime - lastBoom > 0.05) {
      lastBoom = ac.currentTime;
      tone(120, 0.45, 'sine', 0.7, 32); // deep thump
      noise(0.9, 0.75, 1800); // roar
      noise(0.35, 0.35, 4000, 0.04, null, null, 'highpass'); // crackle
    } break;
    case 'pickup': [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.1, 'square', 0.09, null, i * 0.05)); tone(1568, 0.25, 'triangle', 0.1, null, 0.2); break;
    case 'die': tone(700, 0.18, 'square', 0.14, 500); tone(500, 0.6, 'triangle', 0.18, 70, 0.16); noise(0.3, 0.2, 900, 0.1); break;
    case 'shot': tone(1800, 0.12, 'square', 0.13, 260); noise(0.1, 0.35, 5000, 0, null, null, 'highpass'); tone(140, 0.08, 'sine', 0.3, 60); break;
    case 'shield': tone(900, 0.3, 'sine', 0.25, 1800); break;
    case 'kick': tone(300, 0.07, 'square', 0.15, 500); break;
    case 'crack': noise(0.15, 0.4, 2500); break;
    case 'thud': noise(0.2, 0.5, 300); break;
    case 'bounce': tone(300, 0.2, 'sine', 0.3, 900); break;
    case 'wave': noise(1.1, 0.55, 1400); noise(0.6, 0.25, 5000, 0.15, null, null, 'highpass'); tone(110, 0.5, 'sine', 0.3, 50); break;
    case 'wavewarn': [0, 0.5, 1, 1.5, 2, 2.4].forEach((d, i) => tone(i > 3 ? 880 : 660, 0.12, 'square', 0.1, null, d)); noise(2.8, 0.12, 900); break;
    case 'vent': noise(0.4, 0.5, 900); break;
    case 'overtime': [440, 440, 660].forEach((f, i) => tone(f, 0.15, 'square', 0.15, null, i * 0.18)); break;
    case 'count': tone(660, 0.12, 'square', 0.15); break;
    case 'go': tone(990, 0.3, 'square', 0.18); break;
    case 'win': [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'square', 0.14, null, i * 0.12)); break;
    case 'click': tone(800, 0.04, 'square', 0.08); break;
  }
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

/** 'menu', 'game', 'fast' (overtime) or null to stop. */
export function music(m) {
  wanted = m;
  if (!m) { clearInterval(timer); timer = 0; mode = null; return; }
  startMusic(m);
}
