/* ==================================================================
   V286 — VIP AUKSION (ochiq elektron auksion, davlat auksioni uslubida)
   ------------------------------------------------------------------
   OMMAVIY (GET):
     ?r=royxat          — faol / rejadagi / yaqinda yakunlangan lotlar
     ?r=lot&id=…        — bitta lot + oxirgi 40 ta stavka
     (2 soniyalik kesh — ko'p odam kuzatsa ham baza "yeyilmaydi")
   MIJOZ (POST, kabinet tokeni — telefon Telegram orqali tasdiqlangan):
     men        — ishtirokchi holati (kutish / tasdiq / rad)
     royxatdan  — to'liq ma'lumot: F.I.Sh., pasport, JSHSHIR, tug'ilgan
                  sana, manzil + qoidalarga rozilik → admin tasdiqlaydi
     stavka     — { id, narx }: faqat TASDIQLANGAN ishtirokchi
   ADMIN (POST, Bearer, "numbers" ruxsati):
     adm_royxat, adm_lot_saqla, adm_lot_bekor, adm_ishtirokchilar, adm_tasdiq
   QOIDALAR (server majburlaydi):
     * stavka = AYNAN keyingi narx (joriy + 15%, birinchisi = boshlang'ich narx);
     * yetakchi o'z stavkasini oshira olmaydi;
     * oxirgi 2 daqiqada stavka tushsa — tugash vaqti 2 daqiqaga uzayadi
       (so'nggi soniyadagi "o'g'irlash"ga qarshi);
     * stavka tranzaksiyada — ikki kishi bir vaqtda bir xil narx qo'ya olmaydi;
     * muddat tugagach lot o'zi yopiladi (o'qilganda yoki bot-isitish
       jadvalida, 4 daqiqa ichida), g'olib va admin xabardor qilinadi.
   Ma'lumotlar server-only: auksion_lotlar, auksion_ishtirokchi (qoidalarda yopiq).
   ================================================================== */
const admin = require('firebase-admin');
const crypto = require('crypto');
const { kabinetToken } = require('./lib/kabinetToken');

let ULANISH_XATOSI = null;
if (!admin.apps.length) {
  try {
    admin.initializeApp({ credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID, clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n') }) });
  } catch (e) { ULANISH_XATOSI = (e && e.message) || 'xato'; }
}
const db = !ULANISH_XATOSI && admin.apps.length ? admin.firestore() : null;
try { if (db) db.settings({ preferRest: true }); } catch (e) {}

const LOT = 'auksion_lotlar', ISH = 'auksion_ishtirokchi';
const UZAYTIR = 2 * 60000, MIN_DAVOM = 10 * 60000, MAX_DAVOM = 14 * 86400000;
const H = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
const javob = (kod, obj, h) => ({ statusCode: kod, headers: Object.assign({}, H, h || {}), body: JSON.stringify(obj) });
const xato = (kod, m) => javob(kod, { ok: false, error: m });
const p2 = (n) => String(n).padStart(2, '0');
const son = (n) => Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const sanaVaqt = (ts) => { const d = new Date(Number(ts) + 5 * 3600000); return p2(d.getUTCDate()) + '.' + p2(d.getUTCMonth() + 1) + '.' + d.getUTCFullYear() + ' ' + p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()); };
const raqamKor = (d9) => { const s = String(d9 || ''); return s.length === 9 ? '+998 ' + s.slice(0, 2) + ' ' + s.slice(2, 5) + '-' + s.slice(5, 7) + '-' + s.slice(7) : s; };

/* holat vaqtdan hisoblanadi (yozuvsiz) */
function holat(l, now) {
  if (l.holat === 'bekor' || l.holat === 'yakunlandi') return l.holat;
  if (now < l.boshlanish) return 'rejada';
  if (now < l.tugash) return 'faol';
  return 'yopilmoqda';
}
/* V287: keyingi narx AVTOMATIK — joriy narx + foiz (odatiy 15%),
   1 000 so'mga yaxlitlanadi. Birinchi stavka = boshlang'ich narx.
   Mijoz narx YOZMAYDI — tugmada aniq qancha taklif qilayotgani turadi. */
const FOIZ = 15;
const lotFoiz = (l) => (Number(l.foiz) >= 1 && Number(l.foiz) <= 100) ? Number(l.foiz) : FOIZ;
const keyingi = (l) => l.stavkaSoni ? Math.ceil(l.joriy * (1 + lotFoiz(l) / 100) / 1000) * 1000 : l.boshNarx;
function ommaviy(id, l, now) {
  return { id, raqam: raqamKor(l.d9), d9: l.d9, operator: l.operator || '', tavsif: l.tavsif || '', rasm: l.rasm || '',
    boshNarx: l.boshNarx, qadam: l.qadam, joriy: l.joriy || 0, stavkaSoni: l.stavkaSoni || 0, ishtirokchiSoni: (l.ishtirokchilar || []).length,
    boshlanish: l.boshlanish, tugash: l.tugash, uzaytirildi: l.uzaytirildi || 0, holat: holat(l, now),
    kodlar: (l.ishtirokchilar || []).slice(-40), onlayn: 0,
    keyingi: keyingi(l), foiz: lotFoiz(l), hudud: l.hudud || 'Toshkent sh.', oxirgiAt: l.oxirgiAt || 0,
    yetakchi: l.yetakchiKod || '', natija: l.natija ? { narx: l.natija.narx, kod: l.natija.kod, at: l.natija.at } : null };
}

/* ---------- Telegram ---------- */
async function tgYubor(token, chatId, matn, kb) {
  if (!token || !chatId) return false;
  try {
    const body = { chat_id: chatId, text: matn, parse_mode: 'HTML', disable_web_page_preview: true };
    if (kb) body.reply_markup = kb;
    const r = await Promise.race([fetch('https://api.telegram.org/bot' + token + '/sendMessage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), new Promise((_, rej) => setTimeout(() => rej(new Error('vaqt')), 4000))]);
    return !!(await r.json()).ok;
  } catch (e) { return false; }
}
const adminga = (matn) => tgYubor(process.env.TELEGRAM_BOT_TOKEN, process.env.TELEGRAM_CHAT_ID, matn);
async function mijozga(tel9, matn) {
  try {
    const s = await db.collection('kabinet_chatids').doc(String(tel9)).get();
    const chat = s.exists && s.data().chatId;
    const sayt = process.env.URL || 'https://vipraqamlar.uz';
    return chat ? tgYubor(process.env.CUSTOMER_BOT_TOKEN, chat, matn, { inline_keyboard: [[{ text: '🔨 Auksionni ochish', web_app: { url: sayt + '/#/auksion' } }]] }) : false;
  } catch (e) { return false; }
}

/* ---------- yopish (muddat tugaganda) ---------- */
async function yopish(id) {
  const ref = db.collection(LOT).doc(id);
  let natija = null;
  await db.runTransaction(async (t) => {
    const s = await t.get(ref); if (!s.exists) return;
    const l = s.data(), now = Date.now();
    if (holat(l, now) !== 'yopilmoqda') return;
    const n = l.yetakchiTel ? { narx: l.joriy, kod: l.yetakchiKod, tel: l.yetakchiTel, at: now } : { narx: 0, kod: '', at: now, sotilmadi: true };
    t.update(ref, { holat: 'yakunlandi', natija: n });
    natija = Object.assign({ d9: l.d9 }, n);
  });
  if (natija) {
    await Promise.allSettled([
      adminga('🔨 <b>Auksion yakunlandi</b>\n\n📱 ' + raqamKor(natija.d9) + '\n' + (natija.sotilmadi ? '❌ Stavka bo‘lmadi — sotilmadi' : '🏆 G‘olib: <b>' + natija.kod + '</b> · +998' + natija.tel + '\n💰 Narx: <b>' + son(natija.narx) + ' so‘m</b>\n\n24 soat ichida g‘olib bilan bog‘laning.')),
      natija.tel ? mijozga(natija.tel, '🏆 <b>Tabriklaymiz! Siz auksion g‘olibisiz.</b>\n\n📱 ' + raqamKor(natija.d9) + '\n💰 Yakuniy narx: <b>' + son(natija.narx) + ' so‘m</b>\n\nOperatorimiz siz bilan bog‘lanadi. Qoidaga ko‘ra to‘lov 24 soat ichida amalga oshiriladi.') : null
    ]);
  }
  return natija;
}
async function muddatiOtganlarniYop() {
  const now = Date.now();
  const snap = await db.collection(LOT).where('tugash', '<', now).limit(30).get();
  const kerak = snap.docs.filter(d => holat(d.data(), now) === 'yopilmoqda');
  for (const d of kerak) await yopish(d.id);
  return kerak.length;
}

/* ---------- V295: JONLI KUZATUVCHILAR (hozir auksionni ko'rib turganlar) ----------
   Har bir ochiq sahifa 20 soniyada bir "ping" yuboradi (sid — tasodifiy
   brauzer belgisi, shaxsiy ma'lumot emas). Oxirgi 45 soniyada ping
   yuborganlar — "onlayn". */
const ONL = 'auksion_onlayn', ONL_OYNA = 45000;
let ONL_KESH = { at: 0, v: null };
async function onlaynOl() {
  if (ONL_KESH.v && Date.now() - ONL_KESH.at < 3000) return ONL_KESH.v;
  const chegara = Date.now() - ONL_OYNA;
  const snap = await db.collection(ONL).where('at', '>=', chegara).limit(2000).get();
  const lot = {}, tellar = new Set(); let jami = 0;
  snap.docs.forEach(d => { const x = d.data(); jami++; if (x.lot) lot[x.lot] = (lot[x.lot] || 0) + 1; if (x.tel) tellar.add(x.tel); });
  ONL_KESH = { at: Date.now(), v: { jami, lot, tellar: [...tellar] } };
  return ONL_KESH.v;
}
async function ping(b, tel) {
  const sid = String(b.sid || '').toLowerCase();
  if (!/^[a-z0-9]{8,32}$/.test(sid)) return;
  const lot = /^[\w-]{1,40}$/.test(String(b.lot || '')) ? String(b.lot) : '';
  await db.collection(ONL).doc(sid).set({ at: Date.now(), lot, tel: tel || '' });
  /* eski yozuvlarni vaqti-vaqti bilan tozalash */
  if (Math.random() < 0.02) {
    try { const eski = await db.collection(ONL).where('at', '<', Date.now() - 3600000).limit(200).get(); for (const d of eski.docs) await d.ref.delete(); } catch (e) {}
  }
}
function statistika(lotlar, onl) {
  const kodlar = new Set(); let stavka = 0;
  lotlar.forEach(l => { if (l.holat !== 'yakunlandi') { (l.kodlar || []).forEach(k => kodlar.add(k)); stavka += l.stavkaSoni || 0; } l.onlayn = onl.lot[l.id] || 0; });
  return { jonli: lotlar.filter(l => l.holat === 'faol' || l.holat === 'yopilmoqda').length, rejada: lotlar.filter(l => l.holat === 'rejada').length,
    yakunlangan: lotlar.filter(l => l.holat === 'yakunlandi').length, ishtirokchi: kodlar.size, stavka, onlayn: onl.jami };
}

/* ---------- ommaviy o'qish (qisqa kesh) ---------- */
let KESH = { r: null, at: 0 }; const LOT_KESH = new Map();
async function royxat() {
  if (KESH.r && Date.now() - KESH.at < 800) return KESH.r;
  const now = Date.now();
  const snap = await db.collection(LOT).where('tugash', '>', now - 7 * 86400000).limit(60).get();
  let yop = false;
  const l = snap.docs.map(d => { const x = d.data(); if (holat(x, now) === 'yopilmoqda') yop = true; return ommaviy(d.id, x, now); })
    .filter(x => x.holat !== 'bekor')
    .sort((a, b) => ({ faol: 0, yopilmoqda: 0, rejada: 1, yakunlandi: 2 }[a.holat] - { faol: 0, yopilmoqda: 0, rejada: 1, yakunlandi: 2 }[b.holat]) || (a.holat === 'yakunlandi' ? b.tugash - a.tugash : a.tugash - b.tugash));
  if (yop) { await muddatiOtganlarniYop(); KESH = { r: null, at: 0 }; return royxat(); }
  KESH = { r: l, at: Date.now() };
  return l;
}
async function lotOl(id) {
  const k = LOT_KESH.get(id);
  if (k && Date.now() - k.at < 600) return k.v;
  const ref = db.collection(LOT).doc(id);
  let s = await ref.get();
  if (!s.exists) return null;
  if (holat(s.data(), Date.now()) === 'yopilmoqda') { await yopish(id); s = await ref.get(); }
  const st = await ref.collection('stavkalar').orderBy('at', 'desc').limit(40).get();
  const v = Object.assign(ommaviy(id, s.data(), Date.now()), { stavkalar: st.docs.map(x => ({ narx: x.data().narx, kod: x.data().kod, at: x.data().at })) });
  LOT_KESH.set(id, { at: Date.now(), v }); if (LOT_KESH.size > 200) LOT_KESH.clear();
  return v;
}

/* ---------- ishtirokchi ---------- */
const PASPORT = /^[A-Z]{2}\d{7}$/, JSHSHIR = /^[3-6]\d{13}$/, HARF = /\p{L}[\s\S]*\p{L}/u;
async function royxatdan(tel, b) {
  const fish = String(b.fish || '').trim().replace(/\s+/g, ' ').slice(0, 120);
  const pasport = String(b.pasport || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const jshshir = String(b.jshshir || '').replace(/\D/g, '');
  const tugilgan = String(b.tugilgan || '').slice(0, 10);
  const manzil = String(b.manzil || '').trim().slice(0, 300);
  if (fish.split(' ').length < 2 || !HARF.test(fish) || /[<>]/.test(fish)) return 'Familiya, ism va otasining ismini to‘liq yozing';
  if (!PASPORT.test(pasport)) return 'Pasport seriyasi va raqami: 2 ta harf + 7 ta raqam (AB1234567)';
  if (!JSHSHIR.test(jshshir)) return 'JSHSHIR — 14 xonali raqam (pasportdagi shaxsiy raqam)';
  const t = Date.parse(tugilgan + 'T00:00:00Z');
  if (!t) return 'Tug‘ilgan sanani kiriting';
  const yosh = (Date.now() - t) / (365.25 * 86400000);
  if (yosh < 18) return 'Auksionda faqat 18 yoshdan katta shaxslar qatnasha oladi';
  if (yosh > 100) return 'Tug‘ilgan sana noto‘g‘ri';
  if (manzil.length < 8 || !HARF.test(manzil)) return 'Doimiy yashash manzilini to‘liq yozing';
  if (b.oferta !== true) return 'Auksion qoidalariga rozilik bildiring';
  const ref = db.collection(ISH).doc(tel);
  const eski = await ref.get();
  if (eski.exists && eski.data().holat === 'tasdiq') return 'Siz allaqachon tasdiqlangan ishtirokchisiz';
  /* bitta pasport — bitta ishtirokchi */
  const bir = await db.collection(ISH).where('pasport', '==', pasport).limit(2).get();
  if (bir.docs.some(d => d.id !== tel)) return 'Bu pasport bilan boshqa telefon raqamidan ro‘yxatdan o‘tilgan';
  let kod = eski.exists ? eski.data().kod : '';
  if (!kod) {
    const sref = db.collection('auksion_meta').doc('sanoq');
    await db.runTransaction(async (tx) => { const s = await tx.get(sref); const n = ((s.exists && s.data().n) || 0) + 1; tx.set(sref, { n }, { merge: true }); kod = 'A-' + String(n).padStart(4, '0'); });
  }
  await ref.set({ kod, fish, pasport, jshshir, tugilgan, manzil, tel, holat: 'kutish', sabab: admin.firestore.FieldValue.delete(), at: Date.now(), ofertaAt: Date.now() }, { merge: true });
  await adminga('🧾 <b>Auksionga yangi ariza</b> (stavka qo‘yishi mumkin — tekshiring)\n\n👤 ' + fish.replace(/[<>&]/g, '') + '\n📞 +998' + tel + '\n🆔 ' + kod + '\n\nAdmin panel → VIP Auksion → Ishtirokchilar bo‘limida tasdiqlang.');
  return null;
}
function ishOmma(d) { return d ? { kod: d.kod, holat: d.holat, sabab: d.sabab || '', fish: d.fish, tel: d.tel } : null; }

/* ---------- stavka ---------- */
const OXIRGI_STAVKA = new Map();
async function stavka(tel, b) {
  const id = String(b.id || '').slice(0, 40), narx = Math.round(Number(b.narx) || 0);
  if (!id || !(narx > 0)) return { e: 'Stavka noto‘g‘ri' };
  const o = OXIRGI_STAVKA.get(tel); if (o && Date.now() - o < 1500) return { e: 'Juda tez — bir soniya kuting' };
  OXIRGI_STAVKA.set(tel, Date.now()); if (OXIRGI_STAVKA.size > 5000) OXIRGI_STAVKA.clear();
  const ish = await db.collection(ISH).doc(tel).get();
  /* V290: ro'yxatdan o'tgan zahoti (tekshiruv davomida ham) stavka qo'yish mumkin;
     admin rad etsa — stavkalari bekor qilinadi (pastda: stavkalariniBekor) */
  if (!ish.exists) return { e: 'Stavka qo‘yish uchun avval ishtirokchi sifatida ro‘yxatdan o‘ting' };
  if (ish.data().holat === 'rad') return { e: 'Ma’lumotlaringiz tasdiqlanmadi — tuzatib qayta yuboring' };
  if (ish.data().holat !== 'tasdiq' && ish.data().holat !== 'kutish') return { e: 'Stavka qo‘yib bo‘lmaydi' };
  const kod = ish.data().kod;
  const ref = db.collection(LOT).doc(id);
  let oldingi = null, lot = null;
  try {
    await db.runTransaction(async (t) => {
      const s = await t.get(ref); if (!s.exists) throw new Error('Lot topilmadi');
      const l = s.data(), now = Date.now();
      const h = holat(l, now);
      if (h === 'rejada') throw new Error('Auksion hali boshlanmagan');
      if (h !== 'faol') throw new Error('Auksion yakunlangan');
      if (l.yetakchiTel === tel) throw new Error('Siz allaqachon yetakchisiz — boshqalar oshirishini kuting');
      /* narx faqat AYNAN keyingi narx bo'lsa qabul qilinadi: shu orada
         boshqa ishtirokchi stavka qo'ygan bo'lsa — mijoz yangi narxni ko'radi */
      const kerak = keyingi(l);
      if (narx !== kerak) throw Object.assign(new Error('Narx yangilandi — boshqa ishtirokchi oldinroq taklif berdi. Yangi narx: ' + son(kerak) + ' so‘m'), { yangilandi: true });
      const patch = { joriy: narx, stavkaSoni: (l.stavkaSoni || 0) + 1, yetakchiTel: tel, yetakchiKod: kod, oxirgiAt: now };
      const ishtirok = Array.isArray(l.ishtirokchilar) ? l.ishtirokchilar : [];
      if (!ishtirok.includes(kod)) patch.ishtirokchilar = ishtirok.concat([kod]);
      if (l.tugash - now < UZAYTIR) { patch.tugash = now + UZAYTIR; patch.uzaytirildi = (l.uzaytirildi || 0) + 1; }
      t.update(ref, patch);
      t.set(ref.collection('stavkalar').doc(), { narx, kod, tel, at: now });
      oldingi = l.yetakchiTel && l.yetakchiTel !== tel ? { tel: l.yetakchiTel } : null;
      lot = Object.assign({}, l, patch);
    });
  } catch (e) { LOT_KESH.delete(id); return { e: e.message || 'Stavka qabul qilinmadi', yangilandi: !!e.yangilandi, lot: e.yangilandi ? await lotOl(id) : null }; }
  LOT_KESH.delete(id); KESH = { r: null, at: 0 };
  if (oldingi) await mijozga(oldingi.tel, '⚡ <b>Stavkangizdan oshirildi!</b>\n\n📱 ' + raqamKor(lot.d9) + '\n💰 Yangi narx: <b>' + son(narx) + ' so‘m</b>\n⏱ Tugashi: ' + sanaVaqt(lot.tugash) + '\n\nYetakchilikni qaytarish uchun auksionni oching.');
  return { lot: await lotOl(id) };
}

/* V290: rad etilgan ishtirokchining FAOL lotlardagi stavkalari bekor qilinadi:
   narx va yetakchi qolgan stavkalardan qayta hisoblanadi. */
async function stavkalariniBekor(kod) {
  const now = Date.now(), natija = [];
  const snap = await db.collection(LOT).where('tugash', '>', now).limit(60).get();
  for (const d of snap.docs) {
    const l = d.data();
    if (!['faol', 'rejada'].includes(holat(l, now)) || !(l.ishtirokchilar || []).includes(kod)) continue;
    const ref = db.collection(LOT).doc(d.id);
    const st = await ref.collection('stavkalar').get();
    const qolgan = st.docs.map(x => Object.assign({ ref: x.ref }, x.data())).filter(x => x.kod !== kod).sort((a, b) => a.at - b.at);
    for (const x of st.docs) if (x.data().kod === kod) await x.ref.delete();
    const oxirgi = qolgan[qolgan.length - 1];
    const eskiYetakchi = l.yetakchiKod;
    await ref.update({
      joriy: oxirgi ? oxirgi.narx : 0, stavkaSoni: qolgan.length,
      yetakchiTel: oxirgi ? oxirgi.tel : admin.firestore.FieldValue.delete(), yetakchiKod: oxirgi ? oxirgi.kod : admin.firestore.FieldValue.delete(),
      ishtirokchilar: (l.ishtirokchilar || []).filter(k => k !== kod)
    });
    LOT_KESH.delete(d.id);
    natija.push(d.id);
    if (oxirgi && eskiYetakchi === kod && oxirgi.tel) await mijozga(oxirgi.tel, '👑 <b>Siz yana yetakchisiz!</b>\n\n📱 ' + raqamKor(l.d9) + '\n💰 Narx: <b>' + son(oxirgi.narx) + ' so‘m</b>\n\nSizdan oshirgan ishtirokchining stavkasi bekor qilindi.');
  }
  KESH = { r: null, at: 0 };
  return natija;
}

/* ---------- admin ---------- */
async function adminAmal(event, b) {
  const { requireAdmin } = require('./lib/adminAuth');
  const decoded = await requireAdmin(event, { feature: 'numbers' });
  const kim = decoded.email || decoded.uid;
  const now = Date.now();
  if (b.action === 'adm_royxat') {
    await muddatiOtganlarniYop();
    const [snap, onl, ishS] = await Promise.all([
      db.collection(LOT).orderBy('tugash', 'desc').limit(100).get(),
      onlaynOl().catch(() => ({ jami: 0, lot: {}, tellar: [] })),
      db.collection(ISH).limit(2000).get()
    ]);
    const kimKod = {}; ishS.docs.forEach(d => { const x = d.data(); if (x.kod) kimKod[x.kod] = { kod: x.kod, fish: x.fish || '', tel: x.tel || d.id, holat: x.holat || '' }; });
    const lotlar = [];
    for (const d of snap.docs) {
      const x = d.data(), o = Object.assign(ommaviy(d.id, x, now), { yetakchiTel: x.yetakchiTel || '', natija: x.natija || null, kim: x.kim || '', onlayn: onl.lot[d.id] || 0 });
      /* faol/rejadagi lotlar: kim qancha taklif bergani */
      if (o.holat === 'faol' || o.holat === 'rejada' || o.holat === 'yopilmoqda') {
        const st = await db.collection(LOT).doc(d.id).collection('stavkalar').orderBy('at', 'desc').limit(200).get();
        const eng = {};
        st.docs.forEach(s => { const y = s.data(); if (!eng[y.kod] || y.narx > eng[y.kod].narx) eng[y.kod] = { narx: y.narx, at: y.at, soni: 0 }; eng[y.kod].soni++; });
        o.qatnashchilar = (x.ishtirokchilar || []).map(k => Object.assign({ kod: k }, kimKod[k] || {}, eng[k] || { narx: 0, soni: 0 })).sort((a, b) => b.narx - a.narx);
        o.oxirgi = st.docs.slice(0, 8).map(s => { const y = s.data(); return { kod: y.kod, narx: y.narx, at: y.at, fish: (kimKod[y.kod] || {}).fish || '' }; });
      }
      lotlar.push(o);
    }
    return { lotlar, stat: statistika(lotlar.filter(l => l.holat !== 'bekor'), onl), onlaynIshtirokchi: onl.tellar.length, now };
  }
  if (b.action === 'adm_lot_saqla') {
    const d9 = String(b.raqam || '').replace(/\D/g, '').slice(-9);
    if (d9.length !== 9) throw Object.assign(new Error('Raqamni to‘liq yozing (9 xona)'), { statusCode: 400 });
    const boshNarx = Math.round(Number(b.boshNarx) || 0), foiz = b.foiz == null || b.foiz === '' ? FOIZ : Math.round(Number(b.foiz));
    const qadam = Math.ceil(boshNarx * foiz / 100 / 1000) * 1000;
    const boshlanish = Number(b.boshlanish) || 0, tugash = Number(b.tugash) || 0;
    if (!(boshNarx >= 1000)) throw Object.assign(new Error('Boshlang‘ich narxni kiriting'), { statusCode: 400 });
    if (!(foiz >= 1 && foiz <= 100)) throw Object.assign(new Error('Oshish foizi 1–100% oralig‘ida bo‘lsin'), { statusCode: 400 });
    if (!(tugash - boshlanish >= MIN_DAVOM && tugash - boshlanish <= MAX_DAVOM)) throw Object.assign(new Error('Davomiyligi 10 daqiqadan 14 kungacha'), { statusCode: 400 });
    if (!(tugash > now)) throw Object.assign(new Error('Tugash vaqti kelajakda bo‘lsin'), { statusCode: 400 });
    const data = { d9, operator: String(b.operator || '').slice(0, 20), tavsif: String(b.tavsif || '').trim().slice(0, 300), hudud: String(b.hudud || 'Toshkent sh.').trim().slice(0, 40), boshNarx, qadam, foiz, boshlanish, tugash, numberId: String(b.numberId || '').slice(0, 80) };
    if (b.id) {
      const ref = db.collection(LOT).doc(String(b.id));
      const s = await ref.get(); if (!s.exists) throw Object.assign(new Error('Lot topilmadi'), { statusCode: 404 });
      if (s.data().stavkaSoni) throw Object.assign(new Error('Stavka qo‘yilgan lotni o‘zgartirib bo‘lmaydi (faqat bekor qilish)'), { statusCode: 409 });
      await ref.update(Object.assign(data, { ozgardi: now, ozgartirdi: kim }));
      KESH = { r: null, at: 0 }; LOT_KESH.delete(String(b.id));
      return { id: b.id };
    }
    const ref = await db.collection(LOT).add(Object.assign(data, { joriy: 0, stavkaSoni: 0, ishtirokchilar: [], holat: 'reja', yaratildi: now, kim }));
    KESH = { r: null, at: 0 };
    await adminga('🔨 <b>Yangi auksion lot</b>\n\n📱 ' + raqamKor(d9) + '\n💰 Boshlang‘ich: ' + son(boshNarx) + ' so‘m · har stavka +' + foiz + '%' + '\n🕐 ' + sanaVaqt(boshlanish) + ' — ' + sanaVaqt(tugash));
    return { id: ref.id };
  }
  if (b.action === 'adm_lot_bekor') {
    const ref = db.collection(LOT).doc(String(b.id || ''));
    await ref.update({ holat: 'bekor', bekorAt: now, bekorKim: kim, bekorSabab: String(b.sabab || '').slice(0, 200) });
    KESH = { r: null, at: 0 }; LOT_KESH.delete(String(b.id));
    return {};
  }
  if (b.action === 'adm_ishtirokchilar') {
    const snap = await db.collection(ISH).orderBy('at', 'desc').limit(300).get();
    return { royxat: snap.docs.map(d => Object.assign({ id: d.id }, d.data())) };
  }
  if (b.action === 'adm_tasdiq') {
    const tel = String(b.tel || '').replace(/\D/g, '').slice(-9);
    const h = b.holat === 'tasdiq' ? 'tasdiq' : 'rad';
    const ref = db.collection(ISH).doc(tel);
    const s = await ref.get(); if (!s.exists) throw Object.assign(new Error('Ishtirokchi topilmadi'), { statusCode: 404 });
    await ref.update({ holat: h, sabab: h === 'rad' ? String(b.sabab || 'Ma’lumotlar tasdiqlanmadi').slice(0, 200) : admin.firestore.FieldValue.delete(), tasdiqAt: now, tasdiqKim: kim });
    const bekorLot = h === 'rad' && s.data().kod ? await stavkalariniBekor(s.data().kod) : [];
    await mijozga(tel, h === 'tasdiq'
      ? '✅ <b>Auksion ishtirokchisi sifatida tasdiqlandingiz!</b>\n\nSizning raqamingiz: <b>' + s.data().kod + '</b>\nEndi VIP raqamlar auksionida stavka qo‘yishingiz mumkin.'
      : '❌ <b>Auksionga arizangiz tasdiqlanmadi.</b>\nSabab: ' + String(b.sabab || 'ma’lumotlar tasdiqlanmadi').replace(/[<>&]/g, '') + (bekorLot.length ? '\nFaol auksionlardagi stavkalaringiz bekor qilindi.' : '') + '\n\nMa’lumotlarni tuzatib qayta yuborishingiz mumkin.');
    return { bekorLot: bekorLot.length };
  }
  throw Object.assign(new Error('Noma’lum amal'), { statusCode: 400 });
}

exports.handler = async function (event) {
  if (!db) return xato(503, 'Server vaqtincha ishlamayapti');
  const h = event.headers || {};
  /* bot-isitish: funksiya iliq turadi va muddati o'tgan lotlar yopiladi */
  if (h['x-isitish'] || h['X-Isitish']) { try { await muddatiOtganlarniYop(); } catch (e) {} return javob(200, { ok: true }); }
  try {
    if (event.httpMethod === 'GET') {
      const q = event.queryStringParameters || {};
      const kesh = { 'Cache-Control': 'public, max-age=0', 'Netlify-CDN-Cache-Control': 'public, s-maxage=1, stale-while-revalidate=2' };
      if (q.r === 'lot') {
        const v = await lotOl(String(q.id || '').slice(0, 40));
        if (!v) return xato(404, 'Lot topilmadi');
        const onl = await onlaynOl().catch(() => ({ lot: {} }));
        return javob(200, { ok: true, now: Date.now(), lot: Object.assign({}, v, { onlayn: onl.lot[v.id] || 0 }) }, kesh);
      }
      const [lotlar, onl] = await Promise.all([royxat(), onlaynOl().catch(() => ({ jami: 0, lot: {}, tellar: [] }))]);
      const nusxa = lotlar.map(l => Object.assign({}, l));
      return javob(200, { ok: true, now: Date.now(), lotlar: nusxa, stat: statistika(nusxa, onl) }, kesh);
    }
    if (event.httpMethod !== 'POST') return xato(405, 'Faqat GET/POST');
    let b = {}; try { b = JSON.parse(event.body || '{}'); } catch (e) {}
    if (String(b.action || '').startsWith('adm_')) {
      try { return javob(200, Object.assign({ ok: true }, await adminAmal(event, b))); }
      catch (e) { return xato(e.statusCode || 500, e.message || 'Xato'); }
    }
    if (b.action === 'ping') { try { await ping(b, kabinetToken.ochib(b.token) || ''); } catch (e) {} return javob(200, { ok: true }); }
    const tel = kabinetToken.ochib(b.token);
    if (!tel) return javob(200, { ok: false, kirish: true, error: 'Avval Telegram orqali kabinetga kiring' });
    if (b.action === 'men') {
      const s = await db.collection(ISH).doc(tel).get();
      return javob(200, { ok: true, tel, ishtirokchi: s.exists ? ishOmma(s.data()) : null });
    }
    if (b.action === 'royxatdan') {
      const x = await royxatdan(tel, b);
      if (x) return xato(400, x);
      const s = await db.collection(ISH).doc(tel).get();
      return javob(200, { ok: true, ishtirokchi: ishOmma(s.data()) });
    }
    if (b.action === 'stavka') {
      const r = await stavka(tel, b);
      return r.e ? javob(409, { ok: false, error: r.e, yangilandi: r.yangilandi, lot: r.lot, now: Date.now() }) : javob(200, { ok: true, now: Date.now(), lot: r.lot });
    }
    return xato(400, 'Noma’lum amal');
  } catch (e) {
    console.error('AUKSION', e && e.message);
    return xato(500, 'Xatolik — qayta urinib ko‘ring');
  }
};
exports._ichki = { holat, ommaviy, yopish };
