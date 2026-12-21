#!/usr/bin/env bash
# Obtain and renew a Let's Encrypt certificate for GeoQuiz.
#
# Uses certbot when available (webroot or standalone HTTP-01 challenge) and
# falls back to lego. After every issuance/renewal a deploy hook copies the
# certificate and key into /etc/geoquiz/tls (owned by the geoquiz user, key
# mode 0600) and runs "systemctl reload geoquiz" - GeoQuiz reloads its TLS
# files on SIGHUP, so no restart (and no dropped game rooms) is needed.
#
# Renewal:
#   certbot - certbot packages ship their own certbot.timer (systemd) or cron
#             job that runs "certbot renew" twice a day; the deploy hook is
#             installed into /etc/letsencrypt/renewal-hooks/deploy/ and runs
#             automatically. This script does not add another timer.
#   lego    - lego has no scheduler, so this script installs
#             geoquiz-lego-renew.{service,timer} (daily, randomised).
set -euo pipefail

PROG="$(basename "$0")"
DOMAINS=()
EMAIL=""
MODE="standalone"          # standalone | webroot
WEBROOT=""
STAGING=0
CLIENT="auto"              # auto | certbot | lego
TLS_DIR="/etc/geoquiz/tls"
SVC_USER="geoquiz"
SERVICE="geoquiz"
LEGO_PATH="/var/lib/geoquiz-lego"
HTTP_PORT=80
DRY_RUN=0
HOOK="/usr/local/sbin/geoquiz-cert-deploy"
STAGING_URL="https://acme-staging-v02.api.letsencrypt.org/directory"

usage() {
  cat <<USAGE
Usage: $PROG -d DOMAIN [-d DOMAIN ...] -m EMAIL [options]

Obtain or renew a Let's Encrypt certificate and deploy it to GeoQuiz.

Required:
  -d, --domain NAME      Domain name (repeatable; the first one is primary)
  -m, --email ADDR       Contact e-mail for the ACME account

Challenge:
      --standalone       Run a temporary HTTP server on port 80 (default).
                         Port 80 must be free (GeoQuiz must not listen on it).
      --webroot DIR      Put challenge files in DIR, served at
                         http://DOMAIN/.well-known/acme-challenge/ by an
                         existing web server / reverse proxy.
      --http-port PORT   Port for --standalone (default 80; use with a
                         port forward from 80).

Options:
      --staging          Use the Let's Encrypt staging CA (for testing;
                         certificates are NOT trusted by browsers).
      --client NAME      certbot | lego | auto (default: auto = certbot,
                         then lego).
      --tls-dir DIR      Where GeoQuiz reads its cert/key (default $TLS_DIR)
      --user USER        Owner of the deployed files (default $SVC_USER)
      --service NAME     systemd unit to reload (default $SERVICE)
      --lego-path DIR    lego state directory (default $LEGO_PATH)
      --dry-run          Print what would be done, change nothing.
  -h, --help             Show this help.

Afterwards set in /etc/geoquiz/geoquiz.json:
  "tlsCert": "$TLS_DIR/fullchain.pem",
  "tlsKey":  "$TLS_DIR/privkey.pem",
  "port":    443
(binding 443 needs CAP_NET_BIND_SERVICE, granted by the systemd unit).

Examples:
  sudo $PROG -d quiz.example.org -m admin@example.org --staging
  sudo $PROG -d quiz.example.org -m admin@example.org --webroot /var/www/acme
USAGE
}

die() { echo "$PROG: error: $*" >&2; exit 2; }
log() { echo "==> $*"; }
run() {
  if (( DRY_RUN )); then
    printf '[dry-run]'; printf ' %q' "$@"; printf '\n'
  else
    "$@"
  fi
}

need_val() { [[ $# -ge 2 && -n "$2" ]] || die "$1 needs a value"; }

while [[ $# -gt 0 ]]; do
  case "$1" in
    -d|--domain) need_val "$@"; DOMAINS+=("$2"); shift 2 ;;
    -m|--email) need_val "$@"; EMAIL="$2"; shift 2 ;;
    --standalone) MODE="standalone"; shift ;;
    --webroot) need_val "$@"; MODE="webroot"; WEBROOT="$2"; shift 2 ;;
    --http-port) need_val "$@"; HTTP_PORT="$2"; shift 2 ;;
    --staging) STAGING=1; shift ;;
    --client) need_val "$@"; CLIENT="$2"; shift 2 ;;
    --tls-dir) need_val "$@"; TLS_DIR="$2"; shift 2 ;;
    --user) need_val "$@"; SVC_USER="$2"; shift 2 ;;
    --service) need_val "$@"; SERVICE="$2"; shift 2 ;;
    --lego-path) need_val "$@"; LEGO_PATH="$2"; shift 2 ;;
    --dry-run) DRY_RUN=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) die "unknown argument: $1 (see --help)" ;;
  esac
done

# ---- validation -----------------------------------------------------------
(( ${#DOMAINS[@]} > 0 )) || die "at least one --domain is required"
for d in "${DOMAINS[@]}"; do
  [[ "$d" =~ ^([A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$ ]] \
    || die "invalid domain name: $d (wildcards need DNS-01, which this script does not do)"
done
[[ "$EMAIL" =~ ^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$ ]] || die "a valid --email is required"
if ! [[ "$HTTP_PORT" =~ ^[0-9]+$ ]] || ! (( HTTP_PORT >= 1 && HTTP_PORT <= 65535 )); then die "invalid --http-port"; fi
[[ "$TLS_DIR" == /* ]] || die "--tls-dir must be an absolute path"
[[ "$LEGO_PATH" == /* ]] || die "--lego-path must be an absolute path"
[[ "$SERVICE" =~ ^[A-Za-z0-9@._-]+$ ]] || die "invalid --service"
[[ "$SVC_USER" =~ ^[a-z_][a-z0-9_-]*$ ]] || die "invalid --user"
if [[ "$MODE" == webroot ]]; then
  [[ "$WEBROOT" == /* ]] || die "--webroot must be an absolute path"
  (( DRY_RUN )) || [[ -d "$WEBROOT" ]] || die "webroot $WEBROOT does not exist"
fi
case "$CLIENT" in auto|certbot|lego) ;; *) die "--client must be auto, certbot or lego" ;; esac
if (( ! DRY_RUN )); then
  [[ $EUID -eq 0 ]] || die "must be run as root (use --dry-run to preview)"
  id -u "$SVC_USER" >/dev/null 2>&1 || die "user $SVC_USER does not exist (run scripts/install.sh first)"
fi

if [[ "$CLIENT" == auto ]]; then
  if command -v certbot >/dev/null 2>&1; then CLIENT=certbot
  elif command -v lego >/dev/null 2>&1; then CLIENT=lego
  else die "neither certbot nor lego found; install one (e.g. apt install certbot / dnf install certbot)"
  fi
fi
command -v "$CLIENT" >/dev/null 2>&1 || (( DRY_RUN )) || die "$CLIENT not found"

PRIMARY="${DOMAINS[0]}"

# ---- deploy hook ------------------------------------------------------------
# Works for both clients: certbot exports RENEWED_LINEAGE, lego exports
# LEGO_CERT_PATH / LEGO_CERT_KEY_PATH.
write_hook() {
  log "installing deploy hook $HOOK"
  if (( DRY_RUN )); then echo "[dry-run] write $HOOK"; return; fi
  install -d -m 0755 "$(dirname "$HOOK")"
  cat >"$HOOK.tmp" <<HOOK
#!/usr/bin/env bash
# Generated by GeoQuiz scripts/letsencrypt.sh - copies the renewed certificate
# into $TLS_DIR and asks GeoQuiz to reload it (SIGHUP).
set -euo pipefail
TLS_DIR=$(printf '%q' "$TLS_DIR")
SVC_USER=$(printf '%q' "$SVC_USER")
SERVICE=$(printf '%q' "$SERVICE")
if [[ -n "\${RENEWED_LINEAGE:-}" ]]; then
  CERT="\$RENEWED_LINEAGE/fullchain.pem"; KEY="\$RENEWED_LINEAGE/privkey.pem"
elif [[ -n "\${LEGO_CERT_PATH:-}" ]]; then
  CERT="\$LEGO_CERT_PATH"; KEY="\$LEGO_CERT_KEY_PATH"
elif [[ \$# -eq 2 ]]; then
  CERT="\$1"; KEY="\$2"
else
  echo "usage: \$0 FULLCHAIN PRIVKEY (or run from certbot/lego)" >&2; exit 2
fi
install -d -m 0750 -o root -g "\$SVC_USER" "\$TLS_DIR"
install -m 0644 -o root -g "\$SVC_USER" "\$CERT" "\$TLS_DIR/.fullchain.pem.new"
install -m 0600 -o "\$SVC_USER" -g "\$SVC_USER" "\$KEY" "\$TLS_DIR/.privkey.pem.new"
mv -f "\$TLS_DIR/.fullchain.pem.new" "\$TLS_DIR/fullchain.pem"
mv -f "\$TLS_DIR/.privkey.pem.new" "\$TLS_DIR/privkey.pem"
if command -v restorecon >/dev/null 2>&1; then restorecon -R "\$TLS_DIR" || true; fi
if systemctl is-active --quiet "\$SERVICE"; then
  systemctl reload "\$SERVICE"
fi
echo "geoquiz-cert-deploy: deployed \$CERT to \$TLS_DIR"
HOOK
  chmod 0755 "$HOOK.tmp"
  mv -f "$HOOK.tmp" "$HOOK"
}

# ---- certbot ---------------------------------------------------------------
run_certbot() {
  local args=(certonly --non-interactive --agree-tos --email "$EMAIL"
              --cert-name "$SERVICE" --keep-until-expiring --expand
              --key-type ecdsa --elliptic-curve secp256r1
              --deploy-hook "$HOOK")
  (( STAGING )) && args+=(--staging)
  if [[ "$MODE" == webroot ]]; then
    args+=(--webroot -w "$WEBROOT")
  else
    args+=(--standalone --http-01-port "$HTTP_PORT")
  fi
  for d in "${DOMAINS[@]}"; do args+=(-d "$d"); done

  # Make every future "certbot renew" run the hook too.
  if (( ! DRY_RUN )); then
    install -d -m 0755 /etc/letsencrypt/renewal-hooks/deploy
    ln -sf "$HOOK" /etc/letsencrypt/renewal-hooks/deploy/geoquiz.sh
  fi
  run certbot "${args[@]}"

  # certbot only runs the deploy hook when a certificate was actually issued;
  # deploy the existing one as well so a re-run always leaves GeoQuiz current.
  if (( ! DRY_RUN )) && [[ -f "/etc/letsencrypt/live/$SERVICE/fullchain.pem" ]]; then
    RENEWED_LINEAGE="/etc/letsencrypt/live/$SERVICE" "$HOOK"
  fi

  if systemctl list-unit-files certbot.timer >/dev/null 2>&1 \
     || systemctl list-unit-files snap.certbot.renew.timer >/dev/null 2>&1 \
     || [[ -e /etc/cron.d/certbot ]]; then
    log "renewal: handled by certbot's own timer/cron job (hook in /etc/letsencrypt/renewal-hooks/deploy/)"
  else
    log "WARNING: no certbot timer or cron job found - schedule 'certbot renew' yourself,"
    log "         e.g. systemctl enable --now certbot.timer"
  fi
}

# ---- lego ------------------------------------------------------------------
lego_args() {
  local a=(--accept-tos --email "$EMAIL" --path "$LEGO_PATH" --key-type ec256)
  (( STAGING )) && a+=(--server "$STAGING_URL")
  if [[ "$MODE" == webroot ]]; then
    a+=(--http --http.webroot "$WEBROOT")
  else
    a+=(--http --http.port ":$HTTP_PORT")
  fi
  for d in "${DOMAINS[@]}"; do a+=(--domains "$d"); done
  printf '%s\0' "${a[@]}"
}

run_lego() {
  local args=()
  mapfile -d '' args < <(lego_args)
  run install -d -m 0700 "$LEGO_PATH"
  if [[ -f "$LEGO_PATH/certificates/$PRIMARY.crt" ]]; then
    run lego "${args[@]}" renew --days 30 --renew-hook "$HOOK"
  else
    run lego "${args[@]}" run --run-hook "$HOOK"
  fi
  if (( ! DRY_RUN )); then
    "$HOOK" "$LEGO_PATH/certificates/$PRIMARY.crt" "$LEGO_PATH/certificates/$PRIMARY.key"
  fi

  log "installing systemd timer geoquiz-lego-renew.timer"
  local cmd
  cmd="$(command -v lego || echo /usr/local/bin/lego)"
  for a in "${args[@]}"; do cmd+=" $(printf '%q' "$a")"; done
  cmd+=" renew --days 30 --renew-hook $(printf '%q' "$HOOK")"
  if (( DRY_RUN )); then
    echo "[dry-run] ExecStart=$cmd"
    return
  fi
  cat >/etc/systemd/system/geoquiz-lego-renew.service <<UNIT
[Unit]
Description=Renew GeoQuiz Let's Encrypt certificate (lego)
After=network-online.target
Wants=network-online.target

[Service]
Type=oneshot
ExecStart=$cmd
PrivateTmp=yes
ProtectHome=yes
NoNewPrivileges=yes
UNIT
  cat >/etc/systemd/system/geoquiz-lego-renew.timer <<UNIT
[Unit]
Description=Daily renewal check for the GeoQuiz certificate

[Timer]
OnCalendar=daily
RandomizedDelaySec=6h
Persistent=true

[Install]
WantedBy=timers.target
UNIT
  systemctl daemon-reload
  systemctl enable --now geoquiz-lego-renew.timer
}

log "client: $CLIENT, challenge: $MODE, domains: ${DOMAINS[*]}$( (( STAGING )) && echo ' (STAGING)')"
write_hook
case "$CLIENT" in
  certbot) run_certbot ;;
  lego) run_lego ;;
esac

cat <<DONE

Done. Point GeoQuiz at the deployed files (/etc/geoquiz/geoquiz.json):
  "tlsCert": "$TLS_DIR/fullchain.pem",
  "tlsKey":  "$TLS_DIR/privkey.pem"
then: systemctl restart $SERVICE   (later renewals only need a reload, done by the hook)
DONE
