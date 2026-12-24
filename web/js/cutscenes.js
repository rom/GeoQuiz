// GeoQuiz — animated "film sequences".
// Scenes are built from layered SVG (parallax camera), the character cast,
// CSS-animated particles and a tiny timeline driven by requestAnimationFrame.
//
//   playCutscene(container, sceneId, { lang, onDone, sfx, opponent }) → { skip() }

import { characterSVG, CHARACTERS } from './characters.js';

export const CUTSCENES = ['intro', ...Array.from({ length: 10 }, (_, i) => `world-${i + 1}`), 'boss', 'kraken', 'victory', 'finale', 'gameover'];

const W = 1600, H = 900;
let PLAY = 0;

const EASE = {
  linear: (t) => t,
  in: (t) => t * t,
  out: (t) => 1 - (1 - t) * (1 - t),
  inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  back: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  elastic: (t) => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1),
};

function rng(seed) {
  let s = seed % 2147483647; if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const f1 = (n) => Math.round(n * 10) / 10;
const charOf = (id) => CHARACTERS.find((c) => c.id === id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function mkDefs(prefix) {
  const out = []; const seen = new Set();
  const stops = (arr) => arr.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('');
  const add = (n, s) => { if (!seen.has(n)) { seen.add(n); out.push(s); } return `url(#${prefix}-${n})`; };
  return {
    out,
    id: (n) => `${prefix}-${n}`,
    lin: (n, st, x1 = 0, y1 = 0, x2 = 0, y2 = 1) => add(n, `<linearGradient id="${prefix}-${n}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops(st)}</linearGradient>`),
    rad: (n, st, cx = 0.5, cy = 0.5, r = 0.5) => add(n, `<radialGradient id="${prefix}-${n}" cx="${cx}" cy="${cy}" r="${r}">${stops(st)}</radialGradient>`),
    raw: (n, s) => add(n, s),
  };
}

/* ================================================================== */
/* scenery kit                                                         */
/* ================================================================== */

const sky = (D, key, [a, b, c]) => `<rect x="-900" y="-600" width="3400" height="2100" fill="${D.lin('sky-' + key, [[0, a], [0.55, b], [1, c]])}"/>`;

function sunDisc(D, x, y, r, col = '#fff3b0', glowCol = '#ffd36b') {
  const g = D.rad('sunglow' + r + glowCol.slice(1), [[0, glowCol, 0.75], [0.35, glowCol, 0.25], [1, glowCol, 0]]);
  return `<circle cx="${x}" cy="${y}" r="${r * 4}" fill="${g}"/><circle cx="${x}" cy="${y}" r="${r}" fill="${col}"/><circle cx="${x - r * 0.25}" cy="${y - r * 0.25}" r="${r * 0.55}" fill="#fff" opacity=".35"/>`;
}
function moon(D, x, y, r, crescent = false) {
  const g = D.rad('moonglow', [[0, '#e8f0ff', 0.5], [1, '#e8f0ff', 0]]);
  return `<circle cx="${x}" cy="${y}" r="${r * 3.2}" fill="${g}"/>${crescent ? '' : `<circle cx="${x}" cy="${y}" r="${r}" fill="#f6f3e4"/>`}` +
    (crescent ? `<path d="M${x} ${y - r} A${r} ${r} 0 1 0 ${x} ${y + r} A${f1(r * 0.72)} ${r} 0 1 1 ${x} ${y - r}Z" fill="#fff8d8"/>` :
      `<circle cx="${x - r * 0.3}" cy="${y + r * 0.2}" r="${r * 0.18}" fill="#dcd6bd"/><circle cx="${x + r * 0.3}" cy="${y - r * 0.25}" r="${r * 0.12}" fill="#dcd6bd"/><circle cx="${x + r * 0.15}" cy="${y + r * 0.45}" r="${r * 0.1}" fill="#dcd6bd"/>`);
}
function starField(seed, n, y1 = 520) {
  const R = rng(seed); let s = '';
  for (let i = 0; i < n; i++) {
    const x = f1(-400 + R() * 2400), y = f1(-300 + R() * (y1 + 300)), r = f1(0.8 + R() * 2.2);
    s += `<circle class="cs-twinkle" style="animation-delay:${(-R() * 4).toFixed(2)}s;animation-duration:${(2 + R() * 3).toFixed(2)}s" cx="${x}" cy="${y}" r="${r}" fill="#fffbe8"/>`;
  }
  return s;
}
function cloud(x, y, s, fill = '#fff', shadow = '#d9e6f5', op = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s})" opacity="${op}"><path d="M-110 20 Q-120 -10 -86 -14 Q-80 -50 -40 -46 Q-20 -80 20 -66 Q50 -84 74 -52 Q112 -56 112 -16 Q132 0 112 20Z" fill="${shadow}"/><path d="M-110 12 Q-120 -16 -86 -20 Q-80 -56 -40 -52 Q-20 -86 20 -72 Q50 -90 74 -58 Q112 -62 112 -22 Q130 -6 110 12Z" fill="${fill}"/><ellipse cx="-20" cy="-50" rx="30" ry="10" fill="#fff" opacity=".6"/></g>`;
}
function cloudBank(seed, n, y0, y1, scale, fill, shadow, op = 1) {
  const R = rng(seed); let s = '';
  for (let i = 0; i < n; i++) {
    const x = f1(-500 + (i / n) * 2600 + R() * 200), y = f1(y0 + R() * (y1 - y0));
    s += `<g class="cs-drift" style="animation-duration:${(40 + R() * 40).toFixed(1)}s;animation-delay:${(-R() * 40).toFixed(1)}s">${cloud(x, y, f1(scale * (0.7 + R() * 0.6)), fill, shadow, op)}</g>`;
  }
  return s;
}
function ridgeD(seed, x0, x1, base, hmin, hmax, step, bottom = 1400) {
  const R = rng(seed); const pts = []; const peaks = [];
  let x = x0; let up = true;
  pts.push([x0, base]);
  while (x < x1) {
    x += step * (0.6 + R() * 0.8);
    const h = up ? hmin + R() * (hmax - hmin) : (hmin + R() * (hmax - hmin)) * (0.25 + R() * 0.25);
    const p = [f1(x), f1(base - h)];
    pts.push(p); if (up) peaks.push([p[0], p[1], h]);
    up = !up;
  }
  pts.push([x1 + 200, base]);
  return { d: `M${x0} ${bottom} L` + pts.map((p) => p.join(' ')).join(' L') + ` L${x1 + 200} ${bottom}Z`, peaks };
}
function mountains(D, key, seed, { x0 = -700, x1 = 2300, base, hmin, hmax, step = 220, top, bot, snow = false, line = 'none' }) {
  const { d, peaks } = ridgeD(seed, x0, x1, base, hmin, hmax, step);
  const fill = D.lin('mt-' + key, [[0, top], [1, bot]]);
  let caps = '';
  if (snow) {
    for (const [px, py, h] of peaks) {
      if (h < hmin * 1.05) continue;
      const w = h * 0.36, dy = h * 0.26;
      caps += `<path d="M${px} ${py} L${f1(px + w * 0.55)} ${f1(py + dy)} L${f1(px + w * 0.25)} ${f1(py + dy * 0.8)} L${f1(px + w * 0.05)} ${f1(py + dy * 1.1)} L${f1(px - w * 0.2)} ${f1(py + dy * 0.75)} L${f1(px - w * 0.5)} ${f1(py + dy)}Z" fill="#f4f8ff"/><path d="M${px} ${py} L${f1(px + w * 0.55)} ${f1(py + dy)} L${f1(px + w * 0.25)} ${f1(py + dy * 0.8)} L${f1(px + w * 0.05)} ${f1(py + dy * 1.1)}Z" fill="#c9d8ee"/>`;
    }
  }
  const shadeSide = peaks.map(([px, py, h]) => `<path d="M${px} ${py} L${f1(px + h * 0.55)} ${f1(py + h)} L${f1(px + h * 0.1)} ${f1(py + h)}Z" fill="#000" opacity=".12"/>`).join('');
  return `<path d="${d}" fill="${fill}" stroke="${line}" stroke-width="3"/>${shadeSide}${caps}`;
}
function hills(D, key, { base, amp = 40, waves = 5, top, bot, x0 = -700, x1 = 2300, phase = 0 }) {
  const fill = D.lin('hl-' + key, [[0, top], [1, bot]]);
  const seg = (x1 - x0) / waves; let d = `M${x0} 1500 L${x0} ${base}`;
  for (let i = 0; i < waves; i++) {
    const xa = x0 + i * seg, xb = xa + seg;
    d += ` Q${f1(xa + seg / 2)} ${f1(base - amp * (i % 2 ? -0.6 : 1) * (1 + 0.3 * Math.sin(i + phase)))} ${f1(xb)} ${base}`;
  }
  return `<path d="${d} L${x1} 1500Z" fill="${fill}"/>`;
}
function water(D, key, y, [a, b], { waves = true, glint = '#fff' } = {}) {
  const g = D.lin('wt-' + key, [[0, a], [1, b]]);
  let w = '';
  if (waves) {
    for (let i = 0; i < 9; i++) {
      const yy = y + 18 + i * i * 6;
      w += `<path class="cs-wave" style="animation-delay:${-i * 0.7}s" d="M-800 ${yy} q40 -8 80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0" fill="none" stroke="${glint}" stroke-opacity="${0.12 + i * 0.03}" stroke-width="${1.5 + i * 0.5}"/>`;
    }
  }
  return `<rect x="-900" y="${y}" width="3400" height="1200" fill="${g}"/>${w}`;
}
function aurora(D) {
  const g1 = D.lin('aur1', [[0, '#7dffb2', 0], [0.4, '#58f5a6', 0.75], [0.8, '#8a7dff', 0.35], [1, '#8a7dff', 0]]);
  const f = D.raw('aurblur', `<filter id="${D.id('aurblur')}" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>`);
  return `<g filter="${f}" opacity=".85">
    <path class="cs-aurora" d="M-300 120 C100 20 300 260 700 140 C1000 50 1200 220 1900 90 L1900 300 C1300 420 1000 260 700 360 C300 480 100 260 -300 340Z" fill="${g1}"/>
    <path class="cs-aurora" style="animation-delay:-3s" d="M-200 220 C200 120 500 330 900 230 C1200 150 1500 300 1900 220 L1900 330 C1500 420 1200 280 900 360 C500 440 200 300 -200 360Z" fill="${g1}" opacity=".7"/>
  </g>`;
}

/* --- trees & plants --- */
const pine = (x, y, s, c1 = '#1f5e3b', c2 = '#2f7d4f', snow = false) => `<g transform="translate(${x} ${y}) scale(${s})">
  <rect x="-5" y="-14" width="10" height="16" fill="#5b3a20"/>
  <path d="M0 -120 L26 -78 L14 -78 L36 -44 L20 -44 L44 -12 L-44 -12 L-20 -44 L-36 -44 L-14 -78 L-26 -78Z" fill="${c1}"/>
  <path d="M0 -120 L26 -78 L14 -78 L36 -44 L20 -44 L44 -12 L0 -12Z" fill="${c2}" opacity=".55"/>
  ${snow ? '<path d="M0 -120 L12 -100 L4 -96 L-4 -100 L-12 -100Z M-26 -78 L-14 -78 L-4 -74 L8 -78 L14 -78 L10 -72 L-20 -72Z M-36 -44 L-20 -44 L0 -40 L20 -44 L36 -44 L30 -38 L-30 -38Z" fill="#f4f8ff"/>' : ''}
</g>`;
const palm = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">
  <path d="M-6 0 Q-14 -80 10 -170 L22 -168 Q6 -80 10 0Z" fill="#8a5a2b"/>
  ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<path d="M${-6 + i * 1} ${-16 - i * 20} l16 -2" stroke="#5e3b17" stroke-width="2.4"/>`).join('')}
  <g transform="translate(16 -170)">
    <path d="M0 0 Q-50 -40 -110 -6 Q-60 -22 0 6Z" fill="#2e9b48"/><path d="M0 0 Q40 -50 110 -20 Q50 -26 0 6Z" fill="#3cb35a"/>
    <path d="M0 0 Q-30 -70 -70 -80 Q-30 -50 -4 4Z" fill="#45bf62"/><path d="M0 0 Q20 -76 64 -90 Q30 -50 4 4Z" fill="#2e9b48"/>
    <path d="M0 0 Q-60 10 -90 60 Q-50 20 0 6Z" fill="#279140"/><path d="M0 0 Q60 4 96 54 Q50 18 0 6Z" fill="#33a852"/>
    <circle cx="-6" cy="10" r="8" fill="#7a4a1d"/><circle cx="8" cy="12" r="8" fill="#6b3f16"/>
  </g></g>`;
const baobab = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">
  <path d="M-40 0 Q-30 -60 -34 -140 Q-60 -170 -90 -180 L-84 -190 Q-50 -184 -24 -160 Q-20 -196 -40 -220 L-30 -226 Q-4 -200 0 -168 Q10 -210 34 -228 L44 -220 Q22 -196 20 -160 Q50 -186 86 -192 L90 -182 Q50 -170 30 -140 Q28 -60 40 0Z" fill="#6b4a32"/>
  <path d="M-40 0 Q-30 -60 -34 -140 L-10 -140 Q-14 -60 -8 0Z" fill="#000" opacity=".15"/>
  <ellipse cx="-92" cy="-196" rx="38" ry="18" fill="#4f7a2a"/><ellipse cx="-40" cy="-232" rx="34" ry="16" fill="#5d8f30"/><ellipse cx="40" cy="-236" rx="36" ry="16" fill="#4f7a2a"/><ellipse cx="92" cy="-198" rx="38" ry="18" fill="#5d8f30"/>
</g>`;
const acacia = (x, y, s, c = '#3b5d22') => `<g transform="translate(${x} ${y}) scale(${s})">
  <path d="M-4 0 Q-2 -60 -30 -110 M-2 -50 Q10 -80 40 -104 M-2 -70 Q0 -96 4 -118" stroke="#4a3220" stroke-width="7" fill="none" stroke-linecap="round"/>
  <path d="M-110 -110 Q-60 -150 0 -144 Q70 -152 120 -112 Q60 -98 0 -104 Q-60 -96 -110 -110Z" fill="${c}"/>
  <path d="M-90 -116 Q-40 -140 10 -136" stroke="#6b8f3a" stroke-width="4" fill="none" opacity=".7"/>
</g>`;
const cypress = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-4" y="-10" width="8" height="12" fill="#5b3a20"/><path d="M0 -190 Q22 -120 18 -40 Q12 -6 0 -6 Q-12 -6 -18 -40 Q-22 -120 0 -190Z" fill="#2b5a2e"/><path d="M0 -190 Q22 -120 18 -40 Q12 -6 0 -6Z" fill="#000" opacity=".15"/></g>`;
const cherry = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">
  <path d="M-8 0 Q-4 -60 -30 -100 M-4 -50 Q20 -80 50 -96 M-6 -70 Q-10 -100 0 -130" stroke="#5a3324" stroke-width="10" fill="none" stroke-linecap="round"/>
  ${[[-60, -120, 46], [0, -150, 54], [60, -124, 46], [-20, -100, 40], [36, -92, 36], [-90, -96, 30], [90, -100, 30]].map(([cx, cy, r], i) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${i % 2 ? '#ffb7cd' : '#ffc9da'}"/><circle cx="${cx - r * 0.3}" cy="${cy - r * 0.3}" r="${r * 0.4}" fill="#fff" opacity=".35"/>`).join('')}
</g>`;
const bush = (x, y, s, c = '#3f8f3a') => `<g transform="translate(${x} ${y}) scale(${s})"><circle cx="-26" cy="-14" r="22" fill="${c}"/><circle cx="2" cy="-26" r="28" fill="${c}"/><circle cx="30" cy="-14" r="22" fill="${c}"/><circle cx="-4" cy="-36" r="12" fill="#fff" opacity=".15"/></g>`;
const fern = (x, y, s, c = '#1f8a4c') => `<g transform="translate(${x} ${y}) scale(${s})">${[-60, -30, 0, 30, 60].map((a, i) => `<path transform="rotate(${a})" d="M0 0 Q-24 -80 0 -150 Q24 -80 0 0Z" fill="${i % 2 ? c : '#27a65c'}"/>`).join('')}</g>`;

/* --- buildings & landmarks --- */
function cottage(x, y, s, night = false) {
  const win = night ? '#ffd36b' : '#cfe8ff';
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <rect x="-60" y="-70" width="120" height="70" fill="#a8282a"/><path d="M-60 -70 L-60 0 M-30 -70 L-30 0 M0 -70 L0 0 M30 -70 L30 0" stroke="#8a1c1e" stroke-width="2"/>
    <path d="M-72 -66 L0 -118 L72 -66Z" fill="#3a2b26"/><path d="M-72 -66 L0 -118 L72 -66" fill="none" stroke="#f4f0e8" stroke-width="4"/>
    <rect x="-44" y="-52" width="22" height="22" fill="${win}" stroke="#f4f0e8" stroke-width="4"/><rect x="22" y="-52" width="22" height="22" fill="${win}" stroke="#f4f0e8" stroke-width="4"/>
    <rect x="-10" y="-40" width="20" height="40" fill="#5a3a2a" stroke="#f4f0e8" stroke-width="3"/>
    <rect x="30" y="-128" width="14" height="30" fill="#5a4a44"/>
    ${night ? '<rect x="-44" y="-52" width="22" height="22" fill="#ffeaa0" opacity=".5"/>' : ''}
  </g>`;
}
function eiffel(D, x, y, s) {
  const g = D.lin('eiffel', [[0, '#a97a52'], [1, '#6b4a30']], 0, 0, 1, 0);
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="M-120 0 Q-60 -100 -26 -260 L-12 -470 L0 -520 L12 -470 L26 -260 Q60 -100 120 0 L80 0 Q40 -80 0 -90 Q-40 -80 -80 0Z" fill="${g}"/>
    <path d="M-92 -120 L92 -120 L86 -134 L-86 -134Z M-46 -270 L46 -270 L42 -282 L-42 -282Z" fill="#5a3c26"/>
    <path d="M-60 -134 L-22 -270 M60 -134 L22 -270 M-70 -134 L70 -134 M-30 -200 L30 -200 M-18 -270 L0 -470 L18 -270 M-14 -330 L14 -330 M-10 -400 L10 -400" stroke="#d1a47a" stroke-width="2.5" fill="none" opacity=".7"/>
    <path d="M-80 -20 L-50 -120 M80 -20 L50 -120 M-56 -60 L56 -60" stroke="#d1a47a" stroke-width="2" opacity=".5"/>
    <path d="M0 -520 L0 -560" stroke="#6b4a30" stroke-width="4"/>
  </g>`;
}
function clockTower(D, x, y, s) {
  const g = D.lin('ctower', [[0, '#e2c58f'], [1, '#a88651']], 0, 0, 1, 0);
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <rect x="-40" y="-330" width="80" height="330" fill="${g}"/>
    ${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="-30" y="${-60 - i * 40}" width="10" height="26" fill="#6b5330"/><rect x="-6" y="${-60 - i * 40}" width="10" height="26" fill="#6b5330"/><rect x="18" y="${-60 - i * 40}" width="10" height="26" fill="#6b5330"/>`).join('')}
    <rect x="-48" y="-410" width="96" height="84" fill="${g}" stroke="#7a5f34" stroke-width="3"/>
    <circle cx="0" cy="-368" r="32" fill="#fffbe8" stroke="#3d2f18" stroke-width="5"/>
    <path d="M0 -368 L0 -392 M0 -368 L16 -360" stroke="#222" stroke-width="4" stroke-linecap="round"/>
    <path d="M-48 -410 L0 -500 L48 -410Z" fill="#4a5a6a"/><path d="M0 -500 L0 -540" stroke="#c9a24a" stroke-width="4"/>
  </g>`;
}
function windmill(x, y, s) {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="M-34 0 L-24 -150 L24 -150 L34 0Z" fill="#e9dcc2"/><path d="M0 -150 L24 -150 L34 0 L4 0Z" fill="#000" opacity=".1"/>
    <path d="M-30 -150 Q0 -196 30 -150Z" fill="#7a3a2a"/>
    <rect x="-10" y="-40" width="20" height="40" fill="#6b4226"/><rect x="-8" y="-110" width="16" height="18" fill="#87c4ff" stroke="#fff" stroke-width="3"/>
    <g transform="translate(0 -150)"><g class="cs-spin" style="animation-duration:5s">
      ${[0, 90, 180, 270].map((a) => `<g transform="rotate(${a})"><rect x="-4" y="-130" width="8" height="130" fill="#5a3b22"/><rect x="4" y="-126" width="26" height="96" fill="#f8f2e2" stroke="#a88a60" stroke-width="2"/><path d="M4 -102 L30 -102 M4 -78 L30 -78 M4 -54 L30 -54 M17 -126 L17 -30" stroke="#a88a60" stroke-width="1.5"/></g>`).join('')}
      <circle r="9" fill="#3a2a1a"/></g></g>
  </g>`;
}
function rowHouses(seed, x0, x1, y, s, palette) {
  const R = rng(seed); let out = ''; let x = x0;
  while (x < x1) {
    const w = (60 + R() * 50) * s, h = (90 + R() * 90) * s, c = palette[Math.floor(R() * palette.length)];
    out += `<rect x="${f1(x)}" y="${f1(y - h)}" width="${f1(w)}" height="${f1(h)}" fill="${c}"/><path d="M${f1(x - 4)} ${f1(y - h)} L${f1(x + w / 2)} ${f1(y - h - 34 * s)} L${f1(x + w + 4)} ${f1(y - h)}Z" fill="#6b3a2a"/>`;
    for (let r = 0; r < Math.floor(h / (34 * s)); r++) for (let c2 = 0; c2 < Math.floor(w / (26 * s)); c2++)
      out += `<rect x="${f1(x + 8 * s + c2 * 26 * s)}" y="${f1(y - h + 12 * s + r * 34 * s)}" width="${f1(12 * s)}" height="${f1(18 * s)}" fill="#fff6d8" opacity=".85"/>`;
    x += w + 4 * s;
  }
  return out;
}
function colosseum(D, x, y, s) {
  const g = D.lin('colo', [[0, '#f1d3a0'], [1, '#c49a62']]);
  let arches = '';
  for (let r = 0; r < 3; r++) for (let i = 0; i < 12; i++) {
    const ax = -230 + i * 40, ay = -40 - r * 56;
    if (r === 2 && i > 8) continue;
    arches += `<path d="M${ax} ${ay} L${ax} ${ay - 26} Q${ax + 13} ${ay - 42} ${ax + 26} ${ay - 26} L${ax + 26} ${ay}Z" fill="#7a5530"/>`;
  }
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="M-250 0 L-250 -170 L120 -190 L250 -140 L250 0Z" fill="${g}"/>
    <path d="M110 -190 L250 -140 L250 -110 L120 -150Z" fill="#c49a62"/>
    <path d="M-250 -170 L120 -190 L120 -206 L-250 -184Z" fill="#e7c48c"/>
    ${arches}
    <path d="M-250 -54 L250 -54 M-250 -110 L250 -110" stroke="#b08550" stroke-width="5"/>
  </g>`;
}
function onionChurch(D, x, y, s) {
  const dome = (cx, cy, r, c1, c2) => `<path d="M${cx} ${cy - r * 2.1} Q${cx + r * 0.2} ${cy - r * 1.6} ${cx + r} ${cy - r * 0.9} Q${cx + r * 1.2} ${cy - r * 0.2} ${cx + r * 0.7} ${cy} L${cx - r * 0.7} ${cy} Q${cx - r * 1.2} ${cy - r * 0.2} ${cx - r} ${cy - r * 0.9} Q${cx - r * 0.2} ${cy - r * 1.6} ${cx} ${cy - r * 2.1}Z" fill="${c1}"/>
    <path d="M${cx - r * 0.5} ${cy - r * 1.2} Q${cx} ${cy - r * 0.4} ${cx + r * 0.5} ${cy - r * 1.2} M${cx - r * 0.8} ${cy - r * 0.5} Q${cx} ${cy + r * 0.1} ${cx + r * 0.8} ${cy - r * 0.5}" stroke="${c2}" stroke-width="${r * 0.22}" fill="none"/>
    <path d="M${cx} ${cy - r * 2.1} L${cx} ${cy - r * 2.7} M${cx - r * 0.25} ${cy - r * 2.45} L${cx + r * 0.25} ${cy - r * 2.45}" stroke="#e0b03a" stroke-width="4"/>`;
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <rect x="-120" y="-150" width="240" height="150" fill="#f4e6d0"/><rect x="-36" y="-240" width="72" height="100" fill="#efdcc0"/>
    <rect x="-110" y="-200" width="50" height="60" fill="#e9d2b0"/><rect x="60" y="-200" width="50" height="60" fill="#e9d2b0"/>
    <path d="M-20 0 L-20 -50 Q0 -74 20 -50 L20 0Z" fill="#6b4226"/>
    ${dome(0, -240, 44, '#e2453a', '#ffd166')}${dome(-85, -200, 28, '#2a9d8f', '#fff')}${dome(85, -200, 28, '#3a6ee8', '#ffd166')}
    ${[-90, -60, 60, 90].map((wx) => `<rect x="${wx - 8}" y="-120" width="16" height="30" rx="8" fill="#8ab6e0"/>`).join('')}
  </g>`;
}
function whiteVillage(x, y, s) {
  const house = (hx, hy, w, h, dome) => `<rect x="${hx}" y="${hy - h}" width="${w}" height="${h}" fill="#fbfbf7"/><rect x="${hx + w * 0.3}" y="${hy - h * 0.6}" width="${w * 0.22}" height="${h * 0.3}" fill="#2b6fd6"/>${dome ? `<path d="M${hx + w * 0.1} ${hy - h} Q${hx + w / 2} ${hy - h - w * 0.7} ${hx + w * 0.9} ${hy - h}Z" fill="#2b6fd6"/>` : ''}`;
  return `<g transform="translate(${x} ${y}) scale(${s})">${house(-160, 0, 80, 60, false)}${house(-90, -30, 70, 70, true)}${house(-30, 10, 90, 70, false)}${house(50, -20, 70, 56, false)}${house(110, 0, 60, 80, true)}</g>`;
}
function skyline(D, seed, x0, x1, y, s, night = false) {
  const R = rng(seed); let out = ''; let x = x0;
  const g = D.lin('glass', [[0, night ? '#2b3d6b' : '#8fc3e8'], [1, night ? '#14203d' : '#4a7fb0']], 0, 0, 1, 0);
  while (x < x1) {
    const w = (50 + R() * 60) * s, h = (180 + R() * 320) * s;
    const top = y - h;
    out += `<rect x="${f1(x)}" y="${f1(top)}" width="${f1(w)}" height="${f1(h)}" fill="${g}"/>`;
    out += `<rect x="${f1(x + w * 0.7)}" y="${f1(top)}" width="${f1(w * 0.3)}" height="${f1(h)}" fill="#000" opacity=".15"/>`;
    if (R() > 0.6) out += `<path d="M${f1(x + w / 2)} ${f1(top - 50 * s)} L${f1(x + w / 2)} ${f1(top)}" stroke="#7d8a9a" stroke-width="${f1(3 * s)}"/>`;
    if (R() > 0.7) out += `<path d="M${f1(x)} ${f1(top)} L${f1(x + w / 2)} ${f1(top - 40 * s)} L${f1(x + w)} ${f1(top)}Z" fill="#6d84a3"/>`;
    for (let yy = top + 12 * s; yy < y - 10; yy += 22 * s) for (let xx = x + 8 * s; xx < x + w - 10 * s; xx += 16 * s)
      if (R() > (night ? 0.45 : 0.75)) out += `<rect x="${f1(xx)}" y="${f1(yy)}" width="${f1(8 * s)}" height="${f1(10 * s)}" fill="${night ? '#ffe08a' : '#d9efff'}" opacity="${night ? 0.9 : 0.7}"/>`;
    x += w + (6 + R() * 10) * s;
  }
  return out;
}
function mayan(D, x, y, s) {
  const g = D.lin('maya', [[0, '#cfc19a'], [1, '#8f8460']]);
  let steps = '';
  for (let i = 0; i < 7; i++) { const w = 300 - i * 36, h = 34; steps += `<rect x="${-w / 2}" y="${-(i + 1) * h}" width="${w}" height="${h}" fill="${g}" stroke="#6f6648" stroke-width="2"/><rect x="${w / 2 - 22}" y="${-(i + 1) * h}" width="22" height="${h}" fill="#000" opacity=".12"/>`; }
  return `<g transform="translate(${x} ${y}) scale(${s})">${steps}
    <path d="M-24 0 L-14 -238 L14 -238 L24 0Z" fill="#a89a72" stroke="#6f6648" stroke-width="2"/>${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => `<path d="M${-22 + i * 0.8} ${-i * 20} L${22 - i * 0.8} ${-i * 20}" stroke="#6f6648" stroke-width="2"/>`).join('')}
    <rect x="-50" y="-300" width="100" height="62" fill="#b8aa80" stroke="#6f6648" stroke-width="2"/><rect x="-16" y="-284" width="32" height="46" fill="#3a3326"/>
    <path d="M-56 -300 L56 -300 L44 -316 L-44 -316Z" fill="#9a8c64"/>
    <path d="M-150 -34 Q-120 -60 -100 -40 M120 -100 Q140 -130 160 -110" stroke="#3f8f3a" stroke-width="10" fill="none" stroke-linecap="round"/>
  </g>`;
}
function pyramid(D, x, y, s) {
  return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-160 0 L0 -170 L160 0Z" fill="#e8c27a"/><path d="M0 -170 L160 0 L40 0Z" fill="#b98a46"/>${[1, 2, 3, 4, 5, 6].map((i) => `<path d="M${-160 + i * 24} ${-i * 24 * 1.06} L${f1(40 - i * 5)} ${-i * 24 * 1.06}" stroke="#c99f5c" stroke-width="2" opacity=".6"/>`).join('')}</g>`;
}
function domeMosque(D, x, y, s, night = false) {
  const tile = D.lin('tile', [[0, '#4fc3f7'], [1, '#1565c0']]);
  const win = night ? '#ffd36b' : '#2a3a5a';
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <rect x="-120" y="-120" width="240" height="120" fill="#e9c89a"/><path d="M-120 -120 L120 -120" stroke="#c99a5a" stroke-width="6"/>
    <path d="M-40 0 L-40 -70 Q0 -110 40 -70 L40 0Z" fill="${tile}"/><path d="M-30 0 L-30 -66 Q0 -96 30 -66 L30 0Z" fill="${win}"/>
    <rect x="-70" y="-150" width="140" height="34" fill="#e1bd88"/>
    <path d="M-70 -150 Q-72 -250 0 -262 Q72 -250 70 -150Z" fill="${tile}"/><path d="M-40 -170 Q-40 -236 0 -246" stroke="#b3e5fc" stroke-width="6" fill="none" opacity=".7"/>
    <path d="M0 -262 L0 -292" stroke="#e0b03a" stroke-width="5"/><circle cx="0" cy="-298" r="7" fill="#e0b03a"/>
    <rect x="-176" y="-300" width="28" height="300" fill="#e1bd88"/><path d="M-182 -300 L-142 -300 L-142 -312 L-182 -312Z" fill="#c99a5a"/><path d="M-176 -312 Q-162 -360 -148 -312Z" fill="${tile}"/>
    <rect x="148" y="-300" width="28" height="300" fill="#e1bd88"/><path d="M142 -300 L182 -300 L182 -312 L142 -312Z" fill="#c99a5a"/><path d="M148 -312 Q162 -360 176 -312Z" fill="${tile}"/>
    ${[-100, 70].map((wx) => `<rect x="${wx}" y="-96" width="28" height="40" rx="14" fill="${win}"/>`).join('')}
  </g>`;
}
function pagoda(x, y, s) {
  let tiers = '';
  for (let i = 0; i < 5; i++) {
    const w = 150 - i * 22, by = -i * 70;
    tiers += `<rect x="${-w / 2 + 14}" y="${by - 52}" width="${w - 28}" height="52" fill="#c0392b"/><rect x="${-w / 2 + 26}" y="${by - 44}" width="${w - 52}" height="30" fill="#f5d48a" opacity=".6"/>
      <path d="M${-w / 2 - 26} ${by - 46} Q${-w / 2} ${by - 54} ${-w / 2 + 10} ${by - 68} L${w / 2 - 10} ${by - 68} Q${w / 2} ${by - 54} ${w / 2 + 26} ${by - 46} Q${w / 2} ${by - 50} ${w / 2 - 14} ${by - 52} L${-w / 2 + 14} ${by - 52} Q${-w / 2} ${by - 50} ${-w / 2 - 26} ${by - 46}Z" fill="#2c3e50"/>`;
  }
  return `<g transform="translate(${x} ${y}) scale(${s})">${tiers}<path d="M0 -348 L0 -420" stroke="#e0b03a" stroke-width="6"/>${[0, 1, 2, 3].map((i) => `<circle cx="0" cy="${-360 - i * 14}" r="${7 - i}" fill="#e0b03a"/>`).join('')}</g>`;
}
const torii = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-70" y="-150" width="14" height="150" fill="#d6352b"/><rect x="56" y="-150" width="14" height="150" fill="#d6352b"/><rect x="-86" y="-130" width="172" height="12" fill="#d6352b"/><path d="M-104 -160 Q0 -150 104 -160 L98 -172 Q0 -162 -98 -172Z" fill="#2b2b2b"/><rect x="-96" y="-164" width="192" height="10" fill="#d6352b"/></g>`;
function fuji(D, x, y, s) {
  const g = D.lin('fuji', [[0, '#7b8fc9'], [1, '#a9b7e0']]);
  return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-420 0 Q-200 -120 -70 -300 L70 -300 Q200 -120 420 0Z" fill="${g}"/><path d="M-70 -300 L70 -300 Q110 -250 130 -220 L100 -230 L80 -200 L50 -226 L20 -196 L-10 -228 L-40 -200 L-60 -230 L-100 -210 L-130 -220 Q-110 -250 -70 -300Z" fill="#fbfcff"/></g>`;
}
function uluru(D, x, y, s) {
  const g = D.lin('uluru', [[0, '#e0703a'], [1, '#9a3a17']]);
  return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-300 0 Q-290 -60 -240 -96 Q-120 -130 0 -124 Q160 -134 250 -100 Q300 -70 310 0Z" fill="${g}"/>${[-200, -130, -60, 10, 80, 150, 220].map((sx) => `<path d="M${sx} -110 Q${sx + 10} -60 ${sx - 6} 0" stroke="#7a2a0e" stroke-width="5" fill="none" opacity=".45"/>`).join('')}<path d="M-240 -96 Q-120 -126 0 -120 Q160 -130 250 -100" stroke="#f6a06a" stroke-width="6" fill="none" opacity=".7"/></g>`;
}
function opera(x, y, s) {
  const shell = (sx, w, h, lean) => `<path d="M${sx} 0 Q${sx + lean} ${-h} ${sx + w} ${-h * 0.95} Q${sx + w * 0.7} ${-h * 0.4} ${sx + w * 0.9} 0Z" fill="#fbfbf7" stroke="#c9cfd6" stroke-width="3"/><path d="M${sx + w * 0.35} 0 Q${sx + lean * 0.6} ${-h * 0.6} ${sx + w * 0.8} ${-h * 0.9}" stroke="#d6dbe2" stroke-width="3" fill="none"/>`;
  return `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-200" y="-20" width="420" height="24" fill="#d8b88a"/>${shell(-180, 100, 130, 10)}${shell(-110, 110, 170, 20)}${shell(-20, 110, 150, 20)}${shell(70, 90, 110, 16)}${shell(130, 70, 80, 12)}</g>`;
}
function iceberg(D, x, y, s, flip = 1) {
  const g = D.lin('ice', [[0, '#ffffff'], [1, '#a9d6f5']]);
  const u = D.lin('iceU', [[0, '#7fc3ea', 0.7], [1, '#1f5f9a', 0]]);
  return `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">
    <path d="M-160 0 L-120 60 L-20 110 L90 80 L150 20Z" fill="${u}"/>
    <path d="M-170 0 L-140 -60 L-90 -80 L-60 -170 L-10 -120 L30 -210 L80 -110 L130 -90 L170 0Z" fill="${g}"/>
    <path d="M30 -210 L80 -110 L130 -90 L170 0 L60 0 L40 -100Z" fill="#8fc2e8" opacity=".55"/>
    <path d="M-60 -170 L-10 -120 L-30 -60 L-90 -80Z" fill="#cfe8fb"/>
  </g>`;
}
function lighthouse(x, y, s) {
  return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-30 0 L-20 -200 L20 -200 L30 0Z" fill="#fff"/>${[0, 1, 2].map((i) => `<path d="M${-28 + i * 3} ${-30 - i * 60} L${28 - i * 3} ${-30 - i * 60} L${27 - i * 3} ${-55 - i * 60} L${-27 + i * 3} ${-55 - i * 60}Z" fill="#d6352b"/>`).join('')}<rect x="-24" y="-236" width="48" height="36" fill="#ffe680"/><path d="M-30 -236 L0 -262 L30 -236Z" fill="#d6352b"/><g class="cs-beam"><path d="M0 -218 L-420 -280 L-420 -156Z" fill="#fff6b0" opacity=".25"/></g></g>`;
}
function kilimanjaro(D, x, y, s) {
  const g = D.lin('kili', [[0, '#7a6a8a'], [1, '#b79a7a']]);
  return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-500 0 Q-300 -90 -140 -210 L140 -214 Q300 -90 500 0Z" fill="${g}"/><path d="M-140 -210 L140 -214 L170 -186 L120 -190 L90 -170 L50 -192 L0 -176 L-40 -196 L-90 -176 L-120 -194 L-168 -184Z" fill="#fbfcff"/></g>`;
}
function giraffe(x, y, s) {
  return `<g transform="translate(${x} ${y}) scale(${s})" fill="#e0a640"><path d="M-40 0 L-36 -70 L36 -70 L40 0 L30 0 L26 -50 L-26 -50 L-30 0Z"/><ellipse cx="0" cy="-80" rx="48" ry="22"/><path d="M30 -90 L60 -200 L76 -196 L52 -80Z"/><path d="M60 -200 L94 -190 L92 -178 L64 -186Z"/><path d="M62 -206 L60 -218 M70 -204 L70 -216" stroke="#e0a640" stroke-width="4"/>${[[-20, -84], [6, -76], [24, -88], [56, -140], [62, -170]].map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="7" fill="#9a5a1a"/>`).join('')}</g>`;
}
function birds(seed, n, y0, y1) {
  const R = rng(seed); let s = '';
  for (let i = 0; i < n; i++) {
    const x = f1(-200 + R() * 1800), y = f1(y0 + R() * (y1 - y0)), sc = f1(0.6 + R() * 0.8);
    s += `<g class="cs-bird" style="animation-duration:${(18 + R() * 10).toFixed(1)}s;animation-delay:${(-R() * 20).toFixed(1)}s"><g transform="translate(${x} ${y}) scale(${sc})"><path class="cs-flap" d="M-16 0 Q-8 -10 0 0 Q8 -10 16 0" fill="none" stroke="#2a2a3a" stroke-width="3" stroke-linecap="round"/></g></g>`;
  }
  return s;
}
function reef(seed, y) {
  const R = rng(seed); let s = '';
  const cols = ['#ff7a8a', '#ffb347', '#c77dff', '#ff5fa2', '#ffd166'];
  for (let i = 0; i < 22; i++) {
    const x = f1(-300 + R() * 2200), yy = f1(y + R() * 160), c = cols[i % cols.length], h = 20 + R() * 40;
    s += i % 2 ? `<path d="M${x} ${yy} q-10 -${f1(h)} 0 -${f1(h * 1.4)} M${x} ${yy} q10 -${f1(h * 0.8)} 18 -${f1(h * 1.2)} M${x} ${yy} q-14 -${f1(h * 0.5)} -24 -${f1(h * 0.9)}" stroke="${c}" stroke-width="7" stroke-linecap="round" fill="none" opacity=".75"/>`
      : `<ellipse cx="${x}" cy="${yy}" rx="${f1(h * 0.8)}" ry="${f1(h * 0.5)}" fill="${c}" opacity=".6"/>`;
  }
  return s;
}

/* --- vehicles --- */
function plane(D, { crew = true, s = 1 } = {}) {
  const red = D.lin('pl-red', [[0, '#ff8a7a'], [0.45, '#e0352b'], [1, '#8f1510']]);
  const yel = D.lin('pl-yel', [[0, '#ffe58a'], [1, '#e0a21a']]);
  const metal = D.lin('pl-metal', [[0, '#f4f7fb'], [1, '#8c98a8']]);
  const head = (id, vb, x, y, sz) => `<g transform="translate(${x} ${y}) scale(${sz / 400})">${characterSVG(id, { mood: 'happy', animated: true }).replace('viewBox="0 0 400 400"', `viewBox="${vb}" width="400" height="400"`)}</g>`;
  const L = '#4a0d08';
  return `<g transform="scale(${s})"><g class="cs-bob">
    <g class="cs-crew${crew ? '' : ' cs-hidden'}">
      <path class="cs-flap-scarf" d="M-118 -66 Q-170 -84 -236 -70 Q-210 -62 -226 -48 Q-170 -52 -112 -52Z" fill="#d6352b" stroke="${L}" stroke-width="2"/>
      ${head('atlas', '60 0 280 280', -168, -174, 136)}
      ${head('globby', '60 40 280 280', -44, -150, 112)}
    </g>
    <path d="M-200 -14 L-178 -98 Q-172 -108 -158 -104 L-124 -20Z" fill="${red}" stroke="${L}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M-186 -60 L-150 -58" stroke="#fff" stroke-width="6"/>
    <ellipse cx="-172" cy="-6" rx="50" ry="11" fill="${yel}" stroke="${L}" stroke-width="3"/>
    <path d="M-216 -8 Q-160 -48 -20 -46 Q140 -48 188 -16 Q206 6 188 28 Q120 52 -40 48 Q-170 42 -216 -8Z" fill="${red}" stroke="${L}" stroke-width="5"/>
    <path d="M-196 6 Q-40 26 192 8" stroke="#fff" stroke-width="10" fill="none"/><path d="M-196 6 Q-40 26 192 8" stroke="#ffd166" stroke-width="3" fill="none"/>
    <path d="M-150 -30 Q-40 -40 120 -34" stroke="#fff" stroke-opacity=".45" stroke-width="6" fill="none" stroke-linecap="round"/>
    <ellipse cx="-100" cy="-42" rx="44" ry="9" fill="#3a1a12" stroke="${L}" stroke-width="3"/>
    <ellipse cx="8" cy="-44" rx="40" ry="9" fill="#3a1a12" stroke="${L}" stroke-width="3"/>
    <path d="M-70 -50 L-60 -78 L-50 -50Z M36 -52 L46 -80 L56 -52Z" fill="#cfeeff" fill-opacity=".7" stroke="${L}" stroke-width="2"/>
    <circle cx="94" cy="10" r="20" fill="#fff" stroke="${L}" stroke-width="3"/><text x="94" y="18" text-anchor="middle" font-family="Fredoka, system-ui" font-weight="700" font-size="22" fill="#d6352b">GQ</text>
    <path d="M-30 40 L-40 86 M90 40 L100 86" stroke="#333" stroke-width="7" stroke-linecap="round"/>
    <circle cx="-40" cy="88" r="18" fill="#2a2a2a"/><circle cx="-40" cy="88" r="7" fill="#c9ced6"/><circle cx="100" cy="88" r="18" fill="#2a2a2a"/><circle cx="100" cy="88" r="7" fill="#c9ced6"/>
    <path d="M-90 22 L160 22 Q182 26 160 36 L50 86 Q24 94 -10 90 L-130 44 Q-142 26 -90 22Z" fill="${yel}" stroke="${L}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M-60 34 L130 30 M-40 52 L80 48" stroke="#fff" stroke-opacity=".5" stroke-width="3"/>
    ${[-60, -20, 20, 60, 100].map((rx) => `<circle cx="${rx}" cy="40" r="2.5" fill="#b07a10"/>`).join('')}
    <ellipse cx="192" cy="6" rx="15" ry="28" fill="${metal}" stroke="${L}" stroke-width="3"/>
    <path d="M198 -10 Q232 6 198 22Z" fill="${yel}" stroke="${L}" stroke-width="3"/>
    <g class="cs-prop"><ellipse cx="214" cy="6" rx="7" ry="78" fill="#3b2a20" opacity=".75"/><ellipse cx="214" cy="6" rx="3" ry="78" fill="#fff" opacity=".35"/></g>
    <ellipse cx="214" cy="6" rx="5" ry="82" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="2"/>
  </g></g>`;
}

/* ================================================================== */
/* stage / timeline                                                    */
/* ================================================================== */

class Stage {
  constructor(container, sceneId, opts) {
    this.container = container;
    this.lang = opts.lang === 'sv' ? 'sv' : 'en';
    this.opts = opts;
    this.id = ++PLAY;
    this.D = mkDefs(`cs${this.id}`);
    this.events = []; this.tweens = []; this.layers = []; this.actors = {};
    this.cam = { x: 0, y: 0, z: 1 };
    this.end = 8000; this.done = false; this.ei = 0;
    this.reduced = (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) || document.documentElement.classList.contains('reduce-motion');
    if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
    const r = container.getBoundingClientRect();
    this.aspect = r.width && r.height ? r.width / r.height : 16 / 9;
    this.k = Math.max(0.42, Math.min(1, this.aspect / (16 / 9)));
    const root = document.createElement('div');
    root.className = `cs-root cs-scene-${sceneId}${this.aspect < 1 ? ' cs-portrait' : ''}`;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', this.lang === 'sv' ? 'Film' : 'Cutscene');
    root.innerHTML = `
      <svg class="cs-stage" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><defs></defs><g class="cs-world"></g><g class="cs-screen"></g></svg>
      <div class="cs-vignette"></div>
      <div class="cs-overlay"></div>
      <div class="cs-bar cs-bar-top"></div><div class="cs-bar cs-bar-bot"></div>
      <div class="cs-sub" aria-live="polite"><span class="cs-name"></span><span class="cs-line"></span></div>
      <div class="cs-flash"></div><div class="cs-fade on"></div>
      <button class="cs-skip" type="button">${this.lang === 'sv' ? 'Hoppa över' : 'Skip'} <span aria-hidden="true">▸▸</span></button>`;
    container.appendChild(root);
    this.root = root;
    this.svg = root.querySelector('svg');
    this.defsEl = root.querySelector('defs');
    this.world = root.querySelector('.cs-world');
    this.screen = root.querySelector('.cs-screen');
    this.overlay = root.querySelector('.cs-overlay');
    this.sub = root.querySelector('.cs-sub');
    this.fadeEl = root.querySelector('.cs-fade');
    this.flashEl = root.querySelector('.cs-flash');
    if (this.reduced) root.classList.add('cs-reduced');
  }
  t(x) { return typeof x === 'object' && x ? (x[this.lang] || x.en) : x; }
  X(x) { return 800 + (x - 800) * this.k; }
  at(t, fn) {
    const e = { t, fn };
    if (!this.started) { this.events.push(e); return; }
    let i = this.events.length;
    while (i > this.ei && this.events[i - 1].t > t) i--;
    this.events.splice(i, 0, e);
  }
  sfx(t, name) { this.at(t, () => { try { this.opts.sfx && this.opts.sfx(name); } catch (e) { /* ignore */ } }); }
  flushDefs() {
    if (this.D.out.length) { this.defsEl.insertAdjacentHTML('beforeend', this.D.out.join('')); this.D.out.length = 0; }
  }
  layer(depth, html = '', cls = '') {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('class', 'cs-layer ' + cls);
    if (depth === 0) this.screen.appendChild(g); else this.world.appendChild(g);
    this.flushDefs();
    g.innerHTML = html;
    this.flushDefs();
    this.layers.push({ g, depth });
    return g;
  }
  add(layer, html) { layer.insertAdjacentHTML('beforeend', html); this.flushDefs(); }
  clear() {
    this.world.innerHTML = ''; this.screen.innerHTML = ''; this.overlay.innerHTML = '';
    this.layers = []; this.actors = {};
    this.tweens = this.tweens.filter((t) => t.keep);
  }
  tween(obj, to, dur, ease = 'inOut', onUpdate) {
    this.tweens.push({ obj, to, dur, ease, onUpdate, start: null });
  }
  camTo(to, dur, ease = 'inOut') { this.tween(this.cam, to, this.reduced ? 0 : dur, ease); }
  setCam(c) { Object.assign(this.cam, { x: 0, y: 0, z: 1 }, c); }
  applyCam() {
    const { x, y, z } = this.cam;
    for (const { g, depth } of this.layers) {
      if (!depth) continue;
      const zz = 1 + (z - 1) * depth;
      g.setAttribute('transform', `translate(800 450) scale(${zz.toFixed(4)}) translate(${(-800 - x * depth).toFixed(2)} ${(-450 - y * depth).toFixed(2)})`);
    }
  }
  // place a character; (x, y) is the feet position
  actor(id, { x = 800, y = 800, h = 360, mood = 'idle', flip = false, layer = this.main, s = 1, o = 1, r = 0 } = {}) {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('class', 'cs-actor');
    const svgStr = characterSVG(id, { mood, flip, animated: true }).replace('<svg ', '<svg width="400" height="400" ');
    g.innerHTML = `<g transform="translate(${-h / 2} ${-h * 0.975}) scale(${h / 400})">${svgStr}</g>`;
    (layer || this.world).appendChild(g);
    const S = this;
    const st = { x, y, s, o, r };
    const a = {
      id, g, st, h,
      svg: g.querySelector('svg'),
      apply() { g.setAttribute('transform', `translate(${f1(st.x)} ${f1(st.y)}) rotate(${f1(st.r)}) scale(${st.s.toFixed(3)})`); g.style.opacity = st.o; },
      mood(m) {
        const svg = a.svg; if (!svg) return a;
        svg.classList.forEach((c) => { if (c.startsWith('mood-')) svg.classList.remove(c); });
        svg.classList.add(`mood-${m}`); a.cur = m; return a;
      },
      to(props, dur, ease = 'inOut') { S.tween(st, props, S.reduced ? Math.min(dur, 1) : dur, ease, () => a.apply()); return a; },
      // arc-jump to a point
      hop(x2, y2, dur = 600, height = 120) {
        const x1 = st.x, y1 = st.y, p = { p: 0 };
        S.tween(p, { p: 1 }, S.reduced ? 1 : dur, 'linear', () => { st.x = x1 + (x2 - x1) * p.p; st.y = y1 + (y2 - y1) * p.p - Math.sin(p.p * Math.PI) * height; a.apply(); });
        return a;
      },
      // walk with a bobbing gait
      walk(x2, dur = 1400, steps = 5) {
        const x1 = st.x, y1 = st.y, p = { p: 0 };
        S.tween(p, { p: 1 }, S.reduced ? 1 : dur, 'inOut', () => { st.x = x1 + (x2 - x1) * p.p; st.y = y1 - Math.abs(Math.sin(p.p * Math.PI * steps)) * 14; st.r = Math.sin(p.p * Math.PI * steps * 2) * 2.5; a.apply(); });
        return a;
      },
    };
    a.cur = mood;
    a.apply();
    this.actors[id] = a;
    return a;
  }
  // free-form SVG object (plane, effects) with the same transform state
  prop(html, { x = 0, y = 0, s = 1, r = 0, o = 1, layer = this.main } = {}) {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('class', 'cs-prop-obj');
    this.flushDefs();
    g.innerHTML = html;
    this.flushDefs();
    (layer || this.world).appendChild(g);
    const S = this; const st = { x, y, s, r, o };
    const p = {
      g, st,
      apply() { g.setAttribute('transform', `translate(${f1(st.x)} ${f1(st.y)}) rotate(${f1(st.r)}) scale(${st.s.toFixed(3)})`); g.style.opacity = st.o; },
      to(props, dur, ease = 'inOut') { S.tween(st, props, S.reduced ? 1 : dur, ease, () => p.apply()); return p; },
    };
    p.apply();
    return p;
  }
  shot(t, build) {
    if (t > 0) this.at(t - 280, () => this.fadeEl.classList.add('on'));
    this.at(t, () => { this.clear(); build(); this.applyCam(); this.fadeEl.classList.remove('on'); });
  }
  say(t, who, text, dur = 2800) {
    this.at(t, () => {
      const c = who ? charOf(who) : null;
      const nm = this.sub.querySelector('.cs-name');
      nm.textContent = c ? this.t(c.name) : '';
      nm.style.setProperty('--c', c ? c.color : '#888');
      nm.hidden = !c;
      this.sub.querySelector('.cs-line').textContent = this.t(text);
      this.sub.classList.remove('on'); void this.sub.offsetWidth; this.sub.classList.add('on');
      const a = who && this.actors[who];
      if (a) { a.prevMood = a.cur === 'talking' ? a.prevMood : a.cur; a.mood('talking'); }
    });
    this.at(t + dur, () => {
      this.sub.classList.remove('on');
      const a = who && this.actors[who];
      if (a && a.cur === 'talking') a.mood(a.prevMood || 'idle');
    });
  }
  card(t, dur, html, cls = 'cs-title') {
    let el;
    this.at(t, () => { el = document.createElement('div'); el.className = cls; el.innerHTML = html; this.overlay.appendChild(el); requestAnimationFrame(() => el && el.classList.add('on')); });
    if (dur) this.at(t + dur, () => { if (el) { el.classList.remove('on'); el.classList.add('off'); const e = el; setTimeout(() => e.remove(), 600); } });
  }
  flash(t, layer, x) {
    this.at(t, () => {
      this.flashEl.classList.remove('go'); void this.flashEl.offsetWidth; this.flashEl.classList.add('go');
      const L = layer && layer();
      if (L) {
        const R = rng(Math.floor(t) + 3); let px = x, py = -60, d = `M${px} ${py}`;
        while (py < 560) { px += -40 + R() * 80; py += 40 + R() * 50; d += ` L${f1(px)} ${f1(py)}`; }
        const el = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        el.setAttribute('d', d); el.setAttribute('class', 'cs-bolt');
        L.appendChild(el); setTimeout(() => el.remove(), 450);
      }
    });
  }
  shake(t, dur = 600) {
    this.at(t, () => { if (this.reduced) return; this.root.classList.add('cs-shake'); });
    this.at(t + dur, () => this.root.classList.remove('cs-shake'));
  }
  particles(kind, n = 60, seed = 1) {
    const R = rng(seed * 97 + n); let s = '';
    const cols = ['#ff4d6d', '#ffd166', '#06d6a0', '#118ab2', '#9b5de5', '#f15bb5', '#fee440'];
    for (let i = 0; i < n; i++) {
      const x = f1(-100 + R() * 1800), y = f1(-120 - R() * 300), d = (-R() * 12).toFixed(2);
      const st = (dur, extra = '') => `style="animation-duration:${dur.toFixed(2)}s;animation-delay:${d}s;${extra}"`;
      switch (kind) {
        case 'snow': s += `<circle class="cs-p cs-snow" ${st(6 + R() * 6, `--dx:${Math.round(-80 + R() * 160)}px`)} cx="${x}" cy="${y}" r="${f1(2 + R() * 5)}" fill="#fff" opacity="${(0.6 + R() * 0.4).toFixed(2)}"/>`; break;
        case 'rain': s += `<path class="cs-p cs-rain" ${st(0.6 + R() * 0.5)} d="M${x} ${y} l-14 46" stroke="#cfe3ff" stroke-opacity=".55" stroke-width="2.4" stroke-linecap="round"/>`; break;
        case 'petals': s += `<ellipse class="cs-p cs-petal" ${st(7 + R() * 6, `--dx:${Math.round(100 + R() * 300)}px`)} cx="${x}" cy="${y}" rx="${f1(5 + R() * 4)}" ry="${f1(3 + R() * 2)}" fill="${R() > 0.5 ? '#ffc0d6' : '#ff9fbf'}"/>`; break;
        case 'leaves': s += `<path class="cs-p cs-petal" ${st(7 + R() * 6, `--dx:${Math.round(-200 + R() * 400)}px`)} d="M${x} ${y} q8 -10 18 0 q-8 10 -18 0Z" fill="${R() > 0.5 ? '#3cb35a' : '#8ad04a'}"/>`; break;
        case 'dust': s += `<circle class="cs-p cs-dust" ${st(5 + R() * 6)} cx="${f1(-200 - R() * 300)}" cy="${f1(200 + R() * 700)}" r="${f1(1.5 + R() * 3)}" fill="#ffe2a8" opacity=".7"/>`; break;
        case 'sand': s += `<path class="cs-p cs-dust" ${st(2 + R() * 3)} d="M${f1(-200 - R() * 300)} ${f1(300 + R() * 600)} l${f1(30 + R() * 60)} -4" stroke="#f3d29a" stroke-opacity=".6" stroke-width="2" stroke-linecap="round"/>`; break;
        case 'fireflies': s += `<circle class="cs-p cs-firefly" ${st(4 + R() * 5, `--dx:${Math.round(-60 + R() * 120)}px;--dy:${Math.round(-60 + R() * 120)}px`)} cx="${f1(R() * 1600)}" cy="${f1(300 + R() * 600)}" r="${f1(2.5 + R() * 3)}" fill="#fff6a0"/>`; break;
        case 'bubbles': s += `<circle class="cs-p cs-bubble" ${st(4 + R() * 5)} cx="${f1(R() * 1600)}" cy="${f1(960 + R() * 200)}" r="${f1(3 + R() * 8)}" fill="none" stroke="#e8fbff" stroke-width="2" opacity=".8"/>`; break;
        case 'sparkle': s += `<path class="cs-p cs-sparkle" ${st(1.4 + R() * 2)} d="M${f1(R() * 1600)} ${f1(R() * 900)} m0 -10 q2 8 10 10 q-8 2 -10 10 q-2 -8 -10 -10 q8 -2 10 -10Z" fill="#fff7c2"/>`; break;
        case 'confetti': s += `<rect class="cs-p cs-confetti" ${st(3 + R() * 3, `--dx:${Math.round(-200 + R() * 400)}px;--rot:${Math.round(360 + R() * 1080)}deg`)} x="${x}" y="${y}" width="${f1(10 + R() * 10)}" height="${f1(6 + R() * 12)}" rx="2" fill="${cols[i % cols.length]}"/>`; break;
        default: break;
      }
    }
    return this.layer(0, s, 'cs-particles');
  }
  start() {
    this.events.sort((a, b) => a.t - b.t);
    this.started = true;
    const loop = (now) => {
      if (this.done) return;
      if (this.t0 == null) this.t0 = now;
      const t = now - this.t0; this.now = t;
      while (this.ei < this.events.length && this.events[this.ei].t <= t) {
        const e = this.events[this.ei++];
        try { e.fn(); } catch (err) { console.error('[cutscene]', err); }
      }
      for (const tw of this.tweens) {
        if (tw.start == null) { tw.start = t; tw.from = {}; for (const k in tw.to) tw.from[k] = tw.obj[k]; }
        const p = tw.dur <= 0 ? 1 : Math.min(1, (t - tw.start) / tw.dur);
        const e = (EASE[tw.ease] || EASE.inOut)(p);
        for (const k in tw.to) tw.obj[k] = tw.from[k] + (tw.to[k] - tw.from[k]) * e;
        if (tw.onUpdate) tw.onUpdate();
        if (p >= 1) tw.dead = true;
      }
      if (this.tweens.some((x) => x.dead)) this.tweens = this.tweens.filter((x) => !x.dead);
      this.applyCam();
      if (t >= this.end) { this.finish(false); return; }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }
  finish(skipped) {
    if (this.done) return;
    this.done = true;
    cancelAnimationFrame(this.raf);
    this.cleanupListeners && this.cleanupListeners();
    this.root.classList.add(skipped ? 'cs-out-fast' : 'cs-out');
    const root = this.root;
    setTimeout(() => root.remove(), skipped ? 220 : 520);
    try { this.opts.onDone && this.opts.onDone({ skipped: !!skipped }); } catch (e) { console.error(e); }
  }
}

/* ================================================================== */
/* scenes                                                              */
/* ================================================================== */

const T = (en, sv) => ({ en, sv });

function library(S, D) {
  const wood = D.lin('lib-wall', [[0, '#5a3a24'], [1, '#2e1c10']]);
  const floor = D.lin('lib-floor', [[0, '#7a4f2c'], [1, '#3e2614']]);
  const night = D.lin('lib-night', [[0, '#0b1640'], [1, '#2b3f80']]);
  const brass = D.lin('lib-brass', [[0, '#fff0a0'], [0.5, '#d4a020'], [1, '#7a560a']], 0, 0, 1, 1);
  const rug = D.rad('lib-rug', [[0, '#c0392b'], [0.7, '#8e1f1f'], [1, '#5a1010']]);
  const lamp = D.rad('lib-lamp', [[0, '#ffe8a8', 0.8], [1, '#ffe8a8', 0]]);
  const R = rng(42);
  const shelf = (x0, x1) => {
    let s = `<rect x="${x0}" y="80" width="${x1 - x0}" height="700" fill="#4a2c18" stroke="#2a180c" stroke-width="6"/>`;
    for (let row = 0; row < 5; row++) {
      const y = 130 + row * 130; let x = x0 + 16;
      s += `<rect x="${x0}" y="${y + 100}" width="${x1 - x0}" height="16" fill="#6b4226"/>`;
      while (x < x1 - 30) {
        const w = 14 + R() * 18, h = 70 + R() * 28, c = ['#8e2b2b', '#2b5e8e', '#2b8e5a', '#c99a2b', '#6b2b8e', '#d9d0b8'][Math.floor(R() * 6)];
        const tilt = R() > 0.92;
        s += `<rect x="${f1(x)}" y="${f1(y + 100 - h)}" width="${f1(w)}" height="${f1(h)}" fill="${c}"${tilt ? ` transform="rotate(8 ${f1(x)} ${y + 100})"` : ''}/><rect x="${f1(x)}" y="${f1(y + 100 - h + 10)}" width="${f1(w)}" height="4" fill="#f0d48a" opacity=".7"/>`;
        x += w + 2 + (tilt ? 10 : 0);
      }
    }
    return s;
  };
  S.layer(0.2, `<rect x="-600" y="-400" width="2800" height="1600" fill="${wood}"/>
    <path d="M560 700 L560 260 Q800 40 1040 260 L1040 700Z" fill="${night}" stroke="#2a180c" stroke-width="14"/>
    ${starField(7, 60, 700).replace(/cx="(-?\d+\.?\d*)"/g, (m, v) => `cx="${f1(580 + (parseFloat(v) + 400) / 2400 * 440)}"`).replace(/cy="(-?\d+\.?\d*)"/g, (m, v) => `cy="${f1(150 + (parseFloat(v) + 300) / 1000 * 500)}"`)}
    ${moon(D, 900, 260, 40)}
    <path d="M800 80 L800 700 M560 480 L1040 480" stroke="#2a180c" stroke-width="10"/>
    <path d="M552 700 L552 260 Q800 30 1048 260 L1048 700" fill="none" stroke="#a87a4a" stroke-width="5"/>`);
  S.layer(0.45, `${shelf(-300, 460)}${shelf(1140, 1900)}
    <g transform="translate(1120 120)"><path d="M0 0 L0 60" stroke="#3a2a1a" stroke-width="4"/><circle cx="0" cy="96" r="120" fill="${lamp}"/><path d="M-36 60 L36 60 L24 96 L-24 96Z" fill="${brass}"/></g>
    <g transform="translate(480 120)"><path d="M0 0 L0 60" stroke="#3a2a1a" stroke-width="4"/><circle cx="0" cy="96" r="120" fill="${lamp}"/><path d="M-36 60 L36 60 L24 96 L-24 96Z" fill="${brass}"/></g>`);
  S.main = S.layer(1, `<rect x="-600" y="760" width="2800" height="600" fill="${floor}"/>
    ${Array.from({ length: 16 }, (_, i) => `<path d="M${-600 + i * 180} 760 L${-900 + i * 260} 1300" stroke="#2e1c10" stroke-width="3" opacity=".5"/>`).join('')}
    <ellipse cx="800" cy="830" rx="560" ry="70" fill="${rug}"/><ellipse cx="800" cy="830" rx="520" ry="58" fill="none" stroke="#f0c75e" stroke-width="5" stroke-dasharray="14 8"/>
    <g transform="translate(1340 790)">
      <path d="M-50 0 L0 -90 L50 0 M0 -90 L0 0" stroke="#5a3a22" stroke-width="10" fill="none"/>
      <g transform="rotate(-32 0 -110)"><rect x="-120" y="-130" width="240" height="40" rx="18" fill="${brass}" stroke="#5a3c0a" stroke-width="4"/><rect x="100" y="-138" width="40" height="56" rx="10" fill="${brass}" stroke="#5a3c0a" stroke-width="4"/><circle cx="-110" cy="-110" r="12" fill="#2a2a2a"/></g>
    </g>
    <g transform="translate(250 790)">
      <path d="M-40 0 L0 -40 L40 0 M0 -40 L0 -70" stroke="#5a3a22" stroke-width="10" fill="none"/>
      <circle cx="0" cy="-160" r="90" fill="${D.rad('lib-globe', [[0, '#9ee8ff'], [1, '#1466c0']], 0.35, 0.3, 0.7)}" stroke="#2a180c" stroke-width="5"/>
      <path d="M-50 -200 q30 -20 50 10 q-20 30 -50 20Z M10 -150 q40 -20 60 10 q-10 50 -50 40Z" fill="#6ccf5a"/>
      <path d="M-104 -160 A104 104 0 0 1 104 -160" fill="none" stroke="${brass}" stroke-width="9"/>
      <g class="cs-p cs-sparkle" style="animation-duration:2.3s"><path d="M-40 -220 m0 -10 q2 8 10 10 q-8 2 -10 10 q-2 -8 -10 -10 q8 -2 10 -10Z" fill="#fff"/></g>
    </g>
    <g transform="translate(1090 780)"><rect x="-60" y="-20" width="120" height="24" fill="#7a4a24"/><rect x="-48" y="-46" width="96" height="26" fill="#2b5e8e"/><rect x="-40" y="-64" width="80" height="18" fill="#8e2b2b"/></g>`);
}

function introScene(S) {
  const D = S.D;
  S.end = 20000;
  let atlas, globby;
  S.shot(0, () => {
    library(S, D);
    S.particles('dust', 40, 3);
    atlas = S.actor('atlas', { x: S.X(680), y: 810, h: 470 });
    S.setCam({ x: -40, y: 40, z: 1.18 });
    S.camTo({ x: 0, y: 0, z: 1 }, 5200);
  });
  S.sfx(300, 'pop');
  S.say(500, 'atlas', T('Ah, welcome, welcome! I am Professor Atlas Owlington.', 'Ah, välkommen, välkommen! Jag är professor Atlas Owlington.'), 2600);
  S.say(3200, 'atlas', T('Ready to explore the world — one question at a time?', 'Redo att utforska världen — en fråga i taget?'), 2300);
  S.at(5500, () => {
    globby = S.actor('globby', { x: S.X(1800), y: 810, h: 300, mood: 'happy' });
    const pts = [S.X(1500), S.X(1240), S.X(1000)];
    pts.forEach((px, i) => S.at(S.now + i * 520 + 1, () => { globby.hop(px, 810, 500, 130); try { S.opts.sfx && S.opts.sfx('pop'); } catch (e) { /* */ } }));
    S.camTo({ x: 120, y: 30, z: 1.12 }, 1800);
  });
  S.at(7200, () => { globby && globby.mood('celebrate'); atlas && atlas.mood('surprised'); });
  S.say(7300, 'globby', T('Did somebody say WORLD? That\'s me! Hi!', 'Sa någon VÄRLDEN? Det är ju jag! Hej!'), 2000);
  S.at(8600, () => atlas && atlas.mood('happy'));

  // outside: boarding the plane
  let pl;
  S.shot(9500, () => {
    S.layer(0.1, sky(D, 'dawn', ['#3b6fd8', '#8fc6ff', '#ffe0a8']) + sunDisc(D, 1250, 300, 60) + cloudBank(5, 7, 60, 300, 0.9, '#fff', '#dbe8f8'));
    S.layer(0.35, mountains(D, 'blue', 11, { base: 640, hmin: 180, hmax: 320, top: '#8aa6d6', bot: '#b9cbe9', snow: true }));
    S.layer(0.6, hills(D, 'h1', { base: 700, amp: 50, waves: 6, top: '#7cc36b', bot: '#4f9a48' }) +
      `<g transform="translate(280 694)">
        <path d="M-84 0 L-74 -170 L74 -170 L84 0Z" fill="${D.lin('obs-wall', [[0, '#f3e6cc'], [1, '#cdb894']], 0, 0, 1, 0)}"/>
        ${[0, 1, 2, 3, 4].map((i) => `<path d="M${-82 + i} ${-30 - i * 32} L${82 - i} ${-30 - i * 32}" stroke="#b9a37a" stroke-width="2"/>`).join('')}
        <rect x="-92" y="-182" width="184" height="16" rx="4" fill="#8a6a44"/>
        <g transform="rotate(-28 0 -190)"><rect x="-12" y="-300" width="24" height="120" rx="6" fill="${D.lin('obs-tel', [[0, '#fff0a0'], [1, '#9a7010']], 0, 0, 1, 0)}" stroke="#5a3c0a" stroke-width="3"/></g>
        <path d="M-80 -182 Q-80 -290 0 -292 Q80 -290 80 -182Z" fill="${D.lin('obs-dome', [[0, '#c9d6e6'], [1, '#7a8ea8']], 0, 0, 1, 0)}" stroke="#4a5a6e" stroke-width="4"/>
        <path d="M-12 -290 L12 -290 L14 -184 L-14 -184Z" fill="#2a3448"/>
        <path d="M-60 -200 Q-56 -256 -20 -276" stroke="#fff" stroke-width="5" fill="none" opacity=".6" stroke-linecap="round"/>
        <path d="M-18 0 L-18 -56 Q0 -76 18 -56 L18 0Z" fill="#6b4226"/><circle cx="-40" cy="-110" r="14" fill="#ffe08a" stroke="#8a6a44" stroke-width="4"/><circle cx="40" cy="-110" r="14" fill="#ffe08a" stroke="#8a6a44" stroke-width="4"/>
      </g>` +
      pine(520, 700, 0.8) + pine(580, 708, 0.6) + pine(1500, 704, 0.9));
    S.main = S.layer(1, `<rect x="-800" y="790" width="3200" height="600" fill="${D.lin('grass', [[0, '#6cc05a'], [1, '#2f7a32']])}"/>` +
      Array.from({ length: 40 }, (_, i) => `<path d="M${-400 + i * 70} 800 l6 -16 l6 16" fill="#3f9a3a"/>`).join(''));
    pl = S.prop(plane(D, { crew: false }), { x: S.X(1060), y: 720, s: 0.9 });
    atlas = S.actor('atlas', { x: S.X(400), y: 820, h: 300, mood: 'talking' });
    globby = S.actor('globby', { x: S.X(560), y: 820, h: 200, mood: 'happy' });
    S.setCam({ x: 0, y: 60, z: 1.1 });
  });
  S.say(9700, 'atlas', T('To the plane! Mind the propeller, Globby.', 'Till planet! Akta propellern, Globby.'), 2100);
  S.at(11000, () => { atlas.walk(S.X(900), 1100); globby.hop(S.X(1000), 760, 900, 160); });
  S.at(12100, () => { atlas.to({ o: 0, s: 0.6, y: 700 }, 300); globby.to({ o: 0, s: 0.6 }, 300); pl.g.querySelector('.cs-crew').classList.remove('cs-hidden'); });
  S.sfx(12100, 'pop');
  S.sfx(12500, 'plane');
  S.at(12500, () => { pl.to({ x: S.X(1900), y: 200, r: -12, s: 0.7 }, 2300, 'in'); S.camTo({ x: 200, y: -60, z: 1.05 }, 2300); });
  S.say(12600, 'globby', T('Buckle up, explorer! Next stop: everywhere!', 'Spänn fast dig, upptäckare! Nästa stopp: överallt!'), 2200);

  // flying over a stylised world
  S.shot(15000, () => {
    const sea = D.lin('sea', [[0, '#3fa9e8'], [1, '#1f5fb0']]);
    const land = D.lin('land', [[0, '#9be15d'], [1, '#3f9a3a']]);
    S.layer(0.4, `<rect x="-900" y="-600" width="3400" height="2100" fill="${sea}"/>
      ${Array.from({ length: 30 }, (_, i) => `<path class="cs-wave" style="animation-delay:${-i * 0.3}s" d="M${-600 + (i % 6) * 420} ${-200 + Math.floor(i / 6) * 260} q30 -10 60 0 t60 0" stroke="#fff" stroke-opacity=".35" stroke-width="4" fill="none"/>`).join('')}
      <path d="M-400 -100 Q-200 -260 100 -180 Q260 -60 160 120 Q80 260 -120 200 Q-300 300 -420 120Z" fill="${land}" stroke="#2c6e2c" stroke-width="6"/>
      <path d="M-100 330 Q20 300 60 420 Q40 620 -40 760 Q-120 600 -140 460Z" fill="${land}" stroke="#2c6e2c" stroke-width="6"/>
      <path d="M520 -160 Q640 -240 760 -170 Q860 -100 820 -20 L700 0 Q600 -40 520 -160Z" fill="${land}" stroke="#2c6e2c" stroke-width="6"/>
      <path d="M560 60 Q720 20 860 100 Q900 260 800 420 Q720 560 640 520 Q600 380 540 260 Q500 140 560 60Z" fill="${land}" stroke="#2c6e2c" stroke-width="6"/>
      <ellipse cx="700" cy="120" rx="80" ry="30" fill="#e9c46a"/>
      <path d="M900 -200 Q1300 -300 1700 -160 Q1800 0 1600 160 Q1400 260 1200 200 Q1000 120 900 -40Z" fill="${land}" stroke="#2c6e2c" stroke-width="6"/>
      <path d="M1500 460 Q1640 420 1720 500 Q1700 600 1560 600 Q1480 560 1500 460Z" fill="#e0703a" stroke="#8a3a17" stroke-width="6"/>
      <path d="M-800 900 Q400 820 2400 900 L2400 1400 L-800 1400Z" fill="#f4fbff"/>
      ${[[-200, 20], [640, 300], [1300, 0]].map(([x, y]) => `<g transform="translate(${x} ${y})"><path d="M0 0 L-14 -40 L14 -40Z" fill="#7a5a3a"/><circle cx="0" cy="-46" r="10" fill="#ff4d6d"/></g>`).join('')}`);
    S.layer(0.8, cloudBank(21, 10, -100, 700, 1.2, '#ffffff', '#dfeaf7', 0.85));
    pl = S.prop(plane(D, { crew: true }), { x: 600, y: 420, s: 0.8, layer: S.layer(1, '') });
    S.layer(1.5, cloudBank(23, 6, 500, 900, 1.8, '#ffffff', '#e8f0fa', 0.9));
    S.setCam({ x: -500, y: 0, z: 1 });
    S.camTo({ x: 400, y: 0, z: 1 }, 4300, 'linear');
    pl.to({ x: 1500 }, 4300, 'linear');
  });
  S.sfx(15100, 'whoosh');
  S.say(15400, 'atlas', T('Look, Globby — the whole world, waiting to be explored!', 'Titta, Globby — hela världen väntar på att utforskas!'), 2900);

  // title card
  S.shot(19000 - 1200, () => {
    S.layer(0.1, sky(D, 'title', ['#2b1d5c', '#5b3fbf', '#ff9f6b']) + starField(4, 80, 500));
    S.layer(0.2, `<g class="cs-sunburst" style="transform-origin:800px 520px">${Array.from({ length: 18 }, (_, i) => `<path d="M800 520 L${f1(800 + Math.cos((i / 18) * Math.PI * 2) * 1600)} ${f1(520 + Math.sin((i / 18) * Math.PI * 2) * 1600)} L${f1(800 + Math.cos(((i + 0.5) / 18) * Math.PI * 2) * 1600)} ${f1(520 + Math.sin(((i + 0.5) / 18) * Math.PI * 2) * 1600)}Z" fill="#fff" opacity=".06"/>`).join('')}</g>`);
    S.main = S.layer(1, '');
    S.actor('globby', { x: S.X(1220), y: 860, h: 260, mood: 'celebrate' });
    S.actor('atlas', { x: S.X(380), y: 880, h: 330, mood: 'happy' });
    S.particles('sparkle', 40, 9);
  });
  S.sfx(17900, 'fanfare');
  S.card(17900, 0, `<div class="cs-logo">${'GeoQuiz'.split('').map((c, i) => `<span style="--i:${i}">${c}</span>`).join('')}</div><div class="cs-tag">${esc(S.t(T('A quirky quiz around the world', 'En knasig frågesport jorden runt')))}</div>`, 'cs-title cs-title-big');
}

/* --- the ten worlds --- */
const WORLDS = [
  { name: T('The Nordic North', 'Norden'), guard: 'kare', particles: 'snow', night: true,
    line: T('Välkommen! Grab a fika — the fjords are deep, and so are my questions.', 'Välkommen! Ta en fika — fjordarna är djupa, och det är mina frågor också.'),
    build(S, D) {
      S.layer(0.08, sky(D, 'w1', ['#050c2a', '#142a63', '#3b5aa0']) + starField(11, 120, 600) + aurora(D) + moon(D, 1320, 160, 44));
      S.layer(0.3, mountains(D, 'w1a', 3, { base: 690, hmin: 280, hmax: 460, step: 260, top: '#3a4f86', bot: '#1d2a52', snow: true }));
      S.layer(0.55, water(D, 'w1', 640, ['#2b4a8a', '#0c1a3a'], { glint: '#9fffd0' }) + mountains(D, 'w1b', 8, { x0: -800, x1: 500, base: 700, hmin: 220, hmax: 330, step: 160, top: '#2a3a6a', bot: '#121c3a', snow: true }) + mountains(D, 'w1c', 9, { x0: 1150, x1: 2400, base: 700, hmin: 220, hmax: 340, step: 160, top: '#2a3a6a', bot: '#121c3a', snow: true }));
      S.layer(0.8, Array.from({ length: 14 }, (_, i) => pine(-300 + i * 160 + (i % 3) * 30, 770 + (i % 2) * 10, 0.9 + (i % 3) * 0.15, '#173d2c', '#2a5a40', true)).join('') + cottage(330, 772, 0.9, true) + cottage(1350, 776, 0.8, true));
      return `<rect x="-800" y="790" width="3200" height="600" fill="${D.lin('w1g', [[0, '#eef5ff'], [1, '#b9cbe6']])}"/>${Array.from({ length: 24 }, (_, i) => `<ellipse cx="${-500 + i * 130}" cy="${820 + (i % 3) * 30}" rx="60" ry="6" fill="#fff" opacity=".7"/>`).join('')}`;
    } },
  { name: T('Western Europe', 'Västeuropa'), guard: 'baron', particles: 'leaves',
    line: T("Bonjour! Guten Tag! I've ballooned over every capital. Have you?", 'Bonjour! Guten Tag! Jag har ballongat över varje huvudstad. Har du?'),
    build(S, D) {
      S.layer(0.08, sky(D, 'w2', ['#5bb4ff', '#a9dcff', '#fff1d0']) + sunDisc(D, 1300, 170, 54) + cloudBank(31, 8, 40, 300, 0.9, '#fff', '#dbe8f8') + birds(3, 8, 150, 380));
      S.layer(0.3, hills(D, 'w2a', { base: 640, amp: 60, waves: 5, top: '#9fc6a0', bot: '#7aa97f' }));
      S.layer(0.55, rowHouses(5, -400, 2000, 700, 1, ['#f2d6b3', '#e9c9a0', '#f5e6cc', '#dcb98f', '#c9d6e0']) + eiffel(D, 1060, 700, 0.95) + clockTower(D, 520, 700, 0.85) +
        `<path d="M-800 700 Q800 690 2400 700 L2400 740 L-800 740Z" fill="#6aa8d8"/>`);
      S.layer(0.8, hills(D, 'w2b', { base: 770, amp: 40, waves: 7, top: '#8fd068', bot: '#5ea84a' }) + windmill(260, 770, 0.9) + windmill(1450, 776, 0.7) +
        Array.from({ length: 14 }, (_, i) => `<path d="M${-500 + i * 190} 800 L${-330 + i * 190} 800 L${-270 + i * 190} 768 L${-420 + i * 190} 768Z" fill="${['#ff4d6d', '#ffd166', '#f15bb5', '#ff8a3d', '#fff4f0'][i % 5]}" opacity=".95"/><path d="M${-500 + i * 190} 800 L${-420 + i * 190} 768" stroke="#5ea84a" stroke-width="4"/>`).join(''));
      return `<rect x="-800" y="790" width="3200" height="600" fill="${D.lin('w2g', [[0, '#7cc95a'], [1, '#3f8a34']])}"/>${Array.from({ length: 40 }, (_, i) => `<circle cx="${-500 + i * 80}" cy="${830 + (i % 4) * 22}" r="5" fill="${['#ff4d6d', '#fff', '#ffd166'][i % 3]}"/>`).join('')}`;
    } },
  { name: T('Mediterranean & Eastern Europe', 'Medelhavet & Östeuropa'), guard: 'zara', particles: 'dust',
    line: T("From Rome to the Black Sea, I've crossed it all — on four patient legs.", 'Från Rom till Svarta havet har jag korsat allt — på fyra tålmodiga ben.'),
    build(S, D) {
      S.layer(0.08, sky(D, 'w3', ['#ff9e5e', '#ffd08a', '#fff1d6']) + sunDisc(D, 400, 330, 70, '#fff1b0', '#ffb347') + cloudBank(41, 5, 60, 260, 0.8, '#fff4e6', '#f5d0b0'));
      S.layer(0.3, mountains(D, 'w3a', 17, { base: 620, hmin: 120, hmax: 220, top: '#b48ab8', bot: '#d9a8a0' }) + water(D, 'w3', 600, ['#3ec6c9', '#1b7f9e'], { waves: false }));
      S.layer(0.55, colosseum(D, 560, 716, 0.95) + onionChurch(D, 1160, 716, 0.95) + whiteVillage(-120, 700, 1) + whiteVillage(1600, 700, 0.9));
      S.layer(0.8, hills(D, 'w3b', { base: 770, amp: 30, waves: 6, top: '#c9a86b', bot: '#a8844a' }) + [-200, -120, 300, 1260, 1330, 1700].map((x, i) => cypress(x, 780, 0.9 + (i % 2) * 0.2)).join('') + bush(1500, 786, 1, '#7a8f4a') + bush(60, 786, 1, '#7a8f4a'));
      return `<rect x="-800" y="790" width="3200" height="600" fill="${D.lin('w3g', [[0, '#e0a86a'], [1, '#a8653a']])}"/>${Array.from({ length: 18 }, (_, i) => `<rect x="${-500 + i * 180}" y="${830 + (i % 2) * 40}" width="120" height="16" rx="8" fill="#c98a50" opacity=".6"/>`).join('')}`;
    } },
  { name: T('North America', 'Nordamerika'), guard: 'sam', particles: null,
    line: T("Buckle up, rookie! It's a big continent and I fly it daily.", 'Spänn fast dig, nybörjare! Det är en stor kontinent och jag flyger den dagligen.'),
    build(S, D) {
      S.layer(0.08, sky(D, 'w4', ['#2f8fff', '#86c8ff', '#e6f6ff']) + sunDisc(D, 300, 150, 50) + cloudBank(51, 8, 40, 320, 1, '#fff', '#d6e6f7') + birds(9, 6, 160, 360));
      S.layer(0.3, mountains(D, 'w4a', 23, { base: 650, hmin: 260, hmax: 420, step: 240, top: '#7a8fb8', bot: '#b0bfd9', snow: true }));
      S.layer(0.55, skyline(D, 7, 820, 1500, 700, 1) + water(D, 'w4', 700, ['#4aa3d8', '#1d5f99'], { waves: true }) +
        `<path d="M600 700 Q700 600 800 700 M600 700 L600 650 M800 700 L800 650" stroke="#c0392b" stroke-width="8" fill="none"/>`);
      S.layer(0.8, Array.from({ length: 16 }, (_, i) => pine(-400 + i * 150 + (i % 2) * 40, 780 + (i % 3) * 6, 1 + (i % 3) * 0.2, '#1f5e3b', '#2f7d4f')).join(''));
      return `<rect x="-800" y="790" width="3200" height="600" fill="${D.lin('w4g', [[0, '#6ab850'], [1, '#2f7a32']])}"/><path d="M-800 860 L2400 840" stroke="#4a4a4a" stroke-width="40"/><path d="M-800 860 L2400 840" stroke="#ffd166" stroke-width="4" stroke-dasharray="40 30"/>`;
    } },
  { name: T('Latin America', 'Latinamerika'), guard: 'pablo', particles: 'leaves',
    line: T('¡Hola! From the Amazon to the Andes — let\'s climb! No spitting, promise.', '¡Hola! Från Amazonas till Anderna — nu klättrar vi! Ingen spottning, lovar.'),
    build(S, D) {
      S.layer(0.08, sky(D, 'w5', ['#25b5c9', '#9fead2', '#fff6c8']) + sunDisc(D, 1250, 200, 56) + cloudBank(61, 6, 60, 260, 0.9, '#fff', '#d6f0ea'));
      S.layer(0.3, mountains(D, 'w5a', 29, { base: 640, hmin: 260, hmax: 440, step: 230, top: '#6f8a7a', bot: '#9ab89a', snow: true }));
      S.layer(0.55, `<path d="M-800 700 Q-400 600 0 660 Q400 600 800 650 Q1200 590 1600 650 Q2000 600 2400 660 L2400 760 L-800 760Z" fill="#2f7a3a"/>` + mayan(D, 920, 690, 0.95) +
        Array.from({ length: 22 }, (_, i) => `<circle cx="${-400 + i * 120}" cy="${690 + (i % 3) * 14}" r="${50 + (i % 4) * 10}" fill="${['#2a8a3e', '#36a04a', '#23753a'][i % 3]}"/>`).join(''));
      S.layer(0.8, palm(120, 790, 1) + palm(1480, 790, 1.1, -1) + fern(330, 800, 0.9) + fern(1260, 800, 1) + fern(-80, 800, 1.1) + fern(1750, 800, 1));
      return `<rect x="-800" y="790" width="3200" height="600" fill="${D.lin('w5g', [[0, '#4fb84a'], [1, '#1f6a2a']])}"/>${Array.from({ length: 30 }, (_, i) => `<path d="M${-500 + i * 110} 812 q10 -26 22 0" fill="#2f8a3a"/>`).join('')}`;
    } },
  { name: T('Africa', 'Afrika'), guard: 'zara', particles: 'dust',
    line: T("Sunrise over the savanna, darling! Ready to name the Nile's neighbours?", 'Soluppgång över savannen, älskling! Redo att nämna Nilens grannar?'),
    build(S, D) {
      S.layer(0.08, sky(D, 'w6', ['#ff7347', '#ffbf63', '#fff0b0']) + sunDisc(D, 800, 520, 130, '#fff3c0', '#ff9f43') + birds(13, 7, 160, 380));
      S.layer(0.3, kilimanjaro(D, 1200, 660, 1) + pyramid(D, 260, 660, 0.7) + pyramid(D, 420, 660, 0.5));
      S.layer(0.55, `<rect x="-900" y="650" width="3400" height="200" fill="#d9a050"/>` + acacia(300, 700, 0.9, '#4a6a2a') + acacia(1350, 700, 1, '#4a6a2a') + acacia(700, 690, 0.6, '#5a7a32') + giraffe(1050, 702, 0.8) + giraffe(1120, 708, 0.6));
      S.layer(0.8, baobab(120, 790, 1.05) + baobab(1520, 790, 0.95) + Array.from({ length: 30 }, (_, i) => `<path d="M${-400 + i * 90} 790 q8 -40 10 -50 q4 20 8 50" fill="#c9952e"/>`).join(''));
      return `<rect x="-800" y="790" width="3200" height="600" fill="${D.lin('w6g', [[0, '#e8b45a'], [1, '#a8702a']])}"/>${Array.from({ length: 40 }, (_, i) => `<path d="M${-500 + i * 80} 820 q6 -24 8 -30 q4 14 8 30" fill="#b98228"/>`).join('')}`;
    } },
  { name: T('Middle East & Central Asia', 'Mellanöstern & Centralasien'), guard: 'mei', particles: 'sand', night: true,
    line: T('The Silk Road awaits! My lantern will light the caravan route.', 'Sidenvägen väntar! Min lykta lyser upp karavanvägen.'),
    build(S, D) {
      S.layer(0.08, sky(D, 'w7', ['#22184f', '#8a4a8a', '#ffad6e']) + starField(17, 60, 380) + moon(D, 1250, 170, 46, true));
      S.layer(0.3, hills(D, 'w7a', { base: 640, amp: 70, waves: 5, top: '#c98a5a', bot: '#a8654a' }));
      S.layer(0.55, `<rect x="-900" y="690" width="3400" height="200" fill="#c9915a"/>` + domeMosque(D, 560, 700, 0.95, true) + domeMosque(D, 1180, 704, 0.7, true) + rowHouses(19, -500, 300, 700, 0.8, ['#e1bd88', '#d4a66e', '#e9c89a']) + rowHouses(23, 1400, 2300, 700, 0.8, ['#e1bd88', '#d4a66e', '#e9c89a']));
      S.layer(0.8, hills(D, 'w7b', { base: 780, amp: 50, waves: 4, top: '#e8b37a', bot: '#c98a50', phase: 2 }) + palm(1400, 780, 0.9) + palm(1480, 786, 0.7, -1) + `<ellipse cx="1440" cy="790" rx="120" ry="18" fill="#3aa0c9"/>`);
      return `<rect x="-800" y="790" width="3200" height="600" fill="${D.lin('w7g', [[0, '#f0c48a'], [1, '#b8834a']])}"/>${Array.from({ length: 14 }, (_, i) => `<path d="M${-600 + i * 240} 860 q120 -30 240 0" stroke="#d9a468" stroke-width="5" fill="none"/>`).join('')}`;
    } },
  { name: T('South & East Asia', 'Syd- & Östasien'), guard: 'mei', particles: 'petals',
    line: T('Mind the cherry petals! Asia is vast — and my questions are vaster.', 'Akta körsbärsbladen! Asien är stort — och mina frågor är större.'),
    build(S, D) {
      S.layer(0.08, sky(D, 'w8', ['#ffc4d6', '#ffe6d6', '#fff8ec']) + sunDisc(D, 1200, 220, 60, '#ff6b5e', '#ffb3a0'));
      S.layer(0.3, fuji(D, 520, 660, 1.1) + mountains(D, 'w8a', 33, { x0: 900, x1: 2400, base: 660, hmin: 200, hmax: 360, top: '#9aa6d6', bot: '#c6cdea', snow: true }));
      S.layer(0.55, `<rect x="-900" y="680" width="3400" height="200" fill="#8fc46a"/>` + Array.from({ length: 6 }, (_, i) => `<path d="M-900 ${690 + i * 14} Q800 ${680 + i * 14} 2400 ${690 + i * 14}" stroke="#a9d68a" stroke-width="3" fill="none"/>`).join('') + pagoda(1100, 700, 0.85) + pagoda(260, 700, 0.6) + torii(700, 706, 0.8));
      S.layer(0.8, cherry(80, 790, 1.1) + cherry(1500, 790, 1.2) + cherry(1220, 796, 0.8) + bush(400, 790, 1, '#4f9a48'));
      return `<rect x="-800" y="790" width="3200" height="600" fill="${D.lin('w8g', [[0, '#9ad06a'], [1, '#4f8a3a']])}"/>${Array.from({ length: 16 }, (_, i) => `<ellipse cx="${300 + i * 70}" cy="${850 - i * 3}" rx="30" ry="9" fill="#c9c2b0"/>`).join('')}`;
    } },
  { name: T('Oceania & Pacific', 'Oceanien & Stilla havet'), guard: 'matilda', particles: 'sparkle',
    line: T("G'day! Ever surfed a reef next to a giant red rock? Hop to it!", "G'day! Har du surfat ett rev bredvid en jättestor röd klippa? Hoppa på!"),
    build(S, D) {
      S.layer(0.08, sky(D, 'w9', ['#1fa8ff', '#8ee3ff', '#e6fbff']) + sunDisc(D, 1350, 140, 54) + cloudBank(71, 6, 50, 260, 0.9, '#fff', '#d6eef7') + birds(17, 5, 150, 320));
      S.layer(0.3, water(D, 'w9a', 600, ['#26c6da', '#0a7fa8'], { waves: false }) + opera(380, 612, 0.9) + `<rect x="160" y="604" width="480" height="12" fill="#c9a87a"/>` + `<g transform="translate(0 4)">${uluru(D, 1200, 612, 0.9)}</g>`);
      S.layer(0.55, water(D, 'w9b', 660, ['#3fe0d0', '#0b8fb0'], { glint: '#fff' }) + reef(5, 700) + `<path d="M300 700 q60 -40 120 0" stroke="#fff" stroke-width="6" fill="none"/><g transform="translate(360 690) rotate(-20)"><ellipse rx="44" ry="10" fill="#ff7a3a" stroke="#fff" stroke-width="3"/></g>`);
      S.layer(0.8, palm(60, 790, 1.1) + palm(1560, 790, 1.2, -1) + palm(1420, 796, 0.8) + `<g transform="translate(1260 790) rotate(12)"><ellipse cx="0" cy="-70" rx="22" ry="80" fill="#ffd166" stroke="#c0392b" stroke-width="4"/><path d="M0 -146 L0 6" stroke="#c0392b" stroke-width="4"/></g>`);
      return `<rect x="-800" y="790" width="3200" height="600" fill="${D.lin('w9g', [[0, '#ffe7b0'], [1, '#e0b874']])}"/>${Array.from({ length: 20 }, (_, i) => `<circle cx="${-500 + i * 160}" cy="${840 + (i % 3) * 30}" r="5" fill="#fff" opacity=".7"/>`).join('')}<path d="M-800 796 Q800 786 2400 796" stroke="#fff" stroke-width="6" opacity=".7" fill="none"/>`;
    } },
  { name: T('Polar Seas & The Kraken', 'Polarhaven & Kraken'), guard: 'kraken', particles: 'snow', night: true, rise: true,
    line: T('So, the little owl has come to MY ocean. Let us test your charts!', 'Så, den lilla ugglan har kommit till MITT hav. Låt oss pröva dina sjökort!'),
    build(S, D) {
      S.sky = S.layer(0.08, sky(D, 'w10', ['#060b18', '#1c2a46', '#4a5f80']) + cloudBank(81, 9, -80, 260, 1.4, '#3a4660', '#1e2638', 0.95));
      S.layer(0.3, iceberg(D, 200, 640, 0.8) + iceberg(D, 1300, 640, 1.1, -1) + iceberg(D, 800, 650, 0.5));
      S.layer(0.55, water(D, 'w10', 640, ['#1c3a5a', '#050f1e'], { glint: '#9fc4ff' }) + iceberg(D, -100, 700, 0.6, -1) + iceberg(D, 1650, 706, 0.7));
      S.layer(0.8, lighthouse(1500, 760, 0.8));
      S.front = () => S.layer(1.02, `<path d="M-800 880 Q-600 860 -400 880 T0 880 T400 880 T800 880 T1200 880 T1600 880 T2000 880 T2400 880 L2400 1400 L-800 1400Z" fill="#0d1f36" opacity=".9"/>`);
      return `${water(D, 'w10b', 770, ['#16304e', '#040a14'], { glint: '#bcd8ff' })}<path d="M-800 800 L120 790 L260 770 L520 776 L700 800 L740 840 L-800 900Z" fill="${D.lin('w10ice', [[0, '#f4fbff'], [1, '#9fc8e8']])}"/>`;
    } },
];
const REPLIES = [
  T('Challenge accepted! Globby, warm up the questions.', 'Utmaningen antagen! Globby, värm upp frågorna.'),
  T("Splendid! Let's see who knows their map.", 'Utmärkt! Låt oss se vem som kan sin karta.'),
  T('Hoo-hoo! May the best geographer win.', 'Hoo-hoo! Må den bästa geografen vinna.'),
];

function worldScene(S, n) {
  const D = S.D;
  const Wd = WORLDS[n - 1];
  S.end = 15400;
  let ground;
  const build = () => {
    S.front = null;
    ground = Wd.build(S, D);
    S.main = S.layer(1, ground);
    if (S.front) S.front();
    if (Wd.particles) S.particles(Wd.particles, Wd.particles === 'snow' ? 90 : 50, n);
  };
  // shot 1: establishing pan + plane fly-by
  S.shot(0, () => {
    build();
    const pl = S.prop(plane(D), { x: -500, y: 400, s: 0.42, r: 4, layer: S.layer(0.6, '') });
    S.setCam({ x: -260, y: -40, z: 1.12 });
    S.camTo({ x: 260, y: 0, z: 1.05 }, 5000, 'inOut');
    S.at(500, () => pl.to({ x: 2100, y: 330, r: -4 }, 4200, 'inOut'));
  });
  S.sfx(500, 'plane');
  S.card(400, 3600, `<div class="cs-kicker">${esc(S.t(T('World', 'Värld')))} ${n}</div><div class="cs-head">${esc(S.t(Wd.name))}</div>`, 'cs-title cs-title-world');

  // shot 2: landing + guardian
  let pl, atlas, globby, guard;
  S.shot(5000, () => {
    build();
    S.setCam({ x: 0, y: 185, z: 1.32 });
    pl = S.prop(plane(D, { crew: true }), { x: S.X(-100), y: 420, s: 0.5, r: 12 });
    pl.to({ x: S.X(260), y: 730, s: 0.55, r: 0 }, 1500, 'out');
  });
  S.sfx(5000, 'whoosh');
  S.at(6600, () => {
    pl.g.querySelector('.cs-crew').classList.add('cs-hidden');
    atlas = S.actor('atlas', { x: S.X(300), y: 700, h: 320, s: 0.5, o: 0 });
    globby = S.actor('globby', { x: S.X(320), y: 700, h: 210, s: 0.5, o: 0, mood: 'happy' });
    atlas.to({ o: 1, s: 1 }, 200); globby.to({ o: 1, s: 1 }, 200);
    atlas.hop(S.X(470), 820, 600, 90); globby.hop(S.X(640), 820, 700, 140);
  });
  S.sfx(6650, 'pop');
  S.at(7400, () => {
    if (Wd.rise) {
      guard = S.actor(Wd.guard, { x: S.X(1150), y: 1250, h: 520, mood: 'idle' });
      guard.to({ y: 860 }, 1400, 'back');
      S.shake(S.now, 900);
      atlas.mood('surprised'); globby.mood('surprised');
    } else {
      guard = S.actor(Wd.guard, { x: S.X(1950), y: 820, h: 340, flip: false });
      guard.walk(S.X(1160), 1350, 5);
    }
  });
  S.sfx(7400, Wd.rise ? 'splash' : 'drum');
  if (Wd.rise) { S.flash(8000, () => S.sky, 1000); S.sfx(8000, 'thunder'); }
  S.at(8800, () => { guard.to({ s: 1.12 }, 400, 'back'); atlas.mood('idle'); globby.mood('idle'); });
  S.say(8900, Wd.guard, Wd.line, 3000);
  S.say(12000, 'atlas', REPLIES[(n - 1) % REPLIES.length], 2300);
  S.at(14300, () => { guard.mood(Wd.rise ? 'happy' : 'celebrate'); globby.mood('celebrate'); atlas.mood('happy'); });
  S.sfx(14300, 'fanfare');
}

function bossScene(S) {
  const D = S.D;
  const opp = S.opts.opponent && charOf(S.opts.opponent) ? S.opts.opponent : 'baron';
  S.end = 9000;
  let sk, a;
  S.shot(0, () => {
    sk = S.layer(0.08, sky(D, 'boss', ['#0a0614', '#2a0f3a', '#6a1a3a']) + cloudBank(91, 10, -60, 340, 1.5, '#3a2a4a', '#1a1024', 0.95));
    S.layer(0.4, mountains(D, 'boss', 41, { base: 700, hmin: 200, hmax: 380, top: '#2a1a3a', bot: '#120a1a' }));
    S.main = S.layer(1, `<rect x="-800" y="790" width="3200" height="600" fill="#140a1c"/><ellipse cx="800" cy="800" rx="330" ry="40" fill="${D.rad('boss-spot', [[0, '#ff4d6d', 0.55], [1, '#ff4d6d', 0]])}"/><path d="M500 800 L560 760 L1040 760 L1100 800Z" fill="#3a2a4a" stroke="#ffd166" stroke-width="4"/>`);
    S.particles('rain', 90, 5);
    a = S.actor(opp, { x: 800, y: 780, h: 300, mood: 'thinking' });
    S.setCam({ x: 0, y: 60, z: 1.25 });
    S.camTo({ x: 0, y: -40, z: 1 }, 4000);
  });
  S.sfx(0, 'drum');
  S.flash(900, () => sk, 400); S.sfx(900, 'thunder');
  S.at(2000, () => { a.mood('surprised'); a.to({ s: 1.7 }, 1800, 'back'); });
  S.shake(2200, 1400);
  S.flash(3200, () => sk, 1250); S.sfx(3200, 'thunder');
  S.card(4000, 4600, `<div class="cs-banner-in">${esc(S.t(T('BOSS LEVEL', 'BOSSNIVÅ')))}</div>`, 'cs-banner');
  S.sfx(4000, 'levelup');
  S.at(4300, () => a.mood('celebrate'));
  const c = charOf(opp);
  S.say(5200, opp, { en: c.taunts.en[0], sv: c.taunts.sv[0] }, 2600);
  S.flash(6200, () => sk, 300); S.sfx(6200, 'thunder');
}

function krakenScene(S) {
  const D = S.D;
  S.end = 14000;
  let sk, pl, kr;
  const stormSea = () => {
    sk = S.layer(0.08, sky(D, 'kr', ['#03060f', '#14203a', '#33445f']) + cloudBank(101, 12, -100, 300, 1.6, '#2a3448', '#141a28', 0.95));
    S.layer(0.3, water(D, 'kr1', 600, ['#1a3150', '#081322'], { glint: '#9fc4ff' }) + iceberg(D, 250, 610, 0.6) + iceberg(D, 1350, 616, 0.8, -1));
    S.layer(0.6, water(D, 'kr2', 700, ['#152a46', '#050c18'], { glint: '#bcd8ff' }));
  };
  S.shot(0, () => {
    stormSea();
    S.main = S.layer(1, '');
    S.particles('rain', 120, 7);
    pl = S.prop(plane(D), { x: -400, y: 360, s: 0.6, r: 6 });
    pl.to({ x: 900, y: 300, r: -4 }, 3200, 'out');
    S.setCam({ x: -200, y: -40, z: 1.1 });
    S.camTo({ x: 100, y: -20, z: 1 }, 3400);
  });
  S.sfx(100, 'plane');
  S.flash(1400, () => sk, 1200); S.sfx(1400, 'thunder');
  S.say(2000, 'globby', T('Uh, Professor... why is the sea bubbling?', 'Öh, professorn... varför bubblar havet?'), 2000);
  S.shot(4200, () => {
    stormSea();
    S.main = S.layer(1, `${water(D, 'kr3', 780, ['#11253f', '#030810'], { glint: '#d0e4ff' })}`);
    S.particles('rain', 100, 8);
    S.particles('bubbles', 40, 2);
    kr = S.actor('kraken', { x: 800, y: 1500, h: 760, mood: 'idle', layer: S.layer(0.95, '') });
    S.layer(1.1, `<path d="M-800 820 Q-600 790 -400 820 T0 820 T400 820 T800 820 T1200 820 T1600 820 T2000 820 T2400 820 L2400 1400 L-800 1400Z" fill="#0d1f36" opacity=".92"/>`);
    pl = S.prop(plane(D), { x: S.X(1380), y: 240, s: 0.34, r: -3, layer: S.layer(0.95, '') });
    S.setCam({ x: 0, y: 80, z: 1.15 });
  });
  S.at(4800, () => { kr.to({ y: 960 }, 1700, 'back'); S.camTo({ x: 0, y: -20, z: 1 }, 1700); });
  S.sfx(4800, 'splash');
  S.shake(4800, 1500);
  S.flash(6300, () => sk, 500); S.sfx(6300, 'thunder');
  S.say(6500, 'kraken', T('WHO DARES TO MAP MY OCEAN?!', 'VEM VÅGAR KARTLÄGGA MITT HAV?!'), 2300);
  S.say(8900, 'atlas', T('Professor Atlas Owlington, at your service!', 'Professor Atlas Owlington, till er tjänst!'), 2200);
  S.at(11200, () => kr.mood('celebrate'));
  S.say(11200, 'kraken', T('Then let us duel... with GEOGRAPHY! Mwahaha!', 'Då duellerar vi... med GEOGRAFI! Mohahaha!'), 2600);
  S.flash(11600, () => sk, 1300); S.sfx(11600, 'thunder');
  S.sfx(12000, 'drum');
}

function victoryScene(S) {
  const D = S.D;
  S.end = 5200;
  S.shot(0, () => {
    S.layer(0.1, sky(D, 'vic', ['#ffb347', '#ffd166', '#fff3c4']));
    S.layer(0.2, `<g class="cs-sunburst" style="transform-origin:800px 560px">${Array.from({ length: 20 }, (_, i) => `<path d="M800 560 L${f1(800 + Math.cos((i / 20) * Math.PI * 2) * 1700)} ${f1(560 + Math.sin((i / 20) * Math.PI * 2) * 1700)} L${f1(800 + Math.cos(((i + 0.5) / 20) * Math.PI * 2) * 1700)} ${f1(560 + Math.sin(((i + 0.5) / 20) * Math.PI * 2) * 1700)}Z" fill="#fff" opacity=".22"/>`).join('')}</g>`);
    S.main = S.layer(1, `<ellipse cx="800" cy="840" rx="900" ry="90" fill="#ffb03a" opacity=".6"/>`);
    S.actor('atlas', { x: S.X(520), y: 840, h: 360, mood: 'happy' });
    const g = S.actor('globby', { x: S.X(940), y: 840, h: 290, mood: 'celebrate' });
    S.at(S.now + 1500, () => g.hop(S.X(1100), 840, 500, 120));
    S.at(S.now + 2100, () => g.hop(S.X(940), 840, 500, 120));
    S.at(S.now + 2700, () => g.hop(S.X(1100), 840, 500, 120));
    S.particles('confetti', 90, 4);
    S.setCam({ z: 1.1, y: 30 });
    S.camTo({ z: 1, y: 0 }, 1200, 'out');
  });
  S.sfx(150, 'fanfare');
  S.sfx(700, 'levelup');
  S.card(300, 4400, `<div class="cs-logo cs-logo-sm">${esc(S.t(T('Level complete!', 'Nivå klar!'))).split('').map((c, i) => `<span style="--i:${i}">${c === ' ' ? '&nbsp;' : c}</span>`).join('')}</div>`, 'cs-title cs-title-big cs-title-top');
  S.say(1800, 'globby', T('WOOHOO! You rock... and soil!', 'JIPPI! Du är grym... som berggrund!'), 2600);
}

function finaleScene(S) {
  const D = S.D;
  S.end = 20000;
  let kr, atlas;
  S.shot(0, () => {
    S.layer(0.08, sky(D, 'fin', ['#3a2a7a', '#ff7a6b', '#ffd08a']) + sunDisc(D, 800, 600, 110, '#fff0b8', '#ff9f6b'));
    S.layer(0.4, water(D, 'fin', 600, ['#ff9a7a', '#3a3a7a'], { glint: '#fff3c4' }) + iceberg(D, 200, 610, 0.5) + iceberg(D, 1400, 612, 0.6, -1));
    S.main = S.layer(1, `<path d="M-800 860 L300 820 L700 836 L800 880 L-800 960Z" fill="#e8f4ff"/>`);
    kr = S.actor('kraken', { x: S.X(1120), y: 1000, h: 640, mood: 'sad' });
    atlas = S.actor('atlas', { x: S.X(330), y: 850, h: 300, mood: 'idle' });
    S.actor('globby', { x: S.X(500), y: 850, h: 190, mood: 'happy' });
    S.setCam({ x: 100, y: 40, z: 1.1 });
    S.camTo({ x: 0, y: 0, z: 1 }, 6000);
  });
  S.say(500, 'kraken', T('Very well... you are the better geographer, Professor.', 'Nåväl... du är den bättre geografen, professorn.'), 2700);
  S.say(3300, 'atlas', T("Nonsense, old chap! Let's call it a draw — over tea?", 'Struntprat, gamle vän! Vi säger oavgjort — över en kopp te?'), 2500);
  S.at(5000, () => kr.mood('happy'));
  // tea party on a giant map
  S.shot(6200, () => {
    const map = D.lin('map', [[0, '#fff4d6'], [1, '#e2c48a']]);
    S.layer(0.08, sky(D, 'tea', ['#ffb36b', '#ffd9a0', '#fff6dc']) + cloudBank(111, 6, 40, 260, 0.9, '#fff', '#f6dcc0'));
    S.layer(0.4, hills(D, 'tea', { base: 640, amp: 40, waves: 6, top: '#9ad06a', bot: '#6aa84a' }) +
      `<path d="M-200 300 Q800 420 1800 300" stroke="#8a5a2b" stroke-width="3" fill="none"/>${Array.from({ length: 16 }, (_, i) => { const x = -100 + i * 110, y = 300 + Math.sin((i / 15) * Math.PI) * 108; return `<path d="M${x} ${f1(y)} l20 0 l-10 32Z" fill="${['#ff4d6d', '#ffd166', '#06d6a0', '#118ab2', '#9b5de5'][i % 5]}"/>`; }).join('')}`);
    S.main = S.layer(1, `<rect x="-800" y="700" width="3200" height="700" fill="#7cc95a"/>
      <path d="M140 760 L1460 760 L1600 900 L0 900Z" fill="${map}" stroke="#8a5a2b" stroke-width="8"/>
      <path d="M260 790 Q340 770 400 800 Q420 840 360 860 Q280 860 260 790Z M600 780 Q700 770 760 800 Q780 860 700 880 Q640 860 600 780Z M900 790 Q1040 770 1160 800 Q1180 840 1080 860 Q960 860 900 790Z M1240 840 Q1300 830 1330 856 Q1300 880 1250 870Z" fill="#a8d67a" stroke="#5a8a3a" stroke-width="3"/>
      <path d="M300 880 L340 870 M800 770 L820 790 M810 770 L790 790" stroke="#d32f2f" stroke-width="4"/>
      ${[[420, 820], [700, 826], [980, 822], [1180, 828]].map(([x, y]) => `<g transform="translate(${x} ${y})"><ellipse rx="26" ry="7" fill="#fff" stroke="#8a8a9a" stroke-width="2"/><path d="M-14 -22 L14 -22 Q12 -4 0 -2 Q-12 -4 -14 -22Z" fill="#fff" stroke="#8a8a9a" stroke-width="2"/><ellipse cy="-22" rx="14" ry="3" fill="#a0602a"/><path class="cs-steam-line" d="M-4 -30 q-5 -8 0 -16 q5 -8 0 -16" stroke="#fff" stroke-width="3" fill="none" opacity=".8"/></g>`).join('')}
      <g transform="translate(800 816)"><path d="M-40 0 Q-46 -50 0 -56 Q46 -50 40 0Z" fill="#f0f0f0" stroke="#8a8a9a" stroke-width="3"/><path d="M40 -30 Q70 -40 66 -10" stroke="#8a8a9a" stroke-width="5" fill="none"/><path d="M-40 -34 Q-64 -44 -72 -60" stroke="#8a8a9a" stroke-width="6" fill="none"/><circle cy="-60" r="7" fill="#d32f2f"/></g>`);
    const back = S.layer(0.98, '');
    S.layer(1, '');
    S.actor('kraken', { x: 800, y: 760, h: 560, mood: 'happy', layer: back });
    const row = [['sam', -20, 280], ['penny', 130, 210], ['kare', 280, 290], ['matilda', 440, 270], ['pablo', 1160, 270], ['mei', 1320, 260], ['baron', 1480, 270], ['zara', 1630, 290]];
    for (const [id, x, h] of row) S.actor(id, { x: S.X(x), y: 752, h, mood: 'happy', layer: back });
    S.actor('atlas', { x: S.X(330), y: 872, h: 250, mood: 'happy' });
    S.actor('globby', { x: S.X(1270), y: 872, h: 180, mood: 'celebrate' });
    S.particles('sparkle', 30, 12);
    S.setCam({ x: 0, y: 95, z: 1.05 });
    S.camTo({ x: 0, y: 75, z: 0.95 }, 7600);
  });
  S.sfx(6300, 'pop');
  S.say(6500, 'kare', T('Fika for everyone! I brought cinnamon buns.', 'Fika åt alla! Jag har med kanelbullar.'), 2300);
  S.say(8900, 'kraken', T('One lump or eight? I have plenty of arms.', 'En sockerbit eller åtta? Jag har gott om armar.'), 2400);
  S.say(11400, 'globby', T('Best. Tea party. EVER!', 'Bästa. Tebjudningen. NÅNSIN!'), 2200);
  // credits
  S.shot(13800, () => {
    S.layer(0.1, sky(D, 'cred', ['#0b1033', '#1d2a6b', '#3b3f9e']) + starField(31, 140, 900));
    S.main = S.layer(1, '');
    S.actor('globby', { x: S.X(1330), y: 880, h: 240, mood: 'celebrate' });
    S.actor('atlas', { x: S.X(270), y: 880, h: 300, mood: 'happy' });
    S.particles('sparkle', 40, 21);
  });
  S.sfx(13900, 'fanfare');
  const cast = CHARACTERS.map((c) => `<li><b>${esc(S.t(c.name))}</b> <span>${esc(S.t(c.title))}</span></li>`).join('');
  S.card(13900, 0, `<div class="cs-credits-roll"><h2>${esc(S.t(T('Thanks for playing GeoQuiz!', 'Tack för att du spelade GeoQuiz!')))}</h2><p>${esc(S.t(T('Starring', 'Medverkande')))}</p><ul>${cast}</ul><p class="cs-credits-end">${esc(S.t(T('The world is waiting. Go explore it!', 'Världen väntar. Ut och upptäck den!')))}</p></div>`, 'cs-credits');
}

function gameoverScene(S) {
  const D = S.D;
  S.end = 5600;
  let g;
  S.shot(0, () => {
    S.layer(0.1, sky(D, 'go', ['#2a3550', '#4a5878', '#7a88a6']) + cloudBank(121, 8, 0, 300, 1.2, '#6a7690', '#4a5470', 0.9));
    S.layer(0.4, hills(D, 'go', { base: 680, amp: 40, waves: 5, top: '#4f6a5a', bot: '#36483e' }));
    S.main = S.layer(1, `<rect x="-800" y="820" width="3200" height="600" fill="#3a4a40"/><ellipse cx="800" cy="840" rx="500" ry="30" fill="#000" opacity=".2"/>`);
    S.particles('rain', 70, 3);
    g = S.actor('globby', { x: S.X(940), y: 840, h: 280, mood: 'sad' });
    S.actor('atlas', { x: S.X(600), y: 840, h: 360, mood: 'sad' });
    S.setCam({ z: 1.12, y: 30 });
    S.camTo({ z: 1, y: 0 }, 4000);
  });
  S.sfx(100, 'wrong');
  S.at(400, () => g.to({ r: -8 }, 300));
  S.at(700, () => g.to({ r: 8 }, 300));
  S.at(1000, () => g.to({ r: 0 }, 300));
  S.say(900, 'atlas', T('Chin up! Even Magellan took a wrong turn or two.', 'Upp med hakan! Även Magellan svängde fel ibland.'), 2600);
  S.card(2300, 0, `<div class="cs-logo cs-logo-sm cs-logo-retry">${esc(S.t(T('Try again!', 'Försök igen!'))).split('').map((c, i) => `<span style="--i:${i}">${c === ' ' ? '&nbsp;' : c}</span>`).join('')}</div>`, 'cs-title cs-title-big cs-title-top');
  S.at(3600, () => { S.actors.atlas && S.actors.atlas.mood('happy'); g.mood('happy'); });
}

const SCENES = {
  intro: introScene,
  boss: bossScene,
  kraken: krakenScene,
  victory: victoryScene,
  finale: finaleScene,
  gameover: gameoverScene,
};
for (let i = 1; i <= 10; i++) SCENES[`world-${i}`] = (S) => worldScene(S, i);

/* ================================================================== */
/* public API                                                          */
/* ================================================================== */

export function playCutscene(container, sceneId, { lang = 'en', onDone, sfx, opponent } = {}) {
  const builder = SCENES[sceneId];
  let doneCalled = false;
  const done = (info) => { if (doneCalled) return; doneCalled = true; if (typeof onDone === 'function') onDone(info); };
  if (!container || !builder) {
    // unknown scene: finish asynchronously so callers always get onDone exactly once
    setTimeout(() => done({ skipped: true, error: 'unknown-scene' }), 0);
    return { skip() {} };
  }
  const S = new Stage(container, sceneId, { lang, sfx, opponent, onDone: done });
  try { builder(S); } catch (e) { console.error('[cutscene] build failed', e); S.end = 0; }
  const started = performance.now();
  const onKey = (e) => {
    if (e.repeat || performance.now() - started < 250) return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar' || e.key === 'Escape' || e.key === 'Esc') {
      e.preventDefault(); e.stopPropagation(); S.finish(true);
    }
  };
  const onPointer = (e) => { if (performance.now() - started < 250) return; e.preventDefault(); S.finish(true); };
  window.addEventListener('keydown', onKey, true);
  S.root.addEventListener('pointerdown', onPointer);
  S.cleanupListeners = () => { window.removeEventListener('keydown', onKey, true); S.root.removeEventListener('pointerdown', onPointer); };
  S.root.querySelector('.cs-skip').addEventListener('click', (e) => { e.stopPropagation(); S.finish(true); });
  requestAnimationFrame(() => S.root.classList.add('cs-in'));
  S.start();
  return { skip() { S.finish(true); } };
}
