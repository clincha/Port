// Usage: node docs/screenshots.js roads [path to chromium]. Needs playwright.
const { mkdirSync } = require('node:fs');
const { chromium } = require('playwright');
require('../data.js');
require('../roads.js');
require('../sim.js');
const P = globalThis.PortSim, R = globalThis.PortRoads, { W, H } = globalThis.PortData;
const [version, executablePath] = process.argv.slice(2);
const out = `${__dirname}/images/${version}/`, page = `file://${__dirname}/../index.html`;
mkdirSync(out, { recursive: true });
const must = err => { if (err) throw Error(err); };
const play = (g, until) => { while (g.time < until) P.step(g, 0.05); };

function busyPort() {
  const g = P.newGame(5), port = g.ports[0];
  play(g, 48);
  Object.assign(g, { time: 0, money: 30000, trust: 12, bestTrust: 12, offers: [] });
  const add = (type, ...spots) => { for (const [x, y] of spots) { const err = P.build(g, port, type, x, y); if (err) throw Error(`${type} ${x},${y}: ${err}`); } };
  P.layOut(g, port, { roads: [[16, 5, 27, 5], [27, 5, 27, 10], [16, 10, 27, 10], [5, 10, 5, 16], [16, 10, 16, 16], [27, 10, 27, 16], [5, 16, 27, 16]] });
  add('berth', [15, 2], [21, 2]);
  add('crane', [12, 4], [16, 4], [18, 4], [22, 4]);
  add('stage', [17, 4]);
  add('yard', ...[7, 8].flatMap(y => [18, 19, 20, 21, 22].map(x => [x, y])));
  add('kitchen', [13, 12]);
  add('workshop', [18, 12]);
  add('shed', [21, 12]);
  add('cold', [24, 12]);
  add('bay', [3, 13]);
  add('depot', [7, 15]);
  add('office', [30, 8]);
  add('buyer', [30, 10]);
  P.layOut(g, port, { stations: [[19, 6, 0], [22, 6, 0], [18, 9, 2], [21, 9, 2], [13, 11, 0], [14, 14, 2], [18, 11, 0], [19, 14, 2], [21, 11, 0], [22, 14, 2], [24, 11, 0], [25, 14, 2], [4, 13, 1]] });
  // Two squares deep, so the lower stations need a road of their own.
  P.layOut(g, port, { roads: [[5, 15, 6, 15], [13, 15, 26, 15], [16, 15, 16, 16], [13, 15, 13, 16]] });
  for (let i = 0; i < 4; i++) P.buyMover(g, port);
  const upgrade = (type, key, n = 1) => P.of(port, type).slice(0, n).forEach(b => must(P.upgrade(g, port, b.id, key)));
  upgrade('yard', 'stacked', 6);
  upgrade('sawmill', 'quick');
  upgrade('crane', 'wide', 2);
  Object.assign(P.trade(port, 'log'), { keep: 12 });
  Object.assign(P.trade(port, 'lumber'), { most: 40 });
  const [one, two] = P.of(port, 'berth');
  const order = (good, qty, arrival, berth, every) => must(P.order(g, port, { good, qty, arrival, berth: berth.id, every }));
  order('log', 20, 72, one, 72);
  order('rice', 18, 110, two);
  order('fish', 18, 126, two);
  play(g, 100);
  const offer = g.offers.find(o => o.good === 'sushi') || Object.assign(g.offers[0], { good: 'sushi', customer: 'Harbour Grill' });
  Object.assign(offer, { qty: 36, pay: 1930 });
  P.acceptContract(g, port, offer.id);
  P.bookCollection(g, port, { contract: offer.id, berth: two.id, arrival: 145 });
  play(g, 147);
  g.customers = { 'Hollis & Sons Builders': { standing: 5, done: 5, away: 0 }, 'Harbour Grill': { standing: 2, done: 2, away: 0 } };
  g.offers = g.offers.filter(o => !o.rush);
  g.offers.push({ id: g.nextId++, good: 'lumber', qty: 12, customer: 'Hollis & Sons Builders', rush: true, hours: 66, pay: 670, expires: g.time + 14 });
  port.passing = { good: 'steel', qty: 16, cost: 265, expires: g.time + 12 };
  Object.assign(g, { money: 2140, events: [], nextEvent: g.time + 48 });
  const cut = port.buildings.find(b => R.trouble(port, b));
  if (cut) throw Error(`${cut.type} ${cut.x},${cut.y}: ${R.trouble(port, cut)}`);
  return g;
}

(async () => {
  const browser = await chromium.launch({ executablePath });
  const open = async save => {
    const context = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: 1440, height: 860 } });
    if (save) await context.addInitScript(s => localStorage.setItem('port-roads', s), JSON.stringify(save));
    const tab = await context.newPage();
    tab.on('pageerror', e => { throw e; });
    await tab.goto(page);
    return tab;
  };
  const shot = (tab, name) => tab.waitForTimeout(500).then(() => tab.screenshot({ path: `${out}${name}.png` }));
  const part = async (tab, where, name) => { await tab.waitForTimeout(400); await tab.locator(where).screenshot({ path: `${out}${name}.png` }); };
  // Puts a square in the middle of the window by way of the minimap, then clicks it.
  const click = async (tab, x, y) => {
    const mini = await tab.locator('#mini').boundingBox();
    await tab.mouse.click(mini.x + 3 + (x + 0.5) / W * (mini.width - 6), mini.y + 3 + (y + 0.5) / H * (mini.height - 6));
    await tab.waitForTimeout(200);
    await tab.mouse.click(720, 430);
  };

  const fresh = await open();
  await fresh.click('[data-fold]');
  await shot(fresh, 'contract');
  await fresh.click('#tabs [data-tab=ships]');
  await shot(fresh, 'ordering');

  const busy = await open(busyPort()), port = busyPort().ports[0];
  await busy.click('[data-speed="1"]');
  await busy.waitForTimeout(2500);
  await busy.click('[data-speed="0"]');
  await shot(busy, 'busy-port');
  await part(busy, '#berths', 'timetable');
  for (const [tab, name] of [['movers', 'movers'], ['stock', 'stock']]) { await busy.click(`#tabs [data-tab=${tab}]`); await part(busy, '#panel', name); }
  await busy.click('#tabs [data-tab=build]');
  await part(busy, '#panel', 'build');
  await busy.click('[data-tool=upgrade]');
  const kitchen = port.buildings.find(b => b.type === 'kitchen');
  await click(busy, kitchen.x + 0.5, kitchen.y + 0.5);
  await part(busy, '#upgrade', 'upgrade');
  await browser.close();
})();
