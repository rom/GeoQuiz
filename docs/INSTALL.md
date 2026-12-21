# Installing GeoQuiz

GeoQuiz is one static binary with everything embedded. You need Go 1.24 or
newer to build it; nothing else is required at run time.

## Quick start (development)

```bash
make build
```

```bash
bin/geoquiz -port 8080 -data-dir ./data -sandbox=false
```

Open <http://127.0.0.1:8080/>. Add `?demo` for the attract mode and
`?nointro` to skip the intro film.

## As a hardened systemd service (Linux)

```bash
sudo scripts/install.sh --port 8080
```

The script builds a static binary (`CGO_ENABLED=0`), creates the `geoquiz`
system user, installs

| Path | What |
|---|---|
| `/usr/local/bin/geoquiz` | the binary |
| `/etc/geoquiz/geoquiz.json` | configuration (from `deploy/geoquiz.json.example`) |
| `/etc/geoquiz/tls/` | certificates, if you use TLS |
| `/var/lib/geoquiz/` | high scores (the only writable directory) |
| `/etc/systemd/system/geoquiz.service` | the hardened unit |

and enables the service. Options: `--selinux` builds and loads the SELinux
policy in `deploy/selinux/`, `--apparmor` loads the AppArmor profile in
`deploy/apparmor/`, `--no-build` uses an existing `bin/geoquiz`, `--dry-run`
shows what would happen, and `--uninstall [--purge]` removes it again.

```bash
systemctl status geoquiz
```

```bash
journalctl -u geoquiz -f
```

At start-up the log lists which sandbox steps were applied, for example
`sandbox applied noNewPrivs=true landlockABI=7 capsDropped=true seccomp=true`.
See [SECURITY.md](SECURITY.md) for every layer of hardening.

Ports below 1024 need `CAP_NET_BIND_SERVICE`; the install script keeps it in
the unit's bounding set only for such ports. The usual setup is GeoQuiz on a
high port behind a reverse proxy, or TLS directly on 8443.

## TLS

### Self-signed (LAN parties, testing)

```bash
sudo scripts/gen-selfsigned.sh -o /etc/geoquiz/tls quiz.local 192.168.1.20
```

The certificate covers `localhost`, `127.0.0.1`, `::1` and every name or
address you add. Then set in `/etc/geoquiz/geoquiz.json`:

```json
"tlsCert": "/etc/geoquiz/tls/geoquiz.crt",
"tlsKey": "/etc/geoquiz/tls/geoquiz.key"
```

### Let's Encrypt

```bash
sudo scripts/letsencrypt.sh -d quiz.example.org -m you@example.org
```

The script uses certbot (or lego when certbot is missing) with an HTTP-01
challenge (standalone on port 80 by default, or `--webroot DIR`), copies the
certificate to `/etc/geoquiz/tls/fullchain.pem` and `privkey.pem`, and runs
`systemctl reload geoquiz`. GeoQuiz re-reads its certificate on `SIGHUP`, so
renewals never drop running games. Renewal runs from certbot's own timer, or
from a `geoquiz-lego-renew.timer` the script installs for lego.

## Behind a reverse proxy

Run GeoQuiz on `127.0.0.1` and pass `-trust-proxy` so the rate limiter uses
`X-Forwarded-For`. The online rooms use Server-Sent Events: turn off response
buffering for `/api/rooms/*/events` (nginx: `proxy_buffering off;` — GeoQuiz
also sends `X-Accel-Buffering: no`).

```nginx
location / {
    proxy_pass http://127.0.0.1:8080;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_buffering off;
    proxy_read_timeout 1h;
}
```

## Maps

The default map provider is OpenFreeMap (free, no key). Other choices, set
with `-map-provider` or `"mapProvider"`:

| Provider | Needs | Notes |
|---|---|---|
| `openfreemap` | nothing | OpenMapTiles vector tiles, Liberty style. |
| `protomaps` | `protomapsKey` | Protomaps hosted tiles. |
| `osm` | nothing | Outline map while asking, OpenStreetMap raster tiles at the reveal. Respect the [tile usage policy](https://operations.osmfoundation.org/policies/tiles/). |
| `custom` | `mapStyleURL` or `tileURL` | Your own style, or a self-hosted OpenMapTiles / PMTiles source. |
| `offline` | nothing | Built-in Natural Earth country outlines; no network at all. |

The Content-Security-Policy is built from the provider, so only that host is
contacted. Add more hosts with `cspExtraConnect` / `cspExtraImg`.

## Photos

The landmark, animal and food questions can show photos, and the photo
questions (minerals, drinks, baking, pets, vehicles, buildings, artefacts …)
need them. They are fetched once from Wikimedia Commons (free licences only)
with:

```bash
make images
```

which writes `web/img/{landmarks,animals,food,pictures}/*.webp` and the
attributions in `web/data/credits.json`; rebuild afterwards. The repository
already contains the photos, so this is only needed after adding items.
Wikimedia rate-limits hard, so the script batches its lookups, waits as long
as `Retry-After` asks and keeps a cache in `bin/`. Without a photo, landmark,
animal and food questions name the subject in text, and photo questions for
that item are skipped.
