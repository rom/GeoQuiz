// Package data holds GeoQuiz's embedded datasets: generated country and
// city tables (Natural Earth + mledoze/countries, see tools/dataprep.py) and
// the hand-curated, bilingual content in curated/.
package data

import (
	"embed"
	"encoding/json"
	"fmt"
	"io/fs"
	"path"
	"sort"
	"strings"
)

//go:embed countries.json cities.json curated/*.json
var files embed.FS

// L10n is a text in several languages, keyed by language code ("en", "sv").
type L10n map[string]string

// Get returns the text in lang, falling back to English.
func (l L10n) Get(lang string) string {
	if s, ok := l[lang]; ok && s != "" {
		return s
	}
	return l["en"]
}

// Country is one country or territory.
type Country struct {
	Code        string    `json:"code"`
	A3          string    `json:"a3"`
	Name        L10n      `json:"name"`
	Official    L10n      `json:"official"`
	Capital     L10n      `json:"capital"`
	CapLat      *float64  `json:"capLat,omitempty"`
	CapLon      *float64  `json:"capLon,omitempty"`
	Continent   string    `json:"continent"`
	Subregion   string    `json:"subregion"`
	Regions     []string  `json:"regions"`
	Pop         int64     `json:"pop"`
	AreaKm2     int64     `json:"areaKm2"`
	Borders     []string  `json:"borders"`
	Landlocked  bool      `json:"landlocked"`
	Independent bool      `json:"independent"`
	Lat         float64   `json:"lat"`
	Lon         float64   `json:"lon"`
	BBox        []float64 `json:"bbox"`
	Fame        int       `json:"fame"`
}

// City is a populated place.
type City struct {
	Name    L10n    `json:"name"`
	Country string  `json:"country"`
	Lat     float64 `json:"lat"`
	Lon     float64 `json:"lon"`
	Pop     int64   `json:"pop"`
	Capital bool    `json:"capital"`
	World   bool    `json:"world"`
	Rank    int     `json:"rank"`
}

// Feature is a curated physical feature (mountain, river, lake, ...).
type Feature struct {
	ID           string   `json:"id"`
	Kind         string   `json:"-"`
	Name         L10n     `json:"name"`
	HeightM      float64  `json:"heightM"`
	LengthKm     float64  `json:"lengthKm"`
	AreaKm2      float64  `json:"areaKm2"`
	MaxDepthM    float64  `json:"maxDepthM"`
	Countries    []string `json:"countries"`
	Continent    string   `json:"continent"`
	Range        L10n     `json:"range"`
	Mouth        L10n     `json:"mouth"`
	Lat          float64  `json:"lat"`
	Lon          float64  `json:"lon"`
	Fame         int      `json:"fame"`
	Volcano      bool     `json:"volcano"`
	Salt         bool     `json:"salt"`
	LastEruption *int     `json:"lastEruption"`
	SeaKind      string   `json:"-"`
	RawKind      string   `json:"kind"`
}

// Physical groups the curated physical features.
type Physical struct {
	Mountains  []*Feature `json:"mountains"`
	Rivers     []*Feature `json:"rivers"`
	Lakes      []*Feature `json:"lakes"`
	Deserts    []*Feature `json:"deserts"`
	Islands    []*Feature `json:"islands"`
	Volcanoes  []*Feature `json:"volcanoes"`
	Waterfalls []*Feature `json:"waterfalls"`
	Seas       []*Feature `json:"seas"`
}

// Landmark is a famous building, monument or site.
type Landmark struct {
	ID      string   `json:"id"`
	Name    L10n     `json:"name"`
	City    L10n     `json:"city"`
	Country string   `json:"country"`
	Lat     float64  `json:"lat"`
	Lon     float64  `json:"lon"`
	Wiki    string   `json:"wiki"`
	Fame    int      `json:"fame"`
	Built   *int     `json:"built"`
	HeightM *float64 `json:"heightM"`
	Fact    L10n     `json:"fact"`
	Image   string   `json:"-"`
}

// Animal is an animal tied to places.
type Animal struct {
	ID               string   `json:"id"`
	Name             L10n     `json:"name"`
	Wiki             string   `json:"wiki"`
	Native           []string `json:"native"`
	Continents       []string `json:"continents"`
	Fame             int      `json:"fame"`
	Fact             L10n     `json:"fact"`
	NationalAnimalOf []string `json:"nationalAnimalOf"`
	Image            string   `json:"-"`
}

// Food is a dish or drink tied to a country.
type Food struct {
	ID      string `json:"id"`
	Name    L10n   `json:"name"`
	Wiki    string `json:"wiki"`
	Country string `json:"country"`
	Fame    int    `json:"fame"`
	Fact    L10n   `json:"fact"`
	Image   string `json:"-"`
}

// Picture is a photo subject for "what is this?" style questions:
// minerals, drinks, baking, pets, vehicles, houses, artefacts and so on.
type Picture struct {
	ID      string   `json:"id"`
	Cat     string   `json:"cat"`
	Name    L10n     `json:"name"`
	Wiki    string   `json:"wiki"`
	Country string   `json:"country,omitempty"`
	Ask     []string `json:"ask"`
	Fame    int      `json:"fame"`
	Strict  bool     `json:"strict"`
	Fact    L10n     `json:"fact"`
	Image   string   `json:"-"`
}

// Asks reports whether the picture may be used for the given question kind.
func (p *Picture) Asks(kind string) bool {
	if len(p.Ask) == 0 {
		return kind == "name"
	}
	for _, k := range p.Ask {
		if k == kind {
			return true
		}
	}
	return false
}

// Item is one entry of the curated "items" sets (curated/items_*.json):
// airports, airlines, car makers, metros, trains, boats, composers, painters,
// paintings, writers, festivals, dances, national symbols, tourism and so on.
// Every set is tied to countries, so the same few question shapes work for
// all of them ("Which country is X from?", "Which of these is from Y?").
type Item struct {
	ID      string   `json:"id"`
	Set     string   `json:"set"`
	Name    L10n     `json:"name"`
	Country string   `json:"country"`
	City    L10n     `json:"city,omitempty"`
	Code    string   `json:"code,omitempty"`
	Year    *int     `json:"year,omitempty"`
	Value   *float64 `json:"value,omitempty"`
	Fame    int      `json:"fame"`
	Fact    L10n     `json:"fact"`
	Wiki    string   `json:"wiki,omitempty"`
	Photo   bool     `json:"photo,omitempty"`
	Image   string   `json:"-"`
}

// ClimateCity holds a city's monthly mean temperatures (°C, January first).
type ClimateCity struct {
	Name    L10n      `json:"name"`
	Country string    `json:"country"`
	Lat     float64   `json:"lat"`
	Lon     float64   `json:"lon"`
	Capital bool      `json:"capital"`
	Pop     int64     `json:"pop"`
	Months  []float64 `json:"months"`
	Station string    `json:"station"`
	Wiki    string    `json:"wiki"`
}

// Year is the yearly mean temperature.
func (c *ClimateCity) Year() float64 {
	s := 0.0
	for _, m := range c.Months {
		s += m
	}
	return s / float64(len(c.Months))
}

// ClimateLake is a lake with its typical surface water temperature in the
// warmest month.
type ClimateLake struct {
	ID        string   `json:"id"`
	Name      L10n     `json:"name"`
	Countries []string `json:"countries"`
	Lat       float64  `json:"lat"`
	Lon       float64  `json:"lon"`
	SummerC   float64  `json:"summerC"`
	Fame      int      `json:"fame"`
	Fact      L10n     `json:"fact"`
}

// Toplist is one ranking in curated/toplists.json: a value per country
// (exports, animals, skyscrapers …) for "which N countries have the most"
// questions.
type Toplist struct {
	ID         string             `json:"id"`
	Cat        string             `json:"cat"`
	Prompt     L10n               `json:"prompt"` // {k}: how many to pick
	Unit       string             `json:"unit"`   // usd, n, or "" (values not shown)
	Gap        float64            `json:"gap"`    // the last one picked must beat the next by this ratio
	Year       int                `json:"year,omitempty"`
	Source     string             `json:"source"`
	Values     map[string]float64 `json:"values"`
	Extra      []string           `json:"extra,omitempty"`  // plausible wrong answers with no figure
	Names      map[string]L10n    `json:"names,omitempty"`  // option text instead of the country name
	Ranked     *bool              `json:"ranked,omitempty"` // false: every listed country is an answer
	HideValues bool               `json:"hideValues,omitempty"`
	Fact       L10n               `json:"fact,omitempty"`
}

// Climate is curated/climate.json (see tools/fetch-climate.py).
type Climate struct {
	Countries map[string]float64 `json:"countries"` // yearly mean °C
	Cities    []*ClimateCity     `json:"cities"`
	Lakes     []*ClimateLake     `json:"lakes"`
}

// Currency of a country.
type Currency struct {
	Code string `json:"code"`
	Name L10n   `json:"name"`
}

// CountryFacts are curated extra facts about a country.
type CountryFacts struct {
	DrivesLeft     bool     `json:"drivesLeft"`
	Currency       Currency `json:"currency"`
	Languages      []L10n   `json:"languages"`
	CallingCode    string   `json:"callingCode"`
	TLD            string   `json:"tld"`
	NationalDay    string   `json:"nationalDay"`
	HighestPointID string   `json:"highestPointId"`
	HighestPoint   L10n     `json:"highestPoint"`
	HighestPointM  float64  `json:"highestPointM"`
	RailKm         *float64 `json:"railKm"`
	Timezones      int      `json:"timezones"`
	Motto          L10n     `json:"motto"`
	FunFact        L10n     `json:"funFact"`
}

// Num is the numeric answer of a trivia question.
type Num struct {
	Value float64 `json:"value"`
	Unit  string  `json:"unit"`
}

// Trivia is a hand-written question.
type Trivia struct {
	ID         string              `json:"id"`
	Cat        string              `json:"cat"`
	Strict     bool                `json:"strict"`
	Countries  []string            `json:"countries"`
	Continents []string            `json:"continents"`
	Regions    []string            `json:"regions"`
	Difficulty int                 `json:"difficulty"`
	Q          L10n                `json:"q"`
	A          map[string][]string `json:"a"`
	Fact       L10n                `json:"fact"`
	Lat        *float64            `json:"lat"`
	Lon        *float64            `json:"lon"`
	Num        *Num                `json:"num"`
}

// DB is the whole dataset.
type DB struct {
	Countries  []*Country
	ByCode     map[string]*Country
	Cities     []*City
	CitiesByCC map[string][]*City
	Physical   Physical
	Features   []*Feature // all physical features, Kind set
	Landmarks  []*Landmark
	Animals    []*Animal
	Foods      []*Food
	Pictures   []*Picture
	Items      []*Item
	Climate    Climate
	Toplists   []*Toplist
	Facts      map[string]*CountryFacts
	Trivia     []*Trivia
	Images     map[string]string // "landmarks/eiffel_tower" -> served path
}

func readJSON(name string, v any) error {
	b, err := files.ReadFile(name)
	if err != nil {
		return err
	}
	if err := json.Unmarshal(b, v); err != nil {
		return fmt.Errorf("%s: %w", name, err)
	}
	return nil
}

// Load parses the embedded datasets. images is the set of available picture
// paths (relative to the web root, like "img/landmarks/x.webp"), used to drop
// picture questions without a picture.
func Load(images map[string]bool) (*DB, error) {
	db := &DB{ByCode: map[string]*Country{}, CitiesByCC: map[string][]*City{}, Facts: map[string]*CountryFacts{}, Images: map[string]string{}}
	if err := readJSON("countries.json", &db.Countries); err != nil {
		return nil, err
	}
	for _, c := range db.Countries {
		db.ByCode[c.Code] = c
	}
	if err := readJSON("cities.json", &db.Cities); err != nil {
		return nil, err
	}
	for _, c := range db.Cities {
		db.CitiesByCC[c.Country] = append(db.CitiesByCC[c.Country], c)
	}
	opt := func(name string, v any) error {
		if _, err := fs.Stat(files, name); err != nil {
			return nil // optional content file
		}
		return readJSON(name, v)
	}
	if err := opt("curated/physical.json", &db.Physical); err != nil {
		return nil, err
	}
	kinds := []struct {
		k string
		l []*Feature
	}{
		{"mountain", db.Physical.Mountains}, {"river", db.Physical.Rivers}, {"lake", db.Physical.Lakes},
		{"desert", db.Physical.Deserts}, {"island", db.Physical.Islands}, {"volcano", db.Physical.Volcanoes},
		{"waterfall", db.Physical.Waterfalls}, {"sea", db.Physical.Seas},
	}
	for _, k := range kinds {
		for _, f := range k.l {
			f.Kind = k.k
			if f.Fame == 0 {
				f.Fame = 2
			}
			db.Features = append(db.Features, f)
		}
	}
	if err := opt("curated/landmarks.json", &db.Landmarks); err != nil {
		return nil, err
	}
	if err := opt("curated/animals.json", &db.Animals); err != nil {
		return nil, err
	}
	if err := opt("curated/foods.json", &db.Foods); err != nil {
		return nil, err
	}
	if err := opt("curated/pictures.json", &db.Pictures); err != nil {
		return nil, err
	}
	if err := opt("curated/climate.json", &db.Climate); err != nil {
		return nil, err
	}
	if err := opt("curated/toplists.json", &db.Toplists); err != nil {
		return nil, err
	}
	itemFiles, _ := fs.Glob(files, "curated/items_*.json")
	sort.Strings(itemFiles)
	for _, n := range itemFiles {
		var items []*Item
		if err := readJSON(n, &items); err != nil {
			return nil, err
		}
		db.Items = append(db.Items, items...)
	}
	if err := opt("curated/countryfacts.json", &db.Facts); err != nil {
		return nil, err
	}
	img := func(dir, id string) string {
		for _, ext := range []string{".webp", ".jpg", ".png", ".svg"} {
			p := "img/" + dir + "/" + id + ext
			if images[p] {
				return "/" + p
			}
		}
		return ""
	}
	for _, l := range db.Landmarks {
		l.Image = img("landmarks", l.ID)
	}
	for _, a := range db.Animals {
		a.Image = img("animals", a.ID)
	}
	for _, f := range db.Foods {
		f.Image = img("food", f.ID)
	}
	for _, it := range db.Items {
		if it.Photo {
			it.Image = img("items", it.ID)
		}
		if it.Fame == 0 {
			it.Fame = 2
		}
	}
	for _, p := range db.Pictures {
		p.Image = img("pictures", p.ID)
		if p.Fame == 0 {
			p.Fame = 2
		}
	}
	names, _ := fs.Glob(files, "curated/trivia_*.json")
	sort.Strings(names)
	seen := map[string]bool{}
	for _, n := range names {
		var qs []*Trivia
		if err := readJSON(n, &qs); err != nil {
			return nil, err
		}
		for _, q := range qs {
			if seen[q.ID] || len(q.A["en"]) < 2 {
				continue
			}
			seen[q.ID] = true
			if q.Difficulty < 1 {
				q.Difficulty = 1
			}
			if q.Difficulty > 6 {
				q.Difficulty = 6
			}
			db.Trivia = append(db.Trivia, q)
		}
	}
	return db, nil
}

// Stats summarises the dataset sizes.
func (db *DB) Stats() map[string]int {
	return map[string]int{
		"countries": len(db.Countries), "cities": len(db.Cities), "features": len(db.Features),
		"landmarks": len(db.Landmarks), "animals": len(db.Animals), "foods": len(db.Foods),
		"pictures":      len(db.Pictures),
		"items":         len(db.Items),
		"climateCities": len(db.Climate.Cities),
		"countryFacts":  len(db.Facts), "trivia": len(db.Trivia),
	}
}

// ImageName returns the base name (without extension) of a served image path.
func ImageName(p string) string {
	b := path.Base(p)
	return strings.TrimSuffix(b, path.Ext(b))
}

// langsOrNil returns the languages, tolerating a nil receiver.
func (f *CountryFacts) LangsOrNil() []L10n {
	if f == nil {
		return nil
	}
	return f.Languages
}
