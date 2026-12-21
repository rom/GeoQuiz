/*
 * GeoQuiz — audio.js
 *
 * A completely self-contained, procedurally generated soundtrack and sound
 * effect engine built on the Web Audio API.  There are no audio files: every
 * note, drum hit and "wah-wah" is synthesised at run time.
 *
 *  - composeTrack(track) is a *pure* function: a level number (1..100) or a
 *    named theme deterministically produces a 16-bar song (tempo, key, chord
 *    progressions, melody motifs, bass line, comping, drums, timbres).  The
 *    level's WORLD picks the regional flavour, every 10th level is a boss
 *    variant and level 100 is the Kraken sea shanty.
 *  - AudioEngine plays songs with a look-ahead scheduler driven by
 *    AudioContext.currentTime (the timer only wakes the scheduler, it never
 *    decides note times), loops them seamlessly and cross-fades between them.
 *  - Mix: role buses -> track bus -> music bus -> master -> soft compressor,
 *    with a generated convolution reverb.  Pads and drones are low-passed.
 *
 * If Web Audio is unavailable every public method silently does nothing.
 */

export const SFX_NAMES = [
  'click', 'hover', 'correct', 'wrong', 'tick', 'tock', 'timeout', 'levelup',
  'fanfare', 'whoosh', 'pop', 'buzzer', 'coin', 'streak', 'gameover', 'hint',
  'plane', 'pin', 'drum', 'thunder', 'splash', 'select', 'back', 'join',
  'countdown', 'go', 'fifty', 'applause',
];

export const SPECIAL_TRACKS = ['menu', 'lobby', 'boss', 'kraken', 'victory', 'finale', 'gameover'];

export const WORLD_NAMES = [
  'Nordic', 'Western Europe', 'Mediterranean & Eastern Europe', 'North America',
  'Latin America', 'Africa', 'Middle East & Central Asia', 'South & East Asia',
  'Oceania & Pacific', 'Polar seas',
];

export function worldOfLevel(level) {
  let n = Math.floor(Number(level));
  if (!Number.isFinite(n)) n = 1;
  n = Math.max(1, Math.min(100, n));
  return Math.ceil(n / 10);
}

/* ------------------------------------------------------------------ */
/* Small utilities                                                      */
/* ------------------------------------------------------------------ */

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

class Rng {
  constructor(seed) { this.s = seed >>> 0; }
  next() {
    // mulberry32
    this.s = (this.s + 0x6D2B79F5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(a, b) { return a + Math.floor(this.next() * (b - a + 1)); }
  range(a, b) { return a + (b - a) * this.next(); }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  chance(p) { return this.next() < p; }
}

/* ------------------------------------------------------------------ */
/* Music theory tables                                                 */
/* ------------------------------------------------------------------ */

const SC = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  mixo: [0, 2, 4, 5, 7, 9, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  harmMinor: [0, 2, 3, 5, 7, 8, 11],
  hijaz: [0, 1, 4, 5, 7, 8, 10], // phrygian dominant / freygish
  phryg: [0, 1, 3, 5, 7, 8, 10],
  bhairav: [0, 1, 4, 5, 7, 8, 11],
  ukrDorian: [0, 2, 3, 6, 7, 9, 10],
  pentMaj: [0, 2, 4, 7, 9],
  pentMin: [0, 3, 5, 7, 10],
  countryBlues: [0, 2, 3, 4, 7, 9],
  hirajoshi: [0, 2, 3, 7, 8],
  inScale: [0, 1, 5, 7, 8],
  pelog: [0, 1, 3, 7, 8],
};

const METERS = {
  four: { id: 'four', bar: 16, beat: 4, beats: [0, 4, 8, 12], strong: [0, 8], label: '4/4', grid: [0, 2] },
  three: { id: 'three', bar: 12, beat: 4, beats: [0, 4, 8], strong: [0], label: '3/4', grid: [0, 2] },
  shuffle: { id: 'shuffle', bar: 12, beat: 3, beats: [0, 3, 6, 9], strong: [0, 6], label: '4/4 shuffle', grid: [0, 2] },
  twelve8: { id: 'twelve8', bar: 12, beat: 3, beats: [0, 3, 6, 9], strong: [0, 6], label: '12/8', grid: [0, 1, 2] },
  six8: { id: 'six8', bar: 12, beat: 6, beats: [0, 6], strong: [0, 6], label: '6/8', grid: [0, 2, 4] },
  seven8: { id: 'seven8', bar: 14, beat: 4, beats: [0, 4, 8], strong: [0], label: '7/8', grid: [0, 2] },
};

const VEL = { X: 1.15, x: 1, o: 0.62, '-': 0.32 };
function parsePat(str, len) {
  const out = [];
  if (!str) return out;
  for (let i = 0; i < len; i++) {
    const v = VEL[str[i % str.length]];
    if (v) out.push([i, v]);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Regional styles (one function per world)                            */
/* Each returns a plain config object consumed by buildSong().         */
/* ------------------------------------------------------------------ */

function baseCfg() {
  return {
    name: 'Tune', meter: METERS.four, bpm: 110, swing: 0,
    harm: SC.major, mel: null, sevenths: false,
    progs: [[0, 3, 4, 0], [0, 5, 3, 4]],
    keys: [0, 2, 5, 7, 9], leadLo: 60,
    lead: 'flute', lead2: null, density: 0.55, grid: null, maxLen: 8,
    ornament: null,
    bass: { inst: 'bass', pat: 'rootFifth' },
    comp: { inst: 'guitar', pat: 'strum' },
    pad: null, drone: null,
    drums: {}, fill: null, hat: 'hat',
    mix: {}, reverb: 0.3, boss: false, extras: null,
  };
}

function styleNordic(r) {
  const c = baseCfg();
  const polska = r.chance(0.6);
  c.name = polska ? 'Nordic polska' : 'Nordic schottis';
  c.meter = polska ? METERS.three : METERS.four;
  c.bpm = polska ? r.int(92, 110) : r.int(100, 122);
  c.swing = polska ? 0 : 0.14;
  c.harm = r.pick([SC.dorian, SC.minor, SC.dorian]);
  c.progs = [[0, 6, 0, 4], [0, 3, 0, 6], [0, 6, 3, 4], [0, 2, 6, 0], [0, 3, 4, 0], [0, 6, 2, 4]];
  c.keys = [2, 9, 4, 7, 0];
  c.leadLo = 62;
  c.lead = r.pick(['fiddle', 'fiddle', 'nyckel']);
  c.lead2 = r.pick(['whistle', 'accordion', 'nyckel', 'fiddle']);
  c.ornament = 'grace';
  c.density = r.range(0.5, 0.7);
  c.grid = r.chance(0.35) ? [0, 1, 2, 3] : [0, 2];
  c.bass = { inst: 'upright', pat: polska ? 'polska' : 'rootFifth' };
  c.comp = { inst: r.pick(['guitar', 'harp']), pat: polska ? 'oompah' : 'strum' };
  c.drone = 'drone';
  c.drums = polska
    ? { stomp: 'x...........', frame: '....x...o...', shaker: r.pick(['-.-.-.-.-.-.', '-...-...-...']) }
    : { stomp: 'x.......x.......', frame: '....o.......o...', shaker: '..-...-...-...-.' };
  c.fill = 'frame';
  c.hat = 'shaker';
  c.mix = { comp: 0.5, drums: 0.7 };
  c.reverb = 0.38;
  return c;
}

function styleWestEurope(r) {
  const c = baseCfg();
  const waltz = r.chance(0.6);
  const minor = r.chance(0.3);
  c.name = waltz ? (minor ? 'Musette waltz (minor)' : 'Musette waltz') : 'Bouncy café';
  c.meter = waltz ? METERS.three : METERS.four;
  c.bpm = waltz ? r.int(138, 168) : r.int(108, 128);
  c.swing = waltz ? 0 : 0.18;
  c.harm = minor ? SC.harmMinor : SC.major;
  c.progs = minor
    ? [[0, 3, 4, 0], [0, 5, 4, 0], [0, 3, 5, 4], [0, 4, 0, 4]]
    : [[0, 3, 4, 0], [0, 4, 4, 0], [0, 5, 1, 4], [0, 1, 4, 0], [0, 3, 0, 4], [0, 2, 3, 4]];
  c.keys = [0, 2, 5, 7, 10, 9];
  c.leadLo = 64;
  c.lead = r.pick(['accordion', 'accordion', 'clarinet']);
  c.lead2 = r.pick(['clarinet', 'whistle', 'glock', 'accordion']);
  c.ornament = r.pick(['grace', null, 'trill']);
  c.density = r.range(0.5, 0.72);
  c.grid = r.chance(0.3) ? [0, 1, 2, 3] : [0, 2];
  c.bass = { inst: 'bass', pat: waltz ? 'waltz' : 'rootFifth' };
  c.comp = { inst: r.pick(['squeeze', 'squeeze', 'guitar']), pat: 'oompah' };
  c.drums = waltz
    ? { kick: 'x...........', brush: '....o...o...', }
    : { kick: 'x.......x.......', brush: '-.-.o.-.-.-.o.-.', };
  c.fill = 'brush';
  c.hat = 'brush';
  c.mix = { comp: 0.45, drums: 0.6 };
  c.reverb = 0.3;
  return c;
}

function styleMed(r) {
  const c = baseCfg();
  const odd = r.chance(0.3);
  const freygish = r.chance(0.5);
  c.name = odd ? 'Balkan 7/8' : (freygish ? 'Klezmer freygish' : 'Mediterranean harmonic minor');
  c.meter = odd ? METERS.seven8 : METERS.four;
  c.bpm = odd ? r.int(140, 168) : r.int(104, 132);
  c.harm = freygish ? SC.hijaz : SC.harmMinor;
  c.progs = freygish
    ? [[0, 1, 0, 1], [0, 3, 1, 0], [0, 6, 1, 0], [0, 3, 6, 1]]
    : [[0, 3, 4, 0], [0, 5, 4, 0], [0, 3, 5, 4], [0, 0, 3, 4], [0, 6, 5, 4]];
  c.keys = [2, 4, 9, 7, 0];
  c.leadLo = 62;
  c.lead = r.pick(['clarinet', 'clarinet', 'fiddle']);
  c.lead2 = r.pick(['bouzouki', 'accordion', 'fiddle', 'clarinet']);
  c.ornament = r.pick(['trill', 'grace', 'slide']);
  c.density = r.range(0.55, 0.78);
  c.grid = odd ? [0, 2] : (r.chance(0.5) ? [0, 1, 2, 3] : [0, 2]);
  c.bass = { inst: r.pick(['bass', 'tuba']), pat: odd ? 'doum' : 'rootFifth' };
  c.comp = { inst: r.pick(['squeeze', 'bouzouki']), pat: odd ? 'strum' : 'oompah' };
  c.drums = odd
    ? { kick: 'x...x...x.....', tamb: 'o.-.o.-.o.-.-.', frame: '..o...o...o.o.' }
    : { kick: 'x.......x.......', snare: '....o.......o...', tamb: r.pick(['-.o.-.o.-.o.-.o.', 'o.o.o.o.o.o.o.o.']) };
  c.fill = 'tamb';
  c.hat = 'tamb';
  c.mix = { comp: 0.5, drums: 0.65 };
  c.reverb = 0.3;
  return c;
}

function styleNorthAmerica(r) {
  const c = baseCfg();
  const shuffle = r.chance(0.6);
  c.name = shuffle ? 'Blues shuffle' : 'Country train beat';
  c.meter = shuffle ? METERS.shuffle : METERS.four;
  c.bpm = shuffle ? r.int(88, 112) : r.int(112, 132);
  c.harm = SC.major;
  c.mel = SC.countryBlues;
  c.progs = [[0, 3, 0, 4], [0, 0, 3, 4], [0, 3, 4, 3], [0, 5, 3, 4], [0, 3, 0, 0]];
  c.keys = [4, 9, 7, 2, 0];
  c.leadLo = 60;
  c.lead = r.pick(['harmonica', 'banjo', 'fiddle', 'steel']);
  c.lead2 = r.pick(['steel', 'harmonica', 'banjo', 'ep']);
  c.ornament = c.lead === 'steel' ? 'slide' : 'bend';
  c.density = r.range(0.5, 0.7);
  c.bass = { inst: shuffle ? 'upright' : 'bass', pat: shuffle ? 'walk' : 'rootFifth' };
  c.comp = { inst: r.pick(['guitar', 'guitar', 'ep']), pat: shuffle ? 'boomchick' : 'strum' };
  c.drums = shuffle
    ? { kick: 'x.....x.....', snare: '...o.....o..', hat: 'x.ox.ox.ox.o' }
    : { kick: 'x.......x.......', brush: '-.-.x.-.-.-.x.-.' };
  c.fill = 'snare';
  c.mix = { lead: 1.15, comp: 0.5, drums: 0.6 };
  c.reverb = 0.25;
  return c;
}

function styleLatin(r) {
  const c = baseCfg();
  const kind = r.pick(['samba', 'bossa', 'son', 'andes']);
  c.name = { samba: 'Samba', bossa: 'Bossa nova', son: 'Son clave', andes: 'Andean huayno' }[kind];
  c.meter = METERS.four;
  c.keys = [0, 2, 5, 7, 9];
  c.leadLo = 62;
  c.density = r.range(0.5, 0.7);
  c.grid = [0, 1, 2, 3];
  if (kind === 'andes') {
    c.harm = SC.minor; c.mel = SC.pentMin;
    c.progs = [[0, 2, 6, 0], [0, 6, 2, 4], [0, 3, 6, 2]];
    c.bpm = r.int(96, 112);
    c.lead = 'panflute'; c.lead2 = r.pick(['charango', 'panflute']);
    c.bass = { inst: 'bass', pat: 'rootFifth' };
    c.comp = { inst: 'charango', pat: 'strum' };
    c.drums = { kick: 'x.....x.x.....x.', shaker: 'o-o-o-o-o-o-o-o-' };
    c.fill = 'congaHi';
    c.grid = [0, 2, 3];
  } else if (kind === 'bossa') {
    c.harm = r.pick([SC.major, SC.dorian]); c.sevenths = true;
    c.progs = [[1, 4, 0, 0], [0, 5, 1, 4], [0, 3, 1, 4], [0, 1, 2, 1]];
    c.bpm = r.int(120, 138);
    c.lead = r.pick(['flute', 'ep', 'nylon']); c.lead2 = r.pick(['vibes', 'flute', 'nylon']);
    c.bass = { inst: 'bass', pat: 'bossa' };
    c.comp = { inst: 'nylon', pat: 'bossa' };
    c.drums = { rim: 'x..x..x...x..x..', kick: 'x..x....x..x....', shaker: 'o-o-o-o-o-o-o-o-' };
    c.fill = 'rim'; c.hat = 'shaker';
    c.grid = [0, 2, 3];
    c.density = r.range(0.4, 0.55);
  } else if (kind === 'samba') {
    c.harm = SC.major; c.progs = [[0, 5, 1, 4], [0, 3, 4, 0], [0, 1, 4, 0]];
    c.bpm = r.int(96, 108);
    c.lead = r.pick(['flute', 'whistle', 'nylon']); c.lead2 = r.pick(['marimba', 'vibes', 'flute']);
    c.bass = { inst: 'bass', pat: 'tumbao' };
    c.comp = { inst: 'cavaquinho', pat: 'bossa' };
    c.drums = { surdo: '....x.......x...', kick: 'o.......o.......', tamborim: 'x.xx.x.x.xx.x.x.', shaker: 'xoo-xoo-xoo-xoo-', agogo: 'x...o...x.o.....' };
    c.fill = 'tamborim'; c.hat = 'shaker';
  } else {
    c.harm = r.pick([SC.major, SC.minor]);
    c.progs = c.harm === SC.minor ? [[0, 3, 4, 0], [0, 6, 5, 4], [0, 3, 6, 2]] : [[0, 3, 4, 3], [0, 4, 0, 4], [0, 1, 4, 0]];
    c.bpm = r.int(100, 120);
    c.lead = r.pick(['trumpet', 'flute', 'marimba']); c.lead2 = r.pick(['marimba', 'ep', 'trumpet']);
    c.bass = { inst: 'bass', pat: 'tumbao' };
    c.comp = { inst: r.pick(['ep', 'nylon']), pat: 'bossa' };
    c.drums = { clave: 'x..x..x...x.x...', congaHi: '......xx......xx', congaLo: '...x.......x....', cowbell: 'x...x...x...x...', kick: 'x..........x....' };
    c.fill = 'congaHi'; c.hat = 'shaker';
  }
  c.mix = { comp: 0.45, drums: 0.7 };
  c.reverb = 0.25;
  return c;
}

function styleAfrica(r) {
  const c = baseCfg();
  const twelve = r.chance(0.6);
  c.name = twelve ? 'West African 12/8' : 'Highlife';
  c.meter = twelve ? METERS.twelve8 : METERS.four;
  c.bpm = twelve ? r.int(84, 104) : r.int(108, 124);
  c.harm = r.pick([SC.major, SC.mixo]);
  c.mel = SC.pentMaj;
  c.progs = [[0, 3, 4, 3], [0, 3, 0, 4], [0, 4, 3, 0], [0, 0, 3, 4], [0, 5, 3, 4]];
  c.keys = [0, 2, 5, 7, 10];
  c.leadLo = 62;
  c.lead = r.pick(['marimba', 'balafon', 'kalimba']);
  c.lead2 = r.pick(['kora', 'flute', 'balafon', 'guitar']);
  c.density = r.range(0.55, 0.78);
  c.grid = twelve ? [0, 1, 2] : [0, 1, 2, 3];
  c.bass = { inst: 'bass', pat: twelve ? 'twelve8' : 'highlife' };
  c.comp = { inst: r.pick(['kalimba', 'kora', 'guitar']), pat: 'mbira' };
  c.drums = twelve
    ? { gankogui: r.pick(['x.x.xx.x.x.x', 'x.x.x.xx.x.x']), shaker: 'o--o--o--o--', djembeBass: 'x.....x.....', djembeSlap: '...x.x...x.o', congaLo: '..o.....o.o.' }
    : { gankogui: 'x.x.x.xx.x.x.x.x', kick: 'x.......x.......', shaker: 'o-o-o-o-o-o-o-o-', congaHi: '......x.......x.', congaLo: '...x.......x....' };
  c.fill = 'djembeSlap';
  c.hat = 'shaker';
  c.mix = { comp: 0.4, drums: 0.75 };
  c.reverb = 0.22;
  return c;
}

function styleMiddleEast(r) {
  const c = baseCfg();
  const rhythm = r.pick(['maqsum', 'saidi', 'malfuf']);
  const mode = r.pick(['hijaz', 'hijaz', 'phryg', 'harmMinor']);
  c.name = 'Maqam ' + mode + ' (' + rhythm + ')';
  c.meter = METERS.four;
  c.bpm = r.int(88, 112);
  c.harm = SC[mode];
  c.progs = mode === 'hijaz'
    ? [[0, 1, 0, 0], [0, 6, 1, 0], [0, 3, 1, 0], [0, 0, 6, 1]]
    : [[0, 6, 0, 0], [0, 1, 6, 0], [0, 3, 6, 0], [0, 0, 1, 0]];
  c.keys = [2, 4, 7, 9];
  c.leadLo = 60;
  c.lead = r.pick(['oud', 'ney', 'kanun', 'oud']);
  c.lead2 = r.pick(['ney', 'oud', 'kanun', 'dutar', 'fiddle']);
  c.ornament = c.lead === 'ney' ? 'trill' : 'slide';
  c.density = r.range(0.55, 0.75);
  c.grid = [0, 1, 2, 3];
  c.bass = { inst: 'bass', pat: 'doum' };
  c.comp = { inst: r.pick(['oud', 'kanun', 'dutar']), pat: r.pick(['arp', 'none', 'stabs']) };
  c.drone = 'drone';
  c.drums = rhythm === 'maqsum'
    ? { doum: 'x.......x.......', tek: '..x...x.....x...', ka: '-...-.-.-.-.-.-.', riq: '--o---o---o---o-' }
    : rhythm === 'saidi'
      ? { doum: 'x.....x.x.......', tek: '..x.........x...', ka: '-.-.-...-.-.-.-.', riq: '--o---o---o---o-' }
      : { doum: 'x.....x.........', tek: '......x.....x...', ka: '-.-.-.-.-.-.-.-.', riq: 'o-------o-------' };
  c.fill = 'tek';
  c.hat = 'riq';
  c.mix = { comp: 0.42, drums: 0.72, drone: 0.35 };
  c.reverb = 0.34;
  return c;
}

function styleAsia(r) {
  const c = baseCfg();
  const kind = r.pick(['japan', 'china', 'india', 'gamelan']);
  c.meter = METERS.four;
  c.keys = [0, 2, 4, 7, 9];
  c.leadLo = 62;
  c.density = r.range(0.45, 0.65);
  if (kind === 'japan') {
    c.name = 'Japanese in-scale';
    c.harm = SC.phryg; c.mel = r.pick([SC.inScale, SC.hirajoshi]);
    if (c.mel === SC.hirajoshi) c.harm = SC.minor;
    c.progs = [[0, 0, 3, 0], [0, 5, 0, 0], [0, 3, 0, 4]];
    c.bpm = r.int(76, 96);
    c.lead = 'koto'; c.lead2 = r.pick(['shakuhachi', 'koto']);
    c.ornament = 'bend';
    c.bass = { inst: 'bass', pat: 'root1' };
    c.comp = { inst: 'koto', pat: 'arp' };
    c.pad = 'pad';
    c.drums = { taiko: 'x...........o...', woodblock: '....x.......x.-.' };
    c.fill = 'taiko';
    c.hat = 'woodblock';
    c.mix = { drums: 0.55, comp: 0.4 };
  } else if (kind === 'china') {
    c.name = 'Chinese pentatonic';
    c.harm = SC.major; c.mel = SC.pentMaj;
    c.progs = [[0, 5, 3, 4], [0, 3, 0, 4], [0, 4, 5, 0]];
    c.bpm = r.int(88, 108);
    c.lead = r.pick(['erhu', 'dizi']); c.lead2 = r.pick(['pipa', 'dizi', 'erhu']);
    c.ornament = c.lead === 'erhu' ? 'slide' : 'grace';
    c.bass = { inst: 'bass', pat: 'rootFifth' };
    c.comp = { inst: 'pipa', pat: 'arp' };
    c.drums = { woodblock: 'x...x...x...x...', kick: 'x.......o.......', gong: 'x' + '.'.repeat(15) };
    c.fill = 'woodblock';
    c.hat = 'woodblock';
    c.mix = { drums: 0.55, comp: 0.4 };
  } else if (kind === 'india') {
    c.name = 'Raga ' + r.pick(['bhairav', 'kafi']);
    c.harm = c.name.endsWith('bhairav') ? SC.bhairav : SC.dorian;
    c.progs = [[0, 0, 0, 0], [0, 0, 6, 0], [0, 3, 0, 0]];
    c.bpm = r.int(84, 104);
    c.lead = r.pick(['sitar', 'sitar', 'bansuri']); c.lead2 = r.pick(['bansuri', 'sitar', 'santoor']);
    c.ornament = 'slide';
    c.bass = { inst: 'bass', pat: 'drone' };
    c.comp = { inst: 'tanpura', pat: 'tanpura' };
    c.drone = 'drone';
    c.drums = { tablaGe: 'x.....x.x.......', tablaNa: '..x...x...x.x...', tablaTin: '....x.......x..-' };
    c.fill = 'tablaNa';
    c.hat = 'tablaTin';
    c.mix = { drums: 0.75, comp: 0.5, bass: 0.4 };
    c.grid = [0, 1, 2, 3];
  } else {
    c.name = 'Gamelan pelog';
    c.harm = SC.phryg; c.mel = SC.pelog;
    c.progs = [[0, 0, 0, 0], [0, 3, 0, 0], [0, 0, 6, 0]];
    c.bpm = r.int(84, 100);
    c.lead = 'gamelan'; c.lead2 = r.pick(['bonang', 'suling']);
    c.bass = { inst: 'bass', pat: 'root1' };
    c.comp = { inst: 'bonang', pat: 'mbira' };
    c.drums = { gong: 'x' + '.'.repeat(15), congaLo: 'x..x..x.x..x....', congaHi: '..x...x...x.x.x.' };
    c.fill = 'congaHi';
    c.hat = 'congaHi';
    c.mix = { drums: 0.55, comp: 0.35 };
    c.reverb = 0.4;
  }
  c.reverb = c.reverb || 0.34;
  return c;
}

function styleOceania(r) {
  const c = baseCfg();
  const reggae = r.chance(0.55);
  c.name = reggae ? 'Island reggae' : 'Ukulele beach';
  c.meter = METERS.four;
  c.bpm = reggae ? r.int(70, 86) : r.int(104, 120);
  c.swing = reggae ? 0.1 : 0.16;
  c.harm = SC.major; c.mel = r.chance(0.6) ? SC.pentMaj : null;
  c.progs = [[0, 3, 4, 3], [0, 5, 3, 4], [0, 4, 5, 3], [0, 3, 0, 4], [0, 0, 3, 3]];
  c.keys = [0, 2, 5, 7, 9];
  c.leadLo = 62;
  c.lead = r.pick(['steel', 'uke', 'whistle', 'marimba']);
  c.lead2 = r.pick(['uke', 'vibes', 'steel', 'flute']);
  c.ornament = c.lead === 'steel' ? 'slide' : null;
  c.density = r.range(0.45, 0.62);
  c.bass = { inst: 'bass', pat: reggae ? 'reggae' : 'rootFifth' };
  c.comp = reggae ? { inst: r.pick(['ep', 'uke']), pat: 'skank' } : { inst: 'uke', pat: 'strum' };
  c.drone = 'didgeridoo';
  c.drums = reggae
    ? { kick: '........x.......', rim: '........x.......', hat: r.pick(['..x...x...x...x.', 'x-x-x-x-x-x-x-x-']) }
    : { kick: 'x.......x.......', log: '..x...x.x.x...x.', shaker: 'o-o-o-o-o-o-o-o-' };
  c.fill = reggae ? 'rim' : 'log';
  c.hat = reggae ? 'hat' : 'shaker';
  c.mix = { comp: 0.45, drums: 0.65, drone: 0.32 };
  c.reverb = 0.3;
  return c;
}

function stylePolar(r) {
  const c = baseCfg();
  const lyd = r.chance(0.35);
  c.name = lyd ? 'Aurora (lydian ambient)' : 'Polar night (ambient)';
  c.meter = r.chance(0.7) ? METERS.four : METERS.three;
  c.bpm = r.int(60, 76);
  c.harm = lyd ? SC.lydian : SC.minor;
  c.mel = lyd ? SC.pentMaj : SC.pentMin;
  c.progs = lyd ? [[0, 1, 0, 1], [0, 4, 1, 0], [0, 5, 1, 4]] : [[0, 5, 2, 6], [0, 3, 5, 4], [0, 5, 3, 6], [0, 6, 5, 6]];
  c.keys = [0, 2, 4, 5, 9];
  c.leadLo = 64;
  c.lead = r.pick(['bell', 'glass', 'flute', 'celesta']);
  c.lead2 = r.pick(['glass', 'bell', 'whistle']);
  c.density = r.range(0.3, 0.45);
  c.grid = [0];
  c.maxLen = 16;
  c.bass = { inst: 'bass', pat: 'root1' };
  c.comp = { inst: r.pick(['harp', 'celesta']), pat: 'arp' };
  c.pad = r.pick(['pad', 'choir']);
  c.drone = 'drone';
  c.drums = { heart: r.pick(['x..o............', 'x...........']), ice: r.pick(['......-.......-.', '....-.......-..-']) };
  c.fill = null;
  c.hat = 'ice';
  c.extras = 'whale';
  c.mix = { lead: 1.25, comp: 0.35, drums: 0.5, pad: 0.6, drone: 0.4 };
  c.reverb = 0.55;
  return c;
}

function styleKraken(r) {
  const c = baseCfg();
  c.name = 'Kraken sea shanty';
  c.meter = METERS.six8;
  c.bpm = r.int(72, 84);
  c.harm = r.pick([SC.dorian, SC.minor]);
  c.progs = [[0, 6, 0, 4], [0, 3, 6, 0], [0, 6, 3, 4], [0, 5, 6, 0]];
  c.keys = [2, 4, 9, 7];
  c.leadLo = 62;
  c.lead = 'accordion';
  c.lead2 = r.pick(['fiddle', 'brass']);
  c.ornament = 'grace';
  c.density = 0.68;
  c.grid = [0, 2, 4];
  c.bass = { inst: 'tuba', pat: 'shanty' };
  c.comp = { inst: 'squeeze', pat: 'oompah' };
  c.pad = 'choir';
  c.drums = { stomp: 'x.....x.....', clap: '......x.....', chains: '--o---o-o---', taiko: 'x...........' };
  c.fill = 'taiko';
  c.hat = 'chains';
  c.extras = 'thunder';
  c.boss = true;
  c.mix = { comp: 0.5, drums: 0.8, pad: 0.4 };
  c.reverb = 0.36;
  return c;
}

const WORLD_STYLES = [styleNordic, styleWestEurope, styleMed, styleNorthAmerica, styleLatin,
  styleAfrica, styleMiddleEast, styleAsia, styleOceania, stylePolar];

/** Boss levels: same regional flavour, more drive. */
function bossify(c, r) {
  c.boss = true;
  c.name += ' — BOSS';
  c.bpm = Math.round(c.bpm * r.range(1.1, 1.18));
  c.density = Math.min(0.85, c.density + 0.15);
  if (c.harm === SC.major || c.harm === SC.lydian || c.harm === SC.mixo) {
    // darker parallel minor-ish flavour while keeping the melody scale shape
    c.harm = SC.harmMinor;
    c.progs = [[0, 5, 3, 4], [0, 3, 4, 0], [0, 5, 6, 4]];
    if (c.mel === SC.pentMaj) c.mel = [0, 2, 3, 7, 8];
    else if (c.mel === SC.countryBlues) c.mel = [0, 3, 5, 6, 7, 10];
    else if (c.mel === SC.pelog || c.mel === SC.inScale) { /* already dark */ } else c.mel = null;
  }
  if (c.bass.pat !== 'drone') c.bass = { inst: c.bass.inst === 'tuba' ? 'tuba' : 'synthbass', pat: 'eighths' };
  if (c.comp.pat === 'none' || c.comp.pat === 'arp' || c.comp.pat === 'tanpura') { /* keep its texture */ } else c.comp = { inst: 'brass', pat: 'stabs' };
  const L = c.meter.bar;
  const d = Object.assign({}, c.drums);
  d.taiko = L === 12 ? 'x.....o.....' : (L === 14 ? 'x...o...o.....' : 'x.......o..o....');
  if (!d.kick && !d.stomp) d.kick = L === 16 ? 'x...x...x...x...' : 'x..x..x..x..';
  if (!d.hat && !d.shaker) d.hat = L === 16 ? '-.o.-.o.-.o.-.o.' : '-.o-.o-.o-.o';
  c.drums = d;
  c.fill = c.fill || 'tom';
  c.pad = c.pad || 'strings';
  c.mix = Object.assign({}, c.mix, { drums: (c.mix.drums || 0.7) + 0.12, pad: 0.35 });
  c.reverb = Math.max(0.2, c.reverb - 0.06);
  return c;
}

const SPECIAL_STYLES = {
  menu(r) {
    const c = baseCfg();
    c.name = 'World tour (menu)';
    c.bpm = 112; c.swing = 0.12;
    c.harm = SC.major; c.mel = SC.pentMaj;
    c.progs = [[0, 4, 5, 3], [0, 3, 4, 0], [0, 5, 3, 4], [3, 4, 0, 5]];
    c.keys = [0, 2, 7];
    c.lead = 'marimba'; c.lead2 = 'whistle';
    c.density = 0.6; c.grid = [0, 1, 2, 3];
    c.bass = { inst: 'bass', pat: 'rootFifth' };
    c.comp = { inst: 'uke', pat: 'strum' };
    c.drums = { kick: 'x.......x..x....', clap: '....x.......x...', shaker: 'o-o-o-o-o-o-o-o-', congaHi: '......x.......x.' };
    c.fill = 'congaHi'; c.hat = 'shaker';
    c.mix = { comp: 0.45, drums: 0.6 };
    return c;
  },
  lobby(r) {
    const c = baseCfg();
    c.name = 'Departure lounge (lobby)';
    c.bpm = 94; c.swing = 0.1;
    c.harm = SC.major; c.sevenths = true;
    c.progs = [[1, 4, 0, 0], [0, 5, 1, 4], [3, 2, 1, 4]];
    c.keys = [5, 10, 3];
    c.lead = 'vibes'; c.lead2 = 'ep';
    c.density = 0.42; c.grid = [0, 2, 3];
    c.bass = { inst: 'bass', pat: 'bossa' };
    c.comp = { inst: 'ep', pat: 'bossa' };
    c.drums = { rim: 'x..x..x...x..x..', kick: 'x.......x.......', shaker: 'o-o-o-o-o-o-o-o-' };
    c.fill = 'rim'; c.hat = 'shaker';
    c.mix = { comp: 0.45, drums: 0.5 };
    c.reverb = 0.35;
    return c;
  },
  boss(r) {
    const c = baseCfg();
    c.name = 'Boss battle';
    c.bpm = 138;
    c.harm = SC.harmMinor;
    c.progs = [[0, 5, 3, 4], [0, 6, 5, 4], [0, 3, 0, 4]];
    c.keys = [2, 4, 9];
    c.lead = 'synthlead'; c.lead2 = 'brass';
    c.density = 0.68; c.grid = [0, 1, 2, 3];
    c.bass = { inst: 'synthbass', pat: 'eighths' };
    c.comp = { inst: 'brass', pat: 'stabs' };
    c.pad = 'strings';
    c.drums = { kick: 'x...x...x...x..x', snare: '....x.......x...', hat: '-.o.-.o.-.o.-.o.', taiko: 'x.......o..o....' };
    c.fill = 'tom'; c.boss = true;
    c.mix = { comp: 0.45, drums: 0.8, pad: 0.35 };
    c.reverb = 0.22;
    return c;
  },
  kraken(r) { return styleKraken(r); },
  victory(r) {
    const c = baseCfg();
    c.name = 'Victory march';
    c.bpm = 118;
    c.harm = SC.major;
    c.progs = [[0, 3, 4, 0], [0, 5, 3, 4], [3, 4, 0, 0]];
    c.keys = [0, 2, 7, 10];
    c.lead = 'brass'; c.lead2 = 'bell';
    c.density = 0.6; c.grid = [0, 2, 3];
    c.bass = { inst: 'tuba', pat: 'rootFifth' };
    c.comp = { inst: 'guitar', pat: 'strum' };
    c.pad = 'strings';
    c.drums = { kick: 'x.......x.......', snare: 'x.-xo.-.x.-xo-x-', timp: 'x...............' };
    c.fill = 'snare';
    c.mix = { comp: 0.35, drums: 0.6, pad: 0.4 };
    return c;
  },
  finale(r) {
    const c = baseCfg();
    c.name = 'Grand finale';
    c.bpm = 78;
    c.harm = SC.major;
    c.progs = [[0, 4, 5, 3], [3, 4, 0, 0], [5, 3, 0, 4]];
    c.keys = [2, 7, 0];
    c.lead = 'flute'; c.lead2 = 'bell';
    c.density = 0.45; c.grid = [0, 2];
    c.maxLen = 12;
    c.bass = { inst: 'bass', pat: 'root1' };
    c.comp = { inst: 'harp', pat: 'arp' };
    c.pad = 'strings';
    c.drums = { kick: 'x...............', timp: '........o.......', shaker: '--o---o---o---o-' };
    c.fill = 'timp'; c.hat = 'shaker';
    c.mix = { comp: 0.45, drums: 0.45, pad: 0.6 };
    c.reverb = 0.48;
    return c;
  },
  gameover(r) {
    const c = baseCfg();
    c.name = 'Lost at sea (game over)';
    c.meter = METERS.three;
    c.bpm = 70;
    c.harm = SC.minor;
    c.progs = [[0, 5, 3, 4], [0, 3, 5, 4]];
    c.keys = [9, 2];
    c.leadLo = 69;
    c.lead = 'musicbox'; c.lead2 = 'celesta';
    c.density = 0.4; c.grid = [0, 2];
    c.bass = { inst: 'bass', pat: 'root1' };
    c.comp = { inst: 'harp', pat: 'arp' };
    c.pad = 'pad';
    c.drums = {};
    c.mix = { comp: 0.35, pad: 0.5, bass: 0.55 };
    c.reverb = 0.5;
    return c;
  },
};

/* ------------------------------------------------------------------ */
/* Song construction                                                   */
/* ------------------------------------------------------------------ */

function chordPcs(cx, deg) {
  const h = cx.harm, n = cx.sevenths ? 4 : 3, out = [];
  for (let k = 0; k < n; k++) out.push((cx.keyPc + h[(deg + 2 * k) % 7]) % 12);
  return out;
}
function melIdx(cx, d) { const n = cx.mel.length; return ((d % n) + n) % n; }
function melPc(cx, d) { return (cx.keyPc + cx.mel[melIdx(cx, d)]) % 12; }
function melMidi(cx, d) { const n = cx.mel.length; return cx.leadTonic + 12 * Math.floor(d / n) + cx.mel[melIdx(cx, d)]; }
function snapDeg(cx, d, pcs) {
  for (const delta of [0, 1, -1, 2, -2, 3, -3]) if (pcs.includes(melPc(cx, d + delta))) return d + delta;
  return d;
}
function lowestWithPc(lo, pc) { return lo + ((pc - (lo % 12) + 12) % 12); }

function voicing(cx, deg, lo) {
  return chordPcs(cx, deg).map((pc) => lowestWithPc(lo, pc)).sort((a, b) => a - b);
}

function rhythmBar(r, cfg, mt, dens) {
  const out = [];
  const grid = cfg.grid || mt.grid;
  for (let bi = 0; bi < mt.beats.length; bi++) {
    const b0 = mt.beats[bi];
    const bl = (bi + 1 < mt.beats.length ? mt.beats[bi + 1] : mt.bar) - b0;
    for (const p of grid) {
      if (p >= bl) continue;
      const s = b0 + p;
      const w = p === 0 ? (mt.strong.includes(s) ? 1 : 0.82) : 0.5;
      let pr = dens * w * 1.2;
      if (s === 0) pr = Math.max(pr, 0.85);
      if (r.chance(pr)) out.push({ s });
    }
  }
  if (!out.length) out.push({ s: 0 });
  for (let i = 0; i < out.length; i++) {
    const next = i + 1 < out.length ? out[i + 1].s : mt.bar;
    let d = Math.min(cfg.maxLen, next - out[i].s);
    if (d > 1 && r.chance(0.15)) d -= 1; // a little breath
    out[i].d = d;
  }
  return out;
}

function cadenceBar(r, cfg, mt, src) {
  const last = mt.beats.length >= 3 ? mt.beats[mt.beats.length >= 4 ? 2 : mt.beats.length - 1] : mt.beats[mt.beats.length - 1];
  const pos = last || mt.beats[0];
  const out = src.filter((n) => n.s < pos).map((n) => ({ s: n.s, d: Math.min(n.d, pos - n.s) }));
  out.push({ s: pos, d: Math.max(1, mt.bar - pos - 1), cad: true });
  return out;
}

function phrase(r, cfg, cx, prog, dens, startDeg) {
  const mt = cfg.meter, n = cx.mel.length;
  const lo = -2, hi = Math.round(n * 1.7);
  const R1 = rhythmBar(r, cfg, mt, dens), R2 = rhythmBar(r, cfg, mt, dens);
  const rhythms = [R1, R2, R1, cadenceBar(r, cfg, mt, R2)];
  let cur = startDeg;
  const bars = [];
  let first = null, shift = 0;
  for (let b = 0; b < 4; b++) {
    const pcs = chordPcs(cx, prog[b]);
    const notes = [];
    rhythms[b].forEach((nt, i) => {
      let d;
      if (b === 2 && first && i < first.length) {
        if (i === 0) shift = snapDeg(cx, first[0] + r.pick([-1, 0, 1, 1, 2]), pcs) - first[0];
        d = first[i] + shift;
      } else {
        let step = r.pick([-2, -1, -1, -1, 0, 1, 1, 1, 2, 3, -3]);
        if (cur > hi - 2 && step > 0) step = -step;
        if (cur < lo + 2 && step < 0) step = -step;
        d = cur + step;
        if (mt.beats.includes(nt.s) || nt.cad) d = snapDeg(cx, d, pcs);
      }
      d = clamp(d, lo, hi);
      notes.push({ s: nt.s, d: nt.d, deg: d, cad: !!nt.cad });
      cur = d;
    });
    if (b === 0) first = notes.map((x) => x.deg);
    bars.push(notes);
  }
  return bars;
}

function clonePhrase(p) { return p.map((bar) => bar.map((n) => Object.assign({}, n))); }

function toTonic(cx, d) {
  const n = cx.mel.length;
  const cands = [0, n, -n, 2 * n];
  return cands.reduce((best, c) => (Math.abs(c - d) < Math.abs(best - d) ? c : best), 0);
}

function mutate(r, cx, p, amount) {
  for (const bar of p) for (const n of bar) if (!n.cad && r.chance(amount)) n.deg += r.pick([-1, 1]);
}

function bassPattern(name, mt, barIdx) {
  const B = mt.beats, L = mt.bar;
  const rootFifth = B.length >= 4 ? [[0, 'R'], [B[2], '5']] : [[0, 'R'], [B[B.length - 1], '5']];
  switch (name) {
    case 'root1': case 'drone': return [[0, 'R']];
    case 'waltz': return [[0, barIdx % 2 ? '5' : 'R']];
    case 'polska': return L === 12 ? [[0, 'R'], [8, '5']] : rootFifth;
    case 'walk': return B.map((s, i) => [s, ['R', '3', '5', 'A'][i % 4]]);
    case 'reggae': return L === 16 ? [[0, 'R'], [3, 'R'], [6, '5'], [10, '8'], [12, '5'], [14, '3']] : rootFifth;
    case 'bossa': return L === 16 ? [[0, 'R'], [6, '5'], [8, '5'], [14, 'A']] : rootFifth;
    case 'tumbao': return L === 16 ? [[0, 'R'], [6, '5'], [12, 'R'], [15, 'A']] : rootFifth;
    case 'doum': return L === 16 ? [[0, 'R'], [6, 'R'], [8, '5'], [12, 'R']] : L === 14 ? [[0, 'R'], [4, 'R'], [8, '5']] : rootFifth;
    case 'twelve8': return L === 12 ? [[0, 'R'], [5, 'R'], [6, '5'], [9, '8']] : rootFifth;
    case 'highlife': return L === 16 ? [[0, 'R'], [3, '5'], [6, '8'], [10, '5'], [12, 'R']] : rootFifth;
    case 'shanty': return [[0, 'R'], [6, '5']];
    case 'eighths': {
      const u = mt.beat === 3 ? 3 : 2, arr = [];
      for (let s = 0; s < L; s += u) arr.push([s, (s / u) % 4 === 3 ? '8' : 'R']);
      return arr;
    }
    default: return rootFifth;
  }
}

// [step, lengthSteps, direction('D' | 'U' | null), velocity]
function compPattern(name, mt) {
  const L = mt.bar, B = mt.beats;
  switch (name) {
    case 'oompah':
      if (mt.id === 'six8') return [[2, 1.5, null, 0.7], [4, 1.5, null, 0.6], [8, 1.5, null, 0.7], [10, 1.5, null, 0.6]];
      return B.filter((s) => !mt.strong.includes(s)).map((s) => [s, Math.max(1.5, mt.beat - 1), null, 0.75]);
    case 'strum':
      if (L === 16) return [[0, 4, 'D', 0.9], [4, 2, 'D', 0.7], [6, 2, 'U', 0.55], [10, 2, 'U', 0.55], [12, 2, 'D', 0.75], [14, 2, 'U', 0.5]];
      if (mt.id === 'three') return [[0, 4, 'D', 0.9], [4, 2, 'D', 0.65], [6, 2, 'U', 0.5], [8, 4, 'D', 0.7]];
      if (mt.id === 'six8') return [[0, 4, 'D', 0.9], [4, 2, 'U', 0.5], [6, 4, 'D', 0.8], [10, 2, 'U', 0.5]];
      if (L === 14) return [[0, 4, 'D', 0.9], [4, 4, 'D', 0.7], [8, 3, 'D', 0.75], [11, 3, 'U', 0.55]];
      return B.map((s, i) => [s, mt.beat, i % 2 ? 'U' : 'D', i ? 0.6 : 0.85]);
    case 'boomchick':
      return B.filter((_, i) => i % 2 === 1).map((s) => [s, 1.5, 'D', 0.7]);
    case 'skank':
      return L === 16 ? [[4, 1.5, 'U', 0.75], [12, 1.5, 'U', 0.75], [14, 0.8, 'U', 0.35]] : B.slice(1).map((s) => [s, 1, 'U', 0.6]);
    case 'bossa':
      return L === 16 ? [[0, 2, null, 0.7], [3, 2, null, 0.6], [6, 2, null, 0.65], [10, 2, null, 0.6], [13, 2, null, 0.6]] : B.map((s) => [s, 2, null, 0.6]);
    case 'stabs':
      return L === 16 ? [[0, 1, null, 0.9], [3, 1, null, 0.6], [6, 1, null, 0.7], [10, 2, null, 0.75]]
        : L === 14 ? [[0, 1, null, 0.9], [4, 1, null, 0.6], [8, 2, null, 0.7]]
          : [[0, 1, null, 0.9], [3, 1, null, 0.55], [6, 1, null, 0.7], [9, 2, null, 0.65]];
    case 'block': return [[0, L - 0.5, null, 0.6]];
    default: return [];
  }
}

function buildSong(cfg, r, label, kind) {
  const mt = cfg.meter;
  const keyPc = r.pick(cfg.keys);
  const cx = {
    harm: cfg.harm, mel: cfg.mel || cfg.harm, sevenths: cfg.sevenths, keyPc,
    leadTonic: lowestWithPc(cfg.leadLo, keyPc),
  };
  const bassTonic = lowestWithPc(33, keyPc);
  const n = cx.mel.length;

  const progA = r.pick(cfg.progs);
  let progB = r.pick(cfg.progs);
  for (let k = 0; k < 4 && progB === progA && cfg.progs.length > 1; k++) progB = r.pick(cfg.progs);
  if (progB === progA) progB = [progA[2], progA[3], progA[0], progA[1]];
  const progA2 = [progA[0], progA[1], progA[2], 0];

  // --- melody ---------------------------------------------------------
  const A = phrase(r, cfg, cx, progA, cfg.density, snapDeg(cx, r.pick([0, 2, n - 1, n]), chordPcs(cx, progA[0])));
  const lastA = A[3][A[3].length - 1];
  lastA.deg = snapDeg(cx, lastA.deg, chordPcs(cx, progA[3]));
  const A2 = clonePhrase(A);
  mutate(r, cx, [A2[1]], 0.35);
  const lastA2 = A2[3][A2[3].length - 1];
  lastA2.deg = toTonic(cx, lastA2.deg);
  const B = phrase(r, cfg, cx, progB, clamp(cfg.density * r.range(0.85, 1.25), 0.2, 0.9), snapDeg(cx, n + r.pick([-1, 0, 1]), chordPcs(cx, progB[0])));
  const A3 = clonePhrase(A2);
  mutate(r, cx, [A3[0], A3[2]], 0.2);

  const lead2 = cfg.lead2 || cfg.lead;
  const sections = [
    { mel: A, prog: progA, inst: cfg.lead },
    { mel: A2, prog: progA2, inst: cfg.lead },
    { mel: B, prog: progB, inst: r.chance(0.5) ? lead2 : cfg.lead },
    { mel: A3, prog: progA, inst: lead2, harmony: r.chance(0.5) },
  ];

  const bars = [];
  let prevMidi = null;
  const compLo = 53, padLo = 55;
  const drumPats = Object.entries(cfg.drums || {}).map(([inst, p]) => [inst, parsePat(p, mt.bar)]);

  sections.forEach((sec, si) => {
    for (let b = 0; b < 4; b++) {
      const barIdx = si * 4 + b;
      const deg = sec.prog[b];
      const nextDeg = b < 3 ? sec.prog[b + 1] : sections[(si + 1) % 4].prog[0];
      const steps = Array.from({ length: mt.bar }, () => []);
      const add = (s, ev) => { const i = Math.floor(s); if (i >= 0 && i < mt.bar) steps[i].push(ev); };

      // lead
      for (const nt of sec.mel[b]) {
        const m = melMidi(cx, nt.deg);
        let o = null;
        const orn = cfg.ornament;
        if (orn === 'grace' && nt.d >= 2 && r.chance(0.25)) o = { grace: melMidi(cx, nt.deg + 1) - m };
        else if (orn === 'bend' && r.chance(0.3)) o = { bend: -r.pick([1, 2]) };
        else if (orn === 'slide' && prevMidi !== null && prevMidi !== m && Math.abs(prevMidi - m) <= 7 && r.chance(0.45)) o = { slide: prevMidi - m };
        else if (orn === 'trill' && nt.d >= 4 && r.chance(0.3)) o = { trill: melMidi(cx, nt.deg + 1) - m };
        const v = (mt.beats.includes(nt.s) ? 0.9 : 0.72) + r.range(-0.07, 0.07);
        add(nt.s, { role: 'lead', inst: sec.inst, m, d: nt.d, v, o });
        if (sec.harmony && nt.d >= 2) {
          add(nt.s, { role: 'lead', inst: sec.inst, m: melMidi(cx, nt.deg - 2), d: nt.d, v: v * 0.55, o: null });
        }
        prevMidi = m;
      }

      // bass
      const rootPc = (keyPc + cx.harm[deg]) % 12;
      let root = lowestWithPc(bassTonic - 5, rootPc);
      const third = root + ((cx.harm[(deg + 2) % 7] - cx.harm[deg] + 12) % 12);
      const fifth = root + ((cx.harm[(deg + 4) % 7] - cx.harm[deg] + 12) % 12);
      const nextRoot = lowestWithPc(bassTonic - 5, (keyPc + cx.harm[nextDeg]) % 12);
      const bp = bassPattern(cfg.bass.pat, mt, barIdx);
      bp.forEach(([s, iv], i) => {
        const nextS = i + 1 < bp.length ? bp[i + 1][0] : mt.bar;
        let m = root;
        if (iv === '5') m = fifth; else if (iv === '3') m = third; else if (iv === '8') m = root + 12;
        else if (iv === 'A') m = nextRoot + (nextRoot > root ? -1 : 1);
        const d = cfg.bass.pat === 'drone' ? mt.bar : Math.max(0.8, (nextS - s) * 0.88);
        const held = cfg.bass.pat === 'drone' || cfg.bass.pat === 'root1';
        add(s, { role: 'bass', inst: cfg.bass.inst, m, d, v: held ? 0.6 : (s === 0 ? 0.95 : 0.75), o: null });
      });

      // comping
      const voi = voicing(cx, deg, compLo);
      const cp = cfg.comp.pat;
      if (cp === 'arp' || cp === 'mbira') {
        const tones = voi.concat(voi.map((x) => x + 12));
        const order = cp === 'mbira' ? [0, 3, 1, 4, 2, 5, 1, 3] : [0, 1, 2, 3, 4, 3, 2, 1];
        const u = cp === 'mbira' ? 1 : (mt.beat === 3 || mt.beat === 6 ? 1 : 2);
        let k = 0;
        for (let s = 0; s < mt.bar; s += u, k++) {
          if (cp === 'mbira' && k % 3 === 2 && r.chance(0.4)) continue;
          add(s, { role: 'comp', inst: cfg.comp.inst, m: tones[order[k % order.length] % tones.length] + (cp === 'mbira' ? 12 : 0), d: u * 1.6, v: (k % 2 ? 0.45 : 0.65), o: null });
        }
      } else if (cp === 'tanpura') {
        const q = mt.bar / 4;
        [[0, fifth + 12 + 12], [q, root + 24], [2 * q, root + 24], [3 * q, root + 12]].forEach(([s, m]) => add(s, { role: 'comp', inst: 'tanpura', m, d: q * 2, v: 0.6, o: null }));
      } else if (cp !== 'none') {
        for (const [s, d, dir, v] of compPattern(cp, mt)) {
          const notes = dir === 'U' ? voi.slice().reverse() : voi;
          notes.forEach((m, i) => add(s, { role: 'comp', inst: cfg.comp.inst, m, d, v: v * (1 - i * 0.06), o: null, off: dir ? i * 0.011 : 0 }));
        }
      }

      // pad / drone / extras
      if (cfg.pad) for (const m of voicing(cx, deg, padLo)) add(0, { role: 'pad', inst: cfg.pad, m, d: mt.bar, v: 0.55, o: null });
      if (cfg.drone && b === 0) add(0, { role: 'drone', inst: cfg.drone, m: cfg.drone === 'didgeridoo' ? lowestWithPc(36, keyPc) : bassTonic + 12, d: mt.bar * 4, v: 0.6, o: null });
      if (cfg.extras === 'whale' && b === 1 && (si === 0 || si === 2)) add(mt.beats[1] || 0, { role: 'pad', inst: 'whale', m: cx.leadTonic + 7, d: mt.bar * 1.5, v: 0.5, o: null });
      if (cfg.extras === 'thunder' && b === 0 && (si === 0 || si === 2)) add(0, { role: 'drums', inst: 'boom', m: 0, d: 1, v: 0.9, o: null });

      // drums
      const fillBar = cfg.fill && (b === 3 || (cfg.boss && b === 1));
      const lastBeat = mt.beats[mt.beats.length - 1];
      for (const [inst, hits] of drumPats) {
        for (const [s, v] of hits) {
          if (fillBar && s >= lastBeat && (inst === cfg.hat || inst === 'hat' || inst === 'shaker')) continue;
          add(s, { role: 'drums', inst, m: 0, d: 1, v, o: null });
        }
      }
      if (fillBar) {
        const cnt = mt.bar - lastBeat;
        for (let s = lastBeat, i = 0; s < mt.bar; s++, i++) {
          if (cnt > 3 && i % 2 === 1 && !cfg.boss && r.chance(0.5)) continue;
          add(s, { role: 'drums', inst: cfg.fill, m: 0, d: 1, v: 0.35 + 0.5 * (i / cnt), o: null });
        }
      }
      if (cfg.boss && b === 0 && (si === 0 || si === 2)) add(0, { role: 'drums', inst: 'crash', m: 0, d: 1, v: 0.5, o: null });

      bars.push({ chord: deg, steps });
    }
  });

  const names = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  return {
    label, kind,
    style: cfg.name,
    key: names[keyPc],
    meter: mt, bpm: cfg.bpm, swing: cfg.swing || 0,
    stepsPerBeat: mt.beat,
    bars,
    mix: Object.assign({ lead: 0.85, comp: 0.6, bass: 0.8, pad: 0.5, drone: 0.4, drums: 0.75 }, cfg.mix),
    reverb: cfg.reverb,
    hat: cfg.hat || 'hat',
    boss: !!cfg.boss,
    instruments: { lead: cfg.lead, lead2, bass: cfg.bass.inst, comp: cfg.comp.inst, pad: cfg.pad, drone: cfg.drone, drums: Object.keys(cfg.drums || {}) },
  };
}

/**
 * Deterministically compose the song for a track (level 1..100 or a named theme).
 * Pure: no Web Audio needed (handy for previews and tests).
 */
export function composeTrack(track) {
  const asNum = typeof track === 'number' ? track : (/^\d+$/.test(String(track)) ? Number(track) : NaN);
  if (Number.isFinite(asNum)) {
    const level = clamp(Math.floor(asNum), 1, 100);
    const world = worldOfLevel(level);
    const r = new Rng(hashSeed('geoquiz-level-' + level));
    let cfg;
    if (level === 100) cfg = styleKraken(r);
    else {
      cfg = WORLD_STYLES[world - 1](r);
      if (level % 10 === 0) cfg = bossify(cfg, r);
    }
    return buildSong(cfg, r, 'Level ' + level + ' · ' + WORLD_NAMES[world - 1], 'level');
  }
  const name = SPECIAL_STYLES[track] ? track : 'menu';
  const r = new Rng(hashSeed('geoquiz-theme-' + name));
  return buildSong(SPECIAL_STYLES[name](r), r, name, 'theme');
}

/* ------------------------------------------------------------------ */
/* Instrument definitions                                              */
/* ------------------------------------------------------------------ */

// Karplus–Strong plucked strings: bright = excitation brightness, a = loop
// filter blend (higher → brighter sustain), T = decay time, len = buffer sec.
const KS = {
  guitar: { bright: 0.65, a: 0.5, T: 1.6, len: 1.8, vol: 0.5 },
  nylon: { bright: 0.42, a: 0.5, T: 1.4, len: 1.6, vol: 0.55 },
  banjo: { bright: 0.95, a: 0.62, T: 0.7, len: 0.9, vol: 0.6 },
  steel: { bright: 0.6, a: 0.55, T: 2.2, len: 2.2, vol: 0.5 },
  uke: { bright: 0.55, a: 0.5, T: 0.8, len: 1.0, vol: 0.5 },
  charango: { bright: 0.85, a: 0.55, T: 0.8, len: 1.0, vol: 0.45 },
  cavaquinho: { bright: 0.8, a: 0.55, T: 0.6, len: 0.8, vol: 0.4 },
  oud: { bright: 0.5, a: 0.5, T: 1.2, len: 1.4, vol: 0.55 },
  koto: { bright: 0.8, a: 0.58, T: 1.8, len: 2.0, vol: 0.5 },
  sitar: { bright: 0.95, a: 0.66, T: 2.0, len: 2.2, vol: 0.4, buzz: 2.6 },
  tanpura: { bright: 0.7, a: 0.6, T: 3.0, len: 3.0, vol: 0.32, buzz: 1.8 },
  harp: { bright: 0.45, a: 0.5, T: 1.8, len: 2.0, vol: 0.5 },
  kanun: { bright: 0.92, a: 0.6, T: 1.0, len: 1.2, vol: 0.42 },
  bouzouki: { bright: 0.9, a: 0.58, T: 1.1, len: 1.3, vol: 0.42 },
  dutar: { bright: 0.6, a: 0.52, T: 1.2, len: 1.4, vol: 0.5 },
  pipa: { bright: 0.85, a: 0.56, T: 1.0, len: 1.2, vol: 0.45 },
  kora: { bright: 0.55, a: 0.52, T: 1.6, len: 1.8, vol: 0.5 },
  santoor: { bright: 0.95, a: 0.62, T: 1.4, len: 1.6, vol: 0.38 },
  upright: { bright: 0.3, a: 0.5, T: 1.0, len: 1.2, vol: 1.25 },
};

// Percussion: f = [start, end] pitch (Hz), td = tone decay, t = osc type,
// n = noise layer {f, type, q, d, v}, f2 = second tone, v = level.
const DR = {
  kick: { f: [130, 46], td: 0.34, v: 0.95, n: { f: 2500, type: 'lowpass', d: 0.01, v: 0.25 } },
  stomp: { f: [90, 48], td: 0.18, v: 0.85, n: { f: 400, type: 'lowpass', d: 0.08, v: 0.5 } },
  heart: { f: [70, 42], td: 0.22, v: 0.75 },
  snare: { f: [200, 165], td: 0.1, t: 'triangle', v: 0.45, n: { f: 1800, type: 'highpass', d: 0.15, v: 0.5 } },
  brush: { n: { f: 4200, type: 'bandpass', q: 0.6, d: 0.13, v: 0.35, a: 0.012 }, v: 0.5 },
  hat: { n: { f: 7500, type: 'highpass', d: 0.035, v: 0.3 }, v: 0.6 },
  shaker: { n: { f: 6200, type: 'bandpass', q: 1.2, d: 0.05, v: 0.45, a: 0.008 }, v: 0.5 },
  tamb: { n: { f: 8000, type: 'highpass', d: 0.11, v: 0.32 }, f: [5200, 5200], td: 0.03, v: 0.45 },
  riq: { n: { f: 7000, type: 'highpass', d: 0.13, v: 0.3 }, v: 0.45 },
  chains: { n: { f: 5000, type: 'bandpass', q: 3, d: 0.09, v: 0.35 }, v: 0.5 },
  clap: { n: { f: 1400, type: 'bandpass', q: 1.1, d: 0.12, v: 0.6, clap: true }, v: 0.45 },
  rim: { f: [1750, 1700], td: 0.025, t: 'square', v: 0.16, n: { f: 2500, type: 'bandpass', q: 2, d: 0.02, v: 0.3 } },
  clave: { f: [2500, 2480], td: 0.06, v: 0.32 },
  woodblock: { f: [1100, 1050], td: 0.06, v: 0.35 },
  cowbell: { f: [800, 800], f2: 540, td: 0.18, t: 'square', v: 0.07, bp: 900 },
  agogo: { f: [920, 915], f2: 1370, td: 0.2, v: 0.22 },
  gankogui: { f: [1320, 1318], f2: 1980, td: 0.14, v: 0.22 },
  congaHi: { f: [340, 300], td: 0.17, v: 0.5, n: { f: 1500, type: 'bandpass', d: 0.015, v: 0.2 } },
  congaLo: { f: [230, 200], td: 0.22, v: 0.55, n: { f: 1000, type: 'bandpass', d: 0.015, v: 0.2 } },
  djembeBass: { f: [95, 75], td: 0.25, v: 0.7 },
  djembeSlap: { f: [420, 380], td: 0.05, v: 0.3, n: { f: 2600, type: 'bandpass', q: 1, d: 0.07, v: 0.45 } },
  doum: { f: [115, 82], td: 0.32, v: 0.8 },
  tek: { f: [720, 700], td: 0.03, v: 0.25, n: { f: 3500, type: 'bandpass', q: 1.2, d: 0.05, v: 0.45 } },
  ka: { n: { f: 3000, type: 'bandpass', q: 1.5, d: 0.03, v: 0.35 }, v: 0.45 },
  tablaNa: { f: [610, 600], f2: 1215, td: 0.28, v: 0.32, n: { f: 3000, type: 'bandpass', d: 0.01, v: 0.25 } },
  tablaTin: { f: [520, 515], f2: 1040, td: 0.16, v: 0.28 },
  tablaGe: { f: [85, 135], td: 0.45, v: 0.7 },
  taiko: { f: [95, 58], td: 0.6, v: 0.85, n: { f: 500, type: 'lowpass', d: 0.1, v: 0.4 } },
  tom: { f: [170, 115], td: 0.3, v: 0.6 },
  frame: { f: [150, 105], td: 0.26, v: 0.55, n: { f: 900, type: 'bandpass', d: 0.06, v: 0.3 } },
  surdo: { f: [78, 60], td: 0.5, v: 0.8 },
  tamborim: { f: [900, 860], td: 0.04, v: 0.25, n: { f: 4000, type: 'bandpass', d: 0.03, v: 0.25 } },
  log: { f: [680, 640], td: 0.09, t: 'triangle', v: 0.35 },
  ice: { f: [3100, 3000], f2: 4650, td: 0.05, v: 0.12, n: { f: 9000, type: 'highpass', d: 0.01, v: 0.1 } },
  timp: { f: [100, 96], td: 0.9, v: 0.7, n: { f: 600, type: 'lowpass', d: 0.05, v: 0.3 } },
  gong: { f: [180, 176], f2: 268, td: 2.2, v: 0.25 },
  crash: { n: { f: 5000, type: 'highpass', d: 1.2, v: 0.22 }, v: 0.5 },
  boom: { f: [70, 36], td: 1.4, v: 0.8, n: { f: 220, type: 'lowpass', d: 1.6, v: 0.6 } },
};

const BOWED = new Set(['fiddle', 'nyckel', 'erhu']);
const WIND = new Set(['flute', 'whistle', 'ney', 'panflute', 'shakuhachi', 'dizi', 'bansuri', 'suling']);
const MALLET = new Set(['marimba', 'balafon', 'kalimba', 'vibes', 'bell', 'glass', 'celesta', 'musicbox', 'glock', 'gamelan', 'bonang']);
const PADS = new Set(['pad', 'strings', 'choir']);

/* ------------------------------------------------------------------ */
/* The engine                                                          */
/* ------------------------------------------------------------------ */

const LOOKAHEAD = 0.2;   // seconds scheduled ahead of currentTime
const TICK_MS = 25;      // scheduler wake-up period (timing comes from the audio clock)
const MUSIC_HEADROOM = 0.6;
const SFX_HEADROOM = 0.85;

class Track {
  constructor(engine, key, song) {
    this.e = engine;
    this.key = key;
    this.song = song;
    this.step = 0;
    this.bar = 0;
    this.nextTime = 0;
    this.alive = true;
    this.scheduling = true;
    const ctx = engine.ctx;
    this.bus = ctx.createGain();
    this.bus.gain.value = 0;
    this.bus.connect(engine.musicBus);
    this.send = ctx.createGain();
    this.send.gain.value = song.reverb;
    this.bus.connect(this.send);
    this.send.connect(engine.reverbIn);
    this.nodes = [this.bus, this.send];
    const pans = { lead: -0.14, comp: 0.26, bass: 0, pad: -0.22, drone: 0.05, drums: 0.06 };
    this.roles = {};
    for (const role of Object.keys(pans)) {
      const g = ctx.createGain();
      g.gain.value = song.mix[role] != null ? song.mix[role] : 0.6;
      let out = g;
      if (ctx.createStereoPanner) {
        const p = ctx.createStereoPanner();
        p.pan.value = pans[role];
        g.connect(p);
        out = p;
        this.nodes.push(p);
      }
      out.connect(this.bus);
      this.nodes.push(g);
      this.roles[role] = g;
    }
  }

  start(fade) {
    const t = this.e.ctx.currentTime;
    this.nextTime = t + 0.06;
    const g = this.bus.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(0.0001, t);
    g.linearRampToValueAtTime(1, t + Math.max(0.02, fade));
  }

  stop(fade) {
    if (!this.alive) return;
    const ctx = this.e.ctx;
    const t = ctx.currentTime;
    const g = this.bus.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0, t + Math.max(0.02, fade));
    // keep composing through the fade so the cross-fade is musical, then
    // stop scheduling and tear down after the release/reverb tails.
    setTimeout(() => { this.scheduling = false; }, Math.max(20, fade * 1000));
    setTimeout(() => this.dispose(), Math.max(20, fade * 1000) + 2500);
    this.alive = false;
  }

  dispose() {
    this.scheduling = false;
    for (const n of this.nodes) { try { n.disconnect(); } catch (_) { /* ignore */ } }
    this.nodes = [];
    this.e._tracks.delete(this);
  }

  stepDur() {
    const s = this.song;
    const nudge = 1 + 0.07 * this.e._intensity;
    return 60 / (s.bpm * nudge) / s.stepsPerBeat;
  }

  pump(now) {
    if (!this.scheduling) return;
    const s = this.song;
    if (this.nextTime < now - 0.3) this.nextTime = now + 0.05; // recovered from a stall: skip, don't burst
    while (this.nextTime < now + LOOKAHEAD) {
      const sd = this.stepDur();
      const bar = s.bars[this.bar];
      let t = this.nextTime;
      if (s.swing && this.step % 2 === 1 && s.stepsPerBeat % 2 === 0) t += s.swing * sd;
      for (const ev of bar.steps[this.step]) {
        const dest = this.roles[ev.role];
        if (dest) this.e._note(ev.inst, t + (ev.off || 0), ev.m, ev.d * sd, ev.v, dest, ev.o);
      }
      this.e._intensityLayer(this, t, sd);
      this.nextTime += sd;
      this.step++;
      if (this.step >= s.meter.bar) {
        this.step = 0;
        this.bar = (this.bar + 1) % s.bars.length;
      }
    }
  }
}

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.supported = typeof window !== 'undefined' && !!(window.AudioContext || window.webkitAudioContext);
    this._musicVol = 0.7;
    this._sfxVol = 0.8;
    this._muted = false;
    this._intensity = 0;
    this._current = null;       // Track
    this._currentKey = null;    // requested key (even if pending)
    this._pending = null;
    this._tracks = new Set();
    this._live = 0;             // started source nodes not yet ended
    this._timer = null;
    this._ksCache = new Map();
    this._autoSuspended = false;
    this._songCache = new Map();
    if (typeof document !== 'undefined' && this.supported) {
      this._onVis = () => this._visibility();
      document.addEventListener('visibilitychange', this._onVis);
      const kick = () => this.unlock();
      for (const ev of ['pointerdown', 'keydown', 'touchend']) {
        window.addEventListener(ev, kick, { once: true, capture: true, passive: true });
      }
    }
  }

  /* ---------------- public API ---------------- */

  unlock() {
    if (!this.supported) return;
    try {
      if (!this.ctx) this._init();
      if (this.ctx.state === 'suspended' && !(typeof document !== 'undefined' && document.hidden)) {
        const p = this.ctx.resume();
        if (p && p.catch) p.catch(() => {});
      }
      if (this._pending) {
        const { track, opts } = this._pending;
        this._pending = null;
        this._currentKey = null;
        this.playMusic(track, opts);
      }
    } catch (_) {
      this.supported = false;
      this.ctx = null;
    }
  }

  setMusicVolume(v) {
    this._musicVol = clamp(Number(v) || 0, 0, 1);
    if (this.ctx) this._ramp(this.musicBus.gain, this._musicVol * MUSIC_HEADROOM, 0.08);
  }

  setSfxVolume(v) {
    this._sfxVol = clamp(Number(v) || 0, 0, 1);
    if (this.ctx) this._ramp(this.sfxBus.gain, this._sfxVol * SFX_HEADROOM, 0.05);
  }

  setMuted(b) {
    this._muted = !!b;
    if (this.ctx) this._ramp(this.master.gain, this._muted ? 0 : 1, 0.06);
  }

  get muted() { return this._muted; }
  get currentTrack() { return this._currentKey; }
  get analyser() { return this._analyser || null; }
  get context() { return this.ctx; }

  playMusic(track, opts = {}) {
    if (track === null || track === undefined) { this.stopMusic(); return; }
    const key = typeof track === 'number' ? clamp(Math.floor(track), 1, 100) : String(track);
    const id = String(key);
    if (this._currentKey !== null && String(this._currentKey) === id && (this._current || this._pending)) return;
    this._currentKey = key;
    if (!this.supported) return;
    if (!this.ctx) { this._pending = { track: key, opts }; return; }
    try {
      const fade = opts.fade != null ? Math.max(0, Number(opts.fade)) : 1.2;
      const song = this._song(key);
      if (this._current) this._current.stop(fade);
      const tr = new Track(this, key, song);
      this._tracks.add(tr);
      this._current = tr;
      tr.start(fade);
      if (opts.intensity != null) this.setIntensity(opts.intensity);
      this._ensureTimer();
      tr.pump(this.ctx.currentTime);
    } catch (err) {
      if (typeof console !== 'undefined') console.warn('[audio] playMusic failed', err);
    }
  }

  stopMusic(fadeSec = 0.8) {
    this._pending = null;
    this._currentKey = null;
    if (!this.ctx || !this._current) return;
    this._current.stop(Math.max(0, Number(fadeSec) || 0));
    this._current = null;
  }

  setIntensity(x) {
    this._intensity = clamp(Number(x) || 0, 0, 1);
  }

  /** Describe the composition of a track (style, key, tempo, instruments). */
  describe(track) {
    const s = this._song(typeof track === 'number' ? clamp(Math.floor(track), 1, 100) : String(track));
    return { label: s.label, style: s.style, key: s.key, bpm: s.bpm, meter: s.meter.label, bars: s.bars.length, instruments: s.instruments };
  }

  /** Debug counters, used by tests to check nothing leaks. */
  stats() {
    return {
      state: this.ctx ? this.ctx.state : 'none',
      tracks: this._tracks.size,
      liveVoices: this._live,
      cachedStrings: this._ksCache.size,
      timer: !!this._timer,
    };
  }

  sfx(name) {
    if (!this.ctx || this._muted) return;
    const fn = SFX[name];
    if (!fn) return;
    try {
      if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume().catch(() => {});
      fn(this, this.ctx.currentTime + 0.005);
    } catch (err) {
      if (typeof console !== 'undefined') console.warn('[audio] sfx failed', name, err);
    }
  }

  /* ---------------- graph setup ---------------- */

  _init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = new AC({ latencyHint: 'interactive' });
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = this._muted ? 0 : 1;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 14;
    comp.ratio.value = 3;
    comp.attack.value = 0.012;
    comp.release.value = 0.28;
    // gentle top-end taming so nothing is harsh on cheap speakers
    const tame = ctx.createBiquadFilter();
    tame.type = 'highshelf';
    tame.frequency.value = 9000;
    tame.gain.value = -3;
    this.master.connect(tame);
    tame.connect(comp);
    comp.connect(ctx.destination);
    this.compressor = comp;
    this._analyser = ctx.createAnalyser();
    this._analyser.fftSize = 2048;
    comp.connect(this._analyser);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = this._musicVol * MUSIC_HEADROOM;
    this.musicBus.connect(this.master);
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = this._sfxVol * SFX_HEADROOM;
    this.sfxBus.connect(this.master);

    this.reverbIn = ctx.createGain();
    this.reverbIn.gain.value = 1;
    const conv = ctx.createConvolver();
    conv.buffer = this._impulse(2.8);
    const revLp = ctx.createBiquadFilter();
    revLp.type = 'lowpass';
    revLp.frequency.value = 5200;
    const revOut = ctx.createGain();
    revOut.gain.value = 0.55;
    this.reverbIn.connect(conv);
    conv.connect(revLp);
    revLp.connect(revOut);
    revOut.connect(this.master);
    this.sfxSend = ctx.createGain();
    this.sfxSend.gain.value = 0.18;
    this.sfxBus.connect(this.sfxSend);
    this.sfxSend.connect(this.reverbIn);

    // 2 s of white noise shared by all noise voices
    const len = Math.floor(ctx.sampleRate * 2);
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    const r = new Rng(12345);
    for (let i = 0; i < len; i++) d[i] = r.next() * 2 - 1;
  }

  _impulse(sec) {
    const ctx = this.ctx;
    const sr = ctx.sampleRate;
    const len = Math.floor(sr * sec);
    const buf = ctx.createBuffer(2, len, sr);
    const r = new Rng(777);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      const pre = Math.floor(sr * 0.018);
      for (let i = 0; i < len; i++) {
        if (i < pre) { d[i] = 0; continue; }
        const x = (i - pre) / sr;
        const env = Math.pow(1 - (i - pre) / (len - pre), 1.6) * Math.exp(-x * 2.2);
        const nz = r.next() * 2 - 1;
        // high frequencies die faster than lows: progressive smoothing
        const k = 0.85 - 0.6 * Math.min(1, x / sec);
        lp += k * (nz - lp);
        d[i] = lp * env;
      }
    }
    return buf;
  }

  _visibility() {
    if (!this.ctx) return;
    if (document.hidden) {
      if (this.ctx.state === 'running') {
        this._autoSuspended = true;
        this.ctx.suspend().catch(() => {});
      }
    } else if (this._autoSuspended) {
      this._autoSuspended = false;
      this.ctx.resume().catch(() => {});
    }
  }

  _ramp(param, v, tc) {
    const t = this.ctx.currentTime;
    param.cancelScheduledValues(t);
    param.setValueAtTime(param.value, t);
    param.setTargetAtTime(v, t, tc);
  }

  _song(key) {
    const id = String(key);
    let s = this._songCache.get(id);
    if (!s) {
      s = composeTrack(key);
      this._songCache.set(id, s);
      if (this._songCache.size > 24) this._songCache.delete(this._songCache.keys().next().value);
    }
    return s;
  }

  _ensureTimer() {
    if (this._timer) return;
    this._timer = setInterval(() => this._tick(), TICK_MS);
  }

  _tick() {
    if (!this.ctx) return;
    if (this._tracks.size === 0) { clearInterval(this._timer); this._timer = null; return; }
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    for (const tr of this._tracks) {
      try { tr.pump(now); } catch (err) { tr.scheduling = false; console.warn('[audio] scheduler', err); }
    }
  }

  _intensityLayer(tr, t, sd) {
    const I = this._intensity;
    if (I < 0.25 || !tr.scheduling) return;
    const s = tr.song;
    const half = Math.max(1, Math.round(s.stepsPerBeat / 2));
    const hat = s.hat || 'hat';
    if (I > 0.6) this._drum(hat, t, (tr.step % half === 0 ? 0.5 : 0.3) * I, tr.roles.drums);
    else if (tr.step % half === 0) this._drum(hat, t, 0.45 * I + 0.1, tr.roles.drums);
    if (I > 0.8 && s.meter.beats.includes(tr.step)) this._drum('heart', t, 0.5, tr.roles.drums);
  }

  /* ---------------- voice helpers ---------------- */

  _track(src) {
    this._live++;
    src.onended = () => {
      this._live--;
      try { src.disconnect(); } catch (_) { /* ignore */ }
    };
    return src;
  }

  _osc(type, freq, t, stop) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.start(t);
    o.stop(stop);
    return this._track(o);
  }

  _noise(t, stop) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = true;
    s.loopStart = 0;
    s.loopEnd = this.noiseBuf.duration;
    s.start(t, Math.random() * 1.5);
    s.stop(stop);
    return this._track(s);
  }

  _gain(v = 0) { const g = this.ctx.createGain(); g.gain.value = v; return g; }

  _filter(type, f, q = 0.7) {
    const b = this.ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  }

  /** Linear attack, exponential-ish decay to sustain, release after dur. Returns stop time. */
  _env(param, t, a, d, s, r, peak, dur) {
    param.setValueAtTime(0, t);
    param.linearRampToValueAtTime(peak, t + a);
    if (s < 1) param.setTargetAtTime(peak * s, t + a, Math.max(0.005, d / 3));
    const rel = Math.max(t + a + 0.005, t + dur);
    param.setTargetAtTime(0, rel, Math.max(0.005, r / 5));
    return rel + r * 1.1 + 0.02;
  }

  /** Percussive decay (struck/plucked). Returns stop time. */
  _decay(param, t, peak, dec, a = 0.003) {
    param.setValueAtTime(0, t);
    param.linearRampToValueAtTime(peak, t + a);
    param.setTargetAtTime(0, t + a, Math.max(0.004, dec / 5));
    return t + a + dec * 1.1 + 0.02;
  }

  _pitch(param, base, t, dur, o) {
    if (!o) { param.setValueAtTime(base, t); return; }
    const ratio = (s) => base * Math.pow(2, s / 12);
    if (o.slide) {
      param.setValueAtTime(ratio(o.slide), t);
      param.exponentialRampToValueAtTime(base, t + Math.min(0.09, dur * 0.4));
    } else if (o.bend) {
      param.setValueAtTime(ratio(o.bend), t);
      param.exponentialRampToValueAtTime(base, t + Math.min(0.12, dur * 0.5));
    } else if (o.grace) {
      param.setValueAtTime(ratio(o.grace), t);
      param.setValueAtTime(base, t + 0.055);
    } else if (o.trill) {
      param.setValueAtTime(base, t);
      const end = t + dur * 0.6;
      let k = 0;
      for (let x = t + 0.07; x < end; x += 0.065, k++) param.setValueAtTime(k % 2 === 0 ? ratio(o.trill) : base, x);
      param.setValueAtTime(base, end);
    } else param.setValueAtTime(base, t);
  }

  _vibrato(t, stop, rate, depth, targets, delay = 0.15) {
    const l = this._osc('sine', rate, t, stop);
    const g = this._gain(0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(depth, t + delay + 0.2);
    l.connect(g);
    for (const p of targets) g.connect(p);
  }

  /* ---------------- instruments ---------------- */

  _note(inst, t, m, dur, vel, out, o) {
    if (DR[inst]) return this._drum(inst, t, vel, out);
    if (KS[inst]) return this._pluck(inst, t, m, dur, vel, out, o);
    if (BOWED.has(inst)) return this._bowed(inst, t, m, dur, vel, out, o);
    if (WIND.has(inst)) return this._wind(inst, t, m, dur, vel, out, o);
    if (MALLET.has(inst)) return this._mallet(inst, t, m, dur, vel, out);
    if (PADS.has(inst)) return this._pad(inst, t, m, dur, vel, out);
    switch (inst) {
      case 'accordion': case 'squeeze': return this._reed(inst, t, m, dur, vel, out, o);
      case 'clarinet': return this._clarinet(t, m, dur, vel, out, o);
      case 'harmonica': return this._harmonica(t, m, dur, vel, out, o);
      case 'brass': case 'trumpet': return this._brass(inst, t, m, dur, vel, out, o);
      case 'synthlead': return this._synthlead(t, m, dur, vel, out, o);
      case 'ep': return this._ep(t, m, dur, vel, out);
      case 'drone': return this._drone(t, m, dur, vel, out);
      case 'didgeridoo': return this._didge(t, m, dur, vel, out);
      case 'bass': return this._bass(t, m, dur, vel, out);
      case 'synthbass': return this._synthbass(t, m, dur, vel, out);
      case 'tuba': return this._tuba(t, m, dur, vel, out);
      case 'whale': return this._whale(t, m, dur, vel, out);
      default: return this._wind('flute', t, m, dur, vel, out, o);
    }
  }

  _ksBuffer(inst, base) {
    const key = inst + ':' + base;
    let e = this._ksCache.get(key);
    if (e) {
      // refresh LRU position
      this._ksCache.delete(key);
      this._ksCache.set(key, e);
      return e;
    }
    const P = KS[inst];
    const sr = 24000;
    const f = mtof(base);
    const N = Math.max(2, Math.round(sr / f));
    const len = Math.floor(sr * P.len);
    const buf = this.ctx.createBuffer(1, len, sr);
    const y = buf.getChannelData(0);
    const r = new Rng(hashSeed(key));
    let prev = 0, mean = 0;
    for (let i = 0; i < N; i++) {
      const nz = r.next() * 2 - 1;
      prev += P.bright * (nz - prev);
      y[i] = prev;
      mean += prev;
    }
    mean /= N;
    for (let i = 0; i < N; i++) y[i] -= mean;
    const damp = Math.pow(0.001, N / (P.T * sr));
    const a = P.a;
    for (let i = N; i < len; i++) {
      const y1 = y[i - N], y2 = i - N - 1 >= 0 ? y[i - N - 1] : 0;
      y[i] = damp * (a * y1 + (1 - a) * y2);
    }
    let peak = 0;
    if (P.buzz) for (let i = 0; i < len; i++) y[i] = Math.tanh(y[i] * P.buzz);
    for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(y[i]));
    const norm = peak > 0 ? 0.9 / peak : 1;
    for (let i = 0; i < len; i++) y[i] *= norm;
    // tiny fade at the end so stopping never clicks
    const fl = Math.min(len, 400);
    for (let i = 0; i < fl; i++) y[len - 1 - i] *= i / fl;
    e = { buf, fActual: sr / N };
    this._ksCache.set(key, e);
    if (this._ksCache.size > 120) this._ksCache.delete(this._ksCache.keys().next().value);
    return e;
  }

  _pluck(inst, t, m, dur, vel, out, o) {
    const P = KS[inst];
    const base = Math.round(m / 3) * 3;
    const { buf, fActual } = this._ksBuffer(inst, base);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    this._pitch(src.playbackRate, mtof(m) / fActual, t, dur, o);
    const g = this._gain(0);
    const ring = Math.min(buf.duration * 0.98 / (mtof(m) / fActual), Math.max(dur * 1.8, 0.25));
    g.gain.setValueAtTime(vel * P.vol, t);
    g.gain.setTargetAtTime(0, t + ring, 0.04);
    src.connect(g);
    g.connect(out);
    src.start(t);
    src.stop(t + ring + 0.25);
    this._track(src);
  }

  _bowed(inst, t, m, dur, vel, out, o) {
    const f = mtof(m);
    const stop = t + dur + 0.25;
    const o1 = this._osc('sawtooth', f, t, stop);
    const o2 = this._osc('sawtooth', f, t, stop);
    o2.detune.value = inst === 'nyckel' ? 12 : 6;
    this._pitch(o1.frequency, f, t, dur, o);
    this._pitch(o2.frequency, f, t, dur, o);
    const lp = this._filter('lowpass', inst === 'erhu' ? 1900 : inst === 'nyckel' ? 3400 : 2700, 1.2);
    const body = this._filter('peaking', 900, 1.2);
    body.gain.value = 4;
    const g = this._gain(0);
    this._env(g.gain, t, 0.05, 0.25, 0.8, 0.14, vel * 0.11, dur);
    o1.connect(lp); o2.connect(lp); lp.connect(body); body.connect(g); g.connect(out);
    if (dur > 0.3) this._vibrato(t, stop, inst === 'erhu' ? 6.2 : 5.5, f * (inst === 'erhu' ? 0.011 : 0.007), [o1.frequency, o2.frequency]);
  }

  _wind(inst, t, m, dur, vel, out, o) {
    const f = mtof(m);
    const stop = t + dur + 0.2;
    const breathy = inst === 'ney' || inst === 'panflute' || inst === 'shakuhachi' || inst === 'bansuri' || inst === 'suling';
    const o1 = this._osc(inst === 'whistle' || inst === 'dizi' ? 'sine' : 'triangle', f, t, stop);
    this._pitch(o1.frequency, f, t, dur, o);
    const g = this._gain(0);
    this._env(g.gain, t, breathy ? 0.07 : 0.04, 0.2, 0.85, 0.12, vel * 0.2, dur);
    o1.connect(g);
    g.connect(out);
    // breath
    const n = this._noise(t, stop);
    const bp = this._filter('bandpass', f * (inst === 'dizi' ? 3 : 2), breathy ? 2 : 5);
    const ng = this._gain(0);
    const nb = breathy ? 0.16 : 0.06;
    ng.gain.setValueAtTime(0, t);
    ng.gain.linearRampToValueAtTime(vel * nb * 1.6, t + 0.03);
    ng.gain.setTargetAtTime(vel * nb * 0.5, t + 0.05, 0.08);
    ng.gain.setTargetAtTime(0, t + dur, 0.03);
    n.connect(bp); bp.connect(ng); ng.connect(out);
    if (dur > 0.35) this._vibrato(t, stop, inst === 'ney' || inst === 'shakuhachi' ? 4.8 : 5.2, f * 0.006, [o1.frequency], 0.2);
  }

  _reed(inst, t, m, dur, vel, out, o) {
    // accordion: musette-tuned reeds (one slightly sharp) → that wobbly café shimmer
    const f = mtof(m);
    const stop = t + dur + 0.15;
    const o1 = this._osc('sawtooth', f, t, stop);
    const o2 = this._osc('sawtooth', f, t, stop);
    o2.detune.value = inst === 'squeeze' ? 9 : 14;
    const o3 = this._osc('square', f / 2, t, stop);
    for (const x of [o1, o2]) this._pitch(x.frequency, f, t, dur, o);
    this._pitch(o3.frequency, f / 2, t, dur, o);
    const lp = this._filter('lowpass', inst === 'squeeze' ? 1500 : 2300, 0.8);
    const g = this._gain(0);
    const g3 = this._gain(0.35);
    this._env(g.gain, t, 0.03, 0.15, 0.85, 0.09, vel * (inst === 'squeeze' ? 0.06 : 0.085), dur);
    o1.connect(lp); o2.connect(lp); o3.connect(g3); g3.connect(lp); lp.connect(g); g.connect(out);
  }

  _clarinet(t, m, dur, vel, out, o) {
    const f = mtof(m);
    const stop = t + dur + 0.15;
    const o1 = this._osc('square', f, t, stop);
    this._pitch(o1.frequency, f, t, dur, o);
    const lp = this._filter('lowpass', 1700, 1.4);
    const g = this._gain(0);
    this._env(g.gain, t, 0.035, 0.2, 0.82, 0.1, vel * 0.09, dur);
    o1.connect(lp); lp.connect(g); g.connect(out);
    if (dur > 0.3) this._vibrato(t, stop, 5.6, f * 0.008, [o1.frequency], 0.18);
  }

  _harmonica(t, m, dur, vel, out, o) {
    const f = mtof(m);
    const stop = t + dur + 0.12;
    const o1 = this._osc('square', f, t, stop);
    const o2 = this._osc('sawtooth', f * 1.002, t, stop);
    for (const x of [o1, o2]) this._pitch(x.frequency, x === o1 ? f : f * 1.002, t, dur, o || { bend: -1 });
    const bp = this._filter('bandpass', 1300, 0.9);
    const lp = this._filter('lowpass', 2600, 0.7);
    const g = this._gain(0);
    this._env(g.gain, t, 0.03, 0.2, 0.75, 0.08, vel * 0.26, dur);
    o1.connect(bp); o2.connect(lp); bp.connect(g); lp.connect(g); g.connect(out);
    // reed "wah" tremolo on held notes
    if (dur > 0.35) this._vibrato(t, stop, 6, 0.04 * vel, [g.gain], 0.25);
  }

  _brass(inst, t, m, dur, vel, out, o) {
    const f = mtof(m);
    const stop = t + dur + 0.18;
    const o1 = this._osc('sawtooth', f, t, stop);
    const o2 = this._osc('sawtooth', f, t, stop);
    o2.detune.value = -7;
    for (const x of [o1, o2]) this._pitch(x.frequency, f, t, dur, o || { bend: -0.4 });
    const lp = this._filter('lowpass', 500, 1.5);
    const bright = inst === 'trumpet' ? 6 : 4;
    lp.frequency.setValueAtTime(400, t);
    lp.frequency.linearRampToValueAtTime(Math.min(6000, f * bright * (0.6 + vel)), t + 0.06);
    lp.frequency.setTargetAtTime(Math.min(4000, f * bright * 0.6), t + 0.08, 0.15);
    const g = this._gain(0);
    this._env(g.gain, t, 0.035, 0.2, 0.78, 0.12, vel * 0.085, dur);
    o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(out);
    if (dur > 0.4) this._vibrato(t, stop, 5.2, f * 0.005, [o1.frequency, o2.frequency], 0.25);
  }

  _synthlead(t, m, dur, vel, out, o) {
    const f = mtof(m);
    const stop = t + dur + 0.15;
    const o1 = this._osc('square', f, t, stop);
    const o2 = this._osc('sawtooth', f, t, stop);
    o2.detune.value = 9;
    for (const x of [o1, o2]) this._pitch(x.frequency, f, t, dur, o);
    const lp = this._filter('lowpass', 2400, 3);
    lp.frequency.setValueAtTime(3800, t);
    lp.frequency.setTargetAtTime(1600, t, 0.12);
    const g = this._gain(0);
    this._env(g.gain, t, 0.01, 0.15, 0.7, 0.1, vel * 0.07, dur);
    o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(out);
    if (dur > 0.3) this._vibrato(t, stop, 6, f * 0.006, [o1.frequency, o2.frequency], 0.2);
  }

  _ep(t, m, dur, vel, out) {
    const f = mtof(m);
    const len = Math.max(0.4, Math.min(2.2, dur + 0.5));
    const stop = t + len + 0.1;
    const o1 = this._osc('sine', f, t, stop);
    const o2 = this._osc('sine', f * 2, t, stop);
    const o3 = this._osc('sine', f * 7.1, t, t + 0.2);
    const g1 = this._gain(0), g2 = this._gain(0), g3 = this._gain(0);
    this._decay(g1.gain, t, vel * 0.2, len);
    this._decay(g2.gain, t, vel * 0.06, len * 0.4);
    this._decay(g3.gain, t, vel * 0.03, 0.12, 0.001);
    o1.connect(g1); o2.connect(g2); o3.connect(g3);
    g1.connect(out); g2.connect(out); g3.connect(out);
    // tremolo-ish release when dur is short (dampers)
    g1.gain.setTargetAtTime(0, t + Math.max(0.15, dur), 0.08);
  }

  _mallet(inst, t, m, dur, vel, out) {
    const f = mtof(m);
    // [ratio, amp, decay(sec)]
    const P = {
      marimba: [[1, 1, 0.5], [3.98, 0.25, 0.08], [9.9, 0.06, 0.03]],
      balafon: [[1, 1, 0.42], [1.012, 0.35, 0.3], [3.95, 0.25, 0.07]],
      kalimba: [[1, 1, 0.75], [5.43, 0.2, 0.06]],
      vibes: [[1, 1, 1.4], [3.99, 0.12, 0.25]],
      bell: [[1, 1, 2.2], [2.76, 0.32, 0.9], [5.4, 0.12, 0.4]],
      glass: [[1, 1, 1.8], [2.32, 0.25, 1.0], [4.25, 0.1, 0.5]],
      celesta: [[1, 1, 0.9], [2, 0.3, 0.4], [4.02, 0.08, 0.2]],
      musicbox: [[1, 1, 1.3], [3.01, 0.2, 0.35], [5.97, 0.08, 0.15]],
      glock: [[1, 1, 1.0], [2.71, 0.25, 0.4], [5.1, 0.1, 0.2]],
      gamelan: [[1, 1, 2.4], [1.006, 0.8, 2.4], [2.01, 0.25, 0.9]],
      bonang: [[1, 1, 0.9], [1.007, 0.6, 0.9], [2.9, 0.15, 0.25]],
    }[inst];
    const lvl = { marimba: 0.24, balafon: 0.2, kalimba: 0.22, vibes: 0.16, bell: 0.12, glass: 0.13, celesta: 0.16, musicbox: 0.14, glock: 0.1, gamelan: 0.12, bonang: 0.12 }[inst];
    for (const [ratio, amp, dec] of P) {
      if (f * ratio > 16000) continue;
      const stop = t + dec * 1.1 + 0.03;
      const o1 = this._osc('sine', f * ratio, t, stop);
      const g = this._gain(0);
      this._decay(g.gain, t, vel * lvl * amp, dec, 0.002);
      o1.connect(g);
      g.connect(out);
    }
  }

  _pad(inst, t, m, dur, vel, out) {
    const f = mtof(m);
    const a = inst === 'strings' ? 0.35 : 0.7;
    const rel = inst === 'strings' ? 0.7 : 1.1;
    const stop = t + dur + rel * 1.2 + 0.05;
    const g = this._gain(0);
    this._env(g.gain, t, a, 0.5, 0.85, rel, vel * (inst === 'choir' ? 0.07 : 0.05), dur);
    const det = inst === 'strings' ? [-9, 0, 9] : [-6, 6];
    let dest;
    if (inst === 'choir') {
      const f1 = this._filter('bandpass', 380, 4), f2 = this._filter('bandpass', 920, 5);
      const sum = this._gain(1);
      f1.connect(sum); f2.connect(sum);
      dest = [f1, f2];
      const lp = this._filter('lowpass', 2000, 0.5);
      sum.connect(lp); lp.connect(g);
    } else {
      const lp = this._filter('lowpass', inst === 'strings' ? 1500 : 850, 0.6);
      dest = [lp];
      lp.connect(g);
    }
    for (const d of det) {
      const o1 = this._osc('sawtooth', f, t, stop);
      o1.detune.value = d;
      for (const x of dest) o1.connect(x);
    }
    g.connect(out);
  }

  _drone(t, m, dur, vel, out) {
    const f = mtof(m);
    const stop = t + dur + 1.4;
    const o1 = this._osc('sawtooth', f, t, stop);
    const o2 = this._osc('sawtooth', f * 1.5, t, stop);
    o2.detune.value = 3;
    const lp = this._filter('lowpass', 520, 0.6);
    const g = this._gain(0);
    this._env(g.gain, t, 1.0, 0.5, 0.9, 1.2, vel * 0.06, dur);
    o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(out);
    // slow breathing filter
    const l = this._osc('sine', 0.11, t, stop);
    const lg = this._gain(160);
    l.connect(lg); lg.connect(lp.frequency);
  }

  _didge(t, m, dur, vel, out) {
    const f = mtof(m);
    const stop = t + dur + 1.0;
    const o1 = this._osc('sawtooth', f, t, stop);
    const sub = this._osc('sine', f, t, stop);
    const bp = this._filter('bandpass', 600, 3.5);
    const lp = this._filter('lowpass', 1400, 0.7);
    const wob = this._osc('sine', 2.4, t, stop);
    const wg = this._gain(260);
    wob.connect(wg); wg.connect(bp.frequency);
    const g = this._gain(0);
    const sg = this._gain(0.5);
    this._env(g.gain, t, 0.5, 0.5, 0.9, 0.8, vel * 0.12, dur);
    o1.connect(bp); bp.connect(lp); lp.connect(g); sub.connect(sg); sg.connect(g); g.connect(out);
    // rhythmic breathing pulses
    const am = this._osc('sine', 1.2, t, stop);
    const ag = this._gain(vel * 0.03);
    am.connect(ag); ag.connect(g.gain);
  }

  _bass(t, m, dur, vel, out) {
    const f = mtof(m);
    const stop = t + dur + 0.15;
    const o1 = this._osc('triangle', f, t, stop);
    const o2 = this._osc('sine', f, t, stop);
    const lp = this._filter('lowpass', 900, 0.8);
    const g = this._gain(0);
    this._env(g.gain, t, 0.008, 0.3, 0.42, 0.08, vel * 0.17, dur);
    o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(out);
  }

  _synthbass(t, m, dur, vel, out) {
    const f = mtof(m);
    const stop = t + dur + 0.1;
    const o1 = this._osc('sawtooth', f, t, stop);
    const o2 = this._osc('sine', f, t, stop);
    const lp = this._filter('lowpass', 300, 5);
    lp.frequency.setValueAtTime(1400, t);
    lp.frequency.setTargetAtTime(260, t, 0.06);
    const g = this._gain(0);
    this._env(g.gain, t, 0.005, 0.2, 0.7, 0.06, vel * 0.15, dur);
    o1.connect(lp); o2.connect(g); lp.connect(g); g.connect(out);
  }

  _tuba(t, m, dur, vel, out) {
    const f = mtof(m);
    const stop = t + dur + 0.15;
    const o1 = this._osc('sawtooth', f, t, stop);
    const o2 = this._osc('sine', f, t, stop);
    const lp = this._filter('lowpass', 480, 1.2);
    lp.frequency.setValueAtTime(250, t);
    lp.frequency.linearRampToValueAtTime(600, t + 0.05);
    lp.frequency.setTargetAtTime(420, t + 0.06, 0.1);
    const g = this._gain(0);
    this._env(g.gain, t, 0.03, 0.2, 0.8, 0.09, vel * 0.16, dur);
    o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(out);
  }

  _whale(t, m, dur, vel, out) {
    const f = mtof(m);
    const stop = t + dur + 0.6;
    const o1 = this._osc('sine', f, t, stop);
    o1.frequency.setValueAtTime(f * 0.7, t);
    o1.frequency.exponentialRampToValueAtTime(f * 1.12, t + dur * 0.45);
    o1.frequency.exponentialRampToValueAtTime(f * 0.8, t + dur);
    const g = this._gain(0);
    this._env(g.gain, t, dur * 0.3, 0.5, 0.9, 0.5, vel * 0.06, dur);
    o1.connect(g); g.connect(out);
    this._vibrato(t, stop, 3.2, f * 0.012, [o1.frequency], 0.4);
  }

  _drum(name, t, vel, out) {
    const d = DR[name];
    if (!d || !out) return;
    const peak = d.v * vel;
    if (d.f) {
      const len = d.td;
      const stop = t + len * 1.1 + 0.03;
      const o1 = this._osc(d.t || 'sine', d.f[0], t, stop);
      if (d.f[1] !== d.f[0]) o1.frequency.exponentialRampToValueAtTime(d.f[1], t + Math.min(len, 0.12));
      const g = this._gain(0);
      this._decay(g.gain, t, peak, len, 0.002);
      if (d.bp) {
        const bp = this._filter('bandpass', d.bp, 2);
        o1.connect(bp); bp.connect(g);
      } else o1.connect(g);
      if (d.f2) {
        const o2 = this._osc(d.t || 'sine', d.f2, t, stop);
        const g2 = this._gain(0);
        this._decay(g2.gain, t, peak * 0.5, len * 0.7, 0.002);
        o2.connect(d.bp ? g : g2);
        g2.connect(out);
      }
      g.connect(out);
    }
    if (d.n) {
      const n = d.n;
      const stop = t + n.d * 1.2 + (n.clap ? 0.05 : 0) + 0.03;
      const src = this._noise(t, stop);
      const fl = this._filter(n.type, n.f, n.q || 0.8);
      const g = this._gain(0);
      const p = n.v * vel * (d.f ? 1 : d.v * 2);
      if (n.clap) {
        g.gain.setValueAtTime(0, t);
        for (let k = 0; k < 3; k++) {
          g.gain.setValueAtTime(p, t + k * 0.011);
          g.gain.setTargetAtTime(0, t + k * 0.011 + 0.001, 0.004);
        }
        g.gain.setValueAtTime(p * 0.8, t + 0.035);
        g.gain.setTargetAtTime(0, t + 0.036, n.d / 5);
      } else this._decay(g.gain, t, p, n.d, n.a || 0.001);
      src.connect(fl); fl.connect(g); g.connect(out);
    }
  }

  /* ---------------- sfx building blocks ---------------- */

  _tone(type, f, t, dur, vol, o = {}) {
    const stop = t + dur + 0.05;
    const osc = this._osc(type, f, t, stop);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || dur));
    const g = this._gain(0);
    if (o.sustain) this._env(g.gain, t, o.a || 0.005, 0.1, 0.9, o.r || 0.05, vol, dur - (o.r || 0.05));
    else this._decay(g.gain, t, vol, dur, o.a || 0.003);
    let node = osc;
    if (o.filter) {
      const fl = this._filter(o.filter[0], o.filter[1], o.filter[2] || 0.8);
      osc.connect(fl);
      node = fl;
    }
    node.connect(g);
    g.connect(o.out || this.sfxBus);
    return osc;
  }

  _noiseHit(t, dur, vol, o = {}) {
    const stop = t + dur + 0.05;
    const src = this._noise(t, stop);
    const fl = this._filter(o.type || 'bandpass', o.f || 2000, o.q || 0.8);
    if (o.fTo) fl.frequency.exponentialRampToValueAtTime(o.fTo, t + (o.glide || dur));
    const g = this._gain(0);
    if (o.swell) {
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + dur * o.swell);
      g.gain.linearRampToValueAtTime(0, t + dur);
    } else this._decay(g.gain, t, vol, dur, o.a || 0.002);
    src.connect(fl); fl.connect(g); g.connect(o.out || this.sfxBus);
    return { src, fl, g };
  }

  _chime(m, t, vol = 0.25, dec = 0.5) {
    const f = mtof(m);
    this._tone('triangle', f, t, dec, vol);
    this._tone('sine', f * 2, t, dec * 0.6, vol * 0.35);
    this._tone('sine', f * 3.01, t, dec * 0.25, vol * 0.12);
  }
}

/* ------------------------------------------------------------------ */
/* Sound effects                                                       */
/* ------------------------------------------------------------------ */

const SFX = {
  click(e, t) {
    e._tone('sine', 1800, t, 0.05, 0.22, { to: 1200, glide: 0.04 });
    e._noiseHit(t, 0.015, 0.12, { f: 5000, q: 1 });
  },
  hover(e, t) {
    e._tone('sine', 1250, t, 0.045, 0.06);
  },
  select(e, t) {
    e._tone('triangle', mtof(76), t, 0.08, 0.22);
    e._tone('triangle', mtof(83), t + 0.06, 0.14, 0.22);
  },
  back(e, t) {
    e._tone('triangle', mtof(83), t, 0.08, 0.2);
    e._tone('triangle', mtof(76), t + 0.06, 0.14, 0.2);
  },
  correct(e, t) {
    // bright rising arpeggio + sparkle
    [72, 76, 79, 84].forEach((m, i) => e._chime(m, t + i * 0.065, 0.24, 0.45));
    e._tone('square', mtof(88), t + 0.27, 0.35, 0.05, { filter: ['lowpass', 4000] });
    [96, 100, 103].forEach((m, i) => e._tone('sine', mtof(m), t + 0.3 + i * 0.05, 0.3, 0.05));
  },
  wrong(e, t) {
    // sad trombone "wah wah wah waaaah"
    const notes = [[58, 0.2], [57, 0.2], [56, 0.2], [55, 0.75]];
    let x = t;
    notes.forEach(([m, d], i) => {
      const f = mtof(m);
      const stop = x + d + 0.1;
      const o1 = e._osc('sawtooth', f, x, stop);
      const o2 = e._osc('sawtooth', f * 1.004, x, stop);
      const lp = e._filter('lowpass', 300, 4);
      lp.frequency.setValueAtTime(260, x);
      lp.frequency.linearRampToValueAtTime(1500, x + d * 0.35);
      lp.frequency.linearRampToValueAtTime(450, x + d);
      const g = e._gain(0);
      e._env(g.gain, x, 0.03, 0.1, 0.9, 0.08, 0.2, d - 0.04);
      o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(e.sfxBus);
      if (i === notes.length - 1) {
        e._vibrato(x, stop, 6.5, f * 0.025, [o1.frequency, o2.frequency], 0.1);
        e._vibrato(x, stop, 6.5, 500, [lp.frequency], 0.1);
      }
      x += d + 0.03;
    });
  },
  tick(e, t) {
    e._tone('sine', 1500, t, 0.05, 0.13, { to: 1350, glide: 0.03 });
    e._noiseHit(t, 0.012, 0.08, { f: 4000, q: 2 });
  },
  tock(e, t) {
    e._tone('sine', 950, t, 0.06, 0.15, { to: 860, glide: 0.04 });
    e._noiseHit(t, 0.012, 0.06, { f: 2500, q: 2 });
  },
  timeout(e, t) {
    // alarm clock "brrring" then a deflating boop
    const stop = t + 0.7;
    const o1 = e._osc('square', 1320, t, stop);
    for (let k = 0, x = t; x < t + 0.65; x += 0.04, k++) o1.frequency.setValueAtTime(k % 2 ? 1320 : 1060, x);
    const bp = e._filter('bandpass', 1800, 1.5);
    const g = e._gain(0);
    e._env(g.gain, t, 0.005, 0.1, 0.9, 0.05, 0.12, 0.6);
    o1.connect(bp); bp.connect(g); g.connect(e.sfxBus);
    e._tone('triangle', 440, t + 0.72, 0.5, 0.22, { to: 150, glide: 0.45 });
  },
  levelup(e, t) {
    [60, 62, 64, 65, 67, 69, 71, 72].forEach((m, i) => e._tone('square', mtof(m), t + i * 0.045, 0.08, 0.06, { filter: ['lowpass', 3000] }));
    const c = t + 0.4;
    [72, 76, 79, 84].forEach((m) => e._tone('triangle', mtof(m), c, 0.8, 0.1, { sustain: true, r: 0.3 }));
    [91, 96].forEach((m, i) => e._chime(m, c + 0.1 + i * 0.08, 0.08, 0.6));
  },
  fanfare(e, t) {
    const brass = (m, x, d, v = 0.13) => {
      const f = mtof(m);
      const stop = x + d + 0.15;
      const o1 = e._osc('sawtooth', f, x, stop), o2 = e._osc('sawtooth', f, x, stop);
      o2.detune.value = 8;
      const lp = e._filter('lowpass', 500, 1.5);
      lp.frequency.setValueAtTime(500, x);
      lp.frequency.linearRampToValueAtTime(f * 5, x + 0.05);
      lp.frequency.setTargetAtTime(f * 3, x + 0.06, 0.1);
      const g = e._gain(0);
      e._env(g.gain, x, 0.02, 0.1, 0.8, 0.1, v, d);
      o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(e.sfxBus);
    };
    brass(67, t, 0.08); brass(67, t + 0.1, 0.08); brass(67, t + 0.2, 0.08);
    brass(72, t + 0.3, 0.6);
    [64, 67, 76].forEach((m) => brass(m, t + 0.3, 0.6, 0.07));
    e._drum('timp', t + 0.3, 0.9, e.sfxBus);
    e._drum('crash', t + 0.3, 0.5, e.sfxBus);
  },
  whoosh(e, t) {
    e._noiseHit(t, 0.45, 0.4, { f: 300, fTo: 3200, glide: 0.3, q: 1.6, swell: 0.45 });
  },
  pop(e, t) {
    e._tone('sine', 900, t, 0.09, 0.3, { to: 240, glide: 0.07 });
    e._noiseHit(t, 0.02, 0.1, { f: 3000 });
  },
  buzzer(e, t) {
    const stop = t + 0.6;
    const o1 = e._osc('sawtooth', 98, t, stop), o2 = e._osc('square', 104, t, stop);
    const lp = e._filter('lowpass', 1400, 1);
    const g = e._gain(0);
    e._env(g.gain, t, 0.01, 0.1, 0.95, 0.05, 0.16, 0.5);
    o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(e.sfxBus);
  },
  coin(e, t) {
    e._tone('square', mtof(83), t, 0.08, 0.07, { filter: ['lowpass', 5000] });
    e._tone('square', mtof(88), t + 0.075, 0.4, 0.07, { filter: ['lowpass', 5000] });
  },
  streak(e, t) {
    e._tone('sine', 400, t, 0.3, 0.15, { to: 2000, glide: 0.25 });
    [84, 86, 88, 91, 93, 96].forEach((m, i) => e._chime(m, t + 0.12 + i * 0.04, 0.08, 0.35));
    e._noiseHit(t, 0.4, 0.1, { type: 'highpass', f: 6000, swell: 0.3 });
  },
  gameover(e, t) {
    [[67, 0.25], [64, 0.25], [60, 0.25], [55, 1.0]].reduce((x, [m, d], i) => {
      e._tone('triangle', mtof(m), x, d + 0.1, 0.2, { sustain: true, r: 0.15 });
      e._tone('square', mtof(m - 12), x, d + 0.1, 0.04, { sustain: true, r: 0.15, filter: ['lowpass', 900] });
      if (i === 3) {
        const o1 = e._tone('sine', mtof(m - 12), x, 1.2, 0.1, { sustain: true, r: 0.3 });
        o1.frequency.exponentialRampToValueAtTime(mtof(m - 17), x + 1.1);
      }
      return x + d;
    }, t);
    e._drum('boom', t + 0.75, 0.5, e.sfxBus);
  },
  hint(e, t) {
    const pent = [84, 86, 88, 91, 93, 96, 98, 100];
    for (let i = 0; i < 8; i++) e._chime(pent[(i * 3) % pent.length], t + i * 0.045, 0.045, 0.6);
    e._noiseHit(t, 0.6, 0.06, { type: 'highpass', f: 8000, swell: 0.4 });
  },
  plane(e, t) {
    const dur = 2.6, stop = t + dur + 0.1;
    const pan = e.ctx.createStereoPanner ? e.ctx.createStereoPanner() : null;
    const out = e._gain(1);
    if (pan) {
      pan.pan.setValueAtTime(-0.9, t);
      pan.pan.linearRampToValueAtTime(0.9, t + dur);
      out.connect(pan); pan.connect(e.sfxBus);
    } else out.connect(e.sfxBus);
    // engine noise with a propeller chop
    const n = e._noise(t, stop);
    const bp = e._filter('bandpass', 380, 1.4);
    bp.frequency.setValueAtTime(420, t);
    bp.frequency.linearRampToValueAtTime(330, t + dur);
    const g = e._gain(0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.5, t + dur * 0.5);
    g.gain.linearRampToValueAtTime(0, t + dur);
    const chop = e._gain(0.5);
    const lfo = e._osc('square', 26, t, stop);
    lfo.frequency.linearRampToValueAtTime(22, t + dur);
    const lg = e._gain(0.45);
    lfo.connect(lg); lg.connect(chop.gain);
    n.connect(bp); bp.connect(chop); chop.connect(g); g.connect(out);
    // engine hum with doppler drop
    const hum = e._osc('sawtooth', 120, t, stop);
    hum.frequency.setValueAtTime(122, t);
    hum.frequency.setValueAtTime(122, t + dur * 0.45);
    hum.frequency.exponentialRampToValueAtTime(92, t + dur * 0.6);
    const hl = e._filter('lowpass', 500, 1);
    const hg = e._gain(0);
    hg.gain.setValueAtTime(0, t);
    hg.gain.linearRampToValueAtTime(0.09, t + dur * 0.5);
    hg.gain.linearRampToValueAtTime(0, t + dur);
    hum.connect(hl); hl.connect(hg); hg.connect(out);
  },
  pin(e, t) {
    e._tone('sine', 1900, t, 0.2, 0.12, { to: 600, glide: 0.18 });
    e._tone('sine', 170, t + 0.2, 0.15, 0.45, { to: 60, glide: 0.12 });
    e._noiseHit(t + 0.2, 0.03, 0.12, { f: 2500 });
  },
  drum(e, t) {
    // drum roll with crescendo, finishing with a hit and cymbal
    let x = t;
    for (let i = 0; i < 22; i++) {
      e._drum('snare', x, 0.15 + 0.55 * (i / 22), e.sfxBus);
      x += 0.05 - i * 0.0008;
    }
    e._drum('kick', x + 0.03, 1, e.sfxBus);
    e._drum('snare', x + 0.03, 0.9, e.sfxBus);
    e._drum('crash', x + 0.03, 0.9, e.sfxBus);
  },
  thunder(e, t) {
    e._noiseHit(t, 0.25, 0.25, { type: 'highpass', f: 1500 });
    const { g } = e._noiseHit(t + 0.05, 3, 0.5, { type: 'lowpass', f: 400, fTo: 120, glide: 3, swell: 0.08 });
    // rolling rumble
    const r = new Rng(Math.floor(t * 1000));
    for (let x = t + 0.4; x < t + 2.6; x += 0.18 + r.next() * 0.25) g.gain.setTargetAtTime(0.25 + r.next() * 0.5, x, 0.06);
    g.gain.setTargetAtTime(0, t + 2.6, 0.12);
    e._drum('boom', t + 0.02, 0.9, e.sfxBus);
  },
  splash(e, t) {
    e._noiseHit(t, 0.7, 0.5, { type: 'lowpass', f: 5000, fTo: 500, glide: 0.6, q: 0.5 });
    const r = new Rng(4242);
    for (let i = 0; i < 6; i++) {
      const x = t + 0.15 + r.next() * 0.5;
      const f = 400 + r.next() * 700;
      e._tone('sine', f, x, 0.07, 0.12, { to: f * 2.2, glide: 0.06 });
    }
  },
  join(e, t) {
    e._chime(72, t, 0.2, 0.5);
    e._chime(79, t + 0.12, 0.2, 0.7);
  },
  countdown(e, t) {
    e._tone('square', 880, t, 0.14, 0.08, { sustain: true, r: 0.02, filter: ['lowpass', 3000] });
  },
  go(e, t) {
    e._tone('square', 1760, t, 0.4, 0.08, { sustain: true, r: 0.1, filter: ['lowpass', 4000] });
    [72, 76, 79].forEach((m) => e._tone('triangle', mtof(m), t, 0.45, 0.08, { sustain: true, r: 0.15 }));
  },
  fifty(e, t) {
    // two answers zipped away
    for (let k = 0; k < 2; k++) {
      const x = t + k * 0.2;
      e._tone('sine', 1500, x, 0.16, 0.16, { to: 260, glide: 0.15 });
      e._noiseHit(x, 0.16, 0.12, { f: 3000, fTo: 600, glide: 0.15, q: 2 });
      e._tone('sine', 700, x + 0.16, 0.06, 0.2, { to: 220, glide: 0.05 });
    }
  },
  applause(e, t) {
    const dur = 2.6;
    const r = new Rng(Math.floor(t * 997) || 1);
    // wash
    e._noiseHit(t, dur, 0.12, { f: 1800, q: 0.5, swell: 0.25 });
    // individual claps, density swells then decays
    for (let i = 0; i < 150; i++) {
      const u = r.next();
      const x = t + dur * 0.95 * Math.pow(u, 1.4);
      const env = x - t < 0.4 ? (x - t) / 0.4 : Math.max(0.15, 1 - (x - t - 0.4) / (dur - 0.4));
      e._noiseHit(x, 0.03 + r.next() * 0.03, 0.32 * env * (0.5 + r.next() * 0.5), { f: 900 + r.next() * 1800, q: 1.2 });
    }
  },
};
