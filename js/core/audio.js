// Fully procedural audio: every sound and every note is synthesised with the Web Audio API.
import * as THREE from '../three.js';
import { settings } from './settings.js';

const hz = (semi, base = 261.63) => base * Math.pow(2, semi / 12);
const rand = (a, b) => a + Math.random() * (b - a);

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.mood = { drone: 0, tape: 0, piano: 0, dissonance: 1, melody: 0, hope: 0, warm: 0 };
    this.warmStep = 0; this.nextWarm = 0; this.warmDetune = 0;
    this.target = { ...this.mood };
    this.nextPiano = 2;
    this.nextMelody = 12;
    this.hopeStep = 0; this.nextHope = 0;
    this.muffle = 0;
  }

  init() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.01; comp.release.value = 0.3;
    this.master.connect(comp); comp.connect(ctx.destination);

    this.musicFilter = ctx.createBiquadFilter(); this.musicFilter.type = 'lowpass'; this.musicFilter.frequency.value = 16000;
    this.music = ctx.createGain(); this.music.connect(this.musicFilter); this.musicFilter.connect(this.master);
    this.worldFilter = ctx.createBiquadFilter(); this.worldFilter.type = 'lowpass'; this.worldFilter.frequency.value = 18000;
    this.sfx = ctx.createGain(); this.sfx.connect(this.worldFilter); this.worldFilter.connect(this.master);
    this.voice = ctx.createGain(); this.voice.connect(this.master);
    this.inner = ctx.createGain(); this.inner.connect(this.master); // heartbeat, breathing: never muffled

    // Domestic reverb.
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.impulse(2.4, 2.6);
    this.reverbOut = ctx.createGain(); this.reverbOut.gain.value = 0.55;
    this.reverb.connect(this.reverbOut); this.reverbOut.connect(this.worldFilter);

    // Noise buffers.
    const len = ctx.sampleRate * 2;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.brownBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const b = this.brownBuf.getChannelData(0); let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; b[i] = last * 3.5; }

    this.buildMusic();
    this.applySettings();
  }

  get t() { return this.ctx ? this.ctx.currentTime : 0; }

  applySettings() {
    if (!this.ctx) return;
    const s = settings, t = this.t;
    this.master.gain.setTargetAtTime(s.master, t, 0.1);
    this.music.gain.setTargetAtTime(s.music * 0.9, t, 0.1);
    this.sfx.gain.setTargetAtTime(s.sfx, t, 0.1);
    this.voice.gain.setTargetAtTime(s.voice, t, 0.1);
    this.inner.gain.setTargetAtTime(s.sfx * 0.9 * (s.anxiety === 'minima' ? 0.35 : 1), t, 0.1);
  }

  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
  resume() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume(); }

  impulse(sec, decay) {
    const ctx = this.ctx, rate = ctx.sampleRate, len = Math.floor(rate * sec);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay) * (i < rate * 0.01 ? i / (rate * 0.01) : 1);
    }
    return buf;
  }

  setListener(cam) {
    if (!this.ctx) return;
    const L = this.ctx.listener, p = cam.position;
    const f = cam.getWorldDirection(this._v || (this._v = new THREE.Vector3()));
    const fx = f.x, fy = f.y, fz = f.z;
    if (L.positionX) {
      const t = this.t;
      L.positionX.setTargetAtTime(p.x, t, 0.02); L.positionY.setTargetAtTime(p.y, t, 0.02); L.positionZ.setTargetAtTime(p.z, t, 0.02);
      L.forwardX.setTargetAtTime(fx, t, 0.02); L.forwardY.setTargetAtTime(fy, t, 0.02); L.forwardZ.setTargetAtTime(fz, t, 0.02);
      L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0;
    } else {
      L.setPosition(p.x, p.y, p.z); L.setOrientation(fx, fy, fz, 0, 1, 0);
    }
  }

  /** Output chain for a sound: optional 3D panner, bus, reverb send. Returns the input node. */
  out(pos, bus = this.sfx, { send = 0.25, ref = 1.2, roll = 1.1 } = {}) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    let last = g;
    if (pos) {
      const p = ctx.createPanner();
      p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = roll; p.maxDistance = 60;
      if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y ?? 1.2; p.positionZ.value = pos.z; } else p.setPosition(pos.x, pos.y ?? 1.2, pos.z);
      g.connect(p); last = p;
    }
    last.connect(bus);
    if (send > 0) { const s = ctx.createGain(); s.gain.value = send; last.connect(s); s.connect(this.reverb); }
    return g;
  }

  env(g, t, a, peak, hold, rel) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + a + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel);
  }

  noiseSrc(brown = false, loop = true) {
    const s = this.ctx.createBufferSource();
    s.buffer = brown ? this.brownBuf : this.noiseBuf; s.loop = loop;
    s.loopStart = Math.random(); s.loopEnd = s.loopStart + 0.9;
    return s;
  }

  filt(type, f, q = 0.7) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }

  // ------------------------------------------------------------ one-shots
  burst({ pos, f = 1000, type = 'bandpass', q = 1, dur = 0.08, vol = 0.3, brown = false, a = 0.003, bus, send = 0.2, at = 0 }) {
    if (!this.ctx) return;
    const t = this.t + at, n = this.noiseSrc(brown, true), fl = this.filt(type, f, q), g = this.ctx.createGain();
    n.connect(fl); fl.connect(g); g.connect(this.out(pos, bus || this.sfx, { send }));
    this.env(g, t, a, vol, 0, dur);
    n.start(t, Math.random()); n.stop(t + a + dur + 0.05);
  }

  osc({ pos, f = 440, f2 = null, type = 'sine', dur = 0.3, vol = 0.2, a = 0.005, hold = 0, bus, send = 0.2, at = 0, detune = 0, filter = null }) {
    if (!this.ctx) return;
    const t = this.t + at, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + hold + dur);
    let src = o;
    if (filter) { const fl = this.filt(filter.type || 'lowpass', filter.f, filter.q || 0.7); o.connect(fl); src = fl; }
    src.connect(g); g.connect(this.out(pos, bus || this.sfx, { send }));
    this.env(g, t, a, vol, hold, dur);
    o.start(t); o.stop(t + a + hold + dur + 0.05);
  }

  click(pos) { this.burst({ pos, f: 2400, type: 'highpass', dur: 0.03, vol: 0.35, send: 0.1 }); this.osc({ pos, f: 1600, dur: 0.02, vol: 0.08 }); }

  step(vol = 0.09, soft = false) {
    this.burst({ f: soft ? 500 : 750, type: 'lowpass', q: 0.8, dur: rand(0.05, 0.09), vol: vol * rand(0.7, 1.1), brown: false, send: 0.05 });
    this.osc({ f: rand(70, 95), f2: 45, dur: 0.06, vol: vol * 0.6, send: 0 });
  }

  distantSteps(pos, count = 4, gap = 0.55) {
    for (let i = 0; i < count; i++) {
      this.burst({ pos, f: 380, type: 'lowpass', dur: 0.1, vol: 0.45, at: i * gap + rand(-0.04, 0.04), send: 0.45 });
      this.osc({ pos, f: 70, f2: 40, dur: 0.12, vol: 0.35, at: i * gap, send: 0.3 });
    }
  }

  creak(pos, vol = 1) {
    if (!this.ctx) return;
    const t = this.t, o = this.ctx.createOscillator(), fl = this.filt('bandpass', 700, 6), g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(rand(60, 90), t);
    for (let i = 1; i < 8; i++) o.frequency.linearRampToValueAtTime(rand(55, 140), t + i * 0.1);
    o.connect(fl); fl.connect(g); g.connect(this.out(pos, this.sfx, { send: 0.3 }));
    this.env(g, t, 0.05, 0.22 * vol, 0.5, 0.3);
    o.start(t); o.stop(t + 0.95);
  }

  slam(pos) {
    this.osc({ pos, f: 70, f2: 32, dur: 0.45, vol: 0.9, send: 0.6 });
    this.burst({ pos, f: 900, type: 'lowpass', dur: 0.18, vol: 0.7, send: 0.6 });
  }

  keys(pos) {
    for (let i = 0; i < 9; i++) {
      const at = rand(0, 1.3);
      this.osc({ pos, f: rand(2800, 5200), dur: rand(0.05, 0.14), vol: 0.07, at, send: 0.25 });
      this.burst({ pos, f: 6000, type: 'highpass', dur: 0.02, vol: 0.06, at, send: 0.1 });
    }
    this.burst({ pos, f: 1400, type: 'bandpass', q: 2, dur: 0.07, vol: 0.5, at: 1.55, send: 0.4 });
    this.osc({ pos, f: 180, f2: 90, dur: 0.07, vol: 0.25, at: 1.55 });
  }

  sigh(pos, vol = 0.5) {
    if (!this.ctx) return;
    const t = this.t, n = this.noiseSrc(), f1 = this.filt('bandpass', 900, 3), lp = this.filt('lowpass', 1400), g = this.ctx.createGain();
    f1.frequency.setValueAtTime(950, t); f1.frequency.linearRampToValueAtTime(420, t + 1.6);
    n.connect(f1); f1.connect(lp); lp.connect(g); g.connect(this.out(pos, this.sfx, { send: 0.5 }));
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    n.start(t); n.stop(t + 1.9);
  }

  buzz(pos, times = 2) {
    if (!this.ctx) return;
    for (let k = 0; k < times; k++) {
      const t = this.t + k * 0.75, o = this.ctx.createOscillator(), fl = this.filt('lowpass', 500), g = this.ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = 145;
      o.connect(fl); fl.connect(g); g.connect(this.out(pos, this.sfx, { send: 0.1, ref: 0.8 }));
      this.env(g, t, 0.01, 0.4, 0.4, 0.05);
      o.start(t); o.stop(t + 0.5);
    }
  }

  ring(pos) {
    if (!this.ctx) return;
    const t = this.t;
    for (const f of [440, 480]) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain(), lfo = this.ctx.createOscillator(), lg = this.ctx.createGain();
      o.frequency.value = f; lfo.frequency.value = 20; lg.gain.value = 0.5; lfo.connect(lg); lg.connect(g.gain);
      o.connect(g); g.connect(this.out(pos, this.sfx, { send: 0.3 }));
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.06, t + 0.02); g.gain.setValueAtTime(0.06, t + 1.2); g.gain.linearRampToValueAtTime(0.0001, t + 1.25);
      o.start(t); lfo.start(t); o.stop(t + 1.3); lfo.stop(t + 1.3);
    }
  }

  tapeClunk(pos) { this.burst({ pos, f: 900, type: 'lowpass', dur: 0.06, vol: 0.5 }); this.osc({ pos, f: 120, f2: 60, dur: 0.08, vol: 0.3 }); }

  wipe(pos) { this.burst({ pos, f: 3000, type: 'bandpass', q: 0.8, dur: 0.25, vol: 0.12, a: 0.08 }); }

  pour(pos, dur = 2.5) {
    if (!this.ctx) return;
    const t = this.t, n = this.noiseSrc(), f = this.filt('bandpass', 1300, 0.6), g = this.ctx.createGain(), lfo = this.ctx.createOscillator(), lg = this.ctx.createGain();
    lfo.frequency.value = 7; lg.gain.value = 250; lfo.connect(lg); lg.connect(f.frequency);
    n.connect(f); f.connect(g); g.connect(this.out(pos, this.sfx, { send: 0.2 }));
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.25, t + 0.2); g.gain.setValueAtTime(0.25, t + dur - 0.3); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    n.start(t); lfo.start(t); n.stop(t + dur + 0.1); lfo.stop(t + dur + 0.1);
  }

  chirp(pos) {
    const base = rand(2600, 4200), n = 2 + (Math.random() * 4 | 0);
    for (let i = 0; i < n; i++) this.osc({ pos, f: base * rand(0.9, 1.1), f2: base * rand(1.2, 1.5), dur: 0.07, vol: 0.05, at: i * rand(0.09, 0.15), send: 0.3 });
  }

  /** Short "whisper" that accompanies a conditioned thought. */
  whisper(intensity = 1) {
    this.burst({ f: rand(2200, 3200), type: 'bandpass', q: 2.5, a: 0.12, dur: 0.45, vol: 0.05 + 0.04 * intensity, bus: this.voice, send: 0.4 });
    this.osc({ f: rand(104, 118), f2: 98, type: 'triangle', a: 0.2, dur: 0.9, vol: 0.035 * intensity, bus: this.voice, send: 0.3 });
  }

  /** Soft consonant note for the emerging inner voice. */
  softNote() {
    const scale = [0, 4, 7, 9, 12, 16];
    this.piano(hz(scale[Math.random() * scale.length | 0], 349.23), 0.12, 0, this.voice);
  }

  tick(pos, vol = 0.12) { this.burst({ pos, f: 3800, type: 'bandpass', q: 3, dur: 0.018, vol, send: 0.15 }); }

  thump(vol = 0.5, at = 0) {
    this.osc({ f: 62, f2: 38, dur: 0.18, vol, a: 0.01, bus: this.inner, send: 0, at });
    this.osc({ f: 120, f2: 60, dur: 0.06, vol: vol * 0.3, bus: this.inner, send: 0, at });
  }

  breath(inhale = true, vol = 0.18, dur = 1.4) {
    if (!this.ctx) return;
    const t = this.t, n = this.noiseSrc(), f = this.filt('bandpass', inhale ? 1500 : 1000, 0.9), g = this.ctx.createGain();
    f.frequency.setValueAtTime(inhale ? 1100 : 1300, t); f.frequency.linearRampToValueAtTime(inhale ? 1800 : 800, t + dur);
    n.connect(f); f.connect(g); g.connect(this.out(null, this.inner, { send: 0.05 }));
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * (inhale ? 0.6 : 0.25)); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    n.start(t); n.stop(t + dur + 0.05);
  }

  piano(freq, vel = 0.2, detuneCents = 0, bus) {
    if (!this.ctx) return;
    const t = this.t + 0.01, out = this.out(null, bus || this.music, { send: 0.5 });
    const partials = [[1, 1], [2.005, 0.45], [3.02, 0.18], [4.04, 0.08]];
    for (const [m, a] of partials) {
      for (const dt of [-1, 1]) {
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = 'sine'; o.frequency.value = freq * m; o.detune.value = detuneCents + dt * (3 + Math.abs(detuneCents) * 0.4);
        o.connect(g); g.connect(out);
        const decay = 3.2 / m + 0.3;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel * a * 0.5, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
        o.start(t); o.stop(t + decay + 0.05);
      }
    }
    this.burst({ f: 2500, type: 'bandpass', dur: 0.02, vol: vel * 0.15, bus: bus || this.music, send: 0.2 });
  }

  musicBox(freq, vel = 0.12, wobble = 0) {
    if (!this.ctx) return;
    const t = this.t + 0.01, out = this.out(null, this.music, { send: 0.7 });
    for (const [m, a, dec] of [[1, 1, 1.6], [3, 0.25, 0.5], [5.4, 0.08, 0.25]]) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.frequency.value = freq * m;
      if (wobble) { o.detune.setValueAtTime(rand(-wobble, wobble), t); o.detune.linearRampToValueAtTime(rand(-wobble, wobble) - wobble, t + dec); }
      o.connect(g); g.connect(out);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel * a, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      o.start(t); o.stop(t + dec + 0.05);
    }
  }

  // ------------------------------------------------------------ voices
  /**
   * Speech-like murmur (unintelligible), so words come only from subtitles.
   * kind: 'low' | 'mid' | 'child' | 'self'. far: 0..1 muffling (through walls).
   */
  speak(text, { pos = null, kind = 'mid', far = 0.6, vol = 0.5, rate = 1 } = {}) {
    if (!this.ctx) return text.length * 0.06 + 1;
    const ctx = this.ctx, t0 = this.t + 0.05;
    const syl = Math.max(2, Math.round(text.replace(/[^\wÀ-ú]/g, '').length / 2.6));
    const sylDur = 0.19 / rate;
    const f0 = { low: 105, mid: 175, child: 290, self: 140 }[kind] || 160;
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    const f1 = this.filt('bandpass', 600, 5), f2 = this.filt('bandpass', 1500, 6);
    const lp = this.filt('lowpass', 3200 - far * 2600, 0.5);
    const g = ctx.createGain(), mix = ctx.createGain(); mix.gain.value = 1;
    o.connect(f1); o.connect(f2); f1.connect(mix); f2.connect(mix); mix.connect(lp); lp.connect(g);
    g.connect(this.out(pos, pos ? this.sfx : this.voice, { send: 0.35 + far * 0.3, ref: 1.6, roll: 0.9 }));
    const vowels = [[800, 1200], [500, 1900], [320, 2200], [520, 900], [360, 800]];
    g.gain.setValueAtTime(0.0001, t0);
    let t = t0;
    const question = /\?\s*$/.test(text);
    const phrases = text.split(/[,.;!?…]+/).filter((s) => s.trim()).length || 1;
    let pauseEvery = Math.max(3, Math.round(syl / phrases));
    for (let i = 0; i < syl; i++) {
      const d = sylDur * rand(0.75, 1.3);
      const prog = i / syl;
      let pitch = f0 * (1.08 - prog * 0.2) * rand(0.92, 1.1);
      if (question && prog > 0.75) pitch *= 1.25;
      o.frequency.setTargetAtTime(pitch, t, 0.03);
      const [a, b] = vowels[Math.random() * vowels.length | 0];
      const k = kind === 'child' ? 1.25 : 1;
      f1.frequency.setTargetAtTime(a * k, t, 0.03); f2.frequency.setTargetAtTime(b * k, t, 0.03);
      g.gain.linearRampToValueAtTime(vol * rand(0.7, 1), t + 0.03);
      g.gain.linearRampToValueAtTime(vol * 0.35, t + d * 0.85);
      if (Math.random() < 0.5) this.burst({ pos, f: 4200, type: 'highpass', dur: 0.04, vol: vol * 0.06 * (1 - far), at: t - this.t, bus: pos ? this.sfx : this.voice, send: 0.2 });
      t += d;
      if (i % pauseEvery === pauseEvery - 1) { g.gain.linearRampToValueAtTime(0.0001, t + 0.05); t += rand(0.12, 0.25); }
    }
    g.gain.linearRampToValueAtTime(0.0001, t + 0.12);
    o.start(t0); o.stop(t + 0.2);
    return t - t0 + 0.2;
  }

  // ------------------------------------------------------------ loops
  loop(kind, pos, vol = 0.3, opts = {}) {
    if (!this.ctx) return { stop() {}, set() {}, setPos() {} };
    const ctx = this.ctx, g = ctx.createGain();
    const nodes = [];
    let src;
    if (kind === 'static') {
      src = this.noiseSrc(); const hp = this.filt('highpass', 900), lp = this.filt('lowpass', 7000);
      src.connect(hp); hp.connect(lp); lp.connect(g); nodes.push(src);
    } else if (kind === 'wind') {
      src = this.noiseSrc(true); const lp = this.filt('bandpass', 420, 0.6);
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.13; lg.gain.value = 180; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
      src.connect(lp); lp.connect(g); nodes.push(src, lfo);
    } else if (kind === 'hiss') {
      src = this.noiseSrc(); const hp = this.filt('highpass', 3500); src.connect(hp); hp.connect(g); nodes.push(src);
    } else if (kind === 'hum') {
      const o = ctx.createOscillator(); o.frequency.value = opts.f || 100; o.type = 'sine';
      const o2 = ctx.createOscillator(); o2.frequency.value = (opts.f || 100) * 2.01; const g2 = ctx.createGain(); g2.gain.value = 0.3;
      o.connect(g); o2.connect(g2); g2.connect(g); o.start(); o2.start(); nodes.push(o, o2);
    } else if (kind === 'car') {
      // a car idling outside: low rumble, a little engine tone
      src = this.noiseSrc(true); const lp = this.filt('lowpass', 240); src.connect(lp); lp.connect(g);
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = opts.f || 44;
      const og = ctx.createGain(); og.gain.value = 0.22; o.connect(og); og.connect(g); o.start(); nodes.push(src, o);
    } else if (kind === 'room') {
      src = this.noiseSrc(true); const lp = this.filt('lowpass', 220); src.connect(lp); lp.connect(g); nodes.push(src);
    } else if (kind === 'water') {
      src = this.noiseSrc(); const f = this.filt('bandpass', 1300, 0.6); src.connect(f); f.connect(g); nodes.push(src);
    } else if (kind === 'record') {
      src = this.noiseSrc(); const f = this.filt('bandpass', 2500, 1.5); src.connect(f); f.connect(g); nodes.push(src);
    }
    if (src) src.start();
    const panner = this.out(pos, opts.bus === 'music' ? this.music : this.sfx, { send: opts.send ?? 0.2, ref: opts.ref || 1.2 });
    g.connect(panner);
    g.gain.value = 0.0001; g.gain.setTargetAtTime(vol, this.t, opts.fadeIn || 0.4);
    return {
      gain: g,
      set: (v, tc = 0.3) => g.gain.setTargetAtTime(Math.max(0.0001, v), this.t, tc),
      stop: (fade = 0.5) => { g.gain.setTargetAtTime(0.0001, this.t, fade / 3); setTimeout(() => { nodes.forEach((n) => { try { n.stop(); } catch (e) { /* */ } }); g.disconnect(); }, fade * 1000 + 300); },
    };
  }

  // ------------------------------------------------------------ music
  buildMusic() {
    const ctx = this.ctx;
    // drone: two detuned low oscillators through a breathing lowpass
    this.droneGain = ctx.createGain(); this.droneGain.gain.value = 0;
    const lp = this.filt('lowpass', 260, 1.2);
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.05; lg.gain.value = 120; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    this.droneA = ctx.createOscillator(); this.droneA.type = 'sine'; this.droneA.frequency.value = 55;
    this.droneB = ctx.createOscillator(); this.droneB.type = 'triangle'; this.droneB.frequency.value = 82.4;
    this.droneC = ctx.createOscillator(); this.droneC.type = 'sine'; this.droneC.frequency.value = 55 * 1.059;
    const gc = ctx.createGain(); gc.gain.value = 0.5;
    this.droneA.connect(lp); this.droneB.connect(lp); this.droneC.connect(gc); gc.connect(lp);
    this.droneCGain = gc;
    lp.connect(this.droneGain); this.droneGain.connect(this.music);
    [this.droneA, this.droneB, this.droneC].forEach((o) => o.start());
    // tape bed
    this.tapeGain = ctx.createGain(); this.tapeGain.gain.value = 0;
    const tn = this.noiseSrc(); const thp = this.filt('bandpass', 5000, 0.4); tn.connect(thp); thp.connect(this.tapeGain); this.tapeGain.connect(this.music); tn.start();
  }

  setMood(m, time = 3) { Object.assign(this.target, m); this.moodTime = time; }

  setMuffle(v) {
    this.muffle = v;
    if (!this.ctx) return;
    const f = 18000 * Math.pow(1 - Math.min(0.97, v), 2.2) + 380;
    this.worldFilter.frequency.setTargetAtTime(f, this.t, 0.25);
    this.musicFilter.frequency.setTargetAtTime(f * 0.9 + 200, this.t, 0.25);
  }

  /** Called every frame. */
  update(dt) {
    if (!this.ctx) return;
    const k = Math.min(1, dt / Math.max(0.1, this.moodTime || 3));
    for (const key of Object.keys(this.target)) this.mood[key] += (this.target[key] - this.mood[key]) * k * 3;
    const m = this.mood, t = this.t;
    this.droneGain.gain.setTargetAtTime(m.drone * 0.32, t, 0.5);
    this.droneCGain.gain.setTargetAtTime(0.5 * m.dissonance, t, 0.5);
    this.droneB.frequency.setTargetAtTime(82.4 * (1 + 0.012 * m.dissonance), t, 0.5);
    this.tapeGain.gain.setTargetAtTime(m.tape * 0.03, t, 0.5);

    // sparse detuned piano
    this.nextPiano -= dt;
    if (this.nextPiano <= 0 && m.piano > 0.02) {
      const minor = [0, 2, 3, 7, 8, 12, 14, 15];
      const major = [0, 4, 7, 9, 12, 14, 16];
      const sc = Math.random() < m.dissonance ? minor : major;
      const semi = sc[Math.random() * sc.length | 0] - 12;
      const det = (Math.random() - 0.5) * 70 * m.dissonance;
      this.piano(hz(semi, 220), 0.16 * m.piano, det);
      if (Math.random() < 0.3 * m.dissonance) this.piano(hz(semi + 1, 220), 0.08 * m.piano, -det);
      this.nextPiano = rand(4, 10) / (0.6 + m.piano * 0.6);
    }

    // distant deformed children's melody
    this.nextMelody -= dt;
    if (this.nextMelody <= 0 && m.melody > 0.02) {
      const tune = [[7, 1], [4, 1], [5, 0.5], [7, 0.5], [9, 1], [7, 1], [4, 1.5], [2, 0.5], [4, 1], [5, 0.5], [4, 0.5], [0, 2]];
      let at = 0;
      const slow = 0.5 + Math.random() * 0.15;
      tune.forEach(([s, d]) => {
        setTimeout(() => this.musicBox(hz(s, 523.25), 0.06 * m.melody, 35 * m.dissonance), at * 1000);
        at += d * slow;
      });
      this.nextMelody = rand(38, 70);
    }

    // warm record music (chapter IV), can be slowed down by warmDetune (cents)
    if (m.warm > 0.02) {
      this.nextWarm -= dt;
      if (this.nextWarm <= 0) {
        const chords = [[0, 4, 7, 11], [-3, 0, 4, 7], [-7, -3, 0, 4], [-5, -1, 2, 7]];
        const ch = chords[Math.floor(this.warmStep / 8) % 4];
        const idx = [0, 1, 2, 3, 2, 1, 2, 3][this.warmStep % 8];
        const k = Math.pow(2, this.warmDetune / 1200);
        this.musicBox(hz(ch[idx], 392) * k, 0.055 * m.warm, 4);
        if (this.warmStep % 8 === 0) this.piano(hz(ch[0] - 12, 196) * k, 0.09 * m.warm, this.warmDetune * 0.1);
        this.warmStep++;
        this.nextWarm = 0.36 / Math.max(0.35, k);
      }
    }

    // final delicate, imperfect melody
    if (m.hope > 0.02) {
      this.nextHope -= dt;
      if (this.nextHope <= 0) {
        const seq = [
          [[12, -12, -5], 1.2], [[9], 0.8], [[7, -7], 1.2], [[9], 0.8],
          [[5, -10, -3], 1.6], [[7], 0.8], [[4, -8, 0], 1.6], [[5], 0.8],
          [[12, -12, -5], 1.2], [[14], 0.8], [[12, -7], 1.2], [[9], 0.8],
          [[7, -15, -8], 1.4], [[5], 0.6], [[4, -10, -3], 1.0], [[2], 0.6], [[0, -12, -5, 4], 3.5],
        ];
        const [notes, dur] = seq[this.hopeStep % seq.length];
        notes.forEach((s, i) => {
          const imperfect = (this.hopeStep % 7 === 3 && i === 0) ? 14 : 0; // one slightly out-of-tune note
          setTimeout(() => this.piano(hz(s, 349.23), (i === 0 ? 0.2 : 0.09) * m.hope, imperfect), i * rand(15, 45));
        });
        this.hopeStep++;
        this.nextHope = dur * rand(0.95, 1.12) * 1.15;
      }
    }
  }
}
