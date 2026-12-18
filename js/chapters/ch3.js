// CAPÍTULO III — O tribunal invisível
// Every justification makes the table longer and the doors farther away.
import * as THREE from '../three.js';
import { Level } from '../core/level.js';
import * as B from '../core/builders.js';
import { T, photoTexture } from '../core/textures.js';
import { S, nudge } from '../core/state.js';

const SEG = 1.5;
const OBJECTS = [
  { key: 'boletim', label: 'Boletim escolar', desc: '<p>Boletim do sexto ano.</p><p>Todas as notas acima de nove. Um 8,5 circulado em vermelho.</p>', open: 'Oito e meio? Depois de tudo que fizemos por você.', replies: ['“Eu estudei muito, de verdade.”', '“As outras notas foram boas…”', '“Eu vou melhorar. Prometo.”'] },
  { key: 'presente', label: 'Um presente', desc: '<p>Uma caixa embrulhada. O cartão diz:</p><p><i>“Para você, que nunca agradece.”</i></p>', open: 'Você está sendo ingrata.', replies: ['“Eu agradeci. Eu lembro que agradeci.”', '“Eu só não queria aquilo…”', '“Desculpa. Eu adorei, de verdade.”'] },
  { key: 'foto', label: 'Fotografia', desc: '<p>Uma foto de aniversário. Todos sorrindo.</p><p>O seu sorriso parece ensaiado.</p>', open: 'Você mudou muito.', replies: ['“Eu só cresci.”', '“Eu ainda sou a mesma.”', '“Mudar não é uma coisa ruim…”'] },
  { key: 'carta', label: 'Uma carta sua', desc: '<p>Uma carta que você escreveu e nunca entregou:</p><p><i>“Eu queria que vocês me ouvissem sem eu precisar gritar.”</i></p>', open: 'Você sempre foi sensível demais.', replies: ['“Eu só queria ser ouvida.”', '“Eu escrevi com cuidado pra não magoar.”', '“Talvez eu esteja exagerando.”'] },
  { key: 'msgs', label: 'Mensagens antigas', desc: '<p>Um celular antigo. A última mensagem enviada:</p><p><i>“Eu vou morar sozinha. Já decidi.”</i></p>', open: 'Enquanto morar debaixo do meu teto…', replies: ['“Eu nem moro mais aí.”', '“Eu só pedi pra decidir uma coisa.”', '“Vocês têm razão.”'] },
];
const ACCUSE = [
  'Depois de tudo que fizemos por você.', 'Você está sendo ingrata.', 'Enquanto morar debaixo do meu teto…', 'Você mudou muito.',
  'Você só pensa em si mesma.', 'Eu sei o que é melhor para você.', 'Você sempre foi sensível demais.', 'Eu só quero o seu bem.',
  'Você vai entender quando tiver filhos.', 'Não foi isso que eu disse. Você que entendeu errado.', 'Lá vem você de novo com isso.', 'Ninguém aguenta esse seu drama.',
];
const GENERIC = ['“Mas eu só…”', '“Deixa eu explicar melhor.”', '“Não foi isso que eu quis dizer.”', '“Eu só queria que vocês entendessem.”', '“Eu vou tentar de novo.”', '“Por favor, me escuta.”'];

export default class Chapter3 extends Level {
  build() {
    this.env({ bg: 0x020101, fog: 0x060404, near: 4, far: 17, ambient: 0x8a6e6a, ambientI: 0.5 });
    this.thoughts.setDistinct(0.55);
    this.audio.setMood({ drone: 0.4, tape: 0.5, piano: 0.15, dissonance: 1, melody: 0.2, hope: 0 }, 4);

    const W = 3.5, LONG = 140;
    const wall = B.mat(0xffffff, T.wallpaper('#5a3a34', '#4c302b', '#66443c'));
    const floorM = B.mat(0xffffff, T.wood('#4a3424', 8));
    const ceil = B.mat(0xffffff, T.plaster('#5a5450'));
    this.add(B.box(W * 2, 0.05, LONG, floorM, 0, -0.05, -LONG / 2 + 20, 1));
    this.add(B.box(W * 2, 0.05, LONG, ceil, 0, 2.8, -LONG / 2 + 20, 1));
    for (const sx of [-1, 1]) {
      this.add(B.box(0.1, 2.8, LONG, wall, sx * (W + 0.05), 0, -LONG / 2 + 20, 1));
      this.add(B.box(0.04, 0.12, LONG, B.mat(0x2a1c18), sx * (W - 0.02), 0, -LONG / 2 + 20));
      this.addCollider(sx * W - 0.1, -LONG, sx * W + 0.1, 30);
    }
    // end walls with (locked) doors that recede
    this.ends = [];
    for (const dir of [-1, 1]) {
      const g = new THREE.Group();
      g.add(B.box(W * 2 + 0.2, 2.8, 0.1, wall, 0, 0, 0, 1));
      const d = B.box(0.95, 2.05, 0.06, B.mat(0xffffff, T.wood('#3a2418', 32)), 0, 0, -dir * 0.07);
      g.add(d);
      g.add(B.box(0.06, 0.06, 0.12, B.mat(0xb8a070), 0.35, 0.95, -dir * 0.1));
      this.add(g);
      const col = this.addCollider(-W, 0, W, 0.1);
      const it = this.interact(d, { label: 'Porta', onUse: () => this.say(['Trancada.', 'Não dá pra sair no meio da conversa.', 'Ainda não terminamos.'][(this.doorTries = (this.doorTries || 0) + 1) % 3], { kind: 'cond' }) });
      this.ends.push({ g, dir, col, it });
    }

    // table in segments
    this.segs = [];
    const top = B.mat(0xffffff, T.wood('#3a2418', 8));
    const cloth = B.mat(0xffffff, T.fabric('#6a5a50'), { decal: true });
    for (let i = 0; i < 26; i++) {
      const g = new THREE.Group();
      g.add(B.box(1.2, 0.05, SEG + 0.002, top, 0, 0.73, 0, 1));
      g.add(B.box(0.5, 0.006, SEG, cloth, 0, 0.78, 0));
      const chairs = [];
      for (const sx of [-1, 1]) {
        const ch = B.chair('#3a2418');
        ch.position.set(sx * 0.95, 0, 0); ch.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
        g.add(ch); chairs.push(ch);
      }
      g.userData.chairs = chairs;
      this.add(g); this.segs.push(g);
    }
    this.legs = [B.box(0.08, 0.73, 0.08, top, 0, 0, 0), B.box(0.08, 0.73, 0.08, top, 0, 0, 0), B.box(0.08, 0.73, 0.08, top, 0, 0, 0), B.box(0.08, 0.73, 0.08, top, 0, 0, 0)];
    this.legs.forEach((l) => this.add(l));
    this.head = B.chair('#2a1810'); this.head.scale.set(1.15, 1.3, 1.15); this.add(this.head);
    this.tableCol = this.addCollider(-0.62, 0, 0.62, 1);
    this.headCol = this.addCollider(-0.3, 0, 0.3, 0.3);

    // lamps over the table
    this.lamps = [];
    for (let i = 0; i < 3; i++) {
      const b = B.bulb(0xffd8a8); b.children[0].scale.y = 1.5; this.add(b);
      const l = this.light(0xffc890, 2.6, 6.5, 0, 2.1, 0);
      this.lamps.push({ b, l });
    }
    // the exit's light exists from the start (dark), so it can be turned on without recompiling shaders
    this.exitLight = this.light(0xffd8a0, 0, 5, 2.6, 1.4, 0);

    // objects
    this.objs = OBJECTS.map((o, i) => {
      let mesh;
      if (o.key === 'boletim') mesh = B.paper('grade', 2, 0.21, 0.29);
      else if (o.key === 'presente') { mesh = B.group(B.box(0.26, 0.16, 0.2, B.mat(0x7a2a3a), 0, 0, 0), B.box(0.27, 0.02, 0.04, B.mat(0xd8c070), 0, 0.15, 0), B.box(0.04, 0.165, 0.21, B.mat(0xd8c070), 0, 0, 0)); }
      else if (o.key === 'foto') { mesh = B.group(B.box(0.2, 0.15, 0.015, B.mat(0x2a2018), 0, 0, 0), B.plane(0.17, 0.12, B.mat(0xffffff, photoTexture(3)), 0, 0.075, 0.009)); mesh.children.forEach((c) => { c.rotation.x = -0.35; }); }
      else if (o.key === 'carta') { mesh = B.paper('lines', 7, 0.18, 0.24); mesh.rotation.z = 0.3; }
      else mesh = B.cellphone(false);
      const g = B.group(mesh);
      this.add(g);
      const obj = { ...o, g, i, used: false, seen: false };
      obj.it = this.interact(g, { label: o.label, range: 2.3, onUse: () => this.discuss(obj) });
      return obj;
    });

    this.just = 0;
    this.usedAccuse = new Set();
    this.len = 6; this.target = 6; // table length
    this.southZ = 2.2; // the table's near end (fixed)
    this.layout();

    this.onUpdate((dt, t) => {
      if (Math.abs(this.target - this.len) > 0.001) {
        this.len += Math.sign(this.target - this.len) * Math.min(Math.abs(this.target - this.len), dt * 1.6);
        this.layout();
      }
      for (const lp of this.lamps) lp.l.intensity = (this.speaking ? 2.0 + Math.random() * 0.8 : 2.6) * (this.stopped ? 0.9 : 1);
      if (this.chairTurn) this.turnChairs();
    });

    this.player.spawn(1.6, 3.4, 0.3, 1.62);
  }

  layout() {
    const n = Math.round(this.len / SEG);
    const z0 = this.southZ;
    const zN = z0 - this.len;
    this.segs.forEach((g, i) => {
      g.visible = i < n;
      g.position.set(0, 0, z0 - SEG * (i + 0.5));
    });
    const lp = [[-0.52, z0 - 0.1], [0.52, z0 - 0.1], [-0.52, zN + 0.1], [0.52, zN + 0.1]];
    this.legs.forEach((l, i) => l.position.set(lp[i][0], 0.365, lp[i][1]));
    this.head.position.set(0, 0, zN - 0.55); this.head.rotation.y = 0;
    Object.assign(this.tableCol, { minZ: zN, maxZ: z0 });
    Object.assign(this.headCol, { minZ: zN - 0.85, maxZ: zN - 0.25 });
    // doors recede: far one with the table, near one behind the player more slowly
    const north = this.ends[0], south = this.ends[1];
    north.g.position.set(0, 0, zN - 3.2); Object.assign(north.col, { minZ: zN - 3.3, maxZ: zN - 3.1 });
    const sz = z0 + 3.4 + (this.len - 6) * 0.45;
    south.g.position.set(0, 0, sz); Object.assign(south.col, { minZ: sz - 0.1, maxZ: sz + 0.1 });
    // objects spread out along the table
    const fr = [0.12, 0.3, 0.5, 0.7, 0.88];
    this.objs.forEach((o, i) => o.g.position.set(i % 2 ? 0.28 : -0.28, 0.78, z0 - this.len * fr[i]));
    this.lamps.forEach((lp2, i) => {
      const z = z0 - this.len * (0.15 + i * 0.35);
      lp2.b.position.set(0, 2.8, z); lp2.l.position.set(0, 2.05, z);
    });
  }

  chairsVisible() {
    const out = [];
    for (const g of this.segs) if (g.visible) for (const c of g.userData.chairs) out.push(c);
    out.push(this.head);
    return out;
  }

  /** Chairs you are not looking at turn to face you. */
  turnChairs() {
    const cam = this.player.camera;
    const m = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const fr = new THREE.Frustum().setFromProjectionMatrix(m);
    const v = new THREE.Vector3(), sph = new THREE.Sphere(v, 0.6);
    const p = this.player.pos;
    let left = 0;
    for (const c of this.chairsVisible()) {
      if (c.userData.turned) continue;
      c.getWorldPosition(v);
      if (fr.intersectsSphere(sph)) { left++; continue; }
      const parentRot = c.parent === this.root ? 0 : c.parent.rotation.y;
      c.rotation.y = Math.atan2(p.x - v.x, p.z - v.z) - parentRot;
      c.userData.turned = true;
    }
    if (!left) this.chairTurn = false;
  }

  async start() {
    this.thoughts.setIdle([
      { t: 'Se eu explicar melhor, talvez finalmente me entendam.' }, { t: 'Eu só preciso me esforçar um pouco mais.' },
      { t: 'Talvez eu esteja exagerando.' }, { t: 'Por que eu me sinto culpada se não fiz nada de errado?' },
      { t: 'Eu não preciso…', kind: 'self', w: () => this.just / 3 },
    ], { delay: 13 });
    await this.wait(2.5);
    await this.say('Uma mesa posta para ninguém.', { kind: 'narr' });
    await this.say('Mas todo mundo está aqui.', { kind: 'cond' });
    this.objective('Explique-se.');
  }

  threshold() { return S.autonomy >= 24 ? 2 : 3; }

  nextAccuse() {
    let pool = ACCUSE.filter((a) => !this.usedAccuse.has(a));
    if (!pool.length) { this.usedAccuse.clear(); pool = ACCUSE; }
    const a = pool[Math.random() * pool.length | 0];
    this.usedAccuse.add(a);
    return a;
  }

  async speakFromChair(text) {
    const chairs = this.chairsVisible();
    const p = this.player.pos;
    chairs.sort((a, b) => a.getWorldPosition(new THREE.Vector3()).distanceTo(p) - b.getWorldPosition(new THREE.Vector3()).distanceTo(p));
    const pick = chairs[Math.min(chairs.length - 1, 2 + (Math.random() * 5 | 0))];
    const pos = pick.getWorldPosition(new THREE.Vector3()); pos.y = 1.2;
    this.speaking = true;
    this.anx.spike(0.22 + this.just * 0.04);
    await this.voice(text, { pos, kind: this.voiceKind = this.voiceKind === 'low' ? 'mid' : 'low', far: 0.35, vol: 0.6, who: 'vozes à mesa' });
    this.speaking = false;
    this.chairs4turn();
  }

  chairs4turn() { this.chairTurn = true; for (const c of this.chairsVisible()) c.userData.turned = false; }

  async discuss(o) {
    if (this.busy || this.stopped) return;
    this.busy = true; o.it.enabled = false; this.player.canMove = false;
    this.objective(null);
    if (!o.seen) { o.seen = true; await this.doc({ type: 'paper', title: o.label.toUpperCase(), html: o.desc }); }
    let accusation = o.used ? this.nextAccuse() : o.open;
    if (!o.used) this.usedAccuse.add(o.open.replace('Oito e meio? ', ''));
    await this.speakFromChair(accusation);
    for (let round = 0; round < 2; round++) {
      let texts;
      if (!o.used) texts = o.replies;
      else { const g = [...GENERIC].sort(() => Math.random() - 0.5); texts = g.slice(0, 3); }
      o.used = true;
      const options = texts.map((t) => ({ t }));
      if (this.just >= this.threshold() || this.offeredStop) {
        this.offeredStop = true;
        options.push({ t: 'Parar de me justificar.', kind: 'self', v: 'stop' });
      }
      const c = await this.choice(accusation, options, { who: 'vozes à mesa' });
      if (c === 'stop') { await this.stopArguing(); return; }
      const txt = texts[c];
      this.just++;
      nudge('approval', 2); nudge('guilt', /razão|Desculpa|exagerando/.test(txt) ? 3 : 1.5);
      this.say(txt.replace(/[“”]/g, ''), { kind: 'narr', pos: 'low', dur: 2.2, sound: false });
      this.target = Math.min(36, this.target + SEG * 2);
      this.audio.creak({ x: 0, y: 0.8, z: this.southZ - this.len }, 0.8);
      if (this.just === 1) this.sfx('[a madeira da mesa range, se esticando]', 3);
      await this.wait(1.4);
      accusation = this.nextAccuse();
      await this.speakFromChair(accusation);
    }
    // once the explanations pile up, every voice comes back at once
    if (this.just >= 4 && !this.attacked) {
      this.attacked = true;
      this.speaking = true;
      const lines = [...ACCUSE, ...GENERIC.map((g) => g.replace(/[“”]/g, ''))];
      const chairs = this.chairsVisible();
      for (let i = 0; i < 4 && chairs.length; i++) {
        const c = chairs[(i * 3 + 1) % chairs.length];
        if (c) this.audio.speak(ACCUSE[(i * 2 + this.just) % ACCUSE.length], { pos: c.getWorldPosition(new THREE.Vector3()), kind: i % 2 ? 'low' : 'mid', far: 0.35, vol: 0.4 });
      }
      this.target = Math.min(36, this.target + SEG * 3);
      await this.attack({ peak: 0.88, rise: 1.8, hold: 6.5, fall: 7, rate: 1.4, max: 7, caption: '[todas as vozes falam ao mesmo tempo]', lines });
      this.speaking = false;
      this.chairs4turn();
    }
    this.sfx('[as vozes se calam — por enquanto]', 3);
    o.it.label = `${o.label} — explicar de novo`;
    o.it.enabled = true; this.busy = false; this.player.canMove = true;
    const after = ['Se eu explicar melhor, talvez finalmente me entendam.', 'Eu só preciso me esforçar um pouco mais.', 'Quanto mais eu explico, mais longe tudo fica.'];
    await this.say(after[Math.min(after.length - 1, Math.floor(this.just / 2))], { kind: 'cond' });
    if (this.just >= 4 && !this.hinted) { this.hinted = true; await this.say('…e se eu simplesmente parasse?', { kind: 'self', pos: 'low' }); }
  }

  async stopArguing() {
    this.stopped = true;
    this.thoughts.setIdle(null);
    nudge('autonomy', 6); nudge('approval', -3);
    this.audio.speak('Depois de tudo que', { pos: { x: 0, y: 1.2, z: this.southZ - this.len / 2 }, kind: 'low', far: 0.4, vol: 0.5 });
    this.ui.sub('Depois de tudo que—', { kind: 'voice', who: 'vozes à mesa', dur: 2 });
    await this.wait(1.1);
    this.audio.setMood({ drone: 0.08, piano: 0.05, melody: 0, tape: 0.3, dissonance: 0.7 }, 1.5);
    this.sfx('[silêncio]', 3);
    await this.wait(3);
    await this.say('Talvez eu não precise convencer alguém de que mereço ser respeitada.', { kind: 'self', dur: 4 });
    // an exit appears near you
    const z = Math.max(this.southZ - this.len + 1, Math.min(this.southZ + 1.5, this.player.pos.z));
    const ex = new THREE.Group();
    ex.add(B.box(1.0, 2.1, 0.02, B.basic(0xffe2b0, null, { fog: false }), 0, 0, 0));
    ex.add(B.box(0.08, 2.18, 0.1, B.mat(0x2a1810), -0.54, 0, 0), B.box(0.08, 2.18, 0.1, B.mat(0x2a1810), 0.54, 0, 0), B.box(1.16, 0.08, 0.1, B.mat(0x2a1810), 0, 2.1, 0));
    const pan = B.box(0.95, 2.05, 0.05, B.mat(0xffffff, T.wood('#3a2418', 32)), 0.47, 0, 0); pan.position.x = 0.47;
    const piv = B.group(pan); piv.position.set(-0.5, 0, 0.05); piv.rotation.y = -1.3;
    ex.add(piv);
    ex.position.set(3.44, 0, z); ex.rotation.y = -Math.PI / 2;
    this.add(ex);
    this.exitLight.position.z = z; this.exitLight.intensity = 3;
    this.audio.creak({ x: 3.4, y: 1, z }, 0.8);
    this.sfx('[uma porta se abre ao seu lado]', 3);
    this.player.canMove = true;
    this.trigger(2.5, z - 0.8, 3.6, z + 0.8, async () => {
      this.player.canMove = false;
      await this.wait(0.8);
      this.finish();
    });
  }

}
