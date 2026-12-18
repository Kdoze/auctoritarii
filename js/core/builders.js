// Geometry & furniture helpers. Everything is made of boxes, cylinders and planes.
import * as THREE from '../three.js';
import { psx } from './renderer.js';
import { T, staticTexture, textTexture, photoTexture, windowTexture, posterTexture, clockFaceTexture, digitalClockTexture, paperTexture } from './textures.js';

const matCache = new Map();

/** Lit PS1 material. `tex` may be a texture or null. `scale` = metres per texture tile. */
export function mat(color = 0xffffff, tex = null, opts = {}) {
  const key = !opts.unique && [color, tex ? tex.uuid : '-', opts.emissive || 0, opts.side || 0, opts.transparent || 0, opts.opacity || 1, opts.decal ? 'd' : ''].join('|');
  if (key && matCache.has(key)) return matCache.get(key);
  const m = psx(new THREE.MeshLambertMaterial({
    color, map: tex || null, emissive: opts.emissive || 0x000000, side: opts.side || THREE.FrontSide,
    transparent: !!opts.transparent, opacity: opts.opacity ?? 1, depthWrite: opts.depthWrite ?? true,
  }));
  // things lying flat on another surface (rugs, stains, road paint) always win the depth test
  if (opts.decal) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -6; }
  if (key) matCache.set(key, m);
  return m;
}

/** Unlit PS1 material (screens, emissive surfaces, signs). */
export function basic(color = 0xffffff, tex = null, opts = {}) {
  return psx(new THREE.MeshBasicMaterial({
    color, map: tex || null, side: opts.side || THREE.FrontSide, transparent: !!opts.transparent,
    opacity: opts.opacity ?? 1, depthWrite: opts.depthWrite ?? true, fog: opts.fog ?? true,
  }));
}

/** Re-project UVs in world-ish units so textures tile consistently on any box. */
export function worldUV(geo, scale = 1) {
  const pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i));
    let u, v;
    if (ny > 0.5) { u = x; v = z; } else if (nx > 0.5) { u = z; v = y; } else { u = x; v = y; }
    uv.setXY(i, u / scale, v / scale);
  }
  uv.needsUpdate = true;
  return geo;
}

// Large faces are split into ~1 m pieces: with PS1 vertex snapping a single huge polygon
// (a floor, a wall, a road) would make the whole surface swim and fight with what lies on it.
const seg = (n) => (n > 1.6 ? Math.min(48, Math.ceil(n / 1.2)) : 1);
export function boxGeo(w, h, d) { return new THREE.BoxGeometry(w, h, d, seg(w), seg(h), seg(d)); }

/** Box with bottom at y. Returns mesh. */
export function box(w, h, d, material, x = 0, y = 0, z = 0, uvScale = 0) {
  const g = boxGeo(w, h, d);
  if (uvScale) { g.translate(x, y + h / 2, z); worldUV(g, uvScale); g.translate(-x, -(y + h / 2), -z); }
  const m = new THREE.Mesh(g, material);
  m.position.set(x, y + h / 2, z);
  return m;
}

export function cyl(rt, rb, h, material, x = 0, y = 0, z = 0, seg = 8) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material);
  m.position.set(x, y + h / 2, z);
  return m;
}

export function plane(w, h, material, x = 0, y = 0, z = 0, ry = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, seg(w), seg(h)), material);
  m.position.set(x, y, z); m.rotation.y = ry;
  return m;
}

export function group(...children) { const g = new THREE.Group(); children.forEach((c) => c && g.add(c)); return g; }

/** Place a group at x,z with rotation (radians). */
export function place(g, x, z, ry = 0, y = 0) { g.position.set(x, y, z); g.rotation.y = ry; return g; }

// ------------------------------------------------------------------ rooms

/**
 * Build a rectangular room. Walls are placed *inside* the bounds so adjacent rooms never z-fight.
 * doors: [{ side: 'n'|'s'|'e'|'w', at: coordinate along the wall, w: width, h: height }]
 * Returns { group, colliders: [[minX,minZ,maxX,maxZ], ...] }.
 */
export function room(level, { x0, z0, x1, z1, h = 2.6, floor, wall, ceil, doors = [], skip = [], t = 0.08, floorScale = 1, wallScale = 1, baseboard = 0x2a2420 }) {
  const g = new THREE.Group();
  const W = x1 - x0, D = z1 - z0;
  if (floor) {
    const f = new THREE.Mesh(worldUV(boxGeo(W, 0.05, D).translate(x0 + W / 2, -0.025, z0 + D / 2), floorScale), floor);
    g.add(f);
  }
  if (ceil) {
    const c = new THREE.Mesh(worldUV(boxGeo(W, 0.05, D).translate(x0 + W / 2, h + 0.025, z0 + D / 2), 1), ceil);
    g.add(c);
  }
  const bbMat = mat(baseboard);
  const sides = {
    n: { a0: x0, a1: x1, fixed: z0 + t / 2, axis: 'x' },
    s: { a0: x0, a1: x1, fixed: z1 - t / 2, axis: 'x' },
    w: { a0: z0, a1: z1, fixed: x0 + t / 2, axis: 'z' },
    e: { a0: z0, a1: z1, fixed: x1 - t / 2, axis: 'z' },
  };
  for (const [side, s] of Object.entries(sides)) {
    if (skip.includes(side)) continue;
    const ds = doors.filter((d) => d.side === side).sort((a, b) => a.at - b.at);
    const segs = []; let cur = s.a0;
    for (const d of ds) { const dw = d.w || 0.95; segs.push([cur, d.at - dw / 2, d]); cur = d.at + dw / 2; }
    segs.push([cur, s.a1, null]);
    for (const [a, b, d] of segs) {
      if (b - a > 0.001) {
        const len = b - a, mid = (a + b) / 2;
        const geo = s.axis === 'x' ? boxGeo(len, h, t) : boxGeo(t, h, len);
        const px = s.axis === 'x' ? mid : s.fixed, pz = s.axis === 'x' ? s.fixed : mid;
        geo.translate(px, h / 2, pz); worldUV(geo, wallScale);
        g.add(new THREE.Mesh(geo, wall));
        const bb = s.axis === 'x' ? boxGeo(len, 0.1, t + 0.02) : boxGeo(t + 0.02, 0.1, len);
        bb.translate(px, 0.05, pz); g.add(new THREE.Mesh(bb, bbMat));
        if (s.axis === 'x') level.addCollider(a, s.fixed - t / 2, b, s.fixed + t / 2);
        else level.addCollider(s.fixed - t / 2, a, s.fixed + t / 2, b);
      }
      if (d) { // lintel above the door
        const dh = d.h || 2.05, dw = d.w || 0.95;
        if (h - dh > 0.01) {
          const geo = s.axis === 'x' ? new THREE.BoxGeometry(dw, h - dh, t) : new THREE.BoxGeometry(t, h - dh, dw);
          const px = s.axis === 'x' ? d.at : s.fixed, pz = s.axis === 'x' ? s.fixed : d.at;
          geo.translate(px, dh + (h - dh) / 2, pz); worldUV(geo, wallScale);
          g.add(new THREE.Mesh(geo, wall));
        }
      }
    }
  }
  level.root.add(g);
  return g;
}

// ------------------------------------------------------------------ doors

/**
 * Hinged door. side tells which wall plane it sits in: 'x' (wall along x, door faces z) or 'z'.
 * Returns an object with open()/close()/toggle(), .group, .panel, .isOpen, .locked.
 */
export function door(level, { x, z, axis = 'x', w = 0.9, h = 2.03, color = 0x5d4532, openDir = 1, hingeAtMin = true, open = false, locked = false, label = 'Porta', thick = 0.05, frame = true, audio = null }) {
  const pivot = new THREE.Group();
  const panel = box(w, h, thick, mat(0xffffff, T.wood('#' + new THREE.Color(color).getHexString(), 32)), 0, 0, 0);
  panel.position.set(hingeAtMin ? w / 2 : -w / 2, h / 2, 0);
  const knob = box(0.05, 0.05, 0.14, mat(0xb8a070), hingeAtMin ? w - 0.1 : -w + 0.1, 0.95, 0);
  pivot.add(panel, knob);
  const hx = axis === 'x' ? x - (hingeAtMin ? w / 2 : -w / 2) : x;
  const hz = axis === 'x' ? z : z - (hingeAtMin ? w / 2 : -w / 2);
  pivot.position.set(hx, 0, hz);
  pivot.rotation.y = axis === 'x' ? 0 : -Math.PI / 2;
  const baseRot = pivot.rotation.y;
  level.root.add(pivot);
  if (frame) {
    const fm = mat(0x3a2e24);
    const f1 = axis === 'x' ? box(0.06, h + 0.04, 0.14, fm, x - w / 2 - 0.03, 0, z) : box(0.14, h + 0.04, 0.06, fm, x, 0, z - w / 2 - 0.03);
    const f2 = axis === 'x' ? box(0.06, h + 0.04, 0.14, fm, x + w / 2 + 0.03, 0, z) : box(0.14, h + 0.04, 0.06, fm, x, 0, z + w / 2 + 0.03);
    const f3 = axis === 'x' ? box(w + 0.12, 0.06, 0.14, fm, x, h, z) : box(0.14, 0.06, w + 0.12, fm, x, h, z);
    level.root.add(f1, f2, f3);
  }
  const col = axis === 'x' ? level.addCollider(x - w / 2, z - 0.06, x + w / 2, z + 0.06) : level.addCollider(x - 0.06, z - w / 2, x + 0.06, z + w / 2);
  const d = {
    group: pivot, panel, isOpen: false, locked, angle: 0, target: 0, label, collider: col, x, z,
    open(snd = true) { if (d.isOpen) return; d.isOpen = true; d.target = (Math.PI / 2 - 0.12) * openDir * (hingeAtMin ? 1 : -1); col.enabled = false; if (snd && level.game) level.game.audio.creak({ x, y: 1, z }); },
    close(slam = false) { if (!d.isOpen) return; d.isOpen = false; d.target = 0; d.slam = slam; if (level.game) { if (slam) level.game.audio.slam({ x, y: 1, z }); else level.game.audio.creak({ x, y: 1, z }, 0.6); } },
    setOpen(v) { d.isOpen = v; d.target = v ? (Math.PI / 2 - 0.12) * openDir * (hingeAtMin ? 1 : -1) : 0; d.angle = d.target; pivot.rotation.y = baseRot + d.angle; col.enabled = !v; },
  };
  level.onUpdate((dt) => {
    const speed = d.slam ? 9 : 2.2;
    const diff = d.target - d.angle;
    if (Math.abs(diff) > 0.0005) {
      d.angle += Math.sign(diff) * Math.min(Math.abs(diff), speed * dt);
      pivot.rotation.y = baseRot + d.angle;
      if (!d.isOpen && Math.abs(d.target - d.angle) < 0.001) { col.enabled = true; d.slam = false; }
    }
  });
  if (open) d.setOpen(true);
  return d;
}

// ------------------------------------------------------------------ furniture

const wood = (c = '#6b4a30') => mat(0xffffff, T.wood(c, 8));

export function bed(sheet = '#5a6a7a', { w = 1.0, l = 2.0, messy = false, pattern = 'plain' } = {}) {
  const g = new THREE.Group();
  const fm = wood('#5a3e2a');
  g.add(box(w + 0.08, 0.32, l + 0.08, fm, 0, 0, 0));
  g.add(box(w + 0.08, 0.9, 0.06, fm, 0, 0, -l / 2 - 0.04));
  g.add(box(w, 0.16, l, mat(0xd8d4c8), 0, 0.32, 0));
  const blanket = box(w + 0.04, 0.08, l * 0.68, mat(0xffffff, T.fabric(sheet, pattern)), 0, 0.46, l * 0.15);
  const pillow = box(w * 0.7, 0.1, 0.35, mat(0xe6e2d6), 0, 0.48, -l / 2 + 0.3);
  g.add(blanket, pillow);
  g.userData.blanket = blanket; g.userData.pillow = pillow;
  if (messy) { blanket.rotation.y = 0.35; blanket.rotation.z = 0.08; blanket.position.x += 0.15; pillow.rotation.y = 0.5; pillow.position.x -= 0.12; }
  return g;
}

export function desk(c = '#6b4a30', w = 1.2, d = 0.6) {
  const g = new THREE.Group(), m = wood(c);
  g.add(box(w, 0.04, d, m, 0, 0.72, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.05, 0.72, 0.05, m, sx * (w / 2 - 0.04), 0, sz * (d / 2 - 0.04)));
  g.add(box(0.4, 0.5, d - 0.04, m, w / 2 - 0.22, 0.2, 0));
  return g;
}

export function chair(c = '#5a3e2a') {
  const g = new THREE.Group(), m = wood(c);
  g.add(box(0.44, 0.04, 0.44, m, 0, 0.45, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.04, 0.45, 0.04, m, sx * 0.19, 0, sz * 0.19));
  g.add(box(0.44, 0.5, 0.04, m, 0, 0.49, -0.2));
  return g;
}

export function wardrobe(c = '#5a3e2a', w = 1.1, h = 2.0) {
  const g = new THREE.Group(), m = wood(c);
  g.add(box(w, h, 0.55, m, 0, 0, 0));
  g.add(box(0.01, h - 0.1, 0.01, mat(0x221a14), 0, 0.05, 0.28));
  g.add(box(0.03, 0.15, 0.03, mat(0xb8a070), -0.06, 1.0, 0.29), box(0.03, 0.15, 0.03, mat(0xb8a070), 0.06, 1.0, 0.29));
  return g;
}

export function shelf(c = '#6b4a30', w = 0.9, h = 1.6, books = true, seed = 1) {
  const g = new THREE.Group(), m = wood(c);
  g.add(box(w, h, 0.03, m, 0, 0, -0.14));
  g.add(box(0.03, h, 0.3, m, -w / 2, 0, 0), box(0.03, h, 0.3, m, w / 2, 0, 0));
  const n = Math.round(h / 0.4);
  for (let i = 0; i <= n; i++) g.add(box(w, 0.03, 0.3, m, 0, i * (h / n) - (i === n ? 0.03 : 0), 0));
  g.userData.books = [];
  if (books) {
    const cols = [0x7a2e2e, 0x2e4a7a, 0x3e6a3a, 0x8a7a3a, 0x5a3a6a, 0x9a8a7a];
    let s = seed;
    for (let i = 0; i < n; i++) {
      let x = -w / 2 + 0.05;
      while (x < w / 2 - 0.08) {
        s = (s * 9301 + 49297) % 233280; const r = s / 233280;
        const bw = 0.03 + r * 0.04, bh = 0.2 + r * 0.12;
        if (r > 0.82) { x += 0.08; continue; }
        const b = box(bw, bh, 0.2, mat(cols[(i * 7 + Math.floor(r * 60)) % cols.length]), x + bw / 2, i * (h / n) + 0.03, 0);
        g.add(b); g.userData.books.push(b);
        x += bw + 0.005;
      }
    }
  }
  return g;
}

export function nightstand(c = '#6b4a30') {
  const g = new THREE.Group(), m = wood(c);
  g.add(box(0.45, 0.5, 0.4, m, 0, 0, 0));
  const drawer = box(0.4, 0.16, 0.02, mat(0x4a3424), 0, 0.28, 0.2);
  g.add(drawer); g.userData.drawer = drawer;
  return g;
}

export function lampShade(color = 0xd8c8a0, on = true) {
  const g = new THREE.Group();
  g.add(cyl(0.08, 0.1, 0.03, mat(0x3a3a3a), 0, 0, 0));
  g.add(cyl(0.012, 0.012, 0.3, mat(0x6a6a6a), 0, 0.03, 0));
  const shade = cyl(0.09, 0.15, 0.18, on ? basic(color) : mat(color), 0, 0.3, 0);
  g.add(shade); g.userData.shade = shade; g.userData.color = color;
  return g;
}

export function floorLamp(color = 0xffd8a0) {
  const g = new THREE.Group();
  g.add(cyl(0.16, 0.18, 0.03, mat(0x2a2a2a), 0, 0, 0));
  g.add(cyl(0.015, 0.015, 1.45, mat(0x5a5a5a), 0, 0.03, 0));
  const shade = cyl(0.17, 0.25, 0.3, basic(color), 0, 1.42, 0);
  g.add(shade); g.userData.shade = shade;
  return g;
}

export function ceilingLight(color = 0xe8f0ff, on = true) {
  const g = new THREE.Group();
  const s = box(0.5, 0.05, 0.12, on ? basic(color) : mat(0x888888), 0, -0.06, 0);
  g.add(s); g.userData.shade = s;
  return g;
}

export function bulb(color = 0xfff0d0) {
  const g = new THREE.Group();
  g.add(cyl(0.005, 0.005, 0.35, mat(0x222222), 0, -0.35, 0));
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), basic(color));
  b.position.y = -0.38; g.add(b); g.userData.shade = b;
  return g;
}

export function sofa(c = '#4a5a4a', w = 2.0) {
  const g = new THREE.Group(), m = mat(0xffffff, T.fabric(c));
  g.add(box(w, 0.42, 0.85, m, 0, 0, 0));
  g.add(box(w, 0.45, 0.2, m, 0, 0.42, -0.33));
  g.add(box(0.18, 0.25, 0.85, m, -w / 2 + 0.09, 0.42, 0), box(0.18, 0.25, 0.85, m, w / 2 - 0.09, 0.42, 0));
  return g;
}

export function armchair(c = '#5a4038') { return sofa(c, 0.9); }

export function coffeeTable(c = '#5a3e2a') {
  const g = new THREE.Group(), m = wood(c);
  g.add(box(1.0, 0.04, 0.55, m, 0, 0.38, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.04, 0.38, 0.04, m, sx * 0.45, 0, sz * 0.23));
  return g;
}

export function table(c = '#4a3020', w = 1.4, d = 0.9, h = 0.76) {
  const g = new THREE.Group(), m = wood(c);
  const top = box(w, 0.05, d, m, 0, h - 0.05, 0);
  g.add(top); g.userData.top = top;
  const legs = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = box(0.06, h - 0.05, 0.06, m, sx * (w / 2 - 0.06), 0, sz * (d / 2 - 0.06)); legs.push(l); g.add(l); }
  g.userData.legs = legs;
  return g;
}

/** CRT television with animated static. Returns group with .userData.tex (static texture). */
export function tv(staticOn = true) {
  const g = new THREE.Group();
  g.add(box(0.62, 0.48, 0.5, mat(0x2a2a2c), 0, 0, 0));
  const tex = staticTexture();
  const screen = plane(0.46, 0.34, staticOn ? basic(0xffffff, tex) : mat(0x101214), 0, 0.25, 0.251);
  g.add(screen);
  g.userData.tex = tex; g.userData.screen = screen;
  return g;
}

export function tvStand(c = '#3a2a1e') {
  const g = new THREE.Group(), m = wood(c);
  g.add(box(1.0, 0.45, 0.45, m, 0, 0, 0));
  return g;
}

/** Picture frame on a wall. Normal faces +z of the group. */
export function frame(photoKind = 0, w = 0.32, h = 0.24) {
  const g = new THREE.Group();
  // back of the frame sits on the wall (z = 0); the photo is clearly in front of the wood
  g.add(box(w + 0.05, h + 0.05, 0.024, mat(0x2e241c), 0, -(h + 0.05) / 2, 0.012));
  const ph = plane(w, h, mat(0xffffff, photoTexture(photoKind)), 0, 0, 0.03);
  g.add(ph);
  g.userData.photo = ph;
  g.userData.wallMount = true;
  return g;
}

/** Window in a wall. Normal faces +z. */
export function windowPane(kind = 'night', w = 0.9, h = 1.1) {
  const g = new THREE.Group();
  const fm = mat(0xd0ccc0);
  // the view sits a little in front of the wall, framed by a deeper casing
  const glass = plane(w, h, basic(0xffffff, windowTexture(kind)), 0, h / 2, 0.014);
  g.add(glass);
  g.add(box(w + 0.1, 0.06, 0.08, fm, 0, -0.03, 0.04), box(w + 0.1, 0.06, 0.08, fm, 0, h - 0.03, 0.04));
  g.add(box(0.06, h, 0.08, fm, -w / 2 - 0.02, 0, 0.04), box(0.06, h, 0.08, fm, w / 2 + 0.02, 0, 0.04), box(0.04, h, 0.05, fm, 0, 0, 0.04));
  g.add(box(w + 0.2, 0.04, 0.16, fm, 0, -0.06, 0.08));
  g.userData.glass = glass;
  g.userData.wallMount = true;
  return g;
}

export function curtain(color = '#6a5a6a', w = 0.55, h = 1.4) {
  const m = mat(0xffffff, T.fabric(color), { side: THREE.DoubleSide });
  const geo = new THREE.PlaneGeometry(w, h, 4, 4);
  geo.translate(0, -h / 2, 0);
  const mesh = new THREE.Mesh(geo, m);
  mesh.userData.base = geo.attributes.position.array.slice();
  return mesh;
}

export function wallClock() {
  const g = new THREE.Group();
  g.add(cyl(0.17, 0.17, 0.04, mat(0x3a2a20), 0, 0, 0, 12));
  g.children[0].rotation.x = Math.PI / 2; g.children[0].position.set(0, 0, 0.02);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.15, 12), basic(0xffffff, clockFaceTexture()));
  face.position.z = 0.046; g.add(face);
  g.userData.wallMount = true;
  const hm = basic(0x1a1a1a);
  const hour = new THREE.Group(), min = new THREE.Group(), sec = new THREE.Group();
  hour.add(box(0.012, 0.075, 0.005, hm, 0, 0, 0)); min.add(box(0.008, 0.115, 0.005, hm, 0, 0, 0));
  sec.add(box(0.004, 0.12, 0.004, basic(0x902020), 0, 0, 0));
  for (const [hh, zz] of [[hour, 0.051], [min, 0.055], [sec, 0.059]]) { hh.position.z = zz; g.add(hh); }
  Object.assign(g.userData, { hour, min, sec });
  /** set time in minutes since midnight (float) */
  g.setTime = (mins) => {
    const h12 = (mins / 60) % 12;
    hour.rotation.z = -h12 / 12 * Math.PI * 2;
    min.rotation.z = -(mins % 60) / 60 * Math.PI * 2;
    sec.rotation.z = -((mins * 60) % 60) / 60 * Math.PI * 2;
  };
  return g;
}

export function digitalClock(text = '18:47') {
  const g = new THREE.Group();
  g.add(box(0.2, 0.08, 0.08, mat(0x1a1a1a), 0, 0, 0));
  const s = plane(0.16, 0.05, basic(0xffffff, digitalClockTexture(text)), 0, 0.04, 0.041);
  g.add(s); g.userData.screen = s;
  return g;
}

export function poster(kind = 0, w = 0.45, h = 0.62) {
  const p = plane(w, h, mat(0xffffff, posterTexture(kind)));
  p.userData.wallMount = true;
  return p;
}

export function note(lines, opts = {}) {
  const tex = textTexture(lines, { w: 96, h: 96, size: 15, ...opts });
  const m = plane(opts.pw || 0.16, opts.ph || 0.16, mat(0xffffff, tex, { side: THREE.DoubleSide }));
  m.userData.wallMount = true;
  return m;
}

export function paper(kind = 'lines', seedN = 1, w = 0.21, d = 0.28) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(0xffffff, paperTexture(kind, seedN), { side: THREE.DoubleSide, decal: true }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

export function plant(potColor = 0x8a5a3a, leaf = 0x3f6a3a, h = 0.6) {
  const g = new THREE.Group();
  g.add(cyl(0.13, 0.1, 0.22, mat(potColor), 0, 0, 0));
  const lm = mat(leaf);
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2;
    const l = box(0.06, h * (0.5 + (i % 3) * 0.2), 0.02, lm, Math.cos(a) * 0.05, 0.2, Math.sin(a) * 0.05);
    l.rotation.set(Math.sin(a) * 0.5, a, Math.cos(a) * 0.5);
    g.add(l);
  }
  return g;
}

export function rug(color = '#6a3a3a', w = 1.6, d = 1.1) {
  const m = box(w, 0.02, d, mat(0xffffff, T.carpet(color), { decal: true }), 0, 0.001, 0);
  return m;
}

export function sink() {
  const g = new THREE.Group();
  g.add(box(0.6, 0.82, 0.45, mat(0xcfcfc8), 0, 0, 0));
  g.add(box(0.44, 0.05, 0.3, mat(0x8a9298), 0, 0.8, 0.02));
  g.add(box(0.04, 0.18, 0.04, mat(0xb0b0b0), 0, 0.82, -0.16));
  return g;
}

export function counter(w = 2.0, c = '#d8d2c0') {
  const g = new THREE.Group();
  g.add(box(w, 0.86, 0.6, wood('#7a6a5a'), 0, 0, 0));
  g.add(box(w + 0.02, 0.04, 0.62, mat(0xffffff, T.tiles(c, '#bdb6a2', 2)), 0, 0.86, 0));
  return g;
}

export function fridge() {
  const g = new THREE.Group();
  g.add(box(0.7, 1.75, 0.65, mat(0xdedad0), 0, 0, 0));
  g.add(box(0.7, 0.01, 0.01, mat(0x888888), 0, 1.15, 0.33));
  g.add(box(0.03, 0.4, 0.03, mat(0x9a9a9a), 0.28, 1.25, 0.34), box(0.03, 0.3, 0.03, mat(0x9a9a9a), 0.28, 0.7, 0.34));
  return g;
}

export function stove() {
  const g = new THREE.Group();
  g.add(box(0.6, 0.86, 0.6, mat(0xd6d2c6), 0, 0, 0));
  for (const [x, z] of [[-0.14, -0.12], [0.14, -0.12], [-0.14, 0.12], [0.14, 0.12]]) g.add(cyl(0.07, 0.07, 0.02, mat(0x222222), x, 0.86, z));
  return g;
}

export function toilet() {
  const g = new THREE.Group(), m = mat(0xe0e0da);
  g.add(box(0.38, 0.4, 0.5, m, 0, 0, 0.05), box(0.4, 0.4, 0.18, m, 0, 0.35, -0.2));
  return g;
}

export function bathtub() {
  const g = new THREE.Group(), m = mat(0xe0e0da);
  g.add(box(0.75, 0.55, 1.6, m, 0, 0, 0));
  g.add(box(0.6, 0.02, 1.45, mat(0x9aa6ac), 0, 0.54, 0));
  return g;
}

export function mirrorPlane(w = 0.6, h = 0.8, color = 0x2a3036) {
  const g = new THREE.Group();
  g.add(box(w + 0.06, h + 0.06, 0.03, mat(0x3a2e24), 0, -(h + 0.06) / 2, 0.015));
  const glass = plane(w, h, basic(color), 0, 0, 0.036);
  g.add(glass); g.userData.glass = glass;
  g.userData.wallMount = true;
  return g;
}

export function phoneLandline() {
  const g = new THREE.Group();
  g.add(box(0.2, 0.07, 0.22, mat(0xc8beaa), 0, 0, 0));
  g.add(box(0.22, 0.05, 0.06, mat(0xb8ae9a), 0, 0.07, -0.04));
  return g;
}

export function cellphone(on = false) {
  const g = new THREE.Group();
  g.add(box(0.075, 0.012, 0.15, mat(0x18181a), 0, 0, 0));
  const scr = box(0.066, 0.002, 0.135, on ? basic(0x6fa0c0) : mat(0x0a0a0c), 0, 0.012, 0);
  g.add(scr); g.userData.screen = scr;
  return g;
}

export function cassettePlayer() {
  const g = new THREE.Group();
  g.add(box(0.36, 0.11, 0.2, mat(0x2a2a2a), 0, 0, 0));
  g.add(box(0.16, 0.06, 0.005, mat(0x111111), -0.05, 0.03, 0.101));
  const rec = box(0.03, 0.015, 0.03, basic(0x400808), 0.12, 0.11, 0.04);
  g.add(rec); g.userData.rec = rec;
  for (let i = 0; i < 4; i++) g.add(box(0.025, 0.012, 0.03, mat(0x666666), 0.06 + i * 0.03 - 0.06, 0.11, 0.07));
  g.add(box(0.012, 0.25, 0.012, mat(0x888888), -0.15, 0.11, -0.08));
  return g;
}

export function cassette(color = 0xdcd4c0) {
  const g = new THREE.Group();
  g.add(box(0.1, 0.016, 0.064, mat(0x1e1e1e), 0, 0, 0));
  g.add(box(0.08, 0.002, 0.03, mat(color), 0, 0.016, -0.008));
  return g;
}

export function book(color = 0x7a2e2e) {
  return box(0.16, 0.035, 0.23, mat(color), 0, 0, 0);
}

export function glass() {
  return cyl(0.035, 0.03, 0.11, mat(0xaabbc4, null, { transparent: true, opacity: 0.6 }), 0, 0, 0, 7);
}

export function mug(color = 0xc8a060) {
  const g = new THREE.Group();
  g.add(cyl(0.045, 0.04, 0.1, mat(color), 0, 0, 0, 7));
  return g;
}

export function shoes(color = 0x2a2a2a) {
  const g = new THREE.Group(), m = mat(color);
  g.add(box(0.1, 0.09, 0.27, m, -0.07, 0, 0), box(0.1, 0.09, 0.27, m, 0.07, 0, 0.03));
  return g;
}

export function shirt(color = '#7a3a3a') {
  const m = box(0.45, 0.03, 0.35, mat(0xffffff, T.fabric(color)), 0, 0, 0);
  m.rotation.y = 0.4;
  return m;
}

export function toy(color = 0xb04030) {
  const g = new THREE.Group(), m = mat(color);
  g.add(box(0.18, 0.08, 0.1, m, 0, 0.04, 0));
  g.add(box(0.06, 0.12, 0.06, m, 0.08, 0.08, 0));
  for (const x of [-0.06, 0.04]) g.add(box(0.025, 0.06, 0.025, mat(0x3a2a20), x, 0, 0.035), box(0.025, 0.06, 0.025, mat(0x3a2a20), x, 0, -0.035));
  return g;
}

export function guitar() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 9), mat(0x8a4a22));
  body.rotation.x = Math.PI / 2; body.position.y = 0.25; g.add(body);
  g.add(box(0.05, 0.6, 0.03, mat(0x3a2414), 0, 0.42, 0));
  return g;
}

export function recordPlayer() {
  const g = new THREE.Group();
  g.add(box(0.42, 0.1, 0.34, wood('#3a2a1e'), 0, 0, 0));
  const disc = cyl(0.14, 0.14, 0.008, mat(0x111111), -0.03, 0.1, 0, 12);
  g.add(disc); g.userData.disc = disc;
  g.add(box(0.02, 0.02, 0.18, mat(0xaaaaaa), 0.15, 0.12, 0));
  return g;
}

export function kettle() {
  const g = new THREE.Group();
  g.add(cyl(0.08, 0.1, 0.18, mat(0xb8b8b0), 0, 0, 0, 8));
  g.add(box(0.03, 0.03, 0.1, mat(0x222222), 0, 0.2, 0));
  return g;
}

export function bench() {
  const g = new THREE.Group(), m = wood('#5a4030'), iron = mat(0x2a2c2e);
  for (let i = 0; i < 3; i++) g.add(box(1.6, 0.03, 0.12, m, 0, 0.44, -0.16 + i * 0.14));
  for (let i = 0; i < 2; i++) { const b = box(1.6, 0.1, 0.025, m, 0, 0.6 + i * 0.14, -0.26); b.rotation.x = -0.15; g.add(b); }
  for (const x of [-0.7, 0.7]) { g.add(box(0.05, 0.44, 0.4, iron, x, 0, -0.04)); g.add(box(0.05, 0.4, 0.05, iron, x, 0.44, -0.27)); }
  return g;
}

export function streetLamp() {
  const g = new THREE.Group();
  g.add(cyl(0.05, 0.07, 4.2, mat(0x3a3c40), 0, 0, 0, 6));
  g.add(box(0.8, 0.06, 0.08, mat(0x3a3c40), 0.4, 4.1, 0));
  const head = box(0.3, 0.1, 0.18, basic(0xffd8a0), 0.75, 3.98, 0);
  g.add(head); g.userData.head = head;
  return g;
}

export function tree(h = 4, color = 0x2f3f2a) {
  const g = new THREE.Group();
  g.add(cyl(0.1, 0.14, h * 0.45, mat(0x3a2a1e), 0, 0, 0, 6));
  const c = new THREE.Mesh(new THREE.ConeGeometry(h * 0.3, h * 0.7, 6), mat(color));
  c.position.y = h * 0.62; g.add(c);
  const c2 = new THREE.Mesh(new THREE.ConeGeometry(h * 0.22, h * 0.5, 6), mat(color));
  c2.position.y = h * 0.9; g.add(c2);
  return g;
}

export function houseFacade(w = 7, d = 7, wallColor = '#8a8478', roof = true, seedN = 0) {
  const g = new THREE.Group();
  const wm = mat(0xffffff, T.plaster(wallColor));
  g.add(box(w, 3.0, d, wm, 0, 0, 0, 2));
  if (roof) {
    const r = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.76, 1.7, 4), mat(0xffffff, T.roof()));
    r.rotation.y = Math.PI / 4; r.position.y = 3.85; r.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d)); g.add(r);
  }
  const lit = (seedN * 7) % 5 === 0;
  const wmat = basic(lit ? 0xd8b070 : 0x1a2030);
  for (const x of [-w / 4, w / 4]) g.add(plane(0.9, 0.9, wmat, x, 1.6, d / 2 + 0.03));
  g.add(plane(0.9, 2.0, mat(0x4a3428), 0, 1.0, d / 2 + 0.03));
  return g;
}

/** Fence segment along x. */
export function fence(len = 6, color = 0xcfc8b8) {
  const g = new THREE.Group(), m = mat(color);
  for (let x = -len / 2; x <= len / 2; x += 0.25) g.add(box(0.06, 0.8, 0.03, m, x, 0, 0));
  g.add(box(len, 0.06, 0.04, m, 0, 0.55, 0.02), box(len, 0.06, 0.04, m, 0, 0.2, 0.02));
  return g;
}

/**
 * Merge every mesh under `root` into one mesh per material (static scenery only).
 * Multi-material boxes are split by face group. Returns the merged meshes.
 */
export function mergeByMaterial(root) {
  root.updateMatrixWorld(true);
  const buckets = new Map();
  const nm = new THREE.Matrix3(), v = new THREE.Vector3();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const geo = o.geometry, P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv;
    const idx = geo.index ? geo.index.array : null;
    const count = idx ? idx.length : P.count;
    const groups = geo.groups.length ? geo.groups : [{ start: 0, count, materialIndex: 0 }];
    nm.getNormalMatrix(o.matrixWorld);
    for (const g of groups) {
      const m = Array.isArray(o.material) ? o.material[g.materialIndex] : o.material;
      if (!m) continue;
      let b = buckets.get(m);
      if (!b) buckets.set(m, (b = { pos: [], nor: [], uv: [], idx: [] }));
      const remap = new Map();
      for (let i = g.start; i < g.start + g.count; i++) {
        const vi = idx ? idx[i] : i;
        let ni = remap.get(vi);
        if (ni === undefined) {
          ni = b.pos.length / 3; remap.set(vi, ni);
          v.fromBufferAttribute(P, vi).applyMatrix4(o.matrixWorld); b.pos.push(v.x, v.y, v.z);
          v.fromBufferAttribute(N, vi).applyMatrix3(nm).normalize(); b.nor.push(v.x, v.y, v.z);
          if (U) b.uv.push(U.getX(vi), U.getY(vi)); else b.uv.push(0, 0);
        }
        b.idx.push(ni);
      }
    }
  });
  const out = [];
  for (const [m, b] of buckets) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    g.setIndex(b.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(b.idx, 1) : new THREE.Uint16BufferAttribute(b.idx, 1));
    g.computeBoundingSphere();
    out.push(new THREE.Mesh(g, m));
  }
  return out;
}
