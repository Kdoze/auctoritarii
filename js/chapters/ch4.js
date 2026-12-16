// CAPÍTULO IV — O peso de um telefone
// The crisis is not fought. It is crossed: sitting, looking at real things, feet on the floor.
import * as THREE from '../three.js';
import { Level } from '../core/level.js';
import * as B from '../core/builders.js';
import { T } from '../core/textures.js';
import { S, nudge, conditioning } from '../core/state.js';

const CRISIS_LINES = [
  'O que aconteceu?', 'O que eu fiz?', 'Será que descobriram alguma coisa?', 'Eu deveria responder agora.',
  'Se eu não responder, vai piorar.', 'Por que eu não consigo ficar tranquila?', 'Precisamos conversar sobre o quê?',
  'Eles estão bravos.', 'Eu fiz alguma coisa errada.', 'Liga logo.', 'Não, espera.', 'É sempre assim.', 'E se for grave?',
];

export default class Chapter4 extends Level {
  build() {
    this.env({ bg: 0x05060a, fog: 0x0a0a10, near: 6, far: 22, ambient: 0xc0a088, ambientI: 0.95 });
    this.thoughts.setDistinct(0.65);
    this.audio.setMood({ drone: 0.05, tape: 0.3, piano: 0.06, dissonance: 0.5, melody: 0, hope: 0, warm: 0 }, 3);

    const wall = B.mat(0xffffff, T.plaster('#9a8f84'));
    const accent = B.mat(0xffffff, T.plaster('#5f7a72'));
    const floor = B.mat(0xffffff, T.wood('#7a5a3e', 8));
    const ceil = B.mat(0xffffff, T.plaster('#a09a90'));
    B.room(this, { x0: -3.5, z0: -3, x1: 3.5, z1: 3, h: 2.7, floor, wall, ceil, doors: [{ side: 'w', at: 2.0 }, { side: 's', at: 2.6, w: 0.8 }] });
    this.add(B.box(0.02, 2.7, 6, accent, -3.41, 0, 0));
    const entry = B.door(this, { x: -3.5, z: 2.0, axis: 'z', openDir: 1, color: 0x5a4a3a });
    this.interact(entry.panel, { label: 'Porta de entrada', onUse: () => this.say(this.inCrisis ? 'Sair não vai fazer isso parar.' : 'Eu acabei de chegar.', { kind: 'narr' }) });
    const bath = B.door(this, { x: 2.6, z: 3, axis: 'x', w: 0.8, openDir: -1, color: 0x8a7a6a });
    this.interact(bath.panel, { label: 'Banheiro', onUse: () => this.say('Depois.', { kind: 'narr' }) });

    // window with the city
    this.win = B.place(B.windowPane('city', 1.6, 1.2), 3.42, -0.4, -Math.PI / 2, 0.9); this.add(this.win);
    this.winLight = this.light(0x7090c0, 1.2, 5, 2.8, 1.6, -0.4);

    // furniture chosen by him
    this.sofa = B.place(B.sofa('#a0603a', 2.0), -0.1, 0.3, Math.PI / 2); this.add(this.sofa); this.solid(this.sofa);
    this.coffee = B.place(B.coffeeTable('#6a4a30'), 1.25, 0.3, Math.PI / 2); this.add(this.coffee); this.solid(this.coffee);
    this.rug = B.place(B.rug('#3a5a6a', 2.6, 2.0), 0.7, 0.3, 0); this.add(this.rug);
    this.lamp = B.place(B.floorLamp(0xffcf90), -0.6, -1.3, 0); this.add(this.lamp); this.solid(this.lamp);
    this.lampLight = this.light(0xffc480, 4.2, 8, -0.5, 1.6, -1.2);
    this.plant = B.place(B.plant(0xb06a40, 0x4a7a3a, 0.9), 3.0, 1.7, 0); this.add(this.plant); this.solid(this.plant);
    this.plant2 = B.place(B.plant(0x6a6a6a, 0x3a6a3a, 0.6), -3.05, -1.0, 0); this.add(this.plant2);
    this.counter = B.place(B.counter(2.6, '#c8c0a8'), -2.1, -2.65, 0); this.add(this.counter); this.solid(this.counter);
    this.kettle = B.place(B.kettle(), -2.6, -2.6, 0, 0.9); this.add(this.kettle);
    this.add(B.place(B.box(0.5, 0.06, 0.25, B.basic(0xffd8a0), 0, 0, 0), -2.1, -2.75, 0, 2.0));
    this.light(0xffd0a0, 2.0, 4.5, -2.1, 1.9, -2.5);
    this.shelf = B.place(B.shelf('#6a4a30', 1.4, 1.6, true, 21), -1.0, 2.78, Math.PI); this.add(this.shelf); this.solid(this.shelf);
    this.lowShelf = B.place(B.box(1.0, 0.7, 0.4, B.mat(0xffffff, T.wood('#5a3e2a', 8)), 0, 0, 0), 1.0, 2.75, 0); this.add(this.lowShelf); this.solid(this.lowShelf);
    this.record = B.place(B.recordPlayer(), 1.0, 2.75, 0, 0.7); this.add(this.record);
    this.table = B.place(B.table('#7a5a3e', 0.9, 0.7), 2.4, -2.0, 0); this.add(this.table); this.solid(this.table);
    this.add(B.place(B.chair('#7a5a3e'), 2.4, -1.35, Math.PI), B.place(B.chair('#7a5a3e'), 1.65, -2.0, Math.PI / 2));
    this.phone = B.place(B.cellphone(false), 2.3, -2.05, 0.4, 0.76); this.add(this.phone);
    this.phoneLight = this.light(0x8ab8e0, 0, 2.5, 2.3, 1.0, -2.05);
    this.poster = B.place(B.poster(1, 0.6, 0.8), -3.38, -0.2, Math.PI / 2, 1.9); this.add(this.poster);
    this.add(B.place(B.poster(2, 0.5, 0.7), 0.4, -2.91, 0, 2.0));
    this.clock = B.place(B.wallClock(), 1.6, -2.92, 0, 2.15); this.add(this.clock);
    this.guitar = B.place(B.guitar(), 3.2, 2.5, -0.4); this.guitar.rotation.z = 0.15; this.add(this.guitar);
    // string lights along the north wall
    for (let i = 0; i < 16; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.025, 4, 3), B.basic([0xffd890, 0xffb080, 0xfff0c0][i % 3]));
      b.position.set(-3.2 + i * 0.4, 2.45 - Math.sin(i * 0.8) * 0.06, -2.9); this.add(b);
    }
    this.mug = B.place(B.mug(0xc87a50), 1.2, 0.2, 0, 0.42); this.mug.visible = false; this.add(this.mug);

    this.pleasant = 0;
    this.observed = new Set();
    this.inCrisis = false;

    const obs = (key, text) => () => this.observe(key, text);
    const both = (normalLabel, normalFn, obsLabel, obsKey, obsText) => ({
      label: () => (this.inCrisis ? obsLabel : normalLabel),
      range: 2.2,
      effortless: true,
      onUse: () => (this.inCrisis ? obs(obsKey, obsText)() : normalFn()),
    });
    this.interact(this.plant, both('Regar a planta', () => this.water(), 'Observar a planta', 'plant', 'A planta. Verde. Tem uma folha nova, ainda enrolada.'));
    this.interact(this.record, both('Colocar um disco', () => this.playRecord(), 'Observar o disco', 'record', 'O disco girando. Trinta e três voltas por minuto.'));
    this.interact(this.kettle, both('Fazer um chá', () => this.makeTea(), 'Observar a chaleira', 'kettle', 'A chaleira. Metal frio. Um amassado do lado.'));
    this.interact(this.win, both('Olhar pela janela', () => this.say('Cada janela acesa é a vida de alguém.', { kind: 'narr' }), 'Observar a janela', 'window', 'As janelas acesas lá fora. Uma, duas, três… cada uma com sua vida.'));
    this.interact(this.shelf, both('Livros', () => this.say('Livros que eu escolhi. Alguns eu nem li ainda. Tudo bem.', { kind: 'narr' }), 'Observar os livros', 'books', 'As lombadas dos livros. Azul, vermelho, um verde desbotado.'));
    this.interact(this.lamp, both('Luminária', () => this.say('Luz amarela. Fui eu que escolhi.', { kind: 'narr' }), 'Observar a luz', 'lamp', 'A luz amarela da luminária. Quente.'));
    this.interact(this.poster, both('Pôster', () => this.say('Comprei numa feira. Foi um dia bom.', { kind: 'narr' }), 'Observar o pôster', 'poster', 'O pôster. As cores meio desbotadas. Um dia bom, numa feira.'));
    this.interact(this.clock, both('Relógio', () => this.say('Ninguém controla meu horário aqui.', { kind: 'narr' }), 'Observar o relógio', 'clock', 'O ponteiro dos segundos. Um de cada vez.'));
    this.interact(this.guitar, both('Violão', () => { this.audio.piano(196, 0.12, 20); this.audio.piano(246.9, 0.1, -15); this.say('Desafinado. Ainda assim, meu.', { kind: 'narr' }); }, 'Observar o violão', 'guitar', 'O violão. Três cordas desafinadas. Ainda toca.'));
    this.interact(this.mug, both('Caneca', () => this.say('Morno.', { kind: 'narr' }), 'Segurar a caneca', 'mug', 'A caneca ainda está morna nas mãos.'));
    this.sofaIt = this.interact(this.sofa, { label: 'Sentar no sofá', effortless: true, onUse: () => this.sit() });
    this.rugIt = this.interact(this.rug, { label: 'Apoiar os pés no chão', hold: 2.2, effortless: true, enabled: false, onUse: () => this.feet() });
    this.phoneIt = this.interact(this.phone, { label: 'Celular', onUse: () => this.usePhone() });

    this.onUpdate((dt, t) => this.tick2(dt, t));
    this.player.spawn(-2.8, 2.0, -Math.PI / 2 + Math.PI, 1.64);
    this.player.yaw = -Math.PI / 2 - 0.3;
  }

  async start() {
    this.loop('room', null, 0.05);
    this.thoughts.setIdle([
      { t: 'É estranho não ter que avisar ninguém.', kind: 'narr' }, { t: 'Ninguém vai mexer nas minhas coisas.', kind: 'narr' },
      { t: 'Será que eu mereço um lugar assim?', kind: 'cond' }, { t: 'Eu posso descansar. Aqui eu posso.', kind: 'self' },
    ], { delay: 16 });
    await this.wait(2.2);
    await this.say('Meu apartamento.', { kind: 'narr' });
    await this.say('Fui eu que escolhi essa cor.', { kind: 'narr' });
    this.objective('Fique à vontade.');
    this.wait(80).then(() => { if (!this.messaged) this.message(); });
  }

  tick2(dt, t) {
    // clock: steady before, unreliable during the crisis
    this.ct = (this.ct || 0) + dt * (this.inCrisis ? (0.4 + Math.abs(Math.sin(t * 0.7)) * 2.2) : 1);
    this.clock.setTime(18 * 60 + 52 + this.ct / 60);
    if (Math.floor(this.ct) !== this.lct) { this.lct = Math.floor(this.ct); this.audio.tick({ x: 1.6, y: 2.1, z: -2.9 }, 0.05); }
    if (this.recordOn) this.record.userData.disc.rotation.y += dt * 3.5 * (this.inCrisis ? Math.max(0.2, 1 - this.c) : 1);
    if (this.buzzing) {
      this.buzzT = (this.buzzT || 0) - dt;
      this.phoneLight.intensity = 0.6 + Math.sin(t * 6) * 0.4;
      if (this.buzzT <= 0) { this.buzzT = 4; this.audio.buzz({ x: 2.3, y: 0.8, z: -2.05 }, 2); this.sfx('[celular vibrando]', 1.6); this.anx.spike(0.08); }
    }
    if (!this.inCrisis) return;
    // crisis dynamics
    this.crisisT = (this.crisisT || 0) + dt;
    const still = this.player.idleTime > 3.5;
    const seated = !!this.player.seat;
    this.cMax = Math.max(0, this.cMax - dt * (still ? (seated ? 0.011 : 0.006) : 0.001));
    this.c += (this.cMax - this.c) * Math.min(1, dt * 0.45);
    this.anx.override = this.c;
    if (this.storm) this.storm.set('rate', 0.25 + this.c * 1.3);
    this.audio.warmDetune = -this.c * 500;
    this.audio.setMood({ warm: this.recordOn ? Math.max(0, 0.6 - this.c) : 0 }, 1);
    // breathing guide when seated and still
    if (seated && this.player.idleTime > 2) {
      this.bt = (this.bt || 0) + dt;
      const ph = this.bt % 9;
      this.ui.breath(true, ph < 4 ? 'in' : 'out');
      if (ph < this.lastPh) { this.cMax = Math.max(0, this.cMax - 0.04); nudge('autonomy', 0.3); }
      this.lastPh = ph;
    } else { this.ui.breath(false); this.bt = 0; this.lastPh = 0; }
    // recovery is never instant: even with every grounding step, the crisis lasts a while
    if (this.cMax < 0.12 && this.c < 0.16 && this.crisisT > 30 && !this.ending) this.endCrisis(false);
  }

  // ---------------------------------------------------- pleasant things
  async water() {
    this.audio.pour({ x: 3, y: 0.6, z: 1.7 }, 2);
    await this.wait(1);
    await this.say('Ela cresceu.', { kind: 'narr' });
    this.addPleasant();
  }

  async playRecord() {
    if (this.recordOn) { this.say('Eu gosto dessa.', { kind: 'narr' }); return; }
    this.recordOn = true;
    this.audio.tapeClunk({ x: 1, y: 0.8, z: 2.75 });
    this.crackle = this.loop('record', { x: 1, y: 0.8, z: 2.75 }, 0.012);
    this.audio.setMood({ warm: 0.8 }, 2);
    await this.wait(2);
    await this.say('Eu gosto dessa.', { kind: 'narr' });
    this.addPleasant();
  }

  async makeTea() {
    if (this.teaDone) { this.say('Já fiz.', { kind: 'narr' }); return; }
    this.teaDone = true;
    this.audio.pour({ x: -2.6, y: 1, z: -2.6 }, 3);
    this.sfx('[a água ferve]', 3);
    await this.wait(3.2);
    this.mug.visible = true;
    await this.say('Do jeito que eu gosto.', { kind: 'narr' });
    this.addPleasant();
  }

  addPleasant() {
    this.pleasant++;
    if (this.pleasant >= 2 && !this.messaged) this.wait(5).then(() => { if (!this.messaged) this.message(); });
  }

  sit() {
    if (this.player.seat) return;
    this.sofaIt.enabled = false;
    this.player.sit(0.15, 0.3, -Math.PI / 2, 1.08, () => { this.sofaIt.enabled = true; this.rugIt.enabled = false; this.ui.breath(false); });
    if (this.inCrisis) {
      this.rugIt.enabled = !this.feetDone;
      if (!this.satInCrisis) { this.satInCrisis = true; this.cMax -= 0.1; this.wait(3).then(() => { if (this.inCrisis && !this.feetDone) this.say('Os pés. No chão.', { kind: 'self', pos: 'low' }); }); }
    } else this.wait(2).then(() => { if (this.player.seat && !this.messaged) this.say('Silêncio. Do bom.', { kind: 'narr' }); });
  }

  async feet() {
    this.feetDone = true; this.rugIt.enabled = false;
    this.cMax -= 0.15; nudge('autonomy', 1);
    await this.say('O chão está aqui. Firme.', { kind: 'self' });
    await this.say('Eu estou aqui.', { kind: 'self' });
  }

  async observe(key, text) {
    if (this.observed.has(key)) { this.say(text, { kind: 'self', dur: 2 }); return; }
    this.observed.add(key);
    this.cMax = Math.max(0, this.cMax - 0.07);
    nudge('autonomy', 0.5);
    if (this.storm) { this.storm.set('active', false); }
    await this.say(text, { kind: 'self' });
    if (this.inCrisis && this.storm) { this.storm = this.thoughts.storm(CRISIS_LINES, { rate: 0.3, intensity: 2, max: 4, cut: 0.4 }); }
    if (this.observed.size === 2) this.say('Uma coisa de cada vez.', { kind: 'self', pos: 'low', delay: 1 });
  }

  // ---------------------------------------------------- the message
  message() {
    this.messaged = true;
    this.objective(null);
    this.thoughts.setIdle(null);
    this.buzzing = true; this.buzzT = 0;
    this.phone.userData.screen.material = B.basic(0x8ab8e0);
    this.say('Quem será?', { kind: 'narr', delay: 1.5 });
  }

  async usePhone() {
    if (!this.messaged) { this.say('Nenhuma mensagem.', { kind: 'narr' }); return; }
    if (this.inCrisis) { this.say('Agora não. Eu não consigo agora.', { kind: 'self' }); return; }
    if (this.afterCrisis) { this.finalChoice(); return; }
    if (this.crisisStarted) return; // the crisis is winding down; the phone waits
    this.crisisStarted = true;
    this.buzzing = false; this.phoneLight.intensity = 0.5;
    await this.doc({ type: 'phone', html: '<div class="hdr">Casa</div><div class="bubble">Precisamos conversar.<div class="meta">18:52</div></div>' });
    this.crisis();
  }

  crisis() {
    this.inCrisis = true;
    this.anxietySkippable = true;
    this.peak = Math.min(0.95, 0.62 + 0.38 * conditioning());
    this.cMax = this.peak; this.c = 0.05;
    this.audio.setMood({ drone: 0.5, dissonance: 1, piano: 0.22, tape: 0.7 }, 5);
    this.storm = this.thoughts.storm(CRISIS_LINES, { rate: 0.4, intensity: 3, max: 6, cut: 0.45 });
    this.sfx('[o som do apartamento fica distante]', 3);
    this.wait(9).then(() => { if (this.inCrisis && !this.satInCrisis) this.say('…talvez sentar.', { kind: 'self', pos: 'low' }); });
    this.wait(22).then(() => { if (this.inCrisis && this.observed.size === 0) this.say('Olhar alguma coisa. Qualquer coisa real.', { kind: 'self', pos: 'low' }); });
    this.wait(40).then(() => { if (this.inCrisis) this.say('Não precisa resolver nada agora.', { kind: 'self', pos: 'low' }); });
  }

  onSkipAnxiety() { if (this.inCrisis) { this.cMax = 0; this.c = 0; this.endCrisis(true); } else super.onSkipAnxiety(); }

  async endCrisis(skipped) {
    if (this.ending) return;
    this.ending = true;
    this.inCrisis = false; this.anxietySkippable = false;
    if (this.storm) this.storm.stop();
    this.thoughts.clear();
    this.anx.override = null; this.anx.setBase(0); this.anx.level = Math.min(this.anx.level, 0.15);
    this.ui.breath(false);
    this.audio.warmDetune = 0;
    this.audio.setMood({ drone: 0.08, dissonance: 0.55, piano: 0.08, tape: 0.35, warm: this.recordOn ? 0.5 : 0 }, 6);
    this.sfx('[os sons do apartamento voltam]', 3);
    await this.wait(skipped ? 1 : 2.5);
    await this.seq([['Ainda estou aqui.', { kind: 'self' }], ['Ainda é o meu apartamento.', { kind: 'self' }], ['Não passou de vez. Mas diminuiu.', { kind: 'narr' }]], 0.5);
    this.afterCrisis = true;
    this.phoneIt.label = 'O celular continua na mesa';
    this.phoneLight.intensity = 0.4;
  }

  async finalChoice() {
    this.phoneIt.enabled = false;
    const c = await this.choice('Precisamos conversar.', [{ t: 'Responder agora.' }, { t: 'Deixar para depois.' }, { t: 'Responder quando eu me sentir preparada.' }], { who: 'Casa' });
    if (c === 0) {
      nudge('approval', 2);
      const r = await this.choice('', [{ t: '“Oi. Pode falar.”' }, { t: '“Oi. Aconteceu alguma coisa?”' }]);
      const txt = ['Oi. Pode falar.', 'Oi. Aconteceu alguma coisa?'][r];
      await this.doc({ type: 'phone', html: `<div class="hdr">Casa</div><div class="bubble">Precisamos conversar.</div><div class="bubble me">${txt}<div class="meta">enviada ✓</div></div>` });
      await this.say('Enviei. Agora é esperar.', { kind: 'narr' });
      await this.say('E eu consigo esperar.', { kind: 'self' });
    } else if (c === 1) {
      nudge('autonomy', 3); nudge('guilt', 1);
      this.phone.rotation.z = Math.PI; this.phone.position.y += 0.02;
      this.audio.click({ x: 2.3, y: 0.8, z: -2.05 });
      await this.say('Eu posso responder amanhã.', { kind: 'self' });
      await this.say('Não é uma emergência só porque parece uma.', { kind: 'self' });
    } else {
      nudge('autonomy', 4);
      await this.doc({ type: 'phone', html: '<div class="hdr">Casa</div><div class="bubble">Precisamos conversar.</div><div class="bubble me">Oi. Vi sua mensagem. Hoje não consigo conversar. Amanhã eu te ligo.<div class="meta">enviada ✓</div></div>' });
      await this.say('Um limite pequeno.', { kind: 'self' });
      await this.say('Ainda assim, um limite.', { kind: 'self' });
    }
    await this.wait(1.5);
    await this.say('Não existe resposta certa. Existe a que eu consigo dar hoje.', { kind: 'narr', dur: 4 });
    await this.wait(1);
    this.finish();
  }
}
