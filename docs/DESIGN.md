# GeoQuiz — design and architecture

GeoQuiz is a single static Go binary that serves a browser game. The binary
holds the question engine, the data, the online rooms, the high-score list
and the whole web client (embedded with `go:embed`). Maps come from a
vector-tile provider chosen in the configuration.

```
 browser (phone, tablet, PC, 4K TV, arcade cabinet)
 ┌───────────────────────────────────────────────────────────────┐
 │ index.html + ES modules (no build step)                       │
 │  main.js ── screens/{home,setup,play,results,campaign,top10,   │
 │             settings,help,online,cutscene}.js                  │
 │  game.js (local rules, grading, CPU players)                   │
 │  map.js  (MapLibre GL, globe, own layers)   audio.js (WebAudio)│
 │  characters.js / cutscenes.js (SVG art)     i18n.js (en, sv)   │
 └───────┬──────────────────────────────┬────────────────────────┘
         │ JSON / SSE (same origin)     │ vector tiles (provider)
 ┌───────▼──────────────────────┐   ┌───▼─────────────────────────┐
 │ geoquiz (Go)                 │   │ OpenFreeMap / Protomaps /   │
 │  server  ── security headers,│   │ OSM raster / own tiles /    │
 │             rate limit, gzip │   │ offline outlines (built in) │
 │  quiz    ── question engine  │   └─────────────────────────────┘
 │  data    ── embedded datasets│
 │  rooms   ── online rooms     │
 │  scores  ── top-10 lists     │
 │  sandbox ── Landlock,seccomp │
 └──────────────────────────────┘
```

## Packages

| Package | Role |
|---|---|
| `cmd/geoquiz` | Start-up: configuration, logging, data, listener, sandbox, TLS (reloaded on SIGHUP), graceful shutdown. |
| `internal/config` | Defaults → JSON file (`-config`) → `GEOQUIZ_*` environment → command-line flags. Unknown JSON keys are rejected. |
| `internal/data` | Embedded datasets: 212 countries, ~2600 cities, ~390 physical features, landmarks, animals, foods, country facts and 820 hand-written bilingual trivia questions. |
| `internal/quiz` | The question engine, variants, difficulties, the 100 World Tour levels and scoring. |
| `internal/rooms` | Online rooms: codes, player tokens, server-side timers, scoring, Server-Sent Events fan-out. |
| `internal/scores` | Top 10 per variant and difficulty, stored atomically as JSON. |
| `internal/server` | HTTP routes, Content-Security-Policy, headers, per-IP rate limiting, gzip, request logging. |
| `internal/sandbox` | Process hardening after the socket is bound (ported from arcadelauncher, GPL-3.0). |
| `web` | The client, embedded into the binary. |

## The question engine

Questions are not stored as a fixed list. Each generator (`gens_geo.go`,
`gens_physical.go`, `gens_mixed.go`) builds a question from the data on
demand, so the same dataset yields tens of thousands of different questions:
"capital of X", "which of these is furthest north", "click on X", "how high
is Y", "which animal does not live in Z", "what is this?" over a photo and so on — about 140 generated kinds in all, in five answer modes (choice, pin, country, number and multi: pick all the right ones).
Hand-written trivia adds facts that cannot be generated.

A request carries:

* **scope** — world, a continent, a region (EU, Nordics, Balkans, Caribbean …)
  or a country. Only countries, cities and features in the scope are used.
  If a small scope runs dry, the engine tops up from a fallback scope and
  interleaves the questions.
* **difficulty 1–6** — controls how famous the subjects are (`fame` 1–5),
  how near the wrong answers are (neighbouring countries on hard levels), the
  number of options (3–5), the time limit (45 s → 10 s) and the pin tolerance
  (900 km → 90 km, scaled down for small scopes).
* **strict** — only geography (maps, borders, capitals, landscape, landmarks)
  or mixed with food, animals, languages, history, sport and other culture.
* **kinds / modes / categories** — used by the variants (Flag Frenzy only asks
  flag kinds, Map Hunter only map modes …).
* **seed** and **exclude** — a PCG random generator makes games repeatable for
  tests; the client sends the IDs of recently seen questions so they are
  avoided.

Each question has a mode: `choice`, `pin` (place a pin; graded by great-circle
distance), `country` (click a country polygon) or `number` (estimate on a
logarithmic slider). Every question carries a reveal: what to show on the map
(bounding box, highlighted countries, markers, lines) and a fact, so the
player learns something whether they were right or wrong.

`engine_test.go` generates every kind, every scope × difficulty × strict
combination, all 100 levels, and checks that 200 games give at least 2000
distinct questions.

## Scoring

* choice: 100 + 50 × fraction of time left;
* pin / country / number: accuracy 1 inside the tolerance (or within 10 %),
  falling logarithmically to 0 at ten times the tolerance (or a factor of 10);
  years are graded by the difference;
* streak multiplier ×1.5 from three right answers, ×2 from five;
* variant-specific rules (lives, money ladder with safe havens, time bank,
  higher/lower streaks, pub-quiz joker doubling one round).

Local games are graded in the browser (`game.js`), because there is nothing
to protect in a single-player game. Online rooms are graded on the server,
which never sends an answer before the reveal.

## Variants, players and levels

Variants are data (`quiz/levels.go`): Classic, Time Attack, Survival,
Globe-onaire (millionaire ladder with 50:50, ask the audience and phone
Atlas), Higher or Lower, Map Hunter, Flag Frenzy, Capital Chase, Guesstimate,
Pub Quiz, Buzzer Battle and the World Tour campaign.

Player modes: solo, versus computer characters (each with a skill level,
scaled by difficulty), pass-and-play hot-seat with a hand-over screen,
buzzer party on one keyboard (A/L/Z/M), and online rooms.

The World Tour has 100 levels in 10 worlds of 10. Each world has a region
sequence, a guardian character and a theme per level slot (picture round, flags,
capitals, map hunt, higher/lower, nature, landmarks, numbers, time attack,
boss). Boss levels need 70 % to pass, others 60 %; stars are given at 60, 80
and 95 %. Level 100 is the Kraken Cartographer.

## Online rooms

```
host ── POST /api/rooms ─────────► room (code ABC123, token per player)
guest ─ POST /api/rooms/{code}/join
all  ── GET  /api/rooms/{code}/events?token=… ◄── SSE snapshots
host ── POST start / settings / next
all  ── POST answer {index, answer}
```

The server owns the state machine lobby → question → reveal → … → finished,
the question timer and the automatic reveal. Snapshots hide everyone's
answers while a question is open. Tokens are random 128-bit values, stored
only as SHA-256 hashes and compared in constant time. Idle rooms are
collected; room and player counts are capped.

## Web client

Plain ES modules, no framework and no build step, so the embedded files are
exactly what is in the repository. A tiny `h()` helper builds DOM nodes;
every screen is a function returning `{el, music, onKey, cleanup}`.

* **Maps** — MapLibre GL JS (CSP build) with globe projection. The game adds
  its own layers from `web/data/countries.geojson` (Natural Earth 1:50m) for
  hit-testing, highlighting and the offline style. Place-name labels of the
  base map are hidden while a question is asked and shown at the reveal.
* **Audio** — `audio.js` composes music procedurally with Web Audio: each of
  the 100 levels has its own seeded tune in its world's musical style, plus
  menu, lobby, boss, victory and Kraken themes and 28 sound effects. Nothing
  is downloaded.
* **Characters** — `characters.js` draws Professor Atlas Owlington, Globby
  and the nine opponents as layered SVG with moods (idle, happy, sad,
  thinking, talking, surprised, celebrate), blinking and idle motion.
  `cutscenes.js` plays the short animated films (intro, each world, boss,
  Kraken, finale).
* **i18n** — `web/i18n/{en,sv}.json` for the interface; questions carry both
  languages from the server. Numbers in texts are tokens (`{km:8849}`) that
  the client formats in metric or imperial units.
* **Responsive** — one layout grid that switches to a stacked portrait layout
  on phones; the root font size is fluid so a 4K TV gets the same layout at
  larger scale. Everything works with touch, mouse, keyboard or a remote.
* **Settings** are stored in `localStorage` (`geoquiz.settings.v1`).

## Security

See [SECURITY.md](SECURITY.md). In short: strict CSP (`script-src 'self'`, no
inline script), no third-party requests except the configured map tiles, a
64 KiB body limit, rate limiting, validated input, and at run time Landlock
(read-only config/TLS, read-write data dir, bind only the game port),
seccomp, dropped capabilities and `no_new_privs`, on top of the systemd
unit's hardening and optional SELinux/AppArmor policies.

## Arcade launcher

GeoQuiz follows the launcher contract: `-listen/-port/-data-dir` flags, a
health endpoint, a high-score list in the launcher's format, the language
field in its settings object, and an explicit exit message to the parent
frame. See [ARCADE.md](ARCADE.md).
