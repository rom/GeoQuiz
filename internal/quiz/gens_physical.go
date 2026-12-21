package quiz

import (
	"math"
	"sort"

	"github.com/rom/geoquiz/internal/data"
)

func init() {
	register(
		Generator{Kind: "mountain_highest", Cat: "physical", Strict: true, Mode: ModeChoice, Weight: 1.2, Fn: cmpFeature("mountain", "mountain_highest", heightOf)},
		Generator{Kind: "mountain_where", Cat: "physical", Strict: true, Mode: ModeChoice, Weight: 1.2, Fn: whereFeature("mountain", "mountain_where")},
		Generator{Kind: "mountain_est", Cat: "physical", Strict: true, Mode: ModeNumber, Weight: 0.6, Fn: genMountainEst},
		Generator{Kind: "river_longest", Cat: "physical", Strict: true, Mode: ModeChoice, Weight: 1, Fn: cmpFeature("river", "river_longest", lengthOf)},
		Generator{Kind: "river_where", Cat: "physical", Strict: true, Mode: ModeChoice, Weight: 1, Fn: whereFeature("river", "river_where")},
		Generator{Kind: "lake_largest", Cat: "physical", Strict: true, Mode: ModeChoice, Weight: 0.8, Fn: cmpFeature("lake", "lake_largest", areaOf)},
		Generator{Kind: "lake_deepest", Cat: "physical", Strict: true, Mode: ModeChoice, Weight: 0.6, MinD: 3, Fn: cmpFeature("lake", "lake_deepest", depthOf)},
		Generator{Kind: "lake_where", Cat: "physical", Strict: true, Mode: ModeChoice, Weight: 1, Fn: whereFeature("lake", "lake_where")},
		Generator{Kind: "island_largest", Cat: "physical", Strict: true, Mode: ModeChoice, Weight: 0.7, Fn: cmpFeature("island", "island_largest", areaOf)},
		Generator{Kind: "island_where", Cat: "physical", Strict: true, Mode: ModeChoice, Weight: 0.8, Fn: whereFeature("island", "island_where")},
		Generator{Kind: "desert_where", Cat: "physical", Strict: true, Mode: ModeChoice, Weight: 0.6, Fn: genDesertWhere},
		Generator{Kind: "desert_largest", Cat: "physical", Strict: true, Mode: ModeChoice, Weight: 0.5, Fn: cmpFeature("desert", "desert_largest", areaOf)},
		Generator{Kind: "volcano_where", Cat: "physical", Strict: true, Mode: ModeChoice, Weight: 0.7, Fn: whereFeature("volcano", "volcano_where")},
		Generator{Kind: "waterfall_highest", Cat: "physical", Strict: true, Mode: ModeChoice, Weight: 0.5, Fn: cmpFeature("waterfall", "waterfall_highest", heightOf)},
		Generator{Kind: "waterfall_where", Cat: "physical", Strict: true, Mode: ModeChoice, Weight: 0.6, Fn: whereFeature("waterfall", "waterfall_where")},
		Generator{Kind: "sea_largest", Cat: "physical", Strict: true, Mode: ModeChoice, Weight: 0.5, Fn: cmpFeature("sea", "sea_largest", areaOf)},
		Generator{Kind: "sea_deepest", Cat: "physical", Strict: true, Mode: ModeChoice, Weight: 0.4, MinD: 3, Fn: cmpFeature("sea", "sea_deepest", depthOf)},
		Generator{Kind: "feature_locate", Cat: "physical", Strict: true, Mode: ModePin, Weight: 1.2, Fn: genFeatureLocate},
		Generator{Kind: "highest_point", Cat: "physical", Strict: true, Mode: ModeChoice, Weight: 0.8, Fn: genHighestPoint},
		Generator{Kind: "hl_mountain", Cat: "physical", Strict: true, Mode: ModeChoice, Weight: 1, Fn: hlFeature("mountain", "hl_mountain", heightOf)},
		Generator{Kind: "hl_river", Cat: "physical", Strict: true, Mode: ModeChoice, Weight: 1, Fn: hlFeature("river", "hl_river", lengthOf)},
		Generator{Kind: "hl_lake", Cat: "physical", Strict: true, Mode: ModeChoice, Weight: 1, Fn: hlFeature("lake", "hl_lake", areaOf)},
	)
}

func heightOf(f *data.Feature) float64 { return f.HeightM }
func lengthOf(f *data.Feature) float64 { return f.LengthKm }
func areaOf(f *data.Feature) float64   { return f.AreaKm2 }
func depthOf(f *data.Feature) float64  { return f.MaxDepthM }

// features of a kind in scope (by country or continent), filtered by fame.
func (g *gen) features(kind string, need int) []*data.Feature {
	var in, all []*data.Feature
	mf := maxFame(g.d, g.r)
	for _, f := range g.db.Features {
		if f.Kind != kind {
			continue
		}
		all = append(all, f)
		ok := g.p.Scope.Type == "" || g.p.Scope.Type == "world" || (kind == "sea" && g.p.Scope.Type != "country")
		for _, c := range f.Countries {
			if g.inScope[c] {
				ok = true
			}
		}
		if g.p.Scope.Type == "continent" && f.Continent == g.p.Scope.Value {
			ok = true
		}
		if !ok {
			continue
		}
		if f.Fame > mf && g.p.Scope.Type != "country" {
			continue
		}
		in = append(in, f)
	}
	if len(in) < need && g.p.Scope.Type == "continent" {
		return nil
	}
	return in
}

func featureMarker(f *data.Feature) Marker {
	k := map[string]string{"mountain": "peak", "volcano": "peak", "river": "water", "lake": "water", "sea": "water", "waterfall": "water"}[f.Kind]
	if k == "" {
		k = "place"
	}
	return Marker{Lat: f.Lat, Lon: f.Lon, Label: f.Name, Kind: k}
}

func featureFact(g *gen, f *data.Feature) T {
	switch f.Kind {
	case "mountain":
		where := T{}
		if len(f.Range) > 0 {
			where = f.Range
		} else {
			where = countriesText(g, f.Countries)
		}
		return tr("fact_mountain", a(f.Name, where), int(f.HeightM))
	case "volcano":
		if f.LastEruption != nil {
			return tr("fact_volcano_er", a(f.Name), int(f.HeightM), *f.LastEruption)
		}
		return tr("fact_volcano", a(f.Name), int(f.HeightM))
	case "river":
		return tr("fact_river", a(f.Name, f.Mouth), int(f.LengthKm))
	case "lake":
		return tr("fact_lake", a(f.Name), int(f.AreaKm2), int(f.MaxDepthM))
	case "island":
		return tr("fact_island", a(f.Name), int(f.AreaKm2))
	case "desert":
		return tr("fact_desert", a(f.Name), int(f.AreaKm2))
	case "waterfall":
		return tr("fact_waterfall", a(f.Name), int(f.HeightM))
	case "sea":
		return tr("fact_sea", a(f.Name), int(f.AreaKm2), int(f.MaxDepthM))
	}
	return nil
}

func countriesText(g *gen, codes []string) T {
	var ts []T
	for _, c := range codes {
		if x := g.db.ByCode[c]; x != nil {
			ts = append(ts, x.Name)
		}
	}
	return joinT(ts)
}

func cmpFeature(kind, prompt string, val func(*data.Feature) float64) func(*gen) *Question {
	return func(g *gen) *Question {
		n := nOptions(g.d)
		pool := g.features(kind, n)
		var fs []*data.Feature
		shuffle(g.r, pool)
		for _, f := range pool {
			if val(f) > 0 {
				fs = append(fs, f)
			}
			if len(fs) == n {
				break
			}
		}
		if len(fs) < 2 {
			return nil
		}
		sort.Slice(fs, func(i, j int) bool { return val(fs[i]) > val(fs[j]) })
		if val(fs[1]) > val(fs[0])*0.97 {
			return nil
		}
		var wrong []Option
		var ms []Marker
		var facts []T
		ids := []string{}
		for i, f := range fs {
			if i > 0 {
				wrong = append(wrong, Option{Text: f.Name})
			}
			ms = append(ms, featureMarker(f))
			facts = append(facts, featureFact(g, f))
			ids = append(ids, f.ID)
		}
		sort.Strings(ids)
		q := &Question{ID: prompt + ":" + join(ids), Prompt: tr(prompt, nil)}
		q.Reveal = Reveal{Markers: ms, BBox: markersBBox(ms), Fact: joinLines(facts)}
		return g.choice(q, Option{Text: fs[0].Name}, wrong)
	}
}

func whereFeature(kind, prompt string) func(*gen) *Question {
	return func(g *gen) *Question {
		pool := g.features(kind, 1)
		if len(pool) == 0 {
			return nil
		}
		f := pool[g.r.IntN(len(pool))]
		if len(f.Countries) == 0 {
			return nil
		}
		// the correct option is one of its countries, preferably one in scope
		code := f.Countries[0]
		for _, c := range f.Countries {
			if g.inScope[c] {
				code = c
				break
			}
		}
		c := g.db.ByCode[code]
		if c == nil {
			return nil
		}
		ds := g.distractorCountries(c, 6, excl(f.Countries...), nil)
		q := &Question{ID: prompt + ":" + f.ID, Prompt: tr(prompt, a(f.Name))}
		m := featureMarker(f)
		q.Reveal = Reveal{Markers: []Marker{m}, Highlight: f.Countries, BBox: around(f.Lat, f.Lon, 6), Fact: featureFact(g, f)}
		return g.choice(q, countryOpt(c), countryOpts(ds))
	}
}

func genDesertWhere(g *gen) *Question {
	pool := g.features("desert", 1)
	if len(pool) == 0 {
		return nil
	}
	f := pool[g.r.IntN(len(pool))]
	var wrong []Option
	conts := append(Continents(), "Antarctica")
	shuffle(g.r, conts)
	for _, k := range conts {
		if k != f.Continent {
			wrong = append(wrong, Option{Text: ContinentName(k)})
		}
	}
	q := &Question{ID: "desert_where:" + f.ID, Prompt: tr("desert_where", a(f.Name))}
	q.Reveal = Reveal{Markers: []Marker{featureMarker(f)}, BBox: around(f.Lat, f.Lon, 12), Highlight: f.Countries, Fact: featureFact(g, f)}
	return g.choice(q, Option{Text: ContinentName(f.Continent)}, wrong)
}

func genMountainEst(g *gen) *Question {
	pool := g.features("mountain", 1)
	if len(pool) == 0 {
		return nil
	}
	f := pool[g.r.IntN(len(pool))]
	q := &Question{ID: "mountain_est:" + f.ID, Prompt: tr("mountain_est", a(f.Name)), Mode: ModeNumber,
		Number: &NumAnswer{Value: f.HeightM, Unit: "m", Min: 0, Max: 9000}}
	q.Reveal = Reveal{Markers: []Marker{featureMarker(f)}, BBox: around(f.Lat, f.Lon, 5), Highlight: f.Countries, Fact: featureFact(g, f)}
	return q
}

func genFeatureLocate(g *gen) *Question {
	kinds := []string{"mountain", "lake", "volcano", "island", "waterfall", "desert"}
	kind := kinds[g.r.IntN(len(kinds))]
	pool := g.features(kind, 1)
	if len(pool) == 0 {
		return nil
	}
	f := pool[g.r.IntN(len(pool))]
	m := featureMarker(f)
	q := &Question{ID: "feature_locate:" + f.ID, Prompt: tr("feature_locate", a(f.Name)), Mode: ModePin, Target: &m}
	q.Map = &MapSpec{BBox: g.bbox}
	q.Reveal = Reveal{Markers: []Marker{m}, BBox: around(f.Lat, f.Lon, 5), Highlight: f.Countries, Answer: f.Name, Fact: featureFact(g, f)}
	if kind == "desert" {
		q.Tolerance = math.Max(pinTolerance(g.d), math.Sqrt(f.AreaKm2)/2)
	}
	return q
}

func genHighestPoint(g *gen) *Question {
	var cands []*data.Country
	for _, c := range g.countries(2) {
		if f, ok := g.db.Facts[c.Code]; ok && f.HighestPoint != nil && f.HighestPoint["en"] != "" {
			cands = append(cands, c)
		}
	}
	if len(cands) == 0 {
		return nil
	}
	c := cands[g.r.IntN(len(cands))]
	hp := g.db.Facts[c.Code]
	var wrong []Option
	seen := map[string]bool{hp.HighestPoint["en"]: true}
	ds := g.distractorCountries(c, 12, excl(c.Code), func(x *data.Country) bool {
		f, ok := g.db.Facts[x.Code]
		return ok && f.HighestPoint != nil && f.HighestPoint["en"] != ""
	})
	for _, d := range ds {
		h := g.db.Facts[d.Code].HighestPoint
		if !seen[h["en"]] {
			seen[h["en"]] = true
			wrong = append(wrong, Option{Text: h})
		}
	}
	q := &Question{ID: "highest_point:" + c.Code, Prompt: tr("highest_point", a(c.Name))}
	q.Reveal = countryReveal(c)
	q.Reveal.Fact = tr("fact_highest", a(c.Name, hp.HighestPoint), int(hp.HighestPointM))
	for _, f := range g.db.Features {
		if f.ID == hp.HighestPointID && f.ID != "" {
			q.Reveal.Markers = []Marker{featureMarker(f)}
		}
	}
	return g.choice(q, Option{Text: hp.HighestPoint}, wrong)
}

func hlFeature(kind, prompt string, val func(*data.Feature) float64) func(*gen) *Question {
	return func(g *gen) *Question {
		pool := g.features(kind, 2)
		if len(pool) < 2 {
			pool = g.featuresAll(kind)
		}
		if len(pool) < 2 {
			return nil
		}
		x, y := pool[g.r.IntN(len(pool))], pool[g.r.IntN(len(pool))]
		if x == y || val(x) == 0 || val(y) == 0 {
			return nil
		}
		ms := []Marker{featureMarker(x), featureMarker(y)}
		return g.pair(prompt, prompt, Option{Text: x.Name}, Option{Text: y.Name}, val(x), val(y),
			featureFact(g, x), featureFact(g, y), Reveal{Markers: ms, BBox: markersBBox(ms)})
	}
}

func (g *gen) featuresAll(kind string) []*data.Feature {
	var out []*data.Feature
	for _, f := range g.db.Features {
		if f.Kind == kind {
			out = append(out, f)
		}
	}
	return out
}
