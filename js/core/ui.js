// HUD, subtitles, documents, choices, fades, title cards and menus.
import { settings, setSetting } from './settings.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const SETTINGS_SCHEMA = [
  { k: 'master', l: 'Volume geral', type: 'range', min: 0, max: 1, step: 0.05 },
  { k: 'music', l: 'Música', type: 'range', min: 0, max: 1, step: 0.05 },
  { k: 'sfx', l: 'Efeitos e ambiente', type: 'range', min: 0, max: 1, step: 0.05 },
  { k: 'voice', l: 'Vozes e pensamentos', type: 'range', min: 0, max: 1, step: 0.05 },
  { k: 'anxiety', l: 'Crises de ansiedade', type: 'select', opts: [['padrao', 'Padrão'], ['reduzida', 'Reduzida'], ['minima', 'Mínima']],
    hint: 'Reduz distorções, batimentos, respiração e pensamentos sobrepostos. As sequências também podem ser puladas no menu de pausa, sem nenhuma penalidade.' },
  { k: 'vhs', l: 'Efeito VHS', type: 'range', min: 0, max: 1, step: 0.05 },
  { k: 'grain', l: 'Granulação', type: 'range', min: 0, max: 1.5, step: 0.05 },
  { k: 'aberration', l: 'Aberração cromática', type: 'range', min: 0, max: 1.5, step: 0.05 },
  { k: 'pixel', l: 'Resolução', type: 'select', opts: [['ps1', 'PS1 (240p)'], ['medio', 'Média (360p)'], ['nitido', 'Nítida']] },
  { k: 'sway', l: 'Balanço da câmera', type: 'check' },
  { k: 'subtitles', l: 'Legendas de sons', type: 'check', hint: 'Falas, fitas e pensamentos sempre aparecem como texto.' },
  { k: 'textSize', l: 'Tamanho do texto', type: 'select', opts: [[0.85, 'Pequeno'], [1, 'Normal'], [1.2, 'Grande'], [1.45, 'Muito grande']] },
  { k: 'sens', l: 'Sensibilidade da câmera', type: 'range', min: 0.3, max: 2.5, step: 0.05 },
  { k: 'invertY', l: 'Inverter eixo vertical', type: 'check' },
  { k: 'hud', l: 'Marcas de fita na tela', type: 'check' },
];

export class UI {
  constructor(game) {
    this.game = game;
    this.objEl = $('objective'); this.promptEl = $('prompt'); this.cross = $('crosshair');
    this.subs = $('subtitles'); this.docEl = $('doc'); this.choiceEl = $('choice');
    this.fadeEl = $('fade'); this.titleEl = $('titlecard'); this.menus = $('menus');
    this.btnLbl = document.querySelector('#btn-interact .lbl'); this.btn = $('btn-interact');
    this.counterEl = $('vhs-counter'); this.playEl = $('vhs-play'); this.vhsHud = $('vhs-hud');
    this.breathEl = $('breath-guide');
    this.objTimer = 0; this.tape = 0; this.lastPrompt = '';
    this.keyHandler = null;
    window.addEventListener('keydown', (e) => { if (this.keyHandler) this.keyHandler(e); }, true);
  }

  // ---------------------------------------------------------- HUD
  setObjective(o) {
    this.objective = o;
    if (!o) { this.objEl.classList.remove('show', 'dim'); return; }
    if (typeof o === 'string') this.objEl.textContent = o;
    else {
      const lines = [o.title ? `<div>${esc(o.title)}</div>` : ''];
      for (const it of o.items || []) lines.push(`<div class="${it.done ? 'done' : ''}">· ${esc(it.t)}</div>`);
      this.objEl.innerHTML = lines.join('');
    }
    this.objEl.classList.remove('dim'); this.objEl.classList.add('show');
    this.objTimer = 8;
    if (this.game.thoughts) this.game.thoughts.reflow();
  }

  showObjective() { if (this.objective) { this.objEl.classList.remove('dim'); this.objEl.classList.add('show'); this.objTimer = 5; } }

  prompt(label, hold = -1) {
    const touch = this.game.input.touch;
    if (!label) {
      if (this.lastPrompt) { this.promptEl.classList.remove('show'); this.cross.classList.remove('active'); this.btn.classList.remove('ready'); this.btnLbl.textContent = ''; this.lastPrompt = ''; }
      return;
    }
    const key = label + '|' + (hold >= 0 ? Math.round(hold * 20) : '');
    if (key === this.lastPrompt) return;
    this.lastPrompt = key;
    const bar = hold >= 0 ? `<span class="hold"><i style="width:${Math.round(hold * 100)}%"></i></span>` : '';
    this.promptEl.innerHTML = (touch ? '' : '<span class="key">E</span>') + esc(label) + bar;
    this.promptEl.classList.add('show'); this.cross.classList.add('active');
    this.btn.classList.add('ready'); this.btnLbl.textContent = label;
  }

  sub(text, { kind = 'sfx', who = '', dur = 3 } = {}) {
    const el = document.createElement('div');
    el.className = `sub ${kind}`;
    el.innerHTML = (who ? `<span class="who">${esc(who)}:</span> ` : '') + esc(text);
    this.subs.appendChild(el);
    while (this.subs.children.length > 3) this.subs.firstChild.remove();
    requestAnimationFrame(() => { el.classList.add('show'); if (this.game.thoughts) this.game.thoughts.reflow(); });
    el._t = dur;
    (this.subItems || (this.subItems = [])).push(el);
  }

  breath(show, phase = '') {
    this.breathEl.classList.toggle('show', show);
    this.breathEl.classList.toggle('inhale', phase === 'in');
    this.breathEl.querySelector('.label').textContent = phase === 'in' ? 'inspire…' : phase === 'out' ? 'expire…' : '';
  }

  vhs(show) { this.vhsHud.classList.toggle('hidden', !show); }

  update(dt) {
    if (this.objTimer > 0) { this.objTimer -= dt; if (this.objTimer <= 0) this.objEl.classList.add('dim'); }
    if (this.subItems) {
      if (!this.game.modal) for (const el of this.subItems) { el._t -= dt; if (el._t <= 0 && !el._gone) { el._gone = true; el.classList.remove('show'); setTimeout(() => el.remove(), 500); } }
      this.subItems = this.subItems.filter((e) => !e._gone);
    }
    this.tape += dt;
    const s = Math.floor(this.tape);
    this.counterEl.textContent = `SP ${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    this.playEl.style.opacity = this.tape < 6 ? (Math.floor(this.tape * 1.5) % 2 ? 0.35 : 1) : 0;
  }

  flashPlay() { this.tape = 0; }

  // ---------------------------------------------------------- fades & titles
  fade(to, sec = 1.5, white = false) {
    this.fadeEl.classList.toggle('white', white);
    this.fadeEl.style.transitionDuration = sec + 's';
    void this.fadeEl.offsetWidth;
    this.fadeEl.style.opacity = String(to);
    return new Promise((r) => setTimeout(r, sec * 1000 + 30));
  }

  async titleCard({ t0 = '', t1 = '', t2 = '', hold = 4, final = false }) {
    this.titleEl.className = final ? 'final' : '';
    this.titleEl.innerHTML = (t0 ? `<div class="t0">${esc(t0)}</div>` : '') + (t1 ? `<div class="t1">${esc(t1)}</div>` : '') + (t2 ? `<div class="t2">${esc(t2)}</div>` : '');
    void this.titleEl.offsetWidth;
    this.titleEl.classList.add('show');
    await new Promise((r) => setTimeout(r, (2 + hold) * 1000));
    this.titleEl.classList.remove('show');
    await new Promise((r) => setTimeout(r, 2100));
  }

  // ---------------------------------------------------------- documents
  doc(d) {
    return new Promise((resolve) => {
      this.game.pushModal();
      const card = document.createElement('div');
      card.className = `doc-card ${d.type || 'paper'}`;
      let html = d.title ? `<div class="doc-title">${esc(d.title)}</div>` : '';
      if (d.html) html += d.html;
      else if (d.lines) html += d.lines.map((l) => `<div>${l}</div>`).join('');
      card.innerHTML = html;
      if (d.canvas) card.insertBefore(d.canvas, card.firstChild);
      const actions = document.createElement('div'); actions.className = 'doc-actions';
      const close = () => {
        this.docEl.classList.remove('show'); this.docEl.innerHTML = ''; this.keyHandler = null; this.docEl.onclick = null;
        this.game.popModal(); resolve();
      };
      // a plain document also closes with a click/tap anywhere outside the card
      this.docEl.onclick = (e) => { if (!d.actions && e.target === this.docEl) close(); };
      const list = d.actions || [{ t: 'Fechar', fn: close }];
      for (const a of list) {
        const b = document.createElement('button'); b.className = 'btn'; b.type = 'button'; b.textContent = a.t;
        b.addEventListener('click', (e) => { e.stopPropagation(); a.fn ? a.fn({ card, close, button: b }) : close(); });
        actions.appendChild(b);
      }
      card.appendChild(actions);
      this.docEl.innerHTML = ''; this.docEl.appendChild(card); this.docEl.classList.add('show');
      setTimeout(() => actions.lastChild && actions.lastChild.focus({ preventScroll: true }), 50);
      this.keyHandler = (e) => {
        if (['Escape', 'Enter', 'KeyE', 'Space'].includes(e.code)) {
          e.preventDefault(); e.stopPropagation();
          if (e.repeat) return;
          const focused = document.activeElement;
          if (focused && focused.tagName === 'BUTTON' && e.code !== 'Escape' && actions.contains(focused)) focused.click();
          else if (!d.actions) close();
        }
      };
    });
  }

  // ---------------------------------------------------------- choices
  /** options: string | {t, kind: 'self'|'faint', v}. Resolves with the option's v or index. */
  choice(question, options, { who = '' } = {}) {
    return new Promise((resolve) => {
      this.game.pushModal();
      const box = document.createElement('div'); box.className = 'choice-box';
      if (question) box.innerHTML = `<div class="choice-q">${who ? `<span class="who">${esc(who)}</span>` : ''}${esc(question)}</div>`;
      const btns = [];
      options.forEach((o, i) => {
        const opt = typeof o === 'string' ? { t: o } : o;
        const b = document.createElement('button'); b.type = 'button';
        b.className = 'choice-opt' + (opt.kind ? ' ' + opt.kind : '');
        b.innerHTML = `<span class="n">${i + 1}</span>${esc(opt.t)}`;
        b.addEventListener('click', (e) => { e.stopPropagation(); done(opt.v ?? i); });
        box.appendChild(b); btns.push(b);
      });
      const done = (v) => {
        this.choiceEl.classList.remove('show'); this.choiceEl.innerHTML = ''; this.keyHandler = null;
        this.game.popModal(); resolve(v);
      };
      this.choiceEl.innerHTML = ''; this.choiceEl.appendChild(box); this.choiceEl.classList.add('show');
      let focus = -1;
      this.keyHandler = (e) => {
        const n = parseInt(e.key, 10);
        if (n >= 1 && n <= btns.length) { e.preventDefault(); e.stopPropagation(); btns[n - 1].click(); return; }
        if (['ArrowDown', 'KeyS', 'ArrowUp', 'KeyW', 'Tab'].includes(e.code)) {
          e.preventDefault(); e.stopPropagation();
          focus = (focus + ((e.code === 'ArrowUp' || e.code === 'KeyW' || (e.code === 'Tab' && e.shiftKey)) ? -1 : 1) + btns.length) % btns.length;
          btns[focus].focus({ preventScroll: true });
        }
        if ((e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE') && focus >= 0) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) btns[focus].click(); }
        if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); }
      };
    });
  }

  /** Drop any open document or choice (used when a level is unloaded under it). */
  closeOverlays() {
    this.docEl.classList.remove('show'); this.docEl.innerHTML = ''; this.docEl.onclick = null;
    this.choiceEl.classList.remove('show'); this.choiceEl.innerHTML = '';
    this.keyHandler = null;
  }

  // ---------------------------------------------------------- menus
  clearMenus() { this.menus.innerHTML = ''; this.menuKey = null; }

  menu(html, { transparent = false } = {}) {
    this.clearMenus();
    const m = document.createElement('div'); m.className = 'menu' + (transparent ? ' transparent' : '');
    m.innerHTML = `<div class="panel">${html}</div>`;
    this.menus.appendChild(m);
    return m;
  }

  buttons(container, list, row = false) {
    const wrap = document.createElement('div'); wrap.className = 'menu-buttons' + (row ? ' row' : '');
    for (const [label, fn] of list) {
      if (!label) continue;
      const b = document.createElement('button'); b.className = 'btn'; b.type = 'button'; b.textContent = label;
      b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
      wrap.appendChild(b);
    }
    container.querySelector('.panel').appendChild(wrap);
    setTimeout(() => wrap.firstChild && wrap.firstChild.focus({ preventScroll: true }), 60);
    return wrap;
  }

  showWarning(onContinue) {
    const m = this.menu(`
      <h2>ANTES DE COMEÇAR</h2>
      <p>Este jogo tem momentos de desconforto psicológico, pensamentos intrusivos e <b>crises de ansiedade</b>: sons abafados, respiração irregular, batimentos, vozes distantes e distorções visuais.</p>
      <p>Não há violência gráfica nem sustos gratuitos. Nenhum efeito usa flashes intensos.</p>
      <div class="warn-box">
        <p>Você pode pausar a qualquer momento, reduzir a intensidade das crises, desligar efeitos visuais ou <b>pular</b> as sequências de ansiedade pelo menu de pausa — sem nenhuma penalidade.</p>
        <p>Se em algum momento se sentir mal, faça uma pausa. Cuidar de si é mais importante do que terminar o jogo.</p>
      </div>
      <p class="small">Se precisar conversar com alguém: <b>CVV — 188</b> (ligação gratuita, 24h) · cvv.org.br</p>
      <p class="small">Recomenda-se jogar com fones de ouvido, em um lugar tranquilo.</p>`);
    this.buttons(m, [['Continuar', onContinue], ['Ajustes', () => this.showSettings(() => this.showWarning(onContinue))]], true);
  }

  showMain({ onNew, onContinue, onChapters, canContinue, canChapters }) {
    const touch = this.game.input.touch;
    const controls = touch
      ? 'Lado esquerdo da tela: andar · Lado direito: olhar · Toque rápido ou ✋: interagir · II: pausa'
      : 'WASD ou setas: andar · Mouse: olhar · E ou clique: interagir (segure quando indicado) · Shift: passo mais rápido · Esc: pausa';
    const m = this.menu(`
      <h1>A CASA QUE<br>MORA EM MIM</h1>
      <div class="sub">Mesmo depois de sair de casa, algumas pessoas continuam vivendo dentro dela.</div>
      <p class="small">${controls}</p>`);
    this.buttons(m, [
      [canContinue ? 'Continuar' : null, onContinue],
      ['Começar', onNew],
      [canChapters ? 'Capítulos' : null, onChapters],
      ['Ajustes', () => this.showSettings(() => this.showMain({ onNew, onContinue, onChapters, canContinue, canChapters }))],
      ['Créditos', () => this.showCredits(() => this.showMain({ onNew, onContinue, onChapters, canContinue, canChapters }))],
    ]);
  }

  showChapters(chapters, reached, onPick, onBack) {
    const m = this.menu('<h2>CAPÍTULOS</h2><div class="chapter-list"></div>');
    const list = m.querySelector('.chapter-list');
    chapters.forEach((c, i) => {
      if (i > reached) return;
      const b = document.createElement('button'); b.className = 'btn'; b.type = 'button';
      b.textContent = `${c.label} — ${c.title}`;
      b.addEventListener('click', () => onPick(i));
      list.appendChild(b);
    });
    this.buttons(m, [['Voltar', onBack]]);
  }

  showPause({ onResume, onSkip, onRestart, onMenu, skippable }) {
    const m = this.menu(`<h2>PAUSA</h2><p class="small">Pausar não tem custo. Volte quando quiser.</p>`, { transparent: false });
    this.buttons(m, [
      ['Continuar', onResume],
      [skippable ? 'Atravessar este momento (pular)' : null, onSkip],
      ['Ajustes', () => this.showSettings(() => this.showPause({ onResume, onSkip, onRestart, onMenu, skippable }))],
      ['Recomeçar capítulo', onRestart],
      ['Menu principal', onMenu],
    ]);
    this.menuKey = (e) => { if (e.code === 'Escape' || e.code === 'KeyP') onResume(); };
  }

  showSettings(onBack) {
    const m = this.menu('<h2>AJUSTES</h2><div class="settings"></div>');
    const box = m.querySelector('.settings');
    for (const s of SETTINGS_SCHEMA) {
      const row = document.createElement('div'); row.className = 'setting';
      const id = 'set-' + s.k;
      let input;
      if (s.type === 'range') input = `<input id="${id}" type="range" min="${s.min}" max="${s.max}" step="${s.step}" value="${settings[s.k]}">`;
      else if (s.type === 'check') input = `<input id="${id}" type="checkbox" ${settings[s.k] ? 'checked' : ''}>`;
      else input = `<select id="${id}">${s.opts.map(([v, l]) => `<option value="${v}" ${String(settings[s.k]) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
      row.innerHTML = `<label for="${id}">${s.l}</label>${input}${s.hint ? `<div class="hint">${s.hint}</div>` : ''}`;
      box.appendChild(row);
      const el = row.querySelector('#' + id);
      el.addEventListener(s.type === 'range' ? 'input' : 'change', () => {
        let v = s.type === 'check' ? el.checked : el.value;
        if (s.type === 'range' || s.k === 'textSize') v = parseFloat(v);
        setSetting(s.k, v);
        if (s.k.match(/master|music|sfx|voice|anxiety/)) this.game.audio.applySettings();
        if (s.k === 'pixel') this.game.renderer.lastH = 0;
      });
    }
    this.buttons(m, [['Voltar', onBack]]);
    this.menuKey = (e) => { if (e.code === 'Escape') onBack(); };
  }

  showCredits(onBack, final = false) {
    const m = this.menu(`
      <div class="credits"><div class="roll">
        <h1>A CASA QUE<br>MORA EM MIM</h1>
        <div class="sub">Um jogo sobre crescer, culpa e o direito de existir.</div>
        <h3>CONCEITO E NARRATIVA</h3><p>A partir do roteiro “A Casa Que Mora Em Mim”.</p>
        <h3>DESENVOLVIMENTO</h3><p>Motor em JavaScript com three.js (licença MIT).<br>Toda a música e todos os sons são sintetizados em tempo real.<br>Nenhuma voz foi gravada: as palavras existem apenas como texto.</p>
        <h3>FONTES</h3><p>VT323 e Caveat — SIL Open Font License.</p>
        <h3>SE ESTA HISTÓRIA TOCOU EM ALGO SEU</h3>
        <p>Você não está só. Reconhecer padrões leva tempo — e mudar também.<br>Conversar com um profissional de saúde mental pode ajudar.</p>
        <p><b>CVV — 188</b> · ligação gratuita, 24 horas · cvv.org.br</p>
        <h3>&nbsp;</h3>
        <p>Obrigado por jogar.</p>
      </div></div>`);
    if (!final) m.querySelector('.roll').style.animation = 'none';
    this.buttons(m, [['Voltar ao menu', onBack]]);
    this.menuKey = (e) => { if (e.code === 'Escape') onBack(); };
  }
}

// global key routing for menus
window.addEventListener('keydown', (e) => {
  const ui = window.__ui;
  if (ui && ui.menuKey && ui.menus.children.length && !e.repeat) {
    if (e.code === 'Escape' || e.code === 'KeyP') e.preventDefault();
    ui.menuKey(e);
  }
});
