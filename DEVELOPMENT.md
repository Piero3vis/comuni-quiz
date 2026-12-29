# Developer notes

Technical documentation for the quiz. For players, see [README.md](README.md); for the code and data format, see [CLAUDE.md](CLAUDE.md).

## Features
- One map with every comune, province outlines (thin) and region outlines (bold), zoom and pan (wheel, drag, pinch).
- Forgiving name matching: accents, apostrophes and case are ignored, German names in Alto Adige work,
  small connecting words are optional ("Vodo di Cadore" finds Vodo Cadore, "Reggio Emilia" finds Reggio nell'Emilia).
- Comuni that share a name (Castro, Samone, Livo, Peglio, San Teodoro) are all filled by one guess.
- Duplicate guesses are flagged. The map pans only when a newly found comune is completely off screen.
- Side panel with two tabs. "Regioni": regions with percentage, found/total and a bar, sortable A-Z, by % or by comuni missing; provinces with a small bar.
  "Traguardi": total unlocked with a bar, filter (all, unlocked, to do), one collapsible category per group with its own bar.
- Giving up shows every comune (map and side list) and is saved; "Ricomincia" clears the game and starts over.
- Click an unfound comune for a hint; what it shows depends on the level in the ⚙️ settings (Facile: first letter, length, curiosità and a reveal button; Normale, the default: no reveal; Difficile: only region and province).
- Achievements: milestones (including 666), secret ones (69, 420) shown only with a cryptic name until unlocked, quarter/half/complete per province and region, one comune in every region and in every province, all capoluoghi (119, co-capoluoghi included),
  the timed challenges in the "A tempo" category (Raffica 10 in 1 minute, 20 in 1 minute, 50 and 100 in 5 minutes, 250 in 15, 500 in 30, 10 capoluoghi in 1 minute, 10 borghi in 5 minutes, 10 with the same initial in 1 minute; game time, personal record shown and saved),
  "Da costa a costa" (9 sea pairs: two coastal comuni on different seas joined by found inland comuni that border each other),
  the "Giro d'Italia a tappe" challenge (paused, see below; all 18 regions of the peninsula in one run of guesses, each in the same or a bordering region; capoluoghi and islands end the run; saved with the progress),
  the "Giro delle province a tappe" challenge (the same rule for the 93 provinces of the peninsula; also paused: `TOURS_ON = false` in `app.js` hides both until a longer name can be typed without the shorter prefix name, e.g. Castro in Castrocaro Terme, being taken first and breaking the run)
  and the "Italia a piedi" super-challenge (one chain of bordering found comuni, capoluoghi included, touching all 18 regions of the peninsula; it counts as 10 in the achievements total).
  Each challenge row shows its rule and a live status (last stage, where the next one can go, what is missing),
  record comuni (northernmost, southernmost, easternmost, westernmost, largest, smallest, most and least populated; names hidden until found),
  the whole coast and each regional coast, minor islands, walking routes (cammini),
  history (capitals of Italy, Cospaia, Seborga), maritime republics (the famous four and the others) and the comuni on each foreign border.
- "Persone beccate" score in the top-left corner of the map: residents (ISTAT, 1 January 2025) of the comuni found;
  milestones at 1%, 10%, 25%, 50%, 75% and 100% of the population. Next to it, "punti rarità": small comuni are worth more (log scale); hover or click 💎 for a short explanation.
- Small comuni: borghi/paesini/microcomuni achievements (under 1000/500/100 inhabitants), a "comune raro" toast under 100,
  and provincial treasures (the least populated comune of each province).
- ⚙️ settings in the top bar: level, theme (automatic, light, dark), achievement sounds, lakes and rivers; each remembered in `localStorage` (`comuniQuizLevel`, `comuniQuizTheme`, `comuniQuizSound`, `comuniQuizWater`); a save as a file or a code to continue on another browser or phone (never uploaded).
- Share button: the system share menu on phones, otherwise the link is copied.
- Progress is saved in the browser (`localStorage`, key `comuniQuizV1`).

## Run locally
```bash
python3 -m http.server 8000     # then open http://localhost:8000
```
(Opening `index.html` directly with a double click will not work: the page loads `data/*.json` with `fetch`.
For a double-clickable file, build the single-file version below.)

## Project layout
```
index.html            page skeleton
style.css             styles (light/dark theme via CSS variables)
app.js                all the logic: loading, canvas map, quiz, side panel, achievements
data/map.json         generated map data (see CLAUDE.md for the format)
data/extra.json       generated ISTAT data aligned to map.json: population, capoluoghi, record comuni, the 100 largest by area
data/geo.json         generated from map.json: neighbouring comuni, sea of each coastal comune, island comuni
data/water.json       generated lakes and main rivers (Natural Earth) for the optional water layer, plus the comuni inside a lake
data/nomi.json        comuni sharing a word in the name (santi, rivers, zones…), generated by scripts/build_nomi.py
data/groups.json      groups listed by comune name: islands, cammini, history, maritime republics, linguistic minorities (by hand, with sources), borders (scripts/border_comuni.py)
data/borghi.json      the comuni of "I Borghi più belli d’Italia" by region (by hand from borghipiubelliditalia.it/borghi/, dated; frazioni listed under their comune in `fraz`)
data/facts.json       short curiosità by comune name, shown in the map box (as a clue before the comune is found) and as a toast when the comune is found
data/quartieri/       one file per city (milano, roma, napoli) for quartieri.html, the neighbourhood mini-game: zones, names, aliases, page texts, bordering comuni
quartieri.html        the neighbourhood mini-game, a separate page (quartieri.html?c=roma), published next to index.html
scripts/build_data.py regenerates data/map.json from the open data sources
scripts/build_extra.py         regenerates data/extra.json (ISTAT population 2025, capoluoghi flag, records)
scripts/build_geo.py           regenerates data/geo.json from data/map.json (stdlib only)
scripts/build_water.py         regenerates data/water.json from Natural Earth lakes and rivers (stdlib only)
scripts/build_quartieri.py     regenerates data/quartieri/*.json (Comune di Milano NIL, Roma Capitale GeoRoma for Roma, OpenStreetMap for Napoli; stdlib only)
scripts/build_single_file.py   builds dist/quiz.html (CSS, JS and data inlined)
scripts/check_istat.py         compares comuni and provinces with the current ISTAT list
scripts/border_comuni.py       comuni on each foreign border (shapely), writes "confini" in data/groups.json
scripts/build_nomi.py          regenerates data/nomi.json, comuni sharing a word in the name by theme (stdlib, from data/map.json)
openspec/             OpenSpec specs and change proposals (spec-driven workflow)
tests/smoke.js        jsdom smoke test (npm test)
```

## Common tasks
**Add a cammino or an island group**: edit `data/groups.json`, adding `{ "name": "...", "comuni": ["Comune 1", "Comune 2"] }`.
Names must match `data/map.json` exactly and be unique (the page throws a clear error otherwise).
Put new items before the last entry of the list: the last one has `"union": true` and automatically contains every other group.

**Add a curiosità**: add `"Comune": { "testo": "…", "fonte": "https://…" }` to `data/facts.json` (`"Nome (SIGLA)"` for duplicated names), keeping the file in alphabetical order.
Goal: at least one per province, never a capoluogo, preferably comuni of 1,000–20,000 residents. `fonte` is one page that supports the whole text (prefer the comune's it.wikipedia page);
if a claim needs a second page, drop the claim. Keep it under 200 characters, use the typographic apostrophe, avoid numbers that change every year and never write the comune's name
or a word containing it (e.g. "Adriatico" for Adria): it is shown as a clue. `npm test` checks source, capoluoghi, name, length and apostrophe, and prints which provinces still have none.

**Rebuild the map data** (only if you change simplification, projection or the coast rules):
```bash
pip install -r requirements.txt     # shapely
python3 scripts/build_data.py       # needs Node.js (uses npx mapshaper); downloads ~50 MB into scripts/cache/
```
The output is deterministic: running it on the same sources reproduces the committed `data/map.json` exactly.

**Rebuild the ISTAT data** (population, capoluoghi, records; stdlib only, needs internet). Run it again after every `build_data.py`:
```bash
python3 scripts/build_extra.py      # -> data/extra.json; prints capoluoghi and records to eyeball
```

**Rebuild the geo data** (neighbours, seas, islands; stdlib only, no internet). Run it again after every `build_data.py`:
```bash
python3 scripts/build_geo.py        # -> data/geo.json; lists comuni whose coast is on two seas, stops if a reference comune changes sea
```
Sea cut points (in `sea_of()`): Piombino (Ligure/Tirreno), Santa Maria di Leuca (Adriatico/Ionio), Strait of Messina (Villa San Giovanni Tirreno,
Reggio and Messina Ionio), Capo Passero (Ionio/Canale di Sicilia), Capo Lilibeo (Tirreno/Canale), Capo Teulada (Tirreno/Mar di Sardegna); Calabria by province and longitude.

**Rebuild the water layer** (lakes and rivers; stdlib only, downloads four Natural Earth files into `scripts/cache/` the first time). Run it again after every `build_data.py`:
```bash
python3 scripts/build_water.py      # -> data/water.json; prints lakes, rivers and the comuni inside a lake (Monte Isola)
```
Features are chosen by geometry, not by name: some Natural Earth names are wrong (Maggiore is labelled "Lago di Como"). The page clips the layer to the comuni, so what lies outside Italy never shows.
Natural Earth is coarse when zoomed in and misses some rivers (Brenta, Tagliamento, Isonzo) and small lakes; a finer source such as OpenStreetMap would need an ODbL credit in the footer.

**Rebuild the quartieri** (stdlib only; downloads the Milano NIL, the Roma layer of the 2026 deliberation and one Overpass query into `scripts/cache/quartieri_*` the first time). Run it again after every `build_data.py` (bordering comuni use `map.json` indices):
```bash
python3 scripts/build_quartieri.py  # -> data/quartieri/{milano,roma,napoli}.json
```
Aliases (CityLife, Garbatella, Pigneto…) and page texts are in the script (`MALIAS`, `RALIAS`, `MUN`): change them there, never in the JSON. Delete a cached file to download fresh data.

**Single file** (handy for sharing or for hosts that take one HTML file):
```bash
python3 scripts/build_single_file.py   # -> dist/quiz.html (~900 KB)
```

**Check against ISTAT** (comuni, province sigle and names; needs internet, stdlib only):
```bash
python3 scripts/check_istat.py      # exit code 1 if comuni or provinces differ from ISTAT
```

**Test**: `npm install && npm test` (needs Node.js 22.23.4+, 24.22.1+ or 26.12.1+: earlier releases lack the Brotli fix; `.npmrc` makes npm refuse them)

## Publishing
Live site: **https://piero3vis.github.io/comuni-quiz/** (GitHub Pages).

Only the single file is published. `.github/workflows/pages.yml` runs `npm test` (Node 22.23.4) on every pull request and on `main`;
on `main`, if the tests pass, it copies `dist/quiz.html` to `index.html` and deploys it. Nothing else from the repo goes online.
A failed test means no deploy: the previous version stays live. You can also start a deploy by hand from the Actions tab ("Run workflow").

Recommended: in Settings → Branches, protect `main` and require the "test" check, so changes only arrive through green pull requests.

### How to make a change
1. `openspec new change <name>` (or `/opsx:propose`): proposal, design, specs, tasks; `openspec validate <name> --strict`.
2. `git switch -c <name>`, implement, tick the tasks, commit.
3. `git push -u origin <name>` and open a pull request (`gh pr create`): CI runs the tests.
4. Merge when green: the site updates within a minute or two.
5. `openspec archive <name>` to move the specs into `openspec/specs/`, commit on `main` (or in the same pull request before merging).

Privacy: no cookies. The only request to a third party is the anonymous visit count by [GoatCounter](https://www.goatcounter.com/)
(`<script data-goatcounter="https://dio-castoro.goatcounter.com/count" async src="https://gc.zgo.at/count.js">` at the end of `index.html`, copied as is into `dist/quiz.html`):
one request per page view with path, referrer, country, browser and screen size, no cookies and no personal data, so no consent banner is needed. It loads `async` after the game, so it does not slow the page; if it is blocked, nothing changes.
Progress, guesses and theme stay in the browser's `localStorage` and are never sent (the footer says so). Dashboard: https://dio-castoro.goatcounter.com. Forks should remove the tag or use their own GoatCounter code.

Support link: a plain link to https://ko-fi.com/diocastoro in the footer and at the bottom of the side panel (no widget, so the privacy promise holds).
Forks should replace the URL in `index.html` and `.github/FUNDING.yml`. The `publishing` requirement (single file has no external resources, only ordinary links) covers it: the footer and the side-panel support link are ordinary `<a>` elements.

Note that saved progress belongs to the exact address the page is served from: a new URL or domain starts empty.

## Data and credits
- Municipal boundaries: © ISTAT, via [openpolis/geojson-italy](https://github.com/openpolis/geojson-italy), licensed
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (licence checked on 2026-11-02). Simplified to 4%, reprojected and quantised,
  so the footer says "semplificati e modificati". CC BY requires the credit, the licence link and the change notice: keep them in the footer.
- State borders (used to compute the coast and the border comuni), lakes and rivers: [Natural Earth](https://www.naturalearthdata.com/), public domain.

## Ideas
- Curiosità: replace the Cefalù fact; add Cortina sulla Strada del Vino ("Piccola Venezia", flooded by the Adige before the 19th-century river works), with a source.
- More themes for secret achievements (see CLAUDE.md).

## Known limitations
- Provinces follow ISTAT 2026, including the Sardinian layout in force since 1 January 2026 (Città metropolitana di Sassari, Gallura Nord-Est Sardegna,
  Ogliastra, Medio Campidano, Sulcis Iglesiente). ISTAT uses the sigla `CI` for Sulcis Iglesiente; a proposed vehicle-plate rule would use `SU`.
- The dataset has 7,896 comuni; ISTAT lists 7,894 in 2026. Not yet merged: Castegnero + Nanto (VI) → Castegnero Nanto,
  and Lirio (PV), absorbed by Montalto Pavese on 31 January 2026. Merging needs a step in `scripts/build_data.py`.
- Coastal comuni are computed geometrically (644 found) and tuned by hand for the Alpine borders. Corner cases are possible.
- The Via Francigena list (103 comuni) is built from the main stage towns; the official route crosses about 140 comuni.
- Boundaries are simplified, so very small comuni look rough when zoomed in.
