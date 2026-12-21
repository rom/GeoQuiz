// Main menu.
import { h } from '../dom.js';
import { t, L } from '../i18n.js';
import { settings, store } from '../settings.js';
import { mountCharacter } from '../characters.js';

export const progressStore = store('campaign', { unlocked: 1, stars: {} });

export function homeScreen(app) {
  const prog = progressStore.get();
  const stats = app.meta.stats;
  const stage = h('div', { class: 'stage' }, h('div', { class: 'bigglobe' }));
  const host = h('div', { class: 'char-host' });
  const side = h('div', { class: 'char-side' });
  stage.append(host, side);
  const item = (ico, label, onclick, extra) => h('button', { class: 'btn', type: 'button', onclick: () => { app.sfx('select'); onclick(); }, onmouseenter: () => app.sfx('hover') },
    h('span', { class: 'ico' }, ico), h('span', {}, label), extra ? h('small', {}, extra) : null);
  const menu = h('nav', { class: 'menu', 'aria-label': 'menu' },
    item('🌍', t('menu.play'), () => app.show('setup', { kind: 'quick' })),
    item('✈️', prog.unlocked > 1 ? t('menu.continue', { n: Math.min(100, prog.unlocked) }) : t('menu.campaign'), () => app.show('campaign')),
    item('🎉', t('menu.party'), () => app.show('setup', { kind: 'party' })),
    app.cfg.online ? item('🌐', t('menu.online'), () => app.show('online')) : null,
    item('🏆', t('menu.top10'), () => app.show('top10')),
    item('🎬', t('menu.demo'), () => app.demo.start()),
    item('⚙️', t('menu.settings'), () => app.show('settings')),
    app.canExit() ? item('🕹️', t('menu.exit'), () => app.exit()) : null,
  );
  const el = h('div', { class: 'screen' },
    h('div', { class: 'home' },
      h('div', { class: 'hero' },
        h('h1', {}, 'Geo', h('b', {}, 'Quiz')),
        h('p', {}, t('app.tagline')),
        stage,
        h('div', { class: 'stats' },
          h('span', { class: 'chip' }, `🗺️ ${stats.countries}`),
          h('span', { class: 'chip' }, `🏙️ ${stats.cities}`),
          h('span', { class: 'chip' }, `⛰️ ${stats.features}`),
          h('span', { class: 'chip' }, `🏛️ ${stats.landmarks}`),
          h('span', { class: 'chip' }, `❓ ${stats.trivia}`),
          h('span', { class: 'chip' }, `✈️ 100`))),
      menu));
  let atlas, globby, timer;
  return {
    el, music: 'menu',
    mounted() {
      atlas = mountCharacter(host, 'atlas', { mood: 'idle' });
      globby = mountCharacter(side, 'globby', { mood: 'happy' });
      const lines = [
        { en: 'Welcome, explorer! Fancy a little trip around the world?', sv: 'Välkommen, upptäckare! Sugen på en liten resa jorden runt?' },
        { en: 'Did you know? Sweden has about 100 000 lakes!', sv: 'Visste du? Sverige har ungefär 100 000 sjöar!' },
        { en: 'A map without labels is a mystery waiting to be solved.', sv: 'En karta utan namn är ett mysterium som väntar på att lösas.' },
        { en: 'I once got lost in Liechtenstein. It took four minutes.', sv: 'Jag gick vilse i Liechtenstein en gång. Det tog fyra minuter.' },
        { en: 'Press ? any time for help. I love questions!', sv: 'Tryck ? när som helst för hjälp. Jag älskar frågor!' },
      ];
      let i = 0;
      const talk = () => { atlas.say(L(lines[i++ % lines.length]), 4200); };
      setTimeout(talk, 900);
      timer = setInterval(talk, 9000);
      menu.querySelector('button')?.focus();
    },
    cleanup() { clearInterval(timer); atlas?.destroy(); globby?.destroy(); },
    onKey(action, e) {
      const btns = [...menu.querySelectorAll('button')];
      const i = btns.indexOf(document.activeElement);
      if (action === 'down' || action === 'right') { btns[(i + 1) % btns.length].focus(); app.sfx('hover'); return true; }
      if (action === 'up' || action === 'left') { btns[(i - 1 + btns.length) % btns.length].focus(); app.sfx('hover'); return true; }
      if (action === 'pause') return true;
      return false;
    },
  };
}
