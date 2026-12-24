package quiz

import (
	"strings"
	"testing"

	"github.com/rom/geoquiz/internal/data"
)

func testEngine(t *testing.T) *Engine {
	t.Helper()
	db, err := data.Load(map[string]bool{})
	if err != nil {
		t.Fatal(err)
	}
	// pretend every photo is there, so the picture questions are tested too
	for _, p := range db.Pictures {
		p.Image = "/img/pictures/" + p.ID + ".webp"
	}
	for _, f := range db.Foods {
		f.Image = "/img/food/" + f.ID + ".webp"
	}
	for _, l := range db.Landmarks {
		l.Image = "/img/landmarks/" + l.ID + ".webp"
	}
	for _, an := range db.Animals {
		an.Image = "/img/animals/" + an.ID + ".webp"
	}
	for _, it := range db.Items {
		if it.Photo {
			it.Image = "/img/items/" + it.ID + ".webp"
		}
	}
	return New(db)
}

func checkQuestion(t *testing.T, q *Question) {
	t.Helper()
	for _, lang := range Languages {
		s := q.Prompt.Get(lang)
		if s == "" || strings.Contains(s, "{0}") || strings.Contains(s, "%!") {
			t.Errorf("%s: bad prompt %q", q.ID, s)
		}
		if f := q.Reveal.Fact.Get(lang); strings.Contains(f, "%!") || strings.Contains(f, "{0}") || strings.Contains(f, "{1}") {
			t.Errorf("%s: bad fact %q", q.ID, f)
		}
	}
	switch q.Mode {
	case ModeChoice:
		if len(q.Options) < 2 || q.Correct < 0 || q.Correct >= len(q.Options) {
			t.Errorf("%s: bad options", q.ID)
		}
		seen := map[string]bool{}
		for _, o := range q.Options {
			k := o.Text["en"] + o.Flag
			if seen[k] {
				t.Errorf("%s: duplicate option %q", q.ID, k)
			}
			seen[k] = true
		}
	case ModePin:
		if q.Target == nil || q.Tolerance <= 0 {
			t.Errorf("%s: pin without target", q.ID)
		}
	case ModeCountry:
		if q.TargetCode == "" {
			t.Errorf("%s: no target code", q.ID)
		}
	case ModeNumber:
		if q.Number == nil || q.Number.Max <= q.Number.Min {
			t.Errorf("%s: bad number", q.ID)
		}
	case ModeMulti:
		if q.Pick < 2 || len(q.Answers) != q.Pick || len(q.Options) <= q.Pick || len(q.Options) > 12 {
			t.Errorf("%s: bad multi: pick %d, answers %v, %d options", q.ID, q.Pick, q.Answers, len(q.Options))
		}
		seen := map[string]bool{}
		for _, o := range q.Options {
			if seen[o.Text["en"]] || o.Text["en"] == "" || o.Text["sv"] == "" {
				t.Errorf("%s: duplicate or empty option %q", q.ID, o.Text["en"])
			}
			seen[o.Text["en"]] = true
		}
		if strings.Contains(q.Prompt["en"], "{") || strings.Contains(q.Prompt["sv"], "{") {
			t.Errorf("%s: unfilled prompt %q", q.ID, q.Prompt["en"])
		}
	default:
		t.Errorf("%s: unknown mode %q", q.ID, q.Mode)
	}
}

func TestEveryKind(t *testing.T) {
	e := testEngine(t)
	for _, gn := range Kinds() {
		got := 0
		for d := 1; d <= 6; d++ {
			qs, err := e.Generate(Params{Difficulty: d, Kinds: []string{gn.Kind}, Count: 5, Seed: uint64(d)})
			if err != nil {
				continue
			}
			for _, q := range qs {
				if q.Kind != gn.Kind && q.Kind != "trivia" {
					t.Errorf("kind %s produced %s", gn.Kind, q.Kind)
				}
				checkQuestion(t, q)
				got++
			}
		}
		if got == 0 {
			t.Logf("kind %s produced nothing (missing curated data?)", gn.Kind)
		}
	}
}

func TestScopes(t *testing.T) {
	e := testEngine(t)
	scopes := []Scope{{"world", ""}, {"continent", "Europe"}, {"region", "Nordic"}, {"country", "SE"}, {"country", "US"}, {"region", "EU"}, {"continent", "Oceania"}}
	for _, s := range scopes {
		for _, strict := range []bool{true, false} {
			for d := 1; d <= 6; d++ {
				qs, err := e.GenerateWithFallback(Params{Scope: s, Difficulty: d, Strict: strict, Count: 12, Seed: 42}, &Scope{"world", ""})
				if err != nil {
					t.Fatalf("%v d%d: %v", s, d, err)
				}
				if len(qs) < 12 {
					t.Errorf("%v d%d strict=%v: only %d questions", s, d, strict, len(qs))
				}
				for _, q := range qs {
					checkQuestion(t, q)
					if strict && !q.Strict {
						t.Errorf("non-strict question %s in strict mode", q.ID)
					}
				}
			}
		}
	}
}

func TestLevels(t *testing.T) {
	e := testEngine(t)
	ls := Levels()
	if len(ls) != 100 {
		t.Fatalf("%d levels", len(ls))
	}
	for _, l := range ls {
		n := l.Count
		if n == 0 {
			n = 20
		}
		qs, err := e.GenerateWithFallback(Params{Scope: l.Scope, Difficulty: 3 + l.DiffBoost, Categories: l.Categories, Modes: l.Modes, Kinds: l.Kinds, Count: n, Seed: uint64(l.N), Photos: l.Photos}, &l.Fallback)
		if err != nil || len(qs) < n/2 {
			t.Errorf("level %d (%s): %d questions, %v", l.N, l.Name["en"], len(qs), err)
		}
	}
}

func TestVariety(t *testing.T) {
	e := testEngine(t)
	ids := map[string]bool{}
	for seed := uint64(1); seed <= 200; seed++ {
		qs, _ := e.Generate(Params{Difficulty: int(seed%6) + 1, Count: 20, Seed: seed})
		for _, q := range qs {
			ids[q.ID] = true
		}
	}
	t.Logf("distinct questions in 200 games: %d", len(ids))
	if len(ids) < 2000 {
		t.Errorf("too little variety: %d", len(ids))
	}
}
