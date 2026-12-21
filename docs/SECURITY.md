# GeoQuiz security and hardening guide

This document is for operators who run GeoQuiz on a Linux server. It explains
what GeoQuiz defends against and every hardening layer that ships with it,
from the binary's own sandbox to the systemd unit, SELinux/AppArmor policies,
HTTP headers and TLS. For every configuration key and command-line flag, see
[docs/USAGE.md](USAGE.md).

GeoQuiz is designed so that each layer works on its own: if your distribution
has no SELinux, or the kernel is too old for Landlock, the remaining layers
still apply.

---

## 1. Threat model

**What GeoQuiz is:** a single static Go binary that serves the web client
(HTML/JS/CSS, sounds, images, question database are all embedded), a small
JSON API and WebSocket endpoints for multiplayer rooms. Its only persistent
state is the high-score file and similar small files in the data directory
(`/var/lib/geoquiz`).

**What it is not:** it has no user accounts, no passwords, no e-mail, no
payment, no chat and no file uploads. Map tiles and map styles are fetched by
the *browser* directly from the configured provider; the server itself makes
**no outbound network connections**.

**Assets worth protecting**

| Asset | Why |
|---|---|
| The host running the server | The main concern: a bug in GeoQuiz must not become a foothold on the machine. |
| TLS private key | Impersonation of the site. |
| High-score list | Integrity (cheating, offensive names) – low value but visible. |
| Availability | Players in a game room should not be kicked by one abusive client. |

**Adversaries considered**

* Anonymous internet clients sending malformed or oversized requests,
  floods, or attempts to exploit parser bugs.
* Players trying to cheat (forged scores, guessing other rooms' codes,
  injecting markup through player names).
* A compromise of the GeoQuiz process itself (e.g. a future memory-safety
  bug in a dependency): the layers below aim to make such a compromise
  useless — no reading of other files, no writing outside the data dir, no
  new processes, no privilege escalation, no pivoting through the network.

**Out of scope:** a malicious local root user, kernel exploits, and the
security of third-party map tile providers (the browser talks to them
directly; restrict them with `mapProvider`, see below).

---

## 2. Layer 1 – the in-process sandbox

The binary sandboxes itself during start-up. The code is ported from the
`internal/sandbox` package of
[rom/arcadelauncher](https://github.com/rom/arcadelauncher). It is applied
*after* the configuration and TLS files have been read and the listen
socket has been bound, and before the first request is served.

Steps, in order:

1. **Privilege drop when started as root (optional).** If the process runs
   as UID 0 (for example started by hand with `sudo` to bind port 443), it
   switches to an unprivileged user (the `geoquiz` user) after binding. Under
   the shipped systemd unit it already starts as `geoquiz`, so this step is a
   no-op there.
2. **`PR_SET_NO_NEW_PRIVS`.** Neither GeoQuiz nor anything it could ever
   execute can gain privileges via setuid/setgid binaries or file
   capabilities. Required for unprivileged seccomp.
3. **Landlock filesystem rules** (Linux ≥ 5.13). The process restricts
   itself to:
   * read-only: the configuration file and the TLS certificate/key files;
   * read-write: the data directory (`dataDir`) only;
   * nothing else — not `/etc/passwd`, not `/home`, not `/proc` of other
     processes. All game assets are embedded in the binary, so no other file
     access is needed.

   **Network rules** (Landlock ABI ≥ 4, Linux ≥ 6.7): TCP bind is limited to
   the configured listen port. On older kernels the filesystem rules still apply and the
   network part is silently skipped (best-effort), unless `sandbox.strict`
   is set.
4. **seccomp-BPF deny-list.** A filter returns `EPERM` for system calls a
   web game server never needs, including `ptrace`, `process_vm_readv`,
   `process_vm_writev`, `mount`, `umount2`, `pivot_root`, `chroot`,
   `kexec_load`, `kexec_file_load`, `init_module`, `finit_module`,
   `delete_module`, `bpf`, `keyctl`, `add_key`, `request_key`, `perf_event_open`,
   `userfaultfd`, `swapon`/`swapoff`, `reboot`, `setns`/`unshare` and similar.
   A deny-list (instead of an allow-list) is used deliberately so that Go
   runtime upgrades that start using a new syscall cannot break the server.
5. **Capability drop.** After the port is bound, all capabilities are
   cleared from the effective, permitted, inheritable and ambient sets
   (and the bounding set where permitted). `CAP_NET_BIND_SERVICE` is only
   ever needed for the `bind()` call itself.
6. **No core dumps.** `RLIMIT_CORE` is set to 0 and `PR_SET_DUMPABLE` to 0,
   so the TLS key cannot leak via a core file and other processes of the
   same user cannot `ptrace` or read `/proc/<pid>/mem`.

### Configuration (`sandbox.*`)

| Key | Default | Meaning |
|---|---|---|
| `sandbox.enabled` | `true` | Master switch for all steps above. |
| `sandbox.strict` | `false` | Abort start-up if any enabled step cannot be applied (e.g. kernel without Landlock). With `false`, unavailable features are logged and skipped. |
| `sandbox.landlock` | `true` | Apply Landlock filesystem (and, if supported, network) rules. |
| `sandbox.seccomp` | `true` | Install the seccomp deny-list. |
| `sandbox.dropCapabilities` | `true` | Drop all capabilities after binding. |
| `sandbox.noNewPrivs` | `true` | Set `PR_SET_NO_NEW_PRIVS`. |

The start-up log (`journalctl -u geoquiz`) states which steps were applied.
Turn steps off only to diagnose a problem; recommended production setting is
everything on, and `strict: true` once you have confirmed your kernel
supports everything.

---

## 3. Layer 2 – systemd unit

File: `deploy/systemd/geoquiz.service` (installed by `scripts/install.sh`).
Check the resulting exposure score with:

```sh
systemd-analyze security geoquiz
```

| Setting | Effect |
|---|---|
| `User=geoquiz`, `Group=geoquiz`, `DynamicUser=no` | Runs as a dedicated, static system user (no login shell, no home) created by the installer. A static user is used so that TLS files can be `chown`ed to it. |
| `NoNewPrivileges=yes` | Same as `PR_SET_NO_NEW_PRIVS`, enforced from the first instruction. |
| `CapabilityBoundingSet=` / `AmbientCapabilities=CAP_NET_BIND_SERVICE` | Only the right to bind ports < 1024. **The installer removes both when the port is ≥ 1024**, leaving an empty capability set. |
| `PrivateUsers=no` | Required: in a private user namespace the ambient `CAP_NET_BIND_SERVICE` would not apply to the host network namespace. |
| `SecureBits=noroot-locked`, `RestrictSUIDSGID=yes` | No root-equivalent semantics, no creation of set-uid/gid files. |
| `ProtectSystem=strict`, `ReadWritePaths=/var/lib/geoquiz` | The entire file system is read-only except the state directory. |
| `StateDirectory=geoquiz` (0700), `ConfigurationDirectory=geoquiz` | systemd creates `/var/lib/geoquiz` and `/etc/geoquiz` with correct ownership. |
| `ProtectHome=yes`, `InaccessiblePaths=` | `/home`, `/root`, `/run/user`, mail spools are invisible. |
| `PrivateTmp=yes`, `PrivateDevices=yes`, `DevicePolicy=closed` | Own `/tmp`; only pseudo devices like `/dev/null`, `/dev/urandom`. |
| `NoExecPaths=/`, `ExecPaths=` | Only the GeoQuiz binary (and `kill` for reload) may be executed. |
| `ProtectKernelTunables/Modules/Logs`, `ProtectControlGroups`, `ProtectClock`, `ProtectHostname` | No changes to kernel, modules, kernel log, cgroups, clock or hostname. |
| `ProtectProc=invisible`, `ProcSubset=pid` | `/proc` shows only GeoQuiz's own processes and no system-wide info. |
| `RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX` | No raw, packet or netlink sockets. |
| `RestrictNamespaces=yes`, `RestrictRealtime=yes`, `LockPersonality=yes` | No container escapes via namespaces, no RT scheduling, no personality tricks. |
| `MemoryDenyWriteExecute=yes` | No W+X memory (Go does not need it). |
| `PrivateMounts=yes`, `PrivateIPC=yes`, `KeyringMode=private`, `RemoveIPC=yes` | Isolated mount table, IPC and kernel keyring. |
| `SystemCallArchitectures=native` | Blocks 32-bit syscall ABI tricks. |
| `SystemCallFilter=@system-service` then `~@privileged @resources …` | Allow-list of ordinary service syscalls minus privileged ones. `setrlimit`/`prlimit64`, `capset` and `@sandbox` (seccomp, Landlock) are re-allowed because the Go runtime raises `RLIMIT_NOFILE` and the in-process sandbox needs them. **Keep `setrlimit` working** if you edit the filter. |
| `UMask=0077` | Files created by GeoQuiz are private. |
| `LimitNOFILE=65536`, `LimitCORE=0`, `TasksMax=512`, `MemoryMax=512M`, `CPUQuota=200%` | Resource ceilings against floods and leaks. Adjust for very large events. |
| `Restart=on-failure` | Automatic recovery. |
| `ExecReload=/bin/kill -HUP $MAINPID` | `systemctl reload geoquiz` reloads TLS certificates without dropping rooms. |
| `IPAddressDeny=` / `IPAddressAllow=` (commented) | Optional: restrict which client networks may connect (e.g. LAN-only parties). |

---

## 4. Layer 3 – SELinux (Fedora, RHEL, CentOS Stream, …)

Files: `deploy/selinux/geoquiz.te`, `geoquiz.fc`, `geoquiz.if`, `build.sh`.

```sh
sudo dnf install selinux-policy-devel policycoreutils-python-utils
sudo deploy/selinux/build.sh --port 8080          # or: scripts/install.sh --selinux
```

`build.sh` compiles the module, loads it with `semodule -i`, labels the
binary, `/etc/geoquiz` and `/var/lib/geoquiz` with `restorecon`, and assigns
the listen port the `geoquiz_port_t` type with `semanage port`. Port 8080 is
normally `http_cache_port_t`; the script modifies the mapping in that case.

| Type | Applies to | Access granted to `geoquiz_t` |
|---|---|---|
| `geoquiz_exec_t` | `/usr/local/bin/geoquiz` | Entry point; systemd transitions into `geoquiz_t`. |
| `geoquiz_etc_t` | `/etc/geoquiz(/.*)?` | Read-only (config and `tls/`). |
| `geoquiz_var_lib_t` | `/var/lib/geoquiz(/.*)?` | Read/write. |
| `cert_t` | `/etc/pki`, `/etc/ssl`, `/etc/letsencrypt` | Read-only (TLS certificates). |
| `geoquiz_port_t` | the listen port | `name_bind`. Boolean `geoquiz_bind_http_port` additionally allows `http_port_t` (80/443): `--http-ports`. |

Also allowed: accepting TCP connections, journald/syslog logging, reading
`/dev/urandom`, minimal `/proc/self` and sysfs reads that the Go runtime does
(e.g. `/sys/kernel/mm/transparent_hugepage/hpage_pmd_size`). **Not allowed:**
outbound TCP connections, executing programs, `execmem`, ptrace, reading user
home directories.

Troubleshooting: `ausearch -m AVC -c geoquiz -ts recent`. Remove with
`deploy/selinux/build.sh --remove`.

---

## 5. Layer 4 – AppArmor (Debian, Ubuntu, openSUSE, …)

File: `deploy/apparmor/usr.local.bin.geoquiz`.

```sh
sudo install -m 0644 deploy/apparmor/usr.local.bin.geoquiz /etc/apparmor.d/
sudo apparmor_parser -r /etc/apparmor.d/usr.local.bin.geoquiz   # or: scripts/install.sh --apparmor
```

The profile mirrors the SELinux policy: read-only `/etc/geoquiz/**` and
certificate directories (`/etc/letsencrypt/live|archive`, `/etc/ssl/certs`,
`/etc/pki/tls/certs`), read/write `/var/lib/geoquiz/**`, TCP/IPv4/IPv6 and
unix sockets only (no raw/packet/netlink), only `CAP_NET_BIND_SERVICE`
(and `CAP_SETPCAP` for dropping the bounding set), explicit denies for
executing binaries, ptrace, mount and home directories. AppArmor cannot
distinguish inbound from outbound TCP; outbound connections are blocked by
Landlock (ABI ≥ 4) and can be blocked by `IPAddressDeny=` in the unit.

Local additions go in `/etc/apparmor.d/local/usr.local.bin.geoquiz`. Debug
with `aa-complain /usr/local/bin/geoquiz` and `journalctl -k | grep DENIED`.

---

## 6. Layer 5 – HTTP application layer

**Response headers (every response)**

* `Content-Security-Policy`:
  * `default-src 'self'`; `script-src 'self'` (no inline scripts, no
    `eval`); `object-src 'none'`; `base-uri 'self'`; `form-action 'self'`.
  * `connect-src` and `img-src` contain `'self'` plus **only the tile/style
    hosts of the selected `mapProvider`** (`offline` adds none;
    `openfreemap`, `osm`, `protomaps` add their own hosts; `custom` adds the
    hosts of `mapStyleURL`/`tileURL`). `cspExtraConnect` / `cspExtraImg`
    append extra sources if you self-host tiles elsewhere.
  * `worker-src 'self' blob:` – required by MapLibre GL, which runs its tile
    workers from a blob URL.
  * `frame-ancestors` – configurable so GeoQuiz can be embedded in
    [rom/arcadelauncher](https://github.com/rom/arcadelauncher). When
    proxied through the arcade launcher, the launcher rewrites
    `frame-ancestors` itself.
* `X-Content-Type-Options: nosniff`
* `Referrer-Policy` – a strict policy, so tile providers learn as little as
  possible about the page the player is on
* `Permissions-Policy` disabling camera, microphone, geolocation, payment,
  USB and similar features the game never uses
* `Cross-Origin-Opener-Policy: same-origin`

**Request handling**

* Request body size limits on every API endpoint and WebSocket message.
* Server timeouts: `ReadHeaderTimeout`, `ReadTimeout`, `WriteTimeout`,
  `IdleTimeout`, plus a cap on header size – protects against slowloris.
* Per-IP rate limiting (`rateLimit.perMinute`, default 240). Behind a
  reverse proxy set `trustProxy: true` so the real client address from
  `X-Forwarded-For` is used — **only** if the proxy overwrites that header,
  otherwise clients can spoof it.
* Player and high-score names are sanitised server-side (length-limited,
  control characters removed) and rendered as text, never HTML, by the
  client.
* Online rooms are chat-free: players exchange only game actions, so there
  is no channel for harassment or spam.
* Room codes are generated with `crypto/rand` with enough entropy that
  guessing an active room is impractical; `maxRooms`, `maxPlayersPerRoom`
  and `roomIdleMinutes` bound memory use.
* No outbound connections: the server never fetches URLs supplied by
  clients (no SSRF surface).

---

## 7. Layer 6 – TLS

* Enable with `tlsCert` / `tlsKey` (or `-tls-cert` / `-tls-key`).
* Minimum version **TLS 1.2**; Go's default (modern) cipher suites and
  curves.
* **Hot reload:** `systemctl reload geoquiz` (SIGHUP) re-reads the
  certificate and key; existing connections and rooms continue.
* `scripts/gen-selfsigned.sh` – ECDSA P-256 self-signed certificate for LAN
  parties and testing (key written with mode 0600).
* `scripts/letsencrypt.sh` – obtains certificates via certbot (webroot or
  standalone) or lego, and installs a deploy hook that copies
  `fullchain.pem`/`privkey.pem` to `/etc/geoquiz/tls` (key `0600`, owned by
  `geoquiz`) and reloads the service. certbot renews via its own timer; for
  lego the script installs `geoquiz-lego-renew.timer`.
* Alternatively terminate TLS in a reverse proxy (nginx, Caddy, HAProxy) and
  keep GeoQuiz on `127.0.0.1` (the default `addr`).

---

## 8. Operations checklist

- [ ] Installed with `scripts/install.sh`; service runs as `geoquiz`
      (`ps -o user= -C geoquiz`).
- [ ] `addr` is `127.0.0.1` behind a reverse proxy, or TLS is enabled when
      listening on a public address.
- [ ] Port ≥ 1024 → no capabilities in the unit (the installer does this);
      port 80/443 → `CAP_NET_BIND_SERVICE` only.
- [ ] `systemd-analyze security geoquiz` reports a low exposure level.
- [ ] Start-up log shows the in-process sandbox applied (Landlock, seccomp,
      capabilities dropped); consider `sandbox.strict: true`.
- [ ] SELinux module loaded (`semodule -l | grep geoquiz`, `ps -eZ | grep
      geoquiz_t`) **or** AppArmor profile enforcing (`aa-status`).
- [ ] `trustProxy` is `true` only behind a proxy that sets
      `X-Forwarded-For`.
- [ ] `mapProvider` set to what you actually use (`offline` for air-gapped
      events) so the CSP is as tight as possible.
- [ ] TLS key is `0600` and owned by `geoquiz`; certificate renewal tested
      (`certbot renew --dry-run` or `systemctl start geoquiz-lego-renew`).
- [ ] Firewall exposes only the game port (and 80 for ACME HTTP-01 if used).
- [ ] `/var/lib/geoquiz` included in backups (high scores).
- [ ] Logs monitored: `journalctl -u geoquiz -p warning`.
- [ ] Keep the binary updated (rebuild with a current Go toolchain for
      security fixes in the standard library).

## Reporting a vulnerability

Please report security problems privately via the GitHub security advisory
feature of the repository rather than a public issue.
