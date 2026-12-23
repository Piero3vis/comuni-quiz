## Context

The map is one `<canvas>`: `render()` fills and strokes 7,896 comune `Path2D`s, then the province and region outlines. The project forbids external resources (only GoatCounter), so a base layer must be embedded in `dist/quiz.html`. Natural Earth is already used (state borders, `scripts/cache/ne.geojson`) and is public domain.

## Goals / Non-Goals

**Goals:**
- Show the main lakes and rivers as landmarks, sharp at every zoom, in both themes.
- Let the player turn the layer off; remember the choice.
- Keep the file small and the build stdlib-only.

**Non-Goals:**
- Relief or hillshade, place names, an exhaustive river network.
- A finer source (OpenStreetMap): left for later, it would need an ODbL credit.

## Decisions

- **Vector, not raster.** Lakes and rivers as path strings in the `map.json` projection (`x = lon·cos(41.9°)·800`, `y = −lat·800`, relative integers): 11 KB, crisp at 400× zoom, colours from CSS variables. A hillshade image would weigh hundreds of KB and blur when zoomed.
- **Sources**: `ne_10m_lakes`, `ne_10m_lakes_europe`, `ne_10m_rivers_lake_centerlines` (major, drawn thicker), `ne_10m_rivers_europe` (minor), downloaded into `scripts/cache/`. Lake centerlines (featurecla "Lake Centerline") are dropped; lakes are drawn after rivers anyway.
- **Select by geometry, never by name**: a feature is kept when at least one vertex falls inside the Natural Earth Italy polygon. Names are unreliable (`ne_10m_lakes` calls Maggiore "Lago di Como" and Bolsena "Lago di Bracciano"). A lake from the second file is skipped when its bounding box overlaps one already kept by more than half (Bolsena, Como are in both).
- **Clip at draw time** to `landPath`, the union of all comune paths (built once with `addPath`), with `ctx.save()/clip()/restore()`. This hides the Swiss part of Maggiore and Lugano, rivers in neighbouring countries and river mouths beyond the coast, exactly along the game's own borders, with no geometry library in the build.
- **Lake islands**: Natural Earth's Iseo has no hole for Monte Isola. The build lists comuni whose every vertex lies inside a lake (`isl`); `drawWater()` refills and strokes them after the water.
- **Draw order**: comuni fill → rivers → lakes (fill `evenodd`, thin `--shore` outline) → lake islands → province outline → region outline → highlight/flash. Rivers keep an almost constant on-screen width that grows slightly with zoom (`√(scale/minScale)/2`, clamped 1–2.2).
- **Toggle**: `#water` (💧) left of `#snd`, `aria-pressed`, Italian label "Laghi e fiumi: visibili/nascosti", greyed when off. On by default, so the key is written only when off (`comuniQuizWater = '0'`), removed when turned back on; all access in try/catch.
- **Data loading**: `water.json` joins the other files in `loadData()` (fetch and inline) and in `build_single_file.py`; it is stored as `D.water`.

## Risks / Trade-offs

- [Coarse shores at high zoom, missing rivers and small lakes] → acceptable for landmarks; the layer can be hidden; a finer source is an open follow-up.
- [Clipping with a 7,896-path union every frame] → measured smooth in Chrome; skipped entirely when the layer is off.
- [Hints: visible lakes help "Laghi" and river-named comuni] → they show where, never what to type; accepted.
- [`isl` depends on `map.json` indices] → rerun `build_water.py` after regenerating `map.json` (documented).
