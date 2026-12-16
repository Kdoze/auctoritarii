// CAPÍTULO II — A permissão
import * as THREE from '../three.js';
import { Level } from '../core/level.js';
import * as B from '../core/builders.js';
import { S, nudge } from '../core/state.js';
import { buildHouse } from './house.js';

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

    // outside the front door: bright, grey, unknown
    const outside = B.box(6, 4, 0.1, B.basic(0xd8dce0, null, { fog: false }), 0, -0.5, 9);
    this.add(outside, B.box(6, 0.05, 6, B.mat(0x6a6c70), 0, -0.04, 7));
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
    await this.say('Sempre esteve.', { kind: 'narr' });
    this.trigger(-1, 4.4, 1, 9, async () => {
      this.player.canMove = false;
      await this.seq([['É estranho.', { kind: 'narr' }], ['Eu posso fazer isso.', { kind: 'self' }], ['Então por que parece que estou fazendo algo errado?', { kind: 'cond', intensity: 2 }]], 0.3);
      this.finish();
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
