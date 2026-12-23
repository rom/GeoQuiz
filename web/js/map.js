// The quiz map: MapLibre GL on a globe, with the provider's tiles (labels
// hidden while a question is open), our own country outlines for highlights
// and clicks, pins, markers and the answer reveal.
/* global maplibregl */
import { settings } from './settings.js';
import { L, fmtUnit } from './i18n.js';
import { h } from './dom.js';

let geojsonPromise = null;
export function countriesGeoJSON() {
  if (!geojsonPromise) geojsonPromise = fetch('/data/countries.geojson').then((r) => r.json());
  return geojsonPromise;
}

const css = (name, fallback) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

function offlineStyle() {
  return {
    version: 8,
    sources: {},
    layers: [{ id: 'gq-bg', type: 'background', paint: { 'background-color': css('--map-water', '#9fd3f2') } }],
  };
}

// A label-free vector style for Protomaps' basemap schema.
function protomapsStyle(key) {
  return {
    version: 8,
    glyphs: 'https://protomaps.github.io/basemaps-assets/fonts/{fontstack}/{range}.pbf',
    sources: { pm: { type: 'vector', url: `https://api.protomaps.com/tiles/v4.json?key=${encodeURIComponent(key)}`, attribution: '© Protomaps © OpenStreetMap' } },
    layers: [
      { id: 'pm-bg', type: 'background', paint: { 'background-color': '#a8d4ee' } },
      { id: 'pm-earth', type: 'fill', source: 'pm', 'source-layer': 'earth', paint: { 'fill-color': '#f1ead8' } },
      { id: 'pm-landcover', type: 'fill', source: 'pm', 'source-layer': 'landcover', paint: { 'fill-color': ['match', ['get', 'kind'], 'forest', '#cfe3b4', 'grassland', '#e2ebc2', 'barren', '#efe2c4', 'glacier', '#ffffff', '#e8e4cf'], 'fill-opacity': 0.7 } },
      { id: 'pm-landuse', type: 'fill', source: 'pm', 'source-layer': 'landuse', paint: { 'fill-color': '#d9e8c4', 'fill-opacity': 0.5 } },
      { id: 'pm-water', type: 'fill', source: 'pm', 'source-layer': 'water', paint: { 'fill-color': '#a8d4ee' } },
      { id: 'pm-roads', type: 'line', source: 'pm', 'source-layer': 'roads', minzoom: 6, paint: { 'line-color': '#ffffff', 'line-width': 1, 'line-opacity': 0.6 } },
      { id: 'pm-boundaries', type: 'line', source: 'pm', 'source-layer': 'boundaries', paint: { 'line-color': '#9a7a9c', 'line-width': 1, 'line-dasharray': [3, 2] } },
      { id: 'pm-places', type: 'symbol', source: 'pm', 'source-layer': 'places', layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 12 }, paint: { 'text-color': '#333', 'text-halo-color': '#fff', 'text-halo-width': 1.5 } },
    ],
  };
}

// An OpenMapTiles-schema style without labels, for a self-hosted tile URL.
function omtStyle(url) {
  return {
    version: 8,
    sources: { omt: { type: 'vector', url, attribution: '© OpenMapTiles © OpenStreetMap contributors' } },
    layers: [
      { id: 'omt-bg', type: 'background', paint: { 'background-color': '#f1ead8' } },
      { id: 'omt-landcover', type: 'fill', source: 'omt', 'source-layer': 'landcover', paint: { 'fill-color': ['match', ['get', 'class'], 'wood', '#cfe3b4', 'grass', '#e2ebc2', 'sand', '#f3e3b5', 'ice', '#ffffff', '#e8e4cf'], 'fill-opacity': 0.7 } },
      { id: 'omt-water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': '#a8d4ee' } },
      { id: 'omt-waterway', type: 'line', source: 'omt', 'source-layer': 'waterway', paint: { 'line-color': '#a8d4ee', 'line-width': 1 } },
      { id: 'omt-roads', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 6, paint: { 'line-color': '#fff', 'line-width': 1, 'line-opacity': 0.6 } },
      { id: 'omt-boundary', type: 'line', source: 'omt', 'source-layer': 'boundary', filter: ['<=', ['get', 'admin_level'], 4], paint: { 'line-color': '#9a7a9c', 'line-width': ['match', ['get', 'admin_level'], 2, 1.2, 0.6], 'line-dasharray': [3, 2] } },
    ],
  };
}

export class QuizMap {
  constructor(container, cfg) {
    this.cfg = cfg || {};
    this.el = h('div', { class: 'quizmap' });
    this.markers = [];
    this.labelLayers = [];
    this.mode = null;
    this.labels = false;
    this.ready = this.init(container);
  }

  provider() {
    const p = settings.mapStyle === 'offline' ? 'offline' : (this.cfg.provider || 'offline');
    if (p === 'protomaps' && !this.cfg.protomapsKey) return 'offline';
    return p;
  }

  async init(container) {
    container.append(this.el);
    if (typeof maplibregl === 'undefined') throw new Error('MapLibre not loaded');
    maplibregl.setWorkerUrl('/vendor/maplibre/maplibre-gl-csp-worker.js');
    const p = this.provider();
    let style = offlineStyle();
    if (p === 'openfreemap') style = 'https://tiles.openfreemap.org/styles/liberty';
    else if (p === 'protomaps') style = protomapsStyle(this.cfg.protomapsKey);
    else if (p === 'custom' && this.cfg.styleURL) style = this.cfg.styleURL;
    else if (p === 'custom' && this.cfg.tileURL) style = omtStyle(this.cfg.tileURL);
    this.map = new maplibregl.Map({
      container: this.el, style, center: [15, 30], zoom: 1.2, attributionControl: { compact: true },
      dragRotate: false, pitchWithRotate: false, touchPitch: false, maxPitch: 0, renderWorldCopies: false,
      fadeDuration: 0,
    });
    this.map.touchZoomRotate.disableRotation();
    this.map.keyboard.disable();
    this.map.on('error', (e) => {
      // tiles unreachable (offline, blocked): fall back to the built-in map once
      if (!this.fellBack && p !== 'offline' && e && e.error && /Failed to fetch|NetworkError|style/i.test(String(e.error.message))) {
        this.fellBack = true;
        console.warn('map provider failed, using offline map', e.error);
        this.map.setStyle(offlineStyle());
      }
    });
    const gj = await countriesGeoJSON();
    this.geojson = gj;
    this.map.on('style.load', () => this.addOwnLayers());
    await new Promise((res) => (this.map.loaded() ? res() : this.map.once('load', res)));
    if (!this.map.getSource('gq-countries')) this.addOwnLayers();
    try { this.map.setProjection({ type: 'globe' }); } catch { /* older GL */ }
    this.map.on('click', (e) => this.onClick(e));
    this.map.on('mousemove', (e) => this.onMove(e));
    new ResizeObserver(() => this.map.resize()).observe(this.el);
    return this;
  }

  addOwnLayers() {
    const m = this.map;
    const offline = !m.getStyle().sources || Object.keys(m.getStyle().sources).filter((s) => !s.startsWith('gq-')).length === 0;
    // remember the provider's label layers so they can be toggled
    this.labelLayers = m.getStyle().layers.filter((l) => l.type === 'symbol' && !l.id.startsWith('gq-')).map((l) => l.id);
    this.setLabels(this.labels);
    if (!m.getSource('gq-countries')) m.addSource('gq-countries', { type: 'geojson', data: this.geojson, promoteId: 'code' });
    const land = css('--map-land', '#f3ead2');
    if (offline) {
      m.addLayer({ id: 'gq-land', type: 'fill', source: 'gq-countries', paint: { 'fill-color': land } });
      m.addLayer({ id: 'gq-borders', type: 'line', source: 'gq-countries', paint: { 'line-color': css('--map-border', '#8a7f6a'), 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.4, 6, 1.4] } });
    }
    m.addLayer({ id: 'gq-hit', type: 'fill', source: 'gq-countries', paint: { 'fill-color': '#000', 'fill-opacity': 0 } });
    m.addLayer({ id: 'gq-hover', type: 'fill', source: 'gq-countries', filter: ['==', ['get', 'code'], ''], paint: { 'fill-color': css('--accent', '#ff8a3d'), 'fill-opacity': 0.25 } });
    m.addLayer({ id: 'gq-highlight', type: 'fill', source: 'gq-countries', filter: ['in', ['get', 'code'], ['literal', []]], paint: { 'fill-color': css('--map-highlight', '#ff6b3d'), 'fill-opacity': 0.55 } });
    m.addLayer({ id: 'gq-highlight-line', type: 'line', source: 'gq-countries', filter: ['in', ['get', 'code'], ['literal', []]], paint: { 'line-color': css('--map-highlight-line', '#b8321a'), 'line-width': 2 } });
    m.addLayer({ id: 'gq-good', type: 'fill', source: 'gq-countries', filter: ['in', ['get', 'code'], ['literal', []]], paint: { 'fill-color': '#3bbf5a', 'fill-opacity': 0.55 } });
    m.addLayer({ id: 'gq-bad', type: 'fill', source: 'gq-countries', filter: ['in', ['get', 'code'], ['literal', []]], paint: { 'fill-color': '#e5484d', 'fill-opacity': 0.5 } });
    m.addSource('gq-lines', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    m.addLayer({ id: 'gq-circle', type: 'fill', source: 'gq-lines', filter: ['==', ['get', 'kind'], 'circle'], paint: { 'fill-color': '#3bbf5a', 'fill-opacity': 0.15 } });
    m.addLayer({ id: 'gq-line', type: 'line', source: 'gq-lines', filter: ['==', ['get', 'kind'], 'line'], paint: { 'line-color': css('--ink', '#222'), 'line-width': 2.5, 'line-dasharray': [2, 1.5] } });
    if (this.osmRaster) this.addOSM();
  }

  addOSM() {
    const m = this.map;
    if (m.getSource('gq-osm')) return;
    m.addSource('gq-osm', { type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, attribution: '© OpenStreetMap contributors' });
    m.addLayer({ id: 'gq-osm', type: 'raster', source: 'gq-osm', layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.9 } }, 'gq-hit');
  }

  // Labels: hidden while a question is asked, optionally shown afterwards.
  setLabels(on) {
    this.labels = on;
    if (!this.map) return;
    for (const id of this.labelLayers) {
      if (this.map.getLayer(id)) this.map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
    }
    if (this.provider() === 'osm' && !this.fellBack) {
      this.osmRaster = true;
      if (!this.map.getSource('gq-osm') && this.map.getSource('gq-countries')) this.addOSM();
      if (this.map.getLayer('gq-osm')) this.map.setLayoutProperty('gq-osm', 'visibility', on ? 'visible' : 'none');
    }
  }

  setFilter(layer, codes) {
    if (this.map.getLayer(layer)) this.map.setFilter(layer, ['in', ['get', 'code'], ['literal', codes || []]]);
  }

  // color 'red': when the question says "marked in red", whatever the theme
  highlight(codes, color) {
    this.setFilter('gq-highlight', codes);
    this.setFilter('gq-highlight-line', codes);
    if (!this.map || !this.map.getLayer('gq-highlight')) return;
    const red = color === 'red';
    this.map.setPaintProperty('gq-highlight', 'fill-color', red ? '#e3262f' : css('--map-highlight', '#ff6b3d'));
    this.map.setPaintProperty('gq-highlight', 'fill-opacity', red ? 0.75 : 0.55);
    this.map.setPaintProperty('gq-highlight-line', 'line-color', red ? '#7a0d12' : css('--map-highlight-line', '#b8321a'));
  }

  fit(bbox, opts = {}) {
    if (!bbox || bbox.length !== 4 || !this.map) return;
    this.map.resize();
    let [w, s, e, n] = bbox;
    s = Math.max(s, -80); n = Math.min(n, 84);
    if (e - w > 300) { this.map.easeTo({ center: [15, 25], zoom: this.worldZoom(), duration: opts.duration ?? 900 }); return; }
    const reduce = document.documentElement.classList.contains('reduce-motion');
    this.map.fitBounds([[w, s], [e, n]], { padding: opts.padding ?? 40, duration: reduce ? 0 : (opts.duration ?? 1200), maxZoom: opts.maxZoom ?? 7.5, essential: true });
  }

  worldZoom() { return Math.max(0.6, Math.log2(Math.min(this.el.clientWidth, this.el.clientHeight * 1.6) / 512) + 0.6); }

  world() { this.fit([-180, -60, 180, 80]); }

  clearMarkers() {
    for (const m of this.markers) m.remove();
    this.markers = [];
    if (this.map && this.map.getSource('gq-lines')) this.map.getSource('gq-lines').setData({ type: 'FeatureCollection', features: [] });
  }

  marker(lat, lon, { label, kind = 'city', cls = '' } = {}) {
    const el = h('div', { class: `gq-marker kind-${kind} ${cls}` }, h('span', { class: 'dot' }), label ? h('span', { class: 'lbl' }, L(label)) : null);
    const mk = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([lon, lat]).addTo(this.map);
    this.markers.push(mk);
    return mk;
  }

  // reset for a new question
  reset() {
    this.clearMarkers();
    this.highlight([]);
    this.setFilter('gq-good', []);
    this.setFilter('gq-bad', []);
    this.setFilter('gq-hover', []);
    this.setLabels(false);
    this.mode = null;
    this.onPick = null;
    this.pin = null;
    this.el.classList.remove('picking');
  }

  // Ask mode: 'pin' calls cb({lat, lon}); 'country' calls cb({code}).
  ask(mode, cb) {
    this.mode = mode;
    this.onPick = cb;
    this.el.classList.add('picking');
  }

  stopAsking() {
    this.mode = null;
    this.el.classList.remove('picking');
    if (this.map.getLayer('gq-hover')) this.map.setFilter('gq-hover', ['==', ['get', 'code'], '']);
  }

  onClick(e) {
    if (!this.mode || !this.onPick) return;
    if (this.mode === 'pin') {
      const { lat, lng } = e.lngLat;
      this.placePin(lat, lng);
      this.onPick({ lat, lon: lng });
    } else if (this.mode === 'country') {
      const f = this.map.queryRenderedFeatures(e.point, { layers: ['gq-hit'] })[0];
      if (f) {
        this.setFilter('gq-highlight', [f.properties.code]);
        this.onPick({ code: f.properties.code, lat: e.lngLat.lat, lon: e.lngLat.lng });
      }
    }
  }

  onMove(e) {
    if (this.mode !== 'country') return;
    const f = this.map.queryRenderedFeatures(e.point, { layers: ['gq-hit'] })[0];
    this.map.setFilter('gq-hover', ['==', ['get', 'code'], f ? f.properties.code : '']);
    this.map.getCanvas().style.cursor = f ? 'pointer' : '';
  }

  placePin(lat, lon) {
    if (this.pin) this.pin.remove();
    const el = h('div', { class: 'gq-pin' }, h('div', { class: 'pin-head' }), h('div', { class: 'pin-shadow' }));
    this.pin = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([lon, lat]).addTo(this.map);
    this.markers.push(this.pin);
  }

  // Show the answer: target, guess line, tolerance circle, highlighted
  // countries and markers, then frame it all.
  reveal(q, { guess, correctCode, wrongCode } = {}) {
    const r = q.reveal || {};
    this.stopAsking();
    this.highlight(r.highlight || []);
    if (correctCode) this.setFilter('gq-good', [correctCode]);
    if (wrongCode && wrongCode !== correctCode) this.setFilter('gq-bad', [wrongCode]);
    const feats = [];
    for (const m of r.markers || []) this.marker(m.lat, m.lon, { label: m.label, kind: m.kind || 'answer', cls: 'answer' });
    if (q.target) {
      this.marker(q.target.lat, q.target.lon, { label: q.target.label, kind: 'answer', cls: 'target' });
      if (q.tolerance) feats.push(circle(q.target.lat, q.target.lon, q.tolerance));
      if (guess && guess.lat != null) {
        feats.push({ type: 'Feature', properties: { kind: 'line' }, geometry: { type: 'LineString', coordinates: greatCircle(guess, q.target) } });
      }
    }
    if (this.map.getSource('gq-lines')) this.map.getSource('gq-lines').setData({ type: 'FeatureCollection', features: feats });
    if (settings.labelsAfter) this.setLabels(true);
    let bbox = r.bbox;
    if (q.target && guess && guess.lat != null) {
      const pad = 2;
      bbox = [Math.min(guess.lon, q.target.lon) - pad, Math.min(guess.lat, q.target.lat) - pad, Math.max(guess.lon, q.target.lon) + pad, Math.max(guess.lat, q.target.lat) + pad];
    }
    if (bbox) this.fit(bbox, { maxZoom: q.target ? 6 : 6.5 });
  }

  // Distance label for the reveal.
  static distanceText(km) { return fmtUnit('km', Math.round(km)); }
}

export function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371, rad = Math.PI / 180;
  const dlat = (lat2 - lat1) * rad, dlon = (lon2 - lon1) * rad;
  const a = Math.sin(dlat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dlon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

function greatCircle(a, b, n = 64) {
  const rad = Math.PI / 180, deg = 180 / Math.PI;
  const p1 = [a.lat * rad, a.lon * rad], p2 = [b.lat * rad, b.lon * rad];
  const d = 2 * Math.asin(Math.sqrt(Math.sin((p1[0] - p2[0]) / 2) ** 2 + Math.cos(p1[0]) * Math.cos(p2[0]) * Math.sin((p1[1] - p2[1]) / 2) ** 2));
  if (d === 0) return [[a.lon, a.lat], [b.lon, b.lat]];
  const out = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
    const x = A * Math.cos(p1[0]) * Math.cos(p1[1]) + B * Math.cos(p2[0]) * Math.cos(p2[1]);
    const y = A * Math.cos(p1[0]) * Math.sin(p1[1]) + B * Math.cos(p2[0]) * Math.sin(p2[1]);
    const z = A * Math.sin(p1[0]) + B * Math.sin(p2[0]);
    out.push([Math.atan2(y, x) * deg, Math.atan2(z, Math.sqrt(x * x + y * y)) * deg]);
  }
  return out;
}

function circle(lat, lon, km, n = 72) {
  const pts = [];
  const R = 6371, rad = Math.PI / 180, deg = 180 / Math.PI;
  const d = km / R;
  for (let i = 0; i <= n; i++) {
    const br = (i / n) * 2 * Math.PI;
    const la = Math.asin(Math.sin(lat * rad) * Math.cos(d) + Math.cos(lat * rad) * Math.sin(d) * Math.cos(br));
    const lo = lon * rad + Math.atan2(Math.sin(br) * Math.sin(d) * Math.cos(lat * rad), Math.cos(d) - Math.sin(lat * rad) * Math.sin(la));
    pts.push([lo * deg, la * deg]);
  }
  return { type: 'Feature', properties: { kind: 'circle' }, geometry: { type: 'Polygon', coordinates: [pts] } };
}

// Country outline as an SVG string (for "which country has this shape?").
export async function shapeSVG(code) {
  const gj = await countriesGeoJSON();
  const f = gj.features.find((x) => x.properties.code === code);
  if (!f) return '';
  let polys = f.geometry.coordinates;
  // keep the main body: polygons with at least 3 % of the largest area, near it
  const area = (r) => Math.abs(r.reduce((s, p, i) => (i ? s + (r[i - 1][0] * p[1] - p[0] * r[i - 1][1]) : 0), 0) / 2);
  const areas = polys.map((p) => area(p[0]));
  const big = Math.max(...areas);
  const mainIdx = areas.indexOf(big);
  const c0 = polys[mainIdx][0].reduce((a, p) => [a[0] + p[0], a[1] + p[1]], [0, 0]).map((v) => v / polys[mainIdx][0].length);
  polys = polys.filter((p, i) => {
    const c = p[0].reduce((a, q) => [a[0] + q[0], a[1] + q[1]], [0, 0]).map((v) => v / p[0].length);
    return areas[i] >= big * 0.03 && Math.abs(c[0] - c0[0]) < 25 && Math.abs(c[1] - c0[1]) < 20;
  });
  let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
  const k = Math.cos((c0[1] * Math.PI) / 180);
  const proj = ([x, y]) => [x * k, -y];
  for (const p of polys) for (const pt of p[0]) {
    const [x, y] = proj(pt);
    minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y);
  }
  const w = maxx - minx, hgt = maxy - miny, s = 360 / Math.max(w, hgt);
  const d = polys.map((p) => p.map((ring) => 'M' + ring.map((pt) => {
    const [x, y] = proj(pt);
    return `${((x - minx) * s + (400 - w * s) / 2).toFixed(1)},${((y - miny) * s + (400 - hgt * s) / 2).toFixed(1)}`;
  }).join('L') + 'Z').join('')).join('');
  return `<svg class="shape-svg" viewBox="-10 -10 420 420" role="img"><defs><linearGradient id="shapeg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--accent2)"/></linearGradient><filter id="shapesh"><feDropShadow dx="0" dy="6" stdDeviation="6" flood-opacity=".35"/></filter></defs><path d="${d}" fill="url(#shapeg)" stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round" fill-rule="evenodd" filter="url(#shapesh)"/></svg>`;
}
