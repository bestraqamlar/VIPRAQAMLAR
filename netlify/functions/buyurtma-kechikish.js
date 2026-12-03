/* ==================================================================
   V260 — "BAJARILMAGAN BUYURTMA" NAZORATI (5 daqiqa qoidasi)
   ------------------------------------------------------------------
   Har 2 daqiqada ishlaydi (netlify.toml). Saytdan/botdan kelgan
   buyurtma (orders) yoki zakaz (custom_orders) 5 daqiqa ichida
   "Yangi" holatidan chiqmagan bo'lsa (ya'ni hech kim qo'ng'iroq
   qilmagan) — BOSH ADMINGA Telegram xabari BIR MARTA ketadi.

   Arzon: faqat oxirgi 3 soatda tushgan buyurtmalar o'qiladi (bitta
   maydon bo'yicha so'rov — qo'shimcha indeks kerak emas). Xabar
   yuborilgani hujjatga yoziladi (`kechXabar`), takror ketmaydi.

   Qabul qiluvchi: KECHIKISH_CHAT_ID (bo'lsa) → bosh adminning shaxsiy
   boti (PERSONAL_BOT_*) → umumiy admin chati (TELEGRAM_*).
   ================================================================== */
const admin = require('firebase-admin');
const { jadvalOk } = require('./lib/jadvalQalqon');

if (!admin.apps.length) {
  try {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n')
      })
    });
  } catch (e) {}
}

const CHEGARA_MS = 5 * 60000;
const OYNA_MS = 3 * 3600000;
const esc = (s) => String(s == null ? '' : s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

function qabulQiluvchi() {
  if (process.env.KECHIKISH_CHAT_ID && process.env.TELEGRAM_BOT_TOKEN)
    return { token: process.env.TELEGRAM_BOT_TOKEN, chat: process.env.KECHIKISH_CHAT_ID };
  if (process.env.PERSONAL_BOT_TOKEN && process.env.PERSONAL_BOT_CHAT_ID)
    return { token: process.env.PERSONAL_BOT_TOKEN, chat: process.env.PERSONAL_BOT_CHAT_ID };
  if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID)
    return { token: process.env.TELEGRAM_BOT_TOKEN, chat: process.env.TELEGRAM_CHAT_ID };
  return null;
}
async function yubor(q, matn) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 6000);
  try {
    const r = await fetch('https://api.telegram.org/bot' + q.token + '/sendMessage', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ac.signal,
      body: JSON.stringify({ chat_id: q.chat, text: matn, parse_mode: 'HTML', disable_web_page_preview: true })
    });
    return r.ok;
  } catch (e) { return false; } finally { clearTimeout(t); }
}

/* Sof mantiq — test qilish oson bo'lsin deb alohida */
function kechikkanlar(docs, hozir) {
  return docs.filter(x => {
    const d = x.d;
    const holat = d.status || 'Yangi';
    const t = Number(d.createdAtSort) || 0;
    return holat === 'Yangi' && !d.firstContactAt && !d.kechXabar && t && hozir - t >= CHEGARA_MS && hozir - t <= OYNA_MS;
  });
}

async function tekshir(db, hozir) {
  const q = qabulQiluvchi();
  const natija = { orders: 0, zakaz: 0, yuborildi: 0 };
  for (const [kol, tur] of [['orders', 'Buyurtma'], ['custom_orders', 'Zakaz']]) {
    let snap;
    try { snap = await db.collection(kol).where('createdAtSort', '>=', hozir - OYNA_MS).get(); }
    catch (e) { console.error('KECHIKISH: o‘qilmadi', kol, e && e.message); continue; }
    const kech = kechikkanlar(snap.docs.map(s => ({ ref: s.ref, id: s.id, d: s.data() || {} })), hozir);
    natija[kol === 'orders' ? 'orders' : 'zakaz'] = kech.length;
    for (const x of kech) {
      const d = x.d, daq = Math.floor((hozir - Number(d.createdAtSort)) / 60000);
      const nima = kol === 'orders'
        ? (d.number ? '📱 ' + esc(d.number) : '')
        : (d.avto ? '🚗 +998 •• ' + esc(d.pattern) + ' •• ••' : '📱 ••••' + esc(d.pattern || ''));
      const matn = '⏰ <b>' + daq + ' daqiqadan beri qo‘ng‘iroq qilinmadi!</b>\n\n' +
        tur + (d.source ? ' (' + esc(d.source) + ')' : '') + '\n' + nima + '\n👤 ' + esc(d.name) + '\n☎️ ' + esc(d.phone) +
        (d.region ? '\n📍 ' + esc(d.region) : '') + '\n\nAdmin panel → ' + (kol === 'orders' ? 'Buyurtmalar' : 'Zakaz');
      const ok = q ? await yubor(q, matn) : false;
      /* yuborilmasa ham belgilaymiz — aks holda har 2 daqiqada urinib, tokenni spam qiladi */
      try { await x.ref.update({ kechXabar: hozir, kechXabarOk: ok }); } catch (e) {}
      if (ok) natija.yuborildi++;
    }
  }
  return natija;
}

exports.handler = async function (event) {
  if (!(await jadvalOk(event, 'buyurtma-kechikish', 90))) return { statusCode: 403, body: 'forbidden' };
  if (!admin.apps.length) return { statusCode: 500, body: 'Firebase ulanmagan' };
  const db = admin.firestore();
  try { db.settings({ preferRest: true }); } catch (e) {}
  const n = await tekshir(db, Date.now());
  return { statusCode: 200, body: JSON.stringify(n) };
};
exports._test = { kechikkanlar, tekshir, CHEGARA_MS };
