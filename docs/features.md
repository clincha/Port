# Features

What the game does as of v0.4.1. See the [changelog](../CHANGELOG.md) for what changed and when. For an older version, open this page at its tag, such as [v0.4.0](https://github.com/clincha/Port/blob/v0.4.0/docs/features.md).

![A busy port](images/v0.4.1/busy-port.png)

## Goods

| Goods | Price | Takes to arrive | Notes |
| --- | --- | --- | --- |
| Logs | Buy at $14 | 3 days | |
| Lumber | Sells for $16 | | 1 log makes 2, in 1.2 hours |
| Rice | Buy at $9 | 4 days | Needs 3 trust |
| Fish | Buy at $20 | 30 hours | Needs 3 trust. Spoils after 40 hours |
| Sushi | Sells for $28 | | 1 rice and 1 fish make 2, in 1 hour. Spoils after 3 days |

## Contracts

![A contract and its steps](images/v0.4.1/contract.png)

Contracts pay nearly twice the market price for a set amount by a set day. You can hold one at first, and one more for each office you build, up to 4.

An accepted contract lists its steps: what to build, what to order and by when, and when to book the ship that collects it. Each button opens the right form already filled in. The dates are the latest that still meet the deadline. Going earlier leaves room for things to go wrong.

- On time: full pay and 1 trust.
- Late: 10% less for each day, and no trust.
- Part of the order: paid for what was sent. Under 90% costs 1 trust.
- 5 days late: the contract is lost, with a penalty of a quarter of its pay and 2 trust.

Trust brings larger contracts. At 3 trust you can order rice and fish and build a sushi kitchen. Losing trust later doesn't lock them again.

## Ordering ships

![Ordering cargo](images/v0.4.1/ordering.png)

Every order is a ship that needs time at a berth. Choose the cargo, the number of boxes and when it arrives. The outlined block on the timetable is the ship you are about to order. You can also tap the timetable to move it, or press "Next free slot".

Each ship costs $90 on top of its cargo, paid when you order. A ship to collect a contract costs $60 and needs a day's notice.

"Order again" repeats a recent order in one tap, at the next free slot.

"Repeat" places the same order every few days until you stop it. If you can't pay for one, it is skipped.

## Timetable

![Timetable](images/v0.4.1/timetable.png)

Blue ships bring cargo, yellow ships collect contracts, and dashed ones are repeat orders that haven't been placed yet. The block is how long the ship should need.

A ship that stays longer costs $8 an hour. "Send away now" gets rid of it: a ship that brought cargo takes the rest away, and one collecting a contract leaves with what it has. After 2 days of overstaying, it leaves by itself.

## Stock and the local market

![Stock](images/v0.4.1/stock.png)

Trucks sell everything ticked, apart from what your contract needs and the number you choose to keep. Each sale lowers that price a little, and it recovers over a few days. Selling logs, rice or fish as they are gets back half what you paid.

Under $500, the bank lends $1,000. A quarter of what you earn goes to paying back $1,250.

## Reserving yards

Choose "Reserve yards" under Build, pick the goods, then tap the yards to keep for them. You can also tap a single yard and use "Keep for". Reserved yards show a faint icon and fill before the shared ones. Anything else already inside stays until it is used.

## Buildings

| Building | Cost | Per day | Where | What it does |
| --- | --- | --- | --- | --- |
| Berth | $1,800 | $14 | Against the quay | Room for one ship and up to 4 cranes |
| Crane | $900 | $8 | Quay edge, below a berth | 2 movers between ship and yard |
| Yard | $120 | $1 | Between quay and road | Stores 4 boxes |
| Truck bay | $500 | $6 | Beside the road | 2 movers, sells to the local market |
| Sawmill | $800 | $12 | Between quay and road | Logs into lumber, with 2 movers |
| Sushi kitchen | $1,400 | $18 | Between quay and road | Rice and fish into sushi, with 2 movers |
| Office | $700 | $10 | Between quay and road | Lets you hold one more contract. 3 at most |
| Loading block | $300 | $2 | Directly below a crane | Holds 4 boxes for the next ship out |
| Sorter | $700 | $8 | Between quay and road | 2 movers that fill loading blocks |

Movers drive to fetch and deliver every box, so short trips matter. Tap a building to see what it is doing or why it has stopped, to pause a factory, or to remove it for half its price.

## On a phone

<img src="images/v0.4.1/phone.png" alt="The game on a phone" width="300">

The map stays at the top and the tabs below it hold everything else. "Zoom in" shows the map close up, and the Build tab zooms in by itself. Drag the map to move around.

## Keys

- Space: pause or play
- Esc: put down the current building
