{
  const P = window.PortSim, R = window.PortRoads, { GOODS, RECIPES, BUILDINGS, UPGRADES, LEVELS, RULES, W, H, QUAY, TOWN } = window.PortData, $ = id => document.getElementById(id);
  const T = 40, HOURS_PER_SECOND = 0.2, DT = 0.05, SAVE = 'port-roads', SLOW = 'port-slow', EDGE = 'port-edge';
  const BACK = 12, AHEAD = 156, VIEW = BACK + AHEAD;
  const canvas = $('map'), g = canvas.getContext('2d'), mini = $('mini'), m = mini.getContext('2d'), panel = $('panel');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 24 by 24 drawings. A good without one gets a plain box in its colour.
  const ART = {
    log: '<rect x="1" y="12" width="19" height="9" rx="4.5" fill="#7a4f2c"/><rect x="4" y="3" width="19" height="9" rx="4.5" fill="#8d5f38"/><ellipse cx="18.5" cy="7.500" rx="4.500" ry="4.500" fill="#dfb681"/><ellipse cx="18.500" cy="7.500" rx="2" ry="2" fill="none" stroke="#a87443" stroke-width="1.200"/><ellipse cx="15.500" cy="16.500" rx="4.500" ry="4.500" fill="#dfb681"/><ellipse cx="15.500" cy="16.500" rx="2" ry="2" fill="none" stroke="#a87443" stroke-width="1.200"/>',
    lumber: '<g stroke="#9b6b2f"><rect x="1.500" y="3.500" width="21" height="5" fill="#eac07a"/><rect x="1.500" y="9.500" width="21" height="5" fill="#dfae62"/><rect x="1.500" y="15.500" width="21" height="5" fill="#eac07a"/></g><path d="M5 6h9M9 12h10M4 18h8" stroke="#b98440"/>',
    rice: '<path d="M8 3h8l-2 4c6 3 7 7 7 10 0 3-2 5-9 5s-9-2-9-5c0-3 1-7 7-10z" fill="#f4f0e2" stroke="#9c9477" stroke-width="1.300"/><path d="M8.500 7.200h7" stroke="#9c9477" stroke-width="2"/><path d="M12 18.500v-7M12 14c-3 0-4-1-4-3M12 14c3 0 4-1 4-3" stroke="#5f8b4c" stroke-width="1.800" fill="none"/>',
    fish: '<path d="M1 6c4 1 5 3 6 4 3-4 7-5 10-4 3 1 5 3 6 6-1 3-3 5-6 6-3 1-7 0-10-4-1 1-2 3-6 4 2-4 2-8 0-12z" fill="#6f9fc4" stroke="#33587a" stroke-width="1.200"/><path d="M8 14c3 3 6 4 9 3s4-2 5-4c-5 1-9 1-14 1z" fill="#d8e6ef"/><circle cx="18" cy="10.500" r="1.400" fill="#1d3345"/>',
    sushi: '<rect x="2" y="11" width="20" height="10" rx="4" fill="#fdfdf8" stroke="#a8a795" stroke-width="1.200"/><path d="M1 12C2 6 7 4 12 4s10 2 11 8c-4 2-18 2-22 0z" fill="#ee7d52"/><path d="M6 6l2 6M11 4.500l1.500 8M16 5l1.500 7.500" stroke="#fbc8ae" stroke-width="1.500"/><path d="M9.500 4.200h5v16.800h-5z" fill="#26392f" opacity=".92"/>',
    steel: '<g stroke="#4b5a66" stroke-width="1.200"><path d="M2 4h20v4h-7.500v8H22v4H2v-4h7.500V8H2z" fill="#9fb0bd"/></g><path d="M4 5.800h16M4 17.800h16" stroke="#d3dde4" stroke-width="1.400"/>',
    furniture: '<path d="M6 2h12v11H6z" fill="#b0713c" stroke="#6b4020" stroke-width="1.200"/><path d="M9 4.500v6M12 4.500v6M15 4.500v6" stroke="#6b4020" stroke-width="1.300"/><path d="M4 12.500h16v4H4z" fill="#cf8f53" stroke="#6b4020" stroke-width="1.200"/><path d="M6 17v5.500M18 17v5.500" stroke="#6b4020" stroke-width="2.600"/>',
  };
  const LOOK = { sawmill: ['#8a7a5c', '#a2906f'], kitchen: ['#8c4a43', '#a65d55'], buyer: ['#8a6f95'], booker: ['#3f6b78'], bay: ['#8b9492'], office: ['#7d8a75'], workshop: ['#5f6f52', '#78896a'], depot: ['#59666b'] };
  const TYPES = Object.keys(BUILDINGS);
  const LAY = {
    road: { name: 'Road', key: 'G', cost: () => `${cash(RULES.roadCost)} a square`, hint: 'Drag to lay a road. It joins whatever roads you start and end on. Hold Shift to turn the corner the other way.' },
    oneway: { name: 'One-way', key: 'O', cost: () => 'free', hint: 'Drag along a road, the way you want movers to go. Lay road over it to make it two-way again.' },
    station: { name: 'Station', key: 'F', cost: () => cash(RULES.stationCost), hint: 'Click a square next to a building and a road. R turns it.' },
    clear: { name: 'Remove', key: 'X', cost: () => 'roads and stations refund in full', hint: 'Drag over roads, or click a station or building.' },
  };
  const USES = { both: 'Pick up and drop off', load: 'Pick up only', unload: 'Drop off only' };
  const WORK = { ships: ['Ships', 'loading and unloading'], factories: ['Factories', 'bringing goods and taking away what is made'], trucks: ['Trucks', 'selling to the local market'] };

  const cash = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-GB');
  const when = t => `Day ${Math.floor(t / 24 + 1e-6) + 1}, ${String(Math.floor(t % 24 + 1e-6) % 24).padStart(2, '0')}:00`;
  const due = t => t % 24 ? when(t) : `the end of Day ${t / 24}`;
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const span = h => h < 24 ? plural(Math.max(1, Math.round(h)), 'hour') : plural(Math.round(h / 12) / 2, 'day');
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const svg = k => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24">${ART[k] || '<rect x="2" y="2" width="20" height="20" rx="2" fill="#8b9492"/>'}</svg>`)}`;
  const icon = k => `<img class="icon" src="${svg(k)}" alt="">`;
  const cheap = t => t <= 0.9 ? 'cheap' : t >= 1.1 ? 'dear' : 'normal';
  const some = (n, k) => `${n} ${n === 1 && GOODS[k].one || GOODS[k].name}`;
  const LOCK = '<svg class="lock" viewBox="0 0 12 14" aria-hidden="true"><path d="M3 6V4a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="1.800"/><rect x="1" y="6" width="10" height="8" rx="1.500" fill="currentColor"/></svg>';
  const list = (o, times = 1) => Object.entries(o).map(([k, n]) => some(n * times, k)).join(' + ');
  const sums = o => Object.entries(o).map(([k, n]) => `${n}${icon(k)}`).join(' + ');
  const recipeIcons = (r, gain = 1) => `<span class="recipe">${sums(r.in)} = ${sums(Object.fromEntries(Object.entries(r.out).map(([k, n]) => [k, n * gain])))}</span>`;

  let s, port, speed = 0, tool = null, chosen = null, hover = null, notice = null, carry = 0, last = 0, painted = 0, pressing = 0, tab = 'contracts', sure = { id: null, until: 0 };
  let seen = new Map(), leaving = [];
  let keepFor = 'log', upKey = null, peek = null, drag = null, turn = 0, shift = false, traffic = false;
  let draft = { good: 'log', qty: 16, arrival: 0, berth: null, every: 0, auto: true, contract: null };

  const berths = () => [...P.of(port, 'berth')].sort((a, b) => a.x - b.x);
  const mine = () => P.openBerths(port);
  const berthName = id => `Berth ${berths().findIndex(b => b.id === id) + 1}`;
  const say = (text, bad) => { notice = { text, bad, until: performance.now() + 6000 }; };
  const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(s)); } catch {} };
  const shown = new WeakMap();
  // Skipped mid-press or with a list open, or the control in use would be swapped out.
  function put(el, html) {
    const open = document.activeElement?.matches('select') && el.contains(document.activeElement);
    if (open || performance.now() < pressing || shown.get(el) === html) return;
    shown.set(el, html);
    el.innerHTML = html;
  }

  function setSpeed(n) {
    speed = n;
    for (const b of $('speeds').children) b.classList.toggle('on', +b.dataset.speed === n);
  }
  function setTab(name) {
    tab = name;
    panel.dataset.tab = name || '';
    panel.hidden = !name;
    for (const b of $('tabs').children) b.classList.toggle('on', b.dataset.tab === name);
    if (name !== 'build') setTool(null);
  }
  function setTool(type) {
    tool = tool === type ? null : type;
    if (tool) chosen = null;
    hover = mouse.over ? tile(mouse) : null;
    upKey = null;
    drag = null;
    turn = 0;
    for (const b of $('tools').querySelectorAll('button')) b.classList.toggle('on', b.dataset.tool === tool);
  }

  // Hints, in order of how much they matter

  function hint() {
    if (notice && performance.now() < notice.until) return [notice.text, notice.bad];
    if (LAY[tool]) return [LAY[tool].hint];
    if (tool === 'reserve') return [`Click yards to keep them for ${keepFor ? GOODS[keepFor].name : 'anything'}.`];
    if (tool === 'upgrade') return [upKey ? `Click yards to make them ${UPGRADES.yard[upKey].name.toLowerCase()}, ${cash(UPGRADES.yard[upKey].cost)} each.` : 'Click a building to upgrade it.'];
    if (tool) return [`${BUILDINGS[tool].name}: ${BUILDINGS[tool].zone === 'beside' ? 'click next to a crane' : 'click the map to place it'}. ${R.needsStation(tool) ? 'It will need a station facing a road.' : tool === 'depot' ? 'Put it beside a road.' : BUILDINGS[tool].zone === 'quay' ? 'It needs a road below it.' : ''}`];
    const [lock] = R.gridlock(port);
    if (lock) return [`Gridlock: ${plural(lock.movers.length, 'mover')} waiting for each other${lock.behind.length ? `, with ${lock.behind.length} stuck behind` : ''}. Press J to see. Remove the road under one to free it, then give them more room.`, true];
    for (const o of port.ships) if (o.state === 'working' && s.time > o.arrival + o.slot)
      return [`${cap(GOODS[o.good].name)} ship overstaying at ${berthName(o.berth)} for ${cash(RULES.overstay)} an hour: ${P.shipStatus(s, port, o).toLowerCase()}. Click the berth to send it away.`, true];
    const cut = port.buildings.find(b => !b.closing && R.trouble(port, b));
    if (cut) return [`${cut.type === 'berth' ? berthName(cut.id) : BUILDINGS[cut.type].name} not connected: ${R.trouble(port, cut)}.`, true];
    if (s.money < 0) return ['You are in debt. Sell stock, finish a contract, or borrow from the bank under Stock.', true];
    if (!P.factories(port).length) return ['Start by building a sawmill. It turns each box of logs into 2 of lumber.'];
    const [c] = s.contracts;
    if (!s.stats.delivered && !speed) return ['Your first ship is 3 hours away and its lumber is ready. Press 1x to start the clock.'];
    if (!s.stats.delivered && port.ships.length < 3) return ['While that loads, order more logs under Ships for your next jobs. They take 3 days to arrive.'];
    if (s.stats.delivered && !s.stats.sales) return ['Order more than your contracts need. Trucks sell the spare lumber in town.'];
    if (!c && !port.ships.length) return ['Nothing is on its way. Accept a contract or order cargo to sell.'];
    const rush = s.offers.find(o => o.rush);
    if (rush) return [`${rush.customer} needs ${some(rush.qty, rush.good)} in a hurry. See Contracts.`];
    if (port.passing) return [`A passing ship is selling ${some(port.passing.qty, port.passing.good)} cheaply. See Contracts.`];
    if (port.use > 0.85) return ['Your movers are busy almost all the time. Buy more under Movers.'];
    if (P.freeSlots(port) < P.capacity(port) * 0.08) return ['Your yards are nearly full. Upgrade them, build a store, or set a Most under Stock.'];
    return [''];
  }

  // Contracts

  const opened = new Set();
  const step = (state, text, button = '') => ({ state, button, html: `<li class="${state}"><i class="tick"></i><span>${text}</span>${button}</li>` });

  const day = t => `Day ${Math.floor(t / 24) + 1}`;
  const guesses = new Map();
  // Forecasts are kept for a second or so, and go stale at different times, as phones notice the work.
  function forecast(extra) {
    const key = extra?.id ?? 0, old = guesses.get(key);
    if (old && performance.now() < old.until && s.contracts.every(c => old.all.has(c.id))) return old.all;
    const all = P.forecast(s, port, extra ? [extra] : []);
    guesses.set(key, { all, until: performance.now() + 800 + key % 5 * 300 });
    return all;
  }
  const good = text => `<span class="ok">${text}</span>`, bad = text => `<span class="bad">${text}</span>`;

  // Will the goods be there in time, going by what is here, ordered and being made?
  function outlook(p, all) {
    const { contract: c, shipBy } = p, f = all.get(c.id);
    if (p.ready >= c.qty) return good('Ready now');
    const lacking = p.steps.find(i => i.kind === 'make' && !i.plants);
    if (lacking) return bad(`Needs a ${BUILDINGS[lacking.builder].name.toLowerCase()}`);
    if (f.readyAt != null) return f.readyAt <= shipBy ? good(`Ready by ${day(f.readyAt)}, ${span(shipBy - f.readyAt)} to spare`) : bad(`Ready ${day(f.readyAt)}, ${span(f.readyAt - shipBy)} too late`);
    const have = f.at(shipBy), short = p.inputs.filter(i => i.short), orderBy = Math.min(...short.map(i => i.orderBy));
    const covered = `${have} of ${c.qty} covered`;
    if (!short.length) return bad(`${covered} by the deadline`);
    return orderBy < s.time ? bad(`${covered}, too late to order the rest`) : `${covered}. Order the rest by ${day(orderBy)}`;
  }

  // What a contract with nothing left to arrange is waiting for.
  function progress(p, loaded) {
    const { contract: c, ship } = p, late = s.time > c.due, f = forecast().get(c.id);
    if (ship.state === 'working') return `Loading at ${berthName(ship.berth)}, ${loaded} of ${c.qty} on board`;
    if (ship.state === 'waiting') return 'Ship waiting for its berth';
    const comes = `ship due ${when(ship.arrival)}`, leaves = ship.arrival + ship.slot;
    if (!late && ship.arrival > p.shipBy) return bad(`May be late: ${comes}`);
    if (f.at(ship.arrival) < c.qty && !(f.readyAt > ship.arrival && f.readyAt <= leaves)) return bad(`Only ${f.at(Math.min(leaves, f.spoilsAt ?? leaves))} of ${c.qty} ready in time: ${comes}`);
    return `${p.ready >= c.qty ? 'Ready' : `Ready by ${day(f.readyAt)}`}, ${comes}`;
  }

  function contractCard(p) {
    const c = p.contract, booker = P.bookerFor(port, c), late = s.time > c.due, loaded = p.ship ? c.qty - p.ship.left - p.ship.staged : 0;
    const steps = [], hand = [];
    if (p.yards) steps.push({ yards: true, optional: p.tight, ...step(p.tight ? 'todo' : 'urgent', `Add ${plural(p.yards, 'yard')}<br><span class="soft">${p.tight ? 'This would fill almost every space' : `${some(c.qty, c.good)} will not fit as things stand`}</span>`, '<button data-build="yard">Build</button>') });
    for (const i of p.steps) {
      if (i.kind === 'make') {
        if (!i.plants) steps.push(step('urgent', `Build a ${BUILDINGS[i.builder].name.toLowerCase()}`, `<button data-build="${i.builder}">Build</button>`));
        if (i.good !== c.good && i.need > 0) steps.push(step('todo', `Make ${some(i.need, i.good)}<br><span class="soft">about ${span(i.hours)} of work</span>`));
        else if (i.good !== c.good) hand.push(GOODS[i.good].name);
        continue;
      }
      const next = port.ships.filter(o => o.kind === 'in' && o.good === i.good).sort((a, b) => a.arrival - b.arrival)[0];
      if (i.short) {
        const tooLate = s.time > i.orderBy, price = P.orderCost(port, i.good, i.short);
        steps.push(step(tooLate ? 'urgent' : 'todo', `Order ${some(i.short, i.good)}<br>${s.money < price ? `<span class="bad">Costs ${cash(price)}. Sell stock or borrow first</span>` : tooLate ? '<span class="bad">This is now too late for the deadline</span>' : `<span class="soft">by ${when(i.orderBy)}</span>`}`, `<button data-order="${i.good}" data-need="${i.short}" data-by="${i.arriveBy}" data-for="${c.id}">Order</button>`));
      } else if (i.coming || i.repeat) steps.push(step('going', `${cap(GOODS[i.good].name)} on the way<br><span class="soft">${[i.coming ? `${some(next.left, i.good)}, ${next.state === 'sailing' ? 'due ' + when(next.arrival) : 'here now'}` : '', i.repeat ? `${i.repeat} from repeat orders` : ''].filter(Boolean).join('. ')}</span>`));
      else hand.push(GOODS[i.good].name);
    }
    if (hand.length) steps.unshift(step('done', `${cap(hand.join(', '))} in hand`));
    const plants = p.steps.at(-1).plants;
    steps.push(step(p.finished >= c.qty ? 'done' : p.ready || P.madeBy(port, c.good) ? 'going' : 'todo', `Make ${some(c.qty, c.good)}<br><span class="soft">${p.ready} ready${p.finished < c.qty && plants ? `, about ${span(p.make)} of work left` : ''}</span>`));
    if (!p.ship && booker) steps.push(step('going', 'Your contract booker will book its ship'));
    else if (!p.ship) {
      const tooLate = s.time + RULES.collectLead > p.shipBy;
      steps.push({ booking: true, ...step(tooLate ? 'urgent' : 'todo', `Book a ship to collect it<br>${tooLate ? '<span class="bad">It will be late</span>' : `<span class="soft">to arrive by ${when(p.shipBy)}</span>`}`, `<button data-collect="${c.id}">Book</button>`) });
    } else steps.push(step('going', p.ship.state === 'sailing' ? `Ship to collect it<br><span class="soft">due ${when(p.ship.arrival)}</span>` : `Loading at ${berthName(p.ship.berth)}<br><span class="soft">${loaded} of ${c.qty} on board</span>`));
    const open = opened.has(c.id), jobs = steps.filter(o => o.button && !(o.optional || p.finished >= c.qty && o.yards)), rank = o => o.yards ? 2 : o.state === 'urgent' ? 0 : o.booking ? 3 : 1, [next] = [...jobs].sort((a, b) => rank(a) - rank(b));
    const left = late ? `<span class="bad">Late by ${span(s.time - c.due)}</span>` : `Due in ${span(c.due - s.time)}`;
    const brief = next ? `${left}${c.rush ? ', rush job' : ''}. ${outlook(p, forecast())}` : `${late ? `${left}. ` : ''}${p.ship ? progress(p, loaded) : outlook(p, forecast())}`;
    const full = `<div>${c.customer}${c.rush ? ', rush job' : c.rounds ? `, delivery ${c.round} of ${c.rounds}` : ''}<br><span class="${late ? 'bad' : ''}">${late ? `Late: was due ${due(c.due)}. Pays 10% less each day.` : `Due ${due(c.due)}`}</span><br>${outlook(p, forecast())}</div>
      <div class="bar"><i style="width:${p.finished / c.qty * 100}%"></i><i style="width:${p.ready / c.qty * 100}%"></i></div><ol>${steps.map(o => o.html).join('')}</ol>`;
    return { waiting: !next, html: `<div class="card deal ${c.rush ? 'rush' : ''} ${next ? '' : 'set'}"><button class="head" data-fold="${c.id}" aria-expanded="${open}"><span class="line"><b>${icon(c.good)} ${some(c.qty, c.good)}</b>${booker ? '<span class="level">Booker</span>' : ''}<b>${cash(c.pay)}</b></span>${open ? '' : `<span class="brief">${brief}</span>`}</button>
      ${open ? full : next ? `<ol>${next.html}</ol>` : ''}</div>` };
  }

  function offerCard(o, full) {
    const cost = Math.round(P.costToMake(port, o.good, o.qty) / 10) * 10, level = P.levelOf(s, o.customer), recipe = P.makes(o.good);
    const deal = { id: o.id, good: o.good, qty: o.qty, pay: o.pay, customer: o.customer, port: port.id, due: P.dueOf(s, o) }, all = forecast(deal), others = P.plans(s, port, [deal]);
    const held = others.find(p => p.id !== o.id && forecast().get(p.id)?.readyAt <= p.shipBy && !(all.get(p.id).readyAt <= p.shipBy));
    const notes = [o.rush ? `<b class="hurry">Rush job: ${span(o.hours)} to deliver</b>` : `${plural(o.days, 'day')} to deliver, ${cash(o.pay / o.qty)} each`];
    notes.push(`Takes ${list(recipe.in, Math.ceil(o.qty / recipe.out[o.good]))}${o.rush ? '' : `, <span class="${cost > s.money ? 'bad' : ''}">about ${cash(cost)}</span>`}`);
    notes.push(outlook(others.find(p => p.id === o.id), all));
    if (held) notes.push(bad(`Would hold up your ${some(held.contract.qty, held.contract.good)}`));
    if (o.rush) notes.push(`Offer ends in ${span(o.expires - s.time)}. Needs no slot`);
    if (o.rounds) notes.push(`${o.rounds} deliveries, ${span(o.every)} apart, then a ${cash(Math.round(o.pay * o.rounds * RULES.dealBonus / 10) * 10)} bonus`);
    const blocked = full && !o.rush;
    return `<div class="card ${o.rush ? 'rush' : ''}"><div class="line"><b>${icon(o.good)} ${some(o.qty, o.good)}</b><b>${cash(o.pay)}${o.rounds ? ' each time' : ''}</b></div>
      <div class="line"><span>${o.customer}${level.at ? ` <span class="level">${level.name}</span>` : ''}<br><span class="soft">${notes.join('<br>')}</span></span><button data-accept="${o.id}" ${blocked ? 'disabled' : ''}>${blocked ? 'No free slot' : 'Accept'}</button></div></div>`;
  }

  function passingCard() {
    const o = port.passing;
    if (!o) return '';
    const at = P.passingSlot(s, port), late = !at || at.arrival > s.time + 24, room = Math.max(0, P.roomFor(port, o.good));
    const usual = GOODS[o.good].buy * o.qty + RULES.shipFee, used = !GOODS[o.good].price && Object.values(RECIPES).find(r => r.in[o.good]), idle = used && !P.factories(port, Object.keys(used.out)[0]).length;
    return `<div class="card rush"><div class="line"><b>${icon(o.good)} ${some(o.qty, o.good)}</b><b>${cash(o.cost)}</b></div>
      <div class="line"><span>Passing ship, usually ${cash(usual)}<br><span class="soft">${late ? '<span class="bad">No berth is free within a day</span>' : `Could dock ${when(at.arrival)}`}<br>${o.qty > room ? `<span class="bad">Only ${plural(room, 'yard space')} free</span>` : `${plural(room, 'yard space')} free`}${idle ? `<br><span class="bad">Nothing here uses ${GOODS[o.good].name} yet</span>` : ''}<br>Leaves in ${span(o.expires - s.time)}</span></span><button data-passing ${late || s.money < o.cost ? 'disabled' : ''}>${s.money < o.cost ? 'Too dear' : 'Buy'}</button></div></div>`;
  }

  function customerRow([name, k]) {
    const level = P.levelOf(s, name), next = LEVELS[LEVELS.indexOf(level) + 1], away = k.away > s.time;
    return `<tr><td>${name}<small>${away ? `Gone elsewhere until ${when(k.away)}` : next ? `${next.at - k.standing} more on time for ${next.name}` : 'Pays the most, and offers long deals'}</small></td><td class="${away ? 'bad' : ''}">${away ? 'Lost' : level.name}</td></tr>`;
  }

  function drawContracts() {
    const slots = P.contractSlots(port), used = P.slotsUsed(s), full = used >= slots, { max, cost } = BUILDINGS.office;
    const empty = Array.from({ length: Math.max(0, slots - used) }, () => '<div class="card slotcard soft">Free contract slot. Pick an offer below.</div>').join('');
    const locked = P.of(port, 'office').length < max ? `<div class="card slotcard line"><span>Want to hold ${slots + 1} contracts?<br><span class="soft">Build an office for ${cash(cost)}</span></span><button data-build="office">Build</button></div>` : '';
    const cards = P.plans(s, port).map(contractCard);
    put($('current'), [...cards.filter(o => !o.waiting), ...cards.filter(o => o.waiting)].map(o => o.html).join('') + empty + locked);
    put($('offers'), s.offers.filter(o => !o.rush).sort((a, b) => a.id - b.id).map(o => offerCard(o, full)).join('') || '<p>No offers right now. More will come.</p>');
    put($('hurry'), s.offers.filter(o => o.rush).map(o => offerCard(o, full)).join('') + passingCard());
    const known = Object.entries(s.customers).filter(([, k]) => k.done || k.away > s.time).sort((a, b) => b[1].standing - a[1].standing);
    put($('customers'), known.length ? `<h2>Customers</h2><table><tbody>${known.map(customerRow).join('')}</tbody></table>` : '');
    put($('history'), s.history.length ? `<h2>Finished</h2><table><tbody>${s.history.map(h => `<tr><td>${h.customer}<small>${h.sent === h.qty ? '' : h.sent + ' of '}${some(h.qty, h.good)}</small></td><td class="${h.late || h.sent < h.qty ? 'bad' : ''}">${!h.sent ? 'Missed' : h.sent < h.qty ? 'Short' : h.late ? plural(Math.ceil(h.late / 24), 'day') + ' late' : 'On time'}</td><td>${h.sent ? cash(h.pay) : ''}</td></tr>`).join('')}</tbody></table>` : '');
  }

  // The form for ordering cargo, or for booking a ship to collect a contract

  const collecting = () => draft.contract && s.contracts.find(c => c.id === draft.contract);
  const soonest = () => s.time + (collecting() ? RULES.collectLead : GOODS[draft.good].lead);
  const amount = () => collecting()?.qty ?? draft.qty;

  function bestBerth(from, qty, every) {
    return mine().map(b => ({ berth: b.id, arrival: P.nextFree(port, b, from, P.slotFor(port, b, qty), every) })).sort((a, b) => a.arrival - b.arrival)[0];
  }
  function openOrder(good, qty, from = 0) {
    draft = { ...draft, good, qty: Math.min(RULES.maxShip, Math.max(RULES.minShip, qty)), every: 0, contract: null };
    Object.assign(draft, bestBerth(Math.max(from, s.time + GOODS[good].lead), draft.qty), { auto: !from });
    setTab('ships');
  }
  function openCollection(id) {
    const c = s.contracts.find(o => o.id === +id), p = P.plan(s, port, c);
    const arriving = Math.max(0, ...p.inputs.flatMap(i => port.ships.filter(o => o.kind === 'in' && o.good === i.good && i.coming).map(o => o.arrival + o.slot)));
    const f = forecast().get(c.id), ready = Math.max(s.time + RULES.collectLead, p.ready >= c.qty ? 0 : f.readyAt != null ? f.readyAt + 4 : (arriving || s.time) + p.make + 1);
    draft = { ...draft, contract: c.id, every: 0, auto: false, ...bestBerth(ready, c.qty) };
    setTab('ships');
  }
  // Fresh goods should turn up with the rest of the recipe, not days before it.
  function startOrder(good, need, by, id) {
    if (!GOODS[good].fresh) return openOrder(good, need);
    const others = P.plans(s, port).find(p => p.id === id).inputs.filter(i => i.good !== good && i.need > i.have);
    const coming = others.map(i => Math.min(...port.ships.filter(o => o.kind === 'in' && o.good === i.good).map(o => o.arrival + o.slot)));
    openOrder(good, need, Math.max(s.time + GOODS[good].lead, others.length ? Math.min(...coming, by) : 0));
  }

  function drawForm() {
    if (draft.contract && (!collecting() || port.ships.some(o => o.contract === draft.contract))) draft.contract = null;
    const c = collecting(), usable = berths().filter(b => !P.bookerAt(port, b)), list = usable.length ? usable : berths();
    let berth = list.find(b => b.id === draft.berth);
    if (!berth) { berth = list[0]; draft.berth = berth.id; }
    const qty = amount(), slot = P.slotFor(port, berth, qty);
    if (draft.auto) draft.arrival = P.nextFree(port, berth, soonest(), slot, draft.every);
    $('form-title').textContent = c ? 'Book a ship to collect' : 'Order cargo';
    $('goods').hidden = $('qty-row').hidden = $('repeat-row').hidden = !!c;
    $('cancel-book').hidden = !c;
    put($('goods'), Object.entries(GOODS).filter(([, x]) => x.buy).map(([k, x]) => `<button type="button" data-good="${k}" class="${k === draft.good ? 'on' : ''}" ${P.unlocked(s, x) ? '' : 'disabled'}>${icon(k)} ${cap(x.name)}, $${P.buyPrice(port, k).toFixed(1)}<small>${P.unlocked(s, x) ? `<span class="${cheap(P.trade(port, k).trend)}">${cap(cheap(P.trade(port, k).trend))}</span>, ${span(x.lead)} to arrive${x.fresh ? `, lasts ${span(x.fresh)}` : ''}` : `Needs ${x.trust} trust`}</small></button>`).join(''));
    if (document.activeElement !== $('qty')) $('qty').value = draft.qty;
    $('arrival').textContent = when(draft.arrival);
    put($('berth'), list.map(b => `<option value="${b.id}">${berthName(b.id)}</option>`).join(''));
    $('berth').value = draft.berth;
    $('berth-row').hidden = list.length < 2;
    $('repeat').value = draft.every;

    const o = { good: draft.good, qty, arrival: draft.arrival, berth: draft.berth, every: draft.every, contract: draft.contract };
    const err = c ? P.checkCollection(s, port, o) : P.checkOrder(s, port, o), hit = P.clash(port, berth, draft.arrival, slot, draft.every);
    const notes = [];
    if (err) notes.push(`<span class="bad">${err}.</span>`);
    else if (hit) notes.push(`<span class="bad">Overlaps the ${GOODS[(hit.ship || hit.order).good].name} ship due ${when(hit.start)}. One would have to wait.</span>`);
    else notes.push(`<span class="ok">The berth is free.</span>`);
    notes.push(`It needs about ${span(slot)} at the berth.`);
    const free = Math.max(0, P.roomFor(port, draft.good));
    if (c) {
      const p = P.plan(s, port, c), f = forecast().get(c.id), then = f.at(draft.arrival);
      notes.push(then >= c.qty ? good(`All ${some(c.qty, c.good)} should be ready.`) : f.readyAt > draft.arrival && f.readyAt <= draft.arrival + slot ? `${then} of ${c.qty} should be ready when it arrives, and the rest while it loads.` : bad(`Only ${then} of ${c.qty} should be ready when it arrives.`));
      if (draft.arrival > p.shipBy) notes.push(`<span class="bad">It would leave after the deadline, ${due(c.due)}.</span>`);
    } else {
      const made = Object.values(RECIPES).find(r => r.in[draft.good]);
      if (qty > free) notes.push(`<span class="bad">You have ${plural(free, 'yard space')} free for it now.</span>`);
      if (made && !P.factories(port, Object.keys(made.out)[0]).length) notes.push(`<span class="bad">Nothing here uses ${GOODS[draft.good].name} yet.</span>`);
    }
    put($('verdict'), notes.join(' '));
    $('submit').textContent = c ? `Book for ${cash(RULES.collectFee)}` : `Order for ${cash(P.orderCost(port, draft.good, qty))}${draft.every ? ' a ship' : ''}`;
    $('submit').disabled = !!err;
    put($('recent'), c || !port.recent.length ? '' : `<h2>Order again</h2><div class="actions">${port.recent.map(o => `<button type="button" data-again="${o.good}" data-n="${o.qty}" ${s.money < P.orderCost(port, o.good, o.qty) ? 'disabled' : ''}>${icon(o.good)} ${o.qty}, ${cash(P.orderCost(port, o.good, o.qty))}</button>`).join('')}</div><p class="soft">Books the next free slot.</p>`);
    put($('standing'), port.standing.length ? `<h2>Repeat orders</h2>${port.standing.map(r => `<div class="card line"><span>${icon(r.good)} ${some(r.qty, r.good)} every ${plural(r.every / 24, 'day')}<br><span class="soft">${berthName(r.berth)}, next to order arrives ${when(r.next)}</span></span><button data-stop="${r.id}">Stop</button></div>`).join('')}` : '');
  }

  // Timetable

  const pct = t => (t - s.time + BACK) / VIEW * 100;
  const wide = h => h / VIEW * 100;
  function block(start, end, cls, label) {
    const from = Math.max(start, s.time - BACK);
    return `<div class="slot ${cls}" style="left:${pct(from).toFixed(2)}%;width:${wide(end - from).toFixed(2)}%">${label}</div>`;
  }

  function berthDetail(b) {
    const mine = port.ships.filter(o => o.berth === b.id).sort((p, q) => p.arrival - q.arrival), now = mine.find(o => o.state === 'working'), waiting = mine.filter(o => o.state === 'waiting');
    if (!P.cranesAt(port, b).length) return { text: '<span class="bad">Needs a crane before ships can use it</span>' };
    if (!now) return { text: (P.bookerAt(port, b) ? 'Run by a contract booker. ' : '') + (mine.length ? `Free until ${when(mine[0].arrival)}` : 'Nothing booked') };
    const over = s.time > now.arrival + now.slot, left = now.left + now.staged, doing = P.shipStatus(s, port, now);
    const text = now.kind === 'in' ? `${some(left, now.good)} left to unload` : `${now.qty - left} of ${some(now.qty, now.good)} loaded`;
    const idle = /oading/.test(doing) ? '' : `. ${doing}`;
    return {
      text: `${text}${idle}.${over ? ` <span class="bad">Overstay fees: ${cash(now.overstay)}.</span>` : ''}${waiting.length ? ` <span class="bad">${plural(waiting.length, 'ship')} waiting.</span>` : ''}`,
      button: over ? `<button data-away="${now.id}">${sure.id === now.id && performance.now() < sure.until ? (now.kind === 'in' ? `Sure? Loses ${left} boxes` : now.left === now.qty ? 'Sure? Cancels this ship' : `Sure? Pays for ${now.qty - left} boxes`) : 'Send away now'}</button>` : '',
    };
  }

  function drawBerths() {
    const list = berths(), rows = $('rows');
    const key = list.map(b => b.id + (P.bookerAt(port, b)?.good || '')).join();
    if (rows.dataset.key !== key) {
      rows.dataset.key = key;
      rows.innerHTML = list.map((b, i) => `<div class="berth"><button class="who" data-show="${b.id}">Berth ${i + 1}${P.bookerAt(port, b)?.good ? ` ${icon(P.bookerAt(port, b).good)}` : ''}</button><div class="track" data-track="${b.id}"></div></div>`).join('');
    }
    let ticks = '', lines = '';
    for (let d = Math.max(0, Math.ceil((s.time - BACK) / 24) * 24); d < s.time + AHEAD; d += 24) {
      if (d < s.time + AHEAD - 14) ticks += `<span style="left:${pct(d).toFixed(2)}%">${$('ticks').clientWidth < 420 ? '' : 'Day '}${d / 24 + 1}</span>`;
      lines += `<i class="day" style="left:${pct(d).toFixed(2)}%"></i>`;
    }
    put($('ticks'), ticks);
    list.forEach((b, i) => {
      const blocks = P.timetable(port, b, s.time + AHEAD).map(({ start, end, ship, order }) => {
        const o = ship || order, late = ship && s.time > end;
        return block(start, late ? s.time : end, `${ship ? ship.kind : 'later'} ${late ? 'late' : ''}`, `${icon(o.good)} ${o.qty}`);
      });
      if (tab === 'ships' && draft.berth === b.id) {
        const slot = P.slotFor(port, b, amount());
        for (let t = draft.arrival, n = 0; n < (draft.every ? 7 : 1) && t < s.time + AHEAD; t += draft.every, n++)
          blocks.push(block(t, t + slot, `ghost ${P.clash(port, b, t, slot) ? 'clash' : ''}`, icon(collecting()?.good || draft.good)));
      }
      put(rows.children[i].children[1], lines + blocks.join('') + `<i class="now" style="left:${wide(BACK).toFixed(2)}%"></i>`);
    });
  }

  // Busyness for each past hour, newest at the right. `peek` is the hour being pointed at.
  function busyChart() {
    const used = port.used || [], n = RULES.useHours, x = i => (n - used.length + i) / (n - 1) * 100, now = Math.floor(s.time), hourOf = i => now - used.length + i;
    if (used.length < 6) return '<p class="soft">A graph of the last 5 days appears here as you play.</p>';
    const at = peek == null ? -1 : peek - hourOf(0), on = at >= 0 && at < used.length, days = [];
    for (let i = 0; i < n; i++) if ((now - n + i) % 24 === 0 && now - n + i >= 0) days.push(`<span style="left:${(i / (n - 1) * 100).toFixed(1)}%">Day ${(now - n + i) / 24 + 1}</span>`);
    const line = used.map((v, i) => `${x(i).toFixed(2)},${100 - v}`).join(' ');
    return `<div class="busy"><div class="soft">${on ? `${when(hourOf(at))}: busy ${used[at]}% of the hour` : 'Each hour, last 5 days'}</div>
      <div class="plot" data-plot><svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="How busy your movers were each hour over the last 5 days"><path class="mid" d="M0 0H100M0 50H100M0 100H100"/><polygon points="${x(0).toFixed(2)},100 ${line} 100,100"/><polyline points="${line}"/>${on ? `<path class="peek" d="M${x(at).toFixed(2)} 0V100"/>` : ''}</svg><em style="top:-7px">100%</em><em style="top:calc(50% - 7px)">50%</em></div>
      <div class="days">${days.join('')}</div></div>`;
  }

  const SLOW_AT = 2, JAM_AT = 8;
  const lost = jam => `${Math.max(1, Math.round(jam / RULES.speed * 60))} minutes`;
  // What the queue on a square is for, if there is one now.
  function cause(sq) {
    const m = port.movers.find(m => m.stuck > 0.05 && m.held.at(-1)?.sq === sq);
    return m ? queueFor(m) : '';
  }
  function queueFor(m) {
    if (R.gridlock(port).some(o => o.movers.includes(m.id) || o.behind.includes(m.id))) return 'gridlocked';
    const first = R.front(port, m), gate = R.docked(first) && R.net(port).gates.get(first.held[0].gate);
    return gate ? `in the queue for ${placeName({ id: gate.depot || gate.serves[0] })}` : 'waiting for a gap in the traffic';
  }
  function jams() {
    const worst = [];
    for (const [k, jam] of Object.entries(port.jam).filter(([, n]) => n >= SLOW_AT).sort((a, b) => b[1] - a[1])) {
      const sq = Math.floor(k / 4);
      if (worst.every(o => Math.hypot(R.xOf(o.sq) - R.xOf(sq), R.yOf(o.sq) - R.yOf(sq)) > 4)) worst.push({ sq, jam });
      if (worst.length === 3) break;
    }
    return worst.length ? worst.map(({ sq, jam }) => `<div class="line stat"><span>${lost(jam)} lost by each mover<br><span class="soft">${cap(cause(sq) || 'clear just now')}</span></span><button data-spot="${sq}">Show</button></div>`).join('') : '<p class="soft">No queues worth mentioning.</p>';
  }
  function setTraffic(on) { traffic = on; $('traffic').classList.toggle('on', on); painted = 0; }
  function showLock() {
    const [lock] = R.gridlock(port);
    if (!lock) return say('There is no gridlock.');
    setTraffic(true);
    lookAt(R.xOf(lock.at), R.yOf(lock.at), 1.8);
  }

  function drawMovers() {
    const n = port.movers.length, room = P.moverRoom(port), busy = Math.round(port.use * 100), quay = P.of(port, 'crane').reduce((t, c) => t + c.boxes.filter(o => !o.ship).length, 0);
    const fill = Math.min(room - n, Math.floor(s.money / RULES.moverCost));
    put($('movers'), `<h2>Movers</h2><p>Movers carry every box between the quay, yards, factories and trucks. Cranes only lift between ship and quay.</p>
      <div class="line stat"><span>You have</span><b>${n}, with room for ${room}</b></div>
      <div class="line stat"><span>Busy lately</span><b class="${busy > 85 ? 'bad' : ''}">${busy}% of the time</b></div>
      ${busyChart()}
      <div class="line stat"><span>Waiting on the quay</span><b>${plural(quay, 'box').replace('boxs', 'boxes')}</b></div>
      <div class="actions"><button class="primary" data-hire ${n >= room || s.money < RULES.moverCost ? 'disabled' : ''}>Buy 1 for ${cash(RULES.moverCost)}</button>${fill > 1 ? `<button data-hire="${fill}">${fill < room - n ? 'Buy' : 'Fill:'} ${fill} for ${cash(fill * RULES.moverCost)}</button>` : ''}<button data-sack ${n < 2 ? 'disabled' : ''}>${sure.id === 'mover' && performance.now() < sure.until ? 'Sure?' : `Sell 1 for ${cash(RULES.moverCost * RULES.refund)}`}</button></div>
      <p class="soft">Each costs ${cash(RULES.moverUpkeep)} a day to run.</p>
      ${n >= room ? `<div class="card slotcard line"><span>No room for more<br><span class="soft">A depot holds ${BUILDINGS.depot.movers} and costs ${cash(BUILDINGS.depot.cost)}</span></span><button data-build="depot">Build</button></div>` : ''}
      <h2>Traffic</h2>${jams()}<div class="actions"><button data-traffic class="${traffic ? 'on' : ''}">${traffic ? 'Hide' : 'Show'} traffic (V)</button></div>
      <h2>What they do first</h2><ol class="order">${port.order.map((k, i) => `<li><b>${i + 1}</b><span>${WORK[k][0]}<br><span class="soft">${WORK[k][1]}</span></span>${i ? `<button data-prefer="${k}">Put first</button>` : ''}</li>`).join('')}</ol>
      <p class="soft">When there is none of the first to do, they move on to the next.</p>`);
  }

  // Stock, build and the selected building

  function spark(past) {
    const lo = RULES.trendMin, hi = RULES.trendMax, y = v => (15 - (v - lo) / (hi - lo) * 14).toFixed(1);
    return `<svg class="spark" viewBox="0 0 54 16" aria-hidden="true"><path d="M0 ${y(1)}h54" class="mid"/><polyline points="${past.map((v, i) => `${(54 - (past.length - 1 - i) * 54 / (RULES.history - 1)).toFixed(1)},${y(v)}`).join(' ')}"/></svg>`;
  }

  function drawGoods() {
    const all = P.tally(s, port);
    put($('have'), Object.keys(GOODS).filter(k => P.unlocked(s, GOODS[k])).map(k => `<button data-tab="stock" title="${cap(GOODS[k].name)}" aria-label="${some(all[k].have, k)}, ${all[k].reserved} reserved">${icon(k)}<b>${all[k].have}</b><span class="${all[k].reserved ? '' : 'none'}">${LOCK}${all[k].reserved}</span></button>`).join(''));
  }
  function drawRecipes() {
    put($('recipes'), `<h2>Recipes</h2>${TYPES.filter(t => BUILDINGS[t].recipe).map(t => {
      const b = BUILDINGS[t], r = RECIPES[b.recipe], built = P.factories(port).filter(f => f.type === t).length;
      return `<div class="card line"><span>${recipeIcons(r)}<br>${list(r.in)} makes ${list(r.out)}<br><span class="soft">${b.name}, ${span(r.hours)} each time</span></span>${built ? `<span class="soft">${built} built</span>` : P.unlocked(s, b) ? `<button data-build="${t}">Build</button>` : `<span class="soft">Needs ${b.trust} trust</span>`}</div>`;
    }).join('')}`);
  }

  function drawStock() {
    const all = P.tally(s, port), goods = Object.keys(GOODS).filter(k => P.unlocked(s, GOODS[k])), body = $('stock-rows');
    if (body.dataset.key !== goods.join()) {
      body.dataset.key = goods.join();
      body.innerHTML = goods.map(k => `<tr data-row="${k}"><td><span class="recipe">${icon(k)} ${cap(GOODS[k].name)}</span><small></small></td><td></td><td></td><td><input type="checkbox" data-sell="${k}" aria-label="Sell ${GOODS[k].name}"></td><td><input type="number" inputmode="numeric" min="0" data-keep="${k}" aria-label="Keep at least this many ${GOODS[k].name}"></td><td><input type="number" inputmode="numeric" min="0" placeholder="Any" data-most="${k}" aria-label="Have at most this many ${GOODS[k].name}"></td></tr>`).join('');
    }
    goods.forEach((k, i) => {
      const cells = body.children[i].children, t = P.trade(port, k), { have, reserved, need } = all[k];
      const oldest = GOODS[k].fresh && Math.min(...port.buildings.flatMap(b => (b.boxes || []).filter(o => o.good === k).map(o => o.born + GOODS[k].fresh - s.time)));
      const coming = P.onTheWay(port, k) + P.madeBy(port, k);
      cells[0].lastChild.textContent = [coming ? `${coming} coming` : '', need ? `needs ${need} more` : '', Number.isFinite(oldest) ? `oldest spoils in ${span(oldest)}` : ''].filter(Boolean).join(', ');
      put(cells[1], `${have}${reserved ? `<small class="held">${LOCK} ${reserved}</small>` : ''}`);
      put(cells[2], `<span class="${t.level < 0.9 ? 'bad' : ''}">$${P.price(port, k).toFixed(1)}</span>${spark(t.past)}`);
      cells[3].firstChild.checked = t.sell;
      if (document.activeElement !== cells[4].firstChild) cells[4].firstChild.value = t.keep;
      if (document.activeElement !== cells[5].firstChild) cells[5].firstChild.value = t.most ?? '';
    });
    drawRecipes();
    const buyer = BUILDINGS.buyer;
    put($('buyer'), P.of(port, 'buyer').length ? `<div class="card line"><span>Your buying office orders logs, rice, fish and steel when what is here and coming falls below Keep.</span><select id="buyer-berth" aria-label="Berth for the buying office"><option value="">Any berth</option>${mine().map(b => `<option value="${b.id}" ${b.id === port.buyerBerth ? 'selected' : ''}>${berthName(b.id)}</option>`).join('')}</select></div>`
      : `<div class="card slotcard line"><span>Want cargo ordered for you?<br><span class="soft">A buying office orders what you choose to keep. ${cash(buyer.cost)}</span></span>${P.unlocked(s, buyer) ? '<button data-build="buyer">Build</button>' : `<span class="soft">Needs ${buyer.trust} trust</span>`}</div>`);
    put($('bank'), `<h2>Bank</h2><p>${s.loan > 0 ? `You owe ${cash(s.loan)}. A quarter of what you earn goes towards it.` : `If you fall below ${cash(RULES.loan / 2)}, the bank lends ${cash(RULES.loan)} and takes back ${cash(RULES.loanRepay)} from what you earn.`}</p><button data-borrow ${s.money < RULES.loan / 2 ? '' : 'disabled'}>Borrow ${cash(RULES.loan)}</button>`);
  }

  function drawTools() {
    put($('tools'), `<h2>Roads</h2>${Object.entries(LAY).map(([k, o]) => `<button data-tool="${k}" class="${k === tool ? 'on' : ''}">${o.name} <kbd>${o.key}</kbd><small>${o.cost()}</small></button>`).join('')}<h2>Buildings</h2>` + TYPES.map(t => `<button data-tool="${t}" title="${BUILDINGS[t].blurb}. ${cash(BUILDINGS[t].upkeep)} a day to run" ${P.unlocked(s, BUILDINGS[t]) ? '' : 'disabled'} class="${t === tool ? 'on' : ''} ${s.money < BUILDINGS[t].cost ? 'poor' : ''}">${BUILDINGS[t].name}<small>${P.unlocked(s, BUILDINGS[t]) ? cash(BUILDINGS[t].cost) : `Needs ${BUILDINGS[t].trust} trust`}${BUILDINGS[t].recipe ? ` ${recipeIcons(RECIPES[BUILDINGS[t].recipe])}` : ''}</small></button>`).join('') + `<button data-tool="reserve" class="${tool === 'reserve' ? 'on' : ''}">Reserve yards<small>keep for one good</small></button><button data-tool="upgrade" class="${tool === 'upgrade' ? 'on' : ''}">Upgrade<small>one for each building</small></button>`);
  }
  const choices = (chosen, id) => `<select id="${id}" aria-label="Keep for"><option value="">Anything</option>${Object.keys(GOODS).filter(k => P.unlocked(s, GOODS[k])).map(k => `<option value="${k}" ${k === chosen ? 'selected' : ''}>${cap(GOODS[k].name)}</option>`).join('')}</select>`;

  function contents(boxes) {
    const n = {};
    for (const b of boxes) n[b.good] = (n[b.good] || 0) + 1;
    return Object.entries(n).map(([k, v]) => some(v, k)).join(', ') || 'Empty';
  }
  function drawInspector() {
    if (tool === 'reserve') return put($('inspector'), `<span>Keep yards for</span>${choices(keepFor, 'keep-tool')}<button data-drop>Done</button>`);
    if (tool === 'upgrade') return put($('inspector'), `<span>${upKey ? UPGRADES.yard[upKey].blurb : 'Each building can have one upgrade, for good'}.</span><button data-drop>Done</button>`);
    if (LAY[tool]) return put($('inspector'), `<span><b>${LAY[tool].name}</b>: ${drag ? layingNote() : LAY[tool].cost()}</span>${tool === 'station' ? '<button data-turn>Turn (R)</button>' : ''}<button data-drop>Done</button>`);
    if (tool) return put($('inspector'), `<span><b>${BUILDINGS[tool].name}</b>: ${BUILDINGS[tool].recipe ? recipeIcons(RECIPES[BUILDINGS[tool].recipe]) : BUILDINGS[tool].blurb}. ${cash(BUILDINGS[tool].cost)} to build, ${cash(BUILDINGS[tool].upkeep)} a day.</span><button data-drop>Done</button>`);
    const b = P.byId(port, chosen), stop = port.stations.find(o => o.id === chosen), mover = port.movers.find(o => o.id === chosen);
    if (stop) return drawStation(stop);
    if (mover) return put($('inspector'), `<span><b>Mover</b>: ${doing(mover)}</span>`);
    if (!b) return put($('inspector'), traffic ? trafficNote() : '');
    const spec = BUILDINGS[b.type], recipe = RECIPES[spec.recipe];
    const inside = o => Object.entries(o).filter(([, n]) => n).map(([k, n]) => some(n, k)).join(', ');
    const berth = b.type === 'berth' && berthDetail(b);
    const up = UPGRADES[b.type]?.[b.up], text = b.boxes ? contents(b.boxes) + (b.closing ? '. Being removed' : '') : recipe ? `${recipeIcons(recipe, up?.yield)}. ${P.status(s, port, b)}. ${inside(b.input) ? `Holds ${inside(b.input)}. ` : ''}${inside(b.output) ? `${inside(b.output)} to go out. ` : ''}` : berth ? berth.text : P.status(s, port, b) || spec.blurb;
    if (b.type === 'booker' && !b.closing) return drawBooker(b);
    const asking = sure.id === b.id && performance.now() < sure.until, wrong = !b.closing && R.trouble(port, b);
    put($('inspector'), `<span><b>${b.type === 'berth' ? berthName(b.id) : spec.name}</b>${up ? ` (${up.name.toLowerCase()})` : ''}${text ? ': ' + text : ''}${wrong && !/Not connected/.test(text) ? ` <span class="bad">Not connected: ${wrong}</span>` : ''}</span>${b.type === 'yard' ? `<span>Keep for</span>${choices(b.only, 'keep-yard')}` : ''}${UPGRADES[b.type] && !up && !b.closing ? '<button data-improve>Upgrade</button>' : ''}${recipe && !b.closing ? `<button data-pause>${b.paused ? 'Resume' : 'Pause'}</button>` : ''}${berth?.button || ''}${berth?.button ? '' : `<button data-remove>${b.closing ? 'Keep it' : asking ? `Sure? ${cash(spec.cost * RULES.refund)} back` : 'Remove'}</button>`}`);
  }

  function drawBooker(b) {
    const job = s.contracts.find(c => c.booker === b.id), ready = b.good && P.byId(port, b.berth), asking = sure.id === b.id && performance.now() < sure.until;
    const doing = job ? `on ${some(job.qty, job.good)}` : !ready ? '<span class="bad">needs setting up</span>' : 'no job yet';
    const products = Object.keys(GOODS).filter(k => GOODS[k].contract && P.unlocked(s, GOODS[k]));
    const places = berths().filter(o => b.berth === o.id || !P.bookerAt(port, o) && P.cranesAt(port, o).length);
    put($('inspector'), `<span><b>Booker</b>: ${doing}</span>
      <select id="booker-good" aria-label="Product"><option value="">Product</option>${products.map(k => `<option value="${k}" ${k === b.good ? 'selected' : ''}>${cap(GOODS[k].name)}</option>`).join('')}</select>
      <select id="booker-berth" aria-label="Berth it runs"><option value="">Berth</option>${places.map(o => `<option value="${o.id}" ${o.id === b.berth ? 'selected' : ''}>${berthName(o.id)}</option>`).join('')}</select>
      <button data-remove>${asking ? `Sure? ${cash(BUILDINGS.booker.cost * RULES.refund)} back` : 'Remove'}</button>`);
  }

  function drawStation(o) {
    const gate = R.net(port).gates.get(`s${o.id}`), behind = P.byId(port, gate.serves[0]), yards = gate.serves.length, busy = port.movers.filter(m => m.target === gate.id).length;
    const serves = !behind ? 'nothing' : behind.type === 'yard' ? plural(yards, 'yard') : `a ${BUILDINGS[behind.type].name.toLowerCase()}`;
    put($('inspector'), `<span><b>Station</b> for ${serves}${gate.road < 0 ? '. <span class="bad">Needs a road in front</span>' : busy ? `. ${plural(busy, 'mover')} on the way or here` : ''}</span><select id="station-use" aria-label="What it is for">${Object.entries(USES).map(([k, v]) => `<option value="${k}" ${k === o.use ? 'selected' : ''}>${v}</option>`).join('')}</select><button data-unstop="${o.id}">Remove</button>`);
  }
  function trafficNote() {
    const sq = hover && R.square(hover.x, hover.y);
    if (hover && R.isRoad(port, sq)) {
      const at = o => [0, 1, 2, 3].map(h => o[sq * 4 + h] || 0), flow = Math.round(at(port.flow).reduce((a, b) => a + b)), jam = Math.max(...at(port.jam)), why = cause(sq);
      return `<span><b>Road</b>: ${plural(flow, 'mover')} an hour${jam >= 0.5 ? `, losing up to ${lost(jam)} each` : ', no waiting'}${why ? `. Now ${why}` : ''}</span>`;
    }
    return `<span class="key"><b>Traffic</b> <i style="background:${FLOW[0]}"></i>moving <i style="background:${FLOW[1]}"></i>slow <i style="background:${FLOW[2]}"></i>queueing. Thicker is busier. Point at a road for more.</span>`;
  }
  const placeName = end => { const b = P.byId(port, end.id); return b ? b.type === 'crane' ? 'a crane' : `a ${BUILDINGS[b.type].name.toLowerCase()}` : 'nowhere'; };
  const WHY = { 'no road': 'The road ends here', 'no way': 'No road leads where it needs to go', beside: 'Waiting beside the road to join it', turn: 'Letting another mover go first' };
  function doing(m) {
    const job = !m.task ? m.box ? `holding ${some(1, m.box.good)} with nowhere to take it` : m.parked ? 'parked, waiting for work' : 'going back to its depot'
      : m.box ? `taking ${some(1, m.box.good)} to ${placeName(m.task.to)}` : `fetching ${some(1, m.task.good)} from ${placeName(m.task.from)}`;
    const why = WHY[m.why] || m.by?.length && cap(queueFor(m));
    return `${job}${why && m.stuck > 0.1 ? `. <span class="bad">${why}${m.stuck > 1 ? `, for ${span(m.stuck)}` : ''}</span>` : ''}`;
  }
  const layingNote = () => {
    const path = drag.path, n = new Set(path.filter(sq => !R.isRoad(port, sq))).size;
    if (tool === 'road') return n ? `${plural(n, 'new square')}, ${cash(n * RULES.roadCost)}` : 'Joins these roads, free';
    if (tool === 'clear') { const k = new Set(path.filter(sq => R.isRoad(port, sq))).size; return `${plural(k, 'road square')}, ${cash(k * RULES.roadCost)} back`; }
    return 'Movers will only go this way';
  };

  function askUpgrade(id) {
    const b = P.byId(port, id), options = UPGRADES[b.type];
    $('upgrade').dataset.id = id;
    $('upgrade').innerHTML = `<h2>Upgrade this ${BUILDINGS[b.type].name.toLowerCase()}</h2><p class="soft">It can have one of these, for good.</p>${Object.entries(options).map(([k, o]) => `<div class="card line"><span><b>${o.name}</b><br>${o.blurb}<br><span class="soft">${cash(o.cost)}, then ${cash(o.upkeep)} more a day</span></span><button class="primary" data-pick="${k}" ${s.money < o.cost ? 'disabled' : ''}>${s.money < o.cost ? 'Too dear' : 'Choose'}</button></div>`).join('')}${b.type === 'yard' ? '<p class="soft">After choosing, click other yards to give them the same.</p>' : ''}<button data-shut>Cancel</button>`;
    $('upgrade').showModal();
  }

  function drawPanels() {
    $('money').textContent = cash(s.money);
    $('money').classList.toggle('bad', s.money < 0);
    $('upkeep').textContent = `${cash(P.dailyCost(port))} a day`;
    $('trust').textContent = s.trust;
    $('clock').textContent = when(s.time);
    $('space').textContent = `${Math.max(0, P.freeSlots(port))} of ${P.capacity(port)}`;
    $('restart').textContent = sure.id === 'restart' && performance.now() < sure.until ? 'Sure?' : 'New game';
    const [text, bad] = hint();
    if ($('hint').textContent !== text) $('hint').textContent = text;
    $('hint').classList.toggle('bad', !!bad);
    drawGoods();
    drawTools();
    drawInspector();
    drawForm();
    drawBerths();
    if (tab === 'contracts') drawContracts();
    if (tab === 'stock') drawStock();
    if (tab === 'movers') drawMovers();
    $('tabs').children[0].classList.toggle('new', !!port.passing || s.offers.some(o => o.rush));
  }

  // The camera looks at a point of the map, in pixels at a zoom of 1.

  let ratio = 1, gliding = null;
  const held = new Set(), mouse = { x: -1, y: -1, drag: null, near: false, over: false };
  const size = () => ({ w: canvas.clientWidth, h: canvas.clientHeight });
  const least = () => Math.max(0.16, Math.min(size().w / (W * T), size().h / (H * T)));
  function aim(x, y, z = cam.z) {
    const { w, h } = size(), pad = 3 * T;
    cam.z = Math.min(2.5, Math.max(least(), z));
    const fit = (v, view, whole) => { const half = view / 2 / cam.z; return half * 2 > whole + pad * 2 ? whole / 2 : Math.min(whole + pad - half, Math.max(half - pad, v)); };
    cam.x = fit(x, w, W * T);
    cam.y = fit(y, h, H * T);
  }
  const toMap = (px, py) => ({ x: cam.x + (px - size().w / 2) / cam.z, y: cam.y + (py - size().h / 2) / cam.z });
  function zoomAt(px, py, z) {
    const before = toMap(px, py);
    cam.z = Math.min(2.5, Math.max(least(), z));
    const after = toMap(px, py);
    aim(cam.x + before.x - after.x, cam.y + before.y - after.y);
  }
  const lookAt = (x, y, z) => { gliding = { x: (x + 0.5) * T, y: (y + 0.5) * T, z: z ?? Math.max(cam.z, 0.9) }; };
  function goHome(now) {
    const all = port.buildings, mid = (k, side) => all.reduce((n, b) => n + b[k] + side(b.type) / 2, 0) / all.length;
    lookAt(mid('x', P.width) + 2, mid('y', P.height), 1.2);
    if (now) { aim(gliding.x, gliding.y, gliding.z); gliding = null; }
  }
  function moveCamera(dt) {
    const keys = (...names) => names.some(k => held.has(k)), edge = mouse.near && !mouse.drag && edgeOn, near = 6;
    const dx = (keys('d', 'arrowright') || edge && mouse.x >= innerWidth - near) - (keys('a', 'arrowleft') || edge && mouse.x <= near);
    const dy = (keys('s', 'arrowdown') || edge && mouse.y >= innerHeight - near) - (keys('w', 'arrowup') || edge && mouse.y <= near);
    if (dx || dy) { gliding = null; aim(cam.x + dx * dt * 900 / cam.z, cam.y + dy * dt * 900 / cam.z); }
    if (!gliding) return;
    const k = still ? 1 : 1 - Math.exp(-dt * 9), { x, y, z } = gliding;
    aim(cam.x + (x - cam.x) * k, cam.y + (y - cam.y) * k, cam.z + (z - cam.z) * k);
    if (Math.abs(x - cam.x) + Math.abs(y - cam.y) < 2 || still) gliding = null;
  }
  let edgeOn = true;
  try { edgeOn = localStorage.getItem(EDGE) !== '0'; } catch {}

  // Map. Icons are drawn once per size and then copied.

  const images = Object.fromEntries(Object.keys(GOODS).map(k => { const i = new Image(); i.onload = () => { sprites = {}; }; i.src = svg(k); return [k, i]; }));
  let sprites = {};
  const cam = { x: 0, y: 0, z: 1 };
  function goods(k, x, y, size) {
    const px = size * cam.z * ratio, fine = px <= 24 ? 24 : px <= 48 ? 48 : 96, key = k + fine;
    if (!sprites[key]) {
      const c = sprites[key] = document.createElement('canvas');
      c.width = c.height = fine;
      if (images[k].complete) c.getContext('2d').drawImage(images[k], 0, 0, fine, fine);
    }
    g.drawImage(sprites[key], x, y, size, size);
  }
  const box = (x, y, w, h, r, fill) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); };
  const text = (t, x, y, fill, size = 14, weight = 600, align = 'center') => {
    g.font = `${weight} ${size}px Overpass, "Segoe UI", sans-serif`;
    g.textAlign = align; g.fillStyle = fill; g.fillText(t, x, y);
  };

  const ROAD = '#84888a';
  function drawRoads(seenBy) {
    const n = R.net(port), lines = cam.z > 0.35;
    g.lineWidth = 1.5;
    n.squares.forEach((sq, i) => {
      const cx = R.xOf(sq), cy = R.yOf(sq);
      if (!seenBy(cx, cy, 1, 1)) return;
      const x = cx * T, y = cy * T, mask = n.mask[i], joins = [0, 1, 2, 3].filter(h => mask >> h & 1 || port.roads[R.beside(sq, h)] >> R.back(h) & 1);
      g.fillStyle = ROAD;
      g.fillRect(x + 2, y + 2, 36, 36);
      for (const h of joins) g.fillRect(x + [2, 36, 2, -0.5][h], y + [-0.5, 2, 36, 2][h], h % 2 ? 4.5 : 36, h % 2 ? 36 : 4.5);
      if (!lines) return;
      const straight = joins.length === 2 && joins[1] - joins[0] === 2;
      for (const h of joins) {
        const two = mask >> h & 1 && port.roads[R.beside(sq, h)] >> R.back(h) & 1, dx = [0, 1, 0, -1][h], dy = [-1, 0, 1, 0][h];
        if (two) {
          if (joins.length > 2) continue;
          g.strokeStyle = '#d9dad2'; g.beginPath(); g.moveTo(x + 20 + dx * (straight ? 0 : 4), y + 20 + dy * (straight ? 0 : 4)); g.lineTo(x + 20 + dx * 11, y + 20 + dy * 11); g.stroke();
        } else if (mask >> h & 1) {
          const ax = x + 20 + dx * 14, ay = y + 20 + dy * 14;
          g.fillStyle = '#f4f2ea'; g.beginPath(); g.moveTo(ax + dx * 6, ay + dy * 6); g.lineTo(ax - dx * 5 + dy * 8, ay - dy * 5 + dx * 8); g.lineTo(ax - dx * 5 - dy * 8, ay - dy * 5 - dx * 8); g.fill();
          g.fillStyle = ROAD;
        }
      }
    });
  }
  function drawStop(x, y, dir, use, fine = true) {
    g.save();
    g.translate(x + 20, y + 20);
    g.rotate(dir * Math.PI / 2);
    box(-18, -20, 36, 38, 0, ROAD);
    g.strokeStyle = fine ? '#e9c46a' : '#a8321f'; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(-16.5, -18); g.lineTo(-16.5, 16.5); g.lineTo(16.5, 16.5); g.lineTo(16.5, -18); g.stroke();
    g.fillStyle = '#f4f2ea';
    const arrow = (at, up) => { g.beginPath(); g.moveTo(at, up ? 1 : 13); g.lineTo(at - 5, up ? 8 : 6); g.lineTo(at + 5, up ? 8 : 6); g.fill(); };
    if (use !== 'load') arrow(use === 'both' ? -7 : 0, false);
    if (use !== 'unload') arrow(use === 'both' ? 7 : 0, true);
    g.restore();
  }
  const FLOW = ['#39a0c6', '#f0a31c', '#c8281a'];
  function drawTraffic(seenBy) {
    g.lineCap = 'round';
    for (const k of new Set([...Object.keys(port.flow), ...Object.keys(port.jam)])) {
      const sq = Math.floor(k / 4), h = k % 4, x = R.xOf(sq), y = R.yOf(sq), jam = port.jam[k] || 0;
      if (!R.isRoad(port, sq) || !seenBy(x, y, 1, 1)) continue;
      const dx = [0, 1, 0, -1][h], dy = [-1, 0, 1, 0][h], cx = (x + 0.5 + dy * 0.22) * T, cy = (y + 0.5 - dx * 0.22) * T;
      g.strokeStyle = FLOW[jam >= JAM_AT ? 2 : jam >= SLOW_AT ? 1 : 0];
      g.lineWidth = Math.min(15, 4 + (port.flow[k] || 0));
      g.beginPath(); g.moveTo(cx - dx * 12, cy - dy * 12); g.lineTo(cx + dx * 20, cy + dy * 20); g.stroke();
    }
    g.lineCap = 'butt';
  }
  const spot = m => { const at = R.drawn(port, m, carry / DT); return [(at.x + 0.5) * T, (at.y + 0.5) * T]; };
  // Rings the movers that are holding each other up, with an arrow from each to the one in its way.
  function drawLocks(now) {
    const ring = R.gridlock(port).flatMap(o => o.movers), picked = port.movers.find(m => m.id === chosen && m.stuck > 0.05);
    const arrow = (m, colour) => {
      for (const o of port.movers) if (m.by?.includes(o.id) && (o.held.length || o.off)) {
        const [ax, ay] = spot(m), [bx, by] = spot(o), far = Math.hypot(bx - ax, by - ay) || 1, dx = (bx - ax) / far, dy = (by - ay) / far, ex = bx - dx * 14, ey = by - dy * 14;
        g.strokeStyle = g.fillStyle = colour; g.lineWidth = 3;
        g.beginPath(); g.moveTo(ax + dx * 14, ay + dy * 14); g.lineTo(ex, ey); g.stroke();
        g.beginPath(); g.moveTo(ex + dx * 5, ey + dy * 5); g.lineTo(ex - dx * 7 + dy * 7, ey - dy * 7 - dx * 7); g.lineTo(ex - dx * 7 - dy * 7, ey - dy * 7 + dx * 7); g.fill();
      }
    };
    if (picked && !ring.includes(picked.id)) arrow(picked, '#22292b');
    for (const m of port.movers) if (ring.includes(m.id)) {
      const [x, y] = spot(m);
      g.strokeStyle = '#c8281a'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 17 + (still ? 0 : Math.sin(now / 250) * 2), 0, 7); g.stroke();
      arrow(m, '#c8281a');
    }
  }
  function badge(x, y) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fillStyle = '#a8321f'; g.fill(); text('!', x, y + 5, '#fff', 14, 700); }
  function drawMover(m, at, x, y) {
    g.save();
    g.translate(x, y);
    g.rotate(at.angle);
    box(-7.5, -12, 15, 24, 3, m.id === chosen ? '#1f5f70' : '#22292b');
    box(-5.5, -10.5, 11, 5, 1.5, m.task ? '#e9c46a' : '#8d979a');
    if (!m.box) box(-5, -3, 10, 12, 1, '#4a5558');
    g.restore();
    if (m.box) { const a = at.angle; goods(m.box.good, x - Math.sin(a) * 3 - 6.5, y + Math.cos(a) * 3 - 6.5, 13); }
  }

  function drawShip(ship, x, y) {
    const n = ship.qty, size = n <= 21 ? 15 : n <= 40 ? 11 : 9, rows = Math.floor(48 / (size + 1)), cols = Math.ceil(n / rows), len = Math.min(156, Math.max(84, 46 + cols * (size + 1)));
    const l = x + (160 - len) / 2, top = y + 10, h = 60;
    g.beginPath();
    g.moveTo(l + 5, top); g.lineTo(l + len - 24, top);
    g.quadraticCurveTo(l + len - 5, top + 6, l + len, top + h / 2);
    g.quadraticCurveTo(l + len - 5, top + h - 6, l + len - 24, top + h);
    g.lineTo(l + 5, top + h); g.quadraticCurveTo(l, top + h / 2, l + 5, top);
    g.fillStyle = ship.kind === 'in' ? '#33444a' : '#6b4b35'; g.fill();
    box(l + 6, top + 14, 12, h - 28, 2, '#e9e6dc');
    box(l + 9, top + 24, 6, 12, 1, '#33444a');
    box(l + 22, top + 5, cols * (size + 1) + 3, 50, 2, '#00000038');
    const aboard = ship.kind === 'in' ? ship.left : ship.qty - ship.left - ship.staged;
    for (let i = 0; i < aboard; i++) goods(ship.good, l + 24 + Math.floor(i / rows) * (size + 1), top + 7 + (i % rows) * (size + 1), size);
  }

  // A gold corner marks an upgraded building.
  const star = (x, y) => { g.beginPath(); g.moveTo(x - 11, y); g.lineTo(x, y); g.lineTo(x, y + 11); g.fillStyle = '#d49a1f'; g.fill(); };

  function drawFactory(b, x, y) {
    const [dark, light] = LOOK[b.type] || ['#6d7f86', '#84979e'], recipe = RECIPES[BUILDINGS[b.type].recipe], w = P.width(b.type) * T, h = P.height(b.type) * T;
    box(x + 2, y + 2, w - 4, h - 4, 2, '#0000002e');
    box(x + 3, y + 2, w - 6, h - 8, 2, dark);
    for (let i = 0; i < 3; i++) box(x + 6, y + 5 + i * 12, w - 12, 10, 1, light);
    const out = Object.keys(recipe.out)[0];
    box(x + w / 2 - 15, y + 7, 30, 30, 15, '#fbfaf6');
    goods(out, x + w / 2 - 11, y + 11, 22);
    box(x + 7, y + 46, w - 14, 5, 1, '#00000055');
    if (b.progress != null) box(x + 7, y + 46, Math.max(1, (w - 14) * b.progress), 5, 1, b.paused ? '#c9c4b2' : '#e9c46a');
    let slot = 0;
    for (const set of [b.input, b.output]) for (const k in set) for (let i = 0; i < set[k] && slot < 5; i++) goods(k, x + 6 + slot++ * 14, y + 55, 13);
  }

  function drawMap(dt) {
    const { w, h } = size(), from = toMap(0, 0), to = toMap(w, h), zoom = cam.z * ratio;
    const seenBy = (x, y, wide, high, pad = 1) => (x + wide + pad) * T > from.x && (x - pad) * T < to.x && (y + high + pad) * T > from.y && (y - pad) * T < to.y;
    const x0 = Math.max(0, Math.floor(from.x / T)), x1 = Math.min(W, Math.ceil(to.x / T)), y0 = Math.max(0, Math.floor(from.y / T)), y1 = Math.min(H, Math.ceil(to.y / T));
    const wide = to.x - from.x, high = to.y - from.y, shore = QUAY * T, road = TOWN * T;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#4f7f8c'; g.fillRect(0, 0, canvas.width, canvas.height);
    g.setTransform(zoom, 0, 0, zoom, canvas.width / 2 - cam.x * zoom, canvas.height / 2 - cam.y * zoom);
    g.fillStyle = '#dedbd0'; g.fillRect(from.x, shore, wide, Math.max(0, to.y - shore));
    g.fillStyle = '#c4c2b8'; g.fillRect(0, shore, W * T, T);
    g.fillStyle = '#6e706b'; g.fillRect(from.x, shore - 4, wide, 6);
    g.fillStyle = '#cfd3c0'; g.fillRect(from.x, shore + 2, road - from.x, high);
    g.fillStyle = '#6a6f70'; g.fillRect(road, shore + 2, T, H * T - shore);
    g.strokeStyle = '#d5d2c4'; g.lineWidth = 2; g.setLineDash([14, 14]);
    g.beginPath(); g.moveTo(road + T / 2, shore + 8); g.lineTo(road + T / 2, H * T); g.stroke(); g.setLineDash([]);
    for (let i = Math.max(0, y0 - QUAY - 1); i < Math.min(H - QUAY - 1, y1); i++) for (let j = 0; j < TOWN; j++) if ((i * 7 + j * 3) % 5) box(j * T + 6, (i + QUAY + 1) * T - 14, 28, 22 + (i * 5 + j) % 3 * 4, 2, ['#b9a58c', '#a8b0a4', '#bfae9e', '#9faab0'][(i * 3 + j) % 4]);
    g.strokeStyle = '#5b8b98'; g.beginPath();
    for (let i = x0 - x0 % 2; i < x1; i += 2) { const x = i * T + i * 31 % 40, y = 12 + i * 47 % 136; g.moveTo(x, y); g.lineTo(x + 14 + i % 4 * 6, y); }
    g.stroke();
    g.fillStyle = '#00000018';
    if (to.y > H * T) g.fillRect(from.x, H * T, wide, to.y - H * T);
    if (from.x < 0) g.fillRect(from.x, from.y, -from.x, high);
    if (to.x > W * T) g.fillRect(W * T, from.y, to.x - W * T, high);
    if (tool) {
      g.strokeStyle = '#22292b1f'; g.lineWidth = 1 / cam.z; g.beginPath();
      for (let x = x0; x <= x1; x++) { g.moveTo(x * T, y0 * T); g.lineTo(x * T, y1 * T); }
      for (let y = y0; y <= y1; y++) { g.moveTo(x0 * T, y * T); g.lineTo(x1 * T, y * T); }
      g.stroke();
    }

    drawRoads(seenBy);
    if (traffic) drawTraffic(seenBy);
    for (const o of port.stations) if (seenBy(o.x, o.y, 1, 1)) drawStop(o.x * T, o.y * T, o.dir, o.use, R.net(port).gates.get(`s${o.id}`).road >= 0);

    for (const b of port.buildings) {
      if (!seenBy(b.x, b.y, P.width(b.type), P.height(b.type))) continue;
      const x = b.x * T, y = b.y * T;
      g.globalAlpha = b.closing ? 0.45 : 1;
      if (b.type === 'berth') { box(x + 2, y + 5, 156, 73, 2, '#426f7c'); text(`Berth ${berths().indexOf(b) + 1}`, x + 150, y + 24, '#b9d2d8', 14, 600, 'right'); }
      else if (BUILDINGS[b.type].holds) {
        box(x + 1, y + 1, 78, 78, 2, b.type === 'cold' ? '#a9c9d6' : '#c9ad7f'); box(x + 5, y + 5, 70, 70, 1, b.type === 'cold' ? '#dcebf1' : '#eadcc0');
        b.boxes.forEach((o, i) => goods(o.good, x + 7 + i % 6 * 11, y + 8 + Math.floor(i / 6) * 11, 11));
      } else if (b.boxes && b.type !== 'crane') {
        const many = P.slotsOf(b) > 4;
        box(x + 1, y + 1, 38, 38, 1, b.type !== 'yard' ? '#e6d6b2' : b.up === 'chilled' ? '#dcebf1' : '#f4f2ea');
        if (b.only) { g.globalAlpha *= 0.28; goods(b.only, x + 7, y + 7, 26); g.globalAlpha = b.closing ? 0.45 : 1; box(x + 1, y + 36, 38, 3, 0, '#1f5f70'); }
        b.boxes.forEach((o, i) => many ? goods(o.good, x + 3 + i % 3 * 12, y + 3 + Math.floor(i / 3) * 12, 11) : goods(o.good, x + 3 + (i % 2) * 18, y + 3 + Math.floor(i / 2) * 18, 16));
      } else if (RECIPES[BUILDINGS[b.type].recipe]) drawFactory(b, x, y);
      else if (b.type !== 'crane') {
        box(x + 2, y + 2, 36, 36, 2, LOOK[b.type]?.[0] || '#8b9492');
        if (b.type === 'depot') text(port.movers.filter(m => m.parked === b.id).length, x + 20, y + 26, '#f4f2ea', 17, 700);
        if (b.type === 'office') for (let i = 0; i < 9; i++) box(x + 8 + i % 3 * 9, y + 8 + Math.floor(i / 3) * 9, 6, 6, 1, '#e9e6dc');
        if (b.type === 'buyer') { box(x + 9, y + 8, 22, 24, 1, '#f4f2ea'); for (let i = 0; i < 4; i++) box(x + 12, y + 12 + i * 5, 16, 2, 0, '#8a6f95'); }
        if (b.type === 'booker') { box(x + 8, y + 9, 24, 22, 1, '#f4f2ea'); box(x + 8, y + 9, 24, 6, 1, '#c77f1a'); if (b.good) goods(b.good, x + 13, y + 16, 14); }
        if (b.type === 'bay') { box(x - 18, y + 6, 15, 20, 1, '#f4f2ea'); box(x - 17, y + 27, 13, 8, 2, '#8c4a43'); }
      }
      if (b.up && b.type !== 'crane') star(x + P.width(b.type) * T - 2, y + (b.type === 'berth' ? 7 : 2));
      g.globalAlpha = 1;
    }

    const ease = still ? 1 : 1 - Math.exp(-dt * 3 * Math.max(1, speed));
    const queue = {};
    for (const ship of port.ships) {
      if (ship.state === 'sailing') continue;
      const berth = P.byId(port, ship.berth);
      const to = ship.state === 'working' ? { x: berth.x * T, y: berth.y * T } : { x: (berth.x + (queue[berth.id] = (queue[berth.id] || 0) + 1) * 1.5) * T, y: -6 };
      const at = seen.get(ship.id) || { x: to.x + 900, y: -6 };
      at.x += (to.x - at.x) * ease; at.y += (to.y - at.y) * ease; at.ship = ship;
      seen.set(ship.id, at);
    }
    for (const [id, at] of seen) if (!port.ships.some(o => o.id === id)) { seen.delete(id); leaving.push({ ...at, far: at.x - 1100 }); }
    leaving = leaving.filter(at => at.x > at.far);
    for (const at of leaving) { at.x -= dt * 200 * Math.max(1, speed); at.y += (-6 - at.y) * ease; drawShip(at.ship, at.x, at.y); }
    for (const at of seen.values()) drawShip(at.ship, at.x, at.y);

    for (const b of P.of(port, 'crane')) {
      if (!seenBy(b.x, b.y, 1, 1)) continue;
      const x = b.x * T, y = b.y * T;
      g.globalAlpha = b.closing ? 0.45 : 1;
      box(x + 2, y + 2, 36, 36, 1, '#adaba0'); box(x + 6, y + 2, 28, 10, 2, '#b98a3a'); box(x + 17, y - 38, 6, 46, 1, '#b98a3a'); box(x + 12, y - 40, 16, 5, 1, '#7d5b20');
      b.boxes.forEach((o, i) => b.boxes.length > 6 ? goods(o.good, x + 2 + i % 4 * 9, y + 29 - Math.floor(i / 4) * 9, 9) : goods(o.good, x + 2 + i % 3 * 12, y + 26 - Math.floor(i / 3) * 13, 12));
      if (b.up) star(x + 38, y + 2);
      const ship = b.work > 0 && port.ships.find(o => o.state === 'working' && P.cranesAt(port, P.byId(port, o.berth)).includes(b));
      if (ship) goods(ship.good, x + 12, y - 36 + 48 * (ship.kind === 'in' ? b.work : 1 - b.work), 16);
      g.globalAlpha = 1;
    }
    const beside = {};
    for (const m of port.movers) {
      const at = R.drawn(port, m, carry / DT);
      if (at.hidden || !seenBy(at.x, at.y, 1, 1, 2)) continue;
      const k = m.off ? beside[m.off.sq] = (beside[m.off.sq] || 0) + 1 : 0;
      drawMover(m, at, (at.x + 0.5) * T + (k ? 24 : 0), (at.y + 0.5) * T - (k ? 8 + k * 9 : 0));
    }

    drawLocks(last);

    if (cam.z > 0.3) for (const b of port.buildings) if (!b.closing && seenBy(b.x, b.y, 1, 1) && R.trouble(port, b)) badge((b.x + P.width(b.type)) * T - 9, b.y * T + 9);
    const marked = P.byId(port, chosen) || port.stations.find(o => o.id === chosen);
    if (marked) { g.strokeStyle = '#22292b'; g.lineWidth = 2; g.strokeRect(marked.x * T, marked.y * T, (marked.type ? P.width(marked.type) : 1) * T, (marked.type ? P.height(marked.type) : 1) * T); }
    drawLaying();
    if (hover && BUILDINGS[tool]) {
      g.globalAlpha = 0.55;
      box(hover.x * T, hover.y * T, P.width(tool) * T, P.height(tool) * T, 2, P.canPlace(s, port, tool, hover.x, hover.y) ? '#a8321f' : '#3b6e42');
      g.globalAlpha = 1;
    }
  }

  // The road, station or removal about to happen.
  function drawLaying() {
    if (!LAY[tool] || !hover && !drag) return;
    if (tool === 'station') {
      const ways = R.facings(port, hover.x, hover.y), dir = ways[turn % ways.length], x = hover.x * T, y = hover.y * T;
      g.globalAlpha = 0.75;
      if (dir == null) box(x, y, T, T, 2, '#a8321f88');
      else drawStop(x, y, dir, 'both', !R.checkStation(s, port, hover.x, hover.y, dir));
      g.globalAlpha = 1;
      return;
    }
    const path = drag?.path || [R.square(hover.x, hover.y)], wrong = tool === 'road' && R.checkRoad(s, port, path);
    g.globalAlpha = 0.6;
    for (const sq of path) box(R.xOf(sq) * T + 2, R.yOf(sq) * T + 2, 36, 36, 2, tool === 'clear' ? '#a8321f' : wrong ? '#c0694f' : tool === 'oneway' ? '#1f5f70' : '#3b6e42');
    g.globalAlpha = 1;
    if (path.length < 2) return;
    const [a, b] = path.slice(-2), dx = R.xOf(b) - R.xOf(a), dy = R.yOf(b) - R.yOf(a), x = R.xOf(b) * T + 20, y = R.yOf(b) * T + 20;
    if (tool === 'oneway') { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x + dx * 12, y + dy * 12); g.lineTo(x - dx * 8 + dy * 11, y - dy * 8 + dx * 11); g.lineTo(x - dx * 8 - dy * 11, y - dy * 8 - dx * 11); g.fill(); }
  }
  // From one square to another along the longer side first.
  function bend(from, to) {
    const path = [R.square(from.x, from.y)], at = { ...from }, across = Math.abs(to.x - from.x) >= Math.abs(to.y - from.y) !== shift;
    for (const k of across ? ['x', 'y'] : ['y', 'x']) while (at[k] !== to[k]) { at[k] += Math.sign(to[k] - at[k]); path.push(R.square(at.x, at.y)); }
    return path;
  }
  const onMap = p => ({ x: Math.max(0, Math.min(W - 1, p.x)), y: Math.max(0, Math.min(H - 1, p.y)) });
  function finishLaying() {
    const { path } = drag, at = { x: R.xOf(path[0]), y: R.yOf(path[0]) };
    drag = null;
    if (tool === 'road') return attempt(R.buildRoad(s, port, path));
    if (tool === 'oneway') return attempt(R.oneWay(port, path));
    const stop = R.stationAt(port, path[0]), b = under(at);
    if (path.length === 1 && stop) return attempt(R.removeStation(s, port, stop.id));
    if (path.length === 1 && b) return confirmed(b.id) ? attempt(P.demolish(s, port, b.id)) : say(`Click again to remove this ${BUILDINGS[b.type].name.toLowerCase()} for ${cash(BUILDINGS[b.type].cost * RULES.refund)}.`);
    attempt(R.removeRoad(s, port, path));
  }

  function drawMini() {
    const k = 2 * (window.devicePixelRatio || 1);
    if (mini.width !== W * k) { mini.width = W * k; mini.height = H * k; }
    m.setTransform(k, 0, 0, k, 0, 0);
    m.fillStyle = '#dedbd0'; m.fillRect(0, 0, W, H);
    m.fillStyle = '#4f7f8c'; m.fillRect(0, 0, W, QUAY);
    m.fillStyle = '#6a6f70'; m.fillRect(TOWN, QUAY, 1, H);
    m.fillStyle = '#84888a';
    for (const sq of R.net(port).squares) m.fillRect(R.xOf(sq), R.yOf(sq), 1, 1);
    for (const b of port.buildings) { m.fillStyle = b.id === chosen ? '#c77f1a' : b.type === 'berth' ? '#22404a' : b.type === 'yard' ? '#9a8a62' : '#46565b'; m.fillRect(b.x, b.y, P.width(b.type), P.height(b.type)); }
    for (const o of port.ships) if (o.state !== 'sailing') { const b = P.byId(port, o.berth); m.fillStyle = '#e9c46a'; m.fillRect(b.x + 0.5, o.state === 'working' ? b.y + 0.5 : 0.3, 3, 1); }
    m.fillStyle = '#c8281a';
    for (const o of R.gridlock(port)) m.fillRect(R.xOf(o.at) - 1.5, R.yOf(o.at) - 1.5, 4, 4);
    const a = toMap(0, 0), z = toMap(size().w, size().h);
    m.strokeStyle = '#a8321f'; m.lineWidth = 0.8;
    m.strokeRect(Math.max(0.4, a.x / T), Math.max(0.4, a.y / T), Math.min(W, z.x / T) - Math.max(0, a.x / T) - 0.8, Math.min(H, z.y / T) - Math.max(0, a.y / T) - 0.8);
  }

  // Input

  function tile(e) {
    const p = toMap(e.clientX, e.clientY), x = Math.floor(p.x / T), y = Math.floor(p.y / T);
    return tool === 'berth' ? { x: Math.max(0, Math.min(W - 4, x - 1)), y: y < QUAY ? QUAY - 2 : y } : { x, y };
  }
  function moverAt(e) {
    const p = toMap(e.clientX, e.clientY);
    return port.movers.find(m => { const at = R.drawn(port, m, carry / DT); return !at.hidden && Math.hypot((at.x + 0.5) * T - p.x, (at.y + 0.5) * T - p.y) < 14; });
  }
  const under = p => port.buildings.find(b => p.x >= b.x && p.x < b.x + P.width(b.type) && p.y >= b.y && p.y < b.y + P.height(b.type));
  function confirmed(id) {
    if (sure.id === id && performance.now() < sure.until) { sure = { id: null, until: 0 }; return true; }
    sure = { id, until: performance.now() + 4000 };
    return false;
  }
  const attempt = (err, done) => { if (err) say(err + '.', true); else { notice = null; if (done) say(done); save(); } return !err; };

  addEventListener('pointermove', e => {
    Object.assign(mouse, { x: e.clientX, y: e.clientY, near: true });
    mouse.over = e.target === canvas;
    hover = mouse.over ? tile(e) : null;
    if (drag) { drag.to = onMap(tile(e)); drag.path = bend(drag.from, drag.to); }
    if (!mouse.drag) return;
    aim(mouse.drag.x - (e.clientX - mouse.drag.px) / cam.z, mouse.drag.y - (e.clientY - mouse.drag.py) / cam.z);
  });
  document.documentElement.addEventListener('pointerleave', () => { mouse.near = false; hover = null; });
  canvas.addEventListener('pointerdown', e => {
    if (e.button === 0 && LAY[tool] && tool !== 'station') {
      const from = onMap(tile(e));
      canvas.setPointerCapture(e.pointerId);
      drag = { from, to: from, path: [R.square(from.x, from.y)] };
      return;
    }
    if (e.button !== 1) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    gliding = null;
    mouse.drag = { px: e.clientX, py: e.clientY, x: cam.x, y: cam.y };
  });
  for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, e => { if (end === 'pointercancel' || e.button === 1) mouse.drag = null; if (drag && end === 'pointerup' && e.button === 0) { finishLaying(); painted = 0; } });
  canvas.addEventListener('wheel', e => { e.preventDefault(); gliding = null; zoomAt(e.clientX, e.clientY, cam.z * Math.exp(-Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), 100) * 0.002)); }, { passive: false });
  canvas.addEventListener('contextmenu', e => { e.preventDefault(); if (drag) { drag = null; return; } setTool(null); chosen = null; });
  const jump = e => { const r = mini.getBoundingClientRect(); gliding = null; aim((e.clientX - r.left - mini.clientLeft) / mini.clientWidth * W * T, (e.clientY - r.top - mini.clientTop) / mini.clientHeight * H * T); };
  mini.addEventListener('pointerdown', e => { mini.setPointerCapture(e.pointerId); jump(e); });
  mini.addEventListener('pointermove', e => { if (e.buttons & 1) jump(e); });
  canvas.addEventListener('click', e => {
    const p = tile(e);
    if (tool === 'station') { const ways = R.facings(port, p.x, p.y); return attempt(R.buildStation(s, port, p.x, p.y, ways[turn % ways.length])); }
    if (LAY[tool]) return;
    if (tool === 'reserve') { const b = under(p); return attempt(b ? P.reserve(port, b.id, b.only === keepFor ? null : keepFor) : 'Click a yard'); }
    if (tool === 'upgrade') {
      const b = under(p);
      if (!b || !UPGRADES[b.type]) return attempt(b ? 'That has no upgrades' : 'Click a building');
      if (upKey && b.type === 'yard') return attempt(P.upgrade(s, port, b.id, upKey));
      if (b.up) return attempt(`It already has ${UPGRADES[b.type][b.up].name.toLowerCase()}`);
      return askUpgrade(b.id);
    }
    if (tool) {
      const ok = attempt(P.build(s, port, tool, p.x, p.y));
      if (ok && R.needsStation(tool) && R.trouble(port, under(p))) say('Now give it a station, facing a road. Press F.');
      if (ok && tool === 'booker') { setTool(null); chosen = under(p).id; }
      return;
    }
    chosen = moverAt(e)?.id ?? under(p)?.id ?? R.stationAt(port, R.square(p.x, p.y))?.id ?? null;
  });

  const ACTIONS = {
    speed: v => setSpeed(+v),
    tab: v => setTab(tab === v ? null : v),
    tool: v => setTool(v),
    keys: () => showKeys(),
    traffic: () => setTraffic(!traffic),
    spot: v => { setTraffic(true); lookAt(R.xOf(+v), R.yOf(+v), 1.6); },
    drop: () => setTool(null),
    turn: () => { turn++; },
    unstop: v => attempt(R.removeStation(s, port, +v)),
    improve: () => askUpgrade(chosen),
    shut: () => { $('upgrade').close(); $('keys').close(); },
    pick: v => {
      const b = P.byId(port, +$('upgrade').dataset.id);
      $('upgrade').close();
      if (!b || !attempt(P.upgrade(s, port, b.id, v), `${BUILDINGS[b.type].name} upgraded: ${UPGRADES[b.type][v].name.toLowerCase()}.`) || b.type !== 'yard') return;
      setTab('build');
      if (tool !== 'upgrade') setTool('upgrade');
      upKey = v;
    },
    fold: v => { if (!opened.delete(+v)) opened.add(+v); },
    show: v => { const b = P.byId(port, +v); setTool(null); chosen = b.id; lookAt(b.x + 2, b.y + 4); },
    build: v => { setTab('build'); if (tool !== v) setTool(v); },
    accept: v => attempt(P.acceptContract(s, port, +v)),
    order: (v, d) => startOrder(v, +d.need, +d.by, +d.for),
    collect: v => openCollection(v),
    passing: () => { const o = port.passing; attempt(P.takePassing(s, port), o && `Bought ${some(o.qty, o.good)} from the passing ship.`); },
    hire: v => { for (let i = 0; i < (+v || 1) && attempt(P.buyMover(s, port)); i++); },
    sack: () => { if (confirmed('mover')) attempt(P.sellMover(s, port)); },
    prefer: v => { P.prefer(port, v); save(); },
    again: (v, d) => { openOrder(v, +d.n); attempt(P.order(s, port, { ...draft, auto: undefined }), `${cap(some(+d.n, v))} ordered, due ${when(draft.arrival)}.`); draft.auto = true; },
    good: v => { draft.good = v; draft.auto = true; },
    qty: v => { draft.qty = Math.min(RULES.maxShip, Math.max(RULES.minShip, draft.qty + +v)); },
    hours: v => { draft.auto = false; draft.arrival = Math.max(Math.ceil(soonest()), Math.round(draft.arrival / 6) * 6 + +v); },
    stop: v => { P.cancelStanding(port, +v); save(); },
    away: v => { if (confirmed(+v)) attempt(P.sendAway(port, +v)); },
    borrow: () => attempt(P.borrow(s), `Borrowed ${cash(RULES.loan)}.`),
    pause: () => { const b = P.byId(port, chosen); b.paused = !b.paused; },
    remove: () => { const b = P.byId(port, chosen); if (b.closing || confirmed(chosen)) attempt(P.demolish(s, port, chosen)); },
  };
  document.addEventListener('click', e => {
    painted = 0;
    guesses.clear();
    const button = e.target.closest('button');
    if (button) for (const [k, v] of Object.entries(button.dataset)) ACTIONS[k]?.(v, button.dataset);
    const track = e.target.closest('[data-track]');
    if (track && P.bookerAt(port, P.byId(port, +track.dataset.track))) attempt('A contract booker runs that berth');
    else if (track) {
      const r = track.getBoundingClientRect();
      if (tab !== 'ships') setTab('ships');
      draft.berth = +track.dataset.track;
      draft.auto = false;
      draft.arrival = Math.max(Math.ceil(soonest()), Math.round(s.time - BACK + (e.clientX - r.left) / r.width * VIEW));
    }
  });
  addEventListener('pointerdown', () => { pressing = performance.now() + 1000; });
  for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => setTimeout(() => { pressing = 0; }));
  $('next-free').addEventListener('click', () => { draft.auto = true; });
  $('cancel-book').addEventListener('click', () => { draft.contract = null; draft.auto = true; setTab('contracts'); });
  $('qty').addEventListener('input', () => { const n = Math.round(+$('qty').value); if (n) draft.qty = n; painted = 0; });
  $('qty').addEventListener('change', () => { draft.qty = Math.min(RULES.maxShip, Math.max(RULES.minShip, draft.qty)); $('qty').value = draft.qty; });
  $('berth').addEventListener('change', () => { $('berth').blur(); draft.berth = +$('berth').value; painted = 0; });
  $('inspector').addEventListener('change', e => {
    pressing = 0;
    e.target.blur();
    if (e.target.id === 'station-use') { R.setStation(port, chosen, e.target.value); save(); }
    if (e.target.id === 'keep-tool') keepFor = e.target.value || null;
    if (e.target.id === 'keep-yard') attempt(P.reserve(port, chosen, e.target.value));
    if (e.target.id.startsWith('booker')) {
      const b = P.byId(port, chosen);
      attempt(P.setBooker(s, port, chosen, e.target.id === 'booker-good' ? { good: e.target.value } : { berth: +e.target.value || null }));
      if (!notice && b.good && b.berth && !P.trade(port, b.good).keep) say(`Set a Keep for ${GOODS[b.good].name} under Stock, or trucks may sell what it could ship.`);
    }
    shown.delete($('inspector'));
    painted = 0;
  });
  $('repeat').innerHTML = [0, 1, 2, 3, 4, 5, 7, 10].map(d => `<option value="${d * 24}">${d ? `Every ${d === 1 ? 'day' : d + ' days'}` : 'No, just once'}</option>`).join('');
  $('repeat').addEventListener('change', () => { draft.every = +$('repeat').value; painted = 0; });
  $('form').addEventListener('submit', e => {
    e.preventDefault();
    const c = collecting(), o = { ...draft, qty: amount() };
    if (c) { if (attempt(P.bookCollection(s, port, o), `Ship booked for ${when(o.arrival)}.`)) setTab('contracts'); return; }
    if (!attempt(P.order(s, port, o), `${cap(some(o.qty, o.good))} ordered, due ${when(o.arrival)}.`)) return;
    draft.auto = true;
    draft.every = 0;
    if (s.contracts.length) setTab('contracts');
  });
  $('stock-rows').addEventListener('input', e => {
    const { sell, keep, most } = e.target.dataset;
    if (most) P.trade(port, most).most = e.target.value === '' ? null : Math.max(0, Math.round(+e.target.value) || 0);
    if (sell) P.trade(port, sell).sell = e.target.checked;
    if (keep) P.trade(port, keep).keep = Math.max(0, Math.round(+e.target.value) || 0);
    save();
  });
  $('slow').addEventListener('change', () => { try { localStorage.setItem(SLOW, $('slow').checked ? 1 : 0); } catch {} });
  try { $('slow').checked = localStorage.getItem(SLOW) !== '0'; } catch {}
  const point = e => {
    const plot = e.target.closest('[data-plot]'), was = peek;
    if (plot && e.type !== 'pointerleave') {
      const r = plot.getBoundingClientRect();
      peek = Math.floor(s.time) - RULES.useHours + Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * (RULES.useHours - 1));
    } else if (e.pointerType === 'mouse' || e.type === 'pointerdown') peek = null;
    if (peek !== was) { pressing = 0; drawMovers(); }
  };
  for (const type of ['pointermove', 'pointerdown', 'pointerleave']) $('movers').addEventListener(type, point);
  $('buyer').addEventListener('change', e => { e.target.blur(); port.buyerBerth = +e.target.value || null; painted = pressing = 0; save(); });
  $('restart').addEventListener('click', () => {
    if (!confirmed('restart')) return;
    seen.clear(); leaving = []; notice = null; chosen = null;
    draft = { ...draft, good: 'log', berth: null, auto: true, contract: null, every: 0 };
    s = P.newGame(); [port] = s.ports; R.watch(port); setSpeed(0); setTab('contracts'); goHome(); save();
  });
  const TABS = ['contracts', 'ships', 'movers', 'stock', 'build'];
  const KEYS = [['W A S D or arrows', 'Move the map'], ['Mouse at the edge', 'Move the map'], ['Wheel', 'Zoom towards the cursor'], ['Middle button', 'Drag the map'], ['H', 'Go to your port'], ['1 to 5', 'Open or close a panel'], ['T', 'Timetable'], ['M', 'Minimap'], ['V', 'Show traffic'], ['J', 'Go to a gridlock'], ['G', 'Lay roads'], ['O', 'Make a road one-way'], ['F', 'Place stations, and R to turn them'], ['X', 'Remove things'], ['Space', 'Pause or play'], ['- and +', 'Slower or faster'], ['Right click or Esc', 'Put down what you are building'], ['?', 'This list']];
  function showKeys() {
    $('keys').innerHTML = `<h2>Keys</h2><table><tbody>${KEYS.map(([k, v]) => `<tr><td><b>${k}</b></td><td>${v}</td></tr>`).join('')}</tbody></table><label class="check"><input type="checkbox" id="edge" ${edgeOn ? 'checked' : ''}> Move the map when the mouse is at the edge of the window</label><button data-shut>Close</button>`;
    $('keys').showModal();
  }
  $('keys').addEventListener('change', e => { edgeOn = e.target.checked; try { localStorage.setItem(EDGE, edgeOn ? 1 : 0); } catch {} });
  const PRESS = {
    escape: () => { if (drag) { drag = null; return; } if (!tool && chosen == null) setTab(null); setTool(null); chosen = null; },
    ' ': () => setSpeed(speed ? 0 : 1),
    h: () => goHome(),
    t: () => { $('berths').hidden = !$('berths').hidden; },
    m: () => { mini.hidden = !mini.hidden; },
    v: () => setTraffic(!traffic),
    j: () => showLock(),
    '-': () => setSpeed({ 8: 3, 3: 1 }[speed] || 0),
    '+': () => setSpeed({ 0: 1, 1: 3 }[speed] || 8),
    '?': () => showKeys(),
    r: () => { turn++; },
  };
  for (const [k, o] of Object.entries(LAY)) PRESS[o.key.toLowerCase()] = () => { if (tool !== k) setTool(k); else setTool(null); };
  PRESS['='] = PRESS['+'];
  TABS.forEach((name, i) => { PRESS[i + 1] = () => setTab(tab === name ? null : name); });
  addEventListener('keydown', e => {
    const key = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (e.target.closest('input:not([type=checkbox]), select')) { if (key === 'escape') e.target.blur(); return; }
    if (key === ' ' || key.startsWith('arrow')) e.preventDefault();
    held.add(key);
    if (key === 'shift') turnCorner(true);
    if (e.repeat || !PRESS[key]) return;
    document.activeElement?.blur();
    PRESS[key]();
    painted = 0;
  });
  addEventListener('keyup', e => { held.delete(e.key.toLowerCase()); if (e.key === 'Shift') turnCorner(false); });
  const turnCorner = on => { shift = on; if (drag) drag.path = bend(drag.from, drag.to); };
  addEventListener('blur', () => held.clear());
  addEventListener('pagehide', save);
  setInterval(save, 3000);

  const fit = () => {
    ratio = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);
    aim(cam.x, cam.y);
  };

  function tell(events) {
    const spoiled = {};
    for (const e of events) {
      if ((e.type === 'rush' || e.type === 'passing') && $('slow').checked && speed > 1) setSpeed(1);
      if (e.type === 'rush') say(`Rush job: ${some(e.qty, e.good)}, at nearly double the usual pay. See Contracts.`);
      if (e.type === 'passing') say(`A passing ship is selling ${some(e.qty, e.good)} cheaply. See Contracts.`);
      if (e.type === 'gridlock') { if ($('slow').checked && speed > 1) setSpeed(1); notice = null; }
      if (e.type === 'lost') say(`${e.customer} has had enough and gone elsewhere for a while.`, true);
      if (e.type === 'bonus') say(`${e.customer} paid a ${cash(e.pay)} bonus for the finished deal.`);
      if (e.type === 'spoiled') spoiled[e.good] = (spoiled[e.good] || 0) + 1;
      if (e.type === 'refused') say(`You could not pay for the repeat order of ${some(e.qty, e.good)}, so it was skipped.`, true);
      if (e.type === 'broke') say(`Your buying office could not pay for ${some(e.qty, e.good)}.`, true);
      if (e.type === 'booked') say(`Your contract booker took ${some(e.qty, e.good)} for ${cash(e.pay)}.`);
      if (e.type === 'unloaded') say(`${cap(some(e.qty, e.good))} unloaded${e.fee ? `, with ${cash(e.fee)} in overstay fees` : ''}.`, e.fee > 0);
      if (e.type === 'delivered') say(e.sent < e.qty ? `${e.customer} got ${e.sent} of ${some(e.qty, e.good)} and paid ${cash(e.pay)}.` : `${e.customer} paid ${cash(e.pay)}${e.late ? ', less for being late' : '. Trust went up'}.`, e.late > 0 || e.sent < e.qty);
      if (e.type === 'gaveUp') say(`The ${GOODS[e.good].name} ship at ${berthName(e.berth)} gave up waiting and left.`, true);
      if (e.type === 'failed') say(`You missed the contract for ${e.customer}. They charged a penalty and trust fell.`, true);
      if (e.type === 'unlocked') say(`Customers trust you enough to open a ${e.names.join(' and ').toLowerCase()}. New contracts will follow.`);
    }
    for (const k in spoiled) say(`${cap(some(spoiled[k], k))} spoiled.`, true);
  }

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    for (carry += dt * speed * HOURS_PER_SECOND; carry >= DT; carry -= DT) P.step(s, DT);
    if (s.events.length) tell(s.events.splice(0));
    if (now - painted > 250) { painted = now; drawPanels(); }
    moveCamera(dt);
    drawMap(dt);
    if (!mini.hidden) drawMini();
    requestAnimationFrame(frame);
  }

  function start(data) {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(SAVE)); } catch {}
    s = P.load(data) || P.load(saved) || P.newGame();
    [port] = s.ports;
    setSpeed(0);
    setTab('contracts');
    R.watch(port);
    fit();
    goHome(true);
    new ResizeObserver(fit).observe(canvas);
    requestAnimationFrame(t => { last = t; frame(t); });
  }
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => s);
  if (hot?.ready) hot.ready(start); else start(hot?.data);
}
