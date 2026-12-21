#!/usr/bin/env bash
# Build and install GeoQuiz as a hardened systemd service.
#
# Usage: sudo scripts/install.sh [--port PORT] [--selinux] [--apparmor]
#                                [--no-build] [--no-start] [--dry-run]
#        sudo scripts/install.sh --uninstall [--purge]
set -euo pipefail

PROG="$(basename "$0")"
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

PREFIX_BIN="/usr/local/bin"
ETC_DIR="/etc/geoquiz"
DATA_DIR="/var/lib/geoquiz"
UNIT_DIR="/etc/systemd/system"
DOC_DIR="/usr/local/share/doc/geoquiz"
SVC_USER="geoquiz"
PORT=""
SELINUX=0
APPARMOR=0
BUILD=1
START=1
UNINSTALL=0
PURGE=0
DRY_RUN=0

usage() {
  cat <<USAGE
Usage: $PROG [options]

Builds GeoQuiz (static, CGO_ENABLED=0), creates the "geoquiz" system user,
installs the binary to $PREFIX_BIN, the config to $ETC_DIR/geoquiz.json
(an existing config is never overwritten) and the hardened systemd unit to
$UNIT_DIR, then enables and starts the service.

Options:
      --port PORT     Listen port written into a NEW config (default 8080).
                      Also used for the SELinux port label. For ports >= 1024
                      the unit's CAP_NET_BIND_SERVICE is removed.
      --selinux       Build and load the SELinux module (deploy/selinux).
      --apparmor      Install and load the AppArmor profile (deploy/apparmor).
      --no-build      Use an existing bin/geoquiz instead of building.
      --no-start      Install but do not enable/start the service.
      --uninstall     Stop and remove the service, binary, unit and policies.
      --purge         With --uninstall: also delete $ETC_DIR, $DATA_DIR and
                      the geoquiz user.
      --dry-run       Print the commands instead of running them.
  -h, --help          Show this help.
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

while [[ $# -gt 0 ]]; do
  case "$1" in
    --port) [[ $# -ge 2 ]] || die "--port needs a value"; PORT="$2"; shift 2 ;;
    --port=*) PORT="${1#*=}"; shift ;;
    --selinux) SELINUX=1; shift ;;
    --apparmor) APPARMOR=1; shift ;;
    --no-build) BUILD=0; shift ;;
    --no-start) START=0; shift ;;
    --uninstall) UNINSTALL=1; shift ;;
    --purge) PURGE=1; shift ;;
    --dry-run) DRY_RUN=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) die "unknown argument: $1 (see --help)" ;;
  esac
done

if [[ -n "$PORT" ]]; then
  if ! [[ "$PORT" =~ ^[0-9]+$ ]] || ! (( PORT >= 1 && PORT <= 65535 )); then die "invalid --port: $PORT"; fi
fi
(( PURGE && ! UNINSTALL )) && die "--purge only makes sense with --uninstall"
(( DRY_RUN )) || [[ $EUID -eq 0 ]] || die "must be run as root (or use --dry-run)"

have() { command -v "$1" >/dev/null 2>&1; }

# ---------------------------------------------------------------------------
uninstall() {
  log "stopping and disabling geoquiz.service"
  local systemd=0
  if (( DRY_RUN )) || [[ -d /run/systemd/system ]]; then systemd=1; fi
  if (( systemd )); then run systemctl disable --now geoquiz.service || true; fi
  run rm -f "$UNIT_DIR/geoquiz.service" "$PREFIX_BIN/geoquiz"
  if (( systemd )); then run systemctl daemon-reload; fi
  if [[ -e /etc/apparmor.d/usr.local.bin.geoquiz ]]; then
    log "removing AppArmor profile"
    if have apparmor_parser; then run apparmor_parser -R /etc/apparmor.d/usr.local.bin.geoquiz || true; fi
    run rm -f /etc/apparmor.d/usr.local.bin.geoquiz
  fi
  if have semodule && grep -qw geoquiz < <(semodule -l 2>/dev/null); then
    log "removing SELinux module"
    run "$REPO/deploy/selinux/build.sh" --remove --port "${PORT:-8080}" || true
  fi
  run rm -rf "$DOC_DIR"
  if (( PURGE )); then
    log "purging config, data and user"
    run rm -rf "$ETC_DIR" "$DATA_DIR"
    if id -u "$SVC_USER" >/dev/null 2>&1; then run userdel "$SVC_USER"; fi
  else
    log "kept $ETC_DIR and $DATA_DIR (use --purge to delete them)"
  fi
  log "GeoQuiz uninstalled."
}

if (( UNINSTALL )); then uninstall; exit 0; fi

# ---------------------------------------------------------------------------
# 1. Build
if (( BUILD )); then
  have go || die "Go toolchain not found (or use --no-build with a prebuilt bin/geoquiz)"
  log "building bin/geoquiz"
  (
    cd "$REPO"
    run env CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o bin/geoquiz ./cmd/geoquiz
  )
fi
(( DRY_RUN )) || [[ -x "$REPO/bin/geoquiz" ]] || die "$REPO/bin/geoquiz not found"

# 2. System user (no home, no login shell)
if id -u "$SVC_USER" >/dev/null 2>&1; then
  log "user $SVC_USER exists"
else
  log "creating system user $SVC_USER"
  NOLOGIN="$(command -v nologin || echo /usr/sbin/nologin)"
  run useradd --system --user-group --no-create-home --home-dir "$DATA_DIR" \
      --shell "$NOLOGIN" --comment "GeoQuiz game server" "$SVC_USER"
fi

# 3. Binary
log "installing binary to $PREFIX_BIN/geoquiz"
run install -D -m 0755 -o root -g root "$REPO/bin/geoquiz" "$PREFIX_BIN/geoquiz"

# 4. Config (never overwrite) and directories
run install -d -m 0750 -o root -g "$SVC_USER" "$ETC_DIR"
run install -d -m 0750 -o root -g "$SVC_USER" "$ETC_DIR/tls"
run install -d -m 0700 -o "$SVC_USER" -g "$SVC_USER" "$DATA_DIR"
if [[ -e "$ETC_DIR/geoquiz.json" ]]; then
  log "keeping existing $ETC_DIR/geoquiz.json"
  if [[ -n "$PORT" ]]; then
    log "NOTE: --port not applied to the existing config; edit \"port\" in $ETC_DIR/geoquiz.json"
  fi
else
  log "installing config $ETC_DIR/geoquiz.json"
  if (( DRY_RUN )); then
    echo "[dry-run] install deploy/geoquiz.json.example -> $ETC_DIR/geoquiz.json (port ${PORT:-8080})"
  else
    tmp="$(mktemp)"
    sed -E "s/(\"port\":[[:space:]]*)[0-9]+/\1${PORT:-8080}/" "$REPO/deploy/geoquiz.json.example" >"$tmp"
    install -m 0640 -o root -g "$SVC_USER" "$tmp" "$ETC_DIR/geoquiz.json"
    rm -f "$tmp"
  fi
fi
EFFECTIVE_PORT="${PORT:-}"
if [[ -z "$EFFECTIVE_PORT" && -r "$ETC_DIR/geoquiz.json" ]]; then
  EFFECTIVE_PORT="$(sed -nE 's/.*"port":[[:space:]]*([0-9]+).*/\1/p' "$ETC_DIR/geoquiz.json" | head -n1)"
fi
EFFECTIVE_PORT="${EFFECTIVE_PORT:-8080}"

# 5. systemd unit
log "installing systemd unit (port $EFFECTIVE_PORT)"
if (( DRY_RUN )); then
  echo "[dry-run] install deploy/systemd/geoquiz.service -> $UNIT_DIR/geoquiz.service"
else
  tmp="$(mktemp)"
  if (( EFFECTIVE_PORT >= 1024 )); then
    # No privileged port: drop CAP_NET_BIND_SERVICE entirely.
    sed -e 's/^CapabilityBoundingSet=CAP_NET_BIND_SERVICE$/CapabilityBoundingSet=/' \
        -e 's/^AmbientCapabilities=CAP_NET_BIND_SERVICE$/AmbientCapabilities=/' \
        "$REPO/deploy/systemd/geoquiz.service" >"$tmp"
  else
    cp "$REPO/deploy/systemd/geoquiz.service" "$tmp"
  fi
  install -m 0644 -o root -g root "$tmp" "$UNIT_DIR/geoquiz.service"
  rm -f "$tmp"
fi
run install -d -m 0755 "$DOC_DIR"
if [[ -f "$REPO/docs/SECURITY.md" ]]; then run install -m 0644 "$REPO/docs/SECURITY.md" "$DOC_DIR/"; fi

# 6. Mandatory access control (optional)
if (( SELINUX )); then
  log "loading SELinux module"
  se_args=(--port "$EFFECTIVE_PORT")
  if (( EFFECTIVE_PORT == 80 || EFFECTIVE_PORT == 443 )); then se_args+=(--http-ports); fi
  run "$REPO/deploy/selinux/build.sh" "${se_args[@]}"
fi
if (( APPARMOR )); then
  have apparmor_parser || (( DRY_RUN )) || die "apparmor_parser not found"
  log "loading AppArmor profile"
  run install -m 0644 "$REPO/deploy/apparmor/usr.local.bin.geoquiz" /etc/apparmor.d/usr.local.bin.geoquiz
  run apparmor_parser -r /etc/apparmor.d/usr.local.bin.geoquiz
fi

# 7. Enable and start
if (( DRY_RUN )) || [[ -d /run/systemd/system ]]; then
  run systemctl daemon-reload
  if (( START )); then
    run systemctl enable --now geoquiz.service
    run systemctl --no-pager --lines=5 status geoquiz.service || true
  fi
fi

cat <<DONE

GeoQuiz installed.
  config:   $ETC_DIR/geoquiz.json   (see docs/USAGE.md)
  data:     $DATA_DIR
  logs:     journalctl -u geoquiz -f
  security: systemd-analyze security geoquiz
  TLS:      scripts/gen-selfsigned.sh or scripts/letsencrypt.sh
DONE
