/* ==================================================================
   V357 — «Mening buyurtmalarim»: holat o'zgarsa mijozga bot xabari
   ------------------------------------------------------------------
   Har 2 daqiqada: orders (miniKuzat == true) — yangi Telegram ilovadan
   berilgan buyurtmalar. status ≠ miniHolat bo'lsa, MINI_BOT_TOKEN orqali
   mijozga yoziladi: «Bog'lanildi», «Yo'lda», «Yakunlandi», «Bekor qilindi».
   Yakunlandi / Bekor qilindi — kuzatish tugaydi. Bekor qilinsa raqam
   ilovada yana sotuvga qaytadi (mini_paket) va buyurtma qulfi olinadi.
   ================================================================== */
const admin = require('firebase-admin');
const B = require('./lib/miniBaza');
if (!admin.apps.length) {
  try {
    admin.initializeApp({ credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID, clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n') }) });
  } catch (e) {}
}
const db = admin.apps.length ? admin.firestore() : null;
try { if (db) db.settings({ preferRest: true }); } catch (e) {}

const sayt = () => (process.env.URL || process.env.SITE_URL || 'https://vipraqamlar.uz').replace(/\/+$/, '');
const MATN = {
  "Bog'lanildi": ['📞', 'Menejerimiz siz bilan bog‘landi'],
  "Yo'lda": ['🚚', 'Raqamingiz yo‘lda — tez orada qo‘lingizda bo‘ladi'],
  'Yakunlandi': ['✅', 'Buyurtma yakunlandi. Xaridingiz uchun rahmat!'],
  'Bekor qilindi': ['❌', 'Buyurtma bekor qilindi']
};
const YAKUN = ['Yakunlandi', 'Bekor qilindi'];

async function tg(metod, body) {
  const r = await fetch('https://api.telegram.org/bot' + process.env.MINI_BOT_TOKEN + '/' + metod, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return r.json().catch(() => ({ ok: false }));
}

/* bekor qilingan raqam — ilovada yana sotuvda */
async function qaytar(d9, narx) {
  const k = B.pkey(narx), pr = db.collection(B.PAKET).doc(k), mr = db.collection(B.META).doc('asosiy');
  await db.runTransaction(async (tx) => {
    const [ps, ms] = [await tx.get(pr), await tx.get(mr)];
    if (!ps.exists) return;
    const arr = B.och(ps.data().rows); const x = arr.find((y) => y.d === d9); if (!x || !(x.f & 1)) return;
    x.f &= ~1; const sq = B.sanoq(arr);
    const m = ms.exists ? ms.data() : { ver: 0, narxlar: {} }; m.narxlar = m.narxlar || {};
    m.narxlar[String(narx)] = Object.assign({}, m.narxlar[String(narx)] || {}, sq); m.ver = (+m.ver || 0) + 1; m.updatedAt = Date.now();
    tx.set(pr, Object.assign({ price: narx, rows: B.yop(arr), updatedAt: Date.now() }, sq)); tx.set(mr, m);
  });
  try { await db.collection('live_reservations').doc('998' + d9).delete(); } catch (e) {}
}

exports.handler = async function () {
  if (!db || !process.env.MINI_BOT_TOKEN) return { statusCode: 200, body: 'sozlanmagan' };
  const sn = await db.collection('orders').where('miniKuzat', '==', true).limit(200).get();
  let yuborildi = 0;
  for (const doc of sn.docs) {
    const o = doc.data(), st = o.status || 'Yangi';
    if (st === (o.miniHolat || 'Yangi')) continue;
    const t = MATN[st] || ['🔔', 'Buyurtma holati: ' + st];
    const d9 = o.miniD9 || String(o.number || '').replace(/\D/g, '').slice(-9);
    const r = await tg('sendMessage', {
      chat_id: o.miniTg, parse_mode: 'HTML',
      text: t[0] + ' <b>' + t[1] + '</b>\n\n📱 +998 ' + B.fmt(d9) + '\n💰 ' + (o.miniNarx ? B.narxMatn(+o.miniNarx) : B.son(o.price) + (o.currency === 'USD' ? ' $' : ' so‘m')) + '\n📋 Holati: <b>' + st + '</b>',
      reply_markup: { inline_keyboard: [[{ text: '📋 Buyurtmalarim', web_app: { url: sayt() + '/mini?b=1' } }]] }
    });
    const yangi = { miniHolat: st };
    if (YAKUN.indexOf(st) > -1) yangi.miniKuzat = false;
    try { await doc.ref.update(yangi); } catch (e) {}
    if (st === 'Bekor qilindi' && d9 && (o.miniNarx || o.price)) { try { await qaytar(d9, +(o.miniNarx || o.price)); } catch (e) { console.error('MINI qaytar', e.message); } }
    if (r && r.ok) yuborildi++;
  }
  return { statusCode: 200, body: JSON.stringify({ ok: true, korildi: sn.size, yuborildi }) };
};
