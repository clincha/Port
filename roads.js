(function (root) {
  const { BUILDINGS, VEHICLES, RULES, W, H, QUAY, TOWN } = root.PortData;

  // Headings are 0 north, 1 east, 2 south, 3 west. A square is y * W + x.
  // port.roads maps a square to the headings you can leave it by, one bit each.
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], HEADINGS = [0, 1, 2, 3];
  const back = h => h ^ 2;
  const square = (x, y) => y * W + x;
  const xOf = sq => sq % W, yOf = sq => Math.floor(sq / W);
  const beside = (sq, h) => { const x = xOf(sq) + DX[h], y = yOf(sq) + DY[h]; return x < 0 || y < 0 || x >= W || y >= H ? -1 : square(x, y); };
  const wide = b => BUILDINGS[b.type].w || 1, tall = b => BUILDINGS[b.type].h || 1;
  const isRoad = (port, sq) => port.roads[sq] !== undefined;
  const stationAt = (port, sq) => port.stations.find(s => square(s.x, s.y) === sq);
  // These are their own stations, with the road on this side.
  const OWN = { crane: 2, stage: 2 };
  const needsStation = type => OWN[type] == null && !!(BUILDINGS[type].slots || BUILDINGS[type].recipe || type === 'bay');
  const FAR = 1e9, UNIT = 4;

  // The network: what joins what. Worked out again whenever port.rev changes.
  // A gate is anywhere a vehicle can stop: a station, a crane or loading block, or a side of a depot.

  const nets = new WeakMap();
  function net(port) {
    let n = nets.get(port);
    if (n?.rev === port.rev) return n;
    n = { rev: port.rev, squares: Object.keys(port.roads).map(Number), at: new Map(), gates: new Map(), serving: new Map(), plain: new Map(), busy: new Map(), tick: -1, pairs: new Map(), troubles: new Map(), kept: new Map(), owner: new Map() };
    nets.set(port, n);
    n.squares.forEach((sq, i) => n.at.set(sq, i));
    n.mask = Uint8Array.from(n.squares, sq => port.roads[sq]);
    n.links = Uint8Array.from(n.squares, (sq, i) => HEADINGS.filter(h => n.mask[i] >> h & 1 || port.roads[beside(sq, h)] >> back(h) & 1).length);
    for (const b of port.buildings) for (let y = b.y; y < b.y + tall(b); y++) for (let x = b.x; x < b.x + wide(b); x++) n.owner.set(square(x, y), b);
    const add = gate => {
      const ahead = beside(gate.sq, gate.dir);
      gate.road = isRoad(port, ahead) ? ahead : -1;
      n.gates.set(gate.id, gate);
      for (const id of gate.serves) n.serving.set(id, [...n.serving.get(id) || [], gate]);
    };
    for (const b of port.buildings) {
      const sq = square(b.x, b.y);
      if (OWN[b.type] != null) add({ id: `b${b.id}`, sq, dir: OWN[b.type], use: 'both', serves: [b.id] });
      if (b.type === 'depot') for (const h of HEADINGS) if (isRoad(port, beside(sq, h))) add({ id: `b${b.id}-${h}`, sq, dir: h, use: 'both', serves: [b.id], depot: b.id });
    }
    const blocks = yardBlocks(port, n.owner);
    for (const s of port.stations) {
      const sq = square(s.x, s.y), b = n.owner.get(beside(sq, back(s.dir)));
      add({ id: `s${s.id}`, sq, dir: s.dir, use: s.use, serves: !b || !needsStation(b.type) ? [] : b.type === 'yard' ? blocks.get(b.id) : [b.id] });
    }
    n.mouths = new Set([...n.gates.values()].map(o => o.road));
    n.linked = new Map(port.buildings.filter(b => b.type === 'depot').map(b => [b.id, roundTrips(n, b.id)]));
    return n;
  }

  // Yards that touch share their stations.
  function yardBlocks(port, owner) {
    const found = new Map();
    for (const b of port.buildings) {
      if (b.type !== 'yard' || found.has(b.id)) continue;
      const block = [b.id], queue = [b];
      found.set(b.id, block);
      while (queue.length) {
        const y = queue.pop();
        for (const h of HEADINGS) {
          const o = owner.get(beside(square(y.x, y.y), h));
          if (o?.type !== 'yard' || found.has(o.id)) continue;
          found.set(o.id, block);
          block.push(o.id);
          queue.push(o);
        }
      }
    }
    return found;
  }

  // Ways out of a road square for something that came in on heading h. Turning round is only for dead ends.
  const exits = (n, i, h) => n.links[i] === 1 ? n.mask[i] : n.mask[i] & ~(1 << back(h));
  const turnCost = (h, out) => out === back(h) ? 2 * UNIT : out === (h + 1) % 4 ? 1.5 * UNIT : UNIT;

  // Cost to a gate from every square and way out of it, in quarters of a square.
  function field(n, gate, jam) {
    const cost = new Int32Array(n.squares.length * 4).fill(FAR);
    if (gate.road < 0) return cost;
    const buckets = [], end = n.at.get(gate.road) * 4 + back(gate.dir);
    const push = (s, c) => { if (c < cost[s]) { cost[s] = c; (buckets[c] ||= []).push(s); } };
    push(end, 0);
    for (let c = 0; c < buckets.length; c++) for (const s of buckets[c] || []) {
      if (cost[s] !== c) continue;
      const i = s >> 2, out = s & 3, slow = jam && s !== end ? Math.round((jam[n.squares[i] * 4 + out] || 0) * UNIT) : 0;
      for (const h of HEADINGS) {
        const j = n.at.get(beside(n.squares[i], back(h)));
        if (j === undefined || !(n.mask[j] >> h & 1) || s !== end && !(exits(n, i, h) >> out & 1)) continue;
        push(j * 4 + h, c + turnCost(h, out) + slow);
      }
    }
    return cost;
  }
  function plain(n, gate) {
    if (!n.plain.has(gate.id)) n.plain.set(gate.id, field(n, gate));
    return n.plain.get(gate.id);
  }
  // The same, with time lost in recent queues counted.
  function busy(port, n, gate) {
    if (n.tick !== port.tick) { n.tick = port.tick; n.busy.clear(); }
    if (!n.busy.has(gate.id)) n.busy.set(gate.id, field(n, gate, port.jam));
    return n.busy.get(gate.id);
  }

  // The best way out of a road square towards a gate, or -1. With no heading, any way will do.
  function wayOut(n, cost, sq, h, gate) {
    if (gate.road === sq) return back(gate.dir);
    const i = n.at.get(sq), open = h == null ? n.mask[i] : exits(n, i, h);
    let best = -1, least = FAR;
    for (const out of HEADINGS) if (open >> out & 1) {
      const c = cost[i * 4 + out] + (h == null ? 0 : turnCost(h, out));
      if (c < least) { best = out; least = c; }
    }
    return best;
  }
  function leaving(n, cost, a, gate) {
    if (a.road < 0) return FAR;
    if (a.id === gate.id) return 0;
    if (a.road === gate.road) return UNIT;
    const out = wayOut(n, cost, a.road, a.dir, gate);
    return out < 0 ? FAR : cost[n.at.get(a.road) * 4 + out] + turnCost(a.dir, out);
  }

  // The gates and roads a depot's movers can get to and back from.
  function roundTrips(n, depot) {
    const homes = (n.serving.get(depot) || []).filter(o => o.road >= 0), reached = new Uint8Array(n.squares.length * 4), queue = [], entered = new Set();
    const visit = (sq, h) => {
      const i = n.at.get(sq), open = exits(n, i, h);
      entered.add(sq);
      for (const out of HEADINGS) if (open >> out & 1 && !reached[i * 4 + out]) { reached[i * 4 + out] = 1; queue.push(i * 4 + out); }
    };
    for (const o of homes) visit(o.road, o.dir);
    while (queue.length) { const s = queue.pop(); visit(beside(n.squares[s >> 2], s & 3), s & 3); }
    const ways = homes.map(o => [o, plain(n, o)]);
    return {
      gates: new Set([...n.gates.values()].filter(a => entered.has(a.road) && ways.some(([o, cost]) => leaving(n, cost, a, o) < FAR)).map(a => a.id)),
      roads: new Set(n.squares.filter((sq, i) => entered.has(sq) && ways.some(([o, cost]) => o.road === sq || HEADINGS.some(h => n.mask[i] >> h & 1 && cost[i * 4 + h] < FAR)))),
    };
  }

  const allows = (gate, use) => gate.use === 'both' || gate.use === use;
  function gatesFor(port, id, use, home) {
    const n = net(port), ok = n.linked.get(home)?.gates;
    return (n.serving.get(id) || []).filter(o => allows(o, use) && ok?.has(o.id));
  }
  // Squares between a station and the yard it reaches into.
  const depth = (gate, b) => b.type === 'yard' ? Math.abs(xOf(gate.sq) - b.x) + Math.abs(yOf(gate.sq) - b.y) - 1 : 0;
  const reachCost = (gate, b) => depth(gate, b) * RULES.reach * RULES.speed;

  // Squares to drive from one building to another, by road.
  function between(port, a, b, home) {
    const n = net(port), key = a.id * 2 ** 26 + b.id, pairs = n.pairs.get(home) || n.pairs.set(home, new Map()).get(home);
    let found = pairs.get(key);
    if (found === undefined) {
      let best = Infinity;
      for (const to of gatesFor(port, b.id, 'unload', home)) for (const from of gatesFor(port, a.id, 'load', home)) {
        const c = leaving(n, plain(n, to), from, to);
        if (c < FAR) best = Math.min(best, c / UNIT + reachCost(to, b) + reachCost(from, a));
      }
      pairs.set(key, found = best);
    }
    return found;
  }

  function costFrom(n, m, gate, cost) {
    const last = m.held.at(-1);
    if (m.parked) return Math.min(FAR, ...(n.serving.get(m.parked) || []).map(o => leaving(n, cost, o, gate)));
    if (last?.gate) return n.gates.has(last.gate) ? leaving(n, cost, n.gates.get(last.gate), gate) : FAR;
    if (last) return cost[n.at.get(last.sq) * 4 + last.out];
    if (!n.at.has(m.off?.sq)) return FAR;
    if (gate.road === m.off.sq) return 0;
    const out = wayOut(n, cost, m.off.sq, null, gate);
    return out < 0 ? FAR : cost[n.at.get(m.off.sq) * 4 + out];
  }
  function distance(port, m, b, use) {
    const n = net(port);
    let best = Infinity;
    for (const o of gatesFor(port, b.id, use, m.home)) { const c = costFrom(n, m, o, plain(n, o)); if (c < FAR) best = Math.min(best, c / UNIT + reachCost(o, b)); }
    return best;
  }

  // Which of a building's stations to drive to, counting the movers already on their way to each.
  function pick(port, m, b, use) {
    const n = net(port);
    let best = null, least = FAR;
    for (const gate of b.type === 'depot' ? n.serving.get(b.id) || [] : gatesFor(port, b.id, use, m.home)) {
      const c = costFrom(n, m, gate, busy(port, n, gate));
      if (c >= FAR) continue;
      const heading = gate.depot ? 0 : port.movers.filter(o => o !== m && o.target === gate.id).length;
      const all = c + (reachCost(gate, b) + heading * (RULES.handle + 0.08) * RULES.speed) * UNIT;
      if (all < least) { best = gate.id; least = all; }
    }
    return best;
  }

  // Why a building can't be used, or null.
  function findTrouble(n, b) {
    if (!needsStation(b.type) && OWN[b.type] == null && b.type !== 'depot') return null;
    const gates = n.serving.get(b.id) || [];
    if (b.type === 'depot') return gates.length ? null : 'needs a road beside it';
    if (!gates.length) return 'needs a station';
    if (!gates.some(o => o.road >= 0)) return OWN[b.type] ? 'needs a road below it' : 'its station needs a road in front';
    const ok = gates.filter(o => [...n.linked.values()].some(l => l.gates.has(o.id)));
    if (!ok.length) return 'movers have no way there and back';
    if (!ok.some(o => allows(o, 'unload'))) return 'needs a station that takes drop-offs';
    if (b.type !== 'bay' && !ok.some(o => allows(o, 'load'))) return 'needs a station for pick-ups';
    return null;
  }
  function trouble(port, b) {
    const n = net(port), { troubles } = n;
    let found = troubles.get(b.id);
    if (found === undefined) troubles.set(b.id, found = findTrouble(n, b));
    return found;
  }

  // Vehicles. `held` is the squares one is on or has claimed, in order, and `p` how far its middle is along them.
  // Traffic keeps left. A square is crossed by way of its quarters, clockwise, which two vehicles can't share.

  const TURNS = [2, 3, 4, 1];
  const crossing = seg => TURNS[(seg.out - seg.in + 4) % 4];
  // `past` counts the quarters it has already cleared.
  const quarters = seg => seg.gate ? HEADINGS : HEADINGS.slice(seg.past || 0, crossing(seg)).map(i => (seg.in + 3 + i) % 4);
  const length = m => VEHICLES[m.type].length;
  const gateSeg = gate => ({ sq: gate.sq, in: back(gate.dir), out: gate.dir, gate: gate.id });
  const wait = (m, why, by = []) => { m.why = why; m.by = by; return false; };

  // Who holds each quarter of each square. It only repeats what the vehicles hold, so it is rebuilt when missing.
  const holders = new WeakMap();
  function holding(port) {
    let held = holders.get(port);
    if (!held) {
      holders.set(port, held = new Map());
      for (const m of port.movers) for (const seg of m.held) for (const q of quarters(seg)) held.set(seg.sq * 4 + q, m.id);
    }
    return held;
  }
  function letGo(port, m, seg) {
    const held = holding(port);
    for (const q of quarters(seg)) if (held.get(seg.sq * 4 + q) === m.id) held.delete(seg.sq * 4 + q);
  }
  function release(port, m) { for (const seg of m.held) letGo(port, m, seg); m.held = []; m.p = 0; }

  // Claims all of these squares, or none. Whoever has waited longest at a junction goes next, so a busy road can't shut out a quiet one.
  const queued = new WeakMap();
  function take(port, m, segs, held = holding(port)) {
    const keys = segs.flatMap(seg => quarters(seg).map(q => seg.sq * 4 + q)), turns = queued.get(port);
    const by = [...new Set(keys.map(k => held.get(k)).filter(id => id && id !== m.id))];
    if (by.length) {
      if (turns && m.stuck > RULES.turnAfter && m.stuck < RULES.turnUntil && !segs.some(seg => seg.gate)) for (const k of keys) if (!turns.has(k)) turns.set(k, m.id);
      return wait(m, segs.some(seg => seg.gate && quarters(seg).some(q => by.includes(held.get(seg.sq * 4 + q)))) ? 'station' : 'traffic', by);
    }
    if (turns && keys.some(k => turns.has(k) && turns.get(k) !== m.id)) return wait(m, 'turn');
    for (const k of keys) held.set(k, m.id);
    m.held.push(...segs);
    return true;
  }

  // Claims the next square, and the station beyond it if that is where this is going.
  function claimNext(port, n, m, gate) {
    const last = m.held.at(-1), sq = last.gate ? n.gates.get(last.gate).road : beside(last.sq, last.out);
    if (!n.at.has(sq)) return wait(m, 'no road');
    const out = wayOut(n, busy(port, n, gate), sq, last.out, gate);
    if (out < 0) return wait(m, 'no way');
    if (take(port, m, onwards(port, n, gate, sq, last.out, out))) return true;
    if (m.stuck > RULES.courtesy && m.why === 'traffic' && take(port, m, onwards(port, n, gate, sq, last.out, out, 0))) return true;
    // Rather than block a station, wait to swap with one just across the road, or sit behind one that is stuck for an hour, a vehicle drives round.
    // If it finds no way out in time it gives up, and the jam is the player's to clear.
    if (m.why === 'turn' || m.stuck > RULES.giveUp && (!last.gate || port.movers.some(o => m.by.includes(o.id) && o.stuck > RULES.giveUp && !o.held.at(-1)?.gate))) return false;
    const swap = last.gate && m.why === 'station' && port.movers.some(o => m.by.includes(o.id) && o.target !== gate.id && o.why === 'station');
    const shut = m.why === 'traffic' || port.movers.some(o => m.by.includes(o.id) && o.target !== gate.id && o.stuck > RULES.detour);
    return (swap || shut && m.stuck > (last.gate ? RULES.driveRound : RULES.detour)) && driveRound(port, n, m, gate, sq, last.out);
  }
  // The squares to claim together: nobody stops in front of a station they aren't using, so the next clear square comes too.
  // They give up on that after waiting a while, or two could wait for each other to make room.
  function onwards(port, n, gate, sq, h, out, most = RULES.keepClear) {
    const segs = [{ sq, in: h, out }];
    for (;;) {
      const seg = segs.at(-1);
      if (gate.road === seg.sq) return [...segs, gateSeg(gate)];
      const next = beside(seg.sq, seg.out);
      if (segs.length > most || !n.mouths.has(seg.sq) || !n.at.has(next) || segs.some(o => o.sq === next)) return segs;
      const way = wayOut(n, busy(port, n, gate), next, seg.out, gate);
      if (way < 0) return segs;
      segs.push({ sq: next, in: seg.out, out: way });
    }
  }
  function driveRound(port, n, m, gate, sq, h) {
    const cost = busy(port, n, gate), i = n.at.get(sq), { why, by } = m;
    const ways = HEADINGS.filter(out => exits(n, i, h) >> out & 1 && cost[i * 4 + out] < FAR).sort((a, b) => cost[i * 4 + a] - cost[i * 4 + b]);
    return ways.some(out => take(port, m, onwards(port, n, { ...gate, road: -1 }, sq, h, out))) || wait(m, why, by);
  }

  // Moves a vehicle towards its target gate.
  function drive(port, m, hours, pace) {
    const n = net(port), gate = n.gates.get(m.target);
    if (!gate) { m.stuck = m.parked ? 0 : m.stuck + hours; return void wait(m, m.parked ? null : 'no way'); }
    if (m.parked) {
      const cost = busy(port, n, gate), [home] = (n.serving.get(m.parked) || []).filter(o => o.road >= 0).sort((a, b) => leaving(n, cost, a, gate) - leaving(n, cost, b, gate));
      if (!home || home.depot === gate.depot) return;
      if (!take(port, m, [gateSeg(home)])) { m.stuck += hours; return; }
      m.parked = null;
      m.p = 0.5;
    }
    if (m.off && !rejoin(port, n, m, gate)) { m.stuck += hours; return; }
    let left = hours * RULES.speed * VEHICLES[m.type].speed * pace, moved = false;
    while (left > 1e-9) {
      const last = m.held.at(-1), there = last.gate === gate.id, stop = m.held.length - (there ? 0.5 : length(m) / 2), far = stop - m.p;
      if (far > left) { m.p += left; left = 0; moved = true; }
      else { if (far > 1e-9) moved = true; m.p = stop; left -= Math.max(0, far); }
      while (m.held.length > 1 && m.p - length(m) / 2 >= 1 - 1e-9) { const seg = m.held.shift(); letGo(port, m, seg); count(port, seg, 0, 1); m.p -= 1; }
      clearBehind(port, m);
      if (left <= 1e-9) break;
      if (there) { if (gate.depot) { release(port, m); m.parked = gate.depot; } break; }
      if (!claimNext(port, n, m, gate) && !(m.stuck > RULES.rethink && m.stuck < RULES.giveUp && rethink(port, n, m, gate))) break;
    }
    if (moved || there(m)) { m.stuck = 0; m.why = null; m.by = []; } else { m.stuck += hours; count(port, m.held.at(-1), hours, 0); }
  }
  function clearBehind(port, m) {
    const [seg] = m.held;
    if (seg.gate) return;
    const past = Math.min(crossing(seg) - 1, Math.max(0, Math.floor((m.p - length(m) / 2) * crossing(seg) + 1e-6)));
    if (past <= (seg.past || 0)) return;
    letGo(port, m, seg);
    seg.past = past;
    for (const q of quarters(seg)) holding(port).set(seg.sq * 4 + q, m.id);
  }

  // Once an hour at most, a vehicle stuck in a queue looks for another way out of its square.
  function rethink(port, n, m, gate) {
    const last = m.held.at(-1);
    if (m.thought === port.tick || last.gate) return false;
    m.thought = port.tick;
    const out = wayOut(n, busy(port, n, gate), last.sq, last.in, gate), { why, by } = m;
    if (out < 0 || out === last.out || gate.road === last.sq) return false;
    letGo(port, m, last);
    m.held.pop();
    if (take(port, m, [{ sq: last.sq, in: last.in, out }])) { m.p = Math.min(m.p, m.held.length - 1 + length(m) / 2); return true; }
    for (const q of quarters(last)) holding(port).set(last.sq * 4 + q, m.id);
    m.held.push(last);
    return wait(m, why, by);
  }

  // Time lost and vehicles through for each way out of a square, gathered each hour.
  function count(port, seg, hours, through) {
    if (!seg || seg.gate) return;
    const now = port.counting[seg.sq * 4 + seg.out] ||= [0, 0];
    now[0] += hours;
    now[1] += through;
  }
  const tidyNumber = n => Math.round(n * 100) / 100;
  // Call once an hour. `jam` is the squares' worth of time lost by each vehicle, and `flow` the vehicles an hour.
  function gather(port) {
    const jam = {}, flow = {};
    for (const k of new Set([...Object.keys(port.counting), ...Object.keys(port.jam), ...Object.keys(port.flow)])) {
      const [lost, through] = port.counting[k] || [0, 0];
      const slow = tidyNumber((port.jam[k] || 0) * 0.5 + Math.min(RULES.jamMost, lost * RULES.speed / Math.max(1, through)) * 0.5), run = tidyNumber((port.flow[k] || 0) * 0.85 + through * 0.15);
      if (slow >= 0.25) jam[k] = slow;
      if (run >= 0.05) flow[k] = run;
    }
    Object.assign(port, { jam, flow, counting: {}, tick: port.tick + 1 });
  }

  // Vehicles that can never move because each waits for the next, and those stuck behind them.
  function gridlock(port) {
    const slow = new Map(port.movers.filter(m => m.stuck > RULES.lockAfter && (m.why === 'traffic' || m.why === 'station')).map(m => [m.id, m]));
    const reach = id => { const found = new Set(), todo = [...slow.get(id).by]; while (todo.length) { const o = todo.pop(); if (found.has(o) || !slow.has(o)) continue; found.add(o); todo.push(...slow.get(o).by); } return found; };
    const ahead = new Map([...slow.keys()].map(id => [id, reach(id)])), ring = [...slow.keys()].filter(id => ahead.get(id).has(id)), groups = [];
    for (const id of ring) {
      if (groups.some(o => o.movers.includes(id))) continue;
      const movers = ring.filter(o => ahead.get(id).has(o) && ahead.get(o).has(id));
      if (movers.every(o => slow.get(o).held.at(-1)?.gate)) continue;
      groups.push({ movers, behind: [...slow.keys()].filter(o => !movers.includes(o) && ahead.get(o).has(id)), at: movers.flatMap(o => slow.get(o).held).sort((a, b) => !!a.gate - !!b.gate)[0]?.sq });
    }
    return groups;
  }

  // Who a waiting vehicle is really waiting for: the one at the front of its queue.
  function front(port, m) {
    const passed = new Set();
    while (m.stuck > 0 && m.by?.length && !passed.has(m.id)) { passed.add(m.id); m = port.movers.find(o => o.id === m.by[0]) || { stuck: 0 }; }
    return m;
  }

  // Movement runs in smaller steps than the rest of the game. A page that draws it can ask for the positions in between.
  const trails = new WeakMap();
  const watch = port => { trails.set(port, new Map()); };
  function move(port, hours, paceOf) {
    const trail = trails.get(port);
    if (trail) { for (const id of trail.keys()) if (!port.movers.some(m => m.id === id)) trail.delete(id); for (const m of port.movers) trail.set(m.id, [position(port, m)]); }
    for (let i = 0; i < RULES.trafficSteps; i++) {
      queued.set(port, new Map());
      for (const m of [...port.movers].sort((a, b) => b.stuck - a.stuck || a.id - b.id)) drive(port, m, hours / RULES.trafficSteps, paceOf(m));
      if (trail) for (const m of port.movers) trail.get(m.id).push(position(port, m));
    }
  }
  // Where to draw a vehicle, part of the way through the last step.
  function drawn(port, m, part) {
    const trail = trails.get(port)?.get(m.id);
    if (!trail || m.off) return position(port, m);
    const at = Math.min(0.999, Math.max(0, part)) * (trail.length - 1), i = Math.floor(at), a = trail[i], b = trail[i + 1], t = at - i;
    if (a.hidden || b.hidden || Math.hypot(a.x - b.x, a.y - b.y) > 1.5) return b;
    const turn = Math.atan2(Math.sin(b.angle - a.angle), Math.cos(b.angle - a.angle));
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, angle: a.angle + turn * t };
  }
  const there = m => m.held.length === 1 && m.held[0].gate === m.target && Math.abs(m.p - 0.5) < 1e-6;
  const docked = m => !!m.held[0]?.gate && there(m);

  // Vehicles whose road has gone wait beside the closest one that leads home, and join it one at a time.
  function putOff(port, m) {
    const at = position(port, m), n = net(port), ok = n.linked.get(m.home)?.roads;
    let sq = -1, least = Infinity;
    for (const o of ok?.size ? ok : n.squares) { const d = Math.hypot(xOf(o) - at.x, yOf(o) - at.y); if (d < least) { least = d; sq = o; } }
    release(port, m);
    Object.assign(m, { parked: null, off: { sq, n: port.nextOff++, x: sq < 0 ? at.x : xOf(sq), y: sq < 0 ? at.y : yOf(sq) }, target: null, wait: 0 });
  }
  function rejoin(port, n, m, gate) {
    const { sq } = m.off;
    if (!n.at.has(sq)) return wait(m, 'no road');
    const first = port.movers.reduce((a, b) => b.off?.sq === sq && b.off.n < a.off.n ? b : a, m);
    if (first !== m) return wait(m, 'beside', [first.id]);
    const out = wayOut(n, busy(port, n, gate), sq, null, gate);
    if (out < 0) return wait(m, 'no way');
    if (!take(port, m, gate.road === sq ? [{ sq, in: out, out }, gateSeg(gate)] : [{ sq, in: out, out }])) return false;
    m.off = null;
    m.p = 0.5;
    return true;
  }

  // Whether the squares a vehicle holds still join up.
  const stands = (n, m) => m.held.every((seg, i) => {
    const ahead = m.held[i + 1], gate = seg.gate && n.gates.get(seg.gate);
    if (seg.gate) return gate?.sq === seg.sq && (!ahead || gate.road === ahead.sq);
    if (!n.at.has(seg.sq)) return false;
    return ahead?.gate ? n.gates.get(ahead.gate)?.road === seg.sq : n.mask[n.at.get(seg.sq)] >> seg.out & 1;
  });
  // Call after any change to roads, stations or buildings.
  function changed(port) {
    port.rev++;
    holders.delete(port);
    const n = net(port);
    for (const m of port.movers) {
      if (m.off ? !n.at.has(m.off.sq) : m.held.length ? !stands(n, m) : !m.parked || !port.buildings.some(b => b.id === m.parked)) putOff(port, m);
    }
  }

  // After the player changes roads or stations, those who had given up look for a way again.
  function relaid(port) {
    changed(port);
    for (const m of port.movers) if (m.stuck > RULES.giveUp) m.stuck = RULES.courtesy;
  }

  const LANE = 0.22;
  const side = (h, k) => [DX[h] * k + DY[h] * LANE, DY[h] * k - DX[h] * LANE];
  // Where the middle of a vehicle is, in squares, and which way it points.
  function position(port, m) {
    if (m.off) return { x: m.off.x, y: m.off.y, angle: 0 };
    if (!m.held.length) { const b = port.buildings.find(o => o.id === m.parked); return { x: b?.x ?? TOWN + 1, y: b?.y ?? QUAY + 1, angle: 0, hidden: true }; }
    const i = Math.min(Math.floor(m.p), m.held.length - 1), seg = m.held[i], t = m.p - i, x = xOf(seg.sq), y = yOf(seg.sq);
    const [ax, ay] = side(seg.in, -0.5), [bx, by] = side(seg.out, 0.5);
    if (seg.gate) {
      const [px, py, k] = t <= 0.5 ? [ax, ay, 1 - t * 2] : [bx, by, t * 2 - 1];
      return { x: x + px * k, y: y + py * k, angle: (t <= 0.5 ? seg.in : seg.out) * Math.PI / 2 };
    }
    if (seg.in === seg.out) return { x: x + ax + (bx - ax) * t, y: y + ay + (by - ay) * t, angle: seg.in * Math.PI / 2 };
    const pull = [0, 0.4, 0.55, 0.16][(seg.out - seg.in + 4) % 4], u = 1 - t;
    const cx = ax + DX[seg.in] * pull, cy = ay + DY[seg.in] * pull, ex = bx - DX[seg.out] * pull, ey = by - DY[seg.out] * pull;
    const at = (a, c, e, b) => u * u * u * a + 3 * u * u * t * c + 3 * u * t * t * e + t * t * t * b, way = (a, c, e, b) => u * u * (c - a) + 2 * u * t * (e - c) + t * t * (b - e);
    return { x: x + at(ax, cx, ex, bx), y: y + at(ay, cy, ey, by), angle: Math.atan2(way(ay, cy, ey, by), way(ax, cx, ex, bx)) + Math.PI / 2 };
  }

  // Building

  const open = sq => sq >= 0 && xOf(sq) > TOWN && yOf(sq) > QUAY;
  const heading = (a, b) => HEADINGS.find(h => beside(a, h) === b);
  const pay = (g, n) => { g.money -= n; g.stats.built += n; };
  const refund = (g, n) => { g.money += n; g.stats.refunds += n; };

  function checkRoad(g, port, path) {
    const { owner } = net(port);
    for (const sq of path) {
      if (!open(sq)) return 'Roads go on land, clear of the town road';
      if (owner.has(sq)) return 'A building is in the way';
      if (stationAt(port, sq)) return 'A station is in the way';
    }
    const cost = new Set(path.filter(sq => !isRoad(port, sq))).size * RULES.roadCost;
    return g.money < cost ? `That road costs $${cost}` : null;
  }
  function join(port, sq, h) { port.roads[sq] |= 1 << h; port.roads[beside(sq, h)] |= 1 << back(h); }
  // Joins each square of the path to the next. A single new square joins the roads around it.
  function buildRoad(g, port, path) {
    const err = checkRoad(g, port, path);
    if (err) return err;
    for (const sq of path) {
      if (isRoad(port, sq)) continue;
      port.roads[sq] = 0;
      pay(g, RULES.roadCost);
      if (path.length === 1) for (const h of HEADINGS) if (isRoad(port, beside(sq, h))) join(port, sq, h);
    }
    for (let i = 1; i < path.length; i++) join(port, path[i - 1], heading(path[i - 1], path[i]));
    relaid(port);
    return null;
  }
  function oneWay(port, path) {
    if (path.length < 2) return 'Drag along a road, the way you want movers to go';
    for (let i = 1; i < path.length; i++) {
      const h = heading(path[i - 1], path[i]), a = port.roads[path[i - 1]], b = port.roads[path[i]];
      if (a === undefined || b === undefined || !(a >> h & 1 || b >> back(h) & 1)) return 'Drag along a road, the way you want movers to go';
    }
    for (let i = 1; i < path.length; i++) {
      const h = heading(path[i - 1], path[i]);
      port.roads[path[i - 1]] |= 1 << h;
      port.roads[path[i]] &= ~(1 << back(h));
    }
    relaid(port);
    return null;
  }
  function removeRoad(g, port, path) {
    const gone = [...new Set(path)].filter(sq => isRoad(port, sq));
    if (!gone.length) return 'No road there';
    for (const sq of gone) {
      delete port.roads[sq];
      for (const h of HEADINGS) { const o = beside(sq, h); if (isRoad(port, o)) port.roads[o] &= ~(1 << back(h)); }
      refund(g, RULES.roadCost);
    }
    relaid(port);
    return null;
  }

  function checkStation(g, port, x, y, dir) {
    const sq = square(x, y), { owner } = net(port), b = dir == null ? null : owner.get(beside(sq, back(dir)));
    if (!open(sq)) return 'Stations go on land';
    if (owner.has(sq) || isRoad(port, sq) || stationAt(port, sq)) return 'Something is already here';
    if (!b) return 'A station goes against a building';
    if (!needsStation(b.type)) return `A ${BUILDINGS[b.type].name.toLowerCase()} doesn't need a station`;
    return g.money < RULES.stationCost ? `A station costs $${RULES.stationCost}` : null;
  }
  function buildStation(g, port, x, y, dir, use = 'both') {
    const err = checkStation(g, port, x, y, dir);
    if (err) return err;
    pay(g, RULES.stationCost);
    port.stations.push({ id: g.nextId++, x, y, dir, use });
    relaid(port);
    return null;
  }
  // The ways round a station can go here, best first: a building behind it, and a road in front if there is one.
  function facings(port, x, y) {
    const sq = square(x, y), { owner } = net(port), fits = HEADINGS.filter(h => { const b = owner.get(beside(sq, back(h))); return b && needsStation(b.type); });
    return [...fits.filter(h => isRoad(port, beside(sq, h))), ...fits.filter(h => !isRoad(port, beside(sq, h)))];
  }
  function setStation(port, id, use) {
    port.stations.find(s => s.id === id).use = use;
    relaid(port);
  }
  function removeStation(g, port, id) {
    if (!port.stations.some(s => s.id === id)) return 'No station there';
    port.stations = port.stations.filter(s => s.id !== id);
    refund(g, RULES.stationCost);
    relaid(port);
    return null;
  }
  // Stations left with nothing behind them go too.
  function tidy(g, port) {
    const { owner } = net(port);
    for (const s of port.stations.filter(s => !owner.has(beside(square(s.x, s.y), back(s.dir))))) removeStation(g, port, s.id);
  }

  root.PortRoads = {
    square, xOf, yOf, beside, back, net, trouble, between, distance, pick, depth, move, watch, drawn, docked, gather, gridlock, front, forget: port => holders.delete(port), changed, position, needsStation, isRoad, stationAt, quarters,
    checkRoad, buildRoad, oneWay, removeRoad, checkStation, buildStation, setStation, removeStation, facings, tidy,
  };
})(typeof window === 'undefined' ? globalThis : window);
