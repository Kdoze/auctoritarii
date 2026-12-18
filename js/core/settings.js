// Player-adjustable settings, persisted in localStorage.
const KEY = 'casa-que-mora-em-mim.settings.v1';

const defaults = {
  master: 0.85,
  music: 0.75,
  sfx: 0.85,
  voice: 0.8,
  vhs: 1.0,          // overall analog effect strength
  grain: 1.0,
  aberration: 1.0,
  pixel: 'ps1',      // ps1 | medio | nitido
  sway: true,        // head bob / camera sway
  anxiety: 'padrao', // padrao | reduzida | minima
  subtitles: true,
  textSize: 1,
  sens: 1,
  invertY: false,
  hud: true,
  fullscreen: true,  // phones and tablets: open in fullscreen when playing
  vibrate: true,
};

export const settings = { ...defaults };
const listeners = new Set();

export function loadSettings() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) Object.assign(settings, defaults, JSON.parse(raw));
  } catch (e) { /* private mode */ }
  apply();
}

export function saveSettings() {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (e) { /* ignore */ }
}

export function setSetting(k, v) {
  settings[k] = v;
  saveSettings();
  apply();
}

export function onSettings(fn) { listeners.add(fn); }

export function anxietyScale() {
  return settings.anxiety === 'minima' ? 0.22 : settings.anxiety === 'reduzida' ? 0.55 : 1;
}

function apply() {
  const root = document.documentElement;
  root.style.setProperty('--text-scale', String(settings.textSize));
  document.body.classList.toggle('no-subs', !settings.subtitles);
  document.body.classList.toggle('calm', settings.anxiety === 'minima');
  document.body.classList.toggle('reduced-hud', !settings.hud);
  for (const fn of listeners) fn(settings);
}
