// CAPÍTULO II — A permissão
import * as THREE from '../three.js';
import { Level } from '../core/level.js';
import * as B from '../core/builders.js';
import { S, nudge } from '../core/state.js';
import { buildHouse } from './house.js';
import { T } from '../core/textures.js';

export default class Chapter2 extends Level {
  build() {
    this.env({ bg: 0x0a0b0d, fog: 0x2a2c30, near: 5, far: 22, ambient: 0x9aa0aa, ambientI: 0.85 });
    this.thoughts.setDistinct(0.3);
    this.audio.setMood({ drone: 0.22, tape: 0.45, piano: 0.2, dissonance: 0.9, melody: 0, hope: 0 }, 4);
    const H = this.H = buildHouse(this, {
      variant: 'teen', lockParents: false, frontLocked: false, windowKind: 'grey',
      lightsOn: { hall: false, child: false, kitchen: false, living: false, bath: false },
    });
    // grey afternoon light from windows
    this.light(0xb8c0cc, 2.2, 6, -2.6, 1.8, -7.2);
    this.light(0xb8c0cc, 2.2, 7, 4.5, 1.8, 3.3);
    this.light(0xb8c0cc, 1.8, 6, 2.6, 1.8, -6.2);
    this.light(0xa8b0bc, 1.6, 8, 0, 2.2, -3);
    this.doorLight = this.light(0xe8ecf0, 0, 8, 0, 1.6, 5);

    // outside the front door: a quiet street on a grey Saturday afternoon
    this.buildStreet();
    this.addCollider(-3, 9, 3, 9.2); this.addCollider(-3.1, 4, -0.6, 9); this.addCollider(0.6, 4, 3.1, 9);

    this.tasks = { clothes: false, message: false, food: false, leave: false };
    this.search = new Set();
    this.askedPermission = false;

    // wardrobe — clothes
    this.interact(H.wardrobe, { label: 'Escolher uma roupa', once: true, onUse: () => this.chooseClothes() });
    // cellphone on the bed
    this.phone = B.place(B.cellphone(true), -4.2, -6.6, 0.3, 0.56); this.add(this.phone);
    this.phoneIt = this.interact(this.phone, { label: 'Celular (1 mensagem)', once: true, onUse: () => this.readMessages() });
    // fridge — food
    this.interact(H.fridge, { label: 'Decidir o que comer', once: true, onUse: () => this.chooseFood() });
    this.kitchenTrig = this.trigger(1.2, -7, 6, -1, () => this.keysInLock());

    // front door: the permission
    const fd = H.doors.front;
    fd.locked = false;
    fd.onTry = () => { this.tryDoor(); return false; };
    fd.it.label = () => (!this.askedPermission ? 'Abrir a porta' : 'Abrir a porta sem permissão');

    // places to look for someone
    const empty = (key, line, extra) => () => { if (!this.askedPermission) return; if (!this.search.has(key)) { this.search.add(key); this.say(line, { kind: 'narr' }).then(() => extra && extra()); this.searchHints(); } };
    H.doors.parents.onTry = () => { if (!this.askedPermission && !H.doors.parents.isOpen) { this.say('Não é pra entrar sem bater.', { kind: 'cond' }); return false; } return true; };
    this.trigger(-5, 0.1, -1.15, 4, () => empty('parents', 'Ninguém. A cama arrumada demais.', () => this.say('Como se ninguém dormisse aqui.', { kind: 'narr' }))(), { once: false });
    this.trigger(1.3, -1, 7, 4, () => empty('living', 'A poltrona de sempre. Vazia.')(), { once: false });
    this.trigger(1.3, -7, 6, -1, () => empty('kitchen', 'Ninguém na cozinha.')(), { once: false });
    this.trigger(-4, -3, -1.15, 0, () => empty('bath', 'Ninguém.')(), { once: false });
    this.interact(H.phone, { label: 'Telefone', onUse: () => this.usePhone() });
    this.trigger(-1, 3.0, 1, 4, () => { if (this.askedPermission && !this.tasks.leave) this.say('A porta continua ali.', { kind: 'cond', pos: 'low' }); }, { once: true });

    this.onUpdate((dt, t) => {
      this.H.kClock.setTime(15 * 60 + 20 + t / 30);
      if (Math.floor(t) !== this.lt) { this.lt = Math.floor(t); this.audio.tick({ x: 5.9, y: 2, z: -3.2 }, 0.035); }
    });
    this.player.spawn(-3.3, -5.2, -Math.PI / 2 - 0.4, 1.62);
  }

  async start() {
    this.thoughts.setIdle([
      { t: 'Será que eu posso?' }, { t: 'E se alguém ficar decepcionado comigo?' }, { t: 'Eu deveria ter perguntado antes.' },
      { t: 'Talvez seja melhor não fazer nada.' }, { t: 'Será que eu realmente quero isso ou aprendi que deveria querer?' },
      { t: '…eu tenho idade pra decidir isso.', kind: 'self', w: () => S.autonomy / 25 },
    ], { delay: 14 });
    await this.wait(2.5);
    await this.say('Sábado.', { kind: 'narr' });
    await this.say('Ninguém falou nada sobre hoje.', { kind: 'narr' });
    this.updateObjective();
  }

  updateObjective() {
    const t = this.tasks;
    const items = [
      { t: 'Escolher uma roupa', done: t.clothes },
      { t: 'Responder a mensagem', done: t.message },
      { t: 'Decidir o que comer', done: t.food },
    ];
    if (t.message) items.push({ t: 'Escolher se deseja sair de casa', done: t.leave });
    this.objective({ items });
  }

  async chooseClothes() {
    this.audio.creak({ x: -2, y: 1, z: -3.4 }, 0.5);
    const c = await this.choice('O que vestir?', [{ t: 'A jaqueta de que eu gosto.' }, { t: 'A camisa que eles aprovam.' }, { t: 'Tanto faz. Qualquer uma.' }]);
    this.tasks.clothes = true; this.updateObjective();
    if (c === 0) {
      nudge('autonomy', 2); nudge('guilt', 1);
      await this.say('“Você vai sair assim?”', { kind: 'cond', intensity: 2 });
      if (S.autonomy > 14) await this.say('…mas eu gosto dela.', { kind: 'self' });
    } else if (c === 1) {
      nudge('approval', 2);
      await this.say('Assim ninguém comenta nada.', { kind: 'cond' });
      await this.say('Eu nem gosto dessa camisa.', { kind: 'narr' });
    } else {
      nudge('approval', 1);
      await this.say('Melhor não escolher nada que dê problema.', { kind: 'cond' });
    }
  }

  async readMessages() {
    const phoneHtml = (bubbles) => `<div class="hdr">Bia · online</div>${bubbles.map(([me, txt, meta]) => `<div class="bubble ${me ? 'me' : ''}">${txt}${meta ? `<div class="meta">${meta}</div>` : ''}</div>`).join('')}`;
    const log = [[false, 'e aí, sumida! tudo bem? 👀']];
    await this.doc({ type: 'phone', html: phoneHtml(log), actions: [{ t: 'Responder' }] });
    const r = await this.choice('Responder:', [{ t: '“Tudo ótimo!”' }, { t: '“Mais ou menos, na real.”' }, { t: '“Desculpa a demora pra responder…”' }]);
    const replies = ['Tudo ótimo!', 'Mais ou menos, na real.', 'Desculpa a demora pra responder…'];
    if (r === 0) { nudge('approval', 1); this.say('Mais fácil do que explicar.', { kind: 'cond' }); }
    if (r === 1) { nudge('autonomy', 2); this.say('Foi estranho escrever a verdade.', { kind: 'narr' }); }
    if (r === 2) { nudge('guilt', 2); this.say('Por que eu sempre começo pedindo desculpa?', { kind: 'cond' }); }
    log.push([true, replies[r], 'enviada ✓✓']);
    await this.wait(2.5);
    this.audio.buzz(this.player.pos, 1);
    log.push([false, 'bora no cinema hoje? 19h, a gente se encontra na praça']);
    await this.doc({ type: 'phone', html: phoneHtml(log), actions: [{ t: 'Responder' }] });
    const c = await this.choice('Responder:', [{ t: '“Bora!”' }, { t: '“Vou ver se posso.”' }, { t: '“Não vai dar.”' }]);
    this.tasks.message = true; this.updateObjective();
    if (c === 0) {
      nudge('autonomy', 2); nudge('guilt', 2);
      await this.say('Eu nem perguntei se posso.', { kind: 'cond', intensity: 2 });
      await this.say('Eu tenho dezenove anos.', { kind: 'narr' });
    } else if (c === 1) {
      nudge('approval', 2);
      await this.say('Ver com quem?', { kind: 'narr' });
      await this.say('Eu já sou adulta. Por que ainda preciso perguntar?', { kind: 'narr' });
    } else {
      nudge('approval', 2); nudge('guilt', 1);
      await this.say('É mais fácil assim. Ninguém fica bravo.', { kind: 'cond' });
      if (S.autonomy > 10) await this.say('…eu queria ir.', { kind: 'self' });
    }
    this.phone.visible = false;
    this.say('Eu guardo o celular no bolso.', { kind: 'narr', pos: 'low' });
  }

  async chooseFood() {
    this.audio.creak({ x: 5.6, y: 1, z: -5.7 }, 0.3);
    this.loop('hum', { x: 5.6, y: 1, z: -5.7 }, 0.02, { f: 60 });
    const c = await this.choice('Na geladeira:', [
      { t: 'Esquentar a pizza de ontem. É o que eu quero.' },
      { t: 'A salada com o bilhete: “Coma direito.”' },
      { t: 'Não comer nada. Não quero dar trabalho.' },
    ]);
    this.tasks.food = true; this.updateObjective();
    if (c === 0) { nudge('autonomy', 1); nudge('guilt', 1); await this.say('Eles vão ver que eu peguei.', { kind: 'cond' }); await this.say('…é só uma pizza.', { kind: 'self' }); }
    if (c === 1) { nudge('approval', 2); await this.say('Pelo menos ninguém vai reclamar.', { kind: 'cond' }); }
    if (c === 2) { nudge('guilt', 2); await this.say('Fome passa.', { kind: 'cond' }); }
  }

  async keysInLock() {
    await this.wait(3);
    this.audio.keys({ x: 0, y: 1.0, z: 4.1 });
    this.sfx('[chaves na fechadura]', 3);
    this.attack({
      peak: 0.8, rise: 1.2, hold: 4.5, fall: 6.5, rate: 1.3, max: 5, caption: null,
      lines: ['Chegaram.', 'O que eu deixei fora do lugar?', 'A geladeira aberta.', 'Eles vão perguntar aonde eu vou.', 'Finge que está fazendo alguma coisa.', 'Guarda o celular.', 'Rápido.'],
    });
    await this.wait(6.5);
    this.calmStorm();
    this.sfx('[silêncio]', 2);
    await this.say('…não era ninguém.', { kind: 'narr' });
    await this.say('Só o vizinho.', { kind: 'narr' });
  }

  async tryDoor() {
    const fd = this.H.doors.front;
    if (fd.isOpen || this.leaving) return;
    if (!this.askedPermission) {
      this.askedPermission = true;
      this.audio.creak({ x: 0, y: 1, z: 4 }, 0.2);
      this.objective('Peça permissão.');
      this.ui.showObjective();
      await this.say('Eu não posso simplesmente sair…', { kind: 'cond' });
      await this.say('…posso?', { kind: 'cond' });
      this.thoughts.setIdle([
        { t: 'Onde eles estão?' }, { t: 'Se eu sair sem avisar, vai ter briga.' }, { t: 'Eu só preciso de um sim.' },
        { t: 'Talvez seja melhor esperar.' }, { t: 'Ninguém vai vir.', kind: 'self', w: () => 0.5 + this.search.size * 0.4 },
      ], { delay: 12 });
      return;
    }
    // opening without permission
    this.leaving = true;
    const ok = await this.choice('Sair sem permissão?', [{ t: 'Abrir a porta.' }, { t: 'Esperar mais um pouco.' }]);
    if (ok === 1) { this.leaving = false; nudge('approval', 1); this.say('Mais um pouco.', { kind: 'cond' }); return; }
    if (this.search.size <= 1) { nudge('autonomy', 5); nudge('guilt', 2); } else { nudge('autonomy', 3); nudge('approval', this.search.size >= 4 ? 3 : 1); }
    this.tasks.leave = true; this.objective(null);
    this.thoughts.setIdle(null);
    this.audio.click({ x: 0, y: 1, z: 4 });
    await this.say('Estava destrancada.', { kind: 'narr' });
    fd.open();
    this.doorLight.intensity = 3.5;
    this.loop('wind', { x: 0, y: 1.5, z: 6 }, 0.06);
    this.loop('car', { x: 30, y: 1, z: 20 }, 0.03, { f: 52 }); // traffic somewhere far away
    this.sfx('[a rua, lá fora]', 3);
    await this.say('Sempre esteve.', { kind: 'narr' });
    this.trigger(-1, 4.4, 1, 9, async () => {
      this.player.canMove = false;
      await this.seq([['É estranho.', { kind: 'narr' }], ['Eu posso fazer isso.', { kind: 'self' }], ['Então por que parece que estou fazendo algo errado?', { kind: 'cond', intensity: 2 }]], 0.3);
      this.finish();
    });
  }

  // Overcast light has no direction, so the outside is unlit and shaded per face
  // (tops brighter than sides). That keeps the house's own lights out of it.
  buildStreet() {
    const cache = new Map();
    const om = (color, tex, k = 1, decal = false) => {
      const key = `${color}|${tex ? tex.uuid : '-'}|${k}|${decal}`;
      if (!cache.has(key)) {
        const m = B.basic(new THREE.Color(color).multiplyScalar(k), tex || null);
        if (decal) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -6; }
        cache.set(key, m);
      }
      return cache.get(key);
    };
    // box with bottom at y; faces: +x, -x, +y, -y, +z, -z
    const ob = (w, h, d, color, tex, x, y, z, uv = 0, decal = false) => {
      const m = B.box(w, h, d, om(color, tex, 1, decal), x, y, z, uv);
      m.material = [om(color, tex, 0.74, decal), om(color, tex, 0.74, decal), om(color, tex, 1, decal), om(color, tex, 0.45, decal), om(color, tex, 0.86, decal), om(color, tex, 0.62, decal)];
      G.add(m);
      return m;
    };
    const G = new THREE.Group(); // static scenery, merged at the end
    const conc = T.concrete('#8a8a86'), asphalt = T.asphalt(), grass = T.grass();

    // sky: low, even, white-grey
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(90, 20, 10), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vDir; void main(){ float h = clamp(normalize(vDir).y, -1.0, 1.0);
        vec3 hor = vec3(0.79, 0.80, 0.82), top = vec3(0.56, 0.59, 0.63), bot = vec3(0.46, 0.47, 0.49);
        vec3 c = h > 0.0 ? mix(hor, top, pow(h, 0.6)) : mix(hor, bot, pow(-h, 0.4));
        gl_FragColor = vec4(c, 1.0); }`,
    }));
    this.skyDome.position.set(0, 0, 20);
    this.skyDome.frustumCulled = false; this.skyDome.renderOrder = -1;
    this.add(this.skyDome);

    // porch, step and the path to the gate
    ob(2.8, 0.15, 1.4, 0x9a9a94, conc, 0, -0.15, 4.72, 1);
    ob(1.6, 0.15, 0.42, 0x9a9a94, conc, 0, -0.3, 5.62, 1);
    ob(1.1, 0.02, 6.2, 0x8e8e88, conc, 0, -0.3, 8.9, 1, true);
    for (let z = 6.4; z < 12; z += 0.62) ob(1.1, 0.004, 0.02, 0x4a4a46, null, 0, -0.278, z, 0, true); // joints in the path
    // porch lamp beside the door (off: it is daytime)
    ob(0.16, 0.24, 0.12, 0x2a2a2a, null, 0.85, 1.95, 4.06);
    ob(0.12, 0.16, 0.06, 0xd8d4c4, null, 0.85, 1.99, 4.14);
    // front yard
    ob(24, 0.05, 8.4, 0xd8dcd0, grass, 0, -0.35, 8.2, 2);
    // hedges on both sides and a low fence with an open gate
    ob(0.9, 1.5, 8.2, 0x8a9a80, grass, -6.2, -0.3, 8.1, 1);
    ob(0.9, 1.5, 8.2, 0x8a9a80, grass, 8.2, -0.3, 8.1, 1);
    for (const [a, b] of [[-5.75, -0.6], [0.6, 7.75]]) {
      const len = b - a, mid = (a + b) / 2;
      for (let x = a + 0.05; x <= b; x += 0.22) ob(0.06, 0.82, 0.03, 0xd6d0c2, null, x, -0.3, 12.15);
      ob(len, 0.06, 0.04, 0xd6d0c2, null, mid, 0.25, 12.18); ob(len, 0.06, 0.04, 0xd6d0c2, null, mid, -0.08, 12.18);
    }
    const gate = new THREE.Group();
    for (let x = 0.05; x < 1.15; x += 0.22) gate.add(Object.assign(B.box(0.06, 0.8, 0.03, om(0xd6d0c2, null, 0.86), x, 0, 0)));
    gate.add(B.box(1.15, 0.06, 0.04, om(0xd6d0c2, null, 0.86), 0.57, 0.55, 0));
    gate.position.set(-0.6, -0.3, 12.15); gate.rotation.y = -1.1; G.add(gate);
    // mailbox
    ob(0.08, 1.0, 0.08, 0x4a3a2e, null, 1.25, -0.3, 11.75);
    ob(0.3, 0.24, 0.44, 0x7a2e2a, null, 1.25, 0.7, 11.75);

    // sidewalks, curb and the street
    ob(80, 0.08, 2.4, 0xa8a8a2, conc, 0, -0.3, 13.42, 1.2);
    ob(80, 0.14, 0.16, 0x9c9c96, conc, 0, -0.36, 14.7, 1);
    ob(80, 0.05, 6.6, 0xb8b8bc, asphalt, 0, -0.4, 18.1, 3);
    ob(80, 0.14, 0.16, 0x9c9c96, conc, 0, -0.36, 21.5, 1);
    ob(80, 0.08, 2.4, 0xa8a8a2, conc, 0, -0.3, 22.78, 1.2);
    for (let x = -36; x < 36; x += 4.5) ob(1.8, 0.006, 0.1, 0xb4b09a, null, x, -0.35, 18.1, 0, true);
    ob(160, 0.05, 70, 0xc8ccc0, grass, 0, -0.35, 59, 3);

    // a parked car, nose towards the right
    const car = (x, z, color) => {
      ob(4.0, 0.62, 1.72, color, null, x, -0.08, z);
      ob(2.2, 0.5, 1.56, color, null, x - 0.25, 0.54, z);
      ob(2.24, 0.36, 1.58, 0x2c3238, null, x - 0.25, 0.6, z); // glass band
      for (const dx of [-1.3, 1.3]) for (const dz of [-0.8, 0.8]) {
        const w = B.cyl(0.3, 0.3, 0.2, om(0x1a1a1a, null, 0.8), 0, 0, 0, 10);
        w.rotation.x = Math.PI / 2; w.position.set(x + dx, -0.06, z + dz); G.add(w);
      }
      ob(0.04, 0.12, 0.3, 0xe8e0c8, null, x + 2.0, 0.24, z - 0.58); ob(0.04, 0.12, 0.3, 0xe8e0c8, null, x + 2.0, 0.24, z + 0.58);
      this.addCollider(x - 2, z - 0.9, x + 2, z + 0.9);
    };
    car(-6.2, 16.0, 0x4a5a6c);
    car(13.5, 20.2, 0x7a6a58);

    // street lamps (off)
    for (const x of [-9.5, 11]) {
      ob(0.12, 4.4, 0.12, 0x44464a, null, x, -0.3, 14.3);
      ob(0.08, 0.06, 0.9, 0x44464a, null, x, 4.0, 14.7);
      ob(0.2, 0.08, 0.36, 0xb8b4a8, null, x, 3.92, 15.05);
    }

    // the houses across the street
    const facade = (x, z, w, d, wall, roofC, seed) => {
      ob(w, 3.0, d, wall, T.plaster('#9a968c'), x, -0.3, z, 2);
      const r = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.76, 1.6, 4), om(roofC, T.roof(), 0.9));
      r.rotation.y = Math.PI / 4; r.position.set(x, 3.5, z); r.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d)); G.add(r);
      const front = z - d / 2 - 0.03;
      for (const dx of [-w / 4, w / 4]) {
        ob(1.0, 1.0, 0.04, 0xe8e4da, null, x + dx, 1.05, front - 0.02);
        ob(0.86, 0.86, 0.04, seed % 3 === 1 ? 0x6a6a5c : 0x3e4650, null, x + dx, 1.12, front - 0.05);
        ob(0.04, 0.86, 0.04, 0xe8e4da, null, x + dx, 1.12, front - 0.08);
      }
      ob(0.95, 2.05, 0.06, [0x4a3428, 0x2e3a44, 0x5a2a26, 0x3a3a30][seed % 4], null, x + (seed % 2 ? -0.4 : 0.4), -0.3, front - 0.02);
      ob(1.6, 0.15, 0.8, 0x9a9a94, conc, x + (seed % 2 ? -0.4 : 0.4), -0.3, front - 0.42, 1);
    };
    const walls = [0xb8b0a0, 0xa4acb0, 0xc0b49c, 0x9ea898, 0xb4a8a0, 0xa8a4b4];
    [[-19, 9], [-9.5, 8], [0, 9], [10, 8], [19.5, 9], [29, 8]].forEach(([x, w], i) => {
      facade(x, 30, w, 7.5, walls[i % walls.length], i % 2 ? 0x6a4038 : 0x504848, i);
      const f = 26.2;
      for (let fx = x - w / 2; fx <= x + w / 2; fx += 0.24) if (Math.abs(fx - x - (i % 2 ? -0.4 : 0.4)) > 0.7) ob(0.05, 0.7, 0.03, 0xccc6b8, null, fx, -0.3, f);
    });
    // trees: between the houses and further back
    const tree = (x, z, h, k = 1) => {
      ob(0.22, h * 0.42, 0.22, 0x4a3a2c, null, x, -0.3, z);
      for (const [r, hh, y] of [[h * 0.3, h * 0.62, h * 0.32], [h * 0.22, h * 0.46, h * 0.62]]) {
        const c = new THREE.Mesh(new THREE.ConeGeometry(r, hh, 7), om(0x6a7a5c, null, 0.82 * k));
        c.position.set(x, y - 0.3 + hh / 2, z); G.add(c);
      }
    };
    tree(-14.2, 26.8, 5.2); tree(5.1, 27.2, 4.6); tree(24.6, 26.6, 5.6); tree(-3.6, 10.2, 3.2, 0.9);
    for (let i = 0; i < 16; i++) tree(-42 + i * 5.6 + (i % 3) * 1.7, 40 + (i % 4) * 4, 6 + (i % 3) * 1.5, 0.92);

    this.add(...B.mergeByMaterial(G));

    // the day comes in only when the door opens
    this.outsideK = 0;
    const fog = this.game.scene.fog, bg = this.game.scene.background;
    const fogIn = fog.color.clone(), fogOut = new THREE.Color(0xb9bdc2);
    const nearIn = fog.near, farIn = fog.far;
    this.onUpdate((dt) => {
      if (!this.H.doors.front.isOpen && this.outsideK <= 0) return;
      this.outsideK = Math.min(1, this.outsideK + dt / 2.5);
      const k = this.outsideK * this.outsideK * (3 - 2 * this.outsideK);
      fog.color.copy(fogIn).lerp(fogOut, k); bg.copy(fog.color);
      fog.near = nearIn + (12 - nearIn) * k; fog.far = farIn + (70 - farIn) * k;
    });
  }

  async usePhone() {
    if (!this.askedPermission) { this.say('O telefone da sala.', { kind: 'narr' }); return; }
    const c = await this.choice('', [{ t: 'Ligar para eles.' }, { t: 'Mandar mensagem: “Posso sair hoje?”' }, { t: 'Deixar pra lá.' }]);
    if (c === 0) {
      this.search.add('call');
      this.audio.ring({ x: 1.5, y: 0.8, z: 3.45 });
      this.sfx('[chamando…]', 2);
      await this.wait(2.5);
      this.audio.ring({ x: 1.5, y: 0.8, z: 3.45 });
      await this.wait(3);
      this.sfx('[ninguém atende]', 2.5);
      await this.say('Ninguém atende.', { kind: 'narr' });
    } else if (c === 1) {
      this.search.add('msg');
      await this.doc({ type: 'phone', html: '<div class="hdr">Casa</div><div class="bubble me">Posso sair hoje à noite? Volto cedo.<div class="meta">enviada ✓</div></div>' });
      await this.wait(2);
      await this.say('Enviada.', { kind: 'narr' });
      await this.say('Não lida.', { kind: 'narr' });
    }
    this.searchHints();
  }

  searchHints() {
    const n = this.search.size;
    if (n === 2 && !this.h1) { this.h1 = true; this.say('…eu nem tentei a maçaneta.', { kind: 'self', pos: 'low', delay: 2 }); }
    if (n === 4 && !this.h2) { this.h2 = true; this.say('Ninguém vai vir me dar permissão.', { kind: 'self', pos: 'low', delay: 2 }); }
  }
}
