// The childhood house, shared by several chapters with different variants.
//
//  Layout (metres, y up, -z = north):
//    Hallway   x[-1, 1]  z[-8, 4]   front door at z=4
//    Child     x[-5,-1]  z[-8,-3]   door W z=-5.5
//    Bathroom  x[-4,-1]  z[-3, 0]   door W z=-1.5
//    Parents   x[-5,-1]  z[ 0, 4]   door W z=1.8
//    Kitchen   x[ 1, 6]  z[-7,-1]   door E z=-3.5
//    Living    x[ 1, 7]  z[-1, 4]   archway E z=1.5
import * as THREE from '../three.js';
import * as B from '../core/builders.js';
import { T, familyDrawingTexture, textTexture } from '../core/textures.js';

export function buildHouse(L, opts = {}) {
  const {
    variant = 'child', scale = 1, lockParents = true, frontLocked = true, northMirror = false,
    lightsOn = { hall: true, child: true, kitchen: true, living: true, bath: false }, dusty = false, windowKind = 'night',
  } = opts;
  const s = scale;
  const R = { doors: {}, frames: [], lights: {}, notes: {} };

  const tint = (hex) => dusty ? hex : hex;
  const M = {
    hallWall: B.mat(0xffffff, T.wallpaper(tint('#6a5f4c'), '#5b513f', '#776b56')),
    roomWall: B.mat(0xffffff, T.wallpaper('#5d6a66', '#525e5a', '#687570')),
    childWall: B.mat(0xffffff, T.wallpaper(variant === 'teen' ? '#4e5560' : '#6c6a84', variant === 'teen' ? '#454b55' : '#5e5c76', variant === 'teen' ? '#585f6a' : '#7a7894')),
    parentsWall: B.mat(0xffffff, T.wallpaper('#6e5a5a', '#604e4e', '#7a6464')),
    kitchenWall: B.mat(0xffffff, T.tiles('#a8a594', '#9c9988', 4)),
    bathWall: B.mat(0xffffff, T.tiles('#93a3a6', '#86969a', 3)),
    wood: B.mat(0xffffff, T.wood('#5e4632', 8)),
    carpet: B.mat(0xffffff, T.carpet(variant === 'teen' ? '#3a3e48' : '#4a3a4a')),
    tile: B.mat(0xffffff, T.tiles('#8a8a80', '#6e6e66', 4)),
    ceil: B.mat(0xffffff, T.plaster('#7c7a74')),
  };

  B.room(L, { x0: -1, z0: -8, x1: 1, z1: 4, floor: M.wood, wall: M.hallWall, ceil: M.ceil,
    doors: [{ side: 'w', at: -5.5 }, { side: 'w', at: -1.5 }, { side: 'w', at: 1.8 }, { side: 'e', at: -3.5 }, { side: 'e', at: 1.5, w: 1.4, h: 2.2 }, { side: 's', at: 0, w: 1.0 }] });
  B.room(L, { x0: -5, z0: -8, x1: -1, z1: -3, floor: M.carpet, wall: M.childWall, ceil: M.ceil, doors: [{ side: 'e', at: -5.5 }] });
  B.room(L, { x0: -4, z0: -3, x1: -1, z1: 0, floor: M.tile, wall: M.bathWall, ceil: M.ceil, doors: [{ side: 'e', at: -1.5 }] });
  B.room(L, { x0: -5, z0: 0, x1: -1, z1: 4, floor: M.wood, wall: M.parentsWall, ceil: M.ceil, doors: [{ side: 'e', at: 1.8 }] });
  B.room(L, { x0: 1, z0: -7, x1: 6, z1: -1, floor: M.tile, wall: M.kitchenWall, ceil: M.ceil, doors: [{ side: 'w', at: -3.5 }] });
  B.room(L, { x0: 1, z0: -1, x1: 7, z1: 4, floor: M.wood, wall: M.roomWall, ceil: M.ceil, doors: [{ side: 'w', at: 1.5, w: 1.4, h: 2.2 }] });

  // Doors
  R.doors.child = B.door(L, { x: -1, z: -5.5, axis: 'z', openDir: -1, color: 0x6e5a48, open: true });
  R.doors.bath = B.door(L, { x: -1, z: -1.5, axis: 'z', openDir: -1, color: 0x6e5a48, open: true });
  R.doors.parents = B.door(L, { x: -1, z: 1.8, axis: 'z', openDir: -1, color: 0x4a3426 });
  R.doors.kitchen = B.door(L, { x: 1, z: -3.5, axis: 'z', openDir: 1, color: 0x6e5a48, open: true });
  R.doors.front = B.door(L, { x: 0, z: 4, axis: 'x', w: 1.0, openDir: 1, color: 0x3e2c20 });
  R.doors.parents.locked = lockParents;
  R.doors.front.locked = frontLocked;
  for (const [name, d] of Object.entries(R.doors)) {
    d.name = name;
    d.it = L.interact(d.panel, {
      label: () => (d.locked ? (d.lockedLabel || 'Porta') : d.isOpen ? 'Fechar' : 'Abrir'),
      onUse: () => {
        if (d.onTry && d.onTry(d) === false) return;
        if (d.locked) { if (d.onLocked) d.onLocked(d); else L.audio.creak({ x: d.x, y: 1, z: d.z }, 0.25); return; }
        if (d.isOpen) d.close(); else d.open();
      },
    });
  }

  // helper: scaled furniture
  const put = (obj, x, z, ry = 0, y = 0, solid = true, pad = 0) => {
    obj.scale.multiplyScalar(s);
    B.place(obj, x, z, ry, y * s);
    L.add(obj);
    if (solid) obj.userData.col = L.solid(obj, pad);
    return obj;
  };
  R.put = put;

  // ---------------- Hallway
  L.add(B.place(B.rug('#5a2e2e', 0.9, 10), 0, -2, 0));
  const frameSpots = [[-0.92, -3.4, Math.PI / 2], [-0.92, 0.15, Math.PI / 2], [0.92, -6.0, -Math.PI / 2], [0.92, -1.0, -Math.PI / 2]];
  frameSpots.forEach(([x, z, r], i) => { const f = B.place(B.frame(i + 1, 0.34, 0.26), x, z, r, 1.65); L.add(f); R.frames.push(f); });
  R.console = put(B.table('#4a3424', 0.4, 0.8, 0.78), 0.72, 2.9, 0);
  if (northMirror) {
    R.mirror = B.place(B.mirrorPlane(1.1, 1.5, 0x1c2024), 0, -7.9, 0, 1.5); L.add(R.mirror);
  } else {
    L.add(B.place(B.windowPane(windowKind, 0.8, 1.0), 0, -7.93, 0, 1.0));
  }
  R.hallBulbs = [B.place(B.bulb(0xffe8c0), 0, -5, 0, 2.6), B.place(B.bulb(0xffe8c0), 0, 1, 0, 2.6)];
  R.hallBulbs.forEach((b) => L.add(b));
  R.lights.hall = L.light(0xffd9a8, lightsOn.hall ? 2.6 : 0, 7, 0, 2.15, -2);

  // ---------------- Child / teen room
  const teen = variant === 'teen';
  R.bed = put(B.bed(teen ? '#2e3440' : '#6a5aa0', { w: 0.9, l: 1.8, pattern: teen ? 'plain' : 'flower' }), -4.35, -7.0, 0);
  R.childStand = put(B.nightstand('#7a5a3a'), -3.55, -7.72, 0);
  R.desk = put(B.desk('#7a5a3a', 1.1, 0.55), -4.66, -4.4, Math.PI / 2);
  R.deskChair = put(B.chair('#7a5a3a'), -4.0, -4.4, -Math.PI / 2, 0, true);
  R.wardrobe = put(B.wardrobe('#6a4a32', 1.0, 1.85), -2.0, -3.36, Math.PI);
  R.childShelf = put(B.shelf('#7a5a3a', 0.8, 1.2, true, 9), -2.6, -7.83, 0);
  L.add(B.place(B.windowPane(windowKind, 0.8, 1.0), -1.6, -7.93, 0, 1.0));
  L.add(B.place(B.rug(teen ? '#3a4a5a' : '#7a5a8a', 1.4, 1.0), -3.0, -5.5, 0));
  R.childLamp = B.place(B.lampShade(0xf0d8a0), -4.75, -4.85, 0, 0.76 * s); R.childLamp.scale.multiplyScalar(s); L.add(R.childLamp);
  R.lights.child = L.light(0xffd8a0, lightsOn.child ? 2.2 : 0, 5, -4.6, 1.3, -4.85);
  if (teen) {
    L.add(B.place(B.poster(1), -4.92, -6.4, Math.PI / 2, 1.6), B.place(B.poster(2), -4.92, -5.4, Math.PI / 2, 1.6), B.place(B.poster(3), -3.0, -7.92, 0, 1.75));
    const mon = B.group(B.box(0.4, 0.34, 0.38, B.mat(0xc8c0b0), 0, 0, 0), B.plane(0.3, 0.22, B.basic(0x203040), 0, 0.18, 0.191));
    put(mon, -4.72, -4.25, Math.PI / 2, 0.76, false);
    R.guitar = put(B.guitar(), -1.35, -7.6, 0.3, 0, false);
  } else {
    L.add(B.place(B.poster(0, 0.4, 0.5), -4.92, -6.2, Math.PI / 2, 1.5));
    R.toyBox = put(B.box(0.6, 0.4, 0.4, B.mat(0xa04a3a), 0, 0, 0), -1.6, -7.6, 0);
    put(B.toy(0x3a6ab0), -2.6, -6.2, 0.7, 0, false);
  }

  // ---------------- Bathroom
  put(B.bathtub(), -3.55, -1.5, 0);
  R.bathSink = put(B.sink(), -2.2, -2.68, 0);
  L.add(B.place(B.mirrorPlane(0.5, 0.6), -2.2, -2.93, 0, 1.85));
  put(B.toilet(), -1.55, -0.45, Math.PI);
  R.lights.bath = L.light(0xf0f4ff, lightsOn.bath ? 2 : 0, 4, -2.5, 2.2, -1.5);

  // ---------------- Parents' room
  R.parentsBed = put(B.bed('#8a7a6a', { w: 1.6, l: 2.0 }), -3.9, 2.0, Math.PI / 2); // headboard against the west wall
  put(B.nightstand('#5a3e2a'), -4.72, 0.75, Math.PI / 2);
  put(B.nightstand('#5a3e2a'), -4.72, 3.25, Math.PI / 2);
  put(B.wardrobe('#4a3224', 1.4, 2.0), -2.2, 3.66, Math.PI);
  L.add(B.place(B.frame(4, 0.6, 0.4), -4.92, 2.0, Math.PI / 2, 1.9));

  // ---------------- Kitchen
  R.counter = put(B.counter(2.4), 2.9, -6.65, 0);
  R.kSink = put(B.sink(), 2.4, -6.68, 0); R.kSink.position.y = 0.01;
  R.stove = put(B.stove(), 4.5, -6.66, 0);
  R.fridge = put(B.fridge(), 5.6, -5.7, -Math.PI / 2);
  R.kTable = put(B.table('#6a4a32', 1.2, 0.8), 3.4, -3.6, 0);
  R.kChairs = [put(B.chair(), 3.4, -2.95, Math.PI, 0, false), put(B.chair(), 3.4, -4.25, 0, 0, false), put(B.chair(), 2.55, -3.6, Math.PI / 2, 0, false)];
  L.add(B.place(B.windowPane(windowKind, 0.9, 0.9), 2.4, -6.93, 0, 1.3));
  R.kClock = B.place(B.wallClock(), 5.92, -3.2, -Math.PI / 2, 2.0); L.add(R.kClock);
  L.add(B.place(B.ceilingLight(0xe8f0ff), 3.5, -4, 0, 2.6));
  R.lights.kitchen = L.light(0xd8e4f8, lightsOn.kitchen ? 2.8 : 0, 7, 3.5, 2.3, -4);

  // ---------------- Living room
  R.tv = put(B.tv(false), 6.5, 1.5, -Math.PI / 2, 0.45, false);
  put(B.tvStand(), 6.55, 1.5, -Math.PI / 2);
  R.sofa = put(B.sofa('#4a5244'), 3.0, 1.5, Math.PI / 2);
  R.armchair = put(B.armchair('#5a3a30'), 4.9, 3.35, Math.PI * 0.85);
  R.coffee = put(B.coffeeTable(), 4.6, 1.5, Math.PI / 2);
  R.sideTable = put(B.table('#4a3424', 0.5, 0.5, 0.65), 1.5, 3.45, 0);
  R.phone = put(B.phoneLandline(), 1.5, 3.45, 0.2, 0.65, false);
  L.add(B.place(B.rug('#5a3a2a', 2.4, 1.8), 4.5, 1.5, 0));
  L.add(B.place(B.windowPane(windowKind, 1.0, 1.1), 4.5, 3.93, Math.PI, 1.0));
  R.livingFrames = [B.place(B.frame(0, 0.5, 0.36), 3.0, -0.93, 0, 1.8), B.place(B.frame(2, 0.36, 0.28), 5.0, -0.93, 0, 1.7)];
  R.livingFrames.forEach((f) => L.add(f));
  R.floorLamp = put(B.floorLamp(0xffd8a0), 6.5, 3.5, 0, 0, false);
  R.lights.living = L.light(0xffcf98, lightsOn.living ? 2.4 : 0, 7, 6.3, 1.6, 3.3);

  // lights that are off are hidden, so they cost nothing in the shaders
  for (const l of Object.values(R.lights)) l.visible = l.intensity > 0;
  R.setLight = (name, v) => { const l = R.lights[name]; l.intensity = v; l.visible = v > 0; };
  return R;
}

/** Make a photo frame empty (the picture is gone). */
export function emptyFrame(f) {
  f.userData.photo.material = B.mat(0x3a3530);
}

/** A rule note: in-world paper that opens a close-up. */
export function ruleNote(L, text, x, y, z, ry, opts = {}) {
  const words = text.split(' ');
  const lines = []; let cur = '';
  for (const w of words) { if ((cur + ' ' + w).length > 14) { lines.push(cur.trim()); cur = w; } else cur += ' ' + w; }
  lines.push(cur.trim());
  const mesh = B.plane(0.2, 0.16, B.mat(0xffffff, textTexture(lines, { w: 100, h: 80, size: 15, bg: opts.bg || '#e9e2c8' }), { side: THREE.DoubleSide }), x, y, z, ry);
  if (opts.flat) { mesh.rotation.set(-Math.PI / 2, 0, opts.tilt || 0); } else { if (opts.tilt) mesh.rotation.z = opts.tilt; mesh.userData.wallMount = true; }
  L.add(mesh);
  L.interact(mesh, { label: 'Ler o bilhete', range: 2.4, onUse: () => (opts.onRead ? opts.onRead() : L.doc({ type: 'note', html: `<div>${text}</div>` })) });
  return mesh;
}

export { familyDrawingTexture };
