const test = require('node:test');
const assert = require('node:assert');
require('./data.js');
const { GOODS, RECIPES, BUILDINGS, UPGRADES, CUSTOMERS, RULES, QUAY, OUTPOSTS, TOWNS, VESSELS } = globalThis.PortData;
// A chain that only exists here, to prove new ones need data and no code.
GOODS.cloth = { name: 'cloth', buy: 30, lead: 96, trust: 0 };
GOODS.sail = { name: 'sails', price: 100, trust: 99, contract: 10 };
RECIPES.sail = { in: { lumber: 2, cloth: 1 }, out: { sail: 1 }, hours: 3 };
BUILDINGS.loft = { name: 'Sail loft', zone: 'land', w: 2, h: 3, cost: 2000, upkeep: 30, recipe: 'sail', trust: 0 };
CUSTOMERS.sail = ['Test Sails'];
require('./sim.js');
const P = globalThis.PortSim;
const DT = 0.05;
// A port with nothing built beyond the basics and nothing going on.
function bare(seed) {
  const g = P.newGame(seed), [port] = g.ports;
  Object.assign(g, { money: 2500, contracts: [] });
  port.ships = [];
  port.buildings = port.buildings.filter(b => b.type !== 'sawmill' && !(b.type === 'yard' && (b.x < 10 || b.x > 15)));
  for (const y of P.of(port, 'yard')) y.boxes = [];
  return g;
}

function check(g) {
  for (const port of g.ports) checkPort(port);
  for (const v of g.fleet) assert.ok(Object.values(v.hold).every(n => n >= 0) && Object.values(v.hold).reduce((a, b) => a + b, 0) <= VESSELS[v.type].holds, 'own ship overfilled');
  for (const k in OUTPOSTS) assert.ok(g.outposts[k] >= 0 && g.outposts[k] <= OUTPOSTS[k].holds);
}
function checkPort(port) {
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
  for (const ship of port.ships) {
    assert.ok(ship.left >= 0 && ship.staged >= 0);
    const tagged = port.buildings.reduce((n, b) => n + (b.boxes || []).filter(o => o.ship === ship.id).length, 0);
    assert.equal(ship.staged, tagged + port.movers.filter(m => m.task?.owner === ship.id).length, 'staged boxes do not add up');
  }
}
const balance = ({ stats: s }, start = RULES.startMoney) => start + s.sales + s.contracts + s.refunds + s.loans - s.repaid - s.goods - s.shipping - s.upkeep - s.built - s.penalties;
const run = (g, hours, each) => { for (let i = 0; i < hours / DT; i++) { if (each && i % 20 === 0) each(g); P.step(g, DT); if (i % 10 === 0) check(g); } };

function tryBuild(g, type, near) {
  const spots = [];
  for (let y = 0; y < 14; y++) for (let x = 0; x < 24; x++)
    if (!(type !== 'stage' && y === QUAY + 1) && !P.canPlace(g, g.ports[0], type, x, y)) spots.push([x, y]);
  spots.sort((a, b) => Math.abs(a[0] - near[0]) + Math.abs(a[1] - near[1]) - Math.abs(b[0] - near[0]) - Math.abs(b[1] - near[1]));
  return spots[0] ? P.build(g, g.ports[0], type, ...spots[0]) : 'no room';
}

// Follows the plan the game shows, as a careful player would.
function planner(g) {
  const port = g.ports[0], berths = P.of(port, 'berth').filter(b => P.cranesAt(port, b).length), n = type => P.of(port, type).length;
  const soonest = (from, qty) => berths.map(b => ({ arrival: P.nextFree(port, b, from, P.slotFor(port, b, qty)), berth: b.id })).sort((a, b) => a.arrival - b.arrival)[0];
  const arrives = good => Math.max(0, ...port.ships.filter(o => o.kind === 'in' && o.good === good).map(o => o.arrival + o.slot));
  if (!n('sawmill')) tryBuild(g, 'sawmill', [11, 9]);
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
    const near = wish === 'crane' ? [P.of(port, 'berth').find(b => P.cranesAt(port, b).length < 2)?.x ?? 12, QUAY] : [12, 8];
    if (!tryBuild(g, wish, near)) g.log = (g.log || '') + `${wish}@${Math.round(g.time / 24)} `;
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
  assert.equal(P.build(g, port, 'sawmill', 8, 9), null);
  assert.equal(P.build(g, port, 'loft', 14, 9), null);
  const [berth] = P.of(port, 'berth');
  P.order(g, port, { good: 'log', qty: 8, arrival: 72, berth: berth.id });
  P.order(g, port, { good: 'cloth', qty: 6, arrival: 100, berth: berth.id });
  port.market.lumber.sell = false;
  run(g, 200);
  assert.ok(g.stats.sales > 6 * 60, `sold ${g.stats.sales}`);
});

test('removing a busy building finishes its work and refunds half', () => {
  const g = bare(9), port = g.ports[0];
  assert.match(P.demolish(g, port, P.of(port, 'crane')[0].id), /at least one/);
  P.build(g, port, 'sawmill', 11, 9);
  const mill = P.of(port, 'sawmill')[0];
  P.of(port, 'yard')[0].boxes.push({ good: 'log', born: 0 }, { good: 'log', born: 0 });
  run(g, 1);
  assert.equal(P.demolish(g, port, mill.id), null);
  run(g, 20);
  assert.equal(P.of(port, 'sawmill').length, 0);
  assert.equal(g.stats.refunds, 400);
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
  for (const x of [2, 3, 4]) assert.equal(P.build(g, port, 'office', x, 9), null);
  assert.match(P.build(g, port, 'office', 5, 9), /at most/);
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
  assert.equal(P.build(g, port, 'depot', 3, 9), null);
  assert.equal(P.buyMover(g, port), null);
  assert.match(P.demolish(g, port, P.of(port, 'depot')[1].id), /movers/);
  assert.equal(P.sellMover(g, port), null);
  assert.equal(port.movers.length, 4);
  run(g, 24);
});

test('what movers do first is up to the player', () => {
  const sold = first => {
    const g = bare(20), port = g.ports[0];
    P.build(g, port, 'sawmill', 11, 9);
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

test('saves from earlier versions are left alone', () => { assert.equal(P.load({ v: 4 }), null); });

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
      const moving = port.movers.filter(m => m.task?.good === good && m.task.to.type !== 'bay').length;
      assert.equal(t.have, boxes + inside + moving, good);
    }
  });
});

test('the workshop gets the lumber its contract was given, ahead of less urgent lumber contracts', () => {
  const g = bare(26), port = g.ports[0];
  Object.assign(g, { money: 1e5, bestTrust: 9, nextEvent: Infinity });
  for (const x of [2, 3, 4, 5, 6, 7, 8, 9, 16, 17, 18, 19, 20, 21]) assert.equal(P.build(g, port, 'yard', x, 7), null);
  assert.equal(P.build(g, port, 'workshop', 14, 9), null);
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
  for (let x = 0; x < 24; x++) if (!P.canPlace(g, port, 'yard', x, 6)) P.build(g, port, 'yard', x, 6);
  types.forEach((type, i) => assert.equal(P.build(g, port, type, [14, 17, 20, 3, 6][i], 9), null, type));
  return g;
}
const fill = (b, good, n, born = 0) => { for (let i = 0; i < n; i++) b.boxes.push({ good, born }); };

test('anything that goes on land can also go beside the road', () => {
  const g = rich(30), port = g.ports[0];
  assert.equal(P.canPlace(g, port, 'workshop', 16, 11), null);
  assert.ok(P.canPlace(g, port, 'workshop', 16, 12));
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
      tryBuild(g, ['shed', 'cold', 'buyer', 'booker'][roll(4)], [roll(24), 10]);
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
  assert.equal(P.build(g, port, 'berth', 16, QUAY - 2), null);
  const own = P.of(port, 'berth')[1];
  assert.match(P.setBooker(g, port, booker.id, { berth: own.id }), /no crane/);
  assert.equal(P.build(g, port, 'crane', 17, QUAY), null);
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

test('a v0.5 game carries on', () => {
  const g = P.newGame(45);
  run(g, 24 * 10, planner);
  const old = JSON.parse(JSON.stringify(g));
  old.v = 5;
  const now = P.load(old);
  assert.equal(now.v, 8);
  run(now, 24 * 10, planner);
});

test('busyness is kept for each of the last 120 hours', () => {
  const g = P.newGame(46), port = g.ports[0];
  delete port.used;
  delete port.hour;
  run(g, 24 * 7, planner);
  assert.equal(port.used.length, 120);
  assert.ok(port.used.every(n => n >= 0 && n <= 100) && port.used.some(n => n > 0));
});

// A quiet port with yards, movers and some trust, and a ship of its own.
function owner(seed, trust = 30) {
  const g = bare(seed), [port] = g.ports;
  Object.assign(g, { money: 60000, trust, bestTrust: trust, offers: [] });
  for (let i = 0; i < 12; i++) tryBuild(g, 'yard', [12, 7]);
  assert.equal(P.buyVessel(g, 'freighter', 'harwick'), null);
  return [g, port, g.fleet[0]];
}

test('an own ship fetches from an outpost, and every box is paid for and delivered', () => {
  const [g, port, ship] = owner(41);
  P.trade(port, 'log').sell = false;
  assert.equal(P.setRoute(g, ship.id, [{ at: 'pinewood' }, { at: 'harwick' }], false), null);
  const goods = g.stats.goods, whole = P.outpostCost('pinewood', g.outposts.pinewood, 36);
  let most = 0;
  run(g, 120, () => { most = Math.max(most, ship.hold.log || 0); });
  assert.equal(most, 36);
  assert.equal(g.stats.goods - goods, whole);
  assert.ok(whole < 36 * GOODS.log.buy * RULES.markup, 'cheaper than ordering');
  assert.equal(P.stock(port, 'log'), 36);
  assert.equal(ship.state, 'idle');
  assert.equal(g.stats.penalties, 0);
});

test('a ship says why it bought less than asked', () => {
  const [g, , ship] = owner(42);
  g.outposts.pinewood = 5;
  P.setRoute(g, ship.id, [{ at: 'pinewood' }, { at: 'harwick' }], true);
  run(g, 30);
  assert.equal(ship.short?.why, 'stock');
  assert.equal(ship.short.at, 'pinewood');
});

test('routes that cannot work are refused', () => {
  const [g, , ship] = owner(43);
  for (const route of [[{ at: 'harwick' }], [{ at: 'harwick' }, { at: 'harwick' }], [{ at: 'harwick', good: 'sushi' }, { at: 'coldbay' }], [{ at: 'pinewood' }, { at: 'gullrock' }]])
    assert.ok(P.setRoute(g, ship.id, route, true), JSON.stringify(route));
});

test('opening a port spends trust and keeps what it unlocked', () => {
  const [g] = owner(44, 39);
  assert.ok(P.openPort(g, 'coldbay'));
  g.trust = g.bestTrust = 45;
  assert.equal(P.openPort(g, 'coldbay'), null);
  assert.equal(g.trust, 5);
  assert.ok(P.unlocked(g, VESSELS.carrier));
  assert.ok(P.openPort(g, 'coldbay'), 'only once');
  assert.equal(g.ports.length, 2);
  run(g, 48);
});

test('goods go from one port to another, leaving what Keep holds back', () => {
  const [g, port, ship] = owner(45, 60);
  P.openPort(g, 'coldbay');
  const far = g.ports[1], yards = P.of(port, 'yard');
  for (const y of yards) y.boxes = [];
  for (let i = 0; i < 24; i++) yards[i >> 2].boxes.push({ good: 'lumber', at: g.time });
  P.trade(port, 'lumber').keep = 10;
  for (const p of g.ports) P.trade(p, 'lumber').sell = false;
  assert.equal(P.setRoute(g, ship.id, [{ at: 'harwick', good: 'lumber' }, { at: 'coldbay' }], false), null);
  run(g, 120);
  assert.equal(P.stock(port, 'lumber'), 10);
  assert.equal(P.stock(far, 'lumber'), 14);
});

test('a town pays more for what it wants, half for what it does not, and grows', () => {
  const [g] = owner(46, 90);
  P.openPort(g, 'coldbay');
  const [home, cold] = g.ports;
  assert.ok(P.want(cold, 'lumber') > P.want(home, 'lumber'));
  assert.equal(P.want(cold, 'sushi'), RULES.unwanted);
  assert.ok(!P.unlocked(g, BUILDINGS.cannery));
  cold.growth = TOWNS[1].at;
  assert.equal(P.townLevel(cold), 2);
  assert.ok(P.unlocked(g, BUILDINGS.cannery));
  assert.ok(!P.unlocked(g, BUILDINGS.joiner));
});

test('a v0.7 game carries on', () => {
  const g = P.newGame(47);
  run(g, 24 * 12, planner);
  const old = JSON.parse(JSON.stringify(g));
  old.v = 7;
  for (const k of ['fleet', 'outposts']) delete old[k];
  for (const k of ['site', 'name', 'growth']) delete old.ports[0][k];
  for (const o of [...old.offers, ...old.contracts]) delete o.port;
  const now = P.load(old);
  assert.equal(now.v, 8);
  assert.equal(now.money, g.money);
  assert.deepEqual(now.fleet, []);
  assert.equal(now.ports[0].site, 'harwick');
  run(now, 240, planner);
  assert.ok(now.stats.contracts >= g.stats.contracts);
});

test('three ports and a fleet survive random play, and a saved game plays on the same', () => {
  let n = 7;
  const r = k => (n = n * 16807 % 2147483647) % k, pick = a => a[r(a.length)];
  for (const seed of [51, 52, 53]) {
    const g = P.newGame(seed);
    Object.assign(g, { money: 150000, trust: 140, bestTrust: 140 });
    P.openPort(g, 'coldbay'); P.openPort(g, 'sunmere');
    for (const p of g.ports) p.growth = 70000;
    const start = g.money - balance(g, 0), places = ['harwick', 'coldbay', 'sunmere', ...Object.keys(OUTPOSTS)];
    const mess = () => {
      const port = pick(g.ports), v = pick(g.fleet);
      const act = r(12);
      if (act < 4) P.build(g, port, pick(Object.keys(BUILDINGS)), r(24), r(14));
      else if (act === 4 && g.fleet.length < 8) P.buyVessel(g, pick(Object.keys(VESSELS)), pick(['harwick', 'coldbay', 'sunmere']));
      else if (act < 7 && v) P.setRoute(g, v.id, Array.from({ length: 2 + r(4) }, () => ({ at: pick(places), good: pick([null, 'lumber', 'sushi', 'furniture', 'tins', 'log']), part: pick([1, 0.5, 0.25]) })), r(4) > 0);
      else if (act === 7 && v) r(3) ? P.stopVessel(g, v.id) : P.sellVessel(g, v.id);
      else if (act === 8 && g.offers.length) { const o = pick(g.offers); P.acceptContract(g, g.ports.find(p => p.id === o.port), o.id); }
      else if (act === 9) P.trade(port, pick(Object.keys(GOODS))).keep = r(30);
      else if (act === 10) P.buyMover(g, port);
      else if (port.buildings.length > 20) P.demolish(g, port, pick(port.buildings).id);
    };
    run(g, 24 * 25, mess);
    assert.ok(Math.abs(balance(g, 0) + start - g.money) < 1, 'money does not add up');
    const back = P.load(JSON.parse(JSON.stringify(g)));
    run(g, 72); run(back, 72);
    assert.equal(JSON.stringify(back), JSON.stringify(g));
  }
});
