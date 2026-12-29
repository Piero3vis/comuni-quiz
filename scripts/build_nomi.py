#!/usr/bin/env python3
"""Genera data/nomi.json: comuni raggruppati per una parola in comune nel nome (solo libreria standard).

I temi e le voci vengono da https://www.comuni-italiani.it/nomi/ (fiumi e laghi, santi, ordinali, zone, nomi vari),
ma i comuni si calcolano sempre da data/map.json, che è la fonte di verità (il sito non è aggiornato).
Ogni voce ha una regola:
- W: la parola intera (Adda trova Cassano d'Adda, non Addara);
- C: la parola all'inizio o alla fine di una parola (Acqua trova Acquapendente e Bevilacqua; Maggiore trova Casalmaggiore);
si guarda solo il nome italiano (la parte prima di "/"), senza accenti. Le voci con meno di 3 comuni si scartano.
Rieseguire dopo aver rigenerato map.json.
"""
import json
import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
M = json.loads((ROOT / "data" / "map.json").read_text(encoding="utf-8"))
MIN = 3

W, C = "W", "C"
# (titolo, regola, parole, nomi da escludere (regex sul nome senza accenti))
TEMI = [
    ("nf", "🌊", "Fiumi e laghi", "Comuni con un fiume o un lago nel nome: tutti quelli d’Adda, del Garda, sul Po…", [
        (t, W, [t.lower()], None) for t in ["Adda", "Garda", "Lambro", "Oglio", "Panaro", "Piave", "Po", "Sangro", "Tagliamento", "Tanaro", "Ticino", "Volturno"]]),
    ("ns", "😇", "Santi", "Comuni con lo stesso santo nel nome: tutti i San Giovanni, i San Pietro, le Santa Maria…",
     [(t, W, [t.lower()], None) for t in [
         "San Bartolomeo", "San Benedetto", "San Biagio", "San Cipriano", "San Colombano", "San Damiano", "San Donato", "San Felice", "San Germano",
         "San Giacomo", "San Giorgio", "San Giovanni", "San Giuliano", "San Giuseppe", "San Gregorio", "San Lorenzo", "San Mango", "San Marcello",
         "San Marco", "San Martino", "San Marzano", "San Mauro", "San Michele", "San Nazzaro", "San Paolo", "San Pietro", "San Polo",
         "San Salvatore", "San Sebastiano", "San Secondo", "San Severino", "San Vincenzo", "San Vito", "San Zenone", "Santa Caterina",
         "Santa Cristina", "Santa Croce", "Santa Lucia", "Santa Margherita", "Santa Maria", "Sant'Agata", "Sant'Alessio", "Sant'Ambrogio",
         "Sant'Andrea", "Sant'Angelo", "Sant'Antonio", "Sant'Elena", "Sant'Elia", "Santo Stefano"]]
     + [("San Nicola e San Nicolò", W, ["san nicola", "san nicolo", "san nicolao"], None)]),
    ("no", "🔢", "Numeri e posizioni", "Comuni con un numero, una posizione o un’età nel nome: Sopra e Sotto, Maggiore, Nuovo e Vecchio…", [
        ("Primo", W, ["primo"], None), ("Terzo", W, ["terzo"], None), ("Quinto", W, ["quinto"], None), ("Sesto", W, ["sesto"], None),
        ("Settimo", W, ["settimo"], None), ("Sopra", W, ["sopra"], None), ("Sotto", W, ["sotto"], None), ("Superiore", W, ["superiore"], None),
        ("Inferiore", W, ["inferiore"], None), ("Maggiore", C, ["maggiore"], None), ("Buono", C, ["buon", "buono"], None),
        ("Nuovo e Nuova", C, ["nuovo", "nuova"], r"castelnuov"), ("Vecchio e Vecchia", C, ["vecchio", "vecchia", "vecchi"], None),
        ("Vetere", W, ["vetere"], None)]),
    ("nz", "🗺️", "Zone e regioni", "Comuni con una regione, una provincia o una zona nel nome: Monferrato, Cadore, Brianza, Sannio…",
     [(t, W, [x.lower() for x in re.split(r" o | e ", t)], None) for t in [
         "Abruzzo o Abruzzi", "Aspromonte", "Bologna o Bolognese", "Bormida", "Brianza", "Cadore", "Calabria o Calabro", "Campania", "Cilento",
         "Comasco", "Emilia", "Friuli", "Garfagnana", "Grappa", "Irpino", "Isonzo", "Ligure", "Lodigiano", "Lucania o Lucano", "Marsi", "Matese",
         "Milanese", "Molise", "Monferrato", "Napoli", "Pavese", "Piacentino", "Piemonte e Piemontese", "Polesine", "Romagna", "Sannio o Sannita",
         "Tronto", "Veneto", "Vercellese", "Vicentino", "Alpago", "Parmense"]]
     + [("Torino e Torinese", W, ["torino", "torinese"], None), ("Sabina e Sabino", W, ["sabina", "sabino"], None),
        ("Lombardo e Lombardi", C, ["lombardo", "lombardi", "lombarda", "lombardia", "lombardone", "lombard"], None)]),
    ("nv", "🔁", "Parole ricorrenti", "Comuni con la stessa parola nel nome: Torre, Pieve, Castelnuovo, Villanova, Terme…",
     [(t, W, [x.lower() for x in re.split(r" o ", t)], None) for t in [
         "Agogna", "Aiello", "Albanese o Albanesi", "Altavilla", "Bagnolo o Bagnoli", "Battaglia", "Belmonte", "Campiglia", "Cappella",
         "Carbonara", "Casale", "Casaletto", "Cassano", "Castagnole", "Castiglione o Castiglion", "Cavour", "Celle", "Cerreto", "Cerro", "Chiusa",
         "Conca", "Costa", "Fontana", "Francavilla", "Gravina", "Isola", "Laino", "Magliano", "Marano", "Marina", "Marittimo o Marittima", "Massa",
         "Melito", "Mezzana", "Montecalvo", "Montecchio o Montecchia", "Montefalcone", "Monteleone", "Monticello o Monticelli", "Motta", "Naviglio",
         "Nova", "Olgiate", "Oliveto", "Ospedaletto o Ospedaletti", "Palazzo", "Palazzolo o Palazzuolo", "Pieve", "Poggio", "Ponzano", "Porto",
         "Savignano", "Savoia", "Serravalle", "Terme", "Teverina", "Torre", "Torricella", "Uniti", "Villafranca", "Villanova", "Visconti",
         "Belsito", "Grumo"]]
     + [("Acqua", C, ["acqua"], None), ("Abate", C, ["abate"], None), ("Reale", C, ["reale"], None), ("Fiorito e Fiorita", C, ["fiorito", "fiorita"], None),
        ("Badia e Abbadia", W, ["badia", "abbadia"], None), ("Castelnuovo e Castelnovo", W, ["castelnuovo", "castelnovo"], None)]),
]


def fold(s):
    return unicodedata.normalize("NFD", s.lower().replace("’", "'")).encode("ascii", "ignore").decode()


def rx(rule, words):
    alt = "|".join(re.escape(w) for w in words)
    if rule == W:
        return re.compile(rf"(?<![a-z])(?:{alt})(?![a-z])")
    return re.compile(rf"(?<![a-z])(?:{alt})|(?:{alt})(?![a-z])")


def main():
    it = [fold(n.split("/")[0]) for n in M["n"]]
    dup = {n for n in M["n"] if M["n"].count(n) > 1}
    label = lambda i: f"{M['n'][i]} ({M['p'][i]})" if M["n"][i] in dup else M["n"][i]
    temi, dropped = [], []
    for k, ic, t, info, voci in TEMI:
        gruppi = []
        for name, rule, words, excl in voci:
            r, ex = rx(rule, words), re.compile(excl) if excl else None
            ix = [i for i, n in enumerate(it) if r.search(n) and not (ex and ex.search(n))]
            if len(ix) < MIN:
                dropped.append(f"{name} ({len(ix)})")
                continue
            ix.sort(key=lambda i: fold(M["n"][i]))
            gruppi.append({"name": name.replace("'", "’"), "comuni": [label(i) for i in ix]})
        gruppi.sort(key=lambda g: fold(g["name"]))
        temi.append({"k": k, "ic": ic, "t": t, "info": info, "gruppi": gruppi})
    out = {"fonte": "Temi da https://www.comuni-italiani.it/nomi/; comuni calcolati da data/map.json (scripts/build_nomi.py).", "temi": temi}
    dest = ROOT / "data" / "nomi.json"
    dest.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    for tm in temi:
        print(f"{tm['k']} {tm['t']}: {len(tm['gruppi'])} gruppi, {sum(len(g['comuni']) for g in tm['gruppi'])} comuni")
    print("scartati (meno di", MIN, "comuni):", ", ".join(dropped))


if __name__ == "__main__":
    main()
