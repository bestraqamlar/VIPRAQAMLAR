/* ==================================================================
   V343 — ADMIN: «Yangi Telegram ilova» bo'limi (alohida baza)
   ------------------------------------------------------------------
   Amallar (POST, Authorization: Bearer <Firebase ID token>, ruxsat: numbers):
     royxat                      — narxlar va sanoqlar
     narx    {price}             — shu narxdagi barcha raqamlar (band ham)
     qosh    {price, matn | d9, op, aksiya} — dona yoki bir nechta
     ochir   {price, d9s}
     belgi   {price, d9s, band?, aksiya?}
     kochir  {price, d9s, yangi} — boshqa narxga o'tkazish
     qidir   {k}                 — raqam ichida qidirish (barcha narxlarda)
     eski    {price, eski}       — V344: shu narxning «eski narxi» (ilovada ustidan chizilgan)
     kanal   {price, d9s, matn}  — V344: kanalga post (kartochka rasmi + «Raqam tanlash» tugmasi)
     qosh/belgi … manba:'diler' | diler:true/false — V380: raqam qayerdan olingan (diler bazasi yoki o'zimizniki)
     stat                        — V380: statistika: mijozlar (bot/ilova), buyurtmalar va holatlari
     aksNarx {price, d9s, yangi} — V394: tanlangan raqamlarga ALOHIDA aksiya narxi (eski narx meta.aks[d9] da)
     aksOl   {price, d9s}        — V394: aksiyani olish — raqam eski narxiga qaytadi
     mijoz   {id}                — V380: bitta mijoz to'liq: Telegram'dan username/ism yangilanadi + buyurtmalari
   Kanal: Netlify → MINI_KANAL = @kanal_nomi (yoki -100…); bot kanalda admin bo'lishi kerak.
   Har o'zgarishda mini_meta.ver +1 → ilova yangi raqamni darhol ko'radi.
   ================================================================== */
const admin = require('firebase-admin');
const { requireAdmin } = require('./lib/adminAuth');
const B = require('./lib/miniBaza');

if (!admin.apps.length) {
  try {
    admin.initializeApp({ credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID, clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n') }) });
  } catch (e) {}
}
const db = admin.apps.length ? admin.firestore() : null;
try { if (db) db.settings({ preferRest: true }); } catch (e) {}

const H = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
const javob = (k, o) => ({ statusCode: k, headers: H, body: JSON.stringify(o) });
const xato = (m, k) => Object.assign(new Error(m), { statusCode: k || 400 });
const ENG_KOP = 80000;               /* bitta narxda (hujjat 1 MB chegarasi ostida) */

function narxOl(v) {
  /* V379: manfiy — dollar narx (masalan -1500 = $1 500) */
  const t = String(v == null ? '' : v).trim(), man = /^-/.test(t);
  const n = Math.round(+t.replace(/[^\d.]/g, '') || 0);
  if (man) { if (!(n >= 1 && n <= 10000000)) throw xato('Dollar narxni to‘g‘ri yozing'); return -n; }
  if (!(n >= 1000 && n <= 10000000000)) throw xato('Narxni to‘g‘ri yozing (kamida 1 000 so‘m)');
  return n;
}
const metaRef = () => db.collection(B.META).doc('asosiy');
const paketRef = (k) => db.collection(B.PAKET).doc(k);

function royxat(meta) {
  const nx = (meta && meta.narxlar) || {};
  return Object.keys(nx).map((p) => Object.assign({ price: +p }, nx[p]))
    .filter((x) => (x.n || 0) + (x.b || 0) > 0).sort((a, b) => B.somga(a.price, (meta.sozlama || {}).kurs) - B.somga(b.price, (meta.sozlama || {}).kurs));
}

/* Umumiy o'zgartirish: meta + kerakli paketlarni o'qiydi, `ish` ularni o'zgartiradi,
   so'ng sanoqlar qayta hisoblanib, ver +1 bilan yoziladi. */
async function ozgartir(kalitlar, hammasi, ish) {
  return db.runTransaction(async (tx) => {
    const ms = await tx.get(metaRef());
    const meta = ms.exists ? ms.data() : { ver: 0, narxlar: {} };
    meta.narxlar = meta.narxlar || {};
    let keys = kalitlar.slice();
    if (hammasi) keys = keys.concat(Object.keys(meta.narxlar).map((p) => B.pkey(p)));
    keys = Array.from(new Set(keys));
    const snaps = await Promise.all(keys.map((k) => tx.get(paketRef(k))));
    const P = {};
    snaps.forEach((s, i) => { P[keys[i]] = { arr: s.exists ? B.och(s.data().rows) : [], ozg: false }; });
    const natija = await ish(P, meta);
    /* V381: bitta raqam bazada ikki marta turmaydi — barcha narxlar o'qilgan bo'lsa, takrorlar o'chiriladi (birinchisi qoladi) */
    if (hammasi) {
      const kor = new Set(); let toz = 0;
      for (const k of keys) {
        const eski = P[k].arr.length;
        P[k].arr = P[k].arr.filter((x) => { if (kor.has(x.d)) return false; kor.add(x.d); return true; });
        if (P[k].arr.length !== eski) { toz += eski - P[k].arr.length; P[k].ozg = true; }
      }
      if (natija && toz) natija.tozalandi = toz;
    }
    for (const k of keys) {
      if (!P[k].ozg) continue;
      const arr = P[k].arr, price = +k.slice(1), sq = B.sanoq(arr);
      if (arr.length > ENG_KOP) throw xato('Bitta narxda ' + ENG_KOP + ' tadan ko‘p raqam bo‘lmaydi');
      tx.set(paketRef(k), Object.assign({ price, rows: B.yop(arr), updatedAt: Date.now() }, sq));
      if (arr.length) meta.narxlar[String(price)] = Object.assign({}, meta.narxlar[String(price)] || {}, sq); else delete meta.narxlar[String(price)];
    }
    meta.ver = (+meta.ver || 0) + 1; meta.updatedAt = Date.now();
    tx.set(metaRef(), meta);
    return Object.assign({ ver: meta.ver, narxlar: royxat(meta) }, natija);
  });
}

async function qosh(b) {
  const price = narxOl(b.cur === 'usd' ? '-' + String(b.price).replace(/^-/, '') : b.price), k = B.pkey(price);
  let roy = [], xatolar = [];
  if (b.d9 != null) { const d = B.d9Ol(b.d9); if (!d) throw xato('Raqamni to‘liq yozing: 9 ta raqam'); roy = [d]; }
  else { const r = B.royxatOl(b.matn); roy = r.togri; xatolar = r.xato; }
  if (!roy.length) throw xato(xatolar.length ? 'Bitta ham to‘g‘ri raqam topilmadi' : 'Raqam yozing');
  if (roy.length > 20000) throw xato('Bir martada 20 000 tagacha raqam qo‘shiladi');
  const opQol = b.op != null && Number.isInteger(+b.op) && +b.op >= 0 && +b.op < B.OPS.length && String(b.op) !== '' ? +b.op : -1;
  const ak = (b.aksiya ? 2 : 0) | (b.manba === 'diler' ? 4 : 0);
  return ozgartir([k], true, async (P) => {
    const bor = new Map();
    for (const kk of Object.keys(P)) for (const x of P[kk].arr) bor.set(x.d, +kk.slice(1));
    const takror = [], ichki = new Set(); let qoshildi = 0, ichkiSoni = 0;
    for (const d of roy) {
      if (ichki.has(d)) { ichkiSoni++; continue; } ichki.add(d);
      if (bor.has(d)) { takror.push({ d, price: bor.get(d) }); continue; }
      P[k].arr.unshift({ d, o: opQol >= 0 ? opQol : B.opAniqla(d), f: ak }); qoshildi++;
    }
    if (qoshildi) P[k].ozg = true;
    return { qoshildi, ichkiSoni, takror: takror.slice(0, 200), takrorSoni: takror.length, xato: xatolar.slice(0, 50), xatoSoni: xatolar.length, price };
  });
}

function d9lar(b) {
  const s = new Set((Array.isArray(b.d9s) ? b.d9s : [b.d9s]).map(B.d9Ol).filter(Boolean));
  if (!s.size) throw xato('Raqam tanlanmagan');
  return s;
}

/* ---------- V344: kanalga post ---------- */
let BOT_NOMI = '';
async function tgApi(metod, body, forma) {
  const token = process.env.MINI_BOT_TOKEN;
  const r = await fetch('https://api.telegram.org/bot' + token + '/' + metod, forma ? { method: 'POST', body } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  return r.json().catch(() => ({ ok: false, description: 'HTTP ' + r.status }));
}
async function botNomi() {
  if (BOT_NOMI) return BOT_NOMI;
  const j = await tgApi('getMe', {});
  if (j && j.ok && j.result && j.result.username) BOT_NOMI = j.result.username;
  return BOT_NOMI;
}
/* «Raqam tanlash» havolasi — url tugma: kanalda ham, boshqaga yuborilganda (forward) ham ishlaydi.
   MINI_STARTAPP=1 bo'lsa ilova to'g'ridan-to'g'ri ochiladi (BotFather'da Main Mini App yoqilgan bo'lishi kerak). */
const havola = (nom, d) => 'https://t.me/' + nom + (process.env.MINI_STARTAPP === '1' ? '?startapp=n' : '?start=n') + d;
function postMatn(x, price, eski, op, qosh) {
  return '📱 <b>+998 ' + B.fmt(x.d) + '</b>\n' +
    '📶 ' + op + (x.f & 2 ? '  ·  🔥 <b>AKSIYA</b>' : '') + '\n' +
    '💰 <b>' + B.narxMatn(price) + '</b>' + (eski > Math.abs(price) ? '  <s>' + (B.usdmi(price) ? '$' + B.son(eski) : B.son(eski)) + '</s>' : '') + '\n' +
    (qosh ? '\n' + qosh.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c])) + '\n' : '') +
    '\n👇 Raqamni tanlash va buyurtma berish uchun tugmani bosing';
}
async function kanal(b) {
  if (!process.env.MINI_BOT_TOKEN) throw xato('Netlify’da MINI_BOT_TOKEN sozlanmagan', 503);
  const chat = String(process.env.MINI_KANAL || '').trim();
  if (!chat) throw xato('Netlify → Environment variables ga MINI_KANAL qo‘shing (masalan @vipraqamlar). Bot kanalda admin bo‘lsin.', 503);
  const price = narxOl(b.price), s = d9lar(b);
  if (s.size > 10) throw xato('Bir martada 10 tagacha raqam yuboriladi');
  const [ps, ms] = await Promise.all([paketRef(B.pkey(price)).get(), metaRef().get()]);
  const eski = +(((ms.exists && ms.data().narxlar) || {})[String(price)] || {}).e || 0;
  const arr = ps.exists ? B.och(ps.data().rows).filter((x) => s.has(x.d)) : [];
  if (!arr.length) throw xato('Tanlangan raqamlar topilmadi');
  const nom = await botNomi(); if (!nom) throw xato('Bot nomini olib bo‘lmadi — MINI_BOT_TOKEN ni tekshiring', 503);
  let R = null; try { R = require('./admin-post-rasm')._ichki; } catch (e) {}
  const qosh = String(b.matn || '').trim().slice(0, 300);
  const natija = [];
  for (const x of arr) {
    if (x.f & 1) { natija.push({ d: x.d, ok: false, xato: 'band' }); continue; }
    const op = B.OPS[x.o] || '';
    const caption = postMatn(x, price, eski, op, qosh);
    const kb = JSON.stringify({ inline_keyboard: [[{ text: '📱 Raqam tanlash', url: havola(nom, x.d) }]] });
    let j = null;
    if (R) {
      try {
        const png = R.chiz(R.svgPost({ raqam: x.d, fon: x.f & 2 ? 'yashil' : 'kok', toifa: (x.f & 2 ? 'AKSIYA' : op).toUpperCase().slice(0, 18), narx: Math.abs(price), eskiNarx: eski > Math.abs(price) ? eski : 0, valyuta: B.usdmi(price) ? '$' : "so'm", oylik: 0, oylar: 24, telefon: '' }));
        const f = new FormData();
        f.append('chat_id', chat); f.append('caption', caption); f.append('parse_mode', 'HTML'); f.append('reply_markup', kb);
        f.append('photo', new Blob([png], { type: 'image/png' }), 'raqam-' + x.d + '.png');
        j = await tgApi('sendPhoto', f, true);
      } catch (e) { j = null; }
    }
    if (!j || !j.ok) j = await tgApi('sendMessage', { chat_id: chat, text: caption, parse_mode: 'HTML', reply_markup: JSON.parse(kb) });
    natija.push({ d: x.d, ok: !!(j && j.ok), xato: j && !j.ok ? String(j.description || '').slice(0, 160) : '' });
    if (arr.length > 1) await new Promise((r) => setTimeout(r, 400));
  }
  return { yuborildi: natija.filter((x) => x.ok).length, natija, kanal: chat };
}

/* ---------- V346: botni ulash va holatini tekshirish (maxfiy so'z kerak emas — admin tugmasi) ---------- */
async function botHolat(ulash) {
  const q = []; const qosh = (nom, ok, izoh) => q.push({ nom, ok: !!ok, izoh: izoh || '' });
  const token = process.env.MINI_BOT_TOKEN, sir = String(process.env.MINI_BOT_SECRET || '');
  qosh('MINI_BOT_TOKEN', !!token, token ? '' : 'Netlify → Environment variables ga BotFather bergan tokenni qo‘shing');
  qosh('MINI_BOT_SECRET', sir.length >= 12, sir.length >= 12 ? '' : 'Kamida 12 belgili istalgan maxfiy so‘z qo‘shing (masalan harf va raqamlar aralash)');
  if (!token) return { tekshiruv: q, tayyor: false };
  const me = await tgApi('getMe', {});
  qosh('Bot', me && me.ok, me && me.ok ? '@' + me.result.username : 'Token noto‘g‘ri: ' + ((me && me.description) || ''));
  if (!(me && me.ok)) return { tekshiruv: q, tayyor: false };
  BOT_NOMI = me.result.username;
  let natija = null;
  if (ulash && sir.length >= 12) {
    try { natija = await require('./mini-bot-webhook')._ichki.sozlash(); } catch (e) { natija = { xato: e.message }; }
  }
  const wh = await tgApi('getWebhookInfo', {});
  const url = wh && wh.ok ? String(wh.result.url || '') : '';
  const ulandi = /\/\.netlify\/functions\/mini-bot-webhook$/.test(url);
  qosh('Webhook (bot saytga ulangan)', ulandi, ulandi ? (wh.result.last_error_message ? 'Oxirgi xato: ' + wh.result.last_error_message : 'ulangan') : '«Botni ulash» tugmasini bosing');
  const chat = String(process.env.MINI_KANAL || '').trim();
  if (!chat) qosh('Kanal (MINI_KANAL)', false, 'Netlify’ga MINI_KANAL = @kanal_nomi qo‘shing');
  else {
    const c = await tgApi('getChat', { chat_id: chat });
    if (!(c && c.ok)) qosh('Kanal (MINI_KANAL)', false, chat + ' topilmadi — nomini tekshiring yoki botni kanalga admin qiling');
    else {
      const m = await tgApi('getChatMember', { chat_id: chat, user_id: me.result.id });
      const admin = m && m.ok && (m.result.status === 'administrator' && m.result.can_post_messages !== false);
      qosh('Kanal: ' + (c.result.title || chat), admin, admin ? 'bot admin, post joylay oladi' : 'Botni kanalga admin qiling va «Xabar joylash» huquqini yoqing');
    }
  }
  /* V358: majburiy obuna kanali — bot admin bo'lmasa obunani tekshira olmaydi */
  const ob = String(process.env.MINI_OBUNA_KANAL || '@vip_raqamlar_uz').trim();
  const om = await tgApi('getChatMember', { chat_id: ob, user_id: me.result.id });
  const oa = om && om.ok && om.result.status === 'administrator';
  qosh('Majburiy obuna: ' + ob, oa, oa ? 'bot admin — obuna tekshiriladi' : 'Botni ' + ob + ' kanaliga admin qiling (aks holda obuna tekshirilmaydi)');
  return { tekshiruv: q, tayyor: q.every((x) => x.ok), bot: BOT_NOMI, natija: natija ? Object.keys(natija).reduce((o, k) => (o[k] = !!(natija[k] && natija[k].ok), o), {}) : null };
}

/* ---------- V380: statistika ---------- */
const ms0 = (v) => { if (!v) return 0; if (typeof v === 'number') return v; if (v.toMillis) return v.toMillis(); if (v._seconds) return v._seconds * 1000; const t = Date.parse(v); return isNaN(t) ? 0 : t; };
function mijozQisqa(sn) {
  const d = sn.data() || {};
  const ct = sn.createTime && sn.createTime.toMillis ? sn.createTime.toMillis() : 0;
  return { id: sn.id, ism: d.ism || d.tgIsm || '', tgIsm: d.tgIsm || '', username: d.username || '', tel: d.tel || '', telTasdiq: !!d.telTasdiq, vil: d.vil || '',
    yaratildi: ms0(d.yaratildi) || ct || ms0(d.yangilandi), oxirgi: ms0(d.oxirgi) || ms0(d.yangilandi), ochdi: +d.ochdi || 0, manba: d.manba || '', til: d.til || '', premium: !!d.premium, bes: !!d.bes, bio: d.bio || '' };
}
function buyQisqa(sn) {
  const o = sn.data() || {};
  return { id: sn.id, number: o.number || '', d9: o.miniD9 || String(o.number || '').replace(/\D/g, '').slice(-9), price: +o.price || 0, usd: o.currency === 'USD', name: o.name || '', phone: o.phone || '',
    tel: o.phoneNormalized || '', region: o.region || '', status: o.status || 'Yangi', vaqt: +o.createdAtSort || ms0(o.createdAt), tg: o.miniTg || '', tolov: o.paymentType || 'cash',
    oy: +o.installmentMonths || 0, oylik: +o.monthlyPayment || 0, ousd: typeof o.miniOyUsd === 'boolean' ? o.miniOyUsd : (o.monthlyCurrency ? o.monthlyCurrency === 'USD' : o.currency === 'USD'), operator: o.operator || '' };
}
async function stat() {
  let mq = db.collection(B.MIJOZ);
  if (typeof mq.select === 'function') mq = mq.select('ism', 'tgIsm', 'username', 'tel', 'telTasdiq', 'vil', 'yaratildi', 'yangilandi', 'oxirgi', 'ochdi', 'manba', 'til', 'premium', 'bes');
  const [msn, osn] = await Promise.all([
    mq.limit(20000).get(),
    db.collection('orders').where('catalogType', '==', 'Telegram ilova').limit(5000).get()
  ]);
  const mijozlar = msn.docs.map(mijozQisqa);
  const buyurtmalar = osn.docs.map(buyQisqa).sort((x, y) => y.vaqt - x.vaqt);
  /* har mijozning buyurtma soni (Telegram ID yoki telefon bo'yicha) */
  const tgS = {}, telS = {};
  buyurtmalar.forEach((o) => { if (o.tg) tgS[o.tg] = (tgS[o.tg] || 0) + 1; else if (o.tel) telS[o.tel] = (telS[o.tel] || 0) + 1; });
  mijozlar.forEach((m) => { m.bs = (tgS[m.id] || 0) + (m.tel ? telS[m.tel] || 0 : 0); });
  mijozlar.sort((x, y) => (y.yaratildi || 0) - (x.yaratildi || 0));
  /* V402: ilovaning ochilish tezligi — bugun va kecha */
  let tezlik = null;
  try {
    const kun = (d) => new Date(Date.now() + 5 * 3600000 - d * 86400000).toISOString().slice(0, 10).replace(/-/g, '');
    const ss = await db.getAll(db.collection(B.META).doc('tezlik_' + kun(0)), db.collection(B.META).doc('tezlik_' + kun(1)));
    const L = []; ss.forEach((s) => { if (s.exists) (s.data().l || []).forEach((x) => { const a = String(x).split(','); L.push({ t: +a[0], m: +a[2], c: +a[3], p: +a[4], k: +a[5] }); }); });
    if (L.length) {
      const t = L.map((x) => x.t).sort((a, b) => a - b), q = (f) => t[Math.min(t.length - 1, Math.floor(t.length * f))];
      const yangi = L.filter((x) => !x.k).map((x) => x.t).sort((a, b) => a - b);
      tezlik = { soni: L.length, med: q(0.5), p90: q(0.9), max: t[t.length - 1], sekin: t.filter((x) => x > 5000).length,
        yangiMed: yangi.length ? yangi[Math.floor(yangi.length / 2)] : 0, kuchsiz: L.filter((x) => x.p).length };
    }
  } catch (e) {}
  return { mijozlar, buyurtmalar, tezlik, vaqt: Date.now() };
}
async function mijoz(b) {
  const id = String(b.id || '').replace(/\D/g, '').slice(0, 20);
  if (!id) throw xato('Mijoz tanlanmagan');
  const ref = db.collection(B.MIJOZ).doc(id);
  const sn = await ref.get();
  if (!sn.exists) throw xato('Mijoz topilmadi', 404);
  let tgx = null;
  /* Telegram'dan eng yangi ma'lumot (username, ism, bio) — avtomatik */
  if (process.env.MINI_BOT_TOKEN) {
    try {
      const j = await tgApi('getChat', { chat_id: id });
      if (j && j.ok && j.result) {
        const r = j.result;
        tgx = { username: r.username || '', tgIsm: [r.first_name, r.last_name].filter(Boolean).join(' ').slice(0, 80), bio: String(r.bio || '').slice(0, 300) };
        const d = sn.data() || {};
        if (d.username !== tgx.username || d.tgIsm !== tgx.tgIsm || (d.bio || '') !== tgx.bio) { try { await ref.set(tgx, { merge: true }); } catch (e) {} }
      }
    } catch (e) {}
  }
  const m = Object.assign(mijozQisqa(sn), tgx || {});
  const qs = [db.collection('orders').where('miniTg', '==', id).limit(50).get()];
  if (m.tel) qs.push(db.collection('orders').where('phoneNormalized', '==', m.tel).limit(50).get());
  const res = await Promise.all(qs.map((q) => q.catch(() => null)));
  const bor = {}, buyurtmalar = [];
  res.forEach((r) => r && r.docs.forEach((d) => { if (bor[d.id]) return; const o = d.data() || {}; if (o.catalogType !== 'Telegram ilova' && !o.miniTg) return; bor[d.id] = 1; buyurtmalar.push(buyQisqa(d)); }));
  buyurtmalar.sort((x, y) => y.vaqt - x.vaqt);
  return { mijoz: m, buyurtmalar, tgYangilandi: !!tgx };
}

async function lockOchir(d9s) {
  /* band → sotuvda qaytsa, eski buyurtma qulfi ham olinadi (qayta buyurtma berish mumkin bo'lsin) */
  try { const bt = db.batch(); d9s.forEach((d) => bt.delete(db.collection('live_reservations').doc('998' + d))); await bt.commit(); } catch (e) {}
}

exports.handler = async function (event) {
  if (event.httpMethod !== 'POST') return javob(405, { ok: false, error: 'Faqat POST' });
  if (!db) return javob(503, { ok: false, error: 'Server bazaga ulanmagan' });
  try { await requireAdmin(event, { feature: 'numbers' }); }
  catch (e) { return javob(e.statusCode || 401, { ok: false, error: e.message }); }
  let b = {}; try { b = JSON.parse(event.body || '{}'); } catch (e) { return javob(400, { ok: false, error: 'JSON noto‘g‘ri' }); }
  const a = b.action || b.a;
  try {
    if (a === 'royxat') {
      const ms = await metaRef().get(); const meta = ms.exists ? ms.data() : {};
      return javob(200, { ok: true, ver: meta.ver || 0, narxlar: royxat(meta), aks: meta.aks || {}, ops: B.OPS, kanal: String(process.env.MINI_KANAL || ''), sozlama: meta.sozlama || { foiz: { 6: 0, 12: 0, 24: 0 }, kurs: 12800 } });
    }
    if (a === 'narx') {
      const price = narxOl(b.price); const [s, ms] = await Promise.all([paketRef(B.pkey(price)).get(), metaRef().get()]);
      return javob(200, { ok: true, price, rows: s.exists ? s.data().rows || '' : '', aks: (ms.exists && ms.data().aks) || {}, ops: B.OPS });
    }
    if (a === 'qosh') return javob(200, Object.assign({ ok: true }, await qosh(b)));
    if (a === 'ochir' || a === 'belgi') {
      const price = narxOl(b.price), k = B.pkey(price), s = d9lar(b), qayt = [];
      const r = await ozgartir([k], false, async (P, meta) => {
        let soni = 0;
        if (a === 'ochir' && meta.aks) s.forEach((d) => { delete meta.aks[d]; });
        if (a === 'ochir') { const old = P[k].arr.length; P[k].arr = P[k].arr.filter((x) => !s.has(x.d)); soni = old - P[k].arr.length; }
        else for (const x of P[k].arr) {
          if (!s.has(x.d)) continue; soni++;
          if (typeof b.band === 'boolean') { if (!b.band && (x.f & 1)) qayt.push(x.d); x.f = b.band ? (x.f | 1) : (x.f & ~1); }
          if (typeof b.aksiya === 'boolean') x.f = b.aksiya ? (x.f | 2) : (x.f & ~2);
          if (typeof b.diler === 'boolean') x.f = b.diler ? (x.f | 4) : (x.f & ~4);
        }
        if (soni) P[k].ozg = true;
        return { soni };
      });
      if (qayt.length || a === 'ochir') await lockOchir(a === 'ochir' ? Array.from(s) : qayt);
      return javob(200, Object.assign({ ok: true }, r));
    }
    if (a === 'kochir') {
      const price = narxOl(b.price), yangi = narxOl(b.yangi), k = B.pkey(price), k2 = B.pkey(yangi), s = d9lar(b);
      if (k === k2) throw xato('Yangi narx avvalgisi bilan bir xil');
      const r = await ozgartir([k, k2], true, async (P) => {
        const ol = P[k].arr.filter((x) => s.has(x.d));
        P[k].arr = P[k].arr.filter((x) => !s.has(x.d));
        P[k2].arr = ol.concat(P[k2].arr);
        if (ol.length) { P[k].ozg = true; P[k2].ozg = true; }
        return { soni: ol.length };
      });
      return javob(200, Object.assign({ ok: true }, r));
    }
    if (a === 'eski') {
      const price = narxOl(b.price), e = Math.round(+String(b.eski || 0).replace(/\D/g, '') || 0);
      if (e && e <= Math.abs(price)) throw xato('Eski narx hozirgi narxdan katta bo‘lishi kerak');
      const r = await db.runTransaction(async (tx) => {
        const ms = await tx.get(metaRef()); const meta = ms.exists ? ms.data() : { ver: 0, narxlar: {} };
        meta.narxlar = meta.narxlar || {}; const k = String(price);
        if (!meta.narxlar[k]) throw xato('Bu narxda raqam yo‘q');
        if (e) meta.narxlar[k].e = e; else delete meta.narxlar[k].e;
        meta.ver = (+meta.ver || 0) + 1; meta.updatedAt = Date.now(); tx.set(metaRef(), meta);
        return { ver: meta.ver, narxlar: royxat(meta) };
      });
      return javob(200, Object.assign({ ok: true }, r));
    }
    if (a === 'kanal') return javob(200, Object.assign({ ok: true }, await kanal(b)));
    /* V379: bo'lib to'lash — narx guruhiga 24 oylik oylik summa (0 — o'chirish) */
    if (a === 'bolib') {
      const price = narxOl(b.price), m = Math.round(+String(b.m24 || 0).replace(/[^\d.]/g, '') || 0);
      /* V381: oylik summa valyutasi alohida — b.mcur: 'usd' | 'som' (berilmasa narx valyutasi) */
      const mu = b.mcur ? b.mcur === 'usd' : B.usdmi(price);
      const r = await db.runTransaction(async (tx) => {
        const ms = await tx.get(metaRef()); const meta = ms.exists ? ms.data() : { ver: 0, narxlar: {} };
        meta.narxlar = meta.narxlar || {}; const k = String(price);
        if (!meta.narxlar[k]) throw xato('Bu narxda raqam yo‘q');
        const kurs = +((meta.sozlama || {}).kurs) || 12800;
        if (m && (mu ? m * kurs : m) * 24 < B.somga(price, kurs) * 0.5) throw xato('24 oylik summa juda kichik — valyutani tekshiring');
        if (mu && m > 1000000) throw xato('Dollar oylik summa juda katta — valyutani tekshiring');
        if (m) { meta.narxlar[k].m = m; if (mu) meta.narxlar[k].mu = true; else delete meta.narxlar[k].mu; } else { delete meta.narxlar[k].m; delete meta.narxlar[k].mu; }
        meta.ver = (+meta.ver || 0) + 1; meta.updatedAt = Date.now(); tx.set(metaRef(), meta);
        return { ver: meta.ver, narxlar: royxat(meta) };
      });
      return javob(200, Object.assign({ ok: true }, r));
    }
    /* V379: sozlama — bo'lib to'lash foizlari (6/12/24 oy) va dollar kursi */
    if (a === 'sozlama') {
      const f = b.foiz || {}, kurs = Math.round(+b.kurs || 0);
      const toza = (v) => { const n = +String(v == null ? 0 : v).replace(',', '.'); if (!(n >= 0 && n <= 300)) throw xato('Foiz 0–300 oralig‘ida bo‘lsin'); return Math.round(n * 100) / 100; };
      const sz = { foiz: { 6: toza(f[6]), 12: toza(f[12]), 24: toza(f[24]) }, kurs: kurs >= 1000 && kurs <= 100000 ? kurs : 12800 };
      const r = await db.runTransaction(async (tx) => {
        const ms = await tx.get(metaRef()); const meta = ms.exists ? ms.data() : { ver: 0, narxlar: {} };
        meta.sozlama = sz; meta.ver = (+meta.ver || 0) + 1; meta.updatedAt = Date.now(); tx.set(metaRef(), meta);
        return { ver: meta.ver, sozlama: sz };
      });
      return javob(200, Object.assign({ ok: true }, r));
    }
    /* V394: aksiya narxi — faqat tanlangan raqamlarga (butun narx guruhiga emas) */
    if (a === 'aksNarx') {
      const price = narxOl(b.price), yangi = narxOl(b.yangi), k = B.pkey(price), k2 = B.pkey(yangi), s = d9lar(b);
      if ((price < 0) !== (yangi < 0)) throw xato('Aksiya narxi asosiy narx bilan bir xil valyutada bo‘lsin');
      if (Math.abs(yangi) >= Math.abs(price)) throw xato('Aksiya narxi hozirgi narxdan arzon bo‘lishi kerak');
      const r = await ozgartir([k, k2], true, async (P, meta) => {
        meta.aks = meta.aks || {};
        const ol = P[k].arr.filter((x) => s.has(x.d) && !(x.f & 1));
        const ids = new Set(ol.map((x) => x.d));
        P[k].arr = P[k].arr.filter((x) => !ids.has(x.d));
        ol.forEach((x) => { x.f |= 2; if (!meta.aks[x.d] || Math.abs(meta.aks[x.d]) <= Math.abs(yangi)) meta.aks[x.d] = price; });
        P[k2].arr = ol.concat(P[k2].arr);
        if (Object.keys(meta.aks).length > 5000) throw xato('Aksiyadagi raqamlar 5 000 tadan oshmasin');
        if (ol.length) { P[k].ozg = true; P[k2].ozg = true; }
        return { soni: ol.length };
      });
      return javob(200, Object.assign({ ok: true }, r));
    }
    if (a === 'aksOl') {
      const price = narxOl(b.price), k = B.pkey(price), s = d9lar(b);
      const m0 = await metaRef().get(); const aks0 = (m0.exists && m0.data().aks) || {};
      const eskiK = Array.from(new Set(Array.from(s).filter((d) => aks0[d]).map((d) => B.pkey(aks0[d]))));
      const r = await ozgartir([k].concat(eskiK), false, async (P, meta) => {
        meta.aks = meta.aks || {}; let soni = 0;
        const qol = [];
        for (const x of P[k].arr) {
          if (!s.has(x.d)) { qol.push(x); continue; }
          soni++; x.f &= ~2; P[k].ozg = true;
          const e = meta.aks[x.d]; delete meta.aks[x.d];
          const ek = e ? B.pkey(e) : null;
          if (ek && ek !== k && P[ek]) { P[ek].arr.unshift(x); P[ek].ozg = true; } else qol.push(x);
        }
        P[k].arr = qol;
        return { soni };
      });
      return javob(200, Object.assign({ ok: true }, r));
    }
    /* V397: mijozlarning shaxsiy ma'lumoti — faqat «Buyurtmalar» ruxsati bor adminga */
    if (a === 'stat' || a === 'mijoz') {
      try { await requireAdmin(event, { feature: 'orders' }); }
      catch (e) { return javob(e.statusCode || 403, { ok: false, error: e.message }); }
      if (a === 'stat') return javob(200, Object.assign({ ok: true }, await stat()));
      return javob(200, Object.assign({ ok: true }, await mijoz(b)));
    }
    if (a === 'holat' || a === 'ulash') return javob(200, Object.assign({ ok: true }, await botHolat(a === 'ulash')));
    if (a === 'qidir') {
      const q = String(b.k || '').replace(/\D/g, '').slice(0, 9);
      if (q.length < 2) throw xato('Kamida 2 ta raqam yozing');
      const ms = await metaRef().get(); const nx = (ms.exists && ms.data().narxlar) || {};
      const keys = Object.keys(nx).map(B.pkey);
      const snaps = keys.length ? await db.getAll(...keys.map(paketRef)) : [];
      const top = [];
      snaps.forEach((sn) => { if (!sn.exists) return; const p = sn.data().price;
        for (const x of B.och(sn.data().rows)) if (x.d.indexOf(q) > -1 && top.length < 300) top.push(Object.assign({ price: p }, x)); });
      return javob(200, { ok: true, natija: top, ops: B.OPS });
    }
    return javob(400, { ok: false, error: 'Noma’lum amal' });
  } catch (e) {
    if (!e.statusCode) console.error('ADMIN-MINI', e);
    return javob(e.statusCode || 500, { ok: false, error: e.statusCode ? e.message : 'Server xatosi: ' + e.message });
  }
};
exports._ichki = { royxat };
