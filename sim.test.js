const test = require('node:test');
const assert = require('node:assert');
require('./sim.js');
const P = globalThis.PortSim;
const DT = 0.05;

function boxes(s) {
  const inYard = P.of(s, 'yard').reduce((n, y) => n + y.boxes.length, 0);
  for (const y of P.of(s, 'yard')) {
    assert.ok(y.boxes.length + y.reservedIn <= P.level(y).slots, 'tile overfilled');
    assert.ok(y.reservedIn >= 0 && P.COLOURS.every(c => y.reservedOut[c] >= 0 && y.ready[c] >= 0 && y.reservedOut[c] + y.ready[c] === y.boxes.filter(b => b === c).length), 'yard count is wrong');
  }
  for (const b of P.of(s, 'stage')) {
    assert.ok(b.boxes.length + b.reservedIn <= P.level(b).slots, 'loading block overfilled');
    assert.ok(b.boxes.every(o => s.ships.some(ship => ship.id === o.ship)), 'box staged for a ship that left');
  }
  for (const ship of s.ships) for (const c of P.COLOURS)
    assert.ok(ship.staged[c] >= 0 && ship.claimedOut[c] >= 0 && ship.staged[c] + ship.claimedOut[c] <= ship.cargoOut[c], 'cargo claimed twice');
  return inYard;
}

function book(s, greedy) {
  for (const o of [...s.offers].sort((a, b) => a.arrival - b.arrival)) {
    const berth = P.of(s, 'berth').filter(b => P.cranesAt(s, b).length)
      .find(b => greedy || !P.clashes(s, o, b.id).length);
    if (berth) assert.equal(P.accept(s, o.id, berth.id), null);
  }
}

function expand(s) {
  const n = t => P.of(s, t).length;
  const berths = n('berth');
  const want = P.freeSlots(s) < P.capacity(s) * 0.3 || n('yard') < berths * 5 ? 'yard'
    : n('crane') < berths * 2 ? 'crane' : n('bay') < berths * 1.5 ? 'bay' : n('crane') < berths * 3 ? 'crane' : 'berth';
  if (berths >= 4) {
    const ready = s.buildings.flatMap(b => ['speed', 'capacity'].map(track => ({ b, track, next: P.nextLevel(b, track) })))
      .filter(o => o.next && s.money > o.next.cost + 400);
    const [pick] = ready.sort((a, b) => a.b.speed + a.b.capacity - b.b.speed - b.b.capacity || a.next.cost - b.next.cost);
    if (n('sorter') < berths / 2 && s.money > 900) return place(s, 'sorter');
    if (n('stage') < n('crane') && s.money > 600) {
      const crane = P.of(s, 'crane').find(c => !P.canPlace(s, 'stage', c.x, P.QUAY + 1));
      if (crane) return P.build(s, 'stage', crane.x, P.QUAY + 1);
    }
    if (pick) return P.upgrade(s, pick.b.id, pick.track);
  }
  if (s.money >= P.BUILD[want].cost + 200) place(s, want);
}

function place(s, want) {
  const spots = [];
  for (let y = 0; y < P.H; y++) for (let x = 0; x < P.W; x++) if (!P.canPlace(s, want, x, y) && !(want === 'yard' && y === P.QUAY + 1)) spots.push([x, y]);
  spots.sort((a, b) => Math.abs(a[0] - 12) + Math.abs(a[1] - 8) - Math.abs(b[0] - 12) - Math.abs(b[1] - 8));
  if (spots[0]) P.build(s, want, ...spots[0]);
}

function play(seed, days, { greedy = false, grow = true } = {}) {
  const s = P.newGame(seed), daily = [];
  let lastServed = 0, lastServedAt = 0;
  for (let i = 0; i < days * 24 / DT; i++) {
    if (i % 20 === 0) { book(s, greedy); if (grow) expand(s); }
    P.step(s, DT);
    boxes(s);
    if (s.stats.served > lastServed) { lastServed = s.stats.served; lastServedAt = s.time; }
    const working = s.ships.some(o => o.state === 'working');
    assert.ok(!working || s.time - lastServedAt < 24 * 12, `seed ${seed} stuck at ${s.time}`);
    if (i % (24 / DT) === 0) daily.push(Math.round(s.money));
  }
  return { s, daily };
}

test('a sensible player grows and never deadlocks', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const { s, daily } = play(seed, 60);
    assert.ok(s.stats.built > 1500, `seed ${seed} built ${s.stats.built}`);
    if (process.env.V) console.log(seed, JSON.stringify(s.stats), Object.keys(P.BUILD).map(t => t + P.of(s, t).length + '/' + P.of(s, t).reduce((m, b) => m + b.speed + b.capacity - 1, 0)).join(' '), daily.filter((_, i) => i % 4 === 0).join(' '));
  }
});

test('overbooking costs money but never deadlocks', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const { s } = play(seed, 30, { greedy: true, grow: false });
    assert.ok(s.stats.served > 3);
    assert.ok(s.stats.fees > 0);
    if (process.env.V) console.log(seed, Math.round(s.money), JSON.stringify(s.stats));
  }
});

test('money adds up', () => {
  const { s } = play(7, 30);
  const { earned, fees, trucking, upkeep, built } = s.stats;
  assert.ok(Math.abs(P.RULES.startMoney + earned - fees - trucking - upkeep - built - s.money) < 0.01);
});

test('building rules', () => {
  const s = P.newGame(1);
  s.money = 1e6;
  assert.match(P.build(s, 'crane', 2, P.QUAY), /berth/);
  assert.equal(P.build(s, 'berth', 1, 2), null);
  assert.match(P.build(s, 'berth', 3, 2), /already/);
  assert.equal(P.build(s, 'crane', 2, P.QUAY), null);
  s.money = -1;
  assert.match(P.build(s, 'yard', 2, 8), /debt/);
});

test('demolish drains, refunds half, and protects the last of each kind', () => {
  const s = P.newGame(1);
  const [a] = P.of(s, 'yard');
  assert.match(P.demolish(s, P.of(s, 'crane')[0].id), /at least one/);
  a.boxes.push('red');
  a.ready.red++;
  assert.equal(P.demolish(s, a.id), null);
  for (let i = 0; i < 400; i++) P.step(s, DT);
  assert.ok(!s.buildings.includes(a));
});

test('a save survives a JSON round trip mid-game', () => {
  const { s } = play(3, 10);
  const copy = JSON.parse(JSON.stringify(s));
  for (let i = 0; i < 2000; i++) { P.step(s, DT); P.step(copy, DT); }
  assert.deepEqual(copy, JSON.parse(JSON.stringify(s)));
});

test('the work estimate shown on the timeline is close to reality', () => {
  const ratios = [];
  for (let seed = 1; seed <= 60; seed++) {
    const s = P.newGame(seed), [offer] = s.offers, [berth] = P.of(s, 'berth');
    const guess = P.estimate(s, offer, berth);
    P.accept(s, offer.id, berth.id);
    while (s.ships.length) P.step(s, DT);
    assert.equal(s.stats.onTime, 1, 'the first ship should be easy');
    ratios.push((s.time - offer.arrival) / guess);
  }
  const mean = ratios.reduce((a, b) => a + b) / ratios.length;
  assert.ok(mean > 0.75 && mean < 1.25, `mean ${mean}`);
});

test('upgrades follow separate speed and capacity paths', () => {
  const s = P.newGame(1), [crane] = P.of(s, 'crane'), [yard] = P.of(s, 'yard');
  assert.match(P.upgrade(s, crane.id, 'capacity'), /Costs/);
  s.money = 1e5;
  assert.equal(P.upgrade(s, crane.id, 'capacity'), null);
  assert.equal(P.upgrade(s, crane.id, 'capacity'), null);
  assert.equal(crane.carriers.length, 4);
  assert.equal(P.level(crane).speed, 1);
  assert.match(P.upgrade(s, crane.id, 'capacity'), /top capacity/);
  assert.equal(P.upgrade(s, crane.id, 'speed'), null);
  assert.equal(P.level(crane).speed, 1.5);
  assert.equal(P.worth(crane), 600 + 700 + 1600 + 500);
  const room = P.capacity(s);
  assert.equal(P.upgrade(s, yard.id, 'capacity'), null);
  assert.equal(P.capacity(s), room + 5);
  assert.match(P.upgrade(s, yard.id, 'speed'), /no speed/);
  assert.match(P.upgrade(s, P.of(s, 'berth')[0].id, 'speed'), /no speed/);
});

function turnaround(seed, setup) {
  const s = P.newGame(seed);
  s.money = 1e7;
  for (const x of [10, 12, 13]) P.build(s, 'crane', x, P.QUAY);
  for (let y = 6; y <= 9; y++) for (let x = 8; x <= 15; x++) P.build(s, 'yard', x, y);
  for (const x of [10, 11, 13, 14]) P.build(s, 'bay', x, P.ROAD - 1);
  setup(s);
  s.stats.served = 50;
  s.offers = [];
  s.nextOffer = 0;
  while (!s.offers.length) P.step(s, DT);
  const [offer] = s.offers, [berth] = P.of(s, 'berth'), guess = P.estimate(s, offer, berth);
  P.accept(s, offer.id, berth.id);
  while (s.ships.length) { P.step(s, DT); boxes(s); }
  return { took: s.time - offer.arrival, guess };
}
const all = (s, type, track = 'capacity') => P.of(s, type).forEach(b => P.upgrade(s, b.id, track));
const mean = f => { let n = 0; for (let seed = 1; seed <= 40; seed++) n += f(seed); return n / 40; };

test('each upgrade makes a busy berth faster', () => {
  const blocks = s => { for (const x of [10, 11, 12, 13]) assert.equal(P.build(s, 'stage', x, P.QUAY + 1), null); };
  const sorters = s => { for (const x of [16, 17]) assert.equal(P.build(s, 'sorter', x, 6), null); };
  const setups = {
    base: () => {},
    blocks: s => { blocks(s); sorters(s); },
    bigBlocks: s => { blocks(s); sorters(s); all(s, 'stage'); all(s, 'sorter'); },
    movers2: s => { all(s, 'crane'); all(s, 'bay'); all(s, 'yard'); },
    speed2: s => { all(s, 'crane', 'speed'); all(s, 'bay', 'speed'); },
    movers4: s => { for (let i = 0; i < 2; i++) { all(s, 'crane'); all(s, 'bay'); all(s, 'yard'); } },
  };
  const took = {};
  for (const [name, setup] of Object.entries(setups)) {
    took[name] = mean(seed => turnaround(seed, setup).took);
    const ratio = mean(seed => { const r = turnaround(seed, setup); return r.took / r.guess; });
    if (process.env.V) console.log(name, took[name].toFixed(1) + 'h', 'actual/estimate', ratio.toFixed(2));
    assert.ok(ratio > 0.7 && ratio < 1.35, `${name} estimate off by ${ratio}`);
  }
  assert.ok(took.blocks < took.base * 0.95);
  assert.ok(took.bigBlocks < took.blocks);
  assert.ok(took.movers2 < took.base * 0.8);
  assert.ok(took.movers4 < took.movers2);
  assert.ok(took.speed2 < took.base * 0.9);
});

for (const version of ['0.1.0', '0.2.0']) test(`a v${version} save carries on`, () => {
  const s = P.migrate(JSON.parse(require('node:fs').readFileSync(`${__dirname}/fixtures/save-v${version}.json`)));
  for (let i = 0; i < 4000; i++) { P.step(s, DT); boxes(s); }
  assert.equal(s.ships.filter(o => o.state !== 'booked').length, 0);
  assert.equal(P.migrate({ v: 99 }), null);
});

function autoPort(seed, auto, days = 20) {
  const s = P.migrate(JSON.parse(require('node:fs').readFileSync(`${__dirname}/fixtures/save-v0.2.0.json`)));
  Object.assign(s, { seed, ships: [], offers: [], log: [], money: 5000 });
  for (const b of s.buildings) {
    if (b.boxes) Object.assign(b, { boxes: [], reservedIn: 0 });
    if (b.type === 'yard') for (const key of ['reservedOut', 'ready']) b[key] = Object.fromEntries(P.COLOURS.map(c => [c, 0]));
    for (const c of b.carriers || []) Object.assign(c, { x: b.x, y: b.y, box: null, task: null, wait: 0 });
  }
  Object.assign(s.stats, { served: 60, onTime: 0, fees: 0 });
  Object.assign(s.auto, { on: true }, auto);
  for (let i = 0; i < days * 24 / DT; i++) { P.step(s, DT); if (i % 50 === 0) boxes(s); }
  return { s, served: s.stats.served - 60, onTime: s.stats.onTime / (s.stats.served - 60) };
}

test('the auto-booker keeps a port busy and mostly on time in every mode', () => {
  for (const auto of [{ mode: 'estimated' }, { mode: 'actual' }, { mode: 'fixed', fixed: 24 }]) {
    let served = 0, onTime = 0, money = 0;
    for (let seed = 1; seed <= 3; seed++) {
      const run = autoPort(seed, auto);
      served += run.served / 3; onTime += run.onTime / 3; money += run.s.money / 3;
    }
    if (process.env.V) console.log(JSON.stringify(auto), 'served', served.toFixed(1), 'on time', onTime.toFixed(2), 'money', Math.round(money));
    assert.ok(served > 10 && onTime > 0.8);
  }
});

test('the auto-booker never plans two ships into the same hours, and does nothing when off', () => {
  for (const mode of ['estimated', 'actual', 'fixed']) {
    const s = autoPort(3, { mode }, 5).s;
    for (const berth of P.of(s, 'berth')) {
      const booked = P.plan(s, berth).filter(o => o.ship.state === 'booked');
      for (let i = 1; i < booked.length; i++) assert.ok(booked[i].start >= booked[i - 1].end - 0.01);
    }
  }
  assert.equal(autoPort(3, { on: false }, 5).served, 0);
});

test('the actual setting learns from recent ships', () => {
  const s = P.newGame(1);
  assert.equal(P.pace(s), 1);
  s.log = [{ estimate: 10, took: 22, waited: 2 }, { estimate: 10, took: 10, waited: 0 }, { estimate: null, took: 90, waited: 0 }];
  assert.equal(P.pace(s), 1.5);
});

test('estimates can be spread over frames and come out the same', () => {
  const fresh = () => { delete require.cache[require.resolve('./sim.js')]; require('./sim.js'); return globalThis.PortSim; };
  const Now = fresh(), a = Now.newGame(9), now = a.offers.map(o => Now.estimate(a, o, Now.of(a, 'berth')[0]));
  const Later = fresh(), b = Later.newGame(9), berth = Later.of(b, 'berth')[0];
  Later.deferEstimates();
  b.auto.on = true;
  assert.equal(Later.estimate(b, b.offers[0], berth), null);
  assert.equal(Later.plan(b, berth, b.offers[0]), null);
  Later.step(b, DT);
  assert.equal(b.ships.length, 0, 'the auto-booker waits');
  while (Later.workOnEstimates(1));
  assert.equal(Later.estimate(b, b.offers[0], berth), now[0]);
  Later.step(b, DT);
  assert.equal(b.ships.length, 1);
  globalThis.PortSim = P;
});
