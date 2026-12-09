## ADDED Requirements

### Requirement: Found comuni per group achievement
The categories Isole, Cammini, Storia, Repubbliche marinare, Minoranze linguistiche, Stesso cognome and Confini SHALL each have a closed list of the comuni found, with one line per group that has at least one found comune, showing the group name, found and total count, and the names of the found comuni in alphabetical order. Grandi città SHALL have a list of the found cities ranked by population. The lists MUST contain only comuni already found, and a group that is the union of the others MUST NOT be listed.

#### Scenario: Unlocked group
- **WHEN** the player has found Amalfi, Genova, Pisa and Venezia
- **THEN** the list in Repubbliche marinare contains "Le quattro repubbliche marinare (4/4): Amalfi, Genova, Pisa, Venezia"

#### Scenario: Group in progress
- **WHEN** only some comuni of a group are found
- **THEN** its line shows those comuni and the count, and nothing about the missing ones

#### Scenario: Union group
- **WHEN** the Isole list is shown
- **THEN** there is a line for Isole Eolie and none for "Tutte le isole minori italiane"

#### Scenario: Large cities
- **WHEN** Roma is found
- **THEN** "Grandi città trovate" starts with "1. Roma"
