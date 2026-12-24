# Using GeoQuiz

## Running

```bash
geoquiz -port 8080 -data-dir /var/lib/geoquiz
```

Settings are applied in this order, later ones winning:

1. built-in defaults,
2. a JSON file given with `-config FILE` (or `GEOQUIZ_CONFIG`),
3. environment variables `GEOQUIZ_<FLAG>` (for example `GEOQUIZ_PORT=9000`,
   `GEOQUIZ_MAP_PROVIDER=offline`),
4. command-line flags.

`geoquiz -print-config` prints the effective configuration as JSON — a good
starting point for a config file. Unknown keys in the file are an error, so
typos are caught at start-up.

### Command-line flags

| Flag | Default | Meaning |
|---|---|---|
| `-config FILE` | | JSON configuration file |
| `-addr IP`, `-listen IP` | `127.0.0.1` | listen address (`0.0.0.0` for the whole LAN) |
| `-port N` | `8080` | listen port |
| `-data-dir DIR` | `data` | where high scores are kept |
| `-tls-cert FILE`, `-tls-key FILE` | | enable HTTPS (reloaded on `SIGHUP`) |
| `-trust-proxy`, `-trust-proxy-headers` | off | trust `X-Forwarded-For` (reverse proxy, arcade launcher) |
| `-log-level L` | `info` | `debug`, `info`, `warn`, `error` |
| `-lang en\|sv` | `en` | language for browsers that prefer neither |
| `-units metric\|imperial` | `metric` | default units for new players |
| `-demo` | off | every client starts in demo (attract) mode |
| `-map-provider P` | `openfreemap` | `openfreemap`, `protomaps`, `osm`, `custom`, `offline` |
| `-map-style-url URL` | | MapLibre style for `custom` |
| `-tile-url URL` | | vector tiles (TileJSON, `{z}/{x}/{y}` or `pmtiles://`) for `custom` |
| `-protomaps-key KEY` | | key for the Protomaps hosted tiles |
| `-max-rooms N` | `200` | simultaneous online rooms (`0` turns online play off) |
| `-max-players N` | `12` | players per room |
| `-room-idle MIN` | `60` | minutes before an idle room is closed |
| `-rate-limit N` | `240` | API requests per minute per IP (`0` = off) |
| `-frame-ancestors LIST` | `'self'` | who may embed the game in a frame (CSP) |
| `-arcade URL` | | launcher address to return to when the game is not framed |
| `-sandbox` | on | Landlock, seccomp, capabilities, no_new_privs |
| `-sandbox-strict` | off | refuse to start if a sandbox layer is unavailable |
| `-user NAME` | | drop to this user after binding (when started as root) |
| `-version` | | print the version |

### Configuration file

```json
{
  "addr": "0.0.0.0",
  "port": 8443,
  "dataDir": "/var/lib/geoquiz",
  "tlsCert": "/etc/geoquiz/tls/fullchain.pem",
  "tlsKey": "/etc/geoquiz/tls/privkey.pem",
  "defaultLang": "sv",
  "units": "metric",
  "mapProvider": "openfreemap",
  "maxRooms": 100,
  "rateLimit": { "perMinute": 240 },
  "sandbox": { "enabled": true, "strict": false }
}
```

See `deploy/geoquiz.json.example` for every key.

### HTTP endpoints

| Method and path | Purpose |
|---|---|
| `GET /api/health`, `GET /healthz` | liveness (`{"status":"ok"}`) |
| `GET /api/config` | client configuration (map provider, online on/off) |
| `GET /api/meta` | variants, difficulties, levels, regions, countries |
| `POST /api/questions` | generate questions for a scope/difficulty |
| `POST /api/level` | questions for a World Tour level |
| `GET /api/highscores?variant=all&difficulty=all` | top 10 lists |
| `POST /api/highscores` | submit a score |
| `POST /api/rooms`, `…/{code}/join`, `GET …/{code}/events` | online rooms |

## Playing

### The menu

* **Quick play** — ten classic questions about the whole world.
* **World Tour** — 100 levels in 10 worlds; beat a world's guardian to fly
  on. Stars are kept in the browser.
* **Party & friends** — choose variant, area, difficulty, strict/mixed,
  categories and players.
* **Play online** — create a room or join one with its code.
* **Top 10**, **Demo**, **Settings**, and **?** for the built-in help.

The flags in the top right corner switch between English and Swedish on every
screen, but not while a question or a film is on.

### Variants

| Variant | Rules |
|---|---|
| 🌍 Classic | Ten mixed questions against the clock. |
| ⏱️ Time Attack | 90 seconds; a right answer adds 2 s, a wrong one costs 5 s. A rules card comes first; the questions then follow on by themselves (no Next button) and the clock at the top shows the seconds left. |
| ❤️ Survival | Three lives (one on Insane); questions slowly get harder. |
| 💰 Globe-onaire | Climb a 15-step money ladder; safe havens at steps 5 and 10; lifelines 50:50, ask the audience and phone Atlas; walk away whenever you like. |
| ↕️ Higher or Lower | Which is bigger, higher, longer, more populous? Build a streak. |
| 📍 Map Hunter | Find places and countries on an unlabelled map. |
| 🚩 Flag Frenzy | 15 flags at double speed. |
| 🏛️ Capital Chase | Capitals both ways, and on the map. |
| 🎯 Guesstimate | Estimate populations, heights, lengths and areas. |
| 🍻 Pub Quiz | Four themed rounds of five; play your joker to double one round. |
| 🔔 Buzzer Battle | Buzz first, then answer; a wrong answer locks you out. |
| ✈️ World Tour | The 100-level campaign. |

### Difficulty

| Level | Options | Time | Hints | Subjects |
|---|---|---|---|---|
| Super easy | 3 | 45 s | 5 | only the most famous |
| Easy | 3 | 35 s | 4 | well known |
| Normal | 4 | 25 s | 3 | mixed |
| Hard | 4 | 20 s | 2 | less known, wrong answers nearby |
| Super hard | 4 | 15 s | 1 | obscure, neighbours as distractors |
| Insane | 5 | 10 s | 0 | everything, one life in Survival |

Map and estimate questions get five seconds extra. The timer can be relaxed
(double time) or switched off in Settings.

### Controls (defaults; change them in Settings)

| Key | Action |
|---|---|
| `1`–`5` | choose an answer |
| arrows | move focus, pan the map |
| `Enter` | confirm / next |
| `H` | hint |
| `L` | show map labels after the answer |
| `Esc` | pause / back |
| `M` | mute |
| `F` | full screen |
| `F1` | help |
| `A` `L` `Z` `M` | buzzers for players 1–4 in Buzzer Battle |

Touch and mouse work everywhere: tap an answer, tap the map to place a pin,
pinch to zoom.

### Settings

Language, units (metric or imperial), player name, default difficulty,
question timer, strict geography, colour theme (Explorer, Ocean, Night
flight, Jungle, Candy, High contrast), accent colour, text size, reduced
motion, cutscenes on/off, map style (online or offline outlines), map labels
after answers, music and effects volume, mute, key bindings, and buttons to
clear the "recently seen" list, reset the World Tour or reset everything.

### Online rooms

One player presses **Create a room** and shares the six-character code or
the link (`https://host/?room=ABC123`). Others press **Join**. The host
chooses the variant (Classic, Map Hunter, Flag Frenzy, Capital Chase,
Guesstimate, Higher or Lower, Pub Quiz, Buzzer Battle), difficulty, area and
number of questions, and starts. Everybody answers at the same time; the
server keeps the clock and scores. A dropped connection reconnects by itself.
