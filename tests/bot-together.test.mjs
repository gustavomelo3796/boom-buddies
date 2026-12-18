import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playRound } from '../tools/botcheck.mjs';
import { ARENAS } from '../js/game/arenas.js';

// Two bots once merged onto one square and moved as a single character for minutes.
for (const duel of [false, true]) {
  test(`bots never stay stuck together or frozen (${duel ? 'last two, shielded' : 'four bots'})`, () => {
    for (const a of ARENAS) for (const seed of [1, 2, 3]) {
      const r = playRound(a.id, seed, duel);
      assert.ok(r.glued < 600, `${a.id} seed ${seed}: two bots together for ${(r.glued / 60).toFixed(1)}s`);
      assert.ok(r.still < 600, `${a.id} seed ${seed}: a bot froze for ${(r.still / 60).toFixed(1)}s`);
    }
  });
}
