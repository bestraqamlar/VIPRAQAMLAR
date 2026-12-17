/* ==================================================================
   V319 — KUN TARTIBI (soatma-soat kunlik reja) — admin panel bo'limi
   ------------------------------------------------------------------
   Har bir admin FAQAT o'zining kunlarini ko'radi (uid bo'yicha).
     kun_reja/{uid}_{sana}  — bloklar (soat oralig'i, nom, tur, bajarildi),
                              kunning 3 asosiy ishi, odatlar, kun xulosasi
     kun_sozlama/{uid}      — kun boshlanishi/tugashi, eslatmalar,
                              odatlar ro'yxati, shablonlar
   Telegram eslatmalari: reja-eslatma.js (har 5 daqiqada) — blok
   boshlanishidan oldin, ertalabki reja va kechki yakun.
   Kolleksiyalar faqat serverda (Firestore qoidalariga kiritilmaydi).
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

const KUN = 'kun_reja', SOZ = 'kun_sozlama';
const H = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
const javob = (k, o) => ({ statusCode: k, headers: H, body: JSON.stringify(o) });
const xato = (m, k) => Object.assign(new Error(m), { statusCode: k || 400 });
const str = (v, n) => String(v == null ? '' : v).replace(/[<>]/g, '').trim().slice(0, n);
const SANA = /^\d{4}-\d{2}-\d{2}$/, VAQT = /^([01]\d|2[0-3]):[0-5]\d$|^24:00$/, ID = /^[A-Za-z0-9_-]{1,24}$/;
const TURLAR = ['ish', 'sotuv', 'uchr', 'oqish', 'sport', 'oila', 'ibodat', 'dam'];
const daq = (v) => { const [h, m] = String(v).split(':').map(Number); return h * 60 + m; };
const tsh = (sana, v) => Date.parse(sana + 'T00:00:00+05:00') + daq(v) * 60000;
const bugun = (now) => new Date((now || Date.now()) + 5 * 3600000).toISOString().slice(0, 10);
const sanaQosh = (s, k) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + k); return d.toISOString().slice(0, 10); };

const STANDART = {
  boshSoat: 6, oxirSoat: 23, eslatmaDaq: 5, tg: true,
  ertalab: true, ertalabVaqt: '07:00', kechki: true, kechkiVaqt: '21:30',
  odatlar: [
    { id: 'sport', nom: 'Sport / badantarbiya' }, { id: 'kitob', nom: 'Kitob o‘qish — 20 daqiqa' },
    { id: 'suv', nom: '2 litr suv' }, { id: 'fokus', nom: 'Telefonsiz 1 soat chuqur ish' }
  ],
  shablonlar: [
    { id: 'ishkuni', nom: 'Ish kuni', kunlar: [1, 2, 3, 4, 5, 6], bloklar: [
      { b: '07:00', t: '07:30', nom: 'Sport', tur: 'sport' },
      { b: '08:30', t: '09:00', nom: 'Kun rejasini ko‘rib chiqish', tur: 'ish' },
      { b: '09:00', t: '12:00', nom: 'Sotuv: mijozlar va qo‘ng‘iroqlar', tur: 'sotuv' },
      { b: '12:00', t: '13:00', nom: 'Tushlik', tur: 'dam' },
      { b: '13:00', t: '15:00', nom: 'Uchrashuvlar', tur: 'uchr' },
      { b: '15:00', t: '17:00', nom: 'Raqamlar bazasi va buyurtmalar', tur: 'ish' },
      { b: '17:00', t: '18:00', nom: 'Reklama va kontent', tur: 'sotuv' },
      { b: '18:00', t: '18:15', nom: 'Kun xulosasi va ertangi reja', tur: 'ish' },
      { b: '19:00', t: '21:00', nom: 'Oila bilan', tur: 'oila' },
      { b: '21:30', t: '22:00', nom: 'Kitob', tur: 'oqish' }
    ] }
  ]
};

function sozTozala(b) {
  const s = {};
  s.boshSoat = Math.min(12, Math.max(0, Math.round(Number(b.boshSoat)))); if (!isFinite(s.boshSoat)) s.boshSoat = STANDART.boshSoat;
  s.oxirSoat = Math.min(24, Math.max(s.boshSoat + 6, Math.round(Number(b.oxirSoat)))); if (!isFinite(s.oxirSoat)) s.oxirSoat = STANDART.oxirSoat;
  s.eslatmaDaq = [0, 5, 10, 15, 30].includes(Number(b.eslatmaDaq)) ? Number(b.eslatmaDaq) : 5;
  s.tg = b.tg !== false; s.ertalab = b.ertalab !== false; s.kechki = b.kechki !== false;
  s.ertalabVaqt = VAQT.test(b.ertalabVaqt || '') && b.ertalabVaqt !== '24:00' ? b.ertalabVaqt : '07:00';
  s.kechkiVaqt = VAQT.test(b.kechkiVaqt || '') && b.kechkiVaqt !== '24:00' ? b.kechkiVaqt : '21:30';
  s.odatlar = (Array.isArray(b.odatlar) ? b.odatlar : []).slice(0, 12).map(o => ({ id: ID.test(o && o.id || '') ? o.id : '', nom: str(o && o.nom, 60) })).filter(o => o.id && o.nom);
  s.shablonlar = (Array.isArray(b.shablonlar) ? b.shablonlar : []).slice(0, 10).map(x => ({
    id: ID.test(x && x.id || '') ? x.id : '', nom: str(x && x.nom, 40),
    kunlar: (Array.isArray(x && x.kunlar) ? x.kunlar : []).map(Number).filter(n => n >= 0 && n <= 6).slice(0, 7),
    bloklar: bloklarTozala((x && x.bloklar) || [], []).map(k => ({ b: k.b, t: k.t, nom: k.nom, tur: k.tur }))
  })).filter(x => x.id && x.nom);
  return s;
}

function bloklarTozala(arr, eski) {
  const eM = {}; (eski || []).forEach(k => { eM[k.id] = k; });
  let n = 0;
  return (Array.isArray(arr) ? arr : []).slice(0, 60).map(k => {
    k = k || {};
    const b = VAQT.test(k.b || '') && k.b !== '24:00' ? k.b : '', t = VAQT.test(k.t || '') ? k.t : '';
    if (!b || !t || daq(t) <= daq(b)) return null;
    const nom = str(k.nom, 120); if (!nom) return null;
    const id = ID.test(k.id || '') ? k.id : 'b' + Date.now().toString(36) + (n++);
    const v = { id, b, t, nom, tur: TURLAR.includes(k.tur) ? k.tur : 'ish', izoh: str(k.izoh, 500), ok: !!k.ok, muhim: !!k.muhim };
    if (ID.test(k.ishId || '') || /^[A-Za-z0-9]{1,40}$/.test(k.ishId || '')) v.ishId = String(k.ishId).slice(0, 40);
    /* eslatma yuborilganmi — server belgisi; vaqt o'zgarsa qayta yuboriladi */
    const e = eM[id]; v.es = !!(e && e.es && e.b === b);
    return v;
  }).filter(Boolean).sort((a, c) => daq(a.b) - daq(c.b));
}

/* Keyingi Telegram eslatmasi qachon — reja-eslatma.js shu maydon bo'yicha qidiradi */
function keyingi(sana, bloklar, soz, now) {
  if (!soz || soz.tg === false || !soz.eslatmaDaq) return null;
  now = now || Date.now();
  let min = null;
  (bloklar || []).forEach(k => {
    if (k.ok || k.es) return;
    const bosh = tsh(sana, k.b);
    if (bosh < now - 5 * 60000) return;
    const at = bosh - soz.eslatmaDaq * 60000;
    if (min === null || at < min) min = at;
  });
  return min;
}

async function sozOl(uid) {
  const s = await db.collection(SOZ).doc(uid).get();
  return s.exists ? Object.assign({}, STANDART, s.data()) : Object.assign({}, STANDART);
}
const kunId = (uid, sana) => uid.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80) + '_' + sana;
const kunChiq = (x) => x ? { sana: x.sana, bloklar: x.bloklar || [], top3: x.top3 || [], odat: x.odat || {}, xulosa: x.xulosa || {}, yangilandi: x.yangilandi || 0 } : null;

async function kunlarOl(uid, sanalar) {
  const ss = [...new Set((Array.isArray(sanalar) ? sanalar : []).filter(s => SANA.test(s)))].slice(0, 100);
  if (!ss.length) return {};
  const docs = await db.getAll(...ss.map(s => db.collection(KUN).doc(kunId(uid, s))));
  const r = {};
  docs.forEach((d, i) => { if (d.exists) r[ss[i]] = kunChiq(d.data()); });
  return r;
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
    if (a === 'boshla') {
      const [soz, kunlar, z] = await Promise.all([sozOl(uid), kunlarOl(uid, b.sanalar), db.collection('reja_sozlama').doc(uid).get()]);
      const chat = !!((z.exists && z.data().chatId) || process.env.PERSONAL_BOT_CHAT_ID || process.env.TELEGRAM_CHAT_ID);
      return javob(200, { ok: true, soz, kunlar, tgBor: chat, bugun: bugun() });
    }
    if (a === 'kunlar') return javob(200, { ok: true, kunlar: await kunlarOl(uid, b.sanalar) });
    if (a === 'kun_saqla') {
      const sana = String(b.sana || '');
      if (!SANA.test(sana)) throw xato('Sana noto‘g‘ri');
      const ref = db.collection(KUN).doc(kunId(uid, sana));
      const [s, soz] = await Promise.all([ref.get(), sozOl(uid)]);
      const eski = s.exists ? s.data() : {};
      const q = b.qism || {}, v = { uid, sana, yangilandi: Date.now() };
      if ('bloklar' in q) v.bloklar = bloklarTozala(q.bloklar, eski.bloklar);
      if ('top3' in q) v.top3 = (Array.isArray(q.top3) ? q.top3 : []).slice(0, 3).map(x => ({ t: str(x && x.t, 120), ok: !!(x && x.ok) }));
      if ('odat' in q) { const o = {}; Object.keys(q.odat || {}).slice(0, 20).forEach(k => { if (ID.test(k) && q.odat[k]) o[k] = true; }); v.odat = o; }
      if ('xulosa' in q) {
        const x = q.xulosa || {}, r5 = (n) => Math.min(5, Math.max(0, Math.round(Number(n) || 0)));
        v.xulosa = { kayfiyat: r5(x.kayfiyat), energiya: r5(x.energiya), yaxshi: str(x.yaxshi, 600), saboq: str(x.saboq, 600), ertaga: str(x.ertaga, 600) };
      }
      const bloklar = v.bloklar || eski.bloklar || [];
      v.keyingiEslatma = keyingi(sana, bloklar, soz);
      await ref.set(v, { merge: true });
      return javob(200, { ok: true, kun: kunChiq(Object.assign({}, eski, v)) });
    }
    if (a === 'soz_saqla') {
      const v = sozTozala(b.soz || {});
      v.yangilandi = Date.now();
      await db.collection(SOZ).doc(uid).set(v, { merge: true });
      /* eslatma vaqti o'zgargan bo'lishi mumkin — bugundan 14 kun oldinga qayta hisoblaymiz */
      const kun0 = bugun(), ss = Array.from({ length: 15 }, (_, i) => sanaQosh(kun0, i));
      const docs = await db.getAll(...ss.map(s => db.collection(KUN).doc(kunId(uid, s))));
      const soz = Object.assign({}, STANDART, v);
      await Promise.all(docs.map((d, i) => d.exists ? d.ref.update({ keyingiEslatma: keyingi(ss[i], d.data().bloklar, soz) }) : null));
      return javob(200, { ok: true, soz });
    }
    if (a === 'sinov') {
      const { yubor } = require('./lib/rejaTg');
      const z = await db.collection('reja_sozlama').doc(uid).get();
      const ok = await yubor((z.exists && z.data().chatId) || '', '✅ <b>Kun tartibi</b>\n\nBlok eslatmalari, ertalabki reja va kechki yakun shu chatga keladi.');
      return javob(200, { ok: !!ok, error: ok ? '' : 'Xabar ketmadi: «Maqsad va ishlar» → Sozlamalar da Telegram chat ID ni tekshiring (botga avval /start yozing)' });
    }
    throw xato('Noma’lum amal');
  } catch (e) {
    return javob(e.statusCode || 500, { ok: false, error: e.statusCode ? e.message : 'Xatolik — qayta urining' });
  }
};
exports._ichki = { bloklarTozala, keyingi, sozTozala, tsh, kunId, STANDART };
