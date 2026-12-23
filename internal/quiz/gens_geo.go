package quiz

import (
	"math"
	"slices"
	"sort"

	"github.com/rom/geoquiz/internal/data"
)

func init() {
	register(
		Generator{Kind: "capital_of", Cat: "capitals", Strict: true, Mode: ModeChoice, Weight: 3, Fn: genCapitalOf},
		Generator{Kind: "country_of_capital", Cat: "capitals", Strict: true, Mode: ModeChoice, Weight: 2, Fn: genCountryOfCapital},
		Generator{Kind: "locate_capital", Cat: "capitals", Strict: true, Mode: ModePin, Weight: 1.5, Fn: genLocateCapital},
		Generator{Kind: "flag_of", Cat: "flags", Strict: true, Mode: ModeChoice, Weight: 3, Fn: genFlagOf},
		Generator{Kind: "flag_pick", Cat: "flags", Strict: true, Mode: ModeChoice, Weight: 2, Fn: genFlagPick},
		Generator{Kind: "shape", Cat: "maps", Strict: true, Mode: ModeChoice, Weight: 1.5, Fn: genShape},
		Generator{Kind: "highlighted", Cat: "maps", Strict: true, Mode: ModeChoice, Weight: 2, Fn: genHighlighted},
		Generator{Kind: "locate_country", Cat: "maps", Strict: true, Mode: ModeCountry, Weight: 2, Fn: genLocateCountry},
		Generator{Kind: "locate_city", Cat: "cities", Strict: true, Mode: ModePin, Weight: 2, Fn: genLocateCity},
		Generator{Kind: "city_country", Cat: "cities", Strict: true, Mode: ModeChoice, Weight: 2, Fn: genCityCountry},
		Generator{Kind: "city_biggest", Cat: "cities", Strict: true, Mode: ModeChoice, Weight: 1.5, Fn: genCityBiggest},
		Generator{Kind: "city_direction", Cat: "cities", Strict: true, Mode: ModeChoice, Weight: 1.5, Fn: genCityDirection},
		Generator{Kind: "city_closest", Cat: "cities", Strict: true, Mode: ModeChoice, Weight: 1, MinD: 3, Fn: genCityClosest},
		Generator{Kind: "city_pop_est", Cat: "population", Strict: true, Mode: ModeNumber, Weight: 0.8, Fn: genCityPopEst},
		Generator{Kind: "neighbour", Cat: "borders", Strict: true, Mode: ModeChoice, Weight: 2, Fn: genNeighbour},
		Generator{Kind: "not_neighbour", Cat: "borders", Strict: true, Mode: ModeChoice, Weight: 1.5, MinD: 2, Fn: genNotNeighbour},
		Generator{Kind: "landlocked", Cat: "borders", Strict: true, Mode: ModeChoice, Weight: 1, Fn: genLandlocked},
		Generator{Kind: "continent_of", Cat: "maps", Strict: true, Mode: ModeChoice, Weight: 1, Fn: genContinentOf},
		Generator{Kind: "hemisphere", Cat: "maps", Strict: true, Mode: ModeChoice, Weight: 0.5, Fn: genHemisphere},
		Generator{Kind: "pop_biggest", Cat: "population", Strict: true, Mode: ModeChoice, Weight: 1.5, Fn: genPopBiggest},
		Generator{Kind: "area_biggest", Cat: "population", Strict: true, Mode: ModeChoice, Weight: 1.5, Fn: genAreaBiggest},
		Generator{Kind: "pop_est", Cat: "population", Strict: true, Mode: ModeNumber, Weight: 0.8, Fn: genPopEst},
		// higher / lower pairs
		Generator{Kind: "hl_pop", Cat: "population", Strict: true, Mode: ModeChoice, Weight: 2, Fn: genHLPop},
		Generator{Kind: "hl_area", Cat: "population", Strict: true, Mode: ModeChoice, Weight: 2, Fn: genHLArea},
		Generator{Kind: "hl_city", Cat: "cities", Strict: true, Mode: ModeChoice, Weight: 2, Fn: genHLCity},
	)
}

func countryOpt(c *data.Country) Option { return Option{Text: c.Name, Code: c.Code} }

func countryOpts(cs []*data.Country) []Option {
	out := make([]Option, len(cs))
	for i, c := range cs {
		out[i] = countryOpt(c)
	}
	return out
}

func excl(codes ...string) map[string]bool {
	m := map[string]bool{}
	for _, c := range codes {
		m[c] = true
	}
	return m
}

func countryReveal(c *data.Country) Reveal {
	return Reveal{
		BBox:      c.BBox,
		Highlight: []string{c.Code},
		Fact:      tr("fact_country", a(c.Name, ContinentName(c.Continent)), c.AreaKm2, c.Pop),
	}
}

func capitalMarker(c *data.Country) []Marker {
	if c.CapLat == nil || c.Capital == nil {
		return nil
	}
	return []Marker{{Lat: *c.CapLat, Lon: *c.CapLon, Label: c.Capital, Kind: "capital"}}
}

func withFunFact(g *gen, c *data.Country, t T) T {
	if f, ok := g.db.Facts[c.Code]; ok && f.FunFact != nil && g.r.Float64() < 0.6 {
		return concat(t, f.FunFact)
	}
	return t
}

func genCapitalOf(g *gen) *Question {
	c := g.country(4)
	if c == nil || c.Capital == nil || c.Capital["en"] == "" {
		return nil
	}
	ds := g.distractorCountries(c, 6, excl(c.Code), func(x *data.Country) bool {
		return x.Capital != nil && x.Capital["en"] != "" && x.Capital["en"] != c.Capital["en"]
	})
	var wrong []Option
	for _, d := range ds {
		wrong = append(wrong, Option{Text: d.Capital, Code: d.Code})
	}
	q := &Question{ID: "capital_of:" + c.Code, Prompt: tr("capital_of", a(c.Name))}
	q.Reveal = Reveal{BBox: c.BBox, Highlight: []string{c.Code}, Markers: capitalMarker(c),
		Fact: withFunFact(g, c, tr("fact_capital", a(c.Capital, c.Name), c.Pop))}
	return g.choice(q, Option{Text: c.Capital, Code: c.Code}, wrong)
}

func genCountryOfCapital(g *gen) *Question {
	c := g.country(4)
	if c == nil || c.Capital == nil || c.Capital["en"] == "" {
		return nil
	}
	ds := g.distractorCountries(c, 6, excl(c.Code), nil)
	q := &Question{ID: "country_of_capital:" + c.Code, Prompt: tr("country_of_cap", a(c.Capital))}
	q.Reveal = Reveal{BBox: c.BBox, Highlight: []string{c.Code}, Markers: capitalMarker(c),
		Fact: tr("fact_capital", a(c.Capital, c.Name), c.Pop)}
	return g.choice(q, countryOpt(c), countryOpts(ds))
}

func genLocateCapital(g *gen) *Question {
	c := g.country(3)
	if c == nil || c.CapLat == nil || c.Capital == nil {
		return nil
	}
	m := capitalMarker(c)[0]
	q := &Question{ID: "locate_capital:" + c.Code, Prompt: tr("locate_capital", a(c.Capital, c.Name)), Mode: ModePin, Target: &m}
	q.Map = &MapSpec{BBox: g.bbox}
	q.Reveal = Reveal{BBox: c.BBox, Highlight: []string{c.Code}, Markers: []Marker{m}, Answer: c.Capital,
		Fact: withFunFact(g, c, tr("fact_capital", a(c.Capital, c.Name), c.Pop))}
	return q
}

func genFlagOf(g *gen) *Question {
	c := g.country(4)
	if c == nil {
		return nil
	}
	ds := g.distractorCountries(c, 6, excl(c.Code), nil)
	q := &Question{ID: "flag_of:" + c.Code, Prompt: tr("flag_of", nil), Media: &Media{Kind: "flag", Code: c.Code}}
	q.Reveal = countryReveal(c)
	q.Reveal.Fact = withFunFact(g, c, q.Reveal.Fact)
	return g.choice(q, countryOpt(c), countryOpts(ds))
}

func genFlagPick(g *gen) *Question {
	c := g.country(4)
	if c == nil {
		return nil
	}
	ds := g.distractorCountries(c, 6, excl(c.Code), nil)
	q := &Question{ID: "flag_pick:" + c.Code, Prompt: tr("flag_pick", a(c.Name))}
	q.Reveal = countryReveal(c)
	wrong := make([]Option, len(ds))
	for i, d := range ds {
		wrong[i] = Option{Text: d.Name, Flag: d.Code, Code: d.Code}
	}
	return g.choice(q, Option{Text: c.Name, Flag: c.Code, Code: c.Code}, wrong)
}

func genShape(g *gen) *Question {
	c := g.country(4)
	if c == nil || c.AreaKm2 < 300 {
		return nil
	}
	ds := g.distractorCountries(c, 6, excl(c.Code), nil)
	q := &Question{ID: "shape:" + c.Code, Prompt: tr("shape_of", nil), Media: &Media{Kind: "shape", Code: c.Code}}
	q.Reveal = countryReveal(c)
	return g.choice(q, countryOpt(c), countryOpts(ds))
}

func genHighlighted(g *gen) *Question {
	c := g.country(4)
	if c == nil || c.AreaKm2 < 500 {
		return nil
	}
	ds := g.distractorCountries(c, 6, excl(c.Code), nil)
	// show the surroundings, not just the country
	b := c.BBox
	w, h := b[2]-b[0], b[3]-b[1]
	pad := math.Max(math.Max(w, h)*1.2, 8)
	q := &Question{ID: "highlighted:" + c.Code, Prompt: tr("highlighted", nil),
		Map: &MapSpec{BBox: []float64{b[0] - pad, b[1] - pad*0.6, b[2] + pad, b[3] + pad*0.6}, Highlight: []string{c.Code}, Color: "red"}}
	q.Reveal = countryReveal(c)
	return g.choice(q, countryOpt(c), countryOpts(ds))
}

func genLocateCountry(g *gen) *Question {
	if g.p.Scope.Type == "country" {
		return nil
	}
	c := g.country(3)
	if c == nil || c.AreaKm2 < 2000 {
		return nil
	}
	q := &Question{ID: "locate_country:" + c.Code, Prompt: tr("locate_country", a(c.Name)), Mode: ModeCountry, TargetCode: c.Code}
	q.Map = &MapSpec{BBox: g.bbox}
	q.Reveal = countryReveal(c)
	q.Reveal.Answer = c.Name
	return q
}

// cities in scope, filtered by difficulty: easy levels only use big or
// capital cities.
func (g *gen) cities() []*data.City {
	minPop := []int64{1_500_000, 700_000, 250_000, 100_000, 0, 0}[g.d-1]
	if g.p.Scope.Type == "country" || len(g.scopeAll) <= 6 {
		minPop /= 20
	}
	var out []*data.City
	for _, c := range g.scopeAll {
		for _, ci := range g.db.CitiesByCC[c.Code] {
			if ci.Pop >= minPop || ci.Capital || (g.d <= 2 && ci.World) {
				if g.d <= 2 && g.p.Scope.Type != "country" && c.Fame > 2 && !ci.Capital {
					continue
				}
				out = append(out, ci)
			}
		}
	}
	return out
}

func cityLabel(g *gen, ci *data.City) T {
	if c := g.db.ByCode[ci.Country]; c != nil {
		return c.Name
	}
	return plain(ci.Country)
}

func cityID(ci *data.City) string { return ci.Country + "/" + ci.Name["en"] }

func cityMarker(ci *data.City) Marker {
	k := "city"
	if ci.Capital {
		k = "capital"
	}
	return Marker{Lat: ci.Lat, Lon: ci.Lon, Label: ci.Name, Kind: k}
}

func cityOpt(ci *data.City) Option { return Option{Text: ci.Name, Code: ci.Country} }

func (g *gen) pickCities(n int, distinctCountries bool, ok func(*data.City) bool) []*data.City {
	pool := g.cities()
	shuffle(g.r, pool)
	var out []*data.City
	used := map[string]bool{}
	for _, ci := range pool {
		if ok != nil && !ok(ci) {
			continue
		}
		key := ci.Name["en"]
		if distinctCountries {
			key = ci.Country
		}
		if used[key] {
			continue
		}
		used[key] = true
		out = append(out, ci)
		if len(out) == n {
			break
		}
	}
	return out
}

func genLocateCity(g *gen) *Question {
	cs := g.pickCities(1, false, func(c *data.City) bool { return !c.Capital || g.p.Scope.Type == "country" })
	if len(cs) == 0 {
		return nil
	}
	ci := cs[0]
	m := cityMarker(ci)
	q := &Question{ID: "locate_city:" + cityID(ci), Prompt: tr("locate_city", a(ci.Name, cityLabel(g, ci))), Mode: ModePin, Target: &m}
	q.Map = &MapSpec{BBox: g.bbox}
	q.Reveal = Reveal{Markers: []Marker{m}, Answer: ci.Name, Highlight: []string{ci.Country},
		BBox: around(ci.Lat, ci.Lon, 3), Fact: tr("fact_city", a(ci.Name, cityLabel(g, ci)), ci.Pop)}
	return q
}

func genCityCountry(g *gen) *Question {
	if g.p.Scope.Type == "country" {
		return nil
	}
	cs := g.pickCities(1, false, func(c *data.City) bool { return !c.Capital })
	if len(cs) == 0 {
		return nil
	}
	ci := cs[0]
	c := g.db.ByCode[ci.Country]
	if c == nil {
		return nil
	}
	ds := g.distractorCountries(c, 6, excl(c.Code), nil)
	m := cityMarker(ci)
	q := &Question{ID: "city_country:" + cityID(ci), Prompt: tr("city_country", a(ci.Name))}
	q.Reveal = Reveal{Markers: []Marker{m}, Highlight: []string{c.Code}, BBox: c.BBox, Fact: tr("fact_city", a(ci.Name, c.Name), ci.Pop)}
	return g.choice(q, countryOpt(c), countryOpts(ds))
}

func genCityBiggest(g *gen) *Question {
	n := nOptions(g.d)
	cs := g.pickCities(n, g.p.Scope.Type != "country", nil)
	if len(cs) < 2 {
		return nil
	}
	sort.Slice(cs, func(i, j int) bool { return cs[i].Pop > cs[j].Pop })
	if float64(cs[1].Pop) > float64(cs[0].Pop)*0.92 {
		return nil // too close to call (and data is approximate)
	}
	var wrong []Option
	var ms []Marker
	for _, c := range cs[1:] {
		wrong = append(wrong, cityOpt(c))
	}
	for _, c := range cs {
		ms = append(ms, cityMarker(c))
	}
	ids := make([]string, len(cs))
	for i, c := range cs {
		ids[i] = cityID(c)
	}
	sort.Strings(ids)
	q := &Question{ID: "city_biggest:" + join(ids), Prompt: tr("city_biggest", nil)}
	q.Reveal = Reveal{Markers: ms, BBox: markersBBox(ms), Fact: tr("fact_city", a(cs[0].Name, cityLabel(g, cs[0])), cs[0].Pop)}
	return g.choice(q, cityOpt(cs[0]), wrong)
}

func genCityDirection(g *gen) *Question {
	n := nOptions(g.d)
	cs := g.pickCities(n, false, nil)
	if len(cs) < 2 {
		return nil
	}
	dir := []string{"north", "south", "east", "west"}[g.r.IntN(4)]
	val := func(c *data.City) float64 {
		switch dir {
		case "north":
			return c.Lat
		case "south":
			return -c.Lat
		case "east":
			return c.Lon
		}
		return -c.Lon
	}
	sort.Slice(cs, func(i, j int) bool { return val(cs[i]) > val(cs[j]) })
	if val(cs[0])-val(cs[1]) < 0.3 {
		return nil
	}
	var wrong []Option
	var ms []Marker
	for _, c := range cs[1:] {
		wrong = append(wrong, cityOpt(c))
	}
	for _, c := range cs {
		ms = append(ms, cityMarker(c))
	}
	q := &Question{ID: "city_" + dir + ":" + cityID(cs[0]) + ":" + cityID(cs[1]), Prompt: tr("city_"+dir, nil)}
	q.Reveal = Reveal{Markers: ms, BBox: markersBBox(ms)}
	return g.choice(q, cityOpt(cs[0]), wrong)
}

func genCityClosest(g *gen) *Question {
	n := nOptions(g.d)
	cs := g.pickCities(n+1, false, nil)
	if len(cs) < 3 {
		return nil
	}
	ref, rest := cs[0], cs[1:]
	dist := func(c *data.City) float64 { return Haversine(ref.Lat, ref.Lon, c.Lat, c.Lon) }
	sort.Slice(rest, func(i, j int) bool { return dist(rest[i]) < dist(rest[j]) })
	if dist(rest[1]) < dist(rest[0])*1.15 {
		return nil
	}
	var wrong []Option
	ms := []Marker{cityMarker(ref)}
	for _, c := range rest[1:] {
		wrong = append(wrong, cityOpt(c))
	}
	for _, c := range rest {
		ms = append(ms, cityMarker(c))
	}
	q := &Question{ID: "city_closest:" + cityID(ref) + ":" + cityID(rest[0]), Prompt: tr("city_closest", a(ref.Name))}
	q.Reveal = Reveal{Markers: ms, BBox: markersBBox(ms), Fact: tr("fact_closest", a(rest[0].Name, ref.Name), int(dist(rest[0])))}
	return g.choice(q, cityOpt(rest[0]), wrong)
}

func genCityPopEst(g *gen) *Question {
	cs := g.pickCities(1, false, func(c *data.City) bool { return c.Pop >= 20000 })
	if len(cs) == 0 {
		return nil
	}
	ci := cs[0]
	q := &Question{ID: "city_pop_est:" + cityID(ci), Prompt: tr("city_pop_est", a(ci.Name, cityLabel(g, ci))), Mode: ModeNumber,
		Number: &NumAnswer{Value: float64(ci.Pop), Unit: "people", Min: 10000, Max: 40_000_000, Log: true}}
	q.Reveal = Reveal{Markers: []Marker{cityMarker(ci)}, BBox: around(ci.Lat, ci.Lon, 3), Fact: tr("fact_city", a(ci.Name, cityLabel(g, ci)), ci.Pop)}
	return q
}

func bordersFact(g *gen, c *data.Country) T {
	if len(c.Borders) == 0 {
		return tr("fact_noborders", a(c.Name))
	}
	var names []T
	for _, b := range c.Borders {
		if n := g.db.ByCode[b]; n != nil {
			names = append(names, n.Name)
		}
	}
	return tr("fact_borders", a(c.Name, joinT(names)))
}

func genNeighbour(g *gen) *Question {
	var cands []*data.Country
	for _, c := range g.countries(3) {
		if len(c.Borders) > 0 {
			cands = append(cands, c)
		}
	}
	if len(cands) == 0 {
		return nil
	}
	c := cands[g.r.IntN(len(cands))]
	nb := g.db.ByCode[c.Borders[g.r.IntN(len(c.Borders))]]
	if nb == nil {
		return nil
	}
	ex := excl(append([]string{c.Code}, c.Borders...)...)
	ds := g.distractorCountries(c, 6, ex, nil)
	q := &Question{ID: "neighbour:" + c.Code + ":" + nb.Code, Prompt: tr("neighbour", a(c.Name))}
	q.Reveal = Reveal{BBox: c.BBox, Highlight: append([]string{c.Code}, c.Borders...), Fact: bordersFact(g, c)}
	return g.choice(q, countryOpt(nb), countryOpts(ds))
}

func genNotNeighbour(g *gen) *Question {
	n := nOptions(g.d)
	var cands []*data.Country
	for _, c := range g.countries(3) {
		if len(c.Borders) >= n-1 {
			cands = append(cands, c)
		}
	}
	if len(cands) == 0 {
		return nil
	}
	c := cands[g.r.IntN(len(cands))]
	nbs := append([]string(nil), c.Borders...)
	shuffle(g.r, nbs)
	var wrong []Option
	for _, b := range nbs[:n-1] {
		if x := g.db.ByCode[b]; x != nil {
			wrong = append(wrong, countryOpt(x))
		}
	}
	ds := g.distractorCountries(c, 1, excl(append([]string{c.Code}, c.Borders...)...), nil)
	if len(ds) == 0 {
		return nil
	}
	q := &Question{ID: "not_neighbour:" + c.Code + ":" + ds[0].Code, Prompt: tr("not_neighbour", a(c.Name))}
	q.Reveal = Reveal{BBox: c.BBox, Highlight: append([]string{c.Code}, c.Borders...), Fact: bordersFact(g, c)}
	return g.choice(q, countryOpt(ds[0]), wrong)
}

func genLandlocked(g *gen) *Question {
	var ll []*data.Country
	for _, c := range g.world {
		if c.Landlocked && (g.inScope[c.Code] || g.p.Scope.Type == "country") && c.Independent {
			ll = append(ll, c)
		}
	}
	if len(ll) == 0 {
		return nil
	}
	c := ll[g.r.IntN(len(ll))]
	ds := g.distractorCountries(c, 6, excl(c.Code), func(x *data.Country) bool { return !x.Landlocked })
	q := &Question{ID: "landlocked:" + c.Code, Prompt: tr("landlocked", nil)}
	q.Reveal = countryReveal(c)
	q.Reveal.Fact = tr("fact_landlocked", a(c.Name))
	return g.choice(q, countryOpt(c), countryOpts(ds))
}

func genContinentOf(g *gen) *Question {
	if g.d >= 4 || g.p.Scope.Type == "country" {
		return nil
	}
	c := g.country(3)
	if c == nil {
		return nil
	}
	var wrong []Option
	conts := Continents()
	shuffle(g.r, conts)
	for _, k := range conts {
		if k != c.Continent {
			wrong = append(wrong, Option{Text: ContinentName(k)})
		}
	}
	q := &Question{ID: "continent_of:" + c.Code, Prompt: tr("continent_of", a(c.Name))}
	q.Reveal = countryReveal(c)
	return g.choice(q, Option{Text: ContinentName(c.Continent)}, wrong)
}

func genHemisphere(g *gen) *Question {
	if g.d >= 3 {
		return nil
	}
	c := g.country(3)
	if c == nil || len(c.BBox) != 4 || (c.BBox[1] < 0 && c.BBox[3] > 0) {
		return nil
	}
	n, s := Option{Text: templates["north"]}, Option{Text: templates["south"]}
	q := &Question{ID: "hemisphere:" + c.Code, Prompt: tr("hemisphere", a(c.Name))}
	q.Reveal = countryReveal(c)
	if c.Lat >= 0 {
		return g.choice(q, n, []Option{s})
	}
	return g.choice(q, s, []Option{n})
}

func (g *gen) compareCountries(id string, val func(*data.Country) float64, prompt string, fact func(*data.Country) T, minVal float64) *Question {
	n := nOptions(g.d)
	pool := g.countries(n)
	if len(pool) < n {
		pool = g.world
	}
	shuffle(g.r, pool)
	var cs []*data.Country
	for _, c := range pool {
		if val(c) >= minVal && c.Independent {
			cs = append(cs, c)
		}
		if len(cs) == n {
			break
		}
	}
	if len(cs) < 2 {
		return nil
	}
	sort.Slice(cs, func(i, j int) bool { return val(cs[i]) > val(cs[j]) })
	if val(cs[1]) > val(cs[0])*0.9 {
		return nil
	}
	codes := make([]string, len(cs))
	var facts []T
	for i, c := range cs {
		codes[i] = c.Code
		facts = append(facts, fact(c))
	}
	sorted := append([]string(nil), codes...)
	sort.Strings(sorted)
	q := &Question{ID: id + ":" + join(sorted), Prompt: tr(prompt, nil)}
	q.Reveal = Reveal{Highlight: codes, BBox: unionBBox(cs), Fact: joinLines(facts)}
	return g.choice(q, countryOpt(cs[0]), countryOpts(cs[1:]))
}

func joinLines(ts []T) T {
	out := T{}
	for _, lang := range Languages {
		s := ""
		for i, t := range ts {
			if i > 0 {
				s += " · "
			}
			s += t.Get(lang)
		}
		out[lang] = s
	}
	return out
}

func genPopBiggest(g *gen) *Question {
	return g.compareCountries("pop_biggest", func(c *data.Country) float64 { return float64(c.Pop) }, "pop_biggest",
		func(c *data.Country) T { return tr("fact_pop", a(c.Name), c.Pop) }, 50000)
}

func genAreaBiggest(g *gen) *Question {
	return g.compareCountries("area_biggest", func(c *data.Country) float64 { return float64(c.AreaKm2) }, "area_biggest",
		func(c *data.Country) T { return tr("fact_area", a(c.Name), c.AreaKm2) }, 100)
}

func genPopEst(g *gen) *Question {
	c := g.country(2)
	if c == nil || c.Pop < 10000 {
		return nil
	}
	q := &Question{ID: "pop_est:" + c.Code, Prompt: tr("pop_est", a(c.Name)), Mode: ModeNumber,
		Number: &NumAnswer{Value: float64(c.Pop), Unit: "people", Min: 10000, Max: 2_000_000_000, Log: true}}
	q.Reveal = countryReveal(c)
	return q
}

// higher / lower: two options, the bigger one is right.
func (g *gen) pair(id, prompt string, a1, b1 Option, va, vb float64, fa, fb T, reveal Reveal) *Question {
	if va == vb || math.Max(va, vb) < math.Min(va, vb)*1.05 {
		return nil
	}
	ids := []string{a1.Text["en"], b1.Text["en"]}
	sort.Strings(ids)
	q := &Question{ID: id + ":" + join(ids), Prompt: tr(prompt, nil), Mode: ModeChoice}
	reveal.Fact = joinLines([]T{fa, fb})
	q.Reveal = reveal
	q.Options = []Option{a1, b1}
	q.Correct = 0
	if vb > va {
		q.Correct = 1
	}
	q.Reveal.Answer = q.Options[q.Correct].Text
	return q
}

func genHLPop(g *gen) *Question {
	pool := g.countries(2)
	if len(pool) < 2 {
		pool = g.world
	}
	x, y := pool[g.r.IntN(len(pool))], pool[g.r.IntN(len(pool))]
	if x == y {
		return nil
	}
	return g.pair("hl_pop", "hl_pop", countryOpt(x), countryOpt(y), float64(x.Pop), float64(y.Pop),
		tr("fact_pop", a(x.Name), x.Pop), tr("fact_pop", a(y.Name), y.Pop),
		Reveal{Highlight: []string{x.Code, y.Code}, BBox: unionBBox([]*data.Country{x, y})})
}

func genHLArea(g *gen) *Question {
	pool := g.countries(2)
	if len(pool) < 2 {
		pool = g.world
	}
	x, y := pool[g.r.IntN(len(pool))], pool[g.r.IntN(len(pool))]
	if x == y {
		return nil
	}
	return g.pair("hl_area", "hl_area", countryOpt(x), countryOpt(y), float64(x.AreaKm2), float64(y.AreaKm2),
		tr("fact_area", a(x.Name), x.AreaKm2), tr("fact_area", a(y.Name), y.AreaKm2),
		Reveal{Highlight: []string{x.Code, y.Code}, BBox: unionBBox([]*data.Country{x, y})})
}

func genHLCity(g *gen) *Question {
	cs := g.pickCities(2, false, nil)
	if len(cs) < 2 {
		return nil
	}
	x, y := cs[0], cs[1]
	ms := []Marker{cityMarker(x), cityMarker(y)}
	return g.pair("hl_city", "hl_city", cityOpt(x), cityOpt(y), float64(x.Pop), float64(y.Pop),
		tr("fact_city", a(x.Name, cityLabel(g, x)), x.Pop), tr("fact_city", a(y.Name, cityLabel(g, y)), y.Pop),
		Reveal{Markers: ms, BBox: markersBBox(ms)})
}

func markersBBox(ms []Marker) []float64 {
	if len(ms) == 0 {
		return nil
	}
	b := []float64{180, 90, -180, -90}
	for _, m := range ms {
		b[0] = math.Min(b[0], m.Lon)
		b[1] = math.Min(b[1], m.Lat)
		b[2] = math.Max(b[2], m.Lon)
		b[3] = math.Max(b[3], m.Lat)
	}
	pad := math.Max(math.Max(b[2]-b[0], b[3]-b[1])*0.15, 1.5)
	return []float64{b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad}
}

func join(ss []string) string {
	out := ""
	for i, s := range ss {
		if i > 0 {
			out += ","
		}
		out += s
	}
	return out
}

var _ = slices.Contains[[]string]
