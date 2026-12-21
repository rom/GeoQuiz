// Hall of fame: the server's top 10 per ruleset and difficulty, plus the
// scores played on this device.
import { h, clear } from '../dom.js';
import { t, L } from '../i18n.js';
import { api } from '../api.js';
import { localScores } from './results.js';

export function top10Screen(app, params = {}) {
  const meta = app.meta;
  const st = { variant: params.variant || 'all', difficulty: 'all' };
  const tableBox = h('div');
  const filters = h('div', { class: 'grid' });
  const el = h('div', { class: 'screen' }, h('div', { class: 'settings' },
    h('h2', { style: { fontSize: '2.2rem' } }, '🏆 ', t('top10.title')), filters, h('div', { class: 'card' }, tableBox),
    h('div', { class: 'actions' }, h('button', { class: 'btn secondary', type: 'button', onclick: () => app.show('home') }, t('setup.back')))));

  const fmtDate = (d) => new Date(d).toLocaleDateString(document.documentElement.lang === 'sv' ? 'sv-SE' : 'en-GB');
  function table(entries) {
    if (!entries.length) return h('p', {}, t('top10.empty'));
    return h('table', { class: 'top10' }, h('thead', {}, h('tr', {}, h('th', {}, '#'), h('th', {}, t('top10.name')), h('th', {}, t('setup.variant')), h('th', {}, t('setup.difficulty')), h('th', {}, t('top10.date')), h('th', { style: { textAlign: 'right' } }, t('top10.score')))),
      h('tbody', {}, entries.map((e, i) => {
        const v = meta.variants.find((x) => x.id === e.variant);
        const d = meta.difficulties.find((x) => x.id === e.difficulty);
        return h('tr', {}, h('td', { class: 'rank' }, i + 1), h('td', {}, e.name), h('td', {}, v ? `${v.icon} ${L(v.name)}` : e.variant, e.level ? ` (${e.level})` : ''),
          h('td', {}, d ? L(d.name) : e.difficulty), h('td', {}, fmtDate(e.date)), h('td', { class: 'score' }, e.score));
      })));
  }

  async function load() {
    clear(tableBox).append(h('div', { class: 'spinner' }));
    let entries = [];
    try { entries = (await api.highscores(st.variant, st.difficulty)).entries || []; } catch { /* offline */ }
    const local = localScores.get().filter((e) => (st.variant === 'all' || e.variant === st.variant) && (st.difficulty === 'all' || e.difficulty === st.difficulty)).slice(0, 10);
    clear(tableBox).append(table(entries), h('h3', { class: 'section-title', style: { marginTop: '1.5rem' } }, t('top10.local')), table(local));
  }

  function renderFilters() {
    clear(filters).append(
      h('div', { class: 'segs' }, [{ id: 'all', icon: '⭐', name: { en: t('top10.all'), sv: t('top10.all') } }, ...meta.variants].map((v) =>
        h('button', { class: `seg ${st.variant === v.id ? 'on' : ''}`, type: 'button', onclick: () => { st.variant = v.id; renderFilters(); load(); } }, `${v.icon} ${L(v.name)}`))),
      h('div', { class: 'segs' }, [{ id: 'all', level: 0, name: { en: t('top10.all'), sv: t('top10.all') } }, ...meta.difficulties].map((d) =>
        h('button', { class: `seg diff-${d.level} ${st.difficulty === d.id ? 'on' : ''}`, type: 'button', onclick: () => { st.difficulty = d.id; renderFilters(); load(); } }, L(d.name)))));
  }
  renderFilters();
  load();
  return { el, params, music: 'menu' };
}
