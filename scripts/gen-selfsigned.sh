#!/usr/bin/env bash
# Generate a self-signed TLS certificate for GeoQuiz (ECDSA P-256).
#
# Usage: scripts/gen-selfsigned.sh [-d DAYS] [-o OUTDIR] [-f] [NAME|IP ...]
#
# The certificate always covers localhost, 127.0.0.1 and ::1, plus every
# extra DNS name or IP address given on the command line.
set -euo pipefail

DAYS=825
OUTDIR=./certs
FORCE=0
CN=""

usage() {
  cat <<USAGE
Usage: $(basename "$0") [options] [NAME|IP ...]

Creates OUTDIR/geoquiz.crt and OUTDIR/geoquiz.key (ECDSA P-256, mode 600)
valid for localhost, 127.0.0.1, ::1 and any extra host names / IPs given.

Options:
  -d, --days DAYS     Validity in days (default: $DAYS)
  -o, --out DIR       Output directory (default: $OUTDIR)
  -n, --cn NAME       Subject common name (default: first extra name or localhost)
  -f, --force         Overwrite existing files
  -h, --help          Show this help

Example:
  $(basename "$0") -d 365 -o /etc/geoquiz/tls quiz.lan 192.168.1.20
USAGE
}

die() { echo "error: $*" >&2; exit 2; }

NAMES=()
while [[ $# -gt 0 ]]; do
  case "$1" in
    -d|--days) [[ $# -ge 2 ]] || die "$1 needs a value"; DAYS="$2"; shift 2 ;;
    --days=*) DAYS="${1#*=}"; shift ;;
    -o|--out) [[ $# -ge 2 ]] || die "$1 needs a value"; OUTDIR="$2"; shift 2 ;;
    --out=*) OUTDIR="${1#*=}"; shift ;;
    -n|--cn) [[ $# -ge 2 ]] || die "$1 needs a value"; CN="$2"; shift 2 ;;
    -f|--force) FORCE=1; shift ;;
    -h|--help) usage; exit 0 ;;
    --) shift; NAMES+=("$@"); break ;;
    -*) die "unknown option: $1 (see --help)" ;;
    *) NAMES+=("$1"); shift ;;
  esac
done

if ! [[ "$DAYS" =~ ^[0-9]+$ ]] || ! (( DAYS > 0 )); then die "invalid --days: $DAYS"; fi
command -v openssl >/dev/null 2>&1 || die "openssl not found"

is_ipv4() { [[ "$1" =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]]; }
is_ipv6() { [[ "$1" == *:* && "$1" =~ ^[0-9A-Fa-f:.]+$ ]]; }
is_dns()  { [[ "$1" =~ ^(\*\.)?([A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)*[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?$ ]]; }

SAN="DNS:localhost,IP:127.0.0.1,IP:::1"
for n in "${NAMES[@]+"${NAMES[@]}"}"; do
  if is_ipv4 "$n" || is_ipv6 "$n"; then
    SAN+=",IP:$n"
  elif is_dns "$n"; then
    SAN+=",DNS:$n"
  else
    die "not a valid host name or IP address: $n"
  fi
done
if [[ -z "$CN" ]]; then
  CN="localhost"
  for n in "${NAMES[@]+"${NAMES[@]}"}"; do
    if ! is_ipv4 "$n" && ! is_ipv6 "$n"; then CN="$n"; break; fi
  done
fi

mkdir -p "$OUTDIR"
CRT="$OUTDIR/geoquiz.crt"
KEY="$OUTDIR/geoquiz.key"
if (( ! FORCE )) && [[ -e "$CRT" || -e "$KEY" ]]; then
  die "$CRT or $KEY already exists (use --force to overwrite)"
fi

umask 077
openssl req -x509 -new -nodes \
  -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 \
  -keyout "$KEY" -out "$CRT" -days "$DAYS" -sha256 \
  -subj "/O=GeoQuiz/CN=$CN" \
  -addext "subjectAltName=$SAN" \
  -addext "basicConstraints=critical,CA:FALSE" \
  -addext "keyUsage=critical,digitalSignature" \
  -addext "extendedKeyUsage=serverAuth" 2>/dev/null
chmod 600 "$KEY"
chmod 644 "$CRT"

ABS_OUT="$(cd "$OUTDIR" && pwd)"
cat <<DONE
Created self-signed certificate (valid $DAYS days):
  certificate: $ABS_OUT/geoquiz.crt
  private key: $ABS_OUT/geoquiz.key
  SAN:         $SAN

Use it with the command line:
  geoquiz -tls-cert $ABS_OUT/geoquiz.crt -tls-key $ABS_OUT/geoquiz.key

or in the config file (e.g. /etc/geoquiz/geoquiz.json):
  "tlsCert": "$ABS_OUT/geoquiz.crt",
  "tlsKey":  "$ABS_OUT/geoquiz.key"

For the systemd service, copy them to /etc/geoquiz/tls/ and make the key
readable by the service user:
  sudo install -d -m 0750 -o root -g geoquiz /etc/geoquiz/tls
  sudo install -m 0644 -o root -g geoquiz $ABS_OUT/geoquiz.crt /etc/geoquiz/tls/
  sudo install -m 0600 -o geoquiz -g geoquiz $ABS_OUT/geoquiz.key /etc/geoquiz/tls/
  sudo systemctl reload geoquiz
Browsers will warn about the self-signed certificate; use scripts/letsencrypt.sh
for a publicly trusted certificate.
DONE
