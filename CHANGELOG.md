# Changelog

Every release is tagged, and has a container image with the same version: `ghcr.io/clincha/port:v0.1.0`.

## Roads (experiment, on the `roads` branch)

PC only, with its own saves. It may never be released.

### Stage 3: traffic

- Movers take up space. They queue on roads, at junctions and at stations, and never overlap
- Movers can gridlock. They look for another way for a little over an hour, then stay stuck until you change the roads
- Gridlock is ringed in red, with arrows showing who is in whose way. J goes to it, and the game slows to 1x
- Traffic overlay (V) shows where movers are slow or queueing. Point at a road for how long they lose there and why
- The Movers tab lists the three worst places, and clicking a mover says what holds it up
- Movers go round recent queues if that is quicker

### Stage 2: roads and stations

- Movers only drive on roads, and keep to the left. Drag to lay a road (G), and drag along one to make it one-way (O)
- Every yard, store, factory and truck bay needs a station (F) facing a road. Yards that touch share their stations
- Cranes and loading blocks are their own stations, with a road below them. Loading blocks go beside a crane instead of below it
- Offices and bookers need no road, and a depot needs one beside it
- A building that isn't connected says why, and is marked on the map
- Roads and stations refund in full. Movers on a road you remove wait beside the closest one and join it one at a time
- Boxes further from a station take a little longer to fetch
- Movers are faster, as they no longer drive straight, and stacked yards take twice as long to reach rather than four times
- Ship times use the distance by road

### Stage 1: map and camera

- The map is 96 by 64 squares and fills the window. The town road runs down the left side
- Move with WASD, the arrow keys, the edges of the window or the middle mouse button, and zoom with the wheel
- Minimap, and panels that open and close with the 1 to 5 keys. T hides the timetable and M the minimap
- Movers drive a third faster, as trips are longer
- Layouts for phones and tablets are gone

## [0.7.0] - 2027-01-02

### Added

- Contract booker, at 12 trust. Choose a product and a berth, and it takes contracts for that product that the forecast says will be ready in time, then books their ships. It works on one at a time, on top of the contracts you can hold yourself. Nothing else can use its berth

Games from v0.6.1 carry on. The old save is kept too, so going back to v0.6.1 returns to it as it was.

## [0.6.1] - 2027-01-02

### Added

- The Movers tab has a graph of how busy your movers were each hour for the last 5 days. Point at it, or tap it, to read an hour
- A button to fill every free mover space at once, or as many as you can pay for

Games from v0.6.0 carry on. The graph starts empty.

## [0.6.0] - 2027-01-02

### Added

- Every offer, contract and collection now forecasts when the goods will be ready, and whether that is in time. Offers also show what they take and what that costs, and warn you if they would hold up another contract
- Most buildings can have one of two upgrades, such as stacked yards that hold 8 boxes, or a careful workshop that makes more from the same goods
- Timber shed and cold store, which hold far more than yards in the same space but only take certain goods
- "Most" in Stock limits how much of a good you hold. Factories stop there and trucks sell the rest
- Buying office, at 8 trust, which orders cargo when it falls below "Keep"

### Changed

- Build is a tab on every screen, as on tablets
- Contracts count repeat orders that are still to be placed
- The time suggested for a collection is a few hours after the goods should be ready

### Fixed

- Any building that goes between the quay and the road can now use the row beside the road

Games from v0.5.4 carry on. The old save is kept too, so going back to v0.5.4 returns to it as it was.

## [0.5.4] - 2027-01-02

### Fixed

- The workshop could stand idle when lumber contracts had reserved all the lumber, even if a furniture contract was due sooner. Lumber now goes to whichever contract is due first

### Added

- A contract card warns you when its ship is booked to come before the goods are likely to be ready

Games from v0.5.3 carry on.

## [0.5.3] - 2027-01-01

### Changed

- Contracts are now short cards that show only the next thing to do, and how long is left. Tap one to see every step
- Once its supplies are sorted and its ship is booked, a contract shrinks to two lines and moves below the ones that need you

Games from v0.5.2 carry on.

## [0.5.2] - 2027-01-01

### Changed

- On tablets, Build is now a tab beside Contracts, Ships, Movers and Stock. The whole timetable fits on screen and the map is larger
- The timetable no longer has a line of text under each berth. Tap a berth, on the map or by name on the timetable, to see what its ship is doing. "Send away now" is there too
- The map makes room for the timetable as you add berths

### Fixed

- The goods row no longer hides its locks on narrow tablets

Games from v0.5.1 carry on.

## [0.5.1] - 2027-01-01

### Added

- A row below the map shows how much of each good you have, and how much of that is reserved for contracts
- Recipes are listed under Stock, and shown on each factory under Build and when you tap one. Offers say what they take to make

### Changed

- The Stock table counts everything in the port, including what is in factories and on the quay, and shows what is reserved and still missing

Games from v0.5.0 carry on.

## [0.5.0] - 2027-01-01

### Added

- Movers are now separate. Buy them one at a time, house them in depots, and choose whether ships, factories or trucks come first. A Movers tab shows how busy they are
- Prices change every day, for what you buy and what you sell. Each good shows its last two weeks
- Rush jobs: small orders within about 3 days, for nearly double the usual pay. They don't use a contract slot
- Passing ships with cargo at 45% off, if you have the berth and yards to take it
- Regular customers. Deliver on time and they pay more and offer 3-delivery deals with a bonus. Let them down and they go elsewhere
- Furniture, made from lumber and steel in a workshop. Needs 6 trust

### Changed

- Cranes only lift between ship and quay, and cost $700. They stop when the quay below them is full
- Most buildings cost less to run
- Fish lasts 2 days and sushi 4 days
- Rush jobs and passing ships slow the game to 1x. This can be switched off

### Removed

- The sorter. Any mover fills loading blocks when there is nothing else to do

Games from v0.4.1 don't carry over. They stay saved, and come back if you go back to v0.4.1.

## [0.4.1] - 2027-01-01

### Added

- Offices, $700 each and up to 3. Each one lets you hold another contract. Free and locked contract slots now show under Contracts
- Yards can be reserved for one kind of goods, either one at a time or with "Reserve yards" under Build
- "Order again" repeats a recent order in one tap, at the next free slot

### Changed

- A new game starts with a sawmill, 30 lumber, 8 logs, a first contract whose ship is 3 hours away, and more logs at sea
- Contract steps share out your stock when you hold several, with the earliest deadline first
- The advice to add yards now says whether the goods won't fit, or would only just fit

Games from v0.4.0 carry on.

## [0.4.0] - 2027-01-01

A rework of what the game is about. You now order cargo, process it and sell the result, instead of being paid to handle other people's boxes.

### Added

- Goods: logs, lumber, rice, fish and sushi, each with its own icon. Fish and sushi spoil
- Factories: a sawmill turns logs into lumber, and a sushi kitchen turns rice and fish into sushi. Their movers fetch and deliver, so where you put them matters
- Ordering: pick the cargo, how much, and when it arrives, days ahead. Orders can repeat
- A local market. Trucks sell your spare goods, and prices dip when you sell a lot
- Contracts, one at a time. They pay more than the market, and a ship collects the goods. The game works out what to order and by when
- Trust, earned by delivering on time and lost by missing contracts. It opens rice, fish and the kitchen, and brings larger contracts
- Bank loans, for getting out of trouble
- Any building can be tapped to see what it is doing. Factories can be paused
- A zoom button for the map on phones

### Changed

- A day takes 2 minutes at 1x, up from 30 seconds. Speeds are 1x, 3x and 8x
- The timetable covers a week, and tapping it sets when the next ship arrives
- New look: smaller controls, quieter colours and no pop-up money
- On phones the map stays on screen, with everything else in tabs below it
- Cranes, truck bays and sorters start with 2 movers
- A ship that overstays by 2 days gives up and leaves, so a full yard can't block a berth for good

### Removed

- The auto-booker, replaced by repeat orders
- Handling fees and ship offers
- Speed and Capacity upgrades. One-off upgrades with trade-offs are planned to replace them

Games from earlier versions don't carry over. They stay saved, and come back if you go back to v0.3.1.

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
