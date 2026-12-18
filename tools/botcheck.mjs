// Plays many bot-only rounds and reports bad bot behaviour. Usage: node tools/botcheck.mjs [rounds per arena] [arena or all] [level]
import { createRound, step } from '../js/game/sim.js';
import { botInput } from '../js/game/bot.js';
import { ARENAS } from '../js/game/arenas.js';
import * as C from '../js/game/constants.js';

/** Plays one round. duel = only two bots left, both shielded, hardly any bricks (the hard case). */
export function playRound(arenaId, seed, duel = false, level = 'extreme') {
  const players = [0, 1, 2, 3].map(slot => ({ slot, name: 'B' + slot, char: 0, outfit: 0, isBot: true }));
  const s = createRound({ arenaId, seed, players });
  if (duel) {
    for (let i = 0; i < s.grid.length; i++) if (s.grid[i] === C.BRICK && (i + seed) % 9) { s.grid[i] = C.FLOOR; s.hidden[i] = null; }
    for (const p of s.players) { if (p.slot === seed % 4 || p.slot === (seed + 1) % 4) { p.shield = true; p.range = 4; p.maxBombs = 3; } else p.alive = false; }
  }
  const r = { glued: 0, still: 0, cramped: 0, ticks: 0, bombs: 0, deaths: 0, suicides: 0 };
  const glue = {}, st = {}, trail = {};
  for (let t = 0; t < 60 * 260 && s.phase !== 'over'; t++) {
    const inp = {};
    for (const q of s.players) inp[q.slot] = botInput(s, q.slot, level);
    const before = s.players.map(p => p.alive);
    step(s, inp);
    r.ticks++;
    r.bombs += s.events.filter(e => e.k === 'place').length;
    s.players.forEach((p, k) => { if (before[k] && !p.alive) r.deaths++; });
    const live = s.players.filter(p => p.alive);
    for (const a of live) {
      const q = st[a.slot] || (st[a.slot] = { x: a.x, y: a.y, n: 0 });
      if (a.x === q.x && a.y === q.y) r.still = Math.max(r.still, ++q.n); else q.n = 0;
      q.x = a.x; q.y = a.y;
      for (const b of live) {
        if (b.slot <= a.slot) continue;
        const key = a.slot + '-' + b.slot, g = glue[key] || (glue[key] = { n: 0, gap: 0 });
        if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) < 0.8) { g.n += 1 + g.gap; g.gap = 0; r.glued = Math.max(r.glued, g.n); }
        else if (++g.gap > 30) { g.n = 0; g.gap = 0; }
      }
    }
  }
  r.phase = s.phase;
  return r;
}

if (process.argv[1] && process.argv[1].endsWith('botcheck.mjs')) {
  const N = +process.argv[2] || 15;
  for (const duel of [false, true]) {
    console.log(duel ? '\nLAST TWO BOTS, both shielded' : 'FOUR BOTS');
    for (const a of ARENAS.filter(x => !process.argv[3] || process.argv[3] === 'all' || x.id === process.argv[3])) {
      const rs = Array.from({ length: N }, (_, k) => playRound(a.id, k + 1, duel, process.argv[4]));
      const max = k => (Math.max(...rs.map(r => r[k])) / 60).toFixed(1), avg = k => rs.reduce((n, r) => n + r[k], 0) / N;
      console.log(a.id.padEnd(7), 'stuck together max', max('glued').padStart(5) + 's', '| rounds with >2s together', String(rs.filter(r => r.glued > 120).length).padStart(2) + '/' + N,
        '| stood still max', max('still').padStart(5) + 's', '| round avg', (avg('ticks') / 60).toFixed(0).padStart(3) + 's', '| bombs', avg('bombs').toFixed(0));
    }
  }
}
