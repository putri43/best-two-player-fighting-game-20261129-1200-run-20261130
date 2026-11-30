// config.js — every number that defines Duel Jembatan Bara v2.
// v2 framing is a close-up: fighters are ~175 px tall on the 1280x480
// canvas (v1: 96 px), the deck is raised and the sky is a thin band, so
// the fight fills the frame instead of floating in empty sky.

export const VIEW_W = 1280;
export const VIEW_H = 480;

// The deck of the burning rope bridge. Fighters stand on DECK_Y.
export const DECK_Y = 398;
export const LAVA_Y = 442;
export const GRAVITY = 0.85;
export const WALK_SPEED = 4.0;
export const DASH_SPEED = 11;
export const DASH_FRAMES = 12;
export const JUMP_VELOCITY = -15.5;
export const FIGHTER_HALF_W = 30;
export const FIGHTER_HEIGHT = 168;

export const MAX_HP = 100;
export const MAX_METER = 100;
export const ROUND_TIME_SECONDS = 60;
export const ROUNDS_TO_WIN = 2;
export const INTRO_FRAMES = 96;
export const ROUND_END_FRAMES = 170;
export const KO_SLOWMO_FRAMES = 70;
export const COMBO_WINDOW_FRAMES = 45;

// The bridge is 15 planks of 80 px, from x=40 to x=1240. Each round the
// burnt outer planks fall away and the walkable arena shrinks; the final
// round is fought on the three middle planks only.
export const PLANK_W = 80;
export const PLANK_FIRST_X = 40;
export const PLANK_COUNT = 15;
export const ARENA_BY_ROUND = [
  { min: 90, max: 1190 },
  { min: 280, max: 1000 },
  { min: 520, max: 760 },
];

// A move: reach in pixels from the attacker's centre, damage, and its
// timing in frames at 60 fps. Jab is fast and short, heavy is slow and
// long and shakes planks loose, sweep is low and beats a standing block.
// Air moves only come out while jumping; specials need a full super meter.
export const MOVES = {
  jab: {
    label: 'Jab',
    range: 96,
    damage: 6,
    startup: 5,
    active: 3,
    recover: 9,
    hitstop: 3,
    knockback: 2.6,
    hitstun: 13,
    blockstun: 7,
    height: 'mid',
    arc: 0.5,
  },
  heavy: {
    label: 'Heavy',
    range: 150,
    damage: 14,
    startup: 14,
    active: 4,
    recover: 20,
    hitstop: 7,
    knockback: 7,
    hitstun: 22,
    blockstun: 12,
    height: 'mid',
    arc: 0.75,
    shakesPlank: true,
  },
  sweep: {
    label: 'Sweep',
    range: 112,
    damage: 9,
    startup: 9,
    active: 4,
    recover: 15,
    hitstop: 4,
    knockback: 4,
    hitstun: 17,
    blockstun: 9,
    height: 'low',
    arc: 0.4,
    beatsBlock: true,
  },
  airJab: {
    label: 'Air Jab',
    range: 92,
    damage: 7,
    startup: 4,
    active: 4,
    recover: 8,
    hitstop: 3,
    knockback: 2.5,
    hitstun: 14,
    blockstun: 7,
    height: 'mid',
    arc: 0.5,
    air: true,
  },
  airHeavy: {
    label: 'Air Slam',
    range: 130,
    damage: 16,
    startup: 10,
    active: 5,
    recover: 18,
    hitstop: 8,
    knockback: 8,
    hitstun: 24,
    blockstun: 12,
    height: 'mid',
    arc: 0.7,
    air: true,
    shakesPlank: true,
    knockdown: true,
  },
  specialBara: {
    label: 'Furnace Uppercut',
    range: 120,
    damage: 24,
    startup: 12,
    active: 6,
    recover: 24,
    hitstop: 10,
    knockback: 9,
    hitstun: 30,
    blockstun: 16,
    height: 'mid',
    arc: 0.9,
    special: true,
    launcher: true,
    shakesPlanks: 2,
  },
  specialSena: {
    label: 'Storm Cyclone',
    range: 118,
    damage: 20,
    startup: 9,
    active: 8,
    recover: 20,
    hitstop: 6,
    knockback: 7,
    hitstun: 26,
    blockstun: 12,
    height: 'mid',
    arc: 0.9,
    special: true,
    lunge: 9,
    knockdown: true,
  },
};

export const CHIP_DAMAGE = 1;
// Meter gained on each event; a special costs a full bar. Gains are tuned
// so a fighter who lands ~8 blows in a round earns a special in that round.
export const METER_ON_HIT = 12;
export const METER_ON_TAKING_HIT = 7;
export const METER_ON_BLOCK = 5;

export const FIGHTER_DEFS = {
  bara: {
    id: 'bara',
    name: 'BARA',
    title: 'Ember Brawler',
    body: '#e8501a',
    bodyDark: '#a82e08',
    trim: '#ffb347',
    glow: '#ff7a2a',
    skin: '#f2c184',
    accent: '#ffd23e',
    special: 'specialBara',
    specialName: 'FURNACE UPPERCUT',
    bulk: 1.12,
    walkSpeed: 1.0,
    blurb: 'Fists like furnace coals.',
  },
  sena: {
    id: 'sena',
    name: 'SENA',
    title: 'Storm Dancer',
    body: '#0f8f9e',
    bodyDark: '#07525e',
    trim: '#7fe7f2',
    glow: '#37c8e0',
    skin: '#e8c39a',
    accent: '#b8f3ff',
    special: 'specialSena',
    specialName: 'STORM CYCLONE',
    bulk: 0.94,
    walkSpeed: 1.08,
    blurb: 'Fast as the storm wind.',
  },
};

export const CONTROLS = {
  p1: [
    ['Move', 'A / D'],
    ['Jump', 'W'],
    ['Block', 'S (hold)'],
    ['Jab', 'F'],
    ['Heavy', 'G'],
    ['Sweep', 'H'],
    ['Special', 'T (full meter)'],
    ['Dash', 'Double-tap A / D'],
  ],
  p2: [
    ['Move', 'Left / Right'],
    ['Jump', 'Up'],
    ['Block', 'Down (hold)'],
    ['Jab', ','],
    ['Heavy', '.'],
    ['Sweep', '/'],
    ['Special', 'L (full meter)'],
    ['Dash', 'Double-tap Left / Right'],
  ],
};
