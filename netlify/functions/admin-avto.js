// ===========================================================================
// ADMIN: "AVTO RAQAMGA MOS" QIDIRUV STATISTIKASI  (V213)
// ---------------------------------------------------------------------------
// Admin panelidagi "Avto raqam" bo'limi shu funksiyadan o'qiydi:
//   • ko'p qidirilgan sonlar (782 — 14 marta),
//   • TOPILMAGAN qidiruvlar — mijoz yozgan, lekin bazada mos raqam
//     bo'lmagan sonlar. Admin shunday raqamni topib joylashi uchun.
//
// Ma'lumot `stats_avto` to'plamida (api-track.js yozadi). Brauzer uni
// to'g'ridan-to'g'ri o'qimaydi — shu sabab Firestore qoidalarini
// qayta joylash shart emas: o'qish shu funksiya orqali, admin
// tekshiruvidan keyin bo'ladi.
//
// Ruxsat: "Raqamlar" bo'limiga kira oladigan admin.
// ===========================================================================
const admin = require('firebase-admin');
const { requireAdmin } = require('./lib/adminAuth');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n')
    })
  });
}
const db = admin.firestore();
db.settings({ preferRest: true });

const H = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
const vaqt = (v) => (v && typeof v.toMillis === 'function') ? v.toMillis() : (Number(v) || 0);

function qator(d) {
  const x = d.data() || {};
  const hudud = Object.entries(x.hudud || {})
    .map(([r, n]) => ({ r, n: Number(n) || 0 }))
    .sort((a, b) => b.n - a.n).slice(0, 3);
  return {
    q: String(x.q || d.id.replace(/^a/, '')),
    jami: Number(x.jami) || 0,
    topilmadi: Number(x.topilmadi) || 0,
    oxirgi: vaqt(x.lastAt),
    hudud
  };
}

async function handler(event) {
  if (event.httpMethod !== 'GET' && event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: H, body: '{"ok":false}' };
  }
  try {
    await requireAdmin(event, { feature: 'numbers' });
  } catch (err) {
    return { statusCode: err.statusCode || 401, headers: H, body: JSON.stringify({ ok: false, error: err.message }) };
  }
  try {
    const C = db.collection('stats_avto');
    const [kop, yoq] = await Promise.all([
      C.orderBy('jami', 'desc').limit(40).get(),
      C.orderBy('topilmadi', 'desc').limit(60).get()
    ]);
    const top = kop.docs.map(qator);
    /* "topilmadi" maydoni bor, lekin keyin raqam qo'shilib, oxirgi qidiruvda
       topilgan bo'lishi mumkin — shuning uchun faqat noldan kattalari */
    const topilmagan = yoq.docs.map(qator).filter(x => x.topilmadi > 0).slice(0, 40);
    return { statusCode: 200, headers: H, body: JSON.stringify({ ok: true, top, topilmagan }) };
  } catch (err) {
    console.error('ADMIN-AVTO XATOSI:', err);
    return { statusCode: 500, headers: H, body: JSON.stringify({ ok: false, error: err.message }) };
  }
}
module.exports = { handler };
