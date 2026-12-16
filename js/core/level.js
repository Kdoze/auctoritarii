// Base class for every chapter: colliders, interactables, triggers, timers, "unseen" changes.
import * as THREE from '../three.js';

const _frustum = new THREE.Frustum();
const _m = new THREE.Matrix4();
const _box = new THREE.Box3();
const _sphere = new THREE.Sphere();

export class Level {
  constructor(game) {
    this.game = game;
    this.audio = game.audio;
    this.thoughts = game.thoughts;
    this.ui = game.ui;
    this.player = game.player;
    this.anx = game.anxiety;
    this.root = new THREE.Group();
    this.colliders = [];
    this.interactables = [];
    this.triggers = [];
    this.updaters = [];
    this.waiters = [];
    this.watchers = [];
    this.loops = [];
    this.time = 0;
    this.alive = true;
    this.softFloor = false;
    this.anxietySkippable = false;
  }

  // ---- lifecycle (override) ----
  build() {}
  start() {}
  onSkipAnxiety() {}

  // ---- environment ----
  env({ bg = 0x000000, fog = 0x000000, near = 2, far = 18, ambient = 0x202028, ambientI = 1, hemi = null } = {}) {
    const sc = this.game.scene;
    sc.background = new THREE.Color(bg);
    sc.fog = new THREE.Fog(fog, near, far);
    this.ambient = new THREE.AmbientLight(ambient, ambientI);
    this.root.add(this.ambient);
    if (hemi) { this.hemi = new THREE.HemisphereLight(hemi[0], hemi[1], hemi[2]); this.root.add(this.hemi); }
  }

  light(color, intensity, distance, x, y, z, decay = 1.4) {
    const l = new THREE.PointLight(color, intensity, distance, decay);
    l.position.set(x, y, z);
    this.root.add(l);
    return l;
  }

  add(...objs) { objs.forEach((o) => this.root.add(o)); return objs[0]; }

  addCollider(minX, minZ, maxX, maxZ) {
    const c = { minX: Math.min(minX, maxX), minZ: Math.min(minZ, maxZ), maxX: Math.max(minX, maxX), maxZ: Math.max(minZ, maxZ), enabled: true };
    this.colliders.push(c);
    return c;
  }

  /** Collider from an object's world bounding box (call after placing it). */
  solid(obj, pad = 0) {
    obj.updateMatrixWorld(true);
    _box.setFromObject(obj);
    return this.addCollider(_box.min.x - pad, _box.min.z - pad, _box.max.x + pad, _box.max.z + pad);
  }

  /**
   * Register an interactable.
   * opts: label, onUse, hold (s), range, enabled, once
   */
  interact(obj, opts) {
    const it = { obj, label: 'Interagir', hold: 0, range: 2.1, enabled: true, ...opts };
    obj.traverse((o) => { o.userData.interact = it; });
    this.interactables.push(it);
    return it;
  }

  trigger(minX, minZ, maxX, maxZ, fn, { once = true } = {}) {
    const t = { minX, minZ, maxX, maxZ, fn, once, inside: false, enabled: true };
    this.triggers.push(t);
    return t;
  }

  onUpdate(fn) { this.updaters.push(fn); return fn; }

  wait(sec) { return new Promise((res) => this.waiters.push({ t: this.time + sec, res })); }

  waitUntil(pred) { return new Promise((res) => this.waiters.push({ pred, res })); }

  /** Run fn once the object has been out of view for `sec` seconds. */
  whenUnseen(obj, sec, fn) {
    const w = { obj, sec, fn, hidden: 0, done: false };
    this.watchers.push(w);
    return w;
  }

  isVisible(obj) {
    const cam = this.player.camera;
    _m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_m);
    obj.updateMatrixWorld(true);
    _box.setFromObject(obj);
    if (_box.isEmpty()) return false;
    _box.getBoundingSphere(_sphere);
    if (!_frustum.intersectsSphere(_sphere)) return false;
    return cam.position.distanceTo(_sphere.center) < 30;
  }

  loop(kind, pos, vol, opts) { const l = this.audio.loop(kind, pos, vol, opts); this.loops.push(l); return l; }

  /** Promise that only settles while this level is still alive (scripts stop when it is disposed). */
  guard(p) { return new Promise((res) => { Promise.resolve(p).then((v) => { if (this.alive) res(v); }); }); }
  say(text, opts) { return this.guard(this.thoughts.say(text, opts)); }
  seq(items, gap) { return this.guard(this.thoughts.sequence(items, gap)); }
  choice(q, opts, extra) { return this.guard(this.ui.choice(q, opts, extra)); }
  doc(d) { return this.guard(this.ui.doc(d)); }
  look(p, dur) { return this.guard(this.player.lookAt(p, dur)); }
  voice(text, opts = {}) {
    const dur = this.audio.speak(text, opts);
    this.ui.sub(text, { kind: 'voice', who: opts.who || 'voz distante', dur: Math.max(2.6, dur + 1.2) });
    return this.wait(dur + 0.4);
  }
  sfx(caption, dur = 2.5) { this.ui.sub(caption, { kind: 'sfx', dur }); }

  objective(o) { this.ui.setObjective(o); }

  async finish(next) {
    if (this.finishing) return;
    this.finishing = true;
    await this.game.nextChapter(next);
  }

  // ---- per-frame ----
  tick(dt) {
    this.time += dt;
    for (const fn of this.updaters) fn(dt, this.time);
    const p = this.player.pos;
    for (const t of this.triggers) {
      if (!t.enabled) continue;
      const inside = p.x >= t.minX && p.x <= t.maxX && p.z >= t.minZ && p.z <= t.maxZ;
      if (inside && !t.inside) { t.fn(); if (t.once) t.enabled = false; }
      t.inside = inside;
    }
    for (let i = this.waiters.length - 1; i >= 0; i--) {
      const w = this.waiters[i];
      if ((w.t !== undefined && this.time >= w.t) || (w.pred && w.pred())) { this.waiters.splice(i, 1); w.res(); }
    }
    if (this.watchers.length) {
      for (const w of this.watchers) {
        if (w.done) continue;
        if (this.isVisible(w.obj)) w.hidden = 0; else w.hidden += dt;
        if (w.hidden >= w.sec) { w.done = true; w.fn(); }
      }
      this.watchers = this.watchers.filter((w) => !w.done);
    }
  }

  dispose() {
    this.alive = false;
    this.loops.forEach((l) => l.stop(0.4));
    this.waiters = [];
    this.root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach((m) => { if (m.map && m.map.isCanvasTexture && !m.map.cached) { /* textures may be shared through cache */ } });
      }
    });
    this.root.removeFromParent();
  }
}
