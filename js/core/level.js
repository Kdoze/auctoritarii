// Base class for every chapter: colliders, interactables, triggers, timers, "unseen" changes.
import * as THREE from '../three.js';

const _frustum = new THREE.Frustum();
const _m = new THREE.Matrix4();
const _box = new THREE.Box3();
const _sphere = new THREE.Sphere();
const _ray = new THREE.Raycaster();
const _v = new THREE.Vector3(), _f = new THREE.Vector3(), _n = new THREE.Vector3(), _t = new THREE.Vector3(), _sz = new THREE.Vector3();
const HIT_MAT = new THREE.MeshBasicMaterial({ visible: false });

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
  onSkipAnxiety() { this.endAttack(true); }

  /**
   * An anxiety attack: it rises, peaks and only slowly eases — it is never "defeated", only passed
   * through. Skippable from the pause menu without any penalty. Resolves (true if skipped) once it eased.
   */
  attack(o = {}) {
    if (this.attackState) return this.guard(this.attackState.promise);
    const A = { peak: 0.85, rise: 2.5, hold: 7, fall: 7, lines: null, rate: 0.9, max: 5, intensity: 3, caption: '[o coração dispara]', ...o, t: 0 };
    A.promise = new Promise((res) => { A.res = res; });
    this.attackState = A;
    A.prevSkippable = this.anxietySkippable;
    this.anxietySkippable = true;
    if (A.caption) this.sfx(A.caption, 3);
    if (A.lines) A.storm = this.thoughts.storm(A.lines, { rate: A.rate, intensity: A.intensity, max: A.max, cut: 0.45 });
    A.prevMood = { drone: this.audio.target.drone, dissonance: this.audio.target.dissonance };
    this.audio.setMood({ drone: Math.max(A.prevMood.drone, 0.45), dissonance: 1 }, 2);
    return this.guard(A.promise);
  }

  tickAttack(dt) {
    const A = this.attackState;
    if (!A) return;
    A.t += dt;
    const { rise, hold, fall, peak } = A;
    let v;
    if (A.t < rise) v = peak * (A.t / rise);
    else if (A.t < rise + hold) v = peak * (0.9 + 0.1 * Math.sin((A.t - rise) * 1.7));
    else if (A.t < rise + hold + fall) v = peak * (1 - (A.t - rise - hold) / fall);
    else { this.endAttack(false); return; }
    if (A.storm && A.t > rise + hold * 0.8) A.storm.set('rate', A.rate * 0.4);
    if (A.storm && A.t > rise + hold + fall * 0.35) { A.storm.stop(); A.storm = null; }
    this.anx.override = Math.max(v, this.anx.base);
  }

  /** Quiet the intrusive storm of the current attack (its body still eases on its own). */
  calmStorm() { const A = this.attackState; if (A && A.storm) { A.storm.stop(); A.storm = null; } }

  endAttack(skipped = false) {
    const A = this.attackState;
    if (!A) return;
    this.attackState = null;
    if (A.storm) A.storm.stop();
    this.anx.override = null;
    if (skipped) { this.anx.level = Math.min(this.anx.level, 0.15); this.thoughts.clearStorm(); }
    this.anxietySkippable = A.prevSkippable;
    this.audio.setMood(A.prevMood, 4);
    A.res(skipped);
  }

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
    obj.updateWorldMatrix(true, true);
    // aim hitboxes must not grow the collider
    const hbs = []; obj.traverse((o) => { if (o.userData.hitbox) hbs.push([o, o.parent]); });
    for (const [h] of hbs) h.removeFromParent();
    _box.setFromObject(obj);
    for (const [h, p] of hbs) p.add(h);
    return this.addCollider(_box.min.x - pad, _box.min.z - pad, _box.max.x + pad, _box.max.z + pad);
  }

  /**
   * Register an interactable.
   * opts: label, onUse, hold (s), range, enabled, once
   */
  interact(obj, opts) {
    const it = { obj, label: 'Interagir', hold: 0, range: 2.1, enabled: true, ...opts };
    // small things get an invisible, larger target so they are easy to aim at (mouse or thumb)
    if (opts.hitbox !== false) {
      obj.updateWorldMatrix(true, true);
      _box.setFromObject(obj);
      if (!_box.isEmpty()) {
        _box.getSize(_sz);
        const min = opts.minTarget || 0.32;
        if (Math.max(_sz.x, _sz.y, _sz.z) < min * 1.2 || opts.hitbox) {
          const hb = opts.hitbox || [Math.max(_sz.x + 0.06, min), Math.max(_sz.y + 0.06, min), Math.max(_sz.z + 0.06, min)];
          this.addHitbox(obj, hb, opts.hitboxOffset);
        }
      }
    }
    obj.traverse((o) => { o.userData.interact = it; });
    this.interactables.push(it);
    return it;
  }

  /** Invisible box (world-aligned, size [w,h,d]) attached to obj that catches the aim ray. */
  addHitbox(obj, [w, h, d], offset) {
    obj.updateWorldMatrix(true, true);
    _box.setFromObject(obj);
    _box.getCenter(_t);
    if (offset) _t.add(_v.set(offset[0], offset[1], offset[2]));
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HIT_MAT);
    m.position.copy(_t);
    m.userData.hitbox = true;
    if (obj.parent) obj.attach(m); else { m.position.sub(obj.position); obj.add(m); }
    return m;
  }

  /** Snap everything hung on a wall (frames, windows, posters, notes…) flush to the surface behind it. */
  mountToWalls() {
    const items = [];
    this.root.traverse((o) => { if (o.userData.wallMount) items.push(o); });
    if (!items.length) return;
    const skip = (o) => { for (let p = o; p; p = p.parent) { if (p.userData.wallMount || p.userData.hitbox || !p.visible) return true; } return false; };
    this.root.updateMatrixWorld(true);
    for (const it of items) {
      it.getWorldPosition(_v); it.getWorldDirection(_f);
      _ray.set(_t.copy(_v).addScaledVector(_f, 0.1), _n.copy(_f).negate());
      _ray.far = 0.5;
      const hits = _ray.intersectObject(this.root, true);
      for (const h of hits) {
        if (!h.object.isMesh || !h.face || skip(h.object)) continue;
        const m = h.object.material;
        if (!m || Array.isArray(m) || m.side === THREE.DoubleSide || m.transparent || m.visible === false) continue;
        _n.copy(h.face.normal).transformDirection(h.object.matrixWorld);
        if (_n.dot(_f) < 0.7) continue;
        const d = _t.copy(_v).sub(h.point).dot(_f); // >0: in front of the surface, <0: buried in it
        _t.copy(_v).addScaledVector(_f, -d + 0.006);
        it.parent.worldToLocal(_t);
        it.position.copy(_t);
        it.updateMatrixWorld(true);
        break;
      }
    }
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
    obj.updateWorldMatrix(true, true);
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
    this.tickAttack(dt);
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
    this.attackState = null;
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
