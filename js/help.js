// How to Play: a small live demo of every arena's trick, every power-up with its real odds, and the basics.
import { ARENAS } from './game/arenas.js';
import { W, H, FLOOR, BRICK, TPS, ITEM_CHANCE, ITEM_WEIGHTS, GUN_SHOTS, MAX_SPEED_LVL, WAVE_EVERY, WAVE_WARN, VENT_CYCLE, VENT_WARN, ROUND_T, SHIELD_T, SHIELD_WARN } from './game/constants.js';
import { createRound, step, snapshot } from './game/sim.js';
import { has3D, render3D } from './render/board3d.js';
import { drawItemIcon } from './render/icons.js';

const secs = t => t / TPS;

// What each arena does, and a short scripted scene that shows it on the real board.
// at: where players 0 and 1 start. look: what the camera shows. play(t, s): what both press at tick t. len: ticks before it starts over.
const SCENES = {
  park: {
    text: ['Step into a tall bush and the other players can’t see you.', 'You still see yourself. Bombs can still hit you in there!'],
    at: [[5, 7], [1, 5]], look: [3.6, 6, 2.1], len: 330,
    play: (t, s) => { const p = s.players[1]; return [null, t < 20 ? null : p.y < 6.99 && p.x > 2.99 ? (t > 120 ? [0, 1] : null) : p.y > 6.5 ? (t > 225 ? [-1, 0] : null) : [1, 0]]; },
  },
  beach: {
    text: [`Every ${secs(WAVE_EVERY)} seconds a wave floods the 2 lines next to one wall.`, `The arrows and the ${secs(WAVE_WARN)}-second countdown show where. Get out of those lines, or it knocks you out!`],
    at: [[1, 5], [1, 7]], look: [3.6, 6, 2.1], len: 350,
    setup: s => { s.wave.next = 30; s.rs = 0; s.wave.force = 'left'; },
    play: t => [t > 130 && t < 190 ? [1, 0] : null, null],
  },
  candy: {
    text: ['Jelly pads throw you 2 squares ahead, right over bricks and bombs.', 'Nothing can hurt you in the air. If the landing square is taken, you don’t jump.'],
    at: [[3, 5], [11, 7]], look: [7, 6, 1.75], len: 200, bricks: [[6, 5], [8, 7]],
    play: t => [t > 25 && t < 135 ? [1, 0] : null, t > 60 && t < 170 ? [-1, 0] : null],
  },
  snow: {
    text: ['Once you walk onto ice you can’t stop: you slide until the ice ends or something blocks you, even if you let go.', 'Look where the ice leads before you step on it.'],
    at: [[3, 5], [13, 3]], look: [6.6, 6, 1.9], len: 350,
    play: t => [t > 25 && t < 62 ? [1, 0] : t > 185 && t < 205 ? [-1, 0] : null, null],
  },
  toy: {
    text: ['The moving tracks carry you along, even when you stand still.', 'They carry bombs too! Just walk sideways to step off.'],
    at: [[3, 5], [9, 5]], look: [7, 4.2, 1.8], len: 380,
    setup: s => { s.bombs.push({ id: 900, x: 5, y: 3, owner: 1, fuse: 900, range: 2, vx: 0, vy: 0, conv: false }); },
    play: (t, s) => { const p = s.players[0]; return [t > 20 && t < 100 && p.y > 3 ? [0, -1] : t > 310 ? [0, 1] : null, null]; },
  },
  lava: {
    text: [`Each vent erupts every ${secs(VENT_CYCLE)} seconds and burns its own square and the 4 squares around it.`, `A red “!” and striped tiles warn you ${secs(VENT_WARN)} seconds before. Move away!`],
    at: [[7, 7], [7, 5]], look: [7, 6.5, 1.9], len: 320,
    play: t => [t > 100 && t < 128 ? [0, 1] : t >= 128 && t < 150 ? [1, 0] : null, null],
  },
};

const ITEMS = {
  bomb: ['Extra bomb', 'You can have 1 more bomb on the board at the same time.'],
  fire: ['Bigger fire', 'Your explosions reach 1 square further in every direction.'],
  speed: ['Speed', `You run faster. Works up to ${MAX_SPEED_LVL} times.`],
  kick: ['Kick', 'Walk into a bomb to send it sliding away.'],
  shield: ['Shield', `Saves you from 1 hit. It fades after ${secs(SHIELD_T)} seconds and blinks for the last ${secs(SHIELD_WARN)}.`],
  gun: ['Blaster', `Your bomb button fires ${GUN_SHOTS} straight shots, then goes back to bombs. Shots break bricks and set off bombs.`],
  pet: ['Rabbit', 'Ride it! Super fast, kicks bombs, and takes 1 hit for you. There are 5, each with its own style.'],
};
const TOTAL = ITEM_WEIGHTS.reduce((a, [, w]) => a + w, 0);
const odds = k => Math.round(TOTAL / (ITEM_WEIGHTS.find(([n]) => n === k)[1] * ITEM_CHANCE));
const perThree = Math.round(1 / ITEM_CHANCE);
const clock = t => `${Math.floor(secs(t) / 60)}:${String(secs(t) % 60).padStart(2, '0')}`;

const BASICS = [
  ['🎮', 'Move', 'Phone: press an arrow, or slide your thumb from one to another. You can move and resize them under Controller on the first screen. Computer: W A S D or the arrow keys, both work.'],
  ['💣', 'Drop a bomb', 'Phone: the big round button. Computer: Space or Enter. It blows up after 2.5 seconds, in a cross shape.'],
  ['📦', 'Break bricks', `About 1 of every ${perThree} bricks hides a power-up. Fire burns power-ups lying on the floor, so be careful!`],
  ['🏆', 'Win', 'Be the last one standing to win the round. The first to win 2 rounds (or 3 in “Best of 5”) wins the match. If all the real players are out, a bot wins the round right away.'],
  ['⏱️', 'Time', `A round lasts ${clock(ROUND_T)}, then the DEATHMATCH starts: the walls close in, and nothing protects you from them.`],
];

/** One demo round, exported so it can be tested without a screen. */
export function startScene(id, me = { char: 0, outfit: 0 }) {
  const sc = SCENES[id], other = (me.char + 4) % 8;
  // A third player far away keeps the round going when somebody is knocked out.
  const s = createRound({ arenaId: id, seed: 11, players: [me, { char: other, outfit: 0 }, { char: (me.char + 2) % 8, outfit: 0 }].map((p, slot) => ({ slot, name: '', ...p })) });
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (s.grid[i] === BRICK && Math.abs(x - sc.look[0]) < 4.6 && Math.abs(y - sc.look[1]) < 3) s.grid[i] = FLOOR; }
  for (const [x, y] of sc.bricks || []) s.grid[y * W + x] = BRICK;
  [...sc.at, [13, 11]].forEach(([x, y], k) => { const p = s.players[k]; p.x = x; p.y = y; p.lastTile = y * W + x; });
  if (sc.setup) sc.setup(s);
  return s;
}
export function stepScene(id, s) {
  const [a, b] = SCENES[id].play(s.tick, s), as = d => ({ dx: d ? d[0] : 0, dy: d ? d[1] : 0, act: false });
  step(s, { 0: as(a), 1: as(b) });
  if (s.wave.force && s.wave.warn) s.wave.side = s.wave.force;
  return s.tick >= SCENES[id].len;
}

export function createHelp({ root, canvas3D, profile, click }) {
  const $ = q => root.querySelector(q);
  let arena = ARENAS[0].id, open = false, raf = 0, s = null, last = 0, acc = 0, effects = null;
  const cv = $('.demo canvas'), ctx = cv.getContext('2d');

  function restart() { s = startScene(arena, { char: profile.char, outfit: profile.outfit }); effects = { waves: [], puffs: [], hits: [] }; }
  function pick(id) {
    arena = id; const a = ARENAS.find(q => q.id === id);
    for (const b of $('.help-arenas').children) b.classList.toggle('on', b.dataset.id === id);
    $('.demo-text').innerHTML = `<b>${a.name}</b>` + SCENES[id].text.map(t => `<p>${t}</p>`).join('');
    $('.demo').style.backgroundImage = `url(assets/art/${id}/bg.jpg)`; // seen when the device can't show 3D
    restart();
  }
  function tab(name) {
    for (const b of $('.help-tabs').children) b.classList.toggle('on', b.dataset.tab === name);
    for (const p of root.querySelectorAll('.help-page')) p.classList.toggle('hidden', p.dataset.page !== name);
  }

  function frame(now) {
    if (!open) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!cv.offsetWidth) return; // another tab is showing
    for (acc += dt * TPS; acc >= 1; acc--) {
      const end = stepScene(arena, s);
      for (const e of s.events) {
        if (e.k === 'wave') effects.waves.push({ side: e.side, t: 0 });
        if (e.k === 'die') { const p = s.players.find(q => q.slot === e.slot); effects.hits.push({ k: 'die', x: p.x, y: p.y, t: 0, me: e.slot === 0 }); }
      }
      if (end) restart();
    }
    for (const l of [effects.waves, effects.hits]) for (const f of l) f.t += dt;
    effects.waves = effects.waves.filter(f => f.t < 0.8); effects.hits = effects.hits.filter(f => f.t < 0.5);
    const w = cv.offsetWidth, h = cv.offsetHeight, snap = snapshot(s);
    cv.hidden = false;
    if (!has3D(arena)) { ctx.clearRect(0, 0, cv.width, cv.height); return; }
    const [x, z, zoom] = SCENES[arena].look;
    render3D(w, h, { x: 0, y: 0, w, h }, { snap, meSlot: 0, time: now / 1000, dt, effects, playing: false, look: { x, z, zoom: zoom * 1.12 } });
    if (cv.width !== canvas3D.width || cv.height !== canvas3D.height) { cv.width = canvas3D.width; cv.height = canvas3D.height; }
    ctx.drawImage(canvas3D, 0, 0);
  }

  // build the page
  for (const a of ARENAS) {
    const b = document.createElement('button'); b.className = 'opt card'; b.dataset.id = a.id; b.style.backgroundImage = `url(assets/art/${a.id}/bg.jpg)`; b.innerHTML = `<span>${a.name}</span>`;
    b.onclick = () => { click(); pick(a.id); }; $('.help-arenas').append(b);
  }
  $('.odds').innerHTML = `About <b>1 of every ${perThree} bricks</b> hides a power-up.`;
  for (const [k, [name, text]] of Object.entries(ITEMS)) {
    const d = document.createElement('div'); d.className = 'help-item'; d.innerHTML = `<canvas width="128" height="128"></canvas><div><b>${name}</b> <small>1 in ${odds(k)} bricks</small><p>${text}</p></div>`;
    drawItemIcon(d.firstChild.getContext('2d'), k, 0, 0, 128); $('.help-items').append(d);
  }
  $('.help-basics').innerHTML = BASICS.map(([i, t, x]) => `<div class="help-item"><span class="ic">${i}</span><div><b>${t}</b><p>${x}</p></div></div>`).join('');
  for (const b of $('.help-tabs').children) b.onclick = () => { click(); tab(b.dataset.tab); };
  tab('arenas');

  return {
    open(id) { pick(id || arena); open = true; last = performance.now(); acc = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); },
    close() { open = false; cancelAnimationFrame(raf); },
  };
}
