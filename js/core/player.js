// First-person controller with circle-vs-box collisions.
import * as THREE from '../three.js';
import { settings } from './settings.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Player {
  constructor(game) {
    this.game = game;
    this.camera = new THREE.PerspectiveCamera(72, 16 / 9, 0.05, 140);
    this.camera.rotation.order = 'YXZ';
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector2();
    this.yaw = 0; this.pitch = 0; this.roll = 0;
    this.eye = 1.62; this.eyeCur = 1.62;
    this.radius = 0.26;
    this.speed = 1.75;
    this.speedMul = 1;
    this.canMove = true; this.canLook = true;
    this.bobPhase = 0; this.bobAmt = 0; this.stepDist = 0;
    this.fovBase = 72; this.fovOffset = 0; this.fovCur = 72;
    this.seat = null;
    this.auto = null; // automatic look target
    this.idleTime = 0;
    this.moved = 0; // total distance walked
    this.stepVol = 0.08;
    this.pitchLimit = 1.35;
  }

  spawn(x, z, yaw = 0, eye = 1.62) {
    this.pos.set(x, 0, z);
    this.yaw = yaw; this.pitch = 0; this.roll = 0;
    this.eye = eye; this.eyeCur = eye;
    this.vel.set(0, 0); this.seat = null; this.auto = null;
    this.canMove = true; this.canLook = true; this.speedMul = 1;
    this.applyCamera(0);
  }

  setAspect(a) {
    this.camera.aspect = a;
    // keep horizontal framing reasonable in portrait
    this.fovBase = a < 1 ? 88 : 72;
    this.camera.updateProjectionMatrix();
  }

  /** Smoothly turn to look at a world point. */
  lookAt(p, dur = 1.2) {
    const dx = p.x - this.pos.x, dz = p.z - this.pos.z;
    const y = (p.y ?? this.eye) - (this.pos.y + this.eyeCur);
    let yaw = Math.atan2(-dx, -dz);
    while (yaw - this.yaw > Math.PI) yaw -= Math.PI * 2;
    while (yaw - this.yaw < -Math.PI) yaw += Math.PI * 2;
    const pitch = Math.atan2(y, Math.hypot(dx, dz));
    this.auto = { y0: this.yaw, p0: this.pitch, y1: yaw, p1: pitch, t: 0, dur };
    return new Promise((res) => { this.auto.res = res; });
  }

  sit(x, z, yaw, seatEye = 1.12, onStand = null, locked = false) {
    this.seat = { prev: { x: this.pos.x, z: this.pos.z, eye: this.eye }, onStand, locked };
    this.pos.x = x; this.pos.z = z;
    this.eye = seatEye;
    this.canMove = false;
    this.lookAt({ x: x - Math.sin(yaw) * 3, y: seatEye - 0.1, z: z - Math.cos(yaw) * 3 }, 0.9);
  }

  stand() {
    if (!this.seat) return;
    const s = this.seat; this.seat = null;
    this.pos.x = s.prev.x; this.pos.z = s.prev.z; this.eye = s.prev.eye; this.canMove = true;
    if (s.onStand) s.onStand();
  }

  update(dt, input, colliders) {
    const look = input.takeLook();
    if (this.auto) {
      const a = this.auto; a.t += dt;
      const k = clamp(a.t / a.dur, 0, 1), e = k * k * (3 - 2 * k);
      this.yaw = a.y0 + (a.y1 - a.y0) * e; this.pitch = a.p0 + (a.p1 - a.p0) * e;
      if (k >= 1) { this.auto = null; if (a.res) a.res(); }
    } else if (this.canLook) {
      this.yaw -= look.x; this.pitch = clamp(this.pitch - look.y, -this.pitchLimit, this.pitchLimit);
    }

    const raw = input.move();
    if (this.seat && !this.seat.locked && Math.hypot(raw.x, raw.y) > 0.5) this.stand();
    const mv = this.canMove ? raw : { x: 0, y: 0 };
    const sp = this.speed * this.speedMul * (mv.run ? 1.45 : 1);
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    const tx = (fx * mv.y + rx * mv.x) * sp, tz = (fz * mv.y + rz * mv.x) * sp;
    const acc = 1 - Math.exp(-dt * 9);
    this.vel.x += (tx - this.vel.x) * acc; this.vel.y += (tz - this.vel.y) * acc;

    const ox = this.pos.x, oz = this.pos.z;
    if (this.seat) this.vel.set(0, 0);
    else {
      this.pos.x += this.vel.x * dt;
      this.resolve(colliders);
      this.pos.z += this.vel.y * dt;
      this.resolve(colliders);
    }
    const d = Math.hypot(this.pos.x - ox, this.pos.z - oz);
    this.moved += d;

    const moving = Math.hypot(mv.x, mv.y) > 0.1 && d > 0.0005;
    if (moving || Math.abs(look.x) + Math.abs(look.y) > 0.002) this.idleTime = 0; else this.idleTime += dt;

    // footsteps & head bob
    this.stepDist += d;
    if (this.stepDist > 0.72) { this.stepDist = 0; this.game.audio.step(this.stepVol, this.game.level?.softFloor); }
    const bobTarget = moving && settings.sway ? 1 : 0;
    this.bobAmt += (bobTarget - this.bobAmt) * (1 - Math.exp(-dt * 6));
    this.bobPhase += d * 8.6;

    this.eyeCur += (this.eye - this.eyeCur) * (1 - Math.exp(-dt * 5));
    this.applyCamera(dt);
  }

  applyCamera(dt) {
    const cam = this.camera;
    const bob = Math.sin(this.bobPhase) * 0.028 * this.bobAmt;
    const sway = Math.cos(this.bobPhase * 0.5) * 0.012 * this.bobAmt;
    cam.position.set(this.pos.x + Math.cos(this.yaw) * sway, this.pos.y + this.eyeCur + bob, this.pos.z - Math.sin(this.yaw) * sway);
    cam.rotation.set(this.pitch, this.yaw, this.roll * (settings.sway ? 1 : 0.2));
    const fovT = this.fovBase + this.fovOffset;
    this.fovCur += (fovT - this.fovCur) * (1 - Math.exp(-(dt || 1) * 3));
    if (Math.abs(cam.fov - this.fovCur) > 0.01) { cam.fov = this.fovCur; cam.updateProjectionMatrix(); }
  }

  resolve(colliders) {
    const r = this.radius, p = this.pos;
    for (let it = 0; it < 2; it++) {
      for (const c of colliders) {
        if (!c.enabled) continue;
        const cx = clamp(p.x, c.minX, c.maxX), cz = clamp(p.z, c.minZ, c.maxZ);
        const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-9) {
          const dd = Math.sqrt(d2), push = r - dd;
          p.x += dx / dd * push; p.z += dz / dd * push;
        } else {
          const opts = [[c.minX - r - p.x, 0], [c.maxX + r - p.x, 0], [0, c.minZ - r - p.z], [0, c.maxZ + r - p.z]];
          opts.sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]));
          p.x += opts[0][0]; p.z += opts[0][1];
        }
      }
    }
  }
}
