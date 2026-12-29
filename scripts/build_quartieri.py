#!/usr/bin/env python3
"""Genera data/quartieri/<città>.json per quartieri.html (solo libreria standard).

Fonti, scaricate una volta in scripts/cache/ (cancellare il file per riscaricarlo):
- Milano: gli 88 NIL del PGT 2030, Comune di Milano, CC BY 4.0 (GeoJSON in WGS84).
- Roma: i 334 quartieri urbani, i 22 rioni e le 101 zone funzionali della deliberazione A.C. 150/2026, strato WFS
  GABSIN:vst_nuove_localita del geoportale GeoRoma di Roma Capitale (dati aperti, art. 52 c. 2 CAD: nessuna licenza dichiarata).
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
ROMA_URL = ("https://geoportale.comune.roma.it/geoserver/ows?service=WFS&version=2.0.0&request=GetFeature"
            "&typeNames=GABSIN:vst_nuove_localita&outputFormat=application/json&srsName=EPS"+"G:4326")
QUERY = {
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


def path(rings, eps=EPS):
    """Anelli proiettati -> path SVG assoluto; un anello chiuso si semplifica in due metà (estremi coincidenti)."""
    s = []
    for p in rings:
        h = len(p) // 2
        p = dp(p[: h + 1], eps)[:-1] + dp(p[h:], eps)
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


def zone(zid, n, parts, alias, rings, outer, eps=EPS):
    """outer: gli anelli esterni, il centro è quello del più grande (serve ai colori)."""
    c, a = max((area_centroid(r) for r in outer), key=lambda t: t[1])
    return {"id": zid, "n": n, "parts": parts, "alias": alias, "d": path(rings, eps), "c": c, "a": round(a, 3)}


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


def write(key, city, unit, sub, note, zones, extra=None):
    i, nb = neighbours(city)
    zones.sort(key=lambda z: z["n"])
    out = {"city": city, "r": M["r"][i], "unit": unit, "sub": sub, "note": note, "comune": M["d"][i], "nb": nb, "nil": zones, **(extra or {})}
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


# ---- Roma: quartieri urbani e rioni della deliberazione A.C. 150/2026 ----
# Nomi del geoportale in maiuscolo: accenti scritti come apostrofo, minuscole per articoli e preposizioni, apostrofo tipografico.
RACC = {"CITTA'": "CITTÀ", "PIETA'": "PIETÀ", "UNIVERSITA'": "UNIVERSITÀ"}
RSMALL = {"di", "del", "della", "delle", "dei", "degli", "dell", "de", "d"}
RUP = {"eur", "ii", "iii", "vii"}
# nomi doppi senza trattino: le parti che si possono scrivere da sole (con il trattino si divide da solo)
RSPLIT = {"ACILIA NORD MONTI DI SAN PAOLO": ["Acilia Nord", "Monti di San Paolo"], "ANGUILLARESE COLLE DUE PINI": ["Anguillarese", "Colle Due Pini"],
          "BOCCEA CORNELIA": ["Boccea", "Cornelia"], "LAURENTINO FONTE OSTIENSE": ["Laurentino", "Fonte Ostiense"],
          "TRE PIZZI BAGNOLO": ["Tre Pizzi", "Bagnolo"], "PONTE LINARI BARCACCIA": ["Ponte Linari", "Barcaccia"],
          "GROTTAROSSA VALLE VESCOVO": ["Grottarossa Valle Vescovo", "Valle Vescovo"], "PISANA PARCO DELLA PACE": ["Pisana Parco della Pace", "Parco della Pace"],
          "GROTTA PERFETTA ROMA 70": ["Grotta Perfetta Roma 70", "Roma 70"]}
# nomi che la gente usa (o della mappa di prima) -> zone della nuova mappa (denominazione del geoportale); un nome su più zone le riempie tutte
RALIAS = {"Ostia": ["OSTIA LEVANTE", "OSTIA PONENTE"], "Lido di Ostia": ["OSTIA LEVANTE", "OSTIA PONENTE"],
          "Monteverde": ["MONTEVERDE NUOVO", "MONTEVERDE VECCHIO"], "San Giovanni": ["APPIO SAN GIOVANNI", "TUSCOLANO SAN GIOVANNI"],
          "Tuscolano": ["TUSCOLANO LAIS", "TUSCOLANO SAN GIOVANNI"], "Torrino": ["TORRINO NORD", "TORRINO SUD"],
          "Trionfale": ["EROI TRIONFALE", "IGEA TRIONFALE"], "Torrevecchia": ["TORREVECCHIA ALTA", "TORREVECCHIA BASSA"],
          "Valle Aurelia": ["VALLE AURELIA NUOVA", "VALLE AURELIA VECCHIA"], "Grotta Perfetta": ["GROTTA PERFETTA RINNOVAMENTO", "GROTTA PERFETTA ROMA 70"],
          "Europa": ["EUR"], "Magliana Vecchia": ["MAGLIANA"], "Mazzini": ["DELLA VITTORIA"],
          "Coppedè": ["TRIESTE"], "Piazza Bologna": ["NOMENTANO"], "Prenestino-Centocelle": ["CENTOCELLE"],
          "Cecchignola": ["CASTELLO DELLA CECCHIGNOLA"], "Montesacro": ["MONTE SACRO"], "Fleming": ["COLLINA FLEMING"],
          "Ponte di Nona": ["NUOVA PONTE DI NONA"], "Monte Sacro Alto": ["TALENTI", "NUOVA TALENTI"], "Casilino": ["CASILINA VECCHIA"],
          "Prenestino": ["PRENESTINO LABICANO"]}


def rnice(raw):
    """«SANT'ALESSANDRO» -> «Sant’Alessandro», «CINECITTA' EST» -> «Cinecittà Est», «CONCA D'ORO» -> «Conca d’Oro»."""
    for a, b in RACC.items():
        raw = raw.replace(a, b)
    out = []
    for k, w in enumerate(raw.lower().split()):
        bits = w.split("'")
        bits = [b.upper() if b in RUP else b if (k or j) and b in RSMALL else b[:1].upper() + b[1:] for j, b in enumerate(bits)]
        out.append("’".join(bits))
    return " ".join(out)


def roma():
    by = {}
    for f in fetch("quartieri_roma2026.geojson", ROMA_URL)["features"]:
        p = f["properties"]
        by.setdefault(p["codice"], [p, []])[1].extend(f["geometry"]["coordinates"])
    names = {p["denominazione"] for p, _ in by.values() if p["tipo"] != "ZONA FUNZIONALE"}
    for nm, zs_ in RALIAS.items():
        bad = [z for z in zs_ if z not in names]
        assert not bad, f"RALIAS {nm}: {bad} non c'è"
    assert set(RSPLIT) <= names, set(RSPLIT) - names
    zs, zf = [], []
    for cod, (p, mp) in sorted(by.items()):
        polys = [[[proj(*c[:2]) for c in r] for r in poly] for poly in mp]
        raw, n = p["denominazione"], rnice(p["denominazione"])
        parts = RSPLIT.get(raw) or [rnice(x) for x in raw.split(" - ")]
        if p["tipo"] == "ZONA FUNZIONALE":
            zf.append({"n": n.replace(" - ", " – "), "parts": parts, "d": path([r for poly in polys for r in poly], 0.1)})
            continue
        alias = sorted(a for a, z in RALIAS.items() if raw in z and a.lower() != n.lower())
        zs.append(zone(cod, n.replace(" - ", " – "), parts, alias, [r for poly in polys for r in poly], [poly[0] for poly in polys], 0.05))
    assert len(zs) == 356 and len(zf) == 101, (len(zs), len(zf))
    write("roma", "Roma", "quartieri trovati",
          "Scrivi i quartieri e i rioni di Roma, quelli della nuova mappa ufficiale: da Rebibbia a Tor Bella Monaca, da Trastevere all’Infernetto.",
          "<b>Come è divisa Roma.</b> Dal 2026 Roma ha una nuova mappa ufficiale (deliberazione dell’Assemblea Capitolina n. 150/2026): "
          "334 quartieri urbani e i 22 rioni del centro storico, più 101 zone funzionali (parchi, campagna, aeroporti, università…) "
          "che sulla mappa sono grigie e non si contano. Alcuni nomi valgono per più quartieri (Ostia, Monteverde, San Giovanni) e qualche nome della "
          "vecchia toponomastica è accettato (Coppedè, Mazzini, Piazza Bologna).<br><br>"
          'Confini: © <a href="https://geoportale.comune.roma.it/">Roma Capitale</a>, geoportale GeoRoma (deliberazione A.C. 150/2026), dati aperti; '
          "semplificati. Comuni confinanti: © ISTAT via openpolis, CC BY 4.0.", zs, {"zf": sorted(zf, key=lambda z: z["n"])})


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
