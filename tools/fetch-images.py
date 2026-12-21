#!/usr/bin/env python3
"""Fetch photos for the quiz from Wikipedia / Wikimedia Commons.

For every curated item with a "wiki" title (landmarks, animals, foods, the
photo set in pictures.json and the items_*.json entries marked "photo") the lead image of the English Wikipedia article
is looked up, its author and licence are read from Commons, a ~560 px wide
copy is saved as WebP in web/img/<dir>/<id>.webp, and the attribution goes to
web/data/credits.json (keyed "<dir>/<id>").

Only freely licensed images (CC0, public domain, CC BY, CC BY-SA) are kept.
Existing images are skipped, so the script can be re-run to fill gaps. An
item may name a Commons file in "image" to use instead of the lead image.

The Wikimedia APIs rate-limit hard, so lookups are batched (50 titles per
request) and every 429 is answered by waiting as long as Retry-After asks.

Usage: python3 tools/fetch-images.py [--force] [--only landmarks|animals|food|pictures|items] [--ids a,b] [--missing]

--missing only lists the items that have no photo yet (with their Wikipedia
title), without contacting any server. A photo can also be added by hand:
save it as web/img/<dir>/<id>.webp (or .jpg/.png, about 560 px wide) and add
its author, licence, licence URL and Commons page to web/data/credits.json
under "<dir>/<id>".
Needs Pillow (pip install pillow).
"""
import argparse
import glob
import html
import io
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CURATED = os.path.join(ROOT, "internal", "data", "curated")
WEB = os.path.join(ROOT, "web")
SETS = [("landmarks", "landmarks.json"), ("animals", "animals.json"), ("food", "foods.json"), ("pictures", "pictures.json"), ("items", "items_*.json")]
UA = "quiz-image-fetch/1.0 (open-source geography quiz; low volume)"
WIDTH = 560
BUCKET = 960  # an allowed Wikimedia thumbnail width (https://w.wiki/GHai), scaled down locally
FREE = re.compile(r"^(cc0|public domain|pd\b|pd-|cc[ -]by(-sa)?([ -]\d|$)|attribution|no restrictions|fal\b|free art|kogl type 1|copyrighted free use)", re.I)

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
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (429, 502, 503, 504):
                ra = e.headers.get("Retry-After", "")
                wait = int(ra) + 2 if ra.isdigit() else delay
                print(f"    {e.code} from {urllib.parse.urlsplit(url).hostname}, waiting {wait}s", file=sys.stderr, flush=True)
                time.sleep(wait)
                delay = min(delay * 2, 240)
                continue
            if e.code == 404:
                return None
            raise
        except (urllib.error.URLError, TimeoutError) as e:
            print(f"    {e}, waiting {delay}s", file=sys.stderr, flush=True)
            time.sleep(delay)
            delay = min(delay * 2, 240)
    raise RuntimeError(f"giving up on {url}")


def api(host, params):
    params = {**params, "format": "json", "formatversion": "2"}
    return json.loads(get(f"https://{host}/w/api.php?" + urllib.parse.urlencode(params)))


def strip(s):
    s = re.sub(r"<[^>]+>", " ", s or "")
    return re.sub(r"\s+", " ", html.unescape(s)).strip()


def lead_images(titles):
    """Wikipedia title -> Commons file name of the article's lead image."""
    out = {}
    for i in range(0, len(titles), 50):
        chunk = titles[i:i + 50]
        r = api("en.wikipedia.org", {"action": "query", "prop": "pageimages", "piprop": "name", "redirects": "1", "titles": "|".join(chunk)})
        q = r.get("query", {})
        back = {}  # resolved title -> requested title
        for n in q.get("normalized", []) + q.get("redirects", []):
            back[n["to"]] = back.get(n["from"], n["from"])
        for p in q.get("pages", []):
            if "pageimage" in p:
                t = p["title"]
                seen = set()
                while t in back and t not in seen:
                    seen.add(t)
                    t = back[t]
                out[t] = p["pageimage"]
                out[p["title"]] = p["pageimage"]
    return out


def image_info(files):
    """Commons file name -> {thumb, artist, license, licenseUrl, page}."""
    out = {}
    for i in range(0, len(files), 50):
        chunk = files[i:i + 50]
        r = api("commons.wikimedia.org", {"action": "query", "prop": "imageinfo", "iiprop": "url|extmetadata", "iiurlwidth": str(BUCKET),
                                          "iiextmetadatafilter": "Artist|LicenseShortName|LicenseUrl", "titles": "|".join("File:" + f for f in chunk)})
        for p in r.get("query", {}).get("pages", []):
            ii = (p.get("imageinfo") or [None])[0]
            if not ii:
                continue  # not on Commons: a local, usually non-free, upload
            m = ii.get("extmetadata") or {}
            if not isinstance(m, dict):
                m = {}
            name = p["title"].split(":", 1)[1].replace(" ", "_")
            out[name] = {
                "thumb": ii.get("thumburl") or ii.get("url"),
                "artist": strip(m.get("Artist", {}).get("value"))[:120] or "Unknown",
                "license": strip(m.get("LicenseShortName", {}).get("value")),
                "licenseUrl": strip(m.get("LicenseUrl", {}).get("value")),
                "page": ii.get("descriptionurl", ""),
            }
    return out


def save(raw, path):
    from PIL import Image  # noqa: E402
    im = Image.open(io.BytesIO(raw))
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        bg = Image.new("RGBA", im.size, (255, 255, 255, 255))
        im = Image.alpha_composite(bg, im)
    im = im.convert("RGB")
    if im.width > WIDTH:
        im = im.resize((WIDTH, round(im.height * WIDTH / im.width)), Image.LANCZOS)
    if im.height > WIDTH * 1.25:  # keep very tall pictures from taking over the screen
        im = im.resize((round(im.width * WIDTH * 1.25 / im.height), round(WIDTH * 1.25)), Image.LANCZOS)
    im.save(path, "WEBP", quality=76, method=6)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--only")
    ap.add_argument("--ids")
    ap.add_argument("--missing", action="store_true")
    a = ap.parse_args()

    ids = set(a.ids.split(",")) if a.ids else None
    cpath = os.path.join(WEB, "data", "credits.json")
    credits = json.load(open(cpath, encoding="utf-8")) if os.path.exists(cpath) else {}
    todo = []  # (dir, item)
    for d, fname in SETS:
        if a.only and a.only != d:
            continue
        entries = []
        for path in sorted(glob.glob(os.path.join(CURATED, fname))):
            entries += json.load(open(path, encoding="utf-8"))
        if not entries:
            continue
        os.makedirs(os.path.join(WEB, "img", d), exist_ok=True)
        for x in entries:
            if not x.get("wiki") or (ids is not None and x["id"] not in ids):
                continue
            if d == "items" and not x.get("photo"):  # only items that are asked with a photo
                continue
            have = any(os.path.exists(os.path.join(WEB, "img", d, x["id"] + e)) for e in (".webp", ".jpg", ".png"))
            # a photo is replaced when the item names a different Commons file than the one credited
            page = urllib.parse.unquote((credits.get(f"{d}/{x['id']}") or {}).get("page", "")).replace(" ", "_")
            changed = have and x.get("image") and not page.endswith("File:" + x["image"].replace(" ", "_"))
            if a.force or not have or changed:
                todo.append((d, x))
    if a.missing:
        for d, x in todo:
            print(f"{d}/{x['id']}\t{x['wiki']}")
        print(f"{len(todo)} without a photo or with a new photo chosen", file=sys.stderr)
        return
    print(f"{len(todo)} to fetch", flush=True)
    if not todo:
        return
    # lookups are cached (in the git-ignored bin/), so a re-run after a
    # failure does not have to queue behind the rate limit again
    cache_path = os.path.join(ROOT, "bin", "fetch-images-cache.json")
    cache = json.load(open(cache_path, encoding="utf-8")) if os.path.exists(cache_path) else {"leads": {}, "infos": {}}

    def keep():
        os.makedirs(os.path.dirname(cache_path), exist_ok=True)
        json.dump(cache, open(cache_path, "w", encoding="utf-8"))

    want = sorted({x["wiki"] for _, x in todo if not x.get("image")} - set(cache["leads"]))
    if want:
        found = lead_images(want)
        for w in want:
            cache["leads"][w] = found.get(w) or found.get(w.replace("_", " ")) or ""
        keep()
    leads = cache["leads"]
    pinned = {x["image"].replace(" ", "_") for _, x in todo if x.get("image")}
    files = sorted(({f.replace(" ", "_") for f in leads.values() if f} | pinned) - set(cache["infos"]))
    if files:
        found = image_info(files)
        for f in files:
            cache["infos"][f] = found.get(f)
        keep()
    infos = {k: v for k, v in cache["infos"].items() if v}
    print(f"{len(leads)} lead images, {len(infos)} on Commons", flush=True)
    total = 0
    for d, x in todo:
        # an item can name its Commons file ("image") when the article's lead
        # image is not free or not a good picture of the subject
        f = x.get("image") or leads.get(x["wiki"]) or leads.get(x["wiki"].replace("_", " "))
        info = infos.get((f or "").replace(" ", "_"))
        if not info or not info["thumb"]:
            print(f"  - {d}/{x['id']}: no Commons image")
            continue
        if not FREE.search(info["license"]):
            print(f"  - {d}/{x['id']}: skipped, licence {info['license']!r}")
            continue
        try:
            raw = get(info["thumb"], pause=0.3)
            save(raw, os.path.join(WEB, "img", d, x["id"] + ".webp"))
        except Exception as e:  # noqa: BLE001
            print(f"  - {d}/{x['id']}: {e}")
            continue
        credits[f"{d}/{x['id']}"] = {k: info[k] for k in ("artist", "license", "licenseUrl", "page")}
        total += 1
        print(f"  + {d}/{x['id']} ({info['license']})", flush=True)
        # saved after every photo, so a stopped run never leaves a photo without its credit
        json.dump(credits, open(cpath, "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True)
    json.dump(credits, open(cpath, "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True)
    print(f"done: {total} new images")


if __name__ == "__main__":
    main()
