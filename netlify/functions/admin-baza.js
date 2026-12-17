/* ==================================================================
   V311 — BIZNING RAQAMLAR BAZASI: har bir raqamning ICHKI tafsiloti
   ------------------------------------------------------------------
   `numbers` kolleksiyasi saytga OCHIQ o'qiladi — shuning uchun raqam
   kimning nomida, qanchaga olingani, krediti kabi ichki ma'lumot u
   yerga YOZILMAYDI. Bular alohida, faqat server o'qiydigan
   `raqam_tafsilot/{numberId}` kolleksiyasida turadi (Firestore
   qoidalarida yo'q = brauzerdan hech kim o'qiy olmaydi).

   Amallar (admin + "numbers" ruxsati):
     royxat                → { tafsilot: { [numberId]: {...} } }
     saqla {numberId, ...} → tafsilotni yozish/yangilash
     ochir {numberId}      → tafsilotni o'chirish
   ================================================================== */
const admin = require('firebase-admin');
const { requireAdmin } = require('./lib/adminAuth');
const J = require('./lib/jurnal');

if (!admin.apps.length) {
  try {
    admin.initializeApp({ credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID, clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n') }) });
  } catch (e) {}
}
const db = admin.apps.length ? admin.firestore() : null;
try { if (db) db.settings({ preferRest: true }); } catch (e) {}

const KOL = 'raqam_tafsilot';
const H = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
const javob = (k, o) => ({ statusCode: k, headers: H, body: JSON.stringify(o) });
const xato = (m, k) => Object.assign(new Error(m), { statusCode: k || 400 });
const str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
const son = (v) => { const n = Math.round(Number(String(v == null ? '' : v).replace(/[^\d.]/g, ''))); return isFinite(n) && n > 0 ? Math.min(n, 1e11) : 0; };
const SANA = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[A-Za-z0-9_-]{1,80}$/;

function tozala(b) {
  const kredit = b.kredit === 'bor' ? 'bor' : (b.kredit === 'yoq' ? 'yoq' : '');
  const v = {
    raqam: str(b.raqam, 30),
    egasi: str(b.egasi, 80),                     /* kimning nomida */
    egasiTel: str(b.egasiTel, 20),
    tarif: str(b.tarif, 60),
    tarifNarx: son(b.tarifNarx),                 /* oylik abonent to'lovi */
    kredit,                                      /* bor | yoq | '' (noma'lum) */
    kreditOylik: kredit === 'bor' ? son(b.kreditOylik) : 0,
    kreditQolganOy: kredit === 'bor' ? Math.min(120, son(b.kreditQolganOy)) : 0,
    kreditQoldiq: kredit === 'bor' ? son(b.kreditQoldiq) : 0,
    olinganNarx: son(b.olinganNarx),             /* tannarx */
    olinganValyuta: String(b.olinganValyuta || '').toUpperCase() === 'USD' ? 'USD' : 'UZS',
    olinganSana: SANA.test(b.olinganSana || '') ? b.olinganSana : '',
    manba: str(b.manba, 40),                     /* qayerdan olingan */
    izoh: str(b.izoh, 400)
  };
  return v;
}

exports.handler = async function (event) {
  if (event.httpMethod !== 'POST') return javob(405, { ok: false, error: 'Method Not Allowed' });
  let decoded;
  try { decoded = await requireAdmin(event, { feature: 'numbers' }); }
  catch (err) { return javob(err.statusCode || 401, { ok: false, error: err.message }); }
  if (!db) return javob(500, { ok: false, error: 'Server bazaga ulanmagan' });
  let b = {}; try { b = JSON.parse(event.body || '{}'); } catch (e) {}
  try {
    if (b.action === 'royxat') {
      const s = await db.collection(KOL).get();
      const tafsilot = {}; s.docs.forEach(d => { tafsilot[d.id] = d.data(); });
      return javob(200, { ok: true, tafsilot });
    }
    if (b.action === 'saqla') {
      if (!ID.test(String(b.numberId || ''))) throw xato('Raqam tanlanmagan');
      const v = tozala(b);
      v.yangilandi = Date.now(); v.yangiladi = decoded.uid;
      const ref = db.collection(KOL).doc(b.numberId);
      const eski = await ref.get();
      await ref.set(v, { merge: true });
      await J.yoz(decoded, { bolim: 'numbers', amal: eski.exists ? 'tahrirlandi' : 'qoshildi', obyekt: 'Raqam tafsiloti ' + (v.raqam || b.numberId), obyektId: b.numberId,
        matn: [v.egasi && 'nomida: ' + v.egasi, v.tarif && 'tarif: ' + v.tarif, v.kredit && 'kredit: ' + v.kredit].filter(Boolean).join(' · ') });
      return javob(200, { ok: true, tafsilot: v });
    }
    if (b.action === 'ochir') {
      if (!ID.test(String(b.numberId || ''))) throw xato('Raqam tanlanmagan');
      await db.collection(KOL).doc(b.numberId).delete();
      return javob(200, { ok: true });
    }
    throw xato('Noma‘lum amal');
  } catch (err) {
    if (!err.statusCode) console.error('ADMIN-BAZA XATOSI:', err);
    return javob(err.statusCode || 500, { ok: false, error: err.message });
  }
};
