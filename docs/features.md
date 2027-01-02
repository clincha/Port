# Features

What the `roads` experiment does. It is for a PC, with a mouse and keyboard. See the [changelog](../CHANGELOG.md) for what changed and when. For the released game, open this page [at its tag](https://github.com/clincha/Port/blob/v0.7.0/docs/features.md).

![A busy port](images/roads/busy-port.png)

## The map

The map is 96 by 64 squares and fills the window. Move with WASD, the arrow keys, the edges of the window or the middle mouse button. The wheel zooms towards the cursor, and H goes back to your port. Click the minimap to jump somewhere.

The panels on the right open and close with the 1 to 5 keys.

## Roads and stations

![Movers at work](images/roads/traffic.gif)

Movers only drive on roads. They keep to the left, queue behind each other and never overlap.

- Road (G): drag from one square to another. It joins whatever roads it starts and ends on. Hold Shift to turn the corner the other way. $10 a square.
- One-way (O): drag along a road in the direction movers should go. Lay road over it to make it two-way again.
- Station (F): click a square between a building and a road. R turns it. $50.
- Remove (X): drag over roads, or click a station or building. Roads and stations refund in full.

Yards, stores, factories and truck bays each need a station facing a road. Yards that touch share their stations. Cranes and loading blocks are their own stations, and need a road below them. A depot only needs a road beside it, and offices and bookers need none.

One mover at a time can use a station. Click one to make it pick up only or drop off only.

A building that isn't connected gets a red mark, and says what it lacks.

If you remove the road under a mover, it moves to the closest road that leads home, even if that is full, and waits beside it. Waiting movers join the road one at a time.

## Traffic

![The traffic overlay](images/roads/traffic-overlay.png)

V shows the traffic: blue roads are moving, amber ones are slow and red ones are queueing. Thicker lines are busier. Point at a road to see how many movers use it, how long they lose there and what they are waiting for. The Movers tab lists the three worst places. Click a mover to see what it is doing and who is in its way.

Movers know where the recent queues were and go round if that is quicker. They don't stop in front of a station they aren't using, unless they have waited a while.

### Gridlock

![Gridlock](images/roads/gridlock.png)

Movers that wait for each other in a circle are stuck. They look for another way for a little over an hour, and then it is up to you. The game slows down, tells you, and rings the movers in red, with an arrow from each to the one in its way. J goes there.

![Clearing it](images/roads/gridlock-fixed.gif)

To clear it, remove the road under one of them and lay it again. To stop it coming back, give them more room:

- Keep stations away from junctions. A mover turning into one holds up the junction behind it.
- Spread stations out, and give busy buildings more than one.
- Add a second way round, or split pick-ups from drop-offs.
- One-way roads can't block each other head on, but trips get longer.
- More movers don't help a full road.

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

![A contract and its steps](images/roads/contract.png)

Contracts pay nearly twice the market price for a set amount by a set day. You can hold one at first, and one more for each office you build, up to 4.

An accepted contract shows how long is left and the next thing to do. Once its supplies are sorted and its ship is booked, it shrinks to two lines and moves below the ones that need you.

Click a contract to see all its steps: what to build, what to order and by when, and when to book the ship that collects it. Each button opens the right form already filled in. The dates are the latest that still meet the deadline. Going earlier leaves room for things to go wrong.

- On time: full pay and 1 trust.
- Late: 10% less for each day, and no trust.
- Part of the order: paid for what was sent. Under 90% costs 1 trust.
- 5 days late: the contract is lost, with a penalty of a quarter of its pay and 2 trust.

### Will it be ready?

Every offer and contract shows when its goods should be ready, and how long that leaves. The collection form shows the same for the time you pick, and suggests one that leaves a few hours to spare.

The forecast counts what is in the port, what is on order, repeat orders, how fast your factories work, and your other contracts, with the earliest deadline served first. About half the time it is right to within a few hours, and nine times in ten to within a day. Busy movers, a full quay or an order you can't pay for can make things later than it says.

- "Ready by Day 9, 3 days to spare" needs nothing from you.
- "12 of 30 covered. Order the rest by Day 6" means there is not enough on the way.
- "Would hold up your 20 sushi" means taking the offer would make another contract late.

### Trust

Trust brings larger contracts. At 3 trust you can order rice and fish and build a sushi kitchen, and at 6 you can order steel and build a furniture workshop. A buying office needs 8, and a contract booker 12. Losing trust later doesn't lock them again.

### Regular customers

Each on-time delivery improves your standing with that customer. They go from New to Known, Regular and Partner, pay up to 18% more, and come to you more often.

Regulars and Partners also offer deals: 3 deliveries a few days apart, with a bonus of 30% at the end.

Late or short deliveries lower your standing, and missed ones lower it a lot. If it runs out, they go elsewhere for 10 days.

### Contract booker

A contract booker runs one berth for one product. Build it, then choose both in the bar at the bottom. You can change them later.

- It takes the best-paid offer for its product that should be ready in time, won't hold up your other contracts, and has room in the yards. Then it books the ship.
- It works on one contract at a time, and doesn't use your contract slots. Its contracts are marked "Booker".
- Nothing else can use its berth: not your orders, repeat orders, the buying office or passing ships. You always need one berth without a booker.
- It leaves rush jobs and 3-delivery deals for you.
- It doesn't order supplies. Set a Keep for its product, so trucks leave it some, and for what the product is made from, so a buying office orders more.

If you remove it, its contract becomes yours.

### Rush jobs

Now and then a customer needs a small amount within about 3 days, and pays nearly twice as much as a normal contract. The offer lasts 18 hours and doesn't use a contract slot. New cargo often can't get here in time, so these reward keeping some stock.

### Passing ships

At other times a ship passes with cargo at 45% off. You have 18 hours to take it, and need a berth free within a day and somewhere to put it all.

The game slows to 1x when either turns up. You can switch that off under Contracts.

## Movers

![Movers](images/roads/movers.png)

Movers carry every box between the quay, yards, factories and trucks. Cranes only lift between the ship and the quay, and stop when the quay below them is full.

Boxes far from a station take a little longer to fetch, so spread stations along a block of yards.

You start with 3. Each one costs $300, plus $4 a day, and a depot has room for 4. The Movers tab shows how busy they were each hour for the last 5 days. Point at the graph, or click it, to read one hour. "Fill" buys enough movers for all the free spaces, or as many as you can pay for.

The tab also lets you choose what they do first: ships, factories or trucks.

## Ordering ships

![Ordering cargo](images/roads/ordering.png)

Every order is a ship that needs time at a berth. Choose the cargo, the number of boxes and when it arrives. The outlined block on the timetable is the ship you are about to order. You can also click the timetable to move it, or press "Next free slot".

The price of each cargo is marked cheap, normal or dear compared with its usual price.

Each ship costs $90 on top of its cargo, paid when you order. A ship to collect a contract costs $60 and needs a day's notice.

"Order again" repeats a recent order in one click, at the next free slot.

"Repeat" places the same order every few days until you stop it. If you can't pay for one, it is skipped.

## Timetable

![Timetable](images/roads/timetable.png)

Blue ships bring cargo, yellow ships collect contracts, and dashed ones are repeat orders that haven't been placed yet. The block is how long the ship should need.

A ship that stays longer costs $8 an hour. Click its berth, on the map or by name on the timetable, and choose "Send away now" to get rid of it: a ship that brought cargo takes the rest away, and one collecting a contract leaves with what it has. After 2 days of overstaying, it leaves by itself.

## Stock and the local market

![Stock](images/roads/stock.png)

The row at the top shows how much of each good is in the port, and beside the lock, how much of it your contracts need. Click it to open Stock, which also lists what is still missing, what is coming, and every recipe. Factories under Build show their recipe too.

Trucks sell everything ticked, apart from what your contracts need. Two numbers for each good set how much you hold:

- Keep is the least you want, on top of what your contracts need. Trucks leave that many.
- Most is a limit. Factories stop making more once you have that many, and trucks sell anything above it, ticked or not. What your contracts need is never sold.

### Buying office

With a buying office, Keep also orders cargo. When the logs, rice, fish or steel that are here and on the way fall below it, the office orders more, at the next free slot. You can choose the berth it uses. It pays the usual price and ship fee, and tells you if you can't afford an order.

### Prices

Prices drift up and down by as much as 40%, a little each day, and the line beside each one shows the last two weeks. Each sale also lowers that price a little, and it recovers over a few days. Selling logs, rice or fish as they are gets back half what you paid.

Under $500, the bank lends $1,000. A quarter of what you earn goes to paying back $1,250.

## Reserving yards

Choose "Reserve yards" under Build, pick the goods, then click the yards to keep for them. You can also click a single yard and use "Keep for". Reserved yards show a faint icon and fill before the shared ones. Anything else already inside stays until it is used.

## Buildings

| Building | Cost | Per day | Where | What it does |
| --- | --- | --- | --- | --- |
| Berth | $1,800 | $10 | Against the quay | Room for one ship and up to 4 cranes |
| Crane | $700 | $6 | Quay edge, below a berth | Lifts boxes between ship and quay, with room for 3 waiting |
| Yard | $120 | $1 | On land | Stores 4 boxes |
| Timber shed | $800 | $4 | On land | Stores 32 logs or lumber |
| Cold store | $1,100 | $16 | On land | Stores 24 fish or sushi, which last twice as long. Needs 3 trust |
| Truck bay | $500 | $4 | Beside the town road | Sells to the local market |
| Sawmill | $800 | $8 | On land | Logs into lumber |
| Sushi kitchen | $1,400 | $12 | On land | Rice and fish into sushi |
| Workshop | $2,200 | $16 | On land | Lumber and steel into furniture. Needs 6 trust |
| Mover depot | $250 | $1 | On land | Room for 4 movers |
| Loading block | $300 | $2 | On the quay, beside a crane | Holds 4 boxes for the next ship out |
| Office | $700 | $6 | On land | Lets you hold one more contract. 3 at most |
| Buying office | $1,500 | $12 | On land | Orders cargo for you. Needs 8 trust. 1 at most |
| Contract booker | $3,000 | $20 | On land | Takes contracts for one product, with a berth to itself. Needs 12 trust |

Short trips and clear roads matter, as movers drive to every box. Click a building to see what it is doing or why it has stopped, to pause a factory, or to remove it for half its price.

![Build](images/roads/build.png)

## Upgrades

![Choosing an upgrade](images/roads/upgrade.png)

Most buildings can have one of two upgrades, for good. Click a building and choose "Upgrade", or pick "Upgrade" under Build and then click one. A gold corner marks the ones you have upgraded. After upgrading a yard, click others to give them the same.

| Building | Upgrade | Cost | Per day | What it does |
| --- | --- | --- | --- | --- |
| Berth | Second crew | $1,000 | $14 | Its cranes work a third faster |
| Berth | Mooring deal | $600 | $2 | No overstay fees for the first 12 hours |
| Crane | Fast hoist | $500 | $8 | Lifts half as fast again |
| Crane | Wide apron | $300 | $1 | Twice the room on the quay, so it waits less for movers |
| Yard | Stacked | $90 | $1 | Holds 8 boxes, but movers take longer to reach them |
| Yard | Chilled | $110 | $2 | Fish and sushi last half as long again |
| Truck bay | Second truck | $400 | $8 | Serves twice as many movers at once, each twice as fast |
| Truck bay | Market stall | $400 | $4 | Sells for 10% more, but each sale takes three times as long |
| Sawmill | Quick | $700 | $12 | Works half as fast again |
| Sawmill | Careful | $700 | $2 | Makes half as much again from the same goods, but takes half as long again |
| Sushi kitchen | Quick | $1,000 | $16 | Works half as fast again |
| Sushi kitchen | Careful | $1,000 | $4 | Makes half as much again from the same goods, but takes half as long again |
| Workshop | Quick | $1,600 | $22 | Works half as fast again |
| Workshop | Careful | $1,600 | $6 | Makes half as much again from the same goods, but takes half as long again |
| Mover depot | Fast movers | $400 | $8 | Its movers drive a third faster |
| Mover depot | Bigger depot | $200 | $1 | Houses 7 movers instead of 4 |
| Office | Agent | $500 | $6 | Brings one more offer to choose from |
| Office | Better terms | $500 | $6 | New offers allow one more day |

## Keys

| Key | |
| --- | --- |
| WASD or arrows | Move the map |
| H | Go to your port |
| 1 to 5 | Open or close a panel |
| T, M | Timetable, minimap |
| V | Traffic |
| J | Go to a gridlock |
| G, O, F, X | Road, one-way, station, remove |
| R | Turn a station |
| Space, - and + | Pause or play, slower and faster |
| Right click or Esc | Put down what you are building |
| ? | This list |
