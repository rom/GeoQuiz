package quiz

import (
	"fmt"
	"sort"
	"strings"
	"unicode"

	"github.com/rom/geoquiz/internal/data"
)

// Questions from the curated item sets (curated/items_*.json): transport
// (airports, airlines, car makers, metros, trains, boats), culture
// (composers, painters, paintings, writers, festivals, dances), national
// symbols and tourism. Every set gets the same two question shapes:
//
//	<set>_country  "Which country is the car maker Volvo from?"
//	<set>_pick     "Which of these car makers is from Sweden?"
//
// plus a few set-specific ones (airport codes, oldest metro, festival
// months, most visited countries, where a painting hangs). Items with a
// photo show it.
type itemSet struct {
	set  string
	cat  string
	pick bool // also ask "which of these is from <country>?"
}

var itemSets = []itemSet{
	{"airport", "infrastructure", false},
	{"airline", "infrastructure", true},
	{"carbrand", "infrastructure", true},
	{"metro", "infrastructure", false},
	{"train", "infrastructure", true},
	{"boat", "infrastructure", true},
	{"composer", "culture", true},
	{"painter", "culture", true},
	{"painting", "culture", false},
	{"writer", "culture", true},
	{"festival", "culture", true},
	{"dance", "culture", true},
	{"nationalflower", "national", true},
	{"nationalsport", "national", true},
	{"nationalinstrument", "national", true},
	{"nationaltree", "national", true},
	{"tourism", "tourism", true},
}

func init() {
	for _, s := range itemSets {
		s := s
		register(Generator{Kind: s.set + "_country", Cat: s.cat, Mode: ModeChoice, Weight: 0.45, Fn: func(g *gen) *Question { return genItemCountry(g, s.set) }})
		if s.pick {
			register(Generator{Kind: s.set + "_pick", Cat: s.cat, Mode: ModeChoice, Weight: 0.3, MinD: 2, Fn: func(g *gen) *Question { return genItemPick(g, s.set) }})
		}
	}
	register(
		Generator{Kind: "airport_code", Cat: "infrastructure", Mode: ModeChoice, Weight: 0.5, Fn: genAirportCode},
		Generator{Kind: "metro_oldest", Cat: "infrastructure", Mode: ModeChoice, Weight: 0.4, MinD: 2, Fn: genMetroOldest},
		Generator{Kind: "painting_city", Cat: "culture", Mode: ModeChoice, Weight: 0.4, Fn: genPaintingCity},
		Generator{Kind: "festival_month", Cat: "culture", Mode: ModeChoice, Weight: 0.35, MinD: 2, Fn: genFestivalMonth},
		Generator{Kind: "arrivals_most", Cat: "tourism", Mode: ModeChoice, Weight: 0.6, Fn: genArrivalsMost},
		Generator{Kind: "national_motto", Cat: "national", Mode: ModeChoice, Weight: 0.4, MinD: 3, Fn: genMotto},
	)
}

// items returns the items of a set for the scope. local are the ones from
// countries in scope (a little less famous ones allowed); all are the famous
// enough ones anywhere. Like photos, a game outside the world scope mostly
// asks about local things.
func (g *gen) items(set string) (local, all []*data.Item) {
	mf := maxFame(g.d, g.r)
	for _, it := range g.db.Items {
		if it.Set != set || g.db.ByCode[it.Country] == nil {
			continue
		}
		if g.inScope[it.Country] && it.Fame <= mf+1 {
			local = append(local, it)
		}
		if it.Fame <= mf {
			all = append(all, it)
		}
	}
	shuffle(g.r, local)
	shuffle(g.r, all)
	return local, all
}

// pickItem chooses the item to ask about: a local one when the game has a
// smaller scope (and there is one), otherwise any famous one.
func (g *gen) pickItem(set string, ok func(*data.Item) bool) *data.Item {
	local, all := g.items(set)
	filter := func(l []*data.Item) []*data.Item {
		var out []*data.Item
		for _, it := range l {
			if ok == nil || ok(it) {
				out = append(out, it)
			}
		}
		return out
	}
	local, all = filter(local), filter(all)
	if len(local) > 0 && (g.p.Scope.Type != "world" || g.r.Float64() < 0.5) {
		return local[0]
	}
	if len(all) > 0 {
		return all[0]
	}
	return nil
}

func itemMedia(it *data.Item) *Media {
	if it.Image == "" {
		return nil
	}
	return &Media{Kind: "image", Src: it.Image, Credit: "items/" + it.ID}
}

func itemReveal(g *gen, it *data.Item) Reveal {
	r := Reveal{Fact: it.Fact}
	if c := g.db.ByCode[it.Country]; c != nil {
		r.Highlight = []string{c.Code}
		r.BBox = c.BBox
	}
	return r
}

// genItemCountry: "Which country is the car maker Volvo from?"
func genItemCountry(g *gen, set string) *Question {
	it := g.pickItem(set, nil)
	if it == nil {
		return nil
	}
	c := g.db.ByCode[it.Country]
	key := "item_country_" + set
	media := itemMedia(it)
	if media != nil {
		key = "item_photo_" + set
		if _, ok := templates[key]; !ok {
			key = "item_country_" + set
		}
	}
	q := &Question{ID: set + "_country:" + it.ID, Prompt: tr(key, a(T(it.Name), T(it.City))), Media: media}
	q.Reveal = itemReveal(g, it)
	// countries that also have an item with the same name never show up
	ex := excl(c.Code)
	for _, o := range g.db.Items {
		if o.Set == set && o.Name["en"] == it.Name["en"] {
			ex[o.Country] = true
		}
	}
	ds := g.distractorCountries(c, 6, ex, nil)
	return g.choice(q, countryOpt(c), countryOpts(ds))
}

// genItemPick: "Which of these car makers is from Sweden?"
func genItemPick(g *gen, set string) *Question {
	it := g.pickItem(set, nil)
	if it == nil {
		return nil
	}
	c := g.db.ByCode[it.Country]
	_, all := g.items(set)
	var wrong []Option
	seen := map[string]bool{it.Name["en"]: true}
	for _, o := range all {
		if o.Country == it.Country || seen[o.Name["en"]] {
			continue
		}
		seen[o.Name["en"]] = true
		wrong = append(wrong, Option{Text: T(o.Name)})
	}
	if len(wrong) < 2 {
		return nil
	}
	q := &Question{ID: set + "_pick:" + it.ID, Prompt: tr("item_pick_"+set, a(c.Name))}
	q.Reveal = itemReveal(g, it)
	if m := itemMedia(it); m != nil {
		q.Reveal.Fact = it.Fact
	}
	return g.choice(q, Option{Text: T(it.Name)}, wrong)
}

// genAirportCode: "Which city's airport has the code ARN?"
func genAirportCode(g *gen) *Question {
	it := g.pickItem("airport", func(it *data.Item) bool { return it.Code != "" && len(it.City) > 0 })
	if it == nil {
		return nil
	}
	_, all := g.items("airport")
	var wrong []Option
	seen := map[string]bool{it.City["en"]: true}
	for _, o := range all {
		if len(o.City) == 0 || seen[o.City["en"]] {
			continue
		}
		seen[o.City["en"]] = true
		wrong = append(wrong, Option{Text: T(o.City), Code: o.Country})
	}
	q := &Question{ID: "airport_code:" + it.Code, Prompt: tr("airport_code", a(it.Code))}
	q.Reveal = itemReveal(g, it)
	q.Reveal.Fact = joinLines([]T{tr("fact_airport", a(it.Code, T(it.Name))), T(it.Fact)})
	return g.choice(q, Option{Text: T(it.City), Code: it.Country}, wrong)
}

// genMetroOldest: "Which of these cities opened its metro first?"
func genMetroOldest(g *gen) *Question {
	local, all := g.items("metro")
	hasYear := func(l []*data.Item) []*data.Item {
		var out []*data.Item
		for _, it := range l {
			if it.Year != nil && len(it.City) > 0 {
				out = append(out, it)
			}
		}
		return out
	}
	local, all = hasYear(local), hasYear(all)
	n := nOptions(g.d)
	picks := pickSpread(g, local, append(local, all...), n, 3, false, func(it *data.Item) float64 { return float64(*it.Year) }, func(it *data.Item) string { return it.City["en"] })
	if len(picks) < 2 {
		return nil
	}
	q := &Question{ID: "metro_oldest:" + picks[0].ID, Prompt: tr("metro_oldest", nil)}
	var wrong []Option
	var lines []T
	var codes []string
	for i, it := range picks {
		if i > 0 {
			wrong = append(wrong, Option{Text: T(it.City), Code: it.Country})
		}
		lines = append(lines, T{"en": fmt.Sprintf("%s %d", it.City["en"], *it.Year), "sv": fmt.Sprintf("%s %d", it.City.Get("sv"), *it.Year)})
		codes = append(codes, it.Country)
	}
	q.Reveal = Reveal{Highlight: codes, Fact: joinLines([]T{joinLines(lines), T(picks[0].Fact)})}
	var cs []*data.Country
	for _, c := range codes {
		cs = append(cs, g.db.ByCode[c])
	}
	q.Reveal.BBox = unionBBox(cs)
	return g.choice(q, Option{Text: T(picks[0].City), Code: picks[0].Country}, wrong)
}

// genPaintingCity: "In which city can you see The Scream?"
func genPaintingCity(g *gen) *Question {
	it := g.pickItem("painting", func(it *data.Item) bool { return len(it.City) > 0 })
	if it == nil {
		return nil
	}
	var wrong []Option
	seen := map[string]bool{it.City["en"]: true}
	var cities []*data.Item
	for _, o := range g.db.Items {
		if o.Set == "painting" && len(o.City) > 0 {
			cities = append(cities, o)
		}
	}
	shuffle(g.r, cities)
	for _, o := range cities {
		if !seen[o.City["en"]] {
			seen[o.City["en"]] = true
			wrong = append(wrong, Option{Text: T(o.City), Code: o.Country})
		}
	}
	// a few big art cities make sure there are always enough choices
	for _, ci := range []T{{"en": "Paris", "sv": "Paris"}, {"en": "London", "sv": "London"}, {"en": "New York City", "sv": "New York"}, {"en": "Madrid", "sv": "Madrid"}, {"en": "Amsterdam", "sv": "Amsterdam"}} {
		if !seen[ci["en"]] {
			seen[ci["en"]] = true
			wrong = append(wrong, Option{Text: ci})
		}
	}
	q := &Question{ID: "painting_city:" + it.ID, Prompt: tr("painting_city", a(T(it.Name))), Media: itemMedia(it)}
	q.Reveal = itemReveal(g, it)
	return g.choice(q, Option{Text: T(it.City), Code: it.Country}, wrong)
}

// genFestivalMonth: "When is Midsummer celebrated?"
func genFestivalMonth(g *gen) *Question {
	it := g.pickItem("festival", func(it *data.Item) bool { return it.Value != nil && *it.Value >= 1 && *it.Value <= 12 })
	if it == nil {
		return nil
	}
	m := int(*it.Value) - 1
	var wrong []Option
	for _, off := range []int{6, 3, 9, 1} {
		wrong = append(wrong, Option{Text: monthT[(m+off)%12]})
	}
	q := &Question{ID: "festival_month:" + it.ID, Prompt: tr("festival_month", a(T(it.Name))), Media: itemMedia(it)}
	q.Reveal = itemReveal(g, it)
	return g.choice(q, Option{Text: monthT[m]}, wrong)
}

// genArrivalsMost: "Which of these countries had the most foreign tourists?"
func genArrivalsMost(g *gen) *Question {
	local, all := g.items("arrivals")
	n := nOptions(g.d)
	picks := pickSpread(g, local, append(local, all...), n, 0, true, func(it *data.Item) float64 {
		if it.Value == nil {
			return 0
		}
		return *it.Value
	}, func(it *data.Item) string { return it.Country })
	if len(picks) < 2 || picks[0].Value == nil || picks[1].Value == nil || *picks[0].Value < *picks[1].Value*1.15 {
		return nil
	}
	sort.SliceStable(picks, func(i, j int) bool { return *picks[i].Value > *picks[j].Value })
	q := &Question{ID: "arrivals_most:" + picks[0].Country, Prompt: tr("arrivals_most", nil)}
	var cs []*data.Country
	var lines []T
	for _, it := range picks {
		c := g.db.ByCode[it.Country]
		cs = append(cs, c)
		v := 0.0
		if it.Value != nil {
			v = *it.Value
		}
		lines = append(lines, T{"en": c.Name["en"] + " " + fmt.Sprintf("{pop:%.0f}", v*1e6), "sv": c.Name.Get("sv") + " " + fmt.Sprintf("{pop:%.0f}", v*1e6)})
	}
	q.Reveal = Reveal{Highlight: codesOf(cs), BBox: unionBBox(cs), Fact: joinLines([]T{joinT2(tr("fact_arrivals", nil), joinLines(lines)), T(picks[0].Fact)})}
	return g.choice(q, countryOpt(cs[0]), countryOpts(cs[1:]))
}

// similarMotto reports whether two mottos share most of their longer words
// ("Strength is in Unity", "Unity makes strength").
func similarMotto(x, y T) bool {
	words := func(s string) map[string]bool {
		m := map[string]bool{}
		for _, w := range strings.FieldsFunc(strings.ToLower(s), func(r rune) bool { return !unicode.IsLetter(r) }) {
			if len(w) > 3 {
				m[strings.TrimSuffix(w, "s")] = true
			}
		}
		return m
	}
	a, b := words(x["en"]), words(y["en"])
	common := 0
	for w := range a {
		if b[w] {
			common++
		}
	}
	return common > 0 && common*2 >= min(len(a), len(b))
}

// mentions reports whether text names the country in any language.
func mentions(text, name T) bool {
	for _, l := range Languages {
		for _, tl := range Languages {
			if n := name.Get(l); n != "" && strings.Contains(strings.ToLower(text.Get(tl)), strings.ToLower(n)) {
				return true
			}
		}
	}
	return false
}

func codesOf(cs []*data.Country) []string {
	out := make([]string, len(cs))
	for i, c := range cs {
		out[i] = c.Code
	}
	return out
}

// genMotto: "Whose national motto is 'For Sweden – With the Times'?"
func genMotto(g *gen) *Question {
	var pool []*data.Country
	src := g.scope
	if len(src) == 0 {
		src = g.world
	}
	for _, c := range src {
		// skip mottos that give the answer away ("For Sweden – With the Times")
		if f := g.db.Facts[c.Code]; f != nil && f.Motto["en"] != "" && !mentions(T(f.Motto), c.Name) {
			pool = append(pool, c)
		}
	}
	if len(pool) == 0 {
		return nil
	}
	c := pool[g.r.IntN(len(pool))]
	f := g.db.Facts[c.Code]
	// countries with a similar motto ("Unity makes strength") are never wrong answers
	ds := g.distractorCountries(c, 6, excl(c.Code), func(o *data.Country) bool {
		of := g.db.Facts[o.Code]
		return of == nil || of.Motto["en"] == "" || !similarMotto(T(f.Motto), T(of.Motto))
	})
	q := &Question{ID: "national_motto:" + c.Code, Prompt: tr("national_motto", a(T(f.Motto)))}
	q.Reveal = Reveal{Highlight: []string{c.Code}, BBox: c.BBox, Fact: T(f.FunFact)}
	return g.choice(q, countryOpt(c), countryOpts(ds))
}
