#!/usr/bin/env python3
"""Build internal/data/curated/climate.json from Wikipedia.

Cities: the monthly mean temperatures in the "Weather box" climate table of
each city's English Wikipedia article (usually 1991-2020 normals from the
national weather service). When a box only has daily highs and lows, the
mean is taken as their average. The box may sit in the article itself or in
a template the article includes ("{{Stockholm weatherbox}}"); both are read.
The first box with all twelve months is used, and the station line is kept.

Countries: the 1991-2020 average yearly temperature from "List of countries
by average yearly temperature" (World Bank / CRU).

Lakes are written by hand and are kept as they are ("lakes" in the file).

The cities are the capitals plus the bigger world cities in cities.json.
An article is only accepted when its coordinates are within 60 km of the
city, so "Victoria" or "Kingston" never pick up the wrong place.

Usage: python3 tools/fetch-climate.py [--min-pop 1500000]
Results of the Wikipedia queries are cached in bin/fetch-climate-cache.json.
"""
import argparse
import json
import math
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

UA = "quiz-image-fetch/1.0 (open-source geography quiz; low volume)"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "internal/data/curated/climate.json")
CACHE = os.path.join(ROOT, "bin/fetch-climate-cache.json")
MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

_last = [0.0]


def get(url, tries=15, pause=1.0):
    """GET with a polite pause between requests; honours Retry-After."""
    delay = 10
    for _ in range(tries):
        wait = _last[0] + pause - time.time()
        if wait > 0:
            time.sleep(wait)
        _last[0] = time.time()
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (429, 502, 503, 504):
                ra = e.headers.get("Retry-After", "")
                wait = int(ra) + 2 if ra.isdigit() else delay
                print(f"    {e.code}, waiting {wait}s", file=sys.stderr, flush=True)
                time.sleep(wait)
                delay = min(delay * 2, 240)
                continue
            raise
        except (urllib.error.URLError, TimeoutError) as e:
            print(f"    {e}, waiting {delay}s", file=sys.stderr, flush=True)
            time.sleep(delay)
            delay = min(delay * 2, 240)
    raise RuntimeError(f"giving up on {url}")


cache = {}


def pages(titles, coords=False):
    """title -> {"title", "text", "lat", "lon"} for the given titles (redirects followed)."""
    out = {}
    todo = [t for t in titles if t not in cache]
    for i in range(0, len(todo), 20):  # 20 per request keeps the answers small enough
        chunk = todo[i:i + 20]
        params = {"action": "query", "prop": "revisions|coordinates", "rvprop": "content", "rvslots": "main",
                  "redirects": "1", "titles": "|".join(chunk), "format": "json", "formatversion": "2"}
        got = {}
        back = {}
        while True:
            r = json.loads(get("https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode(params)))
            q = r.get("query", {})
            for n in q.get("normalized", []) + q.get("redirects", []):
                back[n["to"]] = back.get(n["from"], n["from"])
            for p in q.get("pages", []):
                g = got.setdefault(p["title"], {"title": p["title"]})
                if p.get("revisions"):
                    g["text"] = p["revisions"][0]["slots"]["main"]["content"]
                if p.get("coordinates"):
                    g["lat"], g["lon"] = p["coordinates"][0]["lat"], p["coordinates"][0]["lon"]
            if "continue" not in r:
                break
            params.update(r["continue"])
        for t in chunk:
            cache[t] = None
        for title, g in got.items():
            t = title
            seen = set()
            while t in back and t not in seen:
                seen.add(t)
                t = back[t]
            cache[t] = g
            cache[title] = g
        print(f"  read {min(i + 20, len(todo))}/{len(todo)} pages", file=sys.stderr, flush=True)
        save_cache()
    for t in titles:
        if cache.get(t):
            out[t] = cache[t]
    return out


def save_cache():
    os.makedirs(os.path.dirname(CACHE), exist_ok=True)
    with open(CACHE, "w") as f:
        json.dump(cache, f)


def num(s):
    s = s.strip().replace("−", "-").replace("–", "-").replace(",", ".")
    m = re.match(r"^(-?\d+(?:\.\d+)?)", s)
    return float(m.group(1)) if m else None


def boxes(text):
    """The parameter maps of every {{Weather box ...}} in the text."""
    out = []
    for m in re.finditer(r"\{\{\s*[Ww]eather[ _]box\b", text):
        depth, i = 0, m.start()
        while i < len(text):
            if text.startswith("{{", i):
                depth += 1
                i += 2
            elif text.startswith("}}", i):
                depth -= 1
                i += 2
                if depth == 0:
                    break
            else:
                i += 1
        body = text[m.start():i]
        params = {}
        for k, v in re.findall(r"\|\s*([A-Za-z][A-Za-z ]*?)\s*=\s*([^|\n]*)", body):
            params[k.strip()] = v.strip()
        out.append(params)
    return out


def monthly(params):
    """Twelve monthly mean temperatures in °C, or None."""
    vals = []
    for mo in MONTHS:
        v = None
        for unit in ("C", "F"):
            mean = num(params.get(f"{mo} mean {unit}", ""))
            if mean is None:
                hi, lo = num(params.get(f"{mo} high {unit}", "")), num(params.get(f"{mo} low {unit}", ""))
                if hi is not None and lo is not None:
                    mean = (hi + lo) / 2
            if mean is not None:
                v = mean if unit == "C" else (mean - 32) * 5 / 9
                break
        if v is None:
            return None
        vals.append(round(v, 1))
    return vals


def station(params):
    s = params.get("location", "")
    s = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", s)
    s = re.sub(r"<[^>]+>|\{\{[^}]*\}\}|'''?", "", s)
    s = re.split(r"\{\{|\[\[", s)[0]  # a template or link that the parameter split cut in half
    return re.sub(r"[\s,(]+$", "", s).strip()


def dist(a, b, c, d):
    r = math.pi / 180
    x = math.sin((c - a) * r / 2) ** 2 + math.cos(a * r) * math.cos(c * r) * math.sin((d - b) * r / 2) ** 2
    return 12742 * math.asin(math.sqrt(x))


def climate_of(page):
    """The first complete weather box of an article or of the templates it includes."""
    text = page.get("text", "")
    for b in boxes(text):
        m = monthly(b)
        if m:
            return m, station(b)
    return None, None


def included_templates(text):
    names = re.findall(r"\{\{\s*([^{}|\n]*(?:weather ?box|[Cc]limate|weather)[^{}|\n]*)\s*[|}]", text, re.I)
    out = []
    for n in names:
        n = n.strip()
        if n.lower().startswith("weather box") or n.lower().startswith("weather_box"):
            continue
        if ":" not in n:
            n = "Template:" + n
        out.append(n[0].upper() + n[1:])
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--min-pop", type=int, default=1_500_000)
    args = ap.parse_args()
    if os.path.exists(CACHE):
        cache.update(json.load(open(CACHE)))
    countries = json.load(open(os.path.join(ROOT, "internal/data/countries.json")))
    cities = json.load(open(os.path.join(ROOT, "internal/data/cities.json")))
    by_code = {c["code"]: c for c in countries}
    old = json.load(open(OUT)) if os.path.exists(OUT) else {}

    # --- countries ---
    a3 = {c["a3"]: c["code"] for c in countries}
    # the list uses flag templates; a few of them are sports codes, not ISO
    for flag, iso in {"BUR": "BFA", "GRE": "GRC", "KOS": "UNK"}.items():
        if iso in a3:
            a3[flag] = a3[iso]
    lst = pages(["List of countries by average yearly temperature"])
    yearly = {}
    for p in lst.values():
        for code, t in re.findall(r"\{\{([A-Z]{3})\}\}.*?\{\{convert\|\s*(-?[\d.]+)\|C", p.get("text", "")):
            if code in a3:
                yearly[a3[code]] = float(t)
    print(f"countries: {len(yearly)}", file=sys.stderr)

    # --- cities ---
    want = [c for c in cities if c["capital"] or (c["world"] and c["pop"] >= args.min_pop)]
    seen = set()
    picked = []
    for c in sorted(want, key=lambda c: -c["pop"]):
        k = (c["name"]["en"], c["country"])
        if k not in seen:
            seen.add(k)
            picked.append(c)
    first = {}
    for c in picked:
        first[c["name"]["en"]] = None
    got = pages(list(first))
    # second try for the ones that did not match: "City, Country"
    def ok(page, c):
        return page and "lat" in page and dist(page["lat"], page["lon"], c["lat"], c["lon"]) < 60

    titles = {}
    retry = []
    for c in picked:
        p = got.get(c["name"]["en"])
        if ok(p, c):
            titles[id(c)] = p
        else:
            retry.append((c, f'{c["name"]["en"]}, {by_code[c["country"]]["name"]["en"]}'))
    got2 = pages([t for _, t in retry])
    for c, t in retry:
        if ok(got2.get(t), c):
            titles[id(c)] = got2[t]

    # templates that hold the weather box
    need = set()
    for p in titles.values():
        if not climate_of(p)[0]:
            need.update(included_templates(p.get("text", "")))
    tpl = pages(sorted(need)) if need else {}

    out = []
    for c in picked:
        p = titles.get(id(c))
        if not p:
            continue
        m, st = climate_of(p)
        if not m:
            for n in included_templates(p.get("text", "")):
                if n in tpl:
                    m, st = climate_of(tpl[n])
                    if m:
                        break
        if not m:
            continue
        out.append({"name": c["name"], "country": c["country"], "lat": c["lat"], "lon": c["lon"], "capital": c["capital"],
                    "pop": c["pop"], "months": m, "station": st, "wiki": p["title"]})
    print(f"cities: {len(out)} of {len(picked)}", file=sys.stderr)
    res = {
        "source": {
            "cities": "Monthly mean temperatures (°C) from the climate tables of English Wikipedia city articles, mostly 1991-2020 normals",
            "countries": "Average yearly temperature 1991-2020 (°C), World Bank Climate Change Knowledge Portal (CRU), via Wikipedia",
        },
        "countries": dict(sorted(yearly.items())),
        "cities": sorted(out, key=lambda c: (c["country"], c["name"]["en"])),
        "lakes": old.get("lakes", []),
    }
    with open(OUT, "w") as f:
        json.dump(res, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print(f"wrote {OUT}", file=sys.stderr)


if __name__ == "__main__":
    main()
