// The World Tour: 100 levels in 10 worlds, shown on the globe.
import { h, clear } from '../dom.js';
import { t, L } from '../i18n.js';
import { settings, store } from '../settings.js';
import { progressStore } from './home.js';
import { characterSVG, CHARACTERS } from '../characters.js';
/* global maplibregl */

const seenWorlds = store('seenworlds', []);

export function campaignScreen(app, params = {}) {
  const meta = app.meta;
  const levels = meta.levels;
  const prog = progressStore.get();
  let sel = Math.min(params.play || prog.unlocked, 100);
  let world = Math.ceil(sel / 10);
  const stage = h('div', { class: 'stage' }, app.mapHost);
  const side = h('div', { class: 'panel' });
  const el = h('div', { class: 'screen', style: { padding: 0 } }, h('div', { class: 'campaign' }, stage, side));
  let map = null;
  let plane = null;
  let markers = [];

  function totalStars() { return Object.values(progressStore.get().stars).reduce((a, b) => a + b, 0); }

  function render() {
    const p = progressStore.get();
    clear(side);
    side.append(h('div', { class: 'card grid' },
      h('h2', {}, '✈️ ', t('campaign.title')),
      h('div', {}, t('campaign.progress', { n: Math.min(100, p.unlocked - 1), s: totalStars() })),
      h('div', { class: 'worldtabs' }, meta.worlds.map((w) => h('button', {
        class: `seg ${world === w.n ? 'on' : ''}`, type: 'button', disabled: (w.n - 1) * 10 + 1 > p.unlocked,
        onclick: () => { world = w.n; sel = Math.min(p.unlocked, w.n * 10); if (sel < (w.n - 1) * 10 + 1) sel = (w.n - 1) * 10 + 1; app.sfx('select'); render(); showWorld(); },
      }, w.n))),
      h('h3', {}, t('campaign.world', { n: world }), ': ', L(meta.worlds[world - 1].name))));
    const grid = h('div', { class: 'levels' });
    for (let n = (world - 1) * 10 + 1; n <= world * 10; n++) {
      const l = levels[n - 1];
      const locked = n > p.unlocked;
      const stars = p.stars[n] || 0;
      grid.append(h('button', {
        class: `lvl ${l.boss ? 'boss' : ''} ${locked ? 'locked' : ''} ${n === p.unlocked ? 'cur' : ''} ${n === sel ? 'sel' : ''}`, type: 'button',
        'aria-label': `${n} ${L(l.name)}`, title: L(l.name),
        onclick: () => { if (locked) { app.sfx('wrong'); return; } sel = n; app.sfx('select'); render(); flyTo(l); },
      }, l.boss ? '👑' : n, h('span', { class: 'stars' }, locked ? '🔒' : '★'.repeat(stars))));
    }
    side.append(grid);
    const l = levels[sel - 1];
    const v = meta.variants.find((x) => x.id === l.variant);
    const opp = l.opponent && CHARACTERS.find((c) => c.id === l.opponent);
    side.append(h('div', { class: 'card levelcard' },
      h('h3', {}, `${l.n}. ${L(l.name)}`),
      h('div', { class: 'segs' }, h('span', { class: 'chip' }, `${v.icon} ${L(v.name)}`), h('span', { class: 'chip' }, `🗺️ ${L(l.scopeName)}`),
        h('span', { class: 'chip' }, `❓ ${l.count || '90 s'}`), l.boss ? h('span', { class: 'chip' }, `👑 ${t('level.boss')}`) : null),
      opp ? h('div', { style: { display: 'flex', gap: '.6rem', alignItems: 'center' } },
        h('div', { style: { width: '5rem', height: '5rem' }, html: characterSVG(opp.id, { mood: 'thinking' }) }),
        h('div', {}, h('b', {}, t('level.vs', { name: L(opp.name) })), h('br'), h('small', {}, L(opp.bio)))) : null,
      h('div', {}, `${t('setup.difficulty')}: `, L(meta.difficulties[(settings.difficulty || 3) - 1].name), l.diffBoost ? ` +${l.diffBoost}` : ''),
      h('div', { class: 'actions', style: { position: 'static' } },
        h('button', { class: 'btn secondary', type: 'button', onclick: () => app.show('home') }, t('setup.back')),
        h('button', { class: 'btn big', type: 'button', id: 'playlvl', onclick: () => play(l) }, '▶ ', t('setup.start')))));
  }

  function clearMarkers() { markers.forEach((m) => m.remove()); markers = []; }

  function showWorld() {
    if (!map) return;
    clearMarkers();
    const p = progressStore.get();
    const pts = [];
    for (let n = (world - 1) * 10 + 1; n <= world * 10; n++) {
      const l = levels[n - 1];
      const done = (p.stars[n] || 0) > 0;
      const elm = h('div', { class: `gq-marker kind-${l.boss ? 'capital' : 'city'}` }, h('span', { class: 'lbl' }, `${n}${done ? ' ★' : ''}`), h('span', { class: 'dot' }));
      elm.style.pointerEvents = 'auto';
      elm.style.cursor = 'pointer';
      elm.addEventListener('click', () => { if (n <= p.unlocked) { sel = n; render(); flyTo(l); } });
      markers.push(new maplibregl.Marker({ element: elm, anchor: 'bottom' }).setLngLat([l.lon, l.lat]).addTo(map.map));
      pts.push(l);
    }
    const lons = pts.map((l) => l.lon), lats = pts.map((l) => l.lat);
    map.fit([Math.min(...lons) - 8, Math.min(...lats) - 6, Math.max(...lons) + 8, Math.max(...lats) + 6], { maxZoom: 4.5 });
    placePlane(levels[sel - 1]);
  }

  function placePlane(l) {
    if (!map) return;
    if (!plane) {
      plane = new maplibregl.Marker({ element: h('div', { class: 'plane' }, '✈️') }).setLngLat([l.lon, l.lat]).addTo(map.map);
    }
    plane.setLngLat([l.lon, l.lat]);
  }

  // animate the plane along a straight line to the level
  function flyTo(l) {
    if (!plane) return;
    app.sfx('plane');
    const from = plane.getLngLat();
    const t0 = performance.now();
    const dur = document.documentElement.classList.contains('reduce-motion') ? 1 : 1200;
    const step = (now) => {
      const f = Math.min(1, (now - t0) / dur);
      const e = f < 0.5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2;
      plane.setLngLat([from.lng + (l.lon - from.lng) * e, from.lat + (l.lat - from.lat) * e + Math.sin(f * Math.PI) * 2]);
      if (f < 1 && plane) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function play(l) {
    const seen = seenWorlds.get();
    const go = () => app.show('play', { variant: meta.variants.find((v) => v.id === l.variant), mode: l.boss ? 'cpu' : 'solo',
      players: [{ name: settings.name || t('common.you'), human: true }].concat(l.boss ? [{ name: L(CHARACTERS.find((c) => c.id === l.opponent)?.name || { en: 'Boss' }), human: false, char: l.opponent, skill: Math.min(0.97, (CHARACTERS.find((c) => c.id === l.opponent)?.skill || 0.8)) }] : []),
      difficulty: settings.difficulty || 3, strict: !!settings.strict, level: l });
    if (!settings.cutscenes || params.noScene) return go();
    if (!seen.includes(l.world)) {
      seenWorlds.set(seen.concat(l.world));
      return app.show('cutscene', { scene: `world-${l.world}`, then: () => (l.boss ? app.show('cutscene', { scene: l.n === 100 ? 'kraken' : 'boss', then: go }) : go()) });
    }
    if (l.boss) return app.show('cutscene', { scene: l.n === 100 ? 'kraken' : 'boss', then: go });
    return go();
  }

  render();
  return {
    el, params, music: (world - 1) * 10 + 1,
    async mounted() {
      if (params.play && levels[params.play - 1] && params.play <= progressStore.get().unlocked) { play(levels[params.play - 1]); return; }
      map = app.getMap();
      await map.ready;
      map.reset();
      map.setLabels(true);
      showWorld();
      side.querySelector('#playlvl')?.focus();
    },
    onKey(action) {
      const p = progressStore.get();
      if (action === 'right' || action === 'down') { if (sel < Math.min(100, p.unlocked)) { sel++; world = Math.ceil(sel / 10); render(); showWorld(); flyTo(levels[sel - 1]); } return true; }
      if (action === 'left' || action === 'up') { if (sel > 1) { sel--; world = Math.ceil(sel / 10); render(); showWorld(); flyTo(levels[sel - 1]); } return true; }
      if (action === 'confirm') { play(levels[sel - 1]); return true; }
      return false;
    },
    cleanup() { clearMarkers(); plane?.remove(); plane = null; map?.setLabels(false); },
  };
}
