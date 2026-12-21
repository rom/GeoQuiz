// Player settings, kept in localStorage under geoquiz.settings.v1. The arcade
// launcher writes its language into the "lang" field of the same object.
const KEY = 'geoquiz.settings.v1';

export const DEFAULT_KEYS = {
  answer1: 'Digit1', answer2: 'Digit2', answer3: 'Digit3', answer4: 'Digit4', answer5: 'Digit5',
  up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight',
  confirm: 'Enter', hint: 'KeyH', pause: 'Escape', mute: 'KeyM', help: 'F1', fullscreen: 'KeyF', labels: 'KeyL',
  buzz1: 'KeyA', buzz2: 'KeyL', buzz3: 'KeyZ', buzz4: 'KeyM',
};

export const THEMES = ['explorer', 'ocean', 'night', 'jungle', 'candy', 'contrast'];

const DEFAULTS = {
  lang: '', units: '', theme: 'explorer', accent: '', textScale: 1, reduceMotion: false, cutscenes: true,
  music: 0.5, sfx: 0.8, muted: false, mapStyle: 'auto', labelsAfter: true, difficulty: 3, timer: 'on',
  name: '', strict: false, keys: { ...DEFAULT_KEYS }, players: [], opponents: ['kare'],
};

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { ...DEFAULTS, ...s, keys: { ...DEFAULT_KEYS, ...(s.keys || {}) } };
  } catch {
    return { ...DEFAULTS, keys: { ...DEFAULT_KEYS } };
  }
}

export const settings = load();
const listeners = new Set();

export function saveSettings(patch = {}) {
  Object.assign(settings, patch);
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private mode */ }
  for (const f of listeners) f(settings, patch);
}

export function onSettings(f) { listeners.add(f); return () => listeners.delete(f); }

export function resetSettings() {
  const lang = settings.lang;
  for (const k of Object.keys(settings)) delete settings[k];
  Object.assign(settings, { ...DEFAULTS, keys: { ...DEFAULT_KEYS }, lang });
  saveSettings();
}

// Small persistent stores next to the settings.
export function store(name, fallback) {
  const k = `geoquiz.${name}.v1`;
  return {
    get() { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } },
    set(v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } },
  };
}

// Questions recently seen, so new games avoid them.
const recentStore = store('recent', []);
export function recentIds() { return recentStore.get(); }
export function rememberIds(ids) {
  const r = recentStore.get().filter((x) => !ids.includes(x));
  recentStore.set(r.concat(ids).slice(-800));
}
export function forgetRecent() { recentStore.set([]); }
