/* ==================================================================
   V271 — KREDIT HISOBOTLARI (Telegram PDF + admin panel)
   ------------------------------------------------------------------
   JADVAL (netlify.toml): har kuni 18:55 UTC = 23:55 Toshkent
     * har kuni         → KUNLIK hisobot (bugungi kreditlar + to'lovlar)
     * yakshanba        → HAFTALIK hisobot (oxirgi 7 kun)
     * oyning oxirgi kuni → OYLIK hisobot (butun oy)
   ADMIN (POST, Bearer token, "credit" ruxsati):
     { action:'yubor', tur }   → PDF'ni admin Telegramga yuborish
     { action:'havola', tur }  → 3 daqiqalik imzolangan PDF havola
     { action:'sozlama' }      → { kurs, maqsad }
     { action:'sozlamaSaqla', kurs, maqsad }  (faqat superadmin)
   GET ?t=...                  → PDF (imzolangan havola)
   Sozlamalar server-only: sys_config/kredit_hisobot (brauzerga yopiq).
   ================================================================== */
const admin = require('firebase-admin');
const { requireAdmin } = require('./lib/adminAuth');
const { hisobotPdf } = require('./lib/kreditHisobotPdf');
const KS = require('../../assets/kredit-stat.js');

if (!admin.apps.length) {
  admin.initializeApp({ credential: admin.credential.cert({
    projectId: process.env.FIREBASE_PROJECT_ID, clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n') }) });
}
const db = admin.firestore();
try { db.settings({ preferRest: true }); } catch (e) {}

const TURLAR = ['kun', 'hafta', 'oy'];
const javob = (code, obj) => ({ statusCode: code, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, body: JSON.stringify(obj) });

async function sozlama() {
  try {
    const s = await db.collection('sys_config').doc('kredit_hisobot').get();
    const d = (s.exists && s.data()) || {};
    return { kurs: Number(d.kurs) > 0 ? Number(d.kurs) : 12000, maqsad: Number(d.maqsad) > 0 ? Number(d.maqsad) : KS.MAQSAD_FOIZ };
  } catch (e) { return { kurs: 12000, maqsad: KS.MAQSAD_FOIZ }; }
}
async function shartnomalar() {
  const snap = await db.collection('credit_contracts').get();
  return snap.docs.map(d => Object.assign({ id: d.id }, d.data()));
}
async function tayyorla(tur, now) {
  const [c, s] = await Promise.all([shartnomalar(), sozlama()]);
  return hisobotPdf(c, { tur, now: now || Date.now(), kurs: s.kurs, maqsad: s.maqsad });
}
async function telegramga(r) {
  const token = process.env.TELEGRAM_BOT_TOKEN, chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) throw new Error('Telegram sozlanmagan');
  const f = new FormData();
  f.append('chat_id', chat);
  f.append('caption', r.izoh.slice(0, 1000));
  f.append('document', new Blob([r.buf], { type: 'application/pdf' }), r.nom);
  const res = await fetch('https://api.telegram.org/bot' + token + '/sendDocument', { method: 'POST', body: f });
  const d = await res.json().catch(() => ({}));
  if (!d.ok) throw new Error('Telegram: ' + (d.description || res.status));
  return true;
}
/* Toshkent vaqti bo'yicha bugun qaysi hisobotlar ketadi */
function bugungiTurlar(now) {
  const t = new Date(now + KS.TZ), r = ['kun'];
  if (t.getUTCDay() === 0) r.push('hafta');
  if (KS.kunKalit(now + KS.KUN).slice(8, 10) === '01') r.push('oy');
  return r;
}

async function handler(event) {
  /* imzolangan havola → PDF */
  if (event.httpMethod === 'GET') {
    const PH = require('./lib/pdfHavola');
    const qs = event.queryStringParameters || {};
    const h = PH.tekshir(qs.t, 'kh');
    if (!h || !TURLAR.includes(h.id)) return PH.xatoSahifa('Havola eskirgan yoki noto‘g‘ri');
    try { const r = await tayyorla(h.id); return PH.pdfJavob(r.buf, r.nom, qs.y === '1'); }
    catch (e) { console.error('KREDIT-HISOBOT GET', e); return PH.xatoSahifa('PDF tayyorlanmadi'); }
  }
  if (event.httpMethod !== 'POST') return { statusCode: 405, body: 'Method Not Allowed' };

  const h = event.headers || {};
  const auth = h.authorization || h.Authorization || '';
  /* ---- admin chaqiruvi ---- */
  if (/^Bearer\s+/i.test(auth)) {
    let decoded;
    try { decoded = await requireAdmin(event, { feature: 'credit' }); }
    catch (e) { return javob(e.statusCode || 401, { error: e.message }); }
    let b = {}; try { b = JSON.parse(event.body || '{}'); } catch (e) {}
    const tur = TURLAR.includes(b.tur) ? b.tur : 'kun';
    try {
      switch (b.action) {
        case 'sozlama': return javob(200, Object.assign({ ok: true }, await sozlama()));
        case 'sozlamaSaqla': {
          if (decoded.superAdmin !== true) return javob(403, { error: 'Faqat bosh admin o‘zgartira oladi' });
          const kurs = Math.round(Number(b.kurs)), maqsad = Number(b.maqsad);
          if (!(kurs >= 1000 && kurs <= 100000)) return javob(400, { error: 'Kurs 1 000 – 100 000 oralig‘ida bo‘lsin' });
          if (!(maqsad >= 1 && maqsad <= 500)) return javob(400, { error: 'Maqsad 1–500% oralig‘ida bo‘lsin' });
          await db.collection('sys_config').doc('kredit_hisobot').set({ kurs, maqsad, ozgartirdi: decoded.uid, at: Date.now() }, { merge: true });
          return javob(200, { ok: true, kurs, maqsad });
        }
        case 'havola': case 'yubor':
          /* umumiy (butun kompaniya) hisobot — faqat bosh admin; oddiy admin
             panelda faqat o'z shartnomalari statistikasini ko'radi */
          if (decoded.superAdmin !== true) return javob(403, { error: 'Umumiy hisobot faqat bosh admin uchun' });
          if (b.action === 'yubor') { const r = await tayyorla(tur); await telegramga(r); return javob(200, { ok: true, nom: r.nom, olcham: r.buf.length }); }
          {
          const t = require('./lib/pdfHavola').yarat('kh', tur, decoded);
          return javob(200, { ok: true, url: '/.netlify/functions/kredit-hisobot?t=' + t });
        }
        default: return javob(400, { error: 'Noma‘lum amal' });
      }
    } catch (e) { console.error('KREDIT-HISOBOT', e); return javob(500, { error: e.message || 'Xato' }); }
  }

  return { statusCode: 401, body: 'unauthorized' };
}

/* Jadval bo'yicha (kredit-hisobot-jadval.js chaqiradi) */
async function jadvalIshi(now) {
  now = now || Date.now();
  const natija = {};
  for (const tur of bugungiTurlar(now)) {
    try { await telegramga(await tayyorla(tur, now)); natija[tur] = 'ok'; }
    catch (e) { console.error('KREDIT-HISOBOT jadval', tur, e); natija[tur] = e.message; }
  }
  return natija;
}
module.exports = { handler, bugungiTurlar, jadvalIshi, tayyorla };
