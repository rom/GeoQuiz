// Built-in help: how to play, variants, modes, difficulties, scoring and
// controls, in English and Swedish.
import { h, clear } from '../dom.js';
import { t, L, getLang } from '../i18n.js';
import { settings } from '../settings.js';
import { keyName } from './setup.js';

const S = (en, sv) => ({ en, sv });

const SECTIONS = [
  { id: 'intro', title: S('Welcome', 'Välkommen'), body: S(`
<p><b>GeoQuiz</b> is a quiz about our wonderful, weird planet: capitals and flags, mountains and rivers, famous buildings, strange animals, record-breaking railways and far too many facts about cheese.</p>
<p>Your host is <b>Professor Atlas Owlington</b>, a great-horned owl who has read every atlas twice, helped by <b>Globby</b>, a tiny globe with big opinions. After every question they show you the answer on the map and tell you something worth remembering — so every game teaches you a little more.</p>
<h3>Getting started</h3>
<ol><li>Press <b>Quick play</b> for a classic game, or <b>Party &amp; friends</b> to choose a variant, area, difficulty and players.</li>
<li>Try the <b>World Tour</b>: 100 levels in 10 worlds, with a guardian boss at the end of each world.</li>
<li>Pick your language with the flags at the top. Units (metric/imperial), themes, sound and keys are in <b>Settings</b>.</li></ol>`, `
<p><b>GeoQuiz</b> är en frågesport om vår underbara, märkliga planet: huvudstäder och flaggor, berg och floder, kända byggnader, konstiga djur, rekordlånga järnvägar och alldeles för många fakta om ost.</p>
<p>Din värd är <b>Professor Atlas Owlington</b>, en berguv som har läst varje atlas två gånger, med hjälp av <b>Globby</b>, en pytteliten jordglob med stora åsikter. Efter varje fråga visar de svaret på kartan och berättar något värt att minnas — så varje spel lär dig lite mer.</p>
<h3>Kom igång</h3>
<ol><li>Tryck <b>Snabbspel</b> för ett klassiskt spel, eller <b>Party och vänner</b> för att välja variant, område, svårighetsgrad och spelare.</li>
<li>Prova <b>Världsturnén</b>: 100 nivåer i 10 världar, med en väktare som slutboss i varje värld.</li>
<li>Välj språk med flaggorna högst upp. Enheter (metriska/brittiska), teman, ljud och tangenter finns under <b>Inställningar</b>.</li></ol>`) },

  { id: 'questions', title: S('Question types', 'Frågetyper'), body: S(`
<p>Questions come in four shapes:</p>
<table>
<tr><th>🔤 Choice</th><td>Pick one of 3–5 answers. Click, tap or press 1–5.</td></tr>
<tr><th>☑️ Pick them all</th><td>“Which 5 countries export the most bananas?”, “Name the 8 countries that border France”: tick as many answers as asked (click, tap or press the number keys), then confirm. Every right pick scores; all of them right earns the speed bonus too.</td></tr>
<tr><th>📍 Pin</th><td>Drop a pin on the map where you think the place is, then confirm. The closer, the more points — within the tolerance circle counts as spot on.</td></tr>
<tr><th>🗺️ Country</th><td>Click the right country on the map. Labels are hidden until the answer is shown.</td></tr>
<tr><th>🔢 Estimate</th><td>Guess a number (population, height, length…) with the slider or by typing. Within 10% is perfect; you still score something within a factor of ten.</td></tr>
</table>
<h3>Strict geography or mixed</h3>
<p><b>Strict</b> keeps to maps, borders, capitals, cities, flags, landscapes and landmarks. <b>Mixed</b> adds food, animals, languages, currencies, history, sport and other fun facts about the area.</p>
<h3>Area</h3>
<p>Play the whole <b>world</b>, a <b>continent</b>, a <b>region</b> (EU, the Nordics, the Balkans, the Caribbean…) or a single <b>country</b>. If an area runs short of questions, the game tops up with questions from nearby.</p>
<h3>Hints</h3>
<p>Press <b>H</b> (or 💡) to remove a wrong answer or zoom the map. Easier difficulties give more hints.</p>`, `
<p>Frågorna finns i fyra former:</p>
<table>
<tr><th>🔤 Flerval</th><td>Välj ett av 3–5 svar. Klicka, tryck eller använd 1–5.</td></tr>
<tr><th>☑️ Välj alla</th><td>”Vilka 5 länder exporterar mest bananer?”, ”Vilka 8 länder gränsar till Frankrike?”: kryssa i så många svar som efterfrågas (klicka, tryck eller använd sifferknapparna) och bekräfta. Varje rätt val ger poäng; alla rätt ger dessutom snabbhetsbonusen.</td></tr>
<tr><th>📍 Nål</th><td>Sätt en nål på kartan där du tror att platsen ligger och bekräfta. Ju närmare, desto fler poäng — innanför toleranscirkeln räknas som fullträff.</td></tr>
<tr><th>🗺️ Land</th><td>Klicka på rätt land på kartan. Namnen är dolda tills svaret visas.</td></tr>
<tr><th>🔢 Uppskatta</th><td>Gissa ett tal (folkmängd, höjd, längd…) med reglaget eller genom att skriva. Inom 10 % är perfekt; du får poäng ända upp till en faktor tio fel.</td></tr>
</table>
<h3>Ren geografi eller blandat</h3>
<p><b>Ren geografi</b> håller sig till kartor, gränser, huvudstäder, städer, flaggor, landskap och landmärken. <b>Blandat</b> lägger till mat, djur, språk, valutor, historia, sport och andra roliga fakta om området.</p>
<h3>Område</h3>
<p>Spela hela <b>världen</b>, en <b>kontinent</b>, en <b>region</b> (EU, Norden, Balkan, Karibien…) eller ett enda <b>land</b>. Om ett område får slut på frågor fyller spelet på med frågor från närområdet.</p>
<h3>Ledtrådar</h3>
<p>Tryck <b>H</b> (eller 💡) för att ta bort ett fel svar eller zooma kartan. Lättare nivåer ger fler ledtrådar.</p>`) },

  { id: 'variants', title: S('Variants', 'Varianter'), variants: true },

  { id: 'modes', title: S('Players', 'Spelare'), body: S(`
<table>
<tr><th>🧭 Solo</th><td>Just you and the planet.</td></tr>
<tr><th>🤖 Versus computer</th><td>Play against one or more characters. Each has their own skill level — from Penny the Penguin to the Kraken Cartographer — and the difficulty makes them sharper.</td></tr>
<tr><th>🔁 Pass &amp; play</th><td>Two to eight players share one device and take turns. Before each turn a screen asks the next player to take over, so nobody peeks. In Globe-onaire, Survival, Time Attack and Higher or Lower each player plays a full game in turn.</td></tr>
<tr><th>🔔 Buzzer party</th><td>Up to four players around one keyboard. Everyone has a buzzer key (default A, L, Z, M). The fastest buzz gets to answer — a wrong answer locks you out of that question.</td></tr>
<tr><th>🌐 Online</th><td>One player creates a room and shares the six-letter code (or link). Friends join from their own phones or computers. The host chooses the variant and starts; everybody answers at the same time.</td></tr>
</table>`, `
<table>
<tr><th>🧭 Ensam</th><td>Bara du och planeten.</td></tr>
<tr><th>🤖 Mot datorn</th><td>Spela mot en eller flera figurer. Var och en har sin egen skicklighet — från pingvinen Penny till Kraken-kartografen — och svårighetsgraden gör dem skarpare.</td></tr>
<tr><th>🔁 Turas om</th><td>Två till åtta spelare delar en enhet och turas om. Före varje tur ber en skärm nästa spelare ta över, så ingen tjuvkikar. I Globe-onaire, Överlevnad, Tidsjakt och Högre eller lägre spelar varje spelare ett helt spel i tur och ordning.</td></tr>
<tr><th>🔔 Knappfest</th><td>Upp till fyra spelare runt ett tangentbord. Alla har en knapp (som standard A, L, Z, M). Snabbaste trycket får svara — fel svar stänger ute dig från den frågan.</td></tr>
<tr><th>🌐 Online</th><td>En spelare skapar ett rum och delar koden på sex tecken (eller länken). Vänner ansluter från egna mobiler eller datorer. Värden väljer variant och startar; alla svarar samtidigt.</td></tr>
</table>`) },

  { id: 'difficulty', title: S('Difficulty', 'Svårighetsgrad'), difficulty: true, body: S(`
<p>Difficulty changes how famous the places are, how close the wrong answers are, how many options you get, how long you have, how big the pin tolerance is and how many hints you get. On <b>Insane</b> you get five options, ten seconds, no hints and survival gives you one life.</p>`, `
<p>Svårighetsgraden styr hur kända platserna är, hur nära de felaktiga svaren ligger, hur många alternativ du får, hur lång tid du har, hur stor nåltoleransen är och hur många ledtrådar du får. På <b>Galet</b> får du fem alternativ, tio sekunder, inga ledtrådar och överlevnad ger dig ett enda liv.</p>`) },

  { id: 'scoring', title: S('Scoring', 'Poäng'), body: S(`
<ul>
<li>A correct choice gives <b>100 points + 50 per second left</b> (×2 on map and estimate questions when spot on).</li>
<li>Pin and estimate answers give partial points: full marks inside the tolerance, falling to zero at ten times the distance (or a factor of ten for numbers).</li>
<li><b>Streaks</b>: three in a row multiplies by 1.5, five in a row doubles your points.</li>
<li>World Tour levels give up to <b>three stars</b>. You need 60% to pass (70% against a guardian).</li>
<li>The best ten scores of each variant and difficulty are kept in the <b>Top 10</b>.</li>
</ul>`, `
<ul>
<li>Rätt flervalssvar ger <b>100 poäng + 50 per sekund kvar</b> (×2 på kart- och uppskattningsfrågor vid fullträff).</li>
<li>Nål- och uppskattningssvar ger delpoäng: full pott inom toleransen, ner till noll vid tio gånger avståndet (eller en faktor tio för tal).</li>
<li><b>Sviter</b>: tre i rad ger ×1,5, fem i rad dubblar poängen.</li>
<li>Nivåerna i Världsturnén ger upp till <b>tre stjärnor</b>. Du behöver 60 % för att klara en nivå (70 % mot en väktare).</li>
<li>De tio bästa resultaten för varje variant och svårighetsgrad sparas på <b>Topp 10</b>.</li>
</ul>`) },

  { id: 'controls', title: S('Controls', 'Kontroller'), controls: true, body: S(`
<p>Everything works with mouse, touch, keyboard or a TV remote. Keys can be changed in Settings. On the map: drag to pan, scroll or pinch to zoom, click to place a pin, Enter to confirm. Press the label key to show map names after the answer.</p>`, `
<p>Allt fungerar med mus, pekskärm, tangentbord eller fjärrkontroll. Tangenterna kan ändras i Inställningar. På kartan: dra för att flytta, scrolla eller nyp för att zooma, klicka för att sätta en nål, Enter för att bekräfta. Tryck på namntangenten för att visa ortnamn efter svaret.</p>`) },

  { id: 'about', title: S('About', 'Om'), body: S(`
<p>Maps: OpenFreeMap / OpenMapTiles, © OpenStreetMap contributors, Protomaps and Natural Earth. Country data: Natural Earth (public domain) and mledoze/countries (ODbL). Flags: flag-icons (MIT). Photos: Wikimedia Commons, credited under each picture. Fonts: Fredoka and Nunito (SIL OFL). Map engine: MapLibre GL JS (BSD).</p>
<p>Numbers are rounded and some facts are argued about by geographers (where does a river start? what counts as a city?) — GeoQuiz uses common reference values and tells you when something is disputed.</p>`, `
<p>Kartor: OpenFreeMap / OpenMapTiles, © OpenStreetMaps bidragsgivare, Protomaps och Natural Earth. Landdata: Natural Earth (allmän egendom) och mledoze/countries (ODbL). Flaggor: flag-icons (MIT). Foton: Wikimedia Commons, med upphov under varje bild. Typsnitt: Fredoka och Nunito (SIL OFL). Kartmotor: MapLibre GL JS (BSD).</p>
<p>Siffror är avrundade och vissa fakta grälar geografer om (var börjar en flod? vad räknas som en stad?) — GeoQuiz använder vanliga referensvärden och säger till när något är omstritt.</p>`) },
];

const VARIANT_ICONS = { classic: '🌍', timeattack: '⏱️', survival: '❤️', millionaire: '💰', higherlower: '⬆️', maphunter: '📍',
  flagfrenzy: '🚩', capitals: '🏛️', estimation: '🔢', pubquiz: '🍻', buzzer: '🔔', campaign: '✈️' };

export function helpScreen(app, params = {}) {
  const nav = h('nav', { 'aria-label': t('help.title') });
  const article = h('article', { tabindex: '-1' });
  const root = h('div', { class: 'help' }, nav, article);
  const el = params.inModal ? h('div', {}, h('h2', {}, '❓ ', t('help.title')), root)
    : h('div', { class: 'screen' }, h('h2', { style: { fontSize: '2.2rem' } }, '❓ ', h('span', { 'data-i18n': 'help.title' })), root,
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => app.show('home') }, '← ', t('common.back'))));
  let cur = params.section || 'intro';

  function body(sec) {
    const lang = getLang();
    const parts = [];
    if (sec.body) parts.push(sec.body[lang] || sec.body.en);
    const div = h('div');
    div.innerHTML = parts.join(''); // static, trusted help text
    const out = [h('h3', { style: { marginTop: 0 } }, L(sec.title)), div];
    if (sec.variants) {
      out.push(h('table', {}, app.meta.variants.map((v) => h('tr', {},
        h('th', {}, `${v.icon || VARIANT_ICONS[v.id] || '•'} ${L(v.name)}`), h('td', {}, L(v.desc), v.rules ? h('div', { class: 'muted' }, L(v.rules)) : null)))));
    }
    if (sec.difficulty) {
      out.push(h('table', {}, app.meta.difficulties.map((d) => h('tr', {},
        h('th', {}, L(d.name)), h('td', {}, L(d.desc || ''))))));
    }
    if (sec.controls) {
      const k = settings.keys;
      const rows = [
        ['1–5', t('key.answer1').replace(/\s*1$/, '')],
        [`${keyName(k.up)} ${keyName(k.down)} ${keyName(k.left)} ${keyName(k.right)}`, lang === 'sv' ? 'Flytta markering / panorera kartan' : 'Move focus / pan the map'],
        [keyName(k.confirm), t('key.confirm')], [keyName(k.hint), t('key.hint')], [keyName(k.pause), t('key.pause')],
        [keyName(k.mute), t('key.mute')], [keyName(k.labels), t('key.labels')], [keyName(k.fullscreen), t('key.fullscreen')], [keyName(k.help), t('key.help')],
        [[k.buzz1, k.buzz2, k.buzz3, k.buzz4].map(keyName).join(' '), lang === 'sv' ? 'Knappar i knappfest (spelare 1–4)' : 'Buzzers in buzzer party (players 1–4)'],
      ];
      out.push(h('table', {}, rows.map(([key, what]) => h('tr', {}, h('th', {}, h('span', { class: 'keycap' }, key)), h('td', {}, what)))));
      if (app.canExit && app.canExit()) out.push(h('p', {}, lang === 'sv' ? 'I arkadstartaren: håll Esc för att gå tillbaka till startaren.' : 'In the arcade launcher: hold Esc to return to the launcher.'));
    }
    return out;
  }

  function render() {
    clear(nav);
    for (const s of SECTIONS) {
      nav.append(h('button', { type: 'button', class: s.id === cur ? 'on' : '', onclick: () => { cur = s.id; app.sfx('click'); render(); article.focus({ preventScroll: true }); } }, L(s.title)));
    }
    clear(article).append(...body(SECTIONS.find((s) => s.id === cur) || SECTIONS[0]));
  }
  render();
  return { el, music: params.inModal ? null : 'menu', relang: render, params };
}
