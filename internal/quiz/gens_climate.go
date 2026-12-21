package quiz

import (
	"fmt"
	"math"
	"sort"

	"github.com/rom/geoquiz/internal/data"
)

// Climate questions from curated/climate.json: monthly mean temperatures of
// cities (Wikipedia climate tables, mostly 1991-2020 normals), yearly means
// of countries (World Bank / CRU) and summer water temperatures of lakes.
// Temperatures travel as {c:..} tokens, so the client shows °C or °F.
func init() {
	register(
		Generator{Kind: "climate_warmest_city", Cat: "climate", Strict: true, Mode: ModeChoice, Weight: 1, Fn: func(g *gen) *Question { return genClimateExtreme(g, true) }},
		Generator{Kind: "climate_coldest_city", Cat: "climate", Strict: true, Mode: ModeChoice, Weight: 0.8, Fn: func(g *gen) *Question { return genClimateExtreme(g, false) }},
		Generator{Kind: "climate_city_temp", Cat: "climate", Strict: true, Mode: ModeNumber, Weight: 0.8, MinD: 2, Fn: genClimateCityTemp},
		Generator{Kind: "climate_warmest_month", Cat: "climate", Strict: true, Mode: ModeChoice, Weight: 0.7, Fn: genClimateWarmestMonth},
		Generator{Kind: "climate_range", Cat: "climate", Strict: true, Mode: ModeChoice, Weight: 0.5, MinD: 3, Fn: genClimateRange},
		Generator{Kind: "climate_warmest_country", Cat: "climate", Strict: true, Mode: ModeChoice, Weight: 0.7, Fn: func(g *gen) *Question { return genClimateCountry(g, true) }},
		Generator{Kind: "climate_coldest_country", Cat: "climate", Strict: true, Mode: ModeChoice, Weight: 0.6, Fn: func(g *gen) *Question { return genClimateCountry(g, false) }},
		Generator{Kind: "climate_country_temp", Cat: "climate", Strict: true, Mode: ModeNumber, Weight: 0.5, MinD: 3, Fn: genClimateCountryTemp},
		Generator{Kind: "climate_warmest_lake", Cat: "climate", Strict: true, Mode: ModeChoice, Weight: 0.6, Fn: genClimateLake},
		Generator{Kind: "hl_temp", Cat: "climate", Strict: true, Mode: ModeChoice, Weight: 1, Fn: genHLTemp},
	)
}

var monthT = []T{
	{"en": "January", "sv": "januari"}, {"en": "February", "sv": "februari"}, {"en": "March", "sv": "mars"},
	{"en": "April", "sv": "april"}, {"en": "May", "sv": "maj"}, {"en": "June", "sv": "juni"},
	{"en": "July", "sv": "juli"}, {"en": "August", "sv": "augusti"}, {"en": "September", "sv": "september"},
	{"en": "October", "sv": "oktober"}, {"en": "November", "sv": "november"}, {"en": "December", "sv": "december"},
}

// tempTok is a temperature token for the client: {c:18.3}.
func tempTok(v float64) string { return fmt.Sprintf("{c:%.1f}", v) }

// climateCities returns cities with climate data for the scope: the ones in
// scope first; when there are fewer than n, famous cities from the same
// continent and then the world fill up (always keeping the local ones).
func (g *gen) climateCities(n int) (local, pool []*data.ClimateCity) {
	mf := maxFame(g.d, g.r)
	famous := func(c *data.ClimateCity) bool {
		co := g.db.ByCode[c.Country]
		if co == nil {
			return false
		}
		return c.Pop >= 5_000_000 || (c.Capital && co.Fame <= mf) || (c.Pop >= 2_000_000 && mf >= 3)
	}
	cont := map[string]bool{}
	for _, c := range g.scopeAll {
		cont[c.Continent] = true
	}
	var near, far []*data.ClimateCity
	for _, c := range g.db.Climate.Cities {
		switch {
		case g.inScope[c.Country] && (g.p.Scope.Type != "world" || famous(c)):
			local = append(local, c)
		case !famous(c):
		case g.db.ByCode[c.Country] != nil && cont[g.db.ByCode[c.Country].Continent]:
			near = append(near, c)
		default:
			far = append(far, c)
		}
	}
	shuffle(g.r, local)
	shuffle(g.r, near)
	shuffle(g.r, far)
	pool = append(pool, local...)
	if len(pool) < n+4 {
		pool = append(pool, near...)
	}
	if len(pool) < n+4 {
		pool = append(pool, far...)
	}
	return local, pool
}

// pickSpread picks n items whose best value (highest, or lowest when !high)
// beats the rest by at least gap, with at least one local item when there
// are any. It returns the picks with the winner first.
func pickSpread[E any](g *gen, local, pool []E, n int, gap float64, high bool, val func(E) float64, key func(E) string) []E {
	for try := 0; try < 30; try++ {
		var picks []E
		seen := map[string]bool{}
		add := func(e E) {
			if !seen[key(e)] && len(picks) < n {
				seen[key(e)] = true
				picks = append(picks, e)
			}
		}
		if len(local) > 0 {
			add(local[g.r.IntN(len(local))])
		}
		for _, i := range g.r.Perm(len(pool)) {
			add(pool[i])
		}
		if len(picks) < 2 {
			return nil
		}
		sign := 1.0
		if !high {
			sign = -1
		}
		sort.Slice(picks, func(i, j int) bool { return sign*val(picks[i]) > sign*val(picks[j]) })
		if sign*(val(picks[0])-val(picks[1])) >= gap {
			return picks
		}
	}
	return nil
}

func climateGap(d int) float64 { return []float64{5, 4, 3, 2.5, 2, 1.5}[clampD(d)-1] }

func cityTempMarker(c *data.ClimateCity, v float64) Marker {
	return Marker{Lat: c.Lat, Lon: c.Lon, Label: T{"en": c.Name["en"] + " " + tempTok(v), "sv": c.Name.Get("sv") + " " + tempTok(v)}, Kind: "city"}
}

func climateCityOpt(c *data.ClimateCity) Option { return Option{Text: T(c.Name), Code: c.Country} }

// genClimateExtreme: "Which of these cities is warmest in July?"
func genClimateExtreme(g *gen, warm bool) *Question {
	n := nOptions(g.d)
	local, pool := g.climateCities(n)
	month := []int{0, 6, -1}[g.r.IntN(3)] // January, July or the whole year
	val := func(c *data.ClimateCity) float64 {
		if month < 0 {
			return c.Year()
		}
		return c.Months[month]
	}
	picks := pickSpread(g, local, pool, n, climateGap(g.d), warm, val, func(c *data.ClimateCity) string { return c.Name["en"] })
	if len(picks) < 2 {
		return nil
	}
	key, when := "climate_warmest", T{}
	if !warm {
		key = "climate_coldest"
	}
	if month < 0 {
		key += "_year"
	} else {
		when = monthT[month]
	}
	q := &Question{ID: fmt.Sprintf("%s:%d:%s", key, month, picks[0].Name["en"]), Prompt: tr(key, a(when))}
	var wrong []Option
	var ms []Marker
	var lines []T
	for i, c := range picks {
		if i > 0 {
			wrong = append(wrong, climateCityOpt(c))
		}
		ms = append(ms, cityTempMarker(c, val(c)))
		lines = append(lines, T{"en": c.Name["en"] + " " + tempTok(val(c)), "sv": c.Name.Get("sv") + " " + tempTok(val(c))})
	}
	head := tr("fact_temp_month", a(when))
	if month < 0 {
		head = tr("fact_temp_year", nil)
	}
	q.Reveal = Reveal{Markers: ms, BBox: markersBBox(ms), Fact: joinT2(head, joinLines(lines))}
	return g.choice(q, climateCityOpt(picks[0]), wrong)
}

// joinT2 puts a heading and a text together: "Heading: text".
func joinT2(head, body T) T {
	out := T{}
	for _, l := range Languages {
		out[l] = head.Get(l) + " " + body.Get(l)
	}
	return out
}

// genClimateCityTemp: "What is the average July temperature in Stockholm?"
func genClimateCityTemp(g *gen) *Question {
	local, pool := g.climateCities(1)
	if len(local) > 0 {
		pool = local
	}
	if len(pool) == 0 {
		return nil
	}
	c := pool[g.r.IntN(len(pool))]
	month := []int{0, 6}[g.r.IntN(2)]
	v := c.Months[month]
	lo, hi := -30.0, 40.0
	if v < -20 {
		lo = -50
	}
	q := &Question{ID: fmt.Sprintf("climate_city_temp:%s:%d", c.Name["en"], month), Mode: ModeNumber,
		Prompt: tr("climate_city_temp", a(monthT[month], T(c.Name))),
		Number: &NumAnswer{Value: math.Round(v*10) / 10, Unit: "c", Min: lo, Max: hi}}
	hot, cold := 0, 0
	for i, m := range c.Months {
		if m > c.Months[hot] {
			hot = i
		}
		if m < c.Months[cold] {
			cold = i
		}
	}
	fact := tr("fact_city_months", a(T(c.Name), monthT[hot], tempTok(c.Months[hot]), monthT[cold], tempTok(c.Months[cold])))
	ms := []Marker{cityTempMarker(c, v)}
	q.Reveal = Reveal{Fact: fact, Markers: ms, BBox: around(c.Lat, c.Lon, 6), Answer: T{"en": tempTok(v), "sv": tempTok(v)}}
	return q
}

// genClimateWarmestMonth: "When is it warmest in Sydney?" (the southern
// hemisphere has summer at Christmas).
func genClimateWarmestMonth(g *gen) *Question {
	local, pool := g.climateCities(1)
	cands := local
	if len(cands) == 0 || g.r.Float64() < 0.3 {
		cands = pool
	}
	var c *data.ClimateCity
	hot := 0
	for _, i := range g.r.Perm(len(cands)) {
		x := cands[i]
		lo, hi := 0, 0
		for k, m := range x.Months {
			if m > x.Months[hi] {
				hi = k
			}
			if m < x.Months[lo] {
				lo = k
			}
		}
		// clear seasons only, and a warmest month that wins by a margin over the other options
		if x.Months[hi]-x.Months[lo] >= 6 && x.Months[hi]-x.Months[(hi+3)%12] >= 1.5 && x.Months[hi]-x.Months[(hi+9)%12] >= 1.5 {
			c, hot = x, hi
			break
		}
	}
	if c == nil {
		return nil
	}
	q := &Question{ID: "climate_warmest_month:" + c.Name["en"], Prompt: tr("climate_warmest_month", a(T(c.Name)))}
	var wrong []Option
	for _, off := range []int{6, 3, 9} {
		wrong = append(wrong, Option{Text: monthT[(hot+off)%12]})
	}
	cold := 0
	for k, m := range c.Months {
		if m < c.Months[cold] {
			cold = k
		}
	}
	fact := tr("fact_city_months", a(T(c.Name), monthT[hot], tempTok(c.Months[hot]), monthT[cold], tempTok(c.Months[cold])))
	if c.Lat < 0 {
		fact = joinLines([]T{fact, tr("fact_south_summer", nil)})
	}
	ms := []Marker{cityTempMarker(c, c.Months[hot])}
	q.Reveal = Reveal{Fact: fact, Markers: ms, BBox: around(c.Lat, c.Lon, 8)}
	return g.choice(q, Option{Text: monthT[hot]}, wrong)
}

// genClimateRange: the biggest difference between summer and winter, which
// teaches continental versus coastal climates.
func genClimateRange(g *gen) *Question {
	n := nOptions(g.d)
	local, pool := g.climateCities(n)
	rng := func(c *data.ClimateCity) float64 {
		lo, hi := c.Months[0], c.Months[0]
		for _, m := range c.Months {
			lo, hi = math.Min(lo, m), math.Max(hi, m)
		}
		return hi - lo
	}
	picks := pickSpread(g, local, pool, n, 4, true, rng, func(c *data.ClimateCity) string { return c.Name["en"] })
	if len(picks) < 2 {
		return nil
	}
	q := &Question{ID: "climate_range:" + picks[0].Name["en"], Prompt: tr("climate_range", nil)}
	var wrong []Option
	var ms []Marker
	for i, c := range picks {
		if i > 0 {
			wrong = append(wrong, climateCityOpt(c))
		}
		ms = append(ms, Marker{Lat: c.Lat, Lon: c.Lon, Label: c.Name, Kind: "city"})
	}
	c := picks[0]
	lo, hi := 0, 0
	for k, m := range c.Months {
		if m > c.Months[hi] {
			hi = k
		}
		if m < c.Months[lo] {
			lo = k
		}
	}
	q.Reveal = Reveal{Markers: ms, BBox: markersBBox(ms), Fact: joinLines([]T{
		tr("fact_city_months", a(T(c.Name), monthT[hi], tempTok(c.Months[hi]), monthT[lo], tempTok(c.Months[lo]))),
		tr("fact_continental", nil)})}
	return g.choice(q, climateCityOpt(c), wrong)
}

// climateCountries: countries with a yearly mean, in scope first.
func (g *gen) climateCountries(n int) (local, pool []*data.Country) {
	mf := maxFame(g.d, g.r)
	world := g.p.Scope.Type == "" || g.p.Scope.Type == "world"
	var more []*data.Country
	for _, c := range g.world {
		if _, ok := g.db.Climate.Countries[c.Code]; !ok {
			continue
		}
		switch {
		case !world && g.inScope[c.Code]:
			local = append(local, c)
		case c.Fame <= mf:
			more = append(more, c)
		}
	}
	shuffle(g.r, local)
	shuffle(g.r, more)
	pool = append(pool, local...)
	if len(pool) < n+3 {
		pool = append(pool, more...)
	}
	return local, pool
}

func genClimateCountry(g *gen, warm bool) *Question {
	n := nOptions(g.d)
	local, pool := g.climateCountries(n)
	val := func(c *data.Country) float64 { return g.db.Climate.Countries[c.Code] }
	picks := pickSpread(g, local, pool, n, climateGap(g.d), warm, val, func(c *data.Country) string { return c.Code })
	if len(picks) < 2 {
		return nil
	}
	key := "climate_warmest_country"
	if !warm {
		key = "climate_coldest_country"
	}
	q := &Question{ID: key + ":" + picks[0].Code, Prompt: tr(key, nil)}
	var lines []T
	var codes []string
	for _, c := range picks {
		lines = append(lines, T{"en": c.Name["en"] + " " + tempTok(val(c)), "sv": c.Name.Get("sv") + " " + tempTok(val(c))})
		codes = append(codes, c.Code)
	}
	q.Reveal = Reveal{Highlight: codes, BBox: unionBBox(picks), Fact: joinT2(tr("fact_temp_country", nil), joinLines(lines))}
	return g.choice(q, countryOpt(picks[0]), countryOpts(picks[1:]))
}

func genClimateCountryTemp(g *gen) *Question {
	local, pool := g.climateCountries(1)
	if len(local) > 0 {
		pool = local
	}
	if len(pool) == 0 {
		return nil
	}
	c := pool[g.r.IntN(len(pool))]
	v := g.db.Climate.Countries[c.Code]
	q := &Question{ID: "climate_country_temp:" + c.Code, Mode: ModeNumber, Prompt: tr("climate_country_temp", a(c.Name)),
		Number: &NumAnswer{Value: v, Unit: "c", Min: -25, Max: 35}}
	q.Reveal = Reveal{Highlight: []string{c.Code}, BBox: c.BBox, Answer: T{"en": tempTok(v), "sv": tempTok(v)},
		Fact: tr("fact_country_temp", a(c.Name, tempTok(v)))}
	return q
}

// genClimateLake: "Which lake is warmest for a summer swim?"
func genClimateLake(g *gen) *Question {
	n := nOptions(g.d)
	mf := maxFame(g.d, g.r) + 1
	var local, pool []*data.ClimateLake
	for _, l := range g.db.Climate.Lakes {
		in := false
		for _, c := range l.Countries {
			in = in || g.inScope[c]
		}
		if in {
			local = append(local, l)
		} else if l.Fame <= mf {
			pool = append(pool, l)
		}
	}
	shuffle(g.r, local)
	pool = append(local, pool...)
	picks := pickSpread(g, local, pool, n, 4, true, func(l *data.ClimateLake) float64 { return l.SummerC }, func(l *data.ClimateLake) string { return l.ID })
	if len(picks) < 2 {
		return nil
	}
	q := &Question{ID: "climate_warmest_lake:" + picks[0].ID, Prompt: tr("climate_warmest_lake", nil)}
	var wrong []Option
	var ms []Marker
	var lines []T
	for i, l := range picks {
		if i > 0 {
			wrong = append(wrong, Option{Text: T(l.Name)})
		}
		ms = append(ms, Marker{Lat: l.Lat, Lon: l.Lon, Label: T{"en": l.Name["en"] + " " + tempTok(l.SummerC), "sv": l.Name.Get("sv") + " " + tempTok(l.SummerC)}, Kind: "landmark"})
		lines = append(lines, T{"en": l.Name["en"] + " " + tempTok(l.SummerC), "sv": l.Name.Get("sv") + " " + tempTok(l.SummerC)})
	}
	fact := joinT2(tr("fact_lake_temp", nil), joinLines(lines))
	if len(picks[0].Fact) > 0 {
		fact = joinLines([]T{fact, T(picks[0].Fact)})
	}
	q.Reveal = Reveal{Markers: ms, BBox: markersBBox(ms), Fact: fact}
	return g.choice(q, Option{Text: T(picks[0].Name)}, wrong)
}

// genHLTemp: higher or lower, which city is warmer over the year?
func genHLTemp(g *gen) *Question {
	local, pool := g.climateCities(2)
	picks := pickSpread(g, local, pool, 2, 1.5, true, (*data.ClimateCity).Year, func(c *data.ClimateCity) string { return c.Name["en"] })
	if len(picks) < 2 {
		return nil
	}
	x, y := picks[0], picks[1]
	if g.r.IntN(2) == 0 {
		x, y = y, x
	}
	ms := []Marker{cityTempMarker(x, x.Year()), cityTempMarker(y, y.Year())}
	f := func(c *data.ClimateCity) T {
		return T{"en": c.Name["en"] + " " + tempTok(c.Year()), "sv": c.Name.Get("sv") + " " + tempTok(c.Year())}
	}
	// pickSpread already made sure the two differ by 1.5 °C or more
	q := &Question{ID: "hl_temp:" + x.Name["en"] + ":" + y.Name["en"], Prompt: tr("hl_temp", nil), Mode: ModeChoice,
		Options: []Option{climateCityOpt(x), climateCityOpt(y)}}
	if y.Year() > x.Year() {
		q.Correct = 1
	}
	q.Reveal = Reveal{Markers: ms, BBox: markersBBox(ms), Fact: joinT2(tr("fact_temp_year", nil), joinLines([]T{f(x), f(y)})), Answer: q.Options[q.Correct].Text}
	return q
}
