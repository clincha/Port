# Changelog

Every release is tagged, and has a container image with the same version: `ghcr.io/clincha/port:v0.1.0`.

## [0.3.1] - 2026-12-31

### Fixed

- Lag and short freezes with a large, fully upgraded port, most of all on phones. Work estimates are now spread over many frames, so a new one can show "Working it out…" for a moment
- The map no longer moves when the message above it changes length
- On phones, header text no longer wraps and timeline dates no longer overlap

### Changed

- On phones, the build buttons are smaller. Tap one to see what it does
- On touch screens, details stay up for the last building you tapped

## [0.3.0] - 2026-12-31

### Added

- An auto-booker that books offers when they fit a berth and should leave on time. It reserves berth time by the estimate, by how long recent ships actually took, or by a fixed slot length, with a gap between ships
- Speed upgrades for cranes, truck bays and sorters: 1.5x, then 2.25x

### Changed

- Upgrades are now two separate paths, Speed and Capacity, each with its own button. Existing upgrades count as Capacity and cost the same as before
- The map marks upgrades with white squares for capacity and yellow arrows for speed
- "Overlaps" now means the work is expected to clash, not just that two ships' stays cross
- With the auto-booker on, the timeline shades the time reserved for each ship

Saves from earlier versions carry on. Going back to an older version picks up that version's last save.

## [0.2.0] - 2026-12-31

### Added

- Upgrades for cranes, truck bays and sorters: 1, 2, then 4 movers
- Upgrades for yards and loading blocks: 4, 9, then 16 boxes
- Loading blocks, which attach below a crane and hold boxes for the next ship
- Sorters, which fill loading blocks from the yard up to 24 hours before a ship arrives
- For each docked ship: hours booked, estimated and taken so far, and boxes left of each colour
- What is holding a ship up: how many movers are busy, and whether the yard is full or a colour is missing
- A "Recently left" table comparing booked, estimated and actual times
- Ships of up to 160 boxes later in the game (was 60)

### Changed

- The work estimate now comes from running the ship through a copy of your port, so it counts trucks, yard space and upgrades. It stays visible after the ship docks
- Ships over 40 boxes get less time per box than before
- The game runs much faster with a large port

Saves from 0.1.0 carry on in this version. Going back to 0.1.0 picks up the old save as it was before upgrading.

## [0.1.0] - 2026-12-31

The first playable version.

### Added

- Ship offers with cargo to drop off and collect, a pay amount, a stay length and an hourly late fee
- Booking onto a berth timeline, with warnings for overlaps and jobs that are too slow
- Berths, cranes, yards and truck bays, placed on a grid where distance matters
- Four colours of box. Trucks bring in what booked ships are short of and take away what nobody booked
- Daily running costs, and debt that stops building without ending the game
- Removing buildings for half their price
- Pause, 1x, 2x and 5x speed
- Saving in the browser

[0.3.1]: https://github.com/clincha/Port/releases/tag/v0.3.1
[0.3.0]: https://github.com/clincha/Port/releases/tag/v0.3.0
[0.2.0]: https://github.com/clincha/Port/releases/tag/v0.2.0
[0.1.0]: https://github.com/clincha/Port/releases/tag/v0.1.0
