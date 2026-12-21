package quiz

import "testing"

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
