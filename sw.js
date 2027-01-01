// Keeps the app's own files so the phone opens it on a weak signal. Business data is never stored here.
const V = 'bb-1', F = ['./', 'index.html', 'parse.js', 'engine.js', 'i18n-data.js', 'i18n.js', 'sp.js', 'store.js', 'driver.js', 'ops.js', 'app.js', 'msal-browser.min.js', 'logo-bluebox.png', 'logo-flame.png', 'icon-192.png'];
addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(F)).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => clients.claim())));
addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.search || !F.some(f => u.pathname.endsWith(f.replace('./', '/')))) return; e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request))); });
