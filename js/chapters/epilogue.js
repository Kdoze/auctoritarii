// EPÍLOGO — Aprender a existir
// No objectives, no markers. For the first time, the game does not tell you what to do.
import * as THREE from '../three.js';
import { Level } from '../core/level.js';
import * as B from '../core/builders.js';
import { T } from '../core/textures.js';

const REFLECT = [
  'Nem toda culpa significa que você fez algo errado.',
  'Você pode compreender alguém sem justificar aquilo que essa pessoa fez com você.',
  'Você pode amar a casa onde cresceu e reconhecer que foi ferida nela.',
  'Gratidão não exige submissão.',
  'Estabelecer limites não é abandonar alguém.',
  'Você não precisa transformar seu sofrimento em algo útil para merecer descanso.',
  'Você não precisa ser compreendida por todos para respeitar aquilo que sente.',
  'Você não precisa continuar sendo a pessoa que aprendeu a ser para sobreviver.',
  'Você tem o direito de descobrir quem é, mesmo que essa descoberta desagrade alguém.',
  'Existe uma diferença entre viver em paz e viver evitando conflitos.',
  'Talvez a liberdade não seja deixar de sentir medo.',
  'Talvez seja descobrir que o medo não precisa mais escolher por você.',
];

const C = (h) => new THREE.Color(h);
const lerpC = (a, b, t) => a.clone().lerp(b, Math.max(0, Math.min(1, t)));

export default class Epilogue extends Level {
  build() {
    this.env({ bg: 0x0b1330, fog: 0x2a2440, near: 25, far: 125, ambient: 0x8088a0, ambientI: 0.45, hemi: [0x4a5a8a, 0x2a2a30, 0.5] });
    document.body.classList.add('epilogue');
    this.ui.vhs(false);
    this.thoughts.setDistinct(1);
    this.audio.setMood({ drone: 0.04, tape: 0.15, piano: 0.05, dissonance: 0.2, melody: 0, hope: 0.22 }, 6);
    this.player.camera.far = 140; this.player.camera.updateProjectionMatrix();

    // sky dome
    this.sky = { top: C(0x0b1330), horizon: C(0x2a2440), bottom: C(0x0a0a12), sunDir: new THREE.Vector3(0, -0.05, -1), sunCol: C(0xff7a40) };
    const skyU = {
      uTop: { value: this.sky.top }, uHor: { value: this.sky.horizon }, uBot: { value: this.sky.bottom },
      uSunDir: { value: this.sky.sunDir }, uSunCol: { value: this.sky.sunCol },
    };
    this.skyU = skyU;
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(120, 24, 12), new THREE.ShaderMaterial({
      uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 uTop, uHor, uBot, uSunDir, uSunCol; varying vec3 vDir;
        void main(){ vec3 d = normalize(vDir); float h = d.y;
          vec3 c = h > 0.0 ? mix(uHor, uTop, pow(clamp(h, 0.0, 1.0), 0.5)) : mix(uHor, uBot, pow(clamp(-h, 0.0, 1.0), 0.35));
          float s = max(0.0, dot(d, normalize(uSunDir)));
          c += uSunCol * (pow(s, 5.0) * 0.45 + pow(s, 90.0) * 0.9 + smoothstep(0.9985, 0.9992, s) * 1.5);
          gl_FragColor = vec4(c, 1.0); }`,
    }));
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -1;
    this.add(this.dome);
    this.sun = new THREE.DirectionalLight(0xffc890, 0);
    this.sun.position.set(0, 5, -50);
    this.add(this.sun);

    // the street
    const asphalt = B.mat(0xffffff, T.asphalt());
    const walk = B.mat(0xffffff, T.concrete('#6a6a6c'));
    const grass = B.mat(0xffffff, T.grass());
    this.add(B.box(7, 0.02, 120, asphalt, 0, -0.02, -50, 4));
    for (let z = 8; z > -100; z -= 4) this.add(B.box(0.12, 0.008, 1.6, B.mat(0xb8b49a, null, { decal: true }), 0, 0.0, z));
    for (const sx of [-1, 1]) {
      this.add(B.box(2, 0.03, 120, walk, sx * 4.5, -0.01, -50, 2));
      this.add(B.box(20, 0.02, 130, grass, sx * 15.5, -0.03, -50, 3));
      this.addCollider(sx * 12.5 - 0.5, -120, sx * 12.5 + 0.5, 15);
    }
    this.addCollider(-13, 9.5, 13, 10.5);
    // houses, fences, trees, lamps
    this.lamps = [];
    let k = 0;
    for (let z = 2; z > -95; z -= 13) {
      for (const sx of [-1, 1]) {
        k++;
        const h = B.houseFacade(6 + (k % 3), 6, ['#8a8478', '#7a8088', '#8a7a6a', '#6a7a70'][k % 4], true, k);
        B.place(h, sx * 13.5, z, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
        this.add(h);
        const f = B.fence(10); B.place(f, sx * 7.0, z, Math.PI / 2); this.add(f);
        if (k % 2) { const t = B.tree(3.5 + (k % 3)); B.place(t, sx * 8.6, z - 6.5); this.add(t); this.addCollider(sx * 8.6 - 0.3, z - 6.8, sx * 8.6 + 0.3, z - 6.2); }
      }
    }
    for (let z = -4; z > -98; z -= 16) {
      for (const sx of [-1, 1]) {
        const l = B.streetLamp(); B.place(l, sx * 4.9, z + (sx > 0 ? 8 : 0), sx > 0 ? Math.PI : 0); this.add(l);
        this.lamps.push(l);
        this.addCollider(sx * 4.9 - 0.12, z + (sx > 0 ? 8 : 0) - 0.12, sx * 4.9 + 0.12, z + (sx > 0 ? 8 : 0) + 0.12);
      }
    }
    // overlook at the end of the street
    this.add(B.box(14, 0.03, 8, walk, 0, -0.015, -104, 2));
    for (let x = -6.5; x <= 6.5; x += 0.5) this.add(B.box(0.05, 0.9, 0.05, B.mat(0x3a3c40), x, 0, -107.8));
    this.add(B.box(13.2, 0.05, 0.06, B.mat(0x3a3c40), 0, 0.9, -107.8));
    this.addCollider(-7, -108.2, 7, -107.5);
    this.add(B.box(400, 0.02, 200, grass, 0, -1.4, -210, 6));
    for (let i = 0; i < 14; i++) { const t = B.tree(4 + (i % 4), 0x2a3828); B.place(t, -70 + i * 11 + (i % 3) * 3, -150 - (i % 5) * 12, 0, -1.4); this.add(t); }
    this.bench = B.place(B.bench(), 0, -105.4, Math.PI); this.add(this.bench); this.solid(this.bench);
    this.benchIt = this.interact(this.bench, { label: 'Sentar no banco', range: 2.6, onUse: () => this.sit() });

    this.dawn = 0.08;
    this.shown = 0; this.lastT = -4; this.lastMoved = 0;
    this.onUpdate((dt, t) => this.tick2(dt, t));
    this.player.spawn(0, 7, 0, 1.72);
    this.player.speed = 1.6;
  }

  async start() {
    this.wind = this.loop('wind', null, 0.035);
    this.birdT = 3;
  }

  tick2(dt, t) {
    const p = this.player;
    this.dome.position.copy(p.camera.position);
    if (!this.seated) this.dawn = Math.min(0.55, Math.max(this.dawn, 0.08 + (7 - p.pos.z) / 210 + t / 900));
    else this.dawn = Math.min(1, this.dawn + dt / 32);
    this.applyDawn();

    // birds
    this.birdT -= dt;
    if (this.birdT <= 0) {
      this.birdT = 2 + Math.random() * (6 - this.dawn * 4);
      if (this.dawn > 0.15) this.audio.chirp({ x: p.pos.x + (Math.random() - 0.5) * 30, y: 4, z: p.pos.z - 5 - Math.random() * 20 });
    }

    // reflective thoughts, slowly, while walking (or sitting)
    if (this.shown < REFLECT.length && !this.finalStarted) {
      const since = t - this.lastT;
      const moved = p.moved - this.lastMoved;
      if (since > 9 && (moved > 7 || since > 17 || this.seated) && this.thoughts.activeCount() === 0) {
        this.thoughts.say(REFLECT[this.shown++], { kind: 'reflect', pos: 'mid', sound: false, dur: Math.max(5, 2 + REFLECT[this.shown - 1].length * 0.07) });
        this.lastT = t; this.lastMoved = p.moved;
      }
    }
    if (this.seated && this.shown >= REFLECT.length && !this.finalStarted && this.thoughts.activeCount() === 0 && t - this.lastT > 6) this.final();
  }

  applyDawn() {
    const d = this.dawn, s = this.sky;
    s.top.copy(lerpC(C(0x0b1330), C(0x3c6aa8), d));
    s.horizon.copy(d < 0.6 ? lerpC(C(0x2a2440), C(0xd8805a), d / 0.6) : lerpC(C(0xd8805a), C(0xf2c694), (d - 0.6) / 0.4));
    s.bottom.copy(lerpC(C(0x0a0a12), C(0x5a5048), d));
    const elev = -0.08 + d * 0.3;
    s.sunDir.set(0, Math.sin(elev), -Math.cos(elev));
    s.sunCol.copy(lerpC(C(0xff6a30), C(0xffe2b0), d));
    const sc = this.game.scene;
    sc.fog.color.copy(lerpC(C(0x221e34), C(0xd8b090), d));
    sc.background = s.horizon;
    this.sun.position.set(0, Math.sin(elev) * 50, -Math.cos(elev) * 50);
    this.sun.intensity = Math.max(0, d - 0.15) * 1.6;
    this.sun.color.copy(s.sunCol);
    if (this.hemi) { this.hemi.intensity = 0.45 + d * 0.9; this.hemi.color.copy(s.top); }
    this.ambient.intensity = 0.3 + d * 0.35;
    for (const l of this.lamps) l.userData.head.material.color.copy(lerpC(C(0xffd8a0), C(0x5a5a58), (d - 0.3) * 2));
  }

  sit() {
    if (this.seated) return;
    this.seated = true;
    this.benchIt.enabled = false;
    this.player.sit(0, -105.25, 0, 1.12, null, true);
    this.audio.setMood({ hope: 0.4 }, 8);
    this.lastT = Math.max(this.lastT, this.time - 6);
  }

  async final() {
    this.finalStarted = true;
    await this.wait(4);
    await this.say('Passei a vida inteira tentando não decepcionar ninguém.', { kind: 'reflect', pos: 'mid', sound: false, dur: 5 });
    await this.wait(0.8);
    // the image slowly loses the VHS filter
    this.clearing = true;
    const r = this.game.renderer;
    const t0 = this.time;
    this.onUpdate(() => { r.clarity = Math.min(1, (this.time - t0) / 16); });
    this.audio.setMood({ hope: 0.6, tape: 0, drone: 0 }, 10);
    await this.say('Espero que ainda haja tempo de não decepcionar a mim mesma.', { kind: 'reflect', pos: 'mid', sound: false, dur: 6 });
    await this.wait(13);
    await this.ui.fade(1, 4);
    await this.ui.titleCard({ t2: 'Você não precisa pedir permissão para existir.', final: true, hold: 5 });
    this.game.credits();
  }

  dispose() {
    document.body.classList.remove('epilogue');
    this.player.camera.far = 140; this.player.camera.updateProjectionMatrix();
    super.dispose();
  }
}
