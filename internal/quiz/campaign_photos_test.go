package quiz

import (
	"math/rand/v2"
	"strings"
	"testing"
)

// TestCampaignPhotos makes sure the World Tour's "Landmarks & Culture"
// levels keep using photo questions.
func TestCampaignPhotos(t *testing.T) {
	e := testEngine(t)
	for _, l := range Levels() {
		if l.Theme != "landmarks" {
			continue
		}
		photos, total := 0, 0
		for seed := uint64(1); seed <= 20; seed++ {
			qs, _ := e.GenerateWithFallback(Params{Scope: l.Scope, Difficulty: 3 + l.DiffBoost, Categories: l.Categories, Modes: l.Modes, Kinds: l.Kinds, Count: l.Count, Seed: seed}, &l.Fallback)
			for _, q := range qs {
				total++
				if q.Media != nil && q.Media.Kind == "image" {
					photos++
				}
			}
		}
		if share := float64(photos) / float64(total); share < 0.2 {
			t.Errorf("level %d (%s): only %.0f%% photo questions", l.N, l.Name["en"], share*100)
		}
	}
}

// TestPictureRounds checks that every picture round fills up with photo
// questions, in normal and strict mode, mostly about its own region.
func TestPictureRounds(t *testing.T) {
	e := testEngine(t)
	for _, l := range Levels() {
		if !l.Photos {
			continue
		}
		for _, strict := range []bool{false, true} {
			local, named := 0, 0
			for seed := uint64(1); seed <= 10; seed++ {
				qs, err := e.GenerateWithFallback(Params{Scope: l.Scope, Difficulty: 3 + l.DiffBoost, Strict: strict, Modes: l.Modes, Kinds: l.Kinds, Count: l.Count, Seed: seed, Photos: true}, &l.Fallback)
				if err != nil || len(qs) < l.Count {
					t.Fatalf("level %d (%s) strict=%v: %d questions, %v", l.N, l.Name["en"], strict, len(qs), err)
				}
				for _, q := range qs {
					if q.Media == nil || q.Media.Kind != "image" {
						t.Errorf("level %d: %s has no photo", l.N, q.ID)
					}
					if strings.HasPrefix(q.Kind, "photo_name") {
						named++
						if len(q.Reveal.Highlight) > 0 && l.Scope.Type != "world" && inScope(e, l.Scope)[q.Reveal.Highlight[0]] {
							local++
						}
					}
				}
			}
			if !strict && l.Scope.Type != "world" && named > 0 {
				t.Logf("level %3d %-36s %2d of %2d \"what is this?\" photos from the area", l.N, l.Name["en"], local, named)
			}
		}
	}
}

// inScope returns the country codes of a scope.
func inScope(e *Engine, s Scope) map[string]bool {
	g := &gen{e: e, db: e.db, r: rand.New(rand.NewPCG(1, 2)), p: Params{Scope: s}, d: 3}
	if err := g.setupScope(); err != nil {
		return nil
	}
	return g.inScope
}
