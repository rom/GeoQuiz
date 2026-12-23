// Package quiz generates GeoQuiz questions from the embedded datasets.
//
// Questions are produced on demand by generators (one per question kind)
// from the country, city and curated tables, plus the hand-written trivia
// bank. A request names a scope (world, continent, region or country), a
// difficulty, whether only strict geography is wanted, and optional
// restrictions on categories, kinds and answer modes (used by the game
// variants). Generation is deterministic for a given seed.
package quiz

import (
	"fmt"
	"math"
	"math/rand/v2"
	"slices"
	"sort"
	"strings"

	"github.com/rom/geoquiz/internal/data"
)

// T is a localised text.
type T = data.L10n

// Answer modes.
const (
	ModeChoice  = "choice"  // pick one of the options
	ModePin     = "pin"     // drop a pin on the map
	ModeCountry = "country" // click a country on the map
	ModeNumber  = "number"  // estimate a number
	ModeMulti   = "multi"   // pick several of the options ("which 5 …?")
)

// Option is one answer option.
type Option struct {
	Text  T      `json:"text"`
	Flag  string `json:"flag,omitempty"`  // ISO code: show this flag as the option
	Image string `json:"image,omitempty"` // picture for the option
	Code  string `json:"code,omitempty"`  // country code the option stands for (map reveal)
}

// Media is the picture shown with a question.
type Media struct {
	Kind   string `json:"kind"`             // flag, shape, image
	Code   string `json:"code,omitempty"`   // country code (flag, shape)
	Src    string `json:"src,omitempty"`    // image path
	Credit string `json:"credit,omitempty"` // credits key
}

// Marker is a point on the map.
type Marker struct {
	Lat   float64 `json:"lat"`
	Lon   float64 `json:"lon"`
	Label T       `json:"label,omitempty"`
	Kind  string  `json:"kind,omitempty"` // city, capital, peak, water, landmark, answer
}

// MapSpec says how to show the map while the question is asked.
type MapSpec struct {
	BBox      []float64 `json:"bbox,omitempty"` // west, south, east, north
	Highlight []string  `json:"highlight,omitempty"`
	Markers   []Marker  `json:"markers,omitempty"`
	Labels    bool      `json:"labels"`
	Color     string    `json:"color,omitempty"` // highlight colour, when the prompt names it ("red")
}

// Reveal is what is shown after answering.
type Reveal struct {
	Fact      T         `json:"fact,omitempty"`
	BBox      []float64 `json:"bbox,omitempty"`
	Highlight []string  `json:"highlight,omitempty"`
	Markers   []Marker  `json:"markers,omitempty"`
	Answer    T         `json:"answer,omitempty"` // the correct answer as text
}

// NumAnswer is the answer of an estimation question.
type NumAnswer struct {
	Value float64 `json:"value"`
	Unit  string  `json:"unit"` // people, m, km, km2, year, none
	Min   float64 `json:"min"`
	Max   float64 `json:"max"`
	Log   bool    `json:"log"`
}

// Question is one generated question.
type Question struct {
	ID         string     `json:"id"`
	Kind       string     `json:"kind"`
	Cat        string     `json:"cat"`
	Strict     bool       `json:"strict"`
	Difficulty int        `json:"difficulty"`
	Prompt     T          `json:"prompt"`
	Mode       string     `json:"mode"`
	Options    []Option   `json:"options,omitempty"`
	Correct    int        `json:"correct"`
	Answers    []int      `json:"answers,omitempty"`    // multi: the right options
	Pick       int        `json:"pick,omitempty"`       // multi: how many to pick
	Target     *Marker    `json:"target,omitempty"`     // pin answer
	TargetCode string     `json:"targetCode,omitempty"` // country answer
	Number     *NumAnswer `json:"number,omitempty"`
	Tolerance  float64    `json:"tolerance,omitempty"` // km for full pin points
	Media      *Media     `json:"media,omitempty"`
	Map        *MapSpec   `json:"map,omitempty"`
	Reveal     Reveal     `json:"reveal"`
	TimeLimit  int        `json:"timeLimit"`
	Points     int        `json:"points"`
}

// Public strips the answer, for online play.
func (q *Question) Public() *Question {
	c := *q
	c.Correct = -1
	c.Answers = nil
	c.Target = nil
	c.TargetCode = ""
	if q.Number != nil {
		n := *q.Number
		n.Value = 0
		c.Number = &n
	}
	c.Reveal = Reveal{}
	return &c
}

// Scope is the area the questions are about.
type Scope struct {
	Type  string `json:"type"`  // world, continent, region, country
	Value string `json:"value"` // continent name, region name or country code
}

// Params controls generation.
type Params struct {
	Scope      Scope    `json:"scope"`
	Difficulty int      `json:"difficulty"` // 1..6
	Strict     bool     `json:"strict"`
	Categories []string `json:"categories"` // empty: all
	Kinds      []string `json:"kinds"`      // empty: all
	Modes      []string `json:"modes"`      // empty: all
	Count      int      `json:"count"`
	Seed       uint64   `json:"seed"`
	Exclude    []string `json:"exclude"` // recently seen question IDs
	Ramp       bool     `json:"ramp"`    // raise difficulty along the list (millionaire)
	Photos     bool     `json:"photos"`  // only questions that show a photo (picture rounds)
}

// Engine generates questions.
type Engine struct {
	db *data.DB
}

// New returns an engine over db.
func New(db *data.DB) *Engine {
	names := map[string]T{}
	centres := map[string][2]float64{}
	for _, c := range db.Countries {
		names[c.Code] = c.Name
		centres[c.Code] = [2]float64{c.Lat, c.Lon}
	}
	SetCountryNames(names)
	SetCountryCentres(centres)
	return &Engine{db: db}
}

// GenerateWithFallback generates in p.Scope and tops up from fallback when
// the scope is too small for p.Count questions.
func (e *Engine) GenerateWithFallback(p Params, fallback *Scope) ([]*Question, error) {
	qs, err := e.Generate(p)
	if fallback == nil || (err == nil && len(qs) >= p.Count) || *fallback == p.Scope {
		return qs, err
	}
	p2 := p
	p2.Scope = *fallback
	p2.Count = p.Count - len(qs)
	p2.Seed = p.Seed + 7
	for _, q := range qs {
		p2.Exclude = append(p2.Exclude, q.ID)
	}
	more, err2 := e.Generate(p2)
	if err2 != nil {
		if err != nil {
			return nil, err2
		}
		return qs, nil
	}
	// interleave so the in-scope questions are not all at the start
	out := make([]*Question, 0, len(qs)+len(more))
	i, j := 0, 0
	for i < len(qs) || j < len(more) {
		if i < len(qs) {
			out = append(out, qs[i])
			i++
		}
		if j < len(more) {
			out = append(out, more[j])
			j++
		}
	}
	return out, nil
}

// DB returns the underlying dataset.
func (e *Engine) DB() *data.DB { return e.db }

// gen is the state of one generation request.
type gen struct {
	e        *Engine
	db       *data.DB
	r        *rand.Rand
	p        Params
	d        int
	scope    []*data.Country // countries in scope (fame filtered)
	scopeAll []*data.Country // countries in scope (unfiltered)
	inScope  map[string]bool
	world    []*data.Country // all independent-ish countries
	bbox     []float64       // bbox of the scope
	scale    float64         // km, rough size of the scope
}

// Generator makes one question or returns nil when it cannot.
type Generator struct {
	Kind   string
	Cat    string
	Strict bool
	Mode   string
	Weight float64
	MinD   int // minimum difficulty
	Fn     func(g *gen) *Question
}

var generators []Generator

func register(gs ...Generator) { generators = append(generators, gs...) }

// Kinds lists the registered question kinds.
func Kinds() []Generator {
	out := append([]Generator(nil), generators...)
	sort.Slice(out, func(i, j int) bool { return out[i].Kind < out[j].Kind })
	return out
}

// Categories lists all categories.
func Categories() []string {
	m := map[string]bool{}
	for _, g := range generators {
		m[g.Cat] = true
	}
	for _, c := range triviaCats {
		m[c] = true
	}
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}

var triviaCats = []string{"capitals", "borders", "physical", "climate", "population", "cities", "landmarks", "records",
	"infrastructure", "history", "culture", "language", "currency", "food", "animals", "sport", "science", "flags", "maps", "oddities", "national", "tourism"}

func clampD(d int) int {
	if d < 1 {
		return 1
	}
	if d > 6 {
		return 6
	}
	return d
}

// TimeLimit per difficulty, seconds.
func TimeLimit(d int) int { return []int{45, 35, 25, 20, 15, 10}[clampD(d)-1] }

func nOptions(d int) int { return []int{3, 3, 4, 4, 4, 5}[clampD(d)-1] }

func maxFame(d int, r *rand.Rand) int {
	switch clampD(d) {
	case 1:
		return 1
	case 2:
		if r.Float64() < 0.25 {
			return 2
		}
		return 1
	case 3:
		return 2
	default:
		return 3
	}
}

// pinTolerance is the full-points radius in km for a world-sized scope.
func pinTolerance(d int) float64 { return []float64{900, 650, 450, 300, 180, 90}[clampD(d)-1] }

// Generate returns p.Count questions.
func (e *Engine) Generate(p Params) ([]*Question, error) {
	if p.Count <= 0 {
		p.Count = 10
	}
	if p.Count > 200 {
		p.Count = 200
	}
	if p.Seed == 0 {
		p.Seed = rand.Uint64()
	}
	g := &gen{e: e, db: e.db, r: rand.New(rand.NewPCG(p.Seed, p.Seed^0x9e3779b97f4a7c15)), p: p, d: clampD(p.Difficulty)}
	if err := g.setupScope(); err != nil {
		return nil, err
	}
	seen := map[string]bool{}
	for _, id := range p.Exclude {
		seen[id] = true
	}
	gens := g.eligible()
	trivia := g.triviaPool()
	if len(gens) == 0 && len(trivia) == 0 {
		return nil, fmt.Errorf("no question kinds match these settings")
	}
	var out []*Question
	usedTrivia := map[int]bool{}
	kindCount := map[string]int{}
	attempts := 0
	for len(out) < p.Count && attempts < p.Count*60 {
		attempts++
		if p.Ramp {
			g.d = clampD(1 + len(out)*6/p.Count)
			if p.Difficulty > 3 {
				g.d = clampD(g.d + 1)
			}
		}
		var q *Question
		useTrivia := len(trivia) > 0 && (len(gens) == 0 || g.r.Float64() < g.triviaShare(len(trivia)))
		if useTrivia {
			i := g.r.IntN(len(trivia))
			if usedTrivia[i] {
				continue
			}
			usedTrivia[i] = true
			q = g.fromTrivia(trivia[i])
		} else {
			gn := g.pick(gens, kindCount)
			q = gn.Fn(g)
			if q != nil {
				q.Kind = gn.Kind
				q.Cat = gn.Cat
				q.Strict = gn.Strict
				if q.Mode == "" {
					q.Mode = gn.Mode
				}
			}
		}
		if q == nil || seen[q.ID] {
			continue
		}
		if p.Photos && (q.Media == nil || q.Media.Kind != "image") {
			continue
		}
		// After many attempts, allow repeats of excluded (but not in this list).
		seen[q.ID] = true
		g.finish(q)
		kindCount[q.Kind]++
		out = append(out, q)
	}
	if len(out) == 0 {
		return nil, fmt.Errorf("could not generate questions for this scope")
	}
	// Not enough fresh questions: fill with excluded ones rather than fail.
	if len(out) < p.Count && len(p.Exclude) > 0 {
		p2 := p
		p2.Exclude = nil
		p2.Seed++
		p2.Count = p.Count - len(out)
		more, err := e.Generate(p2)
		if err == nil {
			for _, q := range more {
				if !slices.ContainsFunc(out, func(o *Question) bool { return o.ID == q.ID }) {
					out = append(out, q)
				}
			}
		}
	}
	return out, nil
}

func (g *gen) triviaShare(n int) float64 {
	base := 0.3
	if !g.p.Strict {
		base = 0.45
	}
	if g.p.Scope.Type == "country" {
		base += 0.15
	}
	if n < 20 {
		base *= float64(n) / 20
	}
	return base
}

func (g *gen) pick(gens []Generator, kindCount map[string]int) Generator {
	total := 0.0
	w := make([]float64, len(gens))
	for i, gn := range gens {
		// damp kinds already used, so a list is varied
		w[i] = gn.Weight / (1 + float64(kindCount[gn.Kind])*0.8)
		total += w[i]
	}
	x := g.r.Float64() * total
	for i := range gens {
		x -= w[i]
		if x <= 0 {
			return gens[i]
		}
	}
	return gens[len(gens)-1]
}

func (g *gen) eligible() []Generator {
	var out []Generator
	for _, gn := range generators {
		if g.p.Strict && !gn.Strict {
			continue
		}
		if len(g.p.Kinds) > 0 && !slices.Contains(g.p.Kinds, gn.Kind) {
			continue
		}
		if len(g.p.Kinds) == 0 && strings.HasPrefix(gn.Kind, "hl_") {
			continue // higher/lower pairs only when asked for
		}
		if len(g.p.Categories) > 0 && !slices.Contains(g.p.Categories, gn.Cat) {
			continue
		}
		if len(g.p.Modes) > 0 && !slices.Contains(g.p.Modes, gn.Mode) {
			continue
		}
		if gn.MinD > g.d && len(g.p.Kinds) == 0 {
			continue
		}
		out = append(out, gn)
	}
	return out
}

func (g *gen) triviaPool() []*data.Trivia {
	if len(g.p.Kinds) > 0 && !slices.Contains(g.p.Kinds, "trivia") {
		return nil
	}
	if len(g.p.Modes) > 0 && !slices.Contains(g.p.Modes, ModeChoice) && !slices.Contains(g.p.Modes, ModeNumber) {
		return nil
	}
	numberOnly := len(g.p.Modes) > 0 && !slices.Contains(g.p.Modes, ModeChoice)
	var out []*data.Trivia
	for window := 1; window <= 5 && len(out) < 8; window++ {
		out = out[:0]
		for _, t := range g.db.Trivia {
			if g.p.Strict && !t.Strict {
				continue
			}
			if numberOnly && t.Num == nil {
				continue
			}
			if len(g.p.Categories) > 0 && !slices.Contains(g.p.Categories, t.Cat) {
				continue
			}
			if abs(t.Difficulty-g.d) > window {
				continue
			}
			if !g.triviaInScope(t) {
				continue
			}
			out = append(out, t)
		}
	}
	return out
}

func (g *gen) triviaInScope(t *data.Trivia) bool {
	s := g.p.Scope
	switch s.Type {
	case "", "world":
		return true
	case "continent":
		if slices.Contains(t.Continents, s.Value) {
			return true
		}
	case "region":
		if slices.Contains(t.Regions, s.Value) {
			return true
		}
	case "country":
		return slices.Contains(t.Countries, s.Value)
	}
	for _, c := range t.Countries {
		if g.inScope[c] {
			return true
		}
	}
	return false
}

func abs(x int) int {
	if x < 0 {
		return -x
	}
	return x
}

func (g *gen) setupScope() error {
	g.inScope = map[string]bool{}
	for _, c := range g.db.Countries {
		if c.Code == "AQ" {
			continue
		}
		g.world = append(g.world, c)
		ok := false
		switch g.p.Scope.Type {
		case "", "world":
			ok = true
		case "continent":
			ok = c.Continent == g.p.Scope.Value
		case "region":
			ok = slices.Contains(c.Regions, g.p.Scope.Value)
		case "country":
			ok = c.Code == g.p.Scope.Value
		default:
			return fmt.Errorf("unknown scope type %q", g.p.Scope.Type)
		}
		if ok {
			g.scopeAll = append(g.scopeAll, c)
			g.inScope[c.Code] = true
		}
	}
	if len(g.scopeAll) == 0 {
		return fmt.Errorf("unknown scope %q %q", g.p.Scope.Type, g.p.Scope.Value)
	}
	g.bbox = unionBBox(g.scopeAll)
	g.scale = bboxDiagKm(g.bbox)
	return nil
}

// countries returns in-scope countries filtered by fame for the difficulty;
// it falls back to all in-scope countries when the filter leaves too few.
func (g *gen) countries(min int) []*data.Country {
	mf := maxFame(g.d, g.r)
	var out []*data.Country
	for _, c := range g.scopeAll {
		if c.Fame <= mf || len(g.scopeAll) <= 12 {
			out = append(out, c)
		}
	}
	if len(out) < min {
		out = g.scopeAll
	}
	return out
}

func (g *gen) country(min int) *data.Country {
	cs := g.countries(min)
	if len(cs) == 0 {
		return nil
	}
	if g.d >= 5 {
		// prefer the less famous ones on the hardest levels
		for i := 0; i < 3; i++ {
			c := cs[g.r.IntN(len(cs))]
			if c.Fame >= 2 {
				return c
			}
		}
	}
	return cs[g.r.IntN(len(cs))]
}

// distractorCountries picks n countries other than the excluded ones. On
// higher difficulties they come from the same subregion or continent, which
// makes them harder to tell apart.
func (g *gen) distractorCountries(ref *data.Country, n int, exclude map[string]bool, ok func(*data.Country) bool) []*data.Country {
	var near, mid, far []*data.Country
	for _, c := range g.world {
		if exclude[c.Code] || (ok != nil && !ok(c)) || c.Code == ref.Code {
			continue
		}
		if g.d <= 2 && c.Fame > 2 {
			continue
		}
		switch {
		case c.Subregion == ref.Subregion:
			near = append(near, c)
		case c.Continent == ref.Continent:
			mid = append(mid, c)
		default:
			far = append(far, c)
		}
	}
	shuffle(g.r, near)
	shuffle(g.r, mid)
	shuffle(g.r, far)
	var order []*data.Country
	switch {
	case g.d <= 1:
		order = append(append(append(order, far...), mid...), near...)
	case g.d <= 3:
		order = append(append(append(order, mid...), near...), far...)
		shuffle(g.r, order[:min(len(order), 8)])
	default:
		order = append(append(append(order, near...), mid...), far...)
	}
	if len(order) > n {
		order = order[:n]
	}
	return order
}

func shuffle[S ~[]E, E any](r *rand.Rand, s S) {
	r.Shuffle(len(s), func(i, j int) { s[i], s[j] = s[j], s[i] })
}

// choice builds a multiple-choice question from the correct option and the
// wrong ones, shuffling them.
func (g *gen) choice(q *Question, correct Option, wrong []Option) *Question {
	n := nOptions(g.d)
	if len(wrong) > n-1 {
		wrong = wrong[:n-1]
	}
	if len(wrong) < 1 {
		return nil
	}
	opts := append([]Option{correct}, wrong...)
	perm := g.r.Perm(len(opts))
	q.Options = make([]Option, len(opts))
	for i, p := range perm {
		q.Options[i] = opts[p]
		if p == 0 {
			q.Correct = i
		}
	}
	q.Mode = ModeChoice
	if q.Reveal.Answer == nil {
		q.Reveal.Answer = correct.Text
	}
	return q
}

// multi builds a "pick all the right ones" question from the right options
// and the wrong ones, shuffling them.
func (g *gen) multi(q *Question, right, wrong []Option) *Question {
	if len(right) < 2 || len(wrong) < 1 {
		return nil
	}
	opts := append(append([]Option{}, right...), wrong...)
	perm := g.r.Perm(len(opts))
	q.Options = make([]Option, len(opts))
	q.Answers = nil
	for i, p := range perm {
		q.Options[i] = opts[p]
		if p < len(right) {
			q.Answers = append(q.Answers, i)
		}
	}
	q.Pick = len(right)
	q.Correct = -1
	q.Mode = ModeMulti
	if q.Reveal.Answer == nil {
		names := make([]T, len(right))
		for i, o := range right {
			names[i] = o.Text
		}
		q.Reveal.Answer = joinT(names)
	}
	return q
}

// nWrong is how many wrong options a multi question with k right ones gets.
func nWrong(d, k int) int {
	n := []int{2, 3, 3, 4, 4, 5}[clampD(d)-1]
	if k+n > 12 {
		n = 12 - k
	}
	return n
}

func (g *gen) finish(q *Question) {
	if q.Difficulty == 0 {
		q.Difficulty = g.d
	}
	if q.TimeLimit == 0 {
		q.TimeLimit = TimeLimit(g.d)
		if q.Mode == ModePin || q.Mode == ModeCountry || q.Mode == ModeNumber {
			q.TimeLimit += 5
		}
		if q.Mode == ModeMulti {
			q.TimeLimit += 5 + 3*q.Pick
		}
	}
	if q.Points == 0 {
		q.Points = 100
	}
	if q.Mode == ModePin && q.Tolerance == 0 {
		t := pinTolerance(g.d)
		if g.scale < 6000 {
			t = t * math.Max(g.scale, 300) / 6000
		}
		q.Tolerance = math.Round(t)
	}
}

func unionBBox(cs []*data.Country) []float64 {
	b := []float64{180, 90, -180, -90}
	for _, c := range cs {
		if len(c.BBox) != 4 {
			continue
		}
		if c.BBox[2]-c.BBox[0] > 40 && len(cs) > 1 {
			// huge or antimeridian-crossing countries (Russia, Fiji, Kiribati…)
			// would stretch the view: use a box around the capital instead
			lat, lon := c.Lat, c.Lon
			if c.CapLat != nil && c.CapLon != nil {
				lat, lon = *c.CapLat, *c.CapLon
			}
			b[0] = math.Min(b[0], lon-6)
			b[1] = math.Min(b[1], lat-4)
			b[2] = math.Max(b[2], lon+6)
			b[3] = math.Max(b[3], lat+4)
			continue
		}
		b[0] = math.Min(b[0], c.BBox[0])
		b[1] = math.Min(b[1], c.BBox[1])
		b[2] = math.Max(b[2], c.BBox[2])
		b[3] = math.Max(b[3], c.BBox[3])
	}
	if b[2]-b[0] > 300 {
		return []float64{-170, -58, 180, 80}
	}
	return b
}

func bboxDiagKm(b []float64) float64 {
	return Haversine(b[1], b[0], b[3], b[2])
}

// Haversine is the great-circle distance in km.
func Haversine(lat1, lon1, lat2, lon2 float64) float64 {
	const R = 6371.0
	rad := math.Pi / 180
	dlat := (lat2 - lat1) * rad
	dlon := (lon2 - lon1) * rad
	a := math.Sin(dlat/2)*math.Sin(dlat/2) + math.Cos(lat1*rad)*math.Cos(lat2*rad)*math.Sin(dlon/2)*math.Sin(dlon/2)
	return 2 * R * math.Asin(math.Min(1, math.Sqrt(a)))
}

// pad grows a bbox around a point for map views.
func around(lat, lon, deg float64) []float64 {
	return []float64{lon - deg*1.6, lat - deg, lon + deg*1.6, lat + deg}
}

func ptr[T any](v T) *T { return &v }
