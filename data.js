(function (root) {
  // Hours unless stated. A good with `buy` can be ordered; one with `price` is made to sell.
  const GOODS = {
    log: { name: 'logs', buy: 14, lead: 72, trust: 0 },
    lumber: { name: 'lumber', price: 16, trust: 0, contract: 24 },
    rice: { name: 'rice', buy: 9, lead: 96, trust: 3 },
    fish: { name: 'fish', buy: 20, lead: 30, fresh: 40, trust: 3 },
    sushi: { name: 'sushi', price: 28, fresh: 72, trust: 3, contract: 20 },
  };

  const RECIPES = {
    lumber: { in: { log: 1 }, out: { lumber: 2 }, hours: 1.2 },
    sushi: { in: { rice: 1, fish: 1 }, out: { sushi: 2 }, hours: 1 },
  };

  // zone: water, quay, land, road, or crane (directly below one).
  const BUILDINGS = {
    berth: { name: 'Berth', blurb: 'room for one ship', zone: 'water', w: 4, h: 2, cost: 1800, upkeep: 14, required: true },
    crane: { name: 'Crane', blurb: 'loads and unloads ships', zone: 'quay', cost: 900, upkeep: 8, movers: 2, required: true },
    yard: { name: 'Yard', blurb: 'stores 4 boxes', zone: 'land', cost: 120, upkeep: 1, slots: 4, required: true },
    bay: { name: 'Truck bay', blurb: 'sells to the local market', zone: 'road', cost: 500, upkeep: 6, movers: 2, required: true },
    sawmill: { name: 'Sawmill', blurb: 'logs into lumber', zone: 'land', w: 2, h: 2, cost: 800, upkeep: 12, movers: 2, recipe: 'lumber', trust: 0 },
    kitchen: { name: 'Sushi kitchen', blurb: 'rice and fish into sushi', zone: 'land', w: 2, h: 2, cost: 1400, upkeep: 18, movers: 2, recipe: 'sushi', trust: 3 },
    stage: { name: 'Loading block', blurb: 'holds 4 boxes for the next ship out', zone: 'crane', cost: 300, upkeep: 2, slots: 4 },
    office: { name: 'Office', blurb: 'lets you hold one more contract', zone: 'land', cost: 700, upkeep: 10, contracts: 1, max: 3 },
    sorter: { name: 'Sorter', blurb: 'fills loading blocks', zone: 'land', cost: 700, upkeep: 8, movers: 2 },
  };

  const CUSTOMERS = {
    lumber: ['Hollis & Sons Builders', 'Northgate Joinery', 'Weir Boatyard', 'Ashdown Homes'],
    sushi: ['Harbour Grill', 'Kaito Dining', 'The Customs House Hotel', 'Night Market Co-op'],
  };

  const RULES = {
    startMoney: 1700, startTrust: 0,
    speed: 8, lift: 0.25, handle: 0.1,
    shipFee: 90, collectFee: 60, collectLead: 24, overstay: 8, patience: 48, minShip: 4, maxShip: 60,
    rawResale: 0.5, saleDrop: 0.002, marketRecovery: 0.015,
    offers: 3, offerLife: 60, contractPremium: 1.9, latePerDay: 0.1, giveUpAfter: 120, failPenalty: 0.25, closeEnough: 0.9,
    spareHours: 18, spareSlots: 4, sorterLookahead: 30, freeForFactories: 2,
    loan: 1000, loanRepay: 1250, loanShare: 0.25, refund: 0.5, logLength: 8,
  };

  root.PortData = { GOODS, RECIPES, BUILDINGS, CUSTOMERS, RULES, W: 24, H: 14, QUAY: 4, ROAD: 13 };
})(typeof window === 'undefined' ? globalThis : window);
