// CAPÍTULO VII — A porta aberta
// The old thoughts do not disappear. They stop choosing the direction.
import * as THREE from '../three.js';
import { Level } from '../core/level.js';
import * as B from '../core/builders.js';
import { T } from '../core/textures.js';
import { S, nudge, conditioning } from '../core/state.js';

const STEPS = [
  [-19.5, 'cond', 'E se você se arrepender?'],
  [-17.0, 'self', 'E se eu estiver certa sobre o que sinto?'],
  [-14.8, 'cond', 'E se eles precisarem de você?'],
  [-12.6, 'self', 'E se eu puder amar alguém sem obedecer a tudo?'],
  [-10.4, 'cond', 'E se você estiver sendo egoísta?'],
  [-8.2, 'self', 'E se decepcionar alguém não significar que fiz algo errado?'],
  [-6.0, 'cond', 'E se ninguém mais gostar de você?'],
  [-3.8, 'self', 'E se eu puder mudar de ideia?'],
  [-1.6, 'cond', 'E se eles estiverem certos?'],
  [0.8, 'self', 'E se a minha vida também me pertencer?'],
];

export default class Chapter7 extends Level {
  build() {
    this.env({ bg: 0x050608, fog: 0x0a0b0e, near: 4, far: 26, ambient: 0x8a8c98, ambientI: 0.7 });
    this.thoughts.setDistinct(1);
    this.audio.setMood({ drone: 0.25, tape: 0.45, piano: 0.12, dissonance: 0.45, melody: 0, hope: 0.08 }, 4);

    const wall = B.mat(0xffffff, T.wallpaper('#6a5f4c', '#5b513f', '#776b56'));
    const floor = B.mat(0xffffff, T.wood('#5e4632', 8));
    const ceil = B.mat(0xffffff, T.plaster('#7c7a74'));
    // closed doors along the corridor sit in real openings in the walls (not inside them)
    const sideDoors = [...Array(6)].map((_, i) => ({ side: i % 2 ? 'e' : 'w', at: -21 + i * 4 }));
    B.room(this, { x0: -1, z0: -24, x1: 1, z1: 4, floor, wall, ceil, doors: [{ side: 's', at: 0, w: 1.0 }, ...sideDoors] });
    for (const d of sideDoors) this.add(B.box(0.04, 2.1, 1.0, B.mat(0x0c0b0a), d.side === 'e' ? 1.04 : -1.04, 0, d.at)); // dark behind each door
    this.add(B.place(B.rug('#5a2e2e', 0.9, 26), 0, -10, 0));
    // closed doors along the corridor, empty frames
    for (let i = 0; i < 6; i++) {
      const z = -21 + i * 4;
      const side = i % 2 ? 1 : -1;
      const d = B.door(this, { x: side * 0.96, z, axis: 'z', color: 0x4e3a2a, frame: true });
      this.interact(d.panel, { label: 'Porta', onUse: () => this.say('Não é por aqui.', { kind: 'narr' }) });
      const f = B.place(B.frame(i + 2, 0.32, 0.24), -side * 0.92, z + 1.2, side > 0 ? Math.PI / 2 : -Math.PI / 2, 1.65);
      if (i % 3 === 1) f.userData.photo.material = B.mat(0x3a3530);
      this.add(f);
    }
    for (let i = 0; i < 5; i++) { this.add(B.place(B.bulb(0xffe0b0), 0, -21 + i * 5.5, 0, 2.6)); }
    this.light(0xffd0a0, 1.6, 9, 0, 2.1, -19);
    this.light(0xffd0a0, 1.2, 9, 0, 2.1, -10);

    // the open front door and the light beyond
    this.front = B.door(this, { x: 0, z: 4, axis: 'x', w: 1.0, color: 0x3e2c20, openDir: -1 });
    this.front.setOpen(true);
    this.add(B.box(8, 6, 0.1, B.basic(0xeef0f4, null, { fog: false }), 0, -1, 12));
    this.add(B.box(8, 0.05, 8, B.mat(0xb8bcc4), 0, -0.04, 8));
    this.addCollider(-4, 12, 4, 12.2); this.addCollider(-4.1, 4, -0.6, 12); this.addCollider(0.6, 4, 4.1, 12);
    this.doorLight = this.light(0xf4f0e8, 2, 12, 0, 1.6, 3.2);
    this.wind = this.loop('wind', { x: 0, y: 1.5, z: 5 }, 0.05);

    this.next = 0;
    this.onUpdate((dt) => this.progress(dt));
    this.player.spawn(0, -22.6, Math.PI, 1.72);
    this.player.speed = 1.5;
  }

  async start() {
    await this.wait(2);
    await this.say('A porta está aberta.', { kind: 'narr' });
    this.idle = 0;
  }

  progress(dt) {
    const z = this.player.pos.z;
    const prog = Math.min(1, Math.max(0, (z + 22) / 26));
    this.doorLight.intensity = 1.5 + prog * 5;
    this.audio.setMood({ hope: 0.08 + prog * 0.35, drone: 0.25 - prog * 0.15 }, 2);
    // conditioned voices whisper when you stand still near the end
    this.idle = this.player.idleTime;
    if (this.next < STEPS.length && z > STEPS[this.next][0]) {
      const [, kind, text] = STEPS[this.next++];
      if (kind === 'cond' && this.next === 5 && !this.attacked) {
        // halfway: the corridor stretches, the door recedes
        this.attacked = true;
        this.attack({
          peak: 0.6 + conditioning() * 0.3, rise: 1.6, hold: 4.5, fall: 6, rate: 1.1, max: 5, caption: '[o corredor parece não ter fim]',
          lines: ['Volta.', 'Ainda dá tempo de voltar.', 'Lá fora é pior.', 'Quem você pensa que é?', 'Você vai se arrepender.'],
        });
      }
      if (kind === 'cond') {
        const strength = 1 + Math.round(conditioning() * 2);
        this.say(text, { kind: 'cond', pos: 'random', persist: true, intensity: Math.min(3, strength) });
        this.anx.spike(0.18 + conditioning() * 0.2);
        this.audio.whisper(2);
      } else {
        this.thoughts.fadeToEdges();
        this.say(text, { kind: 'self', pos: 'center', dur: 4.2, hesitate: Math.max(0.01, 0.06 - S.autonomy / 1500) });
        nudge('autonomy', 1.5);
      }
    }
    if (z > 4.3 && !this.crossed) this.cross();
  }

  async cross() {
    this.crossed = true;
    this.player.canMove = false;
    this.thoughts.fadeToEdges();
    await this.say('Eles continuam aqui.', { kind: 'narr', pos: 'low', dur: 3 });
    await this.say('Só não decidem mais por mim.', { kind: 'self', pos: 'low', dur: 3.5 });
    await this.ui.fade(1, 3, true);
    this.thoughts.clear();
    this.finish();
  }
}
