// Package config loads GeoQuiz's configuration from defaults, an optional
// JSON file, GEOQUIZ_* environment variables and command-line flags, in that
// order (later sources win).
package config

import (
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"net"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
)

// Sandbox configures the in-process confinement.
type Sandbox struct {
	Enabled          bool   `json:"enabled"`
	Strict           bool   `json:"strict"`
	Landlock         bool   `json:"landlock"`
	Seccomp          bool   `json:"seccomp"`
	DropCapabilities bool   `json:"dropCapabilities"`
	NoNewPrivs       bool   `json:"noNewPrivs"`
	User             string `json:"user"`
	Group            string `json:"group"`
}

// RateLimit configures the per-IP request limit.
type RateLimit struct {
	PerMinute int `json:"perMinute"`
}

// Config is the whole configuration.
type Config struct {
	Addr              string    `json:"addr"`
	Port              int       `json:"port"`
	DataDir           string    `json:"dataDir"`
	TLSCert           string    `json:"tlsCert"`
	TLSKey            string    `json:"tlsKey"`
	TrustProxy        bool      `json:"trustProxy"`
	LogLevel          string    `json:"logLevel"`
	DefaultLang       string    `json:"defaultLang"`
	Units             string    `json:"units"`
	Demo              bool      `json:"demo"`
	MapProvider       string    `json:"mapProvider"`
	MapStyleURL       string    `json:"mapStyleURL"`
	TileURL           string    `json:"tileURL"`
	ProtomapsKey      string    `json:"protomapsKey"`
	MaxRooms          int       `json:"maxRooms"`
	MaxPlayersPerRoom int       `json:"maxPlayersPerRoom"`
	RoomIdleMinutes   int       `json:"roomIdleMinutes"`
	ScoreFile         string    `json:"scoreFile"`
	FrameAncestors    []string  `json:"frameAncestors"`
	Sandbox           Sandbox   `json:"sandbox"`
	RateLimit         RateLimit `json:"rateLimit"`
	CSPExtraConnect   []string  `json:"cspExtraConnect"`
	CSPExtraImg       []string  `json:"cspExtraImg"`
	ArcadeLauncher    string    `json:"arcadeLauncher"`

	ConfigFile string `json:"-"`
}

// Default returns the built-in defaults.
func Default() Config {
	return Config{
		Addr: "127.0.0.1", Port: 8080, DataDir: "data", LogLevel: "info", DefaultLang: "en", Units: "metric",
		MapProvider: "openfreemap", MaxRooms: 200, MaxPlayersPerRoom: 12, RoomIdleMinutes: 60, ScoreFile: "scores.json",
		FrameAncestors: []string{"'self'"},
		Sandbox:        Sandbox{Enabled: true, Landlock: true, Seccomp: true, DropCapabilities: true, NoNewPrivs: true},
		RateLimit:      RateLimit{PerMinute: 240},
	}
}

// MapProviders are the accepted map providers.
var MapProviders = []string{"offline", "openfreemap", "osm", "protomaps", "custom"}

// Validate checks the configuration.
func (c *Config) Validate() error {
	var errs []error
	if c.Port < 1 || c.Port > 65535 {
		errs = append(errs, fmt.Errorf("port %d out of range", c.Port))
	}
	if c.Addr != "" && net.ParseIP(c.Addr) == nil && c.Addr != "localhost" {
		errs = append(errs, fmt.Errorf("addr %q is not an IP address", c.Addr))
	}
	if !slices.Contains([]string{"en", "sv"}, c.DefaultLang) {
		errs = append(errs, fmt.Errorf("defaultLang must be en or sv"))
	}
	if !slices.Contains([]string{"metric", "imperial"}, c.Units) {
		errs = append(errs, fmt.Errorf("units must be metric or imperial"))
	}
	if !slices.Contains(MapProviders, c.MapProvider) {
		errs = append(errs, fmt.Errorf("mapProvider must be one of %s", strings.Join(MapProviders, ", ")))
	}
	if c.MapProvider == "custom" && c.MapStyleURL == "" && c.TileURL == "" {
		errs = append(errs, fmt.Errorf("mapProvider custom needs mapStyleURL or tileURL"))
	}
	if (c.TLSCert == "") != (c.TLSKey == "") {
		errs = append(errs, fmt.Errorf("tlsCert and tlsKey must be given together"))
	}
	if !slices.Contains([]string{"debug", "info", "warn", "error"}, c.LogLevel) {
		errs = append(errs, fmt.Errorf("logLevel must be debug, info, warn or error"))
	}
	if c.MaxRooms < 0 || c.MaxPlayersPerRoom < 2 || c.MaxPlayersPerRoom > 64 {
		errs = append(errs, fmt.Errorf("maxRooms ≥ 0 and 2 ≤ maxPlayersPerRoom ≤ 64"))
	}
	if c.RateLimit.PerMinute < 0 {
		errs = append(errs, fmt.Errorf("rateLimit.perMinute must be ≥ 0"))
	}
	if strings.ContainsAny(c.ScoreFile, `/\`) || c.ScoreFile == "" || c.ScoreFile == ".." {
		errs = append(errs, fmt.Errorf("scoreFile must be a plain file name inside dataDir"))
	}
	for _, s := range append(append(append([]string{}, c.CSPExtraConnect...), c.CSPExtraImg...), c.FrameAncestors...) {
		if strings.ContainsAny(s, " ;,\n\r'\"") && s != "'self'" && s != "'none'" {
			errs = append(errs, fmt.Errorf("invalid CSP source %q", s))
		}
	}
	return errors.Join(errs...)
}

// ListenAddr is host:port.
func (c *Config) ListenAddr() string { return net.JoinHostPort(c.Addr, strconv.Itoa(c.Port)) }

// ScorePath is the absolute path of the score file.
func (c *Config) ScorePath() string { return filepath.Join(c.DataDir, c.ScoreFile) }

type strList struct{ p *[]string }

func (s strList) String() string {
	if s.p == nil {
		return ""
	}
	return strings.Join(*s.p, ",")
}

func (s strList) Set(v string) error {
	*s.p = nil
	for _, x := range strings.Split(v, ",") {
		if x = strings.TrimSpace(x); x != "" {
			*s.p = append(*s.p, x)
		}
	}
	return nil
}

// Load builds the configuration from args (without the program name).
// It returns flag.ErrHelp when -h was given. printConfig/version are
// reported through the returned Action.
type Action struct {
	PrintConfig bool
	Version     bool
}

// Load parses everything.
func Load(args []string, stderr io.Writer) (Config, Action, error) {
	cfg := Default()
	var act Action

	// First pass: find -config without failing on other flags.
	cfgFile := os.Getenv("GEOQUIZ_CONFIG")
	for i := 0; i < len(args); i++ {
		a := strings.TrimLeft(args[i], "-")
		if a == "config" && i+1 < len(args) {
			cfgFile = args[i+1]
		} else if strings.HasPrefix(a, "config=") {
			cfgFile = strings.TrimPrefix(a, "config=")
		}
	}
	if cfgFile != "" {
		b, err := os.ReadFile(cfgFile)
		if err != nil {
			return cfg, act, fmt.Errorf("reading config: %w", err)
		}
		dec := json.NewDecoder(strings.NewReader(string(b)))
		dec.DisallowUnknownFields()
		if err := dec.Decode(&cfg); err != nil {
			return cfg, act, fmt.Errorf("config %s: %w", cfgFile, err)
		}
		cfg.ConfigFile = cfgFile
	}

	fs := flag.NewFlagSet("geoquiz", flag.ContinueOnError)
	fs.SetOutput(stderr)
	fs.String("config", cfgFile, "JSON configuration file (env GEOQUIZ_CONFIG)")
	fs.StringVar(&cfg.Addr, "addr", cfg.Addr, "listen address (IP)")
	fs.StringVar(&cfg.Addr, "listen", cfg.Addr, "alias of -addr")
	fs.IntVar(&cfg.Port, "port", cfg.Port, "listen port")
	fs.StringVar(&cfg.DataDir, "data-dir", cfg.DataDir, "directory for high scores and state")
	fs.StringVar(&cfg.TLSCert, "tls-cert", cfg.TLSCert, "TLS certificate (PEM); enables HTTPS")
	fs.StringVar(&cfg.TLSKey, "tls-key", cfg.TLSKey, "TLS private key (PEM)")
	fs.BoolVar(&cfg.TrustProxy, "trust-proxy", cfg.TrustProxy, "trust X-Forwarded-For from the peer (behind a reverse proxy or the arcade launcher)")
	fs.BoolVar(&cfg.TrustProxy, "trust-proxy-headers", cfg.TrustProxy, "alias of -trust-proxy")
	fs.StringVar(&cfg.LogLevel, "log-level", cfg.LogLevel, "debug, info, warn or error")
	fs.StringVar(&cfg.DefaultLang, "lang", cfg.DefaultLang, "language for browsers that prefer neither: en or sv")
	fs.StringVar(&cfg.Units, "units", cfg.Units, "default units: metric or imperial")
	fs.BoolVar(&cfg.Demo, "demo", cfg.Demo, "start the client in demo (attract) mode")
	fs.StringVar(&cfg.MapProvider, "map-provider", cfg.MapProvider, "map tiles: "+strings.Join(MapProviders, ", "))
	fs.StringVar(&cfg.MapStyleURL, "map-style-url", cfg.MapStyleURL, "MapLibre style URL (custom provider)")
	fs.StringVar(&cfg.TileURL, "tile-url", cfg.TileURL, "vector tile source URL, TileJSON or pmtiles:// (custom/self-hosted OpenMapTiles)")
	fs.StringVar(&cfg.ProtomapsKey, "protomaps-key", cfg.ProtomapsKey, "API key for the Protomaps hosted tiles")
	fs.IntVar(&cfg.MaxRooms, "max-rooms", cfg.MaxRooms, "maximum simultaneous online rooms")
	fs.IntVar(&cfg.MaxPlayersPerRoom, "max-players", cfg.MaxPlayersPerRoom, "maximum players per online room")
	fs.IntVar(&cfg.RoomIdleMinutes, "room-idle", cfg.RoomIdleMinutes, "minutes before an idle room is closed")
	fs.IntVar(&cfg.RateLimit.PerMinute, "rate-limit", cfg.RateLimit.PerMinute, "requests per minute per IP for the API (0 = off)")
	fs.Var(strList{&cfg.FrameAncestors}, "frame-ancestors", "comma-separated CSP frame-ancestors (e.g. the arcade launcher origin)")
	fs.StringVar(&cfg.ArcadeLauncher, "arcade", cfg.ArcadeLauncher, "arcade launcher origin to return to when not framed (optional)")
	fs.BoolVar(&cfg.Sandbox.Enabled, "sandbox", cfg.Sandbox.Enabled, "apply the in-process sandbox (Landlock, seccomp, capabilities)")
	fs.BoolVar(&cfg.Sandbox.Strict, "sandbox-strict", cfg.Sandbox.Strict, "fail to start when a sandbox mechanism is unavailable")
	fs.StringVar(&cfg.Sandbox.User, "user", cfg.Sandbox.User, "switch to this user after binding (when started as root)")
	fs.BoolVar(&act.PrintConfig, "print-config", false, "print the effective configuration as JSON and exit")
	fs.BoolVar(&act.Version, "version", false, "print the version and exit")

	// Environment: GEOQUIZ_DATA_DIR etc. for every flag.
	var envErr error
	fs.VisitAll(func(f *flag.Flag) {
		if f.Name == "config" {
			return
		}
		key := "GEOQUIZ_" + strings.ToUpper(strings.ReplaceAll(f.Name, "-", "_"))
		if v, ok := os.LookupEnv(key); ok {
			if err := fs.Set(f.Name, v); err != nil {
				envErr = fmt.Errorf("%s: %w", key, err)
			}
		}
	})
	if envErr != nil {
		return cfg, act, envErr
	}
	if err := fs.Parse(args); err != nil {
		return cfg, act, err
	}
	if fs.NArg() > 0 {
		return cfg, act, fmt.Errorf("unexpected arguments: %v", fs.Args())
	}
	if abs, err := filepath.Abs(cfg.DataDir); err == nil {
		cfg.DataDir = abs
	}
	return cfg, act, cfg.Validate()
}
