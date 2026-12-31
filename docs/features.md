# Features

What the game does as of v0.2.0. See the [changelog](../CHANGELOG.md) for what changed and when. For an older version, open this page at its tag, such as [v0.1.0](https://github.com/clincha/Port/blob/v0.1.0/docs/features.md).

## Booking ships

![Booking an offer](images/v0.2.0/booking.png)

Pick an offer on the right, then click a berth on the timeline.

- The block is the ship's slot: when it arrives and how long it may stay.
- The dark line is the estimate. The game runs the ship through a copy of your port with nothing else going on, so a busy port will take longer. If the work doesn't fit, the block says "Too slow".
- Overlaps are allowed but marked in red. The second ship waits at anchor, and its slot runs down while it does.
- Past the end of its slot, a ship charges its late fee every hour, up to 125% of what it pays.

Offers grow as you serve more ships, up to 160 boxes. They disappear 3 hours before arrival.

## Following a ship

![Ships on the timeline](images/v0.2.0/ships.png)

Each docked ship shows:

- **Booked**, **Estimate** and **So far**, in hours since it arrived. The estimate is fixed when it docks. On the timeline, the dark line is the estimate and the orange line is the time taken.
- Boxes left to unload and load, by colour.
- How many of the berth's movers are busy. If some are idle, it says why: the yard is full, or you are short of a colour. Short of a colour usually means you need more trucks.

"Recently left" compares the same three times for the last 6 ships, with what each one earned.

## Running the port

![A busy port](images/v0.2.0/busy-port.png)

- **Cranes** move boxes between the ship and the yard. The black movers do the driving, so a closer yard is faster.
- **Trucks** bring in colours your booked ships are short of, up to 18 hours early, and take away colours nobody has booked. Each trip costs $10. A ship that drops off red before another collects red saves you those trips.
- **Sorters** move boxes from the yard into loading blocks, up to 24 hours before the ship they are for. They keep topping up while it loads. One sorter serves every berth.

If the yard fills up, trucks clear space by taking away boxes that no docked ship needs.

## Building and upgrading

![Upgrading](images/v0.2.0/upgrading.png)

Choose Upgrade and the map shows the price of each upgrade. White dots show the level.

| Building | Where | Level 1 | Level 2 | Level 3 |
| --- | --- | --- | --- | --- |
| Berth | Against the quay | $1,200, 1 ship, up to 4 cranes | | |
| Crane | Quay edge, below a berth | $600, 1 mover | +$700, 2 movers | +$1,600, 4 movers |
| Yard | Between quay and road | $150, 4 boxes | +$250, 9 boxes | +$400, 16 boxes |
| Truck bay | Beside the road | $400, 1 mover | +$500, 2 movers | +$1,100, 4 movers |
| Loading block | Directly below a crane | $200, 4 boxes | +$250, 9 boxes | +$400, 16 boxes |
| Sorter | Between quay and road | $500, 1 mover | +$500, 2 movers | +$1,100, 4 movers |

Daily running costs, by level:

| Building | Level 1 | Level 2 | Level 3 |
| --- | --- | --- | --- |
| Berth | $60 | | |
| Crane | $40 | $70 | $120 |
| Yard, loading block | $5 | $8 | $12 |
| Truck bay, sorter | $25 | $45 | $80 |

Removing a building pays back half of everything spent on it, once it has finished its work or emptied. You always keep at least one berth, crane, yard and truck bay.

In debt you can't build or upgrade, but you can still take ships and remove buildings.

## Keys

- Space: pause or play
- Esc: put down the current tool
