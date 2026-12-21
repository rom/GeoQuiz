package quiz

import (
	"github.com/rom/geoquiz/internal/data"
)

// Photo questions: "what is this?" and "where does this come from?" built
// from curated/pictures.json. Each game category gets its own generator so
// that the category filter in the setup screen keeps working.
var pictureCats = map[string][]string{
	"science":        {"minerals"},
	"food":           {"food", "drinks", "baking"},
	"animals":        {"animals", "pets"},
	"infrastructure": {"vehicles"},
	"culture":        {"houses", "artefacts", "instruments", "clothing"},
	"physical":       {"plants"},
	"sport":          {"sports"},
}

func init() {
	for _, cat := range []string{"science", "food", "animals", "infrastructure", "culture", "physical", "sport"} {
		sub := pictureCats[cat]
		register(
			Generator{Kind: "photo_name_" + cat, Cat: cat, Strict: false, Mode: ModeChoice, Weight: 1.2, Fn: func(g *gen) *Question { return genPictureName(g, sub) }},
			Generator{Kind: "photo_country_" + cat, Cat: cat, Strict: false, Mode: ModeChoice, Weight: 0.8, Fn: func(g *gen) *Question { return genPictureCountry(g, sub) }},
		)
	}
}

// pictures returns the pictures with a photo in the given sub-categories that
// may be asked as kind ("name" or "country"). Outside a world game, "what is
// this?" mostly shows things from the area being played (a Nordic round
// gets kanelbullar and Dala horses), with the odd surprise from elsewhere.
func (g *gen) pictures(sub []string, kind string) []*data.Picture {
	mf := maxFame(g.d, g.r) + 1 // photos are easier than names alone
	var all, local []*data.Picture
	for _, p := range g.db.Pictures {
		if p.Image == "" || !p.Asks(kind) || !contains(sub, p.Cat) {
			continue
		}
		in := p.Country != "" && g.inScope[p.Country]
		if in && p.Fame <= mf+1 { // local things may be a little less famous
			local = append(local, p)
		}
		if kind == "name" && p.Fame <= mf {
			all = append(all, p)
		}
	}
	if kind == "country" {
		return local
	}
	if g.p.Scope.Type != "" && g.p.Scope.Type != "world" && len(local) >= 2 && g.r.Float64() < 0.75 {
		return local
	}
	return all
}

func contains(l []string, s string) bool {
	for _, x := range l {
		if x == s {
			return true
		}
	}
	return false
}

func picturePrompt(cat string) T {
	return tr("photo_name_"+cat, nil)
}

func genPictureName(g *gen, sub []string) *Question {
	ps := g.pictures(sub, "name")
	if len(ps) == 0 {
		return nil
	}
	p := ps[g.r.IntN(len(ps))]
	// distractors come from the same sub-category, so a mineral is never
	// next to a muffin
	var wrong []Option
	seen := map[string]bool{p.Name["en"]: true}
	for _, i := range g.r.Perm(len(g.db.Pictures)) {
		o := g.db.Pictures[i]
		if o.Cat != p.Cat || seen[o.Name["en"]] {
			continue
		}
		seen[o.Name["en"]] = true
		wrong = append(wrong, Option{Text: o.Name})
	}
	q := &Question{ID: "photo_name:" + p.ID, Prompt: picturePrompt(p.Cat)}
	q.Media = &Media{Kind: "image", Src: p.Image, Credit: "pictures/" + p.ID}
	q.Reveal.Fact = p.Fact
	if c := g.db.ByCode[p.Country]; c != nil {
		q.Reveal.Highlight = []string{c.Code}
		q.Reveal.BBox = c.BBox
	}
	return g.choice(q, Option{Text: p.Name}, wrong)
}

func genPictureCountry(g *gen, sub []string) *Question {
	ps := g.pictures(sub, "country")
	if len(ps) == 0 {
		return nil
	}
	p := ps[g.r.IntN(len(ps))]
	c := g.db.ByCode[p.Country]
	if c == nil {
		return nil
	}
	ds := g.distractorCountries(c, 6, excl(c.Code), nil)
	q := &Question{ID: "photo_country:" + p.ID, Prompt: tr("photo_country", a(p.Name))}
	q.Media = &Media{Kind: "image", Src: p.Image, Credit: "pictures/" + p.ID}
	q.Reveal.Fact = p.Fact
	q.Reveal.Highlight = []string{c.Code}
	q.Reveal.BBox = c.BBox
	return g.choice(q, countryOpt(c), countryOpts(ds))
}
