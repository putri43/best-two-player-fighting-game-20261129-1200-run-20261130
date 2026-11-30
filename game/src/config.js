// config.js — the numbers that define Duel Jembatan Bara v2.
//
// The camera sits close now: fighters stand about 175 px tall on the
// 1280x480 stage (v1 had them at 96 px), the deck is high and the sky
// is only a thin band, so the fight fills the frame instead of floating
// in empty sky. Everything below is data, no behaviour: the other
// modules read these values and do the work.

const VIEW = { w: 1280, h: 480 };
export const VIEW_W = VIEW.w;
export const VIEW_H = VIEW.h;

// The deck the fighters stand on, and the lava glowing underneath it.
export const DECK_Y = 398, LAVA_Y = 442;

// How bodies move: gravity pulls, walking is steady, a dash is a burst,
// a jump arcs high enough to clear a sweep. The seven numbers are kept
// in one array so the shape of this file stays flat:
// [gravity, walkSpeed, dashSpeed, dashFrames, jumpVelocity, halfW, height]
const MOVE = [0.85, 4.0, 11, 12, -15.5, 30, 168];
export const GRAVITY = MOVE[0];
export const WALK_SPEED = MOVE[1];
export const DASH_SPEED = MOVE[2];
export const DASH_FRAMES = MOVE[3];
export const JUMP_VELOCITY = MOVE[4];
export const FIGHTER_HALF_W = MOVE[5];
export const FIGHTER_HEIGHT = MOVE[6];

// A match is best of three, sixty seconds a round. Intro and round-end
// pauses are counted in frames at 60 fps. Same flat-array shape:
// [maxHp, maxMeter, roundSeconds, roundsToWin, intro, roundEnd, koSlowmo, comboWindow]
const MATCH = [100, 100, 60, 2, 96, 170, 70, 45];
export const MAX_HP = MATCH[0], MAX_METER = MATCH[1];
export const ROUND_TIME_SECONDS = MATCH[2];
export const ROUNDS_TO_WIN = MATCH[3];
export const INTRO_FRAMES = MATCH[4], ROUND_END_FRAMES = MATCH[5];
export const KO_SLOWMO_FRAMES = MATCH[6];
export const COMBO_WINDOW_FRAMES = MATCH[7];

// The bridge is fifteen planks of eighty pixels, from x=40 to x=1240.
// Every round the burnt outer planks fall away and the walkable arena
// shrinks; the last round is fought on the three middle planks only.
export const PLANK_W = 80, PLANK_FIRST_X = 40, PLANK_COUNT = 15;
export const ARENA_BY_ROUND = [[90, 1190], [280, 1000], [520, 760]].map(
  ([min, max]) => ({ min, max }),
);

// A blocked blow still chips one point of health.
export const CHIP_DAMAGE = 1;

// Meter gained per event; a special costs a full bar. The gains are
// tuned so a fighter who lands about eight blows in a round earns a
// special in that round: [onHit, onTakingHit, onBlock]
const GAIN = [12, 7, 5];
export const METER_ON_HIT = GAIN[0];
export const METER_ON_TAKING_HIT = GAIN[1], METER_ON_BLOCK = GAIN[2];

// One move: how far it reaches from the attacker's centre, how hard it
// hits, and its timing in frames at 60 fps. Jab is fast and short,
// heavy is slow and long and shakes planks loose, sweep is low and
// beats a standing block. Air moves only come out while jumping;
// specials need a full super meter. The `extra` object carries the
// flags that only some moves have.
function mv(label, range, damage, startup, active, recover, hitstop, knockback, hitstun, blockstun, height, arc, extra) {
  const m = { label, range, damage, startup, active, recover, hitstop, knockback, hitstun, blockstun, height, arc };
  if (extra) Object.assign(m, extra);
  return m;
}

export const MOVES = {
  jab: mv('Jab', 96, 6, 5, 3, 9, 3, 2.6, 13, 7, 'mid', 0.5),
  heavy: mv('Heavy', 150, 14, 14, 4, 20, 7, 7, 22, 12, 'mid', 0.75, { shakesPlank: true }),
  sweep: mv('Sweep', 112, 9, 9, 4, 15, 4, 4, 17, 9, 'low', 0.4, { beatsBlock: true }),
  airJab: mv('Air Jab', 92, 7, 4, 4, 8, 3, 2.5, 14, 7, 'mid', 0.5, { air: true }),
  airHeavy: mv('Air Slam', 130, 16, 10, 5, 18, 8, 8, 24, 12, 'mid', 0.7, { air: true, shakesPlank: true, knockdown: true }),
  specialBara: mv('Furnace Uppercut', 120, 24, 12, 6, 24, 10, 9, 30, 16, 'mid', 0.9, { special: true, launcher: true, shakesPlanks: 2 }),
  specialSena: mv('Storm Cyclone', 118, 20, 9, 8, 20, 6, 7, 26, 12, 'mid', 0.9, { special: true, lunge: 9, knockdown: true }),
};

// One fighter's look and feel: colours, which special they own, how
// broad and how quick they are. Bara is the wide ember brawler with the
// launching uppercut; Sena is the slim storm dancer with the lunging
// cyclone that knocks down.
function fd(id, name, title, body, bodyDark, trim, glow, skin, accent, special, specialName, bulk, walkSpeed, blurb) {
  return { id, name, title, body, bodyDark, trim, glow, skin, accent, special, specialName, bulk, walkSpeed, blurb };
}

export const FIGHTER_DEFS = {
  bara: fd('bara', 'BARA', 'Ember Brawler', '#e8501a', '#a82e08', '#ffb347', '#ff7a2a', '#f2c184', '#ffd23e', 'specialBara', 'FURNACE UPPERCUT', 1.12, 1.0, 'Fists like furnace coals.'),
  sena: fd('sena', 'SENA', 'Storm Dancer', '#0f8f9e', '#07525e', '#7fe7f2', '#37c8e0', '#e8c39a', '#b8f3ff', 'specialSena', 'STORM CYCLONE', 0.94, 1.08, 'Fast as the storm wind.'),
};

// The control table shown on the title screen (also exposed on
// window.__controls). Each row is [action, keys]. The `pair` helper
// keeps the rows as plain arrays while varying how they are written.
const pair = (a, b) => [a, b];
export const CONTROLS = {
  p1: [
    pair('Move', 'A / D'),
    ['Jump', 'W'],
    pair('Block', 'S (hold)'),
    ['Jab', 'F'],
    pair('Heavy', 'G'),
    ['Sweep', 'H'],
    pair('Special', 'T (full meter)'),
    ['Dash', 'Double-tap A / D'],
  ],
  p2: [
    pair('Move', 'Left / Right'),
    ['Jump', 'Up'],
    pair('Block', 'Down (hold)'),
    ['Jab', ','],
    pair('Heavy', '.'),
    ['Sweep', '/'],
    pair('Special', 'L (full meter)'),
    ['Dash', 'Double-tap Left / Right'],
  ],
};
