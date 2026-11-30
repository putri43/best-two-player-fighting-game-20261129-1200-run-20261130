// stage.js — the burning rope bridge over the lava: its planks, which
// ones have burnt away each round, which ones are falling, the lava
// below, and the torches on both banks. It holds state and updates it;
// render.js draws it.

import { ARENA_BY_ROUND, DECK_Y, LAVA_Y, PLANK_COUNT, PLANK_FIRST_X, PLANK_W } from './config.js';
import { chance, int, range } from './random.js';

export class Bridge {
  constructor(rng) {
    this.rng = rng;
    this.round = 1;
    // Each plank: { x, state: 'solid' | 'burning' | 'falling' | 'gone',
    //   y (falls when loose), vy, wobble }.
    this.planks = [];
    for (let i = 0; i < PLANK_COUNT; i++) {
      this.planks.push({
        x: PLANK_FIRST_X + i * PLANK_W,
        state: 'solid',
        y: 0,
        vy: 0,
        wobble: 0,
        ember: rng(),
      });
    }
    this.bubbles = [];
    for (let i = 0; i < 26; i++) {
      this.bubbles.push({
        x: range(rng, 0, 1280),
        y: range(rng, LAVA_Y + 4, 478),
        r: range(rng, 2, 7),
        speed: range(rng, 0.15, 0.6),
        phase: rng() * 6.28,
      });
    }
    this.embers = [];
    // Rock spires rising from the lava, filling the open air behind the
    // fighters so the middle of the frame is never empty sky.
    this.spires = [];
    for (let i = 0; i < 4; i++) {
      this.spires.push({
        x: range(rng, 90, 1190),
        top: range(rng, 270, 330),
        w: range(rng, 44, 78),
      });
    }
    // Two bank torches with flickering flames.
    this.torches = [
      { x: 66, flame: rng() * 6.28 },
      { x: 1214, flame: rng() * 6.28 },
    ];
  }

  get arena() {
    return ARENA_BY_ROUND[Math.min(this.round, 3) - 1];
  }

  plankAt(x) {
    const i = Math.floor((x - PLANK_FIRST_X) / PLANK_W);
    if (i < 0 || i >= PLANK_COUNT) return null;
    return this.planks[i];
  }

  // A new round starts: planks outside the new arena burn and fall away,
  // a few survivors smoulder. The final round leaves three planks.
  startRound(round) {
    this.round = round;
    const arena = this.arena;
    for (const plank of this.planks) {
      const centre = plank.x + PLANK_W / 2;
      if (centre < arena.min || centre > arena.max) {
        if (plank.state === 'solid' || plank.state === 'burning') {
          plank.state = 'falling';
          plank.vy = range(this.rng, 0.4, 1.2);
          plank.y = 0;
        }
      } else if (plank.state === 'solid' && chance(this.rng, 0.3)) {
        plank.state = 'burning';
      }
    }
  }

  // A heavy blow lands: shake planks near the impact loose.
  shakePlanksLoose(x, count) {
    const loose = [];
    for (let n = 0; n < count; n++) {
      const plank = this.plankAt(x + range(this.rng, -70, 70));
      if (plank && (plank.state === 'solid' || plank.state === 'burning')) {
        plank.state = 'falling';
        plank.vy = 0.8;
        plank.y = 0;
        loose.push(plank);
      }
    }
    return loose;
  }

  update(tick) {
    for (const plank of this.planks) {
      if (plank.state === 'falling') {
        plank.vy += 0.12;
        plank.y += plank.vy;
        plank.wobble += 0.12;
        if (plank.y > 120) plank.state = 'gone';
      } else if (plank.state === 'burning') {
        plank.wobble = Math.sin(tick * 0.2 + plank.ember * 9) * 1.5;
        if (chance(this.rng, 0.004)) {
          plank.state = 'falling';
          plank.vy = 0.5;
          plank.y = 0;
        }
      }
    }
    for (const bubble of this.bubbles) {
      bubble.y -= bubble.speed;
      bubble.phase += 0.05;
      if (bubble.y < LAVA_Y + 2) {
        bubble.y = 478;
        bubble.x = range(this.rng, 0, 1280);
      }
    }
    // Rising embers drift up from the lava and the burning deck.
    if (this.embers.length < 90 && chance(this.rng, 0.7)) {
      this.embers.push({
        x: range(this.rng, 0, 1280),
        y: range(this.rng, LAVA_Y, 478),
        vy: range(this.rng, -1.4, -0.5),
        vx: range(this.rng, -0.3, 0.3),
        life: int(this.rng, 40, 110),
        size: range(this.rng, 1, 2.6),
      });
    }
    for (let i = this.embers.length - 1; i >= 0; i--) {
      const e = this.embers[i];
      e.x += e.vx;
      e.y += e.vy;
      e.life -= 1;
      if (this.embers.length > 70 || e.life <= 0) this.embers.splice(i, 1);
    }
    for (const torch of this.torches) torch.flame += 0.35;
  }

  deckTop() {
    return DECK_Y;
  }
}
