/* ==================================================================
   V305 — UMUMIY STATISTIKA (biznes moliyasi) — admin panel bo'limi
   ------------------------------------------------------------------
   Butun biznesning pul oqimi bitta joyda:
     * Kirim-chiqim bo'limi (personal_bot_tx — bot bilan BIR XIL baza)
     * Kredit bo'limidagi to'langan to'lovlar (credit_contracts) —
       avtomatik "Kredit to'lovlari" kirimi sifatida
     * Kredit portfeli (qolgan qarz, shu oy kutilayotgan, kechikkan)
   Hisob-kitob (oylar, foyda, marja, prognoz) brauzerda bajariladi —
   server faqat toza, tekshirilgan ma'lumotni beradi.

   Amallar:
     hammasi                      → { tx, kredit, soz, byudjet, adminlar }
     qosh   {type, amount, valyuta, category, izoh, sana}
     tahrir {id, ...}             (o'zi qo'shgani yoki bosh admin)
     ochir  {id}                  (o'zi qo'shgani yoki bosh admin)
     soz_saqla {kurs, boshBalans, boshSana, maqsadFoyda, kreditQosh}  (bosh admin)
     kassa {summa}                (bosh admin) — hozir qo'limizda shuncha pul bor
     byudjet {category, limit}    (bosh admin; bot bilan umumiy)

   KO'RINISH QOIDASI (admin-finance.js bilan bir xil):
     bosh admin — HAMMA yozuvlar (eski bot yozuvlari ham) + barcha kreditlar;
     boshqa admin — faqat o'zi kiritganlari va o'z kreditlari.
   Kolleksiyalar faqat serverda: personal_bot_tx, sys_config, credit_contracts.
   ================================================================== */
const admin = require('firebase-admin');
const { requireAdmin } = require('./lib/adminAuth');
const J = require('./lib/jurnal');
const KS = require('../../assets/kredit-stat.js');

if (!admin.apps.length) {
  try {
    admin.initializeApp({ credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID, clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n') }) });
  } catch (e) {}
}
const db = admin.apps.length ? admin.firestore() : null;
try { if (db) db.settings({ preferRest: true }); } catch (e) {}

const TX = 'personal_bot_tx';
const MAX = 10000000000;
const H = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
const javob = (k, o) => ({ statusCode: k, headers: H, body: JSON.stringify(o) });
const xato = (m, k) => Object.assign(new Error(m), { statusCode: k || 400 });
const str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
const SANA = /^\d{4}-\d{2}-\d{2}$/;
/* Toshkent (UTC+5) sanasi → shu kun 12:00 */
const sanaTs = (s) => SANA.test(s || '') ? Date.parse(s + 'T12:00:00+05:00') : 0;

const KIRIM_K = ['Vip raqamlar', 'Raqam sotuvi', 'Kredit to‘lovi (qo‘lda)', 'Investitsiya kiritildi', 'Oylik xazna', 'Xizmat haqi', 'Boshqalar', 'Boshqa'];
const CHIQIM_K = ['Investitsiya Raqam', 'Investitsiya', 'Ofis uchun', 'Ijara', 'Maosh', 'Reklama', 'Taksi', 'Ovqatlanish', 'Aloqa va internet', 'Soliq va to‘lovlar', 'O‘zim uchun', "O'zim uchun", 'Boshqa'];

function kategoriya(type, c) {
  const k = str(c, 40);
  if (!k) throw xato('Sababini (kategoriya) tanlang');
  return k;
}
function summa(v) {
  const n = Math.round(Number(String(v == null ? '' : v).replace(/[^\d.]/g, '')) * 100) / 100;
  if (!isFinite(n) || n <= 0) throw xato('Summani to‘g‘ri kiriting');
  if (n > MAX) throw xato('Summa juda katta');
  return n;
}
const valyuta = (v) => String(v || '').toUpperCase() === 'USD' ? 'USD' : 'UZS';

async function sozlama() {
  let s = {}, kh = {};
  try { const d = await db.collection('sys_config').doc('moliya').get(); if (d.exists) s = d.data() || {}; } catch (e) {}
  try { const d = await db.collection('sys_config').doc('kredit_hisobot').get(); if (d.exists) kh = d.data() || {}; } catch (e) {}
  return {
    kurs: Number(s.kurs) > 0 ? Number(s.kurs) : (Number(kh.kurs) > 0 ? Number(kh.kurs) : 12000),
    boshBalans: Number(s.boshBalans) || 0,
    boshSana: SANA.test(s.boshSana || '') ? s.boshSana : '',
    /* V306: "Qo'limizdagi pul" — admin haqiqiy kassani kiritgan aniq vaqt (ms).
       Kassa = shu summa + shu vaqtdan KEYINGI kirimlar − chiqimlar */
    boshAt: Number(s.boshAt) > 0 ? Number(s.boshAt) : 0,
    kassaKim: String(s.kassaKim || ''),
    maqsadFoyda: Number(s.maqsadFoyda) > 0 ? Number(s.maqsadFoyda) : 0,
    kreditQosh: s.kreditQosh !== false
  };
}

function korinadimi(t, decoded) {
  if (decoded.superAdmin === true) return true;
  return t.addedByUid === decoded.uid;
}
const tozaTx = (id, t) => ({
  id, type: t.type === 'income' ? 'income' : 'expense', amount: Number(t.amount) || 0,
  valyuta: valyuta(t.valyuta), category: String(t.category || 'Boshqa'), izoh: String(t.izoh || ''),
  ts: Number(t.ts) || 0, src: t.source === 'admin-panel' ? 'panel' : (t.source || 'bot'), uid: t.addedByUid || '',
  kanal: String(t.kanal || ''), raqam: String(t.raqam || '')
});

async function hammasi(decoded) {
  const isSuper = decoded.superAdmin === true;
  const kreditRuxsat = isSuper || decoded.perms === undefined || (decoded.perms && decoded.perms.credit === 1);
  const [txSnap, soz, bSnap] = await Promise.all([
    db.collection(TX).get(),
    sozlama(),
    db.collection('personal_bot_budgets').get().catch(() => null)
  ]);
  const tx = [];
  txSnap.docs.forEach(d => { const t = d.data() || {}; if ((t.type === 'income' || t.type === 'expense') && korinadimi(t, decoded)) tx.push(tozaTx(d.id, t)); });
  tx.sort((a, b) => b.ts - a.ts);

  const byudjet = {};
  if (bSnap) bSnap.docs.forEach(d => { const b = d.data() || {}; if (Number(b.limit) > 0) byudjet[b.category || d.id] = Number(b.limit); });

  let kredit = null;
  if (kreditRuxsat) {
    const cs = await db.collection('credit_contracts').get();
    const contracts = cs.docs.map(d => Object.assign({ id: d.id }, d.data())).filter(c => isSuper || c.addedByUid === decoded.uid);
    const now = Date.now();
    const tushum = KS.tushumlar(contracts).map(t => ({ ts: t.ts, s: t.summa, v: t.valyuta, cid: t.contractId, ism: t.ism, raqam: t.raqam, oy: t.oy }));
    const p = KS.portfel(contracts, { now, kurs: soz.kurs });
    /* kelgusi 12 oyda kutilayotgan to'lovlar (prognoz uchun) */
    const kutish = [];
    contracts.forEach(c => {
      if (KS.xatomi(c)) return;
      (Array.isArray(c.payments) ? c.payments : []).forEach(x => {
        if (x.status === 'paid') return;
        const ts = KS.vaqt(x.dueDate); if (!ts) return;
        kutish.push({ ts, s: KS.summa(x, c), v: String(c.currency || '').toUpperCase() === 'USD' ? 'USD' : 'UZS', kech: ts < now });
      });
    });
    /* yangi berilgan kreditlar (sotuv hajmi) */
    const berilgan = contracts.map(c => KS.shartnoma(c, now)).filter(s => !s.bekor && s.berilgan)
      .map(s => ({ ts: s.berilgan, s: s.jami, v: s.valyuta }));
    kredit = { tushum, kutish, berilgan, portfel: { faol: p.faolSoni, jami: p.jamiSoni, qarz: p.qarz, oqim: p.oqim, kech: p.kech } };
  }

  /* adminlar ismi (kim kiritgani) — faqat bosh admin uchun */
  const adminlar = {};
  if (isSuper) {
    try { const a = await db.collection('admins').get(); a.docs.forEach(d => { adminlar[d.id] = (d.data() || {}).name || ''; }); } catch (e) {}
  }
  return { tx, kredit, soz, byudjet, adminlar, men: decoded.uid, super: isSuper,
    kategoriyalar: { income: KIRIM_K, expense: CHIQIM_K } };
}

function yozuvTayyor(b) {
  const type = b.type === 'income' ? 'income' : (b.type === 'expense' ? 'expense' : null);
  if (!type) throw xato('Kirim yoki chiqimni tanlang');
  const v = { type, amount: summa(b.amount), valyuta: valyuta(b.valyuta), category: kategoriya(type, b.category), izoh: str(b.izoh, 300) };
  /* V308: mijoz/reklama kanali va sotilgan raqam — "pul qayerdan keladi" tahlili uchun */
  v.kanal = str(b.kanal, 30);
  let rq = String(b.raqam == null ? '' : b.raqam).replace(/\D/g, ''); if (rq.length === 12 && rq.startsWith('998')) rq = rq.slice(3);
  v.raqam = rq.length === 9 ? rq : '';
  const ts = sanaTs(b.sana);
  if (b.sana && !ts) throw xato('Sana noto‘g‘ri');
  if (ts && ts > Date.now() + 86400000) throw xato('Kelajakdagi sana bilan yozib bo‘lmaydi');
  v.ts = ts || Date.now();
  if (ts && new Date(ts + 18000000).toISOString().slice(0, 10) === new Date(Date.now() + 18000000).toISOString().slice(0, 10)) v.ts = Date.now();
  return v;
}

async function egasi(id, decoded) {
  if (!/^[A-Za-z0-9_-]{1,60}$/.test(String(id || ''))) throw xato('Noto‘g‘ri yozuv');
  const ref = db.collection(TX).doc(id);
  const s = await ref.get();
  if (!s.exists) throw xato('Yozuv topilmadi', 404);
  const t = s.data() || {};
  if (!(decoded.superAdmin === true || t.addedByUid === decoded.uid)) throw xato('Bu yozuvni faqat uni kiritgan admin yoki bosh admin o‘zgartira oladi', 403);
  return { ref, t };
}
const fmt = (n, v) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (v === 'USD' ? ' $' : ' so‘m');

exports.handler = async function (event) {
  if (event.httpMethod !== 'POST') return javob(405, { ok: false, error: 'Method Not Allowed' });
  let decoded;
  try { decoded = await requireAdmin(event, { feature: 'finance' }); }
  catch (err) { return javob(err.statusCode || 401, { ok: false, error: err.message }); }
  if (!db) return javob(500, { ok: false, error: 'Server bazaga ulanmagan' });
  let b = {}; try { b = JSON.parse(event.body || '{}'); } catch (e) {}
  const isSuper = decoded.superAdmin === true;
  try {
    switch (b.action) {
      case 'hammasi': return javob(200, Object.assign({ ok: true }, await hammasi(decoded)));
      case 'qosh': {
        const v = yozuvTayyor(b);
        const ref = await db.collection(TX).add(Object.assign(v, { source: 'admin-panel', addedByUid: decoded.uid, createdAt: Date.now() }));
        await J.yoz(decoded, { bolim: 'boshqa', amal: 'qoshildi', obyekt: (v.type === 'income' ? 'Kirim ' : 'Chiqim ') + fmt(v.amount, v.valyuta), obyektId: ref.id, matn: v.category + (v.izoh ? ' — ' + v.izoh : '') });
        return javob(200, { ok: true, id: ref.id, yozuv: tozaTx(ref.id, Object.assign({}, v, { source: 'admin-panel', addedByUid: decoded.uid })) });
      }
      case 'tahrir': {
        const { ref, t } = await egasi(b.id, decoded);
        const v = yozuvTayyor(Object.assign({ sana: '' }, b));
        if (!b.sana) v.ts = Number(t.ts) || Date.now();
        await ref.set(Object.assign(v, { tahrirAt: Date.now(), tahrirUid: decoded.uid }), { merge: true });
        await J.yoz(decoded, { bolim: 'boshqa', amal: 'tahrirlandi', obyekt: 'Kirim-chiqim ' + fmt(v.amount, v.valyuta), obyektId: b.id,
          ozgarish: [{ m: 'summa', e: String(t.amount), y: String(v.amount) }, { m: 'kategoriya', e: t.category, y: v.category }] });
        return javob(200, { ok: true });
      }
      case 'ochir': {
        const { ref, t } = await egasi(b.id, decoded);
        await ref.delete();
        await J.yoz(decoded, { bolim: 'boshqa', amal: 'ochirildi', obyekt: (t.type === 'income' ? 'Kirim ' : 'Chiqim ') + fmt(Number(t.amount) || 0, t.valyuta), obyektId: b.id, matn: String(t.category || '') + (t.izoh ? ' — ' + t.izoh : '') });
        return javob(200, { ok: true });
      }
      case 'soz_saqla': {
        if (!isSuper) throw xato('Sozlamani faqat bosh admin o‘zgartiradi', 403);
        const kurs = Math.round(Number(b.kurs));
        if (!(kurs >= 1000 && kurs <= 100000)) throw xato('Kurs 1 000 – 100 000 oralig‘ida bo‘lsin');
        const boshBalans = Math.round(Number(b.boshBalans) || 0);
        if (Math.abs(boshBalans) > MAX) throw xato('Boshlang‘ich qoldiq juda katta');
        const boshSana = SANA.test(b.boshSana || '') ? b.boshSana : '';
        const maqsadFoyda = Math.max(0, Math.min(MAX, Math.round(Number(b.maqsadFoyda) || 0)));
        const eski = await sozlama();
        const s = { kurs, boshBalans, boshSana, maqsadFoyda, kreditQosh: b.kreditQosh !== false, ozgartirdi: decoded.uid, at: Date.now() };
        /* qoldiq yoki sana qo'lda o'zgartirilsa — aniq vaqtli kassa bekor bo'ladi (sana bo'yicha hisob) */
        if (boshBalans !== eski.boshBalans || boshSana !== eski.boshSana) s.boshAt = 0;
        await db.collection('sys_config').doc('moliya').set(s, { merge: true });
        await J.yoz(decoded, { bolim: 'settings', amal: 'tahrirlandi', obyekt: 'Umumiy statistika sozlamasi', matn: 'kurs ' + kurs + ', boshlang‘ich ' + boshBalans + ', maqsad ' + maqsadFoyda });
        return javob(200, { ok: true, soz: await sozlama() });
      }
      case 'kassa': {
        /* V306: "Qo'limizda hozir shuncha pul bor" — kassani haqiqiy summaga moslash */
        if (!isSuper) throw xato('Kassani faqat bosh admin kiritadi', 403);
        const summa = Math.round(Number(String(b.summa == null ? '' : b.summa).replace(/[^\d-]/g, '')));
        if (!isFinite(summa) || Math.abs(summa) > MAX || String(b.summa == null ? '' : b.summa).trim() === '') throw xato('Summani to‘g‘ri kiriting');
        const now = Date.now();
        const eski = await sozlama();
        await db.collection('sys_config').doc('moliya').set({ boshBalans: summa, boshAt: now, boshSana: new Date(now + 18000000).toISOString().slice(0, 10), kassaKim: decoded.uid, at: now }, { merge: true });
        await J.yoz(decoded, { bolim: 'settings', amal: 'tahrirlandi', obyekt: 'Kassa (qo‘limizdagi pul)', matn: 'Kiritildi: ' + fmt(summa, 'UZS') + (eski.boshAt ? '' : ' (birinchi marta)') });
        return javob(200, { ok: true, soz: await sozlama() });
      }
      case 'byudjet': {
        if (!isSuper) throw xato('Byudjetni faqat bosh admin belgilaydi', 403);
        const category = str(b.category, 40);
        if (!category) throw xato('Kategoriya kerak');
        const limit = Math.max(0, Math.min(MAX, Math.round(Number(b.limit) || 0)));
        const ref = db.collection('personal_bot_budgets').doc(category.replace(/\//g, '-'));
        if (!limit) await ref.delete(); else await ref.set({ category, limit });
        return javob(200, { ok: true });
      }
      default: throw xato('Noma‘lum amal');
    }
  } catch (err) {
    if (!err.statusCode) console.error('ADMIN-MOLIYA XATOSI:', err);
    return javob(err.statusCode || 500, { ok: false, error: err.message });
  }
};
