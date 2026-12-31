// Usage: node docs/screenshots.js v0.2.0 [path to chromium]. Needs playwright.
const { mkdirSync, readFileSync } = require('node:fs');
const { chromium } = require('playwright');
require('../sim.js');
const P = globalThis.PortSim;
const [version, executablePath] = process.argv.slice(2);
const out = `${__dirname}/images/${version}/`, page = `file://${__dirname}/../index.html`;
mkdirSync(out, { recursive: true });

function busyPort() {
  const s = P.migrate(JSON.parse(readFileSync(`${__dirname}/../fixtures/save-v0.1.0.json`)));
  s.money = 40000;
  const at = (type, x, y) => s.buildings.find(b => b.type === type && b.x === x && b.y === y);
  for (const c of [...P.of(s, 'crane')]) P.build(s, 'stage', c.x, P.QUAY + 1);
  for (const [x, y] of [[7, 7], [17, 7]]) P.build(s, 'sorter', x, y);
  for (const x of [10, 11, 12]) for (let i = 0; i < 2; i++) P.upgrade(s, at('crane', x, 4)?.id);
  for (const b of P.of(s, 'crane').concat(P.of(s, 'bay'), P.of(s, 'stage')).filter(b => b.level === 1).slice(0, 9)) P.upgrade(s, b.id);
  for (const y of P.of(s, 'yard').slice(0, 9)) P.upgrade(s, y.id);
  for (const y of P.of(s, 'yard').slice(0, 4)) P.upgrade(s, y.id);
  s.money = 2350;
  Object.assign(s.stats, { served: 60, onTime: 55 });
  for (let i = 0; i < 24 * 30 / 0.05; i++) {
    if (i % 20 === 0) for (const o of [...s.offers]) {
      const berth = P.of(s, 'berth').find(b => !P.clashes(s, o, b.id).length);
      if (berth) P.accept(s, o.id, berth.id);
    }
    P.step(s, 0.05);
    const docked = s.ships.filter(o => o.state === 'working' && s.time - o.berthed > 2 && P.sum(o.cargoIn) && P.sum(o.cargoOut) < P.sum(o.orderOut));
    if (s.time > 24 * 26 && docked.length >= 2 && s.offers.length > 1) break;
  }
  s.events = [];
  return s;
}

(async () => {
  const browser = await chromium.launch({ executablePath });
  const context = await browser.newContext({ viewport: { width: 1360, height: 1000 }, deviceScaleFactor: 2 });
  const tab = await context.newPage();
  tab.on('pageerror', e => { throw e; });
  const shot = name => tab.waitForTimeout(400).then(() => tab.screenshot({ path: `${out}${name}.png` }));
  const hover = async (x, y) => { const r = await tab.locator('#map').boundingBox(); await tab.mouse.move(r.x + r.width * (x + 0.5) / P.W, r.y + r.height * (y + 0.5) / P.H); };
  await tab.goto(page);
  await tab.click('[data-take]');
  await shot('booking');
  await tab.goto('about:blank');
  await context.addInitScript(save => { try { localStorage.setItem('port-2', save); } catch {} }, JSON.stringify(busyPort()));
  await tab.goto(page);
  await tab.waitForTimeout(2500);
  await shot('busy-port');
  await tab.locator('#timeline').screenshot({ path: `${out}ships.png` });
  await tab.click('[data-tool=upgrade]');
  await hover(11, 7);
  await shot('upgrading');
  await browser.close();
})();
