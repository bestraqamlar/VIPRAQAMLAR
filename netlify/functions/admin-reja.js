/* ==================================================================
   V302 — MAQSAD VA ISHLAR (shaxsiy kundalik) — admin panel bo'limi
   ------------------------------------------------------------------
   Har bir admin FAQAT o'z yozuvlarini ko'radi (uid bo'yicha).
     * maqsad — nom, tavsif, muddat, qadamlar (progress), rasmlar
     * ish    — sana/vaqt, takrorlanish (har kuni/hafta/oy), muhim,
                bajarildi belgisi, rasmlar, Telegram eslatma
     * qarz   — «berdim» (menga qaytarishlari kerak) / «oldim» (men
                qaytarishim kerak), summa, valyuta, muddat, qisman
                to'lovlar, qoldiq, Telegram eslatma
   Rasmlar alohida hujjatlarda (reja_rasm), brauzerda siqiladi (≤350 KB).
   Eslatmalar: netlify/functions/reja-eslatma.js (har 5 daqiqada).
   Kolleksiyalar faqat serverda: reja_yozuv, reja_rasm, reja_sozlama.
   ================================================================== */
const admin = require('firebase-admin');
const { requireAdmin } = require('./lib/adminAuth');

if (!admin.apps.length) {
  try {
    admin.initializeApp({ credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID, clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n') }) });
  } catch (e) {}
}
const db = admin.apps.length ? admin.firestore() : null;
try { if (db) db.settings({ preferRest: true }); } catch (e) {}

const YOZ = 'reja_yozuv', RASM = 'reja_rasm', SOZ = 'reja_sozlama';
const H = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
const javob = (k, o) => ({ statusCode: k, headers: H, body: JSON.stringify(o) });
const xato = (m, k) => Object.assign(new Error(m), { statusCode: k || 400 });
const str = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const son = (v) => { const x = Number(String(v == null ? '' : v).replace(/[^\d.-]/g, '')); return isFinite(x) ? x : 0; };
const SANA = /^\d{4}-\d{2}-\d{2}$/, VAQT = /^\d{2}:\d{2}$/;
/* Toshkent vaqti (UTC+5) bo'yicha sana+soatdan ms */
const tsh = (sana, vaqt) => SANA.test(sana || '') ? Date.parse(sana + 'T' + (VAQT.test(vaqt || '') ? vaqt : '09:00') + ':00+05:00') : 0;

function tozala(tur, b, eski) {
  const v = { tur, yangilandi: Date.now() };
  v.nom = str(b.nom, 160);
  if (!v.nom && tur !== 'qarz') throw xato('Nomini yozing');
  v.izoh = str(b.izoh, 2000);
  v.rasmlar = (Array.isArray(b.rasmlar) ? b.rasmlar : []).map(x => str(x, 40)).filter(Boolean).slice(0, 8);
  const eslatma = b.eslatmaSana ? tsh(b.eslatmaSana, b.eslatmaVaqt) : 0;
  v.eslatmaSana = SANA.test(b.eslatmaSana || '') ? b.eslatmaSana : '';
  v.eslatmaVaqt = VAQT.test(b.eslatmaVaqt || '') ? b.eslatmaVaqt : '';
  if (tur === 'maqsad') {
    v.muddat = SANA.test(b.muddat || '') ? b.muddat : '';
    v.rang = /^#[0-9a-f]{6}$/i.test(b.rang || '') ? b.rang : '#2563eb';
    v.toifa = str(b.toifa, 40);
    v.qadamlar = (Array.isArray(b.qadamlar) ? b.qadamlar : []).slice(0, 40).map(q => ({ t: str(q.t, 200), ok: !!q.ok })).filter(q => q.t);
    v.bajarildi = !!b.bajarildi;
    v.maqsadSumma = son(b.maqsadSumma); v.jamgarildi = son(b.jamgarildi);
  }
  if (tur === 'ish') {
    v.sana = SANA.test(b.sana || '') ? b.sana : '';
    if (!v.sana) throw xato('Sanani tanlang');
    v.vaqt = VAQT.test(b.vaqt || '') ? b.vaqt : '';
    v.takror = ['yoq', 'kun', 'hafta', 'oy'].includes(b.takror) ? b.takror : 'yoq';
    v.muhim = !!b.muhim;
    v.maqsadId = str(b.maqsadId, 40);
    v.bajarildi = !!b.bajarildi;
    v.bajarilganKunlar = (Array.isArray(b.bajarilganKunlar) ? b.bajarilganKunlar : (eski && eski.bajarilganKunlar) || []).filter(d => SANA.test(d)).slice(-400);
  }
  if (tur === 'qarz') {
    v.yonalish = b.yonalish === 'oldim' ? 'oldim' : 'berdim';
    v.kim = str(b.kim, 120);
    if (!v.kim) throw xato('Kim bilan ekanini yozing');
    v.nom = v.kim;
    v.tel = str(b.tel, 20).replace(/[^\d+]/g, '');
    v.summa = Math.round(son(b.summa) * 100) / 100;
    if (!(v.summa > 0)) throw xato('Summani kiriting');
    v.valyuta = b.valyuta === 'USD' ? 'USD' : 'UZS';
    v.sana = SANA.test(b.sana || '') ? b.sana : new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10);
    v.muddat = SANA.test(b.muddat || '') ? b.muddat : '';
    v.tolovlar = (Array.isArray(b.tolovlar) ? b.tolovlar : []).slice(0, 200).map(t => ({ summa: Math.round(son(t.summa) * 100) / 100, sana: SANA.test(t.sana || '') ? t.sana : '', izoh: str(t.izoh, 200) })).filter(t => t.summa > 0);
    const tolangan = v.tolovlar.reduce((a, t) => a + t.summa, 0);
    v.qoldiq = Math.max(0, Math.round((v.summa - tolangan) * 100) / 100);
    v.yopildi = v.qoldiq <= 0;
    /* eslatma berilmagan bo'lsa — muddat kuni soat 09:00 da */
    if (!eslatma && v.muddat && !v.yopildi) { v.eslatmaSana = v.muddat; v.eslatmaVaqt = '09:00'; }
  }
  const es = v.eslatmaSana ? tsh(v.eslatmaSana, v.eslatmaVaqt) : 0;
  /* eslatma faqat kelajakda bo'lsa navbatga qo'yiladi; bajarilgan/yopilgan yozuvga — yo'q */
  const kerak = es && es > Date.now() - 60000 && !(v.bajarildi && v.takror !== 'kun' && v.takror !== 'hafta' && v.takror !== 'oy') && !v.yopildi;
  v.eslatmaAt = kerak ? es : null;
  return v;
}

exports.handler = async function (event) {
  if (!db) return javob(503, { ok: false, error: 'Server Firebase’ga ulanmagan' });
  if (event.httpMethod !== 'POST') return javob(405, { ok: false, error: 'Faqat POST' });
  let u;
  try { u = await requireAdmin(event); } catch (e) { return javob(e.statusCode || 401, { ok: false, error: e.message }); }
  const uid = u.uid;
  let b = {}; try { b = JSON.parse(event.body || '{}'); } catch (e) {}
  try {
    const a = b.action;
    if (a === 'royxat') {
      const [s, z] = await Promise.all([db.collection(YOZ).where('uid', '==', uid).limit(2000).get(), db.collection(SOZ).doc(uid).get()]);
      const soz = z.exists ? z.data() : {};
      return javob(200, { ok: true, yozuvlar: s.docs.map(d => Object.assign({ id: d.id }, d.data())), sozlama: { chatId: soz.chatId || '', kurs: soz.kurs || 12000, ertalab: soz.ertalab !== false, standartChat: !!(process.env.PERSONAL_BOT_CHAT_ID || process.env.TELEGRAM_CHAT_ID) } });
    }
    if (a === 'saqla') {
      const tur = ['maqsad', 'ish', 'qarz'].includes(b.tur) ? b.tur : '';
      if (!tur) throw xato('Tur noto‘g‘ri');
      let eski = null;
      if (b.id) { const s = await db.collection(YOZ).doc(str(b.id, 40)).get(); if (!s.exists || s.data().uid !== uid) throw xato('Yozuv topilmadi', 404); eski = s.data(); }
      const v = tozala(tur, b, eski);
      if (eski) { await db.collection(YOZ).doc(str(b.id, 40)).update(v); return javob(200, { ok: true, id: b.id, yozuv: Object.assign({ id: b.id }, eski, v) }); }
      v.uid = uid; v.yaratildi = Date.now();
      const r = await db.collection(YOZ).add(v);
      return javob(200, { ok: true, id: r.id, yozuv: Object.assign({ id: r.id }, v) });
    }
    if (a === 'belgi') {
      /* tez o'zgarishlar: bajarildi / qadam / bugun bajarildi (takroriy ish) */
      const ref = db.collection(YOZ).doc(str(b.id, 40));
      const s = await ref.get(); if (!s.exists || s.data().uid !== uid) throw xato('Yozuv topilmadi', 404);
      const x = s.data(), patch = { yangilandi: Date.now() };
      if (b.maydon === 'bajarildi') { patch.bajarildi = !!b.qiymat; if (patch.bajarildi && (!x.takror || x.takror === 'yoq')) patch.eslatmaAt = null; }
      else if (b.maydon === 'kun' && SANA.test(b.sana || '')) {
        const k = new Set(x.bajarilganKunlar || []); b.qiymat ? k.add(b.sana) : k.delete(b.sana);
        patch.bajarilganKunlar = [...k].sort().slice(-400);
      } else if (b.maydon === 'qadam') {
        const q = (x.qadamlar || []).slice(); const i = Number(b.i);
        if (q[i]) { q[i] = Object.assign({}, q[i], { ok: !!b.qiymat }); patch.qadamlar = q; }
      } else throw xato('Noma’lum belgi');
      await ref.update(patch);
      return javob(200, { ok: true, yozuv: Object.assign({ id: ref.id }, x, patch) });
    }
    if (a === 'tolov') {
      const ref = db.collection(YOZ).doc(str(b.id, 40));
      const s = await ref.get(); if (!s.exists || s.data().uid !== uid || s.data().tur !== 'qarz') throw xato('Qarz topilmadi', 404);
      const x = s.data(), summa = Math.round(son(b.summa) * 100) / 100;
      if (!(summa > 0)) throw xato('Summani kiriting');
      const tolovlar = (x.tolovlar || []).concat([{ summa, sana: SANA.test(b.sana || '') ? b.sana : new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10), izoh: str(b.izoh, 200) }]);
      const qoldiq = Math.max(0, Math.round((x.summa - tolovlar.reduce((a2, t) => a2 + t.summa, 0)) * 100) / 100);
      const patch = { tolovlar, qoldiq, yopildi: qoldiq <= 0, yangilandi: Date.now() };
      if (qoldiq <= 0) patch.eslatmaAt = null;
      await ref.update(patch);
      return javob(200, { ok: true, yozuv: Object.assign({ id: ref.id }, x, patch) });
    }
    if (a === 'ochir') {
      const ref = db.collection(YOZ).doc(str(b.id, 40));
      const s = await ref.get(); if (!s.exists || s.data().uid !== uid) throw xato('Yozuv topilmadi', 404);
      for (const r of (s.data().rasmlar || [])) { try { const rs = await db.collection(RASM).doc(r).get(); if (rs.exists && rs.data().uid === uid) await rs.ref.delete(); } catch (e) {} }
      await ref.delete();
      return javob(200, { ok: true });
    }
    if (a === 'rasm_yukla') {
      const data = String(b.data || '');
      if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(data)) throw xato('Rasm formati noto‘g‘ri');
      if (data.length > 480000) throw xato('Rasm juda katta (350 KB dan oshmasin)');
      const r = await db.collection(RASM).add({ uid, data, at: Date.now() });
      return javob(200, { ok: true, id: r.id });
    }
    if (a === 'rasm') {
      const s = await db.collection(RASM).doc(str(b.id, 40)).get();
      if (!s.exists || s.data().uid !== uid) throw xato('Rasm topilmadi', 404);
      return javob(200, { ok: true, data: s.data().data });
    }
    if (a === 'sozlama') {
      const v = { chatId: str(b.chatId, 30).replace(/[^\d-]/g, ''), kurs: Math.max(1, Math.round(son(b.kurs) || 12000)), ertalab: b.ertalab !== false, yangilandi: Date.now() };
      await db.collection(SOZ).doc(uid).set(v, { merge: true });
      return javob(200, { ok: true, sozlama: v });
    }
    if (a === 'sinov') {
      const { yubor } = require('./lib/rejaTg');
      const z = await db.collection(SOZ).doc(uid).get();
      const ok = await yubor((z.exists && z.data().chatId) || '', '✅ <b>Sinov xabari</b>\n\nMaqsad va ishlar eslatmalari shu chatga keladi.');
      return javob(200, { ok: !!ok, error: ok ? '' : 'Xabar ketmadi: bot tokeni yoki chat ID ni tekshiring (botga avval /start yozing)' });
    }
    throw xato('Noma’lum amal');
  } catch (e) {
    return javob(e.statusCode || 500, { ok: false, error: e.statusCode ? e.message : 'Xatolik — qayta urining' });
  }
};
exports._ichki = { tozala, tsh };
