const test = require('node:test');
const assert = require('node:assert');
require('./data.js');
const { GOODS, RECIPES, BUILDINGS, CUSTOMERS, RULES, QUAY } = globalThis.PortData;
// A chain that only exists here, to prove new ones need data and no code.
GOODS.steel = { name: 'steel', buy: 30, lead: 96, trust: 0 };
GOODS.chair = { name: 'chairs', price: 70, trust: 99, contract: 10 };
RECIPES.chair = { in: { lumber: 2, steel: 1 }, out: { chair: 1 }, hours: 3 };
BUILDINGS.workshop = { name: 'Workshop', zone: 'land', w: 2, h: 3, cost: 2000, upkeep: 30, movers: 2, recipe: 'chair', trust: 0 };
CUSTOMERS.chair = ['Test Chairs'];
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
  const port = g.ports[0];
  for (const b of port.buildings) {
    if (b.boxes) assert.ok(b.reservedIn >= 0 && b.boxes.length + b.reservedIn <= BUILDINGS[b.type].slots, `${b.type} overfilled`);
    for (const o of [b.input, b.output, b.coming]) if (o) assert.ok(Object.values(o).every(n => n >= 0));
  }
  const heading = {};
  for (const b of port.buildings) for (const m of b.movers || []) if (m.task) {
    const end = m.task.to.id;
    heading[end] = (heading[end] || 0) + 1;
    assert.ok(P.byId(port, end), 'mover heading to a building that has gone');
  }
  for (const b of port.buildings) if (b.boxes) assert.equal(b.reservedIn, heading[b.id] || 0, 'reserved space does not match movers');
  for (const ship of port.ships) {
    assert.ok(ship.left >= 0 && ship.staged >= 0 && ship.busy >= 0);
    const tagged = P.of(port, 'stage').reduce((n, b) => n + b.boxes.filter(o => o.ship === ship.id && !o.taken).length, 0);
    const moving = port.buildings.reduce((n, b) => n + (b.movers || []).filter(m => m.task?.owner === ship.id).length, 0);
    assert.equal(ship.staged, tagged + moving, 'staged boxes do not add up');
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
  if (!n('sawmill')) tryBuild(g, 'sawmill', [11, 9]);
  if (g.contracts.length < P.contractSlots(port)) {
    const promised = g.contracts.reduce((n, c) => n + c.qty, 0);
    const offers = g.offers.filter(o => P.factories(port, o.good).length && o.qty + promised < P.capacity(port) * 0.85 && (!g.contracts.length || P.costToMake(o.good, o.qty) + 150 < g.money)).sort((a, b) => b.pay - a.pay);
    if (offers[0]) P.acceptContract(g, port, offers[0].id);
  }
  for (const { contract: c, ...p } of P.plans(g, port)) {
    for (const i of p.inputs) if (i.short) {
      const qty = Math.min(RULES.maxShip, Math.max(RULES.minShip, i.short)), early = g.time + GOODS[i.good].lead;
      P.order(g, port, { good: i.good, qty, ...soonest(GOODS[i.good].fresh ? Math.max(early, Math.min(i.arriveBy, g.time + 110)) : early, qty) });
      break;
    }
    if (!p.ship && p.inputs.every(i => !i.short && !i.coming)) P.bookCollection(g, port, { contract: c.id, ...soonest(g.time + Math.max(RULES.collectLead, p.make), c.qty) });
  }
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
  const plan = [['crane', 2], ['yard', 10], ['kitchen', 1], ['yard', 14], ['berth', 2], ['crane', 3], ['office', 1], ['crane', 4], ['yard', 18], ['stage', 2], ['sorter', 1], ['office', 2], ['yard', 24], ['bay', 2]];
  const wish = plan.find(([type, count]) => n(type) < count && g.bestTrust >= (BUILDINGS[type].trust || 0))?.[0];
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
  port.market.log = { level: 1, sell: true, keep: 0 };
  assert.equal(P.order(g, port, { good: 'log', qty: 8, arrival: 72, berth: berth.id, every: 48 }), null);
  assert.equal(port.ships.length, 1);
  run(g, 72 + 48 * 3 + 20);
  assert.equal(g.stats.goods / (GOODS.log.buy * 8), 5);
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
  assert.equal(P.build(g, port, 'workshop', 14, 9), null);
  port.market.lumber = { level: 1, sell: false, keep: 0 };
  const [berth] = P.of(port, 'berth');
  P.order(g, port, { good: 'log', qty: 8, arrival: 72, berth: berth.id });
  P.order(g, port, { good: 'steel', qty: 6, arrival: 100, berth: berth.id });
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

test('saves from v0.4.0 carry on', () => {
  const old = JSON.parse(JSON.stringify(P.newGame(18)));
  delete old.ports[0].recent;
  for (const b of old.ports[0].buildings) delete b.only;
  run(P.load(old), 48);
});
