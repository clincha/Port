(function (root) {
  // Hours unless stated. A good with `buy` can be ordered; one with `price` is made to sell. `level` is how big a town must grow first.
  const GOODS = {
    log: { name: 'logs', one: 'log', buy: 14, lead: 72, trust: 0 },
    lumber: { name: 'lumber', price: 16, trust: 0, contract: 24 },
    rice: { name: 'rice', buy: 9, lead: 96, trust: 3 },
    fish: { name: 'fish', buy: 20, lead: 30, fresh: 48, trust: 3 },
    sushi: { name: 'sushi', price: 28, fresh: 96, trust: 3, contract: 20 },
    steel: { name: 'steel', buy: 30, lead: 96, trust: 6 },
    furniture: { name: 'furniture', price: 84, trust: 6, contract: 10 },
    tins: { name: 'tinned fish', price: 34, trust: 0, level: 2, contract: 24 },
    cabin: { name: 'cabins', one: 'cabin', price: 340, trust: 0, level: 3, contract: 5 },
  };

  const RECIPES = {
    lumber: { in: { log: 1 }, out: { lumber: 2 }, hours: 1.2 },
    sushi: { in: { rice: 1, fish: 1 }, out: { sushi: 2 }, hours: 1 },
    furniture: { in: { lumber: 2, steel: 1 }, out: { furniture: 1 }, hours: 2 },
    tins: { in: { fish: 2, steel: 1 }, out: { tins: 3 }, hours: 1.5 },
    cabin: { in: { lumber: 6, steel: 2, furniture: 1 }, out: { cabin: 1 }, hours: 4 },
  };

  // zone: water, quay, land, road, or crane (directly below one).
  const BUILDINGS = {
    berth: { name: 'Berth', blurb: 'room for one ship', zone: 'water', w: 4, h: 2, cost: 1800, upkeep: 10, required: true },
    crane: { name: 'Crane', blurb: 'lifts boxes between ship and quay', zone: 'quay', cost: 700, upkeep: 6, slots: 3, required: true },
    yard: { name: 'Yard', blurb: 'stores 4 boxes', zone: 'land', cost: 120, upkeep: 1, slots: 4, required: true },
    shed: { name: 'Timber shed', blurb: 'holds 32 boxes, logs and lumber only', zone: 'land', w: 2, h: 2, cost: 800, upkeep: 4, slots: 32, holds: ['log', 'lumber'] },
    cold: { name: 'Cold store', blurb: 'holds 24 boxes, fish and sushi only, which last twice as long', zone: 'land', w: 2, h: 2, cost: 1100, upkeep: 16, slots: 24, holds: ['fish', 'sushi'], fresh: 2, trust: 3 },
    bay: { name: 'Truck bay', blurb: 'sells to the local market', zone: 'road', cost: 500, upkeep: 4, required: true },
    sawmill: { name: 'Sawmill', blurb: 'logs into lumber', zone: 'land', w: 2, h: 2, cost: 800, upkeep: 8, recipe: 'lumber', trust: 0 },
    kitchen: { name: 'Sushi kitchen', blurb: 'rice and fish into sushi', zone: 'land', w: 2, h: 2, cost: 1400, upkeep: 12, recipe: 'sushi', trust: 3 },
    workshop: { name: 'Workshop', blurb: 'lumber and steel into furniture', zone: 'land', w: 2, h: 2, cost: 2200, upkeep: 16, recipe: 'furniture', trust: 6 },
    cannery: { name: 'Cannery', blurb: 'fish and steel into tinned fish, which never spoils', zone: 'land', w: 2, h: 2, cost: 2600, upkeep: 16, recipe: 'tins', trust: 0, level: 2 },
    joiner: { name: 'Cabin works', blurb: 'lumber, steel and furniture into cabins', zone: 'land', w: 2, h: 2, cost: 5000, upkeep: 30, recipe: 'cabin', trust: 0, level: 3 },
    depot: { name: 'Mover depot', blurb: 'home for 4 movers', zone: 'land', cost: 250, upkeep: 1, movers: 4, required: true },
    stage: { name: 'Loading block', blurb: 'movers fill it before a ship comes, and the crane lifts straight from it', zone: 'crane', cost: 300, upkeep: 2, slots: 4 },
    office: { name: 'Office', blurb: 'lets you hold one more contract', zone: 'land', cost: 700, upkeep: 6, contracts: 1, max: 3 },
    buyer: { name: 'Buying office', blurb: 'orders cargo when it falls below what you chose to keep', zone: 'land', cost: 1500, upkeep: 12, max: 1, trust: 8 },
    booker: { name: 'Contract booker', blurb: 'takes contracts for one product and books their ships, with a berth to itself', zone: 'land', cost: 3000, upkeep: 20, trust: 12 },
  };

  // Each building can have one, for good. Numbers multiply, apart from cost, upkeep, movers, grace, offers and days.
  const QUICK = { name: 'Quick', blurb: 'Works half as fast again', speed: 1.5 }, CAREFUL = { name: 'Careful', blurb: 'Makes half as much again from the same goods, but takes half as long again', speed: 1 / 1.5, yield: 1.5 };
  const UPGRADES = {
    berth: { crew: { name: 'Second crew', blurb: 'Its cranes work a third faster', cost: 1000, upkeep: 14, lift: 1.33 }, patient: { name: 'Mooring deal', blurb: 'No overstay fees for the first 12 hours', cost: 600, upkeep: 2, grace: 12 } },
    crane: { fast: { name: 'Fast hoist', blurb: 'Lifts half as fast again', cost: 500, upkeep: 8, lift: 1.5 }, wide: { name: 'Wide apron', blurb: 'Twice the room on the quay, so it waits less for movers', cost: 300, upkeep: 1, slots: 2 } },
    yard: { stacked: { name: 'Stacked', blurb: 'Holds 8 boxes, but movers take longer to reach them', cost: 90, upkeep: 1, slots: 2, handle: 4 }, chilled: { name: 'Chilled', blurb: 'Fish and sushi last half as long again', cost: 110, upkeep: 2, fresh: 1.5 } },
    bay: { busy: { name: 'Second truck', blurb: 'Serves twice as many movers at once, each twice as fast', cost: 400, upkeep: 8, queue: 2, handle: 0.5 }, market: { name: 'Market stall', blurb: 'Sells for 10% more, but each sale takes three times as long', cost: 400, upkeep: 4, price: 1.1, handle: 3 } },
    sawmill: { quick: { ...QUICK, cost: 700, upkeep: 12 }, careful: { ...CAREFUL, cost: 700, upkeep: 2 } },
    kitchen: { quick: { ...QUICK, cost: 1000, upkeep: 16 }, careful: { ...CAREFUL, cost: 1000, upkeep: 4 } },
    workshop: { quick: { ...QUICK, cost: 1600, upkeep: 22 }, careful: { ...CAREFUL, cost: 1600, upkeep: 6 } },
    cannery: { quick: { ...QUICK, cost: 1800, upkeep: 22 }, careful: { ...CAREFUL, cost: 1800, upkeep: 6 } },
    joiner: { quick: { ...QUICK, cost: 3000, upkeep: 36 }, careful: { ...CAREFUL, cost: 3000, upkeep: 10 } },
    depot: { fast: { name: 'Fast movers', blurb: 'Its movers drive a third faster', cost: 400, upkeep: 8, pace: 1.33 }, big: { name: 'Bigger depot', blurb: 'Houses 7 movers instead of 4', cost: 200, upkeep: 1, movers: 3 } },
    office: { agent: { name: 'Agent', blurb: 'Brings one more offer to choose from', cost: 500, upkeep: 6, offers: 1 }, terms: { name: 'Better terms', blurb: 'New offers allow one more day', cost: 500, upkeep: 6, days: 1 } },
  };

  const CUSTOMERS = {
    lumber: ['Hollis & Sons Builders', 'Northgate Joinery', 'Weir Boatyard', 'Ashdown Homes'],
    sushi: ['Harbour Grill', 'Kaito Dining', 'The Customs House Hotel', 'Night Market Co-op'],
    furniture: ['Bramley Interiors', 'The Oak Room', 'Lindqvist Living', 'City Library Trust'],
    tins: ['Fairway Stores', 'Lighthouse Supplies', 'Merchant Crews Union'],
    cabin: ['Ashdown Homes', 'Lakeside Lodges', 'The Ranger Service'],
  };

  // Places on the region map, which is 96 by 56. A town with `wants` pays that many times the usual price, and half for anything else.
  const SITES = {
    harwick: { name: 'Harwick', x: 42, y: 33, trust: 0 },
    coldbay: { name: 'Coldbay', x: 72, y: 10, trust: 40, about: 'A cold, growing town that builds in wood',
      wants: { lumber: 1.35, furniture: 1.3, tins: 1.4, cabin: 1.25 },
      customers: { lumber: ['Coldbay Builders', 'Northern Rail'], furniture: ['The Timber Hotel', 'Coldbay School'], tins: ['Winter Stores', 'Icebreaker Crews'], cabin: ['Snowline Resort', 'Coldbay Council'] } },
    sunmere: { name: 'Sunmere', x: 82, y: 42, trust: 80, about: 'A wealthy resort with good restaurants',
      wants: { sushi: 1.6, furniture: 1.5, cabin: 1.5 },
      customers: { sushi: ['The Pearl', 'Sunmere Sushi Bar', 'Marina Club'], furniture: ['Grand Sunmere Hotel', 'Villa Rentals'], cabin: ['Sunmere Beach Club', 'Palm Park'] } },
  };
  // Outposts sell one good. Their store refills daily, and the price goes up as it empties.
  const OUTPOSTS = {
    pinewood: { name: 'Pinewood Camp', x: 17, y: 20, good: 'log', holds: 60, daily: 16 },
    tallfirs: { name: 'Tall Firs Camp', x: 46, y: 15, good: 'log', holds: 90, daily: 22 },
    gullrock: { name: 'Gull Rock Fishery', x: 22, y: 44, good: 'fish', holds: 40, daily: 14 },
    deepbank: { name: 'Deep Bank Fishery', x: 62, y: 28, good: 'fish', holds: 50, daily: 18 },
    meadows: { name: 'Low Meadows Farm', x: 61, y: 46, good: 'rice', holds: 60, daily: 16 },
    embers: { name: 'Ember Steelworks', x: 9, y: 33, good: 'steel', holds: 50, daily: 14 },
  };
  // Your own ships. Speed is region map squares an hour.
  const VESSELS = {
    coaster: { name: 'Coaster', holds: 16, speed: 3.2, cost: 2500, upkeep: 10, trust: 6 },
    freighter: { name: 'Freighter', holds: 36, speed: 2.4, cost: 6000, upkeep: 22, trust: 12 },
    carrier: { name: 'Bulk carrier', holds: 60, speed: 1.8, cost: 11000, upkeep: 34, trust: 20 },
  };
  const VESSEL_NAMES = ['Heron', 'Plover', 'Osprey', 'Petrel', 'Curlew', 'Gannet', 'Tern', 'Kestrel', 'Avocet', 'Dunlin', 'Puffin', 'Merlin'];
  // Towns grow with what you sell them that they want.
  const TOWNS = [{ name: 'Village', at: 0 }, { name: 'Small town', at: 20000 }, { name: 'Town', at: 60000 }, { name: 'Large town', at: 140000 }, { name: 'City', at: 300000 }];

  // Standing goes up by 1 for each on-time delivery. `pay` multiplies what they offer.
  const LEVELS = [
    { name: 'New', at: 0, pay: 1 }, { name: 'Known', at: 2, pay: 1.05 },
    { name: 'Regular', at: 4, pay: 1.1, deals: true }, { name: 'Partner', at: 8, pay: 1.18, deals: true },
  ];

  const RULES = {
    startMoney: 1700, startTrust: 0,
    speed: 8, lift: 0.45, handle: 0.1, bayTime: 0.25, bayQueue: 3,
    moverCost: 300, moverUpkeep: 4, startMovers: 3, useHours: 120,
    swing: 0.34, calm: 0.18, trendMin: 0.7, trendMax: 1.4, history: 14,
    firstEvent: 40, eventGap: 60, rushPremium: 3.5, rushLife: 18, bargain: 0.55,
    dealRounds: 3, dealEvery: 120, dealBonus: 0.3, sulk: 240,
    shipFee: 90, collectFee: 60, collectLead: 24, overstay: 8, patience: 48, minShip: 4, maxShip: 60,
    rawResale: 0.5, saleDrop: 0.002, marketRecovery: 0.015,
    offers: 3, offerLife: 60, contractPremium: 1.9, latePerDay: 0.1, giveUpAfter: 120, failPenalty: 0.25, closeEnough: 0.9,
    spareHours: 18, spareSlots: 4, stageAhead: 30, freeForFactories: 2, factoryPace: 0.85,
    markup: 1.15, unwanted: 0.5, outpostLow: 0.55, outpostRise: 0.65, loadWait: 12, plenty: 40, townDepth: 0.35, townSize: 0.08,
    loan: 1000, loanRepay: 1250, loanShare: 0.25, refund: 0.5, logLength: 8,
  };

  root.PortData = { GOODS, RECIPES, BUILDINGS, UPGRADES, CUSTOMERS, LEVELS, SITES, OUTPOSTS, VESSELS, VESSEL_NAMES, TOWNS, RULES, W: 24, H: 14, QUAY: 4, ROAD: 13 };
})(typeof window === 'undefined' ? globalThis : window);
