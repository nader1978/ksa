// Planning, stock, purchasing and finance maths. No page code here.
(function (G) {
  const DEF = {
    days: 31, growth: 15, cycle: 7, farCycle: 14, gap: 3, bonus: 40, horizon: 6, off: 5, buffer: 10, minFill: 30,
    pallets: 6, shift: 10, longShift: 12, maxLeg: 130, maxDrive: 6, breakAfter: 4.5, breakMin: 45, base: 8, sec: 4, siteMin: 10, kmhCity: 35, kmhRoad: 90, road: 1.3,
    fuel: 2.21, kml: 7, run: 0.25, vanDay: 180, wage: 4500, workDays: 26, away: 220, food: 80, keyMax: 14,
    vat: 15, commission: 10, fee: 1, overhead: 0, depr: 0, safety: 5, review: 7, lead: 7,
    fleet: [{ v: 'JED-1', d: 'Jeddah', n: '' }, { v: 'JED-2', d: 'Jeddah', n: '' }, { v: 'JED-3', d: 'Jeddah', n: '' }, { v: 'KAIA-1', d: 'Jeddah airport', n: '' }, { v: 'KAIA-2', d: 'Jeddah airport', n: '' }, { v: 'RUH-1', d: 'Riyadh', n: '' }, { v: 'RUH-2', d: 'Riyadh', n: '' }, { v: 'DMM-1', d: 'Dammam', n: '' }],
    grp: { // cost % of price without VAT, units per carton, units per pallet
      'Water': [40, 24, 1728], 'Soft drinks': [60, 24, 2592], 'Energy drinks': [65, 24, 2592], 'Coffee and milk': [65, 12, 2400], 'Chips': [60, 14, 1200], 'Chocolate and candy': [62, 24, 9600], 'Biscuits and nuts': [60, 24, 5000], 'Gum': [50, 30, 12000] },
    own: 1, mode: 'journey', gate: 'full', minNet: 0, goodPct: 80, mustEmpty: 15, mustRisk: 10, mustWait: 2, lossOn: 0, lossMax: 300, share: 0, flagOn: 1, flagWeeks: 4, svcOn: 0, svcMax: 28, minQty: 15, startAt: 8, maxLoss: 5, wLost: 1, wKm: 1, wEmp: 1, emptyDay: 1, weeks: [100, 100, 100, 100, 100, 100, 100, 100], geo: {}, mgrow: {},
    // Road kilometres between cities. Typical figures, editable in Settings
    cities: { 'Jeddah|Jeddah airport': 25, 'Jeddah|KAEC': 125, 'Jeddah|Makkah': 80, 'Jeddah|Taif': 170, 'Jeddah|Yanbu': 337, 'Jeddah|Madinah': 420, 'Jeddah airport|KAEC': 105, 'Jeddah airport|Makkah': 95, 'Jeddah airport|Taif': 185, 'KAEC|Yanbu': 220, 'KAEC|Madinah': 320, 'KAEC|Makkah': 195, 'Makkah|Taif': 90, 'Makkah|Yanbu': 375, 'Makkah|Madinah': 440, 'Taif|Yanbu': 465, 'Taif|Madinah': 520, 'Madinah|Yanbu': 220, 'Al Kharj|Riyadh': 90, 'Muzahmiya|Riyadh': 60, 'Qassim|Riyadh': 350, 'Al Kharj|Muzahmiya': 125, 'Al Kharj|Qassim': 440, 'Muzahmiya|Qassim': 330, 'Al Hassa|Dammam': 150 }
  };
  const Z = { 'Jeddah': [21.54, 39.19, 10], 'Jeddah airport': [21.68, 39.16, 2], 'KAEC': [22.4, 39.1, 5], 'Makkah': [21.42, 39.83, 7], 'Taif': [21.27, 40.42, 8], 'Yanbu': [24.0, 38.15, 9], 'Madinah': [24.47, 39.61, 7], 'Riyadh': [24.71, 46.68, 14], 'Al Kharj': [24.15, 47.31, 7], 'Muzahmiya': [24.47, 46.27, 4], 'Qassim': [26.33, 43.97, 9], 'Dammam': [26.39, 50.05, 10], 'Al Hassa': [25.38, 49.59, 8] };
  const DEPZ = { 'Jeddah': ['Jeddah', 'KAEC', 'Makkah', 'Taif', 'Yanbu', 'Madinah'], 'Jeddah airport': ['Jeddah airport'], 'Riyadh': ['Riyadh', 'Al Kharj', 'Muzahmiya', 'Qassim'], 'Dammam': ['Dammam', 'Al Hassa'] };
  const own = z => Object.keys(DEPZ).find(d => DEPZ[d].includes(z)) || '';
  // The airport stockroom only counts when a van is based there; otherwise Jeddah serves it
  const depotOf = (z, S) => z === 'Jeddah airport' && S && !S.fleet.some(f => f.d === z) ? 'Jeddah' : own(z);
  const deps = S => Object.keys(DEPZ).filter(d => d !== 'Jeddah airport' || S.fleet.some(f => f.d === d));
  const hav = (a, b) => { const R = 6371, t = Math.PI / 180, x = Math.sin((b[0] - a[0]) * t / 2) ** 2 + Math.cos(a[0] * t) * Math.cos(b[0] * t) * Math.sin((b[1] - a[1]) * t / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
  function km(a, b, S) { // a, b: {site, zone}; depot has no site
    if (a.site && a.site === b.site) return 0;
    const ga = S.geo[a.site || '@' + a.zone], gb = S.geo[b.site || '@' + b.zone];
    if (ga && gb) return Math.max(1, hav(ga, gb) * S.road);
    if (a.zone === b.zone) return Z[a.zone] ? Z[a.zone][2] : 10;
    // Different cities: the road distance between them, adjusted when the exact places are known
    const c = city(a.zone, b.zone, S), line = hav(Z[a.zone] || [0, 0], Z[b.zone] || [0, 0]); if (c) return ga || gb ? Math.max(c * .6, c / line * hav(ga || Z[a.zone], gb || Z[b.zone])) : c;
    return Math.max(8, hav(ga || Z[a.zone], gb || Z[b.zone]) * S.road);
  }
  // Shortest order of n stops: start with the nearest next stop, then reverse or move stops while the drive gets shorter.
  // A: distance from the start, D: between stops, Z1: from a stop to the end (null when the day ends at the last stop)
  function order(n, A, D, Z1, lim) {
    const near = f => { const left = [...Array(n).keys()], o = []; if (f >= 0) o.push(left.splice(f, 1)[0]); while (left.length) { const l = o.at(-1); let b = 0; for (let i = 1; i < left.length; i++) if ((l == null ? A[left[i]] : D[l][left[i]]) < (l == null ? A[left[b]] : D[l][left[b]])) b = i; o.push(left.splice(b, 1)[0]); } return o; }, o = near(-1);
    if (n < 2 || (n < 3 && !Z1)) { if (n === 2) { const c = p => A[p[0]] + D[p[0]][p[1]]; const r = [o[1], o[0]]; return c(r) < c(o) - 1e-9 ? r : o; } return o; }
    const cost = p => { let c = A[p[0]] + (Z1 ? Z1[p[n - 1]] : 0); for (let i = 1; i < n; i++) { const d = D[p[i - 1]][p[i]]; c += d + (d > lim ? 1e4 : 0); } return c; };
    const improve = p => { let c = cost(p); for (let go = 1, t = 0; go && t < 30; t++) { go = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { if (i === j) continue; if (i < j) { const q = [...p.slice(0, i), ...p.slice(i, j + 1).reverse(), ...p.slice(j + 1)], k = cost(q); if (k < c - 1e-6) { p = q; c = k; go = 1; } } const q = [...p], [x] = q.splice(i, 1); q.splice(j, 0, x); const k = cost(q); if (k < c - 1e-6) { p = q; c = k; go = 1; } } } return [p, c]; };
    let b = improve(o); const same = D[0].slice(1).every(x => x === D[0][1]) && A.every(x => x === A[0]) && D.every((r, i) => r.every((x, j) => i === j || x === D[0][1])); if (!same) for (let f = 0; f < Math.min(n, 9); f++) { const q = improve(near(f)); if (q[1] < b[1] - 1e-6) b = q; } return b[0];
  }
  const city = (x, y, S) => S.cities?.[[x, y].sort().join('|')];
  // Rest the driver must take for this much driving
  const rest = (d, S) => S.breakAfter > 0 ? Math.max(0, Math.ceil(d / (S.breakAfter * 60) - 1e-6) - 1) * S.breakMin : 0;
  const mins = (k, S) => { const c = Math.min(k, 30); return (c / S.kmhCity + (k - c) / S.kmhRoad) * 60; };
  // Pieces on a pallet: the item's own figure, or its group's
  const palOf = (P, S) => P.up || S.grp[P.g]?.[2] || 4000;
  const unitCost = (P, S, pr, ov) => ov > 0 ? ov : pr / (1 + S.vat / 100) * (S.grp[P.g]?.[0] ?? 60) / 100;
  // Margin kept per unit sold: price without VAT, less goods, location commission and card fee
  const margin = (P, S, pr, ov) => { const net = pr / (1 + S.vat / 100); return net - unitCost(P, S, pr, ov) - net * (S.commission + S.fee) / 100; };

  // Live view of one machine: sellable stock, capacity and daily demand for every product
  function view(m, D, S, costs) {
    const by = {};
    for (const s of m.sp) { const o = by[s[1]] ||= { p: s[1], av: 0, cap: 0, lock: 0, d: 0, pr: 0, n: 0, prs: 0 }; if (s[4]) { o.lock += s[3]; continue; } o.av += s[3]; o.cap += s[2]; o.n++; if (s[5] > 0 && s[5] < 30 * (S.pk || 1)) o.pr = Math.max(o.pr, s[5]); }
    for (const [p, u, r] of m.xs || m.sl) { // xs: expected sales of a machine added by hand
      const o = by[p] ||= { p, av: 0, cap: 0, lock: 0, d: 0, pr: 0, n: 0 }; o.d = u / S.days; if (u > 0 && r > 0) o.pr = r / u; }
    const L = Object.values(by).filter(o => o.cap > 0);
    // Units in the product file run slightly above the machine file; scale to the machine total
    for (const o of L) { o.gr = D.P[o.p].g; o.up = D.P[o.p].up || 0; o.mg = margin(D.P[o.p], S, o.pr, costs?.[o.p]); }
    return L;
  }
  const lostPerDay = L => L.reduce((a, o) => a + (o.av <= 0 ? o.d * o.pr : 0), 0);
  const lostOver = (L, H) => L.reduce((a, o) => a + Math.max(0, o.d * H - o.av) * o.pr, 0);
  const gain = (L, H) => { let g = 0, rev = 0; for (const o of L) { const u = Math.max(0, Math.min(o.cap, o.d * H) - Math.min(o.av, o.d * H)); g += u * o.mg; rev += u * o.pr; } return { g, rev }; };

  function prep(D, S, costs, done) {
    const out = [];
    for (const m of D.M) {
      if (!Ctry.act(m)) continue;
      const sp = m.sp.map(s => s.slice()); const v = done?.[m.id];
      if (v) for (const s of sp) if (v[s[0]]) s[3] = Math.min(s[2], s[3] + v[s[0]]);
      const mm = { ...m, sp }, L = view(mm, D, S, costs), cap = sp.reduce((a, s) => a + (s[4] ? 0 : s[2]), 0), av = sp.reduce((a, s) => a + (s[4] ? 0 : s[3]), 0);
      const known = !!m.on;
      out.push({ ...mm, L, cap, av, pct: cap ? av / cap * 100 : 0, empty: sp.filter(s => !s[4] && s[3] <= 0).length, lock: sp.filter(s => s[4]).length, known, lost: known ? lostPerDay(L) : 0, wk: known ? lostOver(L, 7) : 0, dep: S.own && S.fleet.find(f => f.v === m.rt)?.d || depotOf(m.zone, S), day: (m.xr ?? m.r) / S.days });
    }
    return out;
  }
  const routeCost = (k, nights, S) => { const fuel = k / S.kml * S.fuel, run = k * S.run, van = S.vanDay, drv = S.wage / S.workDays, away = nights * (S.away + S.food); return { fuel, run, van, drv, away, total: fuel + run + van + drv + away }; };

  // What a trip earns after the costs it must pay for. gate: full = every cost, extra = only what the trip adds (fuel, distance, nights), off = no check
  const pays = (r, S) => r.g - (S.gate === 'extra' ? r.cost.total - r.cost.van - r.cost.drv : r.cost.total);

  // One working day of a van. route.from: where the driver slept (none = warehouse). route.next: what the next working day holds (far, near, empty, off)
  function finish(route, D, S) {
    route = { ...route, ms: route.ms.map(m => ({ ...m })) }; // trial trips must not change each other's times
    const by = {}; for (const m of route.ms) (by[m.site] ||= { site: m.site, zone: m.zone, ms: [] }).ms.push(m);
    const hub = { site: '', zone: route.depot }, leg = (a, b) => { const d = km(a, b, S); return [d, mins(d, S)]; }; let cur = route.from || hub, k = 0, t = 0, dr = 0, brk = 0, work = 0, bad = 0, first = 1; const stops = [];
    const go = (d, m) => { k += d; dr += m; t += m; const b = rest(dr, S); if (b > brk) { t += b - brk; brk = b; } };
    const todo = Object.values(by).sort((a, b) => b.ms.length - a.ms.length), HB = todo.map(s => km(s, hub, S)), open = route.next === 'far' && todo.every((s, i) => 2 * mins(HB[i], S) > S.maxDrive * 60);
    for (const s of order(todo.length, todo.map(s => km(cur, s, S)), todo.map(a => todo.map(b => km(a, b, S))), open ? null : HB, S.maxLeg).map(i => todo[i])) { [s.km, s.tm] = leg(cur, s); if (!first && s.km > S.maxLeg) bad++; first = 0; const t0 = t; go(s.km, s.tm); s.rest = Math.round(t - t0 - s.tm); t += S.siteMin; s.at = t; for (const m of s.ms) { m.eta = t; const w = S.base + m.qty * S.sec / 60; t += w; work += w; m.out = t; } stops.push(s); cur = s; }
    let stay = '', ret = null, home = 0; if (stops.length || route.from) { const [d, m] = leg(cur, hub), fr = 2 * m > S.maxDrive * 60; if (fr && route.next === 'far') stay = cur.zone; else if (stops.length && route.next === 'empty' && dr + m > S.maxDrive * 60) { stay = cur.zone; ret = { km: d, min: m + rest(m, S) }; k += d; } else { go(d, m); home = d; } }
    const own = {}; let units = 0, retail = 0, rev = 0, g = 0, risk = 0, act = 0, tgt = 0;
    for (const m of route.ms) { for (const [, p, q] of m.items) own[p] = (own[p] || 0) + q; units += m.qty; retail += m.retail; rev += m.rev; g += m.g; risk += m.wk; act += m.act; tgt += m.tgt; }
    for (const p in own) own[p] = Math.ceil(own[p] * (1 + S.buffer / 100));
    const cost = routeCost(k, stay ? 1 : 0, S), long = !!(route.from || stay || route.ms.some(m => km(hub, { site: '', zone: m.zone }, S) > 150));
    const o = { ...route, stops, km: k, min: t, drive: dr, brk, work, bad, stay, ret, home, last: cur, own, units, retail, rev, g, risk, act, tgt, cost, net: g - cost.total, lim: (long ? S.longShift : S.shift) * 60 }; return loadUp(o, own, D, S);
  }
  function loadUp(r, load, D, S) { r.load = load; r.pal = 0; for (const p in load) r.pal += load[p] / (palOf(D.P[p], S)); r.loadUnits = Object.values(load).reduce((a, b) => a + b, 0); return r; }
  // What is wrong with a day, if anything
  const faults = (r, S) => [r.min > r.lim + 3 && 'time', r.drive > S.maxDrive * 60 + 3 && 'drive', r.bad && 'leg', r.pal > S.pallets && 'pallets'].filter(Boolean);
  // On a trip with nights away, the van leaves the warehouse with the load of all its days
  function tours(days, D, S) { const head = {}; for (const d of days) for (const r of d.routes) { if (r.from) { const h = head[r.van]; if (h) { const l = { ...h.load }; for (const p in r.own) l[p] = (l[p] || 0) + r.own[p]; loadUp(h, l, D, S); h.days++; } loadUp(r, {}, D, S); r.date = d.date; r.carried = h ? h.date : 'sent'; } else { loadUp(r, { ...r.own }, D, S); r.carried = ''; head[r.van] = r; r.date = d.date; r.days = 1; } if (!r.stay || r.ret) delete head[r.van]; } return days; }
  // Too far to go and come back on one day
  const tooFar = (m, d, S) => !!Z[m.zone] && 2 * mins(km({ site: '', zone: d }, { site: m.site, zone: m.zone }, S), S) > S.maxDrive * 60;
  const far = (m, S) => m.dep && km({ site: '', zone: m.dep }, { site: '', zone: m.zone }, S) > 150;
  function job(m, D, S, L, sp, T = 0) { // what a visit delivers
    const items = []; let qty = 0, retail = 0, pal = 0;
    for (const s of sp) { if (s[4]) continue; const q = Math.round(s[2] - s[3]); if (q > 0) { items.push([s[0], s[1], q]); qty += q; const o = L.find(o => o.p === s[1]); retail += q * (s[5] < 30 * (S.pk || 1) && s[5] > 0 ? s[5] : o?.pr || 0); pal += q / (palOf(D.P[s[1]], S)); } }
    const H = Math.max(T, far(m, S) ? S.farCycle : S.cycle), G1 = gain(L, H);
    return { ...m, empty: sp.filter(s => !s[4] && s[3] <= 0).length, H, act: m.day * H, tgt: m.day * H * (1 + S.growth / 100), items, qty, retail, pal: pal * (1 + S.buffer / 100), g: G1.g, rev: G1.rev, wk: lostOver(L, 7), pctNow: m.cap ? sp.reduce((a, s) => a + (s[4] ? 0 : s[3]), 0) / m.cap * 100 : 0, min: S.base + qty * S.sec / 60 };
  }
  // A good-sales machine or key account with low stock must be visited, whatever the trip costs. It may wait mustWait days so that more machines join the trip.
  const must = (j, S) => j.svc || !!(j.good || j.key) && ((n => n.length && n.filter(s => s[3] <= 0).length / n.length * 100 >= S.mustEmpty)(j.x.sp.filter(s => !s[4])) || (j.day > 0 && j.wk / (j.day * 7) * 100 >= S.mustRisk));
  // Plans again without the trips that lose money, earliest first. Trips that must be done stay.
  function plan(D, S, V, startISO, J, sent = {}, keep = new Set()) {
    if (S.gate === 'off') return plan1(D, S, V, startISO, J, sent, new Set());
    const no = new Set(), out = []; let days;
    for (let i = 0; i < 24; i++) {
      days = plan1(D, S, V, startISO, J, sent, no); const tr = {}, all = [];
      for (const d of days) for (const r of d.routes) { if (r.from && tr[r.van]) tr[r.van].r.push(r); else all.push(tr[r.van] = { d: d.date, v: r.van, r: [r], open: !!r.from }); if (!r.stay || r.ret) delete tr[r.van]; }
      const bad = all.filter(t => !t.open && J?.[t.v]?.mode !== 'man' && !keep.has(t.v + '|' + t.d) && t.r.reduce((a, r) => a + pays(r, S), 0) < (t.r.some(r => r.ms.some(m => m.over)) ? S.lossOn ? -S.lossMax : -1e12 : S.minNet)); if (!bad.length) break;
      const first = bad.reduce((a, t) => t.d < a ? t.d : a, '9'); for (const t of bad) if (t.d === first) { no.add(t.v + '|' + t.d); out.push(t); }
    }
    const lastTry = {}; for (const t of out) lastTry[t.v] = t;
    const seen = new Set(days.flatMap(d => d.routes.flatMap(r => r.ms.map(m => m.id)))); days.left = Object.values(lastTry).map(t => { const ms = t.r.flatMap(r => r.ms), g = t.r.reduce((a, r) => a + r.g, 0), cost = t.r.reduce((a, r) => a + r.cost.total, 0); return { date: t.d, van: t.v, driver: t.r[0].driver, zones: [...new Set(ms.map(m => m.zone))], ms, later: ms.filter(m => seen.has(m.id)).length, miss: Math.max(0, S.minNet - t.r.reduce((a, r) => a + pays(r, S), 0)), km: t.r.reduce((a, r) => a + r.km, 0), nights: t.r.filter(r => r.stay).length, g, cost, net: g - cost, wk: ms.reduce((a, m) => a + m.wk, 0) }; });
    for (const t of days.left) { t.ms = t.ms.filter(m => !seen.has(m.id)); t.zones = [...new Set(t.ms.map(m => m.zone))]; t.wk = t.ms.reduce((a, m) => a + m.wk, 0); } days.left = days.left.filter(t => t.ms.length); return days;
  }
  function plan1(D, S, V, startISO, J, sent, no) {
    const st = V.filter(m => m.known && m.dep && m.cap > 0 && m.L.some(o => o.d > 0)).map(m => ({ m, L: m.L.map(o => ({ ...o })), sp: m.sp.map(s => s.slice()), v: -99, ls: m.last ? Math.floor((Date.parse(startISO) - Date.parse(m.last.slice(0, 10))) / 864e5) : null }));
    const days = [], at = {}, prev = {}, block = {}; let dt = new Date(startISO + 'T12:00:00');
    const next = d => { const n = new Date(d); n.setDate(n.getDate() + 1); return iso(n); }, took = (v, x, d) => { at[v] = x.stay && !x.ret ? x.last : null; if (x.ret) block[v] = next(d); }; { const y = new Date(dt); y.setDate(y.getDate() - 1); for (const v in sent[iso(y)] || {}) took(v, sent[iso(y)][v], y); }
    const drain = () => { for (const x of st) for (const o of x.L) { let u = Math.min(o.av, o.d); o.av -= u; for (const s of x.sp) { if (u <= 0) break; if (s[1] === o.p && !s[4]) { const k = Math.min(s[3], u); s[3] -= k; u -= k; } } } };
    let guard = 0;
    while ((days.length < S.horizon || (days.length < S.horizon + 4 && Object.values(at).some(Boolean))) && guard++ < 24) {
      if (dt.getDay() !== S.off) {
        const jobs = st.filter(x => guard - x.v >= (S.mode === 'journey' ? 1 : far(x.m, S) ? 7 : S.gap)).map(x => ({ ...job(x.m, D, S, x.L, x.sp, S.gate !== 'off' && S.mode === 'journey' ? Math.min(28, J?.[x.m.rt]?.vm?.[x.m.id]?.T || 0) : 0), x })).filter(j => (j.qty >= S.minQty || (S.svcOn && j.qty > 0) || (j.qty > 0 && J?.[j.rt]?.mode === 'man')) && (j.g > 0 || S.mode === 'journey'));
        for (const j of jobs) { j.crit = j.pctNow < S.minFill; j.svc = !!S.svcOn && (j.x.v > -99 ? guard - j.x.v : j.x.ls === null ? -1 : j.x.ls + guard) >= S.svcMax; j.must = S.gate !== 'off' && S.mode === 'journey' && must(j, S); j.over = j.must && ((j.x.w0 != null && guard - j.x.w0 >= S.mustWait) || days.length >= S.horizon - 1 || tooFar(j, j.dep, S)); j.w = (j.g + (j.crit ? S.bonus : 0)) * (j.pm ?? 1) * (j.must ? 3 : 1); }
        const used = new Set(), routes = [];
        const away = new Set(S.fleet.filter(f => f.x).map(f => f.v)), known = new Set(S.fleet.map(f => f.v));
        for (const f of S.fleet) {
          const gone = sent[iso(dt)]?.[f.v]; if (gone) { took(f.v, gone, dt); prev[f.v] = null; continue; } // already sent for this day
          if (days.length >= S.horizon && !at[f.v]) continue; // only finish trips that are under way
          if (!at[f.v] && no.has(f.v + '|' + iso(dt))) { const z = slotOf(iso(dt), S), q = J?.[f.v]?.vm || {}; for (const x of st) if (q[x.m.id]?.s.includes(z)) x.miss = 1; for (const j of jobs) if (j.must && j.rt === f.v) j.x.w0 ??= guard; continue; } // this trip would lose money: its machines wait for one that pays
          if (f.x) continue; // driver away: others at the same warehouse cover the machines
          const C = jobs.filter(j => !used.has(j.id) && (S.own ? j.rt === f.v || ((away.has(j.rt) || !known.has(j.rt)) && j.dep === f.d) || (S.share && j.dep === f.d && (j.x.miss || j.x.w0 != null)) : j.dep === f.d)); if (!C.length) continue;
          if (block[f.v] === iso(dt)) { block[f.v] = ''; continue; } // driving home after a night away
          const sl = slotOf(iso(dt), S), vm = J?.[f.v]?.vm || {}, on = x => Object.entries(vm).filter(([, v]) => v.s.includes(x)).map(([id]) => id), isFar = id => st.some(x => x.m.id === id && tooFar(x.m, f.d, S)), dueIds = J && S.own ? on(sl) : [], J2 = S.mode === 'journey' || at[f.v] || dueIds.some(isFar);
          if (J && S.own && J2) {
            const nx = sl % 6 === 5 ? 'off' : (a => a.some(isFar) ? 'far' : a.length ? 'near' : 'empty')(on(sl + 1)), from = at[f.v] || null, due = new Set(dueIds), mk = ms => finish({ van: f.v, driver: f.n, depot: f.d, ms, from, next: nx }, D, S), good = r => !faults(r, S).length;
            const man = J[f.v]?.mode === 'man'; let ms = C.filter(j => due.has(j.id) && j.rt === f.v).map(j => ({ ...j, why: man ? 'Operations Lead' : 'Journey' })), r = ms.length ? mk(ms) : null;
            while (!man && r && !good(r)) { ms = [...ms].sort((a, b) => a.w - b.w).slice(1); r = ms.length ? mk(ms) : null; }
            const urg = man ? [] : C.filter(j => guard - j.x.v >= 2 && !ms.some(m => m.id === j.id) && !due.has(j.id) && (j.must || j.x.miss || (j.g > 12 * (S.pk || 1) && (j.rt !== f.v || j.crit || j.wk > j.day * 7 * .2))) && (!tooFar(j, f.d, S) || ms.some(m => m.zone === j.zone))).sort((a, b) => b.w - a.w); let miss = 0;
            for (const j of urg) { if (miss > 12) break; if (far(j, S) && !ms.some(m => m.zone === j.zone) && ms.length) continue; const t = [...ms, { ...j, why: j.rt !== f.v ? 'Cover' : j.must ? 'Good sales, low stock' : j.x.miss ? 'Combined' : 'Urgent' }], n = mk(t); if (good(n) && ((j.must && (j.rt === f.v || j.over)) || n.net >= (r ? r.net : S.gate !== 'off' && j.x.miss ? -1e9 : 0))) { ms = t; r = n; } else miss++; }
            if (S.gate !== 'off' && !man && r) for (let again = 1; again && r.stops.length > 1;) { again = 0; let b = null; for (const s of r.stops) { if (s.ms.some(m => m.must)) continue; const t = ms.filter(m => m.site !== s.site || m.zone !== s.zone), n = mk(t); if (good(n) && pays(n, S) > pays(b?.n || r, S) + 1) b = { t, n }; } if (b) { ms = b.t; r = b.n; again = 1; } } // leave out stops that cost more than they earn
            if (!r && from && prev[f.v]) { Object.assign(prev[f.v], finish({ ...prev[f.v], next: 'empty' }, D, S)); at[f.v] = null; if (prev[f.v].ret) continue; } else if (!r && from) at[f.v] = null;
            if (r) { ms.forEach(j => used.add(j.id)); routes.push(r); prev[f.v] = r; at[f.v] = r.stay && !r.ret ? { site: r.last.site, zone: r.last.zone } : null; if (r.ret) block[f.v] = next(dt); } continue;
          }
          let best = null;
          for (const seed of new Set(C.map(j => j.zone))) {
            const ms = [], got = new Set(), dz = { site: '', zone: f.d }; let cur = dz, t = 0, k = 0, dv = 0, pal = 0, far = km(dz, { site: '', zone: seed }, S) > 150, lim = (far ? S.longShift : S.shift) * 60;
            for (;;) {
              let b = null, bs = 0;
              for (const j of C) { if (tooFar(j, f.d, S) || got.has(j.id) || (!ms.length && j.zone !== seed) || (far && j.zone !== seed) || pal + j.pal > S.pallets) continue;
                const d = km(cur, j, S); if (ms.length && d > S.maxLeg) continue; const add = mins(d, S) + (d ? S.siteMin : 0) + j.min, back = mins(km(j, dz, S), S);
                if (t + add + back > lim || dv + mins(d, S) + back > S.maxDrive * 60) continue;
                const c = d * (S.fuel / S.kml + S.run), sc = (j.w - c) / (add + (ms.length ? 0 : 0)); if (sc > bs) { bs = sc; b = [j, add, d]; } }
              if (!b) break; ms.push(b[0]); got.add(b[0].id); t += b[1]; k += b[2]; dv += mins(b[2], S); pal += b[0].pal; cur = b[0];
            }
            if (!ms.length) continue; k += km(cur, dz, S);
            const net = ms.reduce((a, j) => a + j.w, 0) - routeCost(k, 0, S).total;
            if (!best || net > best.net) best = { net, ms };
          }
          if (best && best.net > 0) { let ms = best.ms, r; do r = finish({ van: f.v, driver: f.n, depot: f.d, ms, next: 'near' }, D, S); while (faults(r, S).length && (ms = ms.slice(0, -1)).length); if (ms.length) { ms.forEach(j => used.add(j.id)); routes.push(r); } }
        }
        days.push({ date: iso(dt), routes });
        for (const j of jobs) if (used.has(j.id)) { j.x.v = guard; j.x.miss = 0; j.x.w0 = null; for (const o of j.x.L) o.av = o.cap; for (const s of j.x.sp) if (!s[4]) s[3] = s[2]; }
      }
      drain(); dt.setDate(dt.getDate() + 1);
    }
    return tours(days, D, S);
  }
  const REGION = z => ({ 'Jeddah airport': 'JED', KAEC: 'JED', Jeddah: 'JED', 'Al Kharj': 'Riyadh', Muzahmiya: 'Riyadh', Qassim: 'Riyadh', 'Al Hassa': 'Dammam', Makkah: 'Macca' })[z] || z;
  const nreg = r => ({ RYD: 'Riyadh', DAM: 'Dammam', MAC: 'Macca', MADN: 'Madinah', YUN: 'Yanbu', Makkah: 'Macca', Jeddah: 'JED' })[r] || r;
  const top = a => { const o = {}; for (const x of a) if (x) o[x] = (o[x] || 0) + 1; return Object.entries(o).sort((x, y) => y[1] - x[1]); };
  // rows: {id, code, drv, reg}. A code shared by several drivers becomes one route for each driver.
  function buildRoutes(rows, M) {
    const by = {}, vm = {}, fleet = []; for (const r of rows) if (r.code) (by[r.code] ||= []).push(r);
    for (const c of Object.keys(by).sort()) { const a = by[c], t = top(a.map(r => r.drv)).filter(([, n]) => n >= a.length * .2), many = t.length > 1, id = c.replace(/[^\w-]+/g, '-');
      for (const [drv] of many ? t : [t[0] || ['']]) { const v = many ? id + '-' + drv.replace(/[^\w-]+/g, '') : id, mine = a.filter(r => many ? r.drv === drv : true); for (const r of mine) vm[r.id] = { rt: v, rg: typeof Ctry !== 'undefined' && !Ctry.sa ? '' : nreg(r.reg || '') }; fleet.push({ v, d: top(mine.map(r => M[r.id] ? depotOf(M[r.id].zone) : ''))[0]?.[0] || Object.keys(DEPZ)[0], n: /^required$/i.test(drv) ? '' : drv }); } }
    return { fleet, vm };
  }
  // Every machine gets a route: the listed one when the machine is still in that region, otherwise the route already serving its site or area
  function assignRoutes(ms, known, S) {
    const out = {}, F = Object.fromEntries(S.fleet.map(f => [f.v, f])), cnt = {}, left = [];
    for (const m of ms) { const k = known[m.id], f = k && F[k.rt]; if (f && (k.fix || ((!k.rg || k.rg === REGION(m.zone)) && (m.zone === 'Jeddah airport') === (f.d === 'Jeddah airport')))) { out[m.id] = { rt: k.rt }; cnt[k.rt] = (cnt[k.rt] || 0) + 1; } else left.push([m, k]); }
    const site = {}, zone = {}; for (const m of ms) if (out[m.id]) { (site[m.site] ||= []).push(out[m.id].rt); (zone[m.zone] ||= []).push(out[m.id].rt); }
    for (const [m, k] of left) { const d = depotOf(m.zone, S), z = [...new Set(zone[m.zone] || [])].filter(r => F[r].d === d && zone[m.zone].filter(x => x === r).length >= 3), c = z.length ? z : S.fleet.filter(f => f.d === d).map(f => f.v), least = [...c].sort((a, b) => (cnt[a] || 0) - (cnt[b] || 0))[0];
      const rt = top(site[m.site] || [])[0]?.[0] || least || ''; out[m.id] = { rt, q: k ? (S.foff || []).some(f => f.v === k.rt) ? 'Its route is disabled' : 'Moved to another area since the list' : 'Not in the route list' }; cnt[rt] = (cnt[rt] || 0) + 1; }
    return out;
  }
  // ---- Journey plan: a repeating 4-week calendar for each route, 6 working days a week ----
  const PAT = { 1: [[0, 1, 2, 3, 4, 5]], 2: [[0, 2, 4], [1, 3, 5]], 3: [[0, 3], [1, 4], [2, 5]], 7: [[0], [1], [2], [3], [4], [5]] };
  const FREQ = [1, 2, 3, 7, 14, 28];
  const options = T => T <= 7 ? PAT[T].map(p => [0, 1, 2, 3].flatMap(w => p.map(d => w * 6 + d))) : T === 14 ? [...Array(12).keys()].map(i => [i, i + 12]) : [...Array(24).keys()].map(i => [i]);
  function slotOf(dateISO, S) { const d = new Date(dateISO + 'T12:00:00'), pos = (d.getDay() - S.off - 1 + 7) % 7; if (pos > 5) return -1; const a = new Date('2027-01-02T12:00:00'); a.setDate(a.getDate() - ((a.getDay() - S.off - 1 + 7) % 7)); return ((Math.floor(Math.round((d - a) / 864e5) / 7) % 4 + 4) % 4) * 6 + pos; }
  // Longest gap between visits that keeps sold-out losses within the limit
  function interval(m, S) { let T = 2; for (const t of FREQ) { const s = m.L.reduce((a, o) => a + o.d * t * o.pr, 0), l = m.L.reduce((a, o) => a + Math.max(0, o.d * t - o.cap) * o.pr, 0); if (!s || l / s * 100 <= S.maxLoss) T = t; else break; } return T; }
  const expUnits = (m, T) => Math.round(m.L.reduce((a, o) => a + Math.min(o.cap, o.d * T), 0));
  // Calendar days between the visits of a 24-slot pattern (a week is 6 working days and 1 day off)
  const gaps = s => { const p = s.map(x => Math.floor(x / 6) * 7 + x % 6).sort((a, b) => a - b); return p.map((x, i) => (p[(i + 1) % p.length] - x + 28) % 28 || 28); };
  const perOf = s => ({ 24: 1, 12: 2, 8: 3, 4: 7, 2: 14, 1: 28 })[s.length] || Math.round(280 / (s.length || 1)) / 10;
  const ALL = FREQ.flatMap(T => options(T).map(s => ({ T, s, g: gaps(s) })));
  // What happens in one machine when it waits g days: sales lost, spiral-days empty, units to fill, pallets
  function curve(m, S) { const c = { l: [0], m: [0], e: [0], u: [0], p: [0] }; for (let g = 1; g <= 28; g++) { let l = 0, lm = 0, e = 0, u = 0, p = 0; for (const o of m.L) { if (!(o.d > 0)) continue; const n = o.d * g; l += Math.max(0, n - o.cap) * o.pr; lm += Math.max(0, n - o.cap) * o.mg; e += Math.max(0, g - o.cap / o.d) * o.n; const q = Math.min(o.cap, n); u += q; p += q / (o.up || S.grp[o.gr]?.[2] || 4000); } c.l.push(l); c.m.push(lm); c.e.push(e); c.u.push(u); c.p.push(p * (1 + S.buffer / 100)); } c.w = m.pm ?? 1; return c; }
  // Shared figures of one route: distances between its sites and the curve of every machine
  function bench(f, ms, S) {
    const hub = { site: '', zone: f.d }, st = [], ix = {}; for (const m of ms) if (!(m.site in ix)) { ix[m.site] = st.length; st.push({ site: m.site, zone: m.zone, far: far({ dep: f.d, zone: m.zone }, S) }); }
    const n = st.length, K = st.map(a => st.map(b => km(a, b, S))), H = st.map(a => km(hub, a, S)), HM = H.map(k => mins(k, S)), AW = HM.map(m => 2 * m > S.maxDrive * 60), FR = st.map(a => a.far), memo = new Map(), legs = new Map(), perKm = S.fuel / S.kml + S.run, perMin = S.wage / S.workDays / S.shift / 60 * (S.gate === 'off' ? 1 : .1);
    // Shortest tour of one day from a start point (-1 = warehouse)
    const path = (sig, start) => { const key = start + ':' + sig; let p = legs.get(key); if (p) return p; const ids = sig.split(',').map(Number), c = ids.length, O = order(c, ids.map(i => start < 0 ? H[i] : K[start][i]), ids.map(i => ids.map(j => K[i][j])), ids.every(i => AW[i]) ? null : ids.map(i => H[i]), S.maxLeg); let cur = start, k = 0, dr = 0, bad = 0, f = 1, fr = start >= 0; for (const q of O) { const i = ids[q], bd = cur < 0 ? H[i] : K[cur][i]; cur = i; k += bd; dr += mins(bd, S); if (!f && bd > S.maxLeg) bad++; f = 0; fr ||= FR[cur]; } p = { k, dr, bad, cur, c, fr }; legs.set(key, p); return p; };
    // One week: when the driver comes home, when he stays away
    const week = sig => { const key = sig.join('|'); let w = memo.get(key); if (w) return w; const out = []; let pos = -1; for (let d = 0; d < 6; d++) { if (!sig[d]) { if (pos >= 0) pos = -1; out.push(null); continue; } const p = path(sig[d], pos), nx = d === 5 ? 'off' : !sig[d + 1] ? 'empty' : sig[d + 1].split(',').some(x => AW[x]) ? 'far' : 'near'; let { k, dr } = p, stay = 0, ret = 0; const from = pos >= 0; if (AW[p.cur] && nx === 'far') { stay = 1; pos = p.cur; } else if (nx === 'empty' && dr + HM[p.cur] > S.maxDrive * 60) { stay = 1; ret = 1; k += H[p.cur]; pos = -1; } else { k += H[p.cur]; dr += HM[p.cur]; pos = -1; } out.push({ k, dr, t: dr + rest(dr, S) + p.c * S.siteMin, bad: p.bad, stay, ret, from, lim: (p.fr || stay || from ? S.longShift : S.shift) * 60 }); } memo.set(key, out); return out; };
    return { n, ix, st, AW, week, perKm, perMin, cv: Object.fromEntries(ms.map(m => [m.id, curve(m, S)])), sx: Object.fromEntries(ms.map(m => [m.id, ix[m.site]])) };
  }
  // Cost of one week in SAR: distance, working time, nights away, and steep penalties for anything a driver cannot do
  const weekCost = (B, S, sig, mn, pal, o) => { const W = B.week(sig); let c = 0, load = 0; for (let d = 0; d < 6; d++) { const w = W[d]; if (!w) { load = 0; continue; } const T = w.t + mn[o + d]; load = (w.from ? load : 0) + pal[o + d]; c += (S.gate === 'full' ? S.vanDay + S.wage / S.workDays : 0) + w.k * B.perKm * S.wKm + (T + w.dr * .5) * B.perMin + w.stay * (S.away + S.food) + w.ret * 120 + Math.max(0, T - w.lim * .97) * 30 + Math.max(0, w.dr - S.maxDrive * 60) * 60 + w.bad * 5000 + Math.max(0, load - S.pallets) * 2000; } return c; };
  const vmCost = (c, g, S) => { let t = 0; for (const x of g) t += (S.gate === 'off' ? c.l[x] : c.m[x]) * S.wLost + c.e[x] * S.emptyDay * S.wEmp; return t * (c.w ?? 1); };
  const mo = new Map();
  // Best visit days for a route. fixed: {id: slots} stay where they are; freq: {id: T} keep that frequency
  function optimise(f, ms, S, fixed = {}, freq = {}) {
    const key = JSON.stringify([f.v, f.d, ms.map(m => [m.id, m.pm, m.key, m.site, fixed[m.id], freq[m.id], m.L.map(o => [o.p, +o.d.toFixed(3), o.cap, o.pr, +o.mg.toFixed(3), o.up])]), ['gate', 'vanDay', 'wLost', 'wKm', 'wEmp', 'emptyDay', 'shift', 'longShift', 'base', 'sec', 'siteMin', 'kmhCity', 'kmhRoad', 'road', 'fuel', 'kml', 'run', 'wage', 'workDays', 'away', 'food', 'keyMax', 'svcOn', 'svcMax', 'pallets', 'buffer', 'maxLoss', 'off', 'maxLeg', 'maxDrive', 'breakAfter', 'breakMin', 'cities'].map(k => S[k]), S.grp, [...new Set(ms.map(m => m.site)), '@' + f.d].map(x => S.geo[x]?.map(v => +v.toFixed(4)))]); const hit = mo.get(key); if (hit) return structuredClone(hit);
    const B = bench(f, ms, S), cnt = Array.from({ length: 24 }, () => new Uint8Array(B.n)), sig = Array(24).fill(''), mn = new Float64Array(24), pal = new Float64Array(24), at = {};
    const put = (id, o, k) => { const c = B.cv[id], x = B.sx[id]; for (let i = 0; i < o.s.length; i++) { const d = o.s[i], g = o.g[(i - 1 + o.g.length) % o.g.length], was = cnt[d][x]; cnt[d][x] += k; if (!was !== !cnt[d][x]) { const a = []; for (let j = 0; j < B.n; j++) if (cnt[d][j]) a.push(j); sig[d] = a.join(); } mn[d] += k * (S.base + c.u[g] * S.sec / 60); pal[d] += k * c.p[g]; } };
    const cost = w => weekCost(B, S, sig.slice(w * 6, w * 6 + 6), mn, pal, w * 6), weeks = o => o.w ||= [...new Set(o.s.map(d => Math.floor(d / 6)))], all4 = [0, 1, 2, 3], total = () => all4.reduce((a, w) => a + cost(w), 0);
    const opt = id => freq[id] ? ALL.filter(o => o.T === freq[id]) : ALL, free = ms.filter(m => !fixed[m.id]);
    for (const m of ms) if (fixed[m.id]) { at[m.id] = { s: fixed[m.id], g: gaps(fixed[m.id]), T: perOf(fixed[m.id]) }; put(m.id, at[m.id], 1); }
    const keys = new Set(ms.filter(m => m.key).map(m => m.id));
    const place = ids => { // best common days for these machines, all others staying put
      for (const id of ids) if (at[id]) put(id, at[id], -1); const old = ids.map(id => at[id]), base = all4.map(cost); let b = null, bs = 1e15;
      const cap = Math.min(S.svcOn ? S.svcMax : 99, S.keyMax > 0 && ids.some(i => keys.has(i)) ? S.keyMax : 99), K = cap < 28 && !ids.some(i => freq[i]), A0 = opt(ids.find(i => freq[i]) || ids[0]), A1 = K ? A0.filter(o => o.T <= cap) : A0, A = A1.length ? A1 : A0;
      for (const o of A) { let c = 0; for (const id of ids) c += vmCost(B.cv[id], o.g, S); if (c >= bs) continue; for (const id of ids) put(id, o, 1); for (const w of weeks(o)) c += cost(w) - base[w]; for (const id of ids) put(id, o, -1); if (c < bs - 1e-6) { bs = c; b = o; } }
      if (old.every(Boolean)) { let keep = 0; ids.forEach((id, i) => { keep += vmCost(B.cv[id], old[i].g, S); put(id, old[i], 1); }); for (const w of all4) keep += cost(w) - base[w]; if (keep <= bs + .01) return false; ids.forEach((id, i) => put(id, old[i], -1)); }
      ids.forEach(id => { at[id] = b; put(id, b, 1); }); return true; };
    // Cities too far for one day: a trip of several days with nights away. Tries each start day, length and how often it runs
    const trip = (list, zs) => { for (const m of list) if (at[m.id]) { put(m.id, at[m.id], -1); delete at[m.id]; } const L = [...list].sort((a, b) => zs.indexOf(a.zone) - zs.indexOf(b.zone) || a.site.localeCompare(b.site)), base = total(); let best = null;
      const cap = Math.min(S.svcOn ? S.svcMax : 99, S.keyMax > 0 && list.some(m => m.key) ? S.keyMax : 99); for (const T of [7, 14, 28].filter((t, i) => !i || t <= cap)) { const wt = L.map(m => S.base + B.cv[m.id].u[T] * S.sec / 60 + 4), sm = wt.reduce((a, x) => a + x, 0); for (let n = 1; n <= 5; n++) for (let st = 0; st + n <= 6; st++) for (let w = 0; w < T / 7; w++) { let acc = 0; const pick = L.map((m, i) => { const d = Math.min(n - 1, Math.floor((acc + wt[i] / 2) / sm * n)); acc += wt[i]; const s0 = w * 6 + st + d, s = T === 7 ? [0, 1, 2, 3].map(x => s0 + x * 6) : T === 14 ? [s0, s0 + 12] : [s0]; return { T, s, g: gaps(s) }; }); let c = 0; L.forEach((m, i) => { c += vmCost(B.cv[m.id], pick[i].g, S); put(m.id, pick[i], 1); }); c += total() - base; L.forEach((m, i) => put(m.id, pick[i], -1)); if (!best || c < best.c) best = { c, pick }; } }
      L.forEach((m, i) => { at[m.id] = best.pick[i]; put(m.id, best.pick[i], 1); }); return best.c; };
    const farM = free.filter(m => B.AW[B.sx[m.id]] && !freq[m.id]), fz = [...new Set(farM.map(m => m.zone))], trips = () => { if (!farM.length) return; const sep = () => fz.reduce((a, z) => a + trip(farM.filter(m => m.zone === z), [z]), 0); let best = sep(), how = null; if (fz.length > 1) { const perms = fz.length === 2 ? [fz, [...fz].reverse()] : [fz, [...fz].reverse()]; for (const p of perms) { for (const m of farM) if (at[m.id]) { put(m.id, at[m.id], -1); delete at[m.id]; } const c = trip(farM, p); if (c < best) { best = c; how = p; } } for (const m of farM) { put(m.id, at[m.id], -1); delete at[m.id]; } if (how) trip(farM, how); else sep(); } };
    trips();
    const bySite = {}; for (const m of free) if (!at[m.id]) (bySite[m.site] ||= []).push(m.id);
    const order = Object.values(bySite).sort((a, b) => b.length - a.length); for (const ids of order) place(ids.some(i => freq[i]) ? [ids[0]] : ids); for (const m of free) if (!at[m.id]) place([m.id]);
    for (let p = 0; p < 6; p++) { let ch = 0; for (const m of free) ch += place([m.id]); if (p < 3) for (const ids of order) if (ids.length > 1 && !ids.some(i => freq[i])) ch += place(ids); if (!ch) break; }
    const out = {}; for (const id in at) out[id] = { T: at[id].T, s: [...at[id].s] }; mo.set(key, out); if (mo.size > 400) mo.delete(mo.keys().next().value); return structuredClone(out);
  }
  // A plan measured the same way whoever made it. Figures are for one average week.
  function score(f, ms, vm, S) {
    const B = bench(f, ms, S), on = Array.from({ length: 24 }, () => new Set()), mn = new Float64Array(24), pal = new Float64Array(24); let lost = 0, lm = 0, emp = 0, none = 0, vis = 0;
    for (const m of ms) { const c = B.cv[m.id], x = vm[m.id]; if (!x?.s.length) { none++; lost += m.day * 28; lm += 28 * m.L.reduce((a, o) => a + o.d * o.mg, 0); emp += 28 * m.L.reduce((a, o) => a + (o.d > 0 ? o.n : 0), 0); continue; } const g = gaps(x.s), s = [...x.s].sort((a, b) => a - b); vis += s.length; s.forEach((d, i) => { const q = g[(i - 1 + g.length) % g.length]; on[d].add(B.sx[m.id]); mn[d] += S.base + c.u[q] * S.sec / 60; pal[d] += c.p[q]; }); for (const q of g) { lost += c.l[q]; lm += c.m[q]; emp += c.e[q]; } }
    const sig = on.map(x => [...x].sort((a, b) => a - b).join()); let k = 0, t = 0, dr = 0, over = 0, days = 0, cost = 0, nights = 0, bad = 0; for (let w = 0; w < 4; w++) { let load = 0; B.week(sig.slice(w * 6, w * 6 + 6)).forEach((d, i) => { if (!d) { load = 0; return; } const n = w * 6 + i, T = d.t + mn[n]; load = (d.from ? load : 0) + pal[n]; days++; k += d.k; t += T; dr += d.dr; nights += d.stay; cost += d.k * B.perKm + d.stay * (S.away + S.food); const x = d.bad || d.dr > S.maxDrive * 60 + 3; if (x) bad++; if (x || T > d.lim + 3 || load > S.pallets) over++; }); }
    return { lost: lost / 4, emp: emp / 28, km: k / 4, hrs: t / 60 / 4, dr: dr / 60 / 4, nights: nights / 4, over, bad, days: days / 4, cost: cost / 4, vis: vis / 4, none, total: (S.gate === 'off' ? lost + cost : lm + cost + (S.gate === 'full' ? days * (S.vanDay + S.wage / S.workDays) : 0)) / 4 };
  }
  // mode of each route: auto = optimiser, man = the Operations Lead places every VM, mix = pinned VMs stay and the optimiser places the rest
  function journey(V, S, saved, X = {}) {
    const out = {};
    for (const f of S.fleet) {
      const mode = X.mode?.rt?.[f.v] || X.mode?.all || 'auto', ms = V.filter(m => m.rt === f.v && m.known && m.L.length), sv = saved?.[f.v]?.v?.vm; let vm, added = 0;
      if (sv) { vm = {}; const fix = {}; for (const m of ms) if (sv[m.id]) fix[m.id] = sv[m.id].s; added = ms.filter(m => !sv[m.id]).length; if (mode === 'man') for (const id in fix) vm[id] = { T: perOf(fix[id]), s: fix[id] }; else { vm = added ? optimise(f, ms, S, fix) : {}; for (const id in fix) vm[id] = { T: sv[id].T || perOf(fix[id]), s: fix[id] }; } }
      else vm = build(f, ms, S, mode, X);
      out[f.v] = { vm, mode, ms, isSaved: !!sv, added };
    } return out;
  }
  function build(f, ms, S, mode, X) { const pick = o => Object.fromEntries(ms.filter(m => o?.[m.id]?.length).map(m => [m.id, o[m.id]]));
    if (mode === 'man') return Object.fromEntries(Object.entries(pick(X.man)).map(([id, s]) => [id, { T: perOf(s), s }]));
    return mode === 'mix' ? optimise(f, ms, S, pick(X.pin), X.freq || {}) : optimise(f, ms, S); }
  // All 24 days of a route in order, because a night away links one day to the next
  function journeyDay(J, f, slot, V, S, D) { const G = J[f.v]; if (!G.d24) { const ms = V.filter(m => G.vm[m.id]), day = d => ms.filter(m => G.vm[m.id].s.includes(d)).map(m => { const T = G.vm[m.id].T, q = expUnits(m, T); return { ...m, T, items: [], qty: q, retail: 0, rev: 0, g: 0, act: m.day * T, tgt: m.day * T * (1 + S.growth / 100) }; }), A = [...Array(24).keys()].map(day); let from = null; G.d24 = A.map((a, d) => { if (d % 6 === 0) from = null; const nx = d % 6 === 5 ? 'off' : !A[d + 1].length ? 'empty' : A[d + 1].some(m => tooFar(m, f.d, S)) ? 'far' : 'near', r = finish({ van: f.v, driver: f.n, depot: f.d, ms: a, from: a.length ? from : null, next: nx }, D, S); from = a.length && r.stay && !r.ret ? { site: r.last.site, zone: r.last.zone } : null; return r; }); } return G.d24[slot]; }
  const clock = (t, S) => { const x = Math.round(S.startAt * 60 + t); return String(Math.floor(x / 60) % 24).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); };
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  G.VEng = { DEF, Z, DEPZ, deps, depotOf, hav, order, km, view, prep, plan, buildRoutes, assignRoutes, journey, journeyDay, optimise, score, build, gaps, perOf, curve, mins, faults, tours, tooFar, city, slotOf, interval, expUnits, clock, FREQ, job, finish, routeCost, pays, palOf, margin, unitCost, gain, iso, far, lostPerDay, lostOver };
})(typeof window !== 'undefined' ? window : globalThis);
