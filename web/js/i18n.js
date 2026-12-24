// Translations, language switching and the formatting of the number tokens
// ({km:12}, {pop:123}, …) that question texts carry.
import { settings } from './settings.js';

const dicts = {};
let lang = 'en';
const listeners = new Set();

export const LANGS = [
  { code: 'en', name: 'English' },
  { code: 'sv', name: 'Svenska' },
];

export async function loadLanguages() {
  await Promise.all(LANGS.map(async (l) => {
    const r = await fetch(`/i18n/${l.code}.json`);
    dicts[l.code] = await r.json();
  }));
}

export function getLang() { return lang; }

/** The language to start in: the player's saved choice, the first of the
 *  browser's languages the game has, the server's default, English. */
export function firstLanguage(saved, server, wanted = navigator.languages || [navigator.language]) {
  const known = (l) => LANGS.map((x) => x.code).find((x) => x === String(l || '').toLowerCase().split('-')[0]);
  return known(saved) || wanted.map(known).find(Boolean) || known(server) || 'en';
}

export function setLang(code) {
  if (!dicts[code]) code = 'en';
  lang = code;
  document.documentElement.lang = code;
  for (const f of listeners) f(code);
}

export function onLangChange(f) { listeners.add(f); return () => listeners.delete(f); }

// t('key', {n: 3}) → translated UI text with {n} filled in.
export function t(key, vars) {
  let s = (dicts[lang] && dicts[lang][key]) ?? (dicts.en && dicts.en[key]) ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  return s;
}

// L(obj) picks the player's language from a {en, sv} text and formats its
// number tokens.
export function L(obj) {
  if (obj == null) return '';
  if (typeof obj === 'string') return fmt(obj);
  return fmt(obj[lang] ?? obj.en ?? '');
}

const nf = () => new Intl.NumberFormat(lang === 'sv' ? 'sv-SE' : 'en-GB', { maximumFractionDigits: 1 });
const round = (x, step) => Math.round(x / step) * step;

export function fmtNumber(x, digits = 0) {
  return new Intl.NumberFormat(lang === 'sv' ? 'sv-SE' : 'en-GB', { maximumFractionDigits: digits }).format(x);
}

export function fmtPop(n) {
  n = Number(n);
  const sv = lang === 'sv';
  if (n >= 1e9) return `${fmtNumber(n / 1e9, 2)} ${sv ? 'miljarder' : 'billion'}`;
  if (n >= 1e6) return `${fmtNumber(n / 1e6, n >= 1e7 ? 0 : 1)} ${sv ? 'miljoner' : 'million'}`;
  if (n >= 10000) return fmtNumber(round(n, 1000));
  return fmtNumber(n);
}

// Unit conversion following settings.units.
export function fmtUnit(unit, v) {
  v = Number(v);
  const imp = settings.units === 'imperial';
  switch (unit) {
    case 'km': return imp ? `${fmtNumber(v * 0.621371, v < 10 ? 1 : 0)} mi` : `${fmtNumber(v, v < 10 ? 1 : 0)} km`;
    case 'm': return imp ? `${fmtNumber(v * 3.28084)} ft` : `${fmtNumber(v)} m`;
    case 'km2': return imp ? `${fmtNumber(v * 0.386102)} sq mi` : `${fmtNumber(v)} km²`;
    case 'c': return imp ? `${fmtNumber(v * 9 / 5 + 32, 1)} °F` : `${fmtNumber(v, 1)} °C`;
    case 'kmh': return imp ? `${fmtNumber(v * 0.621371)} mph` : `${fmtNumber(v)} km/h`;
    case 'kg': return imp ? `${fmtNumber(v * 2.20462, 1)} lb` : `${fmtNumber(v, 1)} kg`;
    case 'pop': case 'people': return fmtPop(v);
    case 'year': return String(Math.round(v));
    case 'n': case 'none': return fmtNumber(v, 1);
    case 'usd': return lang === 'sv' ? `${fmtPop(v)} dollar` : `$${fmtPop(v)}`;
  }
  return fmtNumber(v);
}

const tokenRe = /\{(km2|km|m|c|kmh|kg|pop|usd|n):(-?[0-9.eE+]+)\}/g;
export function fmt(s) {
  return String(s).replace(tokenRe, (_, u, v) => fmtUnit(u, v));
}

// For the estimation slider: values in the player's units.
export function toDisplay(unit, v) {
  const imp = settings.units === 'imperial';
  if (!imp) return v;
  return { km: v * 0.621371, m: v * 3.28084, km2: v * 0.386102 }[unit] ?? v;
}
export function fromDisplay(unit, v) {
  const imp = settings.units === 'imperial';
  if (!imp) return v;
  return { km: v / 0.621371, m: v / 3.28084, km2: v / 0.386102 }[unit] ?? v;
}
export function unitLabel(unit) {
  const imp = settings.units === 'imperial';
  return ({ km: imp ? 'mi' : 'km', m: imp ? 'ft' : 'm', km2: imp ? 'sq mi' : 'km²', c: imp ? '°F' : '°C', people: '', year: '', none: '' })[unit] ?? '';
}

// Apply translations to static markup: data-i18n="key", data-i18n-title.
export function translateDom(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => {
    el.title = t(el.dataset.i18nTitle);
    el.setAttribute('aria-label', el.title);
  });
}
export { nf };
