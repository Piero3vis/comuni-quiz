## Why

After unlocking an achievement the player cannot see which comuni counted for it: Tesori, Borghi più belli, Laghi, Nomi and Più estesi have a "… trovati" list, but Cammini, Storia, Repubbliche marinare, Minoranze linguistiche and the other group categories only show a count. The player asked for the same lists there, and in general for it to stay clear afterwards which comuni led to an achievement, leaving out the huge categories (Progressi).

## What Changes

- A closed "Comuni trovati (n)" list in the group categories: Isole, Cammini ("Tappe trovate"), Storia, Repubbliche marinare, Minoranze linguistiche, Stesso cognome, Confini. One line per group with at least one found comune: "Group (found/total): comune, comune…".
- "Grandi città trovate (n)" in Grandi città, ranked by population.
- Only comuni already found are listed (no hints); the "union" group (all the minor islands) is skipped because it would repeat the other lines.
- The lists highlight on the map like the existing ones: a comune name its comune, a group name all its found comuni, the title everything.
- Not in this change: Progressi (milestones, regions, provinces, capoluoghi), coasts, borghi by size (too many comuni).

## Capabilities

### New Capabilities

### Modified Capabilities
- `achievements-panel`: found-comuni lists for the group categories and Grandi città.

## Impact

`app.js` (`foundSub()`, `GCL`, `union` flag from `withGroups()`), `style.css`, `tests/smoke.js`, `CLAUDE.md`.
