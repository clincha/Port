// Usage: node docs/screenshots.js v0.2.0 [path to chromium]. Needs playwright.
const { mkdirSync, readFileSync } = require('node:fs');
const { chromium } = require('playwright');
require('../sim.js');
const P = globalThis.PortSim;
const [version, executablePath] = process.argv.slice(2);
const out = `${__dirname}/images/${version}/`, page = `file://${__dirname}/../index.html`;
mkdirSync(out, { recursive: true });

function busyPort() {
  const s = P.migrate(JSON.parse(readFileSync(`${__dirname}/../fixtures/save-v0.2.0.json`)));
  s.money = 40000;
  P.of(s, 'crane').slice(0, 4).forEach(b => P.upgrade(s, b.id, 'speed'));
  P.of(s, 'crane').slice(0, 2).forEach(b => P.upgrade(s, b.id, 'speed'));
  P.of(s, 'bay').slice(0, 2).forEach(b => P.upgrade(s, b.id, 'speed'));
  P.of(s, 'sorter').forEach(b => P.upgrade(s, b.id, 'capacity'));
  Object.assign(s.auto, { on: true, mode: 'actual' });
  s.money = 2350;
  Object.assign(s.stats, { served: 60, onTime: 55 });
  for (let i = 0; i < 24 * 30 / 0.05; i++) {
    P.step(s, 0.05);
    const docked = s.ships.filter(o => o.state === 'working' && s.time - o.berthed > 2 && P.sum(o.cargoIn) && P.sum(o.cargoOut) < P.sum(o.orderOut));
    if (s.time > 24 * 34 && docked.length >= 2 && s.offers.length > 1) break;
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
  await context.addInitScript(save => { try { localStorage.setItem('port-3', save); } catch {} }, JSON.stringify(busyPort()));
  await tab.goto(page);
  await tab.waitForTimeout(2500);
  await shot('busy-port');
  await tab.locator('#timeline').screenshot({ path: `${out}ships.png` });
  await tab.locator('#auto').screenshot({ path: `${out}auto-booker.png` });
  await tab.click('[data-tool=speed]');
  await hover(10, 4);
  await shot('upgrading');
  await browser.close();
})();
