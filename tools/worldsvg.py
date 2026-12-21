#!/usr/bin/env python3
"""Generate web/img/world-mini.svg (equirectangular land silhouette, two copies
side by side so it can scroll seamlessly) from Natural Earth 1:110m."""
import json, sys, os
src = sys.argv[1]
d = json.load(open(src))
paths = []
for f in d['features']:
    g = f['geometry']
    polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    for p in polys:
        ring = p[0]
        pts = ' '.join(f"{x+180:.1f},{90-y:.1f}" for x, y in ring[::1])
        paths.append('M' + pts.replace(' ', 'L') + 'Z')
d1 = ''.join(paths)
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 180" preserveAspectRatio="none"><g fill="#7cc576" stroke="#3f7f3a" stroke-width=".4"><path d="{d1}"/><path transform="translate(360 0)" d="{d1}"/></g></svg>'''
open(os.path.join(os.path.dirname(__file__), '..', 'web/img/world-mini.svg'), 'w').write(svg)
print(len(svg))
