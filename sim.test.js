const test = require('node:test');
const assert = require('node:assert');
require('./data.js');
const { GOODS, RECIPES, BUILDINGS, UPGRADES, CUSTOMERS, RULES, W, H, QUAY, TOWN } = globalThis.PortData;
// A chain that only exists here, to prove new ones need data and no code.
GOODS.cloth = { name: 'cloth', buy: 30, lead: 96, trust: 0 };
GOODS.sail = { name: 'sails', price: 100, trust: 99, contract: 10 };
RECIPES.sail = { in: { lumber: 2, cloth: 1 }, out: { sail: 1 }, hours: 3 };
BUILDINGS.loft = { name: 'Sail loft', zone: 'land', w: 3, h: 2, cost: 2000, upkeep: 30, recipe: 'sail', trust: 0 };
CUSTOMERS.sail = ['Test Sails'];
require('./roads.js');
require('./sim.js');
const P = globalThis.PortSim, R = globalThis.PortRoads;
const DT = 0.05;
// A port with nothing built beyond the basics and nothing going on.
function bare(seed) {
  const g = P.newGame(seed), [port] = g.ports;
  Object.assign(g, { money: 2500, contracts: [] });
  port.ships = [];
  port.buildings = port.buildings.filter(b => b.type !== 'sawmill' && !(b.type === 'yard' && b.x > 10));
  port.stations = port.stations.filter(s => s.y === 8 || s.y < 10 && s.x < 11);
  R.changed(port);
  for (const y of P.of(port, 'yard')) y.boxes = [];
  return g;
}

function check(g) {
  const port = g.ports[0];
  for (const b of port.buildings) {
    if (b.boxes) assert.ok(b.reservedIn >= 0 && b.boxes.length + b.reservedIn <= P.slotsOf(b) * (b.type === 'crane' ? 2 : 1), `${b.type} overfilled`);
    for (const o of [b.input, b.output, b.coming]) if (o) assert.ok(Object.values(o).every(n => n >= 0));
  }
  const heading = {};
  for (const m of port.movers) if (m.task) {
    for (const end of [m.task.to.id, ...m.box ? [] : [m.task.from.id]]) assert.ok(P.byId(port, end), 'mover heading to a building that has gone');
    heading[m.task.to.id] = (heading[m.task.to.id] || 0) + 1;
  }
  for (const b of port.buildings) if (b.boxes) assert.equal(b.reservedIn, heading[b.id] || 0, 'reserved space does not match movers');
  const places = new Map();
  for (const m of port.movers) {
    assert.ok(m.held.length || m.parked || m.off, 'a mover is nowhere');
    for (const [i, seg] of m.held.entries()) {
      assert.ok(seg.gate ? R.net(port).gates.get(seg.gate)?.sq === seg.sq : R.isRoad(port, seg.sq), 'a mover has left the road');
      if (i) assert.equal(R.beside(m.held[i - 1].sq, m.held[i - 1].out), seg.sq, 'a mover jumped');
      for (const q of R.quarters(seg)) { assert.ok(!places.has(seg.sq * 4 + q), 'two movers in one place'); places.set(seg.sq * 4 + q, m.id); }
    }
  }
  for (const ship of port.ships) {
    assert.ok(ship.left >= 0 && ship.staged >= 0);
    const tagged = port.buildings.reduce((n, b) => n + (b.boxes || []).filter(o => o.ship === ship.id).length, 0);
    assert.equal(ship.staged, tagged + port.movers.filter(m => m.task?.owner === ship.id).length, 'staged boxes do not add up');
  }
}
const balance = ({ stats: s }, start = RULES.startMoney) => start + s.sales + s.contracts + s.refunds + s.loans - s.repaid - s.goods - s.shipping - s.upkeep - s.built - s.penalties;
const run = (g, hours, each) => { for (let i = 0; i < hours / DT; i++) { if (each && i % 20 === 0) each(g); P.step(g, DT); if (i % 10 === 0) check(g); } };

// Places that leave room for a grid of roads, every 11 squares across and 5 down.
const BLOCKS = [0, 1, 2, 3, 4].flatMap(j => [0, 1, 2, 3, 4].map(i => [6 + 11 * i, 7 + 5 * j]));
const CELLS = BLOCKS.flatMap(([x, y]) => [0, 2, 4, 6, 8].map(c => [x + c, y]));
const BERTHS = [0, 1, 2, 3, 4, 5].map(i => [9 + 5 * i, QUAY - 2]);
function sites(type, port) {
  if (type === 'berth') return BERTHS;
  if (type === 'crane') return [1, 3].flatMap(i => BERTHS.map(([x]) => [x + i, QUAY]));
  if (type === 'stage') return P.of(port, 'crane').map(c => [c.x + 1, c.y]);
  if (type === 'bay') return [8, 13, 18].map(y => [3, y]);
  if (type === 'depot') return BLOCKS.flatMap(([x, y]) => [[x + 1, y + 4], [x + 8, y + 4]]);
  if (/office|buyer|booker/.test(type)) return Array.from({ length: 12 }, (_, i) => [60 + i, 40]);
  if (type === 'yard') return CELLS.flatMap(([x, y]) => [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]]);
  return CELLS;
}
const far = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
function tryBuild(g, type, near = [10, 8]) {
  const port = g.ports[0], spot = sites(type, port).filter(p => !P.canPlace(g, port, type, ...p)).sort((a, b) => far(a, near) - far(b, near))[0];
  if (spot) return P.build(g, port, type, ...spot) || wire(g, type, ...spot);
  return P.canPlace(g, port, type, ...sites(type, port)[0]) || 'no room';
}
// Runs roads round the block a new building is in, and gives it stations above and below.
function wire(g, type, x, y) {
  const port = g.ports[0], roads = [], stations = [], w = P.width(type);
  if (/office|buyer|booker/.test(type)) return null;
  if (y < 7) roads.push([5, 5, Math.ceil((x + 4 - 5) / 11) * 11 + 5, 5]);
  else if (type === 'bay') { roads.push([5, 5, 5, y + 2]); stations.push([4, y, 1]); }
  else {
    const i = Math.floor((x - 6) / 11), j = Math.floor((y - 6) / 5), x1 = 16 + 11 * i, y0 = 5 + 5 * j;
    roads.push([5, 5, 5, y0 + 5], [5, y0, x1, y0], [5, y0 + 5, x1, y0 + 5], [x1, 5, x1, y0 + 5]);
    if (type === 'yard') stations.push(y === y0 + 2 ? [x, y - 1, 0] : [x, y + 1, 2]);
    else if (type !== 'depot') stations.push([x, y - 1, 0], [x + w - 1, y + 2, 2]);
  }
  P.layOut(g, port, { roads, stations });
  return null;
}
const add = (g, ...types) => types.forEach(type => assert.equal(tryBuild(g, type), null, type));

// Follows the plan the game shows, as a careful player would.
function planner(g) {
  const port = g.ports[0], berths = P.of(port, 'berth').filter(b => P.cranesAt(port, b).length), n = type => P.of(port, type).length;
  const soonest = (from, qty) => berths.map(b => ({ arrival: P.nextFree(port, b, from, P.slotFor(port, b, qty)), berth: b.id })).sort((a, b) => a.arrival - b.arrival)[0];
  const arrives = good => Math.max(0, ...port.ships.filter(o => o.kind === 'in' && o.good === good).map(o => o.arrival + o.slot));
  if (!n('sawmill')) tryBuild(g, 'sawmill');
  for (const o of g.offers.filter(o => o.rush)) if (P.stock(port, o.good) - P.saved(g, port, o.good) >= o.qty * 0.6) P.acceptContract(g, port, o.id);
  if (port.passing && g.money > port.passing.cost + 400 && P.freeSlots(port) > port.passing.qty + 12 && (port.passing.good === 'log' || port.passing.good === 'steel' && n('workshop'))) P.takePassing(g, port);
  if (P.slotsUsed(g) < P.contractSlots(port)) {
    const promised = g.contracts.reduce((n, c) => n + c.qty, 0);
    const offers = g.offers.filter(o => !o.rush && P.factories(port, o.good).length && o.qty + promised < P.capacity(port) * 0.85 && (!g.contracts.length || P.costToMake(port, o.good, o.qty) + 150 < g.money)).sort((a, b) => b.pay - a.pay);
    if (offers[0]) P.acceptContract(g, port, offers[0].id);
  }
  for (const { contract: c, ...p } of P.plans(g, port)) {
    for (const i of p.inputs) if (i.short) {
      const qty = Math.min(RULES.maxShip, Math.max(RULES.minShip, i.short)), early = g.time + GOODS[i.good].lead;
      const others = p.inputs.filter(o => o !== i && o.need > o.have).map(o => arrives(o.good));
      P.order(g, port, { good: i.good, qty, ...soonest(GOODS[i.good].fresh ? Math.max(early, Math.min(...others, i.arriveBy)) : early, qty) });
      break;
    }
    const ready = Math.max(g.time, ...p.inputs.filter(i => i.coming).map(i => arrives(i.good))) + p.make;
    if (!p.ship && p.inputs.every(i => !i.short)) P.bookCollection(g, port, { contract: c.id, ...soonest(Math.max(g.time + RULES.collectLead, ready), c.qty) });
  }
  if (n('workshop') && !P.onTheWay(port, 'steel') && P.stock(port, 'steel') < 4 && g.money > 900) P.order(g, port, { good: 'steel', qty: 10, ...soonest(g.time + GOODS.steel.lead, 10) });
  // Spare logs become lumber for the local market.
  const room = P.freeSlots(port) - g.contracts.reduce((n, c) => n + c.qty, 0) - 4;
  if (!P.onTheWay(port, 'log') && P.stock(port, 'log') < 6 && g.money > 500) {
    const qty = Math.min(30, Math.max(12, Math.floor(P.capacity(port) / 2)));
    if (room > 0 || !g.contracts.length) P.order(g, port, { good: 'log', qty, ...soonest(g.time + GOODS.log.lead, qty) });
  }
  const stuck = port.ships.find(o => o.kind === 'in' && o.state === 'working' && g.time > o.arrival + o.slot + 12);
  if (stuck && P.freeSlots(port) <= 2) { P.sendAway(port, stuck.id); g.dumped = (g.dumped || 0) + 1; }
  const waiting = port.ships.find(o => o.kind === 'out' && o.state === 'working' && !o.busy && g.time > o.arrival + o.slot + 24);
  if (waiting && !P.madeBy(port, waiting.good) && port.ships.some(o => o.state === 'waiting')) P.sendAway(port, waiting.id);
  if (g.money < 0) P.borrow(g);
  const plan = [['crane', 2], ['kitchen', 1], ['yard', 14], ['mover', 4], ['berth', 2], ['crane', 3], ['depot', 2], ['mover', 6], ['office', 1], ['yard', 18], ['workshop', 1], ['mover', 8], ['crane', 4], ['stage', 2], ['office', 2], ['yard', 24], ['depot', 3], ['mover', 12], ['bay', 2]];
  const wish = plan.find(([type, count]) => (type === 'mover' ? port.movers.length : n(type)) < count && g.bestTrust >= (BUILDINGS[type]?.trust || 0))?.[0];
  if (wish === 'mover') return void (g.money > 800 && P.buyMover(g, port));
  if (wish && g.money > BUILDINGS[wish].cost + 450 + 250 * n('office')) {
    if (!tryBuild(g, wish)) g.log = (g.log || '') + `${wish}@${Math.round(g.time / 24)} `;
  }
}

test('following the plan makes money, builds trust and never jams', () => {
  let onTime = 0, delivered = 0, borrowed = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const g = P.newGame(seed), daily = [];
    for (let day = 0; day < 90; day++) { run(g, 24, planner); daily.push(Math.round(g.money)); }
    if (process.env.V) console.log(seed, `trust ${g.trust} delivered ${g.stats.onTime}/${g.stats.delivered} spoiled ${g.stats.spoiled} loans ${g.stats.loans} bt ${g.bestTrust} dumped ${g.dumped||0} sales ${Math.round(g.stats.sales)} contracts ${g.stats.contracts} |`, daily.filter((_, i) => i % 9 === 8).join(' '), '|', g.log.replace(/yard@\d+ /g, ''));
    assert.ok(Math.abs(balance(g) - g.money) < 0.01, 'money adds up');
    if (process.env.V) continue;
    borrowed += g.stats.loans;
    assert.ok(P.of(g.ports[0], 'kitchen').length && P.of(g.ports[0], 'berth').length > 1, `seed ${seed} never grew`);
    assert.ok(g.stats.delivered >= 8, `seed ${seed} delivered ${g.stats.delivered}`);
    onTime += g.stats.onTime; delivered += g.stats.delivered;
  }
  assert.ok(process.env.V || borrowed / 12 < 6000, `borrowed ${borrowed}`);
  assert.ok(process.env.V || onTime / delivered > 0.85, `on time ${onTime}/${delivered}`);
});

test('work time shown on the timetable is close to reality', () => {
  const ratios = [];
  for (let qty = 4; qty <= 20; qty += 4) {
    const g = bare(1), port = g.ports[0], [berth] = P.of(port, 'berth');
    assert.equal(P.order(g, port, { good: 'log', qty, arrival: 80, berth: berth.id }), null);
    const guess = P.workHours(port, berth, qty);
    while (port.ships.length) P.step(g, DT);
    ratios.push((g.time - 80) / guess);
  }
  assert.ok(ratios.every(r => r > 0.7 && r < 1.3), ratios.join());
});

test('a standing order repeats, and is skipped when you cannot pay', () => {
  const g = bare(2), port = g.ports[0], [berth] = P.of(port, 'berth');
  port.market.log.sell = true;
  assert.equal(P.order(g, port, { good: 'log', qty: 8, arrival: 72, berth: berth.id, every: 48 }), null);
  assert.equal(port.ships.length, 1);
  run(g, 72 + 48 * 3 + 20);
  assert.equal(g.stats.shipping / RULES.shipFee, 5);
  g.money = 0;
  g.events = [];
  run(g, 48);
  assert.ok(g.events.some(e => e.type === 'refused'));
  P.cancelStanding(port, port.standing[0].id);
  assert.equal(port.standing.length, 0);
});

test('the timetable refuses nothing but finds free slots', () => {
  const g = bare(3), port = g.ports[0], [berth] = P.of(port, 'berth');
  P.order(g, port, { good: 'log', qty: 20, arrival: 80, berth: berth.id });
  const slot = P.slotFor(port, berth, 20);
  assert.ok(P.clash(port, berth, 82, slot));
  const t = P.nextFree(port, berth, 80, slot);
  assert.ok(t >= 80 + slot && !P.clash(port, berth, t, slot));
  const e = P.nextFree(port, berth, 75, 10, 48);
  assert.ok(!P.clash(port, berth, e, 10, 48));
});

test('fish spoils if it waits', () => {
  const g = bare(4), port = g.ports[0];
  P.of(port, 'yard')[0].boxes.push({ good: 'fish', born: 0 }, { good: 'log', born: 0 });
  run(g, GOODS.fish.fresh + 1);
  assert.equal(P.stock(port, 'fish'), 0);
  assert.equal(P.stock(port, 'log'), 1);
  assert.equal(g.stats.spoiled, 1);
});

test('trucks never sell what a contract needs', () => {
  const g = bare(5), port = g.ports[0];
  P.acceptContract(g, port, g.offers[0].id);
  for (const y of P.of(port, 'yard').slice(0, 2)) for (let i = 0; i < 4; i++) y.boxes.push({ good: 'lumber', born: 0 });
  run(g, 24);
  assert.equal(P.stock(port, 'lumber'), 8);
});

test('missing a contract hurts, and a loan always gets you going again', () => {
  const g = bare(6), port = g.ports[0], money = () => g.money;
  P.acceptContract(g, port, g.offers[0].id);
  run(g, g.contracts[0].due + RULES.giveUpAfter + 1);
  assert.equal(g.contracts.length, 0);
  assert.ok(g.stats.penalties > 0);
  g.money = -300;
  assert.equal(P.borrow(g), null);
  assert.equal(money(), -300 + RULES.loan);
  assert.ok(P.borrow(g));
});

test('a stuck ship gives up, so nothing jams for good', () => {
  const g = bare(12), port = g.ports[0], [berth] = P.of(port, 'berth');
  P.order(g, port, { good: 'log', qty: 40, arrival: 72, berth: berth.id });
  P.acceptContract(g, port, g.offers[0].id);
  P.bookCollection(g, port, { contract: g.contracts[0].id, berth: berth.id, arrival: 90 });
  run(g, 240);
  assert.equal(port.ships.length, 0);
  assert.equal(g.contracts.length, 1, 'an empty ship leaves the contract open');
  assert.ok(g.stats.penalties <= 2 * RULES.overstay * RULES.patience + 1);
});

test('the plan asks for yards when a contract will not fit', () => {
  const g = bare(13), port = g.ports[0];
  P.acceptContract(g, port, g.offers[0].id);
  g.contracts[0].qty = 28;
  assert.equal(P.plan(g, port, g.contracts[0]).yards, 2);
});

test('a part-loaded ship can be sent off for part of the pay', () => {
  const g = bare(11), port = g.ports[0], [berth] = P.of(port, 'berth');
  P.acceptContract(g, port, g.offers[0].id);
  const [c] = g.contracts;
  for (let i = 0; i < 4; i++) P.of(port, 'yard')[0].boxes.push({ good: 'lumber', born: 0 });
  assert.equal(P.bookCollection(g, port, { contract: c.id, berth: berth.id, arrival: 24 }), null);
  run(g, 30);
  assert.equal(P.sendAway(port, port.ships[0].id), null);
  run(g, 1);
  assert.equal(port.ships.length + g.contracts.length, 0);
  assert.equal(g.stats.contracts, Math.round(c.pay * 4 / c.qty));
  assert.equal(g.trust, 0);
});

test('a flooded market pays less, then recovers', () => {
  const g = bare(7), port = g.ports[0], full = P.price(port, 'lumber');
  for (const y of P.of(port, 'yard')) for (let i = 0; i < 4; i++) y.boxes.push({ good: 'lumber', born: 0 });
  run(g, 30);
  const low = P.price(port, 'lumber');
  assert.ok(low < full * 0.97);
  run(g, 240);
  assert.ok(P.price(port, 'lumber') > low * 1.02);
});

test('a longer chain works from data alone', () => {
  const g = bare(8), port = g.ports[0];
  g.money = 1e5;
  add(g, 'sawmill', 'loft');
  const [berth] = P.of(port, 'berth');
  P.order(g, port, { good: 'log', qty: 8, arrival: 72, berth: berth.id });
  P.order(g, port, { good: 'cloth', qty: 6, arrival: 100, berth: berth.id });
  port.market.lumber.sell = false;
  run(g, 200);
  assert.ok(g.stats.sales > 6 * 60, `sold ${g.stats.sales}`);
});

test('removing a busy building finishes its work and refunds half, and its stations in full', () => {
  const g = bare(9), port = g.ports[0];
  assert.match(P.demolish(g, port, P.of(port, 'crane')[0].id), /at least one/);
  add(g, 'sawmill');
  const mill = P.of(port, 'sawmill')[0];
  P.of(port, 'yard')[0].boxes.push({ good: 'log', born: 0 }, { good: 'log', born: 0 });
  run(g, 1);
  assert.equal(P.demolish(g, port, mill.id), null);
  run(g, 20);
  assert.equal(P.of(port, 'sawmill').length, 0);
  assert.equal(g.stats.refunds, 400 + 2 * RULES.stationCost);
});

test('a save carries on exactly after a reload', () => {
  const g = bare(10);
  run(g, 24 * 20, planner);
  const copy = P.load(JSON.parse(JSON.stringify(g)));
  for (let i = 0; i < 3000; i++) { P.step(g, DT); P.step(copy, DT); }
  assert.deepEqual(JSON.parse(JSON.stringify(copy)), JSON.parse(JSON.stringify(g)));
  assert.equal(P.load({ v: 3 }), null);
});

test('a new game has work straight away', () => {
  const g = P.newGame(14);
  run(g, 30);
  assert.equal(g.stats.onTime, 1);
});

test('offices let you hold more contracts, up to a limit', () => {
  const g = bare(15), port = g.ports[0];
  g.money = 1e5;
  assert.equal(P.acceptContract(g, port, g.offers[0].id), null);
  assert.match(P.acceptContract(g, port, g.offers[0].id), /office/);
  add(g, 'office', 'office', 'office');
  assert.match(tryBuild(g, 'office'), /at most/);
  assert.equal(P.acceptContract(g, port, g.offers[0].id), null);
});

test('two contracts for the same goods do not count the same boxes', () => {
  const g = bare(16), port = g.ports[0];
  for (let i = 0; i < 4; i++) P.of(port, 'yard')[0].boxes.push({ good: 'lumber', born: 0 });
  g.contracts = [[1, 200], [2, 100]].map(([id, due]) => ({ id: 900 + id, good: 'lumber', qty: 10, pay: 300, customer: 'x', port: port.id, due }));
  const [first, second] = P.plans(g, port);
  assert.deepEqual([first.id, first.ready, first.inputs[0].short], [902, 4, 3]);
  assert.deepEqual([second.id, second.ready, second.inputs[0].short], [901, 0, 5]);
  assert.equal(P.saved(g, port, 'lumber'), 20);
});

test('reserved yards only take their goods, and fill first', () => {
  const g = bare(17), port = g.ports[0], yards = P.of(port, 'yard'), [berth] = P.of(port, 'berth');
  P.reserve(port, yards[5].id, 'log');
  for (const y of yards.slice(0, 3)) P.reserve(port, y.id, 'sushi');
  P.order(g, port, { good: 'log', qty: 20, arrival: 72, berth: berth.id });
  run(g, 100);
  assert.equal(yards[5].boxes.length, 4);
  assert.equal(yards.slice(0, 3).reduce((n, y) => n + y.boxes.length, 0), 0);
});

test('movers can be bought up to the space for them, and sold', () => {
  const g = bare(19), port = g.ports[0];
  g.money = 5000;
  assert.equal(P.buyMover(g, port), null);
  assert.match(P.buyMover(g, port), /depot/);
  add(g, 'depot');
  assert.equal(P.buyMover(g, port), null);
  assert.match(P.demolish(g, port, P.of(port, 'depot')[1].id), /movers/);
  assert.equal(P.sellMover(g, port), null);
  assert.equal(port.movers.length, 4);
  run(g, 24);
});

test('what movers do first is up to the player', () => {
  const sold = first => {
    const g = bare(20), port = g.ports[0];
    add(g, 'sawmill');
    for (const [i, y] of P.of(port, 'yard').entries()) for (let n = 0; n < 4; n++) y.boxes.push({ good: i < 3 ? 'log' : 'lumber', born: 0 });
    P.prefer(port, first);
    run(g, 4);
    return g.stats.sales;
  };
  assert.ok(sold('trucks') > sold('factories') * 1.3, `${sold('trucks')} against ${sold('factories')}`);
});

test('prices wander but stay in bounds', () => {
  const g = bare(21), port = g.ports[0], seen = [];
  for (let d = 0; d < 200; d++) { run(g, 24); seen.push(port.market.log.trend); g.contracts = []; }
  assert.ok(Math.min(...seen) < 0.85 && Math.max(...seen) > 1.15, `${Math.min(...seen)} to ${Math.max(...seen)}`);
  assert.ok(seen.every(t => t >= RULES.trendMin && t <= RULES.trendMax));
  assert.equal(port.market.log.past.length, RULES.history);
});

test('rush jobs and passing ships turn up by turns', () => {
  const g = P.newGame(22), port = g.ports[0], kinds = [];
  g.money = 1e4;
  for (let h = 0; h < 24 * 30; h++) {
    run(g, 1);
    for (const e of g.events.splice(0)) if (e.type === 'rush' || e.type === 'passing') {
      kinds.push(e.type);
      if (e.type === 'passing') {
        const ships = port.ships.length, { cost, qty, good } = port.passing;
        assert.ok(cost < P.orderCost(port, good, qty) * 0.7);
        if (!P.takePassing(g, port)) assert.equal(port.ships.length, ships + 1);
      } else {
        const rush = g.offers.find(o => o.rush), used = P.slotsUsed(g);
        assert.equal(P.acceptContract(g, port, rush.id), null);
        assert.equal(P.slotsUsed(g), used, 'a rush job takes no slot');
      }
    }
  }
  assert.ok(kinds.length >= 8, kinds.join());
  assert.ok(kinds.every((k, i) => !i || k !== kinds[i - 1]), kinds.join());
});

test('customers warm up, offer deals, and leave when let down', () => {
  const g = bare(23), port = g.ports[0], name = CUSTOMERS.lumber[0], [berth] = P.of(port, 'berth');
  P.standingOf(g, name).standing = 4;
  assert.equal(P.levelOf(g, name).name, 'Regular');
  const deliver = () => {
    for (let i = 0; i < 4; i++) P.of(port, 'yard')[0].boxes.push({ good: 'lumber', born: g.time });
    P.bookCollection(g, port, { contract: g.contracts[0].id, berth: berth.id, arrival: g.time + 24 });
    run(g, 40);
  };
  g.contracts = [{ id: 900, good: 'lumber', qty: 4, pay: 100, customer: name, port: port.id, due: 100, rounds: 3, round: 1, every: 120 }];
  deliver();
  assert.deepEqual([g.contracts[0].round, g.contracts[0].due], [2, 220]);
  deliver(); deliver();
  assert.equal(g.contracts.length, 0);
  assert.equal(g.stats.contracts, 300 + 300 * RULES.dealBonus);
  assert.equal(P.standingOf(g, name).standing, 7);
  for (let i = 0; i < 3; i++) { g.contracts = [{ id: 950 + i, good: 'lumber', qty: 4, pay: 100, customer: name, port: port.id, due: g.time - RULES.giveUpAfter }]; run(g, 1); }
  assert.ok(P.standingOf(g, name).away > g.time);
  run(g, 100);
  assert.ok(!g.offers.some(o => o.customer === name));
});

test('furniture is planned back to its logs', () => {
  const g = bare(24), port = g.ports[0];
  g.contracts = [{ id: 900, good: 'furniture', qty: 10, pay: 1500, customer: 'x', port: port.id, due: 400 }];
  const p = P.plans(g, port)[0], need = Object.fromEntries(p.steps.map(s => [s.good, s.need]));
  assert.deepEqual(need, { log: 10, lumber: 20, steel: 10, furniture: 10 });
});

test('saves from earlier versions are left alone', () => { for (const v of [4, 5, 6, 7]) assert.equal(P.load({ v }), null); });

test('the tally counts every box once and never reserves more than there is', () => {
  const g = P.newGame(25), port = g.ports[0];
  const first = P.tally(g, port);
  assert.deepEqual([first.lumber.have, first.lumber.reserved, first.log.have], [30, 24, 8]);
  run(g, 24 * 40, g => {
    planner(g);
    for (const [good, t] of Object.entries(P.tally(g, port))) {
      assert.ok(t.reserved >= 0 && t.reserved <= t.have, `${good} ${JSON.stringify(t)}`);
      const boxes = port.buildings.flatMap(b => b.boxes || []).filter(o => o.good === good && !o.taken).length;
      const inside = P.factories(port).reduce((n, b) => n + (b.input[good] || 0) + (b.output[good] || 0), 0);
      const moving = port.movers.filter(m => m.task ? m.task.good === good && m.task.to.type !== 'bay' : m.box?.good === good).length;
      assert.equal(t.have, boxes + inside + moving, good);
    }
  });
});

test('the workshop gets the lumber its contract was given, ahead of less urgent lumber contracts', () => {
  const g = bare(26), port = g.ports[0];
  Object.assign(g, { money: 1e5, bestTrust: 9, nextEvent: Infinity });
  add(g, ...Array(14).fill('yard'), 'workshop');
  const boxes = [...Array(67).fill('lumber'), ...Array(10).fill('steel')];
  for (const y of P.of(port, 'yard')) while (y.boxes.length < 4 && boxes.length) y.boxes.push({ good: boxes.pop(), born: 0 });
  assert.equal(boxes.length, 0);
  const contract = (id, good, qty, due) => ({ id, good, qty, pay: 2000, customer: 'x', port: port.id, due });
  g.contracts = [contract(901, 'lumber', 60, 336), contract(902, 'lumber', 44, 72), contract(903, 'furniture', 16, 192)];
  run(g, 48);
  assert.ok(P.stock(port, 'furniture') >= 8, `made ${P.stock(port, 'furniture')}`);
  assert.ok(P.stock(port, 'lumber') >= 44, 'the most urgent lumber contract keeps its lumber');
});

// A roomy port with one of each thing asked for.
function rich(seed, ...types) {
  const g = bare(seed), port = g.ports[0];
  Object.assign(g, { money: 1e6, bestTrust: 99, nextEvent: Infinity });
  add(g, ...Array(20).fill('yard'), ...types);
  return g;
}
const fill = (b, good, n, born = 0) => { for (let i = 0; i < n; i++) b.boxes.push({ good, born }); };

test('buildings go on land, clear of the town road, anywhere on the map', () => {
  const g = rich(30), port = g.ports[0];
  for (const [x, y] of [[3, 5], [40, 30], [W - 2, H - 2]]) assert.equal(P.canPlace(g, port, 'workshop', x, y), null);
  for (const [x, y] of [[TOWN, 20], [0, 20], [30, QUAY - 1], [W - 1, 20], [30, H - 1]]) assert.ok(P.canPlace(g, port, 'workshop', x, y));
  assert.equal(P.canPlace(g, port, 'bay', TOWN + 1, 40), null);
  assert.ok(P.canPlace(g, port, 'bay', TOWN + 2, 40));
});

test('a building takes one upgrade, and each does what it says', () => {
  const g = rich(31, 'sawmill', 'depot'), port = g.ports[0], [yard] = P.of(port, 'yard'), [mill] = P.of(port, 'sawmill');
  const space = P.capacity(port), room = P.moverRoom(port), cost = P.dailyCost(port);
  assert.equal(P.upgrade(g, port, yard.id, 'stacked'), null);
  assert.match(P.upgrade(g, port, yard.id, 'chilled'), /already/);
  assert.ok(P.upgrade(g, port, yard.id, 'nonsense'));
  assert.equal(P.capacity(port), space + 4);
  assert.equal(P.upgrade(g, port, P.of(port, 'depot')[1].id, 'big'), null);
  assert.equal(P.moverRoom(port), room + 3);
  assert.equal(P.upgrade(g, port, mill.id, 'careful'), null);
  assert.equal(P.dailyCost(port), cost + 1 + 1 + 2);
  port.market.lumber.sell = false;
  fill(P.of(port, 'yard')[3], 'log', 4);
  run(g, 40);
  assert.equal(P.tally(g, port).lumber.have, 12);
});

test('stores take only their goods, and cold keeps them fresh', () => {
  const g = rich(32, 'shed', 'cold'), port = g.ports[0], [shed] = P.of(port, 'shed'), [cold] = P.of(port, 'cold'), [berth] = P.of(port, 'berth');
  port.market.sushi.sell = false;
  fill(cold, 'sushi', 5);
  fill(P.of(port, 'yard')[0], 'sushi', 4);
  P.order(g, port, { good: 'log', qty: 20, arrival: 80, berth: berth.id });
  P.order(g, port, { good: 'steel', qty: 10, arrival: 110, berth: berth.id });
  run(g, GOODS.sushi.fresh + 30);
  assert.equal(shed.boxes.filter(o => o.good === 'log').length, 20);
  assert.ok(!cold.boxes.some(o => o.good === 'steel') && !shed.boxes.some(o => o.good === 'steel'));
  assert.equal(P.stock(port, 'sushi'), 5);
});

test('a Most stops factories, and sells what is over it', () => {
  const g = rich(33, 'sawmill'), port = g.ports[0], yards = P.of(port, 'yard');
  Object.assign(port.market.lumber, { sell: false, most: 10 });
  for (const y of yards.slice(0, 10)) fill(y, 'log', 4);
  run(g, 60);
  const { have } = P.tally(g, port).lumber;
  assert.ok(have >= 10 && have <= 16, `${have}`);
  port.market.log.most = 5;
  run(g, 60);
  assert.ok(P.stock(port, 'log') <= 6, `${P.stock(port, 'log')}`);
  assert.ok(g.stats.sales > 100);
});

test('the buying office keeps stock up, and does nothing without money', () => {
  const g = rich(34, 'buyer'), port = g.ports[0];
  port.market.log.keep = 30;
  run(g, 24 * 8);
  assert.ok(P.tally(g, port).log.have >= 30, `${P.tally(g, port).log.have}`);
  const spent = g.stats.goods;
  run(g, 24 * 8);
  assert.equal(g.stats.goods, spent, 'no more orders while there is enough');
  port.market.log.keep = 60;
  g.money = 0;
  g.events = [];
  run(g, 30);
  assert.equal(g.stats.goods, spent);
  assert.ok(g.events.filter(e => e.type === 'broke').length <= 2);
});

test('forecasts come close to what happens', () => {
  const errors = [];
  for (let seed = 1; seed <= 5; seed++) {
    const g = P.newGame(seed);
    for (let day = 0; day < 50; day++) {
      run(g, 24, planner);
      if (day % 5) continue;
      const copy = P.load(JSON.parse(JSON.stringify(g))), port = copy.ports[0], guess = P.forecast(copy, port), waiting = new Set(P.plans(copy, port).filter(p => p.ready < p.contract.qty && guess.get(p.id).readyAt).map(p => p.id));
      copy.nextEvent = Infinity;
      for (let h = 0; h < 24 * 8 && waiting.size; h++) {
        run(copy, 1);
        copy.offers = [];
        for (const p of P.plans(copy, port)) if (waiting.has(p.id) && p.ready >= p.contract.qty) { errors.push(copy.time - guess.get(p.id).readyAt); waiting.delete(p.id); }
      }
    }
  }
  errors.sort((a, b) => a - b);
  const at = q => errors[Math.floor(q * (errors.length - 1))];
  assert.ok(errors.length > 15 && at(0.1) > -14 && at(0.8) < 14, `${errors.length}: ${at(0.1)} to ${at(0.8)}`);
});

test('repeat orders count towards what a contract needs', () => {
  const g = rich(35, 'sawmill'), port = g.ports[0], [berth] = P.of(port, 'berth');
  g.contracts = [{ id: 900, good: 'lumber', qty: 40, pay: 900, customer: 'x', port: port.id, due: 24 * 12 }];
  assert.equal(P.plans(g, port)[0].inputs[0].short, 20);
  P.order(g, port, { good: 'log', qty: 10, arrival: 80, berth: berth.id, every: 48 });
  assert.equal(P.plans(g, port)[0].inputs[0].short, 0);
  assert.ok(P.forecast(g, port).get(900).readyAt < 24 * 12);
});

test('nothing breaks with upgrades, stores and limits changed at random', () => {
  for (let seed = 40; seed < 43; seed++) {
    const g = P.newGame(seed), port = g.ports[0];
    let n = seed;
    const roll = k => (n = (n * 1103515245 + 12345) % 2147483648) % k;
    Object.assign(g, { money: 2e4, bestTrust: 20, trust: 20 });
    run(g, 24 * 30, g => {
      planner(g);
      if (roll(6)) return;
      const b = port.buildings[roll(port.buildings.length)], options = Object.keys(UPGRADES[b.type] || {});
      if (options.length) P.upgrade(g, port, b.id, options[roll(options.length)]);
      const good = Object.keys(GOODS)[roll(7)];
      if (good !== 'cloth') Object.assign(P.trade(port, good), { keep: roll(30), most: roll(2) ? null : roll(60) + 10 });
      tryBuild(g, ['shed', 'cold', 'buyer', 'booker'][roll(4)], [roll(40), 10]);
      const bookers = P.of(port, 'booker'), berths = P.of(port, 'berth'), booker = bookers[roll(Math.max(1, bookers.length))];
      if (booker) P.setBooker(g, port, booker.id, { good: ['lumber', 'sushi', 'furniture'][roll(3)], berth: roll(5) ? berths[roll(berths.length)].id : null });
      if (booker && !roll(8)) P.demolish(g, port, booker.id);
      if (g.money < 2000) g.money += 5000;
    });
    assert.ok(g.stats.delivered > 1, `seed ${seed} delivered ${g.stats.delivered}`);
  }
});

test('a contract booker takes contracts it can meet, on a berth of its own', () => {
  const g = rich(50, 'sawmill', 'booker'), port = g.ports[0], [first] = P.of(port, 'berth'), [booker] = P.of(port, 'booker');
  assert.match(P.setBooker(g, port, booker.id, { good: 'lumber', berth: first.id }), /Build another/);
  add(g, 'berth');
  const own = P.of(port, 'berth')[1];
  assert.match(P.setBooker(g, port, booker.id, { berth: own.id }), /no crane/);
  assert.equal(tryBuild(g, 'crane', [15, QUAY]), null);
  assert.equal(P.setBooker(g, port, booker.id, { berth: own.id }), null);
  assert.match(P.order(g, port, { good: 'log', qty: 8, arrival: 80, berth: own.id }), /booker/);
  g.offers = [{ id: 901, good: 'lumber', qty: 20, customer: 'Ashdown Homes', days: 9, pay: 700, expires: 999 }, { id: 902, good: 'lumber', qty: 20, customer: 'Ashdown Homes', days: 9, pay: 900, rounds: 3, every: 120, expires: 999 }, { id: 903, good: 'lumber', qty: 20, customer: 'Ashdown Homes', hours: 60, rush: true, pay: 1900, expires: 999 }];
  run(g, 3);
  assert.equal(g.contracts.length, 0, 'nothing is ready, so nothing is taken');
  assert.equal(P.order(g, port, { good: 'log', qty: 20, arrival: 90, berth: first.id }), null);
  run(g, 3);
  assert.equal(g.contracts.length, 1);
  assert.equal(g.contracts[0].pay, 700);
  assert.equal(P.slotsUsed(g), 0);
  assert.equal(port.ships.find(o => o.kind === 'out').berth, own.id);
  while (g.contracts.some(c => c.pay === 700) && g.time < 400) run(g, 1);
  assert.equal(g.stats.onTime, 1);
});

test('removing a contract booker hands its contract to you', () => {
  const g = rich(51, 'sawmill', 'booker'), port = g.ports[0], [booker] = P.of(port, 'booker');
  g.offers = [];
  g.contracts = [{ id: 900, good: 'lumber', qty: 20, pay: 900, customer: 'x', port: port.id, due: 24 * 9, booker: booker.id }];
  assert.equal(P.slotsUsed(g), 0);
  P.demolish(g, port, booker.id);
  run(g, 1);
  assert.equal(P.slotsUsed(g), 1);
  assert.equal(P.bookCollection(g, port, { contract: 900, berth: P.of(port, 'berth')[0].id, arrival: 60 }), null);
});

test('busyness is kept for each of the last 120 hours', () => {
  const g = P.newGame(46), port = g.ports[0];
  delete port.used;
  delete port.hour;
  run(g, 24 * 7, planner);
  assert.equal(port.used.length, 120);
  assert.ok(port.used.every(n => n >= 0 && n <= 100) && port.used.some(n => n > 0));
});

const line = (x0, y0, x1, y1) => Array.from({ length: Math.abs(x1 - x0) + Math.abs(y1 - y0) + 1 }, (_, i) => R.square(x0 + Math.sign(x1 - x0) * i, y0 + Math.sign(y1 - y0) * i));
const everyBox = port => port.buildings.reduce((n, b) => n + (b.boxes?.length || 0), 0) + port.movers.filter(m => m.box).length + port.ships.reduce((n, o) => n + (o.kind === 'in' ? o.left : o.qty - o.left - o.staged), 0);

test('a building without a way in says why, and is left alone', () => {
  const g = rich(60), port = g.ports[0], before = port.buildings.length;
  assert.equal(P.build(g, port, 'sawmill', 40, 30), null);
  const mill = port.buildings[before], says = text => assert.match(P.status(g, port, mill), text);
  fill(P.of(port, 'yard')[0], 'log', 4);
  says(/needs a station/);
  assert.equal(R.buildStation(g, port, 40, 29, 0), null);
  says(/road in front/);
  assert.equal(R.buildRoad(g, port, line(38, 28, 44, 28)), null);
  says(/no way there and back/);
  run(g, 10);
  assert.equal(P.stock(port, 'log'), 4);
  assert.equal(R.buildRoad(g, port, [...line(16, 5, 38, 5), ...line(38, 6, 38, 28)]), null);
  run(g, 24);
  assert.equal(P.stock(port, 'log'), 0);
  R.setStation(port, port.stations.at(-1).id, 'load');
  says(/drop-offs/);
});

test('roads and stations refund in full, and are not built over', () => {
  const g = rich(61), port = g.ports[0], { money } = g, stations = port.stations.length;
  assert.equal(R.buildRoad(g, port, line(30, 30, 39, 30)), null);
  assert.equal(g.money, money - 10 * RULES.roadCost);
  assert.match(P.canPlace(g, port, 'yard', 30, 30), /road/);
  assert.match(R.checkRoad(g, port, line(1, 30, 5, 30)), /town/);
  assert.match(R.checkRoad(g, port, line(5, 7, 12, 7)), /building/);
  assert.match(R.checkStation(g, port, 30, 33, 0), /against a building/);
  assert.equal(R.removeRoad(g, port, line(30, 30, 39, 30)), null);
  P.build(g, port, 'sawmill', 30, 31);
  R.buildStation(g, port, 30, 30, 0);
  assert.equal(g.money, money - BUILDINGS.sawmill.cost - RULES.stationCost);
  P.demolish(g, port, P.of(port, 'sawmill')[0].id);
  const before = g.stats.refunds;
  P.step(g, DT);
  assert.equal(port.stations.length, stations, 'a station goes with its building');
  assert.equal(g.stats.refunds - before, BUILDINGS.sawmill.cost / 2 + RULES.stationCost);
});

test('one-way roads are kept to', () => {
  const g = rich(62), port = g.ports[0];
  const ring = [...line(5, 5, 16, 5), ...line(16, 6, 16, 10), ...line(15, 10, 5, 10), ...line(5, 9, 5, 5)];
  assert.equal(R.oneWay(port, ring), null);
  for (const b of port.buildings) assert.equal(R.trouble(port, b), null, b.type);
  fill(P.of(port, 'yard')[0], 'lumber', 4);
  run(g, 24, () => { for (const m of port.movers) for (const s of m.held.slice(0, -1)) if (!s.gate && !R.net(port).gates.has(m.held[m.held.indexOf(s) + 1]?.gate)) assert.ok(port.roads[s.sq] >> s.out & 1, 'a mover went the wrong way'); });
  assert.ok(g.stats.sales > 0);
});

test('changing roads and stations in use loses nothing, and everything carries on', () => {
  for (let seed = 70; seed < 76; seed++) {
    const g = rich(seed), port = g.ports[0], [berth] = P.of(port, 'berth');
    let n = seed, off = 0;
    const roll = k => (n = Math.imul(n ^ n >>> 15, 0x2c1b3c6d) + 0x6D2B79F5 | 0, (n >>> 8) % k);
    for (let i = 0; i < 3; i++) { P.buyMover(g, port); add(g, 'depot'); }
    for (const t of Object.values(port.market)) t.sell = false;
    P.order(g, port, { good: 'log', qty: 60, arrival: 73, berth: berth.id });
    run(g, 74);
    fill(P.of(port, 'yard')[0], 'lumber', 4);
    const plan = JSON.stringify([port.roads, port.stations]), total = everyBox(port);
    const mend = () => { const [roads, stations] = JSON.parse(plan); Object.assign(port, { roads, stations }); R.changed(port); };
    run(g, 60, () => {
      if (!roll(5)) return mend();
      const squares = Object.keys(port.roads).map(Number), used = port.movers.flatMap(m => m.held.filter(o => !o.gate)), sq = used.length && roll(2) ? used[roll(used.length)].sq : squares[roll(squares.length)], x = R.xOf(sq), y = R.yOf(sq);
      if (roll(3)) R.removeRoad(g, port, [sq]);
      else R.buildRoad(g, port, line(x, y, Math.min(20, x + roll(6)), y));
      if (!roll(4) && port.stations.length) R.removeStation(g, port, port.stations[roll(port.stations.length)].id);
      off += port.movers.filter(m => m.off).length;
      assert.equal(everyBox(port), total, 'a box went missing');
    });
    assert.ok(off > 5, 'nobody had to move');
    mend();
    run(g, 120);
    assert.equal(port.ships.length, 0);
    assert.ok(port.movers.every(m => m.parked && !m.box), 'movers are stuck');
  }
});

// A careless grid of two-way roads, with a station above and below every building.
function crowd(seed, movers, cols = 2, rows = 2) {
  const g = P.newGame(seed), port = g.ports[0], right = 11 * cols + 5, low = 5 * rows + 5, stations = [];
  Object.assign(g, { money: 1e7, bestTrust: 30, trust: 30, nextEvent: 1e9 });
  const roads = [...Array.from({ length: rows + 1 }, (_, j) => [5, 5 + 5 * j, right, 5 + 5 * j]), ...Array.from({ length: cols + 1 }, (_, i) => [5 + 11 * i, 5, 5 + 11 * i, low])];
  P.layOut(g, port, { roads });
  const build = (type, x, y) => !P.build(g, port, type, x, y);
  for (let i = 0; i < cols * 2; i++) { build('berth', 9 + 5 * i, 2); for (const k of [1, 3]) build('crane', 9 + 5 * i + k, 4); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) for (let c = 0; c < 5; c++) {
    const type = j ? ['sawmill', 'yard', 'yard', 'kitchen', 'workshop', 'shed', 'yard'][(i * 5 + c + j) % 7] : 'yard', x = 6 + 11 * i + 2 * c, y = 7 + 5 * j;
    if (type === 'yard') for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) build('yard', x + a, y + b);
    if (type === 'yard' || build(type, x, y)) stations.push([x, y - 1, 0], [x + 1, y + 2, 2]);
  }
  for (const y of [8, 13]) if (build('bay', 3, y)) stations.push([4, y, 1]);
  for (let i = 0; P.moverRoom(port) < movers; i++) build('depot', 6 + i, low + 1);
  P.layOut(g, port, { stations: stations.filter(o => !R.checkStation(g, port, ...o)) });
  while (port.movers.length < movers) P.buyMover(g, port);
  return g;
}
const supply = g => {
  const port = g.ports[0], berths = P.of(port, 'berth');
  for (const good of ['log', 'rice', 'fish', 'steel']) if (P.stock(port, good) + P.onTheWay(port, good) < 60) {
    const berth = berths[port.ships.length % berths.length];
    P.order(g, port, { good, qty: 40, berth: berth.id, arrival: P.nextFree(port, berth, g.time + GOODS[good].lead, P.slotFor(port, berth, 40)) });
  }
};
const untilLocked = (g, hours) => { for (let h = 0; h < hours && !R.gridlock(g.ports[0]).length; h++) { supply(g); run(g, 1); } };

test('too many movers on two-way roads gridlock, and clearing the road under one frees them with nothing lost', () => {
  const g = crowd(9, 40), port = g.ports[0];
  untilLocked(g, 500);
  const [lock] = R.gridlock(port);
  assert.ok(lock, 'never gridlocked');
  assert.ok(lock.movers.length > 1 && R.isRoad(port, lock.at));
  const here = () => lock.movers.map(id => JSON.stringify(port.movers.find(m => m.id === id).held)).join(), before = here();
  run(g, 24);
  assert.equal(here(), before, 'it cleared by itself');
  assert.ok(R.gridlock(port).length, 'it cleared by itself');
  assert.ok(port.locked);

  // What a player would do: lift the road under a stuck mover and put it back.
  for (const t of Object.values(port.market)) t.sell = false;
  const boxes = port.movers.filter(m => m.box).length, kept = { ...port.roads };
  const sq = port.movers.find(m => m.id === lock.movers[0]).held.find(o => !o.gate)?.sq ?? lock.at;
  assert.equal(R.removeRoad(g, port, [sq]), null);
  assert.ok(port.movers.some(m => m.off));
  assert.equal(port.movers.filter(m => m.box).length, boxes, 'a box was lost');
  Object.assign(port.roads, kept);
  R.changed(port);
  run(g, 24);
  assert.notEqual(here(), before, 'still stuck');
  assert.ok(!R.gridlock(port).some(o => lock.movers.every(id => o.movers.includes(id))), 'still stuck');
});

test('traffic is the same every time, and a save in the middle of a jam carries on exactly', () => {
  const a = crowd(83, 40), b = crowd(83, 40);
  for (let h = 0; h < 110 || h < 200 && !a.ports[0].movers.some(m => m.stuck > 0.2); h++) for (const g of [a, b]) { supply(g); run(g, 1); }
  assert.ok(a.ports[0].movers.some(m => m.stuck > 0.2), 'nobody is waiting');
  const c = P.load(JSON.parse(JSON.stringify(a)));
  for (let h = 0; h < 30; h++) {
    for (const g of [a, b, c]) { supply(g); run(g, 1); }
    assert.ok(JSON.stringify(a) === JSON.stringify(b), `two games differ after ${h} hours`);
    assert.ok(JSON.stringify(a) === JSON.stringify(c), `the save differs after ${h} hours`);
  }
});

test('queues are counted where they happen', () => {
  const g = crowd(84, 40), port = g.ports[0];
  for (let h = 0; h < 130; h++) { supply(g); run(g, 1); }
  assert.ok(Object.keys(port.flow).length > 20 && Object.keys(port.jam).length);
  for (const k of [...Object.keys(port.flow), ...Object.keys(port.jam)]) assert.ok(R.isRoad(port, Math.floor(k / 4)));
});
