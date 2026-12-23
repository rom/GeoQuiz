// "Pick them all" questions (mode "multi"): the player ticks q.pick of the
// options, then confirms. Shared by the local game and online play.
import { h } from './dom.js';
import { t, L } from './i18n.js';

// Renders the options, a counter and the confirm button into box.
// onConfirm(picks) is called with the picked option indexes.
export function multiBox(box, q, { onConfirm, onToggle } = {}) {
  const picks = new Set();
  const opts = h('div', { class: 'options multi' });
  const counter = h('span', { class: 'pickcount', 'aria-live': 'polite' });
  const confirm = h('button', { class: 'btn', type: 'button', disabled: true, onclick: () => submit() }, t('play.confirm'));
  const update = () => {
    counter.textContent = t('play.picked', { c: picks.size, n: q.pick });
    confirm.disabled = picks.size !== q.pick;
    opts.querySelectorAll('.opt').forEach((b) => {
      const on = picks.has(Number(b.dataset.i));
      b.classList.toggle('picked', on);
      b.setAttribute('aria-pressed', String(on));
    });
  };
  const toggle = (i) => {
    if (confirm.dataset.done) return;
    if (picks.has(i)) picks.delete(i);
    else if (picks.size < q.pick) picks.add(i);
    else return; // full: untick one first
    update();
    onToggle?.(i);
  };
  const submit = () => {
    if (picks.size !== q.pick || confirm.dataset.done) return;
    confirm.dataset.done = '1';
    opts.querySelectorAll('.opt').forEach((b) => { b.disabled = true; });
    confirm.disabled = true;
    onConfirm?.([...picks]);
  };
  q.options.forEach((o, i) => {
    opts.append(h('button', { class: 'opt', type: 'button', dataset: { i }, 'aria-pressed': 'false', onclick: () => toggle(i) },
      h('span', { class: 'k' }, i < 9 ? i + 1 : ''), h('span', {}, L(o.text)), h('span', { class: 'tick', 'aria-hidden': 'true' }, '✓'), h('span', { class: 'who' })));
  });
  box.append(h('div', { class: 'pickhead' }, '☑️ ', t('play.pickN', { n: q.pick }), ' ', counter), opts, h('div', { class: 'row pickrow' }, confirm));
  update();
  return {
    toggle, submit,
    get picks() { return [...picks]; },
    // the computer or demo player ticks its picks one by one
    show(list) { picks.clear(); list.forEach((i) => picks.add(i)); update(); },
    setEnabled(on) { opts.querySelectorAll('.opt').forEach((b) => { b.disabled = !on; }); },
  };
}

// Colours the options after the answer: right picks green, wrong picks red,
// missed right ones green-outlined.
export function revealMulti(box, q, picks) {
  const mine = new Set(picks || []);
  const right = new Set(q.answers || []);
  box.querySelectorAll('.pickrow button').forEach((b) => { b.disabled = true; });
  box.querySelectorAll('.opt').forEach((b) => {
    const i = Number(b.dataset.i);
    b.disabled = true;
    if (right.has(i) && mine.has(i)) b.classList.add('right');
    else if (right.has(i)) b.classList.add('missed');
    else if (mine.has(i)) b.classList.add('wrong');
  });
}

// Mirrors MultiHits in internal/quiz/score.go.
export function multiHits(q, picks) {
  const seen = new Set();
  let hits = 0;
  for (const p of picks || []) {
    if (seen.has(p) || seen.size >= q.pick) continue;
    seen.add(p);
    if ((q.answers || []).includes(p)) hits++;
  }
  return hits;
}
