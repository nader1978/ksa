// Shared records. Uses the artifact database when there is one, otherwise this browser's storage.
const Store = (() => {
  const C = { settings: {}, stock: {}, costs: {}, plans: {}, routes: {}, visits: {}, pos: {}, log: {}, recs: {}, master: {}, journey: {}, hist: {}, van: {}, check: {}, einv: {}, people: {}, tasks: {}, emp: {}, ehist: {}, events: {}, gl: {}, vend: {}, vms: {}, ora: {}, dsr: {}, bud: {}, fin: {}, prs: {}, docs: {}, dataset: {} }; let db = null, cb = () => {}, mode = 'starting';
  const SHARED = ['company', 'icon', 'einv', 'cfg'], ph = (c, id) => c === 'einv' || c === 'people' || (c === 'settings' && SHARED.includes(id)) ? c : c + Ctry.suf; let epoch = 0, subs = [];
  const key = (c, id) => 'vend.' + ph(c, id), pick = (c, n, shared) => Object.fromEntries(Object.entries(n).filter(([k]) => c !== 'settings' || SHARED.includes(k) === shared));
  // Changes that SharePoint has not accepted yet. They stay on this device and are sent again.
  let ob = {}, why = '', busyOut = false; try { ob = JSON.parse(localStorage.getItem('vend.outbox') || '{}'); } catch {}
  const keepOb = () => { try { localStorage.setItem('vend.outbox', JSON.stringify(ob)); return true; } catch { return false; } }, fly = new Set(), waits = () => Object.keys(ob).filter(k => !fly.has(k)).length;
  const say = () => mode === 'starting' ? 'Connecting…' : mode !== 'live' ? 'This browser only' : !SP.on ? 'Saved in this page' : waits() ? `${waits()} waiting for SharePoint` : 'Saved in SharePoint';
  const show = () => { const e = document.querySelector('.who small'); if (e) e.textContent = say(); };
  const reason = e => e?.status === 403 ? 'Your account may read this SharePoint site but not change it. The site owner must give you Edit permission.' : e?.status === 401 || /interaction|login|token/i.test(e?.name + e?.message) ? 'Your sign-in has ended. Sign in again.' : e instanceof TypeError ? 'There is no connection to SharePoint.' : e?.message ? e.message.replace(/[.\s]*$/, '.') : 'SharePoint did not answer.';
  const over = (c, n, shared) => { if (SP.on) for (const k in ob) { const i = k.indexOf('/'), id = k.slice(i + 1); if (k.slice(0, i) === ph(c, id) && (c !== 'settings' || SHARED.includes(id) === shared)) n[id] = un(ob[k]); } return n; };
  async function flush(loud) { if (busyOut || !db || !SP.on || !waits()) return; busyOut = true;
    try { for (const k of Object.keys(ob)) { const r = ob[k], s = await db.doc(k).get(); if (!(s.exists && s.data()?.at > r.at)) await db.doc(k).set(r, !loud); if (ob[k] === r) delete ob[k]; keepOb(); } why = ''; if (loud) toast('Everything is saved in SharePoint.'); } catch (e) { why = reason(e); if (loud) toast(why); } busyOut = false; show(); cb('outbox'); }
  setInterval(() => flush(), 30000); addEventListener('online', () => flush());
  // Records made in this browser before it was connected to SharePoint
  function strays() { if (mode !== 'live' || !SP.on) return []; const o = []; for (const c in C) if (!['dataset', 'log', 'people'].includes(c)) for (const sh of c === 'settings' ? [false, true] : [false]) try { const s = pick(c, JSON.parse(localStorage.getItem(key(c, sh ? 'company' : '')) || '{}'), sh); for (const id in s) if (!(C[c][id] && (C[c][id].at || '') >= (s[id].at || ''))) o.push([c, id, un(s[id])]); } catch {} return o; }
  async function adopt() { const a = strays(); for (const [c, id, r] of a) await set(c, id, r); if (!waits()) for (const c in C) if (c !== 'dataset') { localStorage.removeItem(key(c, '')); localStorage.removeItem(key(c, 'company')); } return a.length; }
  const un = o => { const r = { ...o }; if (typeof r.j === 'string') { try { r.v = JSON.parse(r.j); } catch { r.v = {}; } } return r; };
  // A record too large for one document is kept in parts; it counts only when all its parts are there
  const PART = 45000, join = (c, docs) => { const M = {}, n = {}; docs.forEach(d => M[d.id] = d.data()); for (const id in M) { if (/__p\d+$/.test(id)) continue; let o = M[id]; if (o.np) { let j = o.j; for (let i = 1; i < o.np; i++) { const q = M[`${id}__p${i}`]; if (!q || q.at !== o.at) { j = null; break; } j += q.j; } if (j === null) { if (C[c][id]) n[id] = C[c][id]; continue; } o = { ...o, j }; } n[id] = un(o); } return n; };
  async function write(k, r) { if (SP.on || !(r.j?.length > PART)) return db.doc(k).set(r); const np = Math.ceil(r.j.length / PART); for (let i = 1; i < np; i++) await db.doc(`${k}__p${i}`).set({ at: r.at, j: r.j.slice(i * PART, i * PART + PART) }); await db.doc(k).set({ ...r, j: r.j.slice(0, PART), np }); }
  async function init(onchange) {
    cb = onchange; const me = ++epoch; subs.forEach(u => { try { typeof u === 'function' && u(); } catch {} }); subs = []; for (const c in C) C[c] = {}; mode = 'starting';
    const local = (k, c, sh) => { try { const s = pick(c, JSON.parse(localStorage.getItem(k) || '{}'), sh); for (const x in s) C[c][x] = un(s[x]); } catch {} };
    for (const c in C) { local(key(c), c, false); if (c === 'settings') local(key(c, 'company'), c, true); }
    let u = db; if (!u) { try { u = window.claude?.use ? await Promise.race([window.claude.use('db'), new Promise(r => setTimeout(() => r(null), 8000))]) : null; } catch {}
      if (!u) { try { if (await SP.init()) u = await SP.db(); if (SP.on && !u) SP.note('Signed in. Create the ERP_Records list under Integration to share records.'); } catch (e) { SP.note('SharePoint: ' + reason(e)); } } }
    if (me !== epoch) return; if (!u) { mode = 'local'; cb(); return; }
    db = u; for (const c in C) C[c] = {};
    const watch = (c, name, shared) => new Promise(res => { const t = setTimeout(res, 10000);
      subs.push(db.collection(name).onSnapshot(s => { if (me !== epoch) return; const n = join(c, s.docs); C[c] = over(c, c === 'settings' ? { ...pick(c, C[c], !shared), ...pick(c, n, shared) } : n, shared); clearTimeout(t); res(); if (mode === 'live') cb(c); }, () => { clearTimeout(t); res(); })); });
    await Promise.all(Object.keys(C).filter(c => c !== 'dataset').flatMap(c => c === 'settings' ? [watch(c, ph(c), false), watch(c, ph(c, 'company'), true)] : [watch(c, ph(c), false)]));
    if (me !== epoch) return; mode = 'live'; cb(); flush();
  }
  const raw = o => { const { v, ...r } = o; if (v !== undefined) r.j = JSON.stringify(v); return r; };
  const q = {};
  const keepLocal = (c, id) => { const s = {}, sh = c === 'settings' && SHARED.includes(id), a = c === 'settings' ? pick(c, C[c], sh) : C[c]; let old = {}; if (c === 'settings') try { old = pick(c, JSON.parse(localStorage.getItem(key(c, id)) || '{}'), !sh); } catch {} for (const k in a) s[k] = raw(a[k]); localStorage.setItem(key(c, id), JSON.stringify({ ...old, ...s })); };
  async function set(c, id, o) {
    if (!Cfg.guard(c)) throw Error('View only');
    const r = raw(o); C[c][id] = un(r);
    if (!db) { try { keepLocal(c, id); } catch { throw Error('This browser could not save'); } return; }
    const k = ph(c, id) + '/' + id, hold = SP.on && !['log', 'people', 'plans', 'routes', 'einv', 'docs'].includes(c); let safe = false; if (hold) { ob[k] = r; safe = keepOb(); fly.add(k); }
    const p = (q[k] || Promise.resolve()).catch(() => {}).then(() => write(k, r)); q[k] = p;
    try { await p; if (ob[k] === r) fly.delete(k); if (hold) { if (ob[k] === r) delete ob[k]; keepOb(); if (!waits()) why = ''; show(); } } catch (e) { fly.delete(k); if (!hold) throw SP.on ? Error(reason(e)) : e; if (!safe || /too large/.test(e.message)) { delete ob[k]; keepOb(); throw e; } why = reason(e); show(); cb('outbox'); setTimeout(() => toast(`Not in SharePoint yet. ${why} Your change is kept on this device and is sent again.`), 50); }
  }
  async function del(c, id) { if (!Cfg.guard(c)) throw Error('View only'); delete C[c][id]; if (ob[ph(c, id) + '/' + id]) { delete ob[ph(c, id) + '/' + id]; keepOb(); } if (db) await db.doc(ph(c, id) + '/' + id).delete(); else keepLocal(c, id); }
  async function log(m) { const t = new Date().toISOString(); try { await set('log', t.replace(/\D/g, '') + Math.floor(Math.random() * 900 + 100), { t, m, u: Cfg.id() }); } catch {} }
  async function saveData(D) { // imported dataset, in pieces small enough for one record
    if (!Cfg.guard('dataset')) throw Error('view-only access'); if (!db) return false; if (SP.on) return SP.putData(D); const s = JSON.stringify(D), N = 60000, n = Math.ceil(s.length / N), v = Date.now().toString(36);
    for (let i = 0; i < n; i++) await db.doc(ph('dataset') + '/' + v + '_' + i).set({ s: s.slice(i * N, i * N + N) });
    const old = (await db.doc(ph('dataset') + '/meta').get()); await db.doc(ph('dataset') + '/meta').set({ v, n, at: D.at });
    if (old.exists) { const o = old.data(); for (let i = 0; i < o.n; i++) await db.doc(ph('dataset') + '/' + o.v + '_' + i).delete().catch(() => {}); } return true;
  }
  async function loadData() { if (!db) return null; if (SP.on) return SP.getData().catch(() => null); try { const m = await db.doc(ph('dataset') + '/meta').get(); if (!m.exists) return null; const o = m.data(); const a = await Promise.all([...Array(o.n).keys()].map(i => db.doc(ph('dataset') + '/' + o.v + '_' + i).get())); return JSON.parse(a.map(x => x.data().s).join('')); } catch { return null; } }
  // Files inside Claude, in pieces small enough for one record. False or null when there is no shared database.
  const blob = { async put(id, s) { if (!db) return false; if (!Cfg.guard('files')) throw Error('View only'); const N = 60000, n = Math.ceil(s.length / N), k = id.replace(/[^\w-]/g, '_'); for (let i = 0; i < n; i++) await db.doc(`files/${k}_${i}`).set({ s: s.slice(i * N, i * N + N) }); await db.doc('files/' + k).set({ n, at: new Date().toISOString() }); return true; }, async get(id) { if (!db) return null; const k = id.replace(/[^\w-]/g, '_'), m = await db.doc('files/' + k).get(); if (!m.exists) return null; const a = await Promise.all([...Array(m.data().n).keys()].map(i => db.doc(`files/${k}_${i}`).get())); return a.map(x => x.data().s).join(''); } };
  return { blob, say, waits, flush, strays, adopt, get why() { return why; }, C, all: c => C[c], init, set, del, log, saveData, loadData, get mode() { return mode; } };
})();
