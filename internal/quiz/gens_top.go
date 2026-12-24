package quiz

import (
	"fmt"
	"math"
	"sort"
	"strings"

	"github.com/rom/geoquiz/internal/data"
)

// "Pick them all" questions: the top 3–5 of a ranking (exports, animals,
// skyscrapers, languages, northernmost capitals), all the neighbours of a
// country, and how the world's people are spread over the continents.

// The rankings of curated/toplists.json, each its own kind (top_<id>) so the
// category filters and the variants see them.
var toplistKinds = []struct{ id, cat string }{
	{"bananas", "currency"}, {"corn", "currency"}, {"beer", "currency"}, {"coffee", "currency"},
	{"skyscrapers", "records"}, {"elk", "animals"}, {"reindeer", "animals"}, {"polarbears", "animals"},
}

func init() {
	for _, tk := range toplistKinds {
		id := tk.id
		register(Generator{Kind: "top_" + id, Cat: tk.cat, Mode: ModeMulti, Weight: 0.4, Fn: func(g *gen) *Question { return genToplist(g, id) }})
	}
	register(
		Generator{Kind: "top_language_pop", Cat: "language", Mode: ModeMulti, Weight: 0.6, MinD: 2, Fn: genTopLanguagePop},
		Generator{Kind: "top_north_capitals", Cat: "capitals", Strict: true, Mode: ModeMulti, Weight: 0.5, Fn: func(g *gen) *Question { return genTopCapitals(g, true) }},
		Generator{Kind: "top_south_capitals", Cat: "capitals", Strict: true, Mode: ModeMulti, Weight: 0.4, MinD: 2, Fn: func(g *gen) *Question { return genTopCapitals(g, false) }},
		Generator{Kind: "border_all", Cat: "borders", Strict: true, Mode: ModeMulti, Weight: 1.2, Fn: genBorderAll},
		Generator{Kind: "region_pop_est", Cat: "population", Strict: true, Mode: ModeNumber, Weight: 0.5, MinD: 2, Fn: genRegionPopEst},
		Generator{Kind: "region_pop_share", Cat: "population", Strict: true, Mode: ModeChoice, Weight: 0.5, Fn: genRegionPopShare},
	)
}

// ranked is one entry of a ranking.
type ranked struct {
	c    *data.Country
	v    float64
	name T // option text, if not the country name
}

func (r ranked) opt() Option {
	if r.name != nil {
		return Option{Text: r.name, Code: r.c.Code}
	}
	return countryOpt(r.c)
}

// topK is the largest k in 3..5 where the k-th entry clearly beats the next
// one (clear reports that), so the answer never hangs on a near tie. 0: none.
func topK(rs []ranked, clear func(a, b float64) bool) int {
	for k := min(5, len(rs)-1); k >= 3; k-- {
		if clear(rs[k-1].v, rs[k].v) {
			return k
		}
	}
	return 0
}

// pickTop builds the question from a ranking sorted best first: the top k
// are right, the wrong ones come from further down (closer to the top on
// higher difficulties).
func (g *gen) pickTop(q *Question, rs []ranked, k int) *Question {
	if k < 2 || len(rs) <= k {
		return nil
	}
	rest := append([]ranked{}, rs[k:]...)
	// easy: skip the runners-up, which are the hardest to rule out
	if g.d <= 2 && len(rest) > 8 {
		rest = rest[2:]
	}
	window := min(len(rest), []int{14, 12, 10, 8, 7, 6}[g.d-1])
	pool := rest[:window]
	shuffle(g.r, pool)
	nw := nWrong(g.d, k)
	var right, wrong []Option
	for _, r := range rs[:k] {
		right = append(right, r.opt())
	}
	for _, r := range pool {
		if len(wrong) == nw {
			break
		}
		wrong = append(wrong, r.opt())
	}
	return g.multi(q, right, wrong)
}

// rankingFact lists the top of a ranking: "1. Ecuador $4.4 billion · 2. …".
func rankingFact(rs []ranked, n int, value func(float64) string) T {
	out := T{}
	for _, lang := range Languages {
		var parts []string
		for i, r := range rs[:min(n, len(rs))] {
			name := r.c.Name.Get(lang)
			if r.name != nil {
				name = r.name.Get(lang)
			}
			s := fmt.Sprintf("%d. %s", i+1, name)
			if value != nil {
				s += " " + value(r.v)
			}
			parts = append(parts, s)
		}
		out[lang] = strings.Join(parts, " · ")
	}
	return out
}

func codesOfRanked(rs []ranked) []string {
	out := make([]string, len(rs))
	for i, r := range rs {
		out[i] = r.c.Code
	}
	return out
}

// anyInScope: does the scope hold one of these countries? (The world always does.)
func (g *gen) anyInScope(rs []ranked) bool {
	if g.p.Scope.Type == "world" || g.p.Scope.Type == "" {
		return true
	}
	for _, r := range rs {
		if g.inScope[r.c.Code] {
			return true
		}
	}
	return false
}

func fillK(t T, k int) T {
	out := T{}
	for l, s := range t {
		out[l] = strings.ReplaceAll(s, "{k}", fmt.Sprint(k))
	}
	return out
}

func genToplist(g *gen, id string) *Question {
	var tl *data.Toplist
	for _, t := range g.db.Toplists {
		if t.ID == id {
			tl = t
		}
	}
	if tl == nil {
		return nil
	}
	var rs []ranked
	for code, v := range tl.Values {
		if c := g.db.ByCode[code]; c != nil {
			rs = append(rs, ranked{c: c, v: v, name: tl.Names[code]})
		}
	}
	sort.Slice(rs, func(i, j int) bool {
		if rs[i].v != rs[j].v {
			return rs[i].v > rs[j].v
		}
		return rs[i].c.Code < rs[j].c.Code
	})
	k := len(rs) // unranked: every listed country is an answer
	if tl.Ranked == nil || *tl.Ranked {
		gap := tl.Gap
		if gap <= 1 {
			gap = 1.1
		}
		k = topK(rs, func(a, b float64) bool { return a >= b*gap })
	}
	if k == 0 || !g.anyInScope(rs[:k]) {
		return nil
	}
	top := append([]ranked{}, rs[:k]...)
	for _, code := range tl.Extra {
		if c := g.db.ByCode[code]; c != nil {
			rs = append(rs, ranked{c: c, name: tl.Names[code]})
		}
	}
	if k == len(tl.Values) {
		rest := rs[k:]
		shuffle(g.r, rest) // no order among the wrong ones
	}
	q := &Question{ID: "toplist:" + tl.ID, Prompt: fillK(tl.Prompt, k)}
	var value func(float64) string
	switch {
	case tl.HideValues || tl.Unit == "":
	case tl.Unit == "usd":
		value = func(v float64) string { return fmt.Sprintf("{usd:%.0f}", v) }
	default:
		value = func(v float64) string { return fmt.Sprintf("{n:%.0f}", v) }
	}
	lines := []T{}
	if tl.Ranked == nil || *tl.Ranked {
		n := k + 1 // the runner-up too, to show the margin
		if tl.HideValues {
			n = k // rough figures: no claim about who comes next
		}
		head := rankingFact(rs, n, value)
		if tl.Year > 0 {
			for l := range head {
				head[l] += fmt.Sprintf(" (%d)", tl.Year)
			}
		}
		lines = append(lines, head)
	}
	if tl.Fact != nil {
		lines = append(lines, tl.Fact)
	}
	q.Reveal = Reveal{Fact: joinLines(lines), Highlight: codesOfRanked(top), BBox: spreadBBox(top)}
	return g.pickTop(q, rs, k)
}

// spreadBBox frames answers spread over the world: the map is a globe, so
// it turns to face their middle (a circular mean of the longitudes).
func spreadBBox(rs []ranked) []float64 {
	var x, y, lat float64
	for _, r := range rs {
		x += math.Cos(r.c.Lon * math.Pi / 180)
		y += math.Sin(r.c.Lon * math.Pi / 180)
		lat += r.c.Lat
	}
	lon := math.Atan2(y, x) * 180 / math.Pi
	lat /= float64(len(rs))
	lat = math.Max(-35, math.Min(45, lat))
	return []float64{lon - 75, lat - 45, lon + 75, lat + 45}
}

// Countries with an official language, by population.
func genTopLanguagePop(g *gen) *Question {
	byLang := map[string][]ranked{}
	names := map[string]T{}
	for code, f := range g.db.Facts {
		c := g.db.ByCode[code]
		if c == nil || !c.Independent || f == nil {
			continue
		}
		for _, l := range f.Languages {
			byLang[l["en"]] = append(byLang[l["en"]], ranked{c: c, v: float64(c.Pop)})
			names[l["en"]] = l
		}
	}
	var langs []string
	for l, rs := range byLang {
		if len(rs) >= 8 {
			langs = append(langs, l)
		}
	}
	sort.Strings(langs)
	if len(langs) == 0 {
		return nil
	}
	l := langs[g.r.IntN(len(langs))]
	rs := byLang[l]
	sort.Slice(rs, func(i, j int) bool { return rs[i].v > rs[j].v })
	k := topK(rs, func(a, b float64) bool { return a >= b*1.1 })
	if k == 0 || !g.anyInScope(rs[:k]) {
		return nil
	}
	q := &Question{ID: "top_language_pop:" + l, Prompt: fillK(tr("top_language_pop", a(names[l])), k)}
	q.Reveal = Reveal{
		Fact:      rankingFact(rs, k+1, func(v float64) string { return fmt.Sprintf("{pop:%.0f}", v) }),
		Highlight: codesOfRanked(rs[:k]),
		BBox:      spreadBBox(rs[:k]),
	}
	return g.pickTop(q, rs, k)
}

// The capitals closest to the North (or South) Pole.
func genTopCapitals(g *gen, north bool) *Question {
	var rs []ranked
	for _, c := range g.world {
		if !c.Independent || c.CapLat == nil || c.Capital == nil {
			continue
		}
		v := *c.CapLat
		if !north {
			v = -v
		}
		rs = append(rs, ranked{c: c, v: v, name: c.Capital})
	}
	sort.Slice(rs, func(i, j int) bool { return rs[i].v > rs[j].v })
	k := topK(rs, func(a, b float64) bool { return a-b >= 0.5 })
	if k == 0 {
		return nil
	}
	// only where the scope holds some of them (the Nordics, Europe, the world …)
	if g.p.Scope.Type != "world" && g.p.Scope.Type != "" {
		n := 0
		for _, r := range rs[:k] {
			if g.inScope[r.c.Code] {
				n++
			}
		}
		if n < 2 {
			return nil
		}
	}
	key := "top_north_capitals"
	if !north {
		key = "top_south_capitals"
	}
	q := &Question{ID: key, Prompt: fillK(tr(key, nil), k)}
	var ms []Marker
	for _, r := range rs[:k] {
		ms = append(ms, Marker{Lat: *r.c.CapLat, Lon: *r.c.CapLon, Label: r.c.Capital, Kind: "capital"})
	}
	deg := func(v float64) string {
		if !north {
			return fmt.Sprintf("%.1f° S", v)
		}
		return fmt.Sprintf("%.1f° N", v)
	}
	fact := rankingFact(rs, k+1, deg)
	if north {
		fact = joinLines([]T{fact, tr("fact_nuuk", nil)})
	}
	q.Reveal = Reveal{Fact: fact, Markers: ms, BBox: markersBBox(ms)}
	return g.pickTop(q, rs, k)
}

// All the neighbours of a country.
func genBorderAll(g *gen) *Question {
	var cands []*data.Country
	for _, c := range g.countries(3) {
		n := len(c.Borders)
		if n >= 3 && n <= []int{5, 6, 8, 8, 9, 10}[g.d-1] {
			cands = append(cands, c)
		}
	}
	if len(cands) == 0 {
		return nil
	}
	c := cands[g.r.IntN(len(cands))]
	var right []Option
	for _, b := range c.Borders {
		nb := g.db.ByCode[b]
		if nb == nil {
			return nil
		}
		right = append(right, countryOpt(nb))
	}
	// wrong: neighbours of the neighbours first (close, but not touching)
	ex := excl(append([]string{c.Code}, c.Borders...)...)
	var near []*data.Country
	seen := map[string]bool{}
	for _, b := range c.Borders {
		for _, bb := range g.db.ByCode[b].Borders {
			if x := g.db.ByCode[bb]; x != nil && !ex[bb] && !seen[bb] {
				seen[bb] = true
				near = append(near, x)
			}
		}
	}
	shuffle(g.r, near)
	nw := nWrong(g.d, len(right))
	if g.d <= 2 && len(near) > 1 {
		near = near[:1] // easy: mostly far-off countries
	}
	var wrong []Option
	for _, x := range near {
		if len(wrong) < nw {
			wrong = append(wrong, countryOpt(x))
			ex[x.Code] = true
		}
	}
	if len(wrong) < nw {
		wrong = append(wrong, countryOpts(g.distractorCountries(c, nw-len(wrong), ex, nil))...)
	}
	b := c.BBox
	pad := math.Min(math.Max(math.Max(b[2]-b[0], b[3]-b[1])*0.7, 6), 16)
	q := &Question{ID: "border_all:" + c.Code, Prompt: tr("border_all", a(c.Name, len(right))),
		Map: &MapSpec{BBox: []float64{b[0] - pad, b[1] - pad*0.6, b[2] + pad, b[3] + pad*0.6}, Highlight: []string{c.Code}}}
	q.Reveal = Reveal{BBox: q.Map.BBox, Highlight: append([]string{c.Code}, c.Borders...), Fact: bordersFact(g, c)}
	return g.multi(q, right, wrong)
}

// population of each continent (and the world), from the country table
func (g *gen) continentPops() (map[string]float64, float64) {
	pops := map[string]float64{}
	total := 0.0
	for _, c := range g.db.Countries {
		if c.Continent == "Antarctica" {
			continue
		}
		pops[c.Continent] += float64(c.Pop)
		total += float64(c.Pop)
	}
	return pops, total
}

func genRegionPopEst(g *gen) *Question {
	pops, total := g.continentPops()
	var name T
	var v float64
	id := ""
	switch g.p.Scope.Type {
	case "continent":
		name, v, id = ContinentName(g.p.Scope.Value), pops[g.p.Scope.Value], g.p.Scope.Value
	case "region":
		for _, c := range g.scopeAll {
			v += float64(c.Pop)
		}
		name, id = RegionName(g.p.Scope.Value), g.p.Scope.Value
	case "country":
		return nil
	default:
		var conts []string
		for k := range pops {
			conts = append(conts, k)
		}
		sort.Strings(conts)
		conts = append(conts, "") // the whole world
		id = conts[g.r.IntN(len(conts))]
		if id == "" {
			name, v, id = T{"en": "the whole world", "sv": "hela världen"}, total, "world"
		} else {
			name, v = ContinentName(id), pops[id]
		}
	}
	if v < 100000 {
		return nil
	}
	q := &Question{ID: "region_pop_est:" + id, Prompt: tr("region_pop_est", a(name)), Mode: ModeNumber,
		Number: &NumAnswer{Value: math.Round(v), Unit: "people", Min: 100_000, Max: 20_000_000_000, Log: true}}
	q.Reveal = Reveal{Fact: tr("fact_region_pop", a(name, fmt.Sprintf("{pop:%.0f}", v), fmt.Sprintf("{pop:%.0f}", total)))}
	return q
}

func genRegionPopShare(g *gen) *Question {
	if g.p.Scope.Type == "country" || g.p.Scope.Type == "region" {
		return nil
	}
	pops, total := g.continentPops()
	cont := g.p.Scope.Value
	if g.p.Scope.Type != "continent" {
		var conts []string
		for k := range pops {
			conts = append(conts, k)
		}
		sort.Strings(conts)
		cont = conts[g.r.IntN(len(conts))]
	}
	share := 100 * pops[cont] / total
	if share <= 0 {
		return nil
	}
	pct := func(v float64) Option {
		s := fmt.Sprintf("%.0f", v)
		if v < 1 {
			s = "less than 1"
		}
		return Option{Text: T{"en": s + "%", "sv": strings.Replace(strings.Replace(s, "less than", "under", 1), ".", ",", 1) + " %"}}
	}
	right := math.Round(share)
	if share < 1 {
		right = 0.5
	}
	var wrong []Option
	for _, w := range []float64{0.5, 3, 6, 10, 17, 25, 40, 60, 80} {
		if math.Max(w, right)/math.Min(w, right) >= 1.6 {
			wrong = append(wrong, pct(w))
		}
	}
	shuffle(g.r, wrong)
	var lines []string
	conts := make([]string, 0, len(pops))
	for k := range pops {
		conts = append(conts, k)
	}
	sort.Slice(conts, func(i, j int) bool { return pops[conts[i]] > pops[conts[j]] })
	out := T{}
	for _, lang := range Languages {
		lines = lines[:0]
		for _, k := range conts {
			p := 100 * pops[k] / total
			s := fmt.Sprintf("%.0f", p)
			if p < 1 {
				s = fmt.Sprintf("%.1f", p)
			}
			if lang == "sv" {
				s = strings.Replace(s, ".", ",", 1) + " %"
			} else {
				s += "%"
			}
			lines = append(lines, ContinentName(k).Get(lang)+" "+s)
		}
		out[lang] = strings.Join(lines, " · ")
	}
	q := &Question{ID: "region_pop_share:" + cont, Prompt: tr("region_pop_share", a(ContinentName(cont)))}
	q.Reveal = Reveal{Fact: out}
	return g.choice(q, pct(right), wrong)
}
