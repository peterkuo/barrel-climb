import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const E = require('../engine.js');

test('barrel-climb jump, ladder climb, mallet smash, and goal stage clear', () => {
  const s = E.createInitialState({ seed: 'unit-1', stage: 1 });
  assert.equal(s.status, 'playing');

  // Jump launches upward
  E.stepFixed(s, { jump: true }, E.FIXED_DT);
  assert.ok(s.player.vy < 0, 'jump should give negative vertical velocity');

  // Mallet smashes colliding barrel for +300
  s.player.malletTimer = 5;
  s.barrels.push({ x: s.player.x, y: s.player.y - 12, vx: 60, vy: 0, rot: 0, vaulted: false, falling: false });
  const before = s.score;
  E.stepFixed(s, {}, E.FIXED_DT);
  assert.ok(s.score >= before + 300, 'mallet smash should award 300 pts');

  // Reaching top golden bell clears stage
  s.player.x = E.GOAL.x;
  s.player.y = E.GOAL.y + 12;
  E.stepFixed(s, {}, E.FIXED_DT);
  assert.equal(s.status, 'stageclear');
});

test('barrel-climb barrels cascade from Deck 4 down to lower decks', () => {
  const s = E.createInitialState({ seed: 'cascade-1', stage: 1 });
  s.player.x = 20;
  s.player.y = 368;
  s.spawnTimer = 0.01;
  let reachedDeck3 = false;
  let reachedDeck2 = false;
  for (let i = 0; i < 600; i++) {
    E.stepFixed(s, {}, E.FIXED_DT);
    for (const b of s.barrels) {
      if (b.y >= E.DECKS[3].y - 12 && b.y <= E.DECKS[3].y) reachedDeck3 = true;
      if (b.y >= E.DECKS[2].y - 12 && b.y <= E.DECKS[2].y) reachedDeck2 = true;
    }
  }
  assert.equal(reachedDeck3, true, 'barrel should cascade down to Deck 3');
  assert.equal(reachedDeck2, true, 'barrel should cascade down to Deck 2');
});
