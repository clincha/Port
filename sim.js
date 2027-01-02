(function (root) {
  const { GOODS, RECIPES, BUILDINGS, UPGRADES, CUSTOMERS, LEVELS, SITES, OUTPOSTS, VESSELS, VESSEL_NAMES, TOWNS, RULES, W, H, QUAY, ROAD } = root.PortData;

  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  const bump = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
  const width = type => BUILDINGS[type].w || 1;
  const height = type => BUILDINGS[type].h || 1;
  const middle = b => ({ x: b.x + (width(b.type) - 1) / 2, y: b.y + (height(b.type) - 1) / 2 });
  const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  const spec = b => BUILDINGS[b.type];
  const fx = (b, name, none = 1) => UPGRADES[b.type]?.[b.up]?.[name] ?? none;
  const slotsOf = b => spec(b).slots * fx(b, 'slots');
  const moversIn = b => spec(b).movers + fx(b, 'movers', 0);
  const marketPrice = (port, good) => (GOODS[good].price != null ? GOODS[good].price * want(port, good) : GOODS[good].buy * RULES.rawResale) * trade(port, good).trend;
  const townLevel = port => TOWNS.findLastIndex(t => (port.growth || 0) >= t.at) + 1;
  const want = (port, good) => SITES[port.site].wants ? SITES[port.site].wants[good] ?? RULES.unwanted : 1;
  const customersOf = (port, good) => (SITES[port.site].customers || CUSTOMERS)[good] || [];
  const unlocked = (g, thing) => (thing.trust || 0) <= g.bestTrust && (!thing.level || g.ports.some(p => townLevel(p) >= thing.level));

  function rand(g) {
    g.seed = (g.seed + 0x6D2B79F5) | 0;
    let t = Math.imul(g.seed ^ (g.seed >>> 15), 1 | g.seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // Game: time, money and contracts. Port: everything in one place, so a game can hold several.
  function newGame(seed = Date.now() | 0) {
    const g = {
      v: 8, seed, time: 0, money: RULES.startMoney, loan: 0, trust: RULES.startTrust, bestTrust: RULES.startTrust, nextId: 1,
      ports: [], offers: [], contracts: [], history: [], events: [], customers: {}, nextEvent: RULES.firstEvent, rushNext: true, fleet: [], outposts: freshOutposts(),
      stats: { sales: 0, contracts: 0, goods: 0, shipping: 0, upkeep: 0, built: 0, penalties: 0, refunds: 0, loans: 0, repaid: 0, delivered: 0, onTime: 0, spoiled: 0 },
    };
    const port = addPort(g, 'harwick', 10);
    place(g, port, 'sawmill', 12, 9);
    openingJob(g, port);
    topUpOffers(g, port);
    return g;
  }
  const freshOutposts = () => Object.fromEntries(Object.entries(OUTPOSTS).map(([k, o]) => [k, o.holds]));

  function addPort(g, site, yards) {
    const port = { id: g.nextId++, site, name: SITES[site].name, growth: 0, buildings: [], ships: [], standing: [], recent: [], market: {}, movers: [], order: ['ships', 'factories', 'trucks'], passing: null, use: 0, used: [], hour: [0, 0] };
    g.ports.push(port);
    place(g, port, 'berth', 10, QUAY - 2);
    place(g, port, 'crane', 11, QUAY);
    for (let x = 8; x < 8 + yards; x++) place(g, port, 'yard', x, 7);
    place(g, port, 'bay', 12, ROAD - 1);
    place(g, port, 'depot', 10, 9);
    for (const good of Object.keys(GOODS)) trade(port, good);
    for (let i = 0; i < RULES.startMovers; i++) addMover(g, port);
    return port;
  }
  function openPort(g, site) {
    const { name, trust } = SITES[site];
    if (g.ports.some(p => p.site === site)) return `You already have ${name}`;
    if (g.trust < trust) return `${name} costs ${trust} trust`;
    g.trust -= trust;
    topUpOffers(g, addPort(g, site, 6));
    return null;
  }

  function grow(g, port, good, value) {
    if (!GOODS[good].price || want(port, good) < 1) return;
    const before = townLevel(port), best = Math.max(...g.ports.map(townLevel));
    port.growth = (port.growth || 0) + value;
    const level = townLevel(port);
    if (level > before) g.events.push({ type: 'grew', port: port.id, level, names: Object.values(BUILDINGS).filter(b => b.level > best && b.level <= level).map(b => b.name) });
  }

  // Stock, a first contract with its ship nearly here, and more logs at sea, so there is work from the first minute.
  function openingJob(g, port) {
    const yards = of(port, 'storage');
    for (let i = 0; i < 30; i++) yards[Math.floor(i / 4)].boxes.push({ good: 'lumber', born: 0 });
    for (let i = 0; i < 8; i++) yards[8 + Math.floor(i / 4)].boxes.push({ good: 'log', born: 0 });
    const c = { id: g.nextId++, good: 'lumber', qty: 24, customer: CUSTOMERS.lumber[0], pay: 720, port: port.id, due: 72 };
    g.contracts.push(c);
    addShip(g, port, { kind: 'out', good: c.good, qty: c.qty, berth: of(port, 'berth')[0].id, arrival: 3, contract: c.id });
    addShip(g, port, { kind: 'in', good: 'log', qty: 16, berth: of(port, 'berth')[0].id, arrival: 30 });
    port.recent = [{ good: 'log', qty: 16 }];
  }

  function place(g, port, type, x, y) {
    const b = { id: g.nextId++, type, x, y }, { slots, recipe } = BUILDINGS[type];
    if (slots) Object.assign(b, { boxes: [], reservedIn: 0, only: null });
    if (recipe) Object.assign(b, { input: {}, coming: {}, output: {}, progress: null, paused: false });
    if (type === 'crane') b.work = 0;
    port.buildings.push(b);
    return b;
  }

  const isStorage = b => b.type === 'yard' || !!BUILDINGS[b.type].holds;
  const indexes = new WeakMap();
  function index(port) {
    let found = indexes.get(port.buildings);
    if (found?.size !== port.buildings.length) {
      found = { size: port.buildings.length, types: {}, ids: new Map(port.buildings.map(b => [b.id, b])) };
      for (const type of Object.keys(BUILDINGS)) found.types[type] = port.buildings.filter(b => b.type === type);
      found.types.storage = port.buildings.filter(isStorage);
      indexes.set(port.buildings, found);
    }
    return found;
  }
  const of = (port, type) => index(port).types[type] || [];
  const byId = (port, id) => index(port).ids.get(id);
  const cranesAt = (port, berth) => of(port, 'crane').filter(c => c.x >= berth.x && c.x < berth.x + width('berth'));
  const stagesAt = (port, berth) => of(port, 'stage').filter(c => c.x >= berth.x && c.x < berth.x + width('berth'));
  const berthOf = (port, b) => of(port, 'berth').find(o => b.x >= o.x && b.x < o.x + width('berth'));
  // The contract booker that has a berth to itself, and the berths left for everything else.
  const bookerAt = (port, berth) => of(port, 'booker').find(b => !b.closing && b.berth === berth.id);
  const openBerths = port => of(port, 'berth').filter(b => !b.closing && !bookerAt(port, b) && cranesAt(port, b).some(c => !c.closing));
  const bookerFor = (port, c) => of(port, 'booker').find(b => !b.closing && b.id === c.booker);
  const factories = (port, good) => port.buildings.filter(b => spec(b).recipe && !b.closing && (!good || RECIPES[spec(b).recipe].out[good]));

  // Building

  const ZONES = {
    water: (port, x, y, h) => y + h === QUAY || 'goes on the water against the quay',
    quay: (port, x, y) => (y === QUAY && !!berthOf(port, { x })) || 'goes on the quay edge, below a berth',
    crane: (port, x, y) => of(port, 'crane').some(c => c.x === x && c.y === y - 1) || 'goes directly below a crane',
    land: (port, x, y, h) => (y > QUAY && y + h <= ROAD) || 'goes between the quay and the road',
    road: (port, x, y) => y === ROAD - 1 || 'goes beside the road',
  };

  function canPlace(g, port, type, x, y) {
    const { name, zone, cost, max } = BUILDINGS[type], w = width(type), h = height(type);
    if (!unlocked(g, BUILDINGS[type])) return `${name} needs ${BUILDINGS[type].trust} trust`;
    if (max && of(port, type).length >= max) return `You can have ${max} at most`;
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
    if (b.type === 'office' && slotsUsed(g, port) >= contractSlots(port)) return 'Finish a contract first';
    if (b.type === 'depot' && port.movers.length > moverRoom(port) - moversIn(b)) return 'Sell some movers first';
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

  function upgradeError(g, port, id, key) {
    const b = byId(port, id), option = b && UPGRADES[b.type]?.[key];
    if (!option) return 'It has no such upgrade';
    if (b.up) return `It already has ${UPGRADES[b.type][b.up].name.toLowerCase()}`;
    if (b.closing) return 'It is being removed';
    return g.money < option.cost ? `${option.name} costs $${option.cost}` : null;
  }
  function upgrade(g, port, id, key) {
    const err = upgradeError(g, port, id, key);
    if (err) return err;
    const b = byId(port, id), { cost } = UPGRADES[b.type][key];
    b.up = key;
    g.money -= cost;
    g.stats.built += cost;
    return null;
  }

  // Movers

  const moverRoom = port => of(port, 'depot').reduce((n, b) => n + (b.closing ? 0 : moversIn(b)), 0);
  function addMover(g, port) {
    const depots = of(port, 'depot'), home = depots.reduce((a, b) => port.movers.filter(m => m.home === b.id).length < port.movers.filter(m => m.home === a.id).length ? b : a);
    port.movers.push({ id: g.nextId++, home: home.id, ...middle(home), box: null, task: null, wait: 0 });
  }
  function buyMover(g, port) {
    if (port.movers.length >= moverRoom(port)) return 'Build another depot to house more movers';
    if (g.money < RULES.moverCost) return `A mover costs $${RULES.moverCost}`;
    g.money -= RULES.moverCost;
    g.stats.built += RULES.moverCost;
    addMover(g, port);
    return null;
  }
  function sellMover(g, port) {
    if (port.movers.length < 2) return 'You need at least one mover';
    const m = port.movers.find(o => !o.task);
    if (!m) return 'Every mover is busy. Try again in a moment';
    port.movers = port.movers.filter(o => o !== m);
    g.money += RULES.moverCost * RULES.refund;
    g.stats.refunds += RULES.moverCost * RULES.refund;
    return null;
  }
  function prefer(port, kind) { port.order = [kind, ...port.order.filter(o => o !== kind)]; }

  // Stock. Boxes are objects, so each keeps its own age. A taken box already has a mover coming for it.

  const free = b => b.closing ? 0 : slotsOf(b) - b.boxes.length - b.reservedIn;
  const freeSlots = port => of(port, 'storage').reduce((n, y) => n + free(y), 0);
  const capacity = port => of(port, 'storage').reduce((n, y) => n + (y.closing ? 0 : slotsOf(y)), 0);
  const loose = (b, good) => b.boxes.filter(o => o.good === good && !o.taken && !o.ship);
  const stores = port => of(port, 'storage').concat(of(port, 'stage'));
  const stock = (port, good) => stores(port).reduce((n, b) => n + loose(b, good).length, 0);
  const nearest = (from, list) => list.reduce((best, b) => !best || dist(from, middle(b)) < dist(from, middle(best)) ? b : best, null);
  const accepts = (y, good) => spec(y).holds ? spec(y).holds.includes(good) : !y.only || y.only === good;
  // Yards kept for a good, and stores made for it, fill up before the shared ones.
  function spaceFor(port, at, good) {
    const open = of(port, 'storage').filter(y => free(y) > 0);
    return nearest(at, open.filter(y => y.only === good)) || nearest(at, open.filter(y => spec(y).holds?.includes(good))) || nearest(at, open.filter(y => !y.only && !spec(y).holds));
  }
  const roomFor = (port, good) => of(port, 'storage').reduce((n, y) => n + (accepts(y, good) ? free(y) : 0), 0);
  function reserve(port, id, good) {
    const yard = byId(port, id);
    if (yard?.type !== 'yard') return 'Only yards can be reserved';
    yard.only = good || null;
    return null;
  }

  // Oldest first among the nearest store that has any, so perishables keep moving.
  function take(port, good, at) {
    const store = nearest(at, stores(port).filter(b => loose(b, good).length));
    if (!store) return null;
    const box = loose(store, good).reduce((a, b) => b.born < a.born ? b : a);
    box.taken = true;
    return { store, box };
  }

  // Cargo due or unloading. Your own ships can bring several goods, which they unload in turn.
  const incoming = (port, good) => port.ships.flatMap(o => [o, ...o.more || []].filter(l => l.kind === 'in' && l.good === good && (l.left ?? l.qty)).map(l => ({ left: l.left ?? l.qty, arrival: o.arrival, slot: o.slot, state: o.state })));
  const onTheWay = (port, good) => incoming(port, good).reduce((n, o) => n + o.left, 0);
  const madeBy = (port, good) => port.buildings.reduce((n, b) => n + (b.output?.[good] || 0) + (b.progress != null ? RECIPES[spec(b).recipe].out[good] || 0 : 0), 0);
  // On the quay or being carried to a yard. A taken quay box is counted with the mover that is coming for it.
  const held = (port, good) => port.movers.filter(m => m.task && isStorage(m.task.to) && m.task.good === good).length + of(port, 'crane').reduce((n, b) => n + loose(b, good).length, 0);

  // Boxes contracts still need, which the trucks must leave alone.
  const saved = (g, port, good) => plans(g, port).reduce((n, p) => n + (p.claims[good] || 0), 0);

  // Everything in the port, wherever it is, and how much of it contracts have a claim on.
  function tally(g, port) {
    const claims = plans(g, port).map(p => p.claims), all = {};
    for (const good of Object.keys(GOODS)) {
      const loading = port.ships.reduce((n, o) => n + (o.kind === 'out' && o.good === good ? o.staged : 0), 0);
      const inside = factories(port).reduce((n, b) => n + (b.input[good] || 0) + (b.coming[good] || 0) + (b.output[good] || 0), 0);
      const open = stock(port, good) + held(port, good), need = claims.reduce((n, c) => n + (c[good] || 0), 0);
      const made = factories(port).reduce((n, b) => n + (b.output[good] || 0), 0);
      all[good] = { have: open + loading + inside, reserved: loading + Math.min(open + made, need), need: Math.max(0, need - open - made), spare: open + made - need };
    }
    return all;
  }

  // How much of each good nothing has a claim on, worked out once per step.
  const spares = new WeakMap();
  function spareOf(g, port, good) {
    let found = spares.get(port);
    if (found?.time !== g.time) spares.set(port, found = { time: g.time, all: tally(g, port) });
    return found.all[good].spare;
  }
  const most = (port, good) => trade(port, good).most ?? Infinity;
  const enough = (g, port, b) => Object.keys(RECIPES[spec(b).recipe].out).every(k => most(port, k) < Infinity && spareOf(g, port, k) >= most(port, k));

  const trade = (port, good) => port.market[good] ??= { level: 1, trend: 1, past: [1], sell: GOODS[good].price != null && want(port, good) >= 1, keep: 0 };
  const price = (port, good) => marketPrice(port, good) * trade(port, good).level;
  const buyPrice = (port, good) => GOODS[good].buy * RULES.markup * trade(port, good).trend;

  // Once a day every price takes a step, and is pulled gently back towards normal.
  function movePrices(g, port) {
    for (const good of Object.keys(GOODS)) {
      const t = trade(port, good);
      t.trend = Math.min(RULES.trendMax, Math.max(RULES.trendMin, t.trend + (1 - t.trend) * RULES.calm + (rand(g) - 0.5) * RULES.swing));
      t.past = [...t.past, t.trend].slice(-RULES.history);
    }
  }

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
    const cranes = cranesAt(port, berth).filter(c => !c.closing), yards = of(port, 'storage').filter(y => !y.closing);
    if (!cranes.length || !yards.length) return Infinity;
    const reach = cranes.reduce((total, c) => {
      const near = yards.map(y => dist(c, y)).sort((a, b) => a - b).slice(0, Math.max(1, Math.ceil(qty * yards.length / capacity(port))));
      return total + near.reduce((a, b) => a + b, 0) / near.length;
    }, 0) / cranes.length;
    const carry = (2 * reach / RULES.speed + RULES.handle * 2 + 0.1) / (port.movers.length * 0.95);
    const lifting = cranes.reduce((n, c) => n + fx(c, 'lift'), 0) * fx(berth, 'lift');
    return 0.5 + qty * Math.max(RULES.lift * 1.05 / lifting, carry * 0.85);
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

  const orderCost = (port, good, qty) => Math.round(buyPrice(port, good) * qty) + RULES.shipFee;

  function checkOrder(g, port, { good, qty, arrival, berth, every }) {
    const b = byId(port, berth);
    if (!GOODS[good]?.buy || !unlocked(g, GOODS[good])) return 'You cannot order that yet';
    if (!b || b.type !== 'berth' || b.closing) return 'Pick a berth';
    if (!cranesAt(port, b).some(c => !c.closing)) return 'That berth has no crane';
    if (bookerAt(port, b)) return 'A contract booker runs that berth';
    if (!(qty >= RULES.minShip && qty <= RULES.maxShip)) return `Ships carry ${RULES.minShip} to ${RULES.maxShip} boxes`;
    if (arrival < g.time + GOODS[good].lead) return 'It cannot get here that soon';
    if (g.money < orderCost(port, good, qty)) return `Costs $${orderCost(port, good, qty)}`;
    if (every && slotFor(port, b, qty) > every) return 'Each ship would still be here when the next arrives';
    return null;
  }

  function order(g, port, o) {
    const err = checkOrder(g, port, o);
    if (err) return err;
    if (o.every) port.standing.push({ id: g.nextId++, good: o.good, qty: o.qty, berth: o.berth, every: o.every, next: o.arrival });
    else sail(g, port, o);
    port.recent = [{ good: o.good, qty: o.qty }, ...port.recent.filter(r => r.good !== o.good || r.qty !== o.qty)].slice(0, 3);
    stepStanding(g, port);
    return null;
  }

  function sail(g, port, { good, qty, berth, arrival, standing }) {
    const cost = orderCost(port, good, qty);
    g.money -= cost;
    g.stats.goods += cost - RULES.shipFee;
    g.stats.shipping += RULES.shipFee;
    addShip(g, port, { kind: 'in', good, qty, berth, arrival, standing });
  }

  function addShip(g, port, ship) {
    port.ships.push({ id: g.nextId++, left: ship.qty, staged: 0, state: 'sailing', berthed: null, overstay: 0, slot: slotFor(port, byId(port, ship.berth), ship.qty), ...ship });
  }

  function stepStanding(g, port) {
    for (const o of port.standing) while (o.next - GOODS[o.good].lead <= g.time + 1e-9) {
      if (g.money >= orderCost(port, o.good, o.qty)) sail(g, port, { ...o, arrival: o.next, standing: o.id });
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

  const standingOf = (g, name) => g.customers[name] ||= { standing: 0, done: 0, away: 0 };
  const levelOf = (g, name) => LEVELS.findLast(l => standingOf(g, name).standing >= l.at);
  function pickCustomer(g, port, good) {
    const names = customersOf(port, good).filter(n => standingOf(g, n).away <= g.time), weight = n => 2 + standingOf(g, n).standing;
    let roll = rand(g) * names.reduce((n, k) => n + weight(k), 0);
    return names.find(n => (roll -= weight(n)) < 0) || names.at(-1);
  }
  const wanted = (g, port) => Object.keys(GOODS).filter(k => GOODS[k].contract && unlocked(g, GOODS[k]) && customersOf(port, k).some(n => standingOf(g, n).away <= g.time));

  function topUpOffers(g, port) {
    g.offers = g.offers.filter(o => o.expires > g.time);
    const goods = wanted(g, port), size = townLevel(port) - 1;
    const offices = of(port, 'office').filter(b => !b.closing), bonus = name => offices.reduce((n, b) => n + fx(b, name, 0), 0);
    for (let i = g.offers.filter(o => !o.rush && (o.port ?? port.id) === port.id).length; i < RULES.offers + Math.floor(size / 2) + bonus('offers') && goods.length; i++) {
      const good = goods[Math.floor(rand(g) * goods.length)], { contract, price } = GOODS[good], customer = pickCustomer(g, port, good), level = levelOf(g, customer);
      const deal = !!level.deals && rand(g) < 0.5, bigger = 1 + LEVELS.indexOf(level) * 0.12 + size * RULES.townSize;
      const qty = Math.min(RULES.maxShip, Math.max(4, Math.round(contract * bigger * (0.6 + rand(g) * (0.6 + Math.min(g.trust, 20) * 0.06)) / 2) * 2));
      const slack = 60 + rand(g) * 72 + qty * 1.2;
      g.offers.push({
        id: g.nextId++, port: port.id, good, qty, customer,
        days: Math.ceil((leadFor(good) + slack) / 24) + bonus('days'),
        pay: Math.round(qty * price * want(port, good) * RULES.contractPremium * level.pay * (1.15 - slack / 1200) / 10) * 10,
        expires: g.time + RULES.offerLife * (0.5 + rand(g)),
        ...deal && { rounds: RULES.dealRounds, every: Math.max(RULES.dealEvery, Math.ceil((leadFor(good) + 36) / 24) * 24) },
      });
    }
  }

  // Every few days, by turns: a customer in a hurry, or a passing ship with cheap cargo.
  function chanceEvent(g) {
    if (g.time < g.nextEvent) return;
    const port = g.ports[g.ports.length > 1 ? Math.floor(rand(g) * g.ports.length) : 0], first = g.events.length;
    g.nextEvent = g.time + RULES.eventGap * (0.6 + rand(g) * 0.8);
    if (g.rushNext) {
      const goods = wanted(g, port).filter(k => factories(port, k).length);
      if (!goods.length) return;
      const good = goods[Math.floor(rand(g) * goods.length)], { contract, price } = GOODS[good];
      const qty = Math.max(4, Math.round(contract * (0.4 + rand(g) * 0.5) / 2) * 2);
      g.offers.push({ id: g.nextId++, port: port.id, good, qty, customer: pickCustomer(g, port, good), rush: true, hours: 60 + Math.floor(rand(g) * 4) * 6, pay: Math.round(qty * price * want(port, good) * RULES.rushPremium / 10) * 10, expires: g.time + RULES.rushLife });
      g.events.push({ type: 'rush', good, qty });
    } else {
      const goods = Object.keys(GOODS).filter(k => GOODS[k].buy && unlocked(g, GOODS[k]));
      const good = goods[Math.floor(rand(g) * goods.length)], qty = 12 + Math.floor(rand(g) * 7) * 4;
      port.passing = { good, qty, cost: Math.round(buyPrice(port, good) * RULES.bargain * qty / 5) * 5, expires: g.time + RULES.rushLife };
      g.events.push({ type: 'passing', good, qty });
    }
    g.rushNext = !g.rushNext;
    mark(g, port, first);
  }

  // The berth that could take the passing ship soonest.
  function passingSlot(g, port) {
    return openBerths(port).map(b => ({ berth: b.id, arrival: nextFree(port, b, g.time + 3, slotFor(port, b, port.passing.qty)) })).sort((a, b) => a.arrival - b.arrival)[0];
  }
  function takePassing(g, port) {
    const p = port.passing;
    if (!p) return 'That ship has gone';
    if (g.money < p.cost) return `It costs $${p.cost}`;
    const slot = passingSlot(g, port);
    if (!slot || slot.arrival > g.time + 24) return 'It will not wait, and no berth is free within a day';
    g.money -= p.cost;
    g.stats.goods += p.cost;
    addShip(g, port, { kind: 'in', good: p.good, qty: p.qty, ...slot });
    port.passing = null;
    return null;
  }

  const contractSlots = port => 1 + of(port, 'office').filter(b => !b.closing).length;

  // Rush jobs come on top, or there would never be room for one. So do those taken by a contract booker.
  const slotsUsed = (g, port = g.ports[0]) => g.contracts.filter(c => c.port === port.id && !c.rush && !g.ports.some(p => bookerFor(p, c))).length;

  const dueOf = (g, { hours, days }) => hours ? Math.ceil(g.time + hours) : (Math.floor(g.time / 24) + days) * 24;
  function acceptContract(g, port, id, booker) {
    const offer = g.offers.find(o => o.id === id);
    if (!offer || (offer.port ?? port.id) !== port.id) return 'That offer has gone';
    if (!booker && !offer.rush && slotsUsed(g, port) >= contractSlots(port)) return 'Finish a contract first, or build an office to hold more';
    g.offers = g.offers.filter(o => o !== offer);
    const { days, hours, expires, ...rest } = offer;
    g.contracts.push({ ...rest, ...rest.rounds && { round: 1 }, port: port.id, due: dueOf(g, offer), ...booker && { booker } });
    return null;
  }

  function checkCollection(g, port, { contract, berth, arrival }) {
    const c = g.contracts.find(o => o.id === contract), b = byId(port, berth);
    if (!c || c.port !== port.id) return 'No such contract';
    if (port.ships.some(o => o.contract === c.id)) return 'Its ship is already booked';
    if (!b || b.type !== 'berth' || b.closing) return 'Pick a berth';
    if (!cranesAt(port, b).some(o => !o.closing)) return 'That berth has no crane';
    if (bookerAt(port, b) && bookerAt(port, b) !== bookerFor(port, c)) return 'A contract booker runs that berth';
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
    if (ship.own) { if (ship.state !== 'working') return 'Change its route on the region map'; ship.leaving = true; return null; }
    if (ship.kind === 'in' && ship.state === 'sailing') return 'It is still at sea';
    if (ship.kind === 'out' && ship.state === 'working' && ship.left + ship.staged < ship.qty) { ship.leaving = true; return null; }
    port.ships = port.ships.filter(o => o !== ship);
    untag(port, ship);
    return null;
  }
  const untag = (port, ship) => { for (const b of of(port, 'stage').concat(of(port, 'crane'))) for (const box of b.boxes) if (box.ship === ship.id) delete box.ship; };

  function settle(g, c, sent) {
    const late = Math.max(0, g.time - c.due), share = sent / c.qty, done = share > 0, short = done && share < RULES.closeEnough;
    const pay = done ? Math.round(c.pay * share * Math.max(0.3, 1 - Math.ceil(late / 24) * RULES.latePerDay)) : 0;
    g.contracts = g.contracts.filter(o => o !== c);
    if (done) {
      earn(g, pay, 'contracts');
      g.stats.delivered++;
      g.stats.onTime += !late && share === 1;
      const at = g.ports.find(p => p.id === c.port);
      if (at) grow(g, at, c.good, pay);
    } else {
      g.money -= c.pay * RULES.failPenalty;
      g.stats.penalties += c.pay * RULES.failPenalty;
    }
    const k = standingOf(g, c.customer);
    k.standing += !done ? -3 : short || late ? -1 : 1;
    k.done += done;
    if (k.standing < 0) {
      Object.assign(k, { standing: 0, away: g.time + RULES.sulk });
      g.offers = g.offers.filter(o => o.customer !== c.customer);
      g.events.push({ type: 'lost', customer: c.customer });
    } else if (done && !short && c.round < c.rounds) {
      g.contracts.push({ ...c, id: g.nextId++, round: c.round + 1, due: Math.max(c.due, Math.ceil(g.time / 24) * 24) + c.every });
    } else if (done && !short && c.rounds) {
      const bonus = Math.round(c.pay * c.rounds * RULES.dealBonus / 10) * 10;
      earn(g, bonus, 'contracts');
      g.events.push({ type: 'bonus', customer: c.customer, pay: bonus });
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
  function costToMake(port, good, qty) {
    const recipe = makes(good);
    if (!recipe) return orderCost(port, good, qty);
    return Object.entries(recipe.in).reduce((n, [k, per]) => n + costToMake(port, k, Math.ceil(qty / recipe.out[good]) * per), 0);
  }

  // Works every contract back from its deadline to the orders it needs. The most urgent gets first call on what is here.
  function plans(g, port, extra = []) {
    const spare = { have: {}, making: {}, coming: {}, inside: {}, repeats: {}, promised: 0 };
    for (const good of Object.keys(GOODS)) {
      spare.have[good] = stock(port, good) + held(port, good);
      spare.making[good] = madeBy(port, good);
      spare.coming[good] = onTheWay(port, good);
      spare.inside[good] = factories(port).reduce((n, b) => n + (b.input[good] || 0) + (b.coming[good] || 0), 0);
    }
    return [...g.contracts.filter(c => c.port === port.id), ...extra].sort((a, b) => a.due - b.due || a.id - b.id).map(c => planOne(port, c, spare));
  }
  const plan = (g, port, c) => plans(g, port).find(p => p.id === c.id);
  function claim(pile, good, want) {
    const n = Math.min(pile[good], want);
    pile[good] -= n;
    return n;
  }

  // What the factories for a good manage between them.
  function makers(port, good) {
    const all = factories(port, good), speed = all.reduce((n, b) => n + fx(b, 'speed'), 0);
    return { plants: all.length, speed: speed || 1, gain: speed ? all.reduce((n, b) => n + fx(b, 'speed') * fx(b, 'yield'), 0) / speed : 1 };
  }

  function planOne(port, c, spare) {
    const berth = of(port, 'berth').find(b => cranesAt(port, b).length), ship = port.ships.find(o => o.contract === c.id);
    const load = workHours(port, berth, c.qty), shipBy = Math.floor(c.due - load - 4), toFind = ship ? ship.left : c.qty;
    const steps = [], claims = { [c.good]: toFind };
    const have = claim(spare.have, c.good, toFind), making = claim(spare.making, c.good, toFind - have), coming = makes(c.good) ? claim(spare.coming, c.good, toFind - have - making) : 0;
    source(c.good, toFind - have - making - coming, shipBy);

    function source(good, need, by) {
      const recipe = makes(good);
      if (!recipe) {
        const here = claim(spare.have, good, need), coming = claim(spare.coming, good, need - here), missing = need - here - coming;
        const arriveBy = Math.floor(by - Math.min(RULES.spareHours, (GOODS[good].fresh || 99) / 3) - workHours(port, berth, Math.max(missing, 1)));
        const due = port.standing.reduce((n, o) => n + (o.good === good && o.next <= arriveBy ? (Math.floor((arriveBy - o.next) / o.every) + 1) * o.qty : 0), 0);
        const repeat = Math.min(missing, Math.max(0, due - (spare.repeats[good] || 0))), short = missing - repeat;
        bump(spare.repeats, good, repeat);
        steps.push({ kind: 'buy', good, need, have: here, coming, repeat, short, arriveBy, orderBy: arriveBy - GOODS[good].lead });
        return;
      }
      const { plants, speed, gain } = makers(port, good), batches = Math.max(0, Math.ceil(need / (recipe.out[good] * gain) - 1e-9));
      const hours = batches ? batches * recipe.hours / speed + 3 : 0;
      const builder = Object.keys(BUILDINGS).find(k => RECIPES[BUILDINGS[k].recipe]?.out[good]);
      for (const [k, per] of Object.entries(recipe.in)) {
        const want = batches * per - claim(spare.inside, k, batches * per);
        claims[k] = (claims[k] || 0) + want;
        if (!makes(k)) { source(k, want, by - hours); continue; }
        const got = claim(spare.have, k, want);
        const made = claim(spare.making, k, want - got);
        source(k, want - got - made - claim(spare.coming, k, want - got - made), by - hours);
      }
      steps.push({ kind: 'make', good, need, hours, plants, builder });
    }

    const open = of(port, 'storage').filter(y => !y.closing && accepts(y, c.good)), room = open.reduce((n, y) => n + slotsOf(y), 0);
    const needed = steps.map(s => s.good), other = open.reduce((n, y) => n + y.boxes.filter(o => o.good !== c.good && !needed.includes(o.good)).length, 0);
    const ready = c.qty - toFind + have;
    const result = {
      id: c.id, contract: c, toFind, ship, load, shipBy, steps, claims, held: have, ready, coming, finished: ready + making,
      make: steps.reduce((n, s) => n + (s.hours || 0), 0),
      inputs: steps.filter(s => s.kind === 'buy'),
      yards: ship?.state === 'working' ? 0 : Math.max(0, Math.ceil((c.qty + RULES.spareSlots + other + spare.promised - room) / BUILDINGS.yard.slots)),
      tight: c.qty + other + spare.promised <= room,
    };
    spare.promised += toFind;
    return result;
  }

  // Plays the next two weeks of goods forward: what arrives, what factories make, and which contract gets it.
  // Movers are not simulated, so factories are assumed to lose some time to them.
  function forecast(g, port, extra = []) {
    const dt = 2, until = g.time + 24 * 16, pool = {}, inflow = [];
    const total = (o, k) => (o[k] || []).reduce((n, l) => n + l.n, 0);
    const add = (o, k, n, born) => { if (n > 1e-9) (GOODS[k].fresh || !o[k]?.length ? (o[k] ||= []).push({ n, born }) : o[k][0].n += n); };
    function pull(o, k, n) {
      const out = [];
      while (n > 1e-9 && o[k]?.length) {
        const [l] = o[k], got = Math.min(n, l.n);
        out.push({ n: got, born: l.born });
        n -= got;
        if ((l.n -= got) < 1e-9) o[k].shift();
      }
      return out;
    }
    const boxes = stores(port).concat(of(port, 'crane')).flatMap(b => b.boxes.filter(o => !o.ship)).concat(port.movers.filter(m => m.box && !m.task.owner && m.task.to.type !== 'bay').map(m => m.box));
    for (const b of [...boxes].sort((p, q) => p.born - q.born)) add(pool, b.good, 1, b.born);
    const plants = factories(port).filter(b => !b.paused);
    for (const b of factories(port)) {
      const { out } = RECIPES[spec(b).recipe];
      for (const k in b.input) add(pool, k, b.input[k], g.time);
      for (const k in b.output) add(pool, k, b.output[k] + (b.progress != null ? out[k] : 0), g.time);
      if (b.progress != null) for (const k in out) if (!(k in b.output)) add(pool, k, out[k], g.time);
    }
    for (const berth of of(port, 'berth')) {
      let clear = g.time;
      for (const { start, ship, order } of timetable(port, berth, until)) {
        for (const { good, qty, kind = 'in', left = qty } of ship ? [ship, ...ship.more || []] : [order]) {
          const from = Math.max(start, clear), hours = Math.max(0.5, workHours(port, berth, qty) * left / qty);
          if (!Number.isFinite(hours)) break;
          if (kind === 'in') inflow.push({ good, n: left, from, to: from + hours });
          clear = from + hours;
        }
      }
    }
    const list = [...g.contracts.filter(c => c.port === port.id), ...extra].sort((a, b) => a.due - b.due || a.id - b.id).map(c => {
      const ship = port.ships.find(o => o.contract === c.id);
      return { id: c.id, good: c.good, qty: c.qty, need: ship ? ship.left : c.qty, hold: {}, readyAt: null, spoilsAt: null, log: [] };
    });
    const speeds = Object.fromEntries(Object.entries(RECIPES).map(([k, r]) => [k, { r, good: Object.keys(r.out)[0], cap: plants.filter(b => spec(b).recipe === k).reduce((n, b) => n + fx(b, 'speed'), 0) * dt / r.hours * RULES.factoryPace }]));
    const gain = Object.fromEntries(Object.keys(GOODS).map(k => [k, makers(port, k).gain]));
    function gather(c, k, want) {
      const missing = want - total(c.hold, k);
      if (missing <= 1e-9) return;
      for (const l of pull(pool, k, missing)) add(c.hold, k, l.n, l.born);
      const recipe = makes(k), still = want - total(c.hold, k);
      if (recipe && still > 1e-9) for (const [i, per] of Object.entries(recipe.in)) gather(c, i, still / (recipe.out[k] * gain[k]) * per);
    }
    for (let t = g.time; t < until; t += dt) {
      for (const i of inflow) add(pool, i.good, i.n * Math.max(0, Math.min(t, i.to) - Math.max(t - dt, i.from)) / (i.to - i.from), t);
      for (const o of [pool, ...list.map(c => c.hold)]) for (const k in o) if (GOODS[k].fresh) o[k] = o[k].filter(l => t - l.born <= GOODS[k].fresh);
      for (const c of list) gather(c, c.good, c.need);
      for (const { r, good, cap } of Object.values(speeds)) {
        let room = cap;
        for (const o of [...list.map(c => c.hold), pool]) {
          const n = Math.min(room, ...Object.entries(r.in).map(([k, per]) => total(o, k) / per));
          if (n <= 1e-9) continue;
          for (const [k, per] of Object.entries(r.in)) pull(o, k, n * per);
          add(o, good, n * r.out[good] * gain[good], t + dt);
          room -= n;
        }
      }
      for (const c of list) {
        const have = Math.min(c.need, total(c.hold, c.good));
        c.log.push(c.qty - c.need + have);
        if (have >= c.need - 0.1) c.readyAt ??= t; else if (c.readyAt != null) c.spoilsAt ??= t;
      }
    }
    return new Map(list.map(c => [c.id, { readyAt: c.readyAt, spoilsAt: c.spoilsAt, at: t => Math.floor(c.log[Math.max(0, Math.min(c.log.length - 1, Math.floor((t - g.time) / dt)))] + 0.1) }]));
  }

  // The buying office tops up anything you chose to keep, once what is here and coming no longer covers it and the contracts.
  function stepBuyer(g, port) {
    if (!of(port, 'buyer').some(b => !b.closing)) return;
    for (const good of Object.keys(GOODS)) {
      const { keep } = trade(port, good);
      if (!GOODS[good].buy || !keep || !unlocked(g, GOODS[good])) continue;
      const repeats = port.standing.reduce((n, o) => n + (o.good === good && o.next <= g.time + GOODS[good].lead * 2 ? o.qty : 0), 0);
      const level = tally(g, port)[good].spare + onTheWay(port, good) + repeats;
      if (level >= keep) continue;
      const qty = Math.min(RULES.maxShip, Math.max(8, Math.ceil(Math.max(keep - level, keep / 2))));
      const open = openBerths(port), choice = open.filter(b => b.id === port.buyerBerth);
      const slot = (choice.length ? choice : open).map(b => ({ berth: b.id, arrival: nextFree(port, b, g.time + GOODS[good].lead, slotFor(port, b, qty)) })).sort((a, b) => a.arrival - b.arrival)[0];
      if (!slot) continue;
      if (g.money >= orderCost(port, good, qty)) { sail(g, port, { good, qty, ...slot }); continue; }
      if (g.time < (port.buyerTold || 0)) continue;
      port.buyerTold = g.time + 24;
      g.events.push({ type: 'broke', good, qty });
    }
  }

  function setBooker(g, port, id, { good, berth }) {
    const b = byId(port, id);
    if (good !== undefined) {
      if (good && (!GOODS[good]?.contract || !unlocked(g, GOODS[good]))) return 'You cannot get contracts for that yet';
      b.good = good || null;
    }
    if (berth === undefined) return null;
    const at = berth && byId(port, berth);
    if (at) {
      if (at.type !== 'berth' || at.closing) return 'Pick a berth';
      if (!cranesAt(port, at).some(c => !c.closing)) return 'That berth has no crane';
      if (bookerAt(port, at) && bookerAt(port, at) !== b) return 'Another contract booker runs that berth';
      if (!openBerths(port).some(o => o !== at)) return 'Keep a berth for your own ships. Build another first';
      if (port.standing.some(o => o.berth === at.id)) return 'Stop the repeat orders at that berth first';
    }
    b.berth = at ? at.id : null;
    return null;
  }

  // Each booker works on one contract at a time. It leaves rush jobs and long deals, as those are worth choosing.
  // They take turns to look, every 3 hours, as forecasts are slow on a phone.
  function stepBookers(g, port) {
    for (const [i, b] of of(port, 'booker').entries()) {
      if (Math.floor(g.time) % 3 !== i % 3) continue;
      const berth = !b.closing && b.berth && byId(port, b.berth);
      if (!berth || berth.closing || !b.good || !cranesAt(port, berth).some(c => !c.closing)) continue;
      const mine = g.contracts.find(c => c.booker === b.id), soonest = g.time + RULES.collectLead;
      const lastArrival = (due, qty) => Math.floor(due - workHours(port, berth, qty) - 4);
      const visit = (readyAt, qty) => nextFree(port, berth, Math.max(soonest, readyAt + 4), slotFor(port, berth, qty));
      if (mine) {
        if (port.ships.some(o => o.contract === mine.id)) continue;
        const { readyAt } = forecast(g, port).get(mine.id);
        if (readyAt != null || soonest >= lastArrival(mine.due, mine.qty)) bookCollection(g, port, { contract: mine.id, berth: berth.id, arrival: visit(readyAt ?? g.time, mine.qty) });
        continue;
      }
      const offers = g.offers.filter(o => (o.port ?? port.id) === port.id && o.good === b.good && !o.rush && !o.rounds).sort((p, q) => q.pay - p.pay);
      if (!offers.length) continue;
      const before = forecast(g, port);
      for (const o of offers) {
        const deal = { ...o, port: port.id, due: dueOf(g, o) }, after = forecast(g, port, [deal]), { readyAt, spoilsAt } = after.get(o.id);
        if (readyAt == null) continue;
        const arrival = visit(readyAt, o.qty), all = plans(g, port, [deal]), { yards, tight } = all.find(p => p.id === o.id);
        if (arrival > lastArrival(deal.due, o.qty) || spoilsAt != null && spoilsAt < arrival + workHours(port, berth, o.qty) || yards && !tight) continue;
        if (all.some(p => p.id !== o.id && before.get(p.id).readyAt != null && before.get(p.id).readyAt <= p.shipBy && !(after.get(p.id).readyAt != null && after.get(p.id).readyAt <= p.shipBy))) continue;
        acceptContract(g, port, o.id, b.id);
        bookCollection(g, port, { contract: g.contracts.at(-1).id, berth: berth.id, arrival });
        g.events.push({ type: 'booked', good: o.good, qty: o.qty, pay: o.pay });
        break;
      }
    }
  }

  // Jobs for the movers. Each finder returns { from, to, good }, having claimed the box and the space for it.

  const end = b => ({ id: b.id, type: b.type });
  const byDistance = (m, list) => [...list].sort((a, b) => dist(m, middle(a)) - dist(m, middle(b)));
  const working = (port, kind) => port.ships.filter(o => o.kind === kind && o.state === 'working' && !o.leaving);

  function clearQuay(g, port, m) {
    for (const crane of byDistance(m, of(port, 'crane'))) for (const box of crane.boxes) {
      if (box.taken || box.ship) continue;
      const yard = spaceFor(port, middle(crane), box.good);
      if (!yard || (!yard.only && !spec(yard).holds && roomFor(port, null) <= (factories(port).length ? RULES.freeForFactories : 0))) continue;
      box.taken = true;
      yard.reservedIn++;
      return { from: end(crane), to: end(yard), good: box.good };
    }
    return null;
  }

  function bring(port, ship, m, place) {
    const got = take(port, ship.good, m);
    if (!got) return null;
    ship.left--;
    ship.staged++;
    if (ship.own) ship.allow--;
    place.reservedIn++;
    return { from: end(got.store), to: end(place), good: ship.good, owner: ship.id };
  }
  const forShip = c => c.boxes.filter(o => o.ship).length + c.reservedIn;

  function shipJob(g, port, m) {
    for (const ship of working(port, 'out').sort((a, b) => a.arrival - b.arrival)) {
      const crane = ship.left && (!ship.own || ship.allow > 0) && cranesAt(port, byId(port, ship.berth)).filter(c => !c.closing && forShip(c) < slotsOf(c)).sort((a, b) => forShip(a) - forShip(b))[0];
      const job = crane && bring(port, ship, m, crane);
      if (job) return job;
    }
    return clearQuay(g, port, m);
  }

  // Fills loading blocks ahead of ships that are nearly here.
  function stageJob(g, port, m) {
    for (const ship of port.ships.filter(o => o.kind === 'out' && !o.own && o.left && !o.leaving && o.arrival < g.time + RULES.stageAhead).sort((a, b) => a.arrival - b.arrival)) {
      const stage = nearest(m, stagesAt(port, byId(port, ship.berth)).filter(o => free(o) > 0));
      const job = stage && of(port, 'storage').some(y => loose(y, ship.good).length) && bring(port, ship, m, stage);
      if (job) return job;
    }
    return null;
  }

  // Lumber waiting to meet steel is worth more as furniture, so trucks leave it.
  function forRecipes(port, good) {
    return factories(port).reduce((n, b) => {
      const { in: needs } = RECIPES[spec(b).recipe];
      if (b.paused || !needs[good]) return n;
      const sets = Math.min(...Object.entries(needs).filter(([k]) => k !== good).map(([k, per]) => (stock(port, k) + (b.input[k] || 0) + (b.coming[k] || 0)) / per));
      return n + (Number.isFinite(sets) ? Math.floor(sets) * needs[good] : 0);
    }, 0);
  }

  function truckJob(g, port, m) {
    const bay = byDistance(m, of(port, 'bay')).find(b => !b.closing && port.movers.filter(o => o.task?.to.id === b.id).length < RULES.bayQueue * fx(b, 'queue'));
    const offered = bay && Object.keys(GOODS).filter(k => (trade(port, k).sell || most(port, k) < Infinity && spareOf(g, port, k) > most(port, k) || of(port, 'storage').some(y => y.closing && loose(y, k).length)) && stock(port, k));
    if (!offered?.length) return null;
    const claimed = plans(g, port).map(p => p.claims);
    const best = offered.filter(k => stock(port, k) > claimed.reduce((n, c) => n + (c[k] || 0), 0) + (of(port, 'storage').some(y => y.closing && loose(y, k).length) ? 0 : toExport(g, port, k)) + (trade(port, k).sell ? Math.min(most(port, k), trade(port, k).keep + (GOODS[k].price ? forRecipes(port, k) : 0)) : Math.min(most(port, k), 1e6)))
      .sort((a, b) => price(port, b) - price(port, a))[0];
    return best ? { from: end(take(port, best, m).store), to: end(bay), good: best } : null;
  }

  function factoryJob(g, port, m) {
    for (const b of byDistance(m, port.buildings.filter(o => spec(o).recipe))) {
      const recipe = RECIPES[spec(b).recipe];
      const out = Object.keys(recipe.out).find(k => b.output[k] > 0), yard = out && spaceFor(port, middle(b), out);
      if (yard) {
        b.output[out]--;
        yard.reservedIn++;
        return { from: end(b), to: end(yard), good: out, born: g.time };
      }
      if (b.paused || b.closing || enough(g, port, b)) continue;
      const promised = k => GOODS[k].contract ? plans(g, port).reduce((n, p) => n + (p.contract.good === k ? p.held : 0), 0) : 0;
      const wanted = Object.entries(recipe.in).map(([k, per]) => [k, ((b.input[k] || 0) + (b.coming[k] || 0)) / per])
        .filter(([k, sets]) => sets < 3 && stock(port, k) > promised(k)).sort((p, q) => p[1] - q[1])[0];
      if (!wanted) continue;
      const { store } = take(port, wanted[0], m);
      bump(b.coming, wanted[0]);
      return { from: end(store), to: end(b), good: wanted[0] };
    }
    return null;
  }

  const FINDERS = { ships: shipJob, factories: factoryJob, trucks: truckJob, stages: stageJob };

  function move(m, target, dt, pace) {
    let left = RULES.speed * pace * dt;
    for (const a of ['y', 'x']) {
      const d = target[a] - m[a], step = Math.min(Math.abs(d), left);
      m[a] = step === Math.abs(d) ? target[a] : m[a] + Math.sign(d) * step;
      left -= step;
    }
    return m.x === target.x && m.y === target.y;
  }

  // Once one mover finds nothing of a kind to do, the others skip looking until the next step.
  function stepMover(g, port, m, dt, idle) {
    const home = byId(port, m.home) || of(port, 'depot')[0], pace = fx(home, 'pace');
    if (!m.task) {
      for (const kind of [...port.order, 'stages']) if (!idle.has(kind) && !(m.task = FINDERS[kind](g, port, m))) idle.add(kind); else if (m.task) break;
      m.wait = 0;
      if (!m.task) return void move(m, middle(home), dt, pace);
    }
    const place = byId(port, (m.box ? m.task.to : m.task.from).id);
    if (!move(m, middle(place), dt, pace)) return;
    m.wait += dt;
    if (m.wait < (place.type === 'bay' ? RULES.bayTime : RULES.handle) * fx(place, 'handle')) return;
    m.wait = 0;
    if (m.box) putDown(g, port, place, m);
    else if (place.boxes) {
      const [box] = place.boxes.splice(place.boxes.findIndex(o => o.taken && o.good === m.task.good), 1);
      m.box = { good: box.good, born: box.born };
    } else m.box = { good: m.task.good, born: m.task.born };
  }

  function putDown(g, port, place, m) {
    const { box, task } = m;
    m.box = m.task = null;
    if (place.boxes) {
      place.boxes.push(port.ships.some(o => o.id === task.owner) ? { ...box, ship: task.owner } : box);
      place.reservedIn--;
    } else if (place.type === 'bay') {
      const paid = price(port, box.good) * fx(place, 'price');
      earn(g, paid, 'sales');
      grow(g, port, box.good, paid);
      trade(port, box.good).level *= 1 - RULES.saleDrop / (1 + RULES.townDepth * (townLevel(port) - 1));
    } else {
      place.coming[box.good]--;
      bump(place.input, box.good);
    }
  }

  // A crane lifts one box at a time, from its own stretch of quay or the loading block below it.
  function stepCrane(g, port, crane, dt) {
    const berth = berthOf(port, crane), ship = working(port, 'in').concat(working(port, 'out')).find(o => o.berth === berth?.id);
    const stage = of(port, 'stage').find(o => o.x === crane.x), ready = b => b?.boxes.findIndex(o => o.ship === ship.id) ?? -1;
    const from = ship?.kind === 'out' && [stage, crane].find(b => ready(b) >= 0);
    const others = ship && cranesAt(port, berth).filter(c => c !== crane && c.work > 0).length;
    const can = ship && !crane.closing && (ship.kind === 'in' ? ship.left > others && crane.boxes.filter(o => !o.ship).length < slotsOf(crane) : from);
    if (!can) { crane.work = 0; return; }
    crane.work += dt / RULES.lift * fx(crane, 'lift') * fx(berth, 'lift');
    if (crane.work < 1) return;
    crane.work = 1e-6;
    if (ship.kind === 'in') {
      ship.left--;
      crane.boxes.push({ good: ship.good, born: ship.arrival });
    } else {
      from.boxes.splice(ready(from), 1);
      ship.staged--;
    }
  }

  function stepFactory(g, port, b, dt) {
    const recipe = RECIPES[spec(b).recipe], waiting = sum(b.output);
    if (b.progress == null) {
      if (b.paused || waiting >= 6 || enough(g, port, b) || Object.entries(recipe.in).some(([k, n]) => (b.input[k] || 0) < n)) return;
      for (const [k, n] of Object.entries(recipe.in)) b.input[k] -= n;
      b.progress = 0;
    }
    b.progress += dt / recipe.hours * fx(b, 'speed');
    if (b.progress < 1) return;
    b.progress = null;
    for (const [k, n] of Object.entries(recipe.out)) {
      const made = n * fx(b, 'yield') + (b.extra || 0);
      b.extra = made % 1;
      bump(b.output, k, Math.floor(made));
    }
  }

  function stepShips(g, port, dt) {
    for (const ship of [...port.ships].sort((a, b) => a.arrival - b.arrival || a.id - b.id)) {
      if (ship.state === 'sailing' && g.time >= ship.arrival) ship.state = 'waiting';
      if (ship.state === 'waiting' && !port.ships.some(o => o.state === 'working' && o.berth === ship.berth)) {
        ship.state = 'working';
        ship.berthed = g.time;
      }
      if (ship.state === 'sailing') continue;
      if (ship.own) { stepCall(g, port, ship); continue; }
      if (g.time > ship.arrival + ship.slot + fx(byId(port, ship.berth), 'grace', 0) && ship.overstay < RULES.overstay * RULES.patience) {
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
      if ((!dropped && !ship.leaving && (ship.left || ship.staged))) continue;
      port.ships = port.ships.filter(o => o !== ship);
      untag(port, ship);
      if (c) { if (ship.left + ship.staged < ship.qty) settle(g, c, ship.qty - ship.left - ship.staged); }
      else if (!dropped && !ship.left) g.events.push({ type: 'unloaded', good: ship.good, qty: ship.qty, fee: ship.overstay });
    }
  }

  function spoil(g, port, dt) {
    for (const b of stores(port).concat(of(port, 'crane'))) if (b.boxes.length) {
      const lasts = (spec(b).fresh || 1) * fx(b, 'fresh');
      if (lasts > 1) for (const box of b.boxes) if (GOODS[box.good].fresh) box.born += dt * (1 - 1 / lasts);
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

  // Says which port the events since `first` happened in.
  const mark = (g, port, first) => { for (const e of g.events.slice(first)) if (port) e.port ??= port.id; };

  // Your own ships. A stop at a port is a call, which takes a berth like any other ship: everything aboard is unloaded, then it loads.

  const fleetCost = g => g.fleet.reduce((n, v) => n + VESSELS[v.type].upkeep, 0);
  const whereIs = key => SITES[key] || OUTPOSTS[key];
  const tripHours = (v, from, to) => Math.max(1, Math.hypot(whereIs(from).x - whereIs(to).x, whereIs(from).y - whereIs(to).y) / VESSELS[v.type].speed);
  const portAt = (g, key) => g.ports.find(p => p.site === key);

  function buyVessel(g, type, at) {
    const { cost, name } = VESSELS[type];
    if (!unlocked(g, VESSELS[type])) return `A ${name.toLowerCase()} needs ${VESSELS[type].trust} trust`;
    if (g.money < cost) return `A ${name.toLowerCase()} costs $${cost}`;
    g.money -= cost;
    g.stats.built += cost;
    const id = g.nextId++, used = g.fleet.map(v => v.name), spareName = VESSEL_NAMES.find(n => !used.includes(n)) || `Ship ${id}`;
    g.fleet.push({ id, type, name: spareName, at, state: 'idle', route: [], next: 0, repeat: true, hold: {} });
    return null;
  }
  function sellVessel(g, id) {
    const v = g.fleet.find(o => o.id === id);
    if (v.state !== 'idle') return 'Stop it first, and wait until it finishes its trip';
    const back = VESSELS[v.type].cost * RULES.refund;
    g.fleet = g.fleet.filter(o => o !== v);
    g.money += back;
    g.stats.refunds += back;
    return null;
  }

  // A stop is { at, good, part }. At a port `good` is what to load, if anything. `part` is how much of the hold to fill.
  function routeError(g, route) {
    if (route.length < 2) return 'A route needs at least 2 stops';
    for (const [i, { at, good }] of route.entries()) {
      if (SITES[at] && !portAt(g, at)) return `You do not have a port at ${SITES[at].name}`;
      if (at === route[(i + 1) % route.length].at) return 'Two stops in a row are the same place';
      if (good && SITES[at] && !unlocked(g, GOODS[good])) return `You cannot ship ${GOODS[good].name} yet`;
    }
    if (!route.some(o => SITES[o.at])) return 'A route needs one of your ports';
    if (!route.some(o => OUTPOSTS[o.at] || o.good)) return 'Nothing is loaded on this route';
    return null;
  }
  function setRoute(g, id, route, repeat) {
    const err = routeError(g, route);
    if (err) return err;
    const v = g.fleet.find(o => o.id === id);
    v.repeat = repeat;
    v.plan = route.map(o => ({ at: o.at, good: o.good || null, part: o.part || 1 }));
    if (v.state === 'idle' || v.state === 'waiting') startPlan(g, v);
    return null;
  }
  // A ship under way finishes the stop it is on first.
  function startPlan(g, v) {
    Object.assign(v, { route: v.plan, next: 0, plan: null });
    setSail(g, v);
  }
  function stopVessel(g, id) {
    const v = g.fleet.find(o => o.id === id);
    v.plan = null;
    if (v.state === 'waiting') return Object.assign(v, { state: 'idle', route: [] }), null;
    if (v.state !== 'idle') v.stopping = true;
    return null;
  }

  function setSail(g, v) {
    const stop = v.route[v.next], port = portAt(g, stop.at), { holds } = VESSELS[v.type];
    const arrives = g.time + (stop.at === v.at ? 1 : tripHours(v, v.at, stop.at));
    if (port) {
      const legs = Object.entries(v.hold).filter(([, n]) => n > 0).map(([good, qty]) => ({ kind: 'in', good, qty }));
      if (stop.good) legs.push({ kind: 'out', good: stop.good, qty: Math.max(1, Math.round(holds * stop.part)) });
      if (legs.length) {
        const qty = legs.reduce((n, l) => n + l.qty, 0);
        const slot = openBerths(port).map(b => { const slot = slotFor(port, b, qty); return { berth: b.id, slot, arrival: Number.isFinite(slot) ? nextFree(port, b, arrives, slot) : Infinity }; }).sort((a, b) => a.arrival - b.arrival)[0];
        if (!slot || slot.arrival === Infinity) return void (v.state = 'waiting');
        const [first, ...more] = legs;
        addShip(g, port, { ...first, ...slot, own: v.id, more, allow: 0 });
        return void Object.assign(v, { state: 'sailing', from: v.at, left: g.time, arrives: slot.arrival, calls: true });
      }
    }
    Object.assign(v, { state: 'sailing', from: v.at, left: g.time, arrives, calls: false });
  }

  function leaveStop(g, v) {
    v.calls = false;
    v.next++;
    if (v.stopping) return void Object.assign(v, { state: 'idle', stopping: false, route: [], next: 0 });
    if (v.plan) return startPlan(g, v);
    if (v.next >= v.route.length) {
      if (!v.repeat) return void Object.assign(v, { state: 'idle', route: [], next: 0 });
      v.next = 0;
    }
    setSail(g, v);
  }

  const outpostPrice = (key, stock) => GOODS[OUTPOSTS[key].good].buy * (RULES.outpostLow + RULES.outpostRise * (1 - stock / OUTPOSTS[key].holds));
  const outpostCost = (key, stock, n) => { let total = 0; for (let i = 0; i < n; i++) total += outpostPrice(key, stock - i); return Math.round(total); };

  // Buys what fits, what is there and what you can pay for. Stops when the next port has plenty, or no room, as it would only jam.
  function buyAt(g, v, key, part) {
    const { good } = OUTPOSTS[key], { holds } = VESSELS[v.type], next = [...v.route.slice(v.next + 1), ...v.route].map(o => portAt(g, o.at)).find(Boolean);
    const plenty = next && Math.min(most(next, good), Math.max(RULES.plenty, Math.round(holds * part) * 1.5));
    const allowed = next ? Math.floor(Math.min(plenty - tally(g, next)[good].have - onTheWay(next, good), roomFor(next, good) - onTheWay(next, good)) - (v.hold[good] || 0)) : Infinity;
    const asked = Math.min(Math.round(holds * part), holds - sum(v.hold)), there = Math.floor(g.outposts[key]);
    let n = Math.max(0, Math.min(asked, there, allowed));
    const why = n >= asked ? null : there <= allowed ? 'stock' : 'plenty', before = n;
    while (n && outpostCost(key, g.outposts[key], n) > g.money) n--;
    const cost = outpostCost(key, g.outposts[key], n);
    g.money -= cost;
    g.stats.goods += cost;
    g.outposts[key] -= n;
    if (n) bump(v.hold, good, n);
    v.short = n < before ? { at: key, n, asked, why: 'money' } : why ? { at: key, n, asked, why, port: next?.site } : null;
    return n;
  }

  function stepFleet(g, newHour) {
    for (const v of g.fleet) {
      if (v.state === 'waiting' && newHour) setSail(g, v);
      if (v.state === 'loading' && g.time >= v.until) leaveStop(g, v);
      if (v.state !== 'sailing' || g.time < v.arrives) continue;
      const stop = v.route[v.next];
      v.at = stop.at;
      if (v.calls) v.state = 'port';
      else if (!OUTPOSTS[stop.at]) leaveStop(g, v);
      else Object.assign(v, { state: 'loading', until: g.time + 2 + buyAt(g, v, stop.at, stop.part) * 0.08 });
    }
  }

  // What your ships are due to load at a port, so that trucks leave it.
  const toExport = (g, port, good) => g.fleet.reduce((n, v) => n + v.route.reduce((t, o) => t + (o.at === port.site && o.good === good ? Math.round(VESSELS[v.type].holds * o.part) : 0), 0), 0);

  function stepCall(g, port, call) {
    if (call.state !== 'working') return;
    const v = g.fleet.find(o => o.id === call.own);
    call.since ??= g.time;
    if (call.kind === 'out' && Math.floor(g.time * 2) !== call.checked) {
      call.checked = Math.floor(g.time * 2);
      call.allow = Math.max(0, spareOf(g, port, call.good) - trade(port, call.good).keep);
    }
    const long = g.time > call.since + workHours(port, byId(port, call.berth), call.qty) + (call.kind === 'in' ? RULES.patience : RULES.loadWait);
    if ((call.left || call.staged) && !call.leaving && !long) return;
    if (call.kind === 'in') v.hold[call.good] = call.left;
    else { untag(port, call); bump(v.hold, call.good, call.qty - call.left - call.staged); }
    for (const k in v.hold) if (!v.hold[k]) delete v.hold[k];
    const next = call.leaving ? null : call.more.shift();
    if (next?.kind === 'out') next.qty = Math.min(next.qty, VESSELS[v.type].holds - sum(v.hold));
    if (next?.qty > 0) return void Object.assign(call, next, { left: next.qty, staged: 0, since: g.time, allow: 0, checked: null });
    port.ships = port.ships.filter(o => o !== call);
    leaveStop(g, v);
  }

  const dailyCost = port => port.buildings.reduce((n, b) => n + spec(b).upkeep + fx(b, 'upkeep', 0), 0) + port.movers.length * RULES.moverUpkeep;

  function step(g, dt) {
    const day = Math.floor(g.time / 24), hour = Math.floor(g.time);
    g.time += dt;
    for (const c of g.contracts) if (g.time > c.due + RULES.giveUpAfter) { const n = g.events.length; settle(g, c, 0); mark(g, g.ports.find(p => p.id === c.port), n); }
    for (const port of g.ports) topUpOffers(g, port);
    chanceEvent(g);
    for (const k in g.outposts) g.outposts[k] = Math.min(OUTPOSTS[k].holds, g.outposts[k] + OUTPOSTS[k].daily * dt / 24);
    const fuel = fleetCost(g) * dt / 24;
    g.money -= fuel;
    g.stats.upkeep += fuel;
    stepFleet(g, Math.floor(g.time) > hour);
    for (const port of g.ports) {
      const first = g.events.length;
      const upkeep = dailyCost(port) * dt / 24;
      g.money -= upkeep;
      g.stats.upkeep += upkeep;
      for (const t of Object.values(port.market)) t.level += (1 - t.level) * RULES.marketRecovery * dt;
      if (Math.floor(g.time / 24) > day) movePrices(g, port);
      if (port.passing?.expires < g.time) port.passing = null;
      stepStanding(g, port);
      if (Math.floor(g.time) > hour) { stepBuyer(g, port); stepBookers(g, port); }
      stepShips(g, port, dt);
      spoil(g, port, dt);
      const idle = new Set();
      for (const b of port.buildings) {
        if (spec(b).recipe) stepFactory(g, port, b, dt);
        if (b.type === 'crane') stepCrane(g, port, b, dt);
      }
      for (const m of port.movers) stepMover(g, port, m, dt, idle);
      const working = port.movers.filter(m => m.task).length / port.movers.length;
      port.use += (working - port.use) * dt / 12;
      const [total, steps] = port.hour || [0, 0];
      port.hour = [total + working, steps + 1];
      if (Math.floor(g.time) > hour) {
        port.used = [...port.used || [], Math.round(port.hour[0] / port.hour[1] * 100)].slice(-RULES.useHours);
        port.hour = [0, 0];
      }
      mark(g, port, first);
      const closing = port.buildings.filter(b => b.closing), busy = new Set(closing.length ? port.movers.flatMap(m => m.task ? [m.task.from.id, m.task.to.id] : []) : []);
      const gone = closing.filter(b => !busy.has(b.id) && !b.boxes?.length && !b.reservedIn && !(b.output && (sum(b.output) || b.progress != null)));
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
      if (enough(g, port, b)) return `Stopped: you have the most ${Object.keys(recipe.out).map(k => GOODS[k].name).join()} you asked for`;
      if (sum(b.output) >= 6) return Object.keys(b.output).every(k => !b.output[k] || roomFor(port, k) <= 0) ? 'Stopped: yard is full' : 'Waiting for its movers';
      const missing = Object.entries(recipe.in).filter(([k, n]) => (b.input[k] || 0) < n).map(([k]) => GOODS[k].name);
      return missing.length ? `Needs ${missing.join(' and ')}` : 'Working';
    }
    if (b.type === 'crane') return b.work > 0 ? 'Lifting' : b.boxes.length >= slotsOf(b) ? 'Waiting for movers to clear the quay' : 'Idle';
    if (b.boxes) return `${b.boxes.length} of ${slotsOf(b)} boxes`;
    return '';
  }
  function shipStatus(g, port, ship) {
    if (ship.state === 'sailing') return 'On its way';
    if (ship.state === 'waiting') return 'Waiting for its berth';
    if (cranesAt(port, byId(port, ship.berth)).some(c => c.work > 0)) return ship.kind === 'in' ? 'Unloading' : 'Loading';
    if (ship.kind === 'in') return spaceFor(port, { x: 0, y: 0 }, ship.good) ? 'Waiting for movers' : 'Stopped: yard is full';
    return ship.staged || stock(port, ship.good) ? 'Waiting for movers' : `Waiting for ${GOODS[ship.good].name}`;
  }

  function load(g) {
    if (!(g?.v >= 5 && g.v <= 8)) return null;
    if (g.v === 8) return g;
    const [port] = g.ports;
    Object.assign(port, { site: 'harwick', name: SITES.harwick.name, growth: Math.min(g.stats.sales + g.stats.contracts, TOWNS[2].at * 0.8) });
    for (const o of g.offers) o.port = port.id;
    return Object.assign(g, { v: 8, fleet: [], outposts: freshOutposts() });
  }

  root.PortSim = {
    newGame, load, step, build, canPlace, demolish, order, checkOrder, orderCost, cancelStanding, borrow,
    acceptContract, bookCollection, sendAway, checkCollection, plan, plans, contractSlots, reserve, roomFor, makes, costToMake, timetable, clash, nextFree, slotFor, workHours,
    trade, price, buyPrice, buyMover, sellMover, moverRoom, prefer, passingSlot, takePassing, standingOf, levelOf, slotsUsed, saved, tally, forecast, dueOf, upgrade, upgradeError, setBooker, bookerAt, bookerFor, openBerths, incoming, townLevel, want, openPort, grow, buyVessel, sellVessel, routeError, setRoute, stopVessel, tripHours, portAt, whereIs, outpostPrice, outpostCost, toExport, fleetCost, slotsOf, moversIn, isStorage, makers, stock, held, madeBy, onTheWay, capacity, freeSlots, dailyCost, status, shipStatus, unlocked,
    of, byId, cranesAt, factories, width, height, sum,
  };
})(typeof window === 'undefined' ? globalThis : window);
