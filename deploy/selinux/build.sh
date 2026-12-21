#!/usr/bin/env bash
# Build, install and activate the GeoQuiz SELinux policy module.
#
# Usage: sudo deploy/selinux/build.sh [--port PORT] [--http-ports] [--remove] [--build-only]
#
# Requires: selinux-policy-devel (Fedora/RHEL) or selinux-policy-dev (Debian),
#           policycoreutils (semodule, restorecon), policycoreutils-python-utils
#           (semanage).
set -euo pipefail

PORT=8080
HTTP_PORTS=0
REMOVE=0
BUILD_ONLY=0
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEVEL_MAKEFILE="${DEVEL_MAKEFILE:-/usr/share/selinux/devel/Makefile}"

usage() {
  cat <<USAGE
Usage: $(basename "$0") [options]

Builds geoquiz.pp from geoquiz.te/.fc/.if, loads it with semodule, labels
the installed files with restorecon and assigns the TCP listen port to
geoquiz_port_t.

Options:
  --port PORT     TCP port GeoQuiz listens on (default: 8080).
                  Note: 8080 is normally labelled http_cache_port_t; this
                  script relabels it to geoquiz_port_t (semanage port -m).
  --http-ports    Also enable the geoquiz_bind_http_port boolean so the
                  service may bind 80/443 (http_port_t).
  --build-only    Only compile geoquiz.pp, do not install anything.
  --remove        Remove the port mapping and unload the module.
  -h, --help      Show this help.
USAGE
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --port) [[ $# -ge 2 ]] || { echo "--port needs a value" >&2; exit 2; }; PORT="$2"; shift 2 ;;
    --port=*) PORT="${1#*=}"; shift ;;
    --http-ports) HTTP_PORTS=1; shift ;;
    --build-only) BUILD_ONLY=1; shift ;;
    --remove) REMOVE=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "unknown option: $1" >&2; usage >&2; exit 2 ;;
  esac
done

if ! [[ "$PORT" =~ ^[0-9]+$ ]] || (( PORT < 1 || PORT > 65535 )); then
  echo "invalid port: $PORT" >&2; exit 2
fi

need() { command -v "$1" >/dev/null 2>&1 || { echo "missing command: $1 ($2)" >&2; exit 1; }; }

if (( REMOVE )); then
  need semanage "policycoreutils-python-utils"
  need semodule "policycoreutils"
  semanage port -d -t geoquiz_port_t -p tcp "$PORT" 2>/dev/null || true
  semodule -r geoquiz
  echo "GeoQuiz SELinux module removed."
  exit 0
fi

[[ -f "$DEVEL_MAKEFILE" ]] || { echo "missing $DEVEL_MAKEFILE (install selinux-policy-devel)" >&2; exit 1; }

# Build in a scratch directory so the source tree stays clean.
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
cp "$HERE/geoquiz.te" "$HERE/geoquiz.fc" "$HERE/geoquiz.if" "$WORK/"
make -C "$WORK" -f "$DEVEL_MAKEFILE" geoquiz.pp
if (( BUILD_ONLY )); then
  cp "$WORK/geoquiz.pp" "$HERE/geoquiz.pp"
  echo "Built $HERE/geoquiz.pp"
  exit 0
fi

[[ $EUID -eq 0 ]] || { echo "must run as root to install the module" >&2; exit 1; }
need semodule "policycoreutils"
need semanage "policycoreutils-python-utils"
need restorecon "policycoreutils"

semodule -i "$WORK/geoquiz.pp"

# Assign the listen port. -a fails if the port already has a type (e.g. 8080
# is http_cache_port_t), in which case modify it instead.
if ! semanage port -a -t geoquiz_port_t -p tcp "$PORT" 2>/dev/null; then
  semanage port -m -t geoquiz_port_t -p tcp "$PORT"
fi

if (( HTTP_PORTS )); then
  setsebool -P geoquiz_bind_http_port on
fi

for p in /usr/local/bin/geoquiz /etc/geoquiz /var/lib/geoquiz; do
  if [[ -e "$p" ]]; then restorecon -RFv "$p"; fi
done

echo "GeoQuiz SELinux module loaded; tcp/$PORT -> geoquiz_port_t."
echo "Restart the service: systemctl restart geoquiz"
echo "Check denials with:  ausearch -m AVC -c geoquiz -ts recent"
