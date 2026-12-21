// Command geoquiz serves the GeoQuiz geography quiz game.
package main

import (
	"context"
	"crypto/tls"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"sync"
	"syscall"
	"time"

	"github.com/rom/geoquiz/internal/config"
	"github.com/rom/geoquiz/internal/data"
	"github.com/rom/geoquiz/internal/quiz"
	"github.com/rom/geoquiz/internal/rooms"
	"github.com/rom/geoquiz/internal/sandbox"
	"github.com/rom/geoquiz/internal/scores"
	"github.com/rom/geoquiz/internal/server"
	"github.com/rom/geoquiz/web"
)

// version is set at build time with -ldflags "-X main.version=...".
var version = "dev"

func main() {
	if err := run(); err != nil {
		if errors.Is(err, flag.ErrHelp) {
			os.Exit(0)
		}
		fmt.Fprintln(os.Stderr, "geoquiz:", err)
		os.Exit(1)
	}
}

// certHolder reloads the TLS certificate on SIGHUP.
type certHolder struct {
	mu       sync.RWMutex
	cert     *tls.Certificate
	certFile string
	keyFile  string
}

func (h *certHolder) load() error {
	c, err := tls.LoadX509KeyPair(h.certFile, h.keyFile)
	if err != nil {
		return err
	}
	h.mu.Lock()
	h.cert = &c
	h.mu.Unlock()
	return nil
}

func (h *certHolder) get(*tls.ClientHelloInfo) (*tls.Certificate, error) {
	h.mu.RLock()
	defer h.mu.RUnlock()
	return h.cert, nil
}

func run() error {
	cfg, act, err := config.Load(os.Args[1:], os.Stderr)
	if act.Version {
		fmt.Println("geoquiz", version)
		return nil
	}
	if err != nil {
		return err
	}
	if act.PrintConfig {
		enc := json.NewEncoder(os.Stdout)
		enc.SetIndent("", "  ")
		return enc.Encode(cfg)
	}

	var lvl slog.Level
	_ = lvl.UnmarshalText([]byte(cfg.LogLevel))
	log := slog.New(slog.NewTextHandler(os.Stderr, &slog.HandlerOptions{Level: lvl}))
	slog.SetDefault(log)

	if err := os.MkdirAll(cfg.DataDir, 0o750); err != nil {
		return fmt.Errorf("data dir: %w", err)
	}

	db, err := data.Load(server.ImageSet(web.FS))
	if err != nil {
		return fmt.Errorf("loading data: %w", err)
	}
	engine := quiz.New(db)
	sc, err := scores.Open(cfg.ScorePath())
	if err != nil {
		return fmt.Errorf("high scores: %w", err)
	}
	rm := rooms.NewManager(engine, sc, cfg.MaxRooms, cfg.MaxPlayersPerRoom, time.Duration(cfg.RoomIdleMinutes)*time.Minute)
	srv := server.New(cfg, web.FS, engine, sc, rm, log, version)

	var holder *certHolder
	if cfg.TLSCert != "" {
		holder = &certHolder{certFile: cfg.TLSCert, keyFile: cfg.TLSKey}
		if err := holder.load(); err != nil {
			return fmt.Errorf("TLS: %w", err)
		}
	}

	ln, err := net.Listen("tcp", cfg.ListenAddr())
	if err != nil {
		return err
	}

	if cfg.Sandbox.Enabled {
		ro := []string{}
		if cfg.ConfigFile != "" {
			ro = append(ro, cfg.ConfigFile)
		}
		if holder != nil {
			// whole directories, so renewed certificates can be read on SIGHUP
			ro = append(ro, filepath.Dir(cfg.TLSCert), filepath.Dir(cfg.TLSKey))
		}
		rep, err := sandbox.Apply(sandbox.Options{
			User: cfg.Sandbox.User, Group: cfg.Sandbox.Group,
			NoNewPrivs: cfg.Sandbox.NoNewPrivs, Landlock: cfg.Sandbox.Landlock, Seccomp: cfg.Sandbox.Seccomp,
			DropCaps: cfg.Sandbox.DropCapabilities, ReadOnly: ro, ReadWrite: []string{cfg.DataDir},
			BindPorts: []int{cfg.Port}, Strict: cfg.Sandbox.Strict, Log: log,
		})
		if err != nil {
			ln.Close()
			return fmt.Errorf("sandbox: %w", err)
		}
		log.Info("sandbox applied", "userSwitched", rep.UserSwitched, "noNewPrivs", rep.NoNewPrivs,
			"landlockABI", rep.LandlockABI, "capsDropped", rep.CapsDropped, "seccomp", rep.Seccomp)
	} else {
		log.Warn("sandbox disabled")
	}

	hs := &http.Server{
		Handler:           srv.Handler(),
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       30 * time.Second,
		IdleTimeout:       120 * time.Second,
		MaxHeaderBytes:    32 << 10,
		ErrorLog:          slog.NewLogLogger(log.Handler(), slog.LevelWarn),
	}
	if holder != nil {
		hs.TLSConfig = &tls.Config{MinVersion: tls.VersionTLS12, GetCertificate: holder.get}
		ln = tls.NewListener(ln, hs.TLSConfig)
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()
	hup := make(chan os.Signal, 1)
	signal.Notify(hup, syscall.SIGHUP)
	go func() {
		for range hup {
			if holder == nil {
				continue
			}
			if err := holder.load(); err != nil {
				log.Error("reloading TLS certificate", "err", err)
			} else {
				log.Info("TLS certificate reloaded")
			}
		}
	}()
	go func() {
		t := time.NewTicker(time.Minute)
		defer t.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-t.C:
				rm.GC()
			}
		}
	}()

	scheme := "http"
	if holder != nil {
		scheme = "https"
	}
	log.Info("GeoQuiz listening", "url", fmt.Sprintf("%s://%s/", scheme, cfg.ListenAddr()), "version", version,
		"stats", db.Stats(), "maps", cfg.MapProvider)
	errc := make(chan error, 1)
	go func() { errc <- hs.Serve(ln) }()
	select {
	case err := <-errc:
		return err
	case <-ctx.Done():
	}
	log.Info("shutting down")
	sctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	return hs.Shutdown(sctx)
}
