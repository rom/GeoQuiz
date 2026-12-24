# GeoQuiz 🌍

**The quirky geography quiz.** Capitals and flags, mountains and rivers,
famous buildings, odd animals, record-breaking railways and far too many
facts about cheese — on a spinning 3D globe, hosted by Professor Atlas
Owlington and his tiny globe friend Globby.

![GeoQuiz home screen](docs/images/home.jpg)

* **Lots of question types** — multiple choice, drop a pin on the map, click
  the country, estimate a number, pick them all ("Which 5 countries export
  the most bananas?", "Name the 8 countries that border France"); flags, outlines, capitals, cities,
  borders, landscapes, landmarks, population, records and more. Questions are
  generated from the data, so a game rarely repeats: 212 countries, about 2600
  cities, 387 physical features, 126 landmarks, 820 hand-written
  bilingual trivia questions, 576 photo subjects and over 800 airports,
  airlines, vehicle makers, metros, trains, composers, painters, writers,
  festivals, dances, national symbols and tourist sights.
* **Climate** — real average temperatures (1991–2020) for 379 cities and
  205 countries, plus summer water temperatures of lakes: "Which city is
  coldest in January?", "When is it warmest in Sydney?", "Guess the July
  average in Stockholm", in °C or °F.
* **Top lists** — the biggest exporters of bananas, corn, beer and coffee
  (2024 trade figures), the countries with the most skyscrapers, elk and
  reindeer, where wild polar bears live, the most populous French-, Spanish-
  and English-speaking countries, the capitals closest to the poles, and how
  the world's people are spread over the continents.
* **Transport, tourism, culture and national facts** — airport codes, flag
  carriers, which metro opened first, famous trains and boats; the most
  visited countries and holiday experiences; composers, painters, paintings
  and where they hang, writers, festivals and dances; national flowers,
  trees, instruments, sports and mottos.
* **Photo questions** — "What is this?" and "Where does this come from?"
  with freely licensed Wikimedia Commons photos of minerals and metals,
  drinks, baking, dishes, pets, animals, plants, vehicles, houses,
  artefacts, musical instruments, clothing and sports.
* **Learn as you play** — every answer is shown on the map with a short,
  often silly, fact. The results screen lists what you learned, with a
  green tick for what you got right and a red cross for what you missed.
* **Strict geography or mixed** with food, animals, languages, history and
  culture.
* **Any area** — the whole world, a continent, a region (EU, the Nordics,
  the Balkans, South-East Asia, the Caribbean …) or a single country.
* **12 rulesets** — Classic, Time Attack, Survival, Globe-onaire (money
  ladder with lifelines), Higher or Lower, Map Hunter, Flag Frenzy, Capital
  Chase, Guesstimate, Pub Quiz, Buzzer Battle and the World Tour.
* **World Tour** — 100 levels in 10 worlds with a guardian boss at the end of
  each, ending with the Kraken Cartographer.
* **Six difficulties** — super easy, easy, normal, hard, super hard, insane.
* **Play with others** — against computer characters, pass-and-play on one
  device, a buzzer party on one keyboard, or online rooms across phones and
  computers.
* **English and Swedish** (flags in the top right corner), metric or imperial units.
* **Characters, cutscenes and music** — detailed animated SVG characters,
  short animated films, a procedurally composed tune for every level and
  sound effects; no downloads needed.
* **Top 10**, **demo mode**, **built-in help**, **themes**, **key
  rebinding** — and it works on phones, tablets, desktops and 4K TVs.
* **A single hardened Go binary** — Landlock, seccomp, dropped
  capabilities, a strict CSP, a hardened systemd unit, SELinux and AppArmor
  policies, and scripts for self-signed or Let's Encrypt certificates.
* **Fits the [arcade launcher](https://github.com/rom/arcadelauncher)** —
  starts with the launcher's flags and returns to it cleanly.

## Screenshots

| | |
|---|---|
| ![Flag Frenzy against Mei](docs/images/flags.jpg) | ![Map Hunter](docs/images/maphunter.jpg) |
| Flag Frenzy against a computer rival | Map Hunter: click the country |
| ![The answer on the map](docs/images/reveal.jpg) | ![Globe-onaire](docs/images/globeonaire.jpg) |
| Every answer is shown on the map, with a fact | Globe-onaire: the money ladder and lifelines |
| ![World Tour](docs/images/worldtour.jpg) | ![Guesstimate](docs/images/estimate.jpg) |
| The 100-level World Tour | Guesstimate: how many, how high, how long? |
| ![A photo question: what kind of vehicle is this?](docs/images/photo-name.jpg) | ![A photo answer revealed on the map](docs/images/photo-reveal.jpg) |
| Photo questions: what is this? (every photo is credited) | Where does it come from? The answer lights up on the map |
| ![World Tour picture round](docs/images/picture-round.jpg) | ![Results with ticks and crosses](docs/images/results.jpg) |
| A World Tour picture round | What you learned: a green tick or a red cross for each question |
| ![Game setup](docs/images/setup.jpg) | ![Intro cutscene](docs/images/cutscene.jpg) |
| Players, ruleset, area, difficulty | Cutscenes |
| ![Swedish, night theme](docs/images/home-sv-night.jpg) | ![Settings](docs/images/settings.jpg) |
| På svenska, Night flight theme | Settings |
| ![Built-in help](docs/images/help.jpg) | |
| Built-in help | |

<p align="center">
  <img src="docs/images/phone-home.jpg" width="260" alt="GeoQuiz on a phone">
  <img src="docs/images/phone-play.jpg" width="260" alt="A photo question on a phone">
</p>

## Quick start

You need Go 1.24 or newer.

```bash
make build
```

```bash
bin/geoquiz -port 8080 -sandbox=false
```

Open <http://127.0.0.1:8080/>. Add `?demo` to watch the attract mode.

To install it as a hardened service with optional TLS, see
[docs/INSTALL.md](docs/INSTALL.md).

## Configuration

Every option is a command-line flag, a key in a JSON file (`-config`) or a
`GEOQUIZ_*` environment variable:

```bash
geoquiz -addr 0.0.0.0 -port 9000 -data-dir /var/lib/geoquiz -lang sv -map-provider offline
```

```bash
geoquiz -config /etc/geoquiz/geoquiz.json
```

Maps come from OpenFreeMap by default (no key needed); Protomaps, OpenStreetMap
raster tiles, your own OpenMapTiles/PMTiles source or a fully offline
outline map can be chosen instead. All options are in
[docs/USAGE.md](docs/USAGE.md).

## Documentation

* [docs/USAGE.md](docs/USAGE.md) — options, variants, difficulties, controls, online rooms
* [docs/INSTALL.md](docs/INSTALL.md) — building, systemd, TLS, reverse proxy, maps, photos
* [docs/DESIGN.md](docs/DESIGN.md) — architecture and design
* [docs/SECURITY.md](docs/SECURITY.md) — hardening layers
* [docs/ARCADE.md](docs/ARCADE.md) — arcade launcher integration and catalogue entry
* [docs/DATA.md](docs/DATA.md) — data sources, licences and formats

## Development

```bash
make check
```

runs `go vet`, the tests (every question kind, every scope and difficulty,
all 100 levels, variety) and a gofmt check. The web client is plain ES
modules in `web/` with no build step; it is embedded into the binary, so
rebuild after changing it. `tools/preview-audio.html` and
`tools/preview-characters.html` preview the music and the characters.

## Licences

GeoQuiz is free software under the GNU GPL v3 ([LICENSE](LICENSE)). The sandbox package comes from arcadelauncher
(GPL-3.0). Map data © OpenStreetMap contributors; Natural Earth (public
domain); country data from mledoze/countries (ODbL); flags from flag-icons
(MIT); MapLibre GL JS (BSD); fonts Fredoka and Nunito (OFL). Details in
[docs/DATA.md](docs/DATA.md).
