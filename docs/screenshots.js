// Usage: node docs/screenshots.js v0.9.0 [path to chromium]. Needs playwright.
const { mkdirSync } = require('node:fs');
const { chromium } = require('playwright');
require('../data.js');
require('../sim.js');
const P = globalThis.PortSim, { QUAY } = globalThis.PortData;
const [version, executablePath] = process.argv.slice(2);
const out = `${__dirname}/images/${version}/`, page = `file://${__dirname}/../index.html`;
mkdirSync(out, { recursive: true });

function busyPort() {
  const g = P.newGame(5), port = g.ports[0];
  while (g.time < 48) P.step(g, 0.05);
  Object.assign(g, { time: 0, money: 30000, trust: 12, bestTrust: 12, offers: [] });
  const add = (type, ...spots) => { for (const [x, y] of spots) { const err = P.build(g, port, type, x, y); if (err) throw Error(`${type} ${x},${y}: ${err}`); } };
  add('berth', [15, QUAY - 2]);
  add('crane', [13, QUAY], [16, QUAY], [18, QUAY]);
  add('stage', [16, 5], [18, 5]);
  add('yard', [10, 6], [11, 6], [12, 6], [13, 6], [14, 6], [15, 6], [16, 6], [17, 6], [18, 6], [18, 7]);
  add('office', [6, 9]);
  add('kitchen', [16, 9]);
  add('depot', [9, 9]);
  add('workshop', [18, 9]);
  for (let i = 0; i < 4; i++) P.buyMover(g, port);
  add('bay', [15, 12]);
  add('shed', [20, 6]);
  add('cold', [20, 9]);
  add('buyer', [7, 9]);
  const upgrade = (type, key, n = 1) => P.of(port, type).slice(0, n).forEach(b => { const err = P.upgrade(g, port, b.id, key); if (err) throw Error(err); });
  upgrade('yard', 'stacked', 6);
  upgrade('sawmill', 'quick');
  upgrade('crane', 'wide', 2);
  Object.assign(P.trade(port, 'log'), { keep: 12 });
  Object.assign(P.trade(port, 'lumber'), { most: 40 });
  const [one, two] = P.of(port, 'berth');
  const order = (good, qty, arrival, berth, every) => { const err = P.order(g, port, { good, qty, arrival, berth: berth.id, every }); if (err) throw Error(err); };
  order('log', 20, 72, one, 72);
  order('rice', 18, 110, two);
  order('fish', 18, 126, two);
  while (g.time < 100) P.step(g, 0.05);
  const offer = g.offers.find(o => o.good === 'sushi') || Object.assign(g.offers[0], { good: 'sushi', customer: 'Harbour Grill' });
  Object.assign(offer, { qty: 36, pay: 1930 });
  P.acceptContract(g, port, offer.id);
  P.bookCollection(g, port, { contract: offer.id, berth: two.id, arrival: 145 });
  while (g.time < 147) P.step(g, 0.05);
  g.customers = { 'Hollis & Sons Builders': { standing: 5, done: 5, away: 0 }, 'Harbour Grill': { standing: 2, done: 2, away: 0 } };
  g.offers = g.offers.filter(o => !o.rush);
  g.offers.push({ id: g.nextId++, good: 'lumber', qty: 12, customer: 'Hollis & Sons Builders', rush: true, hours: 66, pay: 670, expires: g.time + 14 });
  port.passing = { good: 'steel', qty: 16, cost: 265, expires: g.time + 12 };
  Object.assign(g, { money: 2140, events: [], nextEvent: g.time + 48 });
  return g;
}

(async () => {
  const browser = await chromium.launch({ executablePath });
  const open = async (options, save) => {
    const context = await browser.newContext({ deviceScaleFactor: 2, ...options });
    if (save) await context.addInitScript(s => localStorage.setItem('port-8', s), JSON.stringify(save));
    const tab = await context.newPage();
    tab.on('pageerror', e => { throw e; });
    await tab.goto(page);
    return tab;
  };
  const shot = (tab, name) => tab.waitForTimeout(500).then(() => tab.screenshot({ path: `${out}${name}.png` }));
  const desktop = { viewport: { width: 1360, height: 860 } };

  const fresh = await open(desktop);
  await fresh.click('[data-fold]');
  await shot(fresh, 'contract');
  await fresh.click('#tabs [data-tab=ships]');
  await shot(fresh, 'ordering');

  const busy = await open(desktop, busyPort());
  await busy.click('[data-speed="1"]');
  await busy.waitForTimeout(2500);
  await busy.click('[data-speed="0"]');
  await shot(busy, 'busy-port');
  await busy.locator('#berths').screenshot({ path: `${out}timetable.png` });
  await busy.click('#tabs [data-tab=movers]');
  await busy.waitForTimeout(400);
  await busy.locator('#movers').screenshot({ path: `${out}movers.png` });
  await busy.click('#tabs [data-tab=stock]');
  await busy.waitForTimeout(400);
  const stock = await busy.locator('#stock').boundingBox(), recipes = await busy.locator('#recipes').boundingBox();
  await busy.screenshot({ path: `${out}stock.png`, clip: { ...stock, height: recipes.y - stock.y } });

  await busy.click('#tabs [data-tab=build]');
  await busy.waitForTimeout(400);
  await busy.locator('#tools').screenshot({ path: `${out}build.png` });
  await busy.click('[data-tool=upgrade]');
  const map = await busy.locator('#map').boundingBox();
  await busy.mouse.click(map.x + map.width * 17 / 24, map.y + map.height * 10 / 14);
  await busy.waitForTimeout(400);
  await busy.locator('#upgrade').screenshot({ path: `${out}upgrade.png` });

  const late = busyPort(), home = late.ports[0];
  late.money = 30000;
  const put = (type, x, y) => { const err = P.build(late, home, type, x, y); if (err) throw Error(`${type} ${x},${y}: ${err}`); };
  put('berth', 1, QUAY - 2);
  put('crane', 2, QUAY);
  put('berth', 20, QUAY - 2);
  put('crane', 21, QUAY);
  ['lumber', 'sushi'].forEach((good, i) => {
    put('booker', 4 + i, 9);
    const err = P.setBooker(late, home, P.of(home, 'booker')[i].id, { good, berth: P.of(home, 'berth')[2 + i].id });
    if (err) throw Error(err);
  });
  for (const good of ['log', 'lumber', 'rice', 'fish']) P.trade(home, good).keep = 20;
  for (let i = 0; i < 24 * 9 / 0.05; i++) P.step(late, 0.05);
  late.events = [];
  const booked = await open(desktop, late), plot = await booked.locator('#map').boundingBox();
  await booked.mouse.click(plot.x + plot.width * 4.5 / 24, plot.y + plot.height * 9.5 / 14);
  await shot(booked, 'booker');

  const trader = busyPort();
  Object.assign(trader, { money: 40000, trust: 70, bestTrust: 70 });
  const ok = err => { if (err) throw Error(err); };
  ok(P.openPort(trader, 'coldbay'));
  for (const type of ['freighter', 'coaster', 'coaster']) ok(P.buyVessel(trader, type, 'harwick'));
  const routes = [[{ at: 'pinewood' }, { at: 'harwick' }], [{ at: 'gullrock', part: 0.5 }, { at: 'meadows', part: 0.5 }, { at: 'harwick' }], [{ at: 'harwick', good: 'lumber' }, { at: 'coldbay' }]];
  routes.forEach((route, i) => ok(P.setRoute(trader, trader.fleet[i].id, route, true)));
  for (let i = 0; i < 24 / 0.05; i++) P.step(trader, 0.05);
  trader.events = [];
  const sea = await open(desktop, trader);
  await sea.click('#ports [data-tab=region]');
  await shot(sea, 'region');
  await sea.locator('[data-route]').nth(1).click();
  await shot(sea, 'route');

  const phone = await open({ viewport: { width: 412, height: 785 }, isMobile: true, hasTouch: true }, busyPort());
  await phone.click('[data-speed="1"]');
  await phone.waitForTimeout(2500);
  await shot(phone, 'phone');
  await browser.close();
})();
