// Tiny synthesized sound effects (no audio files).
let ac = null, master = null;
let muted = false;
export function unlockAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination);
  } catch { ac = null; }
}
export function setMuted(m) { muted = m; }

function tone(freq, dur, type = 'square', vol = 0.2, slideTo = null, delay = 0) {
  if (!ac || muted) return;
  const t = ac.currentTime + delay;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.4, freq = 800, delay = 0) {
  if (!ac || muted) return;
  const t = ac.currentTime + delay;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buf;
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(80, t + dur);
  const g = ac.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master); src.start(t);
}

let lastBoom = 0;
export function sfx(kind) {
  if (!ac) return;
  switch (kind) {
    case 'place': tone(220, 0.08, 'triangle', 0.25, 160); break;
    case 'boom': if (ac.currentTime - lastBoom > 0.05) { lastBoom = ac.currentTime; noise(0.55, 0.7, 1400); tone(90, 0.3, 'sine', 0.4, 40); } break;
    case 'pickup': [523, 659, 784].forEach((f, i) => tone(f, 0.09, 'square', 0.12, null, i * 0.06)); break;
    case 'die': tone(600, 0.5, 'sawtooth', 0.15, 90); break;
    case 'shot': tone(1400, 0.15, 'square', 0.12, 300); break;
    case 'shield': tone(900, 0.3, 'sine', 0.25, 1800); break;
    case 'kick': tone(300, 0.07, 'square', 0.15, 500); break;
    case 'crack': noise(0.15, 0.4, 2500); break;
    case 'thud': noise(0.2, 0.5, 300); break;
    case 'bounce': tone(300, 0.2, 'sine', 0.3, 900); break;
    case 'wave': noise(0.9, 0.35, 600); break;
    case 'vent': noise(0.4, 0.5, 900); break;
    case 'overtime': [440, 440, 660].forEach((f, i) => tone(f, 0.15, 'square', 0.15, null, i * 0.18)); break;
    case 'count': tone(660, 0.12, 'square', 0.15); break;
    case 'go': tone(990, 0.3, 'square', 0.18); break;
    case 'win': [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'square', 0.14, null, i * 0.12)); break;
    case 'click': tone(800, 0.04, 'square', 0.08); break;
  }
}
