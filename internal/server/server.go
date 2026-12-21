// Package server is GeoQuiz's HTTP layer: the embedded web client, the
// question API, high scores and online rooms, wrapped in security headers,
// a strict Content-Security-Policy, per-IP rate limiting and gzip.
package server

import (
	"compress/gzip"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"log/slog"
	"net"
	"net/http"
	"net/url"
	"path"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/rom/geoquiz/internal/config"
	"github.com/rom/geoquiz/internal/data"
	"github.com/rom/geoquiz/internal/quiz"
	"github.com/rom/geoquiz/internal/rooms"
	"github.com/rom/geoquiz/internal/scores"
)

// Server holds the application state.
type Server struct {
	cfg     config.Config
	web     fs.FS
	engine  *quiz.Engine
	scores  *scores.Store
	rooms   *rooms.Manager
	log     *slog.Logger
	version string
	csp     string
	limiter *limiter
	meta    []byte
}

// New builds the server.
func New(cfg config.Config, web fs.FS, engine *quiz.Engine, sc *scores.Store, rm *rooms.Manager, log *slog.Logger, version string) *Server {
	s := &Server{cfg: cfg, web: web, engine: engine, scores: sc, rooms: rm, log: log, version: version}
	s.csp = BuildCSP(cfg)
	s.limiter = newLimiter(cfg.RateLimit.PerMinute)
	s.meta = s.buildMeta()
	return s
}

// mapHosts returns the origins the map provider needs.
func mapHosts(cfg config.Config) []string {
	var hosts []string
	switch cfg.MapProvider {
	case "openfreemap":
		hosts = []string{"https://tiles.openfreemap.org"}
	case "osm":
		hosts = []string{"https://tile.openstreetmap.org"}
	case "protomaps":
		hosts = []string{"https://api.protomaps.com", "https://protomaps.github.io"}
	case "custom":
		for _, u := range []string{cfg.MapStyleURL, cfg.TileURL} {
			u = strings.TrimPrefix(u, "pmtiles://")
			if p, err := url.Parse(u); err == nil && p.Scheme != "" && p.Host != "" {
				hosts = append(hosts, p.Scheme+"://"+p.Host)
			}
		}
	}
	return hosts
}

// BuildCSP returns the Content-Security-Policy for cfg.
func BuildCSP(cfg config.Config) string {
	hosts := mapHosts(cfg)
	connect := append(append([]string{"'self'"}, hosts...), cfg.CSPExtraConnect...)
	img := append(append([]string{"'self'", "data:", "blob:"}, hosts...), cfg.CSPExtraImg...)
	fa := cfg.FrameAncestors
	if len(fa) == 0 {
		fa = []string{"'self'"}
	}
	return strings.Join([]string{
		"default-src 'self'",
		"script-src 'self'",
		"style-src 'self' 'unsafe-inline'",
		"img-src " + strings.Join(img, " "),
		"connect-src " + strings.Join(connect, " "),
		"font-src 'self'",
		"worker-src 'self' blob:",
		"child-src 'self' blob:",
		"media-src 'self' blob:",
		"object-src 'none'",
		"base-uri 'none'",
		"form-action 'self'",
		"frame-ancestors " + strings.Join(fa, " "),
	}, "; ")
}

// Handler returns the root handler.
func (s *Server) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health", s.health)
	mux.HandleFunc("GET /healthz", s.health)
	mux.HandleFunc("GET /api/config", s.clientConfig)
	mux.HandleFunc("GET /api/meta", s.metaHandler)
	mux.HandleFunc("POST /api/questions", s.questions)
	mux.HandleFunc("POST /api/level", s.level)
	mux.HandleFunc("GET /api/highscores", s.highscores)
	mux.HandleFunc("POST /api/highscores", s.addHighscore)
	mux.HandleFunc("POST /api/rooms", s.roomCreate)
	mux.HandleFunc("POST /api/rooms/{code}/join", s.roomJoin)
	mux.HandleFunc("GET /api/rooms/{code}/events", s.roomEvents)
	mux.HandleFunc("GET /api/rooms/{code}", s.roomPeek)
	mux.HandleFunc("POST /api/rooms/{code}/start", s.roomStart)
	mux.HandleFunc("POST /api/rooms/{code}/settings", s.roomSettings)
	mux.HandleFunc("POST /api/rooms/{code}/answer", s.roomAnswer)
	mux.HandleFunc("POST /api/rooms/{code}/next", s.roomNext)
	mux.HandleFunc("POST /api/rooms/{code}/leave", s.roomLeave)
	mux.Handle("/api/", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		writeErr(w, http.StatusNotFound, "not found")
	}))
	mux.Handle("/", s.static())
	return s.recoverer(s.logRequests(s.headers(s.rateLimit(gzipHandler(mux)))))
}

func (s *Server) health(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{"status": "ok", "version": s.version, "rooms": s.rooms.Count()})
}

func (s *Server) clientConfig(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"version": s.version, "defaultLang": s.cfg.DefaultLang, "units": s.cfg.Units, "demo": s.cfg.Demo,
		"map":    map[string]string{"provider": s.cfg.MapProvider, "styleURL": s.cfg.MapStyleURL, "tileURL": s.cfg.TileURL, "protomapsKey": s.cfg.ProtomapsKey},
		"arcade": s.cfg.ArcadeLauncher, "online": s.cfg.MaxRooms > 0, "maxPlayers": s.cfg.MaxPlayersPerRoom,
	})
}

type countryMeta struct {
	Code      string    `json:"code"`
	Name      quiz.T    `json:"name"`
	Capital   quiz.T    `json:"capital,omitempty"`
	Continent string    `json:"continent"`
	Regions   []string  `json:"regions"`
	Fame      int       `json:"fame"`
	Lat       float64   `json:"lat"`
	Lon       float64   `json:"lon"`
	BBox      []float64 `json:"bbox"`
	Pop       int64     `json:"pop"`
}

func (s *Server) buildMeta() []byte {
	db := s.engine.DB()
	var cs []countryMeta
	for _, c := range db.Countries {
		if c.Code == "AQ" {
			continue
		}
		cs = append(cs, countryMeta{c.Code, c.Name, c.Capital, c.Continent, c.Regions, c.Fame, c.Lat, c.Lon, c.BBox, c.Pop})
	}
	regions := map[string]quiz.T{}
	for _, r := range quiz.Regions() {
		regions[r] = quiz.RegionName(r)
	}
	conts := map[string]quiz.T{}
	for _, c := range quiz.Continents() {
		conts[c] = quiz.ContinentName(c)
	}
	var kinds []map[string]any
	for _, k := range quiz.Kinds() {
		kinds = append(kinds, map[string]any{"kind": k.Kind, "cat": k.Cat, "strict": k.Strict, "mode": k.Mode})
	}
	b, _ := json.Marshal(map[string]any{
		"variants": quiz.Variants, "difficulties": quiz.Difficulties, "levels": quiz.Levels(), "worlds": quiz.Worlds,
		"continents": quiz.Continents(), "continentNames": conts, "regions": quiz.Regions(), "regionNames": regions,
		"countries": cs, "categories": quiz.Categories(), "kinds": kinds, "stats": db.Stats(),
		"onlineVariants": rooms.OnlineVariants,
	})
	return b
}

func (s *Server) metaHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-cache")
	_, _ = w.Write(s.meta)
}

type questionsReq struct {
	quiz.Params
	Fallback *quiz.Scope `json:"fallback"`
}

func (s *Server) questions(w http.ResponseWriter, r *http.Request) {
	var req questionsReq
	if !readJSON(w, r, &req) {
		return
	}
	if len(req.Exclude) > 1000 {
		req.Exclude = req.Exclude[len(req.Exclude)-1000:]
	}
	qs, err := s.engine.GenerateWithFallback(req.Params, req.Fallback)
	if err != nil {
		writeErr(w, http.StatusUnprocessableEntity, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"questions": qs})
}

type levelReq struct {
	N          int      `json:"n"`
	Difficulty int      `json:"difficulty"`
	Strict     bool     `json:"strict"`
	Seed       uint64   `json:"seed"`
	Exclude    []string `json:"exclude"`
}

func (s *Server) level(w http.ResponseWriter, r *http.Request) {
	var req levelReq
	if !readJSON(w, r, &req) {
		return
	}
	ls := quiz.Levels()
	if req.N < 1 || req.N > len(ls) {
		writeErr(w, http.StatusBadRequest, "no such level")
		return
	}
	l := ls[req.N-1]
	d := req.Difficulty + l.DiffBoost
	if d > 6 {
		d = 6
	}
	n := l.Count
	if n == 0 {
		n = 40 // time attack: more than anyone can answer
	}
	if len(req.Exclude) > 1000 {
		req.Exclude = req.Exclude[len(req.Exclude)-1000:]
	}
	p := quiz.Params{Scope: l.Scope, Difficulty: d, Strict: req.Strict, Categories: l.Categories, Modes: l.Modes, Kinds: l.Kinds,
		Count: n, Seed: req.Seed, Exclude: req.Exclude, Photos: l.Photos}
	qs, err := s.engine.GenerateWithFallback(p, &l.Fallback)
	if (err != nil || len(qs) < n) && len(l.Categories) > 0 {
		// the theme is too narrow for this scope: relax it
		p.Categories = nil
		qs, err = s.engine.GenerateWithFallback(p, &l.Fallback)
	}
	if err != nil {
		writeErr(w, http.StatusUnprocessableEntity, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"level": l, "difficulty": d, "questions": qs})
}

func (s *Server) highscores(w http.ResponseWriter, r *http.Request) {
	v := r.URL.Query().Get("variant")
	d := r.URL.Query().Get("difficulty")
	writeJSON(w, http.StatusOK, map[string]any{"entries": s.scores.Top(v, d)})
}

func (s *Server) addHighscore(w http.ResponseWriter, r *http.Request) {
	var e scores.Entry
	if !readJSON(w, r, &e) {
		return
	}
	if _, ok := quiz.VariantByID(e.Variant); !ok {
		writeErr(w, http.StatusBadRequest, "unknown variant")
		return
	}
	okD := false
	for _, d := range quiz.Difficulties {
		okD = okD || d.ID == e.Difficulty
	}
	if !okD || e.Score < 0 || e.Score > 10_000_000 || e.Total < 0 || e.Correct < 0 || e.Correct > e.Total || e.Total > 10000 || e.Level < 0 || e.Level > 100 {
		writeErr(w, http.StatusBadRequest, "invalid score")
		return
	}
	if len(e.Scope) > 60 || len(e.Mode) > 10 {
		writeErr(w, http.StatusBadRequest, "invalid score")
		return
	}
	e.Date = time.Time{}
	rank, err := s.scores.Add(e)
	if err != nil {
		s.log.Error("saving high scores", "err", err)
		writeErr(w, http.StatusInternalServerError, "could not save")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"rank": rank, "entries": s.scores.Top(e.Variant, e.Difficulty)})
}

// --- rooms -----------------------------------------------------------------

type roomReq struct {
	Name     string          `json:"name"`
	Avatar   string          `json:"avatar"`
	Settings *rooms.Settings `json:"settings"`
	Token    string          `json:"token"`
	Index    int             `json:"index"`
	Answer   quiz.Answer     `json:"answer"`
}

func roomStatus(err error) int {
	switch {
	case errors.Is(err, rooms.ErrNoRoom):
		return http.StatusNotFound
	case errors.Is(err, rooms.ErrBadToken):
		return http.StatusForbidden
	case errors.Is(err, rooms.ErrNotHost):
		return http.StatusForbidden
	case errors.Is(err, rooms.ErrFull), errors.Is(err, rooms.ErrNameTaken), errors.Is(err, rooms.ErrState):
		return http.StatusConflict
	case errors.Is(err, rooms.ErrTooMany):
		return http.StatusServiceUnavailable
	}
	return http.StatusBadRequest
}

func (s *Server) roomCreate(w http.ResponseWriter, r *http.Request) {
	if s.cfg.MaxRooms == 0 {
		writeErr(w, http.StatusForbidden, "online play is disabled")
		return
	}
	var req roomReq
	if !readJSON(w, r, &req) {
		return
	}
	st := rooms.Settings{Variant: "classic", Difficulty: 3}
	if req.Settings != nil {
		st = *req.Settings
	}
	room, id, tok, err := s.rooms.Create(req.Name, req.Avatar, st)
	if err != nil {
		writeErr(w, roomStatus(err), err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"code": room.Code(), "playerId": id, "token": tok})
}

func normCode(c string) string { return strings.ToUpper(strings.TrimSpace(c)) }

func (s *Server) roomJoin(w http.ResponseWriter, r *http.Request) {
	var req roomReq
	if !readJSON(w, r, &req) {
		return
	}
	room, id, tok, err := s.rooms.Join(normCode(r.PathValue("code")), req.Name, req.Avatar)
	if err != nil {
		writeErr(w, roomStatus(err), err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"code": room.Code(), "playerId": id, "token": tok})
}

func (s *Server) roomPeek(w http.ResponseWriter, r *http.Request) {
	room, err := s.rooms.Get(normCode(r.PathValue("code")))
	if err != nil {
		writeErr(w, roomStatus(err), err.Error())
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	_, _ = w.Write(room.Snapshot())
}

func (s *Server) roomEvents(w http.ResponseWriter, r *http.Request) {
	room, err := s.rooms.Get(normCode(r.PathValue("code")))
	if err != nil {
		writeErr(w, roomStatus(err), err.Error())
		return
	}
	ch, cancel, err := room.Subscribe(r.URL.Query().Get("token"))
	if err != nil {
		writeErr(w, roomStatus(err), err.Error())
		return
	}
	defer cancel()
	fl, ok := w.(http.Flusher)
	if !ok {
		writeErr(w, http.StatusInternalServerError, "streaming unsupported")
		return
	}
	rc := http.NewResponseController(w)
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Accel-Buffering", "no")
	send := func(b []byte) bool {
		_ = rc.SetWriteDeadline(time.Now().Add(10 * time.Second))
		if _, err := fmt.Fprintf(w, "event: state\ndata: %s\n\n", b); err != nil {
			return false
		}
		fl.Flush()
		return true
	}
	if !send(room.Snapshot()) {
		return
	}
	ping := time.NewTicker(20 * time.Second)
	defer ping.Stop()
	for {
		select {
		case <-r.Context().Done():
			return
		case b := <-ch:
			if !send(b) {
				return
			}
		case <-ping.C:
			_ = rc.SetWriteDeadline(time.Now().Add(10 * time.Second))
			if _, err := io.WriteString(w, ": ping\n\n"); err != nil {
				return
			}
			fl.Flush()
		}
	}
}

func (s *Server) roomAction(w http.ResponseWriter, r *http.Request, f func(*rooms.Room, roomReq) (any, error)) {
	room, err := s.rooms.Get(normCode(r.PathValue("code")))
	if err != nil {
		writeErr(w, roomStatus(err), err.Error())
		return
	}
	var req roomReq
	if !readJSON(w, r, &req) {
		return
	}
	res, err := f(room, req)
	if err != nil {
		writeErr(w, roomStatus(err), err.Error())
		return
	}
	if res == nil {
		res = map[string]bool{"ok": true}
	}
	writeJSON(w, http.StatusOK, res)
}

func (s *Server) roomStart(w http.ResponseWriter, r *http.Request) {
	s.roomAction(w, r, func(room *rooms.Room, req roomReq) (any, error) { return nil, room.Start(req.Token, req.Settings) })
}

func (s *Server) roomSettings(w http.ResponseWriter, r *http.Request) {
	s.roomAction(w, r, func(room *rooms.Room, req roomReq) (any, error) {
		if req.Settings == nil {
			return nil, rooms.ErrBadSettings
		}
		return nil, room.UpdateSettings(req.Token, *req.Settings)
	})
}

func (s *Server) roomAnswer(w http.ResponseWriter, r *http.Request) {
	s.roomAction(w, r, func(room *rooms.Room, req roomReq) (any, error) {
		return room.Answer(req.Token, req.Index, req.Answer)
	})
}

func (s *Server) roomNext(w http.ResponseWriter, r *http.Request) {
	s.roomAction(w, r, func(room *rooms.Room, req roomReq) (any, error) { return nil, room.Next(req.Token) })
}

func (s *Server) roomLeave(w http.ResponseWriter, r *http.Request) {
	s.roomAction(w, r, func(room *rooms.Room, req roomReq) (any, error) { return nil, room.Leave(req.Token) })
}

// --- static ----------------------------------------------------------------

func (s *Server) static() http.Handler {
	fsrv := http.FileServerFS(s.web)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		p := path.Clean(r.URL.Path)
		switch {
		case p == "/" || p == "/index.html" || p == "/help" || p == "/play":
			w.Header().Set("Cache-Control", "no-cache")
			r2 := r.Clone(r.Context())
			r2.URL.Path = "/"
			fsrv.ServeHTTP(w, r2)
			return
		case strings.HasPrefix(p, "/vendor/") || strings.HasPrefix(p, "/fonts/") || strings.HasPrefix(p, "/img/"):
			w.Header().Set("Cache-Control", "public, max-age=604800")
		default:
			w.Header().Set("Cache-Control", "no-cache")
		}
		if strings.HasSuffix(p, ".geojson") {
			w.Header().Set("Content-Type", "application/geo+json")
		}
		if strings.HasSuffix(p, "/") && p != "/" {
			http.NotFound(w, r) // no directory listings
			return
		}
		fsrv.ServeHTTP(w, r)
	})
}

// --- helpers & middleware --------------------------------------------------

const maxBody = 64 << 10

func readJSON(w http.ResponseWriter, r *http.Request, v any) bool {
	if ct := r.Header.Get("Content-Type"); ct != "" && !strings.HasPrefix(ct, "application/json") {
		writeErr(w, http.StatusUnsupportedMediaType, "JSON expected")
		return false
	}
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxBody))
	if err := dec.Decode(v); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid JSON")
		return false
	}
	return true
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeErr(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

func (s *Server) headers(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Content-Security-Policy", s.csp)
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()")
		h.Set("Cross-Origin-Opener-Policy", "same-origin")
		h.Set("Cross-Origin-Resource-Policy", "same-origin")
		h.Set("X-Frame-Options", "SAMEORIGIN")
		if len(s.cfg.FrameAncestors) > 0 && !(len(s.cfg.FrameAncestors) == 1 && s.cfg.FrameAncestors[0] == "'self'") {
			h.Del("X-Frame-Options") // CSP frame-ancestors decides
		}
		if r.TLS != nil {
			h.Set("Strict-Transport-Security", "max-age=31536000")
		}
		next.ServeHTTP(w, r)
	})
}

// clientIP is the peer address, or the first X-Forwarded-For hop when the
// proxy is trusted.
func (s *Server) clientIP(r *http.Request) string {
	if s.cfg.TrustProxy {
		if xf := r.Header.Get("X-Forwarded-For"); xf != "" {
			ip := strings.TrimSpace(strings.Split(xf, ",")[0])
			if net.ParseIP(ip) != nil {
				return ip
			}
		}
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}

type statusWriter struct {
	http.ResponseWriter
	status int
	n      int
}

func (w *statusWriter) WriteHeader(c int) { w.status = c; w.ResponseWriter.WriteHeader(c) }
func (w *statusWriter) Write(b []byte) (int, error) {
	if w.status == 0 {
		w.status = 200
	}
	n, err := w.ResponseWriter.Write(b)
	w.n += n
	return n, err
}
func (w *statusWriter) Flush() {
	if f, ok := w.ResponseWriter.(http.Flusher); ok {
		f.Flush()
	}
}
func (w *statusWriter) Unwrap() http.ResponseWriter { return w.ResponseWriter }

func (s *Server) logRequests(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		sw := &statusWriter{ResponseWriter: w}
		next.ServeHTTP(sw, r)
		lvl := slog.LevelDebug
		if sw.status >= 500 {
			lvl = slog.LevelWarn
		}
		s.log.Log(r.Context(), lvl, "request", "method", r.Method, "path", r.URL.Path, "status", sw.status,
			"bytes", sw.n, "ms", time.Since(start).Milliseconds(), "ip", s.clientIP(r))
	})
}

func (s *Server) recoverer(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		defer func() {
			if v := recover(); v != nil {
				if v == http.ErrAbortHandler {
					panic(v)
				}
				s.log.Error("panic", "err", v, "path", r.URL.Path)
				writeErr(w, http.StatusInternalServerError, "internal error")
			}
		}()
		next.ServeHTTP(w, r)
	})
}

// limiter is a per-IP token bucket.
type limiter struct {
	mu      sync.Mutex
	perMin  float64
	buckets map[string]*bucket
	last    time.Time
}

type bucket struct {
	tokens float64
	at     time.Time
}

func newLimiter(perMin int) *limiter {
	return &limiter{perMin: float64(perMin), buckets: map[string]*bucket{}}
}

func (l *limiter) allow(ip string, now time.Time) bool {
	if l.perMin <= 0 {
		return true
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	if now.Sub(l.last) > time.Minute {
		for k, b := range l.buckets {
			if now.Sub(b.at) > 5*time.Minute {
				delete(l.buckets, k)
			}
		}
		l.last = now
	}
	b, ok := l.buckets[ip]
	if !ok {
		b = &bucket{tokens: l.perMin, at: now}
		l.buckets[ip] = b
	}
	b.tokens += now.Sub(b.at).Minutes() * l.perMin
	if b.tokens > l.perMin {
		b.tokens = l.perMin
	}
	b.at = now
	if b.tokens < 1 {
		return false
	}
	b.tokens--
	return true
}

func (s *Server) rateLimit(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasPrefix(r.URL.Path, "/api/") && !strings.HasSuffix(r.URL.Path, "/events") && r.URL.Path != "/api/health" {
			if !s.limiter.allow(s.clientIP(r), time.Now()) {
				w.Header().Set("Retry-After", "10")
				writeErr(w, http.StatusTooManyRequests, "slow down")
				return
			}
		}
		next.ServeHTTP(w, r)
	})
}

// gzip for compressible responses.
var gzPool = sync.Pool{New: func() any { w, _ := gzip.NewWriterLevel(io.Discard, gzip.BestSpeed); return w }}

type gzWriter struct {
	http.ResponseWriter
	gz      *gzip.Writer
	decided bool
	on      bool
}

func compressible(ct string) bool {
	for _, p := range []string{"text/html", "text/css", "text/javascript", "application/javascript", "application/json", "application/geo+json", "image/svg+xml", "text/plain"} {
		if strings.HasPrefix(ct, p) {
			return true
		}
	}
	return false
}

func (g *gzWriter) decide() {
	if g.decided {
		return
	}
	g.decided = true
	h := g.Header()
	if h.Get("Content-Encoding") == "" && compressible(h.Get("Content-Type")) {
		g.on = true
		h.Set("Content-Encoding", "gzip")
		h.Del("Content-Length")
		h.Add("Vary", "Accept-Encoding")
		g.gz = gzPool.Get().(*gzip.Writer)
		g.gz.Reset(g.ResponseWriter)
	}
}

func (g *gzWriter) WriteHeader(c int) {
	if c != http.StatusNotModified && c != http.StatusNoContent {
		g.decide()
	} else {
		g.decided = true
	}
	g.ResponseWriter.WriteHeader(c)
}

func (g *gzWriter) Write(b []byte) (int, error) {
	if !g.decided {
		if g.Header().Get("Content-Type") == "" {
			g.Header().Set("Content-Type", http.DetectContentType(b))
		}
		g.decide()
	}
	if g.on {
		return g.gz.Write(b)
	}
	return g.ResponseWriter.Write(b)
}

func (g *gzWriter) close() {
	if g.on {
		_ = g.gz.Close()
		gzPool.Put(g.gz)
	}
}

func gzipHandler(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !strings.Contains(r.Header.Get("Accept-Encoding"), "gzip") || strings.HasSuffix(r.URL.Path, "/events") || r.Method == http.MethodHead || r.Header.Get("Range") != "" {
			next.ServeHTTP(w, r)
			return
		}
		g := &gzWriter{ResponseWriter: w}
		defer g.close()
		next.ServeHTTP(g, r)
	})
}

// ParseUint parses a query value.
func ParseUint(s string) uint64 { v, _ := strconv.ParseUint(s, 10, 64); return v }

// ImageSet lists the images in the web file system.
func ImageSet(web fs.FS) map[string]bool {
	m := map[string]bool{}
	_ = fs.WalkDir(web, "img", func(p string, d fs.DirEntry, err error) error {
		if err == nil && !d.IsDir() {
			m[p] = true
		}
		return nil
	})
	return m
}

var _ = data.L10n{}
