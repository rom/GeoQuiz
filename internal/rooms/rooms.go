// Package rooms runs online multiplayer games: a host creates a room, the
// others join with its code from their own devices, and the server asks
// every player the same questions at the same time, grades the answers and
// streams the state to everyone with server-sent events.
package rooms

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"errors"
	"math/big"
	"slices"
	"sort"
	"sync"
	"time"

	"github.com/rom/geoquiz/internal/quiz"
	"github.com/rom/geoquiz/internal/scores"
)

// Errors returned to clients.
var (
	ErrNoRoom      = errors.New("no such room")
	ErrFull        = errors.New("the room is full")
	ErrTooMany     = errors.New("too many rooms, try again later")
	ErrNotHost     = errors.New("only the host can do that")
	ErrBadToken    = errors.New("not a player in this room")
	ErrState       = errors.New("not possible right now")
	ErrNameTaken   = errors.New("that name is taken in this room")
	ErrBadSettings = errors.New("invalid settings")
)

// OnlineVariants are the variants playable online.
var OnlineVariants = []string{"classic", "maphunter", "flagfrenzy", "capitals", "estimation", "higherlower", "pubquiz", "buzzer"}

// Settings of a room's game.
type Settings struct {
	Variant    string     `json:"variant"`
	Difficulty int        `json:"difficulty"`
	Scope      quiz.Scope `json:"scope"`
	Strict     bool       `json:"strict"`
	Count      int        `json:"count"`
}

// Player in a room.
type Player struct {
	ID        string       `json:"id"`
	Name      string       `json:"name"`
	Avatar    string       `json:"avatar"`
	Score     int          `json:"score"`
	Correct   int          `json:"correct"`
	Streak    int          `json:"streak"`
	Online    bool         `json:"online"`
	Answered  bool         `json:"answered"`
	Last      *quiz.Result `json:"last,omitempty"`
	LastAns   *quiz.Answer `json:"lastAnswer,omitempty"`
	tokenHash [32]byte
	conns     int
	lockedOut bool
}

// Snapshot is what clients receive.
type Snapshot struct {
	Code      string         `json:"code"`
	Host      string         `json:"host"`
	State     string         `json:"state"` // lobby, question, reveal, finished
	Settings  Settings       `json:"settings"`
	Players   []*Player      `json:"players"`
	Index     int            `json:"index"`
	Total     int            `json:"total"`
	Question  *quiz.Question `json:"question,omitempty"`
	Remaining int            `json:"remainingMs"`
	Reveal    *quiz.Question `json:"reveal,omitempty"` // full question incl. answer, after answering
	Winner    string         `json:"winner,omitempty"`
	Round     int            `json:"round,omitempty"`
	Message   string         `json:"message,omitempty"`
}

// Room is one game.
type Room struct {
	mu        sync.Mutex
	code      string
	host      string
	state     string
	settings  Settings
	players   []*Player
	questions []*quiz.Question
	idx       int
	deadline  time.Time
	asked     time.Time
	timer     *time.Timer
	subs      map[chan []byte]string
	lastSeen  time.Time
	mgr       *Manager
	firstHit  string // buzzer: who answered right first
}

// Manager holds all rooms.
type Manager struct {
	mu         sync.Mutex
	rooms      map[string]*Room
	engine     *quiz.Engine
	scores     *scores.Store
	maxRooms   int
	maxPlayers int
	idle       time.Duration
	revealFor  time.Duration
	now        func() time.Time
}

// NewManager returns a manager.
func NewManager(e *quiz.Engine, s *scores.Store, maxRooms, maxPlayers int, idle time.Duration) *Manager {
	return &Manager{rooms: map[string]*Room{}, engine: e, scores: s, maxRooms: maxRooms, maxPlayers: maxPlayers, idle: idle,
		revealFor: 7 * time.Second, now: time.Now}
}

const codeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

func randomString(alphabet string, n int) string {
	b := make([]byte, n)
	max := big.NewInt(int64(len(alphabet)))
	for i := range b {
		x, err := rand.Int(rand.Reader, max)
		if err != nil {
			panic(err)
		}
		b[i] = alphabet[x.Int64()]
	}
	return string(b)
}

func newToken() (string, [32]byte) {
	b := make([]byte, 24)
	if _, err := rand.Read(b); err != nil {
		panic(err)
	}
	t := hex.EncodeToString(b)
	return t, sha256.Sum256([]byte(t))
}

func (s *Settings) normalise() error {
	if !slices.Contains(OnlineVariants, s.Variant) {
		return ErrBadSettings
	}
	if s.Difficulty < 1 || s.Difficulty > 6 {
		s.Difficulty = 3
	}
	if s.Scope.Type == "" {
		s.Scope.Type = "world"
	}
	if !slices.Contains([]string{"world", "continent", "region", "country"}, s.Scope.Type) || len(s.Scope.Value) > 40 {
		return ErrBadSettings
	}
	v, _ := quiz.VariantByID(s.Variant)
	if s.Count <= 0 {
		s.Count = v.Count
		if s.Count == 0 {
			s.Count = 10
		}
		if s.Variant == "pubquiz" {
			s.Count = 20
		}
	}
	if s.Count > 30 {
		s.Count = 30
	}
	return nil
}

// Create makes a room with the caller as host.
func (m *Manager) Create(name, avatar string, st Settings) (*Room, string, string, error) {
	if err := st.normalise(); err != nil {
		return nil, "", "", err
	}
	m.mu.Lock()
	m.gcLocked()
	if len(m.rooms) >= m.maxRooms {
		m.mu.Unlock()
		return nil, "", "", ErrTooMany
	}
	var code string
	for {
		code = randomString(codeAlphabet, 6)
		if _, ok := m.rooms[code]; !ok {
			break
		}
	}
	r := &Room{code: code, state: "lobby", settings: st, subs: map[chan []byte]string{}, lastSeen: m.now(), mgr: m}
	m.rooms[code] = r
	m.mu.Unlock()
	id, tok, err := r.join(name, avatar)
	if err != nil {
		return nil, "", "", err
	}
	r.mu.Lock()
	r.host = id
	r.mu.Unlock()
	return r, id, tok, nil
}

// Get returns a room by code.
func (m *Manager) Get(code string) (*Room, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	r, ok := m.rooms[code]
	if !ok {
		return nil, ErrNoRoom
	}
	return r, nil
}

// Count returns the number of rooms.
func (m *Manager) Count() int {
	m.mu.Lock()
	defer m.mu.Unlock()
	return len(m.rooms)
}

// GC removes idle rooms; call periodically.
func (m *Manager) GC() {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.gcLocked()
}

func (m *Manager) gcLocked() {
	for code, r := range m.rooms {
		r.mu.Lock()
		idle := len(r.subs) == 0 && m.now().Sub(r.lastSeen) > m.idle
		if idle && r.timer != nil {
			r.timer.Stop()
		}
		r.mu.Unlock()
		if idle {
			delete(m.rooms, code)
		}
	}
}

// Join adds a player.
func (m *Manager) Join(code, name, avatar string) (*Room, string, string, error) {
	r, err := m.Get(code)
	if err != nil {
		return nil, "", "", err
	}
	id, tok, err := r.join(name, avatar)
	return r, id, tok, err
}

func (r *Room) join(name, avatar string) (string, string, error) {
	name = scores.CleanName(name)
	if name == "" {
		name = "Player"
	}
	if len(avatar) > 20 {
		avatar = ""
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	if len(r.players) >= r.mgr.maxPlayers {
		return "", "", ErrFull
	}
	if r.state == "finished" {
		return "", "", ErrState
	}
	for _, p := range r.players {
		if p.Name == name {
			return "", "", ErrNameTaken
		}
	}
	tok, h := newToken()
	p := &Player{ID: randomString("abcdefghijkmnpqrstuvwxyz23456789", 10), Name: name, Avatar: avatar, tokenHash: h}
	r.players = append(r.players, p)
	r.lastSeen = r.mgr.now()
	r.broadcastLocked()
	return p.ID, tok, nil
}

func (r *Room) player(token string) *Player {
	h := sha256.Sum256([]byte(token))
	for _, p := range r.players {
		if subtle.ConstantTimeCompare(p.tokenHash[:], h[:]) == 1 {
			return p
		}
	}
	return nil
}

// Code returns the room code.
func (r *Room) Code() string { return r.code }

// Subscribe registers an event stream for the player with token.
func (r *Room) Subscribe(token string) (chan []byte, func(), error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	p := r.player(token)
	if p == nil {
		return nil, nil, ErrBadToken
	}
	ch := make(chan []byte, 16)
	r.subs[ch] = p.ID
	p.conns++
	p.Online = true
	r.lastSeen = r.mgr.now()
	r.broadcastLocked()
	cancel := func() {
		r.mu.Lock()
		defer r.mu.Unlock()
		if _, ok := r.subs[ch]; !ok {
			return
		}
		delete(r.subs, ch)
		p.conns--
		if p.conns <= 0 {
			p.Online = false
		}
		r.lastSeen = r.mgr.now()
		r.broadcastLocked()
	}
	return ch, cancel, nil
}

func (r *Room) snapshotLocked() Snapshot {
	s := Snapshot{Code: r.code, Host: r.host, State: r.state, Settings: r.settings, Players: r.players, Index: r.idx, Total: len(r.questions)}
	if r.state == "question" {
		// hide everyone's answers until the reveal
		s.Players = make([]*Player, len(r.players))
		for i, p := range r.players {
			c := *p
			c.Last, c.LastAns = nil, nil
			s.Players[i] = &c
		}
	}
	if r.state == "question" && r.idx < len(r.questions) {
		s.Question = r.questions[r.idx].Public()
		s.Remaining = int(time.Until(r.deadline).Milliseconds())
		if s.Remaining < 0 {
			s.Remaining = 0
		}
	}
	if r.state == "reveal" && r.idx < len(r.questions) {
		s.Reveal = r.questions[r.idx]
		s.Remaining = int(time.Until(r.deadline).Milliseconds())
	}
	if r.settings.Variant == "pubquiz" && len(r.questions) > 0 {
		s.Round = r.idx/5 + 1
	}
	if r.state == "finished" {
		best := -1
		for _, p := range r.players {
			if p.Score > best {
				best = p.Score
				s.Winner = p.ID
			}
		}
	}
	return s
}

func (r *Room) broadcastLocked() {
	b, err := json.Marshal(r.snapshotLocked())
	if err != nil {
		return
	}
	for ch := range r.subs {
		select {
		case ch <- b:
		default: // slow client: it will get the next snapshot
		}
	}
}

// Snapshot returns the current state as JSON.
func (r *Room) Snapshot() []byte {
	r.mu.Lock()
	defer r.mu.Unlock()
	b, _ := json.Marshal(r.snapshotLocked())
	return b
}

// pubquiz round themes
var pubRounds = []quiz.Params{
	{Kinds: []string{"flag_of", "flag_pick", "shape", "highlighted"}},
	{Kinds: []string{"capital_of", "country_of_capital", "city_country"}},
	{Categories: []string{"physical", "climate", "animals"}},
	{},
}

// Start begins the game (host only).
func (r *Room) Start(token string, st *Settings) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	p := r.player(token)
	if p == nil {
		return ErrBadToken
	}
	if p.ID != r.host {
		return ErrNotHost
	}
	if r.state != "lobby" && r.state != "finished" {
		return ErrState
	}
	if st != nil {
		if err := st.normalise(); err != nil {
			return err
		}
		r.settings = *st
	}
	qs, err := r.generate()
	if err != nil {
		return err
	}
	r.questions = qs
	r.idx = 0
	for _, pl := range r.players {
		pl.Score, pl.Correct, pl.Streak, pl.Last, pl.LastAns, pl.Answered = 0, 0, 0, nil, nil, false
	}
	r.askLocked()
	return nil
}

func (r *Room) generate() ([]*quiz.Question, error) {
	st := r.settings
	v, _ := quiz.VariantByID(st.Variant)
	base := quiz.Params{Scope: st.Scope, Difficulty: st.Difficulty, Strict: st.Strict, Count: st.Count,
		Kinds: v.Kinds, Modes: v.Modes, Categories: v.Categories, Seed: uint64(time.Now().UnixNano())}
	world := &quiz.Scope{Type: "world"}
	if st.Variant == "buzzer" {
		base.Modes = []string{quiz.ModeChoice}
	}
	if st.Variant != "pubquiz" {
		return r.mgr.engine.GenerateWithFallback(base, world)
	}
	var out []*quiz.Question
	per := st.Count / len(pubRounds)
	if per < 1 {
		per = 1
	}
	for i, rp := range pubRounds {
		p := base
		p.Kinds, p.Categories, p.Modes = rp.Kinds, rp.Categories, []string{quiz.ModeChoice}
		p.Count = per
		p.Seed += uint64(i * 101)
		for _, q := range out {
			p.Exclude = append(p.Exclude, q.ID)
		}
		qs, err := r.mgr.engine.GenerateWithFallback(p, world)
		if err != nil {
			return nil, err
		}
		out = append(out, qs...)
	}
	return out, nil
}

func (r *Room) askLocked() {
	if r.idx >= len(r.questions) {
		r.finishLocked()
		return
	}
	q := r.questions[r.idx]
	tl := time.Duration(q.TimeLimit) * time.Second
	if r.settings.Variant == "flagfrenzy" {
		tl /= 2
	}
	r.state = "question"
	r.firstHit = ""
	r.asked = r.mgr.now()
	r.deadline = r.asked.Add(tl)
	for _, p := range r.players {
		p.Answered, p.Last, p.LastAns, p.lockedOut = false, nil, nil, false
	}
	r.setTimerLocked(tl, func() { r.reveal(r.idx) })
	r.broadcastLocked()
}

func (r *Room) setTimerLocked(d time.Duration, f func()) {
	if r.timer != nil {
		r.timer.Stop()
	}
	r.timer = time.AfterFunc(d, f)
}

func (r *Room) reveal(idx int) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.state != "question" || r.idx != idx {
		return
	}
	r.revealLocked()
}

func (r *Room) revealLocked() {
	q := r.questions[r.idx]
	for _, p := range r.players {
		if !p.Answered {
			p.Streak = 0
			p.Last = &quiz.Result{}
		}
	}
	r.state = "reveal"
	r.deadline = r.mgr.now().Add(r.mgr.revealFor)
	idx := r.idx
	r.setTimerLocked(r.mgr.revealFor, func() { r.advance(idx) })
	_ = q
	r.broadcastLocked()
}

func (r *Room) advance(idx int) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.state != "reveal" || r.idx != idx {
		return
	}
	r.idx++
	r.askLocked()
}

// Next skips the reveal pause (host only).
func (r *Room) Next(token string) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	p := r.player(token)
	if p == nil {
		return ErrBadToken
	}
	if p.ID != r.host {
		return ErrNotHost
	}
	switch r.state {
	case "reveal":
		r.idx++
		r.askLocked()
	case "question":
		r.revealLocked()
	default:
		return ErrState
	}
	return nil
}

// Answer records a player's answer to question idx.
func (r *Room) Answer(token string, idx int, ans quiz.Answer) (*quiz.Result, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	p := r.player(token)
	if p == nil {
		return nil, ErrBadToken
	}
	if r.state != "question" || idx != r.idx || p.Answered || p.lockedOut {
		return nil, ErrState
	}
	r.lastSeen = r.mgr.now()
	q := r.questions[r.idx]
	left := float64(time.Until(r.deadline)) / float64(r.deadline.Sub(r.asked))
	res := quiz.Score(q, ans, left, r.centre)
	v := r.settings.Variant
	if v == "buzzer" {
		// fastest finger: only the first right answer scores; wrong costs 50
		// and locks the player out of this question.
		if res.Correct && r.firstHit == "" {
			r.firstHit = p.ID
			res.Points = 100
		} else if res.Correct {
			res.Points = 0
		} else {
			res.Points = -50
		}
	} else if res.Correct && q.Mode == quiz.ModeChoice {
		p.Streak++
		switch {
		case p.Streak >= 5:
			res.Points *= 2
		case p.Streak >= 3:
			res.Points = res.Points * 3 / 2
		}
	}
	if !res.Correct {
		p.Streak = 0
	}
	if v == "pubquiz" && r.idx/5 == len(pubRounds)-1 {
		res.Points *= 2 // the final round counts double online (no jokers)
	}
	p.Score += res.Points
	if p.Score < 0 {
		p.Score = 0
	}
	if res.Correct {
		p.Correct++
	}
	p.Answered = true
	p.Last = &res
	p.LastAns = &ans
	all := true
	for _, x := range r.players {
		if x.Online && !x.Answered {
			all = false
		}
	}
	if all || (v == "buzzer" && r.firstHit != "") {
		r.revealLocked()
	} else {
		r.broadcastLocked()
	}
	return &res, nil
}

func (r *Room) centre(code string) (float64, float64, bool) {
	c := r.mgr.engine.DB().ByCode[code]
	if c == nil {
		return 0, 0, false
	}
	return c.Lat, c.Lon, true
}

func (r *Room) finishLocked() {
	r.state = "finished"
	if r.timer != nil {
		r.timer.Stop()
	}
	if r.mgr.scores != nil {
		ranked := append([]*Player(nil), r.players...)
		sort.Slice(ranked, func(i, j int) bool { return ranked[i].Score > ranked[j].Score })
		for _, p := range ranked {
			if p.Score > 0 {
				_, _ = r.mgr.scores.Add(scores.Entry{Name: p.Name, Score: p.Score, Variant: r.settings.Variant,
					Difficulty: diffID(r.settings.Difficulty), Correct: p.Correct, Total: len(r.questions), Mode: "online",
					Scope: r.settings.Scope.Type + ":" + r.settings.Scope.Value})
			}
		}
	}
	r.broadcastLocked()
}

func diffID(d int) string {
	for _, x := range quiz.Difficulties {
		if x.Level == d {
			return x.ID
		}
	}
	return "normal"
}

// UpdateSettings changes the settings in the lobby (host only).
func (r *Room) UpdateSettings(token string, st Settings) error {
	if err := st.normalise(); err != nil {
		return err
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	p := r.player(token)
	if p == nil {
		return ErrBadToken
	}
	if p.ID != r.host {
		return ErrNotHost
	}
	if r.state != "lobby" && r.state != "finished" {
		return ErrState
	}
	r.settings = st
	r.state = "lobby"
	r.broadcastLocked()
	return nil
}

// Leave removes a player; the host role passes to the next player.
func (r *Room) Leave(token string) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	p := r.player(token)
	if p == nil {
		return ErrBadToken
	}
	r.players = slices.DeleteFunc(r.players, func(x *Player) bool { return x == p })
	if r.host == p.ID && len(r.players) > 0 {
		r.host = r.players[0].ID
	}
	r.broadcastLocked()
	return nil
}
