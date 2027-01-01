// Shared records. Uses the artifact database when there is one, otherwise this browser's storage.
const Store = (() => {
  const C = { settings: {}, stock: {}, costs: {}, plans: {}, routes: {}, visits: {}, pos: {}, log: {}, recs: {}, master: {}, journey: {}, hist: {}, van: {}, check: {}, einv: {}, people: {}, tasks: {}, emp: {}, ehist: {}, events: {}, dataset: {} }; let db = null, cb = () => {}, mode = 'starting';
  const SHARED = ['company', 'icon', 'einv', 'cfg'], ph = (c, id) => c === 'einv' || c === 'people' || (c === 'settings' && SHARED.includes(id)) ? c : c + Ctry.suf; let epoch = 0, subs = [];
  const key = (c, id) => 'vend.' + ph(c, id), pick = (c, n, shared) => Object.fromEntries(Object.entries(n).filter(([k]) => c !== 'settings' || SHARED.includes(k) === shared));
  const un = o => { const r = { ...o }; if (typeof r.j === 'string') { try { r.v = JSON.parse(r.j); } catch { r.v = {}; } } return r; };
  async function init(onchange) {
    cb = onchange; const me = ++epoch; subs.forEach(u => { try { typeof u === 'function' && u(); } catch {} }); subs = []; for (const c in C) C[c] = {}; mode = 'starting';
    const local = (k, c, sh) => { try { const s = pick(c, JSON.parse(localStorage.getItem(k) || '{}'), sh); for (const x in s) C[c][x] = un(s[x]); } catch {} };
    for (const c in C) { local(key(c), c, false); if (c === 'settings') local(key(c, 'company'), c, true); }
    let u = db; if (!u) { try { u = window.claude?.use ? await Promise.race([window.claude.use('db'), new Promise(r => setTimeout(() => r(null), 8000))]) : null; } catch {}
      if (!u) { try { if (await SP.init()) u = await SP.db(); if (SP.on && !u) SP.note('Signed in. Create the ERP_Records list under Integration to share records.'); } catch (e) { SP.note('SharePoint: ' + e.message); } } }
    if (me !== epoch) return; if (!u) { mode = 'local'; cb(); return; }
    db = u; for (const c in C) C[c] = {};
    const watch = (c, name, shared) => new Promise(res => { const t = setTimeout(res, 10000);
      subs.push(db.collection(name).onSnapshot(s => { if (me !== epoch) return; const n = {}; s.docs.forEach(d => n[d.id] = un(d.data())); C[c] = c === 'settings' ? { ...pick(c, C[c], !shared), ...pick(c, n, shared) } : n; clearTimeout(t); res(); if (mode === 'live') cb(c); }, () => { clearTimeout(t); res(); })); });
    await Promise.all(Object.keys(C).filter(c => c !== 'dataset').flatMap(c => c === 'settings' ? [watch(c, ph(c), false), watch(c, ph(c, 'company'), true)] : [watch(c, ph(c), false)]));
    if (me !== epoch) return; mode = 'live'; cb();
  }
  const raw = o => { const { v, ...r } = o; if (v !== undefined) r.j = JSON.stringify(v); return r; };
  const q = {};
  const keepLocal = (c, id) => { const s = {}, sh = c === 'settings' && SHARED.includes(id), a = c === 'settings' ? pick(c, C[c], sh) : C[c]; let old = {}; if (c === 'settings') try { old = pick(c, JSON.parse(localStorage.getItem(key(c, id)) || '{}'), !sh); } catch {} for (const k in a) s[k] = raw(a[k]); localStorage.setItem(key(c, id), JSON.stringify({ ...old, ...s })); };
  async function set(c, id, o) {
    if (!Cfg.guard(c)) throw Error('View only');
    const r = raw(o); C[c][id] = un(r);
    if (!db) { try { keepLocal(c, id); } catch { throw Error('This browser could not save'); } return; }
    const k = ph(c, id) + '/' + id; const p = (q[k] || Promise.resolve()).catch(() => {}).then(() => db.doc(k).set(r)); q[k] = p; await p;
  }
  async function del(c, id) { if (!Cfg.guard(c)) throw Error('View only'); delete C[c][id]; if (db) await db.doc(ph(c, id) + '/' + id).delete(); else keepLocal(c, id); }
  async function log(m) { const t = new Date().toISOString(); try { await set('log', t.replace(/\D/g, '') + Math.floor(Math.random() * 900 + 100), { t, m, u: Cfg.id() }); } catch {} }
  async function saveData(D) { // imported dataset, in pieces small enough for one record
    if (!Cfg.guard('dataset')) throw Error('view-only access'); if (!db) return false; if (SP.on) return SP.putData(D); const s = JSON.stringify(D), N = 60000, n = Math.ceil(s.length / N), v = Date.now().toString(36);
    for (let i = 0; i < n; i++) await db.doc(ph('dataset') + '/' + v + '_' + i).set({ s: s.slice(i * N, i * N + N) });
    const old = (await db.doc(ph('dataset') + '/meta').get()); await db.doc(ph('dataset') + '/meta').set({ v, n, at: D.at });
    if (old.exists) { const o = old.data(); for (let i = 0; i < o.n; i++) await db.doc(ph('dataset') + '/' + o.v + '_' + i).delete().catch(() => {}); } return true;
  }
  async function loadData() { if (!db) return null; if (SP.on) return SP.getData().catch(() => null); try { const m = await db.doc(ph('dataset') + '/meta').get(); if (!m.exists) return null; const o = m.data(); const a = await Promise.all([...Array(o.n).keys()].map(i => db.doc(ph('dataset') + '/' + o.v + '_' + i).get())); return JSON.parse(a.map(x => x.data().s).join('')); } catch { return null; } }
  return { C, all: c => C[c], init, set, del, log, saveData, loadData, get mode() { return mode; } };
})();
