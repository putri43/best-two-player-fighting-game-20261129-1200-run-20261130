// stage.js — the burning rope bridge over the lava: its planks, which
// ones have burnt away each round, which ones are falling, the lava
// below, and the torches on both banks. It holds state and updates it;
// render.js draws it.
//
// The constructor spends its random draws in a fixed order — planks,
// then bubbles, then spires, then torches — because the demo match is
// seeded and the bridge must come out the same every time. The update
// loop spends its draws in the same fixed order too (planks, bubbles,
// ember spawn). Only how the code is written has changed, never the
// order of the draws.

import { ARENA_BY_ROUND, DECK_Y, LAVA_Y } from './config.js';
import { PLANK_COUNT, PLANK_FIRST_X, PLANK_W } from './config.js';
import { chance, int, range } from './random.js';

class Bridge {
  constructor(rng) {
    Object.assign(this, { rng, round: 1 });
    // Each plank: { x, state: 'solid' | 'burning' | 'falling' | 'gone',
    //   y (falls when loose), vy, wobble }.
    this.planks = Array.from({ length: PLANK_COUNT }, (_, i) => {
      const px = PLANK_FIRST_X + i * PLANK_W;
      return { x: px, state: 'solid', y: 0, vy: 0, wobble: 0, ember: rng() };
    });
    this.bubbles = Array.from({ length: 26 }, () => {
      const bx = range(rng, 0, 1280);
      const by = range(rng, LAVA_Y + 4, 478);
      const br = range(rng, 2, 7);
      const bs = range(rng, 0.15, 0.6);
      const bp = rng() * 6.28;
      return { x: bx, y: by, r: br, speed: bs, phase: bp };
    });
    this.embers = [];
    // Rock spires rising from the lava, filling the open air behind the
    // fighters so the middle of the frame is never empty sky.
    this.spires = Array.from({ length: 4 }, () => {
      const sx = range(rng, 90, 1190);
      const stop = range(rng, 270, 330);
      const sw = range(rng, 44, 78);
      return { x: sx, top: stop, w: sw };
    });
    // Two bank torches with flickering flames.
    this.torches = [66, 1214].map((x) => ({ x, flame: rng() * 6.28 }));
  }

  get arena() {
    const idx = Math.min(this.round, 3) - 1;
    return ARENA_BY_ROUND[idx];
  }

  plankAt(x) {
    const i = Math.floor((x - PLANK_FIRST_X) / PLANK_W);
    if (0 <= i && i < PLANK_COUNT) return this.planks[i];
    return null;
  }

  // A plank that can fall: solid or burning. Gone and falling planks
  // are already on their way down.
  looseEnough(plank) {
    return plank.state === 'solid' || plank.state === 'burning';
  }

  // Send one plank falling, with a random initial drop speed.
  dropPlank(plank) {
    const fallSpeed = range(this.rng, 0.4, 1.2);
    plank.state = 'falling';
    plank.vy = fallSpeed;
    plank.y = 0;
  }

  // A new round starts: planks outside the new arena burn and fall away,
  // a few survivors smoulder. The final round leaves three planks.
  startRound(round) {
    this.round = round;
    const arena = this.arena;
    this.planks.forEach((plank) => {
      const centre = plank.x + PLANK_W / 2;
      const outside = arena.min > centre || arena.max < centre;
      if (outside && this.looseEnough(plank)) {
        this.dropPlank(plank);
        return;
      }
      if (!outside && plank.state === 'solid' && chance(this.rng, 0.3)) {
        plank.state = 'burning';
      }
    });
  }

  // A heavy blow lands: shake planks near the impact loose.
  shakePlanksLoose(x, count) {
    const loose = [];
    let n = 0;
    while (n < count) {
      const dx = range(this.rng, -70, 70);
      const plank = this.plankAt(x + dx);
      if (plank !== null && this.looseEnough(plank)) {
        plank.y = 0;
        plank.vy = 0.8;
        plank.state = 'falling';
        loose.push(plank);
      }
      n += 1;
    }
    return loose;
  }

  // One new ember, if the air can hold it. The draws happen in the
  // order x, y, rise speed, drift, life, size.
  spawnEmber() {
    const ex = range(this.rng, 0, 1280);
    const ey = range(this.rng, LAVA_Y, 478);
    const evy = range(this.rng, -1.4, -0.5);
    const evx = range(this.rng, -0.3, 0.3);
    const elife = int(this.rng, 40, 110);
    const esize = range(this.rng, 1, 2.6);
    this.embers.push({ x: ex, y: ey, vy: evy, vx: evx, life: elife, size: esize });
  }

  update(tick) {
    this.planks.forEach((plank) => {
      const falling = plank.state === 'falling';
      const burning = plank.state === 'burning';
      if (falling) {
        plank.vy = plank.vy + 0.12;
        plank.y = plank.y + plank.vy;
        plank.wobble = plank.wobble + 0.12;
        if (120 < plank.y) plank.state = 'gone';
      }
      if (burning) {
        const sway = Math.sin(tick * 0.2 + plank.ember * 9);
        plank.wobble = sway * 1.5;
        const catches = chance(this.rng, 0.004);
        if (catches) {
          plank.state = 'falling';
          plank.vy = 1 / 2;
          plank.y = 0;
        }
      }
    });
    this.bubbles.forEach((bubble) => {
      bubble.y = bubble.y - bubble.speed;
      bubble.phase = bubble.phase + 0.05;
      if (LAVA_Y + 2 > bubble.y) {
        bubble.x = range(this.rng, 0, 1280);
        bubble.y = 478;
      }
    });
    // Rising embers drift up from the lava and the burning deck.
    if (this.embers.length < 90 && chance(this.rng, 0.7)) this.spawnEmber();
    let i = this.embers.length - 1;
    while (i >= 0) {
      const e = this.embers[i];
      e.x = e.x + e.vx;
      e.y = e.y + e.vy;
      e.life = e.life - 1;
      if (e.life <= 0 || 70 < this.embers.length) this.embers.splice(i, 1);
      i -= 1;
    }
    this.torches.forEach((torch) => {
      torch.flame = torch.flame + 0.35;
    });
  }

  deckTop() {
    return DECK_Y;
  }
}

export { Bridge };
