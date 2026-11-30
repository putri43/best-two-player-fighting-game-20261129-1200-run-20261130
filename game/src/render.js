// render.js — everything the player sees, drawn on one canvas 2D:
// the gorge, the lava, the burning bridge, the two chunky fighters,
// the HUD with super meters and combo counter, and the title and end
// screens. All art is procedural; no images. v2 frames the fight as a
// close-up: fighters are ~175 px tall and the sky is a thin band, so
// the action fills the frame at contact-sheet scale.

import { DECK_Y, LAVA_Y, PLANK_W, VIEW_H, VIEW_W } from './config.js';

// ---- helpers -----------------------------------------------------------

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function limb(ctx, x0, y0, x1, y1, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

// ---- background ---------------------------------------------------------

function drawSky(ctx, tick) {
  const sky = ctx.createLinearGradient(0, 0, 0, 190);
  sky.addColorStop(0, '#1a0b2e');
  sky.addColorStop(0.55, '#4a1636');
  sky.addColorStop(1, '#8a2a1c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, 190);

  // A low ember sun.
  const sun = ctx.createRadialGradient(1040, 88, 8, 1040, 88, 90);
  sun.addColorStop(0, 'rgba(255, 214, 120, 0.95)');
  sun.addColorStop(0.4, 'rgba(255, 140, 60, 0.55)');
  sun.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(930, 0, 220, 190);

  // A few cold stars high up, for depth against the ember sky.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  for (const [sx, sy, sr] of [[120, 40, 1.6], [300, 70, 1.2], [520, 30, 1.8], [700, 55, 1.2], [880, 30, 1.5], [1160, 60, 1.4], [420, 90, 1.1], [980, 120, 1.2]]) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant cliff silhouettes on both banks, close and tall.
  ctx.fillStyle = '#241028';
  ctx.beginPath();
  ctx.moveTo(0, 190);
  ctx.lineTo(0, 110);
  ctx.lineTo(70, 70);
  ctx.lineTo(140, 130);
  ctx.lineTo(210, 80);
  ctx.lineTo(280, 190);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(VIEW_W, 190);
  ctx.lineTo(VIEW_W, 100);
  ctx.lineTo(1210, 60);
  ctx.lineTo(1140, 135);
  ctx.lineTo(1070, 85);
  ctx.lineTo(1000, 190);
  ctx.closePath();
  ctx.fill();
  // A nearer, darker cliff layer for depth.
  ctx.fillStyle = '#1a0a20';
  ctx.beginPath();
  ctx.moveTo(0, 190);
  ctx.lineTo(0, 150);
  ctx.lineTo(90, 120);
  ctx.lineTo(170, 165);
  ctx.lineTo(240, 140);
  ctx.lineTo(300, 190);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(VIEW_W, 190);
  ctx.lineTo(VIEW_W, 145);
  ctx.lineTo(1190, 115);
  ctx.lineTo(1110, 160);
  ctx.lineTo(1040, 135);
  ctx.lineTo(980, 190);
  ctx.closePath();
  ctx.fill();
}

function drawLava(ctx, bridge, tick) {
  const lava = ctx.createLinearGradient(0, LAVA_Y, 0, VIEW_H);
  lava.addColorStop(0, '#ff8c1a');
  lava.addColorStop(0.35, '#e83c0a');
  lava.addColorStop(1, '#7a0e02');
  ctx.fillStyle = lava;
  ctx.fillRect(0, LAVA_Y, VIEW_W, VIEW_H - LAVA_Y);

  // Slow lava waves.
  ctx.fillStyle = 'rgba(255, 200, 80, 0.5)';
  for (let x = 0; x < VIEW_W; x += 46) {
    const y = LAVA_Y + 4 + Math.sin((x + tick * 1.4) * 0.02) * 3;
    ctx.beginPath();
    ctx.ellipse(x + 20, y, 22, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Bubbles rising through the flow.
  for (const bubble of bridge.bubbles) {
    ctx.fillStyle = 'rgba(255, 220, 130, 0.75)';
    ctx.beginPath();
    ctx.arc(bubble.x, bubble.y, bubble.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Rock spires rising from the lava, with an ember rim on the hot side.
  for (const spire of bridge.spires) {
    ctx.fillStyle = '#2c1420';
    ctx.beginPath();
    ctx.moveTo(spire.x - spire.w / 2, LAVA_Y + 4);
    ctx.lineTo(spire.x - spire.w * 0.28, spire.top);
    ctx.lineTo(spire.x + spire.w * 0.18, spire.top + 12);
    ctx.lineTo(spire.x + spire.w / 2, LAVA_Y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 140, 40, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(spire.x - spire.w * 0.28, spire.top);
    ctx.lineTo(spire.x + spire.w * 0.18, spire.top + 12);
    ctx.stroke();
  }
  // Hot glow under the deck, stronger now so the lava reads from afar.
  const glow = ctx.createLinearGradient(0, DECK_Y, 0, LAVA_Y + 10);
  glow.addColorStop(0, 'rgba(255, 120, 30, 0)');
  glow.addColorStop(1, 'rgba(255, 110, 20, 0.6)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, DECK_Y, VIEW_W, LAVA_Y + 10 - DECK_Y);
}

// ---- bridge ---------------------------------------------------------------

function drawBridge(ctx, bridge, tick) {
  // Rope rails, sagging between the banks.
  ctx.strokeStyle = '#8a6a3c';
  ctx.lineWidth = 6;
  for (const railY of [DECK_Y - 92, DECK_Y - 58]) {
    ctx.beginPath();
    ctx.moveTo(0, railY - 14);
    ctx.quadraticCurveTo(VIEW_W / 2, railY + 16, VIEW_W, railY - 14);
    ctx.stroke();
  }
  // Rope posts and bank torches.
  ctx.fillStyle = '#5d3f1e';
  ctx.fillRect(28, DECK_Y - 120, 16, 120);
  ctx.fillRect(1236, DECK_Y - 120, 16, 120);
  for (const torch of bridge.torches) {
    const flick = Math.sin(torch.flame) * 4;
    ctx.fillStyle = '#3a2410';
    ctx.fillRect(torch.x - 5, DECK_Y - 118, 10, 26);
    ctx.fillStyle = 'rgba(255, 140, 30, 0.9)';
    ctx.beginPath();
    ctx.moveTo(torch.x - 11, DECK_Y - 118);
    ctx.quadraticCurveTo(torch.x - 6, DECK_Y - 146 - flick, torch.x, DECK_Y - 124);
    ctx.quadraticCurveTo(torch.x + 6, DECK_Y - 148 - flick, torch.x + 11, DECK_Y - 118);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 220, 120, 0.9)';
    ctx.beginPath();
    ctx.arc(torch.x, DECK_Y - 122, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const plank of bridge.planks) {
    if (plank.state === 'gone') continue;
    const wobble = plank.state === 'falling' ? Math.sin(plank.wobble) * 6 : plank.wobble;
    const y = DECK_Y + plank.y;
    ctx.save();
    ctx.translate(plank.x + PLANK_W / 2, y + 10);
    ctx.rotate(plank.state === 'falling' ? plank.wobble * 0.12 : 0);
    if (plank.state === 'burning') {
      ctx.fillStyle = '#3a1c08';
    } else if (plank.state === 'falling') {
      ctx.fillStyle = '#6e4416';
    } else {
      ctx.fillStyle = '#7d5222';
    }
    ctx.fillRect(-PLANK_W / 2 + 3, -13, PLANK_W - 6, 26);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(-PLANK_W / 2 + 3, 5, PLANK_W - 6, 8);
    // Plank grain + nails.
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-PLANK_W / 2 + 8, -3);
    ctx.lineTo(PLANK_W / 2 - 8, -3);
    ctx.stroke();
    ctx.fillStyle = '#2c1a08';
    ctx.beginPath();
    ctx.arc(-PLANK_W / 2 + 9, 0, 3, 0, Math.PI * 2);
    ctx.arc(PLANK_W / 2 - 9, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    if (plank.state === 'burning') {
      // Flame licks on a burning plank.
      ctx.fillStyle = 'rgba(255, 140, 30, 0.9)';
      const flick = Math.sin(tick * 0.5 + plank.ember * 20) * 4;
      ctx.beginPath();
      ctx.moveTo(-18, -11);
      ctx.quadraticCurveTo(-10, -34 - flick, 0, -13);
      ctx.quadraticCurveTo(10, -36 - flick, 18, -11);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    void wobble;
  }
}

// ---- fighters ---------------------------------------------------------------

function drawFighter(ctx, fighter, tick) {
  const def = fighter.def;
  const h = fighter.height;
  const flip = fighter.facing;
  const feetX = fighter.x;
  const feetY = fighter.y;
  const bob = fighter.state === 'idle' ? Math.sin(tick * 0.08 + fighter.side * 2) * 2 : 0;

  // Special glow behind the fighter while the special is live.
  const arc = fighter.attackArc;
  if (arc && fighter.attack && fighter.attack.startsWith('special')) {
    const glow = ctx.createRadialGradient(feetX, feetY - h * 0.55, 10, feetX, feetY - h * 0.55, 130);
    glow.addColorStop(0, fighter.def.id === 'bara' ? 'rgba(255, 140, 40, 0.5)' : 'rgba(60, 210, 235, 0.5)');
    glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(feetX - 130, feetY - h - 40, 260, h + 80);
  }

  ctx.save();
  ctx.translate(feetX, feetY - bob);
  ctx.scale(flip, 1);

  if (fighter.state === 'down' || fighter.state === 'ko') {
    // Lying flat on the deck, head toward the winner.
    ctx.rotate(-Math.PI / 2);
    ctx.translate(0, -h * 0.42);
    drawBody(ctx, fighter, 0, 'down');
    ctx.restore();
    return;
  }

  const lean = fighter.state === 'hit' ? -0.22 : fighter.state === 'walk' ? 0.08 : 0;
  ctx.rotate(lean);
  drawBody(ctx, fighter, tick, fighter.state);
  ctx.restore();

  // Attack reach arc: a thick translucent sweep showing the blow's range.
  if (arc) {
    ctx.save();
    ctx.translate(feetX, feetY - h * 0.62);
    const special = fighter.attack && fighter.attack.startsWith('special');
    ctx.strokeStyle = fighter.def.id === 'bara' ? 'rgba(255, 122, 42, 0.7)' : 'rgba(55, 200, 224, 0.7)';
    ctx.lineWidth = special ? 7 : 5;
    ctx.beginPath();
    ctx.arc(0, 0, arc.range, -arc.arc, arc.arc);
    ctx.stroke();
    // Speed lines along the arc.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 2;
    for (const a of [-arc.arc * 0.6, 0, arc.arc * 0.6]) {
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (arc.range - 26), Math.sin(a) * (arc.range - 26));
      ctx.lineTo(Math.cos(a) * (arc.range - 6), Math.sin(a) * (arc.range - 6));
      ctx.stroke();
    }
    ctx.fillStyle = fighter.def.id === 'bara' ? 'rgba(255, 190, 90, 0.95)' : 'rgba(160, 240, 255, 0.95)';
    ctx.beginPath();
    ctx.arc(flip * arc.range, 0, special ? 12 : 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// A chunky fighter: broad torso, thick limbs, big head with a face.
// Local origin at the feet, +x is the direction the fighter faces.
function drawBody(ctx, fighter, tick, state) {
  const def = fighter.def;
  const h = fighter.height;
  const bulk = def.bulk;
  const hipY = -h * 0.46;
  const shoulderY = -h * 0.78;
  const headR = 20 * bulk;
  const crouch = state === 'attack' && fighter.attack === 'sweep' ? 18 : 0;

  ctx.save();
  ctx.translate(0, crouch);

  // Legs: thick, in the fighter's own body colour so they read against
  // the dark deck (v1's dark legs vanished into the background).
  const step = fighter.state === 'walk' ? Math.sin(fighter.walkPhase) * 16 : 0;
  const legSpread = state === 'jump' ? 14 : state === 'attack' && fighter.attack === 'sweep' ? 34 : 10;
  limb(ctx, 0, hipY, -legSpread + step, -2, 18 * bulk, def.bodyDark);
  limb(ctx, 0, hipY, legSpread - step, -2, 18 * bulk, def.body);
  // Boots.
  ctx.fillStyle = '#2c1a08';
  ctx.beginPath();
  ctx.ellipse(-legSpread + step, -4, 13 * bulk, 7, 0, 0, Math.PI * 2);
  ctx.ellipse(legSpread - step, -4, 13 * bulk, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Shorts: a dark band under the belt so the legs read as legs.
  ctx.fillStyle = def.bodyDark;
  ctx.fillRect(-17 * bulk, hipY - 14, 34 * bulk, 14);

  // Torso: a broad brawler's chest, or a dancer's slim one.
  ctx.fillStyle = def.body;
  ctx.beginPath();
  ctx.moveTo(-24 * bulk, shoulderY);
  ctx.lineTo(24 * bulk, shoulderY);
  ctx.lineTo(16 * bulk, hipY);
  ctx.lineTo(-16 * bulk, hipY);
  ctx.closePath();
  ctx.fill();
  // Chest shading.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.moveTo(-16 * bulk, hipY - 12);
  ctx.lineTo(16 * bulk, hipY - 12);
  ctx.lineTo(16 * bulk, hipY);
  ctx.lineTo(-16 * bulk, hipY);
  ctx.closePath();
  ctx.fill();
  // Belt / sash.
  ctx.fillStyle = def.trim;
  ctx.fillRect(-19 * bulk, hipY - 8, 38 * bulk, 9);
  ctx.fillStyle = def.accent;
  ctx.fillRect(-4, hipY - 8, 8, 9);
  // Chest emblem: a bright disc so the torso never reads as a flat slab.
  ctx.fillStyle = def.accent;
  ctx.beginPath();
  ctx.arc(2, shoulderY + (hipY - shoulderY) * 0.45, 7 * bulk, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = def.bodyDark;
  ctx.beginPath();
  ctx.arc(2, shoulderY + (hipY - shoulderY) * 0.45, 3.5 * bulk, 0, Math.PI * 2);
  ctx.fill();

  // Head.
  ctx.fillStyle = def.skin;
  ctx.beginPath();
  ctx.arc(6, shoulderY - headR - 4, headR, 0, Math.PI * 2);
  ctx.fill();
  // Eyes: two dark dots on the facing side.
  ctx.fillStyle = '#1c0f08';
  ctx.beginPath();
  ctx.arc(13, shoulderY - headR - 6, 3, 0, Math.PI * 2);
  ctx.arc(22, shoulderY - headR - 6, 3, 0, Math.PI * 2);
  ctx.fill();
  // Headband.
  ctx.fillStyle = def.trim;
  ctx.fillRect(6 - headR, shoulderY - headR - 10, headR * 2, 7);

  if (def.id === 'bara') {
    // Ember hair: big flame spikes.
    ctx.fillStyle = def.glow;
    ctx.beginPath();
    ctx.moveTo(6 - headR, shoulderY - headR - 6);
    ctx.lineTo(-4, shoulderY - headR - 34);
    ctx.lineTo(6, shoulderY - headR - 18);
    ctx.lineTo(14, shoulderY - headR - 38);
    ctx.lineTo(24, shoulderY - headR - 16);
    ctx.lineTo(6 + headR, shoulderY - headR - 6);
    ctx.closePath();
    ctx.fill();
  } else {
    // Storm dancer: high ponytail + flowing scarf.
    ctx.fillStyle = def.bodyDark;
    ctx.beginPath();
    ctx.arc(6 - headR, shoulderY - headR - 10, 8, 0, Math.PI * 2);
    ctx.fill();
    const wave = Math.sin(tick * 0.15 + fighter.side) * 8;
    ctx.strokeStyle = def.trim;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, shoulderY + 2);
    ctx.quadraticCurveTo(-26, shoulderY + 10 + wave, -42, shoulderY + 2 + wave);
    ctx.stroke();
  }

  // Arms depend on the state. Fists are big circles, easy to read.
  const fistY = shoulderY + 22;
  const armW = 16 * bulk;
  if (state === 'block') {
    limb(ctx, -8, shoulderY + 6, 20, fistY - 8, armW, def.skin);
    limb(ctx, 8, shoulderY + 6, 24, fistY + 4, armW, def.skin);
    ctx.fillStyle = def.trim;
    ctx.beginPath();
    ctx.arc(22, fistY - 8, 12, 0, Math.PI * 2);
    ctx.arc(26, fistY + 4, 12, 0, Math.PI * 2);
    ctx.fill();
    // Block flash ring.
    if (fighter.flashT > 0) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(28, fistY - 2, 16 + (6 - fighter.flashT), 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (state === 'attack') {
    const move = fighter.attack;
    if (move === 'jab' || move === 'airJab') {
      limb(ctx, 10, shoulderY + 8, 56, fistY - 6, armW, def.skin);
      ctx.fillStyle = def.trim;
      ctx.beginPath();
      ctx.arc(58, fistY - 6, 12, 0, Math.PI * 2);
      ctx.fill();
      limb(ctx, -10, shoulderY + 8, -4, fistY + 14, armW, def.skin);
    } else if (move === 'heavy' || move === 'airHeavy') {
      const swing = fighter.attackT < 14 ? -1.0 : 0.55;
      const fx = 46 * Math.cos(swing);
      const fy = fistY + 46 * Math.sin(swing);
      limb(ctx, 10, shoulderY + 8, 10 + fx, fy, armW + 2, def.skin);
      ctx.fillStyle = def.accent;
      ctx.beginPath();
      ctx.arc(10 + fx, fy, 14, 0, Math.PI * 2);
      ctx.fill();
      limb(ctx, -10, shoulderY + 8, -6, fistY + 16, armW, def.skin);
    } else if (move === 'sweep') {
      // Sweep: low leg out, body crouched (crouch already applied).
      limb(ctx, 0, hipY, 52, -6, 14 * bulk, def.bodyDark);
      limb(ctx, 10, shoulderY + 8, 26, fistY + 18, armW, def.skin);
    } else if (move === 'specialBara') {
      // Furnace uppercut: fist drives straight up, flame trail.
      limb(ctx, 10, shoulderY + 8, 22, shoulderY - 52, armW + 2, def.skin);
      ctx.fillStyle = def.accent;
      ctx.beginPath();
      ctx.arc(23, shoulderY - 54, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 140, 30, 0.85)';
      ctx.beginPath();
      ctx.moveTo(12, shoulderY - 40);
      ctx.quadraticCurveTo(20, shoulderY - 70, 30, shoulderY - 46);
      ctx.quadraticCurveTo(24, shoulderY - 30, 12, shoulderY - 40);
      ctx.closePath();
      ctx.fill();
      limb(ctx, -10, shoulderY + 8, -8, fistY + 16, armW, def.skin);
    } else if (move === 'specialSena') {
      // Storm cyclone: spinning — motion arcs around the body.
      ctx.strokeStyle = def.trim;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, shoulderY - 10, 44, 0.4, 2.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, shoulderY - 10, 56, 3.4, 5.6);
      ctx.stroke();
      limb(ctx, 10, shoulderY + 8, 44, fistY - 10, armW, def.skin);
      limb(ctx, -10, shoulderY + 8, -34, fistY + 6, armW, def.skin);
    }
  } else if (state === 'win') {
    // Raised fist.
    limb(ctx, 10, shoulderY + 8, 28, shoulderY - 38, armW, def.skin);
    ctx.fillStyle = def.accent;
    ctx.beginPath();
    ctx.arc(29, shoulderY - 40, 12, 0, Math.PI * 2);
    ctx.fill();
    limb(ctx, -10, shoulderY + 8, -20, fistY + 10, armW, def.skin);
  } else if (state === 'jump') {
    // Tucked legs, arms out for balance.
    limb(ctx, 10, shoulderY + 8, 30, fistY - 12, armW, def.skin);
    limb(ctx, -10, shoulderY + 8, -26, fistY - 4, armW, def.skin);
  } else {
    // Guard: big fists up.
    const guardBob = Math.sin(tick * 0.1 + fighter.side) * 3;
    limb(ctx, 10, shoulderY + 8, 28, fistY - 8 + guardBob, armW, def.skin);
    limb(ctx, -10, shoulderY + 8, 18, fistY + 8, armW, def.skin);
    ctx.fillStyle = def.trim;
    ctx.beginPath();
    ctx.arc(29, fistY - 8 + guardBob, 12, 0, Math.PI * 2);
    ctx.arc(19, fistY + 8, 12, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hit flash: a white overlay on the body for a frame or two.
  if (state === 'hit') {
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.moveTo(-24 * bulk, shoulderY);
    ctx.lineTo(24 * bulk, shoulderY);
    ctx.lineTo(16 * bulk, hipY);
    ctx.lineTo(-16 * bulk, hipY);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

// Rising embers from the lava and the burning deck.
function drawEmbers(ctx, bridge) {
  for (const e of bridge.embers) {
    ctx.fillStyle = 'rgba(255, 150, 50, 0.8)';
    ctx.globalAlpha = Math.max(0, Math.min(1, e.life / 60));
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---- particles -----------------------------------------------------------------

function drawParticles(ctx, particles) {
  for (const p of particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'spark') {
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 2.6, p.y - p.vy * 2.6);
      ctx.stroke();
    } else if (p.kind === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = alpha * 0.8;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'debris') {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin);
      ctx.fillRect(-p.size / 2, -3, p.size, 6);
      ctx.restore();
    } else if (p.kind === 'star') {
      // Four-point star burst for specials.
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin);
      ctx.beginPath();
      ctx.moveTo(0, -p.size);
      ctx.quadraticCurveTo(3, -3, p.size, 0);
      ctx.quadraticCurveTo(3, 3, 0, p.size);
      ctx.quadraticCurveTo(-3, 3, -p.size, 0);
      ctx.quadraticCurveTo(-3, -3, 0, -p.size);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

// ---- HUD --------------------------------------------------------------------------

function drawHealthBar(ctx, x, y, w, hp, maxHp, color, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 2, y - 2, w + 4, 30, 5);
  ctx.fill();
  ctx.fillStyle = '#3a0d08';
  roundRect(ctx, x, y, w, 26, 4);
  ctx.fill();
  const frac = Math.max(0, hp / maxHp);
  const fillW = Math.max(0, (w - 4) * frac);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, color);
  grad.addColorStop(1, '#ffd23e');
  ctx.fillStyle = grad;
  if (flip) {
    roundRect(ctx, x + w - 2 - fillW, y + 2, fillW, 22, 3);
  } else {
    roundRect(ctx, x + 2, y + 2, fillW, 22, 3);
  }
  ctx.fill();
  // Chip ticks every 25 HP.
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const tx = x + (w * i) / 4;
    ctx.beginPath();
    ctx.moveTo(tx, y + 2);
    ctx.lineTo(tx, y + 24);
    ctx.stroke();
  }
}

function drawMeterBar(ctx, x, y, w, meter, maxMeter, full, label, align, tick) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 2, y - 2, w + 4, 14, 4);
  ctx.fill();
  ctx.fillStyle = '#241028';
  roundRect(ctx, x, y, w, 10, 3);
  ctx.fill();
  const frac = Math.max(0, meter / maxMeter);
  const fillW = Math.max(0, (w - 4) * frac);
  // Pulse from the game tick, not wall time, so a frozen pose renders
  // the same every time.
  const pulse = full ? 0.75 + 0.25 * Math.sin(tick * 0.12) : 1;
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#ff9a3c');
  grad.addColorStop(1, '#ffd23e');
  ctx.globalAlpha = pulse;
  ctx.fillStyle = grad;
  if (align === 'right') {
    roundRect(ctx, x + w - 2 - fillW, y + 2, fillW, 6, 2);
  } else {
    roundRect(ctx, x + 2, y + 2, fillW, 6, 2);
  }
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.fillStyle = full ? '#ffd23e' : 'rgba(255,255,255,0.65)';
  ctx.textAlign = align === 'right' ? 'right' : 'left';
  ctx.fillText(label, align === 'right' ? x + w : x, y + 26);
}

function drawHUD(ctx, game) {
  const [p1, p2] = game.fighters;
  ctx.textBaseline = 'alphabetic';
  // Names.
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillStyle = '#ffb347';
  ctx.textAlign = 'left';
  ctx.fillText('P1 · BARA', 24, 32);
  ctx.fillStyle = '#7fe7f2';
  ctx.textAlign = 'right';
  ctx.fillText('SENA · P2', VIEW_W - 24, 32);
  // Health bars.
  drawHealthBar(ctx, 24, 42, 500, p1.hp, 100, '#e8501a', false);
  drawHealthBar(ctx, VIEW_W - 524, 42, 500, p2.hp, 100, '#0f8f9e', true);
  // Super meters.
  drawMeterBar(ctx, 24, 78, 500, p1.meter, 100, p1.meterFull, p1.meterFull ? 'SUPER READY — press T: FURNACE UPPERCUT' : 'SUPER', 'left', game.tick);
  drawMeterBar(ctx, VIEW_W - 524, 78, 500, p2.meter, 100, p2.meterFull, p2.meterFull ? 'SUPER READY — press L: STORM CYCLONE' : 'SUPER', 'right', game.tick);
  // Round pips.
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < p1.wins ? '#ffd23e' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(40 + i * 28, 118, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < p2.wins ? '#ffd23e' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(VIEW_W - 40 - i * 28, 118, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  // Timer.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.arc(VIEW_W / 2, 60, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = game.timerSeconds <= 10 ? '#ff5a3c' : '#ffffff';
  ctx.font = 'bold 32px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, Math.ceil(game.timerSeconds))), VIEW_W / 2, 72);
  // Round label.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillText('ROUND ' + game.round, VIEW_W / 2, 108);
  // Combo counter: whoever is landing hits in a row. Hidden while any
  // banner is up (ROUND / FIGHT! / K.O. / special name), so the two big
  // texts never collide on the same frame.
  const bannerUp = game.phase !== 'fight' || game.specialBannerT > 0;
  const comboFighter = !bannerUp && (p1.combo >= 2 ? p1 : p2.combo >= 2 ? p2 : null);
  if (comboFighter) {
    ctx.font = 'bold 40px Arial, sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillText(comboFighter.combo + ' HITS!', VIEW_W / 2 + 3, 163);
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(comboFighter.combo + ' HITS!', VIEW_W / 2, 160);
  }
}

// ---- banners ---------------------------------------------------------------------

function banner(ctx, main, sub, color) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 66px Arial, sans-serif';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillText(main, VIEW_W / 2 + 3, 203);
  ctx.fillStyle = color;
  ctx.fillText(main, VIEW_W / 2, 200);
  if (sub) {
    ctx.font = 'bold 22px Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(sub, VIEW_W / 2, 238);
  }
}

// ---- screens ----------------------------------------------------------------------

export function drawTitle(ctx, game) {
  drawSky(ctx, game.tick);
  drawLava(ctx, game.bridge, game.tick);
  drawBridge(ctx, game.bridge, game.tick);
  // The two fighters posing big on the bridge.
  const [p1, p2] = game.fighters;
  drawFighter(ctx, p1, game.tick);
  drawFighter(ctx, p2, game.tick);
  drawParticles(ctx, game.particles);
  drawEmbers(ctx, game.bridge);

  ctx.fillStyle = 'rgba(10, 4, 18, 0.42)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 62px Arial, sans-serif';
  ctx.fillStyle = '#ffb347';
  ctx.fillText('DUEL JEMBATAN BARA', VIEW_W / 2, 92);
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillStyle = '#7fe7f2';
  ctx.fillText('— EMBER BRIDGE DUEL —', VIEW_W / 2, 126);
  ctx.font = '16px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Two fighters. One burning rope bridge over lava. The bridge narrows every round.', VIEW_W / 2, 156);
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('Super meter · special moves · combos · air attacks', VIEW_W / 2, 180);

  // Buttons.
  const buttons = [
    { id: 'cpu', label: 'VS CPU  (P1 vs AI)', x: 290, y: 204, w: 340, h: 46 },
    { id: 'versus', label: '2 PLAYERS  (local)', x: 650, y: 204, w: 340, h: 46 },
    { id: 'demo', label: 'DEMO  (AI vs AI)', x: 470, y: 260, w: 340, h: 46 },
  ];
  for (const b of buttons) {
    ctx.fillStyle = '#e8501a';
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2;
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px Arial, sans-serif';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + 30);
  }
  game.buttons.set(buttons);

  // Controls, two columns.
  ctx.font = 'bold 14px Arial, sans-serif';
  ctx.fillStyle = '#ffb347';
  ctx.textAlign = 'left';
  ctx.fillText('P1 — BARA (red)', 290, 336);
  ctx.fillStyle = '#7fe7f2';
  ctx.fillText('P2 — SENA (teal)', 650, 336);
  ctx.font = '13px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  const rows = [
    ['Move  A / D', 'Move  ← / →'],
    ['Jump  W', 'Jump  ↑'],
    ['Block  S (hold)', 'Block  ↓ (hold)'],
    ['Jab  F · Heavy  G · Sweep  H', 'Jab  , · Heavy  . · Sweep  /'],
    ['Special  T (full meter)', 'Special  L (full meter)'],
    ['Dash: double-tap A / D', 'Dash: double-tap ← / →'],
  ];
  rows.forEach((row, i) => {
    ctx.fillText(row[0], 290, 358 + i * 18);
    ctx.fillText(row[1], 650, 358 + i * 18);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '13px Arial, sans-serif';
  ctx.fillText('Best of 3 rounds · 60 seconds a round · Heavy blows shake planks loose', VIEW_W / 2, 466);
}

export function drawMatchEnd(ctx, game) {
  drawSky(ctx, game.tick);
  drawLava(ctx, game.bridge, game.tick);
  drawBridge(ctx, game.bridge, game.tick);
  drawParticles(ctx, game.particles);
  drawEmbers(ctx, game.bridge);
  const winner = game.matchWinner;
  const loser = game.fighters.find((f) => f !== winner);
  ctx.fillStyle = 'rgba(10, 4, 18, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // The winner poses and the loser lies flat, flanking the buttons.
  const savedWinner = { x: winner.x, facing: winner.facing, state: winner.state };
  const savedLoser = { x: loser.x, facing: loser.facing, state: loser.state };
  winner.x = 220;
  winner.facing = 1;
  winner.state = 'win';
  loser.x = 980;
  loser.facing = -1;
  loser.state = 'down';
  drawFighter(ctx, loser, game.tick);
  drawFighter(ctx, winner, game.tick);
  winner.x = savedWinner.x;
  winner.facing = savedWinner.facing;
  winner.state = savedWinner.state;
  loser.x = savedLoser.x;
  loser.facing = savedLoser.facing;
  loser.state = savedLoser.state;
  ctx.textAlign = 'center';
  ctx.font = 'bold 56px Arial, sans-serif';
  ctx.fillStyle = winner.def.id === 'bara' ? '#ffb347' : '#7fe7f2';
  ctx.fillText(winner.def.name + ' WINS THE DUEL', VIEW_W / 2, 148);
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(
    winner.def.name + ' takes the bridge ' + game.fighters[0].wins + ' – ' + game.fighters[1].wins + '  ·  ' + winner.def.title,
    VIEW_W / 2,
    188,
  );
  const buttons = [
    { id: 'rematch', label: 'REMATCH', x: 390, y: 240, w: 220, h: 48 },
    { id: 'title', label: 'TITLE SCREEN', x: 670, y: 240, w: 220, h: 48 },
  ];
  for (const b of buttons) {
    ctx.fillStyle = '#e8501a';
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2;
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px Arial, sans-serif';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + 31);
  }
  game.buttons.set(buttons);
  ctx.font = '14px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText('Duel Jembatan Bara — Ember Bridge Duel · a make.fun entry', VIEW_W / 2, 340);
}

// ---- main draw -------------------------------------------------------------------

export function drawGame(ctx, game) {
  // Screen shake: deterministic wobble from the tick, so a frozen
  // screenshot pose renders the same every time.
  const shake = game.shake;
  const ox = shake > 0 ? Math.sin(game.tick * 1.7) * shake : 0;
  const oy = shake > 0 ? Math.cos(game.tick * 2.3) * shake * 0.7 : 0;
  ctx.save();
  ctx.translate(ox, oy);

  drawSky(ctx, game.tick);
  drawLava(ctx, game.bridge, game.tick);
  drawBridge(ctx, game.bridge, game.tick);

  // Draw the farther fighter first so the nearer one overlaps correctly.
  const [p1, p2] = game.fighters;
  const first = p1.x < p2.x ? p2 : p1;
  const second = first === p1 ? p2 : p1;
  drawFighter(ctx, first, game.tick);
  drawFighter(ctx, second, game.tick);
  drawParticles(ctx, game.particles);
  drawEmbers(ctx, game.bridge);
  ctx.restore();

  drawHUD(ctx, game);

  if (game.phase === 'intro') {
    if (game.introT < 48) banner(ctx, 'ROUND ' + game.round, game.round === 3 ? 'The last three planks' : 'The bridge burns narrower', '#ffd23e');
    else banner(ctx, 'FIGHT!', '', '#ff5a3c');
  } else if (game.phase === 'roundEnd') {
    if (game.roundEndReason === 'ko') banner(ctx, 'K.O.!', game.roundWinner.def.name + ' takes the round', '#ff5a3c');
    else banner(ctx, 'TIME UP', game.roundWinner.def.name + ' leads on health', '#ffd23e');
  } else if (game.specialBannerT > 0) {
    banner(ctx, game.specialBanner, game.specialBannerSub, '#ffd23e');
  }
}
