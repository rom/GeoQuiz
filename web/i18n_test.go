package web

import (
	"encoding/json"
	"io/fs"
	"os/exec"
	"regexp"
	"slices"
	"strings"
	"testing"
)

// Every text exists in both languages with the same placeholders, and every
// key the client asks for exists.
func TestTexts(t *testing.T) {
	load := func(lang string) map[string]string {
		b, err := FS.ReadFile("i18n/" + lang + ".json")
		if err != nil {
			t.Fatal(err)
		}
		m := map[string]string{}
		if err := json.Unmarshal(b, &m); err != nil {
			t.Fatal(lang, err)
		}
		return m
	}
	en, sv := load("en"), load("sv")
	hole := regexp.MustCompile(`\{\w+\}`)
	holes := func(s string) []string {
		h := hole.FindAllString(s, -1)
		slices.Sort(h)
		return slices.Compact(h)
	}
	for k, v := range en {
		if strings.TrimSpace(sv[k]) == "" {
			t.Errorf("%s: no Swedish text", k)
		} else if !slices.Equal(holes(v), holes(sv[k])) {
			t.Errorf("%s: placeholders differ", k)
		}
	}
	for k := range sv {
		if _, ok := en[k]; !ok {
			t.Errorf("%s: no English text", k)
		}
	}
	used := regexp.MustCompile(`(?:^|[^\w.$])t\(\s*'([^'\\]+)'|data-i18n(?:-\w+)*="([^"]+)"`)
	comment := regexp.MustCompile(`(?m)^\s*//.*$`)
	err := fs.WalkDir(FS, ".", func(p string, d fs.DirEntry, err error) error {
		if err != nil || (p != "index.html" && (!strings.HasPrefix(p, "js/") || !strings.HasSuffix(p, ".js"))) {
			return err
		}
		b, err := FS.ReadFile(p)
		for _, m := range used.FindAllStringSubmatch(comment.ReplaceAllString(string(b), ""), -1) {
			if k := m[1] + m[2]; en[k] == "" && !strings.HasSuffix(k, ".") {
				t.Errorf("%s: no text for %s", p, k)
			}
		}
		return err
	})
	if err != nil {
		t.Error(err)
	}
}

// The language to start in: saved choice, browser, server, English.
func TestLanguageOrder(t *testing.T) {
	node, err := exec.LookPath("node")
	if err != nil {
		t.Skip("node not installed")
	}
	out, err := exec.Command(node, "--input-type=module", "-e", `
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
const { firstLanguage } = await import(pathToFileURL('js/i18n.js'));
assert.equal(firstLanguage('en', 'sv', ['sv-SE']), 'en');
assert.equal(firstLanguage('', 'en', ['fi', 'sv-SE', 'en']), 'sv');
assert.equal(firstLanguage('', 'sv', ['en-GB', 'sv']), 'en');
assert.equal(firstLanguage('', 'sv', ['fi', 'fr']), 'sv');
assert.equal(firstLanguage('', undefined, ['fi']), 'en');
`).CombinedOutput()
	if err != nil {
		t.Errorf("%v\n%s", err, out)
	}
}
