// Language switch for the office pages. Translates finished screens, so page code stays in English.
const I18 = (() => {
  const LANGS = [['en', 'English'], ['ar', 'العربية'], ['ur', 'اردو'], ['hi', 'हिन्दी'], ['tl', 'Filipino'], ['ml', 'മലയാളം'], ['ta', 'தமிழ்']];
  const RTL = ['ar', 'ur'], LOC = { en: 'en-GB', ar: 'ar-u-nu-latn-ca-gregory', ur: 'ur-u-nu-latn', hi: 'hi-u-nu-latn', tl: 'fil', ml: 'ml-u-nu-latn', ta: 'ta-u-nu-latn' };
  let lang = 'en'; try { lang = localStorage.getItem('vend.lang') || 'en'; } catch {} if (!LANGS.some(l => l[0] === lang)) lang = 'en';
  const NUM = /\d[\d,.]*/g, wild = {};
  const wc = () => wild[lang] ||= Object.entries(I18N[lang] || {}).filter(([k]) => k.includes('{x}')).map(([k, v]) => [new RegExp('^' + k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{[xy]\}/g, '(.+?)').replace(/#/g, '(\\d[\\d,.]*)') + '$'), v, k]);
  const t = s => typeof s === 'string' && !Ctry.sa ? Ctry.cur(t0(s)) : t0(s);
  function t0(s) { const T = I18N[lang]; if (!T || !s) return s; const raw = s.replace(/\s+/g, ' ').trim(); if (!raw) return s; const pre = s.match(/^\s*/)[0] && ' ', post = s.match(/\s*$/)[0] && ' ', out = x => (pre || '') + x + (post || '');
    if (T[raw]) return out(T[raw]);
    const m = raw.match(/^(.*?)( [↓↑]| \(\d+\))$/); if (m) { const a = t(m[1]); if (a !== m[1]) return out(a + m[2]); }
    const nums = raw.match(NUM) || [], k = raw.replace(NUM, '#'); if (nums.length && T[k]) { let i = 0; return out(T[k].replace(/#/g, () => nums[i++] ?? '')); }
    const neg = raw.match(/(?<![\w-])-?\d[\d,.]*/g) || [], kn = raw.replace(/(?<![\w-])-?\d[\d,.]*/g, '#'); if (kn !== k && T[kn]) { let i = 0; return out(T[kn].replace(/#/g, () => { const x = neg[i++] ?? ''; return x[0] === '-' ? '\u200e' + x : x; })); }
    for (const [re, v, key] of wc()) { const g = raw.match(re); if (g) { const a = [], w = {}; (key.match(/#|\{[xy]\}/g) || []).forEach((k, j) => { if (k === '#') a.push(g[j + 1]); else w[k] = g[j + 1]; }); let i = 0; return out(v.replace(/#/g, () => a[i++] ?? '').replace(/\{[xy]\}/g, k => t(w[k] ?? ''))); } }
    const ci = raw.indexOf(': '); const hd = ci > 0 && ci < 40 ? raw.slice(0, ci) : '', ht = hd && (T[hd] || t(hd)); if (ht && ht !== hd) { const tail = raw.slice(ci + 2); return out(ht + ': ' + (T[tail] || (tail.length < 60 ? t(tail) : tail))); }
    if (raw.includes(', ')) { const p = raw.split(', '); if (p.length < 5 && p.every(x => T[x])) return out(p.map(x => T[x]).join(lang === 'ar' || lang === 'ur' ? '، ' : ', ')); }
    return s; }
  function apply(el) { if ((lang === 'en' || !I18N[lang]) && Ctry.sa) return; const t = (s, e) => e?.closest?.('.cur0') ? t0(s) : I18.t(s); if (el.nodeType === 3) { const v = t(el.data, el.parentElement); if (v !== el.data) el.data = v; return; } if (el.nodeType !== 1 || el.closest('.drv,bdi,textarea,script')) return;
    const w = document.createTreeWalker(el, 4); let n; while (n = w.nextNode()) { const v = t(n.data, n.parentElement); if (v !== n.data) n.data = v; }
    for (const e of [el, ...el.querySelectorAll('[placeholder],[aria-label],[data-tip]')]) for (const a of ['placeholder', 'aria-label', 'data-tip']) if (e.hasAttribute?.(a)) e.setAttribute(a, t(e.getAttribute(a))); }
  new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.isConnected) apply(n); }).observe(document.body, { childList: true, subtree: true });
  const dir = () => { document.documentElement.lang = lang === 'tl' ? 'fil' : lang; document.documentElement.dir = RTL.includes(lang) ? 'rtl' : 'ltr'; }; dir();
  return { LANGS, RTL, t, get lang() { return lang; }, get loc() { return LOC[lang]; }, set(l) { lang = l; try { localStorage.setItem('vend.lang', l); } catch {} dir(); }, select: (id, x = '') => `<select id="${id}" aria-label="Language" ${x}>${LANGS.map(([k, n]) => `<option value="${k}" lang="${k}"${k === lang ? ' selected' : ''}>${n}</option>`).join('')}</select>` };
})();
