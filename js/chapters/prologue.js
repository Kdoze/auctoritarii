// PRÓLOGO — Antes que cheguem
import * as THREE from '../three.js';
import { Level } from '../core/level.js';
import * as B from '../core/builders.js';
import { T } from '../core/textures.js';
import { S, nudge } from '../core/state.js';

export default class Prologue extends Level {
  build() {
    const g = this.game;
    this.env({ bg: 0x020203, fog: 0x030305, near: 3, far: 16, ambient: 0x6a7488, ambientI: 0.55 });
    g.thoughts.setDistinct(0);
    g.audio.setMood({ drone: 0.35, tape: 0.6, piano: 0.22, dissonance: 1, melody: 0, hope: 0 }, 4);

    const wall = B.mat(0xffffff, T.wallpaper('#5e6670', '#525a63', '#68707a'));
    const floor = B.mat(0xffffff, T.wood('#5a4434', 8));
    const ceil = B.mat(0xffffff, T.plaster('#7a7c80'));
    const tile = B.mat(0xffffff, T.tiles('#8e979a', '#7a8285', 4));
    const hallWall = B.mat(0xffffff, T.wallpaper('#4e4a40', '#433f36', '#565146'));

    // bedroom
    B.room(this, { x0: -2.5, z0: -2.2, x1: 2.5, z1: 2.2, h: 2.6, floor, wall, ceil, doors: [{ side: 'w', at: 1.3, w: 0.9 }, { side: 'e', at: 1.25, w: 0.8 }] });
    // en-suite bathroom
    B.room(this, { x0: 2.5, z0: 0.2, x1: 4.6, z1: 2.3, h: 2.6, floor: tile, wall: B.mat(0xffffff, T.tiles('#a4abab', '#98a0a0', 3)), ceil, doors: [{ side: 'w', at: 1.25, w: 0.8 }] });
    // dark hallway & living room glimpsed beyond the door
    B.room(this, { x0: -4.6, z0: -6, x1: -2.5, z1: 3, h: 2.6, floor: B.mat(0xffffff, T.carpet('#3e3434')), wall: hallWall, ceil, doors: [{ side: 'e', at: 1.3, w: 0.9 }, { side: 'n', at: -3.55, w: 1.4 }] });
    B.room(this, { x0: -7, z0: -10, x1: -1, z1: -6, h: 2.6, floor: B.mat(0xffffff, T.carpet('#3a3a44')), wall: hallWall, ceil, doors: [{ side: 's', at: -3.55, w: 1.4 }] });

    // living room TV with static at the end of the hallway
    this.tv = B.place(B.tv(true), -3.55, -9.4, 0);
    this.tv.children.forEach((c) => c.position.y += 0.45);
    this.add(this.tv, B.place(B.tvStand(), -3.55, -9.5, 0), B.place(B.armchair('#3a3030'), -4.9, -7.4, Math.PI * 0.8));
    this.tvLight = this.light(0x8aa0c0, 2.2, 6, -3.55, 0.9, -8.9);
    this.staticLoop = this.loop('static', { x: -3.55, y: 0.8, z: -9.3 }, 0.09, { send: 0.4 });

    // bedroom door (closed)
    this.door = B.door(this, { x: -2.5, z: 1.3, axis: 'z', w: 0.9, openDir: -1, hingeAtMin: false, color: 0x6a5440 });
    // bathroom doorway stays open
    B.door(this, { x: 2.5, z: 1.25, axis: 'z', w: 0.8, open: true, openDir: 1, color: 0x6a5440 });

    // ceiling light (cold, stays on)
    this.add(B.place(B.ceilingLight(0xdfe8ff), 0, 0, 0, 2.6));
    this.mainLight = this.light(0xc8d4ee, 3.2, 7.5, 0, 2.3, 0);
    this.hum = this.loop('hum', { x: 0, y: 2.5, z: 0 }, 0.012, { f: 100 });

    // ---- furniture
    this.bed = B.place(B.bed('#4a5868', { messy: true, pattern: 'check' }), 1.5, -1.1, 0);
    this.add(this.bed); this.solid(this.bed, 0.02);
    this.stand = B.place(B.nightstand(), 0.62, -1.9, 0); this.add(this.stand); this.solid(this.stand);
    this.add(B.place(B.digitalClock('18:47'), 0.5, -1.88, 0, 0.5));
    this.glass = B.place(B.glass(), 0.76, -1.85, 0, 0.5); this.add(this.glass);
    this.shelf = B.place(B.shelf('#5a4030', 0.9, 1.6, true, 4), -0.6, -2.0, 0); this.add(this.shelf); this.solid(this.shelf);
    this.wardrobe = B.place(B.wardrobe('#4e3826'), -2.15, -1.2, Math.PI / 2); this.add(this.wardrobe); this.solid(this.wardrobe);
    this.desk = B.place(B.desk('#5a4030'), -1.0, 1.82, Math.PI); this.add(this.desk); this.solid(this.desk);
    this.chair = B.place(B.chair(), -1.0, 1.28, 0); this.add(this.chair);
    this.chairCol = this.solid(this.chair);
    this.lamp = B.place(B.lampShade(0xe8c890), -0.6, 1.9, 0, 0.76); this.add(this.lamp);
    this.lampLight = this.light(0xffc880, 2.4, 4, -0.6, 1.25, 1.85);
    this.rug = B.place(B.rug('#5a3434', 1.8, 1.2), 0.1, 0.25, 0); this.add(this.rug);
    this.frame = B.place(B.frame(1), -1.55, -2.1, 0, 1.75); this.add(this.frame);
    this.add(B.place(B.poster(0), 2.41, 0, -Math.PI / 2, 1.5));
    this.add(B.place(B.poster(3, 0.4, 0.55), -1.6, 2.11, Math.PI, 1.55));
    this.clock = B.place(B.wallClock(), 0.15, 2.1, Math.PI, 1.95); this.add(this.clock);
    this.clock.setTime(18 * 60 + 47);

    // window (south wall) — open, curtains moving
    this.win = B.place(B.windowPane('night', 0.9, 1.1), 1.35, 2.13, Math.PI, 0.95); this.add(this.win);
    this.win.userData.glass.visible = false;
    this.curtains = [B.curtain('#5a4a5e'), B.curtain('#5a4a5e')];
    this.curtains[0].position.set(1.65, 2.2, 2.0); this.curtains[1].position.set(1.05, 2.2, 2.0);
    this.curtains.forEach((c) => this.add(c));
    this.wind = this.loop('wind', { x: 1.35, y: 1.5, z: 2.2 }, 0.12);
    this.coldLight = this.light(0x6080b0, 1.2, 3.5, 1.35, 1.6, 1.7);
    // headlights that will sweep the room later (exists from the start so nothing recompiles)
    this.carLight = this.light(0xfff2d8, 0, 6, -2, 1.7, 2.6);

    // bathroom
    this.sink = B.place(B.sink(), 4.3, 1.25, -Math.PI / 2); this.add(this.sink); this.solid(this.sink);
    this.add(B.place(B.mirrorPlane(0.5, 0.6), 4.52, 1.25, -Math.PI / 2, 1.75));
    this.add(B.place(B.toilet(), 3.4, 0.55, 0)); this.addCollider(3.18, 0.25, 3.62, 0.85);
    this.bathBulb = B.place(B.bulb(0xfff2d0), 3.5, 1.25, 0, 2.6); this.add(this.bathBulb);
    this.bathLight = this.light(0xfff0d0, 2.6, 4, 3.5, 2.1, 1.25);
    this.bathSwitch = B.box(0.07, 0.11, 0.02, B.mat(0xd8d4c8), 0, 0, 0);
    this.add(B.place(this.bathSwitch, 2.42, 0.55, 0, 1.2)); this.bathSwitch.rotation.y = -Math.PI / 2;

    // ---- clutter to put away
    this.items = [];
    const bookObj = B.place(B.book(0x2e4a7a), 0.35, 0.65, 0.4); this.add(bookObj);
    const shirtObj = B.place(B.shirt('#7a3a3a'), -1.25, -0.25, 0); this.add(shirtObj);
    const tapes = B.group(B.cassette(0xd0c090), B.cassette(0xb04040)); tapes.children[1].position.set(0.05, 0.017, 0.02); tapes.children[1].rotation.y = 0.5;
    B.place(tapes, 1.35, -0.55, 0.3, 0.5); this.add(tapes);
    const shoesObj = B.place(B.shoes(), -0.25, 0.95, 1.1); this.add(shoesObj);

    this.tasks = { put: 0, bed: false, glass: false, window: false, lights: 0 };
    this.phase = 'tasks';
    const putAway = (obj, label, fn, thought) => {
      this.interact(obj, {
        label, once: true, range: 2.3,
        onUse: () => { fn(); this.audio.click(obj.position); this.tasks.put++; this.updateObjective(); if (thought) this.say(thought, { kind: 'cond' }); this.checkDone(); },
      });
    };
    putAway(bookObj, 'Guardar o livro', () => {
      bookObj.rotation.set(0, 0, Math.PI / 2); B.place(bookObj, -0.86, -2.0, 0, 0.62); bookObj.rotation.z = Math.PI / 2; this.homeBook = bookObj;
    });
    putAway(shirtObj, 'Guardar a camiseta', () => { shirtObj.visible = false; this.audio.creak({ x: -2.1, y: 1, z: -1.2 }, 0.4); }, 'Dobrada. Do jeito certo.');
    putAway(tapes, 'Guardar as fitas', () => { tapes.visible = false; this.drawerBump(); });
    putAway(shoesObj, 'Alinhar os tênis perto da porta', () => { B.place(shoesObj, -2.05, 0.55, Math.PI / 2); this.shoes = shoesObj; });
    this.shoes = shoesObj;

    this.bedIt = this.interact(this.bed, {
      label: () => (this.tasks.bed ? 'Sentar na cama' : 'Arrumar a cama'), hold: 1.1,
      onUse: () => {
        if (this.tasks.bed) { this.sitDown(); return; }
        const { blanket, pillow } = this.bed.userData;
        blanket.rotation.set(0, 0, 0); blanket.position.x = 0; pillow.rotation.set(0, 0, 0); pillow.position.x = 0;
        this.audio.burst({ pos: { x: 1.5, y: 0.5, z: -1 }, f: 1200, dur: 0.4, vol: 0.12, a: 0.1 });
        this.tasks.bed = true; this.bedIt.hold = 0; this.updateObjective(); this.checkDone();
      },
    });

    this.glassHeld = false;
    this.glassIt = this.interact(this.glass, {
      label: 'Pegar o copo sujo', once: true,
      onUse: () => { this.glass.visible = false; this.glassHeld = true; this.audio.click(this.glass.position); this.updateObjective(); },
    });
    this.sinkIt = this.interact(this.sink, {
      label: () => (this.glassHeld ? 'Lavar o copo' : 'Pia'),
      onUse: async () => {
        if (!this.glassHeld) { this.say('Está limpa. Eu acho.', { kind: 'cond' }); return; }
        this.glassHeld = false; this.sinkIt.enabled = false;
        this.audio.pour({ x: 4.3, y: 1, z: 1.25 }, 2.6);
        this.sfx('[água correndo]', 2.6);
        await this.wait(2.7);
        B.place(this.glass, 4.15, 1.55, 0, 0.84); this.glass.rotation.x = Math.PI; this.glass.position.y = 0.95; this.glass.visible = true;
        this.tasks.glass = true; this.updateObjective(); this.checkDone();
      },
    });

    this.winIt = this.interact(this.win, {
      label: 'Fechar a janela', once: true, range: 2.6,
      // the whole window, curtains included, is the target (the open glass itself is invisible)
      hitbox: [1.5, 1.5, 0.4], hitboxOffset: [0, 0, -0.12],
      onUse: () => {
        this.win.userData.glass.visible = true; this.windowClosed = true;
        this.wind.stop(1); this.coldLight.intensity = 0.4;
        this.audio.slam({ x: 1.35, y: 1.4, z: 2.1 });
        this.tasks.window = true; this.updateObjective(); this.checkDone();
      },
    });

    this.lampIt = this.interact(this.lamp, { label: 'Apagar a luminária', onUse: () => this.setLamp(false) });
    this.bathIt = this.interact(this.bathSwitch, { label: 'Apagar a luz do banheiro', range: 2.4, onUse: () => this.setBath(false) });
    this.lampOn = true; this.bathOn = true;

    this.doorIt = this.interact(this.door.panel, {
      label: 'Sair do quarto', range: 2.2,
      onUse: () => this.tryLeave(),
    });

    // nothing changes the time
    this.onUpdate((dt, t) => {
      this.clock.userData.sec.rotation.z = -((t % 60) / 60) * Math.PI * 2;
      if (Math.floor(t) !== this.lastTick) { this.lastTick = Math.floor(t); this.audio.tick({ x: 0.15, y: 1.95, z: 2.1 }, 0.05); }
      if (this.tv.userData.tex && (Math.floor(t * 20) % 2 === 0)) this.tv.userData.tex.tick(0.9);
      this.tvLight.intensity = 1.8 + Math.random() * 0.9;
      if (!this.windowClosed) {
        for (const [i, c] of this.curtains.entries()) {
          const pos = c.geometry.attributes.position, base = c.userData.base;
          for (let v = 0; v < pos.count; v++) {
            const y = base[v * 3 + 1];
            pos.setZ(v, base[v * 3 + 2] - Math.max(0, -y) * 0.18 * (0.6 + 0.4 * Math.sin(t * 1.7 + i + base[v * 3] * 3)));
          }
          pos.needsUpdate = true;
        }
      }
      // door opens TV audio
      this.staticLoop.set(this.door.isOpen ? 0.22 : 0.06, 0.4);
      if (this.player.seat && this.mainLight) this.mainLight.intensity = 3.2;
    });

    this.player.spawn(0.6, -0.3, Math.PI / 2, 1.62);
    this.updateObjective();
  }

  async start() {
    const p = this.player;
    p.sit(0.95, -0.55, Math.PI / 2, 1.05, null, true);
    this.thoughts.setIdle([
      { t: 'Será que eu posso descansar um pouco?' },
      { t: 'Talvez seja melhor não fazer nada.' },
      { t: 'E se alguém ficar decepcionado comigo?' },
      { t: 'Por que eu nunca consigo fazer nada direito?' },
      { t: 'Não quero causar problemas.' },
    ], { delay: 14 });
    await this.wait(2.2);
    await this.say('…', { kind: 'narr', dur: 1.6 });
    await this.say('Que horas são?', { kind: 'narr' });
    await this.look({ x: 0.5, y: 0.55, z: -1.88 }, 1.6);
    await this.wait(0.6);
    await this.say('18h47.', { kind: 'narr' });
    await this.look({ x: -2.5, y: 1.2, z: 1.3 }, 1.6);
    this.sfx('[estática de televisão em outro cômodo]', 3.5);
    await this.say('Ainda não chegaram.', { kind: 'cond' });
    p.seat.locked = false;
    this.objective({ title: 'Deixe tudo em ordem antes que cheguem.', items: this.objectiveItems() });
  }

  objectiveItems() {
    const t = this.tasks;
    return [
      { t: `Guardar as coisas (${t.put}/4)`, done: t.put >= 4 },
      { t: 'Arrumar a cama', done: t.bed },
      { t: this.glassHeld ? 'Lavar o copo (na pia do banheiro)' : 'Lavar o copo', done: t.glass },
      { t: 'Fechar a janela', done: t.window },
      { t: `Apagar as luzes que não estão sendo usadas (${t.lights}/2)`, done: t.lights >= 2 },
    ];
  }

  updateObjective() {
    if (this.phase === 'tasks' && this.time > 1) this.objective({ title: 'Deixe tudo em ordem antes que cheguem.', items: this.objectiveItems() });
  }

  drawerBump() {
    const d = this.stand.userData.drawer;
    d.position.z = 0.32; setTimeout(() => { d.position.z = 0.2; this.audio.click({ x: 0.62, y: 0.4, z: -1.7 }); }, 350);
  }

  setLamp(on) {
    this.lampOn = on;
    this.lampLight.intensity = on ? 2.4 : 0;
    const s = this.lamp.userData.shade; s.material = on ? B.basic(0xe8c890) : B.mat(0x8a7a5a);
    this.audio.click({ x: -0.6, y: 1.1, z: 1.9 });
    if (!on) this.lightOff('lamp');
  }

  setBath(on) {
    this.bathOn = on;
    this.bathLight.intensity = on ? 2.6 : 0;
    this.bathBulb.userData.shade.material = on ? B.basic(0xfff2d0) : B.mat(0x777770);
    this.audio.click({ x: 2.42, y: 1.2, z: 0.55 });
    if (!on) this.lightOff('bath');
  }

  lightOff(which) {
    if (this.phase === 'tasks') {
      this.offed = this.offed || new Set();
      this.offed.add(which);
      this.tasks.lights = this.offed.size;
      if (which === 'lamp') this.lampIt.enabled = false; else this.bathIt.enabled = false;
      this.updateObjective(); this.checkDone();
    } else if (this.fixing && this.fixing.kind === which) this.fixed();
  }

  checkDone() {
    const t = this.tasks;
    if (this.phase !== 'tasks' || !(t.put >= 4 && t.bed && t.glass && t.window && t.lights >= 2)) return;
    this.phase = 'done';
    this.afterTasks();
  }

  async afterTasks() {
    this.objective(null);
    await this.wait(1);
    await this.seq([['Pronto.', { kind: 'narr' }], ['Eu acho.', { kind: 'narr' }], ['Será que esqueci alguma coisa?', { kind: 'cond' }], ['Melhor conferir novamente.', { kind: 'cond' }]], 0.2);
    this.phase = 'check';
    this.fixCount = 0;
    this.objective('Confira novamente.');
    this.thoughts.setIdle([
      { t: 'Melhor conferir de novo.' }, { t: 'Eles vão notar.' }, { t: 'Eu deveria ter feito isso antes.' },
      { t: 'Se estiver tudo certo, ninguém fica bravo.' }, { t: 'Talvez eu esteja exagerando.' },
      { t: 'Será que eu posso parar?', kind: 'self', w: () => 0.3 + S.autonomy / 30 },
    ], { delay: 12 });
    this.spawnFlaw();
  }

  // ---------------------------------------------------- endless small imperfections
  flawList() {
    const books = this.shelf.userData.books;
    const book = books[(this.fixCount * 5 + 3) % books.length];
    return [
      { kind: 'book', obj: this.shelf, label: 'Ajeitar o livro', apply: () => { book.position.z += 0.09; book.rotation.y = 0.2; }, undo: () => { book.position.z -= 0.09; book.rotation.y = 0; } },
      { kind: 'pillow', obj: this.bed, label: 'Ajeitar o travesseiro', apply: () => { this.bed.userData.pillow.rotation.y = 0.45; }, undo: () => { this.bed.userData.pillow.rotation.y = 0; } },
      { kind: 'drawer', obj: this.stand, label: 'Fechar a gaveta', apply: () => { this.stand.userData.drawer.position.z = 0.33; }, undo: () => { this.stand.userData.drawer.position.z = 0.2; } },
      { kind: 'frame', obj: this.frame, label: 'Endireitar o quadro', apply: () => { this.frame.rotation.z = 0.13; }, undo: () => { this.frame.rotation.z = 0; } },
      { kind: 'bath', obj: this.bathSwitch, label: 'Apagar a luz do banheiro', apply: () => { this.setBathSilent(true); }, undo: null, thought: 'Eu apaguei essa luz. Não apaguei?' },
      { kind: 'chair', obj: this.chair, label: 'Empurrar a cadeira', apply: () => { this.chair.position.z = 0.95; this.chair.rotation.y = 0.5; this.chairCol.enabled = false; }, undo: () => { this.chair.position.z = 1.28; this.chair.rotation.y = 0; this.chairCol.enabled = true; } },
      { kind: 'rug', obj: this.rug, label: 'Alinhar o tapete', apply: () => { this.rug.rotation.y = 0.18; }, undo: () => { this.rug.rotation.y = 0; } },
      { kind: 'shoes', obj: this.shoes, label: 'Alinhar os tênis', apply: () => { this.shoes.rotation.y = Math.PI / 2 + 0.6; }, undo: () => { this.shoes.rotation.y = Math.PI / 2; } },
      { kind: 'stain', obj: this.rug, label: 'Limpar a mancha', hold: 1.2, apply: () => { this.stain = B.place(B.box(0.18, 0.004, 0.12, B.mat(0x2a221c, null, { decal: true }), 0, 0, 0), 0.5, 0.0, 0.2, 0.022); this.add(this.stain); }, undo: () => { this.stain.visible = false; } },
      { kind: 'lamp', obj: this.lamp, label: 'Apagar a luminária', apply: () => { this.setLampSilent(true); }, undo: null, thought: 'Ela estava apagada…' },
    ];
  }

  setBathSilent(on) { this.bathOn = on; this.bathLight.intensity = on ? 2.6 : 0; this.bathBulb.userData.shade.material = on ? B.basic(0xfff2d0) : B.mat(0x777770); }
  setLampSilent(on) { this.lampOn = on; this.lampLight.intensity = on ? 2.4 : 0; this.lamp.userData.shade.material = on ? B.basic(0xe8c890) : B.mat(0x8a7a5a); }

  spawnFlaw() {
    if (this.phase !== 'check') return;
    const list = this.flawList();
    const f = list[(this.fixCount * 3 + 1) % list.length];
    this.fixing = null;
    this.whenUnseen(f.obj, 1.2, () => {
      if (this.phase !== 'check') return;
      f.apply();
      this.fixing = f;
      if (f.kind === 'lamp') { this.lampIt.enabled = true; this.lampIt.label = f.label; this.lampIt.onUse = () => { this.setLamp(false); }; return; }
      if (f.kind === 'bath') { this.bathIt.enabled = true; this.bathIt.label = f.label; this.bathIt.onUse = () => { this.setBath(false); }; return; }
      const obj = f.kind === 'pillow' ? this.bed.userData.pillow : f.kind === 'stain' ? this.stain : f.obj;
      this.flawIt = this.interact(obj, { label: f.label, hold: f.hold || 0.5, once: true, onUse: () => { if (f.undo) f.undo(); this.audio.click(obj.getWorldPosition(new THREE.Vector3())); this.fixed(); } });
    });
  }

  async fixed() {
    const f = this.fixing;
    if (!f) return;
    if (f.kind === 'lamp') this.lampIt.enabled = false;
    if (f.kind === 'bath') this.bathIt.enabled = false;
    this.fixing = null;
    this.fixCount++;
    nudge('approval', 1.5); nudge('guilt', 1);
    const lines = ['Pronto. De novo.', 'Ainda não está certo.', 'Eles vão perceber.', 'Se estiver perfeito, não vai ter briga.', 'Mais uma coisa. Só mais uma.', 'Como eu não vi isso antes?', 'Eu sempre esqueço alguma coisa.', 'Por que eu não consigo parar?'];
    if (f.thought) await this.say(f.thought, { kind: 'cond', intensity: 2 });
    else this.say(lines[(this.fixCount - 1) % lines.length], { kind: 'cond', intensity: Math.min(3, 1 + Math.floor(this.fixCount / 3)), pos: this.fixCount > 3 ? 'random' : 'center' });
    this.anx.spike(Math.min(0.35, 0.06 * this.fixCount));
    if (this.fixCount === 3) this.say('…e se já estiver bom assim?', { kind: 'self', pos: 'low', delay: 3 });
    if (this.fixCount === 6) this.say('Ninguém chegou. Ninguém está olhando.', { kind: 'self', pos: 'low', delay: 3 });
    if (this.fixCount === 8) this.say('Eu… posso parar.', { kind: 'self', pos: 'low', delay: 3 });
    if (this.fixCount >= 4) this.objective('Confira novamente. E de novo.');
    if (this.fixCount === 4 && !this.carDone) { this.carArrives(); return; }
    await this.wait(1.5 + Math.random() * 2);
    this.spawnFlaw();
  }

  // A car slows down outside. For a moment, it is them.
  async carArrives() {
    this.carDone = true;
    const car = this.loop('car', { x: 1.35, y: 1, z: 6 }, 0.0001);
    car.set(0.16, 1.5);
    this.sfx('[um carro diminui a velocidade lá fora]', 3.5);
    let t = 0;
    this.onUpdate((dt) => {
      if (t < 0) return;
      t += dt;
      const k = Math.min(1, t / 9);
      this.carLight.position.x = -2 + k * 6;
      this.carLight.intensity = Math.sin(k * Math.PI) * 2.4;
      if (k >= 1) { t = -1; this.carLight.intensity = 0; }
    });
    await this.wait(1.2);
    this.attack({
      peak: 0.82, rise: 2.2, hold: 5.5, fall: 7, rate: 1.2, max: 6, caption: '[o coração dispara]',
      lines: ['Chegaram.', 'Ainda não está pronto.', 'Eles vão ver.', 'O copo. A cama. A luz.', 'Rápido.', 'Não dá tempo.', 'Eles vão perceber tudo.', 'Eu sabia.'],
    });
    await this.wait(7.5);
    car.set(0.0001, 2.5);
    this.sfx('[o carro segue em frente]', 3);
    this.calmStorm();
    await this.say('Não eram eles.', { kind: 'narr' });
    await this.wait(2);
    await this.say('…passou.', { kind: 'self', pos: 'low' });
    car.stop(1);
    await this.wait(1.5);
    this.spawnFlaw();
  }

  async sitDown() {
    if (this.player.seat) return;
    this.bedIt.enabled = false;
    this.player.sit(1.0, -0.2, Math.PI / 2, 1.05, () => { this.bedIt.enabled = true; });
    if (this.satOnce) return;
    this.satOnce = true;
    nudge('autonomy', 2);
    await this.wait(3.5);
    if (!this.player.seat) return;
    await this.say('Só um minuto.', { kind: 'narr' });
    await this.wait(1.5);
    if (!this.player.seat) return;
    await this.say('…Está bom o suficiente.', { kind: 'self' });
  }

  async tryLeave() {
    if (this.phase === 'tasks') {
      this.audio.creak({ x: -2.5, y: 1, z: 1.3 }, 0.3);
      this.say(['Ainda não. Não terminei.', 'Primeiro, tudo em ordem.', 'Se eles chegarem e estiver assim…'][(this.leaveTries = (this.leaveTries || 0) + 1) % 3], { kind: 'cond' });
      return;
    }
    if (this.phase === 'leaving') return;
    this.phase = 'leaving';
    this.doorIt.enabled = false;
    this.thoughts.setIdle(null);
    this.objective(null);
    if (this.fixCount <= 2) nudge('autonomy', 6); else nudge('autonomy', 3);
    this.door.open();
    if (this.fixing) this.say('Ainda tem coisa fora do lugar.', { kind: 'cond', pos: 'random' });
    this.trigger(-4.6, -6, -2.75, 3, async () => {
      this.player.canMove = false;
      this.thoughts.clear();
      await this.wait(1.2);
      await this.look({ x: -3.55, y: 1, z: -9 }, 2.5);
      await this.say('Quando foi que descansar começou a parecer errado?', { kind: 'narr', intensity: 2, dur: 5 });
      await this.wait(1);
      this.finish();
    });
  }
}
