package quiz

import (
	"fmt"
	"strings"
)

// Languages supported by the generated texts.
var Languages = []string{"en", "sv"}

// templates holds the generated-question texts. {0}, {1}, … are replaced by
// the arguments in the same language. Number tokens such as {pop:123} or
// {km:12} are left for the client, which formats them for the player's
// language and units.
var templates = map[string]T{
	// capitals
	"capital_of":     {"en": "What is the capital of {0}?", "sv": "Vad är huvudstaden i {0}?"},
	"country_of_cap": {"en": "{0} is the capital of which country?", "sv": "{0} är huvudstad i vilket land?"},
	"fact_capital":   {"en": "{0} is the capital of {1}, home to about {pop:%d} people (whole country).", "sv": "{0} är huvudstad i {1}, där det bor cirka {pop:%d} människor (hela landet)."},
	"locate_capital": {"en": "Drop a pin on {0}, the capital of {1}!", "sv": "Sätt en nål på {0}, huvudstaden i {1}!"},
	// flags & shapes
	"flag_of":        {"en": "Whose flag is this?", "sv": "Vems flagga är det här?"},
	"flag_pick":      {"en": "Which one is the flag of {0}?", "sv": "Vilken är flaggan för {0}?"},
	"shape_of":       {"en": "Which country has this shape?", "sv": "Vilket land har den här formen?"},
	"highlighted":    {"en": "Which country is highlighted on the map?", "sv": "Vilket land är markerat på kartan?"},
	"locate_country": {"en": "Click on {0} on the map!", "sv": "Klicka på {0} på kartan!"},
	"fact_country":   {"en": "{0} lies in {1}. Area: {km2:%d}. Population: about {pop:%d}.", "sv": "{0} ligger i {1}. Yta: {km2:%d}. Invånare: cirka {pop:%d}."},
	// cities
	"locate_city":  {"en": "Where is {0} ({1})? Drop a pin!", "sv": "Var ligger {0} ({1})? Sätt en nål!"},
	"city_country": {"en": "In which country is the city of {0}?", "sv": "I vilket land ligger staden {0}?"},
	"city_biggest": {"en": "Which of these cities has the most inhabitants?", "sv": "Vilken av de här städerna har flest invånare?"},
	"city_north":   {"en": "Which of these cities lies furthest north?", "sv": "Vilken av de här städerna ligger nordligast?"},
	"city_south":   {"en": "Which of these cities lies furthest south?", "sv": "Vilken av de här städerna ligger sydligast?"},
	"city_east":    {"en": "Which of these cities lies furthest east?", "sv": "Vilken av de här städerna ligger östligast?"},
	"city_west":    {"en": "Which of these cities lies furthest west?", "sv": "Vilken av de här städerna ligger västligast?"},
	"city_closest": {"en": "Which city is closest to {0}?", "sv": "Vilken stad ligger närmast {0}?"},
	"city_pop_est": {"en": "How many people live in {0} ({1})?", "sv": "Hur många bor i {0} ({1})?"},
	"fact_city":    {"en": "{0} ({1}) has about {pop:%d} inhabitants in its urban area.", "sv": "{0} ({1}) har cirka {pop:%d} invånare i tätorten."},
	"fact_closest": {"en": "{0} is about {km:%d} from {1}.", "sv": "{0} ligger cirka {km:%d} från {1}."},
	// borders
	"neighbour":       {"en": "Which of these countries borders {0}?", "sv": "Vilket av de här länderna gränsar till {0}?"},
	"not_neighbour":   {"en": "Which of these countries does NOT border {0}?", "sv": "Vilket av de här länderna gränsar INTE till {0}?"},
	"fact_borders":    {"en": "{0} borders: {1}.", "sv": "{0} gränsar till: {1}."},
	"fact_noborders":  {"en": "{0} has no land borders at all — water all around!", "sv": "{0} har inga landgränser alls — vatten runt om!"},
	"landlocked":      {"en": "Which of these countries has no coastline?", "sv": "Vilket av de här länderna saknar kust?"},
	"fact_landlocked": {"en": "{0} is landlocked: you cannot sail there from the sea.", "sv": "{0} saknar kust: dit kan man inte segla från havet."},
	"continent_of":    {"en": "On which continent is {0}?", "sv": "I vilken världsdel ligger {0}?"},
	"hemisphere":      {"en": "Is {0} in the northern or the southern hemisphere?", "sv": "Ligger {0} på norra eller södra halvklotet?"},
	"north":           {"en": "Northern", "sv": "Norra"},
	"south":           {"en": "Southern", "sv": "Södra"},
	// population & area
	"pop_biggest":   {"en": "Which country has the most inhabitants?", "sv": "Vilket land har flest invånare?"},
	"area_biggest":  {"en": "Which country is the largest by area?", "sv": "Vilket land har störst yta?"},
	"area_smallest": {"en": "Which country is the smallest by area?", "sv": "Vilket land har minst yta?"},
	"pop_est":       {"en": "How many people live in {0}?", "sv": "Hur många människor bor i {0}?"},
	"fact_pop":      {"en": "{0}: about {pop:%d} inhabitants.", "sv": "{0}: cirka {pop:%d} invånare."},
	"fact_area":     {"en": "{0}: {km2:%d}.", "sv": "{0}: {km2:%d}."},
	// higher / lower
	"hl_pop":      {"en": "Which has more inhabitants?", "sv": "Vilket har flest invånare?"},
	"hl_area":     {"en": "Which country is bigger by area?", "sv": "Vilket land är störst till ytan?"},
	"hl_city":     {"en": "Which city has more inhabitants?", "sv": "Vilken stad har flest invånare?"},
	"hl_mountain": {"en": "Which mountain is higher?", "sv": "Vilket berg är högst?"},
	"hl_river":    {"en": "Which river is longer?", "sv": "Vilken flod är längst?"},
	"hl_lake":     {"en": "Which lake is bigger?", "sv": "Vilken sjö är störst?"},
	// physical
	"mountain_highest":  {"en": "Which of these mountains is the highest?", "sv": "Vilket av de här bergen är högst?"},
	"mountain_where":    {"en": "In which country is {0}?", "sv": "I vilket land ligger {0}?"},
	"mountain_est":      {"en": "How high is {0}?", "sv": "Hur högt är {0}?"},
	"fact_mountain":     {"en": "{0} rises {m:%d} above sea level ({1}).", "sv": "{0} reser sig {m:%d} över havet ({1})."},
	"river_longest":     {"en": "Which of these rivers is the longest?", "sv": "Vilken av de här floderna är längst?"},
	"river_where":       {"en": "Through which country does the {0} flow?", "sv": "Genom vilket land flyter {0}?"},
	"fact_river":        {"en": "{0} is about {km:%d} long and ends in {1}.", "sv": "{0} är cirka {km:%d} lång och mynnar i {1}."},
	"lake_largest":      {"en": "Which of these lakes is the largest?", "sv": "Vilken av de här sjöarna är störst?"},
	"lake_deepest":      {"en": "Which of these lakes is the deepest?", "sv": "Vilken av de här sjöarna är djupast?"},
	"lake_where":        {"en": "In which country is {0}?", "sv": "I vilket land ligger {0}?"},
	"fact_lake":         {"en": "{0} covers {km2:%d} and is up to {m:%d} deep.", "sv": "{0} täcker {km2:%d} och är upp till {m:%d} djup."},
	"island_largest":    {"en": "Which of these islands is the largest?", "sv": "Vilken av de här öarna är störst?"},
	"island_where":      {"en": "Which country does {0} belong to?", "sv": "Vilket land tillhör {0}?"},
	"fact_island":       {"en": "{0} covers {km2:%d}.", "sv": "{0} har en yta på {km2:%d}."},
	"desert_where":      {"en": "On which continent is {0}?", "sv": "I vilken världsdel ligger {0}?"},
	"desert_largest":    {"en": "Which of these deserts is the largest?", "sv": "Vilken av de här öknarna är störst?"},
	"fact_desert":       {"en": "{0} covers about {km2:%d}.", "sv": "{0} täcker cirka {km2:%d}."},
	"volcano_where":     {"en": "In which country is the volcano {0}?", "sv": "I vilket land ligger vulkanen {0}?"},
	"fact_volcano":      {"en": "{0} is {m:%d} high.", "sv": "{0} är {m:%d} hög."},
	"fact_volcano_er":   {"en": "{0} is {m:%d} high; it last erupted in %d.", "sv": "{0} är {m:%d} hög; senaste utbrottet var %d."},
	"waterfall_highest": {"en": "Which of these waterfalls is the highest?", "sv": "Vilket av de här vattenfallen är högst?"},
	"waterfall_where":   {"en": "In which country is {0}?", "sv": "I vilket land ligger {0}?"},
	"fact_waterfall":    {"en": "{0} drops {m:%d}.", "sv": "{0} faller {m:%d}."},
	"sea_largest":       {"en": "Which of these seas and oceans is the largest?", "sv": "Vilket av de här haven är störst?"},
	"sea_deepest":       {"en": "Which of these is the deepest?", "sv": "Vilket av de här är djupast?"},
	"fact_sea":          {"en": "{0}: {km2:%d}, up to {m:%d} deep.", "sv": "{0}: {km2:%d}, upp till {m:%d} djupt."},
	"feature_locate":    {"en": "Where is {0}? Drop a pin!", "sv": "Var ligger {0}? Sätt en nål!"},
	"highest_point":     {"en": "What is the highest point of {0}?", "sv": "Vilken är den högsta punkten i {0}?"},
	"fact_highest":      {"en": "The highest point of {0} is {1}, {m:%d} above sea level.", "sv": "Den högsta punkten i {0} är {1}, {m:%d} över havet."},
	// landmarks
	"landmark_city":    {"en": "In which city can you find this?", "sv": "I vilken stad hittar man det här?"},
	"landmark_country": {"en": "In which country is this?", "sv": "I vilket land finns det här?"},
	"landmark_locate":  {"en": "Where is {0}? Drop a pin!", "sv": "Var ligger {0}? Sätt en nål!"},
	"landmark_name":    {"en": "Which of these can you visit in {0}?", "sv": "Vilket av de här kan du besöka i {0}?"},
	"fact_landmark":    {"en": "{0}, {1}. {2}", "sv": "{0}, {1}. {2}"},
	// mixed
	"currency_of":            {"en": "Which currency is used in {0}?", "sv": "Vilken valuta används i {0}?"},
	"language_of":            {"en": "Which language is an official language of {0}?", "sv": "Vilket språk är officiellt språk i {0}?"},
	"drives_left":            {"en": "In which of these countries do people drive on the LEFT?", "sv": "I vilket av de här länderna kör man på VÄNSTER sida?"},
	"drives_right":           {"en": "In which of these countries do people drive on the RIGHT?", "sv": "I vilket av de här länderna kör man på HÖGER sida?"},
	"calling_code":           {"en": "Which country has the telephone code {0}?", "sv": "Vilket land har riktnumret {0}?"},
	"tld":                    {"en": "Which country uses the web domain {0}?", "sv": "Vilket land använder webbdomänen {0}?"},
	"photo_name_minerals":    {"en": "Rock on! Which mineral or metal is this?", "sv": "Stenkoll! Vilket mineral eller vilken metall är det här?"},
	"photo_name_food":        {"en": "Mmm! What is this dish called?", "sv": "Mums! Vad heter den här rätten?"},
	"photo_name_drinks":      {"en": "Cheers! What is in the glass?", "sv": "Skål! Vad är det i glaset?"},
	"photo_name_baking":      {"en": "Fresh from the oven: what is this called?", "sv": "Nygräddat: vad heter det här?"},
	"photo_name_animals":     {"en": "Who is this, posing for the camera?", "sv": "Vem är det här som poserar för kameran?"},
	"photo_name_pets":        {"en": "Good boy or good girl? Name this breed!", "sv": "Vem är en duktig vovve (eller kisse)? Vilken ras är det?"},
	"photo_name_vehicles":    {"en": "Vroom! What kind of vehicle is this?", "sv": "Brum brum! Vad är det här för fordon?"},
	"photo_name_houses":      {"en": "Home sweet home: what is this building called?", "sv": "Borta bra men hemma bäst: vad heter den här byggnaden?"},
	"photo_name_artefacts":   {"en": "From the museum shelf: what is this?", "sv": "Från museihyllan: vad är det här?"},
	"photo_name_plants":      {"en": "Flower power! Which plant is this?", "sv": "Blomsterkraft! Vilken växt är det här?"},
	"photo_name_instruments": {"en": "Strike up the band: which instrument is this?", "sv": "Spela upp! Vilket instrument är det här?"},
	"photo_name_clothing":    {"en": "Dressed to impress: what is this called?", "sv": "Uppklädd till tänderna: vad heter det här?"},
	"photo_name_sports":      {"en": "Game on! Which sport is this?", "sv": "Nu kör vi! Vilken sport är det här?"},
	"photo_country":          {"en": "{0}! Which country does this come from?", "sv": "{0}! Vilket land kommer det här från?"},
	"food_country":           {"en": "Which country is {0} from?", "sv": "Vilket land kommer {0} från?"},
	"food_pic":               {"en": "This delicious thing is a classic of which country?", "sv": "Den här läckerheten är en klassiker från vilket land?"},
	"animal_where_named":     {"en": "In which country can you meet the {0} in the wild?", "sv": "I vilket land kan man möta {0} i det vilda?"},
	"animal_where":           {"en": "In which country can you meet this animal in the wild?", "sv": "I vilket land kan man möta det här djuret i det vilda?"},
	"animal_not":             {"en": "Which animal does NOT live in the wild in {0}?", "sv": "Vilket djur lever INTE vilt i {0}?"},
	"national_animal":        {"en": "Which country has the {0} as a national animal?", "sv": "Vilket land har {0} som nationaldjur?"},
	"funfact":                {"en": "Which country is this? “{0}”", "sv": "Vilket land är det här? ”{0}”"},
	"rail_longest":           {"en": "Which of these countries has the longest railway network?", "sv": "Vilket av de här länderna har längst järnvägsnät?"},
	"fact_rail":              {"en": "{0} has about {km:%d} of railway.", "sv": "{0} har cirka {km:%d} järnväg."},
	"timezones":              {"en": "Which of these countries spans the most time zones?", "sv": "Vilket av de här länderna har flest tidszoner?"},
	"fact_timezones":         {"en": "{0} has %d time zones (overseas territories included).", "sv": "{0} har %d tidszoner (inklusive utomeuropeiska områden)."},
	"national_day":           {"en": "Which country celebrates its national day on {0}?", "sv": "Vilket land firar nationaldag den {0}?"},
	"fact_generic":           {"en": "{0}", "sv": "{0}"},
	"and":                    {"en": "and", "sv": "och"},
	"none_listed":            {"en": "none", "sv": "inga"},
}

var continentNames = map[string]T{
	"Africa":        {"en": "Africa", "sv": "Afrika"},
	"Antarctica":    {"en": "Antarctica", "sv": "Antarktis"},
	"Asia":          {"en": "Asia", "sv": "Asien"},
	"Europe":        {"en": "Europe", "sv": "Europa"},
	"North America": {"en": "North America", "sv": "Nordamerika"},
	"Oceania":       {"en": "Oceania", "sv": "Oceanien"},
	"South America": {"en": "South America", "sv": "Sydamerika"},
}

var regionNames = map[string]T{
	"EU":              {"en": "European Union", "sv": "Europeiska unionen"},
	"Nordic":          {"en": "The Nordics", "sv": "Norden"},
	"Scandinavia":     {"en": "Scandinavia", "sv": "Skandinavien"},
	"Baltics":         {"en": "The Baltics", "sv": "Baltikum"},
	"Benelux":         {"en": "Benelux", "sv": "Benelux"},
	"Iberia":          {"en": "Iberian Peninsula", "sv": "Iberiska halvön"},
	"British Isles":   {"en": "British Isles", "sv": "Brittiska öarna"},
	"Balkans":         {"en": "The Balkans", "sv": "Balkan"},
	"Alps":            {"en": "The Alps", "sv": "Alperna"},
	"Mediterranean":   {"en": "Mediterranean", "sv": "Medelhavet"},
	"Middle East":     {"en": "Middle East", "sv": "Mellanöstern"},
	"Caribbean":       {"en": "Caribbean", "sv": "Karibien"},
	"Central America": {"en": "Central America", "sv": "Centralamerika"},
	"Southeast Asia":  {"en": "Southeast Asia", "sv": "Sydostasien"},
	"Sahel":           {"en": "Sahel", "sv": "Sahel"},
	"Horn of Africa":  {"en": "Horn of Africa", "sv": "Afrikas horn"},
	"Central Asia":    {"en": "Central Asia", "sv": "Centralasien"},
	"Pacific":         {"en": "Pacific Islands", "sv": "Stillahavsöarna"},
	"Arctic":          {"en": "The Arctic", "sv": "Arktis"},
}

// ContinentName localises a continent.
func ContinentName(c string) T {
	if t, ok := continentNames[c]; ok {
		return t
	}
	return T{"en": c, "sv": c}
}

// RegionName localises a region.
func RegionName(r string) T {
	if t, ok := regionNames[r]; ok {
		return t
	}
	return T{"en": r, "sv": r}
}

// Regions lists the known regions.
func Regions() []string {
	return []string{"EU", "Nordic", "Scandinavia", "Baltics", "Benelux", "Iberia", "British Isles", "Balkans", "Alps",
		"Mediterranean", "Middle East", "Caribbean", "Central America", "Southeast Asia", "Sahel", "Horn of Africa",
		"Central Asia", "Pacific", "Arctic"}
}

// Continents lists the continents with countries.
func Continents() []string {
	return []string{"Africa", "Asia", "Europe", "North America", "Oceania", "South America"}
}

// tr fills template key with args. Args are T (localised) or anything else
// (formatted with %v in every language). Numeric printf verbs in the
// template are filled from nums.
func tr(key string, args []any, nums ...any) T {
	tpl, ok := templates[key]
	if !ok {
		panic("missing template " + key)
	}
	out := T{}
	for _, lang := range Languages {
		s := tpl.Get(lang)
		if len(nums) > 0 {
			s = fmt.Sprintf(s, nums...)
		}
		for i, a := range args {
			var v string
			switch x := a.(type) {
			case T:
				v = x.Get(lang)
			default:
				v = fmt.Sprint(x)
			}
			s = strings.ReplaceAll(s, fmt.Sprintf("{%d}", i), v)
		}
		out[lang] = s
	}
	return out
}

func a(args ...any) []any { return args }

// joinT joins localised texts with commas and "and".
func joinT(items []T) T {
	out := T{}
	for _, lang := range Languages {
		parts := make([]string, len(items))
		for i, it := range items {
			parts[i] = it.Get(lang)
		}
		switch len(parts) {
		case 0:
			out[lang] = templates["none_listed"].Get(lang)
		case 1:
			out[lang] = parts[0]
		default:
			out[lang] = strings.Join(parts[:len(parts)-1], ", ") + " " + templates["and"].Get(lang) + " " + parts[len(parts)-1]
		}
	}
	return out
}

func plain(s string) T { return T{"en": s, "sv": s} }

// concat joins two localised texts with a space.
func concat(x, y T) T {
	out := T{}
	for _, lang := range Languages {
		a, b := x.Get(lang), y.Get(lang)
		switch {
		case a == "":
			out[lang] = b
		case b == "":
			out[lang] = a
		default:
			out[lang] = a + " " + b
		}
	}
	return out
}
