# Features

What the game does as of v0.1.0. See the [changelog](../CHANGELOG.md) for what changed and when.

## Booking ships

![Booking an offer](images/v0.1.0/booking.png)

Pick an offer on the right, then click a berth on the timeline.

- The block is the ship's slot: when it arrives and how long it may stay.
- The thick line is roughly how long the work takes with that berth's cranes. If it doesn't fit, the block says "Too slow".
- Overlaps are allowed but marked in red. The second ship waits at anchor, and its slot runs down while it does.
- Past the end of its slot, a ship charges its late fee every hour, up to 125% of what it pays.

Offers grow as you serve more ships. They disappear 3 hours before arrival.

## Running the port

![A busy port](images/v0.1.0/busy-port.png)

- **Ships** show solid boxes to drop off and outlined boxes to collect. The label above gives the time left, and says why if work has stopped.
- **Cranes** move boxes between the ship and the yard, one at a time. The black mover does the driving, so a closer yard is faster.
- **Trucks** bring in colours your booked ships are short of, up to 18 hours early, and take away colours nobody has booked. Each trip costs $10. A ship that drops off red before another collects red saves you those trips.

If the yard fills up, trucks clear space by taking away boxes that no docked ship needs.

## Building

![Placing a yard](images/v0.1.0/building.png)

| Building | Cost | Per day | Where | What it does |
| --- | --- | --- | --- | --- |
| Berth | $1,200 | $60 | Against the quay | Room for one ship and up to 4 cranes |
| Crane | $600 | $40 | Quay edge, below a berth | One mover between ship and yard |
| Yard | $150 | $5 | Between quay and road | Stores 4 boxes |
| Truck bay | $400 | $25 | Beside the road | One mover between yard and road |

Removing a building pays back half its price, once it has finished its work or emptied. You always keep at least one of each.

In debt you can't build, but you can still take ships and remove buildings.

## Keys

- Space: pause or play
- Esc: put down the current tool
