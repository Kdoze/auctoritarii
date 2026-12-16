// The thought system: the protagonist's inner voices rendered over the image.
// kinds: 'cond' (learned/conditioned voice), 'self' (the new, hesitant, conscious voice),
//        'narr' (plain narration), 'reflect' (epilogue).
// At the start of the game every kind looks the same (--distinct = 0); the difference
// is something the player slowly learns to perceive.
import { S } from './state.js';
import { anxietyScale } from './settings.js';

const ANCHORS = { center: [50, 65], low: [50, 76], high: [50, 26], mid: [50, 40] };

export class Thoughts {
  constructor(game) {
    this.game = game;
    this.el = document.getElementById('thoughts');
    this.items = [];
    this.storms = [];
    this.timers = [];
    this.idle = null;
    this.idleCooldown = 0;
    this.recent = [];
    this.setDistinct(0);
  }

  setDistinct(v) {
    this.distinct = v;
    document.documentElement.style.setProperty('--distinct', v.toFixed(2));
  }

  wait(sec) { return new Promise((res) => this.timers.push({ t: sec, res })); }

  /** Show a thought. Returns a promise resolved when it starts fading. */
  say(text, o = {}) {
    const kind = o.kind || 'cond';
    let intensity = o.intensity || 1;
    if (anxietyScale() < 0.3) intensity = Math.min(intensity, 2);
    const el = document.createElement('div');
    el.className = `thought ${kind} i${intensity}`;
    const posKey = typeof o.pos === 'string' ? o.pos : (o.pos ? 'custom' : 'center');
    const [x, y] = this.place(o.pos || 'center');
    el.style.left = x + '%'; el.style.top = y + '%';
    if (o.scale) el.style.fontSize = `calc(${o.scale} * clamp(17px, 2.3vw, 27px) * var(--text-scale))`;
    this.el.appendChild(el);
    const full = o.cut ? text.slice(0, Math.max(3, Math.floor(text.length * o.cut))) : text;
    const typing = o.typing ?? (kind === 'self');
    const cps = o.cps || (kind === 'self' ? 15 + S.autonomy * 0.12 : 38);
    if (!typing) el.textContent = full + (o.cut ? '—' : '');
    const read = Math.max(2.4, 1.4 + full.length * 0.055);
    const item = {
      el, text: full, cut: !!o.cut, t: -(o.delay || 0), dur: (o.dur ?? read) + (typing ? full.length / cps : 0),
      typing, cps, idx: 0, acc: 0, pauseT: 0, persist: !!o.persist, state: 'wait', kind, intensity, posKey,
      sound: o.sound !== false, storm: !!o.storm, hesitate: o.hesitate ?? (kind === 'self' ? Math.max(0.02, 0.1 - S.autonomy / 900) : 0),
    };
    item.promise = new Promise((res) => { item.res = res; });
    item.promise.item = item;
    this.items.push(item);
    return item.promise;
  }

  /** Show items one after another. Each entry: string or [text, opts] or {t, ...opts}. */
  async sequence(list, gap = 0.35) {
    for (const entry of list) {
      if (typeof entry === 'number') { await this.wait(entry); continue; }
      const [text, opts] = typeof entry === 'string' ? [entry, {}] : Array.isArray(entry) ? entry : [entry.t, entry];
      await this.say(text, opts);
      if (gap) await this.wait(gap);
    }
  }

  place(pos) {
    if (pos && typeof pos === 'object') return [pos.x, pos.y];
    const live = this.items.filter((i) => i.state !== 'out');
    if (ANCHORS[pos]) {
      const [x, y] = ANCHORS[pos];
      const same = live.filter((i) => i.posKey === pos).length;
      const dir = pos === 'high' || pos === 'mid' ? 1 : (pos === 'low' ? -1 : 1);
      return [x, y + same * 7.5 * dir];
    }
    const used = live.map((i) => [parseFloat(i.el.style.left), parseFloat(i.el.style.top)]);
    let best = null, bestScore = -1;
    for (let k = 0; k < 14; k++) {
      let x, y;
      if (pos === 'edge') {
        const side = Math.random() * 4 | 0;
        x = side === 0 ? 14 + Math.random() * 10 : side === 1 ? 76 + Math.random() * 10 : 18 + Math.random() * 64;
        y = side === 2 ? 10 + Math.random() * 8 : side === 3 ? 84 + Math.random() * 6 : 14 + Math.random() * 72;
      } else {
        x = 18 + Math.random() * 64; y = 12 + Math.random() * 74;
        if (Math.abs(x - 50) < 16 && Math.abs(y - 50) < 9) continue;
      }
      let score = 99;
      for (const [ux, uy] of used) score = Math.min(score, Math.abs(ux - x) / 30 + Math.abs(uy - y) / 9);
      if (score > bestScore) { bestScore = score; best = [x, y]; }
      if (score > 1.3) break;
    }
    return best || [50, 30];
  }

  /** Overlapping, interrupting intrusive thoughts. Returns controller. */
  storm(lines, o = {}) {
    const st = { lines: [...lines], rate: o.rate ?? 0.8, intensity: o.intensity ?? 2, kind: o.kind || 'cond', cut: o.cut ?? 0.35, max: o.max ?? 5, acc: 0.6, active: true, last: [] };
    this.storms.push(st);
    return {
      stop: () => { st.active = false; },
      set: (k, v) => { st[k] = v; },
      st,
    };
  }

  clear(fast = false) {
    for (const it of this.items) {
      if (it.state === 'out') continue;
      it.state = 'out'; it.outT = fast ? 1 : 0; it.el.classList.add('out'); it.res();
    }
    this.storms.forEach((s) => { s.active = false; });
    this.storms = [];
  }

  release(item) { if (item && item.state !== 'out') { item.persist = false; item.t = Math.max(item.t, item.dur); } }

  /** Push persistent conditioned thoughts to the edges, faded: still there, no longer steering. */
  fadeToEdges() {
    for (const it of this.items) {
      if (it.state === 'out' || it.kind !== 'cond') continue;
      const x = parseFloat(it.el.style.left), y = parseFloat(it.el.style.top);
      it.el.style.left = (x < 50 ? Math.max(10, x - 18) : Math.min(90, x + 18)) + '%';
      it.el.style.top = (y < 50 ? Math.max(8, y - 10) : Math.min(90, y + 10)) + '%';
      it.el.classList.add('faded');
    }
  }

  setIdle(pool, { delay = 13 } = {}) { this.idle = pool ? { pool, delay } : null; this.idleCooldown = delay; }

  activeCount() { return this.items.filter((i) => i.state !== 'out').length; }

  playSound(it) {
    const a = this.game.audio;
    if (!it.sound) return;
    if (it.kind === 'self') a.softNote();
    else if (it.kind === 'cond' || it.kind === 'narr') {
      if (this.distinct < 0.3 || it.kind === 'cond') a.whisper(it.kind === 'cond' ? it.intensity * (0.6 + this.distinct * 0.4) : 0.5);
    }
  }

  update(dt) {
    for (let i = this.timers.length - 1; i >= 0; i--) {
      const tm = this.timers[i]; tm.t -= dt;
      if (tm.t <= 0) { this.timers.splice(i, 1); tm.res(); }
    }

    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t += dt;
      if (it.state === 'wait' && it.t >= 0) {
        it.state = 'in';
        void it.el.offsetWidth;
        it.el.classList.add('in');
        this.playSound(it);
      }
      if (it.state === 'in' && it.typing && it.idx < it.text.length) {
        if (it.pauseT > 0) it.pauseT -= dt;
        else {
          it.acc += dt * it.cps;
          while (it.acc >= 1 && it.idx < it.text.length) {
            const ch = it.text[it.idx++]; it.acc -= 1;
            const next = it.text[it.idx];
            if ((ch === '.' || ch === '…') && next !== '.') { it.pauseT = 0.42; it.acc = 0; break; }
            if ((ch === ',' || ch === '?') && next === ' ') { it.pauseT = 0.2; it.acc = 0; break; }
            if (ch === ' ' && Math.random() < it.hesitate) { it.pauseT = 0.25 + Math.random() * 0.35; it.acc = 0; break; }
          }
          it.el.textContent = it.text.slice(0, it.idx) + (it.idx >= it.text.length && it.cut ? '—' : '');
        }
      }
      if (it.state === 'in' && it.t >= it.dur && !it.persist) {
        it.state = 'out'; it.outT = 0; it.el.classList.add('out'); it.res();
      }
      if (it.state === 'out') {
        it.outT += dt;
        if (it.outT > 1.6) { it.el.remove(); this.items.splice(i, 1); }
      }
    }

    // storms
    const scale = anxietyScale();
    for (const st of this.storms) {
      if (!st.active) continue;
      st.acc += dt * st.rate * (0.35 + 0.65 * scale);
      const live = this.items.filter((i) => i.storm && i.state !== 'out').length;
      if (st.acc >= 1 && live < Math.max(1, Math.round(st.max * (0.4 + 0.6 * scale)))) {
        st.acc = 0;
        let line;
        for (let k = 0; k < 6; k++) { line = st.lines[Math.random() * st.lines.length | 0]; if (!st.last.includes(line)) break; }
        st.last.push(line); if (st.last.length > Math.min(4, st.lines.length - 1)) st.last.shift();
        const cut = Math.random() < st.cut ? 0.35 + Math.random() * 0.4 : 0;
        this.say(line, {
          kind: st.kind, pos: 'random', storm: true, intensity: 1 + (Math.random() * st.intensity | 0),
          cut: cut || undefined, typing: !!cut, cps: 30, dur: cut ? 1.4 : 2 + Math.random() * 1.4, sound: Math.random() < 0.6,
        });
      }
    }
    this.storms = this.storms.filter((s) => s.active);

    // idle thoughts while standing still
    if (this.idle && this.game.state === 'playing' && !this.game.modal) {
      this.idleCooldown -= dt;
      if (this.idleCooldown <= 0 && this.game.player.idleTime > this.idle.delay && this.activeCount() === 0) {
        const pool = this.idle.pool.filter((e) => !this.recent.includes(e.t) && (!e.if || e.if()));
        if (pool.length) {
          const total = pool.reduce((s, e) => s + (typeof e.w === 'function' ? e.w() : (e.w ?? 1)), 0);
          let r = Math.random() * total, pick = pool[0];
          for (const e of pool) { r -= typeof e.w === 'function' ? e.w() : (e.w ?? 1); if (r <= 0) { pick = e; break; } }
          this.say(pick.t, { kind: pick.kind || 'cond', pos: pick.pos || 'center', intensity: pick.i || 1 });
          this.recent.push(pick.t); if (this.recent.length > Math.min(5, this.idle.pool.length - 1)) this.recent.shift();
        }
        this.idleCooldown = this.idle.delay * 1.3;
      }
    }
  }
}
