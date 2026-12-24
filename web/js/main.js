// GeoQuiz client entry point: boot, screen router, global keys, language
// flags, sound, themes and the arcade launcher integration.
import { api } from './api.js';
import { LANGS, loadLanguages, firstLanguage, setLang, getLang, t, translateDom, onLangChange } from './i18n.js';
import { settings, saveSettings, onSettings } from './settings.js';
import { h, $, clear, flagURL } from './dom.js';
import { AudioEngine } from './audio.js';
import { QuizMap } from './map.js';
import { mountFlags, showFlags } from './langflags.js';
import { framed, exitToArcade } from './arcade.js';
import { homeScreen } from './screens/home.js';
import { setupScreen } from './screens/setup.js';
import { playScreen } from './screens/play.js';
import { resultsScreen } from './screens/results.js';
import { campaignScreen } from './screens/campaign.js';
import { top10Screen } from './screens/top10.js';
import { settingsScreen } from './screens/settings.js';
import { helpScreen } from './screens/help.js';
import { onlineScreen } from './screens/online.js';
import { cutsceneScreen } from './screens/cutscene.js';
import { Demo } from './demo.js';

const screens = {
  home: homeScreen, setup: setupScreen, play: playScreen, results: resultsScreen, campaign: campaignScreen,
  top10: top10Screen, settings: settingsScreen, help: helpScreen, online: onlineScreen, cutscene: cutsceneScreen,
};

const app = {
  cfg: null,
  meta: null,
  audio: new AudioEngine(),
  current: null,
  name: '',
  framed,
  t,
  // the shared map is created once and moved between screens
  mapHost: h('div', { class: 'mapwrap' }),
  map: null,
  getMap() {
    if (!this.map) this.map = new QuizMap(this.mapHost, this.cfg.map);
    return this.map;
  },
  show(name, params = {}) {
    const root = $('#screen');
    if (this.current && this.current.cleanup) {
      try { this.current.cleanup(); } catch (e) { console.error(e); }
    }
    if (this.mapHost.parentNode) this.mapHost.remove();
    clear(root);
    const scr = screens[name](this, params);
    this.current = scr;
    this.name = name;
    root.append(scr.el);
    translateDom(scr.el);
    document.body.dataset.screen = name;
    if (scr.music !== undefined && scr.music !== null) this.audio.playMusic(scr.music);
    if (scr.mounted) scr.mounted();
  },
  back() { this.show('home'); },
  sfx(name) { this.audio.sfx(name); },
  exit() { exitToArcade(this.cfg && this.cfg.arcade); },
  canExit() { return framed || !!(this.cfg && this.cfg.arcade); },
  // content() builds what the dialog shows, again after a change of language
  modal(content, { onClose, wide } = {}) {
    const close = () => { ov.remove(); document.removeEventListener('keydown', esc, true); if (onClose) onClose(); };
    const esc = (e) => { if (e.code === settings.keys.pause || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
    const ov = h('div', { class: 'overlay', onclick: (e) => { if (e.target === ov) close(); } },
      h('div', { class: `modal ${wide ? 'wide' : ''}`, role: 'dialog', 'aria-modal': 'true' }));
    ov.fill = () => {
      clear(ov.firstChild).append(h('button', { class: 'iconbtn close', type: 'button', 'aria-label': t('common.close'), onclick: close }, '✕'), content());
      translateDom(ov);
    };
    ov.fill();
    document.body.append(ov);
    document.addEventListener('keydown', esc, true);
    return close;
  },
};
window.geoquiz = app; // handy for debugging and for the test harness

function applyLook() {
  const html = document.documentElement;
  html.className = html.className.replace(/\btheme-\S+/g, '').trim();
  html.classList.add(`theme-${settings.theme || 'explorer'}`);
  html.classList.toggle('reduce-motion', !!settings.reduceMotion);
  html.style.setProperty('--scale', String(settings.textScale || 1));
  if (settings.accent) html.style.setProperty('--accent', settings.accent);
  else html.style.removeProperty('--accent');
}

function soundIcon() { $('#btn-sound').textContent = settings.muted ? '🔇' : '🔊'; }

function applyAudio() {
  app.audio.setMusicVolume(settings.music);
  app.audio.setSfxVolume(settings.sfx);
  app.audio.setMuted(!!settings.muted);
  soundIcon();
}

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else document.documentElement.requestFullscreen?.().catch(() => {});
}

// Map a key event to an action name using the player's key bindings.
export function actionOf(e) {
  for (const [action, code] of Object.entries(settings.keys)) {
    if (code === e.code) return action;
  }
  if (e.code.startsWith('Numpad') && /^Numpad[1-5]$/.test(e.code)) return `answer${e.code.slice(6)}`;
  return null;
}

function onKey(e) {
  if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.key !== 'Escape') return;
  if (document.querySelector('.overlay') && e.key !== 'Escape') {
    // modal open: let it handle its own keys
    if (!document.querySelector('.overlay .pass')) return;
  }
  const action = actionOf(e);
  if (app.current && app.current.onKey && app.current.onKey(action, e)) { e.preventDefault(); return; }
  switch (action) {
    case 'mute': saveSettings({ muted: !settings.muted }); e.preventDefault(); break;
    case 'help': app.modal(() => helpScreen(app, { inModal: true }).el, { wide: true }); e.preventDefault(); break;
    case 'fullscreen': toggleFullscreen(); e.preventDefault(); break;
    case 'pause':
      if (app.name !== 'home') { app.sfx('back'); app.back(); e.preventDefault(); }
      break;
  }
}

async function boot() {
  applyLook();
  await loadLanguages();
  let cfg;
  try {
    [cfg, app.meta] = await Promise.all([api.config(), api.meta()]);
  } catch (e) {
    $('#screen').textContent = `GeoQuiz could not reach its server · GeoQuiz når inte sin server: ${e.message}`;
    return;
  }
  app.cfg = cfg;
  if (!settings.units) settings.units = cfg.units || 'metric';
  saveSettings();
  setLang(firstLanguage(settings.lang, cfg.defaultLang)); // an automatic choice is not saved
  mountFlags({
    names: Object.fromEntries(LANGS.map((l) => [l.code, l.name])),
    draw: (l) => h('img', { src: flagURL(l === 'en' ? 'gb' : 'se'), alt: '' }),
    current: getLang, onChange: onLangChange,
    pick: (l) => { saveSettings({ lang: l }); setLang(l); app.sfx('click'); },
  });
  showFlags(true); // css/flags.css hides them during questions and films
  translateDom();
  applyAudio();
  onLangChange(() => {
    translateDom();
    // re-render the current screen in the new language
    if (app.current && app.current.relang) app.current.relang();
    else if (app.name && !['play', 'online', 'cutscene'].includes(app.name)) app.show(app.name, app.current?.params || {});
    for (const ov of document.querySelectorAll('.overlay')) ov.fill();
  });
  onSettings((s, patch) => {
    if ('theme' in patch || 'reduceMotion' in patch || 'textScale' in patch || 'accent' in patch) applyLook();
    if ('music' in patch || 'sfx' in patch || 'muted' in patch) applyAudio();
  });

  $('#logo').addEventListener('click', () => { app.sfx('back'); app.show('home'); });
  $('#btn-sound').addEventListener('click', () => { app.audio.unlock(); saveSettings({ muted: !settings.muted }); });
  $('#btn-help').addEventListener('click', () => { app.sfx('click'); app.modal(() => helpScreen(app, { inModal: true }).el, { wide: true }); });
  $('#btn-settings').addEventListener('click', () => { app.sfx('click'); app.show('settings'); });
  $('#btn-full').addEventListener('click', toggleFullscreen);
  document.addEventListener('keydown', onKey);
  // audio needs a user gesture
  const unlock = () => { app.audio.unlock(); };
  document.addEventListener('pointerdown', unlock, { capture: true });
  document.addEventListener('keydown', unlock, { capture: true });

  const params = new URLSearchParams(location.search);
  app.demo = new Demo(app);
  if (params.has('demo') || cfg.demo) {
    app.demo.start();
    return;
  }
  const join = params.get('room');
  if (join) { app.show('online', { join }); return; }
  if (settings.cutscenes && !sessionStorage.getItem('geoquiz.intro') && !params.has('nointro')) {
    sessionStorage.setItem('geoquiz.intro', '1');
    app.show('cutscene', { scene: 'intro', then: () => app.show('home') });
    return;
  }
  app.show('home');
}

boot();
export { app };
