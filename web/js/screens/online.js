// Online rooms: create or join a room by code, a lobby where the host picks
// the rules, then everyone answers the same questions at the same time. The
// server is authoritative; the client follows its state over Server-Sent
// Events and posts answers.
import { h, clear, flagURL, toast, confetti } from '../dom.js';
import { t, L, fmtUnit, unitLabel } from '../i18n.js';
import { settings, saveSettings } from '../settings.js';
import { api } from '../api.js';
import { QuizMap, shapeSVG } from '../map.js';
import { CHARACTERS, characterSVG } from '../characters.js';
import { multiBox, revealMulti } from '../multi.js';

const SESSION = 'geoquiz.room';
const AVATARS = CHARACTERS.filter((c) => c.role !== 'boss').map((c) => c.id);

// What the server says when it refuses (internal/rooms), as text keys.
const PROBLEMS = {
  'no such room': 'noRoom', 'the room is full': 'full', 'too many rooms, try again later': 'tooMany', 'only the host can do that': 'notHost',
  'not a player in this room': 'notPlayer', 'not possible right now': 'notNow', 'that name is taken in this room': 'nameTaken', 'slow down': 'slow',
};
const problem = (e) => (PROBLEMS[e.message] ? t(`online.error.${PROBLEMS[e.message]}`) : t('common.error', { e: e.message }));

export function onlineScreen(app, params = {}) {
  const root = h('div', { class: 'lobby' });
  const el = h('div', { class: 'screen online' }, root);
  const meta = app.meta;
  let me = null; // {code, token, playerId}
  let es = null;
  let state = null;
  let shownIndex = -1;
  let shownState = '';
  let pending = null;
  let myAnswer = null;
  let timer = 0;
  let alive = true;
  let avatar = settings.avatar && AVATARS.includes(settings.avatar) ? settings.avatar : AVATARS[Math.floor(Math.random() * AVATARS.length)];

  // ---- entry: create or join ----
  function entry(err) {
    clear(root);
    if (!app.cfg.online) {
      root.append(h('div', { class: 'card' }, h('p', {}, t('online.disabled')),
        h('button', { class: 'btn', type: 'button', onclick: () => app.show('home') }, '← ', t('common.back'))));
      return;
    }
    const name = h('input', { type: 'text', maxlength: 20, value: settings.name || '', placeholder: t('common.you'), 'aria-label': t('settings.name') });
    const code = h('input', { type: 'text', maxlength: 6, value: params.join || '', placeholder: 'ABC123', class: 'codeinput', 'aria-label': t('online.code'),
      oninput: (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); } });
    const avs = h('div', { class: 'avatars' });
    const drawAvatars = () => {
      clear(avs);
      for (const id of AVATARS) {
        avs.append(h('button', { class: `av ${id === avatar ? 'on' : ''}`, type: 'button', 'aria-label': id,
          onclick: () => { avatar = id; saveSettings({ avatar: id }); app.sfx('select'); drawAvatars(); }, html: characterSVG(id, { animated: false }) }));
      }
    };
    drawAvatars();
    const getName = () => {
      const n = name.value.trim() || t('common.you');
      saveSettings({ name: name.value.trim() });
      return n;
    };
    const create = async () => {
      try {
        const r = await api.createRoom({ name: getName(), avatar, settings: { variant: 'classic', difficulty: settings.difficulty || 3, scope: { type: 'world', value: '' }, strict: !!settings.strict, count: 10 } });
        connect(r);
      } catch (e) { toast(problem(e), 'bad'); app.sfx('wrong'); }
    };
    const join = async () => {
      const c = code.value.trim();
      if (c.length < 4) { code.focus(); return; }
      try { connect(await api.joinRoom(c, { name: getName(), avatar })); } catch (e) { toast(problem(e), 'bad'); app.sfx('wrong'); }
    };
    root.append(h('h2', { style: { fontSize: '2.2rem' } }, '🌐 ', t('online.title')),
      err ? h('div', { class: 'card bad' }, err) : '',
      h('div', { class: 'card' }, h('label', {}, t('settings.name')), name, avs),
      h('div', { class: 'grid2' },
        h('div', { class: 'card' }, h('h3', {}, '✨ ', t('online.create')), h('button', { class: 'btn big', type: 'button', onclick: create }, t('online.create'))),
        h('div', { class: 'card' }, h('h3', {}, '🔑 ', t('online.join')), h('label', {}, t('online.code')), code,
          h('button', { class: 'btn big', type: 'button', onclick: join }, t('online.joinBtn')))),
      h('div', { class: 'actions' }, h('button', { class: 'btn secondary', type: 'button', onclick: () => app.show('home') }, '← ', t('common.back'))));
    (params.join ? code : name).focus?.();
  }

  // ---- connection ----
  function connect(r) {
    me = { code: r.code, token: r.token, playerId: r.playerId };
    try { sessionStorage.setItem(SESSION, JSON.stringify(me)); } catch { /* ignore */ }
    history.replaceState(null, '', `?room=${encodeURIComponent(me.code)}`);
    app.sfx('coin');
    listen();
  }

  function listen() {
    if (es) es.close();
    es = new EventSource(`/api/rooms/${encodeURIComponent(me.code)}/events?token=${encodeURIComponent(me.token)}`);
    let lostToast = null;
    es.addEventListener('state', (ev) => {
      if (lostToast) { lostToast = null; }
      try { onState(JSON.parse(ev.data)); } catch (e) { console.error(e); }
    });
    es.onerror = () => {
      if (!alive) return;
      if (es.readyState === EventSource.CLOSED) {
        // room gone or token refused
        fetch(`/api/rooms/${encodeURIComponent(me.code)}`).then((x) => {
          if (x.status === 404) { forget(); entry(t('common.error', { e: '404' })); } else setTimeout(() => alive && listen(), 2000);
        }).catch(() => setTimeout(() => alive && listen(), 3000));
      } else if (!lostToast) { lostToast = true; toast(t('online.lost')); }
    };
  }

  function forget() {
    try { sessionStorage.removeItem(SESSION); } catch { /* ignore */ }
    if (es) es.close();
    es = null;
    me = null;
    history.replaceState(null, '', location.pathname);
  }

  async function action(name, body = {}) {
    try { return await api.roomAction(me.code, name, { token: me.token, ...body }); } catch (e) { toast(problem(e), 'bad'); return null; }
  }

  const isHost = () => state && me && state.host === me.playerId;

  function onState(s) {
    const prev = state;
    state = s;
    if (s.state === 'lobby') { if (shownState !== 'lobby' || changed(prev, s)) lobby(); }
    else if (s.state === 'question') {
      if (shownIndex !== s.index || shownState !== 'question') question();
      else updateQuestion();
    } else if (s.state === 'reveal') {
      if (shownState !== 'reveal' || shownIndex !== s.index) reveal();
      else renderBoard();
    } else if (s.state === 'finished' && shownState !== 'finished') finished();
    else if (s.state === 'finished') finished();
    shownState = s.state;
  }

  const changed = (a, b) => !a || JSON.stringify([a.players, a.settings, a.host]) !== JSON.stringify([b.players, b.settings, b.host]);

  // ---- lobby ----
  function lobby() {
    stopTimer();
    clear(root);
    const st = state.settings;
    const link = `${location.origin}${location.pathname}?room=${state.code}`;
    const players = h('div', { class: 'players' }, state.players.map((p) => h('div', { class: `pscore ${p.online ? '' : 'out'}` },
      h('span', { class: 'av', html: p.avatar ? characterSVG(p.avatar, { animated: false }) : '' }, p.avatar ? '' : p.name.slice(0, 1)),
      h('span', { class: 'nm' }, p.name), p.id === state.host ? h('span', { class: 'badge' }, t('online.host')) : null)));
    root.append(h('h2', { style: { fontSize: '2.2rem' } }, '🌐 ', t('online.title')),
      h('div', { class: 'card center' }, h('p', {}, t('online.share')),
        h('div', { class: 'roomcode', 'aria-label': t('online.code') }, state.code),
        h('div', { class: 'tools' },
          h('button', { class: 'btn secondary', type: 'button', onclick: () => { navigator.clipboard?.writeText(link).then(() => toast('📋 ' + link)); } }, '📋 ', link))),
      h('div', { class: 'card' }, h('h3', {}, '👥 ', `${state.players.length}`), players,
        state.players.length < 2 ? h('p', { class: 'muted' }, t('online.waiting')) : null));

    if (isHost()) {
      const save = (patch) => action('settings', { settings: { ...st, ...patch } });
      const seg = (cur, opts, f) => h('div', { class: 'segs' }, opts.map(([v, label]) => h('button', { class: `seg ${cur === v ? 'on' : ''}`, type: 'button', onclick: () => { app.sfx('select'); f(v); } }, label)));
      const variants = meta.variants.filter((v) => (meta.onlineVariants || []).includes(v.id));
      const scopeSel = h('select', { 'aria-label': t('setup.scope'), onchange: (e) => { const [type, value] = e.target.value.split(':'); save({ scope: { type, value } }); } },
        h('option', { value: 'world:' }, `🌍 ${t('setup.scope.world')}`),
        meta.continents.map((c) => h('option', { value: `continent:${c}` }, L(meta.continentNames[c]))),
        meta.regions.map((r) => h('option', { value: `region:${r}` }, L(meta.regionNames[r]))));
      scopeSel.value = `${st.scope.type}:${st.scope.value}`;
      root.append(h('div', { class: 'card' }, h('h3', {}, '⚙️ ', t('setup.title')),
        h('div', { class: 'tiles' }, variants.map((v) => h('button', { class: `tile ${st.variant === v.id ? 'on' : ''}`, type: 'button', onclick: () => { app.sfx('select'); save({ variant: v.id }); } },
          h('b', {}, `${v.icon || ''} ${L(v.name)}`), h('small', {}, L(v.desc))))),
        h('div', { class: 'row' }, h('label', {}, t('setup.difficulty')), seg(st.difficulty, meta.difficulties.map((d) => [d.level, L(d.name)]), (v) => save({ difficulty: v }))),
        h('div', { class: 'row' }, h('label', {}, t('setup.scope')), scopeSel),
        st.variant !== 'pubquiz' ? h('div', { class: 'row' }, h('label', {}, t('setup.questions')), seg(st.count, [[5, '5'], [10, '10'], [15, '15'], [20, '20'], [30, '30']], (v) => save({ count: v }))) : null,
        h('div', { class: 'row' }, h('label', {}, t('setup.strict')), seg(st.strict, [[true, '✔'], [false, '✖']], (v) => save({ strict: v })))),
      h('div', { class: 'actions' },
        h('button', { class: 'btn big', type: 'button', id: 'startbtn', onclick: () => { app.sfx('go'); action('start', { settings: st }); } }, '🚀 ', t('online.start'))));
    } else {
      const v = meta.variants.find((x) => x.id === st.variant);
      root.append(h('div', { class: 'card center' }, h('h3', {}, `${v ? `${v.icon || ''} ${L(v.name)}` : st.variant}`),
        h('p', {}, L(meta.difficulties.find((d) => d.level === st.difficulty)?.name)), h('p', { class: 'muted pulse' }, t('online.waitHost'))));
    }
    root.append(h('div', { class: 'actions' }, h('button', { class: 'btn secondary', type: 'button', onclick: leave }, '🚪 ', t('online.leave'))));
  }

  async function leave() {
    if (me) await action('leave');
    forget();
    app.show('home');
  }

  // ---- play ----
  let ui = null;
  function playLayout() {
    if (ui) return ui;
    clear(root);
    const media = h('div', { class: 'media' });
    const hint = h('div', { class: 'maphint hidden' });
    const stage = h('div', { class: 'stage' }, app.mapHost, media, hint);
    const progress = h('div', { class: 'progress' });
    const timerBar = h('div', { class: 'timer' }, h('i'));
    const clock = h('div', { class: 'clock' });
    const board = h('div', { class: 'scoreboard' });
    const prompt = h('div', { class: 'prompt', 'aria-live': 'polite' });
    const answers = h('div', { class: 'answers' });
    const status = h('div', { class: 'tools' });
    const revealBox = h('div', { class: 'revealbox' });
    const playEl = h('div', { class: 'play' }, h('div', { class: 'hud' }, progress, timerBar, clock, board), stage,
      h('div', { class: 'panel' }, prompt, answers, status, revealBox));
    root.classList.add('playing');
    root.append(playEl);
    ui = { media, hint, stage, progress, timerBar, clock, board, prompt, answers, status, revealBox, playEl, map: app.getMap() };
    return ui;
  }

  function showMedia(kind) {
    ui.media.classList.toggle('gone', kind === 'map');
    ui.playEl.classList.toggle('mapmode', kind === 'map');
  }

  function renderBoard() {
    if (!ui) return;
    const ps = [...state.players].sort((a, b) => b.score - a.score);
    ui.board.replaceChildren(...ps.map((p) => h('div', { class: `pscore ${p.id === me.playerId ? 'turn' : ''} ${p.online ? '' : 'out'}` },
      h('span', { class: 'av', html: p.avatar ? characterSVG(p.avatar, { animated: false }) : '' }, p.avatar ? '' : p.name.slice(0, 1)),
      h('span', { class: 'nm' }, p.name), h('span', { class: 'pt' }, p.score),
      state.state === 'question' ? h('span', { class: `badge ${p.answered ? '' : 'wait'}` }, p.answered ? '✔' : '…')
        : p.last ? h('span', { class: `badge ${p.last.correct ? '' : 'no'}` }, p.last.correct ? `+${p.last.points}` : '✖') : null)));
    ui.progress.textContent = `${state.round ? `🍻 ${state.round} · ` : ''}${state.index + 1} / ${state.total}`;
  }

  async function question() {
    const q = state.question;
    shownIndex = state.index;
    pending = null;
    myAnswer = null;
    playLayout();
    const { media, hint, prompt, answers, status, revealBox, map } = ui;
    clear(answers); clear(status); clear(revealBox);
    hint.classList.add('hidden');
    renderBoard();
    prompt.replaceChildren(L(q.prompt));
    app.sfx('pop');
    await map.ready;
    if (!alive || state.index !== shownIndex) return;
    map.reset();
    if (q.mode === 'pin' || q.mode === 'country' || (q.map && !q.media)) {
      showMedia('map');
      map.fit(q.map && q.map.bbox, { padding: 20 });
      if (q.map && q.map.highlight) map.highlight(q.map.highlight, q.map.color);
    } else {
      showMedia('media');
      clear(media);
      if (q.media && q.media.kind === 'flag') media.append(h('img', { class: 'flag', src: flagURL(q.media.code), alt: '?' }));
      else if (q.media && q.media.kind === 'shape') media.innerHTML = await shapeSVG(q.media.code);
      else if (q.media && q.media.kind === 'image') media.append(h('img', { class: 'photo', src: q.media.src, alt: '' }));
      else media.append(h('div', { class: 'splash-char', html: characterSVG('globby', { mood: 'thinking' }) }));
    }
    if (q.mode === 'choice') {
      const flags = q.options.some((o) => o.flag);
      answers.append(h('div', { class: `options ${flags ? 'flags' : ''}` }, q.options.map((o, i) => h('button', {
        class: `opt ${o.flag ? 'flagopt' : ''}`, type: 'button', dataset: { i }, onclick: () => send({ choice: i }),
      }, h('span', { class: 'k' }, i + 1), o.flag ? h('img', { class: 'oflag', src: flagURL(o.flag), alt: `${i + 1}` }) : h('span', {}, L(o.text)), h('span', { class: 'who' })))));
    } else if (q.mode === 'multi') {
      answers.multi = multiBox(answers, q, { onConfirm: (picks) => send({ picks }), onToggle: () => app.sfx('pin') });
    } else if (q.mode === 'number') {
      const n = q.number;
      const lo = n.hintMin || n.min;
      const hi = n.hintMax || n.max;
      const toS = (v) => (n.log ? Math.log(Math.max(v, 1)) : v);
      const fromS = (s) => (n.log ? Math.exp(s) : s);
      const range = h('input', { type: 'range', min: toS(lo), max: toS(hi), step: 'any', value: toS(n.log ? Math.sqrt(lo * hi) : (lo + hi) / 2), 'aria-label': t('play.estimate') });
      const val = h('div', { class: 'val' });
      const show = () => {
        const v = fromS(Number(range.value));
        const mag = n.unit === 'year' ? 1 : 10 ** Math.max(0, Math.floor(Math.log10(Math.abs(v) || 1)) - 1);
        pending = { number: Math.round(v / mag) * mag };
        val.textContent = fmtNum(n.unit, pending.number);
      };
      range.addEventListener('input', show);
      show();
      answers.append(h('div', { class: 'numbox' }, h('label', {}, t('play.estimate'), ' ', unitLabel(n.unit)), val, range,
        h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: () => send(pending) }, t('play.confirm')))));
    } else {
      const confirmBtn = h('button', { class: 'btn big', type: 'button', disabled: true, onclick: () => pending && send(pending) }, '📍 ', t('play.confirm'));
      answers.append(h('div', { class: 'grid' }, confirmBtn));
      hint.textContent = t(q.mode === 'pin' ? 'play.placePin' : 'play.clickCountry');
      hint.classList.remove('hidden');
      map.ask(q.mode, (ans) => { pending = ans; confirmBtn.disabled = false; app.sfx('pin'); });
    }
    startTimer(q.timeLimit * 1000, state.remainingMs);
    updateQuestion();
    setTimeout(() => answers.querySelector('button:not([disabled]), input')?.focus({ preventScroll: true }), 30);
  }

  function updateQuestion() {
    if (!ui) return;
    renderBoard();
    const n = state.players.filter((p) => p.answered).length;
    ui.status.replaceChildren(h('span', { class: 'muted' }, t('online.answeredCount', { n, t: state.players.length })));
  }

  async function send(ans) {
    if (myAnswer || !state || state.state !== 'question') return;
    myAnswer = ans;
    app.sfx('click');
    ui.answers.querySelectorAll('button, input').forEach((b) => { b.disabled = true; });
    if (ans.choice != null) ui.answers.querySelector(`.opt[data-i="${ans.choice}"]`)?.classList.add('selected');
    ui.map.stopAsking();
    const r = await action('answer', { index: shownIndex, answer: ans });
    if (!r) { myAnswer = null; ui.answers.querySelectorAll('button, input').forEach((b) => { b.disabled = false; }); }
  }

  function reveal() {
    const q = state.reveal;
    shownIndex = state.index;
    playLayout();
    stopTimer();
    const { answers, revealBox, map, hint, status } = ui;
    clear(status);
    hint.classList.add('hidden');
    map.stopAsking();
    renderBoard();
    const mine = state.players.find((p) => p.id === me.playerId);
    const res = mine && mine.last;
    if (q.mode === 'choice') {
      answers.querySelectorAll('.opt').forEach((b) => {
        const i = Number(b.dataset.i);
        b.disabled = true;
        if (i === q.correct) b.classList.add('right');
        else if (b.classList.contains('selected')) b.classList.add('wrong');
      });
      for (const p of state.players) {
        if (!p.lastAnswer || p.lastAnswer.choice == null) continue;
        const who = answers.querySelector(`.opt[data-i="${p.lastAnswer.choice}"] .who`);
        if (who) who.append(h('span', { title: p.name, html: p.avatar ? characterSVG(p.avatar, { animated: false }) : '' }, p.avatar ? '' : p.name.slice(0, 1)));
      }
    }
    const r = q.reveal || {};
    const hasMap = q.mode === 'pin' || q.mode === 'country' || (r.bbox && r.bbox.length) || (r.markers && r.markers.length) || (r.highlight && r.highlight.length);
    if (hasMap) {
      showMedia('map');
      const myAns = mine && mine.lastAnswer;
      map.reveal(q, { guess: q.mode === 'pin' ? myAns : null, correctCode: q.targetCode, wrongCode: q.mode === 'country' && myAns ? myAns.code : null });
      if (q.mode === 'pin') {
        for (const p of state.players) {
          if (p.id !== me.playerId && p.lastAnswer && p.lastAnswer.lat != null) map.marker(p.lastAnswer.lat, p.lastAnswer.lon, { label: { en: p.name, sv: p.name }, kind: 'city', cls: 'other' });
        }
      }
    }
    if (q.mode === 'multi') revealMulti(answers, q, myAnswer && myAnswer.picks);
    const ok = !!(res && res.correct);
    const answerText = q.mode === 'choice' ? L(q.options[q.correct].text) : L(r.answer) || (q.number ? fmtNum(q.number.unit, q.number.value) : '');
    const detail = [];
    if (res && res.distance) detail.push(t('play.distance', { d: QuizMap.distanceText(res.distance) }));
    if (res && res.points) detail.push(t('play.points', { n: res.points }));
    revealBox.replaceChildren(h('div', { class: `reveal ${ok ? 'ok' : 'no'}` },
      h('h3', {}, ok ? '✅ ' : '❌ ', ok ? t('play.correct') : (res ? t('play.wrong') : t('play.timeout'))),
      answerText ? h('div', {}, h('b', {}, t('play.answerWas', { a: answerText }))) : null,
      detail.length ? h('div', { class: 'pts' }, detail.join(' · ')) : null,
      r.fact ? h('div', { class: 'fact' }, '💡 ', L(r.fact)) : null,
      isHost() ? h('div', { class: 'tools' }, h('button', { class: 'btn', type: 'button', id: 'nextbtn', onclick: () => action('next') }, t('play.next'), ' ➜')) : null));
    app.sfx(ok ? 'correct' : 'wrong');
    if (isHost()) setTimeout(() => revealBox.querySelector('#nextbtn')?.focus({ preventScroll: true }), 50);
  }

  function finished(again) {
    stopTimer();
    ui = null;
    root.classList.remove('playing');
    if (app.mapHost.parentNode) app.mapHost.remove();
    clear(root);
    const ps = [...state.players].sort((a, b) => b.score - a.score);
    const meWon = ps[0] && ps[0].id === me.playerId;
    if (again) { /* only another language */ } else if (meWon) { app.sfx('fanfare'); confetti(90); } else app.sfx('applause');
    root.append(h('h2', { style: { fontSize: '2.4rem', textAlign: 'center' } }, '🏆 ', ps[0] ? ps[0].name : ''),
      h('div', { class: 'podium' }, ps.slice(0, 3).map((p, i) => h('div', { class: `step s${i + 1}` },
        h('div', { class: 'pav', html: p.avatar ? characterSVG(p.avatar, { mood: i === 0 ? 'celebrate' : 'happy' }) : '' }),
        h('b', {}, `${['🥇', '🥈', '🥉'][i]} ${p.name}`), h('div', { class: 'pt' }, p.score)))),
      h('div', { class: 'card' }, h('table', { class: 'top10' }, ps.map((p, i) => h('tr', { class: p.id === me.playerId ? 'me' : '' },
        h('td', {}, i + 1), h('td', {}, p.name), h('td', {}, `${p.correct} ✔`), h('td', {}, h('b', {}, p.score)))))),
      h('div', { class: 'actions' },
        isHost() ? h('button', { class: 'btn big', type: 'button', onclick: () => action('start', { settings: state.settings }) }, '🔁 ', t('result.again')) : h('p', { class: 'muted' }, t('online.waitHost')),
        h('button', { class: 'btn secondary', type: 'button', onclick: leave }, '🚪 ', t('online.leave'))));
  }

  // ---- timer ----
  function startTimer(total, remaining) {
    stopTimer();
    const end = performance.now() + remaining;
    const tick = () => {
      if (!ui) return;
      const left = Math.max(0, end - performance.now());
      ui.timerBar.firstChild.style.transform = `scaleX(${total ? left / total : 0})`;
      ui.clock.textContent = String(Math.ceil(left / 1000));
      ui.timerBar.classList.toggle('low', left < 5000);
      if (left > 0) timer = requestAnimationFrame(tick);
    };
    timer = requestAnimationFrame(tick);
  }
  function stopTimer() { cancelAnimationFrame(timer); }

  const fmtNum = (unit, v) => (unit === 'people' ? fmtUnit('pop', v) : unit === 'year' ? String(Math.round(v)) : unit === 'none' ? fmtUnit('n', v) : fmtUnit(unit, v));

  // ---- start ----
  function begin() {
    let saved = null;
    try { saved = JSON.parse(sessionStorage.getItem(SESSION) || 'null'); } catch { /* ignore */ }
    if (saved && (!params.join || params.join.toUpperCase() === saved.code)) { me = saved; listen(); return; }
    entry();
  }

  return {
    el, params, music: 'lobby',
    mounted() { begin(); },
    relang() { // a question changes with the next one
      if (!me) entry();
      else if (state?.state === 'lobby') lobby();
      else if (state?.state === 'finished') finished(true);
    },
    onKey(action, e) {
      if (!state || state.state !== 'question' || !ui) {
        if (action === 'pause' && me) { leave(); return true; }
        return false;
      }
      const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e && e.code || '');
      if (state.question.mode === 'multi' && ((action && action.startsWith('answer')) || digit)) {
        const i = action && action.startsWith('answer') ? Number(action.slice(6)) - 1 : Number(digit[1]) - 1;
        if (i < state.question.options.length) ui.answers.multi?.toggle(i);
        return true;
      }
      if (action === 'confirm' && state.question.mode === 'multi' && ui.answers.multi?.picks.length === state.question.pick) { ui.answers.multi.submit(); return true; }
      if (action && action.startsWith('answer') && state.question.mode === 'choice') {
        const i = Number(action.slice(6)) - 1;
        if (i < state.question.options.length) { send({ choice: i }); return true; }
      }
      if (action === 'confirm' && pending && !e.target.closest?.('button')) { send(pending); return true; }
      return false;
    },
    cleanup() {
      alive = false;
      stopTimer();
      if (es) es.close();
      if (app.map) app.map.reset();
    },
  };
}
