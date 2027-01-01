// Font and text size of the whole system. Only an administrator can change them, and the choice applies to everyone.
const Fonts = (() => {
  // name: [stylesheet of Google Fonts or '' when the font is on the device, css name]
  const L = { Manrope: [''], Inter: ['Inter:wght@400;500;600;700;800'], Roboto: ['Roboto:wght@400;500;700;900'], 'Open Sans': ['Open+Sans:wght@400;500;600;700;800'], Poppins: ['Poppins:wght@400;500;600;700;800'], 'IBM Plex Sans': ['IBM+Plex+Sans:wght@400;500;600;700'], Cairo: ['Cairo:wght@400;500;600;700;800'], 'Segoe UI': ['', 1], Calibri: ['', 1], Arial: ['', 1], Tahoma: ['', 1] };
  const AR = { 'Noto Sans Arabic': [''], Cairo: L.Cairo, Tajawal: ['Tajawal:wght@400;500;700;800'], Almarai: ['Almarai:wght@400;700;800'], 'IBM Plex Sans Arabic': ['IBM+Plex+Sans+Arabic:wght@400;500;600;700'], 'Noto Kufi Arabic': ['Noto+Kufi+Arabic:wght@400;500;600;700;800'], Tahoma: L.Tahoma };
  const DEF = { f: 'Manrope', a: 'Noto Sans Arabic', s: 100 }, MIN = 85, MAX = 130, root = document.documentElement, got = new Set();
  const clean = o => ({ f: L[o?.f] ? o.f : DEF.f, a: AR[o?.a] ? o.a : DEF.a, s: Math.min(MAX, Math.max(MIN, Math.round(+o?.s) || 100)) });
  const load = x => { const u = x?.[0]; if (!u || got.has(u)) return; got.add(u); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `https://fonts.googleapis.com/css2?family=${u}&display=swap`; document.head.append(l); };
  // A letter that the first font does not hold, such as an Arabic one, is taken from the second
  const fam = o => `"${o.f}","${o.a}",system-ui,sans-serif`;
  function set(o, el = root) { o = clean(o); load(L[o.f]); load(AR[o.a]); el.style.setProperty('--ff', fam(o)); el.style.setProperty('--fs', o.s / 100); return o; }
  const saved = () => clean(Store.all('settings').company?.v?.font);
  // Before the shared records arrive, the last choice seen on this device is used, so the text does not jump
  function apply() { let o; if (Store.mode === 'starting') { try { o = JSON.parse(localStorage.getItem('vend.font') || 'null'); } catch {} } else { o = saved(); try { localStorage.setItem('vend.font', JSON.stringify(o)); } catch {} } set(o || DEF); }
  let W = null, X = null; const admin = () => Cfg.role() === 'Admin';
  function open() { if (!admin()) return toast('Only an administrator can change the font.'); X = saved(); W ||= document.body.appendChild(Object.assign(document.createElement('dialog'), { className: 'mlc fnw' })); paint(); if (!W.open) W.showModal(); }
  const opt = (O, c) => Object.keys(O).map(k => `<option${k === c ? ' selected' : ''}>${k}</option>`).join('');
  function paint() { W.innerHTML = `<form data-nf><div class="row" style="justify-content:space-between"><h2>Font and text size</h2><button type="button" data-fn="x">Close</button></div><p class="mut">This applies to everyone, in the office and on the drivers' phones.</p>
      <div class="row"><label>Font<select id="fn-f">${opt(L, X.f)}</select></label><label>Font for Arabic<select id="fn-a">${opt(AR, X.a)}</select></label></div>
      <label><span>Text size</span>: <b id="fn-v">${X.s}%</b><input type="range" id="fn-s" min="${MIN}" max="${MAX}" step="5" value="${X.s}"></label>
      <div class="row">${[[90, 'Small'], [100, 'Normal'], [110, 'Large'], [120, 'Very large']].map(([v, n]) => `<button type="button" data-fn="${v}" aria-pressed="${X.s === v}">${n}</button>`).join('')}</div>
      <div class="fnp" id="fn-p"><b>Orbit Smart VMs 1,234</b><span translate="no">Refill 24 machines today, SAR 5,118</span><br><span dir="rtl" lang="ar" translate="no">تعبئة 24 جهازاً اليوم، الهامش 5,118 ريال</span></div>
      <p class="sm mut">Segoe UI, Calibri, Arial and Tahoma show only on devices that have them. Other devices show a similar font.</p>
      <div class="row"><button type="button" class="pri" data-fn="ok">Save for everyone</button><button type="button" data-fn="def">Back to the original</button></div></form>`; show(); }
  const show = () => { const p = W.querySelector('#fn-p'); X = set(X, p); p.style.fontFamily = 'var(--ff)'; p.style.fontSize = 'calc(15px*var(--fs))'; W.querySelector('#fn-v').textContent = X.s + '%'; W.querySelectorAll('[data-fn]').forEach(b => { if (+b.dataset.fn) b.setAttribute('aria-pressed', +b.dataset.fn === X.s); }); };
  async function save(o) { if (!admin()) return toast('Only an administrator can change the font.'); try { const v = { ...(Store.all('settings').company?.v || {}) }; if (o) v.font = o; else delete v.font; await Store.set('settings', 'company', { at: new Date().toISOString(), v }); Store.log(o ? `Font changed: ${o.f}, ${o.s}%` : 'Font back to the original'); apply(); W.close(); render(); toast('Saved for everyone.'); } catch (e) { toast(e.message === 'View only' ? 'Not saved. You have view-only access here. Ask an administrator.' : `Not saved. ${e.message}`); } }
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-fn]'); if (!b) return; const k = b.dataset.fn; if (k === 'x') W.close(); else if (k === 'ok') save(X); else if (k === 'def') save(null); else { X.s = +k; W.querySelector('#fn-s').value = k; show(); } });
  for (const ev of ['input', 'change']) document.addEventListener(ev, e => { const i = e.target.id; if (i === 'fn-f') X.f = e.target.value; else if (i === 'fn-a') X.a = e.target.value; else if (i === 'fn-s') X.s = +e.target.value; else return; show(); });
  try { set(JSON.parse(localStorage.getItem('vend.font') || 'null') || DEF); } catch {}
  return { open, apply, admin, saved };
})();
