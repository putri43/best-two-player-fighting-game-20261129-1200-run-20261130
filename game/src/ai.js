// ai.js — the computer opponent: a small state machine that walks into
// range, picks a blow, sometimes blocks, sometimes jumps or dashes away.
// v2 reads the fight: it fires its special on a full meter, anti-airs a
// jumping foe, and punishes a whiffed swing. Seeded, so a demo match with
// the same seed plays the same way.

import { MOVES } from './config.js';
import { chance, pick, range } from './random.js';

// One decision per frame. Returns an input object like input.js does:
// { left, right, jump, block, jab, heavy, sweep, special, tapDir }.
export function decideAI(self, foe, rng, tick) {
  const input = {
    left: false,
    right: false,
    jump: false,
    block: false,
    jab: false,
    heavy: false,
    sweep: false,
    special: false,
    tapDir: 0,
  };
  if (self.busy || self.state === 'ko' || self.state === 'win') return input;

  const gap = foe.x - self.x;
  const dist = Math.abs(gap);
  const toward = gap > 0 ? 'right' : 'left';
  const away = gap > 0 ? 'left' : 'right';
  const foeAttacking = foe.state === 'attack' && foe.attackT < MOVES[foe.attack].startup + 2;
  const foeWhiffed =
    foe.state === 'attack' &&
    foe.attackT >= MOVES[foe.attack].startup + MOVES[foe.attack].active &&
    !foe.attackHit;
  const foeJumping = !foe.onGround && foe.y < 358;

  // A full meter in range: fire the special. It is the biggest swing
  // in the game and the AI should want it, not sit on it.
  if (self.meterFull && dist <= 170 && chance(rng, 0.6)) {
    input.special = true;
    return input;
  }

  // Anti-air: a foe jumping in gets met with a rising attack.
  if (foeJumping && dist < 190 && chance(rng, 0.5)) {
    if (self.onGround) input.jump = true;
    input.heavy = true;
    return input;
  }

  // Punish a whiffed swing: step in and take the free heavy.
  if (foeWhiffed && dist <= MOVES.heavy.range + 20 && chance(rng, 0.65)) {
    input.heavy = true;
    return input;
  }

  // React to an incoming blow: often block, sometimes jump over a sweep.
  if (foeAttacking && dist < 190) {
    if (foe.attack === 'sweep' && chance(rng, 0.45)) {
      input.jump = true;
      return input;
    }
    if (chance(rng, 0.55)) {
      input.block = true;
      return input;
    }
  }

  // In range: strike, with a pause between swings.
  if (dist <= MOVES.jab.range + 18) {
    if (chance(rng, 0.5)) {
      const move = pick(rng, ['jab', 'jab', 'heavy', 'sweep']);
      input[move] = true;
      return input;
    }
    if (chance(rng, 0.12)) {
      input.block = true;
      return input;
    }
    // Shuffle just outside jab range to bait a whiff.
    if (chance(rng, 0.3)) input[away] = true;
    return input;
  }

  // Mid range: heavy can reach, or walk in.
  if (dist <= MOVES.heavy.range + 10) {
    if (chance(rng, 0.3)) {
      input.heavy = true;
      return input;
    }
    input[toward] = true;
    return input;
  }

  // Far away: close the gap, sometimes with a dash or a hop.
  input[toward] = true;
  if (dist > 420 && chance(rng, 0.02)) {
    input.tapDir = toward === 'left' ? -1 : 1;
  }
  if (dist > 300 && chance(rng, 0.015)) input.jump = true;
  // Rarely hold back to make the match read, not rush.
  if (chance(rng, 0.02)) {
    input.left = false;
    input.right = false;
    input.block = true;
  }
  // Build meter on purpose sometimes: throw a long heavy from afar.
  if (dist > 260 && dist < 420 && chance(rng, 0.01)) input.heavy = true;
  return input;
}
