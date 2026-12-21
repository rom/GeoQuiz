// Tiny DOM helpers.
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function clear(el) { while (el.firstChild) el.firstChild.remove(); return el; }

export function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

export function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

export function flagURL(code) { return `/img/flags/${String(code).toLowerCase()}.svg`; }

// Toast message.
export function toast(text, kind = '') {
  const el = h('div', { class: `toast ${kind}`, role: 'status' }, text);
  document.body.append(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 400); }, 2600);
}

// Confetti burst (canvas-free, CSS animated).
export function confetti(n = 60) {
  if (document.documentElement.classList.contains('reduce-motion')) return;
  const box = h('div', { class: 'confetti', 'aria-hidden': 'true' });
  const colors = ['#ffcf3f', '#ff6b6b', '#4ecdc4', '#7a5cff', '#5ad16c', '#ff9f43'];
  for (let i = 0; i < n; i++) {
    box.append(h('i', { style: {
      left: `${Math.random() * 100}%`, background: colors[i % colors.length],
      animationDelay: `${Math.random() * 0.4}s`, animationDuration: `${1.6 + Math.random() * 1.4}s`,
      transform: `rotate(${Math.random() * 360}deg)`,
    } }));
  }
  document.body.append(box);
  setTimeout(() => box.remove(), 3500);
}
