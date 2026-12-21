// Package scores keeps GeoQuiz's high-score lists (top 10 per variant and
// difficulty) in a JSON file, written atomically.
package scores

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
	"unicode"
)

// Entry is one high score.
type Entry struct {
	Name       string    `json:"name"`
	Score      int       `json:"score"`
	Variant    string    `json:"variant"`
	Difficulty string    `json:"difficulty"`
	Level      int       `json:"level,omitempty"`
	Correct    int       `json:"correct"`
	Total      int       `json:"total"`
	Scope      string    `json:"scope,omitempty"`
	Mode       string    `json:"mode,omitempty"` // solo, cpu, hotseat, buzzer, online
	Date       time.Time `json:"date"`
}

// Store holds the lists.
type Store struct {
	mu      sync.Mutex
	path    string
	entries []Entry
	keep    int
}

// MaxPerList is the length of each list.
const MaxPerList = 10

// Open loads the store from path (a missing file is fine).
func Open(path string) (*Store, error) {
	s := &Store{path: path, keep: MaxPerList}
	b, err := os.ReadFile(path)
	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return s, nil
		}
		return nil, err
	}
	var doc struct {
		Entries []Entry `json:"entries"`
	}
	if err := json.Unmarshal(b, &doc); err != nil {
		return nil, err
	}
	s.entries = doc.Entries
	return s, nil
}

// CleanName makes a player name safe: printable letters, digits, spaces and
// a few marks, at most 20 runes.
func CleanName(n string) string {
	var b strings.Builder
	count := 0
	space := false
	for _, r := range strings.TrimSpace(n) {
		if count >= 20 {
			break
		}
		switch {
		case unicode.IsLetter(r) || unicode.IsDigit(r) || strings.ContainsRune("-_.'!", r):
			b.WriteRune(r)
			space = false
		case unicode.IsSpace(r):
			if space {
				continue
			}
			b.WriteRune(' ')
			space = true
		default:
			continue
		}
		count++
	}
	return strings.TrimSpace(b.String())
}

// Add records an entry and reports its rank (1-based) in its list, or 0
// when it did not make the top 10.
func (s *Store) Add(e Entry) (int, error) {
	e.Name = CleanName(e.Name)
	if e.Name == "" {
		e.Name = "Explorer"
	}
	if e.Score < 0 {
		e.Score = 0
	}
	if e.Date.IsZero() {
		e.Date = time.Now().UTC()
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	s.entries = append(s.entries, e)
	s.prune()
	rank := 0
	for i, x := range s.list(e.Variant, e.Difficulty) {
		if x.Name == e.Name && x.Score == e.Score && x.Date.Equal(e.Date) {
			rank = i + 1
		}
	}
	return rank, s.save()
}

func less(a, b Entry) bool {
	if a.Score != b.Score {
		return a.Score > b.Score
	}
	return a.Date.Before(b.Date)
}

// prune keeps the top entries of every (variant, difficulty) list.
func (s *Store) prune() {
	sort.SliceStable(s.entries, func(i, j int) bool { return less(s.entries[i], s.entries[j]) })
	count := map[string]int{}
	out := s.entries[:0]
	for _, e := range s.entries {
		k := e.Variant + "|" + e.Difficulty
		if count[k] < s.keep {
			count[k]++
			out = append(out, e)
		}
	}
	s.entries = out
}

func (s *Store) list(variant, difficulty string) []Entry {
	var out []Entry
	for _, e := range s.entries {
		if (variant == "" || variant == "all" || e.Variant == variant) && (difficulty == "" || difficulty == "all" || e.Difficulty == difficulty) {
			out = append(out, e)
		}
	}
	sort.SliceStable(out, func(i, j int) bool { return less(out[i], out[j]) })
	if len(out) > s.keep {
		out = out[:s.keep]
	}
	return out
}

// Top returns the top 10 for a variant and difficulty ("all" for any).
func (s *Store) Top(variant, difficulty string) []Entry {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.list(variant, difficulty)
}

// Qualifies reports whether score would enter the list.
func (s *Store) Qualifies(variant, difficulty string, score int) bool {
	l := s.Top(variant, difficulty)
	return score > 0 && (len(l) < s.keep || score > l[len(l)-1].Score)
}

func (s *Store) save() error {
	if s.path == "" {
		return nil
	}
	b, err := json.MarshalIndent(struct {
		Entries []Entry `json:"entries"`
	}{s.entries}, "", " ")
	if err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Dir(s.path), 0o750); err != nil {
		return err
	}
	tmp, err := os.CreateTemp(filepath.Dir(s.path), ".scores-*")
	if err != nil {
		return err
	}
	if _, err := tmp.Write(b); err != nil {
		tmp.Close()
		os.Remove(tmp.Name())
		return err
	}
	if err := tmp.Close(); err != nil {
		os.Remove(tmp.Name())
		return err
	}
	if err := os.Chmod(tmp.Name(), 0o640); err != nil {
		return err
	}
	return os.Rename(tmp.Name(), s.path)
}
