// CAPÍTULO V — O espelho
import * as THREE from '../three.js';
import { Level } from '../core/level.js';
import * as B from '../core/builders.js';
import { textTexture, toTexture } from '../core/textures.js';
import { nudge } from '../core/state.js';
import { buildHouse, emptyFrame } from './house.js';

const WORDS = [
  ['Filha', 'Filha. Como se fosse um cargo.'],
  ['Obediente', 'Obediente. Eu era elogiada quando desaparecia.'],
  ['Ingrata', 'Ingrata. Toda vez que eu queria alguma coisa.'],
  ['Responsável', 'Responsável. Pelo humor de todo mundo.'],
  ['Decepção', 'Decepção. Eu acreditei nessa por muito tempo.'],
  ['Orgulho', 'Orgulho. Essa eu quis tanto…', '…mas ela também não era minha.'],
  ['Problemática', 'Problemática. Porque eu tinha problemas.'],
  ['Exemplo', 'Exemplo. Para os outros. Nunca para mim.', 'Até o elogio era uma jaula.'],
  ['Egoísta', 'Egoísta. Sempre que eu dizia não.'],
];

function mirrorTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 88;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 40, 4, 32, 44, 60);
  g.addColorStop(0, '#3a4046'); g.addColorStop(1, '#14171a');
  x.fillStyle = g; x.fillRect(0, 0, 64, 88);
  for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(200,210,220,${Math.random() * 0.06})`; x.fillRect(Math.random() * 64, Math.random() * 88, 1 + Math.random() * 6, 1); }
  return toTexture(c, { repeat: false });
}

export default class Chapter5 extends Level {
  build() {
    this.env({ bg: 0x040506, fog: 0x0c0d10, near: 4, far: 17, ambient: 0x8a96a6, ambientI: 0.78 });
    this.thoughts.setDistinct(0.8);
    this.audio.setMood({ drone: 0.28, tape: 0.55, piano: 0.14, dissonance: 0.85, melody: 0.35, hope: 0 }, 4);
    const H = this.H = buildHouse(this, {
      variant: 'child', scale: 0.9, lockParents: true, frontLocked: true, northMirror: true, // a little smaller than remembered
      lightsOn: { hall: true, child: true, kitchen: false, living: false, bath: false },
    });
    H.lights.hall.intensity = 1.6;
    H.lights.child.intensity = 0; // stays visible: turning it back on must not recompile shaders
    H.frames.forEach((f) => emptyFrame(f));
    H.doors.child.setOpen(false); H.doors.child.locked = true; H.doors.child.lockedLabel = 'Meu antigo quarto';
    H.doors.child.onLocked = () => this.say(this.cleared ? '…' : 'Ainda não.', { kind: 'narr' });
    H.doors.bath.setOpen(false); H.doors.kitchen.setOpen(false);
    H.doors.parents.lockedLabel = 'Quarto deles'; H.doors.parents.onLocked = () => this.say('Continua fechado.', { kind: 'narr' });
    H.doors.front.lockedLabel = 'Porta da frente'; H.doors.front.onLocked = () => this.say('Eu vim até aqui por um motivo.', { kind: 'narr' });

    // the mirror: no face, only words
    H.mirror.userData.glass.material = B.basic(0xffffff, mirrorTexture());
    this.mirrorLight = this.light(0xb0c0d0, 1.4, 4, 0, 2.1, -6.8);
    const pos = [[-0.3, 1.98], [0.2, 2.05], [-0.05, 1.75], [0.28, 1.55], [-0.3, 1.45], [0.05, 1.22], [-0.25, 1.0], [0.3, 0.98], [0.0, 0.78]];
    this.words = WORDS.map(([w, ...lines], i) => {
      const tex = textTexture([w], { w: 160, h: 48, bg: null, fg: i % 3 === 1 ? '#c8a0a0' : '#d8d2c8', size: 34, alpha: true, rot: (Math.random() - 0.5) * 0.25 });
      const m = B.plane(0.48, 0.145, B.basic(0xffffff, tex, { transparent: true, depthWrite: false }), pos[i][0], pos[i][1], -7.855, 0);
      m.renderOrder = 2;
      this.add(m);
      const hard = w === 'Orgulho' || w === 'Exemplo';
      const it = this.interact(m, { label: `Apagar “${w}”`, hold: hard ? 2.6 : 1.3, range: 2.6, once: true, onUse: () => this.wipe(word) });
      const word = { w, lines, m, it, hard };
      return word;
    });
    this.wiped = 0;

    this.onUpdate((dt) => {
      for (const wd of this.words) {
        if (wd.fading) { wd.m.material.opacity = Math.max(0, wd.m.material.opacity - dt * 0.7); if (wd.m.material.opacity <= 0) { wd.m.visible = false; wd.fading = false; } }
      }
      // the word you are wiping smears while you hold
      const g = this.game;
      for (const wd of this.words) if (wd.m.visible && !wd.fading) wd.m.position.x += (g.holdTarget === wd.it ? Math.sin(this.time * 30) * 0.0006 : 0);
      if (g.holdTarget && g.holdT > 0 && Math.floor(this.time * 4) !== this.lw) { this.lw = Math.floor(this.time * 4); this.audio.wipe({ x: 0, y: 1.5, z: -7.8 }); }
    });

    this.player.spawn(0, 3.2, 0, 1.68);
    this.player.speed = 1.6;
  }

  async start() {
    this.thoughts.setIdle([{ t: 'Eu não precisava ter voltado.', kind: 'cond' }, { t: 'Os quadros estão vazios.', kind: 'narr' }, { t: 'Tudo tão pequeno.', kind: 'narr' }], { delay: 16 });
    await this.wait(2.2);
    await this.say('Voltei.', { kind: 'narr' });
    await this.say('Tudo parece menor.', { kind: 'narr' });
    await this.say('Ou eu que cresci demais pra caber aqui.', { kind: 'narr' });
    this.trigger(-1, -5, 1, -3.5, () => this.seq([['O espelho do corredor.', { kind: 'narr' }], ['Eu evitava olhar pra ele.', { kind: 'narr' }]]));
    this.trigger(-1, -8, 1, -6.4, () => this.atMirror());
  }

  async atMirror() {
    this.thoughts.setIdle(null);
    this.player.canMove = false;
    await this.look({ x: 0, y: 1.6, z: -7.9 }, 1.5);
    await this.say('Eu não consigo ver o meu rosto.', { kind: 'narr' });
    // the words are louder than the face
    await this.attack({
      peak: 0.72, rise: 2, hold: 5, fall: 6, rate: 1.1, max: 5, caption: '[o coração dispara]',
      lines: ['Filha.', 'Ingrata.', 'Decepção.', 'Egoísta.', 'Problemática.', 'Exemplo.', 'Obediente.', 'Responsável.'],
    });
    await this.say('Só palavras.', { kind: 'narr' });
    this.player.canMove = true;
    this.objective('Apague as palavras.');
  }

  async wipe(word) {
    word.fading = true;
    word.m.material.opacity = 0.9;
    this.audio.wipe({ x: 0, y: 1.5, z: -7.8 });
    this.wiped++;
    nudge('autonomy', 1);
    if (word.hard) this.say('Essa você não precisa apagar…', { kind: 'cond', pos: 'random', intensity: 2 });
    for (const l of word.lines) await this.say(l, { kind: 'narr' });
    if (this.wiped === this.words.length) this.empty();
  }

  async empty() {
    if (this.cleared) return; // two wipes can finish their lines at the same time
    this.objective(null);
    this.cleared = true;
    this.player.canMove = false;
    this.mirrorLight.intensity = 0.8;
    await this.wait(2.5);
    await this.say('Se eu não sou aquilo que esperavam que eu fosse…', { kind: 'narr', dur: 3.5 });
    await this.say('Quem sou eu?', { kind: 'self', dur: 3.5 });
    // no answer
    this.audio.setMood({ drone: 0.15, melody: 0, piano: 0.06 }, 3);
    await this.wait(6);
    this.player.canMove = true;
    const d = this.H.doors.child;
    d.locked = false; d.open(); this.H.lights.child.intensity = 1.5;
    this.sfx('[uma porta se abre devagar]', 3);
    this.wait(7).then(() => { if (!this.leaving) this.say('Continuar andando. Mesmo sem saber.', { kind: 'self', pos: 'low' }); });
    this.trigger(-2.2, -6.3, -1.1, -4.7, async () => {
      this.leaving = true;
      this.player.canMove = false;
      await this.wait(0.6);
      this.finish();
    });
  }
}
