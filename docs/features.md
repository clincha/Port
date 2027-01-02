# Features

What the game does as of v0.9.0. See the [changelog](../CHANGELOG.md) for what changed and when. For an older version, open this page at its tag, such as [v0.4.1](https://github.com/clincha/Port/blob/v0.4.1/docs/features.md).

![A busy port](images/v0.9.0/busy-port.png)

## Goods

| Goods | Price | Takes to arrive | Notes |
| --- | --- | --- | --- |
| Logs | Order at $16 | 3 days | |
| Lumber | Sells for $16 | | 1 log makes 2, in 1.2 hours |
| Rice | Order at $10 | 4 days | Needs 3 trust |
| Fish | Order at $23 | 30 hours | Needs 3 trust. Spoils after 2 days |
| Sushi | Sells for $28 | | 1 rice and 1 fish make 2, in 1 hour. Spoils after 4 days |
| Steel | Order at $35 | 4 days | Needs 6 trust |
| Furniture | Sells for $84 | | 2 lumber and 1 steel make 1, in 2 hours |
| Tinned fish | Sells for $34 | | 2 fish and 1 steel make 3, in 1.5 hours. Never spoils. Needs a small town |
| Cabins | Sell for $340 | | 6 lumber, 2 steel and 1 furniture make 1, in 4 hours. Needs a town |

These are the usual prices. They change every day, see [the market](#stock-and-the-local-market). Logs, rice, fish and steel cost less from [outposts](#outposts), if you fetch them yourself.

## The region

![The region map](images/v0.9.0/region.png)

"Region", at the top of the map, shows everywhere you can trade. Tap a place to see what it sells or wants. The buttons beside it go straight to each of your ports. A dot on a button means that port, or one of your ships, needs you. Every port keeps running whichever one you are looking at.

### Outposts

Logging camps, fisheries, a farm and a steelworks each sell one good. They belong to other people, so all you can do is send a ship and buy. Their stores refill a little every day, and the price goes up as they empty: from about half of what ordering costs, to about the same.

| Outpost | Sells | Holds | Adds a day |
| --- | --- | --- | --- |
| Pinewood Camp | Logs | 60 | 16 |
| Tall Firs Camp | Logs | 90 | 22 |
| Gull Rock Fishery | Fish | 40 | 14 |
| Deep Bank Fishery | Fish | 50 | 18 |
| Low Meadows Farm | Rice | 60 | 16 |
| Ember Steelworks | Steel | 50 | 14 |

### Your own ships

| Ship | Holds | Speed | Cost | Per day | Needs |
| --- | --- | --- | --- | --- | --- |
| Coaster | 16 | Fast | $2,500 | $10 | 6 trust |
| Freighter | 36 | Steady | $6,000 | $22 | 12 trust |
| Bulk carrier | 60 | Slow | $11,000 | $34 | 20 trust |

![Setting a route](images/v0.9.0/route.png)

Buy a ship under Region, then tap places on the map in the order it should visit them. At an outpost, choose how much of the ship to fill. At one of your ports it unloads everything, and you choose what it loads next. It repeats the route until you stop it, or makes one trip if you untick "Keep repeating".

- Your ships need a berth like any other, and appear on the timetable with a dark outline. They never pay overstay fees.
- They load only what is spare: not what your contracts need, and not what Keep holds back. If there isn't enough, they wait 12 hours and leave with what they have.
- They stop buying when the port they are going to has plenty or no room, and the ship's card says so.
- Forecasts count what they are bringing. Trucks leave what they are due to load.

A stopped ship sells for half its price.

### More ports

| Port | Costs | Pays more for |
| --- | --- | --- |
| Harwick | Yours from the start | |
| Coldbay | 40 trust | Lumber, furniture, tinned fish, cabins |
| Sunmere | 80 trust | Sushi, furniture, cabins |

Opening a port spends the trust, so contracts get smaller until you earn it back, but everything you have unlocked stays unlocked. You get land, a berth, a crane, a truck bay, 6 yards and 3 movers. Make goods there, or ship them in from another port. Money and trust are shared. Buildings, stock, movers and contracts belong to each port.

Each town pays up to 60% more for what it wants, and half the usual price for anything else.

### Towns

Towns grow as you sell them what they want, by truck or on contracts: from a village to a small town at $20,000, a town at $60,000, a large town at $140,000 and a city at $300,000. A bigger town's prices drop less with each sale, and its contracts are larger. The first small town unlocks the cannery, and the first town unlocks cabin works.

## Contracts

![A contract and its steps](images/v0.6.0/contract.png)

Contracts pay nearly twice the market price for a set amount by a set day. Each port can hold one at first, and one more for each office you build there, up to 4.

An accepted contract shows how long is left and the next thing to do. Once its supplies are sorted and its ship is booked, it shrinks to two lines and moves below the ones that need you.

Tap a contract to see all its steps: what to build, what to order and by when, and when to book the ship that collects it. Each button opens the right form already filled in. The dates are the latest that still meet the deadline. Going earlier leaves room for things to go wrong.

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

![Two contract bookers](images/v0.7.0/booker.png)

A contract booker runs one berth for one product. Build it, then choose both below the map. You can change them later.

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

![Movers](images/v0.6.1/movers.png)

Movers carry every box between the quay, yards, factories and trucks. Cranes only lift between the ship and the quay, and stop when the quay below them is full.

You start with 3. Each one costs $300, plus $4 a day, and a depot has room for 4. The Movers tab shows how busy they were each hour for the last 5 days. Point at the graph, or tap it, to read one hour. "Fill" buys enough movers for all the free spaces, or as many as you can pay for.

The tab also lets you choose what they do first: ships, factories or trucks.

## Ordering ships

![Ordering cargo](images/v0.9.0/ordering.png)

Every order is a ship that needs time at a berth. Choose the cargo, the number of boxes and when it arrives. The outlined block on the timetable is the ship you are about to order. You can also tap the timetable to move it, or press "Next free slot".

Ordering costs about 15% more than the usual price, and needs no ship of your own. The price of each cargo is marked cheap, normal or dear compared with its usual price.

Each ship costs $90 on top of its cargo, paid when you order. A ship to collect a contract costs $60 and needs a day's notice.

"Order again" repeats a recent order in one tap, at the next free slot.

"Repeat" places the same order every few days until you stop it. If you can't pay for one, it is skipped.

## Timetable

![Timetable](images/v0.6.0/timetable.png)

Blue ships bring cargo, yellow ships collect contracts, a dark outline marks your own, and dashed ones are repeat orders that haven't been placed yet. The block is how long the ship should need.

A ship that stays longer costs $8 an hour. Tap its berth, on the map or by name on the timetable, and choose "Send away now" to get rid of it: a ship that brought cargo takes the rest away, and one collecting a contract leaves with what it has. After 2 days of overstaying, it leaves by itself.

## Stock and the local market

![Stock](images/v0.6.0/stock.png)

The row below the map shows how much of each good is in the port, and beside the lock, how much of it your contracts need. Tap it to open Stock, which also lists what is still missing, what is coming, and every recipe. Factories under Build show their recipe too.

Trucks sell everything ticked, apart from what your contracts need. Two numbers for each good set how much you hold:

- Keep is the least you want, on top of what your contracts need. Trucks leave that many.
- Most is a limit. Factories stop making more once you have that many, and trucks sell anything above it, ticked or not. What your contracts need is never sold.

### Buying office

With a buying office, Keep also orders cargo. When the logs, rice, fish or steel that are here and on the way fall below it, the office orders more, at the next free slot. You can choose the berth it uses. It pays the order price and ship fee, and tells you if you can't afford an order.

### Prices

Prices drift up and down by as much as 40%, a little each day, and the line beside each one shows the last two weeks. Each sale also lowers that price a little, and it recovers over a few days. Selling logs, rice or fish as they are gets back half what you paid.

Under $500, the bank lends $1,000. A quarter of what you earn goes to paying back $1,250.

## Reserving yards

Choose "Reserve yards" under Build, pick the goods, then tap the yards to keep for them. You can also tap a single yard and use "Keep for". Reserved yards show a faint icon and fill before the shared ones. Anything else already inside stays until it is used.

## Buildings

| Building | Cost | Per day | Where | What it does |
| --- | --- | --- | --- | --- |
| Berth | $1,800 | $10 | Against the quay | Room for one ship and up to 4 cranes |
| Crane | $700 | $6 | Quay edge, below a berth | Lifts boxes between ship and quay, with room for 3 waiting |
| Yard | $120 | $1 | Between quay and road | Stores 4 boxes |
| Timber shed | $800 | $4 | Between quay and road | Stores 32 logs or lumber |
| Cold store | $1,100 | $16 | Between quay and road | Stores 24 fish or sushi, which last twice as long. Needs 3 trust |
| Truck bay | $500 | $4 | Beside the road | Sells to the local market |
| Sawmill | $800 | $8 | Between quay and road | Logs into lumber |
| Sushi kitchen | $1,400 | $12 | Between quay and road | Rice and fish into sushi |
| Workshop | $2,200 | $16 | Between quay and road | Lumber and steel into furniture. Needs 6 trust |
| Cannery | $2,600 | $16 | Between quay and road | Fish and steel into tinned fish. Needs a small town |
| Cabin works | $5,000 | $30 | Between quay and road | Lumber, steel and furniture into cabins. Needs a town |
| Mover depot | $250 | $1 | Between quay and road | Room for 4 movers |
| Loading block | $300 | $2 | Directly below a crane | Holds 4 boxes for the next ship out |
| Office | $700 | $6 | Between quay and road | Lets you hold one more contract. 3 at most |
| Buying office | $1,500 | $12 | Between quay and road | Orders cargo for you. Needs 8 trust. 1 at most |
| Contract booker | $3,000 | $20 | Between quay and road | Takes contracts for one product, with a berth to itself. Needs 12 trust |

Short trips matter, as movers drive to every box. Tap a building to see what it is doing or why it has stopped, to pause a factory, or to remove it for half its price.

"Between quay and road" includes the row beside the road.

![Build](images/v0.9.0/build.png)

## Upgrades

![Choosing an upgrade](images/v0.6.0/upgrade.png)

Most buildings can have one of two upgrades, for good. Tap a building and choose "Upgrade", or pick "Upgrade" under Build and then tap one. A gold corner marks the ones you have upgraded. After upgrading a yard, tap others to give them the same.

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
| Cannery | Quick | $1,800 | $22 | Works half as fast again |
| Cannery | Careful | $1,800 | $6 | Makes half as much again from the same goods, but takes half as long again |
| Cabin works | Quick | $3,000 | $36 | Works half as fast again |
| Cabin works | Careful | $3,000 | $10 | Makes half as much again from the same goods, but takes half as long again |
| Mover depot | Fast movers | $400 | $8 | Its movers drive a third faster |
| Mover depot | Bigger depot | $200 | $1 | Houses 7 movers instead of 4 |
| Office | Agent | $500 | $6 | Brings one more offer to choose from |
| Office | Better terms | $500 | $6 | New offers allow one more day |

## On a tablet or phone

<img src="images/v0.9.0/phone.png" alt="The game on a phone" width="300">

On a phone, the map stays at the top and the tabs below it hold everything else. "Zoom in" shows the map close up, and the Build tab zooms in by itself. Drag the map to move around.

## Keys

- Space: pause or play
- Esc: put down the current building
