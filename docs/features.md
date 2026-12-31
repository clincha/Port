# Features

What the game does as of v0.3.1. See the [changelog](../CHANGELOG.md) for what changed and when. For an older version, open this page at its tag, such as [v0.1.0](https://github.com/clincha/Port/blob/v0.1.0/docs/features.md).

## Booking ships

![Booking an offer](images/v0.3.0/booking.png)

Pick an offer on the right, then click a berth on the timeline.

- The block is the ship's slot: when it arrives and how long it may stay.
- The dark line is the estimate. The game runs the ship through a copy of your port with nothing else going on, so a busy port will take longer. If the work doesn't fit, the block says "Too slow".
- If the work is expected to clash with another ship, the block says "Overlaps". You can still book it. The second ship waits at anchor, and its slot runs down while it does.
- Past the end of its slot, a ship charges its late fee every hour, up to 125% of what it pays.

Offers grow as you serve more ships, up to 160 boxes. They disappear 3 hours before arrival.

## Auto-booking

![Auto-booker settings](images/v0.3.0/auto-booker.png)

Tick "Auto-book ships" and the game books offers for you. It only takes a ship if a berth is free when the ship arrives, the work won't run into the next ship, and it should leave on time. If several berths suit, it picks the quickest. You can still book by hand.

"Reserve berth time by" sets how long it keeps the berth for each ship:

- **Estimated**: the estimated work time. Fits in the most ships, but a busy port can run over.
- **Actual**: the estimate multiplied by how your last 6 ships really went. If they took 1.2 times as long as estimated, it reserves 1.2 times the estimate.
- **Fixed**: the same number of hours for every ship. Ships that need longer are skipped.

"Gap between ships" adds spare hours between one ship and the next.

While it is on, the darker part of each block on the timeline is the reserved time.

## Following a ship

![Ships on the timeline](images/v0.3.0/ships.png)

Each docked ship shows:

- **Booked**, **Estimate** and **So far**, in hours since it arrived. The estimate is fixed when it docks. On the timeline, the dark line is the estimate and the orange line is the time taken.
- Boxes left to unload and load, by colour.
- How many of the berth's movers are busy. If some are idle, it says why: the yard is full, or you are short of a colour. Short of a colour usually means you need more trucks.

"Recently left" compares the same three times for the last 6 ships, with what each one earned.

## Running the port

![A busy port](images/v0.3.0/busy-port.png)

- **Cranes** move boxes between the ship and the yard. The black movers do the driving, so a closer yard is faster.
- **Trucks** bring in colours your booked ships are short of, up to 18 hours early, and take away colours nobody has booked. Each trip costs $10. A ship that drops off red before another collects red saves you those trips.
- **Sorters** move boxes from the yard into loading blocks, up to 24 hours before the ship they are for. They keep topping up while it loads. One sorter serves every berth.

If the yard fills up, trucks clear space by taking away boxes that no docked ship needs.

## Building and upgrading

![Upgrading](images/v0.3.0/upgrading.png)

| Building | Cost | Per day | Where | What it does |
| --- | --- | --- | --- | --- |
| Berth | $1,200 | $60 | Against the quay | Room for one ship and up to 4 cranes |
| Crane | $600 | $40 | Quay edge, below a berth | One mover between ship and yard |
| Yard | $150 | $5 | Between quay and road | Stores 4 boxes |
| Truck bay | $400 | $25 | Beside the road | One mover between yard and road |
| Loading block | $200 | $5 | Directly below a crane | Holds 4 boxes for the next ship |
| Sorter | $500 | $25 | Between quay and road | One mover from yard to loading blocks |

Upgrades come in two paths. You can mix them on one building. Choose a path and the map shows the prices.

**Speed** makes movers drive and lift faster. It costs little to run.

| Building | 1.5x | 2.25x |
| --- | --- | --- |
| Crane | $500, +$5 a day | $1,100, +$15 a day |
| Truck bay, sorter | $350, +$5 a day | $750, +$10 a day |

**Capacity** adds movers or room. It does more for a busy berth, but costs more to run.

| Building | First | Second |
| --- | --- | --- |
| Crane | $700 for 2 movers, +$30 a day | $1,600 for 4 movers, +$80 a day |
| Truck bay, sorter | $500 for 2 movers, +$20 a day | $1,100 for 4 movers, +$55 a day |
| Yard, loading block | $250 for 9 boxes, +$3 a day | $400 for 16 boxes, +$7 a day |

The daily costs are the total added at that step, not on top of the step before. On the map, white squares are capacity upgrades and yellow arrows are speed upgrades.

Removing a building pays back half of everything spent on it, once it has finished its work or emptied. You always keep at least one berth, crane, yard and truck bay.

In debt you can't build or upgrade, but you can still take ships and remove buildings.

## Keys

- Space: pause or play
- Esc: put down the current tool
