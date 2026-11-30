// render.js — everything the player sees, drawn on one canvas 2D: the
// gorge, the lava, the burning bridge, the two chunky fighters, the HUD
// with super meters and combo counter, and the title and end screens.
// All art is procedural; no images. v2 frames the fight as a close-up:
// fighters are ~175 px tall and the sky is a thin band, so the action
// fills the frame at contact-sheet scale.
//
// This file only draws. It never touches game state and never rolls
// dice, so the order of the canvas calls is the whole contract: the
// same calls in the same order paint the same frame. The code below
// is organised around small helpers and data tables, but every
// gradient stop, colour, coordinate and call order is unchanged.

import { DECK_Y, LAVA_Y, PLANK_W, VIEW_H, VIEW_W } from './config.js';

// ---- small canvas helpers ----------------------------------------------

// A filled circle.
function disc(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fill();
}

// A closed polygon from [x, y] points, filled.
function poly(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fill();
}

// A rounded rectangle path (fill or stroke afterwards). The four
// corners are walked in order, each arc turning into the next side.
function roundRect(ctx, x, y, w, h, r) {
  const startX = x + r;
  ctx.beginPath();
  ctx.moveTo(startX, y);
  const corners = [
    [x + w, y, x + w, y + h],
    [x + w, y + h, x, y + h],
    [x, y + h, x, y],
    [x, y, x + w, y],
  ];
  corners.forEach(([cx, cy, nx, ny]) => ctx.arcTo(cx, cy, nx, ny, r));
  ctx.closePath();
}

// A vertical gradient helper: stops are [offset, colour] pairs.
function vgrad(ctx, y0, y1, stops) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [off, colour] of stops) g.addColorStop(off, colour);
  return g;
}

// One straight limb: a thick round-capped line. The path is built
// first and the stroke style set just before stroking; the paint is
// the same either way.
function limb(ctx, x0, y0, x1, y1, width, color) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();
}

// ---- background -----------------------------------------------------------

// Cold stars high up, for depth against the ember sky.
const STARS = [
  { x: 120, y: 40, r: 1.6 }, { x: 300, y: 70, r: 1.2 }, { x: 520, y: 30, r: 1.8 }, { x: 700, y: 55, r: 1.2 },
  { x: 880, y: 30, r: 1.5 }, { x: 1160, y: 60, r: 1.4 }, { x: 420, y: 90, r: 1.1 }, { x: 980, y: 120, r: 1.2 },
];

// A flat [x0, y0, x1, y1, ...] list turned into [x, y] point pairs.
function pairs(flat) {
  const out = [];
  for (let i = 0; i < flat.length; i += 2) out.push([flat[i], flat[i + 1]]);
  return out;
}

// Distant cliff silhouettes on both banks, close and tall. Each layer
// draws its left bank then its right bank; the nearer layer is darker.
const CLIFF_LAYERS = [
  {
    colour: '#241028',
    left: [0, 190, 0, 110, 70, 70, 140, 130, 210, 80, 280, 190],
    right: [VIEW_W, 190, VIEW_W, 100, 1210, 60, 1140, 135, 1070, 85, 1000, 190],
  },
  {
    colour: '#1a0a20',
    left: [0, 190, 0, 150, 90, 120, 170, 165, 240, 140, 300, 190],
    right: [VIEW_W, 190, VIEW_W, 145, 1190, 115, 1110, 160, 1040, 135, 980, 190],
  },
];

// A radial gradient helper: stops are [offset, colour] pairs, centred
// on (x, y) with inner radius r0 and outer radius r1.
function radial(ctx, x, y, r0, r1, stops) {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  for (const [off, colour] of stops) g.addColorStop(off, colour);
  return g;
}

function drawSky(ctx, tick) {
  ctx.fillStyle = vgrad(ctx, 0, 190, [[0, '#1a0b2e'], [0.55, '#4a1636'], [1, '#8a2a1c']]);
  ctx.fillRect(0, 0, VIEW_W, 190);

  // A low ember sun.
  const sun = radial(ctx, 1040, 88, 8, 90, [[0, 'rgba(255, 214, 120, 0.95)'], [0.4, 'rgba(255, 140, 60, 0.55)'], [1, 'rgba(255, 120, 40, 0)']]);
  ctx.fillStyle = sun;
  ctx.fillRect(930, 0, 220, 190);

  drawStars(ctx);

  // Distant cliff silhouettes on both banks, close and tall, with a
  // nearer, darker cliff layer for depth.
  for (const layer of CLIFF_LAYERS) {
    ctx.fillStyle = layer.colour;
    poly(ctx, pairs(layer.left));
    poly(ctx, pairs(layer.right));
  }
}

// A few cold stars high up, for depth against the ember sky.
function drawStars(ctx) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  STARS.forEach((s) => disc(ctx, s.x, s.y, s.r));
}

// A filled ellipse.
function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawLava(ctx, bridge, tick) {
  ctx.fillStyle = vgrad(ctx, LAVA_Y, VIEW_H, [[0, '#ff8c1a'], [0.35, '#e83c0a'], [1, '#7a0e02']]);
  ctx.fillRect(0, LAVA_Y, VIEW_W, VIEW_H - LAVA_Y);

  // Slow lava waves.
  ctx.fillStyle = 'rgba(255, 200, 80, 0.5)';
  let x = 0;
  while (x < VIEW_W) {
    const phase = (x + tick * 1.4) * 0.02;
    const y = LAVA_Y + 4 + Math.sin(phase) * 3;
    ellipse(ctx, x + 20, y, 22, 4);
    x += 46;
  }
  // Bubbles rising through the flow.
  bridge.bubbles.forEach((bubble) => {
    ctx.fillStyle = 'rgba(255, 220, 130, 0.75)';
    disc(ctx, bubble.x, bubble.y, bubble.r);
  });
  // Rock spires rising from the lava, with an ember rim on the hot side.
  bridge.spires.forEach((spire) => {
    ctx.fillStyle = '#2c1420';
    poly(ctx, [
      [spire.x - spire.w / 2, LAVA_Y + 4],
      [spire.x - spire.w * 0.28, spire.top],
      [spire.x + spire.w * 0.18, spire.top + 12],
      [spire.x + spire.w / 2, LAVA_Y + 4],
    ]);
    ctx.strokeStyle = 'rgba(255, 140, 40, 0.55)';
    ctx.lineWidth = 2;
    const rimX0 = spire.x - spire.w * 0.28;
    const rimX1 = spire.x + spire.w * 0.18;
    ctx.beginPath();
    ctx.moveTo(rimX0, spire.top);
    ctx.lineTo(rimX1, spire.top + 12);
    ctx.stroke();
  });
  // Hot glow under the deck, stronger now so the lava reads from afar.
  ctx.fillStyle = vgrad(ctx, DECK_Y, LAVA_Y + 10, [[0, 'rgba(255, 120, 30, 0)'], [1, 'rgba(255, 110, 20, 0.6)']]);
  ctx.fillRect(0, DECK_Y, VIEW_W, LAVA_Y + 10 - DECK_Y);
}

// ---- bridge ---------------------------------------------------------------

// Rope rails sag between the banks.
function drawRails(ctx) {
  ctx.strokeStyle = '#8a6a3c';
  ctx.lineWidth = 6;
  const midX = VIEW_W / 2;
  [DECK_Y - 92, DECK_Y - 58].forEach((railY) => {
    const top = railY - 14;
    const sag = railY + 16;
    ctx.beginPath();
    ctx.moveTo(0, top);
    ctx.quadraticCurveTo(midX, sag, VIEW_W, top);
    ctx.stroke();
  });
}

// One bank torch: post, flame, and bright core.
function drawTorch(ctx, torch) {
  const tx = torch.x;
  const flick = Math.sin(torch.flame) * 4;
  const postY = DECK_Y - 118;
  ctx.fillStyle = '#3a2410';
  ctx.fillRect(tx - 5, postY, 10, 26);
  ctx.fillStyle = 'rgba(255, 140, 30, 0.9)';
  ctx.beginPath();
  ctx.moveTo(tx - 11, postY);
  const segs = [
    [tx - 6, DECK_Y - 146 - flick, tx, DECK_Y - 124],
    [tx + 6, DECK_Y - 148 - flick, tx + 11, DECK_Y - 118],
  ];
  segs.forEach(([cx, cy, x, y]) => ctx.quadraticCurveTo(cx, cy, x, y));
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 220, 120, 0.9)';
  disc(ctx, tx, DECK_Y - 122, 4);
}

// The deck colour depends on what the plank is doing.
function plankColour(state) {
  if (state === 'burning') return '#3a1c08';
  if (state === 'falling') return '#6e4416';
  return '#7d5222';
}

// A circle path (begin + arc), for stroking afterwards.
function circlePath(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

function drawPlank(ctx, plank, tick) {
  if (plank.state === 'gone') return;
  const y = DECK_Y + plank.y;
  const hw = PLANK_W / 2;
  const pw = PLANK_W - 6;
  ctx.save();
  ctx.translate(plank.x + hw, y + 10);
  ctx.rotate(plank.state === 'falling' ? plank.wobble * 0.12 : 0);
  ctx.fillStyle = plankColour(plank.state);
  ctx.fillRect(-hw + 3, -13, pw, 26);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(-hw + 3, 5, pw, 8);
  // Plank grain + nails.
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-hw + 8, -3);
  ctx.lineTo(hw - 8, -3);
  ctx.stroke();
  ctx.fillStyle = '#2c1a08';
  disc(ctx, -hw + 9, 0, 3);
  disc(ctx, hw - 9, 0, 3);
  if (plank.state === 'burning') drawPlankFlame(ctx, plank, tick);
  ctx.restore();
}

// Flame licks on a burning plank. The two curve segments are data so
// the flicker only has to be applied to the control points.
function drawPlankFlame(ctx, plank, tick) {
  ctx.fillStyle = 'rgba(255, 140, 30, 0.9)';
  const phase = tick * 0.5 + plank.ember * 20;
  const flick = Math.sin(phase) * 4;
  ctx.beginPath();
  ctx.moveTo(-18, -11);
  const segs = [[-10, -34 - flick, 0, -13], [10, -36 - flick, 18, -11]];
  segs.forEach(([cx, cy, x, y]) => ctx.quadraticCurveTo(cx, cy, x, y));
  ctx.closePath();
  ctx.fill();
}

function drawBridge(ctx, bridge, tick) {
  drawRails(ctx);
  // Rope posts and bank torches.
  ctx.fillStyle = '#5d3f1e';
  const postTop = DECK_Y - 120;
  [28, 1236].forEach((px) => ctx.fillRect(px, postTop, 16, 120));
  bridge.torches.forEach((torch) => drawTorch(ctx, torch));
  bridge.planks.forEach((plank) => drawPlank(ctx, plank, tick));
}

// The world without the fighters: sky, lava, bridge. Every screen
// starts from this, then adds its own layer on top.
function drawScene(ctx, game) {
  const bridge = game.bridge;
  const tick = game.tick;
  drawSky(ctx, tick);
  drawLava(ctx, bridge, tick);
  drawBridge(ctx, bridge, tick);
}

// ---- fighters ---------------------------------------------------------------

// Geometry every body part is drawn from. Local origin at the feet,
// +x is the direction the fighter faces.
function bodyGeom(fighter) {
  const h = fighter.height;
  const bulk = fighter.def.bulk;
  return {
    h,
    bulk,
    hipY: -h * 0.46,
    shoulderY: -h * 0.78,
    headR: 20 * bulk,
    fistY: -h * 0.78 + 22,
    armW: 16 * bulk,
  };
}

// The glowing aura behind a fighter while a special is live.
function drawSpecialGlow(ctx, fighter, feetX, feetY, h) {
  const arc = fighter.attackArc;
  if (!(arc && fighter.attack && fighter.attack.startsWith('special'))) return;
  const core = fighter.def.id === 'bara' ? 'rgba(255, 140, 40, 0.5)' : 'rgba(60, 210, 235, 0.5)';
  const glow = radial(ctx, feetX, feetY - h * 0.55, 10, 130, [[0, core], [1, 'rgba(255, 140, 40, 0)']]);
  ctx.fillStyle = glow;
  const gx = feetX - 130;
  const gy = feetY - h - 40;
  ctx.fillRect(gx, gy, 260, h + 80);
}

// The sweeping arc that shows an attack's reach, with speed lines and
// a bright tip where the blow lands.
// A partial arc path (begin + arc), for stroking afterwards.
function arcPath(ctx, x, y, r, a0, a1) {
  ctx.beginPath();
  ctx.arc(x, y, r, a0, a1);
}

function drawAttackArc(ctx, fighter, feetX, feetY, h, flip) {
  const arc = fighter.attackArc;
  if (!arc) return;
  const isBara = fighter.def.id === 'bara';
  const special = fighter.attack && fighter.attack.startsWith('special');
  const arcColour = isBara ? 'rgba(255, 122, 42, 0.7)' : 'rgba(55, 200, 224, 0.7)';
  const tipColour = isBara ? 'rgba(255, 190, 90, 0.95)' : 'rgba(160, 240, 255, 0.95)';
  const inner = arc.range - 26;
  const outer = arc.range - 6;
  const arcWidth = special ? 7 : 5;
  ctx.save();
  ctx.translate(feetX, feetY - h * 0.62);
  ctx.strokeStyle = arcColour;
  ctx.lineWidth = arcWidth;
  arcPath(ctx, 0, 0, arc.range, -arc.arc, arc.arc);
  ctx.stroke();
  // Speed lines along the arc.
  strokeAs(ctx, { color: 'rgba(255, 255, 255, 0.5)' }, 1, 2);
  [-arc.arc * 0.6, 0, arc.arc * 0.6].forEach((a) => {
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
    ctx.stroke();
  });
  ctx.fillStyle = tipColour;
  disc(ctx, flip * arc.range, 0, special ? 12 : 9);
  ctx.restore();
}

// Put the canvas in the fighter's frame: feet at the origin, +x facing.
function fighterFrame(ctx, feetX, feetY, bob, flip) {
  ctx.save();
  ctx.translate(feetX, feetY - bob);
  ctx.scale(flip, 1);
}

function drawFighter(ctx, fighter, tick) {
  const { def, height: h, facing: flip, x: feetX, y: feetY } = fighter;
  const phase = tick * 0.08 + fighter.side * 2;
  const bob = fighter.state === 'idle' ? Math.sin(phase) * 2 : 0;

  drawSpecialGlow(ctx, fighter, feetX, feetY, h);
  fighterFrame(ctx, feetX, feetY, bob, flip);

  const down = fighter.state === 'down' || fighter.state === 'ko';
  if (down) {
    // Lying flat on the deck, head toward the winner.
    drawFallen(ctx, fighter, h);
    ctx.restore();
    return;
  }

  const LEAN = { hit: -0.22, walk: 0.08 };
  const lean = LEAN[fighter.state] ?? 0;
  ctx.rotate(lean);
  drawBody(ctx, fighter, tick, fighter.state);
  ctx.restore();

  drawAttackArc(ctx, fighter, feetX, feetY, h, flip);
}

// A fighter lying flat on the deck, head toward the winner.
function drawFallen(ctx, fighter, h) {
  const drop = -h * 0.42;
  ctx.rotate(-Math.PI / 2);
  ctx.translate(0, drop);
  drawBody(ctx, fighter, 0, 'down');
}

// How far apart the feet stand, by state. A sweep plants them wide.
function legSpreadFor(state, attack) {
  if (state === 'jump') return 14;
  if (state === 'attack' && attack === 'sweep') return 34;
  return 10;
}

// Legs, boots and shorts. Legs use the body colour so they read against
// the dark deck (v1's dark legs vanished into the background).
function drawLegs(ctx, fighter, g, state) {
  const def = fighter.def;
  const walking = fighter.state === 'walk';
  const step = walking ? Math.sin(fighter.walkPhase) * 16 : 0;
  const legSpread = legSpreadFor(state, fighter.attack);
  limb(ctx, 0, g.hipY, -legSpread + step, -2, 18 * g.bulk, def.bodyDark);
  limb(ctx, 0, g.hipY, legSpread - step, -2, 18 * g.bulk, def.body);
  // Boots.
  ctx.fillStyle = '#2c1a08';
  ellipse(ctx, -legSpread + step, -4, 13 * g.bulk, 7);
  ellipse(ctx, legSpread - step, -4, 13 * g.bulk, 7);
  // Shorts: a dark band under the belt so the legs read as legs.
  ctx.fillStyle = def.bodyDark;
  const shortW = 34 * g.bulk;
  ctx.fillRect(-shortW / 2, g.hipY - 14, shortW, 14);
}

// Torso: a broad brawler's chest, or a dancer's slim one, with belt,
// sash and a bright chest emblem so it never reads as a flat slab.
function drawTorso(ctx, fighter, g) {
  const def = fighter.def;
  ctx.fillStyle = def.body;
  poly(ctx, [
    [-24 * g.bulk, g.shoulderY],
    [24 * g.bulk, g.shoulderY],
    [16 * g.bulk, g.hipY],
    [-16 * g.bulk, g.hipY],
  ]);
  // Chest shading.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  poly(ctx, [
    [-16 * g.bulk, g.hipY - 12],
    [16 * g.bulk, g.hipY - 12],
    [16 * g.bulk, g.hipY],
    [-16 * g.bulk, g.hipY],
  ]);
  // Belt / sash.
  ctx.fillStyle = def.trim;
  ctx.fillRect(-19 * g.bulk, g.hipY - 8, 38 * g.bulk, 9);
  ctx.fillStyle = def.accent;
  ctx.fillRect(-4, g.hipY - 8, 8, 9);
  // Chest emblem.
  ctx.fillStyle = def.accent;
  disc(ctx, 2, g.shoulderY + (g.hipY - g.shoulderY) * 0.45, 7 * g.bulk);
  ctx.fillStyle = def.bodyDark;
  disc(ctx, 2, g.shoulderY + (g.hipY - g.shoulderY) * 0.45, 3.5 * g.bulk);
}

// Head: skin, eyes, headband, and each fighter's hair.
function drawHead(ctx, fighter, g, tick) {
  const def = fighter.def;
  ctx.fillStyle = def.skin;
  disc(ctx, 6, g.shoulderY - g.headR - 4, g.headR);
  // Eyes: two dark dots on the facing side.
  ctx.fillStyle = '#1c0f08';
  disc(ctx, 13, g.shoulderY - g.headR - 6, 3);
  disc(ctx, 22, g.shoulderY - g.headR - 6, 3);
  // Headband.
  ctx.fillStyle = def.trim;
  const bandY = g.shoulderY - g.headR - 10;
  ctx.fillRect(6 - g.headR, bandY, g.headR * 2, 7);

  if (def.id === 'bara') {
    // Ember hair: big flame spikes.
    ctx.fillStyle = def.glow;
    poly(ctx, [
      [6 - g.headR, g.shoulderY - g.headR - 6],
      [-4, g.shoulderY - g.headR - 34],
      [6, g.shoulderY - g.headR - 18],
      [14, g.shoulderY - g.headR - 38],
      [24, g.shoulderY - g.headR - 16],
      [6 + g.headR, g.shoulderY - g.headR - 6],
    ]);
  } else {
    // Storm dancer: high ponytail + flowing scarf.
    ctx.fillStyle = def.bodyDark;
    disc(ctx, 6 - g.headR, g.shoulderY - g.headR - 10, 8);
    const phase = tick * 0.15 + fighter.side;
    const wave = Math.sin(phase) * 8;
    const y0 = g.shoulderY + 2;
    const y1 = g.shoulderY + 10 + wave;
    const y2 = g.shoulderY + 2 + wave;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.quadraticCurveTo(-26, y1, -42, y2);
    ctx.strokeStyle = def.trim;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

// One big fist, drawn as a disc in the trim colour.
function fist(ctx, fighter, g, x, y) {
  ctx.fillStyle = fighter.def.trim;
  disc(ctx, x, y, 12);
}

// Arms for each state. Fists are big circles, easy to read.
const ARM_POSES = {
  block(ctx, fighter, g) {
    const def = fighter.def;
    limb(ctx, -8, g.shoulderY + 6, 20, g.fistY - 8, g.armW, def.skin);
    limb(ctx, 8, g.shoulderY + 6, 24, g.fistY + 4, g.armW, def.skin);
    ctx.fillStyle = def.trim;
    disc(ctx, 22, g.fistY - 8, 12);
    disc(ctx, 26, g.fistY + 4, 12);
    // Block flash ring.
    if (fighter.flashT > 0) {
      const ringR = 16 + (6 - fighter.flashT);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 4;
      circlePath(ctx, 28, g.fistY - 2, ringR);
      ctx.stroke();
    }
  },

  attack(ctx, fighter, g) {
    const def = fighter.def;
    const move = fighter.attack;
    const MOVES = {
      jab(ctx2, f2, g2) {
        limb(ctx2, 10, g2.shoulderY + 8, 56, g2.fistY - 6, g2.armW, f2.def.skin);
        fist(ctx2, f2, g2, 58, g2.fistY - 6);
        limb(ctx2, -10, g2.shoulderY + 8, -4, g2.fistY + 14, g2.armW, f2.def.skin);
      },
      heavy(ctx2, f2, g2) {
        const early = f2.attackT < 14;
        const swing = early ? -1.0 : 0.55;
        const fx = 46 * Math.cos(swing);
        const fy = g2.fistY + 46 * Math.sin(swing);
        limb(ctx2, 10, g2.shoulderY + 8, 10 + fx, fy, g2.armW + 2, f2.def.skin);
        ctx2.fillStyle = f2.def.accent;
        disc(ctx2, 10 + fx, fy, 14);
        limb(ctx2, -10, g2.shoulderY + 8, -6, g2.fistY + 16, g2.armW, f2.def.skin);
      },
      sweep(ctx2, f2, g2) {
        // Sweep: low leg out, body crouched (crouch already applied).
        limb(ctx2, 0, g2.hipY, 52, -6, 14 * g2.bulk, f2.def.bodyDark);
        limb(ctx2, 10, g2.shoulderY + 8, 26, g2.fistY + 18, g2.armW, f2.def.skin);
      },
      specialBara(ctx2, f2, g2) {
        // Furnace uppercut: fist drives straight up, flame trail.
        limb(ctx2, 10, g2.shoulderY + 8, 22, g2.shoulderY - 52, g2.armW + 2, f2.def.skin);
        ctx2.fillStyle = f2.def.accent;
        disc(ctx2, 23, g2.shoulderY - 54, 14);
        ctx2.fillStyle = 'rgba(255, 140, 30, 0.85)';
        ctx2.beginPath();
        ctx2.moveTo(12, g2.shoulderY - 40);
        ctx2.quadraticCurveTo(20, g2.shoulderY - 70, 30, g2.shoulderY - 46);
        ctx2.quadraticCurveTo(24, g2.shoulderY - 30, 12, g2.shoulderY - 40);
        ctx2.closePath();
        ctx2.fill();
        limb(ctx2, -10, g2.shoulderY + 8, -8, g2.fistY + 16, g2.armW, f2.def.skin);
      },
      specialSena(ctx2, f2, g2) {
        // Storm cyclone: spinning — motion arcs around the body.
        ctx2.strokeStyle = f2.def.trim;
        ctx2.lineWidth = 6;
        const cy = g2.shoulderY - 10;
        ctx2.beginPath();
        ctx2.arc(0, cy, 44, 0.4, 2.4);
        ctx2.stroke();
        ctx2.beginPath();
        ctx2.arc(0, cy, 56, 3.4, 5.6);
        ctx2.stroke();
        limb(ctx2, 10, g2.shoulderY + 8, 44, g2.fistY - 10, g2.armW, f2.def.skin);
        limb(ctx2, -10, g2.shoulderY + 8, -34, g2.fistY + 6, g2.armW, f2.def.skin);
      },
    };
    const key = move === 'airJab' ? 'jab' : move === 'airHeavy' ? 'heavy' : move;
    const fn = MOVES[key];
    if (fn) fn(ctx, fighter, g);
  },

  win(ctx, fighter, g) {
    const def = fighter.def;
    limb(ctx, 10, g.shoulderY + 8, 28, g.shoulderY - 38, g.armW, def.skin);
    ctx.fillStyle = def.accent;
    disc(ctx, 29, g.shoulderY - 40, 12);
    limb(ctx, -10, g.shoulderY + 8, -20, g.fistY + 10, g.armW, def.skin);
  },

  jump(ctx, fighter, g) {
    const def = fighter.def;
    // Tucked legs, arms out for balance.
    limb(ctx, 10, g.shoulderY + 8, 30, g.fistY - 12, g.armW, def.skin);
    limb(ctx, -10, g.shoulderY + 8, -26, g.fistY - 4, g.armW, def.skin);
  },

  guard(ctx, fighter, g, tick) {
    const def = fighter.def;
    // Guard: big fists up.
    const guardBob = Math.sin(tick * 0.1 + fighter.side) * 3;
    limb(ctx, 10, g.shoulderY + 8, 28, g.fistY - 8 + guardBob, g.armW, def.skin);
    limb(ctx, -10, g.shoulderY + 8, 18, g.fistY + 8, g.armW, def.skin);
    ctx.fillStyle = def.trim;
    ctx.beginPath();
    ctx.arc(29, g.fistY - 8 + guardBob, 12, 0, Math.PI * 2);
    ctx.arc(19, g.fistY + 8, 12, 0, Math.PI * 2);
    ctx.fill();
  },
};

// A chunky fighter: broad torso, thick limbs, big head with a face.
// Local origin at the feet, +x is the direction the fighter faces.
function drawBody(ctx, fighter, tick, state) {
  const g = bodyGeom(fighter);
  const sweeping = state === 'attack' && fighter.attack === 'sweep';
  const crouch = sweeping ? 18 : 0;

  ctx.save();
  ctx.translate(0, crouch);

  drawLegs(ctx, fighter, g, state);
  drawTorso(ctx, fighter, g);
  drawHead(ctx, fighter, g, tick);

  // Arms depend on the state. Fists are big circles, easy to read.
  const pose = ARM_POSES[state] || ARM_POSES.guard;
  pose(ctx, fighter, g, tick);

  // Hit flash: a white overlay on the body for a frame or two.
  if (state === 'hit') {
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    poly(ctx, [
      [-24 * g.bulk, g.shoulderY],
      [24 * g.bulk, g.shoulderY],
      [16 * g.bulk, g.hipY],
      [-16 * g.bulk, g.hipY],
    ]);
  }

  ctx.restore();
}

// Rising embers from the lava and the burning deck.
function drawEmbers(ctx, bridge) {
  bridge.embers.forEach((e) => {
    ctx.fillStyle = 'rgba(255, 150, 50, 0.8)';
    const fade = Math.min(1, e.life / 60);
    ctx.globalAlpha = Math.max(0, fade);
    disc(ctx, e.x, e.y, e.size);
  });
  ctx.globalAlpha = 1;
}

// ---- particles -----------------------------------------------------------------

// Centre the canvas on a particle and spin it, for drawing.
function centred(ctx, p) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.spin);
}

// A stroke in the particle's colour, at its current fade.
function strokeAs(ctx, p, alpha, width) {
  ctx.strokeStyle = p.color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = width;
}

// One particle, by kind. Spark and ring are strokes, the rest are fills.
const PARTICLE_DRAW = {
  spark(ctx, p, alpha) {
    const tx = p.x - p.vx * 2.6;
    const ty = p.y - p.vy * 2.6;
    strokeAs(ctx, p, alpha, 3);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
  },
  ring(ctx, p, alpha) {
    strokeAs(ctx, p, alpha * 0.8, 4);
    circlePath(ctx, p.x, p.y, p.size);
    ctx.stroke();
  },
  debris(ctx, p, alpha) {
    const half = p.size / 2;
    ctx.fillStyle = p.color;
    ctx.globalAlpha = alpha;
    centred(ctx, p);
    ctx.fillRect(-half, -3, p.size, 6);
    ctx.restore();
  },
  star(ctx, p, alpha) {
    // Four-point star burst for specials.
    const s = p.size;
    ctx.fillStyle = p.color;
    ctx.globalAlpha = alpha;
    centred(ctx, p);
    ctx.beginPath();
    ctx.moveTo(0, -s);
    [[3, -3, s, 0], [3, 3, 0, s], [-3, 3, -s, 0], [-3, -3, 0, -s]].forEach(([cx, cy, x, y]) => {
      ctx.quadraticCurveTo(cx, cy, x, y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  },
  dot(ctx, p, alpha) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = alpha;
    disc(ctx, p.x, p.y, p.size);
  },
};

function drawParticle(ctx, p) {
  const alpha = Math.max(0, p.life / p.maxLife);
  const fn = PARTICLE_DRAW[p.kind] || PARTICLE_DRAW.dot;
  fn(ctx, p, alpha);
}

function drawParticles(ctx, particles) {
  particles.forEach((p) => drawParticle(ctx, p));
  ctx.globalAlpha = 1;
}

// A horizontal bar: dark shadow, dark track, then a gradient fill that
// drains from the left (or the right when flip is set). The track height
// h sets the rest: the shadow is h + 4 tall, the fill h - 4.
function hbar(ctx, o) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, o.x - 2, o.y - 2, o.w + 4, o.h + 4, o.radii[0]);
  ctx.fill();
  ctx.fillStyle = o.track;
  roundRect(ctx, o.x, o.y, o.w, o.h, o.radii[1]);
  ctx.fill();
  const fillW = Math.max(0, (o.w - 4) * Math.max(0, o.frac));
  const grad = ctx.createLinearGradient(o.x, 0, o.x + o.w, 0);
  for (const [off, colour] of o.stops) grad.addColorStop(off, colour);
  ctx.globalAlpha = o.pulse === undefined ? 1 : o.pulse;
  ctx.fillStyle = grad;
  const fx = o.flip ? o.x + o.w - 2 - fillW : o.x + 2;
  roundRect(ctx, fx, o.y + 2, fillW, o.h - 4, o.radii[2]);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawHealthBar(ctx, x, y, w, hp, maxHp, color, flip) {
  const frac = hp / maxHp;
  hbar(ctx, { x, y, w, h: 26, frac, track: '#3a0d08', stops: [[0, color], [1, '#ffd23e']], flip, radii: [5, 4, 3] });
  // Chip ticks every 25 HP.
  const tickGap = w / 4;
  [1, 2, 3].forEach((i) => {
    const tx = x + tickGap * i;
    limb(ctx, tx, y + 2, tx, y + 24, 1, 'rgba(0,0,0,0.5)');
  });
}

function drawMeterBar(ctx, x, y, w, meter, maxMeter, full, label, align, tick) {
  // Pulse from the game tick, not wall time, so a frozen pose renders
  // the same every time.
  const pulse = full ? 0.75 + 0.25 * Math.sin(tick * 0.12) : 1;
  hbar(ctx, { x, y, w, h: 10, frac: meter / maxMeter, track: '#241028', stops: [[0, '#ff9a3c'], [1, '#ffd23e']], flip: align === 'right', radii: [4, 3, 2], pulse });
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.fillStyle = full ? '#ffd23e' : 'rgba(255,255,255,0.65)';
  const right = align === 'right';
  const labelX = right ? x + w : x;
  ctx.textAlign = right ? 'right' : 'left';
  ctx.fillText(label, labelX, y + 26);
}

// One round pip: gold if that round was won, dim otherwise.
function roundPip(ctx, x, won) {
  ctx.fillStyle = won ? '#ffd23e' : 'rgba(255,255,255,0.25)';
  disc(ctx, x, 118, 9);
}

function drawHUD(ctx, game) {
  const [p1, p2] = game.fighters;
  ctx.textBaseline = 'alphabetic';
  // One config per side: name, colours, bar position, special label.
  const sides = [
    { f: p1, name: 'P1 · BARA', colour: '#ffb347', align: 'left', x: 24, barX: 24, barColour: '#e8501a', flip: false, ready: 'SUPER READY — press T: FURNACE UPPERCUT' },
    { f: p2, name: 'SENA · P2', colour: '#7fe7f2', align: 'right', x: VIEW_W - 24, barX: VIEW_W - 524, barColour: '#0f8f9e', flip: true, ready: 'SUPER READY — press L: STORM CYCLONE' },
  ];
  // Names.
  ctx.font = 'bold 24px Arial, sans-serif';
  sides.forEach((s) => {
    ctx.fillStyle = s.colour;
    ctx.textAlign = s.align;
    ctx.fillText(s.name, s.x, 32);
  });
  // Health bars.
  sides.forEach((s) => drawHealthBar(ctx, s.barX, 42, 500, s.f.hp, 100, s.barColour, s.flip));
  // Super meters.
  sides.forEach((s) => drawMeterBar(ctx, s.barX, 78, 500, s.f.meter, 100, s.f.meterFull, s.f.meterFull ? s.ready : 'SUPER', s.align, game.tick));
  // Round pips.
  [0, 1].forEach((i) => {
    roundPip(ctx, 40 + i * 28, i < p1.wins);
    roundPip(ctx, VIEW_W - 40 - i * 28, i < p2.wins);
  });
  // Timer.
  const cx = VIEW_W / 2;
  const seconds = String(Math.max(0, Math.ceil(game.timerSeconds)));
  const lowTime = game.timerSeconds <= 10;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  disc(ctx, cx, 60, 32);
  ctx.fillStyle = lowTime ? '#ff5a3c' : '#ffffff';
  ctx.font = 'bold 32px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(seconds, cx, 72);
  // Round label.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillText('ROUND ' + game.round, cx, 108);
  // Combo counter: whoever is landing hits in a row. Hidden while any
  // banner is up (ROUND / FIGHT! / K.O. / special name), so the two big
  // texts never collide on the same frame.
  const bannerUp = game.phase !== 'fight' || game.specialBannerT > 0;
  const comboFighter = bannerUp ? null : pickCombo(p1, p2);
  if (comboFighter) {
    const hits = comboFighter.combo + ' HITS!';
    ctx.font = 'bold 40px Arial, sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillText(hits, cx + 3, 163);
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(hits, cx, 160);
  }
}

// Whoever is landing hits in a row (2 or more), or nobody.
function pickCombo(p1, p2) {
  if (p1.combo >= 2) return p1;
  if (p2.combo >= 2) return p2;
  return null;
}

// ---- banners ---------------------------------------------------------------------

// Big centre text with a dark offset shadow, and an optional subtitle.
function banner(ctx, main, sub, color) {
  ctx.textAlign = 'center';
  const cx = VIEW_W / 2;
  ctx.font = 'bold 66px Arial, sans-serif';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillText(main, cx + 3, 203);
  ctx.fillStyle = color;
  ctx.fillText(main, cx, 200);
  if (!sub) return;
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(sub, cx, 238);
}

// ---- screens ----------------------------------------------------------------------

// One menu button: orange fill, gold outline, white label.
function drawButton(ctx, b, labelY) {
  const { x, y, w, h } = b;
  ctx.fillStyle = '#e8501a';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 8);
  ctx.stroke();
  const cx = x + w / 2;
  const ly = y + labelY;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px Arial, sans-serif';
  ctx.fillText(b.label, cx, ly);
}

// One menu button, built from its id, label and position.
const btn = (id, label, x, y, w, h) => ({ id, label, x, y, w, h });

const TITLE_BUTTONS = [
  btn('cpu', 'VS CPU  (P1 vs AI)', 290, 204, 340, 46),
  btn('versus', '2 PLAYERS  (local)', 650, 204, 340, 46),
  btn('demo', 'DEMO  (AI vs AI)', 470, 260, 340, 46),
];

// Controls, one column per player; the two columns share a row.
const P1_CONTROLS = [
  'Move  A / D',
  'Jump  W',
  'Block  S (hold)',
  'Jab  F · Heavy  G · Sweep  H',
  'Special  T (full meter)',
  'Dash: double-tap A / D',
];
const P2_CONTROLS = [
  'Move  ← / →',
  'Jump  ↑',
  'Block  ↓ (hold)',
  'Jab  , · Heavy  . · Sweep  /',
  'Special  L (full meter)',
  'Dash: double-tap ← / →',
];

// The title block: one line per row, drawn in order.
const TITLE_LINES = [
  { font: 'bold 62px Arial, sans-serif', colour: '#ffb347', text: 'DUEL JEMBATAN BARA', y: 92 },
  { font: 'bold 26px Arial, sans-serif', colour: '#7fe7f2', text: '— EMBER BRIDGE DUEL —', y: 126 },
  { font: '16px Arial, sans-serif', colour: '#ffffff', text: 'Two fighters. One burning rope bridge over lava. The bridge narrows every round.', y: 156 },
  { font: 'bold 15px Arial, sans-serif', colour: '#ffd23e', text: 'Super meter · special moves · combos · air attacks', y: 180 },
];

// The fighters posing on the bridge, with particles and embers.
function drawFightersLayer(ctx, game) {
  game.fighters.forEach((f) => drawFighter(ctx, f, game.tick));
  drawParticles(ctx, game.particles);
  drawEmbers(ctx, game.bridge);
}

// Particles and embers on their own, for screens that pose the
// fighters elsewhere.
function drawEffectsLayer(ctx, game) {
  drawParticles(ctx, game.particles);
  drawEmbers(ctx, game.bridge);
}

export function drawTitle(ctx, game) {
  drawScene(ctx, game);
  // The two fighters posing big on the bridge.
  drawFightersLayer(ctx, game);

  const veil = 'rgba(10, 4, 18, 0.42)';
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  TITLE_LINES.forEach((line) => {
    ctx.font = line.font;
    ctx.fillStyle = line.colour;
    ctx.fillText(line.text, VIEW_W / 2, line.y);
  });

  // Buttons.
  TITLE_BUTTONS.forEach((b) => drawButton(ctx, b, 30));
  game.buttons.set(TITLE_BUTTONS);

  // Controls, two columns.
  ctx.font = 'bold 14px Arial, sans-serif';
  ctx.textAlign = 'left';
  [['P1 — BARA (red)', '#ffb347', 290], ['P2 — SENA (teal)', '#7fe7f2', 650]].forEach(([text, colour, x]) => {
    ctx.fillStyle = colour;
    ctx.fillText(text, x, 336);
  });
  ctx.font = '13px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  P1_CONTROLS.forEach((text, i) => {
    ctx.fillText(text, 290, 358 + i * 18);
    ctx.fillText(P2_CONTROLS[i], 650, 358 + i * 18);
  });
  drawTitleFooter(ctx);
}

// The footer line at the bottom of the title screen.
function drawTitleFooter(ctx) {
  const cx = VIEW_W / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '13px Arial, sans-serif';
  ctx.fillText('Best of 3 rounds · 60 seconds a round · Heavy blows shake planks loose', cx, 466);
}

const END_BUTTONS = [
  btn('rematch', 'REMATCH', 390, 240, 220, 48),
  btn('title', 'TITLE SCREEN', 670, 240, 220, 48),
];

// Pose one fighter for the end screen, draw it, then put it back
// where it was.
function poseFighter(ctx, fighter, x, facing, state, tick) {
  const saved = { x: fighter.x, facing: fighter.facing, state: fighter.state };
  fighter.x = x;
  fighter.facing = facing;
  fighter.state = state;
  drawFighter(ctx, fighter, tick);
  fighter.x = saved.x;
  fighter.facing = saved.facing;
  fighter.state = saved.state;
}

export function drawMatchEnd(ctx, game) {
  drawScene(ctx, game);
  drawEffectsLayer(ctx, game);
  ctx.fillStyle = 'rgba(10, 4, 18, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const winner = game.matchWinner;
  const loser = game.fighters[0] === winner ? game.fighters[1] : game.fighters[0];
  // The winner poses and the loser lies flat, flanking the buttons.
  poseFighter(ctx, loser, 980, -1, 'down', game.tick);
  poseFighter(ctx, winner, 220, 1, 'win', game.tick);
  const winColour = winner.def.id === 'bara' ? '#ffb347' : '#7fe7f2';
  const headline = winner.def.name + ' WINS THE DUEL';
  const score = game.fighters[0].wins + ' – ' + game.fighters[1].wins;
  const scoreline = winner.def.name + ' takes the bridge ' + score + '  ·  ' + winner.def.title;
  ctx.textAlign = 'center';
  ctx.font = 'bold 56px Arial, sans-serif';
  ctx.fillStyle = winColour;
  ctx.fillText(headline, VIEW_W / 2, 148);
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(scoreline, VIEW_W / 2, 188);
  END_BUTTONS.forEach((b) => drawButton(ctx, b, 31));
  game.buttons.set(END_BUTTONS);
  drawEndFooter(ctx);
}

// The credit line at the bottom of the end screen.
function drawEndFooter(ctx) {
  const cx = VIEW_W / 2;
  ctx.font = '14px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText('Duel Jembatan Bara — Ember Bridge Duel · a make.fun entry', cx, 340);
}

// ---- main draw -------------------------------------------------------------------

// The big centre text for the current phase: ROUND / FIGHT!, K.O. /
// TIME UP, or the name of a special that just landed.
function drawPhaseBanner(ctx, game) {
  if (game.phase === 'intro') {
    const sub = game.round === 3 ? 'The last three planks' : 'The bridge burns narrower';
    if (game.introT < 48) banner(ctx, 'ROUND ' + game.round, sub, '#ffd23e');
    else banner(ctx, 'FIGHT!', '', '#ff5a3c');
    return;
  }
  if (game.phase === 'roundEnd') {
    const ko = game.roundEndReason === 'ko';
    const main = ko ? 'K.O.!' : 'TIME UP';
    const sub = ko ? game.roundWinner.def.name + ' takes the round' : game.roundWinner.def.name + ' leads on health';
    const colour = ko ? '#ff5a3c' : '#ffd23e';
    banner(ctx, main, sub, colour);
    return;
  }
  if (game.specialBannerT > 0) banner(ctx, game.specialBanner, game.specialBannerSub, '#ffd23e');
}

// Screen shake offset for this tick: deterministic wobble, so a frozen
// screenshot pose renders the same every time.
function shakeOffset(game) {
  const shake = game.shake;
  if (shake <= 0) return [0, 0];
  return [Math.sin(game.tick * 1.7) * shake, Math.cos(game.tick * 2.3) * shake * 0.7];
}

// After the fighters: particles, embers, then the HUD on top.
function finishScene(ctx, game) {
  drawEffectsLayer(ctx, game);
  ctx.restore();
  drawHUD(ctx, game);
}

export function drawGame(ctx, game) {
  const [ox, oy] = shakeOffset(game);
  ctx.save();
  ctx.translate(ox, oy);

  drawScene(ctx, game);

  // Draw the farther fighter first so the nearer one overlaps correctly.
  const ordered = [...game.fighters].sort((a, b) => b.x - a.x);
  drawFighter(ctx, ordered[0], game.tick);
  drawFighter(ctx, ordered[1], game.tick);
  finishScene(ctx, game);
  drawPhaseBanner(ctx, game);
}
