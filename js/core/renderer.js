// PS1-style low resolution rendering + analog VHS post-processing.
import * as THREE from '../three.js';
import { settings } from './settings.js';

// Shared uniforms injected into every "PS1" material (vertex snapping).
export const psxUniforms = {
  uSnap: { value: new THREE.Vector2(160, 120) },
  uSnapOn: { value: 1 },
  uPTime: { value: 0 },
  uStretch: { value: 0 }, // anxiety: space recedes, corridors grow
  uBreathe: { value: 0 }, // anxiety: walls slowly breathe
  uFwd: { value: new THREE.Vector3(0, 0, -1) }, // horizontal forward, in view space
};
const _fw = new THREE.Vector3();

/** Patch a built-in material so vertices snap to a coarse grid (PS1 wobble). */
export function psx(material) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSnap = psxUniforms.uSnap;
    shader.uniforms.uSnapOn = psxUniforms.uSnapOn;
    shader.uniforms.uPTime = psxUniforms.uPTime;
    shader.uniforms.uStretch = psxUniforms.uStretch;
    shader.uniforms.uBreathe = psxUniforms.uBreathe;
    shader.uniforms.uFwd = psxUniforms.uFwd;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec2 uSnap;\nuniform float uSnapOn;\nuniform float uPTime;\nuniform float uStretch;\nuniform float uBreathe;\nuniform vec3 uFwd;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        if (uStretch > 0.001 || uBreathe > 0.001) {
          // what is ahead gets farther: the room stretches away from you, always along the
          // horizontal (looking up or down must not bend the floor or the ceiling)
          float dz = max(0.0, dot(mvPosition.xyz, uFwd));
          mvPosition.xyz += uFwd * (uStretch * max(0.0, dz - 1.2) * 0.85);
          // and the space breathes, slowly and unevenly
          mvPosition.xy *= 1.0 + uBreathe * 0.02 * sin(uPTime * 1.25 + dz * 0.9) * (0.6 + 0.4 * sin(uPTime * 0.37));
          gl_Position = projectionMatrix * mvPosition;
        }
        if (uSnapOn > 0.5) {
          vec4 sp = gl_Position;
          sp.xyz /= sp.w;
          sp.xy = floor(sp.xy * uSnap + 0.5) / uSnap;
          sp.xyz *= sp.w;
          gl_Position = mix(gl_Position, sp, uSnapOn);
        }`);
  };
  material.customProgramCacheKey = () => 'psx-' + material.type;
  return material;
}

const vhsVertex = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const vhsFragment = /* glsl */`
precision highp float;
uniform sampler2D tDiffuse;
uniform vec2 uRes;      // low-res buffer size
uniform vec2 uOut;      // output size in pixels
uniform float uTime;
uniform float uAmount;  // global analog strength 0..1
uniform float uGrain;
uniform float uAberr;
uniform float uWarp;    // anxiety distortion 0..1
uniform float uVignette;
uniform float uDesat;
uniform float uFade;    // 0 = visible, 1 = black
uniform float uQuant;   // colour depth quantisation strength
uniform float uTrack;   // tracking glitch strength
uniform vec3 uTint;
uniform float uBright;
uniform float uTunnel;  // anxiety: vision closing in from the edges
uniform float uPulse;   // heartbeat envelope (gentle, never a flash)
uniform float uGhost;   // double vision
uniform float uBlur;    // peripheral blur
varying vec2 vUv;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float bayer4(vec2 p) {
  vec2 q = mod(floor(p), 4.0);
  int i = int(q.x + q.y * 4.0);
  float m[16];
  m[0]=0.;m[1]=8.;m[2]=2.;m[3]=10.;m[4]=12.;m[5]=4.;m[6]=14.;m[7]=6.;m[8]=3.;m[9]=11.;m[10]=1.;m[11]=9.;m[12]=15.;m[13]=7.;m[14]=13.;m[15]=5.;
  float v = 0.0;
  for (int k = 0; k < 16; k++) { if (k == i) v = m[k]; }
  return v / 16.0 - 0.5;
}

void main() {
  vec2 uv = vUv;
  float A = uAmount;

  // Anxiety: gentle barrel breathing + slow wave. Never strobing.
  vec2 c = uv - 0.5;
  float r2 = dot(c, c);
  uv = 0.5 + c * (1.0 + uWarp * 0.10 * r2 + uWarp * 0.012 * sin(uTime * 0.9));
  uv.x += sin(uv.y * 9.0 + uTime * 1.3) * 0.0028 * uWarp;
  uv.y += sin(uv.x * 7.0 - uTime * 0.8) * 0.0018 * uWarp;
  // each heartbeat tightens the image a little
  uv = 0.5 + (uv - 0.5) * (1.0 - uPulse * 0.014);

  // Tape wobble per scanline + occasional tracking band.
  float line = floor(uv.y * uRes.y);
  float jitter = (hash(vec2(line, floor(uTime * 30.0))) - 0.5) * 0.0011 * A;
  float bandPos = fract(uTime * 0.031);
  float bandOn = smoothstep(0.55, 0.9, sin(uTime * 0.21) * 0.5 + 0.5);
  float band = smoothstep(0.018, 0.0, abs(uv.y - (1.0 - bandPos))) * uTrack * A * bandOn;
  uv.x += jitter + band * (hash(vec2(line, uTime)) - 0.3) * 0.02;

  // Chromatic aberration (horizontal, like a misaligned head).
  float ab = (0.0012 + 0.0022 * uWarp) * uAberr * A + 0.0008 * uWarp;
  vec3 col;
  col.r = texture2D(tDiffuse, uv + vec2(ab, 0.0)).r;
  col.g = texture2D(tDiffuse, uv).g;
  col.b = texture2D(tDiffuse, uv - vec2(ab, 0.0)).b;
  // peripheral blur: the edges smear toward the centre
  if (uBlur > 0.01) {
    vec2 dir = uv - 0.5;
    float pr = smoothstep(0.1, 0.62, length(dir * vec2(1.0, 0.8))) * uBlur;
    vec3 acc = col;
    for (int i = 1; i <= 5; i++) acc += texture2D(tDiffuse, uv - dir * (float(i) * 0.016 * pr)).rgb;
    col = acc / 6.0;
  }
  // double vision: a second, drifting copy of the world
  if (uGhost > 0.01) {
    vec2 off = vec2(0.014 + 0.008 * sin(uTime * 0.71), 0.005 * sin(uTime * 0.53)) * uGhost;
    col = mix(col, texture2D(tDiffuse, uv + off).rgb, 0.4 * uGhost);
  }
  // A little horizontal chroma bleed.
  vec3 bleed = texture2D(tDiffuse, uv - vec2(2.5 / uRes.x, 0.0)).rgb;
  col = mix(col, vec3(dot(col, vec3(.299,.587,.114))) + (bleed - vec3(dot(bleed, vec3(.299,.587,.114)))), 0.35 * A);

  // VHS colour response: lifted blacks, softened highlights, slight tint.
  col = mix(col, col * vec3(1.02, 0.98, 1.04) * 0.94 + 0.022, A);
  col *= uTint;
  col *= uBright;
  float l = dot(col, vec3(.299,.587,.114));
  col = mix(col, vec3(l), uDesat);

  // Scanlines at output resolution.
  float sl = 0.5 + 0.5 * sin(vUv.y * uRes.y * 3.14159 * 2.0);
  col *= 1.0 - 0.09 * A * sl;

  // Grain.
  float g = hash(vUv * uOut + fract(uTime * 7.3) * 91.0) - 0.5;
  col += g * 0.085 * uGrain * A;
  col += band * 0.12 * hash(vec2(vUv.x * 300.0, uTime));

  // 15-bit colour + ordered dither (PlayStation look).
  float levels = mix(256.0, 32.0, uQuant);
  col += bayer4(gl_FragCoord.xy / max(1.0, uOut.y / uRes.y)) / levels * uQuant;
  col = floor(col * levels + 0.5) / levels;

  // Vignette.
  float vig = smoothstep(0.95, 0.25, length(c * vec2(1.0, 0.85)));
  col *= mix(1.0, vig, uVignette);

  // Tunnel vision: darkness creeping in, with an uneven, slowly moving rim that tightens on each beat.
  if (uTunnel > 0.01) {
    float ang = atan(c.y, c.x);
    float n = sin(ang * 5.0 + uTime * 0.35) * 0.5 + sin(ang * 9.0 - uTime * 0.5) * 0.3 + sin(ang * 3.0 + uTime * 0.21) * 0.2;
    float rad = length(c * vec2(1.0, 0.78));
    float edge = mix(0.98, 0.38, uTunnel) + n * 0.045 * uTunnel - uPulse * 0.03 * uTunnel;
    float tun = smoothstep(edge - 0.24, edge + 0.06, rad);
    col *= 1.0 - tun * min(1.0, uTunnel * 1.3) * 0.9;
    col *= mix(vec3(1.0), vec3(1.0, 0.9, 0.93), uTunnel * 0.45);
  }

  col = mix(col, vec3(0.0), uFade);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

export class Renderer {
  constructor(canvas) {
    THREE.ColorManagement.enabled = false;
    this.canvas = canvas;
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false });
    this.gl.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.gl.setClearColor(0x000000, 1);
    this.rt = new THREE.WebGLRenderTarget(320, 240, {
      minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, stencilBuffer: false,
    });
    this.rt.texture.generateMipmaps = false;

    this.post = {
      tDiffuse: { value: this.rt.texture },
      uRes: { value: new THREE.Vector2(320, 240) },
      uOut: { value: new THREE.Vector2(1, 1) },
      uTime: { value: 0 },
      uAmount: { value: 1 },
      uGrain: { value: 1 },
      uAberr: { value: 1 },
      uWarp: { value: 0 },
      uVignette: { value: 0.55 },
      uDesat: { value: 0.12 },
      uFade: { value: 0 },
      uQuant: { value: 1 },
      uTrack: { value: 0.6 },
      uTint: { value: new THREE.Vector3(1, 1, 1) },
      uBright: { value: 1 },
      uTunnel: { value: 0 },
      uPulse: { value: 0 },
      uGhost: { value: 0 },
      uBlur: { value: 0 },
    };
    this.postScene = new THREE.Scene();
    this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    const quad = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: this.post, vertexShader: vhsVertex, fragmentShader: vhsFragment, depthTest: false, depthWrite: false,
    }));
    quad.frustumCulled = false;
    this.postScene.add(quad);

    // "clarity" 0 = full analog look, 1 = clean modern image (epilogue).
    this.clarity = 0;
    this.extraWarp = 0;
    this.fade = 1;
    this.desat = 0.12;
    this.tint = new THREE.Vector3(1, 1, 1);
    this.bright = 1;
    // anxiety layers (set by Anxiety each frame)
    this.tunnel = 0; this.pulse = 0; this.ghost = 0; this.blur = 0; this.stretch = 0; this.breathe = 0;
    this.lastH = 0;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250));
  }

  baseHeight() {
    const h = this.canvas.clientHeight * this.pixelRatio;
    const target = settings.pixel === 'nitido' ? Math.min(h, 720) : settings.pixel === 'medio' ? 360 : 240;
    // As clarity rises the image gradually regains resolution.
    const k = Math.pow(this.clarity, 1.6);
    return Math.round(target + (h - target) * k);
  }

  resize() {
    const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    this.gl.setPixelRatio(this.pixelRatio);
    this.gl.setSize(w, h, false);
    this.aspect = w / h;
    this.post.uOut.value.set(w * this.pixelRatio, h * this.pixelRatio);
    this.lastH = 0;
    if (this.onResize) this.onResize(this.aspect);
  }

  ensureRT() {
    let bh = this.baseHeight();
    // quantise so we do not reallocate each frame during transitions
    bh = Math.max(120, Math.round(bh / 20) * 20);
    if (bh === this.lastH) return;
    this.lastH = bh;
    const bw = Math.max(160, Math.round(bh * this.aspect));
    this.rt.setSize(bw, bh);
    this.post.uRes.value.set(bw, bh);
    psxUniforms.uSnap.value.set(bw / 2, bh / 2);
  }

  render(scene, camera, time) {
    this.ensureRT();
    const c = this.clarity;
    const vhs = settings.vhs * (1 - c);
    const P = this.post;
    P.uTime.value = time;
    P.uAmount.value = vhs;
    P.uGrain.value = settings.grain;
    P.uAberr.value = settings.aberration;
    P.uWarp.value = this.extraWarp;
    P.uVignette.value = 0.55 * (1 - c * 0.85) * Math.max(0.35, settings.vhs);
    P.uDesat.value = this.desat * (1 - c);
    P.uFade.value = this.fade;
    P.uQuant.value = (1 - c) * (settings.pixel === 'nitido' ? 0.4 : 1);
    P.uTrack.value = 0.6 * (1 - c);
    P.uTint.value.copy(this.tint);
    P.uBright.value = this.bright;
    P.uTunnel.value = this.tunnel;
    P.uPulse.value = this.pulse;
    P.uGhost.value = this.ghost;
    P.uBlur.value = this.blur;
    psxUniforms.uPTime.value = time;
    psxUniforms.uStretch.value = this.stretch;
    psxUniforms.uBreathe.value = this.breathe;
    if (camera && this.stretch > 0.001) {
      camera.updateMatrixWorld();
      _fw.set(0, 0, -1).applyQuaternion(camera.quaternion); _fw.y = 0;
      if (_fw.lengthSq() < 1e-6) _fw.set(0, 0, -1);
      _fw.normalize().transformDirection(camera.matrixWorldInverse);
      psxUniforms.uFwd.value.copy(_fw);
    }
    psxUniforms.uSnapOn.value = Math.max(0, 1 - c * 1.6) * (settings.pixel === 'nitido' ? 0.5 : 1);

    this.gl.setRenderTarget(this.rt);
    this.gl.clear();
    if (scene && camera) this.gl.render(scene, camera);
    this.gl.setRenderTarget(null);
    this.gl.render(this.postScene, this.postCam);
  }
}
