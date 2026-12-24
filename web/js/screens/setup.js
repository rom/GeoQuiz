// Game setup: ruleset, players, scope, difficulty, strict/mixed and topics.
import { h, clear, flagURL } from '../dom.js';
import { t, L } from '../i18n.js';
import { settings, saveSettings } from '../settings.js';
import { CHARACTERS, characterSVG } from '../characters.js';

const MODES = ['solo', 'cpu', 'hotseat', 'buzzer', 'online'];

export function setupScreen(app, params) {
  const meta = app.meta;
  const party = params.kind === 'party';
  const st = {
    variant: params.variant || (party ? 'pubquiz' : 'classic'),
    mode: params.mode || (party ? 'hotseat' : 'solo'),
    scope: settings.lastScope || { type: 'world', value: '' },
    difficulty: settings.difficulty || 3,
    strict: !!settings.strict,
    categories: [],
    opponents: [...(settings.opponents || ['kare'])],
    players: settings.players && settings.players.length >= 2 ? [...settings.players] : [t('common.player', { n: 1 }), t('common.player', { n: 2 })],
    name: settings.name || '',
    scopeFilter: '',
  };
  const root = h('div', { class: 'setup' });
  const el = h('div', { class: 'screen' }, root);

  function variantOK(v, mode) { return v.players.includes(mode) || (mode === 'online' && meta.onlineVariants.includes(v.id)); }

  function render() {
    clear(root);
    root.append(h('h2', {}, t('setup.title')));

    // players / mode
    const modes = h('div', { class: 'tiles' });
    for (const m of MODES) {
      if (m === 'online' && !app.cfg.online) continue;
      const ico = { solo: '🧭', cpu: '🤖', hotseat: '🔁', buzzer: '🔔', online: '🌐' }[m];
      modes.append(h('button', { class: `tile ${st.mode === m ? 'on' : ''}`, type: 'button', onclick: () => {
        app.sfx('select');
        if (m === 'online') { app.show('online', {}); return; }
        st.mode = m;
        const v = meta.variants.find((x) => x.id === st.variant);
        if (!variantOK(v, m)) st.variant = meta.variants.find((x) => variantOK(x, m) && x.id !== 'campaign').id;
        if (m === 'buzzer') st.variant = 'buzzer';
        render();
      } }, h('span', { class: 't-ico' }, ico), h('b', {}, t(`setup.mode.${m}`)), h('span', {}, t(`setup.mode.${m}.desc`))));
    }
    root.append(h('section', { class: 'card' }, h('h3', { class: 'section-title' }, t('setup.players')), modes, playersBlock()));

    // variant
    const vt = h('div', { class: 'tiles' });
    for (const v of meta.variants) {
      if (v.id === 'campaign') continue;
      const ok = variantOK(v, st.mode);
      vt.append(h('button', { class: `tile ${st.variant === v.id ? 'on' : ''}`, type: 'button', disabled: !ok, title: L(v.rules),
        onclick: () => { app.sfx('select'); st.variant = v.id; render(); } },
      h('span', { class: 't-ico' }, v.icon), h('b', {}, L(v.name)), h('span', {}, L(v.desc))));
    }
    const cur = meta.variants.find((v) => v.id === st.variant);
    root.append(h('section', { class: 'card' }, h('h3', { class: 'section-title' }, t('setup.variant')), vt,
      h('p', { style: { marginBottom: 0 } }, '📜 ', L(cur.rules))));

    // scope + difficulty
    root.append(h('div', { class: 'two' }, scopeBlock(), h('section', { class: 'card grid' },
      h('h3', { class: 'section-title' }, t('setup.difficulty')),
      h('div', { class: 'segs' }, meta.difficulties.map((d) => h('button', { class: `seg diff-${d.level} ${st.difficulty === d.level ? 'on' : ''}`, type: 'button',
        onclick: () => { app.sfx('select'); st.difficulty = d.level; render(); } }, L(d.name)))),
      h('p', { style: { margin: 0, color: 'var(--muted)' } }, L(meta.difficulties[st.difficulty - 1].desc)),
      h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: st.strict, onchange: (e) => { st.strict = e.target.checked; render(); } }),
        h('span', {}, h('b', {}, t('setup.strict')), h('br'), h('small', {}, t(st.strict ? 'setup.strict.on' : 'setup.strict.off')))),
      categoriesBlock())));

    root.append(h('div', { class: 'actions' },
      h('button', { class: 'btn secondary', type: 'button', onclick: () => { app.sfx('back'); app.show('home'); } }, t('setup.back')),
      h('button', { class: 'btn big', type: 'button', id: 'start', onclick: start }, '🚀 ', t('setup.start'))));
  }

  function playersBlock() {
    if (st.mode === 'solo') {
      return h('div', { class: 'players-list', style: { marginTop: '.8rem' } },
        h('div', { class: 'row' }, h('label', {}, t('setup.yourName')),
          h('input', { type: 'text', maxlength: 20, value: st.name, placeholder: t('setup.explorer'), oninput: (e) => { st.name = e.target.value; } })));
    }
    if (st.mode === 'cpu') {
      const box = h('div', { class: 'opp' });
      for (const c of CHARACTERS.filter((x) => x.role === 'opponent' || x.role === 'boss')) {
        const on = st.opponents.includes(c.id);
        box.append(h('button', { class: `tile ${on ? 'on' : ''}`, type: 'button', title: L(c.bio), onclick: () => {
          app.sfx('select');
          if (on) st.opponents = st.opponents.filter((x) => x !== c.id);
          else { st.opponents.push(c.id); if (st.opponents.length > 3) st.opponents.shift(); }
          render();
        } }, h('div', { class: 'portrait', html: characterSVG(c.id, { mood: on ? 'happy' : 'idle', animated: on }) }),
        h('b', {}, L(c.name)), h('span', {}, `${L(c.home)} · ${'★'.repeat(Math.max(1, Math.round(c.skill * 6 - 2)))}`)));
      }
      return h('div', { class: 'grid', style: { marginTop: '.8rem' } },
        h('div', { class: 'players-list' }, h('div', { class: 'row' }, h('label', {}, t('setup.yourName')),
          h('input', { type: 'text', maxlength: 20, value: st.name, placeholder: t('setup.explorer'), oninput: (e) => { st.name = e.target.value; } }))),
        h('h3', { class: 'section-title' }, t('setup.opponents')), box);
    }
    // hotseat / buzzer: names
    const max = st.mode === 'buzzer' ? 4 : 8;
    st.players = st.players.slice(0, max);
    const list = h('div', { class: 'players-list', style: { marginTop: '.8rem' } }, h('h3', { class: 'section-title' }, t('setup.playerNames')));
    st.players.forEach((n, i) => {
      const key = st.mode === 'buzzer' ? h('span', { class: 'keycap' }, keyName(settings.keys[`buzz${i + 1}`])) : null;
      list.append(h('div', { class: 'row' }, h('span', { class: 'chip' }, i + 1),
        h('input', { type: 'text', maxlength: 20, value: n, oninput: (e) => { st.players[i] = e.target.value; } }), key,
        st.players.length > 2 ? h('button', { class: 'iconbtn', type: 'button', 'aria-label': '−', onclick: () => { st.players.splice(i, 1); render(); } }, '−') : null));
    });
    if (st.players.length < max) {
      list.append(h('button', { class: 'btn secondary', type: 'button', onclick: () => { st.players.push(t('common.player', { n: st.players.length + 1 })); render(); } }, '+ ', t('setup.addPlayer')));
    }
    return list;
  }

  function scopeBlock() {
    const types = ['world', 'continent', 'region', 'country'];
    const box = h('section', { class: 'card grid' }, h('h3', { class: 'section-title' }, t('setup.scope')),
      h('div', { class: 'segs' }, types.map((ty) => h('button', { class: `seg ${st.scope.type === ty ? 'on' : ''}`, type: 'button', onclick: () => {
        app.sfx('select');
        st.scope = { type: ty, value: ty === 'continent' ? 'Europe' : ty === 'region' ? 'Nordic' : ty === 'country' ? 'SE' : '' };
        render();
      } }, t(`setup.scope.${ty}`)))));
    let items = [];
    if (st.scope.type === 'continent') items = meta.continents.map((c) => ({ v: c, label: L(meta.continentNames[c]) }));
    if (st.scope.type === 'region') items = meta.regions.map((r) => ({ v: r, label: L(meta.regionNames[r]) }));
    if (st.scope.type === 'country') {
      items = meta.countries.filter((c) => c.pop > 300000).map((c) => ({ v: c.code, label: L(c.name), flag: c.code }))
        .sort((a, b) => a.label.localeCompare(b.label));
    }
    if (items.length) {
      const list = h('div', { class: 'scopelist' });
      const fill = () => {
        clear(list);
        const f = st.scopeFilter.toLowerCase();
        for (const it of items.filter((x) => !f || x.label.toLowerCase().includes(f))) {
          list.append(h('button', { class: `seg ${st.scope.value === it.v ? 'on' : ''}`, type: 'button', onclick: () => { app.sfx('select'); st.scope.value = it.v; render(); } },
            it.flag ? h('img', { src: flagURL(it.flag), alt: '' }) : null, it.label));
        }
      };
      fill();
      if (st.scope.type === 'country') {
        box.append(h('input', { type: 'search', placeholder: t('setup.search'), value: st.scopeFilter, oninput: (e) => { st.scopeFilter = e.target.value; fill(); } }));
      }
      box.append(list);
    }
    return box;
  }

  function categoriesBlock() {
    const v = meta.variants.find((x) => x.id === st.variant);
    if ((v.kinds && v.kinds.length) || (v.modes && v.modes.length) || v.id === 'pubquiz') return null;
    const strictCats = new Set(meta.kinds.filter((k) => k.strict).map((k) => k.cat).concat(['records', 'climate']));
    const cats = meta.categories.filter((c) => !st.strict || strictCats.has(c));
    return h('div', { class: 'grid' }, h('h3', { class: 'section-title' }, t('setup.categories')),
      h('div', { class: 'segs' },
        h('button', { class: `seg ${st.categories.length === 0 ? 'on' : ''}`, type: 'button', onclick: () => { st.categories = []; render(); } }, t('setup.allCategories')),
        cats.map((c) => h('button', { class: `seg ${st.categories.includes(c) ? 'on' : ''}`, type: 'button', onclick: () => {
          st.categories = st.categories.includes(c) ? st.categories.filter((x) => x !== c) : [...st.categories, c];
          render();
        } }, t(`cat.${c}`)))));
  }

  function start() {
    app.sfx('go');
    const v = meta.variants.find((x) => x.id === st.variant);
    let players;
    const human = (name) => ({ name: (name || '').trim() || t('common.you'), human: true });
    if (st.mode === 'solo') players = [human(st.name)];
    else if (st.mode === 'cpu') {
      players = [human(st.name)];
      for (const id of st.opponents) {
        const c = CHARACTERS.find((x) => x.id === id);
        if (c) players.push({ name: L(c.name), human: false, char: c.id, skill: c.skill });
      }
    } else players = st.players.map((n, i) => ({ name: (n || '').trim() || t('common.player', { n: i + 1 }), human: true, buzz: i + 1 }));
    saveSettings({ difficulty: st.difficulty, strict: st.strict, name: st.name, opponents: st.opponents,
      players: st.mode === 'hotseat' || st.mode === 'buzzer' ? st.players : settings.players, lastScope: st.scope });
    app.show('play', { variant: v, mode: st.mode, players, difficulty: st.difficulty, scope: st.scope, strict: st.strict, categories: st.categories });
  }

  render();
  return { el, params, music: 'lobby', relang: render, onKey(action) { if (action === 'confirm') { start(); return true; } return false; } };
}

export function keyName(code) {
  if (!code) return '—';
  return code.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Arrow/, '↕ ').replace('Escape', 'Esc');
}
