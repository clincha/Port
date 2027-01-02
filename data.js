(function (root) {
  // Hours unless stated. A good with `buy` can be ordered; one with `price` is made to sell.
  const GOODS = {
    log: { name: 'logs', one: 'log', buy: 14, lead: 72, trust: 0 },
    lumber: { name: 'lumber', price: 16, trust: 0, contract: 24 },
    rice: { name: 'rice', buy: 9, lead: 96, trust: 3 },
    fish: { name: 'fish', buy: 20, lead: 30, fresh: 48, trust: 3 },
    sushi: { name: 'sushi', price: 28, fresh: 96, trust: 3, contract: 20 },
    steel: { name: 'steel', buy: 30, lead: 96, trust: 6 },
    furniture: { name: 'furniture', price: 84, trust: 6, contract: 10 },
  };

  const RECIPES = {
    lumber: { in: { log: 1 }, out: { lumber: 2 }, hours: 1.2 },
    sushi: { in: { rice: 1, fish: 1 }, out: { sushi: 2 }, hours: 1 },
    furniture: { in: { lumber: 2, steel: 1 }, out: { furniture: 1 }, hours: 2 },
  };

  // zone: water, quay, land, town, or beside (next to a crane on the quay).
  const BUILDINGS = {
    berth: { name: 'Berth', blurb: 'room for one ship', zone: 'water', w: 4, h: 2, cost: 1800, upkeep: 10, required: true },
    crane: { name: 'Crane', blurb: 'lifts boxes between ship and quay', zone: 'quay', cost: 700, upkeep: 6, slots: 3, required: true },
    yard: { name: 'Yard', blurb: 'stores 4 boxes', zone: 'land', cost: 120, upkeep: 1, slots: 4, required: true },
    shed: { name: 'Timber shed', blurb: 'holds 32 boxes, logs and lumber only', zone: 'land', w: 2, h: 2, cost: 800, upkeep: 4, slots: 32, holds: ['log', 'lumber'] },
    cold: { name: 'Cold store', blurb: 'holds 24 boxes, fish and sushi only, which last twice as long', zone: 'land', w: 2, h: 2, cost: 1100, upkeep: 16, slots: 24, holds: ['fish', 'sushi'], fresh: 2, trust: 3 },
    bay: { name: 'Truck bay', blurb: 'sells to the local market', zone: 'town', cost: 500, upkeep: 4, required: true },
    sawmill: { name: 'Sawmill', blurb: 'logs into lumber', zone: 'land', w: 2, h: 2, cost: 800, upkeep: 8, recipe: 'lumber', trust: 0 },
    kitchen: { name: 'Sushi kitchen', blurb: 'rice and fish into sushi', zone: 'land', w: 2, h: 2, cost: 1400, upkeep: 12, recipe: 'sushi', trust: 3 },
    workshop: { name: 'Workshop', blurb: 'lumber and steel into furniture', zone: 'land', w: 2, h: 2, cost: 2200, upkeep: 16, recipe: 'furniture', trust: 6 },
    depot: { name: 'Mover depot', blurb: 'home for 4 movers', zone: 'land', cost: 250, upkeep: 1, movers: 4, required: true },
    stage: { name: 'Loading block', blurb: 'movers fill it before a ship comes, and the crane next to it lifts straight from it', zone: 'beside', cost: 300, upkeep: 2, slots: 4 },
    office: { name: 'Office', blurb: 'lets you hold one more contract', zone: 'land', cost: 700, upkeep: 6, contracts: 1, max: 3 },
    buyer: { name: 'Buying office', blurb: 'orders cargo when it falls below what you chose to keep', zone: 'land', cost: 1500, upkeep: 12, max: 1, trust: 8 },
    booker: { name: 'Contract booker', blurb: 'takes contracts for one product and books their ships, with a berth to itself', zone: 'land', cost: 3000, upkeep: 20, trust: 12 },
  };

  // Each building can have one, for good. Numbers multiply, apart from cost, upkeep, movers, grace, offers and days.
  const QUICK = { name: 'Quick', blurb: 'Works half as fast again', speed: 1.5 }, CAREFUL = { name: 'Careful', blurb: 'Makes half as much again from the same goods, but takes half as long again', speed: 1 / 1.5, yield: 1.5 };
  const UPGRADES = {
    berth: { crew: { name: 'Second crew', blurb: 'Its cranes work a third faster', cost: 1000, upkeep: 14, lift: 1.33 }, patient: { name: 'Mooring deal', blurb: 'No overstay fees for the first 12 hours', cost: 600, upkeep: 2, grace: 12 } },
    crane: { fast: { name: 'Fast hoist', blurb: 'Lifts half as fast again', cost: 500, upkeep: 8, lift: 1.5 }, wide: { name: 'Wide apron', blurb: 'Twice the room on the quay, so it waits less for movers', cost: 300, upkeep: 1, slots: 2 } },
    yard: { stacked: { name: 'Stacked', blurb: 'Holds 8 boxes, but movers take twice as long to reach them', cost: 90, upkeep: 1, slots: 2, handle: 2 }, chilled: { name: 'Chilled', blurb: 'Fish and sushi last half as long again', cost: 110, upkeep: 2, fresh: 1.5 } },
    bay: { busy: { name: 'Second truck', blurb: 'Serves twice as many movers at once, each twice as fast', cost: 400, upkeep: 8, queue: 2, handle: 0.5 }, market: { name: 'Market stall', blurb: 'Sells for 10% more, but each sale takes three times as long', cost: 400, upkeep: 4, price: 1.1, handle: 3 } },
    sawmill: { quick: { ...QUICK, cost: 700, upkeep: 12 }, careful: { ...CAREFUL, cost: 700, upkeep: 2 } },
    kitchen: { quick: { ...QUICK, cost: 1000, upkeep: 16 }, careful: { ...CAREFUL, cost: 1000, upkeep: 4 } },
    workshop: { quick: { ...QUICK, cost: 1600, upkeep: 22 }, careful: { ...CAREFUL, cost: 1600, upkeep: 6 } },
    depot: { fast: { name: 'Fast movers', blurb: 'Its movers drive a third faster', cost: 400, upkeep: 8, pace: 1.33 }, big: { name: 'Bigger depot', blurb: 'Houses 7 movers instead of 4', cost: 200, upkeep: 1, movers: 3 } },
    office: { agent: { name: 'Agent', blurb: 'Brings one more offer to choose from', cost: 500, upkeep: 6, offers: 1 }, terms: { name: 'Better terms', blurb: 'New offers allow one more day', cost: 500, upkeep: 6, days: 1 } },
  };

  const CUSTOMERS = {
    lumber: ['Hollis & Sons Builders', 'Northgate Joinery', 'Weir Boatyard', 'Ashdown Homes'],
    sushi: ['Harbour Grill', 'Kaito Dining', 'The Customs House Hotel', 'Night Market Co-op'],
    furniture: ['Bramley Interiors', 'The Oak Room', 'Lindqvist Living', 'City Library Trust'],
  };

  // Standing goes up by 1 for each on-time delivery. `pay` multiplies what they offer.
  const LEVELS = [
    { name: 'New', at: 0, pay: 1 }, { name: 'Known', at: 2, pay: 1.05 },
    { name: 'Regular', at: 4, pay: 1.1, deals: true }, { name: 'Partner', at: 8, pay: 1.18, deals: true },
  ];

  const RULES = {
    startMoney: 1700, startTrust: 0,
    speed: 18, lift: 0.45, handle: 0.1, reach: 0.015, roadCost: 10, stationCost: 50, trafficSteps: 5, turnAfter: 0.1, turnUntil: 1.5, driveRound: 0.3, detour: 1, giveUp: 1.3, lockAfter: 3, rethink: 0.5, keepClear: 4, courtesy: 0.4, jamMost: 40, bayTime: 0.25, bayQueue: 3,
    moverCost: 300, moverUpkeep: 4, startMovers: 3, useHours: 120,
    swing: 0.34, calm: 0.18, trendMin: 0.7, trendMax: 1.4, history: 14,
    firstEvent: 40, eventGap: 60, rushPremium: 3.5, rushLife: 18, bargain: 0.55,
    dealRounds: 3, dealEvery: 120, dealBonus: 0.3, sulk: 240,
    shipFee: 90, collectFee: 60, collectLead: 24, overstay: 8, patience: 48, minShip: 4, maxShip: 60,
    rawResale: 0.5, saleDrop: 0.002, marketRecovery: 0.015,
    offers: 3, offerLife: 60, contractPremium: 1.9, latePerDay: 0.1, giveUpAfter: 120, failPenalty: 0.25, closeEnough: 0.9,
    spareHours: 18, spareSlots: 4, stageAhead: 30, freeForFactories: 2, factoryPace: 0.85,
    loan: 1000, loanRepay: 1250, loanShare: 0.25, refund: 0.5, logLength: 8,
  };

  // Speed multiplies RULES.speed. Length is in squares.
  const VEHICLES = { mover: { name: 'Mover', speed: 1, length: 0.6, carries: 1 } };

  // Roads are lines from one square to another, and stations are x, y and the way they face: 0 north, 1 east, 2 south, 3 west.
  const START = {
    buildings: [['berth', 9, 2], ['crane', 10, 4], ...[7, 8].flatMap(y => [8, 9, 10, 11, 12].map(x => ['yard', x, y])), ['bay', 3, 8], ['sawmill', 10, 12], ['depot', 7, 11]],
    roads: [[5, 5, 16, 5], [16, 5, 16, 10], [5, 5, 5, 10], [5, 10, 16, 10]],
    stations: [[4, 8, 1], [9, 6, 0], [12, 6, 0], [8, 9, 2], [11, 9, 2], [10, 11, 0], [11, 11, 0]],
  };

  root.PortData = { GOODS, RECIPES, BUILDINGS, UPGRADES, CUSTOMERS, LEVELS, RULES, VEHICLES, START, W: 96, H: 64, QUAY: 4, TOWN: 2 };
})(typeof window === 'undefined' ? globalThis : window);
