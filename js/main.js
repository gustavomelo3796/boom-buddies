// Boom Buddies: screens, rooms, match flow.
import * as C from './game/constants.js';
import { ARENAS, getArena } from './game/arenas.js';
import { createRound, step, snapshot } from './game/sim.js';
import { botInput, LEVELS } from './game/bot.js';
import { CHARACTERS, SLOT_COLORS, drawCharacter, drawPortrait, pictureOutfits } from './render/characters.js';
import { drawWorld, drawHud, drawHudPhone, drawItem } from './render/draw.js';
import { init3D, warm3D, has3D, is3D, groundColor, render3D, fit3D, debug3D } from './render/board3d.js';
import { createInput, isTouch } from './input.js';
import { viewSize, insets, edgeColor, applyRotation, setupFullscreen, setupIosTip, setupTurnTip } from './phone.js';
import { setupKeyboard } from './keyboard.js';
import { createGuestView } from './predict.js';
import { unlockAudio, sfx, music, isMuted, setMuted } from './audio.js';
import { createHelp } from './help.js';
import { loadControls, toPixels, placeControls, createControlsEditor } from './controls.js';
import { hostRoom, joinRoom } from './net.js';
import { VERSION, setupUpdates } from './update.js';

const $ = id => document.getElementById(id);
const TPS = C.TPS;

// ---------- saved profile ----------
const profile = JSON.parse(localStorage.getItem('bb-profile') || 'null') || {
  name: '', char: Math.floor(Math.random() * 8), outfit: 0,
};
const saveProfile = () => localStorage.setItem('bb-profile', JSON.stringify(profile));

// ---------- screens ----------
function show(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('active', s.id === id);
  if (current !== id) {
    const el = $(id); el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter');
    if (id === 'game' || current === 'game') { const w = $('wipe'); w.classList.remove('go'); void w.offsetWidth; w.classList.add('go'); }
  }
  if (id !== 'help') help?.close();
  current = id;
  $('muteBtn').classList.toggle('in-game', id === 'game' || id === 'controls');
  input.setEnabled(id === 'game');
  updateRotate();
}
let current = 'home', help = null;
let toastTimer = 0;
function toast(msg, ms = 2500) {
  const t = $('toast'); t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), ms);
}
function canvasFit(c, w, h) {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
  const ctx = c.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

// ---------- state ----------
let role = null;        // 'host' | 'guest'
let net = null;         // host or guest connection
let offline = false;
let mySlot = 0;
let lobby = null;       // { code, seats: [seat|null x4], settings, inMatch }
const peerSlot = new Map(); // host: peer id -> slot
let match = null;       // host only
let view = null;        // what gets drawn: { snap, cd, stars, rtw, banner }
const remoteIn = {};    // host: slot -> { dx, dy, ax, ay, p, lastP, q: number of this input, n: ticks used }
const effects = { waves: [], puffs: [], hits: [] };
let guestView = null;   // guest: instant own movement, even movement for everyone else

const LEVEL_NAMES = { normal: 'Normal', hard: 'Hard', extreme: 'Extreme' };
const defaultSettings = () => ({ bots: true, level: LEVELS[profile.level] ? profile.level : 'normal', rounds: 3, arena: 'random' });

// ---------- HOME ----------
$('nameInput').value = profile.name;
$('nameInput').addEventListener('input', e => { profile.name = e.target.value.trim().slice(0, 12); saveProfile(); });
const askName = () => {
  if (!profile.name) { profile.name = ['Ace', 'Buddy', 'Champ', 'Star', 'Zip', 'Boomer'][Math.floor(Math.random() * 6)]; $('nameInput').value = profile.name; saveProfile(); }
};
$('createBtn').onclick = async () => {
  unlockAudio(); askName();
  $('homeMsg').textContent = 'Creating room…';
  try {
    role = 'host'; offline = false;
    net = await hostRoom({ onJoin: hostOnJoin, onData: hostOnData, onLeave: hostOnLeave });
    startLobbyAsHost(net.code);
    $('homeMsg').textContent = '';
  } catch (e) { role = null; $('homeMsg').textContent = e.message; }
};
$('soloBtn').onclick = () => {
  unlockAudio(); askName();
  role = 'host'; offline = true; net = null;
  startLobbyAsHost('SOLO');
};
$('joinShowBtn').onclick = () => { $('joinBox').classList.toggle('hidden'); $('codeInput').focus(); };
$('codeInput').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); });
$('codeInput').addEventListener('keydown', e => { if (e.key === 'Enter') $('joinBtn').click(); });
$('joinBtn').onclick = async () => {
  unlockAudio(); askName();
  const code = $('codeInput').value.trim().toUpperCase();
  if (code.length !== 4) { $('homeMsg').textContent = 'The room code has 4 letters.'; return; }
  $('homeMsg').textContent = 'Joining…';
  try {
    role = 'guest';
    net = await joinRoom(code, { onData: guestOnData, onClose: () => leaveToHome('The host closed the room.') });
    net.send({ t: 'hello', name: profile.name, char: profile.char, outfit: profile.outfit });
    $('homeMsg').textContent = 'Waiting for the room…';
  } catch (e) { role = null; net = null; $('homeMsg').textContent = e.message; }
};

function leaveToHome(msg) {
  if (net) { try { net.close(); } catch { /* ignore */ } }
  net = null; role = null; match = null; view = null; lobby = null; peerSlot.clear();
  $('resultBox').classList.add('hidden');
  show('home');
  if (msg) { $('homeMsg').textContent = msg; toast(msg); }
  history.replaceState(null, '', location.pathname);
}

// ---------- LOBBY (host side) ----------
function startLobbyAsHost(code) {
  lobby = { code, seats: [null, null, null, null], settings: defaultSettings(), inMatch: false };
  lobby.seats[0] = { slot: 0, name: profile.name, char: profile.char, outfit: profile.outfit, ready: true, host: true };
  mySlot = 0;
  renderLobby(); show('lobby');
}

function hostOnJoin(id) {
  const free = lobby.seats.findIndex(s => !s);
  if (lobby.inMatch || free < 0) { net.send(id, { t: 'deny', msg: lobby.inMatch ? 'A match is already being played in this room.' : 'This room is full.' }); net.kick(id); return; }
  peerSlot.set(id, free);
  lobby.seats[free] = { slot: free, name: 'Player', char: free, outfit: 0, ready: false };
  net.send(id, { t: 'welcome', slot: free });
  broadcastLobby();
}
function hostOnLeave(id) {
  const slot = peerSlot.get(id);
  peerSlot.delete(id);
  if (slot === undefined) return;
  const nm = lobby.seats[slot] ? lobby.seats[slot].name : 'A player';
  if (!lobby.inMatch) lobby.seats[slot] = null;
  else {
    lobby.seats[slot] = null; remoteIn[slot] = { dx: 0, dy: 0, p: 0, lastP: 0 };
    const left = match && match.state && match.state.players.find(p => p.slot === slot); if (left) left.gone = true;
  }
  toast(`${nm} left`);
  broadcastLobby();
}
function hostOnData(id, msg) {
  const slot = peerSlot.get(id);
  if (slot === undefined || !msg) return;
  const seat = lobby.seats[slot];
  switch (msg.t) {
    case 'hello':
    case 'pick':
      if (!seat) return;
      if (typeof msg.name === 'string') seat.name = msg.name.slice(0, 12) || 'Player';
      if (Number.isInteger(msg.char)) seat.char = Math.abs(msg.char) % 8;
      if (Number.isInteger(msg.outfit)) seat.outfit = Math.abs(msg.outfit) % 8;
      if (typeof msg.ready === 'boolean') seat.ready = msg.ready;
      broadcastLobby();
      break;
    case 'in': {
      const r = remoteIn[slot] || (remoteIn[slot] = { dx: 0, dy: 0, p: 0, lastP: msg.p | 0 });
      r.dx = Math.sign(msg.dx | 0); r.dy = Math.sign(msg.dy | 0); r.ax = Math.sign(msg.ax | 0); r.ay = Math.sign(msg.ay | 0); r.p = msg.p | 0;
      if (msg.q !== r.q) { r.q = msg.q; r.n = 0; }
      break;
    }
  }
}
function publicLobby() { return { code: lobby.code, seats: lobby.seats, settings: lobby.settings, inMatch: lobby.inMatch }; }
function broadcastLobby() {
  if (net && role === 'host') net.broadcast({ t: 'lobby', lobby: publicLobby() });
  renderLobby();
}

// ---------- LOBBY (guest side) ----------
function guestOnData(msg) {
  switch (msg.t) {
    case 'deny': leaveToHome(msg.msg); break;
    case 'welcome': mySlot = msg.slot; break;
    case 'lobby':
      lobby = msg.lobby;
      if (current === 'home') { show('lobby'); $('homeMsg').textContent = ''; }
      renderLobby();
      break;
    case 'start':
      view = { snap: null, cd: 0, stars: {}, rtw: msg.rtw, banner: null };
      guestView = createGuestView(mySlot);
      $('resultBox').classList.add('hidden');
      enterGame();
      break;
    case 'snap':
      if (!view) return;
      view.snap = msg.s; view.cd = msg.cd; guestView ||= createGuestView(mySlot); guestView.add(msg.s, msg.ack && msg.ack[mySlot], performance.now()); view.stars = msg.stars; view.rtw = msg.rtw; view.banner = msg.banner;
      if (msg.ev) handleEvents(msg.ev, msg.s);
      if (current !== 'game' && current !== 'chars') enterGame();
      break;
    case 'result': showResult(msg); break;
    case 'tolobby':
      view = null; $('resultBox').classList.add('hidden');
      if (lobby) { lobby.inMatch = false; const me = lobby.seats[mySlot]; if (me) me.ready = false; }
      show('lobby'); renderLobby();
      break;
  }
}

// ---------- LOBBY UI ----------
function renderLobby() {
  if (!lobby) return;
  const isHost = role === 'host';
  $('roomCode').textContent = lobby.code;
  $('shareBtn').classList.toggle('hidden', offline);
  // seats
  const seatsEl = $('seats'); seatsEl.innerHTML = '';
  for (let k = 0; k < 4; k++) {
    const s = lobby.seats[k];
    const d = document.createElement('div');
    d.className = 'seat' + (s ? ' filled' : '');
    d.style.borderColor = s ? SLOT_COLORS[k] : '';
    const tag = `<span class="tag" style="color:${SLOT_COLORS[k]}">P${k + 1}</span>`;
    if (s) {
      d.innerHTML = `${tag}<canvas width="80" height="90"></canvas><div class="nm">${esc(s.name)}${k === mySlot ? ' (you)' : ''}</div>
        <div class="st ${s.ready || s.host ? 'ok' : ''}">${s.host ? '★ Host' : s.ready ? '✔ Ready' : '… choosing'}</div>`;
      const cv = d.querySelector('canvas');
      const ctx = canvasFit(cv, 80, 90);
      drawCharacter(ctx, s.char, s.outfit, 40, 86, 62, 'down', 1);
    } else {
      d.innerHTML = lobby.settings.bots
        ? `${tag}<img class="bot-img" src="assets/art/ui/bot.png" alt="" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'bot-emoji',textContent:'🤖'}))"><div class="st">${LEVEL_NAMES[lobby.settings.level] || ''} bot</div>`
        : `${tag}<div class="bot-emoji">➕</div><div class="st">Empty seat</div>`;
    }
    seatsEl.appendChild(d);
  }
  // settings
  const opt = (el, items, cur, onPick) => {
    el.innerHTML = '';
    for (const [val, label, img] of items) {
      const b = document.createElement('button');
      b.className = 'opt' + (img ? ' card' : '') + (val === cur ? ' on' : ''); b.disabled = !isHost;
      if (img) { b.style.backgroundImage = `url(${img})`; b.innerHTML = `<span>${esc(label)}</span>`; }
      else b.textContent = label;
      b.onclick = () => { sfx('click'); onPick(val); broadcastLobby(); };
      el.appendChild(b);
    }
  };
  const st = lobby.settings;
  opt($('optBots'), [['', 'None'], ['normal', 'Normal'], ['hard', 'Hard'], ['extreme', 'Extreme']], st.bots ? st.level : '', v => { st.bots = !!v; if (v) { st.level = profile.level = v; saveProfile(); } });
  opt($('optRounds'), [[3, 'Best of 3'], [5, 'Best of 5']], st.rounds, v => { st.rounds = v; });
  opt($('optArena'), [['random', 'Random', 'assets/art/ui/bg.jpg'], ...ARENAS.map(a => [a.id, a.name, `assets/art/${a.id}/bg.jpg`])], st.arena, v => { st.arena = v; });
  $('arenaHint').textContent = st.arena === 'random' ? 'A different arena every round!' : `${getArena(st.arena).name}: ${getArena(st.arena).mechanic}`;
  // buttons
  const me = lobby.seats[mySlot];
  $('readyBtn').classList.toggle('hidden', isHost);
  $('startBtn').classList.toggle('hidden', !isHost);
  if (me) $('readyBtn').textContent = me.ready ? 'Not ready' : 'Ready';
  if (isHost) {
    const humans = lobby.seats.filter(Boolean);
    const total = st.bots ? 4 : humans.length;
    const allReady = humans.every(s => s.ready || s.host);
    $('startBtn').disabled = !(allReady && total >= 2);
    $('lobbyMsg').textContent = total < 2 ? 'Turn on bots or wait for someone to join.' : !allReady ? 'Waiting for everyone to be ready…' : offline ? `Practice mode: you vs 3 ${LEVEL_NAMES[st.level]} bots.` : 'Share the code with your family!';
  } else {
    $('lobbyMsg').textContent = me && me.ready ? 'Waiting for the host to start…' : 'Pick your character, then press Ready.';
  }
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

$('leaveBtn').onclick = () => leaveToHome();
$('shareBtn').onclick = async () => {
  const url = `${location.origin}${location.pathname}?room=${lobby.code}`;
  const text = `Join my Boom Buddies room! Code: ${lobby.code}`;
  try {
    if (navigator.share) await navigator.share({ title: 'Boom Buddies', text, url });
    else { await navigator.clipboard.writeText(url); toast('Link copied!'); }
  } catch { try { await navigator.clipboard.writeText(url); toast('Link copied!'); } catch { toast(url, 6000); } }
};
$('readyBtn').onclick = () => {
  sfx('click');
  const me = lobby.seats[mySlot]; if (!me) return;
  me.ready = !me.ready;
  net.send({ t: 'pick', ready: me.ready });
  renderLobby();
};
$('charBtn').onclick = () => { sfx('click'); openChars(); };
$('startBtn').onclick = () => { unlockAudio(); startMatch(); };

// Pictures load in the background: refresh the menu that is showing once they arrive.
let artTimer = 0;
addEventListener('bb-art', () => {
  clearTimeout(artTimer);
  artTimer = setTimeout(() => { if (current === 'chars') openChars(); else if (current === 'lobby') renderLobby(); }, 150);
});

// ---------- HOW TO PLAY ----------
const openHelp = () => {
  sfx('click');
  help ||= createHelp({ root: $('help'), canvas3D: $('view3d'), profile, click: () => sfx('click') });
  show('help');
  const a = lobby && lobby.settings.arena;
  help.open(a && a !== 'random' ? a : null);
};
$('helpBtn').onclick = $('lobbyHelpBtn').onclick = openHelp;
$('helpDone').onclick = () => { sfx('click'); show(lobby ? 'lobby' : 'home'); if (lobby) renderLobby(); };

// ---------- CONTROLLER SETTINGS ----------
let controls = null;
$('controlsBtn').classList.toggle('hidden', !isTouch());
const hasKeys = !isTouch() || matchMedia('(pointer: fine)').matches; // computers, also those with a touch screen
document.querySelector('.keys-home').classList.toggle('hidden', !hasKeys);
$('controlsBtn').onclick = () => {
  sfx('click'); show('controls');
  controls ||= createControlsEditor({ root: $('controls'), layout: controlLayout, click: () => sfx('click'), done: () => { show('home'); sizeControls(); } });
  controls.open();
};

// ---------- CHARACTER SELECT ----------
let previewRaf = 0;
function openChars() {
  show('chars');
  const row = $('charRow'); row.innerHTML = '';
  CHARACTERS.forEach((ch, ci) => {
    const b = document.createElement('button');
    b.className = 'char-btn' + (ci === profile.char ? ' on' : '');
    b.innerHTML = '<canvas></canvas>';
    b.title = `${ch.name} the ${ch.role}`;
    const ctx = canvasFit(b.firstChild, 70, 70);
    ctx.fillStyle = ch.color; ctx.globalAlpha = 0.35; ctx.fillRect(0, 0, 70, 70); ctx.globalAlpha = 1;
    drawPortrait(ctx, ci, 0, 35, 4, 62);
    b.onclick = () => { sfx('click'); profile.char = ci; profile.outfit = pictureOutfits(ci)[0] || 0; saveProfile(); openChars(); };
    row.appendChild(b);
  });
  const ch = CHARACTERS[profile.char];
  $('charName').textContent = ch.name; $('charRole').textContent = ch.role;
  const grid = $('outfitGrid'); grid.innerHTML = '';
  const ready = pictureOutfits(profile.char);
  if (ready.length && !ready.includes(profile.outfit)) { profile.outfit = ready[0]; saveProfile(); }
  ch.outfits.forEach((o, oi) => {
    const b = document.createElement('button');
    if (ready.length && !ready.includes(oi)) { // not drawn yet
      b.className = 'outfit soon'; b.disabled = true;
      b.innerHTML = `<div class="soon-box">?</div><div>Coming soon</div>`;
      grid.appendChild(b); return;
    }
    b.className = 'outfit' + (oi === profile.outfit ? ' on' : '');
    b.innerHTML = `<canvas></canvas><div>${o[0]}</div>`;
    const ctx = canvasFit(b.firstChild, 78, 84);
    drawCharacter(ctx, profile.char, oi, 39, 80, 56, 'down', 1);
    b.onclick = () => { sfx('click'); profile.outfit = oi; saveProfile(); for (const x of grid.children) x.classList.remove('on'); b.classList.add('on'); $('outfitName').textContent = `“${o[0]}”`; };
    grid.appendChild(b);
  });
  $('outfitName').textContent = `“${ch.outfits[profile.outfit][0]}”`;
  cancelAnimationFrame(previewRaf);
  const pv = $('preview');
  const pctx = canvasFit(pv, 260, 300);
  const t0 = performance.now();
  const dirs = ['down', 'right', 'up', 'left'];
  const loop = () => {
    const t = (performance.now() - t0) / 1000;
    pctx.clearRect(0, 0, 260, 300);
    pctx.fillStyle = 'rgba(255,255,255,.18)'; pctx.beginPath(); pctx.ellipse(130, 282, 80, 16, 0, 0, Math.PI * 2); pctx.fill();
    const d = 'down';
    drawCharacter(pctx, profile.char, profile.outfit, 130, 284, 158, d, t, {});
    if (current === 'chars') previewRaf = requestAnimationFrame(loop);
  };
  loop();
}
$('charDone').onclick = () => {
  sfx('click');
  if (lobby) {
    const me = lobby.seats[mySlot];
    if (me) { me.char = profile.char; me.outfit = profile.outfit; me.name = profile.name || me.name; }
    if (role === 'guest' && net) net.send({ t: 'pick', char: profile.char, outfit: profile.outfit, name: profile.name });
    if (role === 'host') broadcastLobby();
    show(lobby.inMatch && view ? 'game' : 'lobby');
    renderLobby();
  } else show('home');
};

// ---------- MATCH (host) ----------
const BOT_NAMES = ['Bot Bella', 'Bot Bo', 'Bot Pip', 'Bot Max'];
function startMatch() {
  const st = lobby.settings;
  const players = [];
  const usedChars = new Set(lobby.seats.filter(Boolean).map(s => s.char));
  for (let k = 0; k < 4; k++) {
    const s = lobby.seats[k];
    if (s) players.push({ slot: k, name: s.name, char: s.char, outfit: s.outfit, isBot: false });
    else if (st.bots) {
      let c = Math.floor(Math.random() * 8);
      for (let n = 0; n < 8 && usedChars.has(c); n++) c = (c + 1) % 8;
      usedChars.add(c);
      players.push({ slot: k, name: BOT_NAMES[k], char: c, outfit: (() => { const pics = pictureOutfits(c); return pics.length ? pics[Math.floor(Math.random() * pics.length)] : Math.floor(Math.random() * 8); })(), isBot: true });
    }
  }
  if (players.length < 2) { toast('You need at least 2 players.'); return; }
  lobby.inMatch = true;
  broadcastLobby();
  const rtw = st.rounds === 5 ? 3 : 2;
  match = { players, stars: {}, rtw, round: 0, state: null, cd: 0, after: 0, lastArena: null, evBuf: [], banner: null, bannerT: 0, over: false, tick: 0 };
  for (const k in remoteIn) delete remoteIn[k];
  view = { snap: null, cd: 0, stars: match.stars, rtw, banner: null };
  if (net) net.broadcast({ t: 'start', rtw });
  startRound();
  enterGame();
}

function startRound() {
  const st = lobby.settings;
  let arenaId = st.arena;
  if (arenaId === 'random') {
    const pool = ARENAS.filter(a => a.id !== match.lastArena);
    arenaId = pool[Math.floor(Math.random() * pool.length)].id;
  }
  match.lastArena = arenaId;
  match.round++;
  // Players who left stay out.
  const active = match.players.filter(p => p.isBot || p.slot === mySlot || lobby.seats[p.slot]);
  match.state = createRound({ arenaId, seed: (Math.random() * 2 ** 31) | 0, players: active });
  match.cd = 4.5 * TPS; // the arena's name first, then 3, 2, 1
  match.after = 0;
  const a = getArena(arenaId);
  setBanner(`<small>Round ${match.round}</small>${a.name}<small>${a.mechanic}</small>`, 1.5 * TPS);
  pushSnap(true);
}

function setBanner(html, ticks) { match.banner = html; match.bannerT = ticks; }

let localLastPress = 0;
function hostTick() {
  const m = match;
  if (!m || m.over) return;
  m.tick++;
  if (m.bannerT > 0 && --m.bannerT === 0) m.banner = null;
  const s = m.state;
  if (m.cd > 0) {
    m.cd--;
    if (m.cd % TPS === 0 && m.cd <= 3 * TPS) m.evBuf.push({ k: m.cd === 0 ? 'go' : 'count' });
    if (m.cd === 0) setBanner('GO!', 40);
    else if (m.cd <= 3 * TPS) setBanner(String(Math.ceil(m.cd / TPS)), 2);
    localLastPress = input.state.presses;
    for (const k in remoteIn) remoteIn[k].lastP = remoteIn[k].p;
  } else if (s.phase !== 'over') {
    const inputs = {};
    for (const p of s.players) {
      if (p.isBot) inputs[p.slot] = botInput(s, p.slot, lobby.settings.level);
      else if (p.slot === mySlot) {
        const act = input.state.presses > localLastPress; localLastPress = input.state.presses;
        inputs[p.slot] = { ...input.state, act };
      } else {
        const r = remoteIn[p.slot];
        if (r) { inputs[p.slot] = { dx: r.dx, dy: r.dy, ax: r.ax, ay: r.ay, act: r.p > r.lastP }; r.lastP = r.p; r.n++; }
      }
    }
    for (const o of s.players) { o.px = o.x; o.py = o.y; }
    for (const o of s.bombs) { o.px = o.x; o.py = o.y; }
    step(s, inputs);
    for (const e of s.events) {
      m.evBuf.push(e);
      if (e.k === 'hurry') setBanner('HURRY!<small>Deathmatch in 10 seconds</small>', 80);
      if (e.k === 'closing') setBanner('DEATHMATCH!<small>The walls are closing in</small>', 100);
    }
    if (s.phase === 'over') {
      const w = s.winner;
      if (w >= 0) m.stars[w] = (m.stars[w] || 0) + 1;
      const wp = s.players.find(p => p.slot === w);
      setBanner(w >= 0 ? `${esc(wp.name)}<small>wins the round!</small><small class="stars">${'★'.repeat(m.stars[w])}<i>${'★'.repeat(Math.max(0, m.rtw - m.stars[w]))}</i></small>` : 'DRAW!<small>Nobody survived</small>', 3 * TPS);
      m.after = 3 * TPS;
      m.evBuf.push({ k: 'roundwin' });
    }
  } else if (m.after > 0 && --m.after === 0) {
    const champ = Object.keys(m.stars).find(k => m.stars[k] >= m.rtw);
    if (champ !== undefined) {
      m.over = true;
      const p = m.players.find(q => q.slot === +champ);
      const res = { t: 'result', winner: p ? { slot: p.slot, name: p.name, char: p.char, outfit: p.outfit } : null, stars: m.stars };
      pushSnap(true);
      if (net) net.broadcast(res);
      showResult(res);
      return;
    }
    startRound();
    return;
  }
  if (m.tick % 3 === 0 || m.evBuf.length) pushSnap(m.tick % 3 === 0);
}

function pushSnap(force) {
  const m = match;
  if (!m || !m.state) return;
  const snap = snapshot(m.state);
  view.snap = snap; view.cd = m.cd; view.stars = m.stars; view.rtw = m.rtw; view.banner = m.banner;
  const ev = m.evBuf; m.evBuf = [];
  handleEvents(ev, snap);
  if (net && (force || ev.length)) net.broadcast({ t: 'snap', s: snap, cd: m.cd, stars: m.stars, rtw: m.rtw, banner: m.banner, ev, ack: Object.fromEntries(Object.entries(remoteIn).map(([k, r]) => [k, [r.q, r.n]])) });
}

function handleEvents(ev, snap) {
  for (const e of ev) {
    if (e.k === 'roundwin') { sfx('win'); continue; }
    if (e.k === 'place' && role === 'guest' && e.slot === mySlot && guestView && guestView.heard()) continue; // already played when pressed
    sfx(e.k, { mine: e.slot == null || e.slot === mySlot, n: e.n });
    if (e.k === 'wave') effects.waves.push({ side: e.side, t: 0 });
    if ((e.k === 'die' || e.k === 'pickup' || e.k === 'shield' || e.k === 'petdie') && snap) {
      const p = snap.players.find(q => q.slot === e.slot);
      if (p) effects.hits.push({ k: e.k, item: e.item, x: p.x, y: p.y, t: 0, me: e.slot === mySlot });
      if (p) for (let n = 0; n < 8; n++) effects.puffs.push({ only2D: e.k !== 'die', x: p.x + (Math.random() - 0.5) * 0.8, y: p.y + (Math.random() - 0.5) * 0.5, t: 0, life: 0.6, color: e.k === 'die' || e.k === 'petdie' ? '#ffffff' : e.k === 'shield' ? '#9ff0ff' : '#ffe27a' });
      if (e.k === 'die' && e.slot === mySlot && navigator.vibrate) navigator.vibrate(200);
    }
  }
}

const resultUp = () => !$('resultBox').classList.contains('hidden');
function showResult(res) {
  const box = $('resultBox'); box.classList.remove('hidden');
  $('resultTitle').textContent = 'WE HAVE A WINNER!';
  box.classList.toggle('live', !canvas3D.hidden && !!res.winner); // the winner dances on the board behind a small card
  const ctx = canvasFit($('resultArt'), 300, 200);
  ctx.clearRect(0, 0, 300, 200);
  if (res.winner) {
    ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.ellipse(150, 185, 70, 12, 0, 0, Math.PI * 2); ctx.fill();
    drawCharacter(ctx, res.winner.char, res.winner.outfit, 150, 185, 120, 'down', 1);
    $('resultText').innerHTML = `🏆 <b>${esc(res.winner.name)}</b> wins the match!`;
  } else $('resultText').textContent = 'Match over!';
  $('againBtn').classList.toggle('hidden', role !== 'host');
  $('homeBtn').classList.remove('hidden');
  if (role !== 'host') $('resultText').innerHTML += '<br><small>Waiting for the host…</small>';
  sfx('win');
}
$('againBtn').onclick = () => {
  match = null; view = null;
  lobby.inMatch = false;
  for (const s of lobby.seats) if (s && !s.host) s.ready = false;
  if (net) net.broadcast({ t: 'tolobby' });
  $('resultBox').classList.add('hidden');
  broadcastLobby(); show('lobby');
};
$('homeBtn').onclick = () => leaveToHome();
$('quitBtn').onclick = () => { if (confirm(role === 'host' ? 'Leave? This ends the match for everyone.' : 'Leave the match?')) leaveToHome(); };

// ---------- GAME VIEW ----------
const input = createInput({ stick: $('stick'), actBtn: $('actBtn'), onChange: () => sendGuestInput(true) });
let inputNo = 0, lastSent = '', guestPress = 0;
function sendGuestInput(force) {
  if (role !== 'guest' || !net || current !== 'game') return;
  const st = input.state;
  const msg = `${st.dx},${st.dy},${st.ax},${st.ay},${st.presses}`;
  if (msg !== lastSent) inputNo++;
  if (force || msg !== lastSent) { net.send({ t: 'in', dx: st.dx, dy: st.dy, ax: st.ax, ay: st.ay, p: st.presses, q: inputNo }); lastSent = msg; }
}
// Heartbeat so a lost message never leaves you walking forever.
setInterval(() => sendGuestInput(true), 200);
const gameCanvas = $('view'), canvas3D = $('view3d');
let gctx = null, gw = 0, gh = 0;
let phoneLayout = false, safe = { top: 0, right: 0, bottom: 0, left: 0 };
function resizeGame() {
  applyRotation();
  ({ w: gw, h: gh } = viewSize());
  gctx = canvasFit(gameCanvas, gw, gh);
  safe = insets();
  // Phones held sideways: the arena uses the full height, player cards and controls go in the side columns.
  phoneLayout = isTouch() && gw / gh > 1.4 && gh < 600;
  sizeControls();
}
const hudTop = () => Math.round(Math.max(40, Math.min(64, gh * 0.1)));
// Where the 3D board sits: all the height on phones (leaving room for thumbs), below the top bar elsewhere.
function boardRect() {
  if (phoneLayout) { const m = Math.max(104, safe.left, safe.right); return { x: m, y: -10, w: gw - m * 2, h: gh + 24 }; } // a little of the outer wall may go off the screen, so the squares get bigger
  const top = hudTop() + 8; return { x: 8, y: top, w: gw - 16, h: gh - top - 8 };
}
// The screen, the arena on it, and the usual places of the arrows and the action button: in the side columns on phones.
function controlLayout() {
  let t = Math.floor(Math.min(gw / C.W, (gh - 4) / C.H)), x = (gw - t * C.W) / 2, y = 3, h = gh - 6;
  if (is3D()) { const r = boardRect(), f = fit3D(gw, gh, r); t = f.t; x = f.ox; y = f.oy; h = Math.min(r.h, t * C.H); }
  const small = document.documentElement.classList.contains('compact');
  let ss = small ? 138 : 160, as = small ? 104 : 120, sx = safe.left + 18 + ss / 2, ax = safe.right + 22 + as / 2;
  if (phoneLayout) {
    const sL = Math.max(0, x - safe.left), sR = Math.max(0, x - safe.right);
    ss = Math.round(Math.max(138, Math.min(172, sL - 10, gh * 0.46))); as = Math.round(Math.max(102, Math.min(130, sR - 20, gh * 0.34)));
    sx = safe.left + Math.max(sL, ss + 8) / 2; ax = safe.right + Math.max(sR, as + 8) / 2;
  }
  const usual = { stick: { s: ss, x: Math.round(sx), y: Math.round(gh - Math.max(10, safe.bottom + 10) - ss / 2) }, act: { s: as, x: Math.round(gw - ax), y: Math.round(gh - Math.max(16, safe.bottom + 16) - as / 2) } };
  return { w: gw, h: gh, safe, usual, board: { x, y, t, h } };
}
// The player's own places (Controller Settings) or the usual ones. Nothing can move them during a game.
function sizeControls() {
  if (!isTouch()) return;
  const L = controlLayout(), mine = loadControls();
  placeControls({ stick: $('stick'), act: $('actBtn') }, mine ? toPixels(mine, gw, gh, safe) : L.usual, [L.board.x, L.board.x + L.board.t * C.W]);
}
addEventListener('resize', () => { resizeGame(); updateRotate(); if (current === 'controls') controls.draw(); });
addEventListener('orientationchange', () => setTimeout(() => { resizeGame(); updateRotate(); }, 200));
resizeGame();
setupFullscreen();
setupIosTip($('iosTip'), $('iosTipClose'));
setupTurnTip($('turnTip'), $('turnTipClose'));
$('version').textContent = 'Version ' + VERSION;
setupUpdates(() => current === 'home' && !lobby && $('joinBox').classList.contains('hidden') && !$('homeMsg').textContent, () => toast('New version! Updating…', 9000));
setupKeyboard([$('nameInput'), $('codeInput')]);

// sound on/off
const muteBtn = $('muteBtn');
const showMute = () => { muteBtn.textContent = isMuted() ? '🔇' : '🔊'; };
muteBtn.onclick = e => { e.stopPropagation(); unlockAudio(); setMuted(!isMuted()); showMute(); };
showMute();

function enterGame() {
  show('game');
  $('touch').classList.toggle('hidden', !isTouch());
  $('quitBtn').style.display = 'block';
}

function updateRotate() {
  $('rotate').classList.add('hidden'); // the app turns itself sideways instead
}

let drawn = null;
let lastFrame = performance.now(), acc = 0, lastSim = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000); lastFrame = now;
  const time = now / 1000;
  // effects
  for (const list of [effects.waves, effects.puffs, effects.hits]) {
    for (const f of list) f.t += dt;
  }
  effects.waves = effects.waves.filter(f => f.t < 0.8);
  effects.hits = effects.hits.filter(f => f.t < 0.5);
  effects.puffs = effects.puffs.filter(f => f.t < f.life);

  // music: calm in menus, upbeat in matches, faster in the deathmatch
  const ph = current === 'game' && view && view.snap ? view.snap.phase : null;
  music(!ph ? 'menu' : ph === 'closing' ? 'fast' : 'game');

  if (current === 'game' && view && view.snap) {
    let snap = view.snap;
    if (role === 'guest') snap = (guestView && guestView.view(now, dt)) || snap;
    else if (match && match.state) { // host: draw the very latest state, in between two game steps, so movement is even on any screen
      snap = snapshot(match.state);
      const k = match.cd > 0 || match.state.phase === 'over' ? 1 : Math.max(0, Math.min(1, (acc + performance.now() - lastSim) * TPS / 1000));
      const mix = (a, b) => a == null || Math.abs(a - b) > 1 ? b : a + (b - a) * k;
      match.state.players.forEach((o, i) => { if (o.alive) { snap.players[i].x = mix(o.px, o.x); snap.players[i].y = mix(o.py, o.y); } });
      match.state.bombs.forEach((o, i) => { snap.bombs[i][1] = mix(o.px, o.x); snap.bombs[i][2] = mix(o.py, o.y); });
    }
    drawn = snap;
    const use3D = has3D(snap.arenaId);
    if (use3D) edgeColor(groundColor());
    if (canvas3D.hidden === use3D) { canvas3D.hidden = !use3D; sizeControls(); }
    if (use3D) {
      gctx.clearRect(0, 0, gw, gh);
      const a = render3D(gw, gh, boardRect(), { snap, meSlot: mySlot, time, dt, effects, playing: !view.banner && snap.phase !== 'over', still: phoneLayout, result: !resultUp() ? '' : document.documentElement.classList.contains('compact') ? 'side' : 'below' });
      if (phoneLayout) drawHudPhone(gctx, gw, a, safe, snap, view.stars || {}, view.rtw || 2, time);
      else drawHud(gctx, gw, hudTop(), snap, view.stars || {}, view.rtw || 2, time);
    } else if (phoneLayout) {
      const a = drawWorld(gctx, gw, gh, { snap, meSlot: mySlot, time, effects, topBar: 4 });
      drawHudPhone(gctx, gw, a, safe, snap, view.stars || {}, view.rtw || 2, time);
    } else {
      const top = hudTop();
      drawWorld(gctx, gw, gh, { snap, meSlot: mySlot, time, effects, topBar: top });
      drawHud(gctx, gw, top, snap, view.stars || {}, view.rtw || 2, time);
    }
    // banner
    const b = $('banner');
    if (view.banner && !resultUp()) {
      if (b.dataset.html !== view.banner) { // a new message pops in
        b.dataset.html = b.innerHTML = view.banner; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
        b.classList.toggle('big', /^(\d|GO!)$/.test(view.banner)); b.classList.toggle('high', snap.phase === 'over');
      }
      b.classList.remove('hidden');
    }
    else { b.classList.add('hidden'); b.dataset.html = ''; }
    $('keyHint').classList.toggle('hidden', !hasKeys || snap.phase === 'over' || snap.tick > 60 * 8); // the keys, at the start of each round
    // action button look
    const me = snap.players.find(p => p.slot === mySlot);
    const gun = me && me.shots > 0;
    $('actBtn').classList.toggle('gun', !!gun);
    const icon = gun ? 'gun' : 'bomb';
    if ($('actIcon').dataset.k !== icon) { $('actIcon').dataset.k = icon; $('actIcon').innerHTML = `<img src="assets/art/shared/${gun ? 'blaster' : 'bomb'}.png" alt="" onerror="this.replaceWith('${gun ? '🔫' : '💣'}')">`; }
    $('actShots').textContent = gun ? me.shots : '';
    if (me && !me.alive && !view.banner && snap.phase !== 'over') {
      gctx.fillStyle = 'rgba(0,0,0,.45)'; const y = phoneLayout ? 40 : gh - 44; gctx.fillRect(0, y, gw, 44);
      gctx.fillStyle = '#fff'; gctx.font = 'bold 20px "Baloo 2", sans-serif'; gctx.textAlign = 'center'; gctx.textBaseline = 'middle';
      gctx.fillText('You are out this round – watching…', gw / 2, y + 22);
    }
  }
  if (current !== 'game') edgeColor('#8fc3df');
  // guest: send input
  sendGuestInput(false);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
init3D(canvas3D);
// While in the menus, prepare the arenas one at a time (the chosen one first). The pretend round has one of everything in it.
const warmSnap = id => {
  const s = snapshot(createRound({ arenaId: id, seed: 1, players: [0, 1, 2, 3].map(k => ({ slot: k, name: '', char: k, outfit: 0, isBot: true })) }));
  s.tick = 9; s.bombs = [[-1, 3, 1, 60]]; s.flames = [16]; s.items = ['bomb', 'fire', 'speed', 'kick', 'shield', 'gun', 'pet0'].map((t, k) => [k + 17, t]);
  for (const p of s.players) { p.shield = true; p.invuln = 0; p.pet = p.slot === 1 ? 1 : null; }
  return s;
};
setInterval(() => {
  if (current === 'game' || current === 'help' || document.hidden) return;
  const pick = lobby && lobby.settings && lobby.settings.arena, all = ARENAS.map(a => a.id);
  if (!gw) resizeGame();
  warm3D(pick && pick !== 'random' ? [pick] : all, gw, gh, boardRect(), warmSnap, () => current !== 'game' && current !== 'help');
}, 700);

function guestTick(now) {
  const go = current === 'game' && view && view.snap && guestView && view.cd <= 0 && view.snap.phase !== 'over';
  const pressed = input.state.presses > guestPress; guestPress = input.state.presses;
  if (!go) return;
  sendGuestInput(false);
  if (guestView.tick(input.state, inputNo, pressed, now)) sfx('place');
}

// Simulation clock: fixed 60 steps per second.
setInterval(() => {
  const now = performance.now();
  acc += Math.min(250, now - lastSim); lastSim = now;
  const stepMs = 1000 / TPS;
  while (acc >= stepMs) { acc -= stepMs; if (role === 'host' && match) hostTick(); else if (role === 'guest') guestTick(now); }
}, 1000 / 120);

// ---------- home decoration ----------
function drawHomeCrew() {
  const cv = $('homeCrew');
  const ctx = canvasFit(cv, 640, 170);
  const t0 = performance.now();
  const loop = () => {
    const t = (performance.now() - t0) / 1000;
    ctx.clearRect(0, 0, 640, 170);
    for (let k = 0; k < 8; k++) {
      const x = 44 + k * 79, bob = Math.abs(Math.sin(t * 3 + k)) * 6;
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(x, 160, 28, 7, 0, 0, Math.PI * 2); ctx.fill();
      const pics = pictureOutfits(k);
      const ho = pics.length ? pics[(Math.floor(t / 3) + k) % pics.length] : (Math.floor(t / 3) + k) % 8;
      drawCharacter(ctx, k, ho, x, 160 - bob, 88, 'down', t + k);
    }
    drawItem(ctx, 'bomb', 600, 30, 0, t);
    if (current === 'home') requestAnimationFrame(loop);
    else { const iv = setInterval(() => { if (current === 'home') { clearInterval(iv); loop(); } }, 300); }
  };
  loop();
}
drawHomeCrew();

// Link with ?room=CODE opens the join box ready to go.
const roomParam = new URLSearchParams(location.search).get('room');
if (roomParam) {
  $('joinBox').classList.remove('hidden');
  $('codeInput').value = roomParam.toUpperCase().slice(0, 4);
  $('homeMsg').textContent = 'Type your name and press Join!';
}
document.addEventListener('pointerdown', unlockAudio, { once: true });

// Debug handle for testing in the browser console.
window.__bb = { input, get drawn() { return drawn; }, debug3D, get match() { return match; }, get view() { return view; }, get role() { return role; } };
