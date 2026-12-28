#!/usr/bin/env python3
"""Genera data/quartieri/<città>.json per quartieri.html (solo libreria standard).

Fonti, scaricate una volta in scripts/cache/ (cancellare il file per riscaricarlo):
- Milano: gli 88 NIL del PGT 2030, Comune di Milano, CC BY 4.0 (GeoJSON in WGS84).
- Roma: toponomastica (rioni, quartieri, suburbi, zone dell'Agro), relazioni boundary=place di OpenStreetMap, ODbL.
- Napoli: le 10 municipalità (admin_level 10) di OpenStreetMap, ODbL; i 30 quartieri non hanno confini aperti.
Comune e confinanti vengono da data/map.json e data/geo.json: rieseguire dopo averli rigenerati (nb[].i sono indici di map.json).
"""
import json
import math
import re
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "scripts" / "cache"
OUT = ROOT / "data" / "quartieri"
K = math.cos(math.radians(41.9))  # stessa proiezione di build_data.py
S = 800  # le zone restano in virgola mobile (2 decimali, ~1 m)
EPS = 0.02  # tolleranza di semplificazione, ~3 m

MILANO_URL = ("https://dati.comune.milano.it/dataset/e8e765fc-d882-40b8-95d8-16ff3d39eb7c/resource/"
              "9c4e0776-56fc-4f3d-8a90-f4992a3be426/download/ds964_nil_wm.geojson")
OVERPASS = "https://overpass-api.de/api/interpreter"
QUERY = {
    "roma": '[out:json][timeout:180];area["name"="Roma"]["admin_level"="8"]->.a;'
            'rel(area.a)["boundary"="place"]["place"~"^(quarter|suburb)$"];out geom;',
    "napoli": '[out:json][timeout:180];area["name"="Napoli"]["admin_level"="8"]->.a;'
              'rel(area.a)["boundary"="administrative"]["admin_level"="10"];out geom;',
}
OSM = ('Confini: © <a href="https://www.openstreetmap.org/copyright">contributori di OpenStreetMap</a>, licenza ODbL; semplificati. '
       'Comuni confinanti: © ISTAT via openpolis, CC BY 4.0.')
UA = {"User-Agent": "comuni-quiz-build/1.0"}

M = json.loads((ROOT / "data" / "map.json").read_text(encoding="utf-8"))
G = json.loads((ROOT / "data" / "geo.json").read_text(encoding="utf-8"))


def fetch(name, url, data=None):
    dest = CACHE / name
    if not dest.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        print(f"scarico {name}")
        req = urllib.request.Request(url, data=data, headers=UA)
        with urllib.request.urlopen(req, timeout=300) as r:
            dest.write_bytes(r.read())
    return json.loads(dest.read_text(encoding="utf-8"))


def overpass(key):
    body = urllib.parse.urlencode({"data": QUERY[key]}).encode()
    return fetch(f"quartieri_{key}.json", OVERPASS, body)["elements"]


# ---- geometria ----
def proj(lon, lat):
    return (lon * K * S, -lat * S)


def dp(pts, eps):
    """Douglas-Peucker."""
    if len(pts) < 3:
        return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]
    dx, dy = x2 - x1, y2 - y1
    L = math.hypot(dx, dy) or 1e-12
    dmax, idx = 0, 0
    for i in range(1, len(pts) - 1):
        d = abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / L
        if d > dmax:
            dmax, idx = d, i
    if dmax <= eps:
        return [pts[0], pts[-1]]
    return dp(pts[: idx + 1], eps)[:-1] + dp(pts[idx:], eps)


def path(rings):
    """Anelli proiettati -> path SVG assoluto; un anello chiuso si semplifica in due metà (estremi coincidenti)."""
    s = []
    for p in rings:
        h = len(p) // 2
        p = dp(p[: h + 1], EPS)[:-1] + dp(p[h:], EPS)
        if len(p) >= 4:
            s.append("M" + " ".join(f"{x:.2f} {y:.2f}" for x, y in p) + "z")
    return "".join(s)


def area_centroid(ring):
    a = cx = cy = 0
    for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
        f = x1 * y2 - x2 * y1
        a += f
        cx += (x1 + x2) * f
        cy += (y1 + y2) * f
    return [round(cx / (3 * a), 2), round(cy / (3 * a), 2)], abs(a / 2)


def zone(zid, n, parts, alias, rings, outer):
    """outer: gli anelli esterni, il centro è quello del più grande (serve ai colori)."""
    c, a = max((area_centroid(r) for r in outer), key=lambda t: t[1])
    return {"id": zid, "n": n, "parts": parts, "alias": alias, "d": path(rings), "c": c, "a": round(a, 3)}


def rings_of(rel):
    """Unisce le vie dei membri outer/inner di una relazione OSM in anelli chiusi (coordinate proiettate)."""
    out = []
    for role in ("outer", "inner"):
        segs = [[proj(p["lon"], p["lat"]) for p in m["geometry"]] for m in rel["members"]
                if m["type"] == "way" and m.get("role", "outer") in ((role, "") if role == "outer" else (role,)) and m.get("geometry")]
        while segs:
            ring = segs.pop(0)
            while ring[0] != ring[-1] and segs:
                for k, s in enumerate(segs):
                    if s[0] == ring[-1]:
                        ring += s[1:]
                    elif s[-1] == ring[-1]:
                        ring += s[::-1][1:]
                    elif s[-1] == ring[0]:
                        ring = s[:-1] + ring
                    elif s[0] == ring[0]:
                        ring = s[::-1][:-1] + ring
                    else:
                        continue
                    segs.pop(k)
                    break
                else:
                    break
            if len(ring) > 3:
                out.append(ring)
    return out


def osm_zone(rel, n, parts, alias):
    rings = rings_of(rel)
    return zone(rel["id"], n, parts, alias, rings, rings)


def neighbours(name):
    i = M["n"].index(name)
    nb = {i + d for d in G["nb"][i]} | {j for j, ds in enumerate(G["nb"]) if i - j in ds}
    return i, [{"n": M["n"][j], "d": M["d"][j], "i": j, "r": M["r"][j]} for j in sorted(nb)]


def write(key, city, unit, sub, note, zones):
    i, nb = neighbours(city)
    zones.sort(key=lambda z: z["n"])
    out = {"city": city, "r": M["r"][i], "unit": unit, "sub": sub, "note": note, "comune": M["d"][i], "nb": nb, "nil": zones}
    OUT.mkdir(parents=True, exist_ok=True)
    dest = OUT / f"{key}.json"
    dest.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{key}: {len(zones)} {unit}, {len(nb)} confinanti, {round(dest.stat().st_size / 1024)} KB")


# ---- Milano: NIL ----
SMALL = {"di", "del", "della", "dei", "delle", "il", "in", "sul", "sulla", "a", "e", "degli"}
# nomi che la gente usa e che il PGT non scrive
MALIAS = {"TRE TORRI": ["CityLife", "City Life"], "PORTA TICINESE - CONCA DEL NAVIGLIO": ["Navigli", "Darsena"],
          "SARPI": ["Chinatown", "Paolo Sarpi"], "DUOMO": ["Centro", "San Babila"], "PORTA GARIBALDI - PORTA NUOVA": ["Garibaldi", "Gae Aulenti"],
          "STADIO - IPPODROMI": ["San Siro Stadio", "Meazza"], "QT 8": ["QT8", "Quartiere Tognazzi"],
          "XXII MARZO": ["Ventidue Marzo", "22 Marzo"], "PARCO BOSCO IN CITTA'": ["Boscoincittà"], "CITTA' STUDI": ["Città Studi"],
          "STAZIONE CENTRALE - PONTE SEVESO": ["Centrale"], "LORETO - CASORETTO - NOLO": ["NoLo"]}


def nice(part):
    """«P.TA ROMANA» -> «Porta Romana», «Q.RE GALLARATESE» -> «Quartiere Gallaratese»."""
    part = part.strip()
    part = re.sub(r"^Q\.RE\s+", "QUARTIERE ", part)
    part = re.sub(r"\bP\.TA\b|^PTA\b", "PORTA", part)
    part = re.sub(r"\bS\.\s*", "SAN ", part)
    part = part.replace("CITTA'", "CITTÀ").replace("MONLUE'", "MONLUÈ").replace("CA'", "CA’")
    out = []
    for k, w in enumerate(part.lower().split()):
        if w in ("qt", "xxii"):
            out.append(w.upper())
        elif k and w in SMALL:
            out.append(w)
        else:
            out.append(w[:1].upper() + w[1:])
    return " ".join(out)


def milano():
    zs = []
    for f in fetch("quartieri_milano.geojson", MILANO_URL)["features"]:
        g, raw = f["geometry"], f["properties"]["NIL"]
        polys = [[[proj(*c) for c in r] for r in p] for p in ([g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"])]
        parts = [nice(x) for x in raw.split(" - ")]
        zs.append(zone(f["properties"]["ID_NIL"], " – ".join(parts), parts, MALIAS.get(raw, []),
                       [r for p in polys for r in p], [p[0] for p in polys]))
    write("milano", "Milano", "NIL trovati",
          "Scrivi i quartieri di Milano. Basta un nome qualsiasi del NIL: «NoLo» vale per Loreto – Casoretto – NoLo.",
          "<b>Cosa sono i NIL.</b> I Nuclei d’Identità Locale sono gli 88 quartieri con cui il Comune di Milano divide la città nel Piano di Governo del Territorio (PGT 2030). "
          "Molti uniscono più quartieri storici: ogni nome conta, e qualche nome comune (CityLife, Navigli, Chinatown) è accettato come alias.<br><br>"
          'Confini dei NIL: © <a href="https://dati.comune.milano.it/dataset/ds964-nil-vigenti-pgt-2030">Comune di Milano</a>, licenza '
          '<a href="https://creativecommons.org/licenses/by/4.0/deed.it">CC BY 4.0</a>; semplificati. Comuni confinanti: © ISTAT via openpolis, CC BY 4.0.', zs)


# ---- Roma: rioni, quartieri, suburbi, zone dell'Agro ----
KIND = {"R": "rione", "Q": "quartiere", "S": "suburbio", "Z": "zona"}
# alias per nome, o per «nome|tipo» quando il nome vale per due zone
RALIAS = {"Ostiense": ["Garbatella"], "Gianicolense|quartiere": ["Monteverde"], "Tiburtino": ["San Lorenzo"], "Prenestino-Labicano": ["Pigneto"],
          "Prenestino-Centocelle": ["Centocelle"], "Monte Sacro": ["Montesacro"], "Monte Sacro Alto": ["Talenti"], "Lido di Ostia Ponente": ["Ostia"],
          "Lido di Ostia Levante": ["Ostia"], "Don Bosco": ["Cinecittà"], "Della Vittoria|quartiere": ["Mazzini"], "Trieste": ["Coppedè"],
          "Nomentano": ["Piazza Bologna"], "E.U.R.": ["EUR", "Europa"]}


def roma():
    rels = overpass("roma")
    names = [r["tags"]["name"] for r in rels]
    zs = []
    for r in rels:
        t = r["tags"]
        nm = t["name"]
        kind = KIND.get(t.get("ref", "")[:1], "rione" if t.get("place") == "quarter" else "zona")
        shown = "EUR" if nm == "E.U.R." else nm
        n = shown + (f" ({kind})" if names.count(nm) > 1 else "")
        zs.append(osm_zone(r, n, [shown], RALIAS.get(f"{nm}|{kind}", RALIAS.get(nm, []))))
    write("roma", "Roma", "zone trovate", "Scrivi i rioni, i quartieri, i suburbi e le zone dell’Agro di Roma: la toponomastica ufficiale della città.",
          "<b>Come è divisa Roma.</b> Il centro storico è fatto di 22 rioni; intorno ci sono 35 quartieri, 6 suburbi e le zone dell’Agro Romano. "
          "Alcuni nomi valgono per un quartiere e per il suburbio accanto (Aurelio, Portuense…): scrivendoli si trovano entrambi. "
          "Qualche nome comune (Garbatella, Pigneto, San Lorenzo, Ostia) è accettato come alias.<br><br>" + OSM, zs)


# ---- Napoli: le 10 municipalità, con i quartieri che contengono ----
MUN = {1: ["Chiaia", "Posillipo", "San Ferdinando"], 2: ["Avvocata", "Montecalvario", "Mercato", "Pendino", "Porto", "San Giuseppe"],
       3: ["Stella", "San Carlo all’Arena"], 4: ["San Lorenzo", "Vicaria", "Poggioreale", "Zona Industriale"], 5: ["Vomero", "Arenella"],
       6: ["Ponticelli", "Barra", "San Giovanni a Teduccio"], 7: ["Miano", "Secondigliano", "San Pietro a Patierno"],
       8: ["Piscinola", "Marianella", "Chiaiano", "Scampia"], 9: ["Soccavo", "Pianura"], 10: ["Bagnoli", "Fuorigrotta"]}


def napoli():
    zs = []
    for r in overpass("napoli"):
        k = int(r["tags"]["name"].split()[-1])
        zs.append(osm_zone(r, " – ".join(MUN[k]), MUN[k], [f"Municipalità {k}"]))
    write("napoli", "Napoli", "municipalità trovate", "Scrivi i quartieri di Napoli: ognuna delle 10 municipalità si colora con un quartiere qualsiasi.",
          "<b>Come è divisa Napoli.</b> I 30 quartieri storici sono raggruppati in 10 municipalità; per ora la mappa mostra le municipalità, "
          "perché i confini dei singoli quartieri non sono pubblicati come dati aperti. Basta un quartiere per colorare la sua municipalità.<br><br>" + OSM, zs)


if __name__ == "__main__":
    milano()
    roma()
    napoli()
