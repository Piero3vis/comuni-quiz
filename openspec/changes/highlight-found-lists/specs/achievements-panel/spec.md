## ADDED Requirements

### Requirement: Found-comuni lists highlight on the map
The lists of found comuni in the achievements panel (names, largest by area, provincial treasures, Borghi più belli, lakes, words of Elementare) SHALL highlight their comuni on the map while the pointer is over them: one entry highlights its comune, the list title highlights every comune in the list. Only comuni already found MUST be highlighted, and the camera MUST NOT move. A highlighted comune that is small on screen SHALL also be marked with a ring of fixed on-screen size.

#### Scenario: One entry
- **WHEN** the pointer is over "1. Roma" in "Più estesi trovati"
- **THEN** Roma is highlighted on the map, and the highlight disappears when the pointer leaves the list

#### Scenario: Whole list
- **WHEN** the pointer is over the title "Tesori trovati (n)"
- **THEN** all the n treasures found are highlighted, each with a ring if it is small on screen

#### Scenario: No hints
- **WHEN** a list is rendered
- **THEN** it refers only to comuni already found

#### Scenario: Touch
- **WHEN** an entry is tapped on a device without hover
- **THEN** its comune is highlighted for a couple of seconds
