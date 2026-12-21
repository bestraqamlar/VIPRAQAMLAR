/* ==================================================================
   V403 — Telegram ilova (/mini) — BIRINCHI OCHILISHNI TEZLASHTIRISH
   ------------------------------------------------------------------
   Oddiy holatda telefon avval sahifani (HTML) oladi, keyin ALOHIDA
   so'rov bilan raqamlarni so'raydi — ikki marta borib-kelish. Sekin
   internetda har biri qimmat.
   Bu edge funksiya (mijozga eng yaqin serverda ishlaydi) sahifani
   berishdan oldin narxlar va birinchi ekran raqamlarini (CDN keshidan,
   bir zumda) olib, sahifaning ICHIGA joylab yuboradi. Natijada telefon
   BITTA javob oladi va raqamlarni darhol chizadi.
   XAVFSIZ: 700 ms ichida ma'lumot kelmasa yoki biror xato bo'lsa —
   sahifa oddiy holicha beriladi (ilova o'zi so'rab oladi, avvalgidek).
   ================================================================== */
export default async (request, context) => {
  const res = await context.next();
  try {
    if (request.method !== 'GET' || !res.ok || !String(res.headers.get('content-type') || '').includes('text/html')) return res;
    const url = new URL(request.url);
    const seed = Math.floor(Math.random() * 8);
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), 700);
    let data = null;
    try {
      const r = await fetch(url.origin + '/.netlify/functions/api-mini?a=narxlar&ar=' + seed, { signal: ac.signal });
      if (r.ok) { const j = await r.text(); if (/^\{"ok":true/.test(j)) data = j; }
    } catch (e) { /* vaqt tugadi yoki xato — oddiy sahifa */ }
    clearTimeout(t);
    const html = await res.text();
    const qosh = data
      ? '<script>window.__urug=' + seed + ';window.__nxEmb=1;window.__nx=Promise.resolve(' + data.replace(/</g, '\\u003c') + ');</script>'
      : '';
    const h = new Headers(res.headers);
    h.delete('content-length'); h.delete('content-encoding'); h.delete('etag'); h.delete('last-modified');
    h.set('Cache-Control', 'no-cache, must-revalidate');
    return new Response(qosh ? html.replace('<!--NX-->', qosh) : html, { status: res.status, headers: h });
  } catch (e) {
    return res;
  }
};
export const config = { path: ['/mini', '/mini.html'] };
