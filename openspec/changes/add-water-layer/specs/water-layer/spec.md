## ADDED Requirements

### Requirement: Water data is generated from Natural Earth
`scripts/build_water.py` (standard library only) SHALL write `data/water.json` with `lk` (lakes, one path string), `rv` (major rivers) and `rv2` (minor rivers) as path strings in the projection of `map.json`, and `isl`, the indices of the comuni lying entirely inside a lake. Features SHALL be chosen by geometry (at least one vertex inside Italy), not by name, and a lake present in two source files SHALL be kept once. `dist/quiz.html` SHALL embed the file.

#### Scenario: Monte Isola is a lake island
- **WHEN** `water.json` is generated from the current `map.json`
- **THEN** `isl` contains the index of Monte Isola

#### Scenario: Single file carries the water data
- **WHEN** `scripts/build_single_file.py` runs
- **THEN** the inline data of `dist/quiz.html` contains `water` with `lk`, `rv`, `rv2` and `isl`

### Requirement: Lakes and rivers are drawn on the map
When the layer is on, the map SHALL draw the rivers and then the lakes above the comuni fill and below the province and region outlines, in the theme colours `--water` and `--shore`, clipped to the union of the comuni so nothing appears outside Italy or beyond the coast. Comuni listed in `isl` SHALL be drawn again on top of the water with their normal colour. The camera SHALL NOT move because of the layer.

#### Scenario: Monte Isola stays visible
- **WHEN** the layer is on and the player zooms on Lake Iseo
- **THEN** Monte Isola is drawn over the lake, grey if not found and in its region colour if found

#### Scenario: Swiss part of a lake is hidden
- **WHEN** the layer is on and the view shows Lago Maggiore
- **THEN** only the part inside Italian comuni is drawn

### Requirement: Water layer can be turned off
The top bar SHALL contain a 💧 button `#water` with an Italian `aria-label`/`title` "Laghi e fiumi: visibili" or "Laghi e fiumi: nascosti" and `aria-pressed` matching the state. The layer SHALL be on by default. Turning it off SHALL store `localStorage['comuniQuizWater'] = '0'`, turning it on SHALL remove the key, and the map SHALL be redrawn at once. Storage errors SHALL be ignored (layer on), and `comuniQuizV1` SHALL NOT be affected.

#### Scenario: Turning the layer off
- **WHEN** the player clicks `#water` with the layer on
- **THEN** lakes and rivers disappear, `aria-pressed` is `false`, and `comuniQuizWater` is `'0'`

#### Scenario: Reload keeps the choice
- **WHEN** the player has turned the layer off and reloads the page
- **THEN** the map opens without lakes and rivers and the button shows "Laghi e fiumi: nascosti"
