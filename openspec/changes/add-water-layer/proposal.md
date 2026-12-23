## Why

The map is a flat grey patchwork: the big lakes are split among the comuni polygons and invisible, and nothing helps the player find their way in an area with no guesses yet. Lakes and the main rivers are landmarks that make spatial memory easier ("the comuni on the east shore of Garda", "along the Po") without giving any name away, since guesses are typed, never clicked.

## What Changes

- New build script `scripts/build_water.py` (stdlib only) that writes `data/water.json`: lakes and main rivers from Natural Earth 10m (public domain), projected like `map.json`, chosen by geometry (some Natural Earth names are wrong), duplicates across files removed, plus the comuni lying entirely inside a lake (Monte Isola).
- `app.js` loads `water.json` (multi-file and inline) and draws a water layer above the comuni fill and below the province and region outlines, clipped to the union of the comuni so nothing shows outside Italy or past the coast; lake-island comuni are redrawn on top.
- A 💧 button `#water` next to `#snd` toggles the layer: on by default, the choice stored in `localStorage['comuniQuizWater'] = '0'` when off, separate from `comuniQuizV1`.
- New theme colours `--water` and `--shore` (light and dark).
- `scripts/build_single_file.py` embeds `water.json`; the footer credits Natural Earth for lakes and rivers too.

## Capabilities

### New Capabilities
- `water-layer`: water data generation, drawing of lakes and rivers on the map, and the toggle that hides it.

### Modified Capabilities
- `data-attribution`: the Natural Earth credit covers lakes and rivers as well as state borders.

## Impact

- Code: `app.js` (`loadData`, `render`, new `drawWater`, toggle), `index.html` (button, footer), `style.css` (colours, phone position of the button), `scripts/build_single_file.py`, new `scripts/build_water.py`, new `data/water.json` (11 KB), `tests/smoke.js` (Path2D stubs, toggle checks).
- `dist/quiz.html` grows by about 11 KB. No new runtime dependency or external resource.
- Known limit: Natural Earth is coarse at high zoom and misses some rivers and smaller lakes (Brenta, Tagliamento, Orta…); a finer source (OpenStreetMap, ODbL with attribution) is left for later.
