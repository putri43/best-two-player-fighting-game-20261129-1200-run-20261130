// audio.js — all sound is synthesised with WebAudio: short oscillator
// blips and filtered noise. No audio files, no network, nothing to load.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
  }

  // Call from a user gesture (click or keypress) so the browser allows it.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.22;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  tone(freq, dur, type, gain, slideTo) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(amp);
    amp.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, gain, freq) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq || 1200;
    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(amp);
    amp.connect(this.master);
    src.start(t0);
  }

  jab() {
    this.tone(320, 0.06, 'square', 0.12, 180);
    this.noise(0.05, 0.08, 2400);
  }

  heavy() {
    this.tone(140, 0.16, 'sawtooth', 0.2, 55);
    this.noise(0.12, 0.16, 900);
  }

  sweep() {
    this.noise(0.1, 0.12, 1600);
    this.tone(220, 0.08, 'triangle', 0.1, 140);
  }

  block() {
    this.tone(660, 0.05, 'triangle', 0.1, 520);
  }

  special() {
    this.tone(180, 0.35, 'sawtooth', 0.22, 720);
    this.tone(90, 0.3, 'square', 0.14, 360);
    this.noise(0.25, 0.14, 3000);
  }

  ko() {
    this.tone(520, 0.5, 'sawtooth', 0.18, 60);
    this.noise(0.4, 0.2, 700);
  }

  bell() {
    this.tone(880, 0.25, 'sine', 0.18);
    this.tone(1320, 0.2, 'sine', 0.08);
  }

  win() {
    this.tone(523, 0.14, 'triangle', 0.16);
    this.tone(659, 0.14, 'triangle', 0.16);
    this.tone(784, 0.3, 'triangle', 0.18);
  }
}
