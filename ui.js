{
  const P = window.PortSim, $ = id => document.getElementById(id);
  const T = 40, HOURS_PER_SECOND = 0.8, DT = 0.05, SAVES = ['port-3', 'port-2', 'port-mvp-1'];
  const PAINT = { red: '#e0452f', yellow: '#f6bd2d', blue: '#3b62d9', green: '#35a56f' };
  const BLURB = {
    berth: 'one more ship at once', crane: 'moves boxes on and off', yard: 'stores 4 boxes', bay: 'trucks boxes in and out',
    stage: 'holds boxes for the next ship', sorter: 'fills loading blocks early',
  };
  const UPGRADES = { speed: ['Speed', 'faster movers'], capacity: ['Capacity', 'more movers or room'] };
  const TILE = { crane: '#ff6a2b', bay: '#9aa6a8', sorter: '#8d6bb5' };
  const MOVER = { crane: '#16252c', bay: '#4a5a61', sorter: '#4d3270' };
  const VIEW_BACK = 12, VIEW_AHEAD = 72, VIEW = VIEW_BACK + VIEW_AHEAD;
  const canvas = $('map'), g = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cash = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-GB');
  const stamp = t => `Day ${Math.floor(t / 24) + 1}, ${String(Math.floor(t % 24)).padStart(2, '0')}:00`;

  let s, speed = 0, tool = null, picked = null, hover = null, notice = null, carry = 0, last = 0, confirmUntil = 0, painted = 0;
  let seen = new Map(), leaving = [], floats = [], offersKey = '', rowsKey = '';

  function load() {
    for (const key of SAVES) {
      try { const found = P.migrate(JSON.parse(localStorage.getItem(key))); if (found) return found; } catch {}
    }
    return P.newGame();
  }
  function save() { try { localStorage.setItem(SAVES[0], JSON.stringify(s)); } catch {} }

  const berths = () => [...P.of(s, 'berth')].sort((a, b) => a.x - b.x);
  const say = (text, bad) => { notice = { text, bad, until: performance.now() + 5000 }; };

  function setSpeed(n) {
    speed = n;
    for (const b of $('speeds').children) b.classList.toggle('on', +b.dataset.speed === n);
  }
  function setTool(t) {
    tool = tool === t ? null : t;
    picked = null;
    for (const b of $('tools').children) b.classList.toggle('on', b.dataset.tool === tool);
  }

  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  function describe(b) {
    const { name, paths } = P.BUILD[b.type], now = P.level(b);
    const say = { speed: l => `${l.speed}x speed`, capacity: l => l.movers ? plural(l.movers, 'mover') : `${l.slots} boxes` };
    const tracks = Object.keys(paths).filter(t => !paths[tool] || t === tool);
    if (!tracks.length) return `${name}: no upgrades.`;
    return `${name}: ` + tracks.map(t => {
      const next = P.nextLevel(b, t);
      return say[t](now) + (next ? `, ${say[t](next)} for ${cash(next.cost)} and ${cash(next.upkeep - (paths[t][b[t] - 1].upkeep))} more a day` : ' (top)');
    }).join('. ') + '.';
  }

  function hint() {
    if (notice && performance.now() < notice.until) return [notice.text, notice.bad];
    if (tool === 'remove') return ['Click something to remove it for half its price. Click again to cancel.'];
    if (UPGRADES[tool]) return [hover && under(hover) ? describe(under(hover)) : tool === 'speed'
      ? 'Click a crane, truck bay or sorter to make its movers faster. Prices are on the map.' : 'Click a crane, truck bay or sorter for more movers, or storage for more room.'];
    if (tool === 'stage') return ['Click directly below a crane to place its loading block. It needs a sorter to fill it.'];
    if (tool) return [`Click the map to place a ${P.BUILD[tool].name.toLowerCase()}. Esc to stop.`];
    if (picked) return ['Click a berth on the timeline to book it in. The dark line is the time the work needs.'];
    if (s.money < 0) return ['You are in debt. Finish ships to earn your way out, or remove things for cash.', true];
    if (!s.stats.served && !s.ships.length) return ['Pick an offer to book your first ship.'];
    if (!s.stats.served && !speed) return ['Your ship is booked. Press 1x to start the clock.'];
    if (!s.ships.length) return ['Nothing booked. Pick an offer.'];
    if (hover && under(hover) && under(hover).type !== 'berth') return [describe(under(hover))];
    if (P.of(s, 'stage').length && !P.of(s, 'sorter').length) return ['Loading blocks need a sorter to fill them.', true];
    return [''];
  }

  function book(berth) {
    const offer = s.offers.find(o => o.id === picked);
    if (!offer) return;
    const err = P.accept(s, picked, berth.id);
    if (err) return say(err, true);
    picked = null;
    say(`${offer.name} booked. Due ${stamp(offer.arrival)}.`);
    save();
  }

  const chips = o => P.COLOURS.filter(c => o[c]).map(c =>
    `<span class="chip" style="background:${PAINT[c]};color:${c === 'blue' ? '#fff' : '#16252c'}">${o[c]} ${c}</span>`).join('');

  function drawOffers() {
    const key = s.offers.map(o => o.id).join() + '|' + picked;
    if (key !== offersKey) {
      offersKey = key;
      $('offers').innerHTML = [...s.offers].sort((a, b) => a.arrival - b.arrival).map(o => `
        <div class="offer ${o.id === picked ? 'sel' : ''}">
          <button class="take" data-take="${o.id}" aria-pressed="${o.id === picked}">
            <span class="top"><span>${o.name}</span><span>${cash(o.pay)}</span></span>
            <span class="cargo"><span>Drops off</span><span class="chips">${chips(o.cargoIn)}</span></span>
            <span class="cargo"><span>Collects</span><span class="chips">${chips(o.cargoOut)}</span></span>
            Stays ${o.window}h, then ${cash(o.fee)} an hour late
          </button>
          <span class="when" data-when="${o.arrival}"></span><button class="no" data-no="${o.id}">Dismiss</button>
        </div>`).join('') || '<p>No offers right now. More will come.</p>';
    }
    for (const e of $('offers').querySelectorAll('[data-when]')) e.textContent = `Arrives in ${Math.ceil(e.dataset.when - s.time)}h`;
  }

  const pct = t => (t - s.time + VIEW_BACK) / VIEW * 100;
  const wide = h => h / VIEW * 100;
  const bar = (cls, from, hours) => Number.isFinite(hours) ? `<i class="${cls}" style="left:${pct(from)}%;width:${wide(hours)}%"></i>` : '';
  const shown = t => Math.max(t, s.time - VIEW_BACK);
  const slot = (start, to, cls) => `<div class="slot ${cls}" style="left:${pct(shown(start))}%;width:${wide(to - shown(start))}%"></div>`;
  const label = (start, text, until) => `<b class="label" style="left:${pct(shown(start))}%;max-width:${wide(Math.max(0, until - shown(start)))}%">${text}</b>`;
  const hours = h => h == null ? '…' : `${h < 9.95 ? h.toFixed(1) : Math.round(h)}h`;

  function left(order, now) {
    return P.COLOURS.filter(c => order[c]).map(c => now[c]
      ? `<span class="chip" style="background:${PAINT[c]};color:${c === 'blue' ? '#fff' : '#16252c'}">${now[c]} of ${order[c]} ${c}</span>`
      : `<span class="chip done">${c} done</span>`).join('');
  }

  function shipDetail(ship) {
    const took = s.time - ship.arrival;
    const over = took > ship.window;
    const times = `<span class="times"><b>${ship.name}</b>
      <span>Booked <b>${ship.window}h</b></span>
      <span>Estimate <b>${hours(ship.estimate)}</b></span>
      <span class="${over ? 'over' : ''}">So far <b>${hours(took)}</b></span>
      ${over ? `<span class="over">Late fee <b>${cash(P.lateFee(s, ship))}</b></span>` : ''}</span>`;
    const { busy, total } = P.moversAt(s, ship), why = busy < total && P.holdUp(s, ship);
    return `${times}<span class="cargo-left"><span>To unload</span>${left(ship.orderIn, ship.cargoIn)}<span>To load</span>${left(ship.orderOut, ship.cargoOut)}
      <span class="${why ? 'over' : ''}">${busy} of ${plural(total, 'mover')} busy${why ? ', ' + why : ''}</span></span>`;
  }

  function drawTimeline() {
    const list = berths(), key = list.map(b => b.id).join();
    if (key !== rowsKey) {
      rowsKey = key;
      $('rows').innerHTML = list.map((b, i) => `<div class="berth"><button data-berth="${b.id}"><span class="who">Berth ${i + 1}<small></small></span><span class="track"></span></button><div class="detail"></div></div>`).join('');
    }
    let ticks = '';
    const every = $('ticks').clientWidth < 420 ? 24 : 12;
    for (let d = Math.ceil((s.time - VIEW_BACK) / every) * every; d < s.time + VIEW_AHEAD - (every === 24 ? 10 : 4); d += every)
      if (d >= 0) ticks += `<span style="left:${pct(d)}%">${d % 24 ? '12:00' : 'Day ' + (d / 24 + 1)}</span>`;
    $('ticks').innerHTML = ticks;
    const offer = s.offers.find(o => o.id === picked);
    list.forEach((b, i) => {
      const row = $('rows').children[i], cranes = P.cranesAt(s, b);
      row.classList.toggle('pick', !!offer && cranes.length > 0);
      row.querySelector('small').textContent = cranes.length ? `${plural(cranes.length, 'crane')}, ${plural(cranes.reduce((n, c) => n + c.carriers.length, 0), 'mover')}` : 'Needs a crane';
      const mine = s.ships.filter(o => o.berth === b.id);
      const open = offer && cranes.length > 0, work = open ? P.estimate(s, offer, b) : 0;
      const planned = P.plan(s, b, open ? offer : null);
      const slots = (planned || [...mine, ...(open ? [offer] : [])].sort((p, q) => p.arrival - q.arrival).map(ship => ({ ship }))).filter(o => o.end !== Infinity);
      let html = slots.filter(o => o.ship !== offer).map(({ ship: o, start, end }) => {
        const late = s.time > P.due(o), docked = o.state === 'working';
        return slot(o.arrival, Math.max(P.due(o), late ? s.time : 0), late ? 'late' : '') + (s.auto.on && planned ? slot(start, end, 'hold') : '')
          + bar('est', docked ? o.berthed : o.state === 'waiting' ? s.time : o.arrival, docked ? o.estimate : P.estimate(s, o, b))
          + (o.state === 'booked' ? '' : bar('took', o.arrival, s.time - o.arrival));
      }).join('');
      let verdict = '';
      if (open) {
        const n = slots.findIndex(o => o.ship === offer), clash = planned && n >= 0 && (slots[n].start > offer.arrival || slots[n + 1]?.ship.arrival < slots[n].end);
        const slow = work > offer.window;
        verdict = work == null ? 'Working it out…' : clash ? 'Overlaps' : slow ? 'Too slow' : `Book, ${hours(work)} work`;
        html += slot(offer.arrival, P.due(offer), 'ghost' + (clash || slow ? ' clash' : '')) + bar('est', offer.arrival, work);
      }
      html += slots.map((o, n) => label(o.ship.arrival, o.ship === offer ? verdict : o.ship.name, slots[n + 1]?.ship.arrival ?? Infinity)).join('');
      row.querySelector('.track').innerHTML = html + `<div class="now" style="left:${wide(VIEW_BACK)}%"></div>`;
      const docked = mine.find(o => o.state === 'working'), waiting = mine.filter(o => o.state === 'waiting');
      row.querySelector('.detail').innerHTML = (docked ? shipDetail(docked) : '')
        + waiting.map(o => `<span class="over">${o.name} has waited ${hours(s.time - o.arrival)} of its ${o.window}h at anchor</span>`).join('');
    });
    $('log').hidden = !s.log.length;
    $('left').innerHTML = s.log.map(o => `<tr><td>${o.name}</td><td>${o.window}h</td><td>${hours(o.estimate)}</td>
      <td class="${o.took > o.window ? 'over' : ''}">${hours(o.took)}${o.waited > 0.5 ? ` <small>(${hours(o.waited)} waiting)</small>` : ''}</td><td>${cash(o.pay - o.fee)}</td></tr>`).join('');
  }

  const AUTO_NOTES = {
    estimated: () => 'Reserves the estimated work time. Fits in the most ships, but a busy port can run over.',
    actual: () => `Reserves the estimate, adjusted by how your last ships really went. ${s.log.some(o => o.estimate) ? `They took ${P.pace(s).toFixed(1)}x the estimate.` : 'No ships to learn from yet.'}`,
    fixed: () => `Reserves ${s.auto.fixed}h for every ship and skips any that need longer.`,
  };
  function drawAuto() {
    const { on, mode, fixed, gap } = s.auto;
    $('auto-on').checked = on;
    $('auto-settings').hidden = !on;
    for (const m of Object.keys(AUTO_NOTES)) $('auto-' + m).checked = m === mode;
    $('auto-hours-row').hidden = mode !== 'fixed';
    for (const [id, value] of [['auto-hours', fixed], ['auto-gap', gap]]) if (document.activeElement !== $(id)) $(id).value = value;
    $('auto-note').textContent = on ? AUTO_NOTES[mode]() : 'Books offers for you when they fit a berth and should leave on time.';
  }

  function drawPanels() {
    $('money').textContent = cash(s.money);
    $('money').classList.toggle('debt', s.money < 0);
    $('upkeep').textContent = `${cash(P.dailyCost(s))} a day to run`;
    $('clock').textContent = stamp(s.time);
    $('served').textContent = `${s.stats.onTime} of ${s.stats.served} on time`;
    $('space').textContent = `${Math.max(0, P.freeSlots(s))} of ${P.capacity(s)}`;
    $('restart').textContent = performance.now() < confirmUntil ? 'Sure? Click again' : 'New game';
    const [text, bad] = hint();
    if ($('hint').textContent !== text) $('hint').textContent = text;
    $('hint').classList.toggle('bad', !!bad);
    for (const b of $('tools').children) if (P.BUILD[b.dataset.tool]) b.classList.toggle('poor', s.money < P.BUILD[b.dataset.tool].cost);
    if (picked && !s.offers.some(o => o.id === picked)) picked = null;
    drawAuto();
    drawOffers();
    drawTimeline();
  }

  // Small squares are collected by colour and painted together, which phones draw far faster.
  let batch = {};
  const square = (x, y, size, fill) => { (batch[fill] ??= new Path2D()).rect(x, y, size, size); };
  const flush = () => {
    for (const fill in batch) { g.fillStyle = fill; g.fill(batch[fill]); }
    batch = {};
  };
  const box = (x, y, w, h, r, fill) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); };
  const text = (t, x, y, fill, size = 15, weight = 600, align = 'center') => {
    g.font = `${weight} ${size}px Overpass, "Segoe UI", sans-serif`;
    g.textAlign = align; g.fillStyle = fill; g.fillText(t, x, y);
  };

  function drawShip(ship, x, y) {
    const n = ship.moves, size = n <= 24 ? 12 : n <= 50 ? 8 : n <= 90 ? 6 : 4, gap = size > 6 ? 2 : 1, len = Math.min(152, 84 + n * 2.2);
    const l = x + (160 - len) / 2, top = y + 10, h = 58;
    g.beginPath();
    g.moveTo(l + 8, top); g.lineTo(l + len - 24, top);
    g.quadraticCurveTo(l + len - 4, top + 6, l + len, top + h / 2);
    g.quadraticCurveTo(l + len - 4, top + h - 6, l + len - 24, top + h);
    g.lineTo(l + 8, top + h); g.quadraticCurveTo(l, top + h, l, top + h - 8); g.lineTo(l, top + 8); g.quadraticCurveTo(l, top, l + 8, top);
    g.fillStyle = '#16252c'; g.fill();
    box(l + 4, top + 12, 9, h - 24, 2, '#fff');
    const cells = P.COLOURS.flatMap(c => [...Array(ship.cargoIn[c]).fill([c, 1]), ...Array(ship.cargoOut[c]).fill([c, 0])]).sort((a, b) => b[1] - a[1]);
    const cols = Math.max(1, Math.floor((len - 38) / (size + gap)));
    const outlines = {};
    cells.forEach(([c, solid], i) => {
      const bx = l + 18 + (i % cols) * (size + gap), by = top + 6 + Math.floor(i / cols) * (size + gap);
      if (solid) return square(bx, by, size, PAINT[c]);
      (outlines[c] ??= new Path2D()).rect(bx + 1, by + 1, size - 2, size - 2);
    });
    flush();
    g.lineWidth = 1.5;
    for (const c in outlines) { g.strokeStyle = PAINT[c]; g.stroke(outlines[c]); }
  }

  function pips(b, x, y) {
    for (let i = 1; i < b.capacity; i++) box(x + 6 + (i - 1) * 7, y - 4, 5, 5, 1, '#fff');
    for (let i = 1; i < b.speed; i++) {
      g.beginPath(); g.moveTo(x + 36 - i * 7, y - 5); g.lineTo(x + 42 - i * 7, y - 1.5); g.lineTo(x + 36 - i * 7, y + 2);
      g.fillStyle = '#ffe08a'; g.fill();
    }
  }

  function drawMap(dt) {
    const scale = canvas.width / (P.W * T);
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.fillStyle = '#23708f'; g.fillRect(0, 0, 960, P.QUAY * T);
    g.fillStyle = '#e4e6e0'; g.fillRect(0, P.QUAY * T, 960, 560);
    g.fillStyle = '#c3c8c3'; g.fillRect(0, P.QUAY * T, 960, T);
    g.fillStyle = '#16252c'; g.fillRect(0, P.QUAY * T - 3, 960, 5);
    g.fillStyle = '#49555b'; g.fillRect(0, P.ROAD * T, 960, T);
    g.strokeStyle = '#dfe3df'; g.lineWidth = 2; g.setLineDash([14, 14]);
    g.beginPath(); g.moveTo(0, 13.5 * T); g.lineTo(960, 13.5 * T); g.stroke(); g.setLineDash([]);
    if (tool) {
      g.strokeStyle = '#16252c22'; g.lineWidth = 1; g.beginPath();
      for (let x = 0; x <= P.W; x++) { g.moveTo(x * T, 0); g.lineTo(x * T, 520); }
      for (let y = 0; y <= P.ROAD; y++) { g.moveTo(0, y * T); g.lineTo(960, y * T); }
      g.stroke();
    }

    for (const b of s.buildings) {
      const x = b.x * T, y = b.y * T;
      g.globalAlpha = b.closing ? 0.45 : 1;
      if (b.type === 'berth') { box(x + 2, y + 6, 156, 72, 8, '#2f86a8'); text(`Berth ${berths().indexOf(b) + 1}`, x + 80, y + 26, '#cfe8f1'); }
      if (b.boxes) {
        square(x + 1, y + 1, 38, b.type === 'yard' ? '#fff' : '#ffd9c7');
        const n = Math.sqrt(P.level(b).slots), pitch = 34 / n;
        b.boxes.forEach((o, i) => square(x + 3.5 + (i % n) * pitch, y + 3.5 + Math.floor(i / n) * pitch, pitch - 1.5, PAINT[o.colour || o]));
      }
      if (b.type === 'bay') { box(x + 5, y + 46, 20, 16, 2, '#dfe3df'); box(x + 27, y + 47, 9, 14, 3, '#ff6a2b'); }
      if (b.type === 'bay' || b.type === 'sorter') { box(x + 1, y + 1, 38, 38, 4, TILE[b.type]); pips(b, x, y + 36); }
      g.globalAlpha = 1;
    }

    flush();

    const ease = still ? 1 : 1 - Math.exp(-dt * 4 * Math.max(1, speed));
    let queue = 0;
    for (const ship of s.ships) {
      if (ship.state === 'booked') continue;
      const berth = s.buildings.find(b => b.id === ship.berth);
      const to = ship.state === 'working' ? { x: berth.x * T, y: berth.y * T } : { x: 800 - queue++ * 150, y: -8 };
      const at = seen.get(ship.id) || { x: 1000, y: -8 };
      at.x += (to.x - at.x) * ease; at.y += (to.y - at.y) * ease; at.ship = ship;
      seen.set(ship.id, at);
    }
    for (const [id, at] of seen) if (!s.ships.some(o => o.id === id)) { seen.delete(id); leaving.push(at); }
    leaving = leaving.filter(at => at.x > -200);
    for (const at of leaving) { at.x -= dt * 260 * Math.max(1, speed); at.y += (-8 - at.y) * ease; drawShip(at.ship, at.x, at.y); }
    for (const at of seen.values()) drawShip(at.ship, at.x, at.y);
    for (const at of seen.values()) {
      const { ship } = at, left = P.due(ship) - s.time;
      if (ship.state !== 'working') { text(ship.name, at.x + 80, at.y + 84, '#fff', 13); continue; }
      const { busy, total } = P.moversAt(s, ship), why = busy < total / 2 && P.holdUp(s, ship);
      text(`${ship.name}, ${left >= 0 ? Math.ceil(left) + 'h left' : 'late -' + cash(P.lateFee(s, ship))}`, at.x + 80, at.y - (why ? 20 : 4), left >= 0 ? '#fff' : '#ffc3b3', 15, 800);
      if (why) text(why[0].toUpperCase() + why.slice(1), at.x + 80, at.y - 3, '#ffe08a', 14);
    }

    for (const b of s.buildings) if (b.type === 'crane') {
      const x = b.x * T, y = b.y * T;
      g.globalAlpha = b.closing ? 0.45 : 1;
      box(x + 5, y + 8, 30, 26, 3, '#ff6a2b'); box(x + 16, y - 38, 8, 64, 2, '#ff6a2b'); box(x + 11, y - 40, 18, 6, 2, '#b8400f'); pips(b, x, y + 32);
      g.globalAlpha = 1;
    }
    const loads = [];
    for (const b of s.buildings) if (b.carriers) {
      const n = b.carriers.length, size = n === 1 ? 22 : n === 2 ? 17 : 14;
      b.carriers.forEach((c, i) => {
        const x = c.x * T + 20 + (n === 1 ? 0 : i % 2 ? 9 : -9) - size / 2, y = c.y * T + 20 + (n < 4 ? 0 : i > 1 ? 9 : -9) - size / 2;
        square(x, y, size, MOVER[b.type]);
        if (c.box) loads.push([x + 3, y + 3, size - 6, PAINT[c.box]]);
      });
    }
    flush();
    for (const load of loads) square(...load);
    flush();
    if (UPGRADES[tool]) for (const b of s.buildings) {
      const next = P.nextLevel(b, tool);
      if (!next || b.closing) continue;
      box(b.x * T + 1, b.y * T + 11, 38, 18, 4, s.money >= next.cost ? '#1c6b45' : '#55666e');
      text('$' + next.cost, b.x * T + 20, b.y * T + 25, '#fff', 13, 800);
    }

    if (hover && P.BUILD[tool]) {
      const w = tool === 'berth' ? 4 : 1, h = tool === 'berth' ? 2 : 1;
      g.globalAlpha = 0.6;
      box(hover.x * T, hover.y * T, w * T, h * T, 5, P.canPlace(s, tool, hover.x, hover.y) ? '#c62f1d' : '#35a56f');
      g.globalAlpha = 1;
    }
    if (hover && (tool === 'remove' || UPGRADES[tool])) {
      const b = under(hover);
      if (b) { g.strokeStyle = tool === 'remove' ? '#c62f1d' : '#16252c'; g.lineWidth = 3; g.strokeRect(b.x * T, b.y * T, (b.type === 'berth' ? 4 : 1) * T, (b.type === 'berth' ? 2 : 1) * T); }
    }
    floats = floats.filter(f => (f.age += dt) < 2.5);
    for (const f of floats) { g.globalAlpha = Math.min(1, 2.5 - f.age); text(f.text, f.x, f.y - (still ? 0 : f.age * 16), f.bad ? '#ffc3b3' : '#fff', 24, 800); g.globalAlpha = 1; }
  }

  const under = p => s.buildings.find(b => b.type !== 'berth' ? b.x === p.x && b.y === p.y : p.x >= b.x && p.x < b.x + 4 && p.y >= b.y && p.y < b.y + 2);
  function tile(e) {
    const r = canvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left) / r.width * P.W), y = Math.floor((e.clientY - r.top) / r.height * P.H);
    return tool === 'berth' ? { x: Math.max(0, Math.min(P.W - 4, x - 1)), y: y < P.QUAY ? P.QUAY - 2 : y } : { x, y };
  }

  canvas.addEventListener('pointermove', e => { hover = tile(e); });
  canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' || P.BUILD[tool]) hover = null; });
  canvas.addEventListener('click', e => {
    const p = tile(e), b = under(p);
    if (picked && b?.type === 'berth') return book(b);
    if (!tool) return;
    const err = UPGRADES[tool] ? (b ? P.upgrade(s, b.id, tool) : 'Nothing there') : tool === 'remove' ? (b ? P.demolish(s, b.id) : 'Nothing there') : P.build(s, tool, p.x, p.y);
    if (err) return say(err, true);
    notice = null;
    save();
  });
  $('tools').innerHTML = ['berth', 'crane', 'yard', 'bay', 'stage', 'sorter'].map(t =>
    `<button data-tool="${t}">${P.BUILD[t].name} ${cash(P.BUILD[t].cost)}<small>${BLURB[t]}</small></button>`).join('') + Object.entries(UPGRADES).map(([t, [name, blurb]]) => `<button data-tool="${t}" class="up">${name} upgrade<small>${blurb}</small></button>`).join('') + '<button data-tool="remove">Remove<small>half price back</small></button>';
  $('tools').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setTool(b.dataset.tool); });
  $('speeds').addEventListener('click', e => { if (e.target.dataset.speed) setSpeed(+e.target.dataset.speed); });
  $('offers').addEventListener('click', e => {
    const take = e.target.closest('[data-take]'), no = e.target.closest('[data-no]');
    if (take) { const id = +take.dataset.take; if (tool) setTool(tool); picked = picked === id ? null : id; }
    if (no) P.decline(s, +no.dataset.no);
  });
  $('rows').addEventListener('click', e => {
    const row = e.target.closest('[data-berth]');
    if (row && picked) book(s.buildings.find(b => b.id === +row.dataset.berth));
  });
  addEventListener('click', () => { painted = 0; });
  $('auto').addEventListener('input', () => {
    const number = (id, low, high, old) => $(id).value === '' ? old : Math.min(high, Math.max(low, Math.round(+$(id).value)));
    Object.assign(s.auto, {
      on: $('auto-on').checked, mode: Object.keys(AUTO_NOTES).find(m => $('auto-' + m).checked),
      fixed: number('auto-hours', 4, 168, s.auto.fixed), gap: number('auto-gap', 0, 48, s.auto.gap),
    });
    painted = 0;
    save();
  });
  $('restart').addEventListener('click', () => {
    if (performance.now() > confirmUntil) { confirmUntil = performance.now() + 3000; return; }
    confirmUntil = 0; seen.clear(); leaving = []; floats = []; picked = null; notice = null;
    s = P.newGame(); setSpeed(0); save();
  });
  addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (tool) setTool(tool); picked = null; }
    if (e.key === ' ' && !e.target.closest('button, input')) { e.preventDefault(); setSpeed(speed ? 0 : 1); }
  });
  addEventListener('pagehide', save);
  setInterval(save, 3000);

  const fit = new ResizeObserver(() => {
    const w = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio || 1));
    if (w && canvas.width !== w) { canvas.width = w; canvas.height = Math.round(w * P.H / P.W); }
  });
  fit.observe(canvas);

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    for (carry += dt * speed * HOURS_PER_SECOND; carry >= DT; carry -= DT) P.step(s, DT);
    for (const e of s.events.splice(0)) {
      const b = s.buildings.find(o => o.id === e.berth);
      if (e.type === 'booked') { say(`Auto-booked ${e.name} at Berth ${berths().indexOf(b) + 1}.`); continue; }
      floats.push({ text: `${e.pay >= e.fee ? '+' : ''}${cash(e.pay - e.fee)}`, x: (b.x + 2) * T, y: 120, age: 0, bad: e.fee > 0 });
      say(e.fee ? `${e.name} left late: ${cash(e.pay)} minus ${cash(e.fee)} in fees.` : `${e.name} left on time: ${cash(e.pay)}.`, e.fee > 0);
    }
    if (now - painted > 250) { painted = now; drawPanels(); }
    drawMap(dt);
    P.workOnEstimates(4);
    requestAnimationFrame(frame);
  }

  function start(data) {
    P.deferEstimates();
    s = P.migrate(data) || load();
    setSpeed(0);
    requestAnimationFrame(t => { last = t; frame(t); });
  }
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => s);
  if (hot?.ready) hot.ready(start); else start(hot?.data);
}
