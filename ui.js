{
  const P = window.PortSim, $ = id => document.getElementById(id);
  const T = 40, HOURS_PER_SECOND = 0.8, DT = 0.05, SAVE = 'port-mvp-1';
  const PAINT = { red: '#e0452f', yellow: '#f6bd2d', blue: '#3b62d9', green: '#35a56f' };
  const BLURB = { berth: 'one more ship at once', crane: 'moves boxes on and off', yard: 'stores 4 boxes', bay: 'trucks boxes in and out' };
  const VIEW_BACK = 12, VIEW_AHEAD = 72, VIEW = VIEW_BACK + VIEW_AHEAD;
  const canvas = $('map'), g = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cash = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-GB');
  const stamp = t => `Day ${Math.floor(t / 24) + 1}, ${String(Math.floor(t % 24)).padStart(2, '0')}:00`;

  let s, speed = 0, tool = null, picked = null, hover = null, notice = null, carry = 0, last = 0, confirmUntil = 0;
  let seen = new Map(), leaving = [], floats = [], offersKey = '', rowsKey = '';

  function load() {
    try { const old = JSON.parse(localStorage.getItem(SAVE)); if (old?.v === 1) return old; } catch {}
    return P.newGame();
  }
  function save() { try { localStorage.setItem(SAVE, JSON.stringify(s)); } catch {} }

  const berths = () => P.of(s, 'berth').sort((a, b) => a.x - b.x);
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

  function hint() {
    if (notice && performance.now() < notice.until) return [notice.text, notice.bad];
    if (tool === 'remove') return ['Click something to remove it for half its price. Click again to cancel.'];
    if (tool) return [`Click the map to place a ${P.BUILD[tool].name.toLowerCase()}. Esc to stop.`];
    if (picked) return ['Click a berth on the timeline to book it in. The thick line is roughly how long the work takes.'];
    if (s.money < 0) return ['You are in debt. Finish ships on time to earn your way out; you can still remove things for cash.', true];
    if (!s.stats.served && !s.ships.length) return ['Pick an offer to book your first ship.'];
    if (!s.stats.served && !speed) return ['Your ship is booked. Press 1x to start the clock.'];
    if (!s.ships.length) return ['Nothing booked. Pick an offer.'];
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
  const slot = (from, to, work, text, cls) =>
    `<div class="slot ${cls}" style="left:${pct(from)}%;width:${(to - from) / VIEW * 100}%">${text}${work ? `<i style="width:${Math.min(100, work / (to - from) * 100)}%"></i>` : ''}</div>`;

  function drawTimeline() {
    const list = berths(), key = list.map(b => b.id).join();
    if (key !== rowsKey) {
      rowsKey = key;
      $('rows').innerHTML = list.map((b, i) => `<button data-berth="${b.id}"><span class="who">Berth ${i + 1}<small></small></span><span class="track"></span></button>`).join('');
    }
    let ticks = '';
    for (let d = Math.ceil((s.time - VIEW_BACK) / 12) * 12; d < s.time + VIEW_AHEAD - 4; d += 12)
      if (d >= 0) ticks += `<span style="left:${pct(d)}%">${d % 24 ? '12:00' : 'Day ' + (d / 24 + 1)}</span>`;
    $('ticks').innerHTML = ticks;
    const offer = s.offers.find(o => o.id === picked);
    list.forEach((b, i) => {
      const row = $('rows').children[i], cranes = P.cranesAt(s, b).length;
      row.classList.toggle('pick', !!offer && cranes > 0);
      row.querySelector('small').textContent = cranes ? `${cranes} crane${cranes > 1 ? 's' : ''}` : 'Needs a crane';
      let html = s.ships.filter(o => o.berth === b.id).map(o => {
        const late = s.time > P.due(o);
        return slot(o.arrival, Math.max(P.due(o), late ? s.time : 0), o.state === 'booked' ? P.estimate(s, o, b) : 0, o.name, late ? 'late' : '');
      }).join('');
      if (offer && cranes) {
        const work = P.estimate(s, offer, b), clash = P.clashes(s, offer, b.id).length;
        html += slot(offer.arrival, P.due(offer), work, clash ? 'Overlaps' : work > offer.window ? 'Too slow' : 'Book here', 'ghost' + (clash || work > offer.window ? ' clash' : ''));
      }
      row.lastChild.innerHTML = html + `<div class="now" style="left:${VIEW_BACK / VIEW * 100}%"></div>`;
    });
  }

  function drawPanels() {
    $('money').textContent = cash(s.money);
    $('money').classList.toggle('debt', s.money < 0);
    $('upkeep').textContent = `${cash(s.buildings.reduce((n, b) => n + P.BUILD[b.type].upkeep, 0))} a day to run`;
    $('clock').textContent = stamp(s.time);
    $('served').textContent = `${s.stats.served} ships, ${s.stats.onTime} on time`;
    $('space').textContent = `${Math.max(0, P.freeSlots(s))} of ${P.capacity(s)}`;
    $('restart').textContent = performance.now() < confirmUntil ? 'Sure? Click again' : 'New game';
    const [text, bad] = hint();
    if ($('hint').textContent !== text) $('hint').textContent = text;
    $('hint').classList.toggle('bad', !!bad);
    for (const b of $('tools').children) if (P.BUILD[b.dataset.tool]) b.classList.toggle('poor', s.money < P.BUILD[b.dataset.tool].cost);
    if (picked && !s.offers.some(o => o.id === picked)) picked = null;
    drawOffers();
    drawTimeline();
  }

  const box = (x, y, w, h, r, fill) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); };
  const text = (t, x, y, fill, size = 15, weight = 600, align = 'center') => {
    g.font = `${weight} ${size}px Overpass, "Segoe UI", sans-serif`;
    g.textAlign = align; g.fillStyle = fill; g.fillText(t, x, y);
  };

  function drawShip(ship, x, y) {
    const n = ship.moves, size = n <= 24 ? 12 : 8, len = Math.min(152, 84 + n * 2.2);
    const l = x + (160 - len) / 2, top = y + 10, h = 58;
    g.beginPath();
    g.moveTo(l + 8, top); g.lineTo(l + len - 24, top);
    g.quadraticCurveTo(l + len - 4, top + 6, l + len, top + h / 2);
    g.quadraticCurveTo(l + len - 4, top + h - 6, l + len - 24, top + h);
    g.lineTo(l + 8, top + h); g.quadraticCurveTo(l, top + h, l, top + h - 8); g.lineTo(l, top + 8); g.quadraticCurveTo(l, top, l + 8, top);
    g.fillStyle = '#16252c'; g.fill();
    box(l + 4, top + 12, 9, h - 24, 2, '#fff');
    const cells = P.COLOURS.flatMap(c => [...Array(ship.cargoIn[c]).fill([c, 1]), ...Array(ship.cargoOut[c]).fill([c, 0])]).sort((a, b) => b[1] - a[1]);
    const cols = Math.max(1, Math.floor((len - 38) / (size + 2)));
    cells.forEach(([c, solid], i) => {
      const bx = l + 18 + (i % cols) * (size + 2), by = top + 6 + Math.floor(i / cols) * (size + 2);
      if (solid) return box(bx, by, size, size, 1.5, PAINT[c]);
      g.strokeStyle = PAINT[c]; g.lineWidth = 1.5; g.strokeRect(bx + 1, by + 1, size - 2, size - 2);
    });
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
      if (b.type === 'berth') { box(x + 2, y + 6, 156, 72, 8, '#2f86a8'); text(`Berth ${berths().indexOf(b) + 1}`, x + 80, y + 47, '#cfe8f1'); }
      if (b.type === 'yard') {
        box(x + 1, y + 1, 38, 38, 4, '#fff');
        b.boxes.forEach((c, i) => box(x + 4 + (i % 2) * 17, y + 4 + (i >> 1) * 17, 15, 15, 2, PAINT[c]));
      }
      if (b.type === 'bay') { box(x + 1, y + 1, 38, 38, 4, '#9aa6a8'); box(x + 5, y + 46, 20, 16, 2, '#dfe3df'); box(x + 27, y + 47, 9, 14, 3, '#ff6a2b'); }
      g.globalAlpha = 1;
    }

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
      const status = P.shipStatus(s, ship);
      text(`${ship.name}, ${left >= 0 ? Math.ceil(left) + 'h left' : 'late -' + cash(P.lateFee(s, ship))}`, at.x + 80, at.y - (status === 'Working' ? 4 : 20), left >= 0 ? '#fff' : '#ffc3b3', 15, 800);
      if (status !== 'Working') text(status, at.x + 80, at.y - 3, '#ffe08a', 14);
    }

    for (const b of s.buildings) if (b.type === 'crane') {
      const x = b.x * T, y = b.y * T;
      g.globalAlpha = b.closing ? 0.45 : 1;
      box(x + 5, y + 8, 30, 26, 3, '#ff6a2b'); box(x + 16, y - 38, 8, 64, 2, '#ff6a2b'); box(x + 11, y - 40, 18, 6, 2, '#b8400f');
      g.globalAlpha = 1;
    }
    for (const b of s.buildings) if (b.carrier) {
      const x = b.carrier.x * T, y = b.carrier.y * T;
      box(x + 9, y + 9, 22, 22, 5, '#16252c');
      if (b.carrier.box) box(x + 13, y + 13, 14, 14, 2, PAINT[b.carrier.box]);
    }

    if (hover && P.BUILD[tool]) {
      const w = tool === 'berth' ? 4 : 1, h = tool === 'berth' ? 2 : 1;
      g.globalAlpha = 0.6;
      box(hover.x * T, hover.y * T, w * T, h * T, 5, P.canPlace(s, tool, hover.x, hover.y) ? '#c62f1d' : '#35a56f');
      g.globalAlpha = 1;
    }
    if (hover && tool === 'remove') {
      const b = under(hover);
      if (b) { g.strokeStyle = '#c62f1d'; g.lineWidth = 3; g.strokeRect(b.x * T, b.y * T, (b.type === 'berth' ? 4 : 1) * T, (b.type === 'berth' ? 2 : 1) * T); }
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
  canvas.addEventListener('pointerleave', () => { hover = null; });
  canvas.addEventListener('click', e => {
    const p = tile(e), b = under(p);
    if (picked && b?.type === 'berth') return book(b);
    if (!tool) return;
    const err = tool === 'remove' ? (b ? P.demolish(s, b.id) : 'Nothing there') : P.build(s, tool, p.x, p.y);
    if (err) say(err, true); else save();
  });
  $('tools').innerHTML = ['berth', 'crane', 'yard', 'bay'].map(t =>
    `<button data-tool="${t}">${P.BUILD[t].name} ${cash(P.BUILD[t].cost)}<small>${BLURB[t]}</small></button>`).join('') + '<button data-tool="remove">Remove<small>half price back</small></button>';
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
  $('restart').addEventListener('click', () => {
    if (performance.now() > confirmUntil) { confirmUntil = performance.now() + 3000; return; }
    confirmUntil = 0; seen.clear(); leaving = []; floats = []; picked = null; notice = null;
    s = P.newGame(); setSpeed(0); save();
  });
  addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (tool) setTool(tool); picked = null; }
    if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); setSpeed(speed ? 0 : 1); }
  });
  addEventListener('pagehide', save);
  setInterval(save, 3000);

  const fit = new ResizeObserver(() => {
    const w = Math.round(canvas.clientWidth * (devicePixelRatio || 1));
    if (w && canvas.width !== w) { canvas.width = w; canvas.height = Math.round(w * P.H / P.W); }
  });
  fit.observe(canvas);

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    for (carry += dt * speed * HOURS_PER_SECOND; carry >= DT; carry -= DT) P.step(s, DT);
    for (const e of s.events.splice(0)) {
      const b = s.buildings.find(o => o.id === e.berth);
      floats.push({ text: `${e.pay >= e.fee ? '+' : ''}${cash(e.pay - e.fee)}`, x: (b.x + 2) * T, y: 120, age: 0, bad: e.fee > 0 });
      say(e.fee ? `${e.name} left late: ${cash(e.pay)} minus ${cash(e.fee)} in fees.` : `${e.name} left on time: ${cash(e.pay)}.`, e.fee > 0);
    }
    drawPanels();
    drawMap(dt);
    requestAnimationFrame(frame);
  }

  function start(data) {
    s = data?.v === 1 ? data : load();
    setSpeed(0);
    requestAnimationFrame(t => { last = t; frame(t); });
  }
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => s);
  if (hot?.ready) hot.ready(start); else start(hot?.data);
}
