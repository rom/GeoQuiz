package quiz

import "fmt"

// Variant is a ruleset the player can choose.
type Variant struct {
	ID         string   `json:"id"`
	Icon       string   `json:"icon"`
	Name       T        `json:"name"`
	Desc       T        `json:"desc"`
	Rules      T        `json:"rules"`
	Count      int      `json:"count"`     // questions per game (0 = endless)
	Lives      int      `json:"lives"`     // 0 = no lives
	TimeTotal  int      `json:"timeTotal"` // seconds for the whole game (time attack)
	Kinds      []string `json:"kinds,omitempty"`
	Modes      []string `json:"modes,omitempty"`
	Categories []string `json:"categories,omitempty"`
	Players    []string `json:"players"` // solo, cpu, hotseat, buzzer, online
	Ramp       bool     `json:"ramp"`
	Lifelines  bool     `json:"lifelines"`
	Scoring    string   `json:"scoring"` // standard, distance, estimate, ladder, streak
	Rounds     int      `json:"rounds,omitempty"`
}

var allPlayers = []string{"solo", "cpu", "hotseat", "buzzer", "online"}

// Variants are the game's rulesets.
var Variants = []Variant{
	{ID: "classic", Icon: "🌍", Count: 10, Players: allPlayers, Scoring: "standard",
		Name:  T{"en": "Classic", "sv": "Klassisk"},
		Desc:  T{"en": "Ten mixed questions against the clock.", "sv": "Tio blandade frågor mot klockan."},
		Rules: T{"en": "10 questions. 100 points per right answer plus up to 50 for speed. Answer streaks multiply your points (×1.5 from 3 in a row, ×2 from 5). Three hints per game.", "sv": "10 frågor. 100 poäng per rätt svar plus upp till 50 för snabbhet. Svit av rätta svar multiplicerar poängen (×1,5 från 3 i rad, ×2 från 5). Tre ledtrådar per spel."}},
	{ID: "timeattack", Icon: "⏱️", Count: 0, TimeTotal: 90, Players: []string{"solo", "cpu", "hotseat"}, Scoring: "standard",
		Name:  T{"en": "Time Attack", "sv": "Tidsjakt"},
		Desc:  T{"en": "As many right answers as you can in 90 seconds.", "sv": "Så många rätt du hinner på 90 sekunder."},
		Rules: T{"en": "90 seconds on the clock. Every right answer scores and adds 2 seconds; every wrong answer costs 5 seconds. No time per question — just hurry!", "sv": "90 sekunder på klockan. Varje rätt svar ger poäng och 2 extra sekunder; varje fel kostar 5 sekunder. Ingen tid per fråga — skynda bara!"}},
	{ID: "survival", Icon: "❤️", Count: 0, Lives: 3, Players: []string{"solo", "cpu", "hotseat"}, Scoring: "standard",
		Name:  T{"en": "Survival", "sv": "Överlevnad"},
		Desc:  T{"en": "Three lives. How far can you get?", "sv": "Tre liv. Hur långt kommer du?"},
		Rules: T{"en": "Endless questions that slowly get harder. A wrong answer or a timeout costs a life. On Insane you only have one.", "sv": "Oändligt med frågor som sakta blir svårare. Fel svar eller för sent kostar ett liv. På Galen har du bara ett."}},
	{ID: "millionaire", Icon: "💰", Count: 15, Players: []string{"solo", "hotseat"}, Ramp: true, Lifelines: true, Scoring: "ladder",
		Name:  T{"en": "Globe-onaire", "sv": "Globmiljonären"},
		Desc:  T{"en": "Climb a 15-step money ladder with lifelines.", "sv": "Klättra 15 steg på pengastegen med livlinor."},
		Rules: T{"en": "15 questions of rising difficulty. Lifelines: 50:50, Ask the Audience and Phone Atlas — each once. Steps 5 and 10 are safe havens. A wrong answer drops you to the last safe haven; you may walk away with your winnings before answering.", "sv": "15 frågor med stigande svårighet. Livlinor: 50:50, Fråga publiken och Ring Atlas — en gång var. Steg 5 och 10 är säkra nivåer. Fel svar tar dig ner till senaste säkra nivå; du kan gå hem med vinsten innan du svarar."}},
	{ID: "higherlower", Icon: "↕️", Count: 0, Lives: 1, Kinds: []string{"hl_pop", "hl_area", "hl_city", "hl_mountain", "hl_river", "hl_lake", "hl_temp"}, Players: []string{"solo", "cpu", "hotseat", "online"}, Scoring: "streak",
		Name:  T{"en": "Higher or Lower", "sv": "Högre eller lägre"},
		Desc:  T{"en": "Which is bigger, higher, longer? Build a streak.", "sv": "Vilket är störst, högst, längst? Bygg en svit."},
		Rules: T{"en": "Two places, one question: which has more people, more area, more height or more length? Keep going until your first mistake. Every answer in the streak is worth more than the last.", "sv": "Två platser, en fråga: vilken har flest invånare, störst yta, högst höjd eller längst längd? Fortsätt tills du gör fel. Varje svar i sviten är värt mer än det förra."}},
	{ID: "maphunter", Icon: "📍", Count: 10, Modes: []string{ModePin, ModeCountry}, Players: allPlayers, Scoring: "distance",
		Name:  T{"en": "Map Hunter", "sv": "Kartjägaren"},
		Desc:  T{"en": "Find places on an unlabelled map.", "sv": "Hitta platser på en karta utan namn."},
		Rules: T{"en": "Drop a pin or click a country. A pin within the tolerance circle scores the full 1000 points; further away scores less, down to zero at ten times the tolerance.", "sv": "Sätt en nål eller klicka på ett land. En nål inom toleranscirkeln ger fulla 1000 poäng; längre bort ger mindre, ner till noll på tio gånger toleransen."}},
	{ID: "flagfrenzy", Icon: "🚩", Count: 15, Kinds: []string{"flag_of", "flag_pick"}, Players: allPlayers, Scoring: "standard",
		Name:  T{"en": "Flag Frenzy", "sv": "Flaggfeber"},
		Desc:  T{"en": "15 flags, fast.", "sv": "15 flaggor, snabbt."},
		Rules: T{"en": "Only flags: name the flag, or pick the right flag. Half the usual time per question.", "sv": "Bara flaggor: säg vems flaggan är, eller välj rätt flagga. Halva den vanliga tiden per fråga."}},
	{ID: "capitals", Icon: "🏛️", Count: 12, Kinds: []string{"capital_of", "country_of_capital", "locate_capital"}, Players: allPlayers, Scoring: "standard",
		Name:  T{"en": "Capital Chase", "sv": "Huvudstadsjakten"},
		Desc:  T{"en": "Capitals both ways, and on the map.", "sv": "Huvudstäder åt båda hållen, och på kartan."},
		Rules: T{"en": "12 capital questions: name the capital, name the country, or pin the capital on the map.", "sv": "12 huvudstadsfrågor: säg huvudstaden, säg landet eller sätt en nål på huvudstaden."}},
	{ID: "estimation", Icon: "🎯", Count: 8, Modes: []string{ModeNumber}, Players: allPlayers, Scoring: "estimate",
		Name:  T{"en": "Guesstimate", "sv": "Gissa rätt"},
		Desc:  T{"en": "How many? How high? How long? Get close!", "sv": "Hur många? Hur högt? Hur långt? Kom nära!"},
		Rules: T{"en": "Slide to your estimate. Within 10 % scores 1000 points; the score falls the further off you are. Great for groups: closest guess wins the round.", "sv": "Dra reglaget till din gissning. Inom 10 % ger 1000 poäng; poängen sjunker ju längre bort du är. Perfekt i grupp: närmast vinner rundan."}},
	{ID: "pubquiz", Icon: "🍻", Count: 0, Rounds: 4, Players: []string{"solo", "cpu", "hotseat", "online"}, Scoring: "standard",
		Name:  T{"en": "Pub Quiz", "sv": "Pubquiz"},
		Desc:  T{"en": "Four themed rounds of five, with a joker.", "sv": "Fyra temarundor om fem frågor, med en joker."},
		Rules: T{"en": "Four rounds with a theme each (flags, capitals, nature, mixed bag…). Before the game, every player plays their joker on one round: points in that round count double.", "sv": "Fyra rundor med var sitt tema (flaggor, huvudstäder, natur, blandat…). Före spelet lägger varje spelare sin joker på en runda: poängen i den rundan räknas dubbelt."}},
	{ID: "buzzer", Icon: "🔔", Count: 12, Players: []string{"buzzer", "online"}, Scoring: "standard",
		Name:  T{"en": "Buzzer Battle", "sv": "Knappduellen"},
		Desc:  T{"en": "Party game: buzz first, then answer.", "sv": "Partyspel: tryck först, svara sedan."},
		Rules: T{"en": "Everyone plays on one screen with their own buzzer key (or on their own device online). The first to buzz answers: right +100, wrong −50 and the others may buzz again.", "sv": "Alla spelar vid samma skärm med var sin knapp (eller på egna enheter online). Den som trycker först svarar: rätt +100, fel −50 och de andra får trycka igen."}},
	{ID: "campaign", Icon: "✈️", Count: 10, Players: []string{"solo", "cpu"}, Scoring: "standard",
		Name:  T{"en": "World Tour", "sv": "Världsturnén"},
		Desc:  T{"en": "100 levels in 10 worlds, with bosses.", "sv": "100 nivåer i 10 världar, med bossar."},
		Rules: T{"en": "Fly around the world with Professor Atlas. Each level has its own region and ruleset; get 60 % right to pass and up to three stars. Every tenth level is a boss duel against the world's guardian. The Kraken Cartographer waits at level 100.", "sv": "Flyg jorden runt med professor Atlas. Varje nivå har sin egen region och sina regler; klara 60 % för att gå vidare och få upp till tre stjärnor. Var tionde nivå är en bossduell mot världens väktare. Kraken-kartografen väntar på nivå 100."}},
}

// VariantByID returns a variant.
func VariantByID(id string) (Variant, bool) {
	for _, v := range Variants {
		if v.ID == id {
			return v, true
		}
	}
	return Variant{}, false
}

// Difficulty describes one difficulty level.
type Difficulty struct {
	Level   int     `json:"level"`
	ID      string  `json:"id"`
	Name    T       `json:"name"`
	Desc    T       `json:"desc"`
	Time    int     `json:"time"`
	Options int     `json:"options"`
	Hints   int     `json:"hints"`
	CPU     float64 `json:"cpu"` // multiplier of the computer players' skill
}

// Difficulties from super easy to insane.
var Difficulties = []Difficulty{
	{1, "supereasy", T{"en": "Super easy", "sv": "Superlätt"}, T{"en": "Famous places only, three options, lots of time. Perfect for kids.", "sv": "Bara kända platser, tre alternativ, gott om tid. Perfekt för barn."}, TimeLimit(1), nOptions(1), 5, 0.55},
	{2, "easy", T{"en": "Easy", "sv": "Lätt"}, T{"en": "Well-known countries and cities, easy-to-spot wrong answers.", "sv": "Välkända länder och städer, lätta att genomskåda felsvar."}, TimeLimit(2), nOptions(2), 4, 0.7},
	{3, "normal", T{"en": "Normal", "sv": "Normal"}, T{"en": "Four options, a fair clock, the whole world.", "sv": "Fyra alternativ, rimlig klocka, hela världen."}, TimeLimit(3), nOptions(3), 3, 0.85},
	{4, "hard", T{"en": "Hard", "sv": "Svår"}, T{"en": "Lesser-known places and tricky neighbours as wrong answers.", "sv": "Mindre kända platser och kluriga grannar som felsvar."}, TimeLimit(4), nOptions(4), 2, 1},
	{5, "superhard", T{"en": "Super hard", "sv": "Supersvår"}, T{"en": "Obscure places, short clock, tight map tolerance.", "sv": "Okända platser, kort klocka, snäv karttolerans."}, TimeLimit(5), nOptions(5), 1, 1.08},
	{6, "insane", T{"en": "Insane", "sv": "Galen"}, T{"en": "Five options, ten seconds, no hints, one life. Good luck, cartographer.", "sv": "Fem alternativ, tio sekunder, inga ledtrådar, ett liv. Lycka till, kartograf."}, TimeLimit(6), nOptions(6), 0, 1.15},
}

// Level is one level of the World Tour.
type Level struct {
	N          int      `json:"n"`
	World      int      `json:"world"`
	Name       T        `json:"name"`
	Scope      Scope    `json:"scope"`
	ScopeName  T        `json:"scopeName"`
	Variant    string   `json:"variant"`
	Theme      string   `json:"theme"`
	Categories []string `json:"categories,omitempty"`
	Modes      []string `json:"modes,omitempty"`
	Kinds      []string `json:"kinds,omitempty"`
	Count      int      `json:"count"`
	DiffBoost  int      `json:"diffBoost"`
	Photos     bool     `json:"photos"` // picture round: every question shows a photo
	Boss       bool     `json:"boss"`
	Opponent   string   `json:"opponent,omitempty"`
	Pass       float64  `json:"pass"` // fraction right needed
	Lat        float64  `json:"lat"`
	Lon        float64  `json:"lon"`
	Fallback   Scope    `json:"fallback"`
}

// World is a group of ten levels.
type World struct {
	N        int     `json:"n"`
	Name     T       `json:"name"`
	Guardian string  `json:"guardian"`
	Lat      float64 `json:"lat"`
	Lon      float64 `json:"lon"`
	Scene    string  `json:"scene"`
}

// Worlds of the tour.
var Worlds = []World{
	{1, T{"en": "The Nordic Lights", "sv": "Nordens ljus"}, "kare", 62, 15, "world-1"},
	{2, T{"en": "Western Europe", "sv": "Västeuropa"}, "baron", 49, 4, "world-2"},
	{3, T{"en": "Mediterranean & the East", "sv": "Medelhavet och öst"}, "zara", 42, 22, "world-3"},
	{4, T{"en": "North America", "sv": "Nordamerika"}, "sam", 42, -98, "world-4"},
	{5, T{"en": "Latin America", "sv": "Latinamerika"}, "pablo", -12, -62, "world-5"},
	{6, T{"en": "Africa", "sv": "Afrika"}, "zara", 3, 20, "world-6"},
	{7, T{"en": "Middle East & Central Asia", "sv": "Mellanöstern och Centralasien"}, "mei", 33, 55, "world-7"},
	{8, T{"en": "South & East Asia", "sv": "Syd- och Östasien"}, "mei", 25, 105, "world-8"},
	{9, T{"en": "Oceania & the Pacific", "sv": "Oceanien och Stilla havet"}, "matilda", -22, 150, "world-9"},
	{10, T{"en": "Polar Seas & the Kraken", "sv": "Polarhaven och Kraken"}, "kraken", 70, 0, "world-10"},
}

type scopeDef struct{ t, v string }

var worldScopes = [10][10]scopeDef{
	{{"region", "Nordic"}, {"country", "SE"}, {"country", "NO"}, {"region", "Nordic"}, {"region", "Scandinavia"}, {"country", "FI"}, {"country", "DK"}, {"country", "IS"}, {"country", "SE"}, {"region", "Nordic"}},
	{{"region", "British Isles"}, {"region", "Benelux"}, {"country", "FR"}, {"country", "DE"}, {"region", "Alps"}, {"region", "Iberia"}, {"country", "GB"}, {"region", "EU"}, {"country", "ES"}, {"region", "EU"}},
	{{"region", "Mediterranean"}, {"country", "IT"}, {"country", "GR"}, {"region", "Balkans"}, {"region", "Baltics"}, {"country", "PL"}, {"country", "TR"}, {"country", "UA"}, {"continent", "Europe"}, {"continent", "Europe"}},
	{{"continent", "North America"}, {"country", "US"}, {"country", "CA"}, {"country", "MX"}, {"region", "Caribbean"}, {"region", "Central America"}, {"country", "US"}, {"region", "Arctic"}, {"continent", "North America"}, {"continent", "North America"}},
	{{"continent", "South America"}, {"country", "BR"}, {"country", "AR"}, {"country", "PE"}, {"country", "CL"}, {"country", "CO"}, {"region", "Central America"}, {"region", "Caribbean"}, {"continent", "South America"}, {"continent", "South America"}},
	{{"continent", "Africa"}, {"country", "EG"}, {"country", "ZA"}, {"country", "KE"}, {"country", "MA"}, {"country", "NG"}, {"region", "Sahel"}, {"region", "Horn of Africa"}, {"continent", "Africa"}, {"continent", "Africa"}},
	{{"region", "Middle East"}, {"country", "TR"}, {"country", "IR"}, {"country", "SA"}, {"region", "Central Asia"}, {"country", "KZ"}, {"country", "IL"}, {"country", "AE"}, {"region", "Middle East"}, {"region", "Middle East"}},
	{{"continent", "Asia"}, {"country", "IN"}, {"country", "CN"}, {"country", "JP"}, {"region", "Southeast Asia"}, {"country", "KR"}, {"country", "TH"}, {"country", "ID"}, {"continent", "Asia"}, {"continent", "Asia"}},
	{{"continent", "Oceania"}, {"country", "AU"}, {"country", "NZ"}, {"region", "Pacific"}, {"country", "AU"}, {"country", "PG"}, {"country", "NZ"}, {"region", "Pacific"}, {"continent", "Oceania"}, {"continent", "Oceania"}},
	{{"region", "Arctic"}, {"world", ""}, {"region", "Arctic"}, {"world", ""}, {"world", ""}, {"world", ""}, {"world", ""}, {"world", ""}, {"world", ""}, {"world", ""}},
}

var worldFallback = [10]Scope{
	{"region", "Nordic"}, {"continent", "Europe"}, {"continent", "Europe"}, {"continent", "North America"}, {"continent", "South America"},
	{"continent", "Africa"}, {"continent", "Asia"}, {"continent", "Asia"}, {"continent", "Oceania"}, {"world", ""},
}

type theme struct {
	id      string
	name    T
	variant string
	cats    []string
	modes   []string
	kinds   []string
	count   int
	boost   int
}

var themes = []theme{
	{"pictures", T{"en": "Picture Round", "sv": "Bildrundan"}, "classic", nil, []string{ModeChoice}, pictureRoundKinds, 8, 0},
	{"flags", T{"en": "Flags & Shapes", "sv": "Flaggor och former"}, "classic", []string{"flags", "maps"}, []string{ModeChoice}, nil, 10, 0},
	{"capitals", T{"en": "Capitals & Cities", "sv": "Huvudstäder och städer"}, "classic", []string{"capitals", "cities"}, nil, nil, 10, 0},
	{"maphunt", T{"en": "Map Hunt", "sv": "Kartjakt"}, "maphunter", nil, []string{ModePin, ModeCountry}, nil, 8, 0},
	{"higherlower", T{"en": "Higher or Lower", "sv": "Högre eller lägre"}, "higherlower", nil, nil, []string{"hl_pop", "hl_area", "hl_city", "hl_mountain", "hl_river", "hl_lake", "hl_temp"}, 10, 0},
	{"nature", T{"en": "Mountains, Rivers & Lakes", "sv": "Berg, floder och sjöar"}, "classic", []string{"physical", "climate"}, nil, nil, 10, 0},
	{"landmarks", T{"en": "Landmarks & Culture", "sv": "Sevärdheter och kultur"}, "classic", []string{"landmarks", "culture", "food", "animals", "history", "oddities", "tourism", "national"}, nil, nil, 10, 0},
	{"numbers", T{"en": "Guesstimates", "sv": "Gissningar"}, "estimation", nil, []string{ModeNumber}, nil, 6, 0},
	{"timeattack", T{"en": "Time Attack", "sv": "Tidsjakt"}, "timeattack", nil, nil, nil, 0, 1},
	{"boss", T{"en": "Boss Duel", "sv": "Bossduell"}, "classic", nil, nil, nil, 12, 1},
}

// pictureRoundKinds are the question kinds that always show a photo.
var pictureRoundKinds = []string{
	"photo_name_science", "photo_name_food", "photo_name_animals", "photo_name_infrastructure",
	"photo_name_culture", "photo_name_physical", "photo_name_sport",
	"photo_country_science", "photo_country_food", "photo_country_animals", "photo_country_infrastructure",
	"photo_country_culture", "photo_country_physical", "photo_country_sport",
	"landmark_city", "landmark_country", "landmark_name", "animal_where",
}

var countryCentres = map[string][2]float64{}

// SetCountryCentres lets Levels place levels at their country (lat, lon).
func SetCountryCentres(m map[string][2]float64) { countryCentres = m }

var regionCentres = map[string][2]float64{
	"Nordic": {63, 16}, "Scandinavia": {62, 14}, "British Isles": {54, -4}, "Benelux": {51, 5}, "Alps": {46.5, 10},
	"Iberia": {40, -4}, "EU": {50, 10}, "Mediterranean": {38, 15}, "Balkans": {43, 21}, "Baltics": {57, 24},
	"Caribbean": {18, -72}, "Central America": {14, -87}, "Arctic": {72, -40}, "Sahel": {14, 5}, "Horn of Africa": {8, 44},
	"Middle East": {28, 45}, "Central Asia": {43, 65}, "Southeast Asia": {8, 108}, "Pacific": {-15, 170},
}

var continentCentres = map[string][2]float64{
	"Europe": {50, 15}, "North America": {45, -100}, "South America": {-15, -60}, "Africa": {5, 20}, "Asia": {35, 95}, "Oceania": {-25, 140},
}

// Levels builds the 100 levels of the World Tour.
func Levels() []Level {
	var out []Level
	for w := 0; w < 10; w++ {
		for i := 0; i < 10; i++ {
			th := themes[i]
			s := worldScopes[w][i]
			l := Level{
				N: w*10 + i + 1, World: w + 1, Theme: th.id, Variant: th.variant,
				Scope: Scope{Type: s.t, Value: s.v}, Categories: th.cats, Modes: th.modes, Kinds: th.kinds,
				Count: th.count, DiffBoost: th.boost + w/4, Pass: 0.6, Fallback: worldFallback[w],
				Photos: th.id == "pictures",
			}
			l.ScopeName = ScopeName(l.Scope)
			l.Name = T{"en": fmt.Sprintf("%s: %s", l.ScopeName["en"], th.name["en"]), "sv": fmt.Sprintf("%s: %s", l.ScopeName["sv"], th.name["sv"])}
			if i == 9 {
				l.Boss = true
				l.Opponent = Worlds[w].Guardian
				l.Pass = 0.7
				if w == 9 {
					l.Name = T{"en": "The Kraken Cartographer", "sv": "Kraken-kartografen"}
					l.Count = 15
					l.DiffBoost = 2
				}
			}
			var c [2]float64
			switch s.t {
			case "country":
				c = countryCentres[s.v]
			case "region":
				c = regionCentres[s.v]
			case "continent":
				c = continentCentres[s.v]
			default:
				c = [2]float64{Worlds[w].Lat + float64(i%3)*4 - 4, Worlds[w].Lon + float64(i)*25 - 100}
			}
			l.Lat, l.Lon = c[0], c[1]
			out = append(out, l)
		}
	}
	return out
}

// ScopeName localises a scope.
func ScopeName(s Scope) T {
	switch s.Type {
	case "continent":
		return ContinentName(s.Value)
	case "region":
		return RegionName(s.Value)
	case "country":
		if n, ok := countryNames[s.Value]; ok {
			return n
		}
		return T{"en": s.Value, "sv": s.Value}
	}
	return T{"en": "The whole world", "sv": "Hela världen"}
}

var countryNames = map[string]T{}

// SetCountryNames registers country names for ScopeName.
func SetCountryNames(m map[string]T) { countryNames = m }
