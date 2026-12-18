// Anxiety as a *represented* experience: muffled world, irregular breath, heartbeat,
// narrower vision, heavier steps. Always capped by the player's comfort settings.
import { settings, anxietyScale } from './settings.js';

export class Anxiety {
  constructor(game) {
    this.game = game;
    this.level = 0;     // current smoothed intensity 0..1
    this.base = 0;      // scene baseline
    this.spikeV = 0;    // transient spikes
    this.override = null;
    this.heartT = 0; this.breathT = 2; this.breathIn = true; this.pulse = 0;
    this.time = 0;
    this.rise = 0.35; this.fall = 0.18;
  }

  setBase(v) { this.base = v; }
  spike(v) { this.spikeV = Math.min(1, Math.max(this.spikeV, v)); }
  reset() { this.level = 0; this.base = 0; this.spikeV = 0; this.override = null; this.pulse = 0; this.apply(0, 0); }

  update(dt) {
    this.time += dt;
    const target = Math.min(1, this.override ?? (this.base + this.spikeV));
    this.spikeV = Math.max(0, this.spikeV - dt * 0.07);
    const k = target > this.level ? this.rise : this.fall;
    this.level += (target - this.level) * Math.min(1, dt * k * 2.2);
    const L = this.level * anxietyScale();
    this.apply(L, dt);
  }

  apply(L, dt) {
    const g = this.game, r = g.renderer, p = g.player, a = g.audio;
    r.extraWarp = L * (settings.sway ? 1 : 0.5);
    r.desat = 0.12 + L * 0.45;
    a.setMuffle(L * 0.9);
    p.speedMul = 1 - L * 0.5;
    p.fovOffset = -L * 8 + (settings.sway ? Math.sin(this.time * 0.6) * L * 1.2 : 0);
    p.roll = settings.sway ? Math.sin(this.time * 0.37) * 0.025 * L : 0;
    g.holdExtra = L * 0.9;
    // stronger attacks: the world narrows, doubles, smears and stretches away
    const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const k = settings.sway ? 1 : 0.55;
    const calm = settings.anxiety === 'minima';
    r.tunnel = sm(0.28, 1, L) * 0.95;
    r.blur = sm(0.38, 1, L) * k;
    r.ghost = sm(0.45, 1, L) * 0.8 * k;
    r.stretch = sm(0.42, 1, L) * 0.65 * k;
    r.breathe = sm(0.3, 1, L) * k;
    this.pulse = Math.max(0, this.pulse - (dt || 0) * 3.2);
    r.pulse = calm ? 0 : this.pulse * sm(0.2, 0.8, L);
    if (!dt) return;
    // heartbeat
    if (L > 0.12 && !calm) {
      this.heartT -= dt;
      if (this.heartT <= 0) {
        const v = Math.min(0.55, 0.12 + L * 0.5);
        a.thump(v); a.thump(v * 0.7, 0.24);
        this.pulse = 1;
        // on phones, the strongest moments are felt in the hand too
        if (settings.vibrate && L > 0.55 && document.body.classList.contains('touch') && navigator.vibrate) { try { navigator.vibrate([22, 200, 14]); } catch (e) { /* ignore */ } }
        this.heartT = 1.15 - L * 0.55;
      }
    }
    // irregular breathing
    if (L > 0.28) {
      this.breathT -= dt;
      if (this.breathT <= 0) {
        const vol = Math.min(0.2, 0.05 + L * 0.16) * (calm ? 0.5 : 1);
        const dur = this.breathIn ? 0.7 + Math.random() * (1.2 - L * 0.6) : 0.9 + Math.random() * 0.6;
        a.breath(this.breathIn, vol, dur);
        this.breathT = dur + (Math.random() < 0.25 * L ? 0.8 : 0.1);
        this.breathIn = !this.breathIn;
      }
    }
  }
}
