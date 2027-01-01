// Usage: node docs/screenshots.js v0.4.0 [path to chromium]. Needs playwright.
const { mkdirSync } = require('node:fs');
const { chromium } = require('playwright');
require('../data.js');
require('../sim.js');
const P = globalThis.PortSim, { W, H, QUAY } = globalThis.PortData;
const [version, executablePath] = process.argv.slice(2);
const out = `${__dirname}/images/${version}/`, page = `file://${__dirname}/../index.html`;
mkdirSync(out, { recursive: true });

function busyPort() {
  const g = P.newGame(5), port = g.ports[0];
  Object.assign(g, { money: 30000, trust: 9, bestTrust: 9, offers: [] });
  const add = (type, ...spots) => { for (const [x, y] of spots) { const err = P.build(g, port, type, x, y); if (err) throw Error(`${type} ${x},${y}: ${err}`); } };
  add('berth', [15, QUAY - 2]);
  add('crane', [13, QUAY], [16, QUAY], [18, QUAY]);
  add('stage', [16, 5], [18, 5]);
  add('yard', [10, 6], [11, 6], [12, 6], [13, 6], [14, 6], [15, 6], [16, 6], [17, 6], [18, 6], [16, 7], [17, 7], [18, 7]);
  add('sawmill', [11, 9]);
  add('kitchen', [16, 9]);
  add('sorter', [19, 7]);
  add('bay', [15, 12]);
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
  Object.assign(g, { money: 2140, events: [] });
  return g;
}

(async () => {
  const browser = await chromium.launch({ executablePath });
  const open = async (options, save) => {
    const context = await browser.newContext({ deviceScaleFactor: 2, ...options });
    if (save) await context.addInitScript(s => localStorage.setItem('port-4', s), JSON.stringify(save));
    const tab = await context.newPage();
    tab.on('pageerror', e => { throw e; });
    await tab.goto(page);
    return tab;
  };
  const shot = (tab, name) => tab.waitForTimeout(500).then(() => tab.screenshot({ path: `${out}${name}.png` }));
  const desktop = { viewport: { width: 1360, height: 860 } };

  const fresh = await open(desktop);
  await fresh.click('[data-accept]');
  await fresh.click('[data-build=sawmill]');
  const map = await fresh.locator('#map').boundingBox();
  await fresh.mouse.click(map.x + map.width * 12.5 / W, map.y + map.height * 9.5 / H);
  await fresh.click('[data-drop]');
  await shot(fresh, 'contract');
  await fresh.click('[data-order=log]');
  await shot(fresh, 'ordering');

  const busy = await open(desktop, busyPort());
  await busy.click('[data-speed="1"]');
  await busy.waitForTimeout(2500);
  await busy.click('[data-speed="0"]');
  await shot(busy, 'busy-port');
  await busy.locator('#berths').screenshot({ path: `${out}timetable.png` });
  await busy.click('#tabs [data-tab=stock]');
  await busy.waitForTimeout(400);
  await busy.locator('#stock').screenshot({ path: `${out}stock.png` });

  const phone = await open({ viewport: { width: 412, height: 785 }, isMobile: true, hasTouch: true }, busyPort());
  await phone.click('[data-speed="1"]');
  await phone.waitForTimeout(2500);
  await shot(phone, 'phone');
  await browser.close();
})();
