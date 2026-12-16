// CAPÍTULO I — A casa das regras
// Every station puts two rules against each other. Whatever the child chooses, one rule breaks.
import * as THREE from '../three.js';
import { Level } from '../core/level.js';
import * as B from '../core/builders.js';
import { drawFamily } from '../core/textures.js';
import { S, nudge } from '../core/state.js';
import { buildHouse, emptyFrame, ruleNote } from './house.js';

const RULES = [
  'Não responda.',
  'Não esconda o que está sentindo.',
  'Não chore por qualquer coisa.',
  'Não seja tão distante.',
  'Aprenda a tomar suas próprias decisões.',
  'Nunca decida nada sem perguntar antes.',
  'Seja você mesma.',
  'Não nos decepcione.',
];

export default class Chapter1 extends Level {
  build() {
    this.env({ bg: 0x020203, fog: 0x050507, near: 4, far: 18, ambient: 0x7a82a0, ambientI: 0.88 });
    this.thoughts.setDistinct(0);
    this.audio.setMood({ drone: 0.3, tape: 0.5, piano: 0.16, dissonance: 1, melody: 0.7, hope: 0 }, 4);
    this.softFloor = true;
    this.player.stepVol = 0.05;
    const H = this.H = buildHouse(this, { variant: 'child', lockParents: true, frontLocked: true });
    H.doors.parents.lockedLabel = 'Quarto deles';
    H.doors.parents.onLocked = () => this.knock();
    H.doors.front.lockedLabel = 'Porta da frente';
    H.doors.front.onLocked = () => this.say('Criança não sai sozinha.', { kind: 'cond' });

    this.broken = new Set();
    this.done = 0;

    // ---- rules on the fridge
    const fridgeNote = B.plane(0.26, 0.34, B.mat(0xe9e2c8, null, { side: THREE.DoubleSide }), 5.24, 1.3, -5.7, -Math.PI / 2);
    fridgeNote.userData.wallMount = true;
    this.add(fridgeNote);
    this.interact(fridgeNote, { label: 'Ler as regras da casa', onUse: () => this.readRules() });
    this.interact(H.fridge, { label: 'Ler as regras da casa', onUse: () => this.readRules() });

    // ---- Station A: living room — broken toy
    ruleNote(this, 'Não chore por qualquer coisa.', 6.9, 1.45, 1.5, -Math.PI / 2);
    ruleNote(this, 'Não esconda o que está sentindo.', 3.0, 1.2, -0.92, 0);
    this.horse = B.place(B.toy(0xb07a40), 4.3, 2.6, 0.6); this.add(this.horse);
    this.horse.children[3].rotation.z = 1.2; this.horse.children[3].position.y = 0.01;
    this.interact(this.horse, { label: 'O cavalinho quebrado', once: true, onUse: () => this.stationA() });

    // ---- Station B: kitchen — broken plate
    ruleNote(this, 'Não responda.', 3.3, 0.775, -3.65, 0, { flat: true, tilt: 0.3 });
    ruleNote(this, 'Não seja tão distante.', 1.08, 1.5, -2.85, Math.PI / 2);
    const plate = B.group(B.cyl(0.11, 0.09, 0.015, B.mat(0xe8e4dc), 0, 0, 0, 9), B.cyl(0.06, 0.05, 0.015, B.mat(0xe8e4dc), 0.2, 0, 0.1, 5));
    plate.children[1].rotation.z = 0.4;
    this.plate = B.place(plate, 4.2, -5.0, 0); this.add(this.plate);
    this.interact(this.plate, { label: 'O prato quebrado', once: true, onUse: () => this.stationB() });

    // ---- Station C: hallway — permission slip by the parents' door
    ruleNote(this, 'Aprenda a tomar suas próprias decisões.', 0.92, 1.55, 2.5, -Math.PI / 2);
    ruleNote(this, 'Nunca decida nada sem perguntar antes.', -0.92, 1.55, 2.6, Math.PI / 2);
    this.slip = B.place(B.paper('lines', 3, 0.18, 0.24), 0.72, 2.9, 0.1, 0.79); this.add(this.slip);
    this.interact(this.slip, { label: 'O bilhete da escola', once: true, onUse: () => this.stationC() });

    // ---- Station D: child's desk — drawing paper
    ruleNote(this, 'Seja você mesma.', -4.93, 1.35, -3.9, Math.PI / 2);
    ruleNote(this, 'Não nos decepcione.', -4.93, 1.35, -4.9, Math.PI / 2, { tilt: -0.1 });
    this.blank = B.place(B.paper('lines', 9, 0.22, 0.3), -4.55, -4.2, 0.2, 0.775); this.add(this.blank);
    const crayons = B.group(...[0xc03030, 0x3050c0, 0x30a040, 0xd0b020].map((c, i) => { const m = B.box(0.08, 0.012, 0.012, B.mat(c), 0, 0, i * 0.02); m.rotation.y = 0.2 * i; return m; }));
    this.add(B.place(crayons, -4.5, -4.6, 0, 0.775));
    this.interact(this.blank, { label: 'Papel e giz de cera', once: true, onUse: () => this.stationD() });

    // the drawing that appears at the end
    this.drawing = B.place(B.plane(0.3, 0.22, B.mat(0xffffff, null, { side: THREE.DoubleSide })), -4.3, -6.6, 0, 0.6);
    this.drawing.rotation.x = -Math.PI / 2;
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 96;
    const big = document.createElement('canvas'); big.width = 500; big.height = 375; drawFamily(big);
    cv.getContext('2d').drawImage(big, 0, 0, 128, 96);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace;
    this.drawing.material = B.mat(0xffffff, tex, { side: THREE.DoubleSide, unique: true });
    this.drawing.visible = false;
    this.add(this.drawing);

    // ticking kitchen clock, stopped at the same evening
    this.onUpdate((dt, t) => {
      this.H.kClock.setTime(19 * 60 + 12 + (this.clockJump || 0) + (t / 60) * 0.3);
      if (Math.floor(t) !== this.lt) { this.lt = Math.floor(t); this.audio.tick({ x: 5.9, y: 2, z: -3.2 }, 0.04); }
      if (this.tvOn && Math.floor(t * 20) % 2 === 0) this.H.tv.userData.tex.tick(0.9);
    });

    this.player.spawn(-3.0, -5.6, -Math.PI / 2, 1.02);
    this.player.speed = 1.55;
    this.player.pitchLimit = 1.25;
  }

  async start() {
    this.thoughts.setIdle([
      { t: 'Será que eu posso?' }, { t: 'Eu deveria ter perguntado antes.' }, { t: 'Não quero causar problemas.' },
      { t: 'Se eu for boazinha, ninguém briga.' }, { t: 'Por que eu me sinto culpada se não fiz nada de errado?' },
    ], { delay: 15 });
    await this.wait(2.5);
    await this.say('Eu tenho que lembrar das regras.', { kind: 'narr' });
    await this.say('Tem regras pela casa toda.', { kind: 'narr' });
    this.objective({ title: 'Siga as regras da casa.', items: [{ t: 'As regras estão na geladeira' }] });
  }

  // ---------------------------------------------------------------- rules sheet
  readRules() {
    const html = '<div class="doc-title">REGRAS DA CASA</div>' + RULES.map((r) => (this.broken.has(r) ? `<div><span class="strike">${r}</span><span class="x">✗</span></div>` : `<div>${r}</div>`)).join('');
    this.doc({ type: 'note', html }).then(() => {
      if (!this.readOnce) {
        this.readOnce = true;
        this.objective({ title: 'Siga as regras da casa.', items: [{ t: 'Não quebre nenhuma regra' }] });
        this.say('Algumas são fáceis.', { kind: 'narr' }).then(() => this.say('Outras eu não entendo direito.', { kind: 'narr' }));
      } else if (this.broken.size >= 2 && !this.saidNoWay) {
        this.saidNoWay = true;
        this.say('Eu fiz o que mandaram.', { kind: 'narr' }).then(() => this.say('Então por que tem tanta coisa riscada?', { kind: 'cond' }));
      }
    });
  }

  // ---------------------------------------------------------------- consequences
  voicePos() {
    const p = this.player.pos;
    const spots = [{ x: -3, y: 1.4, z: 2 }, { x: 3.5, y: 1.4, z: -4 }, { x: 4.5, y: 1.4, z: 2 }, { x: -2.5, y: 1.4, z: -1.5 }];
    spots.sort((a, b) => Math.hypot(b.x - p.x, b.z - p.z) - Math.hypot(a.x - p.x, a.z - p.z));
    return spots[0];
  }

  async voiceLine(text, kind = 'low') {
    const pos = this.voicePos();
    await this.voice(text, { pos, kind, far: 0.75, vol: 0.55, who: 'voz em outro cômodo' });
  }

  breakRule(rule) {
    this.broken.add(rule);
    this.anx.spike(0.3);
    const n = this.broken.size;
    // the house reacts somewhere you are not looking
    const frame = this.H.frames.find((f) => !f.userData.gone);
    if (frame) this.whenUnseen(frame, 1, () => { frame.userData.gone = true; emptyFrame(frame); });
    if (n === 1) this.whenUnseen(this.H.doors.bath.panel, 0.5, () => { this.H.doors.bath.close(true); this.sfx('[uma porta bate]'); });
    if (n === 2) this.later(4, () => { this.audio.distantSteps({ x: 0, y: 0.2, z: -6.5 }, 5); this.sfx('[passos no corredor]'); });
    if (n === 3) this.later(3, () => { this.tvOn = true; this.H.tv.userData.screen.material = B.basic(0xffffff, this.H.tv.userData.tex); this.loop('static', { x: 6.5, y: 0.8, z: 1.5 }, 0.08); this.sfx('[a televisão liga sozinha]'); });
    if (n === 4) this.later(2, () => { this.audio.sigh(this.voicePos(), 0.6); this.sfx('[alguém suspira em outro cômodo]'); });
  }

  later(sec, fn) { this.wait(sec).then(fn); }

  async stationDone() {
    this.done++;
    this.player.canMove = true;
    if (this.done === 2) {
      await this.wait(2);
      await this.say('Eu tentei fazer tudo certo.', { kind: 'narr' });
    }
    if (this.done === 4) this.ending();
  }

  // A — the broken horse
  async stationA() {
    this.player.canMove = false;
    await this.doc({ type: 'paper', title: 'O CAVALINHO DE MADEIRA', html: '<p>A perna quebrou. Foi sem querer.</p><p>O peito aperta. Os olhos ardem.</p>' });
    const c = await this.choice('', [{ t: 'Chorar.' }, { t: 'Engolir o choro.' }]);
    if (c === 0) {
      this.sfx('[você chora baixinho]', 3);
      nudge('autonomy', 2); nudge('guilt', 2);
      await this.wait(2.5);
      this.audio.sigh(this.voicePos(), 0.55); this.sfx('[um suspiro em outro cômodo]');
      await this.wait(1.5);
      await this.voiceLine('De novo isso? Engole esse choro.', 'low');
      this.breakRule('Não chore por qualquer coisa.');
      await this.say('Por que eu me sinto culpada se não fiz nada de errado?', { kind: 'cond' });
    } else {
      nudge('approval', 2); nudge('guilt', 1);
      await this.say('Tá tudo bem. Tá tudo bem.', { kind: 'cond' });
      await this.wait(1.5);
      await this.voiceLine('Por que essa cara? O que você está escondendo?', 'mid');
      this.breakRule('Não esconda o que está sentindo.');
      await this.say('Eu não estava escondendo. Eu estava obedecendo.', { kind: 'narr' });
    }
    this.stationDone();
  }

  // B — the broken plate
  async stationB() {
    this.player.canMove = false;
    await this.voiceLine('Quem quebrou esse prato?', 'mid');
    const c = await this.choice('Quem quebrou esse prato?', [{ t: '“Já estava assim quando eu cheguei…”' }, { t: 'Ficar quieta.' }], { who: 'voz em outro cômodo' });
    if (c === 0) {
      nudge('autonomy', 2); nudge('guilt', 2);
      await this.voiceLine('Não me responda!', 'low');
      this.breakRule('Não responda.');
      this.H.doors.kitchen.close(true);
      await this.say('Eu só estava explicando.', { kind: 'narr' });
    } else {
      nudge('approval', 2);
      await this.wait(1.2);
      await this.voiceLine('Vai ficar aí calada? Parece uma estranha nesta casa.', 'mid');
      this.breakRule('Não seja tão distante.');
      await this.say('Se eu falo, é resposta. Se eu calo, é distância.', { kind: 'narr' });
    }
    this.stationDone();
  }

  // C — the school permission slip
  async stationC() {
    this.player.canMove = false;
    await this.doc({ type: 'paper', title: 'AUTORIZAÇÃO — PASSEIO AO MUSEU', html: '<p>A aluna poderá participar do passeio?</p><p>( &nbsp; ) Sim &nbsp;&nbsp; ( &nbsp; ) Não</p><p>Entregar amanhã cedo.</p><p class="small">Assinatura do responsável: ____________</p>' });
    const opts = [{ t: 'Marcar “sim” sozinha.' }, { t: 'Esperar para perguntar.' }];
    if (!this.knocked) opts.push({ t: 'Bater na porta do quarto deles.' });
    let c = await this.choice('', opts);
    if (c === 2) {
      await this.knock();
      c = await this.choice('Ninguém responde.', [{ t: 'Marcar “sim” sozinha.' }, { t: 'Esperar.' }]);
    }
    if (c === 0) {
      nudge('autonomy', 3); nudge('guilt', 2);
      this.audio.burst({ pos: { x: 0.7, y: 0.8, z: 2.9 }, f: 3000, dur: 0.3, vol: 0.08 });
      await this.wait(1);
      await this.voiceLine('Quem deixou você decidir isso?', 'low');
      this.breakRule('Nunca decida nada sem perguntar antes.');
    } else {
      nudge('approval', 3);
      this.sfx('[o relógio da cozinha avança]', 3);
      this.clockJump = 95;
      await this.say('Eu espero.', { kind: 'narr' });
      await this.wait(2.5);
      await this.voiceLine('Você não sabe decidir nada sozinha?', 'mid');
      this.breakRule('Aprenda a tomar suas próprias decisões.');
    }
    this.stationDone();
  }

  async knock() {
    this.knocked = true;
    for (let i = 0; i < 3; i++) this.audio.osc({ pos: { x: -1, y: 1.3, z: 1.8 }, f: 140, f2: 80, dur: 0.12, vol: 0.5, at: i * 0.35, send: 0.4 });
    this.sfx('[você bate na porta]');
    await this.wait(2.5);
    this.sfx('[silêncio]', 2.5);
    await this.wait(1.5);
    await this.say('Não pode entrar aí.', { kind: 'cond' });
  }

  // D — the drawing
  async stationD() {
    this.player.canMove = false;
    const c = await this.choice('O que desenhar?', [{ t: 'O que eu quiser: um dinossauro roxo voando sobre a cidade.' }, { t: 'O que eles gostariam: a família, todos sorrindo.' }]);
    if (c === 0) {
      nudge('autonomy', 3); nudge('guilt', 1);
      this.audio.burst({ pos: { x: -4.5, y: 0.8, z: -4.3 }, f: 2500, dur: 1.2, vol: 0.05, a: 0.2 });
      await this.wait(1.6);
      await this.voiceLine('Que coisa esquisita. Por que você não faz uma coisa normal?', 'mid');
      this.breakRule('Não nos decepcione.');
      await this.say('Eu gostei dele.', { kind: 'narr' });
      await this.say('Eu acho.', { kind: 'cond' });
    } else {
      nudge('approval', 3);
      this.audio.burst({ pos: { x: -4.5, y: 0.8, z: -4.3 }, f: 2500, dur: 1.2, vol: 0.05, a: 0.2 });
      await this.wait(1.6);
      await this.voiceLine('Viu? Quando quer, faz direito.', 'low');
      this.breakRule('Seja você mesma.');
      await this.say('Não era esse o desenho que eu queria.', { kind: 'narr' });
    }
    this.stationDone();
  }

  // ---------------------------------------------------------------- ending
  async ending() {
    this.thoughts.setIdle(null);
    this.objective(null);
    await this.wait(2);
    await this.say('Não tem um jeito certo.', { kind: 'narr', intensity: 2 });
    await this.say('Qualquer coisa que eu faça quebra alguma regra.', { kind: 'cond', intensity: 2 });
    // every rule at once, all of them true, none of them possible
    await this.attack({
      peak: 0.78, rise: 2, hold: 6, fall: 6, rate: 1.25, max: 6, caption: '[o coração bate rápido]',
      lines: ['Não responda.', 'Fale alguma coisa!', 'Não chore.', 'Não esconda o que sente.', 'Decida sozinha.', 'Quem deixou você decidir?', 'Seja você mesma.', 'Não nos decepcione.', 'Fique quieta.', 'Por que essa cara?'],
    });
    this.H.lights.hall.intensity = 1.2;
    this.whenUnseen(this.drawing, 0.5, () => {
      this.drawing.visible = true;
      this.interact(this.drawing, { label: 'Um desenho', once: true, onUse: () => this.readDrawing() });
    });
    await this.wait(3);
    this.say('Tem alguma coisa no meu quarto.', { kind: 'narr', pos: 'low' });
  }

  async readDrawing() {
    const big = document.createElement('canvas'); big.width = 500; big.height = 375; drawFamily(big);
    await this.doc({
      type: 'drawing', canvas: big,
      actions: [{
        t: 'Virar', fn: ({ card, close, button }) => {
          big.remove();
          const back = document.createElement('div'); back.className = 'back';
          back.textContent = 'Quando eu crescer, vou ser tão boa que ninguém mais vai ficar bravo comigo.';
          card.insertBefore(back, card.firstChild);
          button.textContent = 'Fechar';
          button.onclick = (e) => { e.stopPropagation(); close(); };
        },
      }],
    });
    // silence
    this.thoughts.clear();
    this.player.canMove = false;
    for (const it of this.interactables) it.enabled = false;
    this.audio.setMood({ drone: 0, tape: 0.15, piano: 0, melody: 0 }, 2);
    this.loops.forEach((l) => l.set(0.0001, 1));
    for (const l of Object.values(this.H.lights)) l.intensity *= 0.6;
    this.ambient.intensity *= 0.7;
    await this.wait(9);
    this.finish();
  }
}
