# Data sources and licences

All data is embedded in the binary; nothing is fetched at run time except the
map tiles of the configured provider.

| Data | Source | Licence |
|---|---|---|
| Country outlines, bounding boxes, populated places | [Natural Earth](https://www.naturalearthdata.com/) 1:50m countries, 1:10m populated places | Public domain |
| Country names (en/sv), capitals, borders, area, landlocked, calling codes, TLDs, currencies, languages | [mledoze/countries](https://github.com/mledoze/countries) | ODbL 1.0 |
| Flags | [flag-icons](https://github.com/lipis/flag-icons) | MIT (`web/img/flags/LICENSE`) |
| Map engine | [MapLibre GL JS](https://maplibre.org/) 5.x, CSP build | BSD-3-Clause (`web/vendor/maplibre/LICENSE.txt`) |
| Map tiles | [OpenFreeMap](https://openfreemap.org/) / [OpenMapTiles](https://openmaptiles.org/), [Protomaps](https://protomaps.com/), [OpenStreetMap](https://www.openstreetmap.org/copyright) | © OpenStreetMap contributors (ODbL); attribution shown on the map |
| Fonts | Fredoka, Nunito (Google Fonts) | SIL Open Font License 1.1 (`web/fonts/OFL-*.txt`) |
| Photos (optional) | Wikimedia Commons, via `tools/fetch-images.py` | Free licences only (CC0, public domain, CC BY, CC BY-SA); author and licence in `web/data/credits.json`, shown under each photo |
| Physical features, landmarks, animals, foods, photo subjects, country facts, trivia | Written for GeoQuiz from general reference knowledge | Same licence as GeoQuiz |
| Sandbox code | [arcadelauncher](https://github.com/rom/arcadelauncher) `internal/sandbox` | GPL-3.0 |

Music, sound effects, characters and cutscenes are generated in code
(`web/js/audio.js`, `characters.js`, `cutscenes.js`) and use no samples or
image files.

## Files

| File | Contents |
|---|---|
| `internal/data/countries.json` | 212 countries and territories: codes, names and capitals in English and Swedish, coordinates, continent, sub-region, regions (EU, Nordic, Balkans …), population, area, neighbours, bounding box, fame 1–5 |
| `internal/data/cities.json` | about 2600 cities with population, coordinates and capital flags |
| `internal/data/curated/physical.json` | mountains, rivers, lakes, islands, deserts, volcanoes, waterfalls, seas |
| `internal/data/curated/landmarks.json` | 126 landmarks with city, country, coordinates, year, height and a fact |
| `internal/data/curated/animals.json` | 69 animals with native countries and national-animal status |
| `internal/data/curated/foods.json` | 76 national dishes |
| `internal/data/curated/pictures.json` | 576 photo subjects in thirteen sets (minerals and metals, drinks, baking, food, pets, animals, plants, vehicles, houses and buildings, artefacts, musical instruments, clothing, sports) with English and Swedish names, a country where one fits, fame 1–5 and a fact; used by the "What is this?" and "Where does this come from?" photo questions. `ask` says which of the two an item may be used for (photos that show the name on a label are only asked "where from"); `image` names a Commons file when the article's lead image is not free or not a good picture of the subject |
| `internal/data/curated/countryfacts.json` | currency, languages, driving side, calling code, TLD, time zones, national day, longest railway … for 172 countries |
| `internal/data/curated/trivia_*.json` | 820 hand-written bilingual questions with four options, difficulty, category, scope tags and an explanatory fact |
| `web/data/countries.geojson` | simplified outlines for the map layers and offline mode |
| `web/img/world-mini.svg` | the spinning globe on the home screen |

## Rebuilding the generated files

`tools/dataprep.py` rebuilds `countries.json`, `cities.json` and
`countries.geojson`. Download into one directory:

* `ne_50m_admin_0_countries.zip` and `ne_10m_populated_places_simple.zip`
  from Natural Earth (extract them into a `ne/` subdirectory),
* `countries.json` from mledoze/countries,

then run

```bash
python3 tools/dataprep.py /path/to/downloads
```

`tools/worldsvg.py` redraws `web/img/world-mini.svg`.

## Trivia format

```json
{
  "id": "se_lagom",
  "q": {"en": "…", "sv": "…"},
  "a": {"en": ["right", "wrong", "wrong", "wrong"], "sv": ["rätt", "fel", "fel", "fel"]},
  "fact": {"en": "…", "sv": "…"},
  "difficulty": 3,
  "cat": "culture",
  "strict": false,
  "countries": ["SE"], "continents": ["Europe"], "regions": ["Nordic", "EU"],
  "num": {"value": 10450000, "unit": "people"},
  "lat": 59.33, "lon": 18.07
}
```

The first answer is the right one; the game shuffles them. Numbers in texts
are written as unit tokens — `{km:2706}`, `{m:8849}`, `{km2:450295}`,
`{c:-89}`, `{kmh:300}`, `{kg:5}`, `{pop:1000000}` — so the client can show
them in metric or imperial units. Questions with `num` can also be asked as
estimates; with `lat`/`lon` the answer is shown on the map.

## Accuracy

Figures are rounded reference values. Some are disputed (the length of the
Nile versus the Amazon, the height of mountains, what counts as a city's
population); facts mention it where it matters. Corrections are welcome —
edit the JSON and run `go test ./internal/quiz/`, which checks that every
question kind can still be generated.
