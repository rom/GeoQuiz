package quiz

import "math"

// Answer is a player's answer to a question.
type Answer struct {
	Choice *int     `json:"choice,omitempty"`
	Lat    *float64 `json:"lat,omitempty"`
	Lon    *float64 `json:"lon,omitempty"`
	Code   string   `json:"code,omitempty"`
	Number *float64 `json:"number,omitempty"`
	Picks  []int    `json:"picks,omitempty"` // multi
}

// Result is the outcome of an answer.
type Result struct {
	Correct  bool    `json:"correct"`
	Points   int     `json:"points"`
	Distance float64 `json:"distance,omitempty"` // km, pin and country answers
	Accuracy float64 `json:"accuracy"`           // 0..1
}

// Score grades an answer. timeLeft is the fraction of the time limit left
// (0..1), which earns a speed bonus on choice questions.
func Score(q *Question, ans Answer, timeLeft float64, centre func(code string) (float64, float64, bool)) Result {
	timeLeft = math.Max(0, math.Min(1, timeLeft))
	switch q.Mode {
	case ModeChoice:
		if ans.Choice != nil && *ans.Choice == q.Correct {
			return Result{Correct: true, Accuracy: 1, Points: 100 + int(math.Round(50*timeLeft))}
		}
		return Result{}
	case ModePin:
		if ans.Lat == nil || ans.Lon == nil || q.Target == nil {
			return Result{}
		}
		d := Haversine(*ans.Lat, *ans.Lon, q.Target.Lat, q.Target.Lon)
		acc := DistanceAccuracy(d, q.Tolerance)
		return Result{Correct: acc >= 0.5, Distance: math.Round(d), Accuracy: acc, Points: int(math.Round(1000 * acc))}
	case ModeCountry:
		if ans.Code == q.TargetCode && ans.Code != "" {
			return Result{Correct: true, Accuracy: 1, Points: 1000}
		}
		if centre == nil || ans.Code == "" {
			return Result{}
		}
		la1, lo1, ok1 := centre(ans.Code)
		la2, lo2, ok2 := centre(q.TargetCode)
		if !ok1 || !ok2 {
			return Result{}
		}
		d := Haversine(la1, lo1, la2, lo2)
		acc := DistanceAccuracy(d, 500) * 0.6
		return Result{Distance: math.Round(d), Accuracy: acc, Points: int(math.Round(1000 * acc))}
	case ModeMulti:
		hits := MultiHits(q, ans.Picks)
		if hits == 0 || q.Pick == 0 {
			return Result{}
		}
		acc := float64(hits) / float64(q.Pick)
		res := Result{Accuracy: acc, Points: int(math.Round(120 * acc))}
		if hits == q.Pick {
			res.Correct = true
			res.Points += int(math.Round(50 * timeLeft))
		}
		return res
	case ModeNumber:
		if ans.Number == nil || q.Number == nil {
			return Result{}
		}
		acc := NumberAccuracy(*ans.Number, q.Number.Value, q.Number.Unit)
		return Result{Correct: acc >= 0.75, Accuracy: acc, Points: int(math.Round(1000 * acc))}
	}
	return Result{}
}

// MultiHits counts the right options among the first q.Pick distinct picks.
func MultiHits(q *Question, picks []int) int {
	seen := map[int]bool{}
	hits := 0
	for _, p := range picks {
		if seen[p] || len(seen) >= q.Pick {
			continue
		}
		seen[p] = true
		for _, a := range q.Answers {
			if a == p {
				hits++
			}
		}
	}
	return hits
}

// DistanceAccuracy is 1 within tol and falls to 0 at 10×tol.
func DistanceAccuracy(d, tol float64) float64 {
	if tol <= 0 {
		tol = 100
	}
	if d <= tol {
		return 1
	}
	if d >= tol*10 {
		return 0
	}
	// logarithmic fall-off between tol and 10·tol
	return 1 - math.Log10(d/tol)
}

// NumberAccuracy is 1 within 10 % and falls off with the ratio error. Years
// are graded by the difference in years.
func NumberAccuracy(guess, value float64, unit string) float64 {
	if unit == "year" {
		diff := math.Abs(guess - value)
		if diff <= 2 {
			return 1
		}
		return math.Max(0, 1-math.Log10(diff/2)/2)
	}
	if unit == "c" { // temperatures: within 1.5 °C is spot on, 11.5 °C off scores nothing
		diff := math.Abs(guess - value)
		if diff <= 1.5 {
			return 1
		}
		return math.Max(0, 1-(diff-1.5)/10)
	}
	if value == 0 {
		return math.Max(0, 1-math.Abs(guess)/10)
	}
	if guess <= 0 || value < 0 {
		return math.Max(0, 1-math.Abs(guess-value)/math.Abs(value*2))
	}
	r := math.Abs(math.Log(guess / value))
	if r <= math.Log(1.1) {
		return 1
	}
	// zero at a factor of 10 off
	return math.Max(0, 1-(r-math.Log(1.1))/(math.Log(10)-math.Log(1.1)))
}
