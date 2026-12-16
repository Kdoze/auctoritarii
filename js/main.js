// A CASA QUE MORA EM MIM — bootstrap, main loop and chapter flow.
import * as THREE from './three.js';
import { loadSettings, onSettings } from './core/settings.js';
import { S, saveProgress, loadProgress, resetProgress } from './core/state.js';
import { Renderer } from './core/renderer.js';
import { AudioEngine } from './core/audio.js';
import { Input } from './core/input.js';
import { Player } from './core/player.js';
import { Thoughts } from './core/thoughts.js';
import { UI } from './core/ui.js';
import { Anxiety } from './core/anxiety.js';

export const CHAPTERS = [
  { label: 'Prólogo', title: 'Antes que cheguem', load: () => import('./chapters/prologue.js') },
  { label: 'Capítulo I', title: 'A casa das regras', load: () => import('./chapters/ch1.js') },
  { label: 'Capítulo II', title: 'A permissão', load: () => import('./chapters/ch2.js') },
  { label: 'Capítulo III', title: 'O tribunal invisível', load: () => import('./chapters/ch3.js') },
  { label: 'Capítulo IV', title: 'O peso de um telefone', load: () => import('./chapters/ch4.js') },
  { label: 'Capítulo V', title: 'O espelho', load: () => import('./chapters/ch5.js') },
  { label: 'Capítulo VI', title: 'O quarto que nunca mudou', load: () => import('./chapters/ch6.js') },
  { label: 'Capítulo VII', title: 'A porta aberta', load: () => import('./chapters/ch7.js') },
  { label: 'Epílogo', title: 'Aprender a existir', load: () => import('./chapters/epilogue.js') },
];

const _center = new THREE.Vector2(0, 0);

class Game {
  constructor() {
    loadSettings();
    if (document.fonts && document.fonts.load) { document.fonts.load('20px Caveat'); document.fonts.load('20px VT323'); }
    this.canvas = document.getElementById('view');
    this.scene = new THREE.Scene();
    this.audio = new AudioEngine();
    this.player = new Player(this);
    try {
      this.renderer = new Renderer(this.canvas);
    } catch (e) {
      document.getElementById('menus').innerHTML = '<div class="menu"><div class="panel"><h2>WEBGL INDISPONÍVEL</h2><p>Este navegador não conseguiu iniciar os gráficos 3D. Tente um navegador atualizado (Chrome, Firefox, Safari ou Edge) ou ative a aceleração por hardware.</p></div></div>';
      throw e;
    }
    this.renderer.onResize = (a) => this.player.setAspect(a);
    this.renderer.resize();
    this.input = new Input(this, this.canvas);
    this.thoughts = new Thoughts(this);
    this.ui = new UI(this); window.__ui = this.ui;
    this.anxiety = new Anxiety(this);
    this.state = 'menu';
    this.modalCount = 0;
    this.level = null; this.chapter = -1;
    this.time = 0; this.holdExtra = 0; this.holdT = 0; this.holdTarget = null; this.target = null;
    this.raycaster = new THREE.Raycaster(); this.raycaster.far = 3;
    this.snapshot = null;
    onSettings(() => this.audio.applySettings());
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'playing' && !this.modal) this.pause(); });
    this.last = performance.now();
    requestAnimationFrame((t) => this.frame(t));
    this.boot();
  }

  get modal() { return this.modalCount > 0; }
  pushModal() { this.modalCount++; document.body.classList.add('modal'); this.input.releaseLock(); this.input.resetTransient(); this.ui.prompt(null); }
  popModal() {
    this.modalCount = Math.max(0, this.modalCount - 1); this.modalClosedAt = performance.now();
    if (!this.modal) document.body.classList.remove('modal');
    if (!this.modal && this.state === 'playing') this.relock();
  }
  relock() { if (!this.input.touch && !this.input.noLock && !this.input.locked) this.input.requestLock(); }

  boot() {
    this.renderer.fade = 0.55;
    this.ui.fade(0, 0.01);
    this.ui.vhs(false);
    this.ui.showWarning(() => {
      this.audio.init();
      this.menuHiss = this.audio.loop('hiss', null, 0.025);
      const params = new URLSearchParams(location.search);
      const cap = params.get('cap');
      if (cap !== null && CHAPTERS[+cap]) { loadProgress(); this.relock(); this.startChapter(+cap); return; }
      this.showMain();
    });
  }

  showMain() {
    this.state = 'menu';
    document.body.classList.remove('playing');
    this.ui.vhs(false); this.ui.setObjective(null); this.ui.prompt(null);
    this.renderer.fade = 0.55; this.renderer.clarity = 0;
    this.scene.background = new THREE.Color(0x000000);
    const cur = loadProgress();
    this.ui.showMain({
      canContinue: cur !== null && cur !== undefined && cur > 0,
      canChapters: S.reached > 0,
      onNew: () => { this.relock(); resetProgress(true); this.startChapter(0); },
      onContinue: () => { this.relock(); this.startChapter(cur); },
      onChapters: () => this.ui.showChapters(CHAPTERS, S.reached, (i) => { this.relock(); this.startChapter(i); }, () => this.showMain()),
    });
  }

  unloadLevel() {
    if (this.level) { this.level.dispose(); this.level = null; }
    this.thoughts.clear(true); this.thoughts.setIdle(null);
    this.anxiety.reset();
    this.ui.setObjective(null); this.ui.prompt(null); this.ui.breath(false); this.ui.closeOverlays();
    this.audio.setMood({ drone: 0, tape: 0, piano: 0, melody: 0, hope: 0, warm: 0 }, 1); this.audio.warmDetune = 0;
    this.renderer.tint.set(1, 1, 1); this.renderer.bright = 1; this.renderer.clarity = 0;
    this.player.fovOffset = 0; this.player.roll = 0;
    this.modalCount = 0; document.body.classList.remove('modal');
  }

  async startChapter(i, { title = true } = {}) {
    this.ui.clearMenus();
    if (this.menuHiss) { this.menuHiss.stop(1); this.menuHiss = null; }
    this.state = 'loading';
    document.body.classList.add('playing');
    this.ui.vhs(false);
    await this.ui.fade(1, 0.8);
    this.renderer.fade = 0;
    this.unloadLevel();
    const ch = CHAPTERS[i];
    const modP = ch.load();
    if (title) await this.ui.titleCard({ t0: ch.label.toUpperCase(), t1: ch.title, hold: 2.2 });
    let mod;
    try { mod = await modP; } catch (e) { console.error(e); this.ui.fade(0, 0.5); this.showMain(); return; }
    this.chapter = i;
    saveProgress(i);
    this.snapshot = JSON.stringify({ approval: S.approval, guilt: S.guilt, autonomy: S.autonomy, flags: S.flags });
    const level = new mod.default(this);
    this.level = level;
    this.scene.add(level.root);
    level.build();
    level.mountToWalls();
    this.state = 'playing';
    this.ui.vhs(true); this.ui.flashPlay();
    const hint = document.getElementById('rotate-hint');
    hint.classList.add('show'); setTimeout(() => hint.classList.remove('show'), 6000);
    this.ui.fade(0, 2.2);
    level.start();
  }

  async nextChapter(next) {
    const i = next ?? this.chapter + 1;
    this.state = 'loading';
    await this.ui.fade(1, 2.4);
    if (this.chapter === 0 && i === 1) {
      this.unloadLevel();
      this.audio.setMood({ drone: 0.25, tape: 0.5 }, 2);
      await this.ui.titleCard({ t1: 'A CASA QUE MORA EM MIM', t2: 'Mesmo depois de sair de casa, algumas pessoas continuam vivendo dentro dela.', hold: 4.5 });
    }
    if (i >= CHAPTERS.length) { this.unloadLevel(); this.credits(); return; }
    this.startChapter(i);
  }

  credits() {
    this.unloadLevel();
    this.state = 'menu';
    document.body.classList.remove('playing');
    this.audio.setMood({ hope: 0.45, dissonance: 0 }, 3);
    this.ui.vhs(false);
    saveProgress(CHAPTERS.length - 1);
    this.ui.fade(0, 1);
    this.renderer.fade = 1;
    this.ui.showCredits(() => { this.audio.setMood({ hope: 0 }, 2); this.showMain(); }, true);
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.input.releaseLock();
    this.input.resetTransient();
    this.audio.suspend();
    this.ui.prompt(null);
    this.ui.showPause({
      skippable: !!(this.level && this.level.anxietySkippable),
      onResume: () => this.resume(),
      onSkip: () => { this.resume(); if (this.level) this.level.onSkipAnxiety(); },
      onRestart: () => {
        if (this.snapshot) Object.assign(S, JSON.parse(this.snapshot));
        this.audio.resume(); this.relock(); this.startChapter(this.chapter, { title: false });
      },
      onMenu: () => { this.audio.resume(); this.unloadLevel(); this.ui.clearMenus(); this.showMain(); this.menuHiss = this.audio.loop('hiss', null, 0.025); },
    });
  }

  resume() {
    this.ui.clearMenus();
    this.state = 'playing';
    this.audio.resume();
    this.relock();
    this.last = performance.now();
  }

  updateInteraction(dt) {
    const lvl = this.level;
    this.raycaster.setFromCamera(_center, this.player.camera);
    const hits = this.raycaster.intersectObject(lvl.root, true);
    let target = null;
    for (const h of hits) {
      let o = h.object, vis = true;
      while (o) { if (!o.visible) { vis = false; break; } o = o.parent; }
      if (!vis || h.object.userData.noRay) continue;
      if (h.object.userData.hitbox) { const hi = h.object.userData.interact; if (!hi || !hi.enabled || h.distance > hi.range) continue; }
      o = h.object;
      while (o) {
        const it = o.userData.interact;
        if (it && it.enabled) { if (h.distance <= it.range) target = it; break; }
        o = o.parent;
      }
      break;
    }
    this.target = target;
    const recentlyClosed = performance.now() - (this.modalClosedAt || 0) < 250;
    if (!target) {
      this.input.takeInteract(); this.holdT = 0; this.holdTarget = null;
      if (!this.input.touch && !this.input.locked && !this.input.noLock) this.ui.prompt('Clique para olhar ao redor');
      else this.ui.prompt(null);
      return;
    }
    const label = typeof target.label === 'function' ? target.label() : target.label;
    const hold = (target.hold || 0) + (target.effortless ? 0 : this.holdExtra);
    const pressed = this.input.takeInteract() && !recentlyClosed;
    if (hold > 0.08) {
      if (pressed) { this.holdTarget = target; this.holdT = 0; }
      if (this.holdTarget === target && this.input.interactHeld) this.holdT += dt;
      else if (!this.input.interactHeld) { this.holdT = 0; this.holdTarget = null; }
      this.ui.prompt(label, Math.min(1, this.holdT / hold));
      if (this.holdTarget === target && this.holdT >= hold) {
        this.holdT = 0; this.holdTarget = null; this.input.interactHeld = false;
        this.use(target);
      }
    } else {
      this.ui.prompt(label);
      if (pressed) this.use(target);
    }
  }

  use(it) {
    if (it.once) it.enabled = false;
    this.ui.prompt(null);
    try { it.onUse(it); } catch (e) { console.error(e); }
  }

  frame(now) {
    requestAnimationFrame((t) => this.frame(t));
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000)) * (this.timeScale || 1);
    this.last = now;
    this.time += dt;
    if (this.state === 'playing' && this.level) {
      if (!this.modal) {
        this.player.update(dt, this.input, this.level.colliders);
        this.updateInteraction(dt);
      } else this.player.applyCamera(dt);
      this.level.tick(dt);
      this.anxiety.update(dt);
      this.thoughts.update(dt);
    } else if (this.state === 'loading') {
      this.thoughts.update(dt);
      if (this.level) this.level.tick(dt);
    }
    this.ui.update(dt);
    this.audio.update(dt);
    this.audio.setListener(this.player.camera);
    this.renderer.render(this.state === 'menu' && !this.level ? null : this.scene, this.player.camera, this.time);
  }
}

window.__game = new Game();
