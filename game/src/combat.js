// combat.js — when a swing connects: range, block, chip damage, knockback,
// hit-stop, screen shake, and the planks a heavy blow shakes loose.
// It never draws; it reports what happened so the game can show it.

import { MOVES } from './config.js';

// One attack's live hitbox, in world coordinates.
export function attackBox(fighter) {
  if (!fighter.attackIsActive) return null;
  const move = MOVES[fighter.attack];
  const front = fighter.x + fighter.facing * fighter.halfW;
  return {
    x0: fighter.facing > 0 ? front : front - move.range,
    x1: fighter.facing > 0 ? front + move.range : front,
    yTop: fighter.y - fighter.height,
    yBot: fighter.y,
    height: move.height,
  };
}

// Do two fighters overlap closely enough to push apart?
export function bodiesOverlap(a, b) {
  return Math.abs(a.x - b.x) < a.halfW + b.halfW - 4;
}

// Try to land attacker's live swing on defender. Returns null when the
// swing is not live or out of reach, otherwise an outcome object:
// { kind: 'hit' | 'block' | 'sweep' | 'ko', damage, dir, move }.
export function resolveAttack(attacker, defender) {
  if (!attacker.attackIsActive || attacker.attackHit) return null;
  const move = MOVES[attacker.attack];
  const box = attackBox(attacker);
  if (!box) return null;

  const defFront = defender.x - defender.facing * defender.halfW;
  const defBack = defender.x + defender.facing * defender.halfW;
  const defMin = Math.min(defFront, defBack);
  const defMax = Math.max(defFront, defBack);
  const inReach = box.x1 >= defMin && box.x0 <= defMax;
  if (!inReach) return null;

  // A jumping defender can only be clipped by mid attacks.
  if (!defender.onGround && move.height === 'low') return null;
  // A grounded defender can only be clipped by an air move if the
  // attacker is actually above the deck (a jumping attack).
  if (move.air && attacker.onGround) return null;

  attacker.attackHit = true;
  const dir = attacker.facing;

  if (move.height === 'low' && move.beatsBlock) {
    const result = defender.takeSweep(move, dir);
    return { kind: result === 'ko' ? 'ko' : 'sweep', damage: move.damage, dir, move };
  }
  if (defender.blocking && defender.onGround) {
    const result = defender.takeBlock(move, dir);
    return { kind: result === 'ko' ? 'ko' : 'block', damage: 1, dir, move };
  }
  const result = defender.takeHit(move, dir);
  return { kind: result === 'ko' ? 'ko' : 'hit', damage: move.damage, dir, move };
}

// Push two overlapping fighters apart so they never stand inside one
// another. Returns nothing; adjusts x in place.
export function separateBodies(a, b) {
  if (!bodiesOverlap(a, b)) return;
  const overlap = a.halfW + b.halfW - 4 - Math.abs(a.x - b.x);
  const push = overlap / 2 + 0.5;
  if (a.x < b.x) {
    a.x -= push;
    b.x += push;
  } else {
    a.x += push;
    b.x -= push;
  }
}
