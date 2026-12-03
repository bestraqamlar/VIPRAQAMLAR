/* ==================================================================
   V252 — BUYURTMANI TEKSHIRISH: TELEFON + RAQAMNING OXIRGI 4 TASI
   ------------------------------------------------------------------
   MIJOZ: "buyurtmani tekshirish uchun Telegram'ga kirish shart emas —
   telefon raqami va buyurtma qilgan raqamning oxirgi 4 ta raqamini
   yozsa bo'ldi."

   XAVFSIZLIK (V131 da bu yo'l shu sababli olib tashlangan edi):
     * Bu yo'l bilan FAQAT BUYURTMALAR ko'rinadi. Shartnoma, to'lov
       jadvali, kredit reytingi — faqat Telegram kodi bilan (to'liq
       token). Beriladigan token "B..." — cheklangan, 30 kunlik
       (lib/kabinetToken.js → yaratB / ochibHar).
     * Telefon bo'yicha: soatiga 5 ta noto'g'ri urinish, keyin 1 soat
       kutish (IP almashtirib aylanib o'tib bo'lmaydi).
     * IP bo'yicha: soatiga 30 ta so'rov.
     * Javob "topildi / topilmadi" dan boshqa hech narsa aytmaydi
       (telefon bazada bormi-yo'qmi — bilinmaydi).
   ================================================================== */
const admin = require('firebase-admin');
const { kabinetToken } = require('./lib/kabinetToken');
const { tezlikOk } = require('./lib/tezlik');

let ULANISH_XATOSI = null;
if (!admin.apps.length) {
  try {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n')
      })
    });
  } catch (e) { ULANISH_XATOSI = (e && e.message) || "sabab noma'lum"; }
}
let db = null;
if (!ULANISH_XATOSI && admin.apps.length) {
  db = admin.firestore();
  try { db.settings({ preferRest: true }); } catch (e) {}
}

const H = {
  'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store',
  'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, x-firebase-appcheck',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const javob = (kod, o) => ({ statusCode: kod, headers: H, body: JSON.stringify(o) });

const XATO_MAX = 5;                 /* telefon bo'yicha soatiga noto'g'ri urinish */
const TOPILMADI = "Bunday buyurtma topilmadi. Telefon raqamingizni va buyurtma qilgan raqamingizning oxirgi 4 ta raqamini tekshiring.";

async function appCheckOk(event) {
  const token = (event.headers && (event.headers['x-firebase-appcheck'] || event.headers['X-Firebase-AppCheck'])) || '';
  if (!token) return true;
  try { await admin.appCheck().verifyToken(token); return true; } catch (e) { return false; }
}

exports.handler = async function (event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: H, body: '' };
  if (event.httpMethod !== 'POST') return javob(405, { ok: false, error: 'Faqat POST' });
  if (!db) return javob(503, { ok: false, error: "Hozir tekshirib bo'lmadi. Birozdan keyin qayta urining." });
  if (!(await appCheckOk(event))) return javob(401, { ok: false, error: "Ruxsat yo'q" });
  if (!(await tezlikOk(db, event, 'kabinet_raqam_ip', 30))) {
    return javob(429, { ok: false, error: "Juda ko'p urinish. Birozdan so'ng qayta urinib ko'ring." });
  }

  let b = {};
  try { b = JSON.parse(event.body || '{}'); } catch (e) {}
  const tel9 = String(b.phone || '').replace(/\D/g, '').slice(-9);
  const oxirgi4 = String(b.oxirgi4 || '').replace(/\D/g, '');
  if (!/^\d{9}$/.test(tel9)) return javob(400, { ok: false, error: 'Telefon raqamini to‘liq yozing (9 ta raqam).' });
  if (!/^\d{4}$/.test(oxirgi4)) return javob(400, { ok: false, error: 'Buyurtma qilgan raqamingizning oxirgi 4 ta raqamini yozing.' });

  /* telefon bo'yicha noto'g'ri urinishlar */
  const soat = new Date().toISOString().slice(0, 13);
  const xRef = db.collection('kabinet_raqam_xato').doc(tel9);
  let xSoni = 0;
  try {
    const xs = await xRef.get();
    if (xs.exists && (xs.data() || {}).hourKey === soat) xSoni = Number(xs.data().count) || 0;
  } catch (e) {}
  if (xSoni >= XATO_MAX) {
    return javob(429, { ok: false, error: "Ko'p marta noto'g'ri kiritildi. 1 soatdan keyin qayta urinib ko'ring yoki Telegram orqali kiring." });
  }

  try {
    const snap = await db.collection('orders').where('phoneNormalized', '==', tel9).limit(50).get();
    const mos = snap.docs.some(d => String((d.data() || {}).number || '').replace(/\D/g, '').slice(-4) === oxirgi4);
    if (!mos) {
      try { await xRef.set({ hourKey: soat, count: xSoni + 1, at: Date.now() }, { merge: true }); } catch (e) {}
      return javob(200, { ok: false, error: TOPILMADI, qoldi: Math.max(0, XATO_MAX - xSoni - 1) });
    }
    return javob(200, { ok: true, token: kabinetToken.yaratB(tel9), phone: tel9, cheklangan: true });
  } catch (err) {
    console.error('API-KABINET-RAQAM XATOSI:', err && err.message);
    return javob(500, { ok: false, error: "Hozir tekshirib bo'lmadi. Birozdan keyin qayta urining." });
  }
};
