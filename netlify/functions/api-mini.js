/* ==================================================================
   V343 — YANGI TELEGRAM ILOVA (/mini) uchun ommaviy API — alohida baza
   ------------------------------------------------------------------
   GET  ?a=narxlar             — sotuvdagi narxlar (+ ver). 1 ta hujjat o'qiladi.
   GET  ?a=narx&p=NARX&v=VER   — shu narxdagi sotuvdagi raqamlar (aksiyadagilari oldin).
                                 v har o'zgarishda yangilanadi → CDN keshi darhol eskiradi.
   GET  ?a=q&k=___4444&v=VER   — 7 katak bo'yicha qidiruv (barcha narxlarda; «_» — bo'sh katak)
   POST {a:'men', initData}    — bot orqali ro'yxatdan o'tgan mijoz: ism, telefon, viloyat
   POST {a:'buyurtma', ...}    — buyurtma: api-buyurtma orqali yoziladi (admin xabari ham),
                                 raqam shu zahoti «band» bo'ladi va ilovadan yo'qoladi.
   ================================================================== */
const admin = require('firebase-admin');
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

const JSONH = { 'Content-Type': 'application/json; charset=utf-8' };
const yoq = Object.assign({ 'Cache-Control': 'no-store', 'Netlify-CDN-Cache-Control': 'no-store' }, JSONH);
const javob = (k, o, h) => ({ statusCode: k, headers: h || yoq, body: JSON.stringify(o) });
const kesh = (s, swr) => Object.assign({}, JSONH, { 'Cache-Control': 'public, max-age=0, must-revalidate', 'Netlify-CDN-Cache-Control': 'public, durable, s-maxage=' + s + ', stale-while-revalidate=' + swr });

const metaRef = () => db.collection(B.META).doc('asosiy');
const paketRef = (k) => db.collection(B.PAKET).doc(k);

/* issiq nusxada qisqa xotira (bir xil so'rovlar Firestore'ga bormasin) */
let META_X = { t: 0, v: null };
async function meta(yangi) {
  if (!yangi && META_X.v && Date.now() - META_X.t < 1500) return META_X.v;
  const s = await metaRef().get();
  META_X = { t: Date.now(), v: s.exists ? s.data() : { ver: 0, narxlar: {} } };
  return META_X.v;
}
let HAMMA = { ver: -1, list: [] };
/* V402: birinchi ekran (aralash ro'yxat) — har versiya uchun BIR MARTA hisoblanib mini_meta/oyna da saqlanadi.
   Server «sovuq» uyg'onganda butun bazani o'qimaydi: 2 ta hujjat o'qiladi, xolos. */
const OYNA = { ver: -1, l: null };
async function oynaOl(m, seed) {
  if (OYNA.ver === m.ver && OYNA.l) return OYNA.l[seed] || [];
  const ref = db.collection(B.META).doc('oyna');
  try { const s = await ref.get(); const d = s.exists ? s.data() : null;
    if (d && d.ver === m.ver && Array.isArray(d.l)) { OYNA.ver = m.ver; OYNA.l = d.l.map((x) => JSON.parse(x)); return OYNA.l[seed] || []; } } catch (e) {}
  const { list } = await hammasi();
  const l = []; for (let i = 0; i < 8; i++) l.push(aralash(list, i, 360));
  OYNA.ver = m.ver; OYNA.l = l;
  try { await ref.set({ ver: m.ver, l: l.map((x) => JSON.stringify(x)), t: Date.now() }); } catch (e) {}
  return l[seed] || [];
}
async function hammasi() {
  const m = await meta();
  if (HAMMA.ver === m.ver) return HAMMA;
  const keys = Object.keys(m.narxlar || {}).filter((p) => (m.narxlar[p].n || 0) > 0).map(B.pkey);
  const snaps = keys.length ? await db.getAll(...keys.map(paketRef)) : [];
  const list = [];
  snaps.forEach((s) => { if (!s.exists) return; const p = s.data().price; for (const x of B.och(s.data().rows)) if (!(x.f & 1)) list.push([x.d, x.o, x.f & 3, p]); });
  HAMMA = { ver: m.ver, list };
  return HAMMA;
}
/* urug'li tasodif (mulberry32) — bir xil urug' har doim bir xil tartib beradi */
function tasodif(seed) { let t = (seed * 2654435761 + 1013904223) >>> 0; return () => { t = (t + 0x6D2B79F5) >>> 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }
function aralash(list, seed, n) {
  const nx = Array.from(new Set(list.map((x) => x[3]))).sort((a, b) => a - b);
  const rnd = tasodif(seed + 1);
  const ar = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  if (nx.length < 3) return ar(list.slice()).slice(0, n);
  /* narx bo'yicha 3 guruh: arzon (pastki 40%), qimmat (yuqori 30%), o'rta (qolgani) */
  const ai = Math.max(1, Math.round(nx.length * 0.4)), qi = Math.max(1, Math.round(nx.length * 0.3));
  const arzonP = new Set(nx.slice(0, ai)), qimmatP = new Set(nx.slice(nx.length - qi));
  const G = { Q: [], A: [], O: [] };
  for (const x of list) (qimmatP.has(x[3]) ? G.Q : arzonP.has(x[3]) ? G.A : G.O).push(x);
  /* har guruh ichida tasodifiy tartib */
  for (const k of ['Q', 'A', 'O']) ar(G[k]);
  const naqsh = ['Q', 'Q', 'A', 'A', 'A', 'O'], ix = { Q: 0, A: 0, O: 0 }, out = [];
  let i = 0, bosh = 0;
  while (out.length < n && bosh < 6) {
    const k = naqsh[i++ % naqsh.length];
    if (ix[k] < G[k].length) { out.push(G[k][ix[k]++]); bosh = 0; } else bosh++;
  }
  return out;
}
const saralash = (arr) => arr.filter((x) => !(x.f & 1)).sort((a, b) => (b.f & 2) - (a.f & 2));

/* V405: adminga ogohlantirish — har tur uchun soatiga ko'pi bilan 1 marta */
const OGOH = {};
function ogohlantir(tur, matn) {
  const t = process.env.TELEGRAM_BOT_TOKEN, c = process.env.TELEGRAM_CHAT_ID;
  if (!t || !c || Date.now() - (OGOH[tur] || 0) < 3600000) return; OGOH[tur] = Date.now();
  fetch('https://api.telegram.org/bot' + t + '/sendMessage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: c, text: matn }) }).catch(() => {});
}
async function buyurtma(event, b) {
  let MOYU = false;
  const d = B.d9Ol(b.d9), price = Math.round(+b.price || 0);
  if (!d || !price) return javob(400, { ok: false, error: 'Raqam noto‘g‘ri' });
  const ism = String(b.name || '').replace(/[<>]/g, '').trim().slice(0, 100);
  const tel = B.d9Ol(b.phone);
  const vil = B.VIL.indexOf(b.region) > -1 ? b.region : '';
  if (ism.length < 2) return javob(400, { ok: false, error: 'Ismingizni yozing' });
  if (!tel) return javob(400, { ok: false, error: 'Telefon raqamini to‘liq yozing' });
  /* V405: Telegram imzosi tekshirib bo'lmasa ham mijoz TO'XTATILMAYDI (buyurtma — eng muhim joy).
     Himoya: imzo bor — Telegram foydalanuvchisi bo'yicha (faol ≤ 5, sutkada ≤ 12);
             imzo yo'q/yaroqsiz — telefon raqami bo'yicha (faol ≤ 3); adminga sababi bilan ogohlantirish ketadi. */
  const sid0 = String(b.sorovId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
  /* javob yo'lda yo'qolib, mijoz qayta bossa — o'sha buyurtmani qaytaramiz («band» xatosi emas) */
  if (sid0) { try { const t0 = await db.collection('orders').where('sorovId', '==', sid0).limit(1).get(); if (!t0.empty) return javob(200, { ok: true, orderId: t0.docs[0].id, takror: true }); } catch (e) {} }
  const u0 = B.initData(b.initData, process.env.MINI_BOT_TOKEN);
  const faolmi = (o) => ['Yakunlandi', 'Bekor qilindi'].indexOf(o.status || 'Yangi') < 0;
  try {
    if (u0) {
      const L = (await db.collection('orders').where('miniTg', '==', u0.id).limit(60).get()).docs.map((x) => x.data() || {});
      if (L.filter(faolmi).length >= 5) return javob(429, { ok: false, error: 'Sizda 5 ta faol buyurtma bor. Ko‘proq raqam kerak bo‘lsa — Call center’ga qo‘ng‘iroq qiling, darhol rasmiylashtiramiz.' });
      if (L.filter((o) => +o.createdAtSort > Date.now() - 86400000).length >= 12) return javob(429, { ok: false, error: 'Bugun juda ko‘p buyurtma berildi. Call center’ga qo‘ng‘iroq qiling — darhol yordam beramiz.' });
    } else {
      const L = (await db.collection('orders').where('phoneNormalized', '==', tel).limit(60).get()).docs.map((x) => x.data() || {}).filter((o) => o.catalogType === 'Telegram ilova');
      if (L.filter(faolmi).length >= 3) return javob(429, { ok: false, error: 'Bu telefon raqamiga 3 ta faol buyurtma bor. Ko‘proq kerak bo‘lsa — Call center’ga qo‘ng‘iroq qiling.' });
      ogohlantir('initData', '⚠️ Telegram ilova: mijoz imzosi tasdiqlanmadi (buyurtma baribir qabul qilindi).\n\nSabab: ' + B.initDataSabab(b.initData, process.env.MINI_BOT_TOKEN) + '\n\nTuzatish: Netlify → MINI_BOT_TOKEN — mijozlar ilovani ochadigan botning tokeni bo‘lsin (yoki ikkinchi botni MINI_BOT_TOKENS ga qo‘shing).');
    }
  } catch (e) {}
  const k = B.pkey(price);
  const ps = await paketRef(k).get();
  const x = ps.exists ? B.och(ps.data().rows).find((y) => y.d === d) : null;
  if (!x) return javob(409, { ok: false, band: true, error: 'Bu raqam endi sotuvda yo‘q' });
  if (x.f & 1) return javob(409, { ok: false, band: true, error: 'Bu raqam allaqachon band qilindi' });

  const payload = {
    number: '+998 ' + d.slice(0, 2) + ' ' + d.slice(2, 5) + '-' + d.slice(5, 7) + '-' + d.slice(7),
    price: Math.abs(price), name: ism, region: vil || 'Ko‘rsatilmagan', phone: '+998 ' + tel.slice(0, 2) + ' ' + tel.slice(2, 5) + '-' + tel.slice(5, 7) + '-' + tel.slice(7),
    phoneNormalized: tel, source: 'Sayt', paymentType: 'cash', operator: B.OPS[x.o] || '', catalogType: 'Telegram ilova'
  };
  /* V373: bo'lib to'lash (3 / 6 / 12 oy) */
  if (B.usdmi(price)) payload.currency = 'USD';
  if (b.tolov === 'installment') {
    const oy = [6, 12, 24].indexOf(+b.oylar) > -1 ? +b.oylar : 24;
    const mt = await meta(); const g = ((mt.narxlar || {})[String(price)]) || {};
    /* V381: bo'lib to'lash oylik summasining valyutasi asosiy narxdan alohida (g.mu = dollar) */
    const ouz = +g.m > 0 ? !!g.mu : B.usdmi(price);
    const oylik = B.oylikHisob(g, mt.sozlama, oy, ouz) || (B.usdmi(price) ? Math.ceil(-price / oy) : Math.ceil(price / oy / 1000) * 1000);
    Object.assign(payload, { paymentType: 'installment', installmentMonths: oy, monthlyPayment: oylik });
    MOYU = ouz;
  }
  const sorovId = String(b.sorovId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
  const r = await require('./api-buyurtma').handler({
    httpMethod: 'POST', headers: event.headers || {},
    body: JSON.stringify({ payload, live: true, bildir: true, sorovId, oyUsd: MOYU })
  });
  let j = {}; try { j = JSON.parse(r.body || '{}'); } catch (e) {}
  if (r.statusCode === 200 && j.ok) {
    /* V372: buyurtmadan keyingi ishlar PARALLEL — mijoz javobni tezroq oladi */
    const u = B.initData(b.initData, process.env.MINI_BOT_TOKEN);
    const ish = [];
    /* raqam band — ilovadagi hamma uchun darhol yo'qoladi */
    ish.push(db.runTransaction(async (tx) => {
      const ms = await tx.get(metaRef()), s = await tx.get(paketRef(k));
      if (!s.exists) return;
      const arr = B.och(s.data().rows); const y = arr.find((z) => z.d === d); if (!y || (y.f & 1)) return;
      y.f |= 1; const sq = B.sanoq(arr);
      const m = ms.exists ? ms.data() : { ver: 0, narxlar: {} }; m.narxlar = m.narxlar || {};
      m.narxlar[String(price)] = Object.assign({}, m.narxlar[String(price)] || {}, sq); m.ver = (+m.ver || 0) + 1; m.updatedAt = Date.now();
      tx.set(paketRef(k), Object.assign({ price, rows: B.yop(arr), updatedAt: Date.now() }, sq));
      tx.set(metaRef(), m);
    }).then(() => { META_X.t = 0; }).catch((e) => console.error('MINI band', e && e.message)));
    /* mijoz ma'lumotini eslab qolamiz (keyingi safar yana to'ldirilgan bo'ladi) */
    if (u) ish.push(db.collection(B.MIJOZ).doc(u.id).set({ ism, tel, vil: vil || null, username: u.username || '', tgIsm: u.ism || '', oxirgi: Date.now(), yangilandi: Date.now() }, { merge: true }).catch(() => {}));
    /* «Mening buyurtmalarim»: Telegram foydalanuvchisiga (yoki bot telefoni bo'yicha) bog'lash */
    if (j.orderId && !j.takror) ish.push((async () => {
      let tgId = u ? u.id : null;
      if (!tgId) { try { const q = await db.collection(B.MIJOZ).where('tel', '==', tel).limit(1).get(); if (!q.empty) tgId = q.docs[0].id; } catch (e) {} }
      const yoz = { miniD9: d, miniNarx: price };
      if (b.tolov === 'installment') yoz.miniOyUsd = !!MOYU;
      if (tgId) Object.assign(yoz, { miniTg: tgId, miniKuzat: true, miniHolat: 'Yangi' });
      try { await db.collection('orders').doc(j.orderId).update(yoz); } catch (e) { console.error('MINI bog‘lash', e.message); }
    })());
    await Promise.all(ish);
  }
  return { statusCode: r.statusCode, headers: yoq, body: JSON.stringify(j) };
}

exports.handler = async function (event) {
  if (!db) return javob(503, { ok: false, error: 'Hozir ochib bo‘lmadi' });
  try {
    if (event.httpMethod === 'GET') {
      const q = event.queryStringParameters || {};
      if (q.a === 'narxlar' || !q.a) {
        const m = await meta();
        const nx = m.narxlar || {};
        const sz = m.sozlama || { foiz: { 6: 0, 12: 0, 24: 0 }, kurs: 12800 };
        /* V379: m — 24 oylik oylik summa (bo'lib to'lash); manfiy p — dollar narx; so'mdagi qiymati bo'yicha saralanadi */
        const narxlar = Object.keys(nx).filter((p) => (nx[p].n || 0) > 0).map((p) => ({ p: +p, a: (nx[p].a || 0) > 0 ? 1 : 0, e: +nx[p].e || 0, m: +nx[p].m || 0, mu: nx[p].mu ? 1 : 0 }))
          .sort((a, b) => B.somga(a.p, sz.kurs) - B.somga(b.p, sz.kurs));
        /* V365: birinchi ekran uchun aralash ro'yxat ham shu javobda (bitta so'rov — tezroq) */
        /* V394: aks — alohida aksiya narxi qo'yilgan raqamlarning eski narxi {d9: eskiNarx} */
        const out = { ok: true, ver: m.ver || 0, narxlar, sz, aks: m.aks || {} };
        if (q.ar != null && q.ar !== '') out.aralash = await oynaOl(m, Math.max(0, Math.min(7, Math.round(+q.ar || 0))));
        /* V402: CDN eski nusxani DARHOL beradi, yangisini orqada tayyorlaydi — birinchi kirgan mijoz serverning «uyg'onishini» kutmaydi */
        return javob(200, out, kesh(10, 86400));
      }
      if (q.a === 'narx') {
        const p = Math.round(+q.p || 0); if (!p) return javob(400, { ok: false, error: 'Narx yo‘q' });
        const s = await paketRef(B.pkey(p)).get();
        const rows = s.exists ? B.yop(saralash(B.och(s.data().rows)).map((x) => ({ d: x.d, o: x.o, f: x.f & 3 }))) : '';
        return javob(200, { ok: true, p, v: +q.v || 0, rows }, kesh(600, 3600));
      }
      if (q.a === 'q') {
        const k = String(q.k || '').slice(0, 9);
        if (!/^[\d_]{1,9}$/.test(k) || !/\d/.test(k)) return javob(400, { ok: false, error: 'Qidiruv noto‘g‘ri' });
        const naq = k.padStart(9, '_'); /* oxiriga tekislanadi: 7 katak → d9 ning 3..9 o'rinlari */
        const pf = Math.round(+q.p || 0), pa = Math.round(+q.pa || 0), pb = Math.round(+q.pb || 0);
        const { list } = await hammasi();
        const top = [], ak = [];
        for (const x of list) {
          let mos = true; for (let i = 0; i < 9; i++) { const c = naq.charCodeAt(i); if (c !== 95 && x[0].charCodeAt(i) !== c) { mos = false; break; } }
          if (!mos || (pf && x[3] !== pf) || (pa && x[3] < pa) || (pb && x[3] > pb)) continue; (x[2] & 2 ? ak : top).push(x);
          if (ak.length + top.length >= 400) break;
        }
        return javob(200, { ok: true, natija: ak.concat(top).slice(0, 200) }, kesh(600, 3600));
      }
      if (q.a === 'hammasi') {
        /* V365: butun sotuvdagi baza ixcham ko'rinishda — ilova qidiruv va narx filtrini telefonning o'zida, kutmasdan qiladi.
           v (ver) har o'zgarishda yangilanadi → CDN keshi darhol eskiradi. */
        const { list } = await hammasi();
        const P = {}; for (const x of list) (P[x[3]] = P[x[3]] || []).push(x);
        const narxlar = Object.keys(P).map(Number).sort((a, b) => a - b);
        const rows = narxlar.map((p) => P[p].sort((a, b) => (b[2] & 2) - (a[2] & 2)).map((x) => x[0] + x[1] + (x[2] & 2 ? 2 : 0)).join(''));
        return javob(200, { ok: true, v: +q.v || 0, narxlar, rows }, kesh(600, 3600));
      }
      if (q.a === 'aralash') {
        /* V355: «Barchasi» — har ochilishda aralash: 2 ta qimmat, 3 ta arzon, 1 ta o'rta… (tasodifiy).
           s — tasodif urug'i (0..23): bir xil urug' → bir xil tartib, shuning uchun CDN keshida turadi. */
        const seed = Math.max(0, Math.min(23, Math.round(+q.s || 0)));
        const { list } = await hammasi();
        return javob(200, { ok: true, natija: aralash(list, seed, 360) }, kesh(300, 3600));
      }
      if (q.a === 'bir') {
        /* kanal postidagi «Raqam tanlash» tugmasi: bitta raqam (sotuvda bo'lsa) */
        const d = B.d9Ol(q.d); if (!d) return javob(400, { ok: false, error: 'Raqam noto‘g‘ri' });
        const { list } = await hammasi();
        const x = list.find((y) => y[0] === d);
        return javob(200, { ok: true, raqam: x || null }, kesh(2, 10));
      }
      return javob(400, { ok: false, error: 'Noma’lum so‘rov' });
    }
    if (event.httpMethod !== 'POST') return javob(405, { ok: false });
    let b = {}; try { b = JSON.parse(event.body || '{}'); } catch (e) {}
    if (b.a === 'men') {
      const u = B.initData(b.initData, process.env.MINI_BOT_TOKEN);
      if (!u) return javob(200, { ok: false });
      const ref = db.collection(B.MIJOZ).doc(u.id);
      const s = await ref.get();
      const d = s.exists ? s.data() : {};
      /* V380: admin statistikasi uchun — Telegram username va oxirgi faollik avtomatik yangilanadi */
      const yan = { username: u.username || '', tgIsm: u.ism || '', oxirgi: Date.now(), ochdi: admin.firestore.FieldValue.increment(1) };
      if (!s.exists) Object.assign(yan, { yaratildi: Date.now(), manba: 'ilova' });
      try { await ref.set(yan, { merge: true }); } catch (e) {}
      /* V393: kanalga obuna majburiy — ilova ichida ham tekshiriladi (eski tugma yoki havola orqali kirsa ham) */
      const obuna = await B.obunaTek(u.id);
      return javob(200, { ok: true, ism: d.ism || u.ism || '', tel: d.tel || '', vil: d.vil || '', obuna, kanal: B.obunaKanal() });
    }
    /* V382: profil — mijoz o'z ma'lumotini tahrirlaydi (faqat Telegram imzosi bilan) */
    /* V386: mijoz ilovani telefon bosh ekraniga qo'shdi (statistika uchun) */
    /* V402: ochilish tezligi (faqat Telegram foydalanuvchisidan) — kunlik hujjatga qisqa yozuv */
    if (b.a === 'tezlik') {
      const u = B.initData(b.initData, process.env.MINI_BOT_TOKEN);
      if (!u) return javob(200, { ok: false });
      const n = (v, mx) => Math.max(0, Math.min(mx, Math.round(+v || 0)));
      const yoz = [n(b.t, 600000), n(b.h, 600000), n(b.m, 64), n(b.c, 64), b.p ? 1 : 0, b.k ? 1 : 0, u.id.slice(-6), Date.now() % 100000].join(',');
      const kun = new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10).replace(/-/g, '');
      try { await db.collection(B.META).doc('tezlik_' + kun).set({ l: admin.firestore.FieldValue.arrayUnion(yoz) }, { merge: true }); } catch (e) {}
      return javob(200, { ok: true });
    }
    if (b.a === 'obuna') {
      const u = B.initData(b.initData, process.env.MINI_BOT_TOKEN);
      if (!u) return javob(200, { ok: false });
      return javob(200, { ok: true, obuna: await B.obunaTek(u.id, null, true) });
    }
    if (b.a === 'bes') {
      const u = B.initData(b.initData, process.env.MINI_BOT_TOKEN);
      if (!u) return javob(200, { ok: false });
      await db.collection(B.MIJOZ).doc(u.id).set({ bes: true, besVaqt: Date.now() }, { merge: true });
      return javob(200, { ok: true });
    }
    if (b.a === 'menSaqla') {
      const u = B.initData(b.initData, process.env.MINI_BOT_TOKEN);
      if (!u) return javob(200, { ok: false });
      const ism = String(b.ism || '').replace(/[<>]/g, '').trim().slice(0, 80), tel = B.d9Ol(b.tel), vil = B.VIL.indexOf(b.vil) > -1 ? b.vil : '';
      if (ism.length < 2 || !tel || !vil) return javob(400, { ok: false, error: 'Ma’lumot to‘liq emas' });
      const ref = db.collection(B.MIJOZ).doc(u.id), eski = await ref.get(), ed = eski.exists ? eski.data() : {};
      await ref.set({ ism, tel, vil, telTasdiq: ed.tel === tel ? !!ed.telTasdiq : false, username: u.username || '', tgIsm: u.ism || '', oxirgi: Date.now(), yangilandi: Date.now() }, { merge: true });
      return javob(200, { ok: true });
    }
    if (b.a === 'buyurtma') return await buyurtma(event, b);
    if (b.a === 'mening') {
      /* V363: uch yo'l bilan topiladi — Telegram foydalanuvchisi, uning telefoni, va telefonda saqlangan buyurtma ID'lari */
      const u = B.initData(b.initData, process.env.MINI_BOT_TOKEN);
      const ids = (Array.isArray(b.ids) ? b.ids : []).map((x) => String(x || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40)).filter(Boolean).slice(0, 30);
      if (!u && !ids.length) return javob(200, { ok: false, error: 'Telegram orqali oching' });
      const docs = new Map();
      const qosh = (x) => { if (x && x.exists && !docs.has(x.id)) docs.set(x.id, x); };
      const ish = [];
      if (u) {
        ish.push(db.collection('orders').where('miniTg', '==', u.id).limit(40).get().then((sn) => sn.docs.forEach(qosh)).catch(() => {}));
        ish.push(db.collection(B.MIJOZ).doc(u.id).get().then((m) => { const t = m.exists && m.data().tel; if (!t) return;
          return db.collection('orders').where('phoneNormalized', '==', t).limit(40).get().then((sn) => sn.docs.filter((x) => x.data().catalogType === 'Telegram ilova').forEach(qosh)); }).catch(() => {}));
      }
      if (ids.length) ish.push(db.getAll(...ids.map((i) => db.collection('orders').doc(i))).then((a) => a.filter((x) => x.exists && x.data().catalogType === 'Telegram ilova').forEach(qosh)).catch(() => {}));
      await Promise.all(ish);
      const list = Array.from(docs.values()).map((x) => { const o = x.data(); return { id: x.id, d9: o.miniD9 || String(o.number || '').replace(/\D/g, '').slice(-9), narx: +o.miniNarx || +o.price || 0, holat: o.status || 'Yangi', vaqt: +o.createdAtSort || 0 }; })
        .sort((a, b) => b.vaqt - a.vaqt).slice(0, 30);
      return javob(200, { ok: true, buyurtmalar: list });
    }
    return javob(400, { ok: false, error: 'Noma’lum amal' });
  } catch (e) {
    console.error('API-MINI', e);
    return javob(500, { ok: false, error: 'Server xatosi — qayta urinib ko‘ring' });
  }
};
