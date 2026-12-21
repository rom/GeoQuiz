// Demo (attract) mode: the computer plays short rounds of different variants
// on its own. Any key, click or touch hands control back to the menu.
import { h } from './dom.js';
import { t, L } from './i18n.js';
import { CHARACTERS } from './characters.js';

const PLAN = [
  { variant: 'classic', scope: { type: 'world', value: '' }, mode: 'cpu', count: 5 },
  { variant: 'maphunter', scope: { type: 'continent', value: 'Europe' }, mode: 'solo', count: 4 },
  { variant: 'flagfrenzy', scope: { type: 'continent', value: 'Africa' }, mode: 'cpu', count: 5 },
  { variant: 'estimation', scope: { type: 'world', value: '' }, mode: 'solo', count: 3 },
  { variant: 'capitals', scope: { type: 'continent', value: 'South America' }, mode: 'cpu', count: 5 },
  { variant: 'higherlower', scope: { type: 'world', value: '' }, mode: 'solo', count: 5 },
  { variant: 'buzzer', scope: { type: 'region', value: 'Nordic' }, mode: 'buzzer', count: 4 },
];

export class Demo {
  constructor(app) {
    this.app = app;
    this.active = false;
    this.i = 0;
    this.banner = null;
    this.stopper = (e) => {
      if (!this.active) return;
      if (e.type === 'keydown' && e.repeat) return;
      e.preventDefault();
      e.stopPropagation();
      this.stop();
    };
  }

  start() {
    if (this.active) return;
    this.active = true;
    this.i = Math.floor(Math.random() * PLAN.length);
    this.banner = h('div', { class: 'demo-banner', role: 'status' }, '🎬 ', t('demo.banner'));
    document.body.append(this.banner);
    document.body.classList.add('demo');
    // capture first, so a key does not also act on the screen behind
    setTimeout(() => {
      if (!this.active) return;
      for (const ev of ['keydown', 'pointerdown']) document.addEventListener(ev, this.stopper, { capture: true });
    }, 600);
    this.play();
  }

  play() {
    if (!this.active) return;
    const app = this.app;
    const step = PLAN[this.i % PLAN.length];
    const variant = app.meta.variants.find((v) => v.id === step.variant) || app.meta.variants[0];
    const pool = CHARACTERS.filter((c) => c.role === 'opponent');
    const pickChar = () => pool[Math.floor(Math.random() * pool.length)];
    let players;
    if (step.mode === 'cpu') {
      const a = pickChar();
      let b = pickChar();
      if (b.id === a.id) b = pool[(pool.indexOf(a) + 1) % pool.length];
      players = [
        { name: L(a.name), human: true, char: a.id },
        { name: L(b.name), human: false, char: b.id, skill: b.skill },
      ];
    } else if (step.mode === 'buzzer') {
      players = [0, 1, 2].map((i) => {
        const c = pool[(i * 3 + this.i) % pool.length];
        return { name: L(c.name), human: true, char: c.id, buzz: i + 1 };
      });
    } else {
      const c = pickChar();
      players = [{ name: L(c.name), human: true, char: c.id }];
    }
    app.show('play', {
      variant: { ...variant, count: step.count, timeTotal: variant.timeTotal ? 30 : 0 },
      mode: step.mode, players, difficulty: 3, scope: step.scope, strict: false, demo: true, questionCount: step.count,
    });
  }

  // called by the play screen when a demo game is over
  next() {
    if (!this.active) return;
    this.i++;
    this.play();
  }

  stop() {
    if (!this.active) return;
    this.active = false;
    for (const ev of ['keydown', 'pointerdown']) document.removeEventListener(ev, this.stopper, { capture: true });
    this.banner?.remove();
    this.banner = null;
    document.body.classList.remove('demo');
    this.app.sfx('back');
    this.app.show('home');
  }
}
