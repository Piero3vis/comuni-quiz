#!/usr/bin/env python3
"""Genera data/water.json: laghi e fiumi principali (Natural Earth 10m, pubblico dominio) per lo strato "acqua" della mappa.

  lk   laghi: un'unica stringa di path (stesso formato di map.json: M assoluto, poi l relativi, z)
  rv   fiumi maggiori (scalerank <= 8, file rivers_lake_centerlines), path aperti
  rv2  fiumi minori (supplemento europeo, scalerank >= 9)
  isl  indici dei comuni interamente dentro un lago (Monte Isola): app.js li ridisegna sopra l'acqua

Si scelgono le geometrie che hanno almeno un vertice in Italia (poligono ITA di Natural Earth), mai per nome:
alcuni nomi di Natural Earth sono sbagliati (ne_10m_lakes chiama "Lago di Como" il Maggiore). Il resto fuori
dall'Italia lo nasconde app.js ritagliando sull'unione dei comuni. Un lago presente in due file si tiene una volta sola.
Va rieseguito dopo ogni rigenerazione di data/map.json (solo per isl).

Requisiti: Python 3.9+, solo libreria standard.
Uso:  python3 scripts/build_water.py [--out data/water.json]
"""
import argparse
import json
import math
import re
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "scripts" / "cache"
BASE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_{}.geojson"
SCALE = 800
K = math.cos(math.radians(41.9))  # stessa proiezione di build_data.py


def load(name):
    dest = CACHE / f"ne_{name}.geojson"
    if not dest.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        print(f"scarico {BASE.format(name)}")
        urllib.request.urlretrieve(BASE.format(name), dest)
    return json.loads(dest.read_text(encoding="utf-8"))["features"]


def project(c):
    return (round(c[0] * K * SCALE), round(-c[1] * SCALE))


def encode(pts, closed):
    q = [pts[0]]
    for a in pts[1:]:
        if a != q[-1]:
            q.append(a)
    if len(q) < (3 if closed else 2):
        return ""
    rel, (px, py) = [], q[0]
    for x, y in q[1:]:
        rel.append(f"{x - px} {y - py}")
        px, py = x, y
    return f"M{q[0][0]} {q[0][1]}l" + " ".join(rel) + ("z" if closed else "")


def inside(pt, ring):
    x, y, c = pt[0], pt[1], False
    for i in range(len(ring)):
        (x1, y1), (x2, y2) = ring[i - 1], ring[i]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


def polys(geom):
    if geom["type"] == "Polygon":
        return [geom["coordinates"]]
    if geom["type"] == "MultiPolygon":
        return geom["coordinates"]
    return []


def lines(geom):
    if geom["type"] == "LineString":
        return [geom["coordinates"]]
    if geom["type"] == "MultiLineString":
        return geom["coordinates"]
    return []


def bbox(pts):
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return min(xs), min(ys), max(xs), max(ys)


def overlap(a, b):
    w = min(a[2], b[2]) - max(a[0], b[0])
    h = min(a[3], b[3]) - max(a[1], b[1])
    if w <= 0 or h <= 0:
        return 0
    return w * h / min((a[2] - a[0]) * (a[3] - a[1]), (b[2] - b[0]) * (b[3] - b[1]))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=str(ROOT / "data" / "water.json"))
    args = ap.parse_args()

    ita = [p[0] for f in json.loads((CACHE / "ne.geojson").read_text(encoding="utf-8"))["features"]
           if f["properties"].get("ADM0_A3") == "ITA" for p in polys(f["geometry"])]
    ita_bb = [bbox(r) for r in ita]

    def in_italy(pts):
        return any(any(b[0] <= p[0] <= b[2] and b[1] <= p[1] <= b[3] and inside(p, r) for r, b in zip(ita, ita_bb))
                   for p in pts)

    # laghi: prima ne_10m_lakes, poi il supplemento europeo senza i doppioni (riquadri sovrapposti per oltre meta')
    lakes = []
    for name in ("lakes", "lakes_europe"):
        for f in load(name):
            if not f["geometry"]:
                continue
            for poly in polys(f["geometry"]):
                if not in_italy(poly[0]):
                    continue
                b = bbox(poly[0])
                if any(overlap(b, bbox(o[0])) > 0.5 for o in lakes):
                    continue
                lakes.append(poly)
    lk = "".join(encode([project(c) for c in ring], True) for poly in lakes for ring in poly)

    rv, rv2 = [], []
    for name, out in (("rivers_lake_centerlines", rv), ("rivers_europe", rv2)):
        for f in load(name):
            if not f["geometry"] or f["properties"].get("featurecla") == "Lake Centerline":
                continue
            for ln in lines(f["geometry"]):
                if in_italy(ln):
                    s = encode([project(c) for c in ln], False)
                    if s:
                        out.append(s)

    # comuni interamente dentro un lago (tutti i vertici): senza buco nel poligono del lago verrebbero coperti
    D = json.loads((ROOT / "data" / "map.json").read_text(encoding="utf-8"))
    lake_rings = [[project(c) for c in poly[0]] for poly in lakes]
    lake_bb = [bbox(r) for r in lake_rings]
    isl = []
    for i, d in enumerate(D["d"]):
        pts = []
        for seg in filter(None, d.split("z")):
            m = re.match(r"^M(-?\d+) (-?\d+)l?(.*)$", seg)
            x, y = int(m[1]), int(m[2])
            pts.append((x, y))
            v = list(map(int, m[3].split())) if m[3].strip() else []
            for k in range(0, len(v) - 1, 2):
                x, y = x + v[k], y + v[k + 1]
                pts.append((x, y))
        b = bbox(pts)
        for r, lb in zip(lake_rings, lake_bb):
            if lb[0] <= b[0] and lb[1] <= b[1] and b[2] <= lb[2] and b[3] <= lb[3] and all(inside(p, r) for p in pts):
                isl.append(i)
                break

    out = {"fonte": "Natural Earth 10m (pubblico dominio)", "lk": lk, "rv": rv, "rv2": rv2, "isl": isl}
    Path(args.out).write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{args.out}: {len(lakes)} laghi, {len(rv)} + {len(rv2)} fiumi, isole lacustri {[D['n'][i] for i in isl]}, "
          f"{Path(args.out).stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
