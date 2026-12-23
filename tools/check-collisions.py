#!/usr/bin/env python3
"""Détecte les pièces du modèle 3D qui se chevauchent.
Usage : python3 tools/check-collisions.py [site/data/<id>/model]   (défaut : redhat-fedora)
Une pièce occupe une case quand le centre de la case tombe dans sa forme vue de dessus (polygones de
site/js/lego3d.js), sur toute sa hauteur. Ignorés : step_plate (marche d'escalier), axle, et la plaque
verticale des équerres (seule leur base compte)."""
import json, math, os, sys

M = (sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'data', 'redhat-fedora', 'model')) + '/'
FILES = json.load(open(M + 'index.json'))['files']
H = {'brick': 3, 'plate': 1, 'tile': 1, 'corner_brick': 3, 'corner_plate': 1, 'round_brick': 3, 'round_plate': 1, 'round_plate_hole': 1,
     'round_tile': 1, 'jumper': 1, 'inv_slope': 3, 'slope': 3, 'curved_brick': 10, 'bracket': 1}

def arc(cx, cz, r, a0, a1, n=16):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cz + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]

POLYS = {  # identiques à POLYS dans site/js/lego3d.js
    'wedge 2x4': [(0, 0), (2, 1), (2, 3), (0, 4)],
    'wedge_l 2x2': [(0, 0), (2, 0), (2, 1), (0, 2)],
    'wedge_r 2x2': [(0, 0), (2, 0), (2, 2), (0, 1)],
    'wedge_l 2x4': [(0, 0), (0, 4), (2, 4)],
    'wedge_r 2x4': [(2, 0), (2, 4), (0, 4)],
    'quarter_tile 1x1': [(0, 0)] + arc(0, 0, 1, 0, 90),
    'tile_cut 2x2': [(2, 0)] + arc(2, 2, 1, 270, 180) + [(0, 2)] + arc(0, 0, 1, 90, 0),
    'round_corner 3x3': [(3, 3)] + arc(3, 3, 3, 180, 270),
    'round_corner_ring 3x3': arc(3, 3, 3, 180, 270) + arc(3, 3, 2.42, 270, 180),
    'macaroni_tile 2x2': arc(2, 2, 2, 180, 270) + arc(2, 2, 1, 270, 180),
    'corner_brick 2x2': [(0, 0), (2, 0), (2, 1), (1, 1), (1, 2), (0, 2)],
    'corner_plate 2x2': [(0, 0), (2, 0), (2, 1), (1, 1), (1, 2), (0, 2)],
}
DIMS = {'bracket 1x2': (1, 1.4), 'curved_brick 1x4': (1, 1.6)}

def inside(poly, x, z):
    c = False
    for i in range(len(poly)):
        (x1, z1), (x2, z2) = poly[i], poly[i - 1]
        if (z1 > z) != (z2 > z) and x < x1 + (z - z1) * (x2 - x1) / (z2 - z1):
            c = not c
    return c

def shape(pid):
    """(w, l, h, test(x, z) en repère local)"""
    kind, size = pid.split(' ')
    if pid in DIMS:
        w, l = DIMS[pid]
    else:
        d = size.split('x'); w, l = int(d[0]), int(d[1])
    d = size.split('x')
    h = H.get(kind, 1) * (int(d[2]) if len(d) > 2 else 1)
    if pid in POLYS:
        return w, l, h, lambda x, z, p=POLYS[pid]: inside(p, x, z)
    if kind.startswith('round'):
        return w, l, h, lambda x, z: (x - w / 2) ** 2 + (z - l / 2) ** 2 <= (w / 2) ** 2
    if kind == 'bracket':
        return w, l, h, lambda x, z: 0.4 <= z <= 1.4
    return w, l, h, lambda x, z: 0 <= x <= w and 0 <= z <= l

def cells(p):
    k = p['part'].split(' ')[0]
    if k in ('axle', 'step_plate'):
        return []
    w, l, h, test = shape(p['part'])
    rot = p.get('rot', 0) % 360
    rw, rl = (w, l) if rot in (0, 180) else (l, w)
    x0, y0, z0 = p['pos']
    out = []
    for i in range(math.floor(x0), math.ceil(x0 + rw)):
        for j in range(math.floor(z0), math.ceil(z0 + rl)):
            # centre de la case, ramené dans le repère local de la pièce (inverse de la rotation de lego3d.js)
            u, v = i + 0.5 - x0, j + 0.5 - z0
            if rot == 90: u, v = v, rw - u
            elif rot == 180: u, v = rw - u, rl - v
            elif rot == 270: u, v = rl - v, u
            if p.get('flip'): v = l - v
            if 0 < u < w and 0 < v < l and test(u, v):
                out += [(i, y0 + t, j) for t in range(h)]
    return out

occ = {}; col = []
for f in FILES:
    d = json.load(open(M + f)); sub = d.get('submodel', '')  # chaque sous-modèle a son propre repère
    for p in d.get('parts', []):
        tag = (f, p['step'], p['part'], tuple(p['pos']))
        for c in cells(p):
            c = (sub,) + c
            if c in occ: col.append((occ[c], tag, c))
            else: occ[c] = tag
seen = set()
for a, b, c in col:
    if (a, b) in seen: continue
    seen.add((a, b)); print(a, '<->', b)
print(len(seen), 'paires en collision')
