/* ==================================================================
   V258 — AVTO RAQAMGA MOS ZAKAZ (saytdagi "Avto" bo'limidan)
   ------------------------------------------------------------------
   Mijoz qidirgan son bilan raqam topilmasa — zakaz qoldiradi:
   telefon raqamida qatnashadigan 3 ta son, ixtiyoriy istak, ism,
   telefon, viloyat. Yozuv admin panelning "Zakaz" bo'limiga tushadi
   (custom_orders, source: "Sayt · Avto") va adminga Telegram xabari
   ketadi.

   XAVFSIZLIK:
     * brauzer Firestore'ga YOZMAYDI — faqat shu server (Admin SDK);
     * maydonlar ro'yxati va shakli qat'iy tekshiriladi, HTML belgilar
       rad etiladi, uzunliklar cheklangan;
     * IP bo'yicha soatiga 10 ta, bitta telefondan kuniga 5 ta zakaz;
     * sorovId — tarmoq uzilib brauzer qayta yuborsa ham ikkinchi
       yozuv yaratilmaydi;
     * App Check tokeni bo'lsa tekshiriladi (soxta bo'lsa rad).
   ================================================================== */
const admin = require('firebase-admin');
const { sanaVaqtUz } = require('./lib/sana');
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

const VILOYATLAR = ["Toshkent shahri", "Toshkent viloyati", "Andijon", "Farg'ona", "Namangan", "Samarqand", "Buxoro",
  "Xorazm", "Navoiy", "Qashqadaryo", "Surxondaryo", "Jizzax", "Sirdaryo", "Qoraqalpog'iston"];
const KODLAR = ['20', '33', '50', '55', '70', '77', '78', '80', '87', '88', '90', '91', '92', '93', '94', '95', '97', '98', '99'];
const TEL_KUN_MAX = 5;

function tekshir(b) {
  const son = String(b.son || '');
  if (!/^\d{3}$/.test(son)) return { x: "Telefon raqamida bo'ladigan 3 ta sonni yozing" };
  const ism = String(b.ism || '').replace(/\s+/g, ' ').trim();
  if (ism.length < 2 || ism.length > 60 || !/\p{L}[\s\S]*\p{L}/u.test(ism) || /[<>{}\\]/.test(ism) || /\d{4,}/.test(ism))
    return { x: "Ismingizni to'g'ri yozing" };
  const tel = String(b.tel || '').replace(/\D/g, '').slice(-9);
  if (!/^\d{9}$/.test(tel) || !KODLAR.includes(tel.slice(0, 2))) return { x: "Telefon raqamingizni to'g'ri yozing" };
  const viloyat = String(b.viloyat || '');
  if (!VILOYATLAR.includes(viloyat)) return { x: 'Viloyatni tanlang' };
  const hudud = String(b.hudud || '').replace(/\D/g, '').slice(0, 2);
  let izoh = String(b.izoh || '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (izoh.length > 300) izoh = izoh.slice(0, 300);
  if (/[<>]/.test(izoh)) return { x: "Qo'shimcha istakda < > belgilari bo'lmasin" };
  const sorovId = String(b.sorovId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
  return { son, ism, tel, viloyat, hudud, izoh, sorovId, til: b.til === 'ru' ? 'ru' : 'uz' };
}

const formatTel = (t) => '+998 ' + t.slice(0, 2) + ' ' + t.slice(2, 5) + ' ' + t.slice(5, 7) + ' ' + t.slice(7);

async function appCheckOk(event) {
  const token = (event.headers && (event.headers['x-firebase-appcheck'] || event.headers['X-Firebase-AppCheck'])) || '';
  if (!token) return true;
  try { await admin.appCheck().verifyToken(token); return true; } catch (e) { return false; }
}

async function admingaXabar(d, id) {
  const token = process.env.TELEGRAM_BOT_TOKEN, chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return;
  const matn = '🚗 Yangi AVTO zakaz (sayt)\n\n' +
    '📱 Kerakli raqam: +998 •• ' + d.son + ' •• ••' + (d.hudud ? '  (avto hududi ' + d.hudud + ')' : '') + '\n' +
    '👤 ' + d.ism + '\n☎️ ' + formatTel(d.tel) + '\n📍 ' + d.viloyat +
    (d.izoh ? '\n📝 ' + d.izoh : '') + '\n\nAdmin panel → Zakaz';
  try {
    await fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chat, text: matn, disable_web_page_preview: true })
    });
  } catch (e) { console.error('AVTO-ZAKAZ: Telegram xabari ketmadi', e && e.message); }
}

exports.handler = async function (event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: H, body: '' };
  if (event.httpMethod !== 'POST') return javob(405, { ok: false, error: 'Faqat POST' });
  if (!db) return javob(503, { ok: false, error: "Hozir qabul qilib bo'lmadi. Birozdan keyin qayta urining." });
  if ((event.body || '').length > 4000) return javob(413, { ok: false, error: "Ma'lumot juda katta" });
  if (!(await appCheckOk(event))) return javob(401, { ok: false, error: "Ruxsat yo'q" });
  if (!(await tezlikOk(db, event, 'avto_zakaz_ip', 10))) {
    return javob(429, { ok: false, error: "Juda ko'p urinish. Birozdan so'ng qayta urinib ko'ring." });
  }

  let b = {};
  try { b = JSON.parse(event.body || '{}'); } catch (e) { return javob(400, { ok: false, error: "Noto'g'ri so'rov" }); }
  const d = tekshir(b || {});
  if (d.x) return javob(400, { ok: false, error: d.x });

  try {
    if (d.sorovId) {
      const bor = await db.collection('custom_orders').where('sorovId', '==', d.sorovId).limit(1).get();
      if (!bor.empty) return javob(200, { ok: true, id: bor.docs[0].id, takror: true });
    }
    /* bitta telefondan kuniga ko'pi bilan 5 ta */
    const kun = new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10);
    const tRef = db.collection('avto_zakaz_tel').doc(d.tel);
    const ts = await tRef.get();
    const n = ts.exists && (ts.data() || {}).kun === kun ? Number(ts.data().soni) || 0 : 0;
    if (n >= TEL_KUN_MAX) return javob(429, { ok: false, error: "Bugun bu raqamdan yetarlicha zakaz qabul qilindi. Tezkor aloqa: +998 87 888 01 01" });

    const ref = db.collection('custom_orders').doc();
    const yozuv = {
      pattern: d.son, avto: true, avtoHudud: d.hudud, izoh: d.izoh,
      operator: '', name: d.ism, region: d.viloyat, phone: formatTel(d.tel), phoneNormalized: d.tel,
      status: 'Yangi', source: 'Sayt · Avto', til: d.til,
      createdAt: sanaVaqtUz(new Date()), createdAtSort: Date.now()
    };
    if (d.sorovId) yozuv.sorovId = d.sorovId;
    await ref.set(yozuv);
    try { await tRef.set({ kun, soni: n + 1, at: Date.now() }); } catch (e) {}
    await admingaXabar(d, ref.id);
    return javob(200, { ok: true, id: ref.id });
  } catch (err) {
    console.error('API-AVTO-ZAKAZ XATOSI:', err && err.message);
    return javob(500, { ok: false, error: "Hozir qabul qilib bo'lmadi. Birozdan keyin qayta urining." });
  }
};
