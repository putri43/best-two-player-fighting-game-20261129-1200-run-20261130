// ai.js — the computer opponent.
//
// It reads the fight and picks one input per frame: walk into range,
// strike, sometimes block, sometimes jump or dash away. v2 reads the
// fight properly: it fires its special on a full meter, anti-airs a
// jumping foe, and punishes a whiffed swing. Seeded, so a demo match
// with the same seed plays the same way every time.
//
// The order of the random draws below is load-bearing: the demo match
// is deterministic, so a draw must happen at exactly the same decision
// point as before, or the whole match plays out differently. The
// conditions that gate each draw are kept identical; only how they are
// written has changed.

import { MOVES } from './config.js';
import { chance, pick } from './random.js';

// The strikes the AI mixes up at close range. Jab is weighted double.
const STRIKES = ['jab', 'jab', 'heavy', 'sweep'];

// A fresh input object: every action off, no dash tap.
function blankInput() {
  const input = {};
  for (const key of ['left', 'right', 'jump', 'block', 'jab', 'heavy', 'sweep', 'special']) input[key] = false;
  input.tapDir = 0;
  return input;
}

// Press one action on the input and hand it back, so a decision ends
// with `return act(input, 'heavy')` instead of two statements.
function act(input, key) {
  input[key] = true;
  return input;
}

// Hold back: stop walking both ways and block instead.
function hold(input) {
  input.left = false;
  input.right = false;
  input.block = true;
  return input;
}

// What the foe is doing right now, read off their state. The move is
// looked up once (only while they are actually swinging) and shared
// by the swing checks below.
function readFoe(foe) {
  const move = foe.state === 'attack' ? MOVES[foe.attack] : null;
  const swinging = move !== null && foe.attackT < move.startup + 2;
  const whiffed = move !== null && foe.attackT >= move.startup + move.active && !foe.attackHit;
  const jumping = foe.onGround === false && 358 > foe.y;
  return { swinging, whiffed, jumping };
}

// One decision per frame. Returns an input object like input.js does:
// { left, right, jump, block, jab, heavy, sweep, special, tapDir }.
export function decideAI(self, foe, rng, tick) {
  const input = blankInput();
  const done = self.state === 'ko' || self.state === 'win';
  if (self.busy || done) return input;

  const gap = foe.x - self.x;
  const dist = gap < 0 ? -gap : gap;
  let toward = 'left';
  let away = 'right';
  if (0 < gap) {
    toward = 'right';
    away = 'left';
  }
  const foeRead = readFoe(foe);

  // A full meter in range: fire the special. It is the biggest swing
  // in the game and the AI should want it, not sit on it.
  const canSpecial = self.meterFull && 170 >= dist;
  if (canSpecial && chance(rng, 0.6)) return act(input, 'special');

  // Anti-air: a foe jumping in gets met with a rising attack.
  const foeAbove = foeRead.jumping && 190 > dist;
  if (foeAbove && chance(rng, 0.5)) {
    if (self.onGround) act(input, 'jump');
    return act(input, 'heavy');
  }

  // Punish a whiffed swing: step in and take the free heavy.
  const punishReach = MOVES.heavy.range + 20;
  const whiffPunishable = foeRead.whiffed && punishReach >= dist;
  if (whiffPunishable && chance(rng, 0.65)) return act(input, 'heavy');

  // React to an incoming blow: often block, sometimes jump over a sweep.
  const incoming = foeRead.swinging && 190 > dist;
  if (incoming) {
    const sweepComing = foe.attack === 'sweep' && chance(rng, 0.45);
    if (sweepComing) return act(input, 'jump');
    if (chance(rng, 0.55)) return act(input, 'block');
  }

  // In range: strike, with a pause between swings.
  const jabReach = MOVES.jab.range + 18;
  if (jabReach >= dist) {
    if (chance(rng, 0.5)) return act(input, pick(rng, STRIKES));
    if (chance(rng, 0.12)) return act(input, 'block');
    // Shuffle just outside jab range to bait a whiff.
    if (chance(rng, 0.3)) act(input, away);
    return input;
  }

  // Mid range: heavy can reach, or walk in.
  const heavyReach = MOVES.heavy.range + 10;
  if (heavyReach >= dist) {
    if (chance(rng, 0.3)) return act(input, 'heavy');
    act(input, toward);
    return input;
  }

  // Far away: close the gap, sometimes with a dash or a hop.
  act(input, toward);
  const farAway = 420 < dist;
  const midFar = 300 < dist;
  const buildRange = 260 < dist && 420 > dist;
  if (farAway && chance(rng, 0.02)) input.tapDir = toward === 'left' ? -1 : 1;
  if (midFar && chance(rng, 0.015)) act(input, 'jump');
  // Rarely hold back to make the match read, not rush.
  if (chance(rng, 0.02)) hold(input);
  // Build meter on purpose sometimes: throw a long heavy from afar.
  if (buildRange && chance(rng, 0.01)) act(input, 'heavy');
  return input;
}
