/* ==================================================================
   V387 — Telegram ilova (/mini) uchun tezkor ochilish
   ------------------------------------------------------------------
   Sekin internetda ilova sahifasi (HTML) ham kutib qolmasin:
   avval internetdan olishga urinadi, 1,2 soniyada kelmasa —
   telefonda saqlangan oxirgi nusxani darhol beradi (internet
   umuman yo'q bo'lsa ham ochiladi). Yangi nusxa kelgach jimgina
   saqlanadi — keyingi ochilishda u chiqadi.
   Ma'lumot (funksiyalar, narxlar, buyurtmalar) BU YERDA KESHLANMAYDI.
   Doirasi faqat /mini — asosiy saytning sw.js iga tegmaydi.
   ================================================================== */
const K = 'vip-mini-v3';
const QOBIQ = ['/mini', '/assets/logo-vip.png', '/assets/qor.js?v=397'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(K).then((c) => Promise.all(QOBIQ.map((u) => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.indexOf('vip-mini-') === 0 && k !== K).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url); if (u.origin !== location.origin) return;
  if (r.mode === 'navigate' && (u.pathname === '/mini' || u.pathname === '/mini.html')) {
    const tarmoq = fetch(r).then((j) => { if (j && j.ok) { const n = j.clone(); caches.open(K).then((c) => c.put('/mini', n)); } return j; });
    e.waitUntil(tarmoq.catch(() => {}));
    e.respondWith(new Promise((ok) => {
      let bo = false; const ber = (x) => { if (!bo && x) { bo = true; ok(x); } };
      tarmoq.then(ber, () => caches.match('/mini').then((c) => ber(c || Response.error())));
      setTimeout(() => caches.match('/mini').then((c) => { if (c) ber(c); }), 1200);
    }));
    return;
  }
  if (u.pathname === '/assets/logo-vip.png' || u.pathname === '/assets/qor.js') {
    e.respondWith(caches.match(r).then((c) => c || fetch(r).then((j) => { if (j && j.ok) { const n = j.clone(); caches.open(K).then((cc) => cc.put(r, n)); } return j; })));
  }
});
