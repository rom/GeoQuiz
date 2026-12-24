// Settings: language, units, look, map, sound, keys and game defaults.
import { h, clear, toast } from '../dom.js';
import { t, L, LANGS, getLang, setLang } from '../i18n.js';
import { settings, saveSettings, resetSettings, THEMES, DEFAULT_KEYS, forgetRecent } from '../settings.js';
import { keyName } from './setup.js';

const ACCENTS = ['', '#e8743b', '#ff4fa3', '#7a5cff', '#19b5c8', '#2fb35a', '#f5a524', '#e5484d'];
const THEME_SAMPLES = {
  explorer: ['#f4e7c8', '#e8743b', '#a9d6ea', '#2b2118'], ocean: ['#0e5a8a', '#19b5c8', '#ffd166', '#f2fbff'],
  night: ['#121633', '#8f6bff', '#3de0c8', '#eef0ff'], jungle: ['#1f5c3a', '#f28c28', '#c6e04b', '#f6fbea'],
  candy: ['#ffd6ec', '#ff4fa3', '#7a5cff', '#fffafd'], contrast: ['#000', '#ffdd00', '#00e5ff', '#fff'],
};

export function settingsScreen(app) {
  const root = h('div', { class: 'settings' });
  const el = h('div', { class: 'screen' }, root);
  let listening = null;

  const row = (label, control) => h('div', { class: 'row' }, h('label', {}, label), control);
  const segs = (key, opts, after) => h('div', { class: 'segs' }, opts.map(([v, label]) => h('button', {
    class: `seg ${(key === 'lang' ? getLang() : settings[key]) === v ? 'on' : ''}`, type: 'button',
    onclick: () => { saveSettings({ [key]: v }); app.sfx('select'); if (after) after(v); render(); },
  }, label)));
  const toggle = (key) => h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: !!settings[key], onchange: (e) => { saveSettings({ [key]: e.target.checked }); app.sfx('click'); } }));
  const slider = (key) => h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: settings[key], oninput: (e) => saveSettings({ [key]: Number(e.target.value) }), onchange: () => app.sfx(key === 'sfx' ? 'coin' : 'click') });

  function render() {
    clear(root);
    root.append(h('h2', { style: { fontSize: '2.2rem' } }, '⚙️ ', t('settings.title')));

    root.append(h('section', { class: 'card' }, h('fieldset', {}, h('h3', { class: 'section-title' }, t('settings.general')),
      row(t('settings.language'), segs('lang', LANGS.map((l) => [l.code, l.name]), (v) => setLang(v))),
      row(t('settings.units'), segs('units', [['metric', t('settings.metric')], ['imperial', t('settings.imperial')]])),
      row(t('settings.name'), h('input', { type: 'text', maxlength: 20, value: settings.name, onchange: (e) => saveSettings({ name: e.target.value.trim() }) })),
      row(t('settings.defaultDifficulty'), segs('difficulty', app.meta.difficulties.map((d) => [d.level, L(d.name)]))),
      row(t('settings.timer'), segs('timer', [['on', t('settings.timer.on')], ['relaxed', t('settings.timer.relaxed')], ['off', t('settings.timer.off')]])),
      row(t('setup.strict'), toggle('strict')))));

    const themes = h('div', { class: 'tiles themes' }, THEMES.map((th) => h('button', {
      class: `tile ${settings.theme === th ? 'on' : ''}`, type: 'button',
      onclick: () => { saveSettings({ theme: th }); app.sfx('select'); render(); },
    }, h('b', {}, t(`theme.${th}`)), h('div', { class: 'theme-sample' }, THEME_SAMPLES[th].map((c) => h('i', { style: { background: c } }))))));
    root.append(h('section', { class: 'card' }, h('fieldset', {}, h('h3', { class: 'section-title' }, t('settings.look')),
      row(t('settings.theme'), h('span')), themes,
      row(t('settings.accent'), h('div', { class: 'swatches' }, ACCENTS.map((c) => h('button', {
        class: `swatch ${settings.accent === c ? 'on' : ''}`, type: 'button', 'aria-label': c || 'theme',
        style: { background: c || 'conic-gradient(#e8743b, #19b5c8, #7a5cff, #e8743b)' },
        onclick: () => { saveSettings({ accent: c }); render(); },
      })), h('input', { type: 'color', value: settings.accent || '#e8743b', onchange: (e) => { saveSettings({ accent: e.target.value }); render(); } }))),
      row(t('settings.textSize'), segs('textScale', [[0.85, 'A−'], [1, 'A'], [1.2, 'A+'], [1.45, 'A++']])),
      row(t('settings.reduceMotion'), toggle('reduceMotion')),
      row(t('settings.cutscenes'), toggle('cutscenes')))));

    root.append(h('section', { class: 'card' }, h('fieldset', {}, h('h3', { class: 'section-title' }, t('settings.map')),
      row(t('settings.mapStyle'), segs('mapStyle', [['auto', t('settings.mapStyle.auto')], ['offline', t('settings.mapStyle.offline')]],
        () => { if (app.map) { app.map.el.remove(); app.map = null; } })),
      h('small', {}, `${t('settings.mapStyle.terrain')}: ${app.cfg.map.provider}`),
      row(t('settings.mapLabelsAfter'), toggle('labelsAfter')))));

    root.append(h('section', { class: 'card' }, h('fieldset', {}, h('h3', { class: 'section-title' }, t('settings.sound')),
      row(t('settings.music'), slider('music')), row(t('settings.sfx'), slider('sfx')), row(t('settings.mute'), toggle('muted')))));

    const keys = h('div', { class: 'keys' });
    for (const action of Object.keys(DEFAULT_KEYS)) {
      const cap = h('button', { class: `keycap ${listening === action ? 'listening' : ''}`, type: 'button', onclick: () => { listening = action; render(); } },
        listening === action ? t('settings.keys.press') : keyName(settings.keys[action]));
      keys.append(h('div', { class: 'row' }, h('span', {}, t(`key.${action}`)), cap));
    }
    root.append(h('section', { class: 'card' }, h('fieldset', {}, h('h3', { class: 'section-title' }, t('settings.keys')), keys,
      h('div', {}, h('button', { class: 'btn secondary', type: 'button', onclick: () => { saveSettings({ keys: { ...DEFAULT_KEYS } }); render(); } }, t('settings.keys.reset'))))));

    root.append(h('section', { class: 'card' }, h('fieldset', {}, h('h3', { class: 'section-title' }, t('settings.data')),
      h('div', { class: 'tools' },
        h('button', { class: 'btn secondary', type: 'button', onclick: () => { forgetRecent(); toast(t('settings.saved')); } }, t('settings.clearRecent')),
        h('button', { class: 'btn secondary', type: 'button', onclick: () => { if (confirm(t('campaign.resetConfirm'))) { localStorage.removeItem('geoquiz.campaign.v1'); localStorage.removeItem('geoquiz.seenworlds.v1'); toast(t('settings.saved')); } } }, t('campaign.reset')),
        h('button', { class: 'btn bad', type: 'button', onclick: () => { resetSettings(); setLang(getLang()); render(); } }, t('settings.resetAll'))))));

    root.append(h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => app.show('home') }, '✔ ', t('common.ok'))));
  }

  render();
  return {
    el, music: 'menu', relang: render,
    onKey(action, e) {
      if (!listening) return false;
      e.preventDefault();
      if (e.code !== 'Escape' || listening === 'pause') {
        saveSettings({ keys: { ...settings.keys, [listening]: e.code } });
        app.sfx('coin');
      }
      listening = null;
      render();
      return true;
    },
  };
}
