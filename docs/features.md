# Features

What the game does as of v0.5.4. See the [changelog](../CHANGELOG.md) for what changed and when. For an older version, open this page at its tag, such as [v0.4.1](https://github.com/clincha/Port/blob/v0.4.1/docs/features.md).

![A busy port](images/v0.5.3/busy-port.png)

## Goods

| Goods | Price | Takes to arrive | Notes |
| --- | --- | --- | --- |
| Logs | Buy at $14 | 3 days | |
| Lumber | Sells for $16 | | 1 log makes 2, in 1.2 hours |
| Rice | Buy at $9 | 4 days | Needs 3 trust |
| Fish | Buy at $20 | 30 hours | Needs 3 trust. Spoils after 2 days |
| Sushi | Sells for $28 | | 1 rice and 1 fish make 2, in 1 hour. Spoils after 4 days |
| Steel | Buy at $30 | 4 days | Needs 6 trust |
| Furniture | Sells for $84 | | 2 lumber and 1 steel make 1, in 2 hours |

These are the usual prices. They change every day, see [the market](#stock-and-the-local-market).

## Contracts

![A contract and its steps](images/v0.5.3/contract.png)

Contracts pay nearly twice the market price for a set amount by a set day. You can hold one at first, and one more for each office you build, up to 4.

An accepted contract shows how long is left and the next thing to do. Once its supplies are sorted and its ship is booked, it shrinks to two lines and moves below the ones that need you.

Tap a contract to see all its steps: what to build, what to order and by when, and when to book the ship that collects it. Each button opens the right form already filled in. The dates are the latest that still meet the deadline. Going earlier leaves room for things to go wrong.

- On time: full pay and 1 trust.
- Late: 10% less for each day, and no trust.
- Part of the order: paid for what was sent. Under 90% costs 1 trust.
- 5 days late: the contract is lost, with a penalty of a quarter of its pay and 2 trust.

Trust brings larger contracts. At 3 trust you can order rice and fish and build a sushi kitchen, and at 6 you can order steel and build a furniture workshop. Losing trust later doesn't lock them again.

### Regular customers

Each on-time delivery improves your standing with that customer. They go from New to Known, Regular and Partner, pay up to 18% more, and come to you more often.

Regulars and Partners also offer deals: 3 deliveries a few days apart, with a bonus of 30% at the end.

Late or short deliveries lower your standing, and missed ones lower it a lot. If it runs out, they go elsewhere for 10 days.

### Rush jobs

Now and then a customer needs a small amount within about 3 days, and pays nearly twice as much as a normal contract. The offer lasts 18 hours and doesn't use a contract slot. New cargo often can't get here in time, so these reward keeping some stock.

### Passing ships

At other times a ship passes with cargo at 45% off. You have 18 hours to take it, and need a berth free within a day and somewhere to put it all.

The game slows to 1x when either turns up. You can switch that off under Contracts.

## Movers

![Movers](images/v0.5.3/movers.png)

Movers carry every box between the quay, yards, factories and trucks. Cranes only lift between the ship and the quay, and stop when the quay below them is full.

You start with 3. Each one costs $300, plus $4 a day, and a depot has room for 4. The Movers tab shows how busy they have been, and lets you choose what they do first: ships, factories or trucks.

## Ordering ships

![Ordering cargo](images/v0.5.3/ordering.png)

Every order is a ship that needs time at a berth. Choose the cargo, the number of boxes and when it arrives. The outlined block on the timetable is the ship you are about to order. You can also tap the timetable to move it, or press "Next free slot".

The price of each cargo is marked cheap, normal or dear compared with its usual price.

Each ship costs $90 on top of its cargo, paid when you order. A ship to collect a contract costs $60 and needs a day's notice.

"Order again" repeats a recent order in one tap, at the next free slot.

"Repeat" places the same order every few days until you stop it. If you can't pay for one, it is skipped.

## Timetable

![Timetable](images/v0.5.3/timetable.png)

Blue ships bring cargo, yellow ships collect contracts, and dashed ones are repeat orders that haven't been placed yet. The block is how long the ship should need.

A ship that stays longer costs $8 an hour. Tap its berth, on the map or by name on the timetable, and choose "Send away now" to get rid of it: a ship that brought cargo takes the rest away, and one collecting a contract leaves with what it has. After 2 days of overstaying, it leaves by itself.

## Stock and the local market

![Stock](images/v0.5.3/stock.png)

The row below the map shows how much of each good is in the port, and beside the lock, how much of it your contracts need. Tap it to open Stock, which also lists what is still missing, what is coming, and every recipe. Factories under Build show their recipe too.

Trucks sell everything ticked, apart from what your contracts need and the number you choose to keep. Prices drift up and down by as much as 40%, a little each day, and the line beside each one shows the last two weeks. Each sale also lowers that price a little, and it recovers over a few days. Selling logs, rice or fish as they are gets back half what you paid.

Under $500, the bank lends $1,000. A quarter of what you earn goes to paying back $1,250.

## Reserving yards

Choose "Reserve yards" under Build, pick the goods, then tap the yards to keep for them. You can also tap a single yard and use "Keep for". Reserved yards show a faint icon and fill before the shared ones. Anything else already inside stays until it is used.

## Buildings

| Building | Cost | Per day | Where | What it does |
| --- | --- | --- | --- | --- |
| Berth | $1,800 | $10 | Against the quay | Room for one ship and up to 4 cranes |
| Crane | $700 | $6 | Quay edge, below a berth | Lifts boxes between ship and quay, with room for 3 waiting |
| Yard | $120 | $1 | Between quay and road | Stores 4 boxes |
| Truck bay | $500 | $4 | Beside the road | Sells to the local market |
| Sawmill | $800 | $8 | Between quay and road | Logs into lumber |
| Sushi kitchen | $1,400 | $12 | Between quay and road | Rice and fish into sushi |
| Workshop | $2,200 | $16 | Between quay and road | Lumber and steel into furniture. Needs 6 trust |
| Mover depot | $250 | $1 | Between quay and road | Room for 4 movers |
| Loading block | $300 | $2 | Directly below a crane | Holds 4 boxes for the next ship out |
| Office | $700 | $6 | Between quay and road | Lets you hold one more contract. 3 at most |

Short trips matter, as movers drive to every box. Tap a building to see what it is doing or why it has stopped, to pause a factory, or to remove it for half its price.

## On a tablet or phone

On touch screens, Build is a tab beside the others, which leaves room for the whole timetable on a tablet.

<img src="images/v0.5.3/phone.png" alt="The game on a phone" width="300">

On a phone, the map stays at the top and the tabs below it hold everything else. "Zoom in" shows the map close up, and the Build tab zooms in by itself. Drag the map to move around.

## Keys

- Space: pause or play
- Esc: put down the current building
