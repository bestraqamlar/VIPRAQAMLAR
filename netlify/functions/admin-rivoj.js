/* ==================================================================
   V320 — SHAXSIY RIVOJLANISH (akademiya + shaxsiy kodeks)
   ------------------------------------------------------------------
   Har bir admin faqat o‘zining natijalarini ko‘radi (uid bo‘yicha).
   rivoj/{uid}:
     darslar  { darsId: { otdi, ball, urinish, sana, vazifa, vazifaAt } }
     qoidalar [ { id, bolim, t, darsId, at } ]   — o‘zi yozgan qoidalar
     kunlar   { 'YYYY-MM-DD': { amal: true|false, izoh } } — bugungi qoida
     faollik  [ 'YYYY-MM-DD' ]  — o‘qigan/yozgan kunlar (ketma-ketlik)
     xp
   Testlar serverda baholanadi (assets/rivoj-kontent.js), keyingi dars
   faqat oldingisidan o‘tilgandan keyin ochiladi.
   Kolleksiya faqat serverda (Firestore qoidalariga kiritilmaydi).
   ================================================================== */
const admin = require('firebase-admin');
const { requireAdmin } = require('./lib/adminAuth');
const K = require('../../assets/rivoj-kontent.js');

if (!admin.apps.length) {
  try {
    admin.initializeApp({ credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID, clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n') }) });
  } catch (e) {}
}
const db = admin.apps.length ? admin.firestore() : null;
try { if (db) db.settings({ preferRest: true }); } catch (e) {}

const KOL = 'rivoj';
const H = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
const javob = (k, o) => ({ statusCode: k, headers: H, body: JSON.stringify(o) });
const xato = (m, k) => Object.assign(new Error(m), { statusCode: k || 400 });
const str = (v, n) => String(v == null ? '' : v).replace(/[<>]/g, '').trim().slice(0, n);
const SANA = /^\d{4}-\d{2}-\d{2}$/;
const bugun = () => new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10);
const kecha = () => new Date(Date.now() + 5 * 3600000 - 864e5).toISOString().slice(0, 10);
const BOLIMLAR = new Set(K.KODEKS.map(b => b.id));

const bosh = () => ({ darslar: {}, qoidalar: [], kunlar: {}, ustun: {}, faollik: [], xp: 0 });
const chiq = (x) => {
  const d = Object.assign(bosh(), x || {});
  return { darslar: d.darslar, qoidalar: d.qoidalar, kunlar: d.kunlar, ustun: d.ustun || {}, faollik: d.faollik, xp: d.xp || 0, daraja: K.daraja(d.xp || 0) };
};
const faol = (d) => { const s = new Set(d.faollik || []); s.add(bugun()); return [...s].sort().slice(-400); };

exports.handler = async function (event) {
  if (!db) return javob(503, { ok: false, error: 'Server Firebase’ga ulanmagan' });
  if (event.httpMethod !== 'POST') return javob(405, { ok: false, error: 'Faqat POST' });
  let u;
  try { u = await requireAdmin(event); } catch (e) { return javob(e.statusCode || 401, { ok: false, error: e.message }); }
  const ref = db.collection(KOL).doc(String(u.uid).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 120) || 'x');
  let b = {}; try { b = JSON.parse(event.body || '{}'); } catch (e) {}
  try {
    const a = b.action;
    const s = await ref.get();
    const d = Object.assign(bosh(), s.exists ? s.data() : {});
    if (a === 'holat') {
      const q = K.kunQoidasi(bugun(), d.qoidalar);
      return javob(200, { ok: true, holat: chiq(d), bugun: bugun(), kunQoida: q });
    }
    if (a === 'test') {
      const dars = K.darsOl(String(b.darsId || ''));
      if (!dars) throw xato('Dars topilmadi', 404);
      if (!K.ochiqlar(d.darslar)[dars.id]) throw xato('Bu dars hali yopiq — avval oldingi darsni tugating');
      const n = K.baholash(dars.id, b.javoblar);
      const eski = d.darslar[dars.id] || {}, yangi = Object.assign({}, eski);
      yangi.urinish = (eski.urinish || 0) + 1;
      yangi.ball = Math.max(eski.ball || 0, n.foiz);
      yangi.oxirgi = Date.now();
      let qosh = 0;
      if (n.otdi && !eski.otdi) { yangi.otdi = true; yangi.sana = bugun(); qosh += K.XP.dars + (n.foiz === 100 ? K.XP.alo : 0); }
      else if (n.otdi && n.foiz === 100 && (eski.ball || 0) < 100) qosh += K.XP.alo;
      d.darslar[dars.id] = yangi; d.xp = (d.xp || 0) + qosh; d.faollik = faol(d);
      await ref.set({ darslar: d.darslar, xp: d.xp, faollik: d.faollik, yangilandi: Date.now() }, { merge: true });
      return javob(200, { ok: true, natija: n, qoshXp: qosh, holat: chiq(d) });
    }
    if (a === 'vazifa') {
      const id = String(b.darsId || ''), x = d.darslar[id];
      if (!K.darsOl(id) || !x || !x.otdi) throw xato('Avval testdan o‘ting');
      const matn = str(b.matn, 3000);
      let qosh = 0;
      if (matn.length >= 20 && !x.vazifaXp) { x.vazifaXp = true; qosh = K.XP.vazifa; }
      x.vazifa = matn; x.vazifaAt = Date.now();
      d.xp = (d.xp || 0) + qosh; d.faollik = faol(d);
      await ref.set({ darslar: d.darslar, xp: d.xp, faollik: d.faollik, yangilandi: Date.now() }, { merge: true });
      return javob(200, { ok: true, qoshXp: qosh, holat: chiq(d) });
    }
    if (a === 'qoida_qosh') {
      const t = str(b.t, 300), bolim = String(b.bolim || '');
      if (t.length < 5) throw xato('Qoidani to‘liqroq yozing');
      if (!BOLIMLAR.has(bolim)) throw xato('Bo‘lim noto‘g‘ri');
      if (d.qoidalar.length >= 300) throw xato('Qoidalar soni chegarasiga yetdi');
      const darsId = K.darsOl(String(b.darsId || '')) ? String(b.darsId) : '';
      const y = { id: 'q' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), bolim, t, darsId, at: Date.now() };
      d.qoidalar.push(y);
      const qosh = K.XP.qoida;
      d.xp = (d.xp || 0) + qosh; d.faollik = faol(d);
      await ref.set({ qoidalar: d.qoidalar, xp: d.xp, faollik: d.faollik, yangilandi: Date.now() }, { merge: true });
      return javob(200, { ok: true, qoida: y, qoshXp: qosh, holat: chiq(d) });
    }
    if (a === 'qoida_tahrir' || a === 'qoida_ochir') {
      const i = d.qoidalar.findIndex(x => x.id === String(b.id || ''));
      if (i < 0) throw xato('Qoida topilmadi', 404);
      if (a === 'qoida_ochir') { d.qoidalar.splice(i, 1); d.xp = Math.max(0, (d.xp || 0) - K.XP.qoida); }
      else { const t = str(b.t, 300); if (t.length < 5) throw xato('Qoidani to‘liqroq yozing'); d.qoidalar[i].t = t; }
      await ref.set({ qoidalar: d.qoidalar, xp: d.xp || 0, yangilandi: Date.now() }, { merge: true });
      return javob(200, { ok: true, holat: chiq(d) });
    }
    if (a === 'kun_belgi') {
      const sana = String(b.sana || '');
      if (!SANA.test(sana) || (sana !== bugun() && sana !== kecha())) throw xato('Faqat bugun yoki kecha uchun belgilash mumkin');
      const eski = d.kunlar[sana];
      d.kunlar[sana] = { amal: !!b.amal, izoh: str(b.izoh, 500), at: Date.now() };
      let qosh = 0;
      if (!eski && b.amal) qosh = K.XP.kun;
      const kalit = Object.keys(d.kunlar).sort().slice(-120), yangi = {};
      kalit.forEach(k => { yangi[k] = d.kunlar[k]; }); d.kunlar = yangi;
      d.xp = (d.xp || 0) + qosh; d.faollik = faol(d);
      await ref.set({ kunlar: d.kunlar, xp: d.xp, faollik: d.faollik, yangilandi: Date.now() }, { merge: true });
      return javob(200, { ok: true, qoshXp: qosh, holat: chiq(d) });
    }
    if (a === 'ustun_belgi') {
      /* V321: kunlik 4 ustun — 5 namoz, sport, pul uchun ish, muomala, kitob */
      const sana = String(b.sana || '');
      if (!SANA.test(sana) || (sana !== bugun() && sana !== kecha())) throw xato('Faqat bugun yoki kecha uchun belgilash mumkin');
      const u0 = b.u || {}, eski = (d.ustun || {})[sana] || {};
      const v = { n: [0, 1, 2, 3, 4].map(i => !!(Array.isArray(u0.n) && u0.n[i])), sport: !!u0.sport, pul: !!u0.pul, muomala: !!u0.muomala, kitob: !!u0.kitob, at: Date.now() };
      const ball = v.n.filter(Boolean).length + ['sport', 'pul', 'muomala', 'kitob'].filter(k => v[k]).length;
      v.max = Math.max(eski.max || 0, ball);
      let qosh = Math.max(0, v.max - (eski.max || 0)) * 2;
      if (ball === 9 && !eski.toliq) { v.toliq = true; qosh += 10; } else if (eski.toliq) v.toliq = true;
      d.ustun = Object.assign({}, d.ustun || {}); d.ustun[sana] = v;
      const kal = Object.keys(d.ustun).sort().slice(-120), yangi = {}; kal.forEach(k => { yangi[k] = d.ustun[k]; }); d.ustun = yangi;
      d.xp = (d.xp || 0) + qosh; if (ball) d.faollik = faol(d);
      await ref.set({ ustun: d.ustun, xp: d.xp, faollik: d.faollik, yangilandi: Date.now() }, { merge: true });
      return javob(200, { ok: true, qoshXp: qosh, holat: chiq(d) });
    }
    throw xato('Noma’lum amal');
  } catch (e) {
    return javob(e.statusCode || 500, { ok: false, error: e.statusCode ? e.message : 'Xatolik — qayta urining' });
  }
};
