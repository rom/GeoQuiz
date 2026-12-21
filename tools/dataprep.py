#!/usr/bin/env python3
"""Build GeoQuiz's generated datasets from public sources.

Sources (download into SRC dir first, see docs/DATA.md):
  - Natural Earth 1:50m admin-0 countries (public domain)
  - Natural Earth 1:10m populated places (public domain)
  - mledoze/countries countries.json (ODbL 1.0)

Outputs:
  internal/data/countries.json   country facts used by the question engine
  internal/data/cities.json      cities used by the question engine
  web/data/countries.geojson     simplified outlines for the map and shape questions

Usage: python3 tools/dataprep.py SRC_DIR
"""
import json
import math
import re
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = sys.argv[1] if len(sys.argv) > 1 else "."

EU = "AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE".split()
REGIONS = {
    "EU": EU,
    "Nordic": "SE NO DK FI IS".split(),
    "Scandinavia": "SE NO DK".split(),
    "Baltics": "EE LV LT".split(),
    "Benelux": "BE NL LU".split(),
    "Iberia": "ES PT AD".split(),
    "British Isles": "GB IE".split(),
    "Balkans": "AL BA BG HR XK ME MK RS SI GR RO".split(),
    "Alps": "AT CH LI SI IT FR DE MC".split(),
    "Mediterranean": "ES FR MC IT MT SI HR BA ME AL GR TR CY SY LB IL PS EG LY TN DZ MA".split(),
    "Middle East": "TR CY SY LB IL PS JO IQ IR SA KW BH QA AE OM YE EG".split(),
    "Caribbean": "CU JM HT DO BS BB TT LC VC GD AG DM KN PR".split(),
    "Central America": "MX GT BZ SV HN NI CR PA".split(),
    "Southeast Asia": "TH VN LA KH MM MY SG ID PH BN TL".split(),
    "Sahel": "SN MR ML BF NE TD SD ER GM".split(),
    "Horn of Africa": "ET ER DJ SO".split(),
    "Central Asia": "KZ UZ TM KG TJ AF MN".split(),
    "Pacific": "FJ PG SB VU WS TO KI TV NR PW FM MH NZ".split(),
    "Arctic": "GL IS NO SE FI RU CA US".split(),
}
# Countries every schoolchild has heard of (fame 1) besides the big ones.
FAMOUS = set("""SE NO DK FI IS GB IE FR DE IT ES PT NL BE CH AT GR PL RU UA TR US CA MX BR AR CL PE CO
CU JM EG MA ZA KE NG ET CN JP KR IN PK TH VN ID PH AU NZ SA IR IQ IL""".split())

CONTINENT_FIX = {"Seven seas (open ocean)": "Africa"}


def load(name):
    with open(os.path.join(SRC, name), encoding="utf-8") as f:
        return json.load(f)


def code_of(p):
    for k in ("ISO_A2_EH", "ISO_A2", "WB_A2"):
        v = p.get(k)
        if v and v != "-99" and len(v) == 2:
            return v
    if p.get("ADM0_A3") == "KOS":
        return "XK"
    return None


def norm(s):
    return re.sub(r"[^a-z]", "", (s or "").lower())


def rnd(x, n=2):
    return round(x, n)


def simplify_ring(ring, tol):
    """Radial-distance + rounding simplification, keeps the ring closed."""
    out = []
    last = None
    for x, y in ring:
        pt = [rnd(x), rnd(y)]
        if last is None or abs(pt[0] - last[0]) + abs(pt[1] - last[1]) >= tol:
            out.append(pt)
            last = pt
    if len(out) < 4:
        return None
    if out[0] != out[-1]:
        out.append(out[0])
    return out


def simplify_geom(g, tol=0.04):
    polys = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
    res = []
    for poly in polys:
        rings = [simplify_ring(r, tol) for r in poly]
        if rings[0] is None:
            continue
        res.append([r for r in rings if r])
    if not res:
        return None
    return {"type": "MultiPolygon", "coordinates": res}


def ring_area(r):
    a = 0
    for i in range(len(r) - 1):
        a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]
    return abs(a) / 2


def bbox_of(geom):
    """Bounding box of the largest polygons (ignores far-flung overseas bits)."""
    polys = geom["coordinates"]
    areas = [ring_area(p[0]) for p in polys]
    biggest = max(areas)
    main = polys[areas.index(biggest)][0]
    cx = sum(x for x, _ in main) / len(main)
    cy = sum(y for _, y in main) / len(main)
    xs, ys = [], []
    for p, a in zip(polys, areas):
        px = sum(x for x, _ in p[0]) / len(p[0])
        py = sum(y for _, y in p[0]) / len(p[0])
        near = abs(px - cx) < 40 and abs(py - cy) < 30
        if a >= biggest * 0.08 and (near or a >= biggest * 0.5):
            for x, y in p[0]:
                xs.append(x)
                ys.append(y)
    return [rnd(min(xs)), rnd(min(ys)), rnd(max(xs)), rnd(max(ys))]


def main():
    ne = load("ne/ne_50m_admin_0_countries.geojson")
    md = {c["cca2"]: c for c in load("countries.json")}
    a3to2 = {c["cca3"]: c["cca2"] for c in md.values()}
    places = load("ne/ne_10m_populated_places.geojson")["features"]

    # Swedish names of cities, by (country, english name)
    sv_city = {}
    for f in places:
        p = f["properties"]
        iso = p.get("ISO_A2")
        for nm in (p.get("NAME"), p.get("NAME_EN"), p.get("NAMEASCII")):
            if nm and p.get("NAME_SV"):
                sv_city[(iso, nm)] = p["NAME_SV"]

    countries = []
    features = []
    seen = set()
    for f in ne["features"]:
        p = f["properties"]
        code = code_of(p)
        if not code or code in seen or code not in md:
            continue
        m = md[code]
        if p["TYPE"] in ("Dependency", "Lease") and code not in ("GL", "PR", "HK"):
            # keep a few well-known territories, skip tiny dependencies
            if (p.get("POP_EST") or 0) < 200000:
                continue
        seen.add(code)
        geom = simplify_geom(f["geometry"])
        if not geom:
            continue
        cont = p["CONTINENT"]
        cont = CONTINENT_FIX.get(cont, cont)
        if code in ("RU",):
            cont = "Europe"
        if code in ("TR", "CY", "GE", "AM", "AZ", "KZ"):
            cont = "Asia" if code != "CY" else "Europe"
        cap_en = (m.get("capital") or [""])[0]
        cap_sv = sv_city.get((code, cap_en), cap_en)
        cap_ll = m.get("capitalInfo", {}).get("latlng") if isinstance(m.get("capitalInfo"), dict) else None
        name_en = p.get("NAME_EN") or m["name"]["common"]
        name_en = {"People's Republic of China": "China", "United States of America": "United States", "Republic of the Congo": "Republic of the Congo"}.get(name_en, name_en)
        name_sv = (m.get("translations", {}).get("swe", {}) or {}).get("common") or p.get("NAME_SV") or name_en
        pop = int(p.get("POP_EST") or 0)
        regions = [r for r, cs in REGIONS.items() if code in cs]
        labelrank = int(p.get("LABELRANK") or 6)
        if code in FAMOUS or pop >= 60_000_000 or code in REGIONS["Nordic"]:
            fame = 1
        elif labelrank <= 4 or pop >= 8_000_000 or code in EU:
            fame = 2
        else:
            fame = 3
        borders = sorted({a3to2[b] for b in m.get("borders", []) if b in a3to2})
        lat, lon = m.get("latlng", [p["LABEL_Y"], p["LABEL_X"]])
        countries.append({
            "code": code,
            "a3": m["cca3"],
            "name": {"en": name_en, "sv": name_sv},
            "official": {"en": m["name"]["official"], "sv": (m.get("translations", {}).get("swe", {}) or {}).get("official", "")},
            "capital": {"en": cap_en, "sv": cap_sv} if cap_en else None,
            "continent": cont,
            "subregion": p.get("SUBREGION") or m.get("subregion", ""),
            "regions": regions,
            "pop": pop,
            "areaKm2": int(m.get("area") or 0),
            "borders": borders,
            "landlocked": bool(m.get("landlocked")),
            "independent": bool(m.get("independent")),
            "lat": rnd(p["LABEL_Y"]),
            "lon": rnd(p["LABEL_X"]),
            "bbox": bbox_of(geom),
            "fame": fame,
        })
        features.append({"type": "Feature", "properties": {"code": code}, "geometry": geom})

    known = {c["code"] for c in countries}
    for c in countries:
        c["borders"] = [b for b in c["borders"] if b in known]

    # capitals' coordinates from Natural Earth
    caps = {}
    for f in places:
        p = f["properties"]
        if p.get("ADM0CAP") == 1 and p.get("ISO_A2") in known:
            caps.setdefault(p["ISO_A2"], []).append(p)
    for c in countries:
        cl = caps.get(c["code"], [])
        want = norm(c["capital"]["en"]) if c["capital"] else ""
        hit = [p for p in cl if want in (norm(p.get("NAME")), norm(p.get("NAME_EN")), norm(p.get("NAMEASCII")))]
        if not hit and want:
            hit = [f["properties"] for f in places if f["properties"].get("ISO_A2") == c["code"]
                   and want in (norm(f["properties"].get("NAME")), norm(f["properties"].get("NAME_EN")), norm(f["properties"].get("NAMEASCII")))]
        if not hit:
            hit = cl
        if hit:
            c["capLat"], c["capLon"] = rnd(hit[0]["LATITUDE"], 3), rnd(hit[0]["LONGITUDE"], 3)

    # cities
    per_country = {}
    for f in places:
        p = f["properties"]
        iso = p.get("ISO_A2")
        if iso not in known:
            continue
        pop = int(p.get("POP_MAX") or 0)
        if pop <= 0:
            continue
        per_country.setdefault(iso, []).append(p)
    cities = []
    for iso, lst in per_country.items():
        lst.sort(key=lambda p: -int(p["POP_MAX"]))
        names = set()
        for i, p in enumerate(lst):
            pop = int(p["POP_MAX"])
            keep = i < 12 or pop >= 300_000 or (iso in REGIONS["Nordic"] and pop >= 15_000)
            if not keep:
                continue
            en = p.get("NAME_EN") or p["NAME"]
            if en in names:
                continue
            names.add(en)
            cities.append({
                "name": {"en": en, "sv": p.get("NAME_SV") or en},
                "country": iso,
                "lat": rnd(p["LATITUDE"], 3),
                "lon": rnd(p["LONGITUDE"], 3),
                "pop": pop,
                "capital": p.get("ADM0CAP") == 1,
                "world": p.get("WORLDCITY") == 1 or p.get("MEGACITY") == 1,
                "rank": int(p.get("SCALERANK") or 10),
            })

    countries.sort(key=lambda c: c["code"])
    cities.sort(key=lambda c: (c["country"], -c["pop"]))
    with open(os.path.join(ROOT, "internal/data/countries.json"), "w", encoding="utf-8") as f:
        json.dump(countries, f, ensure_ascii=False, indent=0)
    with open(os.path.join(ROOT, "internal/data/cities.json"), "w", encoding="utf-8") as f:
        json.dump(cities, f, ensure_ascii=False, indent=0)
    with open(os.path.join(ROOT, "web/data/countries.geojson"), "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "features": features}, f, separators=(",", ":"))
    print(f"{len(countries)} countries, {len(cities)} cities")


if __name__ == "__main__":
    main()
