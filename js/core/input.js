// Keyboard + mouse (pointer lock) + touch (virtual stick, look area, buttons).
import { settings } from './settings.js';

export class Input {
  constructor(game, canvas) {
    this.game = game;
    this.canvas = canvas;
    this.keys = new Set();
    this.lookX = 0; this.lookY = 0;
    this.stick = { x: 0, y: 0, id: null, ox: 0, oy: 0 };
    this.lookTouch = { id: null, x: 0, y: 0, sx: 0, sy: 0, t: 0, moved: 0 };
    this.interactQueued = false;
    this.interactHeld = false;
    this.mouseHeld = false;
    this.locked = false;
    this.expectUnlock = false;
    this.noLock = false;
    this.dragLook = false;
    this.touch = false;
    this.lastMoveInput = 0;

    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (coarse && (navigator.maxTouchPoints > 0 || 'ontouchstart' in window)) this.setTouch(true);

    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));
    window.addEventListener('blur', () => { this.keys.clear(); this.interactHeld = false; this.mouseHeld = false; });

    canvas.addEventListener('mousedown', (e) => this.onMouseDown(e));
    window.addEventListener('mouseup', (e) => { if (e.button === 0) { this.mouseHeld = false; if (this.locked) this.interactHeld = false; } this.dragLook = false; });
    window.addEventListener('mousemove', (e) => this.onMouseMove(e));
    document.addEventListener('pointerlockchange', () => this.onLockChange());
    document.addEventListener('pointerlockerror', () => { this.noLock = true; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.bindTouch();
  }

  setTouch(v) {
    if (this.touch === v) return;
    this.touch = v;
    document.body.classList.toggle('touch', v);
  }

  get active() { return this.game.state === 'playing' && !this.game.modal; }

  onKey(e, down) {
    const k = e.code;
    if (e.defaultPrevented && down) return;
    if (down && (k === 'Escape' || k === 'KeyP')) {
      if (this.game.state === 'playing' && !this.game.modal) { e.preventDefault(); this.game.pause(); return; }
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(k) && this.active) e.preventDefault();
    if (down) this.keys.add(k); else this.keys.delete(k);
    if (['KeyE', 'KeyF', 'Space', 'Enter'].includes(k)) {
      if (down && !e.repeat && this.active) this.interactQueued = true;
      this.interactHeld = down && this.active;
    }
    if (down && this.touch && !e.repeat && k.startsWith('Key')) this.setTouch(false);
  }

  onMouseDown(e) {
    if (this.touch && e.pointerType !== 'mouse') return;
    if (e.button !== 0) return;
    if (!this.active) return;
    if (!this.locked && !this.noLock && this.canvas.requestPointerLock) {
      this.requestLock();
      return;
    }
    if (this.locked) { this.interactQueued = true; this.interactHeld = true; this.mouseHeld = true; return; }
    // fallback: drag to look
    this.dragLook = true;
  }

  requestLock() {
    try {
      const p = this.canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => { this.noLock = true; });
    } catch (err) { this.noLock = true; }
  }

  releaseLock() {
    if (document.pointerLockElement) { this.expectUnlock = true; document.exitPointerLock(); }
  }

  onLockChange() {
    this.locked = document.pointerLockElement === this.canvas;
    this.skipMoves = this.locked ? 2 : 0; // the first deltas after locking can be bogus jumps
    if (!this.locked) {
      this.interactHeld = false;
      if (!this.expectUnlock && this.game.state === 'playing' && !this.game.modal) this.game.pause();
      this.expectUnlock = false;
    }
  }

  onMouseMove(e) {
    if (!this.active) return;
    if (this.locked || this.dragLook) {
      if (this.skipMoves > 0) { this.skipMoves--; return; }
      // some browsers report huge spurious deltas under pointer lock; drop them
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      const s = 0.0021 * settings.sens;
      this.lookX += e.movementX * s;
      this.lookY += e.movementY * s * (settings.invertY ? -1 : 1);
    }
  }

  bindTouch() {
    const moveEl = document.getElementById('touch-move');
    const lookEl = document.getElementById('touch-look');
    const base = moveEl.querySelector('.stick-base');
    const knob = moveEl.querySelector('.stick-knob');
    const btn = document.getElementById('btn-interact');
    const pauseBtn = document.getElementById('btn-pause');
    const R = 52;
    const opt = { passive: false };

    window.addEventListener('touchstart', () => this.setTouch(true), { passive: true, capture: true });

    moveEl.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (this.stick.id !== null) return;
      const t = e.changedTouches[0];
      const r = moveEl.getBoundingClientRect();
      this.stick.id = t.identifier; this.stick.ox = t.clientX; this.stick.oy = t.clientY;
      base.style.left = (t.clientX - r.left - 60) + 'px'; base.style.top = (t.clientY - r.top - 60) + 'px'; base.style.bottom = 'auto';
      base.classList.add('active');
    }, opt);
    const moveStick = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier !== this.stick.id) continue;
        e.preventDefault();
        let dx = t.clientX - this.stick.ox, dy = t.clientY - this.stick.oy;
        const d = Math.hypot(dx, dy);
        if (d > R) { dx *= R / d; dy *= R / d; }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        this.stick.x = dx / R; this.stick.y = -dy / R;
      }
    };
    const endStick = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier !== this.stick.id) continue;
        this.stick.id = null; this.stick.x = 0; this.stick.y = 0;
        knob.style.transform = ''; base.classList.remove('active');
        base.style.left = ''; base.style.top = ''; base.style.bottom = '';
      }
    };
    moveEl.addEventListener('touchmove', moveStick, opt);
    moveEl.addEventListener('touchend', endStick);
    moveEl.addEventListener('touchcancel', endStick);

    lookEl.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (this.lookTouch.id !== null) return;
      const t = e.changedTouches[0];
      Object.assign(this.lookTouch, { id: t.identifier, x: t.clientX, y: t.clientY, sx: t.clientX, sy: t.clientY, t: performance.now(), moved: 0 });
    }, opt);
    lookEl.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier !== this.lookTouch.id) continue;
        e.preventDefault();
        const dx = t.clientX - this.lookTouch.x, dy = t.clientY - this.lookTouch.y;
        this.lookTouch.x = t.clientX; this.lookTouch.y = t.clientY;
        this.lookTouch.moved += Math.abs(dx) + Math.abs(dy);
        if (this.active) {
          const s = 0.0058 * settings.sens;
          this.lookX += dx * s; this.lookY += dy * s * (settings.invertY ? -1 : 1);
        }
      }
    }, opt);
    const endLook = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier !== this.lookTouch.id) continue;
        // a short tap with no drag interacts with what is in front of you
        if (this.lookTouch.moved < 10 && performance.now() - this.lookTouch.t < 260 && this.active && this.game.target) this.interactQueued = true;
        this.lookTouch.id = null;
      }
    };
    lookEl.addEventListener('touchend', endLook);
    lookEl.addEventListener('touchcancel', endLook);

    btn.addEventListener('touchstart', (e) => { e.preventDefault(); if (this.active) { this.interactQueued = true; this.interactHeld = true; } btn.classList.add('pressed'); }, opt);
    const endBtn = () => { this.interactHeld = false; btn.classList.remove('pressed'); };
    btn.addEventListener('touchend', endBtn); btn.addEventListener('touchcancel', endBtn);
    btn.addEventListener('click', () => { if (this.active && !this.touch) this.interactQueued = true; });
    pauseBtn.addEventListener('click', (e) => { e.preventDefault(); if (this.game.state === 'playing' && !this.game.modal) this.game.pause(); });
  }

  /** Movement vector: x = strafe right, y = forward. */
  move() {
    let x = 0, y = 0;
    const k = this.keys;
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    x += this.stick.x; y += this.stick.y;
    const d = Math.hypot(x, y);
    if (d > 1) { x /= d; y /= d; }
    if (!this.active) return { x: 0, y: 0, run: false };
    return { x, y, run: k.has('ShiftLeft') || k.has('ShiftRight') };
  }

  takeLook() { const r = { x: this.lookX, y: this.lookY }; this.lookX = 0; this.lookY = 0; return r; }
  takeInteract() { const v = this.interactQueued; this.interactQueued = false; return v; }
  resetTransient() { this.lookX = 0; this.lookY = 0; this.interactQueued = false; this.interactHeld = false; }
}
