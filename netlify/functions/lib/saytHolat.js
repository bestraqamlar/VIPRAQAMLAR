/* ==================================================================
   V261 — SOTILGAN / O'CHIRILGAN RAQAMNI SAYTDAN DARHOL OLIB TASHLASH
   ------------------------------------------------------------------
   MUAMMO: raqam sotildi (yoki admin o'chirdi), lekin mijoz saytida
   uzoq turib qolardi — katalog indeksi keshlanadi (CDN, telefon
   keshi). Boshqa mijozlar o'sha raqamni ko'rib qo'ng'iroq qilardi.

   YECHIM: `sayt_holat/ochirilgan` — bitta kichik ochiq hujjat:
       m.<raqamId> = { t:'o' (o'chirildi/sotildi/yashirildi) | 'b' (band), at }
   Sayt bu hujjatni JONLI kuzatadi (onSnapshot) va raqamni SAHIFA
   YANGILANMASA HAM darhol olib tashlaydi. Indeks keyin o'zi yangilanadi.
   3 kundan eski yozuvlar vaqti-vaqti bilan tozalanadi.
   Hech qachon xato tashlamaydi — asosiy amal buzilmasin.
   ================================================================== */
const KOL = 'sayt_holat', DOC = 'ochirilgan', UMR = 3 * 86400000;

/* yozuv: { [id]: 'o' | 'b' | null }   (null — ro'yxatdan olib tashlash) */
async function belgila(db, admin, yozuv) {
  try {
    const FV = admin.firestore.FieldValue;
    const now = Date.now(), m = {};
    let bor = false;
    Object.keys(yozuv || {}).forEach(id => {
      id = String(id || '');
      if (!id || id.length > 120 || id.includes('/')) return;
      const t = yozuv[id];
      m[id] = (t === 'o' || t === 'b') ? { t, at: now } : FV.delete();
      bor = true;
    });
    if (!bor) return;
    const ref = db.collection(KOL).doc(DOC);
    await ref.set({ m, at: now }, { merge: true });
    if (Math.random() < 0.05) await tozala(ref, FV);
  } catch (e) { console.error('SAYT-HOLAT:', e && e.message); }
}
async function tozala(ref, FV) {
  const s = await ref.get(); if (!s.exists) return;
  const m = (s.data() || {}).m || {}, chegara = Date.now() - UMR, ol = {};
  Object.keys(m).forEach(id => { if (!m[id] || Number(m[id].at) < chegara) ol[id] = FV.delete(); });
  if (Object.keys(ol).length) await ref.set({ m: ol }, { merge: true });
}
module.exports = { belgila, KOL, DOC };
