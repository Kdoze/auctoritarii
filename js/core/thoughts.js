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
    // placed when it actually appears, against whatever is on screen at that moment
    el.style.left = '50%'; el.style.top = '50%'; el.style.visibility = 'hidden';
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
      req: o.pos || 'center', box: null,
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

  // ------------------------------------------------------------------ layout
  // Every thought is measured and placed where it overlaps nothing: other thoughts (even
  // ones still fading), the prompt under the crosshair, subtitles, the objective and the
  // touch controls. Positions are stored as % of the screen, sizes in px.
  obstacles(except) {
    const W = this.el.clientWidth || window.innerWidth, H = this.el.clientHeight || window.innerHeight;
    const list = [];
    for (const it of this.items) {
      if (it === except || !it.box || it.state === 'wait') continue;
      if (it.state === 'out' && it.outT > 1.0) continue;
      const k = it.el.classList.contains('faded') ? 0.84 : 1;
      list.push({ x: it.box.cx / 100 * W, y: it.box.cy / 100 * H, w: it.box.w * k, h: it.box.h * k });
    }
    // aim point and the interaction prompt just below it
    list.push({ x: W / 2, y: H / 2 + 20, w: Math.min(380, W * 0.5), h: 76 });
    const rectOf = (el, pad = 6) => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      list.push({ x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width + pad * 2, h: r.height + pad * 2 });
    };
    const subs = document.getElementById('subtitles');
    if (subs && subs.querySelector('.sub.show')) rectOf(subs);
    const obj = document.getElementById('objective');
    if (obj && obj.classList.contains('show') && obj.textContent.trim()) rectOf(obj);
    const breath = document.getElementById('breath-guide');
    if (breath && breath.classList.contains('show')) list.push({ x: W / 2, y: H / 2 + 20, w: 220, h: 230 });
    if (document.body.classList.contains('touch')) {
      rectOf(document.querySelector('.stick-base'), 10);
      rectOf(document.getElementById('btn-interact'), 10);
      rectOf(document.getElementById('btn-pause'), 6);
    }
    return { list, W, H };
  }

  layout(it) {
    const el = it.el;
    const shown = it.text + (it.cut ? '—' : '');
    if (it.typing) el.textContent = shown; // measure the full line, then type it
    const r = el.getBoundingClientRect();
    const w = r.width + 14, h = r.height + 8;
    if (it.typing) el.textContent = it.text.slice(0, it.idx) + (it.idx >= it.text.length && it.cut ? '—' : '');
    const { list, W, H } = this.obstacles(it);
    const m = 8;
    const clampX = (x) => Math.min(W - m - w / 2, Math.max(m + w / 2, x));
    const clampY = (y) => Math.min(H - m - h / 2, Math.max(m + h / 2, y));
    const overlap = (x, y) => {
      let sum = 0;
      for (const o of list) {
        const ox = Math.min(x + w / 2, o.x + o.w / 2) - Math.max(x - w / 2, o.x - o.w / 2);
        const oy = Math.min(y + h / 2, o.y + o.h / 2) - Math.max(y - h / 2, o.y - o.h / 2);
        if (ox > 0 && oy > 0) sum += ox * oy;
      }
      return sum;
    };
    const cands = [];
    const req = it.req;
    if (req && typeof req === 'object' || ANCHORS[req]) {
      const [ax, ay] = typeof req === 'object' ? [req.x, req.y] : ANCHORS[req];
      const bx = ax / 100 * W, by = ay / 100 * H;
      const dir = req === 'low' ? -1 : 1;
      const step = h + 6;
      for (let k = 0; k < 9; k++) {
        const dy = k === 0 ? 0 : (k % 2 ? 1 : -1) * Math.ceil(k / 2) * step * dir;
        for (const dx of [0, -W * 0.26, W * 0.26]) cands.push([clampX(bx + dx), clampY(by + dy)]);
      }
    } else {
      for (let k = 0; k < 48; k++) {
        let x, y;
        if (req === 'edge') {
          const side = Math.random() * 4 | 0;
          x = side === 0 ? W * (0.1 + Math.random() * 0.12) : side === 1 ? W * (0.78 + Math.random() * 0.12) : W * (0.15 + Math.random() * 0.7);
          y = side === 2 ? H * (0.1 + Math.random() * 0.08) : side === 3 ? H * (0.8 + Math.random() * 0.1) : H * (0.12 + Math.random() * 0.76);
        } else { x = W * (0.12 + Math.random() * 0.76); y = H * (0.1 + Math.random() * 0.8); }
        cands.push([clampX(x), clampY(y)]);
      }
    }
    let best = cands[0], bestO = Infinity;
    for (const [x, y] of cands) {
      const o = overlap(x, y);
      if (o === 0) { best = [x, y]; bestO = 0; break; }
      if (o < bestO) { bestO = o; best = [x, y]; }
    }
    it.box = { cx: best[0] / W * 100, cy: best[1] / H * 100, w, h };
    el.style.left = it.box.cx + '%'; el.style.top = it.box.cy + '%';
    el.style.visibility = '';
  }

  /** Something new appeared on screen (a subtitle, the objective): move thoughts it now covers. */
  reflow() {
    for (const it of this.items) {
      if (it.state !== 'in' || !it.box || it.el.classList.contains('faded')) continue;
      const { list, W, H } = this.obstacles(it);
      const x = it.box.cx / 100 * W, y = it.box.cy / 100 * H;
      const hit = list.some((o) => Math.abs(o.x - x) < (o.w + it.box.w) / 2 && Math.abs(o.y - y) < (o.h + it.box.h) / 2);
      if (hit) this.layout(it);
    }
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

  /** Let every storm thought go (used when an attack is skipped). */
  clearStorm() {
    this.storms.forEach((st) => { st.active = false; });
    for (const it of this.items) if (it.storm && it.state !== 'out') { it.state = 'out'; it.outT = 0.6; it.el.classList.add('out'); it.res(); }
  }

  release(item) { if (item && item.state !== 'out') { item.persist = false; item.t = Math.max(item.t, item.dur); } }

  /** Push persistent conditioned thoughts to the edges, faded: still there, no longer steering. */
  fadeToEdges() {
    for (const it of this.items) {
      if (it.state === 'out' || it.kind !== 'cond' || !it.box) continue;
      it.el.classList.add('faded');
      const side = it.box.cx < 50 ? -1 : 1;
      const prev = it.box; it.box = null;
      // re-place it near its own side, smaller and faint, without covering anything
      it.req = { x: side < 0 ? 16 : 84, y: Math.min(86, Math.max(12, prev.cy + (prev.cy < 50 ? -10 : 10))) };
      this.layout(it);
      it.box.w *= 0.84; it.box.h *= 0.84;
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
    // reading a document or making a choice: text time stands still (and the layer is hidden)
    if (this.game.modal) return;
    for (let i = this.timers.length - 1; i >= 0; i--) {
      const tm = this.timers[i]; tm.t -= dt;
      if (tm.t <= 0) { this.timers.splice(i, 1); tm.res(); }
    }

    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t += dt;
      if (it.state === 'wait' && it.t >= 0) {
        it.state = 'in';
        this.layout(it);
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
      const room = Math.min(1, (this.el.clientHeight || 600) / 640);
      if (st.acc >= 1 && live < Math.max(1, Math.round(st.max * (0.4 + 0.6 * scale) * (0.55 + 0.45 * room)))) {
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
