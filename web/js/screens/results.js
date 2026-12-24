// End of a game: podium, scores, high-score submission, what was learned,
// and campaign progress.
import { h, confetti } from '../dom.js';
import { t, L } from '../i18n.js';
import { api } from '../api.js';
import { characterSVG } from '../characters.js';
import { store } from '../settings.js';
import { progressStore } from './home.js';

// green swoosh for a right answer, red cross for a miss
const SWOOSH = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 17.5c3.2 1.6 6 4.3 8 7.5C16.5 15.6 22.5 9 29 5" fill="none" stroke="currentColor" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CROSS = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M7 7l18 18M25 7L7 25" fill="none" stroke="currentColor" stroke-width="4.6" stroke-linecap="round"/></svg>';

export const localScores = store('localscores', []);

// "shown" is what app.show got; it comes back when the language changes, and then
// nothing is saved or celebrated again.
export function resultsScreen(app, shown) {
  const { game, level, params } = shown;
  const again = !!shown.records;
  shown.records ||= []; // new places on the top 10: { name, n }
  const ranked = game.ranking();
  const meta = app.meta;
  const diff = meta.difficulties.find((d) => d.level === game.difficulty);
  const el = h('div', { class: 'screen' });
  const box = h('div', { class: 'results' });
  el.append(box);
  const human = game.players.find((p) => p.human);
  let lr = null;
  let music = 'victory';

  if (level) {
    lr = game.levelResult();
    const prog = progressStore.get();
    if (lr.passed) {
      prog.stars[level.n] = Math.max(prog.stars[level.n] || 0, lr.stars);
      prog.unlocked = Math.max(prog.unlocked, Math.min(100, level.n + 1));
      progressStore.set(prog);
    } else music = 'gameover';
    box.append(h('h2', { style: { fontSize: '2.6rem' } }, lr.passed ? `🎉 ${t('level.passed')}` : `😵 ${t('level.failed', { p: Math.round(level.pass * 100) })}`),
      h('div', { style: { fontSize: '3rem', color: '#e0a800' } }, '★'.repeat(lr.stars) + '☆'.repeat(3 - lr.stars)));
  } else {
    const top = ranked[0];
    const draw = ranked.length > 1 && ranked[1].score === top.score;
    box.append(h('h2', { style: { fontSize: '2.6rem' } }, ranked.length > 1 ? (draw ? t('result.draw') : t('result.win', { name: top.name })) : t('result.title')));
    if (ranked.length === 1 || !top.human) music = top.human ? 'victory' : 'gameover';
  }

  // podium
  const pod = h('div', { class: 'podium' });
  ranked.slice(0, 4).forEach((p, i) => {
    const heights = ['9rem', '6.5rem', '5rem', '4rem'];
    pod.append(h('div', { class: 'p' },
      h('div', { class: 'portrait', html: characterSVG(p.char || (p.human ? (i === 0 ? 'globby' : 'atlas') : 'atlas'), { mood: i === 0 ? 'celebrate' : 'idle' }) }),
      h('b', {}, p.name), h('div', {}, t('result.correct', { c: p.correct, t: p.answered })),
      h('div', { class: 'block', style: { height: heights[i] } }, String(p.score))));
  });
  box.append(pod);

  // high scores for humans
  const recordLine = h('div', { class: 'pts' });
  box.append(recordLine);
  const showRecord = (r) => recordLine.append(h('div', {}, `🏆 ${r.name}: ${t('result.newRecord', { n: r.n })}`));
  shown.records.forEach(showRecord);
  shown.showRecord = showRecord; // the line on screen now
  if (!game.demo && !again) {
    const variant = level ? 'campaign' : game.v.id;
    const mode = game.mode;
    for (const p of game.players.filter((x) => x.human && x.score > 0)) {
      const entry = { name: p.name, score: p.score, variant, difficulty: diff.id, level: level ? level.n : 0, correct: p.correct, total: p.answered, mode,
        scope: `${game.scope ? game.scope.type : 'level'}:${game.scope ? game.scope.value : level.n}` };
      const ls = localScores.get();
      ls.push({ ...entry, date: new Date().toISOString() });
      ls.sort((a, b) => b.score - a.score);
      localScores.set(ls.slice(0, 50));
      api.addHighscore(entry).then((r) => {
        if (r.rank > 0) {
          shown.records.push({ name: p.name, n: r.rank });
          shown.showRecord(shown.records.at(-1));
          app.sfx('fanfare');
          confetti(90);
        }
      }).catch(() => {});
    }
  }

  // learned facts
  const facts = game.history.filter((q) => q.reveal && q.reveal.fact).slice(-12);
  if (facts.length) {
    box.append(h('section', { class: 'card' }, h('h3', { class: 'section-title' }, t('result.review')),
      h('ul', { class: 'learned' }, facts.map((q) => {
        const o = q.outcome || {};
        const answer = q.mode === 'choice' ? L(q.options[q.correct].text) : L(q.reveal.answer);
        return h('li', { class: o.ok ? 'ok' : 'no' },
          h('span', { class: 'mark', role: 'img', 'aria-label': o.ok ? t('play.correct') : t('play.wrong'), html: o.ok ? SWOOSH : CROSS }),
          h('div', {}, h('b', {}, L(q.prompt)), o.who ? h('small', { class: 'who' }, ` · ${o.who}`) : '', h('br'),
            answer && !L(q.reveal.fact).startsWith(answer) ? h('span', { class: 'ans' }, `${answer} — `) : '', L(q.reveal.fact)));
      }))));
  }

  const actions = h('div', { class: 'actions', style: { justifyContent: 'center' } });
  if (level) {
    if (lr.passed && level.n < 100) actions.append(h('button', { class: 'btn big', type: 'button', id: 'again', onclick: () => app.show('campaign', { play: level.n + 1 }) }, t('level.next'), ' ✈️'));
    actions.append(h('button', { class: `btn ${lr.passed ? 'secondary' : 'big'}`, type: 'button', id: lr.passed ? 'retry' : 'again', onclick: () => app.show('campaign', { play: level.n, noScene: true }) }, t('level.retry')));
    actions.append(h('button', { class: 'btn secondary', type: 'button', onclick: () => app.show('campaign') }, t('campaign.title')));
  } else {
    actions.append(h('button', { class: 'btn big', type: 'button', id: 'again', onclick: () => app.show('play', params) }, '🔁 ', t('result.again')));
    actions.append(h('button', { class: 'btn secondary', type: 'button', onclick: () => app.show('top10', { variant: game.v.id }) }, '🏆 ', t('menu.top10')));
  }
  actions.append(h('button', { class: 'btn secondary', type: 'button', onclick: () => app.show('home') }, t('result.menu')));
  box.append(actions);

  return {
    el, music, params: shown,
    mounted() {
      if (again) return;
      if ((lr && lr.passed) || (!lr && ranked[0].human)) confetti(70);
      el.querySelector('#again')?.focus();
      if (level && lr.passed && level.n === 100 && app.current) {
        setTimeout(() => app.show('cutscene', { scene: 'finale', then: () => app.show('campaign') }), 2500);
      }
    },
  };
}
