// main.js — the game itself: phases, the fixed-step loop, hit-stop and
// KO slow-mo, particles, screenshot poses and the headless self-test.
// It wires the other modules together and owns no fighting math.

import {
  ARENA_BY_ROUND,
  COMBO_WINDOW_FRAMES,
  CONTROLS,
  DECK_Y,
  FIGHTER_DEFS,
  INTRO_FRAMES,
  KO_SLOWMO_FRAMES,
  MAX_HP,
  MAX_METER,
  METER_ON_BLOCK,
  METER_ON_HIT,
  METER_ON_TAKING_HIT,
  MOVES,
  ROUND_END_FRAMES,
  ROUND_TIME_SECONDS,
  ROUNDS_TO_WIN,
  VIEW_H,
  VIEW_W,
} from './config.js';
import { mulberry32, range } from './random.js';
import { Fighter } from './fighter.js';
import { resolveAttack, separateBodies } from './combat.js';
import { Bridge } from './stage.js';
import { decideAI } from './ai.js';
import { Buttons, Keyboard } from './input.js';
import { Sfx } from './audio.js';
import { drawGame, drawMatchEnd, drawTitle } from './render.js';

const STEP_MS = 1000 / 60;

function blankInput() {
  return {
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
}

export class Game {
  constructor(canvas, seed) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.seed = seed >>> 0;
    this.rng = mulberry32(this.seed);
    this.tick = 0;
    this.phase = 'title';
    this.mode = 'cpu';
    this.round = 1;
    this.timerFrames = ROUND_TIME_SECONDS * 60;
    this.fighters = [
      new Fighter(FIGHTER_DEFS.bara, 0),
      new Fighter(FIGHTER_DEFS.sena, 1),
    ];
    this.bridge = new Bridge(mulberry32((this.seed ^ 0x9e3779b9) >>> 0));
    this.particles = [];
    this.hitstop = 0;
    this.slowmoT = 0;
    this.shake = 0;
    this.introT = 0;
    this.roundEndT = 0;
    this.roundWinner = null;
    this.roundEndReason = null;
    this.matchWinner = null;
    this.keyboard = new Keyboard();
    this.buttons = new Buttons();
    this.sfx = new Sfx();
    this.stats = { hits: 0, blocks: 0, sweeps: 0, kos: 0, timeouts: 0, rounds: 0, ticks: 0, specials: 0, maxCombo: 0 };
    this.frozen = false; // screenshot poses stop the loop after one render
    this.poseNote = '';
    this.specialBanner = '';
    this.specialBannerSub = '';
    this.specialBannerT = 0;
    void CONTROLS;
    void ARENA_BY_ROUND;
    void DECK_Y;
    void MAX_HP;
    void MOVES;
    void MAX_METER;
  }

  get timerSeconds() {
    return this.timerFrames / 60;
  }

  get arena() {
    return this.bridge.arena;
  }

  placeFighters() {
    const arena = this.arena;
    const left = arena.min + (arena.max - arena.min) * 0.3;
    const right = arena.min + (arena.max - arena.min) * 0.7;
    this.fighters[0].reset(left, 1);
    this.fighters[1].reset(right, -1);
  }

  startMatch(mode) {
    this.mode = mode;
    this.fighters[0].wins = 0;
    this.fighters[1].wins = 0;
    this.fighters[0].meter = 0;
    this.fighters[1].meter = 0;
    this.matchWinner = null;
    this.round = 1;
    this.bridge.startRound(1);
    this.startRound();
  }

  startRound() {
    this.placeFighters();
    this.timerFrames = ROUND_TIME_SECONDS * 60;
    this.particles = [];
    this.hitstop = 0;
    this.slowmoT = 0;
    this.shake = 0;
    this.roundWinner = null;
    this.roundEndReason = null;
    this.specialBannerT = 0;
    this.phase = 'intro';
    this.introT = 0;
  }

  // ---- effects ----------------------------------------------------------

  spawnSparks(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const angle = range(this.rng, 0, Math.PI * 2);
      const speed = range(this.rng, 2, 8);
      const life = Math.floor(range(this.rng, 10, 22));
      this.particles.push({
        kind: 'spark',
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1,
        life,
        maxLife: life,
        size: range(this.rng, 2, 3.5),
        color,
        spin: 0,
      });
    }
    this.particles.push({
      kind: 'ring',
      x,
      y,
      vx: 0,
      vy: 0,
      life: 10,
      maxLife: 10,
      size: 8,
      color,
      spin: 0,
    });
  }

  spawnStars(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const angle = range(this.rng, 0, Math.PI * 2);
      const speed = range(this.rng, 1, 4);
      const life = Math.floor(range(this.rng, 18, 34));
      this.particles.push({
        kind: 'star',
        x: x + range(this.rng, -40, 40),
        y: y + range(this.rng, -40, 40),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1,
        life,
        maxLife: life,
        size: range(this.rng, 8, 16),
        color,
        spin: range(this.rng, 0, 6.28),
      });
    }
  }

  spawnDebris(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const life = Math.floor(range(this.rng, 24, 50));
      this.particles.push({
        kind: 'debris',
        x: x + range(this.rng, -30, 30),
        y,
        vx: range(this.rng, -2, 2),
        vy: range(this.rng, -3.5, -0.5),
        life,
        maxLife: life,
        size: range(this.rng, 8, 20),
        color,
        spin: range(this.rng, 0, 6.28),
      });
    }
  }

  spawnEmberTrail(fighter) {
    if (fighter.def.id !== 'bara') return;
    if (fighter.emberT % 6 !== 0) return;
    const life = 26;
    this.particles.push({
      kind: 'ember',
      x: fighter.x - fighter.facing * 14,
      y: fighter.y - 30,
      vx: range(this.rng, -0.4, 0.4),
      vy: range(this.rng, -1.2, -0.6),
      life,
      maxLife: life,
      size: range(this.rng, 1.5, 3),
      color: '#ff9a3c',
      spin: 0,
    });
  }

  updateParticles() {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      if (p.kind === 'debris') {
        p.vy += 0.25;
        p.spin += 0.1;
      } else if (p.kind === 'ring') {
        p.size += 2.4;
      } else if (p.kind === 'star') {
        p.spin += 0.15;
        p.vy += 0.05;
      } else {
        p.vy += 0.08;
      }
      p.life -= 1;
      if (this.particles.length > 400) this.particles.splice(0, this.particles.length - 400);
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  // ---- combat step -------------------------------------------------------

  faceEachOther() {
    const [a, b] = this.fighters;
    for (const f of this.fighters) {
      const foe = f === a ? b : a;
      if (!f.busy && f.onGround && f.state !== 'block') {
        f.facing = foe.x >= f.x ? 1 : -1;
      }
    }
  }

  resolveCombat() {
    const [a, b] = this.fighters;
    for (const [attacker, defender] of [
      [a, b],
      [b, a],
    ]) {
      const outcome = resolveAttack(attacker, defender);
      if (!outcome) continue;
      const move = outcome.move;
      const impactX = defender.x - defender.facing * defender.halfW * 0.5;
      const impactY = defender.y - defender.height * 0.6;
      if (outcome.kind === 'block') {
        this.stats.blocks += 1;
        attacker.addMeter(METER_ON_BLOCK);
        this.spawnSparks(impactX, impactY, '#bfe9ff', 8);
        this.sfx.block();
        this.hitstop = Math.max(this.hitstop, 2);
      } else if (outcome.kind === 'sweep') {
        this.stats.sweeps += 1;
        this.registerHit(attacker, defender);
        this.spawnSparks(impactX, defender.y - 12, '#ffd23e', 12);
        this.sfx.sweep();
        this.hitstop = Math.max(this.hitstop, move.hitstop);
        this.shake = Math.max(this.shake, 3);
      } else {
        // A clean hit (or a KO). Meter and combo live here.
        this.stats.hits += 1;
        this.registerHit(attacker, defender);
        if (move.special) {
          this.stats.specials += 1;
          this.specialBanner = attacker.def.specialName;
          this.specialBannerSub = attacker.def.name + ' unleashes the super move';
          this.specialBannerT = 45;
          this.spawnStars(impactX, impactY, '#ffd23e', 10);
          this.spawnSparks(impactX, impactY, attacker.def.id === 'bara' ? '#ff7a2a' : '#37c8e0', 18);
          this.sfx.special();
          this.shake = Math.max(this.shake, 10);
          const planks = this.bridge.shakePlanksLoose(impactX, move.shakesPlanks || 1);
          for (const plank of planks) this.spawnDebris(plank.x + 40, DECK_Y + 8, '#7d5222', 6);
        } else if (move === MOVES.heavy || move === MOVES.airHeavy) {
          this.spawnSparks(impactX, impactY, '#ffd23e', 18);
          this.sfx.heavy();
          this.shake = Math.max(this.shake, 7);
          const plank = this.bridge.shakePlanksLoose(impactX, 1)[0];
          if (plank) this.spawnDebris(plank.x + 40, DECK_Y + 8, '#7d5222', 6);
        } else {
          this.spawnSparks(impactX, impactY, '#ffd23e', 10);
          this.sfx.jab();
          this.shake = Math.max(this.shake, 2);
        }
        this.hitstop = Math.max(this.hitstop, move.hitstop);
      }
      if (outcome.kind === 'ko') {
        this.stats.kos += 1;
        this.endRound(attacker, 'ko');
        return;
      }
    }
  }

  // A landed blow feeds the super meter and the combo counter.
  registerHit(attacker, defender) {
    attacker.addMeter(METER_ON_HIT);
    defender.addMeter(METER_ON_TAKING_HIT);
    if (attacker.comboT > 0) attacker.combo += 1;
    else attacker.combo = 1;
    attacker.comboT = COMBO_WINDOW_FRAMES;
    if (attacker.combo > this.stats.maxCombo) this.stats.maxCombo = attacker.combo;
  }

  endRound(winner, reason) {
    this.roundWinner = winner;
    this.roundEndReason = reason;
    winner.wins += 1;
    this.stats.rounds += 1;
    this.phase = 'roundEnd';
    this.roundEndT = 0;
    this.slowmoT = KO_SLOWMO_FRAMES;
    this.shake = 10;
    this.sfx.ko();
    const loser = this.fighters.find((f) => f !== winner);
    if (loser.state !== 'ko') loser.state = 'down';
    winner.setWin();
  }

  endRoundByTimeout() {
    this.stats.timeouts += 1;
    const [a, b] = this.fighters;
    let winner = a;
    if (b.hp > a.hp) winner = b;
    else if (b.hp === a.hp && b.wins > a.wins) winner = b;
    this.endRound(winner, 'timeout');
  }

  // ---- per-phase steps -----------------------------------------------------

  stepTitle() {
    this.bridge.update(this.tick);
    this.updateParticles();
    const pressed = this.buttons.pressedId();
    if (pressed === 'cpu') this.startMatch('cpu');
    else if (pressed === 'versus') this.startMatch('versus');
    else if (pressed === 'demo') this.startMatch('demo');
    if (this.keyboard.hit(['Enter'])) this.startMatch('cpu');
    if (this.keyboard.hit(['Digit1'])) this.startMatch('cpu');
    if (this.keyboard.hit(['Digit2'])) this.startMatch('versus');
    if (this.keyboard.hit(['Digit3'])) this.startMatch('demo');
  }

  stepIntro() {
    this.introT += 1;
    this.bridge.update(this.tick);
    this.updateParticles();
    for (const f of this.fighters) f.update(blankInput(), this.arena, this.tick);
    if (this.introT === 48) this.sfx.bell();
    if (this.introT >= INTRO_FRAMES) {
      this.phase = 'fight';
    }
  }

  readInputs() {
    const [p1, p2] = this.fighters;
    let in1;
    let in2;
    if (this.mode === 'demo') {
      in1 = decideAI(p1, p2, this.rng, this.tick);
      in2 = decideAI(p2, p1, this.rng, this.tick);
    } else if (this.mode === 'versus') {
      in1 = this.keyboard.readP1();
      in2 = this.keyboard.readP2();
    } else {
      in1 = this.keyboard.readP1();
      in2 = decideAI(p2, p1, this.rng, this.tick);
    }
    return [in1, in2];
  }

  stepFight() {
    if (this.specialBannerT > 0) this.specialBannerT -= 1;
    if (this.hitstop > 0) {
      this.hitstop -= 1;
      this.bridge.update(this.tick);
      this.updateParticles();
      return;
    }
    const slowed = this.slowmoT > 0;
    if (slowed) this.slowmoT -= 1;
    if (slowed && this.tick % 3 !== 0) {
      this.bridge.update(this.tick);
      this.updateParticles();
      return;
    }

    this.timerFrames -= 1;
    const [in1, in2] = this.readInputs();
    this.faceEachOther();
    this.fighters[0].update(in1, this.arena, this.tick);
    this.fighters[1].update(in2, this.arena, this.tick);
    separateBodies(this.fighters[0], this.fighters[1]);
    this.resolveCombat();
    if (this.phase !== 'fight') return; // a KO ended the round
    this.spawnEmberTrail(this.fighters[0]);
    this.spawnEmberTrail(this.fighters[1]);
    this.bridge.update(this.tick);
    this.updateParticles();
    if (this.shake > 0.4) this.shake *= 0.88;
    else this.shake = 0;
    if (this.timerFrames <= 0) this.endRoundByTimeout();
  }

  stepRoundEnd() {
    if (this.specialBannerT > 0) this.specialBannerT -= 1;
    this.roundEndT += 1;
    const slowed = this.slowmoT > 0;
    if (slowed) this.slowmoT -= 1;
    if (!slowed || this.tick % 3 === 0) {
      for (const f of this.fighters) f.update(blankInput(), this.arena, this.tick);
    }
    this.bridge.update(this.tick);
    this.updateParticles();
    if (this.shake > 0.4) this.shake *= 0.88;
    else this.shake = 0;
    if (this.roundEndT >= ROUND_END_FRAMES) {
      if (this.roundWinner.wins >= ROUNDS_TO_WIN) {
        this.matchWinner = this.roundWinner;
        this.phase = 'matchEnd';
        this.sfx.win();
      } else {
        this.round += 1;
        this.bridge.startRound(this.round);
        this.startRound();
      }
    }
  }

  stepMatchEnd() {
    this.bridge.update(this.tick);
    this.updateParticles();
    const pressed = this.buttons.pressedId();
    if (pressed === 'rematch') this.startMatch(this.mode);
    else if (pressed === 'title') this.phase = 'title';
    if (this.keyboard.hit(['KeyR'])) this.startMatch(this.mode);
    if (this.keyboard.hit(['Escape'])) this.phase = 'title';
  }

  step() {
    this.tick += 1;
    this.stats.ticks = this.tick;
    if (this.phase === 'title') this.stepTitle();
    else if (this.phase === 'intro') this.stepIntro();
    else if (this.phase === 'fight') this.stepFight();
    else if (this.phase === 'roundEnd') this.stepRoundEnd();
    else if (this.phase === 'matchEnd') this.stepMatchEnd();
  }

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    if (this.phase === 'title') drawTitle(ctx, this);
    else if (this.phase === 'matchEnd') drawMatchEnd(ctx, this);
    else drawGame(ctx, this);
  }

  // ---- live loop -----------------------------------------------------------

  startLoop() {
    let last = performance.now();
    let acc = 0;
    const frame = (now) => {
      if (this.frozen) return;
      acc += now - last;
      last = now;
      let steps = 0;
      while (acc >= STEP_MS && steps < 5) {
        this.step();
        acc -= STEP_MS;
        steps += 1;
      }
      if (steps === 5) acc = 0;
      this.render();
      this.keyboard.endFrame();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  // ---- deterministic screenshot poses ---------------------------------------

  // Run the demo match headlessly until `stopWhen` is true, up to maxTicks.
  simulateUntil(stopWhen, maxTicks) {
    for (let i = 0; i < maxTicks; i++) {
      this.step();
      if (stopWhen(this)) return true;
    }
    return false;
  }

  poseTitle() {
    this.phase = 'title';
    this.placeFighters();
    // Stand clear of the title buttons (x 290..990) so both fighters
    // show in full on the cover shot.
    this.fighters[0].x = 200;
    this.fighters[0].facing = 1;
    this.fighters[1].x = 1080;
    this.fighters[1].facing = -1;
    this.fighters[0].state = 'idle';
    this.fighters[1].state = 'idle';
    this.poseNote = 'title screen with controls and both fighters on the bridge';
  }

  poseFight() {
    this.startMatch('demo');
    // Best shot: a special landing, with the banner up and sparks flying.
    const special = this.simulateUntil(
      (g) => g.phase === 'fight' && g.stats.specials > 0 && g.specialBannerT > 20 && g.particles.some((p) => p.kind === 'spark'),
      30000,
    );
    if (special) {
      this.hitstop = 0;
      this.poseNote = 'mid-fight: a super move lands, banner up, sparks and reach arc visible';
      return;
    }
    // Fallback: any landed blow with sparks and a combo on the board.
    const found = this.simulateUntil(
      (g) => g.phase === 'fight' && g.stats.hits > 0 && g.particles.some((p) => p.kind === 'spark'),
      9000,
    );
    this.hitstop = 0;
    this.poseNote = found
      ? 'mid-fight: a real landed blow, sparks and reach arc visible'
      : 'mid-fight fallback: demo match in progress';
  }

  poseKO() {
    this.startMatch('demo');
    const found = this.simulateUntil(
      (g) => g.phase === 'roundEnd' && g.roundEndReason === 'ko',
      60000,
    );
    if (!found) {
      // Fall back to the next round; a timeout round cannot pose a KO.
      this.poseNote = 'ko fallback: round ended without a KO in the window';
      return;
    }
    // Step a little into the slow-mo so the loser is down and the
    // winner is posing, with the K.O. banner up.
    for (let i = 0; i < 40; i++) this.step();
    this.poseNote = 'K.O.: winner standing, loser down, K.O. banner';
  }

  poseWinner() {
    this.startMatch('demo');
    const found = this.simulateUntil((g) => g.phase === 'matchEnd', 120000);
    this.poseNote = found ? 'winner screen: match winner named with the score' : 'winner fallback: match did not finish in the window';
  }

  applyShot(shot) {
    this.frozen = true;
    if (shot === 'fight') this.poseFight();
    else if (shot === 'ko') this.poseKO();
    else if (shot === 'winner') this.poseWinner();
    else this.poseTitle();
    this.render();
    window.__pose = { shot, note: this.poseNote, tick: this.tick, stats: { ...this.stats } };
  }

  // ---- headless self-test ---------------------------------------------------

  runSelfTest() {
    const results = { matches: [], done: false };
    // Match 1: a full demo match, normal timer.
    this.startMatch('demo');
    this.simulateUntil((g) => g.phase === 'matchEnd', 120000);
    results.matches.push({
      winner: this.matchWinner ? this.matchWinner.def.name : null,
      score: [this.fighters[0].wins, this.fighters[1].wins],
      hits: this.stats.hits,
      kos: this.stats.kos,
      timeouts: this.stats.timeouts,
      specials: this.stats.specials,
      maxCombo: this.stats.maxCombo,
      ticks: this.tick,
    });
    // Match 2: a 3-second timer forces the timeout path.
    const saved = this.stats;
    this.stats = { hits: 0, blocks: 0, sweeps: 0, kos: 0, timeouts: 0, rounds: 0, ticks: 0, specials: 0, maxCombo: 0 };
    this.startMatch('demo');
    this.timerFrames = 3 * 60;
    this.simulateUntil((g) => g.stats.timeouts > 0, 9000);
    results.matches.push({
      winner: this.roundWinner ? this.roundWinner.def.name : null,
      reason: this.roundEndReason,
      score: [this.fighters[0].wins, this.fighters[1].wins],
      hits: this.stats.hits,
      kos: this.stats.kos,
      timeouts: this.stats.timeouts,
      specials: this.stats.specials,
      maxCombo: this.stats.maxCombo,
      ticks: this.tick,
    });
    this.stats = saved;
    results.done = true;
    window.__selftest = results;
    document.title = 'SELFTEST-DONE';
  }
}

// ---- boot ---------------------------------------------------------------------

function boot() {
  const canvas = document.getElementById('game');
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed') || '7');
  const game = new Game(canvas, seed);
  game.keyboard.attach();
  game.buttons.attach(canvas);
  window.__game = game;
  window.__controls = CONTROLS;

  // First gesture unlocks synth audio.
  const unlock = () => game.sfx.unlock();
  window.addEventListener('keydown', unlock, { once: true });
  window.addEventListener('mousedown', unlock, { once: true });

  const shot = params.get('shot');
  if (params.get('selftest') === '1') {
    game.runSelfTest();
    game.frozen = true;
    game.render();
    return;
  }
  if (shot) {
    game.applyShot(shot);
    return;
  }
  game.startLoop();
}

boot();
