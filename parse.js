// Turns the four Invenda exports into one compact dataset. Runs in the page and in node.
(function (G) {
  const num = s => { const v = parseFloat(String(s ?? '').replace(/,/g, '')); return isFinite(v) ? v : 0; };
  function csv(t) {
    t = t.replace(/^\ufeff/, ''); const rows = []; let r = [], f = '', q = false;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ',') { r.push(f); f = ''; }
      else if (c === '\n') { r.push(f); f = ''; if (r.length > 1 || r[0]) rows.push(r); r = []; }
      else if (c !== '\r') f += c;
    }
    if (f || r.length) { r.push(f); rows.push(r); }
    const h = (rows.shift() || []).map(x => x.trim());
    return { h, rows, col: n => h.findIndex(x => x.toLowerCase() === n.toLowerCase()) };
  }
  function kind(text) {
    const h = text.slice(0, 600).toLowerCase();
    if (h.includes('channel code') && h.includes('to refill')) return 'inventory';
    if (h.includes('product category') && h.includes('terminal name')) return 'products';
    if (h.includes('online status') && h.includes('installation status')) return 'terminals';
    if (h.includes('terminal') && h.includes('sales by cash')) return 'earnings';
    return null;
  }
  const serial = s => (String(s).match(/IVM\d{6,7}/) || [''])[0];
  const SEG = { HPO: 'Healthcare', HPU: 'Healthcare', HOP: 'Healthcare', TDA: 'Airport', WOP: 'Workplace', WOK: 'Workplace', WWD: 'Workplace', WMT: 'Industrial', EHE: 'Education', EDU: 'Education', RHO: 'Hotels and residential', LES: 'Leisure', LSM: 'Leisure', LSC: 'Leisure', GRO: 'Government', GRA: 'Government' };
  const CITY = [[/mac+a|mecca/i, 'Makkah'], [/madinah/i, 'Madinah'], [/taif/i, 'Taif'], [/yanbu/i, 'Yanbu'], [/qassim/i, 'Qassim'], [/dammam/i, 'Dammam'], [/jeddah/i, 'Jeddah'], [/riyadh|\briy\b/i, 'Riyadh']];
  const CLIENT = [[/^NGH|^National Guard/i, 'NGH'], [/^KAIA/i, 'KAIA airport'], [/^KAU\b/i, 'KAU'], [/^KSU\b/i, 'KSU'], [/^Jeddah Univ/i, 'Jeddah University'], [/^Emaar/i, 'Emaar KAEC'], [/^Al\s*othaim/i, 'Al Othaim'], [/^SANS/i, 'SANS'], [/^Al Marai/i, 'Al Marai'], [/^Al Babtain/i, 'Al Babtain'], [/^Sami Co/i, 'Sami Company'], [/^Saudi Aramco/i, 'Saudi Aramco / Samref'], [/Saudi electric/i, 'Saudi Electric'], [/^Al Rajhi/i, 'Al Rajhi'], [/^Abdul\s?latif plaza/i, 'AbdulLatif Plaza'], [/^(Al )?Abdullatif/i, 'Abdullatif'], [/^MBL/i, 'MBL Company'], [/^Bin 2/i, 'Bin 2 Company'], [/^Siemens/i, 'Siemens'], [/^Flyadeal/i, 'Flyadeal'], [/^Americana/i, 'Americana'], [/^Golden New/i, 'Golden New Hotels'], [/^Saba /i, 'Saba Clinics'], [/^Fit You/i, 'Fit You Gym'], [/^Primary Care/i, 'Primary Care'], [/^Al Yamamah Univ/i, 'Al Yamamah University'], [/^BAE/i, 'BAE Systems'], [/^Hafil/i, 'Hafil'], [/^Savola/i, 'Savola'], [/^Aquat/i, 'Aquat'], [/^MLS/i, 'MLS Stockyard'], [/^Al Ahli Bank/i, 'Al Ahli Bank'], [/^Al Fan+ar/i, 'Al Fanar'], [/^Diriyah/i, 'Diriyah'], [/^Safe\b/i, 'Safe Company'], [/^Ford/i, 'Ford'], [/^Hyundai/i, 'Hyundai'], [/^Honda/i, 'Honda'], [/^Changan/i, 'Changan'], [/^National Food/i, 'National Food'], [/^Smiling/i, 'Smiling Tooth'], [/^Al azhar/i, 'Al Azhar Hotels'], [/^SEP /i, 'SEP'], [/^Yanpet|^Yansab/i, 'Yanpet / Yansab'], [/^Jawhara/i, 'Jawhara Stadium'], [/^Al muhaidib/i, 'Al Muhaidib'], [/^Saudi Commission/i, 'Saudi Commission for Health Specialties'], [/^Saudi business/i, 'Saudi Business Center'], [/^Jamjoom/i, 'Jamjoom Tower'], [/^Gipa/i, 'GIPA'], [/^Arcadia/i, 'Arcadia'], [/^SARCO/i, 'SARCO'], [/^Paradise/i, 'Paradise Hotel']];
  const CAMPUS = [[/derrab/i, 'Derrab'], [/yarmouk/i, 'Yarmouk'], [/umal hamam/i, 'Umal Hamam'], [/bin malik/i, 'Bin Malik clinic'], [/charity/i, 'Dialysis charity'], [/king salman/i, 'King Salman Hospital'], [/sharai/i, 'Ash Sharai clinic'], [/abdullah north/i, 'King Abdullah North'], [/qadisyah/i, 'Qadisyah clinic'], [/khashi/i, 'Khashi Malan'], [/housing/i, 'Housing']];
  const clean = s => s.replace(/\s+/g, ' ').replace(/^[\s,.-]+|[\s,.-]+$/g, '').trim();
  const short = s => clean(clean(s).split(/\b(?:ground|basement|bessment|gf|g ?floor|gr floor|first f|second f|\d+(?:st|nd|rd|th)\b|first|second|third|fourth|door \d|building \d|gate \d|b floor|floor)\b/i)[0].replace(/[\s,(-]*\d*\s*$/, '')) || clean(s);
  function place(name, ser) {
    let s = name.replace(/^.*?IVM\d+\s*[,-]?\s*/, '');
    if (!s || /^IVM-Mars/.test(name)) return { place: 'Not installed', city: '', zone: '', client: 'Not installed', site: 'Not installed', seg: 'Not set' };
    const m = s.match(/[-,]\s*([A-Z]{3})\s*-\s*INC/); const code = m ? m[1] : '';
    let body = clean(m ? s.slice(0, m.index) : s); const parts = body.split(',').map(clean).filter(Boolean);
    const other = typeof Ctry !== 'undefined' && !Ctry.sa ? Ctry.cfg : null;
    if (other) { const la = parts[parts.length - 1] || '', f = t => (other.city.find(([r]) => r.test(t)) || [])[1], zone = f(la) || f(body) || 'Not stated', pl = clean((parts.length > 1 && f(la) ? parts.slice(0, -1).join(', ') : body)), client = short(pl); return { place: pl, city: zone, zone, client, site: client + ' · ' + zone, seg: SEG[code] || 'Not set' }; }
    let city = ''; const last = parts[parts.length - 1] || '';
    if (/hotel.*mac+a|mac+a.*hotel/i.test(body)) city = 'Makkah';
    for (const [r, c] of CITY) if (!city && r.test(last)) city = c;
    for (const [r, c] of CITY) if (!city && r.test(body)) city = c;
    if (!city && /kharaj|kharj|muhaidib|meras|rafal|regus|alshablan|kesaye|disable|food industries/i.test(body)) city = 'Riyadh';
    const pl = clean((parts.length > 1 ? parts.slice(0, -1).join(', ') : body).replace(/\s*-\s*Riyadh$/i, ''));
    let client = (CLIENT.find(([r]) => r.test(pl)) || [0, ''])[1] || short(pl);
    let zone = city;
    if (/al has+a\b|alhassa/i.test(body)) zone = 'Al Hassa';
    else if (/al kh?araj|al kharj/i.test(body)) zone = 'Al Kharj';
    else if (/KAEC|economic city/i.test(body)) zone = 'KAEC';
    else if (/muzamiya/i.test(body)) zone = 'Muzahmiya';
    else if (client === 'KAIA airport') zone = 'Jeddah airport';
    let site = client;
    if (client === 'NGH') { const c = CAMPUS.find(([r]) => r.test(pl)); site = 'NGH ' + (c ? c[1] : 'main campus'); }
    else if (client === 'Emaar KAEC') site = /waha/i.test(pl) ? 'Emaar KAEC Waha' : /talah/i.test(pl) ? 'Emaar KAEC Talah' : 'Emaar KAEC';
    else if (client !== 'KAIA airport' && client !== 'Saudi Aramco / Samref') site = short(pl);
    return { place: pl, city: city || 'Not stated', zone: zone || 'Not stated', client, site: site + ' · ' + (zone || 'Not stated'), seg: SEG[code] || 'Not set' };
  }
  const SUP = [[/coca|coke|fanta|sprite|arwa/i, 'Coca-Cola'], [/red ?bull/i, 'Red Bull'], [/lay'?s|doritos|cheetos|code red|lipton/i, 'PepsiCo'], [/nescaf|acqua/i, 'Nestlé'], [/arla|starbucks/i, 'Arla'], [/oreo/i, 'Mondelez'], [/capri/i, 'Capri-Sun'], [/vimto/i, 'Vimto'], [/rani/i, 'Aujan (Rani)'], [/loacker/i, 'Loacker'], [/baja/i, 'Baja'], [/almarai|7d /i, 'Almarai'], [/nova/i, 'Nova Water'], [/ballara/i, 'Ballara'], [/snick|twix|m&m|malt|minstrel|galaxy|skittl|bounty|extra|be-kind|mars|milky/i, 'Mars']];
  const GRP = [[/water|evian/i, 'Water'], [/milk|nescaf|starbucks|protein|venpick|landessa/i, 'Coffee and milk'], [/red ?bull|code red/i, 'Energy drinks'], [/lay'?s|doritos|cheetos|sunbites/i, 'Chips'], [/extra/i, 'Gum'], [/coca|fanta|sprite|capri|vimto|rani|lipton|harvest|juice|barbican/i, 'Soft drinks'], [/oreo|loacker|wafer|croissant|cake|ballara|nuts|cashew|kind|born winner/i, 'Biscuits and nuts']];
  const group = n => /galaxy smooth|galaxy flutes|galaxy crispy|galaxy caramel/i.test(n) ? 'Chocolate and candy' : (GRP.find(([r]) => r.test(n)) || [0, 'Chocolate and candy'])[1];
  // Same item typed with different spacing or spelling in the export
  const canon = n => { let x = clean(n.replace(/®|\u00ae/g, '').replace(/\.$/, '')).replace(/(\d)\s+(g|ml)\b/gi, '$1$2').replace(/ grams$/i, 'g');
    const MAP = { 'M&M Peanut 45g': "M&M's Peanut 45g", 'Capri Sun Mixed Fruit': 'Capri-Sun Mixed Fruit 200ml', 'Coca Cola 250ml': 'Coca-Cola Original Taste 250ml', 'Coca-Cola Original': 'Coca-Cola Original Taste 250ml', 'Malteser 38g': 'Maltesers 37g', 'Red Bull Original': 'Red Bull 250ml', 'Red Bull Sugar Free': 'Red Bull Sugar Free 250ml', "Lay's Tomato Ketchup Potato Chips": "Lay's Tomato Ketchup", "Lay's Forno Black Pepper": "Lay's Forno Black Pepper 40g", 'Extra refreshers spearmint 15.6g': 'Extra Refreshers Spearmint HB', 'Extra Refreshers Tropical': 'Extra Refreshers Tropical HB', 'Baton Twix 50g': 'Twix 50g', 'Skittles Sours': 'Skittles Sours 38g', 'Sprite': 'Sprite 250ml', 'Baton Snickers Creamy Peanut Butter 36.5g': 'Snickers Creamy Peanut 36.5g', 'Snickers Creamy Peanut Butter 36.5g - Single - Standard - DE': 'Snickers Creamy Peanut 36.5g' };
    return MAP[x] || x; };
  function build(t) {
    const cur = typeof Ctry !== 'undefined' ? Ctry.cfg.cur : 'SAR', rev = x => x.col('Revenue ' + cur), P = [], pi = {}, M = [], mi = {}, flags = {};
    const pid = n => { const c = canon(n); if (!(c in pi)) { pi[c] = P.length; P.push({ n: c, g: group(c), s: (SUP.find(([r]) => r.test(c)) || [0, 'Other'])[1] }); } return pi[c]; };
    let x = csv(t.terminals), c = n => x.col(n);
    for (const r of x.rows) {
      const name = r[c('Terminal')], id = r[c('Body Sticker Serial Number')] || serial(name);
      const fill = r[c('Inventory Status')], last = r[c('CMS Refill')], key = r[c('Keypad Refill')];
      const ds = [last, key].filter(d => /^\d{4}/.test(d)).sort().pop() || '';
      const m = { id, tn: name, ...place(name, id), live: /-\s*live\s*-/i.test(name) ? 1 : 0, inst: r[c('Installation Status')], on: r[c('Online Status')] === 'Online' ? 1 : 0, svc: r[c('Service Status')], fill: /%/.test(fill) ? num(fill) : null, last: ds.slice(0, 16), u: 0, r: 0, sp: [], sl: [] };
      mi[id] = m; M.push(m);
    }
    x = csv(t.earnings);
    for (const r of x.rows) { const m = mi[serial(r[c('Terminal')])]; if (m) { m.u += num(r[c('Sales')]); m.r += num(r[rev(x)]); } else flags.orphan = (flags.orphan || 0) + 1; }
    x = csv(t.products); const agg = {};
    for (const r of x.rows) { const m = mi[r[c('Body Sticker Serial Number')]]; if (!m) continue; const p = pid(r[c('Product')]), k = m.id + '|' + p; (agg[k] ||= [m, p, 0, 0]); agg[k][2] += num(r[c('Sales')]); agg[k][3] += num(r[rev(x)]); }
    for (const k in agg) { const [m, p, u, r] = agg[k]; m.sl.push([p, u, Math.round(r * 100) / 100]); }
    x = csv(t.inventory);
    for (const r of x.rows) { const m = mi[r[c('Body Sticker Serial Number')]], n = r[c('Product')]; if (!m || m.inst !== 'AtLocation' || /PLACEHO/i.test(n)) continue;
      { const q = P[pid(n)]; q.c ||= r[c('Product Code')]; }
      m.sp.push([r[c('Channel code')].replace('S-', ''), pid(n), num(r[c('Capacity')]), num(r[c('Available Products')]), /yes/i.test(r[c('Motor Locked')]) ? 1 : 0, num(r[c('Price')])]); }
    // No sales column in this country's currency: estimate the value from units sold and the prices in the machines
    if (rev(csv(t.earnings.slice(0, t.earnings.indexOf('\n') + 1))) < 0) { flags.noRev = cur; const all = {}; for (const m of M) for (const q of m.sp) if (q[5] > 0) { const a = all[q[1]] ||= [0, 0]; a[0] += q[5]; a[1]++; } for (const m of M) { const own = {}; for (const q of m.sp) if (q[5] > 0) own[q[1]] = q[5]; let sum = 0; for (const l of m.sl) { l[2] = Math.round(l[1] * (own[l[0]] || (all[l[0]] ? all[l[0]][0] / all[l[0]][1] : 0)) * 100) / 100; sum += l[2]; } m.r = sum; } }
    if (!M.some(m => m.r)) { x = csv(t.earnings); const best = x.h.map((h, i) => [h, /^Revenue [A-Z]{3}$/.test(h) ? x.rows.reduce((q, r) => q + num(r[i]), 0) : 0]).sort((p, q) => q[1] - p[1])[0]; if (best?.[1] > 0) flags.otherCur = best[0].slice(8); }
    for (const m of M) m.r = Math.round(m.r * 100) / 100;
    return { P, M, flags };
  }
  G.VParse = { csv, kind, build, num, canon, place };
})(typeof window !== 'undefined' ? window : globalThis);
