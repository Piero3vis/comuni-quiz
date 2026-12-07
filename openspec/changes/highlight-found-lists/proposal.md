## Why

The achievements panel lists the comuni found for some achievements (names, largest by area, provincial treasures, Borghi più belli, lakes, the words of Elementare), but the player cannot see where they are. The player asked to see them on the map when the pointer is over the list, starting from these lists.

## What Changes

- Hovering an entry of a found-comuni list highlights that comune on the map; hovering the list title highlights all the comuni in the list.
- A comune that is small on screen also gets a ring of fixed size, so it can be seen at whole-Italy zoom.
- On touch devices a tap highlights for a couple of seconds.
- The camera does not move, and only comuni already found are ever highlighted (no hints for the missing ones).
- Not in this change: highlighting from the achievement rows themselves (regions, islands, cammini…).

## Capabilities

### New Capabilities

### Modified Capabilities
- `achievements-panel`: found-comuni lists highlight their comuni on the map.

## Impact

`app.js` (`setHl()`, `hlOf()`, `cen()`, `render()`, `data-i` in the lists of `achCats()`), `style.css`, `tests/smoke.js`, `CLAUDE.md`.
