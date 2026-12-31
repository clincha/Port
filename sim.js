(function (root) {
  const COLOURS = ['red', 'yellow', 'blue', 'green'];
  const W = 24, H = 14, QUAY = 4, ROAD = 13;
  const BERTH_W = 4, BERTH_H = 2;

  const path = (key, ...steps) => steps.map(([cost, upkeep, value]) => ({ cost, upkeep, [key]: value }));
  const movers = (c1, u1, c2, u2) => path('movers', [0, 0, 1], [c1, u1, 2], [c2, u2, 4]);
  const speed = (c1, u1, c2, u2) => path('speed', [0, 0, 1], [c1, u1, 1.5], [c2, u2, 2.25]);
  const slots = () => path('slots', [0, 0, 4], [250, 3, 9], [400, 7, 16]);
  const BUILD = {
    berth: { name: 'Berth', cost: 1200, upkeep: 60, paths: {} },
    crane: { name: 'Crane', cost: 600, upkeep: 40, paths: { speed: speed(500, 5, 1100, 15), capacity: movers(700, 30, 1600, 80) } },
    yard: { name: 'Yard', cost: 150, upkeep: 5, paths: { capacity: slots() } },
    bay: { name: 'Truck bay', cost: 400, upkeep: 25, paths: { speed: speed(350, 5, 750, 10), capacity: movers(500, 20, 1100, 55) } },
    stage: { name: 'Loading block', cost: 200, upkeep: 5, paths: { capacity: slots() } },
    sorter: { name: 'Sorter', cost: 500, upkeep: 25, paths: { speed: speed(350, 5, 750, 10), capacity: movers(500, 20, 1100, 55) } },
  };
  const REQUIRED = ['berth', 'crane', 'yard', 'bay'];
  const RULES = {
    speed: 5, craneLift: 0.25, truckLift: 0.4,
    payPerMove: 50, truckCost: 10, feeRate: 0.05, feeCap: 1.25,
    offerEvery: 6, maxOffers: 6, bookingCutoff: 3, truckLookahead: 18, sorterLookahead: 24,
    maxMoves: 160, logLength: 6,
    startMoney: 600, refund: 0.5,
  };
  const NAMES = ['Aurora', 'Bramble', 'Cormorant', 'Dunlin', 'Ember', 'Fulmar', 'Gannet', 'Halcyon', 'Isolde', 'Juniper',
    'Kestrel', 'Lapwing', 'Meridian', 'Nimbus', 'Osprey', 'Petrel', 'Quill', 'Razorbill', 'Sandpiper', 'Tern',
    'Umber', 'Vesper', 'Whimbrel', 'Yarrow', 'Zephyr'];

  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  const zero = () => Object.fromEntries(COLOURS.map(c => [c, 0]));
  const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

  function rand(s) {
    s.seed = (s.seed + 0x6D2B79F5) | 0;
    let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function newGame(seed = Date.now() | 0) {
    const s = {
      v: 3, seed, time: 0, money: RULES.startMoney, nextId: 1, nextOffer: RULES.offerEvery,
      buildings: [], offers: [], ships: [], events: [], log: [], auto: autoDefaults(),
      stats: { served: 0, onTime: 0, earned: 0, fees: 0, trucking: 0, upkeep: 0, built: 0 },
    };
    add(s, 'berth', 10, QUAY - BERTH_H);
    add(s, 'crane', 11, QUAY);
    add(s, 'yard', 11, 8);
    add(s, 'yard', 12, 8);
    add(s, 'yard', 13, 8);
    add(s, 'bay', 12, ROAD - 1);
    s.offers.push(makeOffer(s, 8), makeOffer(s, 26), makeOffer(s, 34));
    s.offers[0].window += 6;
    return s;
  }

  const autoDefaults = () => ({ on: false, mode: 'estimated', fixed: 24, gap: 2, turn: 0, nextCheck: 0 });

  const STATS = {};
  for (const [type, { upkeep, paths }] of Object.entries(BUILD))
    STATS[type] = (paths.speed || [{}]).map(a => (paths.capacity || [{}]).map(b => ({ ...a, ...b, upkeep: upkeep + (a.upkeep || 0) + (b.upkeep || 0) })));
  const level = b => STATS[b.type][b.speed - 1][b.capacity - 1];
  const nextLevel = (b, track) => BUILD[b.type].paths[track]?.[b[track]];
  const worth = b => Object.entries(BUILD[b.type].paths).reduce((n, [track, steps]) => n + steps.slice(0, b[track]).reduce((m, l) => m + l.cost, 0), BUILD[b.type].cost);

  function crew(b) {
    while (b.carriers && b.carriers.length < level(b).movers) b.carriers.push({ x: b.x, y: b.y, box: null, task: null, wait: 0 });
  }

  function migrate(s) {
    if (s?.v === 1) {
      s.v = 2;
      s.log = [];
      for (const b of s.buildings) {
        b.level = 1;
        if (b.carrier) b.carriers = [b.carrier];
        delete b.carrier;
      }
      for (const ship of s.ships) Object.assign(ship, { staged: zero(), orderIn: { ...ship.cargoIn }, orderOut: { ...ship.cargoOut }, estimate: null });
    }
    if (s?.v === 2) {
      s.v = 3;
      s.auto = autoDefaults();
      for (const b of s.buildings) {
        Object.assign(b, { speed: 1, capacity: b.level });
        delete b.level;
      }
    }
    if (s?.v !== 3) return null;
    for (const y of s.buildings) if (y.type === 'yard') y.ready = Object.fromEntries(COLOURS.map(c => [c, y.boxes.filter(b => b === c).length - y.reservedOut[c]]));
    return s;
  }

  function add(s, type, x, y) {
    const b = { id: s.nextId++, type, x, y, speed: 1, capacity: 1 };
    if (level(b).slots) Object.assign(b, { boxes: [], reservedIn: 0 });
    if (type === 'yard') Object.assign(b, { reservedOut: zero(), ready: zero() });
    if (level(b).movers) b.carriers = [];
    crew(b);
    s.buildings.push(b);
    return b;
  }

  function makeOffer(s, arrival) {
    const served = s.stats.served;
    const moves = Math.min(RULES.maxMoves, Math.round(6 + rand(s) * (4 + served * 0.9) + served * 0.25));
    const shuffled = COLOURS.map(c => [rand(s), c]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
    const inKinds = moves > 12 && rand(s) < 0.5 ? 2 : 1;
    const outKinds = moves > 12 && rand(s) < 0.5 ? 2 : 1;
    const inCount = Math.max(1, Math.min(moves - 1, Math.round(moves * (0.25 + rand(s) * 0.5))));
    const cargoIn = zero(), cargoOut = zero();
    for (let i = 0; i < inCount; i++) cargoIn[shuffled[i % inKinds]]++;
    for (let i = 0; i < moves - inCount; i++) cargoOut[shuffled[inKinds + (i % outKinds)]]++;
    const slack = 0.8 + rand(s) * 0.5;
    const window = Math.round((7 + Math.min(moves, 40) * 0.8 + Math.max(0, moves - 40) * 0.4) * slack);
    const pay = Math.round(moves * RULES.payPerMove * (1.5 - slack * 0.5) * (0.9 + rand(s) * 0.2) / 10) * 10;
    return {
      id: s.nextId++, name: NAMES[Math.floor(rand(s) * NAMES.length)], moves,
      arrival: Math.round(arrival ?? s.time + 12 + rand(s) * 48), window,
      cargoIn, cargoOut, pay, fee: Math.max(5, Math.round(pay * RULES.feeRate)),
    };
  }

  const indexes = new WeakMap();
  function index(s) {
    let found = indexes.get(s.buildings);
    if (found?.size !== s.buildings.length) {
      found = { size: s.buildings.length, types: {}, layouts: {}, ids: new Map(s.buildings.map(b => [b.id, b])) };
      for (const type of Object.keys(BUILD)) found.types[type] = s.buildings.filter(b => b.type === type);
      indexes.set(s.buildings, found);
    }
    return found;
  }
  const of = (s, type) => index(s).types[type];
  const byId = (s, id) => index(s).ids.get(id);
  const cranesAt = (s, berth) => of(s, 'crane').filter(c => c.x >= berth.x && c.x < berth.x + BERTH_W);
  const stagesAt = (s, berth) => of(s, 'stage').filter(b => b.x >= berth.x && b.x < berth.x + BERTH_W);
  const berthOf = (s, crane) => of(s, 'berth').find(b => crane.x >= b.x && crane.x < b.x + BERTH_W);
  const due = ship => ship.arrival + ship.window;
  const lateFee = (s, ship) => Math.round(Math.min(ship.pay * RULES.feeCap, Math.max(0, s.time - due(ship)) * ship.fee));
  const byArrival = (a, b) => a.arrival - b.arrival || a.id - b.id;

  function canPlace(s, type, x, y) {
    const w = type === 'berth' ? BERTH_W : 1, h = type === 'berth' ? BERTH_H : 1;
    if (x < 0 || y < 0 || x + w > W || y + h > H) return 'Off the map';
    if (type === 'berth' && y !== QUAY - BERTH_H) return 'Berths go on the water against the quay';
    if (type === 'crane' && y !== QUAY) return 'Cranes go on the quay edge';
    if (type === 'crane' && !berthOf(s, { x })) return 'A crane needs a berth in front of it';
    if (type === 'bay' && y !== ROAD - 1) return 'Truck bays go beside the road';
    if (type === 'stage' && !of(s, 'crane').some(c => c.x === x && c.y === y - 1)) return 'A loading block goes directly below a crane';
    if ((type === 'yard' || type === 'sorter') && (y <= QUAY || y >= ROAD - 1)) return `${BUILD[type].name}s go between the quay and the road`;
    for (const b of s.buildings) {
      const bw = b.type === 'berth' ? BERTH_W : 1, bh = b.type === 'berth' ? BERTH_H : 1;
      if (x < b.x + bw && b.x < x + w && y < b.y + bh && b.y < y + h) return 'Something is already here';
    }
    if (s.money < 0) return 'You are in debt. Earn your way out first';
    if (s.money < BUILD[type].cost) return `Costs $${BUILD[type].cost}`;
    return null;
  }

  function build(s, type, x, y) {
    const err = canPlace(s, type, x, y);
    if (err) return err;
    s.money -= BUILD[type].cost;
    s.stats.built += BUILD[type].cost;
    add(s, type, x, y);
    layoutChanged(s);
    return null;
  }

  function layoutChanged(s) {
    indexes.delete(s.buildings);
    waiting.clear();
  }

  function upgrade(s, id, track) {
    const b = byId(s, id);
    if (!b) return 'Nothing there';
    const { name, paths } = BUILD[b.type], next = nextLevel(b, track);
    if (!paths[track]) return `${name}s have no ${track} upgrades`;
    if (!next) return `Already at top ${track}`;
    if (b.closing) return 'This is being removed';
    if (s.money < 0) return 'You are in debt. Earn your way out first';
    if (s.money < next.cost) return `Costs $${next.cost}`;
    s.money -= next.cost;
    s.stats.built += next.cost;
    b[track]++;
    crew(b);
    layoutChanged(s);
    return null;
  }

  function demolish(s, id) {
    layoutChanged(s);
    const b = byId(s, id);
    if (!b) return 'Nothing there';
    if (b.closing) { b.closing = false; return null; }
    const others = of(s, b.type).filter(o => o !== b && !o.closing);
    if (REQUIRED.includes(b.type) && !others.length) return `You need at least one ${BUILD[b.type].name.toLowerCase()}`;
    if (b.type === 'berth') {
      if (s.ships.some(o => o.berth === b.id)) return 'Ships are booked here';
      if (cranesAt(s, b).length) return 'Remove its cranes first';
    }
    if (b.type === 'crane') {
      if (of(s, 'stage').some(o => o.x === b.x)) return 'Remove its loading block first';
      const berth = berthOf(s, b);
      if (cranesAt(s, berth).filter(o => o !== b && !o.closing).length === 0 && s.ships.some(o => o.berth === berth.id))
        return 'Ships booked at this berth need this crane';
    }
    b.closing = true;
    return null;
  }

  function clashes(s, offer, berthId) {
    return s.ships.filter(o => o.berth === berthId && o.arrival < due(offer) && offer.arrival < Math.max(due(o), o.berthed != null ? s.time : 0));
  }

  // Estimates run the ship through an otherwise idle copy of the port. Once deferEstimates is on,
  // new ones return null and wait for workOnEstimates, so they never hold up a frame.
  const estimates = new Map(), waiting = new Map();
  let deferred = false;
  const deferEstimates = () => { deferred = true; };

  function estimate(s, offer, berth) {
    const key = offerKey(offer) + layoutKey(s, berth);
    if (estimates.has(key)) return estimates.get(key);
    if (!waiting.has(key)) waiting.set(key, startRun(s.buildings.filter(serves(berth)), berth.x, offer.orderIn || offer.cargoIn, offer.orderOut || offer.cargoOut));
    if (deferred) return null;
    finish(key, Infinity);
    return estimates.get(key);
  }

  const offerKey = o => COLOURS.map(c => (o.orderIn || o.cargoIn)[c] + ',' + (o.orderOut || o.cargoOut)[c]).join() + '|';
  const serves = berth => b => !b.closing && (b.type === 'berth' ? b === berth
    : b.type === 'crane' || b.type === 'stage' ? b.x >= berth.x && b.x < berth.x + BERTH_W : true);
  function layoutKey(s, berth) {
    const { layouts } = index(s);
    return layouts[berth.id] ??= s.buildings.filter(serves(berth)).map(b => [b.type, b.x, b.y, b.speed, b.capacity].join()).join(';');
  }

  function finish(key, until) {
    const run = waiting.get(key);
    while (run.s.ships.length && run.s.time < 500) {
      for (let i = 0; i < 5 && run.s.ships.length; i++) stepRun(run);
      if (performance.now() > until) return;
    }
    waiting.delete(key);
    if (estimates.size > 500) estimates.clear();
    estimates.set(key, run.s.ships.length ? Infinity : run.s.time - run.arrival);
  }

  function workOnEstimates(ms) {
    const until = performance.now() + ms;
    while (waiting.size && performance.now() < until) finish(waiting.keys().next().value, until);
    return waiting.size;
  }

  function startRun(buildings, berthX, cargoIn, cargoOut) {
    const s = { v: 3, dry: true, seed: 0, time: 0, money: 0, nextId: 2, nextOffer: Infinity, buildings: [], offers: [], ships: [], events: [], log: [], auto: autoDefaults(), stats: {} };
    for (const { type, x, y, speed, capacity } of buildings) crew(Object.assign(add(s, type, x, y), { speed, capacity }));
    const berth = of(s, 'berth')[0], arrival = RULES.sorterLookahead;
    if (!cranesAt(s, berth).length) return { s: { time: Infinity, ships: [1] } };
    s.offers.push({ id: 1, arrival, window: 0, pay: 0, fee: 0, cargoIn: { ...cargoIn }, cargoOut: { ...cargoOut } });
    accept(s, 1, berth.id);
    return { s, arrival };
  }

  // Before the ship arrives, skips the hours when every mover is parked.
  function stepRun({ s, arrival }) {
    const start = arrival - RULES.truckLookahead + 0.05;
    if (s.time < start) s.time = start;
    step(s, 0.05);
    if (s.time < arrival && s.buildings.every(b => !b.carriers || b.carriers.every(c => !c.task && c.x === b.x && c.y === b.y))) s.time = arrival;
  }

  function accept(s, offerId, berthId) {
    const i = s.offers.findIndex(o => o.id === offerId);
    const berth = s.buildings.find(b => b.id === berthId && b.type === 'berth');
    if (i < 0) return 'That offer has gone';
    if (!berth || berth.closing) return 'Pick a berth';
    if (!cranesAt(s, berth).some(c => !c.closing)) return 'That berth has no crane';
    const [offer] = s.offers.splice(i, 1);
    s.ships.push({ ...offer, berth: berthId, state: 'booked', berthed: null, claimedOut: zero(), staged: zero(), busy: 0,
      orderIn: { ...offer.cargoIn }, orderOut: { ...offer.cargoOut }, estimate: null });
    return null;
  }

  const predicts = {
    estimated: (s, ship, berth) => estimate(s, ship, berth),
    actual: (s, ship, berth) => {
      const work = estimate(s, ship, berth);
      return work == null ? null : work * pace(s);
    },
    fixed: s => s.auto.fixed,
  };

  // How long recent ships really took at the berth, against their estimates.
  function pace(s) {
    const known = s.log.filter(o => o.estimate);
    return known.length ? known.reduce((n, o) => n + o.took - o.waited, 0) / known.reduce((n, o) => n + o.estimate, 0) : 1;
  }

  // The hours each ship at a berth is expected to occupy it, in order. Null until every estimate is ready.
  function plan(s, berth, extra) {
    const mode = s.auto.on ? s.auto.mode : 'estimated';
    let clear = 0, unknown = false;
    const slots = s.ships.filter(o => o.berth === berth.id).concat(extra || []).sort(byArrival).map(ship => {
      const start = ship.berthed ?? Math.max(ship.arrival, clear);
      const work = ship.estimate && mode !== 'fixed' ? ship.estimate * (mode === 'actual' ? pace(s) : 1) : predicts[mode](s, ship, berth);
      if (work == null) unknown = true;
      clear = Math.max(start + work, ship.berthed == null ? 0 : s.time);
      return { ship, start, end: clear };
    });
    return unknown ? null : slots;
  }

  function fits(s, offer, berth) {
    const slots = plan(s, berth, offer), work = estimate(s, offer, berth);
    if (!slots || work == null) return null;
    const i = slots.findIndex(o => o.ship === offer);
    const { start, end } = slots[i], next = slots[i + 1], gap = i || next ? s.auto.gap : 0;
    if (i && slots[i - 1].end + gap > offer.arrival) return false;
    if (next && end + gap > next.ship.arrival) return false;
    return end <= due(offer) && work <= Math.min(offer.window, end - start);
  }

  // Looks at one offer at a time, so a big port never works out many estimates at once.
  function autoBook(s) {
    if (!s.auto.on || s.time < s.auto.nextCheck || !s.offers.length) return;
    const offer = s.offers[s.auto.turn % s.offers.length];
    const berths = of(s, 'berth').filter(b => !b.closing && cranesAt(s, b).some(c => !c.closing));
    const answers = berths.map(b => fits(s, offer, b));
    if (answers.includes(null)) return;
    s.auto.turn++;
    s.auto.nextCheck = s.time + 0.5;
    const open = berths.filter((b, i) => answers[i]);
    if (!open.length) return;
    const [berth] = open.sort((a, b) => estimate(s, offer, a) - estimate(s, offer, b));
    accept(s, offer.id, berth.id);
    s.events.push({ type: 'booked', name: offer.name, berth: berth.id });
  }

  function decline(s, offerId) { s.offers = s.offers.filter(o => o.id !== offerId); }

  const free = b => b.closing ? 0 : level(b).slots - b.boxes.length - b.reservedIn;
  const freeSlots = s => of(s, 'yard').reduce((n, y) => n + free(y), 0);
  const capacity = s => of(s, 'yard').reduce((n, y) => n + (y.closing ? 0 : level(y).slots), 0);
  const inTile = (y, c) => y.ready[c];
  function reserve(yard, c) {
    yard.reservedOut[c]++;
    yard.ready[c]--;
  }
  const stock = (s, c) => of(s, 'yard').reduce((n, y) => n + inTile(y, c), 0);
  const arriving = (s, c) => s.buildings.reduce((n, b) => n + (b.carriers || []).filter(m => m.task?.to === 'yard' && m.task.colour === c).length, 0);
  const wants = (ship, c) => ship.cargoOut[c] - ship.claimedOut[c] - ship.staged[c];

  function shortfalls(s) {
    const out = [];
    const ships = [...s.ships].sort(byArrival);
    for (const c of COLOURS) {
      let supply = stock(s, c) + arriving(s, c);
      for (const ship of ships) {
        const need = wants(ship, c);
        if (need > supply) out.push({ ship, colour: c, n: need - supply });
        supply = Math.max(0, supply - need) + ship.cargoIn[c];
      }
    }
    return out;
  }

  const nearest = (from, list) => list.reduce((best, b) => !best || dist(from, b) < dist(from, best) ? b : best, null);
  const spaceFor = (s, at) => nearest(at, of(s, 'yard').filter(y => free(y) > 0));
  const holding = (s, c, at) => nearest(at, of(s, 'yard').filter(y => inTile(y, c) > 0));

  function craneTask(s, crane, carrier) {
    const berth = berthOf(s, crane);
    const ship = s.ships.find(o => o.state === 'working' && o.berth === berth?.id);
    if (!ship) return null;
    const load = () => {
      let best = null;
      for (const c of COLOURS) if (wants(ship, c) > 0) {
        const y = holding(s, c, carrier);
        if (y && (!best || dist(carrier, y) < dist(carrier, best.y))) best = { c, y };
      }
      const ready = b => b.boxes.find(o => o.ship === ship.id && !o.claimed);
      const stage = nearest(carrier, stagesAt(s, berth).filter(ready));
      if (stage && (!best || dist(carrier, stage) <= dist(carrier, best.y))) {
        const box = ready(stage);
        box.claimed = true;
        ship.staged[box.colour]--;
        ship.claimedOut[box.colour]++;
        ship.busy++;
        return { from: 'stage', to: 'ship', colour: box.colour, stage: stage.id, ship: ship.id };
      }
      if (!best) return null;
      reserve(best.y, best.c);
      ship.claimedOut[best.c]++;
      ship.busy++;
      return { from: 'yard', to: 'ship', colour: best.c, yard: best.y.id, ship: ship.id };
    };
    const unload = () => {
      const c = COLOURS.filter(k => ship.cargoIn[k] > 0).sort((a, b) => ship.cargoIn[b] - ship.cargoIn[a])[0];
      const y = c && spaceFor(s, crane);
      if (!y) return null;
      ship.cargoIn[c]--;
      ship.busy++;
      y.reservedIn++;
      return { from: 'ship', to: 'yard', colour: c, yard: y.id, ship: ship.id };
    };
    return dist(carrier, crane) > 0 ? load() || unload() : unload() || load();
  }

  function sorterTask(s, sorter, carrier) {
    const spare = Object.fromEntries(COLOURS.map(c => [c, stock(s, c)]));
    for (const ship of [...s.ships].sort(byArrival)) {
      const stages = stagesAt(s, { x: byId(s, ship.berth).x }).filter(b => free(b) > 0);
      if (stages.length && ship.arrival < s.time + RULES.sorterLookahead) {
        for (const c of COLOURS) if (wants(ship, c) > 0 && spare[c] > 0) {
          const yard = holding(s, c, carrier), stage = nearest(yard, stages);
          reserve(yard, c);
          stage.reservedIn++;
          ship.staged[c]++;
          return { from: 'yard', to: 'stage', colour: c, yard: yard.id, stage: stage.id, owner: ship.id };
        }
      }
      for (const c of COLOURS) spare[c] -= wants(ship, c);
    }
    return null;
  }

  function bayTask(s, bay, carrier) {
    const short = shortfalls(s);
    const working = o => o.state === 'working';
    const urgent = short.filter(f => working(f.ship));
    const slots = freeSlots(s);

    const fetch = f => {
      const y = spaceFor(s, bay);
      if (!f || !y) return null;
      y.reservedIn++;
      return { from: 'truck', to: 'yard', colour: f.colour, yard: y.id };
    };
    const send = c => {
      const y = holding(s, c, carrier);
      reserve(y, c);
      return { from: 'yard', to: 'truck', colour: c, yard: y.id };
    };
    const spare = ships => COLOURS
      .map(c => [stock(s, c) - ships.reduce((n, o) => n + wants(o, c), 0), c])
      .filter(([n, c]) => n > 0 && stock(s, c) > 0).sort((a, b) => b[0] - a[0])[0]?.[1];

    const surplus = spare(s.ships);
    const closingTile = of(s, 'yard').find(y => y.closing && COLOURS.some(c => inTile(y, c) > 0));
    if (closingTile && !urgent.length) {
      const c = COLOURS.find(k => inTile(closingTile, k) > 0);
      reserve(closingTile, c);
      return { from: 'yard', to: 'truck', colour: c, yard: closingTile.id };
    }
    if (slots <= 0) {
      const evict = surplus ?? (s.ships.some(working) ? spare(s.ships.filter(working)) : null);
      return evict ? send(evict) : null;
    }
    if (surplus && dist(carrier, bay) > 0) return send(surplus);
    if (urgent.length) return fetch(urgent[0]);
    if (surplus) return send(surplus);
    const soon = short.filter(f => f.ship.arrival < s.time + RULES.truckLookahead).sort((a, b) => byArrival(a.ship, b.ship));
    return slots > Math.max(3, capacity(s) * 0.25) ? fetch(soon[0]) : null;
  }

  function move(c, target, dt, pace) {
    let left = RULES.speed * pace * dt;
    for (const a of ['y', 'x']) {
      const d = target[a] - c[a], step = Math.min(Math.abs(d), left);
      c[a] = step === Math.abs(d) ? target[a] : c[a] + Math.sign(d) * step;
      left -= step;
    }
    return c.x === target.x && c.y === target.y;
  }

  const TASKS = { crane: craneTask, bay: bayTask, sorter: sorterTask };
  const LIFT = { crane: RULES.craneLift, bay: RULES.truckLift };

  // Once one mover finds nothing to do, others in the same crew skip looking until the next step.
  function stepCarrier(s, h, c, dt, idle) {
    if (!c.task) {
      const crew = h.type === 'crane' ? berthOf(s, h).id : h.type;
      c.task = h.closing || idle.has(crew) ? null : TASKS[h.type](s, h, c);
      if (!c.task && !h.closing) idle.add(crew);
      c.wait = 0;
      if (!c.task) { move(c, h, dt, level(h).speed); return; }
    }
    const t = c.task, find = id => byId(s, id);
    const place = c.box ? t.to : t.from;
    const target = place === 'yard' ? find(t.yard) : place === 'stage' ? find(t.stage) : h;
    if (!move(c, target, dt, level(h).speed)) return;
    c.wait += dt;
    if (c.wait < (target === h ? LIFT[h.type] / level(h).speed : 0.1)) return;
    c.wait = 0;
    if (!c.box) {
      c.box = t.colour;
      if (place === 'yard') {
        target.boxes.splice(target.boxes.lastIndexOf(t.colour), 1);
        target.reservedOut[t.colour]--;
      }
      if (place === 'stage') target.boxes.splice(target.boxes.findIndex(o => o.claimed && o.ship === t.ship && o.colour === t.colour), 1);
      return;
    }
    c.box = null;
    c.task = null;
    const ship = t.ship && s.ships.find(o => o.id === t.ship);
    if (place === 'yard') { target.boxes.push(t.colour); target.ready[t.colour]++; target.reservedIn--; }
    if (place === 'stage') { target.boxes.push({ colour: t.colour, ship: t.owner }); target.reservedIn--; }
    if (place === 'ship') { ship.cargoOut[t.colour]--; ship.claimedOut[t.colour]--; }
    if (ship) ship.busy--;
    if (t.from === 'truck' || t.to === 'truck') { s.money -= RULES.truckCost; s.stats.trucking += RULES.truckCost; }
  }

  function stepShips(s) {
    for (const ship of [...s.ships].sort(byArrival)) {
      if (ship.state === 'booked' && s.time >= ship.arrival) ship.state = 'waiting';
      if (ship.state === 'waiting' && !s.ships.some(o => o.state === 'working' && o.berth === ship.berth)) {
        ship.state = 'working';
        ship.berthed = s.time;
        
      }
      if (ship.state === 'working' && ship.estimate == null && !s.dry) ship.estimate = estimate(s, ship, byId(s, ship.berth));
      if (ship.state === 'working' && !ship.busy && !sum(ship.cargoIn) && !sum(ship.cargoOut)) {
        const fee = lateFee(s, ship);
        s.money += ship.pay - fee;
        s.stats.served++;
        s.stats.onTime += fee === 0;
        s.stats.earned += ship.pay;
        s.stats.fees += fee;
        s.ships = s.ships.filter(o => o !== ship);
        s.log.unshift({ id: ship.id, name: ship.name, window: ship.window, estimate: ship.estimate, waited: ship.berthed - ship.arrival, took: s.time - ship.arrival, pay: ship.pay, fee });
        s.log.length = Math.min(s.log.length, RULES.logLength);
        s.events.push({ type: 'departed', name: ship.name, berth: ship.berth, pay: ship.pay, fee });
      }
    }
  }

  const dailyCost = s => s.buildings.reduce((n, b) => n + level(b).upkeep, 0);

  function step(s, dt) {
    s.time += dt;
    const upkeep = dailyCost(s) * dt / 24;
    s.money -= upkeep;
    s.stats.upkeep += upkeep;

    s.offers = s.offers.filter(o => o.arrival - RULES.bookingCutoff > s.time);
    if (s.time >= s.nextOffer) {
      s.nextOffer += RULES.offerEvery * (0.6 + rand(s) * 0.8);
      if (s.offers.length < RULES.maxOffers) s.offers.push(makeOffer(s));
    }
    stepShips(s);
    autoBook(s);
    const idle = new Set();
    for (const b of s.buildings) if (b.carriers) for (const c of b.carriers) stepCarrier(s, b, c, dt, idle);

    const gone = s.buildings.filter(b => b.closing && !b.carriers?.some(c => c.task) && !(b.boxes?.length || b.reservedIn));
    for (const b of gone) s.money += worth(b) * RULES.refund;
    if (gone.length) s.buildings = s.buildings.filter(b => !gone.includes(b));
  }

  function holdUp(s, ship) {
    if (sum(ship.cargoIn) && freeSlots(s) <= 0) return 'yard is full';
    const missing = COLOURS.filter(c => wants(ship, c) > stock(s, c));
    return missing.length ? `short of ${missing.join(' and ')}` : null;
  }

  function moversAt(s, ship) {
    const all = cranesAt(s, { x: byId(s, ship.berth).x }).flatMap(c => c.carriers);
    return { total: all.length, busy: all.filter(c => c.task).length };
  }

  root.PortSim = {
    COLOURS, W, H, QUAY, ROAD, BERTH_W, BERTH_H, BUILD, RULES,
    newGame, migrate, step, build, canPlace, upgrade, nextLevel, level, worth, dailyCost, demolish, accept, decline, clashes, estimate, deferEstimates, workOnEstimates, plan, pace, due, lateFee, holdUp, moversAt,
    of, cranesAt, stagesAt, freeSlots, capacity, stock, sum,
  };
})(typeof window === 'undefined' ? globalThis : window);
