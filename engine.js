'use strict';

(function (root) {
  const FIXED_DT = 1 / 60;
  const W = 360;
  const H = 400;

  // 5 horizontal steel girder decks with alternating drop gaps
  const DECKS = [
    { y: 368, x1: 14, x2: 346, rollDir: -1 }, // Deck 0 (bottom)
    { y: 294, x1: 44, x2: 346, rollDir: -1 }, // Deck 1 (drops left at x < 44)
    { y: 220, x1: 14, x2: 316, rollDir: 1 },  // Deck 2 (drops right at x > 316)
    { y: 146, x1: 44, x2: 346, rollDir: -1 }, // Deck 3 (drops left at x < 44)
    { y: 74,  x1: 14, x2: 316, rollDir: 1 }   // Deck 4 (top goal deck, drops right at x > 316)
  ];

  const LADDERS = [
    { x: 288, yTop: 294, yBot: 368 },
    { x: 146, yTop: 294, yBot: 368 },
    { x: 72,  yTop: 220, yBot: 294 },
    { x: 222, yTop: 220, yBot: 294 },
    { x: 284, yTop: 146, yBot: 220 },
    { x: 132, yTop: 146, yBot: 220 },
    { x: 214, yTop: 74,  yBot: 146 }
  ];

  const GOAL = { x: 286, y: 54 };

  function hashSeed(str) {
    let h = 2166136261 >>> 0;
    const s = String(str ?? 'barrel-climb');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h || 1;
  }

  function createRng(seedValue) {
    let a = typeof seedValue === 'number' ? (seedValue >>> 0) || 1 : hashSeed(seedValue);
    return function next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function createInitialState(options = {}) {
    const stage = Math.max(1, Number(options.stage) || 1);
    const seed = options.seed ? String(options.seed) : `barrel-${stage}`;
    const rng = createRng(`${seed}:s${stage}`);
    return {
      status: 'playing', // 'playing' | 'stageclear' | 'gameover'
      seed,
      stage,
      score: 0,
      lives: 3,
      player: { x: 46, y: 368, vx: 0, vy: 0, onGround: true, onLadder: false, facing: 1, invuln: 1.2, malletTimer: 0 },
      mallet: { x: 180, y: 204, taken: false },
      barrels: [],
      spawnTimer: 1.0,
      sparks: [],
      events: [],
      _rng: rng
    };
  }

  function nextStage(state) {
    const next = createInitialState({ seed: state.seed, stage: state.stage + 1 });
    next.score = state.score;
    next.lives = Math.min(5, state.lives + 1);
    return next;
  }

  function findLadder(x, y, wantUp, wantDown) {
    for (const l of LADDERS) {
      if (Math.abs(x - l.x) <= 13) {
        if (wantUp && y <= l.yBot + 6 && y > l.yTop + 2) return l;
        if (wantDown && y >= l.yTop - 6 && y < l.yBot - 2) return l;
      }
    }
    return null;
  }

  function stepFixed(state, input = {}, dt = FIXED_DT) {
    state.events = [];
    for (let i = state.sparks.length - 1; i >= 0; i--) {
      state.sparks[i].life -= dt;
      if (state.sparks[i].life <= 0) state.sparks.splice(i, 1);
    }
    if (state.status !== 'playing') return state;

    const p = state.player;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.malletTimer > 0) p.malletTimer = Math.max(0, p.malletTimer - dt);

    // Ladder grab / climb
    const lad = findLadder(p.x, p.y, input.up, input.down);
    if (lad && (input.up || input.down) && p.malletTimer <= 0) {
      p.onLadder = true;
      p.onGround = false;
      p.x += (lad.x - p.x) * Math.min(1, 18 * dt);
      p.vx = 0;
      p.vy = input.up ? -98 : 98;
      p.y += p.vy * dt;
      if (p.y <= lad.yTop) { p.y = lad.yTop; p.onLadder = false; p.onGround = true; p.vy = 0; }
      if (p.y >= lad.yBot) { p.y = lad.yBot; p.onLadder = false; p.onGround = true; p.vy = 0; }
    } else if (p.onLadder) {
      // Holding still on ladder unless jumping off or moving left/right at top/bottom
      p.vy = 0;
      if (input.left || input.right) {
        for (const d of DECKS) {
          if (Math.abs(p.y - d.y) < 10) { p.y = d.y; p.onLadder = false; p.onGround = true; break; }
        }
      }
    } else {
      // Horizontal movement & jump
      const runSpd = 128;
      p.vx = 0;
      if (input.left) { p.vx = -runSpd; p.facing = -1; }
      if (input.right) { p.vx = runSpd; p.facing = 1; }
      if (input.jump && p.onGround) {
        p.vy = -255;
        p.onGround = false;
        state.events.push({ type: 'jump' });
      }
      const prevY = p.y;
      p.vy += 680 * dt;
      p.x = Math.max(18, Math.min(W - 18, p.x + p.vx * dt));
      p.y += p.vy * dt;

      p.onGround = false;
      if (p.vy >= 0) {
        for (const d of DECKS) {
          if (p.x >= d.x1 - 4 && p.x <= d.x2 + 4 && prevY <= d.y + 4 && p.y >= d.y) {
            p.y = d.y;
            p.vy = 0;
            p.onGround = true;
            break;
          }
        }
      }
      if (p.y > DECKS[0].y) { p.y = DECKS[0].y; p.vy = 0; p.onGround = true; }
    }

    // Power mallet pickup
    if (!state.mallet.taken && Math.hypot(p.x - state.mallet.x, (p.y - 12) - state.mallet.y) < 20) {
      state.mallet.taken = true;
      p.malletTimer = 6.5;
      state.score += 150;
      state.events.push({ type: 'mallet' });
    }

    // Goal check (top golden bell)
    if (Math.hypot(p.x - GOAL.x, (p.y - 12) - GOAL.y) < 24) {
      state.score += 800 * state.stage;
      state.status = 'stageclear';
      state.events.push({ type: 'stageclear', stage: state.stage });
      return state;
    }

    // Spawn barrels from top-left launcher
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      const interval = Math.max(1.25, 2.5 - state.stage * 0.16);
      state.spawnTimer = interval + state._rng() * 0.55;
      state.barrels.push({
        x: 56,
        y: DECKS[4].y - 9,
        vx: 88 + state.stage * 8,
        vy: 0,
        rot: 0,
        vaulted: false,
        falling: false
      });
    }

    // Update barrels
    for (let i = state.barrels.length - 1; i >= 0; i--) {
      const b = state.barrels[i];
      const prevBot = b.y + 9;
      b.vy += 640 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += (b.vx / 9) * dt;

      let landed = false;
      for (let di = 0; di < DECKS.length; di++) {
        const d = DECKS[di];
        if (b.x >= d.x1 && b.x <= d.x2 && prevBot <= d.y + 8 && b.y + 9 >= d.y && b.vy >= 0) {
          b.y = d.y - 9;
          b.vy = 0;
          const spd = 88 + state.stage * 8;
          b.vx = d.rollDir * spd;
          landed = true;
          break;
        }
      }
      if (!landed) {
        // Damp horizontal drift while falling between decks so barrels reliably cascade down
        if (b.y < DECKS[0].y - 12) {
          b.vx *= Math.pow(0.82, dt * 60);
          b.x = Math.max(24, Math.min(W - 24, b.x));
        }
        if (b.y > H + 20) {
          state.barrels.splice(i, 1);
          continue;
        }
      }
      if (b.x < -16 || b.x > W + 16) {
        state.barrels.splice(i, 1);
        continue;
      }

      // Vault jump bonus (+100 when jumping cleanly over a barrel)
      if (!b.vaulted && !p.onGround && !p.onLadder && Math.abs(p.x - b.x) < 16 && p.y < b.y - 4 && p.y > b.y - 48) {
        b.vaulted = true;
        state.score += 100;
        state.events.push({ type: 'vault' });
      }

      // Collision with player
      const dist = Math.hypot(p.x - b.x, (p.y - 12) - b.y);
      if (dist < (p.malletTimer > 0 ? 24 : 15)) {
        if (p.malletTimer > 0) {
          state.score += 300;
          state.sparks.push({ x: b.x, y: b.y, r: 20, life: 0.25 });
          state.barrels.splice(i, 1);
          state.events.push({ type: 'smash' });
        } else if (p.invuln <= 0) {
          state.lives -= 1;
          p.x = 46;
          p.y = DECKS[0].y;
          p.vx = 0;
          p.vy = 0;
          p.onGround = true;
          p.onLadder = false;
          p.invuln = 2.0;
          state.events.push({ type: 'hit' });
          if (state.lives <= 0) {
            state.status = 'gameover';
            state.events.push({ type: 'gameover', score: state.score });
          }
          break;
        }
      }
    }

    return state;
  }

  const api = { FIXED_DT, W, H, DECKS, LADDERS, GOAL, createInitialState, nextStage, stepFixed };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.BarrelClimbEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
