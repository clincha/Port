const test = require('node:test');
const assert = require('node:assert');
require('./sim.js');
const P = globalThis.PortSim;
const DT = 0.05;

function boxes(s) {
  const inYard = P.of(s, 'yard').reduce((n, y) => n + y.boxes.length, 0);
  for (const y of P.of(s, 'yard')) {
    assert.ok(y.boxes.length + y.reservedIn <= P.YARD_SLOTS, 'tile overfilled');
    assert.ok(y.reservedIn >= 0 && Object.values(y.reservedOut).every(n => n >= 0));
  }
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
  if (s.money < P.BUILD[want].cost + 200) return;
  const spots = [];
  for (let y = 0; y < P.H; y++) for (let x = 0; x < P.W; x++) if (!P.canPlace(s, want, x, y)) spots.push([x, y]);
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
    const { s, daily } = play(seed, 40);
    assert.ok(s.stats.built > 1500, `seed ${seed} built ${s.stats.built}`);
    if (process.env.V) console.log(seed, JSON.stringify(s.stats), Object.keys(P.BUILD).map(t => t + P.of(s, t).length).join(' '), daily.filter((_, i) => i % 4 === 0).join(' '));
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
