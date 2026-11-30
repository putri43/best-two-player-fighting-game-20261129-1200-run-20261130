// fighter.js — one fighter: body, health, super meter, movement and
// attack state. It knows how to move and how to be hurt; combat.js
// decides when a blow actually lands.

import {
  DECK_Y,
  FIGHTER_HALF_W,
  FIGHTER_HEIGHT,
  GRAVITY,
  JUMP_VELOCITY,
  MAX_HP,
  MAX_METER,
  MOVES,
  WALK_SPEED,
} from './config.js';

// States a fighter can be in. 'attack' covers the whole swing;
// combat.js reads attackT to know whether the blow is live.
export const STATES = [
  'idle',
  'walk',
  'jump',
  'attack',
  'block',
  'hit',
  'down',
  'ko',
  'win',
  'intro',
];

export class Fighter {
  constructor(def, side) {
    this.def = def;
    this.side = side; // 0 = left fighter, 1 = right fighter
    this.x = 0;
    this.y = DECK_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = side === 0 ? 1 : -1;
    this.hp = MAX_HP;
    this.meter = 0;
    this.wins = 0;
    this.state = 'intro';
    this.stateT = 0;
    this.attack = null; // key into MOVES while swinging
    this.attackT = 0;
    this.attackHit = false;
    this.onGround = true;
    this.walkPhase = 0;
    this.dashT = 0;
    this.dashDir = 0;
    this.lastTapDir = 0;
    this.lastTapT = -999;
    this.flashT = 0; // white flash frames after a blocked hit
    this.emberT = 0; // ember trail timer, visual only
    this.blockstunT = 0; // frames the fighter stays blocking after a blocked hit
    this.combo = 0; // hits landed in the current combo
    this.comboT = 0; // frames left before the combo window closes
    this.lungeVx = 0; // forward speed while a lunging special is active
  }

  reset(x, facing) {
    this.x = x;
    this.y = DECK_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.hp = MAX_HP;
    // Meter carries across rounds (it only resets at the start of a
    // match), so a fighter who earns a special keeps it for the next round.
    this.state = 'intro';
    this.stateT = 0;
    this.attack = null;
    this.attackT = 0;
    this.attackHit = false;
    this.onGround = true;
    this.dashT = 0;
    this.flashT = 0;
    this.blockstunT = 0;
    this.combo = 0;
    this.comboT = 0;
    this.lungeVx = 0;
  }

  get busy() {
    return (
      this.state === 'attack' ||
      this.state === 'hit' ||
      this.state === 'down' ||
      this.state === 'ko' ||
      this.state === 'intro'
    );
  }

  // Blocking reads straight off the state, so blockstun counts too.
  get blocking() {
    return this.state === 'block';
  }

  get height() {
    return FIGHTER_HEIGHT * this.def.bulk;
  }

  get halfW() {
    return FIGHTER_HALF_W * this.def.bulk;
  }

  get meterFull() {
    return this.meter >= MAX_METER;
  }

  addMeter(amount) {
    this.meter = Math.min(MAX_METER, this.meter + amount);
  }

  // True while the current swing can connect.
  get attackIsActive() {
    if (this.state !== 'attack' || !this.attack) return false;
    const move = MOVES[this.attack];
    return this.attackT >= move.startup && this.attackT < move.startup + move.active;
  }

  // The reach arc the renderer draws while a swing is live.
  get attackArc() {
    if (!this.attackIsActive) return null;
    const move = MOVES[this.attack];
    return { range: move.range, arc: move.arc, height: move.height };
  }

  startAttack(name) {
    if (this.busy) return false;
    const move = MOVES[name];
    if (!move) return false;
    if (move.air && this.onGround) return false;
    if (!move.air && !this.onGround) return false;
    if (move.special) {
      if (!this.meterFull) return false;
      this.meter = 0;
    }
    this.attack = name;
    this.attackT = 0;
    this.attackHit = false;
    this.state = 'attack';
    this.stateT = 0;
    this.vx = 0;
    this.lungeVx = move.lunge ? move.lunge * this.facing : 0;
    return true;
  }

  // A blow landed on this fighter. Returns 'ko' when health runs out.
  takeHit(move, dir) {
    this.hp = Math.max(0, this.hp - move.damage);
    this.vx = dir * move.knockback;
    this.attack = null;
    this.lungeVx = 0;
    if (this.hp <= 0) {
      this.state = 'ko';
      this.stateT = 0;
      this.vy = -7;
      this.onGround = false;
      return 'ko';
    }
    if (move.launcher) {
      this.state = 'hit';
      this.stateT = move.hitstun;
      this.vy = -11;
      this.onGround = false;
      return 'hit';
    }
    if (move.knockdown) {
      this.state = 'down';
      this.stateT = 34;
      return 'down';
    }
    this.state = 'hit';
    this.stateT = move.hitstun;
    return 'hit';
  }

  // A blocked blow: only a chip of damage, plus a short stagger.
  takeBlock(move, dir) {
    this.hp = Math.max(0, this.hp - 1);
    this.vx = dir * move.knockback * 0.45;
    this.flashT = 6;
    this.blockstunT = move.blockstun;
    this.state = 'block';
    this.stateT = 0;
    if (this.hp <= 0) {
      this.state = 'ko';
      this.stateT = 0;
      return 'ko';
    }
    return 'block';
  }

  // A sweep knocks the fighter down even through a block.
  takeSweep(move, dir) {
    this.hp = Math.max(0, this.hp - move.damage);
    this.vx = dir * move.knockback;
    this.attack = null;
    this.lungeVx = 0;
    if (this.hp <= 0) {
      this.state = 'ko';
      this.stateT = 0;
      this.vy = -6;
      this.onGround = false;
      return 'ko';
    }
    this.state = 'down';
    this.stateT = 34;
    return 'down';
  }

  setWin() {
    this.state = 'win';
    this.stateT = 0;
    this.attack = null;
    this.vx = 0;
    this.lungeVx = 0;
  }

  // One fixed step (1/60 s). input is {left,right,jump,block,jab,heavy,
  // sweep,special} with edge-triggered attack/jump flags already resolved.
  // stateT counts UP for most states, but DOWN for hit/down stun.
  update(input, arena, tick) {
    if (this.flashT > 0) this.flashT -= 1;
    if (this.comboT > 0) {
      this.comboT -= 1;
      if (this.comboT === 0) this.combo = 0;
    }
    this.emberT += 1;

    if (this.state === 'ko' || this.state === 'win') {
      this.stateT += 1;
      this.applyPhysics(arena);
      return;
    }
    if (this.state === 'intro') {
      this.stateT += 1;
      if (this.stateT >= 30) {
        this.state = 'idle';
        this.stateT = 0;
      }
      this.applyPhysics(arena);
      return;
    }
    if (this.state === 'hit' || this.state === 'down') {
      // stateT is a countdown set by takeHit / takeSweep.
      this.stateT -= 1;
      if (this.stateT <= 0) {
        this.state = 'idle';
        this.stateT = 0;
      }
      this.applyPhysics(arena);
      return;
    }
    if (this.blockstunT > 0) {
      this.blockstunT -= 1;
      this.state = 'block';
      this.stateT += 1;
      this.vx = 0;
      this.applyPhysics(arena);
      return;
    }

    this.stateT += 1;

    if (this.state === 'attack') {
      this.attackT += 1;
      const move = MOVES[this.attack];
      if (this.lungeVx !== 0 && this.attackIsActive) this.x += this.lungeVx;
      const total = move.startup + move.active + move.recover;
      if (this.attackT >= total) {
        this.attack = null;
        this.state = 'idle';
        this.stateT = 0;
        this.lungeVx = 0;
      }
      this.applyPhysics(arena);
      return;
    }

    // Free to act: walk, jump, block, dash, or start a swing.
    const speed = WALK_SPEED * this.def.walkSpeed;
    let dir = 0;
    if (input.left) dir -= 1;
    if (input.right) dir += 1;

    const wantBlock = Boolean(input.block) && this.onGround;
    if (wantBlock) {
      this.state = 'block';
      this.vx = 0;
    } else if (dir !== 0) {
      // Double-tap a direction to dash.
      if (input.tapDir !== 0 && input.tapDir === dir && tick - this.lastTapT <= 14 && this.lastTapDir === dir) {
        this.dashT = 12;
        this.dashDir = dir;
      }
      if (input.tapDir !== 0) {
        this.lastTapDir = input.tapDir;
        this.lastTapT = tick;
      }
      this.state = this.onGround ? 'walk' : 'jump';
      this.walkPhase += 0.28;
      this.vx = dir * speed;
      if (this.dashT > 0) {
        this.vx = this.dashDir * 11;
        this.dashT -= 1;
      }
    } else {
      // Airborne fighters keep the jump pose; grounded ones idle.
      // Horizontal drift survives in the air; it stops on the deck.
      this.state = this.onGround ? 'idle' : 'jump';
      if (this.onGround) this.vx = 0;
      if (this.dashT > 0) this.dashT -= 1;
    }

    if (input.jump && this.onGround && !wantBlock) {
      this.vy = JUMP_VELOCITY;
      this.onGround = false;
      this.state = 'jump';
      this.stateT = 0;
    }
    if (input.special) this.startAttack(this.def.special);
    else if (!this.onGround && input.jab) this.startAttack('airJab');
    else if (!this.onGround && input.heavy) this.startAttack('airHeavy');
    else if (input.jab) this.startAttack('jab');
    else if (input.heavy) this.startAttack('heavy');
    else if (input.sweep) this.startAttack('sweep');

    this.applyPhysics(arena);
  }

  applyPhysics(arena) {
    if (!this.onGround) {
      this.vy += GRAVITY;
      this.y += this.vy;
      if (this.y >= DECK_Y) {
        this.y = DECK_Y;
        this.vy = 0;
        this.onGround = true;
        if (this.state === 'jump') {
          this.state = 'idle';
          this.stateT = 0;
        }
      }
    }
    this.x += this.vx;
    const min = arena.min + this.halfW;
    const max = arena.max - this.halfW;
    if (this.x < min) this.x = min;
    if (this.x > max) this.x = max;
    // Fighters never pass through each other.
    this.vx *= 0.6;
  }
}
