// Plays a film sequence full-screen, then continues.
import { h } from '../dom.js';
import { getLang } from '../i18n.js';
import { playCutscene } from '../cutscenes.js';

export function cutsceneScreen(app, params) {
  const el = h('div', { class: 'screen cutscene-host', style: { padding: 0 } });
  let ctl = null;
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    (params.then || (() => app.show('home')))();
  };
  const music = { intro: 'menu', kraken: 'kraken', boss: 'boss', finale: 'finale', victory: 'victory', gameover: 'gameover' }[params.scene]
    ?? (params.scene.startsWith('world-') ? Number(params.scene.slice(6)) * 10 - 9 : null);
  return {
    el, params, music,
    mounted() {
      try {
        ctl = playCutscene(el, params.scene, { lang: getLang(), onDone: finish, sfx: (n) => app.sfx(n) });
      } catch (e) {
        console.error(e);
        finish();
      }
    },
    onKey() { return false; }, // the cutscene handles its own skip keys
    cleanup() { if (!done && ctl) { done = true; try { ctl.skip(); } catch { /* ignore */ } } },
  };
}
