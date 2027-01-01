(function (root) {
  const { GOODS, RECIPES, BUILDINGS, CUSTOMERS, RULES, W, H, QUAY, ROAD } = root.PortData;

  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  const bump = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
  const width = type => BUILDINGS[type].w || 1;
  const height = type => BUILDINGS[type].h || 1;
  const middle = b => ({ x: b.x + (width(b.type) - 1) / 2, y: b.y + (height(b.type) - 1) / 2 });
  const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  const spec = b => BUILDINGS[b.type];
  const marketPrice = good => GOODS[good].price ?? GOODS[good].buy * RULES.rawResale;
  const unlocked = (g, thing) => (thing.trust || 0) <= g.bestTrust;

  function rand(g) {
    g.seed = (g.seed + 0x6D2B79F5) | 0;
    let t = Math.imul(g.seed ^ (g.seed >>> 15), 1 | g.seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // Game: time, money and contracts. Port: everything in one place, so a game can hold several.
  function newGame(seed = Date.now() | 0) {
    const g = {
      v: 4, seed, time: 0, money: RULES.startMoney, loan: 0, trust: RULES.startTrust, bestTrust: RULES.startTrust, nextId: 1,
      ports: [], offers: [], contracts: [], history: [], events: [],
      stats: { sales: 0, contracts: 0, goods: 0, shipping: 0, upkeep: 0, built: 0, penalties: 0, refunds: 0, loans: 0, repaid: 0, delivered: 0, onTime: 0, spoiled: 0 },
    };
    const port = { id: g.nextId++, name: 'Home port', buildings: [], ships: [], standing: [], market: {} };
    g.ports.push(port);
    place(g, port, 'berth', 10, QUAY - 2);
    place(g, port, 'crane', 11, QUAY);
    for (let x = 10; x < 16; x++) place(g, port, 'yard', x, 7);
    place(g, port, 'bay', 12, ROAD - 1);
    topUpOffers(g);
    return g;
  }

  function place(g, port, type, x, y) {
    const b = { id: g.nextId++, type, x, y }, { slots, movers, recipe } = BUILDINGS[type];
    if (slots) Object.assign(b, { boxes: [], reservedIn: 0 });
    if (recipe) Object.assign(b, { input: {}, coming: {}, output: {}, progress: null, paused: false });
    if (movers) b.movers = Array.from({ length: movers }, () => ({ ...middle(b), box: null, task: null, wait: 0 }));
    port.buildings.push(b);
    return b;
  }

  const indexes = new WeakMap();
  function index(port) {
    let found = indexes.get(port.buildings);
    if (found?.size !== port.buildings.length) {
      found = { size: port.buildings.length, types: {}, ids: new Map(port.buildings.map(b => [b.id, b])) };
      for (const type of Object.keys(BUILDINGS)) found.types[type] = port.buildings.filter(b => b.type === type);
      indexes.set(port.buildings, found);
    }
    return found;
  }
  const of = (port, type) => index(port).types[type] || [];
  const byId = (port, id) => index(port).ids.get(id);
  const cranesAt = (port, berth) => of(port, 'crane').filter(c => c.x >= berth.x && c.x < berth.x + width('berth'));
  const stagesAt = (port, berth) => of(port, 'stage').filter(c => c.x >= berth.x && c.x < berth.x + width('berth'));
  const berthOf = (port, b) => of(port, 'berth').find(o => b.x >= o.x && b.x < o.x + width('berth'));
  const factories = (port, good) => port.buildings.filter(b => spec(b).recipe && !b.closing && (!good || RECIPES[spec(b).recipe].out[good]));

  // Building

  const ZONES = {
    water: (port, x, y, h) => y + h === QUAY || 'goes on the water against the quay',
    quay: (port, x, y) => (y === QUAY && !!berthOf(port, { x })) || 'goes on the quay edge, below a berth',
    crane: (port, x, y) => of(port, 'crane').some(c => c.x === x && c.y === y - 1) || 'goes directly below a crane',
    land: (port, x, y, h) => (y > QUAY && y + h <= ROAD - 1) || 'goes between the quay and the road',
    road: (port, x, y) => y === ROAD - 1 || 'goes beside the road',
  };

  function canPlace(g, port, type, x, y) {
    const { name, zone, cost } = BUILDINGS[type], w = width(type), h = height(type);
    if (!unlocked(g, BUILDINGS[type])) return `${name} needs ${BUILDINGS[type].trust} trust`;
    if (x < 0 || y < 0 || x + w > W || y + h > H) return 'Off the map';
    const ok = ZONES[zone](port, x, y, h);
    if (ok !== true) return `${name} ${ok}`;
    for (const b of port.buildings)
      if (x < b.x + width(b.type) && b.x < x + w && y < b.y + height(b.type) && b.y < y + h) return 'Something is already here';
    if (g.money < cost) return `${name} costs $${cost}`;
    return null;
  }

  function build(g, port, type, x, y) {
    const err = canPlace(g, port, type, x, y);
    if (err) return err;
    g.money -= BUILDINGS[type].cost;
    g.stats.built += BUILDINGS[type].cost;
    place(g, port, type, x, y);
    return null;
  }

  function demolish(g, port, id) {
    const b = byId(port, id);
    if (!b) return 'Nothing there';
    if (b.closing) { b.closing = false; return null; }
    const { name, required } = spec(b);
    if (required && of(port, b.type).every(o => o === b || o.closing)) return `You need at least one ${name.toLowerCase()}`;
    const booked = berth => port.ships.some(o => o.berth === berth.id) || port.standing.some(o => o.berth === berth.id);
    if (b.type === 'berth') {
      if (booked(b)) return 'Ships are booked here';
      if (cranesAt(port, b).length) return 'Remove its cranes first';
    }
    if (b.type === 'crane') {
      if (of(port, 'stage').some(o => o.x === b.x)) return 'Remove its loading block first';
      const berth = berthOf(port, b);
      if (booked(berth) && cranesAt(port, berth).every(o => o === b || o.closing)) return 'Ships booked at this berth need this crane';
    }
    b.closing = true;
    return null;
  }

  // Stock. Boxes are objects, so each keeps its own age. A taken box already has a mover coming for it.

  const free = b => b.closing ? 0 : spec(b).slots - b.boxes.length - b.reservedIn;
  const freeSlots = port => of(port, 'yard').reduce((n, y) => n + free(y), 0);
  const capacity = port => of(port, 'yard').reduce((n, y) => n + (y.closing ? 0 : spec(y).slots), 0);
  const loose = (b, good) => b.boxes.filter(o => o.good === good && !o.taken && !o.ship);
  const stores = port => of(port, 'yard').concat(of(port, 'stage'));
  const stock = (port, good) => stores(port).reduce((n, b) => n + loose(b, good).length, 0);
  const nearest = (from, list) => list.reduce((best, b) => !best || dist(from, middle(b)) < dist(from, middle(best)) ? b : best, null);
  const spaceFor = (port, at) => nearest(at, of(port, 'yard').filter(y => free(y) > 0));

  // Oldest first among the nearest store that has any, so perishables keep moving.
  function take(port, good, at) {
    const store = nearest(at, stores(port).filter(b => loose(b, good).length));
    if (!store) return null;
    const box = loose(store, good).reduce((a, b) => b.born < a.born ? b : a);
    box.taken = true;
    return { store, box };
  }

  const onTheWay = (port, good) => port.ships.reduce((n, o) => n + (o.kind === 'in' && o.good === good ? o.left : 0), 0);
  const madeBy = (port, good) => port.buildings.reduce((n, b) => n + (b.output?.[good] || 0) + (b.progress != null ? RECIPES[spec(b).recipe].out[good] || 0 : 0), 0);
  const held = (port, good) => port.buildings.reduce((n, b) => n + (b.movers || []).filter(m => m.task?.to.type === 'yard' && m.task.good === good).length, 0);

  // Boxes a booked or accepted contract still has to find, which the trucks must leave alone.
  const saved = (g, port, good) => g.contracts.filter(c => c.port === port.id && c.good === good).reduce((n, c) => {
    const ship = port.ships.find(o => o.contract === c.id);
    return n + (ship ? ship.left : c.qty);
  }, 0);

  const trade = (port, good) => port.market[good] ??= { level: 1, sell: GOODS[good].price != null, keep: 0 };
  const price = (port, good) => marketPrice(good) * trade(port, good).level;

  function earn(g, amount, kind) {
    g.stats[kind] += amount;
    const repay = Math.min(g.loan, amount * RULES.loanShare);
    g.loan -= repay;
    g.stats.repaid += repay;
    g.money += amount - repay;
  }

  function borrow(g) {
    if (g.money >= RULES.loan / 2) return `The bank only lends when you have under $${RULES.loan / 2}`;
    g.money += RULES.loan;
    g.loan += RULES.loanRepay;
    g.stats.loans += RULES.loan;
    return null;
  }

  // Ships and the timetable

  function workHours(port, berth, qty) {
    const cranes = cranesAt(port, berth).filter(c => !c.closing), yards = of(port, 'yard').filter(y => !y.closing);
    if (!cranes.length || !yards.length) return Infinity;
    const movers = cranes.reduce((n, c) => n + c.movers.length, 0);
    const reach = cranes.reduce((total, c) => {
      const near = yards.map(y => dist(c, y)).sort((a, b) => a - b).slice(0, Math.max(1, Math.ceil(qty / spec(yards[0]).slots)));
      return total + near.reduce((a, b) => a + b, 0) / near.length;
    }, 0) / cranes.length;
    return Math.ceil(qty / movers) * (2 * reach / RULES.speed + RULES.lift + RULES.handle + 0.1);
  }
  const slotFor = (port, berth, qty) => Math.ceil(workHours(port, berth, qty) * 1.25 + 2);

  // What is due at a berth, including repeats of standing orders that have not sailed yet.
  function timetable(port, berth, until) {
    const list = port.ships.filter(o => o.berth === berth.id).map(o => ({ start: o.arrival, end: o.arrival + o.slot, ship: o }));
    for (const o of port.standing) if (o.berth === berth.id)
      for (let t = o.next; t < until; t += o.every) list.push({ start: t, end: t + slotFor(port, berth, o.qty), order: o });
    return list.sort((a, b) => a.start - b.start);
  }

  function clash(port, berth, start, slot, every) {
    const times = every ? [0, 1, 2, 3].map(i => start + i * every) : [start];
    return timetable(port, berth, times.at(-1) + slot).find(o => times.some(t => o.start < t + slot && t < o.end)) || null;
  }

  function nextFree(port, berth, from, slot, every) {
    let t = Math.ceil(from);
    for (let i = 0; i < 200; i++) {
      const hit = clash(port, berth, t, slot, every);
      if (!hit) return t;
      t = Math.max(t + 1, Math.ceil(hit.end) - (every ? Math.floor((hit.end - t) / every) * every : 0));
    }
    return t;
  }

  const orderCost = (good, qty) => GOODS[good].buy * qty + RULES.shipFee;

  function checkOrder(g, port, { good, qty, arrival, berth, every }) {
    const b = byId(port, berth);
    if (!GOODS[good]?.buy || !unlocked(g, GOODS[good])) return 'You cannot order that yet';
    if (!b || b.type !== 'berth' || b.closing) return 'Pick a berth';
    if (!cranesAt(port, b).some(c => !c.closing)) return 'That berth has no crane';
    if (!(qty >= RULES.minShip && qty <= RULES.maxShip)) return `Ships carry ${RULES.minShip} to ${RULES.maxShip} boxes`;
    if (arrival < g.time + GOODS[good].lead) return 'It cannot get here that soon';
    if (g.money < orderCost(good, qty)) return `Costs $${orderCost(good, qty)}`;
    if (every && slotFor(port, b, qty) > every) return 'Each ship would still be here when the next arrives';
    return null;
  }

  function order(g, port, o) {
    const err = checkOrder(g, port, o);
    if (err) return err;
    if (o.every) port.standing.push({ id: g.nextId++, good: o.good, qty: o.qty, berth: o.berth, every: o.every, next: o.arrival });
    else sail(g, port, o);
    stepStanding(g, port);
    return null;
  }

  function sail(g, port, { good, qty, berth, arrival, standing }) {
    g.money -= orderCost(good, qty);
    g.stats.goods += GOODS[good].buy * qty;
    g.stats.shipping += RULES.shipFee;
    addShip(g, port, { kind: 'in', good, qty, berth, arrival, standing });
  }

  function addShip(g, port, ship) {
    port.ships.push({ id: g.nextId++, left: ship.qty, staged: 0, busy: 0, state: 'sailing', berthed: null, overstay: 0, slot: slotFor(port, byId(port, ship.berth), ship.qty), ...ship });
  }

  function stepStanding(g, port) {
    for (const o of port.standing) while (o.next - GOODS[o.good].lead <= g.time + 1e-9) {
      if (g.money >= orderCost(o.good, o.qty)) sail(g, port, { ...o, arrival: o.next, standing: o.id });
      else g.events.push({ type: 'refused', good: o.good, qty: o.qty });
      o.next += o.every;
    }
  }

  function cancelStanding(port, id) { port.standing = port.standing.filter(o => o.id !== id); }

  // Contracts

  const makes = good => Object.values(RECIPES).find(r => r.out[good]);

  function leadFor(good) {
    const recipe = makes(good);
    return recipe ? Math.max(...Object.keys(recipe.in).map(leadFor)) + 12 : GOODS[good].lead;
  }

  function topUpOffers(g) {
    g.offers = g.offers.filter(o => o.expires > g.time);
    const goods = Object.keys(GOODS).filter(k => GOODS[k].contract && unlocked(g, GOODS[k]));
    for (let i = g.offers.length; i < RULES.offers; i++) {
      const good = goods[Math.floor(rand(g) * goods.length)], { contract, price } = GOODS[good];
      const qty = Math.min(RULES.maxShip, Math.round(contract * (0.6 + rand(g) * (0.6 + g.trust * 0.1)) / 2) * 2);
      const slack = 60 + rand(g) * 72 + qty * 1.2;
      const names = CUSTOMERS[good];
      g.offers.push({
        id: g.nextId++, good, qty, customer: names[Math.floor(rand(g) * names.length)],
        days: Math.ceil((leadFor(good) + slack) / 24),
        pay: Math.round(qty * price * RULES.contractPremium * (1.15 - slack / 1200) / 10) * 10,
        expires: g.time + RULES.offerLife * (0.5 + rand(g)),
      });
    }
  }

  function acceptContract(g, port, id) {
    if (g.contracts.length) return 'Finish your current contract first';
    const offer = g.offers.find(o => o.id === id);
    if (!offer) return 'That offer has gone';
    g.offers = g.offers.filter(o => o !== offer);
    const { days, expires, ...rest } = offer;
    g.contracts.push({ ...rest, port: port.id, due: (Math.floor(g.time / 24) + days) * 24 });
    return null;
  }

  function checkCollection(g, port, { contract, berth, arrival }) {
    const c = g.contracts.find(o => o.id === contract), b = byId(port, berth);
    if (!c) return 'No such contract';
    if (port.ships.some(o => o.contract === c.id)) return 'Its ship is already booked';
    if (!b || b.type !== 'berth' || b.closing) return 'Pick a berth';
    if (!cranesAt(port, b).some(o => !o.closing)) return 'That berth has no crane';
    if (arrival < g.time + RULES.collectLead) return 'A ship needs a day to get here';
    return null;
  }

  function bookCollection(g, port, o) {
    const err = checkCollection(g, port, o);
    if (err) return err;
    const c = g.contracts.find(k => k.id === o.contract);
    g.money -= RULES.collectFee;
    g.stats.shipping += RULES.collectFee;
    addShip(g, port, { kind: 'out', good: c.good, qty: c.qty, berth: o.berth, arrival: o.arrival, contract: c.id });
    return null;
  }

  // Unbooks a ship with nothing loaded, dumps what is left on one that brought cargo, or sends a half-full one off as it is.
  function sendAway(port, id) {
    const ship = port.ships.find(o => o.id === id);
    if (!ship) return 'That ship has gone';
    if (ship.kind === 'in' && ship.state === 'sailing') return 'It is still at sea';
    if (ship.kind === 'out' && ship.state === 'working' && ship.left + ship.staged < ship.qty) { ship.leaving = true; return null; }
    port.ships = port.ships.filter(o => o !== ship);
    untag(port, ship);
    return null;
  }
  const untag = (port, ship) => { for (const b of of(port, 'stage')) for (const box of b.boxes) if (box.ship === ship.id) delete box.ship; };

  function settle(g, c, sent) {
    const late = Math.max(0, g.time - c.due), share = sent / c.qty, done = share > 0, short = done && share < RULES.closeEnough;
    const pay = done ? Math.round(c.pay * share * Math.max(0.3, 1 - Math.ceil(late / 24) * RULES.latePerDay)) : 0;
    g.contracts = g.contracts.filter(o => o !== c);
    if (done) {
      earn(g, pay, 'contracts');
      g.stats.delivered++;
      g.stats.onTime += !late && share === 1;
    } else {
      g.money -= c.pay * RULES.failPenalty;
      g.stats.penalties += c.pay * RULES.failPenalty;
    }
    const before = g.bestTrust;
    g.trust = Math.max(0, g.trust + (!done ? -2 : short ? -1 : late || share < 1 ? 0 : 1));
    g.bestTrust = Math.max(g.bestTrust, g.trust);
    g.history.unshift({ customer: c.customer, good: c.good, qty: c.qty, sent, pay, late });
    g.history.length = Math.min(g.history.length, RULES.logLength);
    g.events.push({ type: done ? 'delivered' : 'failed', customer: c.customer, good: c.good, qty: c.qty, sent, pay, late });
    const opened = Object.values(BUILDINGS).filter(b => b.recipe && b.trust > before && b.trust <= g.bestTrust);
    if (opened.length) g.events.push({ type: 'unlocked', names: opened.map(b => b.name) });
  }

  // Everything that has to be bought to make a good from scratch, with the ships that bring it.
  function costToMake(good, qty) {
    const recipe = makes(good);
    if (!recipe) return orderCost(good, qty);
    return Object.entries(recipe.in).reduce((n, [k, per]) => n + costToMake(k, Math.ceil(qty / recipe.out[good]) * per), 0);
  }

  // Works a contract back from its deadline to the orders it needs.
  function plan(g, port, c) {
    const berth = of(port, 'berth').find(b => cranesAt(port, b).length), ship = port.ships.find(o => o.contract === c.id);
    const recipe = makes(c.good), made = recipe.out[c.good], plants = factories(port, c.good);
    const ready = Math.min(c.qty, c.qty - (ship ? ship.left : c.qty) + stock(port, c.good) + held(port, c.good));
    const finished = ready + madeBy(port, c.good);
    const batches = Math.max(0, Math.ceil((c.qty - finished) / made));
    const load = workHours(port, berth, c.qty);
    const make = batches * recipe.hours / Math.max(1, plants.length) + (batches ? 3 : 0);
    const shipBy = Math.floor(c.due - load - 4);
    const inputs = Object.entries(recipe.in).map(([good, per]) => {
      const need = batches * per, have = stock(port, good) + held(port, good) + plants.reduce((n, b) => n + (b.input[good] || 0) + (b.coming[good] || 0), 0), coming = onTheWay(port, good);
      const short = Math.max(0, need - have - coming);
      const arriveBy = Math.floor(shipBy - make - Math.min(RULES.spareHours, (GOODS[good].fresh || 99) / 3) - workHours(port, berth, Math.max(short, 1)));
      return { good, need, have, coming, short, arriveBy, orderBy: arriveBy - GOODS[good].lead };
    });
    const unrelated = of(port, 'yard').reduce((n, y) => n + y.boxes.filter(o => o.good !== c.good && !(o.good in recipe.in)).length, 0);
    const yards = ship?.state === 'working' ? 0 : Math.max(0, Math.ceil((c.qty + RULES.spareSlots + unrelated - capacity(port)) / BUILDINGS.yard.slots));
    return { yards, ready, finished: Math.min(c.qty, finished), make, load, shipBy, inputs, plants: plants.length, ship, builder: Object.keys(BUILDINGS).find(k => RECIPES[BUILDINGS[k].recipe]?.out[c.good]) };
  }

  // Jobs. Each returns { from, to, good } where both ends are buildings; a crane stands for its ship, a bay for its truck.

  const end = b => ({ id: b.id, type: b.type });

  function craneJob(g, port, crane, m) {
    const berth = berthOf(port, crane), ship = port.ships.find(o => o.state === 'working' && o.berth === berth?.id);
    if (!ship || ship.leaving) return null;
    if (ship.kind === 'in') {
      if (!ship.left || freeSlots(port) <= (factories(port).length ? RULES.freeForFactories : 0)) return null;
      const yard = spaceFor(port, crane);
      ship.left--;
      ship.busy++;
      yard.reservedIn++;
      return { from: end(crane), to: end(yard), good: ship.good, ship: ship.id, born: ship.arrival };
    }
    const ready = b => b.boxes.find(o => o.ship === ship.id && !o.taken), stage = nearest(m, stagesAt(port, berth).filter(ready));
    if (stage) {
      const box = ready(stage);
      box.taken = true;
      ship.staged--;
      ship.busy++;
      return { from: end(stage), to: end(crane), good: ship.good, ship: ship.id };
    }
    const got = ship.left && take(port, ship.good, m);
    if (!got) return null;
    ship.left--;
    ship.busy++;
    return { from: end(got.store), to: end(crane), good: ship.good, ship: ship.id };
  }

  function bayJob(g, port, bay, m) {
    const sellable = Object.keys(GOODS).filter(k => {
      const t = port.market[k] || trade(port, k);
      return (t.sell || of(port, 'yard').some(y => y.closing && loose(y, k).length)) && stock(port, k) > saved(g, port, k) + t.keep;
    }).sort((a, b) => price(port, b) - price(port, a));
    if (!sellable.length) return null;
    const { store } = take(port, sellable[0], m);
    return { from: end(store), to: end(bay), good: sellable[0] };
  }

  function factoryJob(g, port, b, m) {
    const recipe = RECIPES[spec(b).recipe];
    const out = Object.keys(recipe.out).find(k => b.output[k] > 0), yard = out && spaceFor(port, middle(b));
    if (yard) {
      b.output[out]--;
      yard.reservedIn++;
      return { from: end(b), to: end(yard), good: out, born: g.time };
    }
    if (b.paused || b.closing) return null;
    const wanted = Object.entries(recipe.in).map(([k, per]) => [k, ((b.input[k] || 0) + (b.coming[k] || 0)) / per])
      .filter(([k, sets]) => sets < 4 && stock(port, k)).sort((p, q) => p[1] - q[1])[0];
    if (!wanted) return null;
    const { store } = take(port, wanted[0], m);
    bump(b.coming, wanted[0]);
    return { from: end(store), to: end(b), good: wanted[0] };
  }

  function sorterJob(g, port, b, m) {
    for (const ship of port.ships.filter(o => o.kind === 'out' && o.left && !o.leaving && o.arrival < g.time + RULES.sorterLookahead).sort((p, q) => p.arrival - q.arrival)) {
      const stage = nearest(m, stagesAt(port, byId(port, ship.berth)).filter(o => free(o) > 0));
      const yards = of(port, 'yard').some(y => loose(y, ship.good).length);
      if (!stage || !yards) continue;
      const { store } = take(port, ship.good, m);
      ship.left--;
      ship.staged++;
      stage.reservedIn++;
      return { from: end(store), to: end(stage), good: ship.good, owner: ship.id };
    }
    return null;
  }

  const jobFor = b => spec(b).recipe ? factoryJob : { crane: craneJob, bay: bayJob, sorter: sorterJob }[b.type];

  function move(m, target, dt) {
    let left = RULES.speed * dt;
    for (const a of ['y', 'x']) {
      const d = target[a] - m[a], step = Math.min(Math.abs(d), left);
      m[a] = step === Math.abs(d) ? target[a] : m[a] + Math.sign(d) * step;
      left -= step;
    }
    return m.x === target.x && m.y === target.y;
  }

  // Once one mover finds nothing to do, others in the same crew skip looking until the next step.
  function stepMover(g, port, b, m, dt, idle) {
    if (!m.task) {
      const crew = b.type === 'crane' ? 'berth' + berthOf(port, b).id : spec(b).recipe ? b.id : b.type;
      const mayWork = !b.closing || (spec(b).recipe && sum(b.output));
      m.task = !mayWork || idle.has(crew) ? null : jobFor(b)(g, port, b, m);
      m.wait = 0;
      if (!m.task) {
        if (mayWork) idle.add(crew);
        move(m, middle(b), dt);
        return;
      }
    }
    const t = m.task, place = byId(port, (m.box ? t.to : t.from).id);
    if (!move(m, middle(place), dt)) return;
    m.wait += dt;
    if (m.wait < (place.type === 'crane' || place.type === 'bay' ? RULES.lift : RULES.handle)) return;
    m.wait = 0;
    if (!m.box) pickUp(place, m, t);
    else putDown(g, port, place, m, t);
  }

  function pickUp(place, m, t) {
    if (!place.boxes) { m.box = { good: t.good, born: t.born }; return; }
    const mine = o => o.taken && o.good === t.good && (place.type !== 'stage' || !t.ship || o.ship === t.ship || !o.ship);
    const [box] = place.boxes.splice(place.boxes.findIndex(mine), 1);
    m.box = { good: box.good, born: box.born };
  }

  function putDown(g, port, place, m, t) {
    const box = m.box;
    m.box = null;
    m.task = null;
    if (place.boxes) {
      const ship = t.owner && port.ships.find(o => o.id === t.owner);
      place.boxes.push(ship ? { ...box, ship: ship.id } : box);
      place.reservedIn--;
    } else if (place.type === 'bay') {
      const earned = price(port, box.good), t2 = trade(port, box.good);
      earn(g, earned, 'sales');
      t2.level *= 1 - RULES.saleDrop;
    } else if (spec(place).recipe) {
      place.coming[box.good]--;
      bump(place.input, box.good);
    }
    const ship = t.ship && port.ships.find(o => o.id === t.ship);
    if (ship) ship.busy--;
  }

  function stepFactory(g, b, dt) {
    const recipe = RECIPES[spec(b).recipe], waiting = sum(b.output);
    if (b.progress == null) {
      if (b.paused || waiting >= 6 || Object.entries(recipe.in).some(([k, n]) => (b.input[k] || 0) < n)) return;
      for (const [k, n] of Object.entries(recipe.in)) b.input[k] -= n;
      b.progress = 0;
    }
    b.progress += dt / recipe.hours;
    if (b.progress < 1) return;
    b.progress = null;
    for (const [k, n] of Object.entries(recipe.out)) bump(b.output, k, n);
  }

  function stepShips(g, port, dt) {
    for (const ship of [...port.ships].sort((a, b) => a.arrival - b.arrival || a.id - b.id)) {
      if (ship.state === 'sailing' && g.time >= ship.arrival) ship.state = 'waiting';
      if (ship.state === 'waiting' && !port.ships.some(o => o.state === 'working' && o.berth === ship.berth)) {
        ship.state = 'working';
        ship.berthed = g.time;
      }
      if (ship.state === 'sailing') continue;
      if (g.time > ship.arrival + ship.slot && ship.overstay < RULES.overstay * RULES.patience) {
        const fee = RULES.overstay * dt;
        ship.overstay += fee;
        g.money -= fee;
        g.stats.penalties += fee;
      }
      const c = ship.contract && g.contracts.find(o => o.id === ship.contract);
      const dropped = ship.contract && !c;
      if (ship.state !== 'working' && !dropped) continue;
      if (!ship.leaving && g.time > Math.max(ship.berthed, ship.arrival) + ship.slot + RULES.patience) {
        g.events.push({ type: 'gaveUp', kind: ship.kind, good: ship.good, berth: ship.berth });
        ship.leaving = true;
      }
      if (ship.busy || (!dropped && !ship.leaving && (ship.left || ship.staged))) continue;
      port.ships = port.ships.filter(o => o !== ship);
      untag(port, ship);
      if (c) { if (ship.left + ship.staged < ship.qty) settle(g, c, ship.qty - ship.left - ship.staged); }
      else if (!dropped && !ship.left) g.events.push({ type: 'unloaded', good: ship.good, qty: ship.qty, fee: ship.overstay });
    }
  }

  function spoil(g, port) {
    for (const b of stores(port)) if (b.boxes.length) {
      const gone = b.boxes.filter(o => !o.taken && GOODS[o.good].fresh && g.time - o.born > GOODS[o.good].fresh);
      if (!gone.length) continue;
      b.boxes = b.boxes.filter(o => !gone.includes(o));
      for (const box of gone) {
        const ship = box.ship && port.ships.find(o => o.id === box.ship);
        if (ship) { ship.staged--; ship.left++; }
        g.stats.spoiled++;
        g.events.push({ type: 'spoiled', good: box.good });
      }
    }
  }

  const dailyCost = port => port.buildings.reduce((n, b) => n + spec(b).upkeep, 0);

  function step(g, dt) {
    g.time += dt;
    topUpOffers(g);
    for (const c of g.contracts) if (g.time > c.due + RULES.giveUpAfter) settle(g, c, 0);
    for (const port of g.ports) {
      const upkeep = dailyCost(port) * dt / 24;
      g.money -= upkeep;
      g.stats.upkeep += upkeep;
      for (const t of Object.values(port.market)) t.level += (1 - t.level) * RULES.marketRecovery * dt;
      stepStanding(g, port);
      stepShips(g, port, dt);
      spoil(g, port);
      const idle = new Set();
      for (const b of port.buildings) {
        if (spec(b).recipe) stepFactory(g, b, dt);
        if (b.movers) for (const m of b.movers) stepMover(g, port, b, m, dt, idle);
      }
      const gone = port.buildings.filter(b => b.closing && !b.movers?.some(m => m.task) && !b.boxes?.length && !b.reservedIn && !(b.output && (sum(b.output) || b.progress != null)));
      if (!gone.length) continue;
      for (const b of gone) { const back = spec(b).cost * RULES.refund; g.money += back; g.stats.refunds += back; }
      port.buildings = port.buildings.filter(b => !gone.includes(b));
    }
  }

  // Why something is not moving, in words.
  function status(g, port, b) {
    if (b.closing) return 'Being removed';
    if (spec(b).recipe) {
      const recipe = RECIPES[spec(b).recipe];
      if (b.paused) return 'Paused';
      if (b.progress != null) return 'Working';
      if (sum(b.output) >= 6) return freeSlots(port) <= 0 ? 'Stopped: yard is full' : 'Waiting for its movers';
      const missing = Object.entries(recipe.in).filter(([k, n]) => (b.input[k] || 0) < n).map(([k]) => GOODS[k].name);
      return missing.length ? `Needs ${missing.join(' and ')}` : 'Working';
    }
    if (b.boxes) return `${b.boxes.length} of ${spec(b).slots} boxes`;
    if (b.movers) return b.movers.some(m => m.task) ? 'Working' : 'Idle';
    return '';
  }
  function shipStatus(g, port, ship) {
    if (ship.state === 'sailing') return 'On its way';
    if (ship.state === 'waiting') return 'Waiting for its berth';
    if (ship.busy) return ship.kind === 'in' ? 'Unloading' : 'Loading';
    return ship.kind === 'in' ? 'Stopped: yard is full' : `Waiting for ${GOODS[ship.good].name}`;
  }

  const load = g => g?.v === 4 ? g : null;

  root.PortSim = {
    newGame, load, step, build, canPlace, demolish, order, checkOrder, orderCost, cancelStanding, borrow,
    acceptContract, bookCollection, sendAway, checkCollection, plan, makes, costToMake, timetable, clash, nextFree, slotFor, workHours,
    trade, price, saved, stock, held, madeBy, onTheWay, capacity, freeSlots, dailyCost, status, shipStatus, unlocked,
    of, byId, cranesAt, factories, width, height, sum,
  };
})(typeof window === 'undefined' ? globalThis : window);
