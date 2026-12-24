// Local game logic: rulesets, turns, scoring, lives, lifelines and the
// computer players. The UI (screens/play.js) drives it question by question.
import { api } from './api.js';
import { haversine } from './map.js';
import { recentIds, rememberIds, settings } from './settings.js';
import { multiHits } from './multi.js';

export const LADDER = [100, 200, 300, 500, 1000, 2000, 4000, 8000, 16000, 32000, 64000, 125000, 250000, 500000, 1000000];
export const SAFE = [4, 9]; // indexes of the safe havens (steps 5 and 10)

export const PUB_ROUNDS = [
  { key: 'pub.round1', kinds: ['flag_of', 'flag_pick', 'shape', 'highlighted'] },
  { key: 'pub.round2', kinds: ['capital_of', 'country_of_capital', 'city_country', 'city_biggest'] },
  { key: 'pub.round3', categories: ['physical', 'climate', 'animals'] },
  { key: 'pub.round4' },
];

// --- scoring (mirrors internal/quiz/score.go) ---------------------------------
export function distanceAccuracy(d, tol) {
  tol = tol || 100;
  if (d <= tol) return 1;
  if (d >= tol * 10) return 0;
  return 1 - Math.log10(d / tol);
}

export function numberAccuracy(guess, value, unit) {
  if (unit === 'year') {
    const diff = Math.abs(guess - value);
    if (diff <= 2) return 1;
    return Math.max(0, 1 - Math.log10(diff / 2) / 2);
  }
  if (unit === 'c') { // temperatures: within 1.5 °C is spot on, 11.5 °C off scores nothing
    const diff = Math.abs(guess - value);
    return diff <= 1.5 ? 1 : Math.max(0, 1 - (diff - 1.5) / 10);
  }
  if (value === 0) return Math.max(0, 1 - Math.abs(guess) / 10);
  if (guess <= 0 || value < 0) return Math.max(0, 1 - Math.abs(guess - value) / Math.abs(value * 2));
  const r = Math.abs(Math.log(guess / value));
  if (r <= Math.log(1.1)) return 1;
  return Math.max(0, 1 - (r - Math.log(1.1)) / (Math.log(10) - Math.log(1.1)));
}

export function grade(q, ans, timeLeft, centres) {
  timeLeft = Math.max(0, Math.min(1, timeLeft ?? 0));
  if (!ans) return { correct: false, points: 0, accuracy: 0, timeout: true };
  switch (q.mode) {
    case 'choice':
      return ans.choice === q.correct ? { correct: true, accuracy: 1, points: 100 + Math.round(50 * timeLeft) } : { correct: false, points: 0, accuracy: 0 };
    case 'pin': {
      const d = haversine(ans.lat, ans.lon, q.target.lat, q.target.lon);
      const acc = distanceAccuracy(d, q.tolerance);
      return { correct: acc >= 0.5, accuracy: acc, distance: d, points: Math.round(1000 * acc) };
    }
    case 'country': {
      if (ans.code === q.targetCode) return { correct: true, accuracy: 1, points: 1000 };
      const a = centres[ans.code], b = centres[q.targetCode];
      if (!a || !b) return { correct: false, points: 0, accuracy: 0 };
      const d = haversine(a.lat, a.lon, b.lat, b.lon);
      const acc = distanceAccuracy(d, 500) * 0.6;
      return { correct: false, accuracy: acc, distance: d, points: Math.round(1000 * acc) };
    }
    case 'multi': {
      const hits = multiHits(q, ans.picks);
      if (!hits || !q.pick) return { correct: false, points: 0, accuracy: 0 };
      const acc = hits / q.pick;
      const all = hits === q.pick;
      return { correct: all, accuracy: acc, hits, points: Math.round(120 * acc) + (all ? Math.round(50 * timeLeft) : 0) };
    }
    case 'number': {
      const acc = numberAccuracy(ans.number, q.number.value, q.number.unit);
      return { correct: acc >= 0.75, accuracy: acc, points: Math.round(1000 * acc) };
    }
  }
  return { correct: false, points: 0, accuracy: 0 };
}

// --- computer players -----------------------------------------------------------
export function cpuChance(skill, q, diffMul) {
  const s = skill * diffMul - ((q.difficulty || 3) - 3) * 0.05;
  return Math.max(0.05, Math.min(0.97, s));
}

// A plausible answer from a computer player, and how long it "thinks" (ms).
export function cpuAnswer(cpu, q, diffMul, centres, neighbours) {
  const p = cpuChance(cpu.skill, q, diffMul);
  const right = Math.random() < p;
  const limit = (q.timeLimit || 20) * 1000;
  const delay = Math.min(limit * 0.92, limit * (0.18 + Math.random() * 0.45) * (1.35 - cpu.skill));
  let ans;
  switch (q.mode) {
    case 'choice': {
      if (right) ans = { choice: q.correct };
      else {
        const wrong = q.options.map((_, i) => i).filter((i) => i !== q.correct);
        ans = { choice: wrong[Math.floor(Math.random() * wrong.length)] };
      }
      break;
    }
    case 'multi': {
      // a wrong computer player swaps one or two of the right ones for wrong ones
      const picks = [...q.answers];
      const wrong = q.options.map((_, i) => i).filter((i) => !q.answers.includes(i));
      if (!right) {
        const n = Math.min(wrong.length, Math.random() < cpu.skill ? 1 : 2);
        for (let k = 0; k < n; k++) picks.splice(Math.floor(Math.random() * picks.length), 1, wrong.splice(Math.floor(Math.random() * wrong.length), 1)[0]);
      }
      ans = { picks };
      break;
    }
    case 'pin': {
      const tol = q.tolerance || 300;
      const dist = right ? tol * Math.random() * 0.9 : tol * (1.2 + Math.random() * 6 * (1.2 - cpu.skill));
      const br = Math.random() * 2 * Math.PI;
      const lat = Math.max(-85, Math.min(85, q.target.lat + (dist / 111) * Math.cos(br)));
      const lon = q.target.lon + ((dist / 111) * Math.sin(br)) / Math.max(0.2, Math.cos((q.target.lat * Math.PI) / 180));
      ans = { lat, lon };
      break;
    }
    case 'country': {
      if (right) ans = { code: q.targetCode };
      else {
        const nb = (neighbours[q.targetCode] || []);
        const codes = nb.length ? nb : Object.keys(centres);
        ans = { code: codes[Math.floor(Math.random() * codes.length)] };
      }
      break;
    }
    case 'number': {
      const v = q.number.value;
      const spread = right ? 0.08 : 0.5 + Math.random() * 1.5 * (1.2 - cpu.skill);
      if (q.number.unit === 'c') ans = { number: Math.round(v + (Math.random() * 2 - 1) * (right ? 1 : 3 + 12 * (1 - cpu.skill))) };
      else if (q.number.unit === 'year') ans = { number: Math.round(v + (Math.random() * 2 - 1) * (right ? 2 : 30 + 200 * (1 - cpu.skill))) };
      else ans = { number: Math.max(q.number.min, v * Math.exp((Math.random() * 2 - 1) * spread)) };
      break;
    }
  }
  return { ans, delay };
}

// --- the game -----------------------------------------------------------------
export class Game {
  // opts: {variant, mode, players:[{name, human, char, skill}], difficulty, scope, strict,
  //        categories, level, meta}
  constructor(opts) {
    Object.assign(this, opts);
    this.v = opts.variant;
    this.questions = [];
    this.idx = 0; // index into questions
    this.asked = 0;
    this.turn = 0; // player whose turn it is (hotseat)
    this.over = false;
    this.history = [];
    this.timeLeft = this.v.timeTotal || 0;
    this.diff = this.meta.difficulties.find((d) => d.level === this.difficulty) || this.meta.difficulties[2];
    this.diffMul = this.diff.cpu;
    for (const p of this.players) {
      Object.assign(p, {
        score: 0, correct: 0, answered: 0, streak: 0, bestStreak: 0,
        lives: this.v.lives ? (this.difficulty >= 6 ? 1 : this.v.lives) : 0,
        hints: this.diff.hints, ladder: -1, lifelines: { fifty: true, audience: true, phone: true },
        joker: -1, done: false, out: false,
      });
    }
    this.perGame = this.mode === 'hotseat' && ['millionaire', 'survival', 'timeattack', 'higherlower'].includes(this.v.id);
    this.centres = {};
    this.neighbours = {};
    for (const c of this.meta.countries) this.centres[c.code] = { lat: c.lat, lon: c.lon };
  }

  get humans() { return this.players.filter((p) => p.human); }
  get current() { return this.players[this.turn]; }
  get endless() { return !this.count(); }

  count() {
    if (this.level) return this.level.count || 0;
    if (this.v.id === 'pubquiz') return 20;
    let n = this.questionCount || this.v.count;
    if (this.mode === 'hotseat' && !this.perGame && n) n *= this.humans.length; // everyone gets n questions
    return n;
  }

  baseParams(count) {
    const p = {
      scope: this.scope, difficulty: this.difficulty, strict: this.strict, count,
      kinds: this.v.kinds || [], modes: this.v.modes || [], categories: this.categories || [],
      seed: Math.floor(Math.random() * 2 ** 31), exclude: recentIds(), ramp: !!this.v.ramp,
      fallback: { type: 'world', value: '' },
    };
    if (this.v.id === 'buzzer' || this.v.id === 'millionaire' || this.v.id === 'pubquiz') p.modes = ['choice'];
    if (this.v.id === 'higherlower') p.modes = [];
    return p;
  }

  async load() {
    if (this.level) {
      const r = await api.level({ n: this.level.n, difficulty: this.difficulty, strict: this.strict, seed: Math.floor(Math.random() * 2 ** 31), exclude: recentIds() });
      this.questions = r.questions;
      this.levelDifficulty = r.difficulty;
      if (!this.level.count) this.timeLeft = 90;
    } else if (this.v.id === 'pubquiz') {
      const all = [];
      for (const round of PUB_ROUNDS) {
        const p = this.baseParams(5 * (this.mode === 'hotseat' ? this.humans.length : 1));
        p.kinds = round.kinds || [];
        p.categories = round.categories || [];
        p.exclude = p.exclude.concat(all.map((q) => q.id));
        const r = await api.questions(p);
        all.push(...r.questions);
      }
      this.questions = all;
    } else {
      const n = this.count() || 30;
      const r = await api.questions(this.baseParams(n));
      this.questions = r.questions;
    }
    if (!this.questions.length) throw new Error('no questions');
  }

  async ensureMore() {
    if (!this.endless || this.questions.length - this.idx > 6) return;
    const p = this.baseParams(25);
    // survival: slowly harder
    if (this.v.id === 'survival') p.difficulty = Math.min(6, this.difficulty + Math.floor(this.asked / 10));
    p.exclude = p.exclude.concat(this.questions.map((q) => q.id));
    try {
      const r = await api.questions(p);
      this.questions.push(...r.questions);
    } catch { /* keep going with what we have */ }
  }

  roundOf(i) { return Math.min(3, Math.floor(i / (5 * (this.mode === 'hotseat' ? this.humans.length : 1)))); }

  // The time limit of the current question, in seconds (0 = none).
  questionTime(q) {
    if (this.v.id === 'timeattack' || (this.level && !this.level.count)) return 0;
    if (settings.timer === 'off') return 0;
    let t = q.timeLimit;
    if (this.v.id === 'flagfrenzy') t = Math.max(6, Math.round(t / 2));
    if (settings.timer === 'relaxed') t *= 2;
    return t;
  }

  next() {
    if (this.over) return null;
    if (this.perGame) {
      while (this.current && (this.current.done || this.current.out)) {
        this.turn++;
        if (this.turn >= this.players.length) { this.finish(); return null; }
        this.timeLeft = this.v.timeTotal || 0;
      }
    }
    const n = this.count();
    if (n && this.idx >= n && !this.perGame) { this.finish(); return null; }
    if (this.perGame && n && this.current.answered >= n) { this.current.done = true; return this.next(); }
    if (this.idx >= this.questions.length) { this.finish(); return null; }
    const q = this.questions[this.idx];
    this.q = q;
    return q;
  }

  // Apply one player's result; returns the points awarded.
  apply(player, q, res) {
    let pts = res.points;
    player.answered++;
    if (res.correct) {
      player.correct++;
      player.streak++;
      player.bestStreak = Math.max(player.bestStreak, player.streak);
    } else {
      player.streak = 0;
    }
    switch (this.v.scoring) {
      case 'standard':
        if (res.correct && q.mode === 'choice') {
          if (player.streak >= 5) pts *= 2;
          else if (player.streak >= 3) pts = Math.round(pts * 1.5);
        }
        break;
      case 'streak':
        pts = res.correct ? 100 * player.streak : 0;
        break;
      case 'ladder':
        if (res.correct) { player.ladder++; pts = 0; player.score = LADDER[player.ladder]; }
        else {
          const safe = SAFE.filter((s) => s <= player.ladder);
          player.score = safe.length ? LADDER[safe[safe.length - 1]] : 0;
          pts = 0;
          player.done = true;
        }
        if (player.ladder >= LADDER.length - 1) player.done = true;
        break;
    }
    if (this.v.id === 'buzzer') pts = res.correct ? 100 : -50;
    if (this.v.id === 'pubquiz' && player.joker === this.roundOf(this.idx)) pts *= 2;
    if (this.v.id === 'timeattack' || (this.level && !this.level.count)) this.timeLeft += res.correct ? 2 : -5;
    if (this.v.scoring !== 'ladder') player.score = Math.max(0, player.score + pts);
    if (player.lives && !res.correct) {
      player.lives--;
      if (player.lives <= 0) { player.out = true; player.done = true; }
    }
    return pts;
  }

  // Move on after the reveal.
  advance() {
    if (this.q) {
      this.history.push(this.q);
      rememberIds([this.q.id]);
    }
    this.idx++;
    this.asked++;
    if (this.mode === 'hotseat' && !this.perGame) this.turn = (this.turn + 1) % this.players.length;
    const living = this.players.filter((p) => !p.out && !p.done);
    if (!this.perGame && this.v.lives && living.filter((p) => p.human).length === 0) this.finish();
    if (!this.perGame && this.v.scoring === 'ladder' && this.players.every((p) => p.done)) this.finish();
  }

  timeUp() {
    if (this.perGame) { this.current.done = true; return; }
    this.finish();
  }

  finish() { this.over = true; }

  ranking() { return [...this.players].sort((a, b) => b.score - a.score); }

  // Campaign result: passed? stars?
  levelResult() {
    const p = this.players.find((x) => x.human) || this.players[0];
    const asked = Math.max(1, p.answered);
    const frac = p.correct / asked;
    let passed = frac >= (this.level.pass || 0.6);
    if (this.level.count === 0) passed = p.correct >= 8; // time attack: 8 right
    if (this.level.boss) {
      const boss = this.players.find((x) => !x.human);
      if (boss && boss.score >= p.score) passed = false;
    }
    let stars = 0;
    if (passed) stars = frac >= 0.95 ? 3 : frac >= 0.8 ? 2 : 1;
    if (passed && this.level.count === 0) stars = p.correct >= 20 ? 3 : p.correct >= 14 ? 2 : 1;
    return { passed, stars, frac };
  }
}
