(function (root) {
  const COLOURS = ['red', 'yellow', 'blue', 'green'];
  const W = 24, H = 14, QUAY = 4, ROAD = 13;
  const BERTH_W = 4, BERTH_H = 2, YARD_SLOTS = 4;

  const BUILD = {
    crane: { name: 'Crane', cost: 600, upkeep: 40 },
    yard: { name: 'Yard', cost: 150, upkeep: 5 },
    bay: { name: 'Truck bay', cost: 400, upkeep: 25 },
    berth: { name: 'Berth', cost: 1200, upkeep: 60 },
  };
  const RULES = {
    speed: 5, craneLift: 0.25, truckLift: 0.4,
    payPerMove: 50, truckCost: 10, feeRate: 0.05, feeCap: 1.25,
    offerEvery: 6, maxOffers: 6, bookingCutoff: 3, truckLookahead: 18,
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
      v: 1, seed, time: 0, money: RULES.startMoney, nextId: 1, nextOffer: RULES.offerEvery,
      buildings: [], offers: [], ships: [], events: [],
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

  function add(s, type, x, y) {
    const b = { id: s.nextId++, type, x, y };
    if (type === 'yard') Object.assign(b, { boxes: [], reservedIn: 0, reservedOut: zero() });
    if (type === 'crane' || type === 'bay') b.carrier = { x, y, box: null, task: null, wait: 0 };
    s.buildings.push(b);
    return b;
  }

  function makeOffer(s, arrival) {
    const served = s.stats.served;
    const moves = Math.min(60, Math.round(6 + rand(s) * (4 + served * 0.9) + served * 0.25));
    const shuffled = COLOURS.map(c => [rand(s), c]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
    const inKinds = moves > 12 && rand(s) < 0.5 ? 2 : 1;
    const outKinds = moves > 12 && rand(s) < 0.5 ? 2 : 1;
    const inCount = Math.max(1, Math.min(moves - 1, Math.round(moves * (0.25 + rand(s) * 0.5))));
    const cargoIn = zero(), cargoOut = zero();
    for (let i = 0; i < inCount; i++) cargoIn[shuffled[i % inKinds]]++;
    for (let i = 0; i < moves - inCount; i++) cargoOut[shuffled[inKinds + (i % outKinds)]]++;
    const slack = 0.8 + rand(s) * 0.5;
    const window = Math.round((7 + moves * 0.8) * slack);
    const pay = Math.round(moves * RULES.payPerMove * (1.5 - slack * 0.5) * (0.9 + rand(s) * 0.2) / 10) * 10;
    return {
      id: s.nextId++, name: NAMES[Math.floor(rand(s) * NAMES.length)], moves,
      arrival: Math.round(arrival ?? s.time + 12 + rand(s) * 48), window,
      cargoIn, cargoOut, pay, fee: Math.max(5, Math.round(pay * RULES.feeRate)),
    };
  }

  const of = (s, type) => s.buildings.filter(b => b.type === type);
  const cranesAt = (s, berth) => of(s, 'crane').filter(c => c.x >= berth.x && c.x < berth.x + BERTH_W);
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
    if (type === 'yard' && (y <= QUAY || y >= ROAD - 1)) return 'Yards go between the quay and the road';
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
    return null;
  }

  function demolish(s, id) {
    const b = s.buildings.find(o => o.id === id);
    if (!b) return 'Nothing there';
    if (b.closing) { b.closing = false; return null; }
    const others = of(s, b.type).filter(o => o !== b && !o.closing);
    if (!others.length) return `You need at least one ${BUILD[b.type].name.toLowerCase()}`;
    if (b.type === 'berth') {
      if (s.ships.some(o => o.berth === b.id)) return 'Ships are booked here';
      if (cranesAt(s, b).length) return 'Remove its cranes first';
    }
    if (b.type === 'crane') {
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

  function estimate(s, offer, berth) {
    const cranes = cranesAt(s, berth).filter(c => !c.closing), yards = of(s, 'yard').filter(y => !y.closing);
    if (!cranes.length || !yards.length) return Infinity;
    const reach = cranes.reduce((n, c) => n + yards.reduce((m, y) => m + dist(c, y), 0) / yards.length, 0) / cranes.length;
    const trips = Math.max(sum(offer.cargoIn), sum(offer.cargoOut));
    return (offer.moves * (RULES.craneLift + 0.15) + trips * 2 * reach / RULES.speed) / cranes.length;
  }

  function accept(s, offerId, berthId) {
    const i = s.offers.findIndex(o => o.id === offerId);
    const berth = s.buildings.find(b => b.id === berthId && b.type === 'berth');
    if (i < 0) return 'That offer has gone';
    if (!berth || berth.closing) return 'Pick a berth';
    if (!cranesAt(s, berth).some(c => !c.closing)) return 'That berth has no crane';
    const [offer] = s.offers.splice(i, 1);
    s.ships.push({ ...offer, berth: berthId, state: 'booked', berthed: null, claimedOut: zero(), busy: 0 });
    return null;
  }

  function decline(s, offerId) { s.offers = s.offers.filter(o => o.id !== offerId); }

  const free = y => y.closing ? 0 : YARD_SLOTS - y.boxes.length - y.reservedIn;
  const freeSlots = s => of(s, 'yard').reduce((n, y) => n + free(y), 0);
  const capacity = s => of(s, 'yard').reduce((n, y) => n + (y.closing ? 0 : YARD_SLOTS), 0);
  const inTile = (y, c) => y.boxes.reduce((n, b) => n + (b === c), 0) - y.reservedOut[c];
  const stock = (s, c) => of(s, 'yard').reduce((n, y) => n + inTile(y, c), 0);
  const arriving = (s, c) => s.buildings.reduce((n, b) => n + (b.carrier?.task?.to === 'yard' && b.carrier.task.colour === c), 0);
  const wants = (ship, c) => ship.cargoOut[c] - ship.claimedOut[c];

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

  function craneTask(s, crane) {
    const ship = s.ships.find(o => o.state === 'working' && o.berth === berthOf(s, crane)?.id);
    if (!ship) return null;
    const { carrier } = crane;
    const load = () => {
      let best = null;
      for (const c of COLOURS) if (wants(ship, c) > 0) {
        const y = holding(s, c, carrier);
        if (y && (!best || dist(carrier, y) < dist(carrier, best.y))) best = { c, y };
      }
      if (!best) return null;
      best.y.reservedOut[best.c]++;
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

  function bayTask(s, bay) {
    const { carrier } = bay;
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
      y.reservedOut[c]++;
      return { from: 'yard', to: 'truck', colour: c, yard: y.id };
    };
    const spare = ships => COLOURS
      .map(c => [stock(s, c) - ships.reduce((n, o) => n + wants(o, c), 0), c])
      .filter(([n, c]) => n > 0 && stock(s, c) > 0).sort((a, b) => b[0] - a[0])[0]?.[1];

    const surplus = spare(s.ships);
    const closingTile = of(s, 'yard').find(y => y.closing && COLOURS.some(c => inTile(y, c) > 0));
    if (closingTile && !urgent.length) {
      const c = COLOURS.find(k => inTile(closingTile, k) > 0);
      closingTile.reservedOut[c]++;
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

  function move(c, target, dt) {
    let left = RULES.speed * dt;
    const axes = Math.abs(target.y - c.y) > 0 && c.vertical !== false ? ['y', 'x'] : ['x', 'y'];
    for (const a of axes) {
      const d = target[a] - c[a], step = Math.min(Math.abs(d), left);
      c[a] = step === Math.abs(d) ? target[a] : c[a] + Math.sign(d) * step;
      left -= step;
    }
    return c.x === target.x && c.y === target.y;
  }

  function stepCarrier(s, h, dt) {
    const c = h.carrier, lift = h.type === 'crane' ? RULES.craneLift : RULES.truckLift;
    if (!c.task) {
      c.task = h.closing ? null : h.type === 'crane' ? craneTask(s, h) : bayTask(s, h);
      c.wait = 0;
      if (!c.task) { move(c, h, dt); return; }
    }
    const t = c.task, yard = s.buildings.find(b => b.id === t.yard);
    const ship = t.ship && s.ships.find(o => o.id === t.ship);
    const target = (c.box ? t.to : t.from) === 'yard' ? yard : h;
    if (!move(c, target, dt)) return;
    c.wait += dt;
    if (c.wait < (target === h ? lift : 0.1)) return;
    c.wait = 0;
    if (!c.box) {
      c.box = t.colour;
      if (t.from === 'yard') {
        yard.boxes.splice(yard.boxes.lastIndexOf(t.colour), 1);
        yard.reservedOut[t.colour]--;
      }
      return;
    }
    c.box = null;
    c.task = null;
    if (t.to === 'yard') { yard.boxes.push(t.colour); yard.reservedIn--; }
    if (t.to === 'ship') { ship.cargoOut[t.colour]--; ship.claimedOut[t.colour]--; }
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
      if (ship.state === 'working' && !ship.busy && !sum(ship.cargoIn) && !sum(ship.cargoOut)) {
        const fee = lateFee(s, ship);
        s.money += ship.pay - fee;
        s.stats.served++;
        s.stats.onTime += fee === 0;
        s.stats.earned += ship.pay;
        s.stats.fees += fee;
        s.ships = s.ships.filter(o => o !== ship);
        s.events.push({ type: 'departed', name: ship.name, berth: ship.berth, pay: ship.pay, fee });
      }
    }
  }

  function step(s, dt) {
    s.time += dt;
    const upkeep = s.buildings.reduce((n, b) => n + BUILD[b.type].upkeep, 0) * dt / 24;
    s.money -= upkeep;
    s.stats.upkeep += upkeep;

    s.offers = s.offers.filter(o => o.arrival - RULES.bookingCutoff > s.time);
    if (s.time >= s.nextOffer) {
      s.nextOffer += RULES.offerEvery * (0.6 + rand(s) * 0.8);
      if (s.offers.length < RULES.maxOffers) s.offers.push(makeOffer(s));
    }
    stepShips(s);
    for (const b of s.buildings) if (b.carrier) stepCarrier(s, b, dt);

    const gone = s.buildings.filter(b => b.closing && !b.carrier?.task && !(b.boxes?.length || b.reservedIn));
    for (const b of gone) s.money += BUILD[b.type].cost * RULES.refund;
    if (gone.length) s.buildings = s.buildings.filter(b => !gone.includes(b));
  }

  function shipStatus(s, ship) {
    if (ship.state === 'booked') return `Due in ${Math.ceil(ship.arrival - s.time)}h`;
    if (ship.state === 'waiting') return 'Waiting for its berth';
    if (ship.busy) return 'Working';
    if (sum(ship.cargoIn) && freeSlots(s) <= 0) return 'Stuck: yard is full';
    const missing = COLOURS.filter(c => wants(ship, c) > 0);
    return missing.length ? `Waiting for ${missing.join(' and ')}` : 'Working';
  }

  root.PortSim = {
    COLOURS, W, H, QUAY, ROAD, BERTH_W, BERTH_H, YARD_SLOTS, BUILD, RULES,
    newGame, step, build, canPlace, demolish, accept, decline, clashes, estimate, due, lateFee, shipStatus,
    of, cranesAt, freeSlots, capacity, stock, sum,
  };
})(typeof window === 'undefined' ? globalThis : window);
