package quiz

import (
	"fmt"
	"slices"
	"sort"
	"strings"

	"github.com/rom/geoquiz/internal/data"
)

func init() {
	register(
		// landmarks are about places, so they count as strict geography
		Generator{Kind: "landmark_city", Cat: "landmarks", Strict: true, Mode: ModeChoice, Weight: 2, Fn: genLandmarkCity},
		Generator{Kind: "landmark_country", Cat: "landmarks", Strict: true, Mode: ModeChoice, Weight: 1.5, Fn: genLandmarkCountry},
		Generator{Kind: "landmark_locate", Cat: "landmarks", Strict: true, Mode: ModePin, Weight: 1.2, Fn: genLandmarkLocate},
		Generator{Kind: "landmark_name", Cat: "landmarks", Strict: true, Mode: ModeChoice, Weight: 0.8, Fn: genLandmarkName},
		// general knowledge about places
		Generator{Kind: "currency_of", Cat: "currency", Strict: false, Mode: ModeChoice, Weight: 1.2, Fn: genCurrency},
		Generator{Kind: "language_of", Cat: "language", Strict: false, Mode: ModeChoice, Weight: 1.2, Fn: genLanguage},
		Generator{Kind: "drives_left", Cat: "oddities", Strict: false, Mode: ModeChoice, Weight: 0.8, Fn: genDrivesLeft},
		Generator{Kind: "calling_code", Cat: "oddities", Strict: false, Mode: ModeChoice, Weight: 0.5, MinD: 3, Fn: genCallingCode},
		Generator{Kind: "tld", Cat: "oddities", Strict: false, Mode: ModeChoice, Weight: 0.6, MinD: 2, Fn: genTLD},
		Generator{Kind: "food_country", Cat: "food", Strict: false, Mode: ModeChoice, Weight: 1.5, Fn: genFood},
		Generator{Kind: "animal_where", Cat: "animals", Strict: false, Mode: ModeChoice, Weight: 1.2, Fn: genAnimalWhere},
		Generator{Kind: "animal_not", Cat: "animals", Strict: false, Mode: ModeChoice, Weight: 1.2, Fn: genAnimalNot},
		Generator{Kind: "national_animal", Cat: "animals", Strict: false, Mode: ModeChoice, Weight: 0.6, Fn: genNationalAnimal},
		Generator{Kind: "funfact", Cat: "oddities", Strict: false, Mode: ModeChoice, Weight: 1.2, Fn: genFunFact},
		Generator{Kind: "rail_longest", Cat: "infrastructure", Strict: false, Mode: ModeChoice, Weight: 0.5, MinD: 2, Fn: genRail},
		Generator{Kind: "timezones", Cat: "oddities", Strict: false, Mode: ModeChoice, Weight: 0.4, MinD: 3, Fn: genTimezones},
		Generator{Kind: "national_day", Cat: "culture", Strict: false, Mode: ModeChoice, Weight: 0.4, MinD: 4, Fn: genNationalDay},
	)
}

func (g *gen) landmarks() []*data.Landmark {
	mf := maxFame(g.d, g.r)
	var out []*data.Landmark
	for _, l := range g.db.Landmarks {
		if !g.inScope[l.Country] {
			continue
		}
		if l.Fame > mf && g.p.Scope.Type == "world" {
			continue
		}
		out = append(out, l)
	}
	return out
}

func landmarkMedia(l *data.Landmark) *Media {
	if l.Image == "" {
		return nil
	}
	return &Media{Kind: "image", Src: l.Image, Credit: "landmarks/" + l.ID}
}

func landmarkReveal(g *gen, l *data.Landmark) Reveal {
	cn := plain(l.Country)
	if c := g.db.ByCode[l.Country]; c != nil {
		cn = c.Name
	}
	return Reveal{Markers: []Marker{{Lat: l.Lat, Lon: l.Lon, Label: l.Name, Kind: "landmark"}}, BBox: around(l.Lat, l.Lon, 2.5),
		Highlight: []string{l.Country}, Fact: tr("fact_landmark", a(l.Name, concat(l.City, T{"en": "(" + cn["en"] + ")", "sv": "(" + cn.Get("sv") + ")"}), l.Fact))}
}

func genLandmarkCity(g *gen) *Question {
	ls := g.landmarks()
	if len(ls) == 0 {
		return nil
	}
	l := ls[g.r.IntN(len(ls))]
	m := landmarkMedia(l)
	if m == nil {
		return nil
	}
	// wrong options: cities of other landmarks, preferably in the same region
	var wrong []Option
	// "Stockholm (Ekerö)" and "Stockholm" must not both be options
	base := func(c string) string { return strings.TrimSpace(strings.SplitN(c, "(", 2)[0]) }
	seen := map[string]bool{base(l.City["en"]): true}
	ref := g.db.ByCode[l.Country]
	all := append([]*data.Landmark(nil), g.db.Landmarks...)
	shuffle(g.r, all)
	sort.SliceStable(all, func(i, j int) bool {
		si, sj := sameRegion(g, ref, all[i].Country), sameRegion(g, ref, all[j].Country)
		return si && !sj && g.d >= 3
	})
	for _, o := range all {
		if !seen[base(o.City["en"])] {
			seen[base(o.City["en"])] = true
			wrong = append(wrong, Option{Text: o.City, Code: o.Country})
		}
	}
	q := &Question{ID: "landmark_city:" + l.ID, Prompt: tr("landmark_city", nil), Media: m}
	q.Reveal = landmarkReveal(g, l)
	return g.choice(q, Option{Text: l.City, Code: l.Country}, wrong)
}

func sameRegion(g *gen, ref *data.Country, code string) bool {
	c := g.db.ByCode[code]
	return ref != nil && c != nil && c.Continent == ref.Continent
}

func genLandmarkCountry(g *gen) *Question {
	if g.p.Scope.Type == "country" {
		return nil
	}
	ls := g.landmarks()
	if len(ls) == 0 {
		return nil
	}
	l := ls[g.r.IntN(len(ls))]
	m := landmarkMedia(l)
	c := g.db.ByCode[l.Country]
	if m == nil || c == nil {
		return nil
	}
	ds := g.distractorCountries(c, 6, excl(c.Code), nil)
	q := &Question{ID: "landmark_country:" + l.ID, Prompt: tr("landmark_country", nil), Media: m}
	q.Reveal = landmarkReveal(g, l)
	return g.choice(q, countryOpt(c), countryOpts(ds))
}

func genLandmarkLocate(g *gen) *Question {
	ls := g.landmarks()
	if len(ls) == 0 {
		return nil
	}
	l := ls[g.r.IntN(len(ls))]
	t := Marker{Lat: l.Lat, Lon: l.Lon, Label: l.Name, Kind: "landmark"}
	q := &Question{ID: "landmark_locate:" + l.ID, Prompt: tr("landmark_locate", a(l.Name)), Mode: ModePin, Target: &t, Media: landmarkMedia(l)}
	q.Map = &MapSpec{BBox: g.bbox}
	q.Reveal = landmarkReveal(g, l)
	q.Reveal.Answer = l.City
	return q
}

func genLandmarkName(g *gen) *Question {
	ls := g.landmarks()
	if len(ls) == 0 {
		return nil
	}
	l := ls[g.r.IntN(len(ls))]
	var wrong []Option
	all := append([]*data.Landmark(nil), g.db.Landmarks...)
	shuffle(g.r, all)
	for _, o := range all {
		if o.City["en"] != l.City["en"] && o.Country != l.Country {
			wrong = append(wrong, Option{Text: o.Name, Image: o.Image})
		}
	}
	q := &Question{ID: "landmark_name:" + l.ID, Prompt: tr("landmark_name", a(l.City))}
	q.Reveal = landmarkReveal(g, l)
	return g.choice(q, Option{Text: l.Name, Image: l.Image}, wrong)
}

// facts returns in-scope countries that have curated facts satisfying ok.
func (g *gen) factCountries(ok func(*data.CountryFacts) bool) []*data.Country {
	var out []*data.Country
	for _, c := range g.countries(2) {
		if f, has := g.db.Facts[c.Code]; has && ok(f) {
			out = append(out, c)
		}
	}
	return out
}

func genCurrency(g *gen) *Question {
	cs := g.factCountries(func(f *data.CountryFacts) bool { return f.Currency.Name != nil })
	if len(cs) == 0 {
		return nil
	}
	c := cs[g.r.IntN(len(cs))]
	cur := g.db.Facts[c.Code].Currency
	seen := map[string]bool{cur.Code: true}
	var wrong []Option
	for _, d := range g.distractorCountries(c, 20, excl(c.Code), nil) {
		f, ok := g.db.Facts[d.Code]
		if !ok || f.Currency.Name == nil || seen[f.Currency.Code] {
			continue
		}
		seen[f.Currency.Code] = true
		wrong = append(wrong, Option{Text: f.Currency.Name})
	}
	q := &Question{ID: "currency_of:" + c.Code, Prompt: tr("currency_of", a(c.Name))}
	q.Reveal = countryReveal(c)
	q.Reveal.Fact = withFunFact(g, c, concat(cur.Name, plain("("+cur.Code+")")))
	return g.choice(q, Option{Text: cur.Name}, wrong)
}

func genLanguage(g *gen) *Question {
	cs := g.factCountries(func(f *data.CountryFacts) bool { return len(f.Languages) > 0 })
	if len(cs) == 0 {
		return nil
	}
	c := cs[g.r.IntN(len(cs))]
	langs := g.db.Facts[c.Code].Languages
	right := langs[g.r.IntN(len(langs))]
	own := map[string]bool{}
	for _, l := range langs {
		own[l["en"]] = true
	}
	var wrong []Option
	seen := map[string]bool{}
	for _, d := range g.distractorCountries(c, 30, excl(c.Code), nil) {
		for _, l := range g.db.Facts[d.Code].LangsOrNil() {
			if !own[l["en"]] && !seen[l["en"]] {
				seen[l["en"]] = true
				wrong = append(wrong, Option{Text: l})
			}
		}
	}
	shuffle(g.r, wrong)
	q := &Question{ID: "language_of:" + c.Code + ":" + right["en"], Prompt: tr("language_of", a(c.Name))}
	q.Reveal = countryReveal(c)
	q.Reveal.Fact = withFunFact(g, c, joinT(langs))
	return g.choice(q, Option{Text: right}, wrong)
}

func genDrivesLeft(g *gen) *Question {
	left := g.r.Float64() < 0.7
	var rights, wrongs []*data.Country
	for _, c := range g.world {
		f, ok := g.db.Facts[c.Code]
		if !ok || (g.d <= 2 && c.Fame > 1) {
			continue
		}
		if f.DrivesLeft == left {
			if g.inScope[c.Code] || g.p.Scope.Type != "country" {
				rights = append(rights, c)
			}
		} else {
			wrongs = append(wrongs, c)
		}
	}
	if len(rights) == 0 || len(wrongs) < 2 {
		return nil
	}
	c := rights[g.r.IntN(len(rights))]
	shuffle(g.r, wrongs)
	key := "drives_left"
	if !left {
		key = "drives_right"
	}
	q := &Question{ID: key + ":" + c.Code, Prompt: tr(key, nil)}
	q.Reveal = countryReveal(c)
	return g.choice(q, countryOpt(c), countryOpts(wrongs))
}

func genCallingCode(g *gen) *Question {
	cs := g.factCountries(func(f *data.CountryFacts) bool { return f.CallingCode != "" })
	if len(cs) == 0 {
		return nil
	}
	c := cs[g.r.IntN(len(cs))]
	code := g.db.Facts[c.Code].CallingCode
	ds := g.distractorCountries(c, 6, excl(c.Code), func(x *data.Country) bool {
		f, ok := g.db.Facts[x.Code]
		return !ok || f.CallingCode != code
	})
	q := &Question{ID: "calling_code:" + c.Code, Prompt: tr("calling_code", a(code))}
	q.Reveal = countryReveal(c)
	return g.choice(q, countryOpt(c), countryOpts(ds))
}

func genTLD(g *gen) *Question {
	cs := g.factCountries(func(f *data.CountryFacts) bool { return f.TLD != "" })
	if len(cs) == 0 {
		return nil
	}
	c := cs[g.r.IntN(len(cs))]
	ds := g.distractorCountries(c, 6, excl(c.Code), nil)
	q := &Question{ID: "tld:" + c.Code, Prompt: tr("tld", a(g.db.Facts[c.Code].TLD))}
	q.Reveal = countryReveal(c)
	return g.choice(q, countryOpt(c), countryOpts(ds))
}

func genFood(g *gen) *Question {
	var fs []*data.Food
	mf := maxFame(g.d, g.r)
	for _, f := range g.db.Foods {
		if g.inScope[f.Country] && (f.Fame <= mf || g.p.Scope.Type != "world") {
			fs = append(fs, f)
		}
	}
	if len(fs) == 0 {
		return nil
	}
	f := fs[g.r.IntN(len(fs))]
	c := g.db.ByCode[f.Country]
	if c == nil {
		return nil
	}
	ds := g.distractorCountries(c, 6, excl(c.Code), nil)
	q := &Question{ID: "food_country:" + f.ID}
	if f.Image != "" && g.r.Float64() < 0.5 {
		q.Prompt = tr("food_pic", nil)
		q.Media = &Media{Kind: "image", Src: f.Image, Credit: "food/" + f.ID}
		q.Reveal.Fact = concat(T{"en": f.Name["en"] + ":", "sv": f.Name.Get("sv") + ":"}, f.Fact)
	} else {
		q.Prompt = tr("food_country", a(f.Name))
		q.Reveal.Fact = f.Fact
	}
	q.Reveal.Highlight = []string{c.Code}
	q.Reveal.BBox = c.BBox
	return g.choice(q, countryOpt(c), countryOpts(ds))
}

func (g *gen) animals() []*data.Animal {
	mf := maxFame(g.d, g.r)
	var out []*data.Animal
	for _, an := range g.db.Animals {
		if an.Fame <= mf || g.p.Scope.Type != "world" {
			out = append(out, an)
		}
	}
	return out
}

func genAnimalWhere(g *gen) *Question {
	var cands []*data.Animal
	for _, an := range g.animals() {
		if an.Image == "" {
			continue
		}
		for _, c := range an.Native {
			if g.inScope[c] {
				cands = append(cands, an)
				break
			}
		}
	}
	if len(cands) == 0 {
		return nil
	}
	an := cands[g.r.IntN(len(cands))]
	var right *data.Country
	for _, c := range an.Native {
		if g.inScope[c] && g.db.ByCode[c] != nil {
			right = g.db.ByCode[c]
			break
		}
	}
	if right == nil {
		return nil
	}
	ds := g.distractorCountries(right, 6, excl(an.Native...), nil)
	// a distractor on the same continent might still have the animal: only
	// accept countries not in its native list (already excluded) and, to be
	// safe, not on its continents when the list is short.
	var wrong []*data.Country
	for _, d := range ds {
		if len(an.Native) < 4 || !slices.Contains(an.Continents, d.Continent) {
			wrong = append(wrong, d)
		}
	}
	if len(wrong) < 2 {
		wrong = g.distractorCountries(right, 6, excl(an.Native...), func(x *data.Country) bool { return !slices.Contains(an.Continents, x.Continent) })
	}
	q := &Question{ID: "animal_where:" + an.ID, Prompt: tr("animal_where", nil), Media: &Media{Kind: "image", Src: an.Image, Credit: "animals/" + an.ID}}
	if an.Image == "" {
		q.Prompt = tr("animal_where_named", []any{an.Name})
		q.Media = nil
	}
	q.Reveal = Reveal{Highlight: an.Native, BBox: right.BBox, Fact: concat(T{"en": an.Name["en"] + "!", "sv": an.Name.Get("sv") + "!"}, an.Fact)}
	return g.choice(q, countryOpt(right), countryOpts(wrong))
}

func genAnimalNot(g *gen) *Question {
	c := g.country(1)
	if c == nil {
		return nil
	}
	var lives, not []*data.Animal
	for _, an := range g.animals() {
		if slices.Contains(an.Native, c.Code) {
			lives = append(lives, an)
		} else if !slices.Contains(an.Continents, c.Continent) {
			not = append(not, an)
		}
	}
	n := nOptions(g.d)
	if len(lives) < n-1 || len(not) == 0 {
		return nil
	}
	shuffle(g.r, lives)
	odd := not[g.r.IntN(len(not))]
	var wrong []Option
	for _, an := range lives[:n-1] {
		wrong = append(wrong, Option{Text: an.Name, Image: an.Image})
	}
	q := &Question{ID: "animal_not:" + c.Code + ":" + odd.ID, Prompt: tr("animal_not", a(c.Name))}
	q.Reveal = countryReveal(c)
	q.Reveal.Fact = concat(T{"en": odd.Name["en"] + ":", "sv": odd.Name.Get("sv") + ":"}, odd.Fact)
	return g.choice(q, Option{Text: odd.Name, Image: odd.Image}, wrong)
}

func genNationalAnimal(g *gen) *Question {
	var cands [][2]any
	for _, an := range g.db.Animals {
		for _, cc := range an.NationalAnimalOf {
			if c := g.db.ByCode[cc]; c != nil && g.inScope[cc] {
				cands = append(cands, [2]any{an, c})
			}
		}
	}
	if len(cands) == 0 {
		return nil
	}
	p := cands[g.r.IntN(len(cands))]
	an, c := p[0].(*data.Animal), p[1].(*data.Country)
	ds := g.distractorCountries(c, 6, excl(an.NationalAnimalOf...), nil)
	q := &Question{ID: "national_animal:" + an.ID + ":" + c.Code, Prompt: tr("national_animal", a(lower(an.Name)))}
	if an.Image != "" {
		q.Media = &Media{Kind: "image", Src: an.Image, Credit: "animals/" + an.ID}
	}
	q.Reveal = countryReveal(c)
	q.Reveal.Fact = an.Fact
	return g.choice(q, countryOpt(c), countryOpts(ds))
}

func lower(t T) T {
	out := T{}
	for k, v := range t {
		out[k] = strings.ToLower(v)
	}
	return out
}

func genFunFact(g *gen) *Question {
	cs := g.factCountries(func(f *data.CountryFacts) bool { return f.FunFact != nil && f.FunFact["en"] != "" })
	if len(cs) == 0 || g.p.Scope.Type == "country" {
		return nil
	}
	c := cs[g.r.IntN(len(cs))]
	ds := g.distractorCountries(c, 6, excl(c.Code), nil)
	q := &Question{ID: "funfact:" + c.Code, Prompt: tr("funfact", a(g.db.Facts[c.Code].FunFact))}
	q.Reveal = countryReveal(c)
	return g.choice(q, countryOpt(c), countryOpts(ds))
}

func genRail(g *gen) *Question {
	return g.compareFacts("rail_longest", func(f *data.CountryFacts) float64 {
		if f.RailKm == nil {
			return 0
		}
		return *f.RailKm
	}, func(c *data.Country, v float64) T { return tr("fact_rail", a(c.Name), int(v)) })
}

func genTimezones(g *gen) *Question {
	return g.compareFacts("timezones", func(f *data.CountryFacts) float64 { return float64(f.Timezones) },
		func(c *data.Country, v float64) T { return tr("fact_timezones", a(c.Name), int(v)) })
}

func (g *gen) compareFacts(key string, val func(*data.CountryFacts) float64, fact func(*data.Country, float64) T) *Question {
	n := nOptions(g.d)
	pool := g.factCountries(func(f *data.CountryFacts) bool { return val(f) > 0 })
	if len(pool) < n {
		pool = nil
		for _, c := range g.world {
			if f, ok := g.db.Facts[c.Code]; ok && val(f) > 0 {
				pool = append(pool, c)
			}
		}
	}
	shuffle(g.r, pool)
	if len(pool) < 2 {
		return nil
	}
	cs := pool[:min(n, len(pool))]
	v := func(c *data.Country) float64 { return val(g.db.Facts[c.Code]) }
	sort.Slice(cs, func(i, j int) bool { return v(cs[i]) > v(cs[j]) })
	if v(cs[1]) >= v(cs[0]) {
		return nil
	}
	var facts []T
	codes := []string{}
	for _, c := range cs {
		facts = append(facts, fact(c, v(c)))
		codes = append(codes, c.Code)
	}
	sorted := append([]string(nil), codes...)
	sort.Strings(sorted)
	q := &Question{ID: key + ":" + join(sorted), Prompt: tr(key, nil)}
	q.Reveal = Reveal{Highlight: codes, Fact: joinLines(facts), BBox: unionBBox(cs)}
	return g.choice(q, countryOpt(cs[0]), countryOpts(cs[1:]))
}

var monthNames = map[string][]string{
	"en": {"January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"},
	"sv": {"januari", "februari", "mars", "april", "maj", "juni", "juli", "augusti", "september", "oktober", "november", "december"},
}

func dateText(mmdd string) T {
	var m, d int
	if _, err := fmt.Sscanf(mmdd, "%d-%d", &m, &d); err != nil || m < 1 || m > 12 {
		return nil
	}
	return T{"en": fmt.Sprintf("%s %d", monthNames["en"][m-1], d), "sv": fmt.Sprintf("%d %s", d, monthNames["sv"][m-1])}
}

func genNationalDay(g *gen) *Question {
	cs := g.factCountries(func(f *data.CountryFacts) bool { return dateText(f.NationalDay) != nil })
	if len(cs) == 0 {
		return nil
	}
	c := cs[g.r.IntN(len(cs))]
	day := g.db.Facts[c.Code].NationalDay
	ds := g.distractorCountries(c, 6, excl(c.Code), func(x *data.Country) bool {
		f, ok := g.db.Facts[x.Code]
		return !ok || f.NationalDay != day
	})
	q := &Question{ID: "national_day:" + c.Code, Prompt: tr("national_day", a(dateText(day)))}
	q.Reveal = countryReveal(c)
	return g.choice(q, countryOpt(c), countryOpts(ds))
}

// fromTrivia turns a curated question into a Question.
func (g *gen) fromTrivia(t *data.Trivia) *Question {
	en := t.A["en"]
	if len(en) < 2 {
		return nil
	}
	q := &Question{ID: "trivia:" + t.ID, Kind: "trivia", Cat: t.Cat, Strict: t.Strict, Difficulty: t.Difficulty, Prompt: t.Q}
	numberOnly := len(g.p.Modes) > 0 && !slices.Contains(g.p.Modes, ModeChoice)
	if t.Num != nil && (numberOnly || (slices.Contains(g.p.Modes, ModeNumber) && g.r.Float64() < 0.5)) {
		q.Mode = ModeNumber
		v := t.Num.Value
		n := &NumAnswer{Value: v, Unit: t.Num.Unit}
		switch t.Num.Unit {
		case "year":
			n.Min, n.Max = v-300, v+300
			if v < 1700 {
				n.Min, n.Max = v-2000, v+1000
			}
			if n.Max > 2030 {
				n.Max = 2030
			}
		default:
			if v > 0 {
				n.Min, n.Max, n.Log = v/50, v*50, true
			} else {
				n.Min, n.Max = v*3-10, -v*2+10
			}
		}
		q.Number = n
	} else {
		correct := Option{Text: T{}}
		var wrong []Option
		for i := range en {
			o := Option{Text: T{}}
			for _, lang := range Languages {
				opts := t.A[lang]
				if len(opts) != len(en) {
					opts = en
				}
				o.Text[lang] = opts[i]
			}
			if i == 0 {
				correct = o
			} else {
				wrong = append(wrong, o)
			}
		}
		// keep all four options of curated questions except on the easiest level
		d := g.d
		if d > 1 {
			g.d = 6 // nOptions(6) = 5 ≥ 4: keep every option
		}
		q = g.choice(q, correct, wrong)
		g.d = d
		if q == nil {
			return nil
		}
	}
	q.Reveal.Fact = t.Fact
	if t.Lat != nil && t.Lon != nil {
		q.Reveal.Markers = []Marker{{Lat: *t.Lat, Lon: *t.Lon, Kind: "answer"}}
		q.Reveal.BBox = around(*t.Lat, *t.Lon, 6)
	} else if len(t.Countries) == 1 {
		if c := g.db.ByCode[t.Countries[0]]; c != nil {
			q.Reveal.BBox = c.BBox
			q.Reveal.Highlight = []string{c.Code}
		}
	}
	if q.Mode == ModeNumber {
		q.Reveal.Answer = T{"en": formatNumToken(t.Num), "sv": formatNumToken(t.Num)}
	}
	return q
}

func formatNumToken(n *data.Num) string {
	switch n.Unit {
	case "km", "m", "km2", "c", "kmh":
		return fmt.Sprintf("{%s:%g}", n.Unit, n.Value)
	case "people":
		return fmt.Sprintf("{pop:%g}", n.Value)
	case "year":
		return fmt.Sprintf("%g", n.Value)
	}
	return fmt.Sprintf("{n:%g}", n.Value)
}
