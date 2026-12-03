/* ==================================================================
   V241 — ADMIN JURNALI (kim, qachon, nima qildi)
   ------------------------------------------------------------------
   MIJOZ: "admin jurnali: kim qaysi to'lovni belgiladi, kim nimani
   o'chirdi".

   Har bir yozuv `admin_jurnal` kolleksiyasiga tushadi:
     at       — vaqt (server vaqti)
     uid,email— KIM (har doim TEKSHIRILGAN tokendan, so'rovdan emas)
     bolim    — credit | numbers | orders | admins | settings | ...
     amal     — tolandi | tolov_qaytarildi | qoshildi | tahrirlandi |
                ochirildi | holat | izoh | ...
     obyekt   — nima ustida (masalan "VIP-0012 · ALIYEV VALI")
     matn     — odam o'qiydigan bir qator
     ozgarish — [{m:maydon, e:eski, y:yangi}] (bo'lsa)
     manba    — 'server' (kredit, adminlar — chetlab o'tib bo'lmaydi)
                yoki 'panel' (brauzerdagi to'g'ridan-to'g'ri o'zgarishlar)

   Kolleksiya firestore.rules'da YO'Q — brauzerdan hech kim o'qiy ham,
   o'zgartira ham, O'CHIRA HAM olmaydi. Faqat shu server kodi yozadi va
   faqat bosh admin admin-jurnal funksiyasi orqali o'qiydi.

   Jurnalga yozib bo'lmasa ham asosiy amal BUZILMAYDI (xato yutiladi).
   ================================================================== */
const admin = require('firebase-admin');

const KOL = 'admin_jurnal';
const BOLIMLAR = ['credit', 'numbers', 'orders', 'zakaz', 'admins', 'settings', 'personalbase', 'tolov',
  'promo', 'stories', 'videos', 'vakansiya', 'vazifalar', 'sellers', 'mijozlar', 'boshqa'];
const AMALLAR = ['tolandi', 'tolov_qaytarildi', 'qoshildi', 'tahrirlandi', 'ochirildi', 'holat', 'izoh',
  'izoh_ochirildi', 'ichki', 'telegram', 'eslatma', 'parol', 'ruxsat', 'boshqa'];

function qisqa(v, n) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') { try { v = JSON.stringify(v); } catch (e) { v = '{…}'; } }
  v = String(v).replace(/[\u0000-\u001f]/g, ' ').trim();
  n = n || 120;
  return v.length > n ? v.slice(0, n - 1) + '…' : v;
}

function tozalash(y) {
  const ozg = Array.isArray(y.ozgarish) ? y.ozgarish.slice(0, 40).map(o => ({
    m: qisqa(o && o.m, 40), e: qisqa(o && o.e, 120), y: qisqa(o && o.y, 120)
  })) : [];
  const royxat = Array.isArray(y.royxat) ? y.royxat.slice(0, 500).map(x => qisqa(x, 80)) : [];
  const t = {
    bolim: BOLIMLAR.includes(y.bolim) ? y.bolim : 'boshqa',
    amal: AMALLAR.includes(y.amal) ? y.amal : 'boshqa',
    obyekt: qisqa(y.obyekt, 140),
    obyektId: qisqa(y.obyektId, 80),
    matn: qisqa(y.matn, 400)
  };
  if (ozg.length) t.ozgarish = ozg;
  if (royxat.length) t.royxat = royxat;
  if (Number(y.soni) > 1) t.soni = Math.min(100000, Math.round(Number(y.soni)));
  return t;
}

/* decoded — requireAdmin() qaytargan token. Hech qachon xato tashlamaydi. */
async function yoz(decoded, y, manba) {
  try {
    const t = tozalash(y || {});
    t.at = Date.now();
    t.uid = (decoded && decoded.uid) || '';
    t.email = (decoded && decoded.email) || '';
    t.manba = manba === 'panel' ? 'panel' : 'server';
    await admin.firestore().collection(KOL).add(t);
  } catch (e) {
    console.error('JURNAL YOZILMADI:', e && e.message);
  }
}

module.exports = { KOL, BOLIMLAR, AMALLAR, yoz, tozalash, qisqa };
