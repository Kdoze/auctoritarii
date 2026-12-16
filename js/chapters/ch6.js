// CAPÍTULO VI — O quarto que nunca mudou
import * as THREE from '../three.js';
import { Level } from '../core/level.js';
import * as B from '../core/builders.js';
import { drawFamily, toTexture } from '../core/textures.js';
import { nudge } from '../core/state.js';
import { buildHouse } from './house.js';

const TAPES = [
  { label: 'fita 1 — 7 anos', text: 'Quando eu crescer, ninguém vai poder mandar em mim.' },
  { label: 'fita 2 — 9 anos', text: 'Quando eu crescer, vou conseguir fazer minhas próprias escolhas.' },
  { label: 'fita 3 — 12 anos', text: 'Quando eu crescer, não vou mais ter medo.' },
  { label: 'fita 4 — 15 anos', text: 'Quando eu crescer, talvez eles finalmente tenham orgulho de mim.' },
  { label: 'fita 5 — sem etiqueta', text: null },
];

export default class Chapter6 extends Level {
  build() {
    this.env({ bg: 0x030304, fog: 0x08080a, near: 4, far: 14, ambient: 0x8a8098, ambientI: 0.75 });
    this.thoughts.setDistinct(0.9);
    this.audio.setMood({ drone: 0.22, tape: 0.8, piano: 0.12, dissonance: 0.9, melody: 0.25, hope: 0 }, 4);
    const H = this.H = buildHouse(this, {
      variant: 'child', lockParents: true, frontLocked: true,
      lightsOn: { hall: false, child: true, kitchen: false, living: false, bath: false },
    });
    H.doors.child.setOpen(false); H.doors.child.locked = true; H.doors.child.lockedLabel = 'Porta';
    H.doors.child.onLocked = () => this.say(this.recorded ? 'Agora sim.' : 'Ainda não.', { kind: 'narr' });
    H.lights.child.intensity = 2.0;

    // the drawing from childhood, pinned to the wall
    const big = document.createElement('canvas'); big.width = 500; big.height = 375; drawFamily(big);
    const small = document.createElement('canvas'); small.width = 128; small.height = 96; small.getContext('2d').drawImage(big, 0, 0, 128, 96);
    const dr = B.plane(0.4, 0.3, B.mat(0xffffff, toTexture(small, { repeat: false }), { unique: true }), -4.92, 1.65, -6.0, Math.PI / 2);
    this.add(dr);
    this.interact(dr, { label: 'O desenho', onUse: () => this.say('Ainda está aqui. Do mesmo jeito.', { kind: 'narr' }) });

    // recorder and tapes on the bed
    this.rec = B.place(B.cassettePlayer(), -4.25, -6.75, -0.3, 0.55); this.add(this.rec);
    this.tapes = TAPES.map((t, i) => {
      const c = B.place(B.cassette(i === 4 ? 0xf0f0f0 : [0xd0c090, 0xb04040, 0x4a7ab0, 0x7aa060][i]), -4.55 + (i % 3) * 0.12, -7.25 + Math.floor(i / 3) * 0.1, 0.2 * i, 0.55);
      this.add(c);
      return c;
    });
    this.step = 0;
    this.recIt = this.interact(this.rec, {
      label: () => (this.step < 4 ? `Ouvir a ${['primeira', 'segunda', 'terceira', 'quarta'][this.step]} fita` : this.step === 4 ? 'Ouvir a última fita' : 'Gravar'),
      hold: 0, range: 2.4,
      onUse: () => this.useRecorder(),
    });
    this.interact(this.tapes[0], { label: 'Fitas', onUse: () => this.say('Etiquetas com a minha letra de criança.', { kind: 'narr' }) });

    this.player.spawn(-1.7, -5.5, Math.PI / 2, 1.72);
  }

  async start() {
    this.hiss = this.loop('hiss', { x: -4.25, y: 0.6, z: -6.75 }, 0.004);
    await this.wait(2.2);
    await this.say('Meu quarto.', { kind: 'narr' });
    await this.say('Nada mudou.', { kind: 'narr' });
    await this.say('Nem eu, talvez.', { kind: 'cond' });
    this.wait(3).then(() => this.say('O gravador está em cima da cama.', { kind: 'narr', pos: 'low' }));
  }

  async useRecorder() {
    if (this.busy) return;
    this.busy = true; this.recIt.enabled = false;
    const pos = { x: -4.25, y: 0.7, z: -6.75 };
    if (this.step < 5) {
      const t = TAPES[this.step];
      this.tapes[this.step].visible = false;
      this.audio.tapeClunk(pos);
      this.ui.sub(`[${t.label}]`, { kind: 'sfx', dur: 3 });
      this.hiss.set(0.03, 0.3);
      await this.wait(1.6);
      if (t.text) {
        const dur = this.audio.speak(t.text, { pos, kind: 'child', far: 0.5, vol: 0.4, rate: 1.1 });
        this.ui.sub(`“${t.text}”`, { kind: 'tape', who: 'fita', dur: dur + 2.5 });
        await this.wait(dur + 2.2);
      } else {
        this.sfx('[apenas chiado]', 6);
        await this.wait(6);
        await this.say('Está vazia.', { kind: 'narr' });
      }
      this.audio.tapeClunk(pos);
      this.hiss.set(0.004, 0.5);
      if (this.step === 2) await this.say('…', { kind: 'narr', dur: 1.5 });
      if (this.step === 3) {
        await this.say('Eu ainda espero por isso.', { kind: 'cond' });
        // a quieter one: not panic, the old weight in the chest
        await this.attack({
          peak: 0.55, rise: 3, hold: 4, fall: 7, rate: 0.7, max: 4, intensity: 2, caption: '[um aperto no peito]',
          lines: ['Nunca foi suficiente.', 'Talvez se eu tivesse…', 'Mais uma nota. Mais um sorriso.', 'Eu tentei.', 'Ainda não.'],
        });
      }
      this.step++;
      if (this.step === 5) await this.say('A última fita está em branco.', { kind: 'narr' });
      await this.wait(0.8);
      this.busy = false; this.recIt.enabled = true;
      if (this.step === 5) this.recIt.hold = 1.4;
      return;
    }
    // recording
    this.recorded = true;
    this.audio.tapeClunk(pos);
    this.rec.userData.rec.material = B.basic(0xff2020);
    this.hiss.set(0.035, 0.3);
    this.sfx('[gravando]', 3);
    this.thoughts.setIdle(null);
    nudge('autonomy', 5);
    await this.wait(2.5);
    let d = this.audio.speak('Eu cresci.', { kind: 'self', vol: 0.35, far: 0.2 });
    await this.say('Eu cresci.', { kind: 'self', dur: 2.5 });
    await this.wait(6.5);
    const line = 'Mas acho que passei tanto tempo tentando ser alguém que merecesse amor que nunca descobri quem eu queria ser.';
    d = this.audio.speak(line, { kind: 'self', vol: 0.32, far: 0.2, rate: 0.85 });
    // the soundtrack slowly lets go of part of its dissonance
    this.audio.setMood({ dissonance: 0.15, drone: 0.08, piano: 0.24, melody: 0, hope: 0.22, tape: 0.35 }, 25);
    await this.say(line, { kind: 'self', dur: 6, cps: 13 });
    await this.wait(6);
    this.audio.tapeClunk(pos);
    this.rec.userData.rec.material = B.basic(0x400808);
    this.hiss.set(0.003, 1);
    this.H.lights.child.intensity = 2.4;
    await this.wait(5);
    this.finish();
  }
}
