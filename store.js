// Shared records. Uses the artifact database when there is one, otherwise this browser's storage.
const Store = (() => {
  const C = { settings: {}, stock: {}, costs: {}, plans: {}, routes: {}, visits: {}, pos: {}, log: {}, recs: {}, master: {}, journey: {}, hist: {}, van: {}, check: {}, einv: {}, dataset: {} }; let db = null, cb = () => {}, mode = 'starting';
  const key = c => 'vend.' + c;
  const un = o => { const r = { ...o }; if (typeof r.j === 'string') { try { r.v = JSON.parse(r.j); } catch { r.v = {}; } } return r; };
  async function init(onchange) {
    cb = onchange;
    for (const c in C) { try { const s = JSON.parse(localStorage.getItem(key(c)) || '{}'); for (const k in s) C[c][k] = un(s[k]); } catch {} }
    let u = null; try { u = window.claude?.use ? await Promise.race([window.claude.use('db'), new Promise(r => setTimeout(() => r(null), 8000))]) : null; } catch {}
    if (!u) { try { if (await SP.init()) u = await SP.db(); if (SP.on && !u) SP.note('Signed in. Create the ERP_Records list under Integration to share records.'); } catch (e) { SP.note('SharePoint: ' + e.message); } }
    if (!u) { mode = 'local'; cb(); return; }
    db = u; for (const c in C) C[c] = {};
    await Promise.all(Object.keys(C).filter(c => c !== 'dataset').map(c => new Promise(res => { const t = setTimeout(res, 10000);
      db.collection(c).onSnapshot(s => { const n = {}; s.docs.forEach(d => n[d.id] = un(d.data())); C[c] = n; clearTimeout(t); res(); if (mode === 'live') cb(c); }, () => { clearTimeout(t); res(); }); })));
    mode = 'live'; cb();
  }
  const raw = o => { const { v, ...r } = o; if (v !== undefined) r.j = JSON.stringify(v); return r; };
  const q = {};
  async function set(c, id, o) {
    const r = raw(o); C[c][id] = un(r);
    if (!db) { try { const s = {}; for (const k in C[c]) s[k] = raw(C[c][k]); localStorage.setItem(key(c), JSON.stringify(s)); } catch { throw Error('This browser could not save'); } return; }
    const k = c + '/' + id; const p = (q[k] || Promise.resolve()).catch(() => {}).then(() => db.doc(k).set(r)); q[k] = p; await p;
  }
  async function del(c, id) { delete C[c][id]; if (db) await db.doc(c + '/' + id).delete(); else { const s = {}; for (const k in C[c]) s[k] = raw(C[c][k]); localStorage.setItem(key(c), JSON.stringify(s)); } }
  async function log(m) { const t = new Date().toISOString(); try { await set('log', t.replace(/\D/g, '') + Math.floor(Math.random() * 900 + 100), { t, m }); } catch {} }
  async function saveData(D) { // imported dataset, in pieces small enough for one record
    if (!db) return false; if (SP.on) return SP.putData(D); const s = JSON.stringify(D), N = 60000, n = Math.ceil(s.length / N), v = Date.now().toString(36);
    for (let i = 0; i < n; i++) await db.doc('dataset/' + v + '_' + i).set({ s: s.slice(i * N, i * N + N) });
    const old = (await db.doc('dataset/meta').get()); await db.doc('dataset/meta').set({ v, n, at: D.at });
    if (old.exists) { const o = old.data(); for (let i = 0; i < o.n; i++) await db.doc('dataset/' + o.v + '_' + i).delete().catch(() => {}); } return true;
  }
  async function loadData() { if (!db) return null; if (SP.on) return SP.getData().catch(() => null); try { const m = await db.doc('dataset/meta').get(); if (!m.exists) return null; const o = m.data(); const a = await Promise.all([...Array(o.n).keys()].map(i => db.doc('dataset/' + o.v + '_' + i).get())); return JSON.parse(a.map(x => x.data().s).join('')); } catch { return null; } }
  return { C, all: c => C[c], init, set, del, log, saveData, loadData, get mode() { return mode; } };
})();
