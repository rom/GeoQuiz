// GeoQuiz — character cast.
// Hand-crafted, layered inline SVG characters (viewBox 0 0 400 400) with
// gradients, outlines, textures and separately animatable parts.
// Every rendered instance gets unique gradient/pattern/clip ids so any number
// of copies can coexist on one page.
//
// Part classes used by characters.css:
//   cg-root (jumps/hops) > cg-body (breathing) > cg-head (tilt/nod),
//   cg-arm-l / cg-arm-r (pose per mood), cg-brow-l / cg-brow-r,
//   cg-eye > cg-eye-open (cg-pupil, cg-lid) + cg-eye-happy,
//   mth mth-<mood> (mouth shapes), cg-jaw (beaks), cg-sway / cg-tail / cg-ear-*,
//   fx fx-<mood> (sparkles, tears, thought bubble, confetti ...).

export const MOODS = ['idle', 'happy', 'sad', 'thinking', 'talking', 'surprised', 'celebrate'];

const L2 = (en, sv) => ({ en, sv });

export const CHARACTERS = [
  {
    id: 'atlas', role: 'host', color: '#8a5a3b', skill: null,
    name: L2('Professor Atlas Owlington', 'Professor Atlas Owlington'),
    title: L2('Quiz Host & Royal Geographer', 'Frågesportvärd & kunglig geograf'),
    home: L2('The Library-Observatory', 'Biblioteksobservatoriet'),
    bio: L2('A plump great-horned owl who has read every atlas ever printed — twice. Pompous, kind, and utterly unable to resist a pun.',
      'En knubbig berguv som har läst varenda atlas som tryckts — två gånger. Högtidlig, snäll och helt oförmögen att låta bli en ordvits.'),
    taunts: {
      en: ['Hoo-ray! Another one for the professor!', "I've mapped this before — twice!", 'Elementary, my dear explorer.', 'That answer was on the tip of my beak.', 'Owl be honest: that was easy.', 'Latitude, longitude and attitude!'],
      sv: ['Hoo-ra! Ännu en till professorn!', 'Den har jag kartlagt förut — två gånger!', 'Elementärt, min käre upptäckare.', 'Svaret satt längst ut på näbben.', 'Uggla-lunda lätt, ärligt talat.', 'Latitud, longitud och attityd!'],
    },
    cheers: {
      en: ["Splendid! You're a natural navigator!", 'Owl-standing work!', 'Bravo! Mercator would be proud.', "Right track — and the right map!", 'Magnificent! Have a gold star — or a galaxy.', "That's what I call global knowledge!"],
      sv: ['Strålande! Du är en född navigatör!', 'Ugglalysande jobbat!', 'Bravo! Mercator skulle vara stolt.', 'Rätt spår — och rätt karta!', 'Magnifikt! Ta en guldstjärna — eller en galax.', 'Det kallar jag global kunskap!'],
    },
    groans: {
      en: ['Hoo-hum. Even owls get lost.', 'My spectacles must be upside down.', 'I blame the map. Definitely the map.', 'Off by a mere continent or two.', 'Let us never speak of this.', "Hmm, that's terra-bly embarrassing."],
      sv: ['Hoo-hum. Även ugglor går vilse.', 'Mina glasögon sitter visst upp och ner.', 'Det är kartans fel. Absolut kartans.', 'Bara en kontinent eller två fel.', 'Det där pratar vi aldrig om igen.', 'Hmm, det var terra-ibelt pinsamt.'],
    },
  },
  {
    id: 'globby', role: 'sidekick', color: '#2f8fd8', skill: null,
    name: L2('Globby', 'Globby'),
    title: L2('Trusty Sidekick', 'Trogen medhjälpare'),
    home: L2('Everywhere!', 'Överallt!'),
    bio: L2('A tiny bouncing globe with enormous eyes. Spins with joy when you are right and gets dizzy when you are not.',
      'En liten studsande jordglob med enorma ögon. Snurrar av glädje när du har rätt och blir yr när du har fel.'),
    taunts: {
      en: ['Spin to win, baby!', "I'm round, but my answers are sharp!", "Whee! That one's on my surface!", 'I literally AM the world.', 'Rolling in correct answers!', 'Axis of awesome!'],
      sv: ['Snurra och vinn!', 'Jag är rund, men mina svar är vassa!', 'Wii! Den finns ju på min yta!', 'Jag ÄR bokstavligen världen.', 'Jag rullar i rätta svar!', 'Fantastisk axel, va?'],
    },
    cheers: {
      en: ['WOOHOO! You rock... and soil!', 'You make my oceans sparkle!', 'High five! Er... stubby five!', 'Best. Explorer. Ever!', "You're going places! All of them!", 'My continents are dancing!'],
      sv: ['JIPPI! Du är grym... som berggrund!', 'Du får mina hav att glittra!', 'Ge mig fem! Eh... korta fem!', 'Bästa. Upptäckaren. Nånsin!', 'Du kommer långt! Överallt!', 'Mina kontinenter dansar!'],
    },
    groans: {
      en: ['Whoa... the world is spinning...', 'I think I left Australia somewhere.', 'Ouch, right in the Pacific!', 'Tectonic oopsie!', 'My poles are all mixed up!', 'Earth to Globby... come in...'],
      sv: ['Oj... världen snurrar...', 'Jag tror jag tappade Australien.', 'Aj, mitt i Stilla havet!', 'Tektonisk tabbe!', 'Mina poler är alldeles förvirrade!', 'Jorden anropar Globby... kom in...'],
    },
  },
  {
    id: 'penny', role: 'opponent', color: '#ff6fa5', skill: 0.45,
    name: L2('Penny Penguin', 'Pingvinen Penny'),
    title: L2('The Chilly Rookie', 'Den frusna nybörjaren'),
    home: L2('Antarctica', 'Antarktis'),
    bio: L2('A cheerful penguin who has never left the ice — until today. Knows 47 words for snow and is learning the rest of the planet.',
      'En glad pingvin som aldrig lämnat isen — förrän idag. Kan 47 ord för snö och lär sig nu resten av planeten.'),
    taunts: {
      en: ['Ice one! Did I do that?', 'Snow way! I got it!', 'Cool, cool, cool!', "Waddle you know — I'm right!", 'Chill, it was a lucky guess.', 'Frosty and correct!'],
      sv: ['Is-igt bra! Var det jag?', 'Snö-rt! Jag fick rätt!', 'Coolt, coolt, coolt!', 'Vagga vagga — jag har rätt!', 'Ta det lugnt, jag gissade.', 'Frostigt och rätt!'],
    },
    cheers: {
      en: ["You're super cool!", 'That melted my heart!', 'Penguin-tastic!', 'Slide on, superstar!', 'Brrr-illiant!', "You're the tip of the iceberg!"],
      sv: ['Du är supercool!', 'Det smälte mitt hjärta!', 'Pingvin-tastiskt!', 'Glid vidare, stjärna!', 'Brrr-illjant!', 'Du är toppen av isberget!'],
    },
    groans: {
      en: ['Oh no, I slipped!', 'My brain froze.', 'I only know ice, sorry!', 'Snow joke, I got it wrong.', 'Brr, that was cold.', 'Waddle I do now?'],
      sv: ['Åh nej, jag halkade!', 'Hjärnan frös.', 'Jag kan bara is, förlåt!', 'Inget skämt, jag svarade fel.', 'Brr, det var kallt.', 'Vart ska jag vagga nu?'],
    },
  },
  {
    id: 'kare', role: 'opponent', color: '#2f5fa8', skill: 0.55,
    name: L2('Kåre Älg', 'Kåre Älg'),
    title: L2('Fika Champion of the North', 'Nordens fikamästare'),
    home: L2('Sweden & the Nordics', 'Sverige & Norden'),
    bio: L2('A gentle Swedish moose in a hand-knitted sweater. Never answers without a coffee and a cinnamon bun within hoof reach.',
      'En snäll svensk älg i handstickad tröja. Svarar aldrig utan kaffe och kanelbulle inom hovräckhåll.'),
    taunts: {
      en: ['Moose-ive win! Time for fika.', 'Ja, ja, that one was easy.', 'I know it like my own forest.', 'Lagom correct. Perfectly lagom.', 'Hej hej, point for the moose!', 'Antlers up, answer right!'],
      sv: ['Älg-ande vinst! Dags för fika.', 'Ja, ja, den var lätt.', 'Jag kan det som min egen skog.', 'Lagom rätt. Precis lagom.', 'Hej hej, poäng till älgen!', 'Hornen upp, rätt svar!'],
    },
    cheers: {
      en: ['Bra jobbat! Have a cinnamon bun!', 'You are mooo-velous!', 'Skål! Great answer!', "That's very bra, my friend.", 'Even the reindeer are impressed.', 'Like a sunny day in Sweden!'],
      sv: ['Bra jobbat! Ta en kanelbulle!', 'Du är älg-ant!', 'Skål! Fint svar!', 'Det där var väldigt bra, min vän.', 'Till och med renarna är imponerade.', 'Som en solig dag i Sverige!'],
    },
    groans: {
      en: ['Oj oj oj. Wrong fjord.', 'I was distracted by my coffee.', 'Too much fika, too little focus.', 'Moose-take! Sorry!', 'I got lost in the forest again.', 'Hmm, that was not lagom.'],
      sv: ['Oj oj oj. Fel fjord.', 'Jag blev distraherad av kaffet.', 'För mycket fika, för lite fokus.', 'Älg-fel! Förlåt!', 'Jag gick vilse i skogen igen.', 'Hmm, det var inte lagom.'],
    },
  },
  {
    id: 'matilda', role: 'opponent', color: '#1fa39a', skill: 0.62,
    name: L2('Matilda', 'Matilda'),
    title: L2('Surfing Kangaroo', 'Surfande känguru'),
    home: L2('Oceania', 'Oceanien'),
    bio: L2('A sun-kissed kangaroo who surfs before breakfast and throws a boomerang that always comes back with the right answer.',
      'En solbränd känguru som surfar före frukost och kastar en bumerang som alltid kommer tillbaka med rätt svar.'),
    taunts: {
      en: ['Hop, hop, hooray!', "G'day, correct answer!", 'Boomerang! It came right back!', 'Fair dinkum, I nailed it!', 'Too easy, mate!', "Surf's up, score's up!"],
      sv: ['Hopp, hopp, hurra!', "G'day, rätt svar!", 'Bumerang! Den kom tillbaka!', 'Ärligt talat, mitt i prick!', 'För lätt, kompis!', 'Vågorna upp, poängen upp!'],
    },
    cheers: {
      en: ['Bonzer effort, mate!', "You're hopping ahead!", 'Ripper of an answer!', "That's a wave worth riding!", "Strewth, you're good!", 'Jump for joy — I am!'],
      sv: ['Kanonjobbat, kompis!', 'Du hoppar före!', 'Ett grymt svar!', 'En våg värd att surfa!', 'Jösses, du är bra!', 'Hoppa av glädje — det gör jag!'],
    },
    groans: {
      en: ['Crikey, wrong way!', 'Wiped out on that one.', 'My boomerang missed.', 'Strewth! Upside down again.', 'Hopped the wrong way, mate.', 'Wrong side of the reef.'],
      sv: ['Jösses, fel håll!', 'Där vurpade jag.', 'Bumerangen missade.', 'Hoppsan! Upp och ner igen.', 'Hoppade åt fel håll, kompis.', 'Fel sida av revet.'],
    },
  },
  {
    id: 'pablo', role: 'opponent', color: '#c62828', skill: 0.7,
    name: L2('Pablo', 'Pablo'),
    title: L2('Llama of the Andes', 'Andernas lama'),
    home: L2('South America', 'Sydamerika'),
    bio: L2('A fluffy llama in a hand-woven poncho. Plays the panpipes, climbs volcanoes for fun and only spits out correct answers.',
      'En fluffig lama i handvävd poncho. Spelar panflöjt, klättrar på vulkaner för skojs skull och spottar bara ut rätta svar.'),
    taunts: {
      en: ['No probllama!', 'Andes up who knows it? Me!', 'Hot as Atacama — I am on fire!', 'Easy as Lake Titicaca!', "I'm alpaca my winnings!", 'Hola, correct answer!'],
      sv: ['Inga probllama!', 'Upp med händerna i Anderna!', 'Het som Atacama — jag brinner!', 'Lätt som Titicacasjön!', 'Jag packar ner poängen!', 'Hola, rätt svar!'],
    },
    cheers: {
      en: ['¡Fantástico, amigo!', "You're at the top of the Andes!", 'Llama-zing answer!', 'Muy bien! Very good!', 'You deserve a fluffy hug!', 'Olé! What a mind!'],
      sv: ['¡Fantástico, amigo!', 'Du är på toppen av Anderna!', 'Lama-galet bra svar!', 'Muy bien! Mycket bra!', 'Du förtjänar en fluffig kram!', 'Olé! Vilken hjärna!'],
    },
    groans: {
      en: ['Ay, caramba!', 'My poncho was over my eyes.', 'Llama think again...', 'Too high up, brain fuzzy.', "I'll spit on that answer.", '¡Qué pena! Wrong!'],
      sv: ['Ay, caramba!', 'Ponchon var för ögonen.', 'Lama tänka om...', 'För högt upp, hjärnan luddig.', 'Jag spottar på det svaret.', '¡Qué pena! Fel!'],
    },
  },
  {
    id: 'mei', role: 'opponent', color: '#e0622a', skill: 0.78,
    name: L2('Mei', 'Mei'),
    title: L2('Lantern Keeper', 'Lyktväktaren'),
    home: L2('Asia', 'Asien'),
    bio: L2('A nimble red panda from the Himalayan forests. Her paper lantern has guided caravans along the Silk Road for generations.',
      'En vig röd panda från Himalayas skogar. Hennes papperslykta har lett karavaner längs Sidenvägen i generationer.'),
    taunts: {
      en: ["Bamboo-zled you, didn't I?", 'My lantern lights the way!', 'Swift as the Yangtze!', 'Red panda, red hot answer!', 'Patience is wisdom. And points.', 'Ha! Easy as dumplings.'],
      sv: ['Där lurade jag dig!', 'Min lykta lyser vägen!', 'Snabb som Yangtze!', 'Röd panda, glödhett svar!', 'Tålamod är visdom. Och poäng.', 'Ha! Lätt som dumplings.'],
    },
    cheers: {
      en: ['Wonderful! Like cherry blossoms!', 'Your mind is a great wall of facts!', 'Bright as my lantern!', 'Excellent, wise traveller!', 'You climb like a red panda!', 'A thousand-mile journey, well done!'],
      sv: ['Underbart! Som körsbärsblom!', 'Ditt sinne är en mur av fakta!', 'Ljus som min lykta!', 'Utmärkt, kloka resenär!', 'Du klättrar som en röd panda!', 'En resa på tusen mil, bra gjort!'],
    },
    groans: {
      en: ['Oh! My lantern flickered.', 'I fell out of the tree.', 'Too many dumplings for lunch.', 'Even pandas make mistakes.', 'The mountain fog was too thick.', 'Hmm... I took the long road.'],
      sv: ['Oj! Lyktan fladdrade.', 'Jag föll ur trädet.', 'För många dumplings till lunch.', 'Även pandor gör misstag.', 'Bergsdimman var för tjock.', 'Hmm... jag tog den långa vägen.'],
    },
  },
  {
    id: 'baron', role: 'opponent', color: '#b71c1c', skill: 0.84,
    name: L2('Baron von Ballon', 'Baron von Ballon'),
    title: L2('Gentleman Aeronaut', 'Gentlemannaballongfarare'),
    home: L2('Europe', 'Europa'),
    bio: L2('A dashing aviator with a mustache you can see from orbit. Has floated over every European capital and has opinions about all of them.',
      'En stilig flygare med en mustasch som syns från rymden. Har svävat över varje europeisk huvudstad och har åsikter om dem alla.'),
    taunts: {
      en: ['Ha! Ballooned to victory!', 'Ze map is in my mustache!', 'Up, up and correct!', 'Wunderbar! Another point!', 'Rise above, my friend.', "I've flown over it, naturally."],
      sv: ['Ha! Ballongade till seger!', 'Kartan sitter i mustaschen!', 'Upp, upp och rätt!', 'Wunderbar! Ännu en poäng!', 'Höj dig över, min vän.', 'Jag har flugit över den, förstås.'],
    },
    cheers: {
      en: ['Magnifique! Très bien!', 'You fly high, my friend!', 'Splendid altitude!', 'Bravo! Encore!', 'Hot air? No — hot answers!', 'Ze sky is your limit!'],
      sv: ['Magnifique! Très bien!', 'Du flyger högt, min vän!', 'Utmärkt höjd!', 'Bravo! Encore!', 'Varm luft? Nej — heta svar!', 'Himlen är gränsen!'],
    },
    groans: {
      en: ['Mein Gott! Wrong wind!', 'Ze balloon has a leak!', 'I was looking at ze clouds.', 'Sacrebleu! Lost altitude!', 'My mustache misled me.', 'Drifted off course, again.'],
      sv: ['Mein Gott! Fel vind!', 'Ballongen läcker!', 'Jag tittade på molnen.', 'Sacrebleu! Tappade höjd!', 'Mustaschen lurade mig.', 'Drev ur kurs, igen.'],
    },
  },
  {
    id: 'zara', role: 'opponent', color: '#3949ab', skill: 0.88,
    name: L2('Zara', 'Zara'),
    title: L2('Desert Explorer', 'Ökenupptäckare'),
    home: L2('Africa & the Middle East', 'Afrika & Mellanöstern'),
    bio: L2('An elegant camel explorer with a brass telescope and very long eyelashes. Has crossed every desert — some of them twice, on purpose.',
      'En elegant kamelupptäckare med kikare i mässing och mycket långa ögonfransar. Har korsat varje öken — vissa två gånger, med flit.'),
    taunts: {
      en: ['Desert-ved win, darling.', "I've seen it through my telescope.", 'Hump day? More like win day.', 'Cool as an oasis!', 'Sand-sational answer!', "I don't sweat the hard ones."],
      sv: ['Väl förtjänt, älskling.', 'Jag har sett det i kikaren.', 'Puckeldag? Snarare vinstdag.', 'Sval som en oas!', 'Sand-sationellt svar!', 'Jag svettas inte för de svåra.'],
    },
    cheers: {
      en: ['Splendid as a desert sunrise!', "You're an oasis of knowledge!", 'Brilliant, explorer!', 'That deserves a camel-ebration!', 'Your compass points true!', 'Sharp eyes! Telescope-sharp!'],
      sv: ['Ljuvligt som en ökensoluppgång!', 'Du är en oas av kunskap!', 'Lysande, upptäckare!', 'Det förtjänar ett kamel-firande!', 'Din kompass pekar rätt!', 'Skarpa ögon! Kikarskarpa!'],
    },
    groans: {
      en: ['Just a mirage, I suppose.', 'Sand in my telescope!', 'Hmm, the dunes moved.', 'Lost in the Sahara again.', 'That answer was bone dry.', 'Even camels need water breaks.'],
      sv: ['Bara en hägring, antar jag.', 'Sand i kikaren!', 'Hmm, dynerna flyttade sig.', 'Vilse i Sahara igen.', 'Det svaret var snustorrt.', 'Även kameler behöver vattenpaus.'],
    },
  },
  {
    id: 'sam', role: 'opponent', color: '#6b4423', skill: 0.93,
    name: L2('Captain Sam', 'Kapten Sam'),
    title: L2('Ace Pilot', 'Ess-pilot'),
    home: L2('North America', 'Nordamerika'),
    bio: L2('A bald eagle bush pilot who has flown from the Arctic to the Panama Canal. Eagle-eyed, fearless and a little bit of a show-off.',
      'En vithövdad havsörn och bushpilot som flugit från Arktis till Panamakanalen. Örnögd, orädd och lite av en uppvisare.'),
    taunts: {
      en: ['Roger that — correct!', 'Eagle eye, baby!', 'Coast to coast, I know the most!', 'Smooth landing on that answer.', 'Top gun of geography!', 'Cleared for victory!'],
      sv: ['Uppfattat — rätt!', 'Örnöga, baby!', 'Kust till kust, jag kan allt!', 'Mjuklandning på det svaret.', 'Geografins toppilot!', 'Klar för seger!'],
    },
    cheers: {
      en: ['Outstanding, cadet!', 'You soared on that one!', 'Wings earned!', 'Ace answer, pilot!', 'Flying colors, rookie!', "That's how you fly!"],
      sv: ['Enastående, kadett!', 'Där svävade du högt!', 'Vingar förtjänade!', 'Ess-svar, pilot!', 'Med flaggan i topp!', 'Så ska det flygas!'],
    },
    groans: {
      en: ['Mayday! Mayday!', 'Turbulence, folks.', 'Wrong runway!', 'Even eagles hit headwinds.', 'Navigation error. Rookie mistake.', 'Requesting a redo...'],
      sv: ['Mayday! Mayday!', 'Lite turbulens, gott folk.', 'Fel landningsbana!', 'Även örnar får motvind.', 'Navigationsfel. Nybörjarmiss.', 'Begär omtag...'],
    },
  },
  {
    id: 'kraken', role: 'boss', color: '#7b3fbf', skill: 0.98,
    name: L2('The Kraken Cartographer', 'Kraken-kartografen'),
    title: L2('Ruler of the Seven Seas', 'Härskare över de sju haven'),
    home: L2('The Polar Deep', 'Polardjupet'),
    bio: L2('A colossal octopus who claims to have drawn every sea chart in existence. Eight arms, eight instruments, one very fancy teacup.',
      'En kolossal bläckfisk som påstår sig ha ritat varje sjökort som finns. Åtta armar, åtta instrument, en mycket fin tekopp.'),
    taunts: {
      en: ['MWAHAHA! The seas obey me!', 'Eight arms, eight right answers!', "Ink-credible, isn't it?", 'I drew that map myself!', 'Tremble, little cartographer!', 'Another one sinks to the deep!'],
      sv: ['MOHAHAHA! Haven lyder mig!', 'Åtta armar, åtta rätta svar!', 'Bläck-stravagant, inte sant?', 'Den kartan ritade jag själv!', 'Darra, lilla kartograf!', 'Ännu en sjunker till djupet!'],
    },
    cheers: {
      en: ['Hmph. Not bad... for a landlubber.', 'You have... some skill.', "Impressive. I'll ink that down.", 'Grr. Fine. Well played.', 'The deep acknowledges you.', 'My tentacles applaud. Reluctantly.'],
      sv: ['Hmpf. Inte illa... för en landkrabba.', 'Du har... viss skicklighet.', 'Imponerande. Jag antecknar det.', 'Grr. Okej. Bra spelat.', 'Djupet erkänner dig.', 'Mina tentakler applåderar. Motvilligt.'],
    },
    groans: {
      en: ['WHAT?! Impossible!', 'My compass is cursed!', 'Blast these barnacles!', 'I... spilled my tea.', 'Seven arms right, one arm wrong!', 'Who moved that island?!'],
      sv: ['VAD?! Omöjligt!', 'Min kompass är förhäxad!', 'Förbaskade havstulpaner!', 'Jag... spillde mitt te.', 'Sju armar rätt, en arm fel!', 'Vem flyttade den ön?!'],
    },
  },
];

export function getCharacter(id) {
  return CHARACTERS.find((c) => c.id === id) || null;
}

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

let UID = 0;
const o = (x, y) => `style="transform-origin:${x}px ${y}px"`;
const f1 = (n) => Math.round(n * 10) / 10;
// mirror all absolute x coordinates of a path that only uses pair commands (M L Q C T Z)
const mx = (d) => d.replace(/(-?\d*\.?\d+)[ ,]+(-?\d*\.?\d+)/g, (m, x, y) => `${f1(400 - parseFloat(x))} ${y}`);

function stops(arr) {
  return arr.map(([off, c, op]) => `<stop offset="${off}" stop-color="${c}"${op != null ? ` stop-opacity="${op}"` : ''}/>`).join('');
}

function ctx(u) {
  const defs = [];
  const seen = new Set();
  const add = (n, s) => {
    if (!seen.has(n)) { seen.add(n); defs.push(s); }
    return `url(#${u}-${n})`;
  };
  return {
    u, defs,
    id: (n) => `${u}-${n}`,
    lin: (n, st, x1 = 0, y1 = 0, x2 = 0, y2 = 1) =>
      add(n, `<linearGradient id="${u}-${n}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops(st)}</linearGradient>`),
    rad: (n, st, cx = 0.5, cy = 0.5, r = 0.5, fx = cx, fy = cy) =>
      add(n, `<radialGradient id="${u}-${n}" cx="${cx}" cy="${cy}" r="${r}" fx="${fx}" fy="${fy}">${stops(st)}</radialGradient>`),
    pat: (n, w, h, content, extra = '') =>
      add(n, `<pattern id="${u}-${n}" patternUnits="userSpaceOnUse" width="${w}" height="${h}" ${extra}>${content}</pattern>`),
    clip: (n, content) => add(n, `<clipPath id="${u}-${n}">${content}</clipPath>`),
    raw: (n, s) => add(n, s),
  };
}

// a seeded PRNG so each instance gets its own (but stable) confetti etc.
function rng(seed) {
  let s = seed % 2147483647; if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
function hash(str) { let h = 7; for (const ch of str) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; }

// shared overlay gradients
const SH = (c) => c.rad('shade', [[0.45, '#120a06', 0], [0.8, '#120a06', 0.18], [1, '#120a06', 0.42]], 0.4, 0.3, 0.75);
const SN = (c) => c.rad('sheen', [[0, '#ffffff', 0.6], [1, '#ffffff', 0]]);
const BLUSH = (c) => c.rad('blush', [[0, '#ff6b7d', 0.55], [1, '#ff6b7d', 0]]);

// a scalloped ("fluffy") closed path around a circle
function fluff(cx, cy, r, n = 12, amp = 0.22, rot = 0) {
  let d = '';
  for (let i = 0; i <= n; i++) {
    const a = rot + (i / n) * Math.PI * 2;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (i === 0) { d += `M${f1(x)} ${f1(y)}`; continue; }
    const am = rot + ((i - 0.5) / n) * Math.PI * 2;
    const rr = r * (1 + amp);
    d += ` Q${f1(cx + Math.cos(am) * rr)} ${f1(cy + Math.sin(am) * rr)} ${f1(x)} ${f1(y)}`;
  }
  return d + 'Z';
}

// expressive eye: sclera, iris, pupil, two highlights, eyelid (blink), happy arc
function eye(c, key, { cx, cy, rx, ry, iris, ir, pr, lid, line, sw = 3, lashes = false, bar = false, lidLine }) {
  const clip = c.clip(`eclip-${key}`, `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`);
  const scl = c.rad('sclera', [[0, '#ffffff'], [0.7, '#f5f7fb'], [1, '#cfd8e3']], 0.45, 0.38, 0.62);
  const irg = c.rad('iris', [[0, iris[0]], [0.62, iris[1]], [1, iris[2] || iris[1]]], 0.5, 0.55, 0.55);
  const pupil = bar
    ? `<rect x="${cx - ir * 0.75}" y="${cy - pr * 0.42}" width="${ir * 1.5}" height="${pr * 0.84}" rx="${pr * 0.42}" fill="#120b18"/>`
    : `<circle cx="${cx}" cy="${cy}" r="${pr}" fill="#120b18"/>`;
  let lash = '';
  if (lashes) {
    const s = cx < 200 ? -1 : 1;
    const bx = cx + s * rx * 0.72, by = cy - ry * 0.62;
    lash = `<path d="M${f1(bx)} ${f1(by)} q${f1(s * 9)} -4 ${f1(s * 14)} -13 M${f1(bx - s * 6)} ${f1(by - 6)} q${f1(s * 6)} -6 ${f1(s * 8)} -16 M${f1(bx + s * 3)} ${f1(by + 7)} q${f1(s * 9)} 0 ${f1(s * 15)} -6" fill="none" stroke="${line}" stroke-width="${sw * 0.9}" stroke-linecap="round"/>`;
  }
  return `<g class="cg-eye">
  <g class="cg-eye-open">
    <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${scl}"/>
    <g clip-path="${clip}">
      <g class="cg-pupil">
        <circle cx="${cx}" cy="${cy}" r="${ir}" fill="${irg}"/>
        <circle cx="${cx}" cy="${cy}" r="${ir * 0.78}" fill="none" stroke="#ffffff" stroke-opacity=".18" stroke-width="${ir * 0.12}" stroke-dasharray="1.5 2.5"/>
        <circle cx="${cx}" cy="${cy}" r="${ir - 0.8}" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="1.6"/>
        ${pupil}
        <ellipse cx="${f1(cx - ir * 0.36)}" cy="${f1(cy - ir * 0.4)}" rx="${f1(ir * 0.36)}" ry="${f1(ir * 0.28)}" fill="#fff" transform="rotate(-25 ${f1(cx - ir * 0.36)} ${f1(cy - ir * 0.4)})"/>
        <circle cx="${f1(cx + ir * 0.4)}" cy="${f1(cy + ir * 0.36)}" r="${f1(ir * 0.13)}" fill="#fff" opacity=".85"/>
      </g>
      <ellipse cx="${cx}" cy="${cy - ry * 0.9}" rx="${rx}" ry="${ry * 0.35}" fill="#3a4a66" opacity=".12"/>
      <ellipse class="cg-lid" cx="${cx}" cy="${cy}" rx="${rx + 2}" ry="${ry + 2}" fill="${lid}" stroke="${lidLine || line}" stroke-width="${sw * 0.8}"/>
    </g>
    <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${line}" stroke-width="${sw}"/>
    ${lash}
  </g>
  <path class="cg-eye-happy" d="M${f1(cx - rx * 0.78)} ${f1(cy + ry * 0.2)} Q${cx} ${f1(cy - ry * 0.95)} ${f1(cx + rx * 0.78)} ${f1(cy + ry * 0.2)}" fill="none" stroke="${line}" stroke-width="${sw * 1.9}" stroke-linecap="round"/>
</g>`;
}

// mouth set (one group per mood, toggled by CSS)
function mouths(c, cx, cy, w, { line, inside = '#5e1624', tongue = '#ff7d8e', sw = 4, teeth = true, smile = 0.32 } = {}) {
  const d = w * 0.55;
  const ins = c.lin('mouthIn', [[0, inside], [1, '#2a0710']]);
  const D = (W, Dp) => `M${f1(cx - W / 2)} ${cy} Q${cx} ${f1(cy + W * 0.08)} ${f1(cx + W / 2)} ${cy} C${f1(cx + W / 2)} ${f1(cy + Dp)} ${f1(cx - W / 2)} ${f1(cy + Dp)} ${f1(cx - W / 2)} ${cy}Z`;
  const open = (cls, W, Dp) => {
    const clip = c.clip(`mc-${cls}`, `<path d="${D(W, Dp)}"/>`);
    return `<g class="mth mth-${cls}">
      <path d="${D(W, Dp)}" fill="${ins}"/>
      <g clip-path="${clip}">
        ${teeth ? `<path d="M${f1(cx - W * 0.42)} ${cy - 2} L${f1(cx + W * 0.42)} ${cy - 2} L${f1(cx + W * 0.38)} ${f1(cy + W * 0.1)} Q${cx} ${f1(cy + W * 0.16)} ${f1(cx - W * 0.38)} ${f1(cy + W * 0.1)}Z" fill="#fff"/>` : ''}
        <ellipse cx="${cx}" cy="${f1(cy + Dp * 0.8)}" rx="${f1(W * 0.3)}" ry="${f1(Dp * 0.32)}" fill="${tongue}"/>
        <path d="M${cx} ${f1(cy + Dp * 0.6)} L${cx} ${f1(cy + Dp * 0.78)}" stroke="#c94a5c" stroke-width="2" stroke-linecap="round"/>
      </g>
      <path d="${D(W, Dp)}" fill="none" stroke="${line}" stroke-width="${sw}" stroke-linejoin="round"/>
    </g>`;
  };
  const tw = w * 0.72, tdp = d * 0.85;
  const talkD = `M${f1(cx - tw / 2)} ${cy} Q${cx} ${f1(cy - 3)} ${f1(cx + tw / 2)} ${cy} C${f1(cx + tw / 2)} ${f1(cy + tdp)} ${f1(cx - tw / 2)} ${f1(cy + tdp)} ${f1(cx - tw / 2)} ${cy}Z`;
  const tclip = c.clip('mc-talk', `<path d="${talkD}"/>`);
  const sR = w * 0.2;
  const sclip = c.clip('mc-sur', `<ellipse cx="${cx}" cy="${f1(cy + w * 0.2)}" rx="${f1(sR)}" ry="${f1(sR * 1.3)}"/>`);
  const S = `fill="none" stroke="${line}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"`;
  return `
  <g class="mth mth-idle"><path d="M${f1(cx - w / 2)} ${cy} Q${cx} ${f1(cy + w * smile)} ${f1(cx + w / 2)} ${cy}" ${S}/>
    <path d="M${f1(cx - w / 2 - 3)} ${cy - 3} q2 4 5 3 M${f1(cx + w / 2 + 3)} ${cy - 3} q-2 4 -5 3" ${S} stroke-width="${sw * 0.6}"/></g>
  ${open('happy', w, d)}
  ${open('celebrate', w * 1.22, d * 1.35)}
  <g class="mth mth-sad"><path d="M${f1(cx - w * 0.4)} ${f1(cy + w * 0.2)} Q${cx} ${f1(cy - w * 0.16)} ${f1(cx + w * 0.4)} ${f1(cy + w * 0.2)}" ${S}/></g>
  <g class="mth mth-thinking"><path d="M${f1(cx - w * 0.32)} ${f1(cy + w * 0.08)} Q${f1(cx - w * 0.08)} ${f1(cy - w * 0.05)} ${f1(cx + w * 0.08)} ${f1(cy + w * 0.05)} T${f1(cx + w * 0.36)} ${f1(cy - w * 0.06)}" ${S}/></g>
  <g class="mth mth-surprised">
    <ellipse cx="${cx}" cy="${f1(cy + w * 0.2)}" rx="${f1(sR)}" ry="${f1(sR * 1.3)}" fill="${ins}"/>
    <g clip-path="${sclip}"><ellipse cx="${cx}" cy="${f1(cy + w * 0.2 + sR)}" rx="${f1(sR * 0.8)}" ry="${f1(sR * 0.55)}" fill="${tongue}"/></g>
    <ellipse cx="${cx}" cy="${f1(cy + w * 0.2)}" rx="${f1(sR)}" ry="${f1(sR * 1.3)}" fill="none" stroke="${line}" stroke-width="${sw}"/>
  </g>
  <g class="mth mth-talking"><g class="cg-talk">
    <path d="${talkD}" fill="${ins}"/>
    <g clip-path="${tclip}"><ellipse cx="${cx}" cy="${f1(cy + tdp * 0.85)}" rx="${f1(tw * 0.3)}" ry="${f1(tdp * 0.35)}" fill="${tongue}"/>
    ${teeth ? `<rect x="${f1(cx - tw * 0.4)}" y="${cy - 4}" width="${f1(tw * 0.8)}" height="${f1(tw * 0.12 + 4)}" fill="#fff"/>` : ''}</g>
    <path d="${talkD}" fill="none" stroke="${line}" stroke-width="${sw}" stroke-linejoin="round"/>
  </g></g>`;
}

// little brass button with thread holes
const button = (x, y, r, fill, line) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${line}" stroke-width="1.6"/><circle cx="${x - r * 0.3}" cy="${y}" r="${r * 0.16}" fill="${line}"/><circle cx="${x + r * 0.3}" cy="${y}" r="${r * 0.16}" fill="${line}"/><path d="M${f1(x - r * 0.5)} ${f1(y - r * 0.55)} q${f1(r * 0.4)} ${f1(-r * 0.3)} ${f1(r * 0.9)} 0" stroke="#fff" stroke-opacity=".6" stroke-width="1.2" fill="none"/>`;

// bird talons
function talons(x, y, fill, line) {
  const toe = (tx, ty, a) => `<g transform="rotate(${a} ${tx} ${ty})"><ellipse cx="${tx}" cy="${ty}" rx="7" ry="11" fill="${fill}" stroke="${line}" stroke-width="2.4"/><path d="M${tx - 3} ${ty + 9} Q${tx} ${ty + 18} ${tx + 3} ${ty + 9}" fill="#2b2118" stroke="${line}" stroke-width="1.2"/></g>`;
  return toe(x - 13, y, 28) + toe(x + 13, y, -28) + toe(x, y + 2, 0);
}

// sample a cubic bezier and build a tapered, outlined tentacle with suckers
function tentacle(p, w0, w1, { fill, under, line, sucker, ring, flipSide = false }) {
  const N = 30, A = [], B = [], suck = [];
  const pt = (t) => {
    const u = 1 - t;
    return [
      u * u * u * p[0][0] + 3 * u * u * t * p[1][0] + 3 * u * t * t * p[2][0] + t * t * t * p[3][0],
      u * u * u * p[0][1] + 3 * u * u * t * p[1][1] + 3 * u * t * t * p[2][1] + t * t * t * p[3][1],
    ];
  };
  const U = [], V = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const [x, y] = pt(t);
    const [x2, y2] = pt(Math.min(1, t + 0.01));
    const [x1, y1] = pt(Math.max(0, t - 0.01));
    let tx = x2 - x1, ty = y2 - y1; const len = Math.hypot(tx, ty) || 1; tx /= len; ty /= len;
    const nx = -ty, ny = tx;
    const w = (w0 + (w1 - w0) * Math.pow(t, 0.9)) / 2;
    A.push([x + nx * w, y + ny * w]); B.push([x - nx * w, y - ny * w]);
    const s = flipSide ? -1 : 1;
    U.push([x + s * nx * w * 0.05, y + s * ny * w * 0.05]); V.push([x - s * nx * w, y - s * ny * w]);
    if (i % 3 === 2 && t < 0.92) suck.push([x - s * nx * w * 0.5, y - s * ny * w * 0.5, Math.max(2.2, w * 0.36)]);
  }
  const poly = (P, Q) => 'M' + [...P, ...Q.slice().reverse()].map((q) => `${f1(q[0])} ${f1(q[1])}`).join(' L') + 'Z';
  const [ex, ey] = pt(1);
  return `<path d="${poly(A, B)}" fill="${fill}" stroke="${line}" stroke-width="3.2" stroke-linejoin="round"/>
    <circle cx="${f1(ex)}" cy="${f1(ey)}" r="${f1(w1 / 2)}" fill="${fill}" stroke="${line}" stroke-width="3"/>
    <path d="${poly(U, V)}" fill="${under}" opacity=".9"/>
    ${suck.map(([x, y, r]) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${sucker}" stroke="${ring}" stroke-width="1.3"/><circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r * 0.42)}" fill="${ring}" opacity=".6"/>`).join('')}`;
}

/* ------------------------------------------------------------------ */
/* mood effects (shared)                                               */
/* ------------------------------------------------------------------ */

function sparkle(x, y, s, d, fill = '#fff3a0', line = '#f0a800') {
  return `<path class="fx-twinkle" style="animation-delay:${d}s" d="M${x} ${y - s} Q${f1(x + s * 0.18)} ${f1(y - s * 0.18)} ${x + s} ${y} Q${f1(x + s * 0.18)} ${f1(y + s * 0.18)} ${x} ${y + s} Q${f1(x - s * 0.18)} ${f1(y + s * 0.18)} ${x - s} ${y} Q${f1(x - s * 0.18)} ${f1(y - s * 0.18)} ${x} ${y - s}Z" fill="${fill}" stroke="${line}" stroke-width="1.6" stroke-linejoin="round"/>`;
}
function star5(cx, cy, r, fill, line) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    d += `${i ? 'L' : 'M'}${f1(cx + Math.cos(a) * rr)} ${f1(cy + Math.sin(a) * rr)} `;
  }
  return `<path d="${d}Z" fill="${fill}" stroke="${line}" stroke-width="2" stroke-linejoin="round"/>`;
}

function effects(c, P, seed) {
  const [tx, ty] = P.top;
  const R = rng(seed);
  const tear = c.lin('tear', [[0, '#d8f4ff'], [1, '#3aa0ff']]);
  const blue = '#1d6fd8';
  const tears = P.eyes.map(([ex, ey], i) => {
    const by = ey + P.eyeR * 0.8, bx = ex + (i ? 6 : -6);
    return `<path class="fx-tear" style="animation-delay:${i * 0.6}s" d="M${bx} ${by} Q${bx + 7} ${by + 12} ${bx + 7} ${by + 17} Q${bx + 7} ${by + 25} ${bx} ${by + 25} Q${bx - 7} ${by + 25} ${bx - 7} ${by + 17} Q${bx - 7} ${by + 12} ${bx} ${by}Z" fill="${tear}" stroke="${blue}" stroke-width="1.6"/>`;
  }).join('');
  let dizzy = '';
  if (P.dizzy) {
    dizzy = `<g transform="translate(${tx} ${ty + 12}) scale(1 .34)"><g class="fx-orbit" style="transform-origin:0px 0px">
      ${[0, 1, 2, 3].map((i) => { const a = (i / 4) * Math.PI * 2; return star5(f1(Math.cos(a) * 78), f1(Math.sin(a) * 78), 15, i % 2 ? '#ffe066' : '#ffb3c7', '#c77700'); }).join('')}
    </g></g>`;
  }
  const bx = P.right, by = ty;
  const confettiCols = ['#ff4d6d', '#ffd166', '#06d6a0', '#118ab2', '#9b5de5', '#f15bb5', '#fee440'];
  let confetti = '';
  for (let i = 0; i < 26; i++) {
    const x = f1(15 + R() * 370), y = f1(-30 + R() * 80), col = confettiCols[i % confettiCols.length];
    const dur = (1.6 + R() * 1.4).toFixed(2), del = (-R() * 3).toFixed(2), dx = Math.round(-40 + R() * 80), rot = Math.round(180 + R() * 540);
    const shape = i % 3 === 0
      ? `<circle cx="${x}" cy="${y}" r="5" fill="${col}"/>`
      : `<rect x="${x}" y="${y}" width="${i % 3 === 1 ? 6 : 12}" height="${i % 3 === 1 ? 14 : 6}" rx="1.5" fill="${col}"/>`;
    confetti += `<g class="fx-confetti" style="--dx:${dx}px;--rot:${rot}deg;animation-duration:${dur}s;animation-delay:${del}s">${shape}</g>`;
  }
  const L = P.line;
  return `
  <g class="fx fx-happy">${sparkle(tx - 120, ty + 50, 16, 0)}${sparkle(tx + 125, ty + 30, 20, 0.4)}${sparkle(tx + 95, ty + 105, 11, 0.8)}${sparkle(tx - 95, ty + 120, 9, 1.1)}</g>
  <g class="fx fx-sad">${P.dizzy ? dizzy : tears}${P.dizzy ? '' : `<g class="fx-float"><path d="M${tx + 82} ${ty + 8} q-6 -14 6 -18 q4 -14 18 -8 q12 -6 16 8 q12 4 4 18Z" fill="#9aa7b8" stroke="#5d6b7d" stroke-width="2"/><path d="M${tx + 92} ${ty + 16} l-3 9 M${tx + 104} ${ty + 16} l-3 9 M${tx + 116} ${ty + 16} l-3 9" stroke="#3aa0ff" stroke-width="2.4" stroke-linecap="round"/></g>`}</g>
  <g class="fx fx-thinking"><g class="fx-float">
    <circle cx="${bx - 36}" cy="${by + 74}" r="6" fill="#fff" stroke="${L}" stroke-width="2.4"/>
    <circle cx="${bx - 18}" cy="${by + 48}" r="10" fill="#fff" stroke="${L}" stroke-width="2.4"/>
    <path d="${fluff(bx + 22, by + 2, 30, 9, 0.25)}" fill="#fff" stroke="${L}" stroke-width="2.6"/>
    <text x="${bx + 22}" y="${by + 16}" text-anchor="middle" font-family="Fredoka, system-ui, sans-serif" font-weight="700" font-size="40" fill="#5b6cff">?</text>
  </g></g>
  <g class="fx fx-surprised">
    <g class="fx-pop"><path d="M${tx - 110} ${ty + 20} l8 36 l10 -2 Z" fill="#ff5a36" stroke="${L}" stroke-width="2"/><circle cx="${tx - 98}" cy="${ty + 66}" r="5" fill="#ff5a36" stroke="${L}" stroke-width="2"/>
    <path d="M${tx + 108} ${ty + 22} l-6 36 l10 1 Z" fill="#ff5a36" stroke="${L}" stroke-width="2"/><circle cx="${tx + 106}" cy="${ty + 68}" r="5" fill="#ff5a36" stroke="${L}" stroke-width="2"/>
    <path d="M${tx - 70} ${ty + 4} l-10 -14 M${tx + 70} ${ty + 4} l10 -14 M${tx} ${ty - 8} l0 -16" stroke="${L}" stroke-width="3" stroke-linecap="round"/></g>
  </g>
  <g class="fx fx-celebrate">${confetti}${sparkle(tx - 130, ty + 70, 14, 0.2)}${sparkle(tx + 130, ty + 60, 17, 0.6)}</g>`;
}

/* ------------------------------------------------------------------ */
/* the cast                                                            */
/* ------------------------------------------------------------------ */

const B = {};

/* 1. Professor Atlas Owlington ------------------------------------- */
B.atlas = (c) => {
  const L = '#3a2314';
  const tweed = c.pat('tweed', 10, 10, `<rect width="10" height="10" fill="#6e7a4a"/><path d="M0 10L5 0L10 10" fill="none" stroke="#56613a" stroke-width="1.6"/><path d="M0 0L5 10L10 0" fill="none" stroke="#8a9862" stroke-width=".8" opacity=".7"/><circle cx="2" cy="3" r=".7" fill="#b0b97f" opacity=".7"/><circle cx="7.5" cy="7" r=".6" fill="#3f4826"/>`);
  const feather = c.rad('feather', [[0, '#b8845a'], [0.6, '#875733'], [1, '#55331d']], 0.45, 0.35, 0.7);
  const disc = c.rad('disc', [[0, '#fff7e4'], [0.62, '#f1d7a9'], [1, '#c99a62']], 0.5, 0.45, 0.55);
  const belly = c.lin('belly', [[0, '#fdf3dd'], [1, '#e0c595']]);
  const beak = c.lin('beak', [[0, '#ffdc80'], [0.55, '#f0a531'], [1, '#b26612']]);
  const helm = c.lin('helm', [[0, '#f8eecd'], [0.6, '#dcc791'], [1, '#a88f57']]);
  const brim = c.lin('brim', [[0, '#efe0ae'], [1, '#b39a5e']]);
  const gold = c.lin('gold', [[0, '#fff2ad'], [0.5, '#d9a521'], [1, '#8a6210']], 0, 0, 1, 1);
  const red = c.lin('red', [[0, '#f0625f'], [1, '#a31f1f']]);
  const suede = c.rad('suede', [[0, '#a2734b'], [1, '#5e3a20']]);
  const wood = c.lin('wood', [[0, '#d39556'], [0.5, '#8d5527'], [1, '#5c3315']], 0, 0, 1, 0);
  const parch = c.lin('parch', [[0, '#fff6da'], [1, '#d9bb82']]);
  const shade = SH(c), sheen = SN(c), blush = BLUSH(c);
  const sleeveL = 'M120 222 Q86 240 76 296 Q72 322 84 334 L114 334 Q116 300 132 262Z';
  const chevrons = [256, 280, 304].map((y) => { const w = (44 - ((y - 222) * 30) / 108) * 0.62; return `<path d="M${f1(200 - w)} ${y} L200 ${y + 7} L${f1(200 + w)} ${y}" fill="none" stroke="#c4a068" stroke-width="2.4" stroke-linecap="round"/>`; }).join('');
  const discLines = (cx) => Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return `<path d="M${f1(cx + Math.cos(a) * 44)} ${f1(160 + Math.sin(a) * 44)} L${f1(cx + Math.cos(a) * 54)} ${f1(160 + Math.sin(a) * 54)}" stroke="#d6ad78" stroke-width="1.8" stroke-linecap="round"/>`; }).join('');
  const scallops = [[108, 176], [114, 204], [130, 226], [292, 176], [286, 204], [270, 226], [176, 234], [224, 234]].map(([x, y]) => `<path d="M${x - 9} ${y} Q${x} ${y + 9} ${x + 9} ${y}" fill="none" stroke="#e8c08f" stroke-opacity=".55" stroke-width="2" stroke-linecap="round"/>`).join('');
  const fingers = (m) => [
    'M84 334 Q76 356 90 368 Q96 352 98 336Z', 'M96 336 Q92 362 106 372 Q110 354 108 336Z', 'M106 336 Q110 358 124 362 Q120 346 114 334Z',
  ].map((d) => `<path d="${m ? mx(d) : d}" fill="${feather}" stroke="${L}" stroke-width="2.2" stroke-linejoin="round"/>`).join('');
  const pointer = `<g class="cg-sway" ${o(300, 346)}>
      <path d="M295.3 348.3 L363.7 169.1 L368.3 170.9 L304.7 351.7Z" fill="${wood}" stroke="${L}" stroke-width="2"/>
      <circle cx="366" cy="170" r="4.6" fill="#fff3d6" stroke="${L}" stroke-width="1.8"/>
      <line x1="303.2" y1="341" x2="305.6" y2="334.6" stroke="${gold}" stroke-width="13"/>
    </g>`;
  return {
    line: L,
    origins: { head: [200, 236], armL: [116, 226], armR: [284, 226] },
    vars: '--arm-up:150deg;--arm-think:118deg',
    back: `<path d="M150 356 Q200 398 250 356 L242 384 L222 372 L200 392 L178 372 L158 384Z" fill="${feather}" stroke="${L}" stroke-width="3" stroke-linejoin="round"/>
      ${talons(168, 372, beak, L)}${talons(232, 372, beak, L)}`,
    torso: `
      <ellipse cx="200" cy="290" rx="118" ry="94" fill="${tweed}" stroke="${L}" stroke-width="4.5"/>
      <ellipse cx="200" cy="290" rx="118" ry="94" fill="${shade}"/>
      <path d="M156 222 Q200 236 244 222 L214 330 Q200 352 186 330Z" fill="${belly}" stroke="${L}" stroke-width="3"/>
      ${chevrons}
      <path d="M156 222 L178 290 L150 282 L126 236Z" fill="${tweed}" stroke="${L}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M156 222 L178 290 L150 282 L126 236Z" fill="#000" opacity=".2"/>
      <path d="${mx('M156 222 L178 290 L150 282 L126 236Z')}" fill="${tweed}" stroke="${L}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="${mx('M156 222 L178 290 L150 282 L126 236Z')}" fill="#000" opacity=".2"/>
      <path d="M148 232 L170 284 M${mx('148 232 L170 284')}" stroke="#d3d9a3" stroke-width="1.3" stroke-dasharray="3 3" fill="none"/>
      <path d="M124 262 L130 248 L136 260 L142 250 L148 259 L150 266 L122 270Z" fill="${red}" stroke="${L}" stroke-width="1.5"/>
      <path d="M116 264 L152 259 L153 268 L117 273Z" fill="#000" opacity=".22"/>
      <path d="M112 330 L150 334 L149 344 L113 340Z" fill="#000" opacity=".22"/>
      <path d="${mx('M112 330 L150 334 L149 344 L113 340Z')}" fill="#000" opacity=".22"/>
      ${button(228, 300, 6, gold, L)}${button(222, 324, 6, gold, L)}
      <path d="M100 330 Q200 396 300 330" fill="none" stroke="#d3d9a3" stroke-opacity=".6" stroke-width="1.3" stroke-dasharray="4 3"/>
      <ellipse cx="160" cy="250" rx="30" ry="18" fill="${sheen}" opacity=".35"/>`,
    head: `
      <path d="M132 100 Q100 78 86 28 Q116 50 128 44 Q134 66 162 86Z" fill="${feather}" stroke="${L}" stroke-width="3" stroke-linejoin="round"/>
      <path d="${mx('M132 100 Q100 78 86 28 Q116 50 128 44 Q134 66 162 86Z')}" fill="${feather}" stroke="${L}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M118 80 Q104 60 96 42 M${mx('118 80 Q104 60 96 42')}" stroke="#d9a877" stroke-width="2" fill="none" stroke-linecap="round"/>
      <ellipse cx="200" cy="154" rx="110" ry="90" fill="${feather}" stroke="${L}" stroke-width="4.5"/>
      <ellipse cx="200" cy="154" rx="110" ry="90" fill="${shade}"/>
      ${scallops}
      <circle cx="158" cy="160" r="58" fill="${disc}" stroke="#9c6b3e" stroke-width="3"/>
      <circle cx="242" cy="160" r="58" fill="${disc}" stroke="#9c6b3e" stroke-width="3"/>
      ${discLines(158)}${discLines(242)}
      <path d="M184 112 Q200 126 216 112 Q212 160 200 178 Q188 160 184 112Z" fill="${feather}"/>
      <ellipse cx="114" cy="206" rx="17" ry="9" fill="${blush}"/><ellipse cx="286" cy="206" rx="17" ry="9" fill="${blush}"/>
      ${eye(c, 'l', { cx: 158, cy: 160, rx: 36, ry: 36, iris: ['#ffe58a', '#f39b0c', '#b35d00'], ir: 25, pr: 12.5, lid: '#8b5a36', line: L })}
      ${eye(c, 'r', { cx: 242, cy: 160, rx: 36, ry: 36, iris: ['#ffe58a', '#f39b0c', '#b35d00'], ir: 25, pr: 12.5, lid: '#8b5a36', line: L })}
      <g>
        <circle cx="158" cy="160" r="42" fill="#dff1ff" fill-opacity=".1" stroke="${gold}" stroke-width="5"/>
        <circle cx="242" cy="160" r="42" fill="#dff1ff" fill-opacity=".1" stroke="${gold}" stroke-width="5"/>
        <path d="M128 146 Q132 128 148 124 M212 146 Q216 128 232 124" stroke="#fff" stroke-opacity=".75" stroke-width="3.2" fill="none" stroke-linecap="round"/>
        <path d="M192 150 Q200 140 208 150" stroke="${gold}" stroke-width="4.5" fill="none"/>
        <path d="M116 158 L98 150 M284 158 L302 150" stroke="${gold}" stroke-width="4" stroke-linecap="round"/>
      </g>
      <path d="M184 188 Q200 240 216 188Z" fill="#5e1a22"/>
      <g class="cg-jaw" ${o(200, 206)}><path d="M188 206 Q200 234 212 206 Q200 215 188 206Z" fill="${beak}" stroke="${L}" stroke-width="2.6" stroke-linejoin="round"/></g>
      <path d="M182 182 Q200 170 218 182 Q216 206 200 228 Q184 206 182 182Z" fill="${beak}" stroke="${L}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M190 185 Q196 179 205 181" stroke="#fff" stroke-opacity=".7" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <circle cx="194" cy="188" r="1.8" fill="${L}"/><circle cx="206" cy="188" r="1.8" fill="${L}"/>
      <ellipse cx="200" cy="104" rx="96" ry="9" fill="#000" opacity=".18"/>
      <g class="cg-sway" ${o(262, 86)}>
        <path d="M258 90 C270 54 296 26 326 6 C322 40 300 70 258 90Z" fill="${red}" stroke="${L}" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M258 90 C280 60 300 34 326 6 M276 62 l-8 -6 M286 48 l-7 -7 M298 34 l-6 -8 M282 62 l8 2 M294 48 l8 1 M306 32 l7 0" stroke="#7d1414" stroke-width="1.5" fill="none" stroke-linecap="round"/>
      </g>
      <path d="M112 92 Q114 22 200 18 Q286 22 288 92Z" fill="${helm}" stroke="${L}" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M112 92 Q114 22 200 18 Q286 22 288 92Z" fill="${shade}"/>
      <path d="M200 20 Q166 48 156 90 M200 20 Q234 48 244 90 M200 20 L200 90" stroke="#b39b63" stroke-width="2" fill="none"/>
      <ellipse cx="166" cy="44" rx="26" ry="12" fill="${sheen}" opacity=".7" transform="rotate(-24 166 44)"/>
      <circle cx="200" cy="20" r="7" fill="${helm}" stroke="${L}" stroke-width="2.5"/>
      <path d="M114 80 Q200 96 286 80 L287 92 Q200 108 113 92Z" fill="#5a4330" stroke="${L}" stroke-width="1.6"/>
      <ellipse cx="200" cy="93" rx="116" ry="16" fill="${brim}" stroke="${L}" stroke-width="3.5"/>
      <ellipse cx="200" cy="93" rx="107" ry="11.5" fill="none" stroke="#fff6d8" stroke-opacity=".7" stroke-width="1.2" stroke-dasharray="4 3"/>
      <path d="M116 132 Q148 104 190 118 Q186 127 178 125 Q148 116 122 140Z" class="cg-brow-l" ${o(152, 120)} fill="#4e2e19" stroke="${L}" stroke-width="2" stroke-linejoin="round"/>
      <path d="${mx('M116 132 Q148 104 190 118 Q186 127 178 125 Q148 116 122 140Z')}" class="cg-brow-r" ${o(248, 120)} fill="#4e2e19" stroke="${L}" stroke-width="2" stroke-linejoin="round"/>`,
    front: `
      <path d="M200 244 L168 228 Q160 244 168 260Z" fill="${red}" stroke="${L}" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="${mx('M200 244 L168 228 Q160 244 168 260Z')}" fill="${red}" stroke="${L}" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M186 238 L176 236 M186 250 L176 254 M214 238 L224 236 M214 250 L224 254" stroke="#7a1515" stroke-width="1.5"/>
      <circle cx="176" cy="243" r="2.3" fill="#fff1d6"/><circle cx="174" cy="252" r="2" fill="#fff1d6"/><circle cx="226" cy="243" r="2.3" fill="#fff1d6"/><circle cx="227" cy="252" r="2" fill="#fff1d6"/>
      <rect x="190" y="234" width="20" height="20" rx="6" fill="${red}" stroke="${L}" stroke-width="2.5"/>
      <path d="M194 238 Q200 236 206 238" stroke="#fff" stroke-opacity=".6" stroke-width="2" fill="none"/>`,
    armL: `
      <path d="${sleeveL}" fill="${tweed}" stroke="${L}" stroke-width="4" stroke-linejoin="round"/>
      <path d="${sleeveL}" fill="${shade}"/>
      <ellipse cx="94" cy="290" rx="12" ry="19" transform="rotate(12 94 290)" fill="${suede}" stroke="${L}" stroke-width="2"/>
      <ellipse cx="94" cy="290" rx="9" ry="15.5" transform="rotate(12 94 290)" fill="none" stroke="#d9b48a" stroke-width="1.2" stroke-dasharray="2.4 2"/>
      <path d="M82 323 L117 323 L115 337 L84 337Z" fill="#4f5a32" stroke="${L}" stroke-width="2"/>
      <g transform="rotate(-18 100 352)">
        <rect x="56" y="342" width="86" height="22" rx="11" fill="${parch}" stroke="${L}" stroke-width="2.5"/>
        <path d="M70 348 q8 6 16 0 t16 2 M74 357 q10 -4 22 2" stroke="#4f86b8" stroke-width="1.5" fill="none"/>
        <rect x="104" y="341" width="8" height="24" fill="${red}" stroke="${L}" stroke-width="1.4"/>
        <ellipse cx="58" cy="353" rx="5" ry="11" fill="#ead39f" stroke="${L}" stroke-width="1.6"/>
        <path d="M58 348 q3 5 0 9 q-2 -3 0 -5" stroke="#a88a55" stroke-width="1.2" fill="none"/>
      </g>
      ${fingers(false)}`,
    armR: `
      <path d="${mx(sleeveL)}" fill="${tweed}" stroke="${L}" stroke-width="4" stroke-linejoin="round"/>
      <path d="${mx(sleeveL)}" fill="${shade}"/>
      <ellipse cx="306" cy="290" rx="12" ry="19" transform="rotate(-12 306 290)" fill="${suede}" stroke="${L}" stroke-width="2"/>
      <ellipse cx="306" cy="290" rx="9" ry="15.5" transform="rotate(-12 306 290)" fill="none" stroke="#d9b48a" stroke-width="1.2" stroke-dasharray="2.4 2"/>
      <path d="${mx('M82 323 L117 323 L115 337 L84 337Z')}" fill="#4f5a32" stroke="${L}" stroke-width="2"/>
      ${pointer}
      ${fingers(true)}`,
    fx: { top: [200, 30], eyes: [[158, 160], [242, 160]], eyeR: 36, right: 318 },
    shadow: [200, 386, 120],
  };
};

/* 2. Globby ---------------------------------------------------------- */
B.globby = (c) => {
  const L = '#0d3463';
  const ocean = c.rad('ocean', [[0, '#a8f2ff'], [0.4, '#45b8f2'], [0.82, '#1665c4'], [1, '#0a3a84']], 0.38, 0.32, 0.78);
  const land = c.lin('land', [[0, '#b3ec6b'], [0.5, '#56b84e'], [1, '#2c7a32']]);
  const sand = '#e8c66a';
  const brass = c.lin('brass', [[0, '#fff0a0'], [0.5, '#d8a21f'], [1, '#7f5a0c']], 0, 0, 1, 1);
  const navy = c.lin('navy', [[0, '#3474c4'], [1, '#173f80']]);
  const shoe = c.lin('shoe', [[0, '#ff6b6b'], [1, '#b81d2a']]);
  const night = c.rad('night', [[0.55, '#061a3f', 0], [1, '#061a3f', 0.55]], 0.34, 0.3, 0.8);
  const sheen = SN(c), blush = BLUSH(c);
  const clip = c.clip('sphere', '<circle cx="200" cy="200" r="123"/>');
  const leg = (x) => `<path d="M${x - 11} 312 L${x - 11} 360 Q${x} 368 ${x + 11} 360 L${x + 11} 312Z" fill="${navy}" stroke="${L}" stroke-width="3"/>`;
  const sneaker = (x, s) => `<path d="M${x - 22 * s} 370 Q${x - 24 * s} 354 ${x - 4 * s} 354 Q${x + 18 * s} 354 ${x + 26 * s} 372 Q${x + 26 * s} 382 ${x + 14 * s} 382 L${x - 18 * s} 382 Q${x - 24 * s} 380 ${x - 22 * s} 370Z" fill="${shoe}" stroke="${L}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M${x - 22 * s} 374 L${x + 26 * s} 374" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
      <path d="M${x + 8 * s} 362 Q${x + 18 * s} 364 ${x + 22 * s} 372" fill="#fff" stroke="${L}" stroke-width="1.5"/>
      <path d="M${x - 4 * s} 358 l${6 * s} 6 M${x + 2 * s} 356 l${6 * s} 6" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`;
  const glove = (x, y) => `<circle cx="${x}" cy="${y}" r="16" fill="#fff" stroke="${L}" stroke-width="3"/><path d="M${x - 8} ${y - 4} q4 -4 8 0" stroke="#c9d4e6" stroke-width="2" fill="none"/><ellipse cx="${x + (x < 200 ? 12 : -12)}" cy="${y - 10}" rx="6" ry="8" fill="#fff" stroke="${L}" stroke-width="2.6"/>`;
  const armD = 'M96 216 Q64 222 52 256 Q50 268 62 272 Q76 272 78 258 Q84 242 104 236Z';
  return {
    line: L,
    origins: { head: [200, 320], armL: [98, 226], armR: [302, 226] },
    vars: '--arm-up:100deg;--arm-happy:22deg;--arm-think:95deg;--arm-out:40deg',
    dizzy: true,
    back: `${leg(172)}${leg(228)}${sneaker(166, -1)}${sneaker(234, 1)}`,
    torso: '',
    head: `
      <path d="M232 90 L248 62" stroke="${brass}" stroke-width="9" stroke-linecap="round"/>
      <circle cx="250" cy="58" r="10" fill="${brass}" stroke="${L}" stroke-width="2.6"/>
      <circle cx="247" cy="55" r="3" fill="#fff" opacity=".8"/>
      <circle cx="200" cy="200" r="125" fill="${ocean}" stroke="${L}" stroke-width="4.5"/>
      <g clip-path="${clip}">
        <g class="cg-spin">
        <path d="M92 112 Q120 92 150 98 Q170 104 172 122 Q160 130 150 146 Q138 160 140 176 Q128 172 118 160 Q104 150 96 136 Q86 124 92 112Z" fill="${land}" stroke="#2b6b2d" stroke-width="2"/>
        <path d="M140 176 Q150 186 156 196 Q150 198 144 190Z" fill="${land}" stroke="#2b6b2d" stroke-width="1.6"/>
        <path d="M150 200 Q172 196 186 214 Q194 232 182 254 Q170 276 162 300 Q154 296 154 276 Q150 252 142 232 Q138 212 150 200Z" fill="${land}" stroke="#2b6b2d" stroke-width="2"/>
        <path d="M176 84 Q196 78 206 88 Q200 100 186 102 Q174 96 176 84Z" fill="#eef7ff" stroke="#9cc3e0" stroke-width="1.6"/>
        <path d="M222 108 Q236 96 254 100 Q262 110 256 120 Q248 128 236 130 Q226 124 222 108Z" fill="${land}" stroke="#2b6b2d" stroke-width="2"/>
        <path d="M240 92 Q248 80 258 84 Q256 96 248 100Z" fill="${land}" stroke="#2b6b2d" stroke-width="1.6"/>
        <path d="M226 140 Q252 132 274 142 Q290 156 286 178 Q280 204 266 226 Q256 244 246 246 Q238 230 236 210 Q222 196 216 176 Q214 154 226 140Z" fill="${land}" stroke="#2b6b2d" stroke-width="2"/>
        <ellipse cx="254" cy="156" rx="20" ry="9" fill="${sand}" opacity=".9"/>
        <path d="M268 96 Q300 90 322 118 L330 160 Q306 150 290 136 Q272 120 268 96Z" fill="${land}" stroke="#2b6b2d" stroke-width="2"/>
        <path d="M296 250 Q312 244 318 256 Q310 268 296 262Z" fill="${land}" stroke="#2b6b2d" stroke-width="1.6"/>
        <path d="M70 310 Q200 346 330 310 L330 340 L70 340Z" fill="#f4fbff" stroke="#9cc3e0" stroke-width="2"/>
        <path d="M120 84 Q200 62 280 84 L280 60 L120 60Z" fill="#f4fbff" opacity=".85"/>
        </g>
        <path d="M75 200 Q200 232 325 200" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="2"/>
        <path d="M88 140 Q200 166 312 140 M88 262 Q200 290 312 262" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="1.6"/>
        <ellipse cx="200" cy="200" rx="62" ry="125" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.6"/>
        <ellipse cx="200" cy="200" rx="108" ry="125" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="1.6"/>
        <g class="cg-clouds">
          <path d="M96 236 q18 -10 36 0 q14 -8 28 4 M250 290 q14 -8 30 0 q12 -6 22 4 M262 120 q12 -8 26 0" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="7" stroke-linecap="round"/>
        </g>
        <circle cx="200" cy="200" r="125" fill="${night}"/>
        <ellipse cx="136" cy="108" rx="50" ry="26" fill="${sheen}" transform="rotate(-32 136 108)"/>
        <circle cx="112" cy="134" r="6" fill="#fff" opacity=".7"/>
        <path d="M300 250 Q290 296 244 318" fill="none" stroke="#9ff3ff" stroke-opacity=".55" stroke-width="5" stroke-linecap="round"/>
      </g>
      <ellipse cx="116" cy="244" rx="20" ry="11" fill="${blush}"/><ellipse cx="284" cy="244" rx="20" ry="11" fill="${blush}"/>
      ${eye(c, 'l', { cx: 156, cy: 180, rx: 38, ry: 46, iris: ['#9ff0ff', '#2a8ad8', '#0c3f8a'], ir: 27, pr: 14, lid: '#2f8fd8', line: L, sw: 3.5 })}
      ${eye(c, 'r', { cx: 244, cy: 180, rx: 38, ry: 46, iris: ['#9ff0ff', '#2a8ad8', '#0c3f8a'], ir: 27, pr: 14, lid: '#2f8fd8', line: L, sw: 3.5 })}
      <path class="cg-brow-l" ${o(156, 120)} d="M126 126 Q154 106 186 120" fill="none" stroke="${L}" stroke-width="9" stroke-linecap="round"/>
      <path class="cg-brow-r" ${o(244, 120)} d="${mx('M126 126 Q154 106 186 120')}" fill="none" stroke="${L}" stroke-width="9" stroke-linecap="round"/>
      ${mouths(c, 200, 252, 58, { line: L })}`,
    armL: `<path d="${armD}" fill="${navy}" stroke="${L}" stroke-width="3" stroke-linejoin="round"/>${glove(60, 266)}`,
    armR: `<path d="${mx(armD)}" fill="${navy}" stroke="${L}" stroke-width="3" stroke-linejoin="round"/>${glove(340, 266)}`,
    fx: { top: [200, 48], eyes: [[156, 180], [244, 180]], eyeR: 44, right: 318, dizzy: true },
    shadow: [200, 386, 90],
  };
};

/* 3. Penny Penguin --------------------------------------------------- */
B.penny = (c) => {
  const L = '#121c33';
  const navy = c.rad('navy', [[0, '#55688f'], [0.55, '#283756'], [1, '#111a2e']], 0.4, 0.3, 0.75);
  const white = c.lin('white', [[0, '#ffffff'], [0.6, '#eef3fa'], [1, '#c8d5e6']]);
  const beak = c.lin('beak', [[0, '#ffc15e'], [1, '#e8741c']]);
  const muff = c.rad('muff', [[0, '#ffe0ec'], [0.6, '#ff8fbf'], [1, '#d94b90']], 0.4, 0.35, 0.7);
  const stripes = c.pat('stripes', 22, 22, `<rect width="22" height="22" fill="#e03a3a"/><rect width="8" height="22" fill="#fff4f0"/><rect x="8" width="2" height="22" fill="#b52525"/>`, 'patternTransform="rotate(28)"');
  const shade = SH(c), sheen = SN(c), blush = BLUSH(c);
  const flip = 'M108 236 Q68 270 64 336 Q86 332 102 308 Q116 286 120 262Z';
  const foot = 'M150 372 Q166 360 188 372 Q192 386 168 388 Q146 388 150 372Z';
  const fringe = Array.from({ length: 5 }, (_, i) => `<path d="M${252 + i * 6} ${336 - i * 1.5} l2 10" stroke="${i % 2 ? '#fff4f0' : '#e03a3a'}" stroke-width="3" stroke-linecap="round"/>`).join('');
  return {
    line: L,
    origins: { head: [200, 236], armL: [112, 242], armR: [288, 242] },
    vars: '--arm-up:135deg;--arm-think:120deg',
    back: `<path d="${foot}" fill="${beak}" stroke="${L}" stroke-width="3"/><path d="${mx(foot)}" fill="${beak}" stroke="${L}" stroke-width="3"/>
      <path d="M160 378 l4 8 M172 376 l2 10 M240 378 l-4 8 M228 376 l-2 10" stroke="#b5560f" stroke-width="2" stroke-linecap="round"/>`,
    torso: `
      <path d="M200 186 C282 186 306 258 304 300 C302 354 262 384 200 384 C138 384 98 354 96 300 C94 258 118 186 200 186Z" fill="${navy}" stroke="${L}" stroke-width="4.5"/>
      <path d="M200 214 C252 214 272 262 270 304 C268 348 240 374 200 374 C160 374 132 348 130 304 C128 262 148 214 200 214Z" fill="${white}"/>
      <path d="M200 214 C252 214 272 262 270 304 C268 348 240 374 200 374 C160 374 132 348 130 304 C128 262 148 214 200 214Z" fill="${shade}" opacity=".7"/>
      <ellipse cx="176" cy="290" rx="26" ry="40" fill="${sheen}" opacity=".5"/>`,
    head: `
      <circle cx="200" cy="150" r="96" fill="${navy}" stroke="${L}" stroke-width="4.5"/>
      <ellipse cx="162" cy="96" rx="34" ry="18" fill="${sheen}" opacity=".45" transform="rotate(-25 162 96)"/>
      <path d="M200 116 C222 92 270 96 274 142 C278 184 246 212 200 214 C154 212 122 184 126 142 C130 96 178 92 200 116Z" fill="${white}" stroke="${L}" stroke-width="2"/>
      <ellipse cx="150" cy="192" rx="17" ry="10" fill="${blush}"/><ellipse cx="250" cy="192" rx="17" ry="10" fill="${blush}"/>
      ${eye(c, 'l', { cx: 170, cy: 152, rx: 21, ry: 25, iris: ['#7f93c4', '#25335c', '#0d1326'], ir: 16, pr: 9.5, lid: '#dfe6f0', line: L, lashes: true })}
      ${eye(c, 'r', { cx: 230, cy: 152, rx: 21, ry: 25, iris: ['#7f93c4', '#25335c', '#0d1326'], ir: 16, pr: 9.5, lid: '#dfe6f0', line: L, lashes: true })}
      <path class="cg-brow-l" ${o(170, 117)} d="M156 120 Q170 110 186 117" fill="none" stroke="${L}" stroke-width="5" stroke-linecap="round"/>
      <path class="cg-brow-r" ${o(230, 117)} d="${mx('M156 120 Q170 110 186 117')}" fill="none" stroke="${L}" stroke-width="5" stroke-linecap="round"/>
      <path d="M184 194 Q200 226 216 194Z" fill="#5e1a22"/>
      <g class="cg-jaw" ${o(200, 196)}><path d="M189 196 Q200 214 211 196 Q200 202 189 196Z" fill="${beak}" stroke="${L}" stroke-width="2.4" stroke-linejoin="round"/></g>
      <path d="M184 184 Q200 174 216 184 Q210 198 200 206 Q190 198 184 184Z" fill="${beak}" stroke="${L}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M190 185 Q196 181 203 182" stroke="#fff" stroke-opacity=".7" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M104 150 Q100 50 200 46 Q300 50 296 150" fill="none" stroke="${L}" stroke-width="13"/>
      <path d="M104 150 Q100 50 200 46 Q300 50 296 150" fill="none" stroke="#ff7fb2" stroke-width="8"/>
      <path d="M116 110 Q124 64 196 54" fill="none" stroke="#ffd0e3" stroke-width="2.4" stroke-linecap="round"/>
      <path d="${fluff(102, 156, 30, 11, 0.2)}" fill="${muff}" stroke="${L}" stroke-width="3"/>
      <path d="${fluff(298, 156, 30, 11, 0.2, 0.3)}" fill="${muff}" stroke="${L}" stroke-width="3"/>
      <circle cx="94" cy="146" r="9" fill="#fff" opacity=".5"/><circle cx="290" cy="146" r="9" fill="#fff" opacity=".5"/>`,
    front: `
      <path d="M112 226 Q200 268 288 226 Q298 240 292 258 Q200 300 108 258 Q102 240 112 226Z" fill="${stripes}" stroke="${L}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M112 226 Q200 268 288 226 Q298 240 292 258 Q200 300 108 258 Q102 240 112 226Z" fill="${shade}"/>
      <path d="M244 258 L274 334 Q262 344 246 340 L226 270Z" fill="${stripes}" stroke="${L}" stroke-width="3" stroke-linejoin="round"/>
      ${fringe}
      <ellipse cx="238" cy="264" rx="17" ry="13" fill="${stripes}" stroke="${L}" stroke-width="3"/>
      <ellipse cx="234" cy="260" rx="6" ry="4" fill="#fff" opacity=".5"/>`,
    armL: `<path d="${flip}" fill="${navy}" stroke="${L}" stroke-width="4" stroke-linejoin="round"/><path d="M104 260 Q86 286 80 318" stroke="#7d8fb5" stroke-opacity=".6" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    armR: `<path d="${mx(flip)}" fill="${navy}" stroke="${L}" stroke-width="4" stroke-linejoin="round"/><path d="${mx('M104 260 Q86 286 80 318')}" stroke="#7d8fb5" stroke-opacity=".6" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    fx: { top: [200, 40], eyes: [[170, 152], [230, 152]], eyeR: 25, right: 312 },
    shadow: [200, 388, 100],
  };
};

/* 4. Kåre Älg -------------------------------------------------------- */
B.kare = (c) => {
  const L = '#2b1a10';
  const fur = c.rad('fur', [[0, '#a87a52'], [0.6, '#7a5234'], [1, '#4c301c']], 0.45, 0.35, 0.7);
  const muz = c.lin('muz', [[0, '#96694a'], [1, '#5a3b25']]);
  const ant = c.lin('ant', [[0, '#f5e7c8'], [0.6, '#d8c193'], [1, '#a68a58']]);
  const knit = c.pat('knit', 10, 10, `<rect width="10" height="10" fill="#2d5aa0"/><path d="M0 2 L5 8 L10 2" fill="none" stroke="#4a78c2" stroke-width="2"/><path d="M0 2 L5 8 L10 2" fill="none" stroke="#1e3f78" stroke-width=".6" transform="translate(0 1.6)"/>`);
  const nord = c.pat('nord', 28, 40, `<rect width="28" height="40" fill="#f3ead6"/><rect y="0" width="28" height="4" fill="#c0392b"/><rect y="36" width="28" height="4" fill="#c0392b"/>
    <path d="M14 8 L20 14 L14 20 L8 14Z" fill="#c0392b"/><path d="M14 11 L17 14 L14 17 L11 14Z" fill="#f3ead6"/>
    <path d="M0 26 L4 30 L0 34 M28 26 L24 30 L28 34" fill="#2d5aa0"/><path d="M7 30 L14 24 L21 30 L14 36Z" fill="none" stroke="#2d5aa0" stroke-width="2"/><circle cx="14" cy="30" r="1.8" fill="#c0392b"/>`, 'x="0" y="270"');
  const zig = c.pat('zig', 16, 14, `<rect width="16" height="14" fill="#f3ead6"/><path d="M0 11 L4 3 L8 11 L12 3 L16 11" fill="none" stroke="#c0392b" stroke-width="2.4"/>`, 'y="340"');
  const cream = '#efe6d2';
  const hoof = '#2f241d';
  const cup = c.lin('cup', [[0, '#ffffff'], [1, '#cfd6e2']], 0, 0, 1, 0);
  const shade = SH(c), sheen = SN(c), blush = BLUSH(c);
  const sweater = 'M120 262 Q112 320 124 364 L276 364 Q288 320 280 262 Q246 238 200 238 Q154 238 120 262Z';
  const sclip = c.clip('sweater', `<path d="${sweater}"/>`);
  const sleeve = 'M128 262 Q96 280 90 336 Q90 350 100 352 L126 352 Q128 318 146 288Z';
  const antler = 'M156 92 Q134 92 112 76 Q92 80 70 66 Q56 56 50 36 Q64 42 72 38 Q70 26 76 14 Q86 30 92 30 Q94 16 104 6 Q110 24 116 26 Q122 14 134 10 Q132 30 138 40 Q146 56 166 74Z';
  const ear = 'M140 112 Q104 92 76 104 Q96 130 140 130Z';
  const earIn = 'M134 116 Q108 104 88 108 Q104 124 134 124Z';
  const ribs = (x0, x1, y0, y1) => { let s = ''; for (let x = x0; x <= x1; x += 5) s += `M${x} ${y0} L${x} ${y1} `; return s; };
  return {
    line: L,
    origins: { head: [200, 250], armL: [130, 268], armR: [270, 268] },
    vars: '--arm-up:150deg;--arm-think:125deg',
    back: `
      <path d="M160 356 L158 380 L184 380 L182 356Z" fill="${fur}" stroke="${L}" stroke-width="3"/><path d="${mx('M160 356 L158 380 L184 380 L182 356Z')}" fill="${fur}" stroke="${L}" stroke-width="3"/>
      <path d="M152 376 Q170 366 190 376 L190 390 L152 390Z" fill="${hoof}" stroke="${L}" stroke-width="2.6"/><path d="${mx('M152 376 Q170 366 190 376 L190 390 L152 390Z')}" fill="${hoof}" stroke="${L}" stroke-width="2.6"/>
      <path d="M171 374 L171 390 M229 374 L229 390" stroke="#000" stroke-width="2"/>`,
    torso: `
      <path d="${sweater}" fill="${knit}" stroke="${L}" stroke-width="4" stroke-linejoin="round"/>
      <g clip-path="${sclip}">
        <rect x="100" y="270" width="200" height="40" fill="${nord}"/>
        <rect x="100" y="340" width="200" height="14" fill="${zig}"/>
        <path d="M100 354 L300 354" stroke="${cream}" stroke-width="2"/>
        <path d="${ribs(122, 278, 354, 366)}" stroke="#1e3f78" stroke-width="1.6"/>
      </g>
      <path d="${sweater}" fill="${shade}"/>
      <path d="M150 246 Q200 270 250 246 L254 262 Q200 290 146 262Z" fill="${cream}" stroke="${L}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="${ribs(154, 246, 252, 270)}" stroke="#c9bb98" stroke-width="1.4"/>`,
    head: `
      <path d="${antler}" fill="${ant}" stroke="${L}" stroke-width="3" stroke-linejoin="round"/>
      <path d="${mx(antler)}" fill="${ant}" stroke="${L}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M150 80 Q120 70 96 52 M140 66 Q130 46 118 34 M${mx('150 80 Q120 70 96 52')} M${mx('140 66 Q130 46 118 34')}" stroke="#b79b67" stroke-width="2" fill="none" stroke-linecap="round"/>
      <g class="cg-ear-l" ${o(138, 120)}><path d="${ear}" fill="${fur}" stroke="${L}" stroke-width="3" stroke-linejoin="round"/><path d="${earIn}" fill="#c9967a"/></g>
      <g class="cg-ear-r" ${o(262, 120)}><path d="${mx(ear)}" fill="${fur}" stroke="${L}" stroke-width="3" stroke-linejoin="round"/><path d="${mx(earIn)}" fill="#c9967a"/></g>
      <ellipse cx="200" cy="130" rx="68" ry="60" fill="${fur}" stroke="${L}" stroke-width="4"/>
      <path d="M182 76 Q190 58 198 72 Q204 56 214 74" fill="${fur}" stroke="${L}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M148 156 Q132 220 160 246 Q200 266 240 246 Q268 220 252 156 Q200 140 148 156Z" fill="${muz}" stroke="${L}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M148 156 Q132 220 160 246 Q200 266 240 246 Q268 220 252 156 Q200 140 148 156Z" fill="${shade}"/>
      <ellipse cx="200" cy="196" rx="38" ry="22" fill="${sheen}" opacity=".35"/>
      <ellipse cx="180" cy="214" rx="9" ry="6" transform="rotate(-24 180 214)" fill="#24140b"/>
      <ellipse cx="220" cy="214" rx="9" ry="6" transform="rotate(24 220 214)" fill="#24140b"/>
      <ellipse cx="156" cy="178" rx="15" ry="9" fill="${blush}"/><ellipse cx="244" cy="178" rx="15" ry="9" fill="${blush}"/>
      ${eye(c, 'l', { cx: 170, cy: 130, rx: 17, ry: 20, iris: ['#c48c52', '#5a3415', '#2a170a'], ir: 13, pr: 7, lid: '#7a5234', line: L })}
      ${eye(c, 'r', { cx: 230, cy: 130, rx: 17, ry: 20, iris: ['#c48c52', '#5a3415', '#2a170a'], ir: 13, pr: 7, lid: '#7a5234', line: L })}
      <path class="cg-brow-l" ${o(168, 104)} d="M148 108 Q166 94 190 102 L188 110 Q166 104 150 116Z" fill="#33200f"/>
      <path class="cg-brow-r" ${o(232, 104)} d="${mx('M148 108 Q166 94 190 102 L188 110 Q166 104 150 116Z')}" fill="#33200f"/>
      ${mouths(c, 200, 236, 42, { line: L })}`,
    armL: `<path d="${sleeve}" fill="${knit}" stroke="${L}" stroke-width="4" stroke-linejoin="round"/><path d="${sleeve}" fill="${shade}"/>
      <rect x="90" y="300" width="50" height="10" fill="${nord}" opacity="0"/>
      <path d="M92 340 L128 340 L127 354 L93 354Z" fill="${cream}" stroke="${L}" stroke-width="2"/>
      <path d="M94 352 Q92 374 110 376 Q126 374 126 352Z" fill="${hoof}" stroke="${L}" stroke-width="2.6"/><path d="M110 360 L110 376" stroke="#000" stroke-width="1.6"/>`,
    armR: `<path d="${mx(sleeve)}" fill="${knit}" stroke="${L}" stroke-width="4" stroke-linejoin="round"/><path d="${mx(sleeve)}" fill="${shade}"/>
      <path d="${mx('M92 340 L128 340 L127 354 L93 354Z')}" fill="${cream}" stroke="${L}" stroke-width="2"/>
      <path d="${mx('M94 352 Q92 374 110 376 Q126 374 126 352Z')}" fill="${hoof}" stroke="${L}" stroke-width="2.6"/>
      <g class="cg-prop">
        <g class="cg-steam"><path d="M296 316 q-7 -10 0 -20 q7 -10 0 -20 M308 318 q-6 -8 0 -16 q6 -8 0 -16" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="3.2" stroke-linecap="round"/></g>
        <path d="M318 334 Q336 334 334 348 Q332 360 316 358" fill="none" stroke="${L}" stroke-width="6"/>
        <path d="M318 334 Q336 334 334 348 Q332 360 316 358" fill="none" stroke="#fff" stroke-width="3"/>
        <path d="M282 326 L320 326 L316 364 Q301 374 286 364Z" fill="${cup}" stroke="${L}" stroke-width="3" stroke-linejoin="round"/>
        <ellipse cx="301" cy="327" rx="19" ry="5" fill="#6b3d1e" stroke="${L}" stroke-width="2"/>
        <ellipse cx="296" cy="326" rx="6" ry="1.6" fill="#c99566"/>
        <path d="M292 350 l5 -6 l9 0 l3 -5 l3 5 l-2 4 l0 8 l-3 0 l0 -5 l-7 0 l0 5 l-3 0Z" fill="#d23b2b"/>
        <path d="M286 334 L288 358" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".9"/>
      </g>`,
    fx: { top: [200, 20], eyes: [[170, 130], [230, 130]], eyeR: 20, right: 318 },
    shadow: [200, 390, 110],
  };
};

/* 5. Matilda the kangaroo -------------------------------------------- */
B.matilda = (c) => {
  const L = '#3d1f0c';
  const fur = c.rad('fur', [[0, '#eeb07a'], [0.6, '#c97a3f'], [1, '#8a4a20']], 0.45, 0.35, 0.72);
  const cream = c.lin('cream', [[0, '#fff1da'], [1, '#ecc995']]);
  const hib = c.pat('hib', 56, 56, `<rect width="56" height="56" fill="#12a39a"/>
    <path d="M6 44 q10 -18 26 -10 q-10 12 -26 10Z M34 10 q12 2 16 14 q-12 0 -16 -14Z" fill="#0b7a72"/>
    <g transform="translate(18 18)"><circle cx="0" cy="-7" r="6" fill="#ff5c8a"/><circle cx="7" cy="-2" r="6" fill="#ff5c8a"/><circle cx="4" cy="6" r="6" fill="#ff5c8a"/><circle cx="-4" cy="6" r="6" fill="#ff5c8a"/><circle cx="-7" cy="-2" r="6" fill="#ff5c8a"/><circle r="3" fill="#ffe066"/></g>
    <g transform="translate(44 40) scale(.7)"><circle cx="0" cy="-7" r="6" fill="#fff4d6"/><circle cx="7" cy="-2" r="6" fill="#fff4d6"/><circle cx="4" cy="6" r="6" fill="#fff4d6"/><circle cx="-4" cy="6" r="6" fill="#fff4d6"/><circle cx="-7" cy="-2" r="6" fill="#fff4d6"/><circle r="3" fill="#ff9f1c"/></g>`);
  const wood = c.lin('wood', [[0, '#e0a463'], [1, '#8a4f22']]);
  const shade = SH(c), sheen = SN(c), blush = BLUSH(c);
  const shirt = 'M138 214 Q118 280 128 342 Q200 358 272 342 Q282 280 262 214 Q232 198 200 198 Q168 198 138 214Z';
  const ear = 'M168 92 Q134 50 140 6 Q174 28 190 84Z';
  const earIn = 'M170 82 Q146 50 148 20 Q168 38 180 78Z';
  const foot = 'M118 372 Q150 358 196 368 Q202 384 186 388 L124 388 Q110 384 118 372Z';
  const sleeve = 'M142 220 Q114 232 106 266 L132 276 Q136 254 156 240Z';
  const fore = 'M110 262 Q100 284 104 300 Q114 306 122 300 Q124 284 132 272Z';
  return {
    line: L,
    origins: { head: [200, 206], armL: [144, 226], armR: [256, 226] },
    vars: '--arm-up:145deg;--arm-think:130deg',
    back: `
      <g class="cg-tail" ${o(240, 346)}><path d="M236 326 Q322 318 374 372 Q382 386 360 388 Q300 382 236 368Z" fill="${fur}" stroke="${L}" stroke-width="3.5" stroke-linejoin="round"/><path d="M250 338 Q310 336 352 366" stroke="#f6c896" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/></g>
      <ellipse cx="156" cy="348" rx="44" ry="32" fill="${fur}" stroke="${L}" stroke-width="3.5"/><ellipse cx="244" cy="348" rx="44" ry="32" fill="${fur}" stroke="${L}" stroke-width="3.5"/>
      <path d="${foot}" fill="${fur}" stroke="${L}" stroke-width="3"/><path d="${mx(foot)}" fill="${fur}" stroke="${L}" stroke-width="3"/>
      <path d="M124 384 l-6 2 M134 386 l-6 3 M${mx('124 384')} l6 2 M${mx('134 386')} l6 3" stroke="${L}" stroke-width="2.4" stroke-linecap="round"/>`,
    torso: `
      <path d="${shirt}" fill="${hib}" stroke="${L}" stroke-width="4" stroke-linejoin="round"/>
      <path d="${shirt}" fill="${shade}"/>
      <path d="M180 202 L200 238 L220 202Z" fill="${cream}"/>
      <path d="M180 202 L200 238 L172 238 L154 212Z" fill="#fffaf0" stroke="${L}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="${mx('M180 202 L200 238 L172 238 L154 212Z')}" fill="#fffaf0" stroke="${L}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M200 238 L200 346" stroke="${L}" stroke-width="2"/>
      ${button(206, 262, 4.5, '#fffaf0', L)}${button(206, 292, 4.5, '#fffaf0', L)}${button(206, 322, 4.5, '#fffaf0', L)}
      <path d="M190 214 Q200 222 210 214" stroke="#fff" stroke-width="3" fill="none"/>
      <path d="M194 218 l6 10 l6 -10" fill="#f4f1e6" stroke="${L}" stroke-width="1.4"/>`,
    head: `
      <g class="cg-ear-l" ${o(178, 88)}><path d="${ear}" fill="${fur}" stroke="${L}" stroke-width="3.5" stroke-linejoin="round"/><path d="${earIn}" fill="#f2a7a0"/></g>
      <g class="cg-ear-r" ${o(222, 88)}><path d="${mx(ear)}" fill="${fur}" stroke="${L}" stroke-width="3.5" stroke-linejoin="round"/><path d="${mx(earIn)}" fill="#f2a7a0"/></g>
      <ellipse cx="200" cy="132" rx="70" ry="64" fill="${fur}" stroke="${L}" stroke-width="4"/>
      <ellipse cx="200" cy="132" rx="70" ry="64" fill="${shade}"/>
      <ellipse cx="176" cy="94" rx="24" ry="12" fill="${sheen}" opacity=".5" transform="rotate(-20 176 94)"/>
      <ellipse cx="200" cy="170" rx="46" ry="34" fill="${cream}" stroke="${L}" stroke-width="2.6"/>
      <ellipse cx="148" cy="160" rx="15" ry="9" fill="${blush}"/><ellipse cx="252" cy="160" rx="15" ry="9" fill="${blush}"/>
      <path d="M186 150 Q200 143 214 150 Q212 161 200 166 Q188 161 186 150Z" fill="#2e170b"/>
      <ellipse cx="195" cy="150" rx="5" ry="2.4" fill="#fff" opacity=".6"/>
      <path d="M200 166 L200 176" stroke="${L}" stroke-width="2.4" stroke-linecap="round"/>
      ${eye(c, 'l', { cx: 172, cy: 120, rx: 18, ry: 22, iris: ['#d9984f', '#6b3a15', '#2e1606'], ir: 14, pr: 8, lid: '#c97a3f', line: L, lashes: true })}
      ${eye(c, 'r', { cx: 228, cy: 120, rx: 18, ry: 22, iris: ['#d9984f', '#6b3a15', '#2e1606'], ir: 14, pr: 8, lid: '#c97a3f', line: L, lashes: true })}
      <path class="cg-brow-l" ${o(170, 90)} d="M154 94 Q170 84 188 90" fill="none" stroke="#7a3d16" stroke-width="5.5" stroke-linecap="round"/>
      <path class="cg-brow-r" ${o(230, 90)} d="${mx('M154 94 Q170 84 188 90')}" fill="none" stroke="#7a3d16" stroke-width="5.5" stroke-linecap="round"/>
      <g transform="translate(246 82) rotate(20)"><circle cx="0" cy="-9" r="8" fill="#ff5c8a" stroke="${L}" stroke-width="1.5"/><circle cx="9" cy="-3" r="8" fill="#ff5c8a" stroke="${L}" stroke-width="1.5"/><circle cx="5" cy="7" r="8" fill="#ff5c8a" stroke="${L}" stroke-width="1.5"/><circle cx="-5" cy="7" r="8" fill="#ff5c8a" stroke="${L}" stroke-width="1.5"/><circle cx="-9" cy="-3" r="8" fill="#ff5c8a" stroke="${L}" stroke-width="1.5"/><circle r="4" fill="#ffe066"/><path d="M0 0 l10 -14" stroke="#ffe066" stroke-width="2"/></g>
      ${mouths(c, 200, 180, 36, { line: L })}`,
    armL: `<g class="cg-prop" ${o(110, 298)}>
        <path d="M116 300 Q88 268 60 248 Q48 242 50 256 Q74 280 100 302 Q72 320 50 334 Q44 346 58 344 Q90 330 116 300Z" fill="${wood}" stroke="${L}" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M60 254 Q82 272 100 292 M58 338 Q82 324 102 308" stroke="#fff3d6" stroke-width="1.6" fill="none" stroke-dasharray="1 5" stroke-linecap="round"/>
        <circle cx="72" cy="262" r="2.6" fill="#fff6da"/><circle cx="84" cy="273" r="2.6" fill="#ffcf5a"/><circle cx="70" cy="330" r="2.6" fill="#fff6da"/><circle cx="84" cy="321" r="2.6" fill="#ffcf5a"/><circle cx="104" cy="301" r="3.2" fill="#c0392b"/>
      </g>
      <path d="${sleeve}" fill="${hib}" stroke="${L}" stroke-width="3.5" stroke-linejoin="round"/><path d="${sleeve}" fill="${shade}"/>
      <path d="${fore}" fill="${fur}" stroke="${L}" stroke-width="3" stroke-linejoin="round"/>
      <ellipse cx="112" cy="300" rx="13" ry="10" fill="${fur}" stroke="${L}" stroke-width="2.6"/><path d="M106 304 l2 4 M112 305 l1 4" stroke="${L}" stroke-width="1.6"/>`,
    armR: `<path d="${mx(sleeve)}" fill="${hib}" stroke="${L}" stroke-width="3.5" stroke-linejoin="round"/><path d="${mx(sleeve)}" fill="${shade}"/>
      <path d="${mx(fore)}" fill="${fur}" stroke="${L}" stroke-width="3" stroke-linejoin="round"/>
      <ellipse cx="288" cy="300" rx="13" ry="10" fill="${fur}" stroke="${L}" stroke-width="2.6"/><path d="M294 304 l-2 4 M288 305 l-1 4" stroke="${L}" stroke-width="1.6"/>`,
    fx: { top: [200, 24], eyes: [[172, 120], [228, 120]], eyeR: 22, right: 312 },
    shadow: [200, 390, 130],
  };
};

/* 6. Pablo the llama ------------------------------------------------- */
B.pablo = (c) => {
  const L = '#4a3727';
  const wool = c.rad('wool', [[0, '#fffdf6'], [0.6, '#f0e4cd'], [1, '#c9b48e']], 0.45, 0.35, 0.72);
  const snout = c.lin('snout', [[0, '#fffaf0'], [1, '#e8d8b8']]);
  const andes = c.pat('andes', 40, 70, `<rect width="40" height="70" fill="#c0392b"/><rect width="40" height="6" fill="#ffca28"/>
    <path d="M20 13 L29 22 L20 31 L11 22Z" fill="#00897b"/><path d="M20 17 L25 22 L20 27 L15 22Z" fill="#fff5e0"/><path d="M0 13 L9 22 L0 31 M40 13 L31 22 L40 31" fill="#00897b"/>
    <rect y="37" width="40" height="5" fill="#3e2723"/><path d="M0 56 L10 46 L20 56 L30 46 L40 56" fill="none" stroke="#ffca28" stroke-width="4"/><rect y="63" width="40" height="7" fill="#ec407a"/>`, 'y="196"');
  const chullo = c.pat('chullo', 20, 64, `<rect width="20" height="64" fill="#d32f2f"/><rect width="20" height="7" fill="#fbc02d"/><path d="M0 26 L5 16 L10 26 L15 16 L20 26" fill="none" stroke="#00897b" stroke-width="4"/><circle cx="5" cy="38" r="2.2" fill="#fff"/><circle cx="15" cy="38" r="2.2" fill="#fff"/><rect y="48" width="20" height="6" fill="#283593"/>`, 'y="18"');
  const bamboo = c.lin('bamboo', [[0, '#f2d58a'], [0.5, '#d9b057'], [1, '#a37a2c']], 0, 0, 1, 0);
  const shade = SH(c), sheen = SN(c), blush = BLUSH(c);
  const hoof = '#3a2a20';
  const ear = 'M162 76 Q138 34 150 2 Q172 26 180 70Z';
  const earIn = 'M164 66 Q148 38 154 16 Q166 34 172 64Z';
  const poncho = 'M200 196 Q236 200 262 226 L314 300 Q318 330 296 348 L104 348 Q82 330 86 300 L138 226 Q164 200 200 196Z';
  const flap = 'M148 80 Q140 110 146 138 Q160 132 168 92Z';
  const limb = 'M124 262 Q96 284 90 318 Q94 330 106 328 Q112 302 136 282Z';
  const fringe = Array.from({ length: 21 }, (_, i) => `<path d="M${108 + i * 9.2} 346 L${107 + i * 9.2} 362" stroke="${['#ffca28', '#00897b', '#ec407a'][i % 3]}" stroke-width="4" stroke-linecap="round"/>`).join('');
  const pipes = Array.from({ length: 6 }, (_, i) => `<rect x="${58 + i * 7.5}" y="296" width="6.5" height="${54 - i * 6}" rx="3" fill="${bamboo}" stroke="${L}" stroke-width="1.5"/>`).join('');
  const curls = [[176, 176], [214, 186], [190, 204], [180, 222], [222, 210]].map(([x, y]) => `<path d="M${x - 6} ${y} q6 -7 12 0" stroke="#d6c4a2" stroke-width="2" fill="none" stroke-linecap="round"/>`).join('');
  return {
    line: L,
    origins: { head: [200, 200], armL: [124, 266], armR: [276, 266] },
    vars: '--arm-up:140deg;--arm-think:120deg',
    back: `
      <path d="M156 340 L156 378 L178 378 L178 340Z" fill="${wool}" stroke="${L}" stroke-width="3"/><path d="${mx('M156 340 L156 378 L178 378 L178 340Z')}" fill="${wool}" stroke="${L}" stroke-width="3"/>
      <path d="M152 374 Q167 366 182 374 L182 390 L152 390Z" fill="${hoof}" stroke="${L}" stroke-width="2.4"/><path d="${mx('M152 374 Q167 366 182 374 L182 390 L152 390Z')}" fill="${hoof}" stroke="${L}" stroke-width="2.4"/>
      <path d="M172 150 Q166 190 164 226 L236 226 Q234 190 228 150Z" fill="${wool}" stroke="${L}" stroke-width="3.5"/>
      ${curls}`,
    torso: `
      <path d="${poncho}" fill="${andes}" stroke="${L}" stroke-width="4" stroke-linejoin="round"/>
      <path d="${poncho}" fill="${shade}"/>
      ${fringe}
      <path d="M162 212 Q200 232 238 212" fill="none" stroke="#7f1d1d" stroke-width="7" stroke-linecap="round"/>
      <path d="M162 212 Q200 232 238 212" fill="none" stroke="#fff5e0" stroke-width="2.2" stroke-dasharray="4 3" stroke-linecap="round"/>
      <path d="M200 228 L200 300" stroke="#7f1d1d" stroke-width="2" stroke-dasharray="3 4" opacity=".6"/>`,
    head: `
      <g class="cg-ear-l" ${o(170, 72)}><path d="${ear}" fill="${wool}" stroke="${L}" stroke-width="3" stroke-linejoin="round"/><path d="${earIn}" fill="#dda58b"/></g>
      <g class="cg-ear-r" ${o(230, 72)}><path d="${mx(ear)}" fill="${wool}" stroke="${L}" stroke-width="3" stroke-linejoin="round"/><path d="${mx(earIn)}" fill="#dda58b"/></g>
      <ellipse cx="200" cy="110" rx="56" ry="52" fill="${wool}" stroke="${L}" stroke-width="3.5"/>
      <ellipse cx="200" cy="110" rx="56" ry="52" fill="${shade}"/>
      <ellipse cx="200" cy="146" rx="36" ry="28" fill="${snout}" stroke="${L}" stroke-width="2.6"/>
      <ellipse cx="190" cy="134" rx="14" ry="6" fill="${sheen}" opacity=".7"/>
      <path d="M186 130 Q192 124 198 132 M214 130 Q208 124 202 132 M200 132 L200 146" fill="none" stroke="${L}" stroke-width="2.8" stroke-linecap="round"/>
      <ellipse cx="158" cy="134" rx="12" ry="8" fill="${blush}"/><ellipse cx="242" cy="134" rx="12" ry="8" fill="${blush}"/>
      ${eye(c, 'l', { cx: 176, cy: 106, rx: 14, ry: 16, iris: ['#9b6a3e', '#4a2a12', '#1e120a'], ir: 11, pr: 6.5, lid: '#efe2c9', line: L, lashes: true })}
      ${eye(c, 'r', { cx: 224, cy: 106, rx: 14, ry: 16, iris: ['#9b6a3e', '#4a2a12', '#1e120a'], ir: 11, pr: 6.5, lid: '#efe2c9', line: L, lashes: true })}
      <path class="cg-brow-l" ${o(176, 87)} d="M164 89 Q175 83 188 87" fill="none" stroke="#a38a62" stroke-width="4.5" stroke-linecap="round"/>
      <path class="cg-brow-r" ${o(224, 87)} d="${mx('M164 89 Q175 83 188 87')}" fill="none" stroke="#a38a62" stroke-width="4.5" stroke-linecap="round"/>
      <path d="${flap}" fill="${chullo}" stroke="${L}" stroke-width="2.6" stroke-linejoin="round"/><path d="${mx(flap)}" fill="${chullo}" stroke="${L}" stroke-width="2.6" stroke-linejoin="round"/>
      <g class="cg-sway" ${o(146, 136)}><path d="M146 136 Q142 160 144 182" stroke="#fbc02d" stroke-width="4" fill="none"/><path d="${fluff(144, 188, 7, 8, 0.3)}" fill="#ff8f00" stroke="${L}" stroke-width="1.6"/></g>
      <g class="cg-sway" ${o(254, 136)}><path d="M254 136 Q258 160 256 182" stroke="#fbc02d" stroke-width="4" fill="none"/><path d="${fluff(256, 188, 7, 8, 0.3)}" fill="#ff8f00" stroke="${L}" stroke-width="1.6"/></g>
      <path d="M146 80 Q148 22 200 18 Q252 22 254 80 Q200 92 146 80Z" fill="${chullo}" stroke="${L}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M146 80 Q148 22 200 18 Q252 22 254 80 Q200 92 146 80Z" fill="${shade}"/>
      <path d="M146 78 Q200 92 254 78 L254 86 Q200 100 146 86Z" fill="#00897b" stroke="${L}" stroke-width="2"/>
      <path d="M148 82 Q200 96 252 82" stroke="#fff" stroke-width="1.4" stroke-dasharray="3 3" fill="none"/>
      <path d="${fluff(200, 16, 13, 10, 0.28)}" fill="#ffb300" stroke="${L}" stroke-width="2"/>
      ${mouths(c, 200, 154, 28, { line: L, sw: 3.4 })}`,
    armL: `${pipes}<path d="M56 312 L104 312" stroke="#8d2f1f" stroke-width="3.5"/>
      <path d="${limb}" fill="${wool}" stroke="${L}" stroke-width="3" stroke-linejoin="round"/><path d="${limb}" fill="${shade}"/>
      <path d="M88 316 Q84 334 98 338 Q110 336 108 320Z" fill="${hoof}" stroke="${L}" stroke-width="2.4"/>`,
    armR: `<path d="${mx(limb)}" fill="${wool}" stroke="${L}" stroke-width="3" stroke-linejoin="round"/><path d="${mx(limb)}" fill="${shade}"/>
      <path d="${mx('M88 316 Q84 334 98 338 Q110 336 108 320Z')}" fill="${hoof}" stroke="${L}" stroke-width="2.4"/>`,
    armsFirst: true,
    fx: { top: [200, 10], eyes: [[176, 106], [224, 106]], eyeR: 16, right: 300 },
    shadow: [200, 390, 110],
  };
};

/* 7. Mei the red panda ----------------------------------------------- */
B.mei = (c) => {
  const L = '#3a160a';
  const fur = c.rad('fur', [[0, '#f59a52'], [0.6, '#d0612a'], [1, '#8a3412']], 0.45, 0.35, 0.72);
  const dark = c.lin('dark', [[0, '#5a2d1e'], [1, '#22100a']]);
  const white = '#fff8ee';
  const silk = c.pat('silk', 34, 34, `<rect width="34" height="34" fill="#13806f"/><path d="M5 22 q4 -8 10 -2 q4 -8 10 0 q6 0 4 6" fill="none" stroke="#f0c75e" stroke-width="1.6" opacity=".85"/><circle cx="27" cy="8" r="1.6" fill="#f0c75e"/><circle cx="8" cy="7" r="1" fill="#9fe3d4"/>`);
  const gold = c.lin('gold', [[0, '#fff1a6'], [0.5, '#e0a82a'], [1, '#8a5f0c']], 0, 0, 1, 1);
  const jade = c.rad('jade', [[0, '#9ff2c6'], [0.6, '#2e9e6b'], [1, '#13573a']], 0.4, 0.35, 0.6);
  const lantern = c.rad('lantern', [[0, '#ffd27a'], [0.35, '#ff7a45'], [0.8, '#d7261e'], [1, '#7f1010']], 0.45, 0.4, 0.6);
  const glow = c.rad('glow', [[0, '#ffe08a', 0.7], [1, '#ffb347', 0]]);
  const shade = SH(c), sheen = SN(c), blush = BLUSH(c);
  const tail = 'M244 330 Q330 336 352 270 Q368 220 334 180 Q326 214 310 248 Q290 284 238 298Z';
  const tclip = c.clip('tail', `<path d="${tail}"/>`);
  const ear = 'M118 108 Q100 52 140 44 Q170 52 174 82Z';
  const earW = 'M126 100 Q116 64 142 56 Q160 62 162 82Z';
  const earD = 'M134 92 Q128 70 144 64 Q154 70 154 84Z';
  const vest = 'M140 222 Q124 290 136 360 L264 360 Q276 290 260 222 Q232 206 200 206 Q168 206 140 222Z';
  const limb = 'M142 226 Q110 246 106 300 Q114 312 128 306 Q130 272 156 250Z';
  const tuft = 'M108 150 Q92 176 104 198 Q112 188 120 198 Q122 180 134 186 Q128 160 108 150Z';
  return {
    line: L,
    origins: { head: [200, 214], armL: [144, 232], armR: [256, 232] },
    vars: '--arm-up:140deg;--arm-think:95deg',
    back: `
      <g class="cg-tail" ${o(246, 312)}>
        <path d="${tail}" fill="${fur}" stroke="${L}" stroke-width="3.5" stroke-linejoin="round"/>
        <g clip-path="${tclip}" stroke="#7d2f10" stroke-width="15" fill="none" opacity=".85"><path d="M292 262 L340 300"/><path d="M308 226 L366 238"/><path d="M314 196 L356 186"/></g>
        <path d="M334 182 Q348 196 350 214" stroke="${white}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".6"/>
      </g>
      <path d="M160 352 Q156 386 180 388 Q194 386 192 352Z" fill="${dark}" stroke="${L}" stroke-width="3"/><path d="${mx('M160 352 Q156 386 180 388 Q194 386 192 352Z')}" fill="${dark}" stroke="${L}" stroke-width="3"/>`,
    torso: `
      <path d="${vest}" fill="${silk}" stroke="${L}" stroke-width="4" stroke-linejoin="round"/>
      <path d="${vest}" fill="${shade}"/>
      <path d="M200 226 L200 358" stroke="#0a4f44" stroke-width="2.4"/>
      <path d="M136 356 Q200 368 264 356" stroke="${gold}" stroke-width="5" fill="none"/>
      ${[252, 282, 312].map((y) => `<path d="M186 ${y} Q193 ${y - 7} 200 ${y} Q207 ${y + 7} 214 ${y}" stroke="${gold}" stroke-width="3.2" fill="none" stroke-linecap="round"/><circle cx="200" cy="${y}" r="3.6" fill="${gold}" stroke="${L}" stroke-width="1"/>`).join('')}
      <path d="M166 212 Q200 224 234 212 L234 228 Q200 240 166 228Z" fill="#c62828" stroke="${L}" stroke-width="2.4"/>
      <path d="M168 216 Q200 228 232 216" stroke="${gold}" stroke-width="1.6" fill="none"/>`,
    head: `
      <path d="${ear}" fill="${fur}" stroke="${L}" stroke-width="3.5" stroke-linejoin="round"/><path d="${earW}" fill="${white}"/><path d="${earD}" fill="#4a2214"/>
      <path d="${mx(ear)}" fill="${fur}" stroke="${L}" stroke-width="3.5" stroke-linejoin="round"/><path d="${mx(earW)}" fill="${white}"/><path d="${mx(earD)}" fill="#4a2214"/>
      <path d="${tuft}" fill="${white}" stroke="${L}" stroke-width="2.6" stroke-linejoin="round"/><path d="${mx(tuft)}" fill="${white}" stroke="${L}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M104 150 Q100 86 200 80 Q300 86 296 150 Q296 212 200 222 Q104 212 104 150Z" fill="${fur}" stroke="${L}" stroke-width="4"/>
      <path d="M104 150 Q100 86 200 80 Q300 86 296 150 Q296 212 200 222 Q104 212 104 150Z" fill="${shade}"/>
      <ellipse cx="164" cy="98" rx="32" ry="12" fill="${sheen}" opacity=".45" transform="rotate(-12 164 98)"/>
      <path d="M150 158 Q140 184 152 206 Q164 196 170 162Z" fill="#8f3412"/><path d="${mx('M150 158 Q140 184 152 206 Q164 196 170 162Z')}" fill="#8f3412"/>
      <path d="M160 170 Q164 140 200 140 Q236 140 240 170 Q238 204 200 210 Q162 204 160 170Z" fill="${white}" stroke="${L}" stroke-width="2"/>
      <ellipse cx="138" cy="178" rx="13" ry="8" fill="${blush}"/><ellipse cx="262" cy="178" rx="13" ry="8" fill="${blush}"/>
      ${eye(c, 'l', { cx: 160, cy: 140, rx: 19, ry: 22, iris: ['#b07a4a', '#4a250c', '#1d0d04'], ir: 15, pr: 8.5, lid: '#d0612a', line: L, lashes: true })}
      ${eye(c, 'r', { cx: 240, cy: 140, rx: 19, ry: 22, iris: ['#b07a4a', '#4a250c', '#1d0d04'], ir: 15, pr: 8.5, lid: '#d0612a', line: L, lashes: true })}
      <g class="cg-brow-l" ${o(160, 106)}><ellipse cx="160" cy="106" rx="16" ry="8.5" transform="rotate(-14 160 106)" fill="${white}" stroke="${L}" stroke-width="1.4"/></g>
      <g class="cg-brow-r" ${o(240, 106)}><ellipse cx="240" cy="106" rx="16" ry="8.5" transform="rotate(14 240 106)" fill="${white}" stroke="${L}" stroke-width="1.4"/></g>
      <path d="M188 158 Q200 152 212 158 Q208 170 200 172 Q192 170 188 158Z" fill="#1a0b06"/>
      <ellipse cx="196" cy="158" rx="4" ry="2" fill="#fff" opacity=".6"/>
      ${mouths(c, 200, 184, 32, { line: L, sw: 3.4 })}
      <g class="cg-sway" ${o(244, 84)}>
        <path d="M216 96 L272 58" stroke="${gold}" stroke-width="5" stroke-linecap="round"/>
        <path d="M262 72 Q258 92 266 112" stroke="#c62828" stroke-width="2" fill="none"/>
        <path d="M262 110 L270 110 L274 132 L258 132Z" fill="#c62828" stroke="${L}" stroke-width="1.4"/>
        ${[0, 1, 2, 3, 4].map((i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5; return `<circle cx="${f1(262 + Math.cos(a) * 8)}" cy="${f1(66 + Math.sin(a) * 8)}" r="7.5" fill="${jade}" stroke="#0e4a30" stroke-width="1.4"/>`; }).join('')}
        <circle cx="262" cy="66" r="4.5" fill="${gold}"/>
      </g>`,
    armL: `<path d="${limb}" fill="${dark}" stroke="${L}" stroke-width="3" stroke-linejoin="round"/><ellipse cx="116" cy="306" rx="14" ry="13" fill="${dark}" stroke="${L}" stroke-width="2.6"/>
      <path d="M110 312 l1 5 M117 313 l0 5" stroke="#000" stroke-width="1.5"/>`,
    armR: `<path d="${mx(limb)}" fill="${dark}" stroke="${L}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M284 306 L330 236" stroke="#6d3b1c" stroke-width="5" stroke-linecap="round"/>
      <g class="cg-lantern" ${o(330, 238)}>
        <circle class="cg-glow" cx="330" cy="294" r="66" fill="${glow}"/>
        <path d="M330 238 L330 254" stroke="${L}" stroke-width="2"/>
        <rect x="314" y="252" width="32" height="9" rx="3" fill="${gold}" stroke="${L}" stroke-width="2"/>
        <ellipse cx="330" cy="292" rx="31" ry="34" fill="${lantern}" stroke="${L}" stroke-width="3"/>
        <ellipse cx="330" cy="292" rx="17" ry="34" fill="none" stroke="#8e1a1a" stroke-width="1.8"/>
        <ellipse cx="330" cy="292" rx="6" ry="34" fill="none" stroke="#8e1a1a" stroke-width="1.6"/>
        <circle cx="330" cy="292" r="9" fill="none" stroke="${gold}" stroke-width="2.2"/>
        <ellipse cx="318" cy="278" rx="6" ry="12" fill="#fff" opacity=".35" transform="rotate(14 318 278)"/>
        <rect x="316" y="323" width="28" height="8" rx="3" fill="${gold}" stroke="${L}" stroke-width="2"/>
        <path d="M324 331 L322 354 M330 331 L330 356 M336 331 L338 354" stroke="#e0a82a" stroke-width="2.4" stroke-linecap="round"/>
      </g>
      <ellipse cx="284" cy="306" rx="14" ry="13" fill="${dark}" stroke="${L}" stroke-width="2.6"/>`,
    fx: { top: [200, 44], eyes: [[160, 140], [240, 140]], eyeR: 22, right: 304 },
    shadow: [200, 390, 110],
  };
};

/* 8. Baron von Ballon ------------------------------------------------ */
B.baron = (c) => {
  const L = '#2e1a0e';
  const skin = c.rad('skin', [[0, '#ffe5cf'], [0.6, '#f6bb93'], [1, '#d68a5c']], 0.45, 0.38, 0.7);
  const leather = c.lin('leather', [[0, '#9a5f30'], [0.5, '#6f3f1c'], [1, '#4a2810']]);
  const cap = c.lin('cap', [[0, '#8f5a30'], [1, '#4e2b12']]);
  const brass = c.lin('brass', [[0, '#fff0a0'], [0.5, '#d4a020'], [1, '#7a560a']], 0, 0, 1, 1);
  const lens = c.rad('lens', [[0, '#d6f2ff'], [0.5, '#5aa3d6'], [1, '#1d3e63']], 0.35, 0.3, 0.75);
  const mst = c.lin('mst', [[0, '#7a4a26'], [1, '#3a1f0c']]);
  const red = c.lin('red', [[0, '#ef5350'], [1, '#a31f1f']]);
  const wicker = c.pat('wicker', 20, 14, `<rect width="20" height="14" fill="#b07a3c"/><ellipse cx="5" cy="3.5" rx="5.5" ry="3.4" fill="#e3b46e" stroke="#7c4f1e" stroke-width=".8"/><ellipse cx="15" cy="10.5" rx="5.5" ry="3.4" fill="#e3b46e" stroke="#7c4f1e" stroke-width=".8"/><ellipse cx="15" cy="3.5" rx="4" ry="2.6" fill="#c99350"/><ellipse cx="5" cy="10.5" rx="4" ry="2.6" fill="#c99350"/>`);
  const env1 = c.lin('env1', [[0, '#ff6b5e'], [1, '#b3221a']], 0, 0, 1, 0);
  const env2 = c.lin('env2', [[0, '#fff6e2'], [1, '#e2cfa8']], 0, 0, 1, 0);
  const env3 = c.lin('env3', [[0, '#2f6fd0'], [1, '#173f80']], 0, 0, 1, 0);
  const eu = c.lin('eu', [[0, '#2a55d6'], [1, '#0f2f8f']]);
  const shade = SH(c), sheen = SN(c), blush = BLUSH(c);
  const sleeve = 'M140 216 Q112 232 108 266 L132 272 Q136 250 156 238Z';
  const glove = 'M102 262 Q98 282 116 286 Q134 284 136 268 Q124 256 102 262Z';
  const eclip = c.clip('env', '<rect x="-20" y="-20" width="440" height="88"/>');
  const stars = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return `<circle cx="${f1(70 + Math.cos(a) * 9)}" cy="${f1(152 + Math.sin(a) * 9)}" r="1.9" fill="#ffd600"/>`; }).join('');
  return {
    line: L,
    origins: { head: [200, 214], armL: [146, 224], armR: [254, 224] },
    vars: '--arm-up:100deg;--arm-think:112deg;--arm-happy:20deg;--arm-out:40deg',
    back: `
      <g class="cg-sway-slow" ${o(200, 40)}>
        <g clip-path="${eclip}">
          <ellipse cx="200" cy="-140" rx="200" ry="200" fill="${env1}" stroke="${L}" stroke-width="4"/>
          <ellipse cx="200" cy="-140" rx="140" ry="200" fill="${env2}" stroke="${L}" stroke-width="2.4"/>
          <ellipse cx="200" cy="-140" rx="84" ry="200" fill="${env3}" stroke="${L}" stroke-width="2.4"/>
          <ellipse cx="200" cy="-140" rx="30" ry="200" fill="${env2}" stroke="${L}" stroke-width="2"/>
          <ellipse cx="200" cy="-140" rx="200" ry="200" fill="${shade}"/>
          <path d="M8 -10 Q200 90 392 -10" fill="none" stroke="#ffd36b" stroke-width="5"/>
          <path d="M8 -10 Q200 90 392 -10" fill="none" stroke="${L}" stroke-width="1.4" stroke-dasharray="2 6"/>
        </g>
        <path d="M110 40 L126 268 M290 40 L274 268 M164 56 L156 268 M236 56 L244 268" stroke="#6d4c2b" stroke-width="2.6"/>
      </g>`,
    torso: `
      <path d="M134 210 Q120 240 118 282 L282 282 Q280 240 266 210 Q234 196 200 196 Q166 196 134 210Z" fill="${leather}" stroke="${L}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M134 210 Q120 240 118 282 L282 282 Q280 240 266 210 Q234 196 200 196 Q166 196 134 210Z" fill="${shade}"/>
      <path d="M200 220 L200 280" stroke="${L}" stroke-width="2"/>${button(212, 250, 4, brass, L)}
      <path d="M150 230 L150 280 M250 230 L250 280" stroke="#c48a52" stroke-width="1.3" stroke-dasharray="3 3"/>
      ${star5(240, 246, 9, brass, L)}
      ${Array.from({ length: 9 }, (_, i) => `<circle cx="${150 + i * 12.5}" cy="${206 + Math.sin((i / 8) * Math.PI) * 14}" r="11" fill="#f2e6cf" stroke="#b9a37a" stroke-width="1.6"/>`).join('')}
      <path d="M156 206 Q200 230 244 206 L246 218 Q200 244 154 218Z" fill="${red}" stroke="${L}" stroke-width="2.4"/>
      <g class="cg-sway" ${o(226, 228)}>
        <path d="M226 226 Q262 236 296 222 Q312 218 320 230 L308 236 L318 244 Q282 252 232 244Z" fill="${red}" stroke="${L}" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M252 236 L256 246 M272 232 L276 244 M292 228 L296 240" stroke="#fff" stroke-width="2.4"/>
      </g>
      <ellipse cx="216" cy="228" rx="12" ry="10" fill="${red}" stroke="${L}" stroke-width="2.4"/>
      <path d="M104 278 L296 278 L284 388 L116 388Z" fill="${wicker}" stroke="${L}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M104 278 L296 278 L284 388 L116 388Z" fill="${shade}"/>
      <path d="M150 280 L148 386 M200 280 L200 386 M250 280 L252 386" stroke="#6b421a" stroke-width="3"/>
      <rect x="94" y="262" width="212" height="24" rx="12" fill="${leather}" stroke="${L}" stroke-width="3.5"/>
      <path d="M104 268 L296 268" stroke="#f0c48a" stroke-width="1.3" stroke-dasharray="4 3"/>
      <ellipse cx="160" cy="266" rx="40" ry="3" fill="#fff" opacity=".25"/>
      <path d="M114 286 L112 316" stroke="#6d4c2b" stroke-width="2.4"/><path d="M112 314 Q96 322 100 342 Q112 352 124 342 Q130 322 112 314Z" fill="#d1bd92" stroke="${L}" stroke-width="2.4"/><path d="M104 322 L120 322" stroke="${L}" stroke-width="2"/>
      <path d="M286 286 L288 316" stroke="#6d4c2b" stroke-width="2.4"/><path d="M288 314 Q304 322 300 342 Q288 352 276 342 Q270 322 288 314Z" fill="#d1bd92" stroke="${L}" stroke-width="2.4"/><path d="M296 322 L280 322" stroke="${L}" stroke-width="2"/>`,
    head: `
      <ellipse cx="200" cy="154" rx="62" ry="72" fill="${skin}" stroke="${L}" stroke-width="4"/>
      <path d="M138 150 Q134 78 200 74 Q266 78 262 150 L264 196 Q256 206 244 196 L242 140 Q200 122 158 140 L156 196 Q144 206 136 196Z" fill="${cap}" stroke="${L}" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M138 150 Q134 78 200 74 Q266 78 262 150" fill="${shade}"/>
      <path d="M200 76 L200 126 M170 82 Q160 110 158 136 M230 82 Q240 110 242 136" stroke="#c48a52" stroke-width="1.3" stroke-dasharray="3 3" fill="none"/>
      <circle cx="146" cy="186" r="3" fill="${brass}"/><circle cx="254" cy="186" r="3" fill="${brass}"/>
      <ellipse cx="174" cy="90" rx="20" ry="8" fill="${sheen}" opacity=".5" transform="rotate(-20 174 90)"/>
      <path d="M140 108 Q200 94 260 108 L260 122 Q200 108 140 122Z" fill="#2b1a10"/>
      <circle cx="176" cy="110" r="18" fill="${lens}" stroke="${brass}" stroke-width="5"/><circle cx="224" cy="110" r="18" fill="${lens}" stroke="${brass}" stroke-width="5"/>
      <path d="M166 104 Q170 98 178 97 M214 104 Q218 98 226 97" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round"/>
      <path d="M194 110 L206 110" stroke="${brass}" stroke-width="4"/>
      <ellipse cx="156" cy="182" rx="14" ry="9" fill="${blush}"/><ellipse cx="244" cy="182" rx="14" ry="9" fill="${blush}"/>
      ${eye(c, 'l', { cx: 178, cy: 152, rx: 13, ry: 15, iris: ['#8cc6ff', '#2a62b8', '#123a7a'], ir: 10, pr: 5.5, lid: '#f2b48a', line: L })}
      ${eye(c, 'r', { cx: 222, cy: 152, rx: 13, ry: 15, iris: ['#8cc6ff', '#2a62b8', '#123a7a'], ir: 10, pr: 5.5, lid: '#f2b48a', line: L })}
      <path class="cg-brow-l" ${o(176, 134)} d="M160 136 Q176 124 194 132 L192 140 Q176 134 162 142Z" fill="#5b3418" stroke="${L}" stroke-width="1.4"/>
      <path class="cg-brow-r" ${o(224, 134)} d="${mx('M160 136 Q176 124 194 132 L192 140 Q176 134 162 142Z')}" fill="#5b3418" stroke="${L}" stroke-width="1.4"/>
      <path d="M196 160 Q184 178 192 186 Q200 192 208 186 Q216 178 204 160Z" fill="${skin}" stroke="${L}" stroke-width="2.4"/>
      <ellipse cx="196" cy="174" rx="4" ry="6" fill="#fff" opacity=".5"/>
      ${mouths(c, 200, 206, 30, { line: L, sw: 3.4 })}
      <path d="M200 192 Q184 182 166 190 Q146 200 132 184 Q130 198 146 206 Q170 214 200 202 Q230 214 254 206 Q270 198 268 184 Q254 200 234 190 Q216 182 200 192Z" fill="${mst}" stroke="${L}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M132 184 q-8 -8 0 -14 q6 -2 6 4 M268 184 q8 -8 0 -14 q-6 -2 -6 4" fill="none" stroke="${L}" stroke-width="3" stroke-linecap="round"/>
      <path d="M176 194 Q164 196 152 200 M224 194 Q236 196 248 200" stroke="#a8754a" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
    armL: `
      <g class="cg-sway" ${o(114, 280)}>
        <path d="M116 280 L96 128" stroke="${brass}" stroke-width="4.5" stroke-linecap="round"/>
        <circle cx="96" cy="126" r="4.5" fill="${brass}" stroke="${L}" stroke-width="1.4"/>
        <path d="M97 134 Q70 136 40 150 Q66 160 99 168Z" fill="${eu}" stroke="${L}" stroke-width="2.2" stroke-linejoin="round"/>
        ${stars}
      </g>
      <path d="${sleeve}" fill="${leather}" stroke="${L}" stroke-width="3.5" stroke-linejoin="round"/><path d="${sleeve}" fill="${shade}"/>
      <path d="${glove}" fill="#4a2e1a" stroke="${L}" stroke-width="2.6"/><path d="M108 270 Q116 266 126 270" stroke="#7a553a" stroke-width="2" fill="none"/>`,
    armR: `<path d="${mx(sleeve)}" fill="${leather}" stroke="${L}" stroke-width="3.5" stroke-linejoin="round"/><path d="${mx(sleeve)}" fill="${shade}"/>
      <path d="${mx(glove)}" fill="#4a2e1a" stroke="${L}" stroke-width="2.6"/><path d="${mx('M108 270 Q116 266 126 270')}" stroke="#7a553a" stroke-width="2" fill="none"/>`,
    fx: { top: [200, 70], eyes: [[178, 152], [222, 152]], eyeR: 15, right: 300 },
    shadow: [200, 392, 110],
  };
};

/* 9. Zara the camel -------------------------------------------------- */
B.zara = (c) => {
  const L = '#45290f';
  const fur = c.rad('fur', [[0, '#f6d9a2'], [0.6, '#d9a865'], [1, '#a26e34']], 0.45, 0.35, 0.72);
  const muz = c.lin('muz', [[0, '#f8e2b8'], [1, '#d8b47c']]);
  const scarf = c.lin('scarf', [[0, '#6a79d0'], [0.5, '#3949ab'], [1, '#1f2a78']]);
  const dots = c.pat('dots', 16, 16, `<rect width="16" height="16" fill="none"/><circle cx="4" cy="4" r="1.5" fill="#c5cae9" opacity=".7"/><circle cx="12" cy="12" r="1.5" fill="#ffd54f" opacity=".7"/>`);
  const gold = c.lin('gold', [[0, '#fff1a6'], [0.5, '#e0a82a'], [1, '#8a5f0c']], 0, 0, 1, 1);
  const khaki = c.lin('khaki', [[0, '#efe3c6'], [1, '#c4b088']]);
  const olive = c.lin('olive', [[0, '#9a975a'], [1, '#6a6838']]);
  const shades = c.rad('shades', [[0, '#6d4c41'], [1, '#141414']], 0.4, 0.3, 0.8);
  const shade = SH(c), sheen = SN(c), blush = BLUSH(c);
  const hump = 'M236 236 Q262 160 316 184 Q346 208 330 254 Q300 268 236 256Z';
  const scarfD = 'M128 156 Q116 68 200 58 Q284 68 272 156 L288 240 Q264 250 256 222 L250 134 Q200 114 150 134 L144 222 Q136 250 112 240Z';
  const shirt = 'M136 262 Q122 320 130 384 L270 384 Q278 320 264 262 Q232 250 200 250 Q168 250 136 262Z';
  const vestL = 'M136 262 Q122 320 130 384 L178 384 L184 268 Q160 256 136 262Z';
  const sleeve = 'M140 268 Q112 286 108 330 L132 334 Q136 302 156 286Z';
  const cuff = 'M106 322 L134 326 L132 340 L104 336Z';
  const fore = 'M108 336 Q104 358 114 366 Q126 366 130 340Z';
  return {
    line: L,
    origins: { head: [200, 256], armL: [142, 276], armR: [258, 276] },
    vars: '--arm-up:145deg;--arm-think:120deg;--lid-base:.22',
    back: `<path d="${hump}" fill="${fur}" stroke="${L}" stroke-width="3.5" stroke-linejoin="round"/><path d="${hump}" fill="${shade}"/>
      <ellipse cx="166" cy="384" rx="22" ry="8" fill="#4e342e" stroke="${L}" stroke-width="2.4"/><ellipse cx="234" cy="384" rx="22" ry="8" fill="#4e342e" stroke="${L}" stroke-width="2.4"/>`,
    torso: `
      <path d="M176 246 L174 276 L226 276 L224 246Z" fill="${fur}" stroke="${L}" stroke-width="3"/>
      <path d="${shirt}" fill="${khaki}" stroke="${L}" stroke-width="4" stroke-linejoin="round"/>
      <path d="${vestL}" fill="${olive}" stroke="${L}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="${mx(vestL)}" fill="${olive}" stroke="${L}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="${shirt}" fill="${shade}"/>
      <rect x="142" y="306" width="30" height="26" rx="3" fill="${olive}" stroke="${L}" stroke-width="2"/><path d="M142 306 L172 306 L170 316 L144 316Z" fill="#7d7a44" stroke="${L}" stroke-width="2"/>${button(157, 313, 3, gold, L)}
      <rect x="228" y="306" width="30" height="26" rx="3" fill="${olive}" stroke="${L}" stroke-width="2"/><path d="M228 306 L258 306 L256 316 L230 316Z" fill="#7d7a44" stroke="${L}" stroke-width="2"/>${button(243, 313, 3, gold, L)}
      <path d="M180 252 L200 274 L188 280 L170 258Z M220 252 L200 274 L212 280 L230 258Z" fill="#fff8e6" stroke="${L}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M232 258 L246 262 L172 384 L156 384Z" fill="#6d3f1c" stroke="${L}" stroke-width="2.4" stroke-linejoin="round"/>
      <rect x="196" y="316" width="18" height="14" rx="2" fill="none" stroke="${gold}" stroke-width="3" transform="rotate(-32 205 323)"/>
      <path d="M136 290 L136 380 M264 290 L264 380" stroke="#e8e3b0" stroke-width="1.2" stroke-dasharray="3 3"/>`,
    head: `
      <ellipse cx="200" cy="152" rx="62" ry="60" fill="${fur}" stroke="${L}" stroke-width="4"/>
      <path d="M150 186 Q142 238 172 258 Q200 270 228 258 Q258 238 250 186 Q200 172 150 186Z" fill="${muz}" stroke="${L}" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M150 186 Q142 238 172 258 Q200 270 228 258 Q258 238 250 186 Q200 172 150 186Z" fill="${shade}" opacity=".7"/>
      <ellipse cx="200" cy="200" rx="30" ry="14" fill="${sheen}" opacity=".4"/>
      <path d="M180 222 Q186 214 194 218 M220 222 Q214 214 206 218" stroke="${L}" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M200 228 L200 240" stroke="${L}" stroke-width="2.2"/>
      <ellipse cx="150" cy="196" rx="13" ry="8" fill="${blush}"/><ellipse cx="250" cy="196" rx="13" ry="8" fill="${blush}"/>
      ${eye(c, 'l', { cx: 176, cy: 160, rx: 16, ry: 18, iris: ['#b4834e', '#4e2c10', '#1c0f05'], ir: 12, pr: 6.5, lid: '#d9a865', line: L, lashes: true })}
      ${eye(c, 'r', { cx: 224, cy: 160, rx: 16, ry: 18, iris: ['#b4834e', '#4e2c10', '#1c0f05'], ir: 12, pr: 6.5, lid: '#d9a865', line: L, lashes: true })}
      <path class="cg-brow-l" ${o(176, 140)} d="M162 144 Q176 136 191 141" fill="none" stroke="#8a5a24" stroke-width="4.5" stroke-linecap="round"/>
      <path class="cg-brow-r" ${o(224, 140)} d="${mx('M162 144 Q176 136 191 141')}" fill="none" stroke="#8a5a24" stroke-width="4.5" stroke-linecap="round"/>
      ${mouths(c, 200, 244, 32, { line: L, sw: 3.4 })}
      <path d="${scarfD}" fill="${scarf}" stroke="${L}" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="${scarfD}" fill="${dots}"/>
      <path d="${scarfD}" fill="${shade}"/>
      <path d="M160 72 Q186 64 210 66" stroke="#9fa8ff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>
      <path d="M150 126 Q200 106 250 126 L250 136 Q200 116 150 136Z" fill="${gold}" stroke="${L}" stroke-width="1.8"/>
      ${[160, 176, 192, 208, 224, 240].map((x) => `<circle cx="${x}" cy="${x === 160 || x === 240 ? 134 : 126}" r="3.2" fill="${gold}" stroke="${L}" stroke-width="1"/>`).join('')}
      <g class="cg-sway" ${o(272, 228)}><path d="M272 226 Q300 260 296 300 Q284 296 276 278 Q270 256 262 236Z" fill="${scarf}" stroke="${L}" stroke-width="3" stroke-linejoin="round"/><path d="M286 296 l2 8 M292 292 l4 8" stroke="${gold}" stroke-width="2.4" stroke-linecap="round"/></g>
      <path d="M162 88 Q160 104 178 106 Q194 104 194 92 Q192 84 178 84 Q164 84 162 88Z" fill="${shades}" stroke="${gold}" stroke-width="2.6"/>
      <path d="${mx('M162 88 Q160 104 178 106 Q194 104 194 92 Q192 84 178 84 Q164 84 162 88Z')}" fill="${shades}" stroke="${gold}" stroke-width="2.6"/>
      <path d="M194 90 Q200 86 206 90" stroke="${gold}" stroke-width="3" fill="none"/>
      <path d="M168 90 L176 88 M214 90 L222 88" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>`,
    armL: `<path d="${sleeve}" fill="${khaki}" stroke="${L}" stroke-width="3.5" stroke-linejoin="round"/><path d="${sleeve}" fill="${shade}"/>
      <path d="${cuff}" fill="#e0d2ae" stroke="${L}" stroke-width="2.2"/><path d="${fore}" fill="${fur}" stroke="${L}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M108 360 Q110 374 120 374 Q130 372 128 360Z" fill="#4e342e" stroke="${L}" stroke-width="2"/>`,
    armR: `<path d="${mx(sleeve)}" fill="${khaki}" stroke="${L}" stroke-width="3.5" stroke-linejoin="round"/><path d="${mx(sleeve)}" fill="${shade}"/>
      <path d="${mx(cuff)}" fill="#e0d2ae" stroke="${L}" stroke-width="2.2"/><path d="${mx(fore)}" fill="${fur}" stroke="${L}" stroke-width="3" stroke-linejoin="round"/>
      <g class="cg-prop" ${o(284, 360)}><g transform="rotate(-52 284 360)">
        <rect x="272" y="353" width="24" height="14" rx="3" fill="${gold}" stroke="${L}" stroke-width="2"/>
        <rect x="294" y="350" width="32" height="20" rx="3" fill="${gold}" stroke="${L}" stroke-width="2"/>
        <rect x="324" y="346" width="42" height="28" rx="4" fill="${gold}" stroke="${L}" stroke-width="2.2"/>
        <rect x="334" y="346" width="14" height="28" fill="#6d3f1c" stroke="${L}" stroke-width="1.6"/>
        <rect x="364" y="343" width="9" height="34" rx="3" fill="#8a5f0c" stroke="${L}" stroke-width="2"/>
        <path d="M298 354 L322 354 M328 350 L362 350" stroke="#fff" stroke-width="2" opacity=".7"/>
      </g></g>
      <path d="${mx('M108 360 Q110 374 120 374 Q130 372 128 360Z')}" fill="#4e342e" stroke="${L}" stroke-width="2"/>`,
    fx: { top: [200, 50], eyes: [[176, 160], [224, 160]], eyeR: 18, right: 300 },
    shadow: [200, 392, 110],
  };
};

/* 10. Captain Sam ---------------------------------------------------- */
B.sam = (c) => {
  const L = '#2a1a0e';
  const white = c.rad('white', [[0, '#ffffff'], [0.65, '#eef1f6'], [1, '#bcc4d2']], 0.45, 0.35, 0.7);
  const beak = c.lin('beak', [[0, '#ffe680'], [0.55, '#f5b819'], [1, '#bf7f00']]);
  const leather = c.lin('leather', [[0, '#97622f'], [0.5, '#6b4423'], [1, '#422812']]);
  const capC = c.lin('capC', [[0, '#7a4f28'], [1, '#3e2410']]);
  const brass = c.lin('brass', [[0, '#fff0a0'], [0.5, '#d4a020'], [1, '#7a560a']], 0, 0, 1, 1);
  const lens = c.rad('lens', [[0, '#e0fff4'], [0.5, '#4fb39a'], [1, '#14524a']], 0.35, 0.3, 0.75);
  const fleece = '#f3e6cc';
  const feather = c.lin('feather', [[0, '#7a4f2a'], [1, '#3e2812']]);
  const shade = SH(c), sheen = SN(c);
  const headD = 'M126 150 Q120 96 200 76 Q280 96 274 150 Q288 170 270 180 Q280 196 258 200 Q262 214 240 212 Q220 226 200 220 Q180 226 160 212 Q138 214 142 200 Q120 196 130 180 Q112 170 126 150Z';
  const jacket = 'M126 236 Q110 300 122 384 L278 384 Q290 300 274 236 Q240 220 200 220 Q160 220 126 236Z';
  const lapel = 'M200 240 Q170 224 138 230 Q124 252 134 280 Q156 270 170 282 Q180 260 200 240Z';
  const sleeve = 'M132 240 Q100 258 94 318 Q96 330 110 330 L124 330 Q126 290 148 264Z';
  const cuff = 'M94 322 L126 322 L124 337 L96 337Z';
  const fingers = (m) => ['M96 336 Q88 356 100 366 Q106 352 108 338Z', 'M106 338 Q102 362 116 370 Q120 354 118 338Z', 'M116 338 Q120 358 132 362 Q130 346 124 336Z']
    .map((d) => `<path d="${m ? mx(d) : d}" fill="${feather}" stroke="${L}" stroke-width="2.2" stroke-linejoin="round"/>`).join('');
  return {
    line: L,
    origins: { head: [200, 230], armL: [130, 248], armR: [270, 248] },
    vars: '--arm-up:150deg;--arm-think:125deg',
    back: `${talons(170, 378, beak, L)}${talons(230, 378, beak, L)}`,
    torso: `
      <path d="${jacket}" fill="${leather}" stroke="${L}" stroke-width="4" stroke-linejoin="round"/>
      <path d="${jacket}" fill="${shade}"/>
      <ellipse cx="160" cy="300" rx="22" ry="48" fill="${sheen}" opacity=".25"/>
      <path d="M200 240 L200 382" stroke="#c6ccd4" stroke-width="5" stroke-dasharray="2 2"/>
      <rect x="196" y="296" width="8" height="14" rx="2" fill="#dfe4ea" stroke="${L}" stroke-width="1.4"/>
      <path d="M140 340 L176 330 M224 330 L260 340" stroke="${L}" stroke-width="3" stroke-linecap="round"/>
      <path d="M126 370 Q200 384 274 370" stroke="#c48a52" stroke-width="1.3" stroke-dasharray="3 3" fill="none"/>
      <path d="${lapel}" fill="${fleece}" stroke="#a8916a" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="${mx(lapel)}" fill="${fleece}" stroke="#a8916a" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M146 246 q6 -4 10 2 q6 -4 10 2 M150 262 q6 -4 10 2 M${mx('146 246')} q-6 -4 -10 2 q-6 -4 -10 2" stroke="#d6c4a0" stroke-width="1.6" fill="none"/>
      <circle cx="156" cy="306" r="15" fill="#1d2d5c" stroke="${L}" stroke-width="2.4"/>${star5(156, 307, 10, '#fff', '#1d2d5c')}
      <path d="M232 300 Q244 290 250 298 Q256 290 268 300 Q256 302 250 306 Q244 302 232 300Z" fill="${brass}" stroke="${L}" stroke-width="1.8"/><circle cx="250" cy="299" r="3.6" fill="#c62828" stroke="${L}" stroke-width="1"/>`,
    head: `
      <path d="${headD}" fill="${white}" stroke="${L}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M150 186 q8 6 16 2 M234 188 q8 4 16 -2 M180 206 q8 4 14 0 M206 206 q8 4 14 0" stroke="#b9c1cf" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M140 160 Q122 136 136 114 L150 118 Q146 150 160 168Z" fill="${capC}" stroke="${L}" stroke-width="2.6"/>
      <path d="${mx('M140 160 Q122 136 136 114 L150 118 Q146 150 160 168Z')}" fill="${capC}" stroke="${L}" stroke-width="2.6"/>
      <path d="M130 128 Q128 60 200 58 Q272 60 270 128 Q200 108 130 128Z" fill="${capC}" stroke="${L}" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M130 128 Q128 60 200 58 Q272 60 270 128" fill="${shade}"/>
      <path d="M200 60 L200 112 M164 66 Q152 90 150 120 M236 66 Q248 90 250 120" stroke="#b07a48" stroke-width="1.3" stroke-dasharray="3 3" fill="none"/>
      <path d="M136 96 Q200 82 264 96 L264 108 Q200 94 136 108Z" fill="#2b1a10"/>
      <circle cx="176" cy="96" r="17" fill="${lens}" stroke="${brass}" stroke-width="5"/><circle cx="224" cy="96" r="17" fill="${lens}" stroke="${brass}" stroke-width="5"/>
      <path d="M166 90 Q170 84 178 83 M214 90 Q218 84 226 83" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round"/>
      <path d="M193 96 L207 96" stroke="${brass}" stroke-width="4"/>
      ${eye(c, 'l', { cx: 172, cy: 142, rx: 17, ry: 18, iris: ['#fff09a', '#e5a800', '#a86b00'], ir: 13, pr: 7, lid: '#e8ecf2', line: L })}
      ${eye(c, 'r', { cx: 228, cy: 142, rx: 17, ry: 18, iris: ['#fff09a', '#e5a800', '#a86b00'], ir: 13, pr: 7, lid: '#e8ecf2', line: L })}
      <path class="cg-brow-l" ${o(172, 126)} d="M148 128 Q172 116 196 126 L194 134 Q172 126 150 136Z" fill="#525866" stroke="${L}" stroke-width="1.4"/>
      <path class="cg-brow-r" ${o(228, 126)} d="${mx('M148 128 Q172 116 196 126 L194 134 Q172 126 150 136Z')}" fill="#525866" stroke="${L}" stroke-width="1.4"/>
      <path d="M182 176 Q200 222 218 176Z" fill="#5e1a22"/>
      <g class="cg-jaw" ${o(200, 188)}><path d="M184 186 Q200 214 216 186 Q200 196 184 186Z" fill="${beak}" stroke="${L}" stroke-width="2.4" stroke-linejoin="round"/></g>
      <path d="M174 160 Q200 146 226 160 Q234 184 210 210 Q202 216 196 210 Q168 184 174 160Z" fill="${beak}" stroke="${L}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M182 162 Q196 154 210 158" stroke="#fff" stroke-opacity=".7" stroke-width="2.6" fill="none" stroke-linecap="round"/>
      <path d="M206 170 Q212 168 214 172" stroke="${L}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <path d="M188 196 Q200 204 212 196" stroke="#a86b00" stroke-width="1.6" fill="none"/>`,
    front: `<path d="M150 222 Q200 244 250 222 L252 236 Q200 260 148 236Z" fill="#fff" stroke="#a9b3c2" stroke-width="2.2"/>
      <g class="cg-sway" ${o(166, 236)}><path d="M168 234 Q132 250 92 240 Q80 238 76 248 L88 252 L80 260 Q126 266 172 248Z" fill="#fff" stroke="#a9b3c2" stroke-width="2.2" stroke-linejoin="round"/></g>`,
    armL: `<path d="${sleeve}" fill="${leather}" stroke="${L}" stroke-width="3.5" stroke-linejoin="round"/><path d="${sleeve}" fill="${shade}"/>
      <path d="${cuff}" fill="#3a2414" stroke="${L}" stroke-width="2"/><path d="M98 326 L98 336 M104 326 L104 336 M110 326 L110 336 M116 326 L116 336 M122 326 L122 336" stroke="#5c3a20" stroke-width="1.6"/>${fingers(false)}`,
    armR: `<path d="${mx(sleeve)}" fill="${leather}" stroke="${L}" stroke-width="3.5" stroke-linejoin="round"/><path d="${mx(sleeve)}" fill="${shade}"/>
      <path d="${mx(cuff)}" fill="#3a2414" stroke="${L}" stroke-width="2"/><path d="M302 326 L302 336 M296 326 L296 336 M290 326 L290 336 M284 326 L284 336 M278 326 L278 336" stroke="#5c3a20" stroke-width="1.6"/>${fingers(true)}`,
    fx: { top: [200, 50], eyes: [[172, 142], [228, 142]], eyeR: 18, right: 310 },
    shadow: [200, 392, 116],
  };
};

/* 11. The Kraken Cartographer --------------------------------------- */
B.kraken = (c) => {
  const L = '#2a0b45';
  const skin = c.rad('skin', [[0, '#d7a6f7'], [0.5, '#9450d1'], [1, '#4a1a78']], 0.42, 0.32, 0.75);
  const tent = c.lin('tent', [[0, '#a866e0'], [1, '#5b2394']]);
  const under = '#e7b6f2';
  const navy = c.lin('navy', [[0, '#34407a'], [1, '#141a3a']]);
  const gold = c.lin('gold', [[0, '#fff2a8'], [0.5, '#e0a82a'], [1, '#875c0a']], 0, 0, 1, 1);
  const ocean = c.rad('ocean', [[0, '#9ee8ff'], [1, '#1466c0']], 0.38, 0.32, 0.7);
  const parch = c.lin('parch', [[0, '#fff6da'], [1, '#d9bb82']]);
  const glass = c.lin('glass', [[0, '#e9fbff', 0.9], [1, '#a8d8ea', 0.6]]);
  const cup = c.lin('cup', [[0, '#ffffff'], [1, '#d2d9e6']], 0, 0, 1, 0);
  const shade = SH(c), sheen = SN(c);
  const T = { fill: tent, under, line: L, sucker: '#f6cfee', ring: '#b05aa8' };
  const t = (p, w0, w1, extra = {}) => tentacle(p, w0, w1, { ...T, ...extra });
  const items = {
    quill: `<path d="M30 160 Q12 120 42 74 Q50 118 36 160Z" fill="#fffdf5" stroke="${L}" stroke-width="2.2"/><path d="M36 160 Q38 120 42 78" stroke="#b9b2a0" stroke-width="1.4" fill="none"/><path d="M34 158 L38 176" stroke="#1a1a2a" stroke-width="3" stroke-linecap="round"/>`,
    compass: `<circle cx="38" cy="256" r="19" fill="${gold}" stroke="${L}" stroke-width="2.4"/><circle cx="38" cy="256" r="14" fill="#fff8e6"/><g class="cg-needle" ${o(38, 256)}><path d="M38 244 L42 256 L38 268 L34 256Z" fill="#d32f2f"/><path d="M38 256 L42 256 L38 268 L34 256Z" fill="#1e3a8a"/></g><circle cx="38" cy="256" r="2" fill="${L}"/><circle cx="38" cy="236" r="4" fill="none" stroke="${gold}" stroke-width="2.4"/>`,
    sextant: `<path d="M60 334 L100 334 L80 368Z" fill="none" stroke="${gold}" stroke-width="4" stroke-linejoin="round"/><path d="M58 360 Q80 380 102 360" fill="none" stroke="${gold}" stroke-width="6"/><path d="M58 360 Q80 380 102 360" fill="none" stroke="${L}" stroke-width="1" stroke-dasharray="1 3"/><rect x="64" y="326" width="26" height="8" rx="3" fill="${gold}" stroke="${L}" stroke-width="1.5"/><circle cx="80" cy="340" r="4" fill="#a8d8ea" stroke="${L}" stroke-width="1.4"/>`,
    globe: `<circle cx="146" cy="366" r="22" fill="${ocean}" stroke="${L}" stroke-width="2.4"/><path d="M134 354 q8 -4 12 4 q-4 8 -12 6Z M150 362 q10 -4 14 6 q-6 10 -14 4Z" fill="#6ccf5a"/><path d="M122 366 A24 24 0 0 1 170 366" fill="none" stroke="${gold}" stroke-width="3"/><circle cx="140" cy="358" r="5" fill="#fff" opacity=".5"/>`,
    spyglass: `<g transform="rotate(-24 262 366)"><rect x="236" y="360" width="20" height="12" rx="2" fill="${gold}" stroke="${L}" stroke-width="1.8"/><rect x="254" y="357" width="24" height="18" rx="2" fill="${gold}" stroke="${L}" stroke-width="1.8"/><rect x="276" y="354" width="18" height="24" rx="3" fill="#6d3f1c" stroke="${L}" stroke-width="1.8"/><rect x="292" y="352" width="6" height="28" rx="2" fill="${gold}" stroke="${L}" stroke-width="1.6"/></g>`,
    scroll: `<g transform="rotate(16 330 340)"><rect x="304" y="322" width="54" height="38" rx="3" fill="${parch}" stroke="${L}" stroke-width="2"/><path d="M312 332 q10 6 20 0 t18 4 M312 348 q8 -6 18 0" stroke="#4f86b8" stroke-width="1.5" fill="none"/><path d="M340 338 l6 6 M346 338 l-6 6" stroke="#d32f2f" stroke-width="2.4"/><path d="M318 344 l6 2 l6 -2 l6 2" stroke="#d32f2f" stroke-width="1.4" stroke-dasharray="2 2" fill="none"/><ellipse cx="304" cy="341" rx="5" ry="20" fill="#ead39f" stroke="${L}" stroke-width="1.6"/><ellipse cx="358" cy="341" rx="5" ry="20" fill="#ead39f" stroke="${L}" stroke-width="1.6"/></g>`,
    hourglass: `<rect x="346" y="228" width="34" height="6" rx="2" fill="#7a4a24" stroke="${L}" stroke-width="1.6"/><rect x="346" y="278" width="34" height="6" rx="2" fill="#7a4a24" stroke="${L}" stroke-width="1.6"/><path d="M350 234 Q350 252 362 256 Q350 260 350 278 L376 278 Q376 260 364 256 Q376 252 376 234Z" fill="${glass}" stroke="${L}" stroke-width="1.8"/><path d="M354 244 L372 244 Q370 252 363 256 Q356 252 354 244Z M352 276 Q356 266 363 262 Q370 266 374 276Z" fill="#f4c26b"/><path d="M363 256 L363 272" stroke="#f4c26b" stroke-width="1.4"/>`,
    teacup: `<ellipse cx="368" cy="148" rx="24" ry="5" fill="${cup}" stroke="${L}" stroke-width="2"/><path d="M352 120 L384 120 Q382 142 368 146 Q354 142 352 120Z" fill="${cup}" stroke="${L}" stroke-width="2.2" stroke-linejoin="round"/><path d="M384 124 Q394 124 392 132 Q390 138 382 136" fill="none" stroke="${L}" stroke-width="2.4"/><ellipse cx="368" cy="121" rx="16" ry="3.4" fill="#a0602a"/><path d="M354 128 L382 128" stroke="#2f6fd0" stroke-width="2"/><g class="cg-steam"><path d="M362 112 q-5 -8 0 -16 q5 -8 0 -16 M372 112 q-4 -6 0 -12 q4 -6 0 -12" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="2.6" stroke-linecap="round"/></g>`,
  };
  const tents = [
    // [points, w0, w1, item]
    [[[150, 236], [98, 250], [18, 210], [36, 168]], 40, 10, 'quill'],
    [[[148, 250], [108, 282], [44, 306], [38, 276]], 40, 10, 'compass'],
    [[[164, 258], [140, 310], [80, 318], [78, 344]], 40, 11, 'sextant'],
    [[[186, 262], [178, 320], [128, 330], [140, 350]], 40, 11, 'globe'],
    [[[214, 262], [222, 320], [262, 330], [252, 356]], 40, 11, 'spyglass'],
    [[[236, 258], [260, 310], [316, 312], [318, 334]], 40, 11, 'scroll'],
    [[[252, 250], [292, 282], [356, 306], [362, 286]], 40, 10, 'hourglass'],
    [[[250, 236], [302, 250], [382, 210], [366, 156]], 40, 10, 'teacup'],
  ];
  const draw = (i) => {
    const [p, w0, w1, it] = tents[i];
    return `${t(p, w0, w1, { flipSide: i >= 4 })}${items[it]}`;
  };
  const tentG = (i) => `<g class="cg-tent" style="transform-origin:${tents[i][0][0][0]}px ${tents[i][0][0][1]}px;animation-delay:${-i * 0.45}s">${draw(i)}</g>`;
  const spots = [[150, 70, 9], [262, 84, 12], [118, 120, 7], [292, 140, 8], [128, 200, 10], [280, 214, 7], [236, 60, 6]]
    .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#c99af2" opacity=".55"/><circle cx="${x + 1}" cy="${y + 1}" r="${r * 0.45}" fill="#5e2a96" opacity=".35"/>`).join('');
  return {
    line: L,
    origins: { head: [200, 250], armL: [150, 236], armR: [250, 236] },
    vars: '--arm-up:28deg;--arm-happy:10deg;--arm-think:40deg;--arm-out:14deg;--lid-base:.26',
    armsFirst: true,
    back: `${tentG(1)}${tentG(2)}${tentG(3)}${tentG(4)}${tentG(5)}${tentG(6)}`,
    torso: '',
    head: `
      <path d="M92 170 Q84 40 200 30 Q316 40 308 170 Q306 236 268 252 Q200 272 132 252 Q94 236 92 170Z" fill="${skin}" stroke="${L}" stroke-width="4.5"/>
      <path d="M92 170 Q84 40 200 30 Q316 40 308 170 Q306 236 268 252 Q200 272 132 252 Q94 236 92 170Z" fill="${shade}"/>
      ${spots}
      <ellipse cx="148" cy="86" rx="40" ry="18" fill="${sheen}" opacity=".5" transform="rotate(-24 148 86)"/>
      ${eye(c, 'l', { cx: 156, cy: 150, rx: 32, ry: 28, iris: ['#fff38a', '#ffb300', '#d84315'], ir: 21, pr: 14, lid: '#8a44c9', line: L, bar: true })}
      ${eye(c, 'r', { cx: 244, cy: 150, rx: 32, ry: 28, iris: ['#fff38a', '#ffb300', '#d84315'], ir: 21, pr: 14, lid: '#8a44c9', line: L, bar: true })}
      <circle cx="244" cy="150" r="38" fill="#e8f6ff" fill-opacity=".12" stroke="${gold}" stroke-width="5"/>
      <path d="M218 132 Q226 118 242 116" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>
      <path d="M280 160 Q306 206 278 240" stroke="${gold}" stroke-width="2.6" stroke-dasharray="4 3" fill="none"/>
      <path class="cg-brow-l" ${o(152, 116)} d="M112 112 Q150 98 194 122 L190 132 Q150 112 116 124Z" fill="#3b0f5c" stroke="${L}" stroke-width="1.6"/>
      <path class="cg-brow-r" ${o(248, 116)} d="${mx('M112 112 Q150 98 194 122 L190 132 Q150 112 116 124Z')}" fill="#3b0f5c" stroke="${L}" stroke-width="1.6"/>
      ${mouths(c, 200, 206, 62, { line: L, inside: '#3a0b2a', tongue: '#ff8fb5', smile: 0.26 })}
      <path class="mth mth-idle" d="M178 214 L182 222 L186 214Z M214 214 L218 222 L222 214Z" fill="#fff" stroke="${L}" stroke-width="1.2"/>
      <g transform="rotate(-7 200 60)">
        <path d="M132 66 Q128 14 200 8 Q272 14 268 66Z" fill="${navy}" stroke="${L}" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M132 66 Q128 14 200 8 Q272 14 268 66Z" fill="${shade}"/>
        <ellipse cx="168" cy="26" rx="20" ry="7" fill="${sheen}" opacity=".5" transform="rotate(-14 168 26)"/>
        <path d="M132 58 Q200 70 268 58 L268 74 Q200 88 132 74Z" fill="#0b0f24" stroke="${L}" stroke-width="2"/>
        <path d="M134 66 Q200 78 266 66" stroke="${gold}" stroke-width="3" fill="none"/>
        <path d="M136 74 Q200 98 264 74 Q258 90 200 96 Q142 90 136 74Z" fill="#0b0f24" stroke="${L}" stroke-width="2.4"/>
        <path d="M150 82 Q200 96 236 86" stroke="#6b7bbf" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".7"/>
        <path d="M172 50 Q166 34 180 26 M228 50 Q234 34 220 26" stroke="${gold}" stroke-width="3" fill="none"/>
        <path d="M200 24 L200 52 M192 30 L208 30 M188 44 Q200 56 212 44" stroke="${gold}" stroke-width="3.6" fill="none" stroke-linecap="round"/>
        <circle cx="200" cy="22" r="3.6" fill="none" stroke="${gold}" stroke-width="2.4"/>
      </g>`,
    armL: draw(0),
    armR: draw(7),
    fx: { top: [200, 20], eyes: [[156, 150], [244, 150]], eyeR: 28, right: 318 },
    shadow: [200, 390, 150],
  };
};

/* ------------------------------------------------------------------ */
/* assembly & public API                                               */
/* ------------------------------------------------------------------ */

export function characterSVG(id, { mood = 'idle', size = null, animated = true, flip = false } = {}) {
  const build = B[id] || B.globby;
  if (!B[id]) id = 'globby';
  if (!MOODS.includes(mood)) mood = 'idle';
  const n = ++UID;
  const u = `gq${n}`;
  const c = ctx(u);
  const p = build(c);
  const fxP = { ...p.fx, line: p.line };
  const fxs = effects(c, fxP, n * 7919 + hash(id));
  const [sx, sy, sr] = p.shadow;
  const sh = c.rad('gshadow', [[0, '#000', 0.38], [0.6, '#000', 0.16], [1, '#000', 0]]);
  const [hx, hy] = p.origins.head;
  const [alx, aly] = p.origins.armL;
  const [arx, ary] = p.origins.armR;
  const h = hash(id);
  const blink = (3.2 + (h % 29) / 10).toFixed(2);
  const delay = (-((n * 1.37) % 5)).toFixed(2);
  const name = (getCharacter(id) || { name: { en: id } }).name.en;
  const arms = `<g class="cg-arm cg-arm-l" ${o(alx, aly)}>${p.armL}</g><g class="cg-arm cg-arm-r" ${o(arx, ary)}>${p.armR}</g>`;
  const body = `${p.back || ''}${p.armsFirst ? arms : ''}${p.torso || ''}<g class="cg-head" ${o(hx, hy)}>${p.head}</g>${p.armsFirst ? '' : arms}${p.front || ''}`;
  const style = `--blink:${blink}s;--d:${delay}s;${p.vars || ''}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" class="char char-${id} mood-${mood}${animated ? ' animated' : ''}"${size ? ` width="${size}" height="${size}"` : ''} style="${style}" role="img" aria-label="${name}" data-char="${id}" data-mood="${mood}" overflow="visible"><defs>${c.defs.join('')}</defs><g${flip ? ' transform="translate(400 0) scale(-1 1)"' : ''}><ellipse class="cg-shadow" cx="${sx}" cy="${sy}" rx="${sr}" ry="${f1(sr * 0.16)}" fill="${sh}" ${o(sx, sy)}/><g class="cg-root" ${o(200, 390)}><g class="cg-body" ${o(200, 390)}>${body}</g>${fxs}</g></g></svg>`;
}

function setSvgMood(svg, mood) {
  if (!svg) return;
  if (!MOODS.includes(mood)) mood = 'idle';
  for (const m of MOODS) svg.classList.remove(`mood-${m}`);
  svg.classList.add(`mood-${mood}`);
  svg.setAttribute('data-mood', mood);
}

export function mountCharacter(el, id, opts = {}) {
  let mood = opts.mood || 'idle';
  let baseMood = mood;
  el.classList.add('char-mount');
  el.innerHTML = characterSVG(id, { ...opts, mood });
  let svg = el.querySelector('svg.char');
  let bubble = null, bubbleTimer = 0, removeTimer = 0;
  const ctl = {
    el, id,
    get svg() { return svg; },
    get mood() { return mood; },
    setMood(m) {
      mood = MOODS.includes(m) ? m : 'idle';
      if (mood !== 'talking') baseMood = mood;
      setSvgMood(svg, mood);
      return ctl;
    },
    say(text, ms = 2500) {
      clearTimeout(bubbleTimer); clearTimeout(removeTimer);
      if (!bubble) {
        bubble = document.createElement('div');
        bubble.className = 'char-bubble';
        bubble.setAttribute('role', 'status');
        bubble.setAttribute('aria-live', 'polite');
        el.appendChild(bubble);
      }
      bubble.classList.remove('out');
      bubble.textContent = text;
      // restart pop animation
      bubble.classList.remove('in'); void bubble.offsetWidth; bubble.classList.add('in');
      const prev = mood === 'talking' ? baseMood : mood;
      baseMood = prev;
      setSvgMood(svg, 'talking'); mood = 'talking';
      bubbleTimer = setTimeout(() => {
        if (mood === 'talking') { mood = baseMood; setSvgMood(svg, mood); }
        if (bubble) {
          bubble.classList.add('out');
          const b = bubble;
          removeTimer = setTimeout(() => { if (b === bubble) { b.remove(); bubble = null; } }, 320);
        }
      }, ms);
      return ctl;
    },
    bounce() {
      if (!svg) return ctl;
      svg.classList.remove('char-bounce'); void svg.getBoundingClientRect(); svg.classList.add('char-bounce');
      const done = () => { svg && svg.classList.remove('char-bounce'); };
      svg.addEventListener('animationend', function h(e) { if (e.target === svg) { done(); svg.removeEventListener('animationend', h); } });
      setTimeout(done, 900);
      return ctl;
    },
    destroy() {
      clearTimeout(bubbleTimer); clearTimeout(removeTimer);
      if (bubble) bubble.remove();
      bubble = null;
      el.innerHTML = '';
      el.classList.remove('char-mount');
      svg = null;
    },
  };
  return ctl;
}
