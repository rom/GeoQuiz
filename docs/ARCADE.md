# GeoQuiz in the arcade launcher

GeoQuiz runs on its own, and it also fits the
[arcadelauncher](https://github.com/rom/arcadelauncher) contract:

| Launcher expects | GeoQuiz |
|---|---|
| listen on a given address and port | `-listen {address} -port {port}` (`-addr` works too) |
| a per-game data directory | `-data-dir {data}`; only high scores are written |
| real client addresses behind the proxy | `-trust-proxy-headers=true` (alias `-trust-proxy`) |
| a health check | `GET /healthz` or `GET /api/health` |
| a high-score list | `GET /api/highscores?variant=all&difficulty=all` → `{"entries":[{name, score, date, variant, difficulty, …}]}` |
| a "round over" signal | `POST /api/highscores` when a game ends |
| the arcade's language | the bridge writes `lang` into `localStorage["geoquiz.settings.v1"]`; GeoQuiz otherwise takes the first of `navigator.languages` it has, then the server's `defaultLang`, then English |
| leaving the game | hold Esc (handled by the launcher's bridge), or **Back to the arcade** in the menu, which posts `{source: "arcade-bridge", type: "exit"}` to the parent frame |
| key mapping | arrows, Enter (start/confirm), Esc (back), digits 1–5 for answers |

When the game is framed, the home menu shows **Back to the arcade**. When it is
opened directly with `-arcade https://arcade.example` set, the same button
navigates back there.

The launcher embeds games in a frame on its own origin. GeoQuiz sends
`X-Frame-Options`/`frame-ancestors 'self'` by default; when the launcher
proxies the game under its own origin (path routing), that already works.
With host routing, add the launcher's origin:

```bash
geoquiz -frame-ancestors "'self',https://arcade.example"
```

The in-process sandbox stays on under the launcher; the launcher's own
sandbox applies on top.

## Catalogue entry

Add to the `games` list of the launcher's `arcade.json`:

```json
{
  "id": "geoquiz",
  "title": "GeoQuiz",
  "tagline": "The quirky geography quiz",
  "description": "Capitals, flags, mountains, rivers, landmarks and very odd facts on a spinning 3D globe. Twelve rulesets, a 100-level World Tour, computer rivals, pass-and-play, buzzer parties and online rooms.",
  "genre": "Quiz",
  "released": "2026-12-21",
  "color": "#e8743b",
  "cover": "geoquiz.jpg",
  "players": "1–12",
  "tags": ["geography", "100 levels", "6 difficulties", "online"],
  "command": "geoquiz",
  "args": ["-listen", "{address}", "-port", "{port}", "-data-dir", "{data}", "-trust-proxy-headers=true"],
  "healthPath": "/healthz",
  "highScores": {
    "paths": ["/api/highscores?variant=all&difficulty=all"],
    "list": "entries",
    "name": "name",
    "score": "score",
    "date": "date",
    "detail": "variant",
    "submitPath": "/api/highscores"
  },
  "language": { "storage": "geoquiz.settings.v1", "field": "lang", "create": true },
  "controls": [
    { "keys": "Mouse / touch", "action": "Answer, place pins" },
    { "keys": "1 – 5", "action": "Choose an answer" },
    { "keys": "Enter", "action": "Confirm / next" },
    { "keys": "H", "action": "Hint" },
    { "keys": "A L Z M", "action": "Buzzers (party)" },
    { "keys": "Esc", "action": "Pause / back" }
  ],
  "keys": {
    "up": "ArrowUp", "down": "ArrowDown", "left": "ArrowLeft", "right": "ArrowRight",
    "a": "Enter", "b": "KeyH", "x": "Digit1", "y": "Digit2",
    "start": "Enter", "select": "Escape"
  },
  "source": {
    "repo": "https://github.com/rom/geoquiz",
    "build": "make build",
    "install": ["bin/geoquiz:geoquiz"]
  },
  "translations": {
    "sv": {
      "tagline": "Den knasiga geografifrågesporten",
      "description": "Huvudstäder, flaggor, berg, floder, landmärken och väldigt udda fakta på en snurrande 3D-jordglob. Tolv spelvarianter, Världsturnén med 100 nivåer, datormotståndare, turas om, knappfester och onlinerum.",
      "genre": "Frågesport",
      "players": "1–12",
      "tags": ["geografi", "100 nivåer", "6 svårighetsgrader", "online"],
      "controls": [
        { "keys": "Mus / pek", "action": "Svara, sätt nålar" },
        { "keys": "1 – 5", "action": "Välj svar" },
        { "keys": "Enter", "action": "Bekräfta / nästa" },
        { "keys": "H", "action": "Ledtråd" },
        { "keys": "A L Z M", "action": "Knappar (fest)" },
        { "keys": "Esc", "action": "Paus / tillbaka" }
      ]
    }
  }
}
```

A cover image can be made from `docs/images/home.jpg`.
