## 1. Data

- [x] 1.1 Write `scripts/build_water.py` (stdlib): download the four Natural Earth files into `scripts/cache/`, keep features inside Italy by geometry, drop duplicate lakes and lake centerlines, project and encode, compute `isl`
- [x] 1.2 Generate `data/water.json` and check it lists Monte Isola in `isl`
- [x] 1.3 Embed `water.json` in `scripts/build_single_file.py`

## 2. Map

- [x] 2.1 Load `water.json` in `loadData()` (fetch and inline) as `D.water`
- [x] 2.2 Build `landPath`, `lakePath`, `rivPath`, `riv2Path`; add `drawWater()` (clip, rivers, lakes, shore, lake islands) called from `render()` before the province outline
- [x] 2.3 Add `--water` and `--shore` to the light, dark and automatic-dark blocks of `style.css`

## 3. Toggle

- [x] 3.1 Add the `#water` button to `index.html`, greyed style when off, phone position next to `#snd`
- [x] 3.2 `showWater()` and click handler: `waterOn`, `localStorage['comuniQuizWater']`, `draw()`

## 4. Footer, tests, docs

- [x] 4.1 Footer: Natural Earth credit covers "laghi e fiumi"
- [x] 4.2 `tests/smoke.js`: Path2D stubs with `addPath`; check `isl` has Monte Isola, the toggle labels, `aria-pressed`, storage key and reload, the footer credit
- [x] 4.3 Update CLAUDE.md and DEVELOPMENT.md (data file, script, toggle, theme colours, commands)
- [x] 4.4 `openspec validate add-water-layer --strict` and `npm test`
