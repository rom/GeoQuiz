#!/usr/bin/env python3
"""Fetch photos for landmarks, animals and foods from Wikipedia/Wikimedia Commons.

For every curated item with a "wiki" title, the lead image of the English
Wikipedia article is looked up, its author and licence are read from Commons,
a ~560 px thumbnail is downloaded and saved as WebP in
web/img/{landmarks,animals,food}/<id>.webp, and the attribution is written to
web/data/credits.json (keyed "landmarks/<id>" and so on).

Only freely licensed images (CC0, public domain, CC BY, CC BY-SA) are kept.
Existing images are skipped, so the script can be re-run to fill gaps.

Usage: python3 tools/fetch-images.py [--force] [--only landmarks|animals|food]
Needs Pillow (pip install pillow).
"""
import argparse
import html
import io
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CURATED = os.path.join(ROOT, "internal", "data", "curated")
WEB = os.path.join(ROOT, "web")
SETS = [("landmarks", "landmarks.json"), ("animals", "animals.json"), ("food", "foods.json")]
UA = "quiz-image-fetch/1.0 (open-source geography quiz; low volume)"
WIDTH = 560
FREE = re.compile(r"^(cc0|public domain|pd|cc[ -]by(-sa)?[ -]?\d|cc[ -]by(-sa)?$|cc-by|attribution)", re.I)


def get(url, binary=False, tries=6):
    delay = 5
    for _ in range(tries):
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                data = r.read()
                return data if binary else json.loads(data)
        except urllib.error.HTTPError as e:
            if e.code in (429, 503):
                print(f"  rate limited, waiting {delay}s", file=sys.stderr)
                time.sleep(delay)
                delay = min(delay * 2, 300)
                continue
            raise
    raise RuntimeError(f"giving up on {url}")


def api(host, params):
    params = {**params, "format": "json", "formatversion": "2"}
    return get(f"https://{host}/w/api.php?" + urllib.parse.urlencode(params))


def lead_images(titles):
    """wiki title -> Commons file name of the article's lead image."""
    out = {}
    for i in range(0, len(titles), 50):
        chunk = titles[i:i + 50]
        r = api("en.wikipedia.org", {"action": "query", "prop": "pageimages", "piprop": "name", "redirects": "1", "titles": "|".join(chunk)})
        q = r.get("query", {})
        back = {}
        for n in q.get("normalized", []):
            back[n["to"]] = back.get(n["from"], n["from"])
        for n in q.get("redirects", []):
            back[n["to"]] = back.get(n["from"], n["from"])
        for p in q.get("pages", []):
            if "pageimage" in p:
                t = p["title"]
                while t in back and back[t] != t:
                    t = back[t]
                out[t] = p["pageimage"]
        time.sleep(1)
    return out


def strip(s):
    s = re.sub(r"<[^>]+>", "", s or "")
    return html.unescape(s).strip()


def image_info(files):
    """file name -> {thumb, artist, license, licenseUrl, page}."""
    out = {}
    for i in range(0, len(files), 50):
        chunk = files[i:i + 50]
        r = api("commons.wikimedia.org", {"action": "query", "prop": "imageinfo", "iiprop": "url|extmetadata", "iiurlwidth": str(WIDTH),
                                          "titles": "|".join("File:" + f for f in chunk)})
        for p in r.get("query", {}).get("pages", []):
            ii = (p.get("imageinfo") or [None])[0]
            if not ii:
                continue
            m = ii.get("extmetadata", {})
            name = p["title"].split(":", 1)[1].replace(" ", "_")
            out[name] = {
                "thumb": ii.get("thumburl") or ii.get("url"),
                "artist": strip(m.get("Artist", {}).get("value"))[:120] or "Unknown",
                "license": strip(m.get("LicenseShortName", {}).get("value")),
                "licenseUrl": strip(m.get("LicenseUrl", {}).get("value")),
                "page": ii.get("descriptionurl", ""),
            }
        time.sleep(1)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--only")
    a = ap.parse_args()
    from PIL import Image  # noqa: E402

    cpath = os.path.join(WEB, "data", "credits.json")
    credits = json.load(open(cpath)) if os.path.exists(cpath) else {}
    for d, fname in SETS:
        if a.only and a.only != d:
            continue
        items = json.load(open(os.path.join(CURATED, fname), encoding="utf-8"))
        os.makedirs(os.path.join(WEB, "img", d), exist_ok=True)
        todo = [x for x in items if x.get("wiki") and (a.force or not os.path.exists(os.path.join(WEB, "img", d, x["id"] + ".webp")))]
        print(f"{d}: {len(todo)} to fetch")
        if not todo:
            continue
        leads = lead_images([x["wiki"] for x in todo])
        infos = image_info(sorted({f for f in leads.values()}))
        for x in todo:
            f = leads.get(x["wiki"]) or leads.get(x["wiki"].replace("_", " "))
            info = infos.get((f or "").replace(" ", "_"))
            if not info or not info["thumb"]:
                print(f"  - {x['id']}: no image")
                continue
            if not FREE.search(info["license"]):
                print(f"  - {x['id']}: skipped, licence {info['license']!r}")
                continue
            try:
                raw = get(info["thumb"], binary=True)
                im = Image.open(io.BytesIO(raw))
                im = im.convert("RGB")
                if im.width > WIDTH:
                    im = im.resize((WIDTH, round(im.height * WIDTH / im.width)), Image.LANCZOS)
                im.save(os.path.join(WEB, "img", d, x["id"] + ".webp"), "WEBP", quality=78, method=6)
            except Exception as e:  # noqa: BLE001
                print(f"  - {x['id']}: {e}")
                continue
            credits[f"{d}/{x['id']}"] = {k: info[k] for k in ("artist", "license", "licenseUrl", "page")}
            print(f"  + {x['id']} ({info['license']})")
            time.sleep(0.5)
        json.dump(credits, open(cpath, "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True)


if __name__ == "__main__":
    main()
