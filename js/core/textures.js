// Procedural low-resolution textures drawn on canvases (no external images).
import * as THREE from '../three.js';

let seed = 1337;
export function srand(s) { seed = s >>> 0; }
export function rnd() {
  seed = (seed + 0x6D2B79F5) >>> 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const cache = new Map();

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export function toTexture(c, { repeat = true, nearest = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.generateMipmaps = false;
  t.minFilter = nearest ? THREE.NearestFilter : THREE.LinearFilter;
  t.magFilter = nearest ? THREE.NearestFilter : THREE.LinearFilter;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}

function shade(hex, f) {
  const c = new THREE.Color(hex);
  c.r = Math.min(1, Math.max(0, c.r * f)); c.g = Math.min(1, Math.max(0, c.g * f)); c.b = Math.min(1, Math.max(0, c.b * f));
  return '#' + c.getHexString();
}

function noiseFill(ctx, w, h, base, amt, cell = 1) {
  for (let y = 0; y < h; y += cell) for (let x = 0; x < w; x += cell) {
    ctx.fillStyle = shade(base, 1 + (rnd() - 0.5) * amt);
    ctx.fillRect(x, y, cell, cell);
  }
}

function cached(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}

/** Texture kinds: each tile covers `size` world metres (used by worldUV). */
export const T = {
  wallpaper(base = '#6d6a5c', stripe = '#5c5a4e', motif = '#7b7766') {
    return cached('wp' + base + stripe + motif, () => {
      srand(11);
      const c = canvas(32, 32), x = c.getContext('2d');
      noiseFill(x, 32, 32, base, 0.08);
      x.fillStyle = stripe; x.fillRect(0, 0, 3, 32); x.fillRect(16, 0, 1, 32);
      x.fillStyle = motif;
      for (const [px, py] of [[8, 6], [24, 22], [8, 22], [24, 6]]) {
        x.fillRect(px - 1, py - 2, 2, 4); x.fillRect(px - 2, py - 1, 4, 2);
      }
      // stains
      x.globalAlpha = 0.12; x.fillStyle = '#2a2418';
      for (let i = 0; i < 3; i++) x.fillRect(rnd() * 32, rnd() * 32, 2 + rnd() * 5, 2 + rnd() * 8);
      return toTexture(c);
    });
  },
  plaster(base = '#8e8d86') {
    return cached('pl' + base, () => { srand(3); const c = canvas(32, 32), x = c.getContext('2d'); noiseFill(x, 32, 32, base, 0.07, 2); return toTexture(c); });
  },
  wood(base = '#6b4a30', plank = 8) {
    return cached('wd' + base + plank, () => {
      srand(7);
      const c = canvas(32, 32), x = c.getContext('2d');
      for (let row = 0; row < 32 / plank; row++) {
        const f = 0.85 + rnd() * 0.3;
        for (let yy = 0; yy < plank; yy++) for (let xx = 0; xx < 32; xx++) {
          const grain = Math.sin((xx + row * 13) * 0.7 + yy * 0.3) * 0.05;
          x.fillStyle = shade(base, f + grain + (rnd() - 0.5) * 0.06);
          x.fillRect(xx, row * plank + yy, 1, 1);
        }
        x.fillStyle = shade(base, 0.55); x.fillRect(0, row * plank, 32, 1);
        x.fillRect((row * 11) % 32, row * plank, 1, plank);
      }
      return toTexture(c);
    });
  },
  carpet(base = '#5b4a4a') {
    return cached('cp' + base, () => { srand(5); const c = canvas(32, 32), x = c.getContext('2d'); noiseFill(x, 32, 32, base, 0.22); return toTexture(c); });
  },
  tiles(a = '#9a9a92', b = '#7f7f78', n = 4) {
    return cached('tl' + a + b + n, () => {
      srand(9);
      const c = canvas(32, 32), x = c.getContext('2d'); const s = 32 / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        x.fillStyle = shade((i + j) % 2 ? a : b, 0.95 + rnd() * 0.1); x.fillRect(i * s, j * s, s, s);
      }
      x.fillStyle = 'rgba(30,30,30,.35)';
      for (let i = 0; i <= n; i++) { x.fillRect(i * s, 0, 1, 32); x.fillRect(0, i * s, 32, 1); }
      return toTexture(c);
    });
  },
  fabric(base = '#5a6a7a', pattern = 'plain') {
    return cached('fb' + base + pattern, () => {
      srand(13);
      const c = canvas(32, 32), x = c.getContext('2d'); noiseFill(x, 32, 32, base, 0.1);
      if (pattern === 'check') {
        x.fillStyle = 'rgba(255,255,255,.08)';
        for (let i = 0; i < 32; i += 8) { x.fillRect(i, 0, 3, 32); x.fillRect(0, i, 32, 3); }
      } else if (pattern === 'flower') {
        x.fillStyle = 'rgba(255,240,230,.22)';
        for (let i = 0; i < 6; i++) { const px = rnd() * 32, py = rnd() * 32; x.fillRect(px, py, 3, 3); }
      }
      return toTexture(c);
    });
  },
  concrete(base = '#55565a') {
    return cached('cc' + base, () => { srand(17); const c = canvas(64, 64), x = c.getContext('2d'); noiseFill(x, 64, 64, base, 0.16, 2);
      x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, 0, 64, 1); x.fillRect(0, 0, 1, 64); return toTexture(c); });
  },
  asphalt() {
    return cached('as', () => { srand(19); const c = canvas(64, 64), x = c.getContext('2d'); noiseFill(x, 64, 64, '#3a3b3f', 0.3, 1); return toTexture(c); });
  },
  grass() {
    return cached('gr', () => { srand(23); const c = canvas(32, 32), x = c.getContext('2d'); noiseFill(x, 32, 32, '#3d4a35', 0.3); return toTexture(c); });
  },
  brick(base = '#7a4a3c') {
    return cached('br' + base, () => {
      srand(29);
      const c = canvas(32, 32), x = c.getContext('2d');
      x.fillStyle = '#6d675d'; x.fillRect(0, 0, 32, 32);
      for (let r = 0; r < 4; r++) for (let k = -1; k < 3; k++) {
        x.fillStyle = shade(base, 0.85 + rnd() * 0.3);
        x.fillRect(k * 16 + (r % 2) * 8 + 1, r * 8 + 1, 14, 6);
      }
      return toTexture(c);
    });
  },
  roof() {
    return cached('rf', () => { srand(31); const c = canvas(32, 32), x = c.getContext('2d'); noiseFill(x, 32, 32, '#5a3a33', 0.15);
      x.fillStyle = 'rgba(0,0,0,.35)'; for (let i = 0; i < 32; i += 6) x.fillRect(0, i, 32, 1); return toTexture(c); });
  },
};

/** Animated TV static. Call .tick() regularly. */
export function staticTexture() {
  const c = canvas(32, 24), x = c.getContext('2d');
  const tex = toTexture(c, { repeat: false });
  const img = x.createImageData(32, 24);
  tex.tick = (level = 1) => {
    for (let i = 0; i < img.data.length; i += 4) {
      const v = (Math.random() * 200 * level + 20) | 0;
      img.data[i] = v * 0.92; img.data[i + 1] = v; img.data[i + 2] = v * 1.08; img.data[i + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    tex.needsUpdate = true;
  };
  tex.tick();
  return tex;
}

/** Canvas texture with text, e.g. notes, words on the mirror, posters. */
export function textTexture(lines, opts = {}) {
  const {
    w = 128, h = 64, bg = '#e9e2c8', fg = '#2a2a35', font = 'Caveat', size = 18, align = 'center', lineH = 1.1, pad = 6, nearest = false, rot = 0, alpha = false,
  } = opts;
  const c = canvas(w, h), x = c.getContext('2d');
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
  if (bg && !alpha) { // paper noise
    srand(lines.join('').length * 7 + 3);
    x.globalAlpha = 0.08;
    for (let i = 0; i < 60; i++) { x.fillStyle = rnd() > 0.5 ? '#000' : '#fff'; x.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1); }
    x.globalAlpha = 1;
  }
  x.save();
  x.translate(w / 2, h / 2); x.rotate(rot); x.translate(-w / 2, -h / 2);
  x.fillStyle = fg;
  x.font = `${size}px ${font}, cursive`;
  x.textAlign = align; x.textBaseline = 'middle';
  const total = lines.length * size * lineH;
  lines.forEach((ln, i) => {
    const y = h / 2 - total / 2 + size * lineH * (i + 0.5);
    x.fillText(ln, align === 'center' ? w / 2 : pad, y);
  });
  x.restore();
  return toTexture(c, { repeat: false, nearest });
}

/** A family photograph with faceless figures. */
export function photoTexture(kind = 0, w = 48, h = 36) {
  srand(100 + kind * 17);
  const c = canvas(w, h), x = c.getContext('2d');
  const bgs = ['#7d8a7a', '#8c7c68', '#6a7488', '#8a8070', '#776b77'];
  x.fillStyle = bgs[kind % bgs.length]; x.fillRect(0, 0, w, h);
  x.fillStyle = 'rgba(255,240,210,.15)'; x.fillRect(0, h * 0.6, w, h * 0.4);
  const n = kind % 3 === 2 ? 2 : 3;
  for (let i = 0; i < n; i++) {
    const cx = w * (0.25 + i * (0.5 / Math.max(1, n - 1)));
    const child = i === n - 1 && n === 3;
    const hh = child ? h * 0.42 : h * 0.66;
    x.fillStyle = shade(['#3a3440', '#4a3a30', '#2f3b46'][i % 3], 1);
    x.fillRect(cx - (child ? 4 : 6), h - hh + 7, child ? 8 : 12, hh);
    // faces: pale blurs without features
    x.fillStyle = '#d8c8b0'; x.beginPath(); x.arc(cx, h - hh + 3, child ? 3.5 : 4.5, 0, Math.PI * 2); x.fill();
  }
  // overexposed corner & dust
  const g = x.createRadialGradient(w, 0, 0, w, 0, w * 0.6); g.addColorStop(0, 'rgba(255,250,220,.45)'); g.addColorStop(1, 'rgba(255,250,220,0)');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.strokeStyle = '#f0ead8'; x.lineWidth = 2; x.strokeRect(1, 1, w - 2, h - 2);
  return toTexture(c, { repeat: false });
}

/** Window view: night, dawn or city. */
export function windowTexture(kind = 'night') {
  return cached('win' + kind, () => {
    srand(41);
    const c = canvas(32, 48), x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 48);
    if (kind === 'night') { g.addColorStop(0, '#05070d'); g.addColorStop(1, '#141a26'); }
    else if (kind === 'dusk') { g.addColorStop(0, '#1a1e33'); g.addColorStop(1, '#4b3a48'); }
    else if (kind === 'grey') { g.addColorStop(0, '#6f757c'); g.addColorStop(1, '#9aa0a6'); }
    else { g.addColorStop(0, '#0c0f1e'); g.addColorStop(1, '#22263a'); }
    x.fillStyle = g; x.fillRect(0, 0, 32, 48);
    if (kind === 'city') {
      for (let i = 0; i < 9; i++) {
        const bx = i * 4 - 1, bh = 14 + rnd() * 26;
        x.fillStyle = '#0a0c14'; x.fillRect(bx, 48 - bh, 4, bh);
        for (let k = 0; k < 6; k++) if (rnd() > 0.55) { x.fillStyle = rnd() > 0.3 ? '#d8b56a' : '#9ab6d8'; x.fillRect(bx + 1 + (rnd() * 2 | 0), 48 - bh + 2 + rnd() * (bh - 4), 1, 1); }
      }
    } else if (kind === 'night') {
      x.fillStyle = '#0b0d12'; x.fillRect(0, 34, 32, 14);
      x.fillStyle = '#c9a85a'; x.fillRect(6, 38, 2, 2); x.fillRect(23, 40, 1, 2);
    }
    return toTexture(c, { repeat: false });
  });
}

/** Simple poster art. */
export function posterTexture(kind = 0) {
  srand(200 + kind * 31);
  const c = canvas(32, 44), x = c.getContext('2d');
  const pal = [['#22304a', '#e0b050', '#c8402c'], ['#3a1f2f', '#7fc0b0', '#f0e6c8'], ['#1d2b22', '#d07a3a', '#e8e0c0'], ['#2a2a2a', '#b0b0b0', '#e04040']][kind % 4];
  x.fillStyle = pal[0]; x.fillRect(0, 0, 32, 44);
  if (kind % 4 === 0) { x.fillStyle = pal[1]; x.beginPath(); x.arc(16, 18, 9, 0, 7); x.fill(); x.fillStyle = pal[2]; x.fillRect(0, 30, 32, 3); }
  if (kind % 4 === 1) { x.fillStyle = pal[1]; for (let i = 0; i < 5; i++) x.fillRect(4 + i * 5, 8 + i * 3, 3, 20); }
  if (kind % 4 === 2) { x.fillStyle = pal[1]; x.beginPath(); x.moveTo(16, 6); x.lineTo(28, 32); x.lineTo(4, 32); x.fill(); }
  if (kind % 4 === 3) { x.fillStyle = pal[2]; x.fillRect(6, 6, 20, 20); x.fillStyle = pal[1]; x.fillRect(10, 10, 12, 12); }
  x.fillStyle = pal[2]; x.fillRect(4, 36, 24, 2); x.fillStyle = pal[1]; x.fillRect(4, 40, 16, 1);
  return toTexture(c, { repeat: false });
}

/** A child's crayon drawing of a family (used in-world and in the close-up). */
export function drawFamily(c, crossed = false) {
  const x = c.getContext('2d'); const w = c.width, h = c.height;
  srand(777);
  x.fillStyle = '#f4efe2'; x.fillRect(0, 0, w, h);
  const s = w / 500;
  x.lineCap = 'round'; x.lineJoin = 'round';
  const wobble = (fn) => { x.beginPath(); fn(); x.stroke(); };
  // sun
  x.strokeStyle = '#e0a020'; x.lineWidth = 5 * s;
  wobble(() => x.arc(420 * s, 70 * s, 30 * s, 0, 7));
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; wobble(() => { x.moveTo(420 * s + Math.cos(a) * 40 * s, 70 * s + Math.sin(a) * 40 * s); x.lineTo(420 * s + Math.cos(a) * 58 * s, 70 * s + Math.sin(a) * 58 * s); }); }
  // house
  x.strokeStyle = '#8a3a2a'; x.lineWidth = 6 * s;
  wobble(() => { x.rect(40 * s, 150 * s, 150 * s, 120 * s); });
  wobble(() => { x.moveTo(30 * s, 152 * s); x.lineTo(115 * s, 80 * s); x.lineTo(200 * s, 152 * s); });
  x.strokeStyle = '#3a3a8a'; wobble(() => x.rect(100 * s, 210 * s, 35 * s, 60 * s));
  // ground
  x.strokeStyle = '#3d8a3a'; x.lineWidth = 7 * s; wobble(() => { x.moveTo(10 * s, 330 * s); x.bezierCurveTo(150 * s, 320 * s, 300 * s, 340 * s, 490 * s, 326 * s); });
  // family: big, big, small (apart)
  const fig = (cx, top, hh, col, smile) => {
    x.strokeStyle = col; x.lineWidth = 5 * s;
    wobble(() => x.arc(cx, top + 16 * s * hh, 15 * s * hh, 0, 7));
    wobble(() => { x.moveTo(cx, top + 31 * s * hh); x.lineTo(cx, top + 85 * s * hh); });
    wobble(() => { x.moveTo(cx - 25 * s * hh, top + 50 * s * hh); x.lineTo(cx + 25 * s * hh, top + 50 * s * hh); });
    wobble(() => { x.moveTo(cx, top + 85 * s * hh); x.lineTo(cx - 18 * s * hh, top + 125 * s * hh); x.moveTo(cx, top + 85 * s * hh); x.lineTo(cx + 18 * s * hh, top + 125 * s * hh); });
    x.lineWidth = 3 * s;
    if (smile) wobble(() => x.arc(cx, top + 18 * s * hh, 7 * s * hh, 0.2, Math.PI - 0.2));
    else wobble(() => { x.moveTo(cx - 6 * s * hh, top + 23 * s * hh); x.lineTo(cx + 6 * s * hh, top + 23 * s * hh); });
  };
  fig(250 * s, 160 * s, 1.25, '#2a2a2a', false);
  fig(320 * s, 165 * s, 1.2, '#7a2a5a', false);
  fig(440 * s, 235 * s, 0.75, '#2a5aa0', true);
  // child's handwriting
  x.fillStyle = '#2a5aa0'; x.font = `${22 * s}px Caveat, cursive`;
  x.fillText('eu', 430 * s, 228 * s);
  if (crossed) { x.strokeStyle = 'rgba(0,0,0,.4)'; x.lineWidth = 2 * s; wobble(() => { x.moveTo(0, 0); x.lineTo(w, h); }); }
  return c;
}

export function familyDrawingTexture() {
  const c = canvas(128, 96);
  const big = canvas(500, 375);
  drawFamily(big);
  c.getContext('2d').drawImage(big, 0, 0, 128, 96);
  return toTexture(c, { repeat: false });
}

/** Analog clock face. */
export function clockFaceTexture() {
  return cached('clock', () => {
    const c = canvas(64, 64), x = c.getContext('2d');
    x.fillStyle = '#d9d4c4'; x.beginPath(); x.arc(32, 32, 31, 0, 7); x.fill();
    x.strokeStyle = '#2a2a2a'; x.lineWidth = 2; x.stroke();
    x.fillStyle = '#2a2a2a';
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; x.fillRect(32 + Math.sin(a) * 25 - 1, 32 - Math.cos(a) * 25 - 1, 3, 3); }
    return toTexture(c, { repeat: false });
  });
}

/** Seven-segment style digital clock reading. */
export function digitalClockTexture(text = '18:47') {
  const c = canvas(64, 24), x = c.getContext('2d');
  x.fillStyle = '#0a0606'; x.fillRect(0, 0, 64, 24);
  x.fillStyle = '#ff3030'; x.font = '20px VT323, monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, 32, 13);
  return toTexture(c, { repeat: false });
}

/** Paper with scribbles (report card, letters) for in-world use. */
export function paperTexture(kind = 'lines', seedN = 1) {
  srand(500 + seedN);
  const c = canvas(32, 40), x = c.getContext('2d');
  x.fillStyle = kind === 'yellow' ? '#e9dc9c' : '#e6e1d3'; x.fillRect(0, 0, 32, 40);
  x.fillStyle = 'rgba(40,40,60,.55)';
  for (let y = 5; y < 36; y += 3) { const len = 10 + rnd() * 16; x.fillRect(3, y, len, 1); }
  if (kind === 'grade') { x.strokeStyle = '#b02020'; x.lineWidth = 1; x.beginPath(); x.arc(24, 20, 4, 0, 7); x.stroke(); }
  return toTexture(c, { repeat: false });
}
