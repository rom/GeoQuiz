// The play screen: runs a local game (solo, versus the computer, pass & play
// or buzzer party), renders every question mode and the answer reveal.
import { h, clear, sleep, flagURL, confetti, pick, shuffle } from '../dom.js';
import { t, L, fmt, fmtUnit, toDisplay, fromDisplay, unitLabel, getLang } from '../i18n.js';
import { settings } from '../settings.js';
import { Game, grade, cpuAnswer, LADDER, SAFE, PUB_ROUNDS } from '../game.js';
import { shapeSVG, QuizMap } from '../map.js';
import { characterSVG, mountCharacter, CHARACTERS } from '../characters.js';
import { keyName } from './setup.js';
import { multiBox, revealMulti } from '../multi.js';

const CAT_ICONS = { capitals: '🏛️', borders: '🧱', physical: '⛰️', climate: '🌦️', population: '👥', cities: '🏙️', landmarks: '🗽', records: '🏆',
  infrastructure: '🚄', history: '📜', culture: '🎭', language: '🗣️', currency: '💰', food: '🍲', animals: '🦒', sport: '⚽', science: '🔬',
  flags: '🚩', maps: '🗺️', oddities: '🤪', national: '🏳️', tourism: '🧳' };

let credits = null;
async function loadCredits() {
  if (!credits) credits = fetch('/data/credits.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  return credits;
}

export function playScreen(app, params) {
  const meta = app.meta;
  const game = new Game({ ...params, meta });
  const demo = !!params.demo;
  if (demo) for (const p of game.players) if (p.human) { p.auto = true; p.skill = 0.75 + Math.random() * 0.2; }

  // ---- layout ----
  const hudProgress = h('div', { class: 'progress' });
  const timerBar = h('div', { class: 'timer' }, h('i'));
  const clock = h('div', { class: 'clock' });
  const board = h('div', { class: 'scoreboard' });
  const hud = h('div', { class: 'hud' }, hudProgress, timerBar, clock, board,
    h('button', { class: 'iconbtn', type: 'button', 'aria-label': t('play.pause'), onclick: () => pause() }, '⏸'));
  const media = h('div', { class: 'media splash' });
  const mapHint = h('div', { class: 'maphint hidden' });
  const mapTools = h('div', { class: 'maptools' });
  const stage = h('div', { class: 'stage' }, app.mapHost, media, mapHint, mapTools);
  const prompt = h('div', { class: 'prompt', 'aria-live': 'polite' });
  const answerBox = h('div', { class: 'answers' });
  const tools = h('div', { class: 'tools' });
  const revealBox = h('div', { class: 'revealbox' });
  const panel = h('div', { class: 'panel' }, prompt, answerBox, tools, revealBox);
  const hostEl = h('div', { class: 'host-corner' });
  const root = h('div', { class: 'play' }, hud, stage, panel, hostEl);
  const el = h('div', { class: 'screen', style: { padding: 0 } }, root);

  let map = null;
  let host = null;
  let alive = true;
  let paused = false;
  let q = null;
  let phase = 'loading'; // loading, asking, buzzing, reveal, done
  let answers = new Map(); // player index -> {ans, at}
  let qStart = 0;
  let qTime = 0; // seconds; 0 = none
  let pausedAt = 0;
  let raf = 0;
  let cpuTimers = [];
  let pending = null; // pending pin/country/number answer of the current human
  let buzzer = null; // {player, until, locked:Set}
  let hintUsed = false;
  let audienceShown = false;
  const timers = new Set();
  const later = (f, ms) => { const id = setTimeout(() => { timers.delete(id); if (alive) f(); }, ms); timers.add(id); return id; };

  const hostChar = (() => {
    if (params.level && params.level.boss) return params.level.opponent;
    const cpu = game.players.find((p) => !p.human && p.char);
    return cpu ? cpu.char : 'atlas';
  })();
  const charInfo = (id) => CHARACTERS.find((c) => c.id === id);
  const sayFrom = (id, kind) => {
    const c = charInfo(id);
    const lines = c && c[kind] && (c[kind][getLang()] || c[kind].en);
    return lines && lines.length ? pick(lines) : '';
  };

  // ---- scoreboard ----
  function renderBoard() {
    clear(board);
    game.players.forEach((p, i) => {
      const a = answers.get(i);
      let badge = null;
      if (phase === 'asking' && game.mode === 'cpu' && a) badge = h('span', { class: 'badge wait' }, '✓');
      if (phase === 'reveal' && a && a.res) badge = h('span', { class: `badge ${a.res.correct ? '' : 'no'}` }, a.res.points > 0 ? `+${a.res.points}` : (a.res.points < 0 ? a.res.points : '✗'));
      const av = p.char ? h('span', { class: 'av', html: characterSVG(p.char, { mood: a && a.res ? (a.res.correct ? 'happy' : 'sad') : 'idle', animated: false }) })
        : h('span', { class: 'av' }, p.name.slice(0, 1).toUpperCase());
      const isTurn = (game.mode === 'hotseat' && game.turn === i) || (buzzer && buzzer.player === i);
      const score = game.v.scoring === 'ladder' ? fmtMoney(p.score) : p.score;
      board.append(h('div', { class: `pscore ${isTurn ? 'turn' : ''} ${p.out ? 'out' : ''}`, onclick: () => { if (phase === 'buzzing' && game.mode === 'buzzer') buzz(i); } },
        av, h('span', { class: 'nm' }, p.name), h('span', { class: 'pt' }, score),
        p.lives ? h('span', { class: 'lives', title: t('play.lives') }, '♥'.repeat(Math.max(0, p.lives))) : null,
        game.mode === 'buzzer' ? h('span', { class: 'keycap' }, keyName(settings.keys[`buzz${p.buzz}`])) : null,
        badge));
    });
  }

  const fmtMoney = (n) => `${new Intl.NumberFormat(getLang() === 'sv' ? 'sv-SE' : 'en-GB').format(n)} 🪙`;

  function renderHud() {
    const n = game.count();
    const shown = (game.perGame ? game.current.answered : game.idx) + 1;
    let txt = n && !game.perGame ? t('play.question', { n: Math.min(shown, n), total: n })
      : n ? t('play.question', { n: shown, total: n }) : t('play.questionEndless', { n: shown });
    if (game.v.id === 'pubquiz') {
      const r = game.roundOf(game.idx);
      txt = `${t('play.round', { n: r + 1, name: t(PUB_ROUNDS[r].key) })} · ${txt}`;
    }
    if (params.level) txt = `${params.level.n}. ${L(params.level.name)} · ${txt}`;
    hudProgress.textContent = txt;
    renderBoard();
  }

  // ---- timers ----
  // time attack: one clock for the whole game instead of one per question
  const globalClock = () => game.v.id === 'timeattack' || !!(params.level && !params.level.count);
  function tick() {
    if (!alive) return;
    raf = requestAnimationFrame(tick);
    if (paused) return;
    const now = performance.now();
    if (globalClock() && phase !== 'loading' && phase !== 'done') {
      const left = game.timeLeft - (phase === 'asking' ? (now - qStart) / 1000 : 0);
      const secs = Math.max(0, Math.ceil(left));
      if (clock.dataset.secs !== String(secs)) {
        clock.dataset.secs = secs;
        clock.textContent = `⏱ ${secs} s`;
        clock.setAttribute('aria-label', t('play.secondsLeft', { n: secs }));
      }
      clock.classList.add('global');
      clock.classList.toggle('low', left < 10);
      timerBar.firstChild.style.transform = `scaleX(${Math.max(0, Math.min(1, left / (game.v.timeTotal || 90)))})`;
      if (left <= 0 && phase === 'asking') {
        game.timeLeft = 0;
        timeout(true);
      }
      return;
    }
    if (phase === 'asking' && qTime > 0) {
      const left = qTime - (now - qStart) / 1000;
      timerBar.firstChild.style.transform = `scaleX(${Math.max(0, left / qTime)})`;
      clock.textContent = Math.max(0, Math.ceil(left));
      const low = left < Math.min(5, qTime / 3);
      timerBar.classList.toggle('low', low);
      clock.classList.toggle('low', low);
      app.audio.setIntensity(low ? 1 : 0);
      if (Math.ceil(left) !== tick.lastSec && low && left > 0) app.sfx('tick');
      tick.lastSec = Math.ceil(left);
      if (left <= 0) timeout(false);
    } else if (phase === 'buzzing' && buzzer && buzzer.player != null) {
      const left = (buzzer.until - now) / 1000;
      clock.textContent = Math.max(0, Math.ceil(left));
      if (left <= 0) buzzAnswer(buzzer.player, null);
    } else if (phase !== 'asking') {
      timerBar.classList.remove('low');
      clock.classList.remove('low');
    }
  }

  function timeLeftFrac() {
    if (!qTime) return 0.5;
    return Math.max(0, 1 - (performance.now() - qStart) / 1000 / qTime);
  }

  // ---- question flow ----
  async function nextQuestion() {
    if (!alive) return;
    pending = null; buzzer = null; hintUsed = false; audienceShown = false;
    answers = new Map();
    cpuTimers.forEach(clearTimeout); cpuTimers = [];
    await game.ensureMore();
    const prevTurn = game.turn;
    q = game.next();
    if (!q) return end();
    // pass & play: hand the device over
    const humans = game.humans.length;
    if (game.mode === 'hotseat' && humans > 1 && !demo && (game.idx === 0 || !game.perGame || prevTurn !== game.turn || game.current.answered === 0)) {
      if (!(game.perGame && game.current.answered > 0)) await passDevice(game.current);
      if (!alive) return;
    }
    renderQuestion();
  }

  function passDevice(p) {
    return new Promise((resolve) => {
      phase = 'pass';
      renderBoard();
      const close = app.modal(() => h('div', { class: 'pass' },
        h('p', {}, t('play.passTo')), h('div', { class: 'who' }, p.name),
        h('button', { class: 'btn big', type: 'button', onclick: () => { close(); } }, t('play.ready'))), { onClose: resolve });
      app.sfx('whoosh');
      later(() => document.querySelector('.overlay .pass .btn')?.focus(), 50);
    });
  }

  function showMedia(kind) {
    media.classList.toggle('gone', kind === 'map');
    media.classList.toggle('splash', kind === 'splash');
    root.classList.toggle('mapmode', kind === 'map');
  }

  async function renderQuestion() {
    phase = 'asking';
    clear(answerBox); clear(tools); clear(revealBox); clear(mapTools);
    mapHint.classList.add('hidden');
    renderHud();
    const cat = q.cat || 'maps';
    prompt.replaceChildren(h('span', { class: 'catchip' }, `${CAT_ICONS[cat] || '❓'} ${t(`cat.${cat}`)}`), L(q.prompt));
    app.sfx('pop');
    map.reset();

    // stage
    if (q.mode === 'pin' || q.mode === 'country' || (q.map && !q.media)) {
      showMedia('map');
      map.fit(q.map && q.map.bbox, { padding: 20 });
      if (q.map && q.map.highlight) map.highlight(q.map.highlight, q.map.color);
    } else if (q.media) {
      showMedia('media');
      clear(media);
      if (q.media.kind === 'flag') media.append(h('img', { class: 'flag', src: flagURL(q.media.code), alt: '?' }));
      else if (q.media.kind === 'shape') media.innerHTML = await shapeSVG(q.media.code);
      else if (q.media.kind === 'image') {
        media.append(h('img', { class: 'photo', src: q.media.src, alt: '' }));
        loadCredits().then((cr) => {
          const c = cr[q.media.credit];
          if (c && q && q.media) media.append(h('div', { class: 'credit' }, `📷 ${c.artist || '?'} · ${c.license || ''} · Wikimedia Commons`));
        });
      }
    } else {
      showMedia('splash');
      clear(media);
      media.append(h('div', { class: 'splash-char', html: characterSVG(hostChar === 'atlas' || Math.random() < 0.5 ? 'globby' : 'atlas', { mood: 'thinking' }) }));
    }
    if (q.mode === 'pin' || q.mode === 'country') {
      mapHint.textContent = t(q.mode === 'pin' ? 'play.placePin' : 'play.clickCountry');
      mapHint.classList.remove('hidden');
    }

    // answers
    const answerer = currentAnswerer();
    if (q.mode === 'choice') renderOptions();
    else if (q.mode === 'multi') answerBox.multi = multiBox(answerBox, q, { onConfirm: (picks) => humanAnswer({ picks }), onToggle: () => app.sfx('pin') });
    else if (q.mode === 'number') renderNumber();
    else renderMapAnswer();

    // tools: hint / lifelines
    if (game.v.lifelines) renderLifelines();
    else if (!demo && answerer != null && game.players[answerer].hints > 0 && game.mode !== 'buzzer') {
      tools.append(h('button', { class: 'btn secondary', type: 'button', id: 'hintbtn', onclick: () => hint() }, '💡 ', t('play.hints', { n: game.players[answerer].hints })));
    }

    qTime = game.mode === 'buzzer' ? q.timeLimit + 10 : game.questionTime(q);
    qStart = performance.now();
    timerBar.firstChild.style.transform = 'scaleX(1)';
    if (!qTime && !globalClock()) clock.textContent = '';

    if (game.mode === 'buzzer') {
      phase = 'buzzing';
      buzzer = { player: null, locked: new Set() };
      setOptionsEnabled(false);
      mapHint.textContent = t('play.buzzPrompt', { keys: game.players.map((p) => keyName(settings.keys[`buzz${p.buzz}`])).join(' / ') });
      mapHint.classList.remove('hidden');
      if (demo) later(() => buzz(Math.floor(Math.random() * game.players.length)), 1500 + Math.random() * 2000);
      return;
    }
    // computer players (and demo auto-players)
    game.players.forEach((p, i) => {
      if (p.human && !p.auto) return;
      if (p.out || p.done) return;
      if (game.mode === 'hotseat' && i !== game.turn) return;
      const { ans, delay } = cpuAnswer(p, q, p.human ? 1 : game.diffMul, game.centres, neighbours());
      cpuTimers.push(later(() => {
        if (phase !== 'asking') return;
        if (p.auto && q.mode !== 'choice') previewAuto(ans);
        submit(i, ans);
      }, demo ? Math.min(delay, 2500) + 600 : delay));
    });
    if (!demo) focusFirst();
  }

  function neighbours() { return {}; }

  function previewAuto(ans) {
    if (q.mode === 'pin' && ans.lat != null) map.placePin(ans.lat, ans.lon);
    if (q.mode === 'multi' && ans.picks) answerBox.multi?.show(ans.picks);
    if (q.mode === 'number' && pending !== undefined) { /* slider jumps on reveal */ }
  }

  function currentAnswerer() {
    if (game.mode === 'hotseat') return game.turn;
    if (game.mode === 'buzzer') return buzzer ? buzzer.player : null;
    return game.players.findIndex((p) => p.human);
  }

  function focusFirst() { later(() => answerBox.querySelector('button:not([disabled]), input')?.focus({ preventScroll: true }), 30); }

  function renderOptions() {
    const flags = q.options.some((o) => o.flag);
    const box = h('div', { class: `options ${flags ? 'flags' : ''}` });
    q.options.forEach((o, i) => {
      const content = o.flag
        ? [h('img', { class: 'oflag', src: flagURL(o.flag), alt: `${i + 1}` })]
        : [o.image ? h('img', { class: 'oimg', src: o.image, alt: '' }) : null, h('span', {}, L(o.text))];
      box.append(h('button', { class: `opt ${o.flag ? 'flagopt' : ''}`, type: 'button', dataset: { i },
        onclick: () => humanAnswer({ choice: i }), onmouseenter: () => app.sfx('hover') },
      h('span', { class: 'k' }, i + 1), ...content, h('span', { class: 'who' })));
    });
    answerBox.append(box);
  }

  function setOptionsEnabled(on) { answerBox.querySelectorAll('.opt').forEach((b) => { b.disabled = !on; }); }

  function renderNumber() {
    const n = q.number;
    const unit = n.unit;
    const isLog = n.log;
    let lo = n.min, hi = n.max;
    if (n.hintMin) { lo = n.hintMin; hi = n.hintMax; }
    const toSlider = (v) => (isLog ? Math.log(Math.max(v, 1)) : v);
    const fromSlider = (s) => (isLog ? Math.exp(s) : s);
    const mid = isLog ? Math.sqrt(lo * hi) : (lo + hi) / 2;
    const range = h('input', { type: 'range', min: toSlider(lo), max: toSlider(hi), step: 'any', value: toSlider(mid), 'aria-label': t('play.estimate') });
    const val = h('div', { class: 'val' });
    const show = () => {
      const v = fromSlider(Number(range.value));
      pending = { number: niceRound(v, unit) };
      val.textContent = unit === 'people' ? fmtUnit('pop', pending.number) : unit === 'year' ? String(Math.round(v))
        : unit === 'none' ? fmtUnit('n', pending.number) : fmtUnit(unit, pending.number);
    };
    range.addEventListener('input', show);
    show();
    const step = (dir) => {
      const span = Number(range.max) - Number(range.min);
      range.value = String(Math.min(Number(range.max), Math.max(Number(range.min), Number(range.value) + dir * span / 100)));
      show();
    };
    answerBox.append(h('div', { class: 'numbox' }, h('label', {}, t('play.estimate'), ' ', unitLabel(unit)), val, range,
      h('div', { class: 'row' },
        h('button', { class: 'btn secondary', type: 'button', onclick: () => step(-1) }, '−'),
        h('button', { class: 'btn', type: 'button', onclick: () => humanAnswer(pending) }, t('play.confirm')),
        h('button', { class: 'btn secondary', type: 'button', onclick: () => step(1) }, '+'))));
    answerBox.stepNumber = step;
  }

  function niceRound(v, unit) {
    if (unit === 'year' || unit === 'c') return Math.round(v);
    const mag = 10 ** Math.max(0, Math.floor(Math.log10(Math.abs(v) || 1)) - 1);
    return Math.round(v / mag) * mag;
  }

  function renderMapAnswer() {
    const confirm = h('button', { class: 'btn big', type: 'button', disabled: true, onclick: () => pending && humanAnswer(pending) }, '📍 ', t('play.confirm'));
    answerBox.append(h('div', { class: 'grid' }, confirm));
    if (game.mode === 'buzzer') return;
    if (demo) return;
    map.ask(q.mode, (ans) => {
      pending = ans;
      confirm.disabled = false;
      app.sfx('pin');
    });
    answerBox.confirmBtn = confirm;
  }

  function renderLifelines() {
    const p = game.players[currentAnswerer()];
    const ll = p.lifelines;
    const mk = (key, ico, f) => h('button', { class: 'btn secondary', type: 'button', disabled: !ll[key] || q.mode !== 'choice', onclick: (e) => { ll[key] = false; e.currentTarget.disabled = true; app.sfx('fifty'); f(); } }, ico, ' ', t(`play.lifeline.${key}`));
    tools.append(
      mk('fifty', '½', () => removeWrong(2)),
      mk('audience', '👥', () => audience()),
      mk('phone', '📞', () => phone()),
      p.ladder >= 0 ? h('button', { class: 'btn good', type: 'button', onclick: () => walkAway() }, '🏃 ', t('play.walkAway', { n: fmtMoney(LADDER[p.ladder]) })) : '');
    const lad = h('div', { class: 'ladder card' });
    for (let i = LADDER.length - 1; i >= 0; i--) {
      lad.append(h('div', { class: `${SAFE.includes(i) ? 'safe' : ''} ${i === p.ladder + 1 ? 'cur' : ''} ${i <= p.ladder ? 'done' : ''}` }, h('span', {}, i + 1), h('span', {}, fmtMoney(LADDER[i]))));
    }
    tools.append(lad);
  }

  function removeWrong(n) {
    const isRight = (i) => (q.mode === 'multi' ? q.answers.includes(i) : i === q.correct);
    const wrong = shuffle([...answerBox.querySelectorAll('.opt')].filter((b) => !isRight(Number(b.dataset.i)) && !b.classList.contains('gone')));
    wrong.slice(0, n).forEach((b) => {
      const i = Number(b.dataset.i);
      if (answerBox.multi && answerBox.multi.picks.includes(i)) answerBox.multi.toggle(i);
      b.classList.add('gone');
    });
  }

  function audience() {
    if (audienceShown) return;
    audienceShown = true;
    const opts = [...answerBox.querySelectorAll('.opt')].filter((b) => !b.classList.contains('gone'));
    const skill = Math.max(0.35, 0.9 - (q.difficulty - 1) * 0.1);
    let shares = opts.map((b) => (Number(b.dataset.i) === q.correct ? skill * 100 : Math.random() * (1 - skill) * 100));
    const sum = shares.reduce((a, b) => a + b, 0);
    shares = shares.map((s) => Math.round((s / sum) * 100));
    opts.forEach((b, i) => {
      const bar = h('span', { class: 'audience', style: { width: '0%' } });
      b.append(bar, h('small', { style: { marginLeft: 'auto' } }, `${shares[i]}%`));
      requestAnimationFrame(() => { bar.style.width = `${shares[i]}%`; });
    });
  }

  function phone() {
    const sure = Math.max(0.4, 0.95 - (q.difficulty - 1) * 0.09);
    const right = Math.random() < sure;
    const opts = q.options.map((_, i) => i).filter((i) => !answerBox.querySelector(`.opt[data-i="${i}"]`)?.classList.contains('gone'));
    const choice = right ? q.correct : pick(opts.filter((i) => i !== q.correct)) ?? q.correct;
    const pct = Math.round((right ? sure : 1 - sure) * 100 * (0.8 + Math.random() * 0.2));
    host?.say(t('play.atlasSays', { p: pct, a: L(q.options[choice].text) }), 5000);
    host?.setMood('thinking');
  }

  function walkAway() {
    const p = game.players[currentAnswerer()];
    p.done = true;
    phase = 'reveal';
    app.sfx('coin');
    afterReveal(true);
  }

  function hint() {
    const i = currentAnswerer();
    const p = game.players[i];
    if (!p || p.hints <= 0 || hintUsed || phase !== 'asking') return;
    p.hints--;
    hintUsed = true;
    app.sfx('hint');
    const btn = tools.querySelector('#hintbtn');
    if (btn) { btn.disabled = true; btn.lastChild.textContent = t('play.hints', { n: p.hints }); }
    if (q.mode === 'choice') removeWrong(q.options.length > 3 ? 2 : 1);
    else if (q.mode === 'multi') removeWrong(Math.max(1, Math.ceil((q.options.length - q.pick) / 2)));
    else if (q.mode === 'pin') {
      if (q.reveal && q.reveal.highlight && q.reveal.highlight.length) map.highlight(q.reveal.highlight.slice(0, 1));
      const tg = q.target;
      map.fit([tg.lon - 9 - Math.random() * 6, tg.lat - 6 - Math.random() * 4, tg.lon + 9 + Math.random() * 6, tg.lat + 6 + Math.random() * 4]);
    } else if (q.mode === 'country') {
      const c = meta.countries.find((x) => x.code === q.targetCode);
      if (c) {
        const d = 14 + Math.random() * 8;
        map.fit([c.lon - d * 1.4, c.lat - d, c.lon + d * 1.4, c.lat + d]);
        mapHint.textContent = `💡 ${L(meta.continentNames[c.continent]) || c.continent}`;
      }
    } else if (q.mode === 'number') {
      q.number.hintMin = Math.max(q.number.min, q.number.value / (2 + Math.random()));
      q.number.hintMax = Math.min(q.number.max, q.number.value * (2 + Math.random()));
      if (q.number.unit === 'year') { q.number.hintMin = q.number.value - 40; q.number.hintMax = q.number.value + 40; }
      clear(answerBox);
      renderNumber();
    }
  }

  function humanAnswer(ans) {
    if (!ans || paused) return;
    if (phase === 'buzzing' && buzzer && buzzer.player != null) { buzzAnswer(buzzer.player, ans); return; }
    if (phase !== 'asking') return;
    const i = currentAnswerer();
    if (i < 0 || game.players[i].auto) return;
    app.sfx('select');
    if (q.mode === 'choice') answerBox.querySelector(`.opt[data-i="${ans.choice}"]`)?.classList.add('selected');
    submit(i, ans);
  }

  function submit(i, ans) {
    if (answers.has(i) || phase !== 'asking') return;
    answers.set(i, { ans, frac: timeLeftFrac() });
    if (q.mode === 'choice' && game.mode === 'cpu' && !game.players[i].human) app.sfx('tock');
    renderBoard();
    // everyone who should answer has answered?
    const need = game.players.map((p, k) => k).filter((k) => {
      const p = game.players[k];
      if (p.out || p.done) return false;
      if (game.mode === 'hotseat') return k === game.turn;
      return true;
    });
    const humanDone = need.filter((k) => game.players[k].human).every((k) => answers.has(k));
    if (humanDone) {
      // the computer players lock in their answers now
      game.players.forEach((p, k) => {
        if (!p.human && need.includes(k) && !answers.has(k)) {
          const { ans: a } = cpuAnswer(p, q, game.diffMul, game.centres, neighbours());
          answers.set(k, { ans: a, frac: Math.random() * 0.5 });
        }
      });
      reveal();
    }
  }

  function timeout(global) {
    if (phase !== 'asking') return;
    app.sfx('timeout');
    if (global) {
      game.timeUp();
      if (game.perGame && !game.over) { phase = 'reveal'; afterReveal(true); return; }
      end();
      return;
    }
    // unanswered humans get nothing
    reveal(true);
  }

  // ---- buzzer party ----
  function buzz(i) {
    if (phase !== 'buzzing' || !buzzer || buzzer.player != null || buzzer.locked.has(i)) return;
    buzzer.player = i;
    buzzer.until = performance.now() + 8000;
    app.sfx('buzzer');
    mapHint.textContent = t('play.buzzed', { name: game.players[i].name });
    setOptionsEnabled(true);
    if (q.mode !== 'choice') map.ask(q.mode, (ans) => { pending = ans; if (answerBox.querySelector('.btn.big')) answerBox.querySelector('.btn.big').disabled = false; app.sfx('pin'); });
    renderBoard();
    if (demo || game.players[i].auto) {
      const { ans } = cpuAnswer({ skill: 0.8 }, q, 1, game.centres, {});
      later(() => buzzAnswer(i, ans), 1200);
    }
  }

  function buzzAnswer(i, ans) {
    if (phase !== 'buzzing' || !buzzer || buzzer.player !== i) return;
    const res = ans ? grade(q, ans, 1, game.centres) : { correct: false, points: 0 };
    const p = game.players[i];
    if (res.correct) {
      answers.set(i, { ans, frac: 1, res });
      phase = 'asking';
      reveal();
      return;
    }
    // wrong: −50 and locked out
    app.sfx('wrong');
    p.score = Math.max(0, p.score - 50);
    buzzer.locked.add(i);
    answers.set(i, { ans, frac: 0, res: { correct: false, points: -50 } });
    if (ans && ans.choice != null) answerBox.querySelector(`.opt[data-i="${ans.choice}"]`)?.classList.add('gone');
    buzzer.player = null;
    setOptionsEnabled(false);
    mapHint.textContent = t('play.buzzPrompt', { keys: game.players.filter((_, k) => !buzzer.locked.has(k)).map((x) => keyName(settings.keys[`buzz${x.buzz}`])).join(' / ') });
    renderBoard();
    if (buzzer.locked.size >= game.players.length) { phase = 'asking'; reveal(true); }
  }

  // ---- reveal ----
  function reveal(timedOut = false) {
    if (phase !== 'asking') return;
    phase = 'reveal';
    cpuTimers.forEach(clearTimeout); cpuTimers = [];
    app.audio.setIntensity(0);
    map.stopAsking();
    mapHint.classList.add('hidden');
    const me = currentAnswerer();
    let myRes = null;
    let anyRight = false;
    game.players.forEach((p, i) => {
      const a = answers.get(i);
      if (game.mode === 'buzzer') {
        if (a && a.res && a.res.correct) { p.score += 100; p.correct++; p.answered++; anyRight = true; }
        return;
      }
      const shouldAnswer = !(p.out || p.done) && (game.mode !== 'hotseat' || i === game.turn);
      if (!shouldAnswer) return;
      const res = a ? grade(q, a.ans, a.frac, game.centres) : { correct: false, points: 0, accuracy: 0, timeout: true };
      const pts = game.apply(p, q, res);
      res.awarded = pts;
      if (a) a.res = { ...res, points: pts }; else answers.set(i, { ans: null, res: { ...res, points: 0 } });
      if (i === me) myRes = res;
      if (res.correct) anyRight = true;
    });

    // options colouring + who answered what
    if (q.mode === 'choice') {
      answerBox.querySelectorAll('.opt').forEach((b) => {
        const i = Number(b.dataset.i);
        b.disabled = true;
        if (i === q.correct) b.classList.add('right');
        else if (b.classList.contains('selected')) b.classList.add('wrong');
      });
      if (game.players.length > 1) {
        game.players.forEach((p, k) => {
          const a = answers.get(k);
          if (!a || !a.ans || a.ans.choice == null) return;
          const who = answerBox.querySelector(`.opt[data-i="${a.ans.choice}"] .who`);
          if (who) who.append(h('span', { title: p.name, html: p.char ? characterSVG(p.char, { animated: false }) : '' }, p.char ? '' : p.name.slice(0, 1)));
        });
      }
    }

    if (q.mode === 'multi') {
      const a = answers.get(me);
      revealMulti(answerBox, q, a && a.ans ? a.ans.picks : []);
    }

    // map reveal
    const r = q.reveal || {};
    const hasMap = q.mode === 'pin' || q.mode === 'country' || (r.bbox && r.bbox.length) || (r.markers && r.markers.length) || (r.highlight && r.highlight.length);
    if (hasMap) {
      showMedia('map');
      const myAns = answers.get(me) && answers.get(me).ans;
      map.reveal(q, { guess: q.mode === 'pin' ? myAns : null, correctCode: q.targetCode, wrongCode: q.mode === 'country' && myAns ? myAns.code : null });
      // other players' pins
      if (q.mode === 'pin') {
        game.players.forEach((p, k) => {
          const a = answers.get(k);
          if (k !== me && a && a.ans && a.ans.lat != null) map.marker(a.ans.lat, a.ans.lon, { label: { en: p.name, sv: p.name }, kind: 'city', cls: 'other' });
        });
      }
    }

    // verdict
    const ok = myRes ? myRes.correct : anyRight;
    const tm = timedOut && (!myRes || myRes.timeout);
    // remembered for the results screen's "what you learned" list
    q.outcome = { ok: !!ok, timeout: !!tm, who: game.mode === 'hotseat' && game.humans.length > 1 ? game.players[me]?.name : null };
    const title = tm ? t('play.timeout') : ok ? t('play.correct') : t('play.wrong');
    let detail = [];
    if (myRes && myRes.distance != null) detail.push(t('play.distance', { d: QuizMap.distanceText(myRes.distance) }));
    if (myRes && game.mode !== 'buzzer') {
      const shownPts = myRes.awarded ?? myRes.points;
      if (shownPts > 0) detail.push(t('play.points', { n: shownPts }));
      const p = game.players[me];
      if (p && p.streak >= 3 && game.v.scoring === 'standard') detail.push(t('play.streak', { n: p.streak, m: p.streak >= 5 ? 2 : 1.5 }));
    }
    if (q.mode === 'multi' && myRes && !myRes.timeout) detail.unshift(t('play.hits', { c: myRes.hits || 0, n: q.pick }));
    if (q.mode === 'number') {
      const a = answers.get(me);
      if (a && a.ans) detail.unshift(`${t('play.yourGuess')}: ${fmtNum(a.ans.number)}`);
    }
    const answerText = q.mode === 'choice' ? L(q.options[q.correct].text) : L(r.answer) || (q.number ? fmtNum(q.number.value) : '');
    revealBox.replaceChildren(h('div', { class: `reveal ${ok ? 'ok' : 'no'}` },
      h('h3', {}, ok ? '✅' : tm ? '⏰' : '❌', ' ', title),
      answerText ? h('div', {}, h('b', {}, t('play.answerWas', { a: answerText }))) : null,
      detail.length ? h('div', { class: 'pts' }, detail.join(' · ')) : null,
      r.fact ? h('div', { class: 'fact' }, '💡 ', L(r.fact)) : null,
      h('div', { class: 'tools' },
        h('button', { class: 'btn', type: 'button', id: 'nextbtn', onclick: () => afterReveal() }, t('play.next'), ' ➜'),
        hasMap && settings.labelsAfter === false ? h('button', { class: 'btn secondary', type: 'button', onclick: () => map.setLabels(!map.labels) }, t('play.mapLabels')) : null)));
    later(() => { revealBox.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); if (!demo) revealBox.querySelector('#nextbtn')?.focus({ preventScroll: true }); }, 60);

    // sound, characters
    if (ok) {
      app.sfx('correct');
      const p = game.players[me];
      if (p && p.streak > 0 && p.streak % 5 === 0) { app.sfx('streak'); confetti(50); }
    } else app.sfx('wrong');
    if (host) {
      const cpuRight = game.players.some((p, k) => !p.human && answers.get(k)?.res?.correct);
      if (hostChar === 'atlas') {
        host.setMood(ok ? 'happy' : 'sad');
        if (Math.random() < 0.6) host.say(sayFrom('atlas', ok ? 'cheers' : 'groans'), 3000);
      } else {
        host.setMood(cpuRight ? (ok ? 'surprised' : 'celebrate') : 'sad');
        host.say(sayFrom(hostChar, cpuRight ? 'taunts' : 'groans'), 3000);
      }
    }
    renderHud();
    const fast = globalClock();
    if (demo) later(() => afterReveal(), 4200);
    else if (fast) later(() => afterReveal(), ok ? 900 : 1800);
  }

  const fmtNum = (v) => {
    const u = q.number ? q.number.unit : 'n';
    if (u === 'people') return fmtUnit('pop', v);
    if (u === 'year') return String(Math.round(v));
    if (u === 'none') return fmtUnit('n', v);
    return fmtUnit(u, v);
  };

  function afterReveal(force) {
    if (phase !== 'reveal' && !force) return;
    if (phase === 'transition') return;
    phase = 'transition';
    host?.setMood('idle');
    game.advance();
    if (game.over) { end(); return; }
    nextQuestion();
  }

  // ---- end ----
  function end() {
    if (phase === 'done') return;
    phase = 'done';
    cpuTimers.forEach(clearTimeout);
    if (game.q && !game.history.includes(game.q) && answers.size) game.history.push(game.q);
    if (demo) { app.demo.next(); return; }
    app.show('results', { game, level: params.level, params });
  }

  // ---- pause ----
  function pause() {
    if (paused || phase === 'done') return;
    paused = true;
    pausedAt = performance.now();
    app.sfx('click');
    app.modal(() => h('div', { class: 'pass' }, h('h2', {}, '⏸ ', t('play.pause')),
      h('button', { class: 'btn big', type: 'button', onclick: () => closeP() }, t('play.resume')),
      h('button', { class: 'btn secondary', type: 'button', onclick: () => { closeP(); alive = false; app.show(params.level ? 'campaign' : 'home'); } }, t('play.quit'))),
    { onClose: () => resume() });
    const closeP = () => document.querySelector('.overlay')?.remove() || resume();
    function resume() {
      if (!paused) return;
      paused = false;
      const d = performance.now() - pausedAt;
      qStart += d;
      if (buzzer && buzzer.until) buzzer.until += d;
    }
    // modal's own close button / Esc call onClose → resume
    const ov = document.querySelector('.overlay');
    if (ov) new MutationObserver((_, obs) => { if (!document.body.contains(ov)) { obs.disconnect(); resume(); } }).observe(document.body, { childList: true });
  }

  // pick questions can have up to 12 options: digits 6–9 work too
  function multiKey(i) {
    const b = answerBox.querySelector(`.opt[data-i="${i}"]`);
    if (b && !b.disabled && !b.classList.contains('gone')) answerBox.multi?.toggle(i);
  }

  // ---- keys ----
  function onKey(action, e) {
    if (demo) { app.demo.stop(); return true; }
    const digit = /^(?:Digit|Numpad)([6-9])$/.exec(e && e.code || '');
    if (digit && !action && phase === 'asking' && q && q.mode === 'multi') { multiKey(Number(digit[1]) - 1); return true; }
    if (phase === 'buzzing' && game.mode === 'buzzer') {
      const bi = game.players.findIndex((p) => settings.keys[`buzz${p.buzz}`] === e.code);
      if (bi >= 0 && buzzer.player == null) { buzz(bi); return true; }
    }
    if (action && action.startsWith('answer') && (phase === 'asking' || (phase === 'buzzing' && buzzer && buzzer.player != null))) {
      const i = Number(action.slice(6)) - 1;
      if (q.mode === 'multi') { multiKey(i); return true; }
      if (q.mode === 'choice' && i < q.options.length) {
        const b = answerBox.querySelector(`.opt[data-i="${i}"]`);
        if (b && !b.disabled && !b.classList.contains('gone')) humanAnswer({ choice: i });
      }
      return true;
    }
    if (action === 'confirm') {
      if (phase === 'reveal') { afterReveal(); return true; }
      if (q && q.mode === 'multi' && phase === 'asking') {
        if (answerBox.multi && answerBox.multi.picks.length === q.pick) { answerBox.multi.submit(); return true; }
        return false; // Enter on a focused option ticks it
      }
      if (q && q.mode !== 'choice' && pending) { humanAnswer(pending); return true; }
      return false; // let a focused button handle Enter
    }
    if (action === 'hint') { hint(); return true; }
    if (action === 'labels') { map.setLabels(!map.labels); return true; }
    if (action === 'pause') { pause(); return true; }
    if (q && q.mode === 'number' && phase === 'asking' && (action === 'left' || action === 'right')) {
      answerBox.stepNumber?.(action === 'left' ? -1 : 1); return true;
    }
    if (phase === 'asking' && q && (q.mode === 'choice' || q.mode === 'multi') && ['up', 'down', 'left', 'right'].includes(action)) {
      const btns = [...answerBox.querySelectorAll('.opt:not(.gone)')];
      const i = btns.indexOf(document.activeElement);
      const d = action === 'down' || action === 'right' ? 1 : -1;
      btns[(i + d + btns.length) % btns.length]?.focus();
      return true;
    }
    return false;
  }

  async function startGame() {
    clock.textContent = '';
    prompt.textContent = t('common.loading');
    try {
      map = app.getMap();
      await map.ready;
      await game.load();
    } catch (err) {
      console.error(err);
      prompt.textContent = t('common.error', { e: err.message });
      answerBox.append(h('button', { class: 'btn', type: 'button', onclick: () => app.show('home') }, t('result.menu')));
      return;
    }
    if (!alive) return;
    host = mountCharacter(hostEl, hostChar, { mood: 'idle' });
    if (params.level && params.level.boss) host.say(sayFrom(hostChar, 'taunts'), 3500);
    // pub quiz jokers
    if (game.v.id === 'pubquiz' && !demo) {
      for (const p of game.players) {
        if (!p.human) { p.joker = Math.floor(Math.random() * 4); continue; }
        // eslint-disable-next-line no-await-in-loop
        p.joker = await chooseJoker(p);
        if (!alive) return;
      }
    }
    // time attack: explain the rules before the clock starts
    if (globalClock() && !demo) {
      await timeAttackRules();
      if (!alive) return;
    }
    raf = requestAnimationFrame(tick);
    nextQuestion();
  }

  function timeAttackRules() {
    return new Promise((resolve) => {
      const n = game.timeLeft || game.v.timeTotal || 90;
      const close = app.modal(() => h('div', { class: 'pass rules' }, h('h2', {}, '⏱ ', t('play.taTitle')),
        h('p', {}, h('b', {}, t('play.taRules', { n }))),
        h('p', {}, t('play.taBonus')),
        h('p', {}, t('play.taAuto')),
        h('button', { class: 'btn big', type: 'button', onclick: () => close() }, t('play.taStart'))), { onClose: resolve });
      later(() => document.querySelector('.overlay .rules .btn')?.focus(), 50);
    });
  }

  function chooseJoker(p) {
    return new Promise((resolve) => {
      let choice = 3;
      const close = app.modal(() => h('div', { class: 'pass' }, h('h2', {}, `🃏 ${p.name}`), h('p', {}, t('play.joker')),
        h('div', { class: 'segs', style: { justifyContent: 'center' } }, PUB_ROUNDS.map((r, i) => h('button', { class: 'seg', type: 'button', onclick: () => { choice = i; close(); } }, `${i + 1}. ${t(r.key)}`)))),
      { onClose: () => resolve(choice) });
    });
  }

  const music = params.level ? (params.level.n === 100 ? 'kraken' : params.level.boss ? 'boss' : params.level.n) : (game.v.id === 'millionaire' ? 'boss' : 1 + Math.floor(Math.random() * 99));
  return {
    el, params, music, game,
    mounted() { startGame(); },
    onKey,
    cleanup() {
      alive = false;
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      cpuTimers.forEach(clearTimeout);
      app.audio.setIntensity(0);
      host?.destroy();
      if (map) map.reset();
    },
  };
}
