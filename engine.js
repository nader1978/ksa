// Planning, stock, purchasing and finance maths. No page code here.
(function (G) {
  const DEF = {
    days: 31, growth: 15, cycle: 7, farCycle: 14, gap: 3, bonus: 40, horizon: 6, off: 5, buffer: 10, minFill: 30,
    pallets: 6, shift: 10, longShift: 14, base: 8, sec: 4, siteMin: 10, kmhCity: 35, kmhRoad: 90, road: 1.3,
    fuel: 2.21, kml: 7, run: 0.25, vanDay: 180, wage: 4500, workDays: 26, away: 150,
    vat: 15, commission: 10, fee: 1, overhead: 0, depr: 0, safety: 5, review: 7, lead: 7,
    fleet: [{ v: 'JED-1', d: 'Jeddah', n: '' }, { v: 'JED-2', d: 'Jeddah', n: '' }, { v: 'JED-3', d: 'Jeddah', n: '' }, { v: 'KAIA-1', d: 'Jeddah airport', n: '' }, { v: 'KAIA-2', d: 'Jeddah airport', n: '' }, { v: 'RUH-1', d: 'Riyadh', n: '' }, { v: 'RUH-2', d: 'Riyadh', n: '' }, { v: 'DMM-1', d: 'Dammam', n: '' }],
    grp: { // cost % of price without VAT, units per carton, units per pallet
      'Water': [40, 24, 1728], 'Soft drinks': [60, 24, 2592], 'Energy drinks': [65, 24, 2592], 'Coffee and milk': [65, 12, 2400], 'Chips': [60, 14, 1200], 'Chocolate and candy': [62, 24, 9600], 'Biscuits and nuts': [60, 24, 5000], 'Gum': [50, 30, 12000] },
    own: 1, mode: 'journey', startAt: 8, maxLoss: 5, wLost: 1, wKm: 1, wEmp: 1, emptyDay: 1, weeks: [100, 100, 100, 100, 100, 100, 100, 100], geo: {}, mgrow: {}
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
    const ga = S.geo[a.site], gb = S.geo[b.site];
    if (ga && gb) return Math.max(1, hav(ga, gb) * S.road);
    if (a.zone === b.zone) return Z[a.zone] ? Z[a.zone][2] : 10;
    return Math.max(8, hav(ga || Z[a.zone], gb || Z[b.zone]) * S.road);
  }
  const mins = (k, S) => { const c = Math.min(k, 30); return (c / S.kmhCity + (k - c) / S.kmhRoad) * 60; };
  const unitCost = (P, S, pr, ov) => ov > 0 ? ov : pr / (1 + S.vat / 100) * (S.grp[P.g]?.[0] ?? 60) / 100;
  // Margin kept per unit sold: price without VAT, less goods, location commission and card fee
  const margin = (P, S, pr, ov) => { const net = pr / (1 + S.vat / 100); return net - unitCost(P, S, pr, ov) - net * (S.commission + S.fee) / 100; };

  // Live view of one machine: sellable stock, capacity and daily demand for every product
  function view(m, D, S, costs) {
    const by = {};
    for (const s of m.sp) { const o = by[s[1]] ||= { p: s[1], av: 0, cap: 0, lock: 0, d: 0, pr: 0, n: 0, prs: 0 }; if (s[4]) { o.lock += s[3]; continue; } o.av += s[3]; o.cap += s[2]; o.n++; if (s[5] > 0 && s[5] < 30) o.pr = Math.max(o.pr, s[5]); }
    for (const [p, u, r] of m.sl) { const o = by[p] ||= { p, av: 0, cap: 0, lock: 0, d: 0, pr: 0, n: 0 }; o.d = u / S.days; if (u > 0 && r > 0) o.pr = r / u; }
    const L = Object.values(by).filter(o => o.cap > 0);
    // Units in the product file run slightly above the machine file; scale to the machine total
    for (const o of L) { o.gr = D.P[o.p].g; o.mg = margin(D.P[o.p], S, o.pr, costs?.[o.p]); }
    return L;
  }
  const lostPerDay = L => L.reduce((a, o) => a + (o.av <= 0 ? o.d * o.pr : 0), 0);
  const lostOver = (L, H) => L.reduce((a, o) => a + Math.max(0, o.d * H - o.av) * o.pr, 0);
  const gain = (L, H) => { let g = 0, rev = 0; for (const o of L) { const u = Math.max(0, Math.min(o.cap, o.d * H) - Math.min(o.av, o.d * H)); g += u * o.mg; rev += u * o.pr; } return { g, rev }; };

  function prep(D, S, costs, done) {
    const out = [];
    for (const m of D.M) {
      if (m.inst !== 'AtLocation') continue;
      const sp = m.sp.map(s => s.slice()); const v = done?.[m.id];
      if (v) for (const s of sp) if (v[s[0]]) s[3] = Math.min(s[2], s[3] + v[s[0]]);
      const mm = { ...m, sp }, L = view(mm, D, S, costs), cap = sp.reduce((a, s) => a + (s[4] ? 0 : s[2]), 0), av = sp.reduce((a, s) => a + (s[4] ? 0 : s[3]), 0);
      const known = !!m.on;
      out.push({ ...mm, L, cap, av, pct: cap ? av / cap * 100 : 0, empty: sp.filter(s => !s[4] && s[3] <= 0).length, lock: sp.filter(s => s[4]).length, known, lost: known ? lostPerDay(L) : 0, wk: known ? lostOver(L, 7) : 0, dep: S.own && S.fleet.find(f => f.v === m.rt)?.d || depotOf(m.zone, S), day: m.r / S.days });
    }
    return out;
  }
  const routeCost = (k, days, S) => { const fuel = k / S.kml * S.fuel, run = k * S.run, van = S.vanDay, drv = S.wage / S.workDays, away = k > 400 ? S.away : 0; return { fuel, run, van, drv, away, total: fuel + run + van + drv + away }; };

  function finish(route, D, S) { // order stops, load, times, costs
    const by = {}; for (const m of route.ms) (by[m.site] ||= { site: m.site, zone: m.zone, ms: [] }).ms.push(m);
    let left = Object.values(by), cur = { site: '', zone: route.depot }, k = 0, t = 0; const stops = [];
    while (left.length) { left.sort((a, b) => km(cur, a, S) - km(cur, b, S) || b.ms.length - a.ms.length); const s = left.shift(); s.km = km(cur, s, S); k += s.km; t += mins(s.km, S) + S.siteMin; s.at = t; for (const m of s.ms) t += S.base + m.qty * S.sec / 60; stops.push(s); cur = s; }
    const back = stops.length ? km(cur, { site: '', zone: route.depot }, S) : 0; k += back; t += mins(back, S);
    const load = {}; let pal = 0, units = 0, retail = 0, rev = 0, g = 0, risk = 0, act = 0, tgt = 0;
    for (const m of route.ms) { for (const [, p, q] of m.items) { load[p] = (load[p] || 0) + q; } units += m.qty; retail += m.retail; rev += m.rev; g += m.g; risk += m.wk; act += m.act; tgt += m.tgt; }
    for (const p in load) { load[p] = Math.ceil(load[p] * (1 + S.buffer / 100)); pal += load[p] / (S.grp[D.P[p].g]?.[2] || 4000); }
    const cost = routeCost(k, 1, S);
    return { ...route, stops, km: k, min: t, load, pal, units, loadUnits: Object.values(load).reduce((a, b) => a + b, 0), retail, rev, g, risk, act, tgt, cost, net: g - cost.total };
  }
  const far = (m, S) => m.dep && km({ site: '', zone: m.dep }, { site: '', zone: m.zone }, S) > 150;
  function job(m, D, S, L, sp) { // what a visit delivers
    const items = []; let qty = 0, retail = 0, pal = 0;
    for (const s of sp) { if (s[4]) continue; const q = Math.round(s[2] - s[3]); if (q > 0) { items.push([s[0], s[1], q]); qty += q; const o = L.find(o => o.p === s[1]); retail += q * (s[5] < 30 && s[5] > 0 ? s[5] : o?.pr || 0); pal += q / (S.grp[D.P[s[1]].g]?.[2] || 4000); } }
    const H = far(m, S) ? S.farCycle : S.cycle, G1 = gain(L, H);
    return { ...m, H, act: m.day * H, tgt: m.day * H * (1 + S.growth / 100), items, qty, retail, pal: pal * (1 + S.buffer / 100), g: G1.g, rev: G1.rev, wk: lostOver(L, 7), pctNow: m.cap ? sp.reduce((a, s) => a + (s[4] ? 0 : s[3]), 0) / m.cap * 100 : 0, min: S.base + qty * S.sec / 60 };
  }
  function plan(D, S, V, startISO, J) {
    const st = V.filter(m => m.known && m.dep && m.cap > 0 && m.L.some(o => o.d > 0)).map(m => ({ m, L: m.L.map(o => ({ ...o })), sp: m.sp.map(s => s.slice()), v: -99 }));
    const days = []; let dt = new Date(startISO + 'T12:00:00');
    const drain = () => { for (const x of st) for (const o of x.L) { let u = Math.min(o.av, o.d); o.av -= u; for (const s of x.sp) { if (u <= 0) break; if (s[1] === o.p && !s[4]) { const k = Math.min(s[3], u); s[3] -= k; u -= k; } } } };
    let guard = 0;
    while (days.length < S.horizon && guard++ < 20) {
      if (dt.getDay() !== S.off) {
        const jobs = st.filter(x => guard - x.v >= (S.mode === 'journey' ? 1 : far(x.m, S) ? 7 : S.gap)).map(x => ({ ...job(x.m, D, S, x.L, x.sp), x })).filter(j => (j.qty >= 15 || (j.qty > 0 && J?.[j.rt]?.mode === 'man')) && (j.g > 0 || S.mode === 'journey'));
        for (const j of jobs) { j.crit = j.pctNow < S.minFill; j.w = j.g + (j.crit ? S.bonus : 0); }
        const used = new Set(), routes = [];
        const away = new Set(S.fleet.filter(f => f.x).map(f => f.v)), known = new Set(S.fleet.map(f => f.v));
        for (const f of S.fleet) {
          if (f.x) continue; // driver away: others at the same warehouse cover the machines
          const C = jobs.filter(j => !used.has(j.id) && (S.own ? j.rt === f.v || ((away.has(j.rt) || !known.has(j.rt)) && j.dep === f.d) : j.dep === f.d)); if (!C.length) continue;
          if (J && S.own && S.mode === 'journey') {
            const sl = slotOf(iso(dt), S), due = new Set(Object.entries(J[f.v]?.vm || {}).filter(([, x]) => x.s.includes(sl)).map(([id]) => id)), lim = ms => ((ms.some(m => far(m, S)) ? S.longShift : S.shift) * 60), mk = ms => finish({ van: f.v, driver: f.n, depot: f.d, ms }, D, S);
            const man = J[f.v]?.mode === 'man'; let ms = C.filter(j => due.has(j.id) && j.rt === f.v).map(j => ({ ...j, why: man ? 'Operations Lead' : 'Journey' })), r = ms.length ? mk(ms) : null;
            while (!man && r && ms.length > 1 && (r.min > lim(ms) || r.pal > S.pallets)) { ms = [...ms].sort((a, b) => a.w - b.w).slice(1); r = mk(ms); }
            const urg = man ? [] : C.filter(j => guard - j.x.v >= 2 && !ms.some(m => m.id === j.id) && !due.has(j.id) && j.g > 12 && (j.rt !== f.v || j.crit || j.wk > j.day * 7 * .2)).sort((a, b) => b.w - a.w); let miss = 0;
            for (const j of urg) { if (miss > 12) break; if (far(j, S) && !ms.some(m => m.zone === j.zone) && ms.length) continue; const t = [...ms, { ...j, why: j.rt === f.v ? 'Urgent' : 'Cover' }], n = mk(t); if (n.min <= lim(t) && n.pal <= S.pallets && n.net >= (r ? r.net : 0)) { ms = t; r = n; } else miss++; }
            if (r) { ms.forEach(j => used.add(j.id)); routes.push(r); } continue;
          }
          let best = null;
          for (const seed of new Set(C.map(j => j.zone))) {
            const ms = [], got = new Set(), dz = { site: '', zone: f.d }; let cur = dz, t = 0, k = 0, pal = 0, far = km(dz, { site: '', zone: seed }, S) > 150, lim = (far ? S.longShift : S.shift) * 60;
            for (;;) {
              let b = null, bs = 0;
              for (const j of C) { if (got.has(j.id) || (!ms.length && j.zone !== seed) || (far && j.zone !== seed) || pal + j.pal > S.pallets) continue;
                const d = km(cur, j, S), add = mins(d, S) + (d ? S.siteMin : 0) + j.min, back = mins(km(j, dz, S), S);
                if (t + add + back > lim) continue;
                const c = d * (S.fuel / S.kml + S.run), sc = (j.w - c) / (add + (ms.length ? 0 : 0)); if (sc > bs) { bs = sc; b = [j, add, d]; } }
              if (!b) break; ms.push(b[0]); got.add(b[0].id); t += b[1]; k += b[2]; pal += b[0].pal; cur = b[0];
            }
            if (!ms.length) continue; k += km(cur, dz, S);
            const net = ms.reduce((a, j) => a + j.w, 0) - routeCost(k, 1, S).total;
            if (!best || net > best.net) best = { net, ms };
          }
          if (best && best.net > 0) { best.ms.forEach(j => used.add(j.id)); routes.push(finish({ van: f.v, driver: f.n, depot: f.d, ms: best.ms }, D, S)); }
        }
        days.push({ date: iso(dt), routes });
        for (const j of jobs) if (used.has(j.id)) { j.x.v = guard; for (const o of j.x.L) o.av = o.cap; for (const s of j.x.sp) if (!s[4]) s[3] = s[2]; }
      }
      drain(); dt.setDate(dt.getDate() + 1);
    }
    return days;
  }
  const REGION = z => ({ 'Jeddah airport': 'JED', KAEC: 'JED', Jeddah: 'JED', 'Al Kharj': 'Riyadh', Muzahmiya: 'Riyadh', Qassim: 'Riyadh', 'Al Hassa': 'Dammam', Makkah: 'Macca' })[z] || z;
  const nreg = r => ({ RYD: 'Riyadh', DAM: 'Dammam', MAC: 'Macca', MADN: 'Madinah', YUN: 'Yanbu', Makkah: 'Macca', Jeddah: 'JED' })[r] || r;
  const top = a => { const o = {}; for (const x of a) if (x) o[x] = (o[x] || 0) + 1; return Object.entries(o).sort((x, y) => y[1] - x[1]); };
  // rows: {id, code, drv, reg}. A code shared by several drivers becomes one route for each driver.
  function buildRoutes(rows, M) {
    const by = {}, vm = {}, fleet = []; for (const r of rows) if (r.code) (by[r.code] ||= []).push(r);
    for (const c of Object.keys(by).sort()) { const a = by[c], t = top(a.map(r => r.drv)).filter(([, n]) => n >= a.length * .2), many = t.length > 1, id = c.replace(/[^\w-]+/g, '-');
      for (const [drv] of many ? t : [t[0] || ['']]) { const v = many ? id + '-' + drv.replace(/[^\w-]+/g, '') : id, mine = a.filter(r => many ? r.drv === drv : true); for (const r of mine) vm[r.id] = { rt: v, rg: nreg(r.reg || '') }; fleet.push({ v, d: top(mine.map(r => M[r.id] ? depotOf(M[r.id].zone) : ''))[0]?.[0] || 'Jeddah', n: /^required$/i.test(drv) ? '' : drv }); } }
    return { fleet, vm };
  }
  // Every machine gets a route: the listed one when the machine is still in that region, otherwise the route already serving its site or area
  function assignRoutes(ms, known, S) {
    const out = {}, F = Object.fromEntries(S.fleet.map(f => [f.v, f])), cnt = {}, left = [];
    for (const m of ms) { const k = known[m.id], f = k && F[k.rt]; if (f && (k.fix || ((!k.rg || k.rg === REGION(m.zone)) && (m.zone === 'Jeddah airport') === (f.d === 'Jeddah airport')))) { out[m.id] = { rt: k.rt }; cnt[k.rt] = (cnt[k.rt] || 0) + 1; } else left.push([m, k]); }
    const site = {}, zone = {}; for (const m of ms) if (out[m.id]) { (site[m.site] ||= []).push(out[m.id].rt); (zone[m.zone] ||= []).push(out[m.id].rt); }
    for (const [m, k] of left) { const d = depotOf(m.zone, S), z = [...new Set(zone[m.zone] || [])].filter(r => F[r].d === d && zone[m.zone].filter(x => x === r).length >= 3), c = z.length ? z : S.fleet.filter(f => f.d === d).map(f => f.v), least = [...c].sort((a, b) => (cnt[a] || 0) - (cnt[b] || 0))[0];
      const rt = top(site[m.site] || [])[0]?.[0] || least || ''; out[m.id] = { rt, q: k ? 'Moved to another area since the list' : 'Not in the route list' }; cnt[rt] = (cnt[rt] || 0) + 1; }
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
  function curve(m, S) { const c = { l: [0], e: [0], u: [0], p: [0] }; for (let g = 1; g <= 28; g++) { let l = 0, e = 0, u = 0, p = 0; for (const o of m.L) { if (!(o.d > 0)) continue; const n = o.d * g; l += Math.max(0, n - o.cap) * o.pr; e += Math.max(0, g - o.cap / o.d) * o.n; const q = Math.min(o.cap, n); u += q; p += q / (S.grp[o.gr]?.[2] || 4000); } c.l.push(l); c.e.push(e); c.u.push(u); c.p.push(p * (1 + S.buffer / 100)); } return c; }
  // Shared figures of one route: distances between its sites and the curve of every machine
  function bench(f, ms, S) {
    const hub = { site: '', zone: f.d }, st = [], ix = {}; for (const m of ms) if (!(m.site in ix)) { ix[m.site] = st.length; st.push({ site: m.site, zone: m.zone, far: far({ dep: f.d, zone: m.zone }, S) }); }
    const n = st.length, K = st.map(a => st.map(b => km(a, b, S))), H = st.map(a => km(hub, a, S)), memo = new Map(), perKm = S.fuel / S.kml + S.run, perMin = S.wage / S.workDays / S.shift / 60;
    const trip = on => { const key = on.join(); let t = memo.get(key); if (t) return t; let left = [...on], cur = -1, k = 0, mn = 0; while (left.length) { let b = 0, bd = 1e9; left.forEach((x, i) => { const d = cur < 0 ? H[x] : K[cur][x]; if (d < bd) { bd = d; b = i; } }); cur = left.splice(b, 1)[0]; k += bd; mn += mins(bd, S) + S.siteMin; } if (on.length) { k += H[cur]; mn += mins(H[cur], S); } t = { k, mn, far: on.some(x => st[x].far) }; memo.set(key, t); return t; };
    return { n, ix, trip, perKm, perMin, cv: Object.fromEntries(ms.map(m => [m.id, curve(m, S)])), sx: Object.fromEntries(ms.map(m => [m.id, ix[m.site]])) };
  }
  // Cost of one working day in SAR: distance, working time, and a steep penalty above the shift or the van
  const dayCost = (B, S, on, mn, pal) => { if (!on.length) return 0; const t = B.trip(on), T = t.mn + mn, lim = (t.far ? S.longShift : S.shift) * 60; return t.k * B.perKm * S.wKm + T * B.perMin + (t.k > 400 ? S.away : 0) + Math.max(0, T - lim * .95) * 8 + Math.max(0, pal - S.pallets) * 400; };
  const vmCost = (c, g, S) => { let t = 0; for (const x of g) t += c.l[x] * S.wLost + c.e[x] * S.emptyDay * S.wEmp; return t; };
  const mo = new Map();
  // Best visit days for a route. fixed: {id: slots} stay where they are; freq: {id: T} keep that frequency
  function optimise(f, ms, S, fixed = {}, freq = {}) {
    const key = JSON.stringify([f.v, f.d, ms.map(m => [m.id, m.site, fixed[m.id], freq[m.id], m.L.map(o => [o.p, +o.d.toFixed(3), o.cap, o.pr])]), ['wLost', 'wKm', 'wEmp', 'emptyDay', 'shift', 'longShift', 'base', 'sec', 'siteMin', 'kmhCity', 'kmhRoad', 'road', 'fuel', 'kml', 'run', 'wage', 'workDays', 'away', 'pallets', 'buffer', 'maxLoss', 'off'].map(k => S[k]), S.grp, Object.keys(S.geo).length]); const hit = mo.get(key); if (hit) return structuredClone(hit);
    const B = bench(f, ms, S), cnt = Array.from({ length: 24 }, () => new Uint8Array(B.n)), mn = new Float64Array(24), pal = new Float64Array(24), at = {}, day = new Float64Array(24), on = d => { const a = []; for (let i = 0; i < B.n; i++) if (cnt[d][i]) a.push(i); return a; };
    const put = (id, o, k) => { const c = B.cv[id], x = B.sx[id]; o.s.forEach((d, i) => { const g = o.g[(i - 1 + o.g.length) % o.g.length]; cnt[d][x] += k; mn[d] += k * (S.base + c.u[g] * S.sec / 60); pal[d] += k * c.p[g]; }); };
    const cost = d => dayCost(B, S, on(d), mn[d], pal[d]);
    const opt = id => freq[id] ? ALL.filter(o => o.T === freq[id]) : ALL, free = ms.filter(m => !fixed[m.id]);
    for (const m of ms) if (fixed[m.id]) { at[m.id] = { s: fixed[m.id], g: gaps(fixed[m.id]), T: perOf(fixed[m.id]) }; put(m.id, at[m.id], 1); }
    for (let d = 0; d < 24; d++) day[d] = cost(d);
    const place = ids => { // best common days for these machines, all others staying put
      for (const id of ids) if (at[id]) put(id, at[id], -1); const old = ids.map(id => at[id]), base = Array.from({ length: 24 }, (_, d) => cost(d)); let b = null, bs = 1e15;
      const A = ids.length > 1 ? opt(ids.find(i => freq[i]) || ids[0]) : opt(ids[0]);
      for (const o of A) { let c = 0; for (const id of ids) c += vmCost(B.cv[id], o.g, S); if (c >= bs) continue; for (const id of ids) put(id, o, 1); for (const d of o.s) c += cost(d) - base[d]; for (const id of ids) put(id, o, -1); if (c < bs - 1e-6) { bs = c; b = o; } }
      let keep = 0; if (old.every(Boolean)) { ids.forEach((id, i) => { keep += vmCost(B.cv[id], old[i].g, S); put(id, old[i], 1); }); for (let d = 0; d < 24; d++) keep += cost(d) - base[d]; ids.forEach((id, i) => put(id, old[i], -1)); if (keep <= bs + .01) { ids.forEach((id, i) => put(id, old[i], 1)); return false; } }
      ids.forEach(id => { at[id] = b; put(id, b, 1); }); return true; };
    const bySite = {}; for (const m of free) (bySite[m.site] ||= []).push(m.id);
    const order = Object.values(bySite).sort((a, b) => b.length - a.length); for (const ids of order) place(ids.filter(i => !freq[i]).length === ids.length ? ids : [ids[0]]); for (const m of free) if (!at[m.id]) place([m.id]);
    for (let p = 0; p < 6; p++) { let ch = 0; for (const m of free) ch += place([m.id]); if (p < 3) for (const ids of order) if (ids.length > 1 && !ids.some(i => freq[i])) ch += place(ids); if (!ch) break; }
    const out = {}; for (const id in at) out[id] = { T: at[id].T, s: [...at[id].s] }; mo.set(key, out); if (mo.size > 400) mo.delete(mo.keys().next().value); return structuredClone(out);
  }
  // A plan measured the same way whoever made it. Figures are for one average week.
  function score(f, ms, vm, S) {
    const B = bench(f, ms, S), sl = Array.from({ length: 24 }, () => ({ on: new Set(), mn: 0, pal: 0 })); let lost = 0, emp = 0, none = 0, vis = 0;
    for (const m of ms) { const c = B.cv[m.id], x = vm[m.id]; if (!x?.s.length) { none++; lost += m.day * 28; emp += 28 * m.L.reduce((a, o) => a + (o.d > 0 ? o.n : 0), 0); continue; } const g = gaps(x.s), s = [...x.s].sort((a, b) => a - b); vis += s.length; s.forEach((d, i) => { const q = g[(i - 1 + g.length) % g.length]; sl[d].on.add(B.sx[m.id]); sl[d].mn += S.base + c.u[q] * S.sec / 60; sl[d].pal += c.p[q]; }); for (const q of g) { lost += c.l[q]; emp += c.e[q]; } }
    let k = 0, mn = 0, over = 0, days = 0, cost = 0; for (const d of sl) { if (!d.on.size) continue; const on = [...d.on].sort((a, b) => a - b), t = B.trip(on), T = t.mn + d.mn; days++; k += t.k; mn += T; if (T > (t.far ? S.longShift : S.shift) * 60 + 3 || d.pal > S.pallets) over++; cost += t.k * B.perKm + (t.k > 400 ? S.away : 0); }
    return { lost: lost / 4, emp: emp / 28, km: k / 4, hrs: mn / 60 / 4, over, days: days / 4, cost: cost / 4, vis: vis / 4, none, total: (lost + cost) / 4 };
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
  function journeyDay(J, f, slot, V, S, D) { const ms = V.filter(m => J[f.v]?.vm[m.id]?.s.includes(slot)).map(m => { const T = J[f.v].vm[m.id].T, q = expUnits(m, T); return { ...m, T, items: [], qty: q, retail: 0, rev: 0, g: 0, act: m.day * T, tgt: m.day * T * (1 + S.growth / 100) }; }); const r = finish({ van: f.v, driver: f.n, depot: f.d, ms }, D, S);
    for (const s of r.stops) { let t = s.at; for (const m of s.ms) { m.eta = t; t += S.base + m.qty * S.sec / 60; } } return r; }
  const clock = (t, S) => { const x = Math.round(S.startAt * 60 + t); return String(Math.floor(x / 60) % 24).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); };
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  G.VEng = { DEF, Z, DEPZ, deps, depotOf, km, view, prep, plan, buildRoutes, assignRoutes, journey, journeyDay, optimise, score, build, gaps, perOf, curve, mins, slotOf, interval, expUnits, clock, FREQ, job, finish, routeCost, margin, unitCost, gain, iso, far, lostPerDay, lostOver };
})(typeof window !== 'undefined' ? window : globalThis);
