package quiz

import (
	"strings"
	"testing"
)

// The curated item sets must be consistent: known countries, unique ids,
// unique names within a set (distractors are told apart by name), and
// bilingual texts.
func TestItemData(t *testing.T) {
	e := testEngine(t)
	ids := map[string]bool{}
	names := map[string]bool{}
	sets := map[string]int{}
	known := map[string]bool{"arrivals": true}
	for _, s := range itemSets {
		known[s.set] = true
	}
	for _, it := range e.db.Items {
		sets[it.Set]++
		if !known[it.Set] {
			t.Errorf("%s: unknown set %q", it.ID, it.Set)
		}
		if ids[it.ID] {
			t.Errorf("duplicate id %s", it.ID)
		}
		ids[it.ID] = true
		k := it.Set + "/" + strings.ToLower(it.Name["en"])
		if names[k] {
			t.Errorf("duplicate name %s", k)
		}
		names[k] = true
		if e.db.ByCode[it.Country] == nil {
			t.Errorf("%s: unknown country %q", it.ID, it.Country)
		}
		for _, l := range Languages {
			if it.Name[l] == "" || it.Fact[l] == "" {
				t.Errorf("%s: missing %s text", it.ID, l)
			}
		}
		if it.Set == "airport" && len(it.Code) != 3 {
			t.Errorf("%s: bad airport code %q", it.ID, it.Code)
		}
	}
	t.Logf("item sets: %v", sets)
}

// Temperatures must be plausible, and the climate questions must point at
// the right answer.
func TestClimate(t *testing.T) {
	e := testEngine(t)
	cl := e.db.Climate
	if len(cl.Cities) < 100 || len(cl.Countries) < 150 || len(cl.Lakes) < 20 {
		t.Fatalf("climate data too small: %d cities, %d countries, %d lakes", len(cl.Cities), len(cl.Countries), len(cl.Lakes))
	}
	for _, c := range cl.Cities {
		if len(c.Months) != 12 {
			t.Errorf("%s: %d months", c.Name["en"], len(c.Months))
			continue
		}
		for _, m := range c.Months {
			if m < -45 || m > 42 {
				t.Errorf("%s: implausible %v", c.Name["en"], c.Months)
				break
			}
		}
		if e.db.ByCode[c.Country] == nil {
			t.Errorf("%s: unknown country %s", c.Name["en"], c.Country)
		}
	}
	for code, v := range cl.Countries {
		if e.db.ByCode[code] == nil || v < -25 || v > 32 {
			t.Errorf("country %s: %v", code, v)
		}
	}
	byName := map[string]float64{}
	for _, c := range cl.Cities {
		byName[c.Name["en"]] = c.Year()
	}
	for seed := uint64(1); seed <= 40; seed++ {
		qs, err := e.Generate(Params{Scope: Scope{Type: "world"}, Difficulty: 3, Count: 5, Seed: seed, Kinds: []string{"climate_warmest_city", "hl_temp", "climate_warmest_country", "climate_warmest_lake"}})
		if err != nil {
			t.Fatal(err)
		}
		for _, q := range qs {
			checkQuestion(t, q)
			if q.Kind == "hl_temp" {
				best := q.Options[q.Correct].Text["en"]
				other := q.Options[1-q.Correct].Text["en"]
				if byName[best] < byName[other] {
					t.Errorf("%s: %s (%.1f) is not warmer than %s (%.1f)", q.ID, best, byName[best], other, byName[other])
				}
			}
		}
	}
	// a Swedish game still gets climate questions, with Swedish cities in them
	qs, _ := e.Generate(Params{Scope: Scope{Type: "country", Value: "SE"}, Difficulty: 3, Count: 6, Seed: 7, Categories: []string{"climate"}})
	if len(qs) < 6 {
		t.Errorf("Swedish climate game: %d questions", len(qs))
	}
}
