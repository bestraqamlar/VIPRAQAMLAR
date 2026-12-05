// "KREDIT" — kredit shartnomalarini yaratish/ko'rish/tahrirlash.
//
// XAVFSIZLIK / IZOLYATSIYA: avval bu bo'lim admin panelidan TO'G'RIDAN-
// TO'G'RI (Client SDK orqali) Firestore'ga kirar edi — demak 'credit'
// ruxsatiga ega har qanday sub-admin BARCHA adminlarning BARCHA
// shartnomalarini ko'rar edi. Endi bu — Kirim-Chiqim (admin-finance.js)
// bilan BIR XIL andoza: har bir shartnoma `addedByUid` (kim qo'shgani)
// bilan saqlanadi, va:
//   - oddiy sub-admin FAQAT o'zi qo'shgan shartnomalarni ko'radi (yangi
//     qo'shilgan sub-admin uchun ro'yxat "0 dan" — bo'sh — boshlanadi),
//   - bosh (super) admin HAR DOIM barcha shartnomalarni (shu jumladan
//     eski, `addedByUid`siz shartnomalarni ham) ko'radi,
//   - bosh admin "Boshqaruv"dan biror sub-adminning profiliga kirib,
//     `viewUid` bilan ANIQ o'sha kishining shartnomalarini alohida
//     ko'rishi mumkin (faqat superAdmin uchun, boshqa hech kim uchun emas).
// Bitta shartnomani o'zgartirish (to'lov belgilash, tahrirlash, status)
// ham FAQAT shu shartnomani qo'shgan admin yoki bosh admin uchun ochiq.

const admin = require('firebase-admin');
const { requireAdmin } = require('./lib/adminAuth');
/* V241: admin jurnali — kim qaysi to'lovni belgiladi, nimani o'zgartirdi */
const J = require('./lib/jurnal');
const { buildContractPdfBuffer, qrHavola } = require('./lib/contractPdf');
const jBelgi = (d, id) => [d.contractId || id || '', d.customerName || ''].filter(Boolean).join(' · ');
const jPul = (s, cur) => (Math.round(Number(s) || 0)).toLocaleString('ru-RU').replace(/\u00a0/g, ' ') + (cur === 'USD' ? ' $' : " so'm");
const jKim = (decoded) => (decoded && (decoded.email || decoded.uid)) || '';
const K = require('./lib/kreditXabar');   /* V215: mijozga Telegram xabarlari */

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n')
    })
  });
}
const db = admin.firestore();
db.settings({ preferRest: true });

const COLLECTION = 'credit_contracts';
/* SHARTNOMA RAQAMI — 2 HARF + 5 RAQAM (V146)
   ------------------------------------------------------------------
   MIJOZ SO'ROVI: "shartnoma ID berayotganda endi XX12345 — tasodifiy
   2 harf 5 ta son berilsin".  Masalan: KD48217, PR90134.

   NEGA HARFLAR CHEKLANGAN. `I`, `O`, `Q`, `S` ishlatilmaydi: ular
   og'zaki aytilganda va qo'lda yozilganda `1`, `0`, `9`, `5` bilan
   adashtiriladi. Shartnoma raqamini admin telefonda mijozga aytadi,
   shuning uchun chalkashlik bo'lmasligi muhim.

   ESKI SHARTNOMALAR TEGILMAYDI — bu faqat YANGI shartnomaga beriladi.
   TAKRORLANMASLIK: 21x21x90000 = ~40 mln variant, ustiga quyida
   bazadan tekshiruv ham bor. */
const ID_HARF = 'ABCDEFGHJKLMNPRTUVXYZ';

function randomContractId() {
  const h = () => ID_HARF[Math.floor(Math.random() * ID_HARF.length)];
  return h() + h() + String(10000 + Math.floor(Math.random() * 90000));
}

/* ==================================================================
   TO'LOV JADVALI — IKKI XIL (V146)
   ------------------------------------------------------------------
   MIJOZ SO'ROVI (oxirgi tahrir, aynan):
     "bundan keyin kredit qo'shganda ikki xil bo'lsin — bosh to'lov
      yoki bosh to'lovsiz, ikkisidan birini tanlab qilaveramiz.
      Agar bosh to'lov bosilsa, to'lov qisqa: 23 oyi qoladi.
      Narigisida esa keyingi oydan to'lov bo'ladi."

   ============ 1) BOSH TO'LOVSIZ ============
   Shartnoma kunida hech qanday to'lov yo'q. To'lovlar KEYINGI OYDAN
   boshlanadi va to'liq N ta bo'ladi.
       24 oy, shartnoma 10.11.2026, to'lov kuni 10:
         1-to'lov   10.12.2026
         ...
         24-to'lov  10.11.2028

   ============ 2) BOSH TO'LOV BILAN ============
   Bosh to'lov SHARTNOMA KUNIDA olinadi va u BIRINCHI OY O'RNIGA
   hisoblanadi. Shuning uchun oylik to'lovlar bittaga KAM bo'ladi.
       24 oy, shartnoma 10.11.2026, to'lov kuni 10:
         Bosh to'lov  10.11.2026
         1-to'lov     10.12.2026
         ...
         23-to'lov    10.10.2028     <-- 23 ta (mijoz aytganidek)

   IKKALA HOLATDA HAM oylik to'lovlar keyingi oydan boshlanadi —
   farq faqat SONIDA (N yoki N-1) va bosh to'lov borligida.

   ============ NOZIK JOY — QISQA OYLAR ============
   To'lov kuni 31 bo'lsa, fevralda 31-sana yo'q. `new Date(yil,oy,31)`
   esa jimgina keyingi oyga o'tib ketadi (3-mart bo'lib qoladi) va
   jadvalni buzardi. Shuning uchun kun oyning haqiqiy uzunligiga
   qisqartiriladi: fevralda 28 (kabisa yilida 29), aprelda 30.
   ================================================================== */

/* Oyning oxirgi kuni (oy 0-11 tartibida) */
function oyningOxirgiKuni(yil, oy) {
  return new Date(yil, oy + 1, 0).getDate();
}

/* Shartnoma sanasidan `oyQoshish` oy keyingi, `payDay` kunidagi sana */
function calcDueDate(startTs, payDay, oyQoshish) {
  const d = new Date(startTs);
  const norm = new Date(d.getFullYear(), d.getMonth() + oyQoshish, 1);
  const kun = Math.min(payDay, oyningOxirgiKuni(norm.getFullYear(), norm.getMonth()));
  return new Date(norm.getFullYear(), norm.getMonth(), kun).getTime();
}

/* ==================================================================
   V231 — YANGI JADVAL QOIDASI (jadvalV: 2)
   ------------------------------------------------------------------
   MIJOZ: "24 oyga shartnoma qo'shsam, bugungi sana kiritildimi —
   1-oyi to'landi deb hisoblansin, keyingi oydan 23 oyi qolsin".
   Va: "mijoz bugun 300$ berdi, keyingi oy 220$ bersa qutiladi".

   Shuning uchun:
     * 1-oy = SHARTNOMA KUNI, o'zi "to'landi" bo'ladi (pul shu kuni
       olinadi). Admin xato bo'lsa katakchani bosib qaytaradi.
     * 2..N-oy = keyingi oydan, to'lov kunida.
     * Har to'lovning O'Z summasi bor (`amount`). 1-oy summasi
       boshqa bo'lishi mumkin (300$), qolganlari — oylik (220$).
   Jami oylar soni = muddat (24 oy -> 24 ta katakcha: 1 tasi to'langan,
   23 tasi qolgan).
   ================================================================== */
const JADVAL_V = 2;
function jadvalQur2(startTs, payDay, months, monthly, birinchi, eskiTolovlar) {
  const eski = eskiTolovlar || [];
  const payments = [];
  const bosh = kunBoshi(startTs);
  for (let i = 0; i < months; i++) {
    const month = i + 1;
    const dueDate = i === 0 ? bosh : calcDueDate(startTs, payDay, i);
    const old = eski.find(p => p.month === month);
    payments.push({
      month,
      dueDate,
      /* to'langan oyning summasi o'zgarmaydi (oylik keyin o'zgartirilsa ham) */
      amount: i === 0 ? birinchi : ((old && old.status === 'paid' && Number(old.amount) > 0) ? Number(old.amount) : monthly),
      status: old ? old.status : (i === 0 ? 'paid' : 'pending'),
      paidAt: old ? (old.paidAt || null) : (i === 0 ? bosh : null),
      tg: (old && old.tg) || {},
      izohlar: (old && Array.isArray(old.izohlar)) ? old.izohlar : []
    });
  }
  return payments;
}
/* ESKI (bosh to'lovli) shartnomani yangi qoidaga o'tkazish: bosh to'lov
   1-oy bo'lib (to'langan) jadval boshiga qo'shiladi, qolgan oylar
   raqami bittaga suriladi. Bir marta, ro'yxat o'qilganda. */
function eskiBoshniKochir(c) {
  if (c.jadvalV === JADVAL_V || !(Number(c.downPayment) > 0) || !Array.isArray(c.payments)) return null;
  const monthly = Number(c.monthlyPayment) || 0;
  const bosh = Number(c.downPaymentDueDate) || kunBoshi(Number(c.createdAt) || Date.now());
  const qolgan = c.payments.slice().sort((a, b) => a.month - b.month).map((p, i) => Object.assign({}, p, {
    month: i + 2, amount: Number(p.amount) > 0 ? Number(p.amount) : monthly
  }));
  const payments = [{
    month: 1, dueDate: bosh, amount: Number(c.downPayment),
    status: 'paid', paidAt: Number(c.downPaymentPaidAt) || bosh, tg: { tolandi: bosh }, izohlar: []
  }].concat(qolgan);
  return {
    payments, totalMonths: payments.length, jadvalV: JADVAL_V,
    eskiBoshTolov: Number(c.downPayment),
    downPayment: 0, downPaymentDueDate: null, downPaymentStatus: null, downPaymentPaidAt: null
  };
}

/* Kunning boshiga keltiradi */
function kunBoshi(ts) {
  const d = new Date(ts);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/* NECHTA OYLIK TO'LOV BO'LADI — bosh to'lov birinchi oy o'rniga
   hisoblangani uchun bittaga kam. */
function oylikSoni(months, boshTolovBor) {
  return boshTolovBor ? Math.max(0, months - 1) : months;
}

/* JADVALNI QURADI. `eskiTolovlar` — tahrirlashda to'langan oylar
   saqlanib qolsin. */
function jadvalQur(startTs, payDay, months, boshTolovBor, eskiTolovlar) {
  const eski = eskiTolovlar || [];
  const n = oylikSoni(months, boshTolovBor);
  const payments = [];
  for (let i = 0; i < n; i++) {
    const dueDate = calcDueDate(startTs, payDay, i + 1);   /* keyingi oydan */
    const old = eski.find(p => p.month === i + 1);
    payments.push({
      month: i + 1,
      dueDate,
      status: old ? old.status : 'pending',
      paidAt: old ? old.paidAt : null,
      /* V215: shu oy uchun yuborilgan Telegram eslatmalari belgilari —
         tahrirlashdan keyin xabarlar qayta yuborilib ketmasin */
      tg: (old && old.tg) || {},
      /* V216: shu oy uchun admin izohlari — tahrirlashda yo'qolmasin */
      izohlar: (old && Array.isArray(old.izohlar)) ? old.izohlar : []
    });
  }
  return payments;
}

// Berilgan shartnomaga kim tegishligini (huquqni) tekshiradi: bosh admin
// — hammasiga; oddiy admin — faqat o'zi qo'shganiga.
function canAccessContract(decoded, contractData) {
  if (decoded.superAdmin === true) return true;
  return contractData.addedByUid === decoded.uid;
}

// Ro'yxatni izolyatsiya qoidasiga ko'ra filtrlaydi (qarang: admin-finance.js
// dagi bir xil mantiq).
function filterContracts(docs, targetUid, includeLegacy) {
  return docs.filter(d => {
    const c = d.data();
    if (c.addedByUid === targetUid) return true;
    if (!c.addedByUid && includeLegacy) return true;
    return false;
  });
}

async function listContracts(decoded, body) {
  const isSuper = decoded.superAdmin === true;
  const callerUid = decoded.uid;
  const requestedViewUid = typeof body.viewUid === 'string' ? body.viewUid : null;
  const viewUid = (isSuper && requestedViewUid) ? requestedViewUid : null;

  const snap = await db.collection(COLLECTION).orderBy('createdAt', 'desc').get();

  let docs;
  if (isSuper && !viewUid) {
    // Bosh adminning o'z (standart) ko'rinishi — HAMMASI, hech qanday filtr yo'q.
    docs = snap.docs;
  } else {
    const targetUid = viewUid || callerUid;
    docs = filterContracts(snap.docs, targetUid, false);
  }

  const contracts = [];
  for (const d of docs) {
    let c = { id: d.id, ...d.data() };
    const k = eskiBoshniKochir(c);
    if (k) {
      try { await d.ref.update(k); } catch (e) { console.error('Bosh to\'lovni ko\'chirishda xato', d.id, e && e.message); }
      c = Object.assign(c, k);
    }
    contracts.push(c);
  }
  return { contracts };
}

/* MAYDON CHEGARALARI (V120).
   ------------------------------------------------------------------
   SABAB: "Shartnoma qo'shish" bosilganda ba'zan Netlify'ning
   "Request payload size exceeds the limit" xatosi chiqardi — ya'ni
   so'rov hajmi platforma chegarasidan oshib ketgan va funksiya UMUMAN
   ishga tushmagan. Hajm bitta maydonga juda katta matn tushganda
   oshadi (masalan izohga rasm yoki uzun matn joylashtirilsa).
   Brauzer tomonida ham chegara qo'yildi (maxlength + kesish), lekin
   ASOSIY himoya SHU YERDA: so'rov qayerdan kelishidan qat'i nazar,
   bazaga faqat shu uzunlikdagi qiymat tushadi. Uzun matn xato
   qaytarmaydi — shunchaki KESILADI, ya'ni admin ishi to'xtab
   qolmaydi. */
const CHEGARA = {
  customerName: 100, customerPhone: 30, region: 60, number: 30,
  additionalInfo: 500, passportNumber: 30, birthDate: 20,
  permanentAddress: 300, startDate: 20
};
function matn(body, kalit) {
  return String(body[kalit] == null ? '' : body[kalit]).slice(0, CHEGARA[kalit] || 200).trim();
}

async function addContract(body, decoded) {
  const name = matn(body, 'customerName');
  const phone = matn(body, 'customerPhone');
  const region = matn(body, 'region');
  const number = matn(body, 'number');
  /* Son maydonlar ham aqlli chegarada bo'lsin (jadval cheksiz
     uzun bo'lib ketmasin — 600 oy = 50 yil, bundan ortig'i xato). */
  const months = Math.min(Math.max(Number(body.totalMonths) || 0, 0), 600);
  const monthly = Math.min(Math.max(Number(body.monthlyPayment) || 0, 0), 1e12);
  const payDay = Math.min(Math.max(Number(body.paymentDay) || 1, 1), 31);
  const info = matn(body, 'additionalInfo');
  const passportNumber = matn(body, 'passportNumber');
  const birthDate = matn(body, 'birthDate');
  const permanentAddress = matn(body, 'permanentAddress');
  const jshshir = /^\d{14}$/.test(String(body.jshshir || '').replace(/\D/g, '')) ? String(body.jshshir).replace(/\D/g, '') : '';
  /* V244: shartnoma qanday tuzilgan (ichki): mijoz o'z ishtirokida | onlayn */
  const tuzilish = ['ishtirokida', 'onlayn'].includes(body.tuzilish) ? body.tuzilish : '';
  const startDateVal = matn(body, 'startDate');
  /* Valyuta — so'm yoki dollar. Hisob-kitob o'zgarmaydi, faqat qaysi
     valyutada ekani saqlanadi va hamma joyda shunday ko'rsatiladi. */
  const currency = String(body.currency || '').toUpperCase() === 'USD' ? 'USD' : 'UZS';

  if (!name || !phone || !region || !number || months <= 0 || monthly <= 0) {
    const err = new Error("Barcha maydonlarni to'g'ri to'ldiring");
    err.statusCode = 400;
    throw err;
  }

  let contractId = randomContractId();
  for (let attempt = 0; attempt < 5; attempt++) {
    const existing = await db.collection(COLLECTION).doc(contractId).get();
    if (!existing.exists) break;
    contractId = randomContractId();
  }

  const startTs = startDateVal ? new Date(startDateVal + 'T00:00:00').getTime() : Date.now();

  /* V231: "1-oy to'lovi boshqa summa" — ptichka (eski nomi "bosh to'lov")
     yoqilgan va summa berilgan bo'lsa 1-oy shu summa, aks holda oylik. */
  const birinchiSumma = (!!body.hasDownPayment && Number(body.downPayment) > 0)
    ? Math.min(Number(body.downPayment), 1e12) : monthly;
  /* (V143 dagi eski bosh to'lov qoidasi endi ishlatilmaydi — pastdagi
     o'zgaruvchilar faqat moslik uchun.) Admin formasidagi ptichka yoqilgan bo'lsa,
     summa ham kelishi kerak; summa 0 yoki kelmagan bo'lsa — bosh
     to'lov YO'Q deb hisoblanadi (ptichka adashib bosilgan bo'lishi
     mumkin, yarim holat bilan shartnoma yaratmaymiz). */
  const downPayment = Math.min(Math.max(Number(body.downPayment) || 0, 0), 1e12);
  const boshTolovBor = false;   /* V231: bosh to'lov endi 1-oyning o'zi */
  void downPayment;

  const payments = jadvalQur2(startTs, payDay, months, monthly, birinchiSumma, null);

  let customerChatId = null;
  try {
    const phoneDigits = phone.replace(/\D/g, '').slice(-9);
    const ordersSnap = await db.collection('orders').orderBy('createdAtSort', 'desc').limit(500).get();
    const matchOrder = ordersSnap.docs
      .map(d => d.data())
      .find(o => o.customerChatId && (o.phone || '').replace(/\D/g, '').slice(-9) === phoneDigits);
    if (matchOrder) customerChatId = matchOrder.customerChatId;
  } catch (e) { console.error('customerChatId topishda xato:', e); }

  await db.collection(COLLECTION).doc(contractId).set({
    contractId, customerName: name, customerPhone: phone, region, number,
    /* QIDIRUV MAYDONI (V122). Mijoz kabineti shartnomani TELEFON
       bo'yicha topadi. Firestore faqat ANIQ moslik bo'yicha qidira
       oladi, telefon esa turli ko'rinishda yozilishi mumkin
       ("+998 90 123-45-67", "998901234567"...). Shu sabab oxirgi 9
       raqam alohida, toza holda saqlanadi — xuddi `orders` dagi
       `phoneNormalized` kabi. Busiz kabinet butun to'plamni o'qishga
       majbur bo'lardi (qimmat va sekin). */
    phoneNormalized: phone.replace(/\D/g, '').slice(-9),
    numberNormalized: number.replace(/\D/g, '').slice(-9),
    totalMonths: months, monthlyPayment: monthly, currency, paymentDay: payDay,
    /* Bosh to'lov alohida maydonlarda saqlanadi, `payments` ichiga
       QO'SHILMAYDI. Sababi: butun tizim bo'ylab "to'langan oylar",
       "qolgan summa", eslatmalar va PDF `payments` ro'yxatini OYLIK
       to'lovlar deb biladi. Bosh to'lovni o'sha ro'yxatga tiqib
       qo'ysak, 24 oylik shartnoma 25 oylik bo'lib ko'rinib, barcha
       hisob-kitob buzilardi. */
    downPayment: 0, downPaymentDueDate: null, downPaymentStatus: null, downPaymentPaidAt: null,
    jadvalV: JADVAL_V,
    additionalInfo: info, createdAt: startTs, payments, contractStatus: 'active',
    qoshilganAt: Date.now(),   /* V271: shartnoma HAQIQATAN kiritilgan vaqt (kunlik hisobot uchun) */
    customerChatId, passportNumber, birthDate, permanentAddress, jshshir, tuzilish,
    /* V251: qurilmalar ro'yxati (buyurtmadan topilgan chat — 1-qurilma) */
    tgQurilmalar: customerChatId ? [{ chatId: String(customerChatId), usul: 'buyurtma', at: Date.now(), birinchi: Date.now(), faol: true }] : [],
    tgChatIdlar: customerChatId ? [String(customerChatId)] : [],
    // Kim qo'shgani — HAR DOIM tekshirilgan tokendan olinadi, mijoz
    // tomonidan yuborilmaydi (qarang: getSummary/list izolyatsiya mantig'i).
    addedByUid: decoded.uid
  });

  // Agar shu raqam "Shaxsiy baza"da (o'zimizning qo'limizdagi raqamlar
  // ro'yxati) mavjud bo'lsa — endi mijozga kredit sifatida berilgani
  // uchun avtomatik "yopiq" deb belgilaymiz (band bo'lib qoldi).
  try {
    const numDigits = number.replace(/\D/g, '');
    if (numDigits) {
      const personalSnap = await db.collection('personal_numbers').get();
      const match = personalSnap.docs.find(d => {
        const pd = String(d.data().number || '').replace(/\D/g, '');
        return pd && (pd === numDigits || pd.slice(-9) === numDigits.slice(-9));
      });
      if (match && match.data().status !== 'yopiq') {
        await match.ref.update({ status: 'yopiq', closedAt: Date.now(), linkedContractId: contractId });
      }
    }
  } catch (e) { console.error('Shaxsiy bazani avtomatik yopishda xato:', e); }

  await J.yoz(decoded, {
    bolim: 'credit', amal: 'qoshildi', obyektId: contractId, obyekt: contractId + ' · ' + name,
    matn: "Yangi shartnoma: " + (number || '—') + ' · ' + months + ' oy × ' + jPul(monthly, currency)
      + (tuzilish ? ' · ' + (tuzilish === 'onlayn' ? 'onlayn' : "mijoz o'z ishtirokida") : '')
  });
  return { id: contractId, contractId, customerChatId };
}

async function updatePayment(body, decoded) {
  const id = String(body.id || '').slice(0, 40);
  const month = Number(body.month);
  if (!id || !month) { const err = new Error('id va oy kerak'); err.statusCode = 400; throw err; }

  const ref = db.collection(COLLECTION).doc(id);
  const doc = await ref.get();
  if (!doc.exists) { const err = new Error('Shartnoma topilmadi'); err.statusCode = 404; throw err; }
  const data = doc.data();
  if (!canAccessContract(decoded, data)) {
    const err = new Error('Bu shartnomaga ruxsatingiz yo\'q');
    err.statusCode = 403;
    throw err;
  }

  let tolandi = null, ozgardi = null;
  const kim = jKim(decoded);
  const payments = data.payments.map(p => {
    if (p.month === month) {
      const newStatus = p.status === 'paid' ? 'pending' : 'paid';
      /* V241: KIM belgilagani to'lovning o'zida ham saqlanadi */
      const yangi = { ...p, status: newStatus, paidAt: newStatus === 'paid' ? Date.now() : null };
      if (newStatus === 'paid') { yangi.paidBy = kim; delete yangi.qaytardi; }
      else { yangi.qaytardi = { kim, at: Date.now(), eskiPaidAt: p.paidAt || null, eskiPaidBy: p.paidBy || '' }; delete yangi.paidBy; }
      if (newStatus === 'paid') tolandi = yangi;
      ozgardi = yangi;
      return yangi;
    }
    return p;
  });
  if (!ozgardi) { const err = new Error('Bunday oy yo‘q'); err.statusCode = 404; throw err; }

  /* V215: MIJOZGA DARHOL "X-OY TO'LOVI QABUL QILINDI".
     Faqat mijoz botga ulangan bo'lsa va shu oy uchun avval yuborilmagan
     bo'lsa (admin xato bosib, qaytarib, yana bosganda ikki marta
     ketmasin). Xabar yuborilmasa ham to'lov saqlanadi — jurnalda xato
     ko'rinadi, jadval esa 3 kun ichida qayta urinadi. */
  const patch = { payments };
  let xabar = null;
  if (tolandi && K.faolChatlar(data).length && !(tolandi.tg && tolandi.tg.tolandi)) {
    const joriy = Object.assign({}, data, { payments });
    const r = await K.yuborHammaga(data, K.matnTolandi(joriy, tolandi));   /* V251: barcha faol qurilmalarga */
    tolandi.tg = Object.assign({}, tolandi.tg || {}, { tolandi: Date.now() });
    patch.tgJurnal = K.jurnalgaQosh(data.tgJurnal, K.jurnalYozuvi(K.holat(joriy).hammasi ? 'yakun' : 'tolandi', r, { oy: tolandi.month }));
    xabar = r.ok ? 'yuborildi' : ('yuborilmadi: ' + r.xato);
    /* V283: mijozga raqamlangan PDF kvitansiya ham ketadi */
    try {
      const HP = require('./lib/hujjatPdf');
      const kv = await HP.kvitansiya(Object.assign({ contractId: data.contractId || id }, joriy), tolandi.month);
      for (const c of K.faolChatlar(data)) await K.hujjatYubor(c, kv.buf, kv.nom, '🧾 <b>' + kv.raqam + '</b> — ' + tolandi.month + '-oy to‘lovi kvitansiyasi');
      tolandi.tg.kv = Date.now();
    } catch (e) { console.error('KVITANSIYA YUBORILMADI', e && e.message); }
  }
  await ref.update(patch);
  const summa = Number(ozgardi.amount) > 0 ? Number(ozgardi.amount) : data.monthlyPayment;
  await J.yoz(decoded, {
    bolim: 'credit', amal: tolandi ? 'tolandi' : 'tolov_qaytarildi', obyektId: id, obyekt: jBelgi(data, id),
    matn: tolandi
      ? month + "-oy to'lovi TO'LANDI deb belgilandi · " + jPul(summa, data.currency)
      : month + "-oy to'lovi belgisi BEKOR QILINDI (to'lanmagan holatga qaytdi) · " + jPul(summa, data.currency)
  });
  return { ok: true, xabar };
}

async function updateContract(body, decoded) {
  const id = String(body.id || '').slice(0, 40);
  if (!id) { const err = new Error('id kerak'); err.statusCode = 400; throw err; }

  const ref = db.collection(COLLECTION).doc(id);
  const doc = await ref.get();
  if (!doc.exists) { const err = new Error('Shartnoma topilmadi'); err.statusCode = 404; throw err; }
  const existing = doc.data();
  if (!canAccessContract(decoded, existing)) {
    const err = new Error('Bu shartnomaga ruxsatingiz yo\'q');
    err.statusCode = 403;
    throw err;
  }

  /* V120: tahrirlashda ham AYNAN SHU chegaralar (qarang: addContract) */
  const payDay = Math.min(Math.max(Number(body.paymentDay) || 1, 1), 31);
  const newTotalMonths = Math.min(Math.max(Number(body.totalMonths) || 1, 1), 600);
  const sanaMatn = matn(body, 'startDate');
  /* V231: sana kelmasa — MAVJUD sana saqlanadi (ilgari bugunga o'zgarib qolardi) */
  const newStartTs = sanaMatn ? new Date(sanaMatn + 'T00:00:00').getTime() : (Number(existing.createdAt) || Date.now());

  /* BOSH TO'LOV — tahrirlashda. `hasDownPayment` yuborilmagan bo'lsa
     (eski panel yoki boshqa chaqiruv) mavjud holat SAQLANADI, aks
     holda shartnomani tahrirlash bosh to'lovni jimgina o'chirib
     yuborardi. */
  const eskiBoshBor = Number(existing.downPayment) > 0;
  const boshBerilgan = Object.prototype.hasOwnProperty.call(body, 'hasDownPayment');
  const yangiBoshSumma = boshBerilgan
    ? Math.min(Math.max(Number(body.downPayment) || 0, 0), 1e12)
    : Number(existing.downPayment) || 0;
  const boshTolovBor = boshBerilgan ? (!!body.hasDownPayment && yangiBoshSumma > 0) : eskiBoshBor;

  const yangiOylik = Math.min(Math.max(Number(body.monthlyPayment) || 0, 0), 1e12);
  /* V231: yangi qoidadagi (yoki bosh to'lovdan ko'chirilgan) shartnoma */
  const v2 = existing.jadvalV === JADVAL_V;
  let birinchi = yangiOylik;
  if (v2) {
    const eski1 = (existing.payments || []).find(p => p.month === 1);
    if (boshBerilgan) birinchi = (!!body.hasDownPayment && yangiBoshSumma > 0) ? yangiBoshSumma : yangiOylik;
    else if (eski1 && Number(eski1.amount) > 0 && Number(eski1.amount) !== Number(existing.monthlyPayment)) birinchi = Number(eski1.amount);
  }
  const payments = v2
    ? jadvalQur2(newStartTs, payDay, newTotalMonths, yangiOylik, birinchi, existing.payments || [])
    : jadvalQur(newStartTs, payDay, newTotalMonths, boshTolovBor, existing.payments || []);

  const yangiMaydon = {
    customerName: matn(body, 'customerName'),
    customerPhone: matn(body, 'customerPhone'),
    phoneNormalized: matn(body, 'customerPhone').replace(/\D/g, '').slice(-9),
    region: matn(body, 'region'),
    number: matn(body, 'number'),
    numberNormalized: matn(body, 'number').replace(/\D/g, '').slice(-9),
    monthlyPayment: Math.min(Math.max(Number(body.monthlyPayment) || 0, 0), 1e12),
    currency: String(body.currency || '').toUpperCase() === 'USD' ? 'USD' : 'UZS',
    additionalInfo: matn(body, 'additionalInfo'),
    passportNumber: matn(body, 'passportNumber'),
    birthDate: matn(body, 'birthDate'),
    permanentAddress: matn(body, 'permanentAddress'),
    /* V242: JSHSHIR — yuborilmasa (eski panel) mavjud qiymat saqlanadi */
    jshshir: Object.prototype.hasOwnProperty.call(body, 'jshshir')
      ? (/^\d{14}$/.test(String(body.jshshir || '').replace(/\D/g, '')) ? String(body.jshshir).replace(/\D/g, '') : '')
      : (existing.jshshir || ''),
    tuzilish: Object.prototype.hasOwnProperty.call(body, 'tuzilish')
      ? (['ishtirokida', 'onlayn'].includes(body.tuzilish) ? body.tuzilish : '')
      : (existing.tuzilish || ''),
    createdAt: newStartTs,
    paymentDay: payDay,
    totalMonths: newTotalMonths,
    downPayment: (!v2 && boshTolovBor) ? yangiBoshSumma : 0,
    downPaymentDueDate: (!v2 && boshTolovBor) ? kunBoshi(newStartTs) : null,
    /* To'langan bosh to'lov holati saqlanadi */
    downPaymentStatus: (!v2 && boshTolovBor) ? (existing.downPaymentStatus || 'pending') : null,
    downPaymentPaidAt: (!v2 && boshTolovBor) ? (existing.downPaymentPaidAt || null) : null,
    payments
  };
  await ref.update(yangiMaydon);

  /* V241: nima o'zgargani — eski → yangi */
  const NOM = { customerName: 'Ism', customerPhone: 'Telefon', region: 'Hudud', number: 'Raqam', monthlyPayment: 'Oylik',
    currency: 'Valyuta', additionalInfo: "Qo'shimcha", passportNumber: 'Pasport', birthDate: "Tug'ilgan sana",
    permanentAddress: 'Manzil', jshshir: 'JSHSHIR', tuzilish: 'Tuzilish usuli', createdAt: 'Boshlanish sanasi', paymentDay: "To'lov kuni", totalMonths: 'Muddat (oy)' };
  const sanaK = (v) => { const d = new Date(Number(v) + 5 * 3600000); return isNaN(d) ? '' : d.toISOString().slice(0, 10).split('-').reverse().join('.'); };
  const ozgarish = [];
  for (const k of Object.keys(NOM)) {
    let e = existing[k], y = yangiMaydon[k];
    if (k === 'createdAt') { e = sanaK(e); y = sanaK(y); }
    if (String(e == null ? '' : e) !== String(y == null ? '' : y)) ozgarish.push({ m: NOM[k], e: e == null ? '' : e, y: y == null ? '' : y });
  }
  const birE = (existing.payments || []).find(p => p.month === 1), birY = payments.find(p => p.month === 1);
  if (birE && birY && Number(birE.amount || 0) !== Number(birY.amount || 0)) ozgarish.push({ m: "1-oy summasi", e: birE.amount || '', y: birY.amount || '' });
  if (ozgarish.length) {
    await J.yoz(decoded, {
      bolim: 'credit', amal: 'tahrirlandi', obyektId: id, obyekt: jBelgi(existing, id),
      matn: 'Shartnoma tahrirlandi: ' + ozgarish.map(o => o.m).join(', '), ozgarish
    });
  }

  return { ok: true };
}

/* ==================================================================
   V215 — KREDIT BOTI: ADMIN AMALLARI
     botHavola    — mijozning shaxsiy bot havolasi (nusxalab yuboriladi)
     eslatmaYubor — joriy holat bo'yicha xabarni HOZIR yuborish
     tgUzish      — shartnomani Telegram'dan uzish (noto'g'ri odam ulangan bo'lsa)
   ================================================================== */
async function shartnomaOl(body, decoded) {
  const id = String(body.id || '').slice(0, 40);
  if (!id) { const err = new Error('id kerak'); err.statusCode = 400; throw err; }
  const ref = db.collection(COLLECTION).doc(id);
  const doc = await ref.get();
  if (!doc.exists) { const err = new Error('Shartnoma topilmadi'); err.statusCode = 404; throw err; }
  const data = doc.data();
  if (!canAccessContract(decoded, data)) {
    const err = new Error('Bu shartnomaga ruxsatingiz yo\'q'); err.statusCode = 403; throw err;
  }
  return { ref, data, id };
}
async function botHavolaOl(body, decoded) {
  const { data, id } = await shartnomaOl(body, decoded);
  return { havola: K.botHavola(data.contractId || id), ulangan: K.faolChatlar(data).length > 0 };
}
async function eslatmaYubor(body, decoded) {
  const { ref, data } = await shartnomaOl(body, decoded);
  if (!K.faolChatlar(data).length) {
    const err = new Error('Mijoz botga ulanmagan — avval unga bot havolasini yuboring'); err.statusCode = 400; throw err;
  }
  const m = K.matnHolat(data, Date.now());
  const r = await K.yuborHammaga(data, m.matn);
  await ref.update({ tgJurnal: K.jurnalgaQosh(data.tgJurnal, K.jurnalYozuvi('qolda', r, { asl: m.tur, kim: decoded.email || decoded.uid || '' })) });
  await J.yoz(decoded, { bolim: 'credit', amal: 'eslatma', obyektId: body.id, obyekt: jBelgi(data, body.id),
    matn: 'Mijozga Telegram eslatma yuborildi' + (r.ok ? '' : ' (yetib bormadi: ' + r.xato + ')') });
  if (!r.ok) { const err = new Error('Telegram xabarni qabul qilmadi: ' + r.xato); err.statusCode = 502; throw err; }
  return { ok: true };
}
async function tgUzish(body, decoded) {
  const { ref, data } = await shartnomaOl(body, decoded);
  /* V251: HAMMA qurilma uziladi, lekin ro'yxatda qoladi (keyin qayta yoqish mumkin) */
  const kim = decoded.email || decoded.uid || '';
  const q = K.qurilmalar(data).map(x => x.faol === false ? x : Object.assign({}, x, { faol: false, uzilganAt: Date.now(), uzganKim: kim }));
  await ref.update(Object.assign(K.qurilmaPatch(q), {
    tgUlangan: null,
    tgJurnal: K.jurnalgaQosh(data.tgJurnal, K.jurnalYozuvi('uzildi', { ok: true }, { kim, hammasi: true }))
  }));
  await J.yoz(decoded, { bolim: 'credit', amal: 'telegram', obyektId: body.id, obyekt: jBelgi(data, body.id), matn: "Mijozning barcha Telegram qurilmalari uzildi" });
  return { ok: true, tgQurilmalar: K.qurilmaPatch(q).tgQurilmalar };
}
/* V251: BITTA qurilmani uzish yoki qayta yoqish */
async function tgQurilma(body, decoded) {
  const { ref, data } = await shartnomaOl(body, decoded);
  const chatId = String(body.chatId || '').slice(0, 30);
  const amal = body.amal === 'yoqish' ? 'yoqish' : 'uzish';
  const kim = decoded.email || decoded.uid || '';
  const q = K.qurilmalar(data);
  const i = q.findIndex(x => x.chatId === chatId);
  if (i < 0) { const err = new Error('Qurilma topilmadi'); err.statusCode = 404; throw err; }
  q[i] = amal === 'uzish'
    ? Object.assign({}, q[i], { faol: false, uzilganAt: Date.now(), uzganKim: kim })
    : Object.assign({}, q[i], { faol: true, uzilganAt: null, uzganKim: null, qaytaYoqildi: Date.now(), yoqganKim: kim });
  const patch = K.qurilmaPatch(q);
  const nom = q[i].ism || (q[i].username ? '@' + q[i].username : 'chat ' + chatId);
  await ref.update(Object.assign({}, patch, {
    tgJurnal: K.jurnalgaQosh(data.tgJurnal, K.jurnalYozuvi(amal === 'uzish' ? 'uzildi' : 'ulandi', { ok: true }, { kim, qurilma: nom, qolda: true }))
  }));
  await J.yoz(decoded, { bolim: 'credit', amal: 'telegram', obyektId: body.id, obyekt: jBelgi(data, body.id),
    matn: (amal === 'uzish' ? 'Telegram qurilmasi uzildi: ' : 'Telegram qurilmasi qayta yoqildi: ') + nom });
  return { ok: true, tgQurilmalar: patch.tgQurilmalar, customerChatId: patch.customerChatId };
}

/* V242: SHARTNOMA PDF (admin) — "Muvaffaqiyatli" oynasidagi
   "PDF yuklab olish" va "Shartnomani yuborish" tugmalari uchun. */
async function shartnomaPdf(body, decoded) {
  const { data, id } = await shartnomaOl(body, decoded);
  const buf = await buildContractPdfBuffer(Object.assign({ contractId: id }, data));
  /* havola — QR kod ichidagi imzolangan manzil (faqat shu shartnomaning PDF'i ochiladi) */
  return { nom: 'Shartnoma-' + (data.contractId || id) + '.pdf', pdf: buf.toString('base64'), havola: qrHavola(data.contractId || id) };
}

/* V216: OY IZOHI — har oy to'loviga admin izohi (va'da sanasi bilan).
   Bir oyda bir nechta izoh bo'lishi mumkin (mijoz va'dasini o'zgartirsa,
   tarix saqlanadi). */
const IZOH_MAX = 20;
async function oyIzoh(body, decoded) {
  const { ref, data } = await shartnomaOl(body, decoded);
  const month = Number(body.month);
  const matnI = String(body.matn == null ? '' : body.matn).replace(/\s+/g, ' ').trim().slice(0, 500);
  const vada = /^\d{4}-\d{2}-\d{2}$/.test(String(body.vada || '')) ? String(body.vada) : '';
  if (!matnI && !vada) { const err = new Error('Izoh matnini yozing'); err.statusCode = 400; throw err; }
  const payments = Array.isArray(data.payments) ? data.payments : [];
  if (!payments.some(p => p.month === month)) { const err = new Error('Bunday oy jadvalda yo\'q'); err.statusCode = 400; throw err; }
  const yangi = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    matn: matnI, vada, tinch: !!(vada && body.tinch),
    at: Date.now(), kim: decoded.email || decoded.uid || ''
  };
  const yangiP = payments.map(p => p.month === month
    ? Object.assign({}, p, { izohlar: (Array.isArray(p.izohlar) ? p.izohlar : []).concat(yangi).slice(-IZOH_MAX) })
    : p);
  await ref.update({ payments: yangiP });
  await J.yoz(decoded, { bolim: 'credit', amal: 'izoh', obyektId: body.id, obyekt: jBelgi(data, body.id),
    matn: month + '-oyga izoh: ' + (matnI || '—') + (vada ? ' · va’da: ' + vada.split('-').reverse().join('.') : '') });
  return { ok: true, izoh: yangi };
}
async function oyIzohOchir(body, decoded) {
  const { ref, data } = await shartnomaOl(body, decoded);
  const month = Number(body.month);
  const izohId = String(body.izohId || '').slice(0, 40);
  let topildi = false, ochgan = null;
  const yangiP = (data.payments || []).map(p => {
    if (p.month !== month || !Array.isArray(p.izohlar)) return p;
    const qoldi = p.izohlar.filter(z => z && z.id !== izohId);
    if (qoldi.length !== p.izohlar.length) { topildi = true; ochgan = p.izohlar.find(z => z && z.id === izohId); }
    return Object.assign({}, p, { izohlar: qoldi });
  });
  if (!topildi) { const err = new Error('Izoh topilmadi'); err.statusCode = 404; throw err; }
  await ref.update({ payments: yangiP });
  await J.yoz(decoded, { bolim: 'credit', amal: 'izoh_ochirildi', obyektId: body.id, obyekt: jBelgi(data, body.id),
    matn: month + '-oy izohi o‘chirildi: ' + ((ochgan && ochgan.matn) || '—') + (ochgan && ochgan.kim ? ' (yozgan: ' + ochgan.kim + ')' : '') });
  return { ok: true };
}

/* ==================================================================
   V236 — ICHKI MA'LUMOT (faqat admin uchun, mijozga HECH QAYERDA
   ko'rinmaydi: kabinet, bot va PDF bu maydonni o'qimaydi).
     egasi      — raqam kimning nomida rasmiylashtirilgan
     tarif      — raqamdagi tarif
     opKredit   — raqamning operatordagi o'z krediti (har oy summa va kun)
     eslatma    — belgilangan sanada adminga Telegram eslatma
     izoh       — erkin izoh
   ================================================================== */
async function ichkiSaqla(body, decoded) {
  const { ref, data } = await shartnomaOl(body, decoded);
  const m = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
  const sanaOk = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '';
  const eski = data.ichki || {};
  const eslSana = sanaOk(body.eslatmaSana);
  const eslMatn = m(body.eslatmaMatn, 200);
  const eskiEsl = eski.eslatma || {};
  const opBor = !!body.opKredit;
  const ichki = {
    egasi: m(body.egasi, 120),
    tarif: m(body.tarif, 80),
    opKredit: opBor ? {
      summa: Math.min(Math.max(Number(body.opSumma) || 0, 0), 1e10),
      kun: Math.min(Math.max(Number(body.opKun) || 0, 0), 31),
      oylar: Math.min(Math.max(Number(body.opOylar) || 0, 0), 120)
    } : null,
    eslatma: eslSana ? {
      sana: eslSana, matn: eslMatn,
      /* sana yoki matn o'zgarsa — eslatma qaytadan yuboriladi */
      yuborildi: (eskiEsl.sana === eslSana && eskiEsl.matn === eslMatn) ? (eskiEsl.yuborildi || null) : null
    } : null,
    izoh: m(body.izoh, 500),
    opOxirgi: eski.opOxirgi || '',
    at: Date.now(), kim: decoded.email || decoded.uid || ''
  };
  await ref.update({ ichki });
  const IN = { egasi: 'Kimning nomida', tarif: 'Tarif', izoh: 'Izoh' };
  const ozgarish = Object.keys(IN).filter(k => (eski[k] || '') !== ichki[k]).map(k => ({ m: IN[k], e: eski[k] || '', y: ichki[k] }));
  const opM = (o) => o ? (o.summa + ' · ' + o.kun + '-kun' + (o.oylar ? ' · ' + o.oylar + ' oy' : '')) : '';
  if (opM(eski.opKredit) !== opM(ichki.opKredit)) ozgarish.push({ m: 'Operator krediti', e: opM(eski.opKredit), y: opM(ichki.opKredit) });
  const esM = (o) => o ? (o.sana + (o.matn ? ' · ' + o.matn : '')) : '';
  if (esM(eski.eslatma) !== esM(ichki.eslatma)) ozgarish.push({ m: 'Eslatma', e: esM(eski.eslatma), y: esM(ichki.eslatma) });
  if (ozgarish.length) await J.yoz(decoded, { bolim: 'credit', amal: 'ichki', obyektId: body.id, obyekt: jBelgi(data, body.id),
    matn: "Ichki ma'lumot o'zgardi: " + ozgarish.map(o => o.m).join(', '), ozgarish });
  return { ok: true, ichki };
}

async function updateStatus(body, decoded) {
  const id = String(body.id || '').slice(0, 40);
  const statusKey = String(body.status || '').slice(0, 30);
  if (!id || !statusKey) { const err = new Error('id va status kerak'); err.statusCode = 400; throw err; }

  const ref = db.collection(COLLECTION).doc(id);
  const doc = await ref.get();
  if (!doc.exists) { const err = new Error('Shartnoma topilmadi'); err.statusCode = 404; throw err; }
  if (!canAccessContract(decoded, doc.data())) {
    const err = new Error('Bu shartnomaga ruxsatingiz yo\'q');
    err.statusCode = 403;
    throw err;
  }

  const eskiH = doc.data().contractStatus || 'active';
  await ref.update({ contractStatus: statusKey });
  const HN = { active: 'Faol', completed: 'Yakunlangan', cancelled: 'Bekor qilingan' };
  if (eskiH !== statusKey) {
    await J.yoz(decoded, {
      bolim: 'credit', amal: 'holat', obyektId: id, obyekt: jBelgi(doc.data(), id),
      matn: 'Shartnoma holati: ' + (HN[eskiH] || eskiH) + ' → ' + (HN[statusKey] || statusKey),
      ozgarish: [{ m: 'Holat', e: HN[eskiH] || eskiH, y: HN[statusKey] || statusKey }]
    });
  }
  return { ok: true };
}


/* ==================================================================
   V282 — UMUMIY ARXIV va MUAMMOLI (qo'lda)
   ------------------------------------------------------------------
   Arxiv — kredit bo'limidan butunlay chiqariladi (joy egallamasin,
   chalkashtirmasin). Faqat ikki holatda ruxsat:
     * to'liq yopilgan (hamma oy to'langan yoki "Yakunlandi");
     * mijoz HECH NARSA qilmagan — 1-oydan keyin bitta ham to'lov yo'q
       (xato kiritilgan, raqam qaytarildi va h.k.) — sabab majburiy.
   Qisman to'lab, qarzi qolgan mijoz ARXIVGA EMAS — "Muammoli"ga.
   Arxivdan chiqarish — hammasi avvalgi holatiga qaytadi.
   ================================================================== */
const ARXIV_SABAB = { yopildi: 'To‘liq yopilgan', xato: 'Xato kiritilgan', qaytarildi: 'Raqam qaytarildi / kelishuv bekor', boshqa: 'Boshqa sabab' };
async function arxivAmal(body, decoded) {
  const id = String(body.id || '').slice(0, 40);
  const ref = db.collection(COLLECTION).doc(id);
  const doc = await ref.get();
  if (!doc.exists) { const e = new Error('Shartnoma topilmadi'); e.statusCode = 404; throw e; }
  const d = doc.data();
  if (!canAccessContract(decoded, d)) { const e = new Error('Bu shartnomaga ruxsatingiz yo\'q'); e.statusCode = 403; throw e; }
  const KS = require('../../assets/kredit-stat.js');
  const sh = KS.shartnoma(d, Date.now());
  const kim = decoded.email || decoded.uid;

  if (body.amal === 'chiqar') {
    if (!d.arxiv) return { ok: true };
    const patch = { arxiv: admin.firestore.FieldValue.delete() };
    if (d.arxiv.eskiHolat !== undefined) patch.contractStatus = d.arxiv.eskiHolat || 'active';
    await ref.update(patch);
    await J.yoz(decoded, { bolim: 'credit', amal: 'holat', obyektId: id, obyekt: jBelgi(d, id), matn: 'Umumiy arxivdan chiqarildi — kredit bo‘limiga qaytdi' });
    return { ok: true };
  }

  /* arxivga qo'yish */
  const toliq = sh.tolangan >= sh.jami - 0.5 || d.contractStatus === 'completed';
  const hechNarsa = sh.tolangan <= sh.birinchi + 0.5;
  if (!toliq && !hechNarsa) {
    const e = new Error('Mijozda qarz bor (' + Math.round(sh.qarz).toLocaleString('ru-RU') + (sh.usd ? ' $' : ' so‘m') + ') va u qisman to‘lagan — arxivga emas, “Muammoli” bo‘limiga o‘tkazing.');
    e.statusCode = 409; e.muammoli = true; throw e;
  }
  let sabab = toliq ? 'yopildi' : String(body.sabab || '');
  if (!ARXIV_SABAB[sabab] || (!toliq && sabab === 'yopildi')) { const e = new Error('Arxivga o‘tkazish sababini tanlang'); e.statusCode = 400; throw e; }
  const izoh = String(body.izoh || '').trim().slice(0, 300);
  const arxiv = { at: Date.now(), kim, sabab, izoh, eskiHolat: d.contractStatus || 'active' };
  const patch = { arxiv };
  /* to'lanmagan oylar qolgan bo'lsa — eslatmalar to'xtasin */
  if (!toliq) patch.contractStatus = 'cancelled';
  else if (!d.contractStatus || d.contractStatus === 'active') patch.contractStatus = 'completed';
  await ref.update(patch);
  await J.yoz(decoded, { bolim: 'credit', amal: 'holat', obyektId: id, obyekt: jBelgi(d, id), matn: 'Umumiy arxivga o‘tkazildi · ' + ARXIV_SABAB[sabab] + (izoh ? ' · ' + izoh : '') });
  return { ok: true, sabab };
}
async function muammoliAmal(body, decoded) {
  const id = String(body.id || '').slice(0, 40);
  const ref = db.collection(COLLECTION).doc(id);
  const doc = await ref.get();
  if (!doc.exists) { const e = new Error('Shartnoma topilmadi'); e.statusCode = 404; throw e; }
  const d = doc.data();
  if (!canAccessContract(decoded, d)) { const e = new Error('Bu shartnomaga ruxsatingiz yo\'q'); e.statusCode = 403; throw e; }
  const q = body.qiymat === true;
  await ref.update({ muammoliQolda: q ? { at: Date.now(), kim: decoded.email || decoded.uid } : admin.firestore.FieldValue.delete() });
  await J.yoz(decoded, { bolim: 'credit', amal: 'holat', obyektId: id, obyekt: jBelgi(d, id), matn: q ? '“Muammoli” deb belgilandi (qo‘lda)' : '“Muammoli” belgisi olib tashlandi' });
  return { ok: true };
}

/* V285: HUJJAT SOZLAMALARI — rahbar F.I.Sh., lavozimi va HAQIQIY imzosi
   (rasm). Server-only: sys_config/hujjat_sozlama. Faqat bosh admin o'zgartiradi. */
async function hujjatSozlama() {
  try { const s = await db.collection('sys_config').doc('hujjat_sozlama').get(); return (s.exists && s.data()) || {}; } catch (e) { return {}; }
}
async function hujjatSozlamaSaqla(body, decoded) {
  if (decoded.superAdmin !== true) { const e = new Error('Faqat bosh admin o‘zgartira oladi'); e.statusCode = 403; throw e; }
  const rahbar = String(body.rahbar || '').trim().slice(0, 80), lavozim = String(body.lavozim || '').trim().slice(0, 60) || 'Rahbar';
  const patch = { rahbar, lavozim, at: Date.now(), kim: jKim(decoded) };
  if (body.imzo === null) patch.imzo = admin.firestore.FieldValue.delete();
  else if (body.imzo) {
    const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(body.imzo));
    if (!m) { const e = new Error('Imzo PNG rasm bo‘lishi kerak'); e.statusCode = 400; throw e; }
    const buf = Buffer.from(m[1], 'base64');
    if (buf.length > 200 * 1024 || buf.slice(1, 4).toString() !== 'PNG') { const e = new Error('Imzo rasmi noto‘g‘ri yoki juda katta (200 KB gacha)'); e.statusCode = 400; throw e; }
    patch.imzo = String(body.imzo);
  }
  await db.collection('sys_config').doc('hujjat_sozlama').set(patch, { merge: true });
  await J.yoz(decoded, { bolim: 'credit', amal: 'sozlama', obyekt: 'Hujjat sozlamalari', matn: 'Rahbar: ' + (rahbar || '—') + ' · ' + lavozim + (body.imzo === null ? ' · imzo o‘chirildi' : body.imzo ? ' · imzo yangilandi' : '') });
  return { ok: true };
}

/* V283: UNDIRUV — qo'ng'iroq / uchrashuv natijasi (shartnoma ichida, oxirgi 60 ta) */
const UND_TUR = { qongiroq: 'Qo‘ng‘iroq', uchrashuv: 'Uchrashuv', xabar: 'Xabar yuborildi', izoh: 'Izoh' };
const UND_NATIJA = { javob: 'Javob berdi', vada: 'To‘lashga va’da berdi', javobsiz: 'Javob bermadi', rad: 'To‘lashdan bosh tortdi', tolaydi: 'To‘lov qildi / qilmoqda', raqam: 'Raqam o‘chiq / noto‘g‘ri', boshqa: 'Boshqa' };
async function undiruvYoz(body, decoded) {
  const { ref, data, id } = await shartnomaOl(body, decoded);
  const tur = UND_TUR[body.tur] ? body.tur : 'qongiroq';
  const natija = UND_NATIJA[body.natija] ? body.natija : 'boshqa';
  const izoh = String(body.izoh || '').trim().slice(0, 400);
  let vadaSana = null;
  if (natija === 'vada') {
    const t = Date.parse(String(body.vadaSana || '') + 'T12:00:00+05:00');
    if (!(t > Date.now() - 86400000 && t < Date.now() + 120 * 86400000)) { const e = new Error('Va’da sanasini to‘g‘ri tanlang (bugundan 120 kungacha)'); e.statusCode = 400; throw e; }
    vadaSana = t;
  }
  const yoz = { at: Date.now(), kim: jKim(decoded), tur, natija, izoh };
  if (vadaSana) yoz.vadaSana = vadaSana;
  await ref.update({ undiruv: (Array.isArray(data.undiruv) ? data.undiruv : []).concat([yoz]).slice(-60) });
  await J.yoz(decoded, { bolim: 'credit', amal: 'undiruv', obyektId: id, obyekt: jBelgi(data, id),
    matn: UND_TUR[tur] + ' · ' + UND_NATIJA[natija] + (vadaSana ? ' · va’da: ' + new Date(vadaSana + 5 * 3600000).toISOString().slice(0, 10) : '') + (izoh ? ' · ' + izoh : '') });
  return { ok: true, yozuv: yoz };
}

// Eski (auto-ID) shartnomalarni contractId-ID'ga ko'chirish — bu butun
// bazaga ta'sir qiladigan bir martalik texnik amal, shu sabab FAQAT bosh
// admin uchun ochiq.
async function migrateContracts(decoded) {
  if (decoded.superAdmin !== true) {
    const err = new Error('Bu amal faqat bosh admin uchun');
    err.statusCode = 403;
    throw err;
  }
  const snap = await db.collection(COLLECTION).get();
  let migrated = 0, skipped = 0, qidiruv = 0;
  for (const docSnap of snap.docs) {
    const data = docSnap.data();
    const properId = data.contractId;

    /* V122: ESKI shartnomalarga qidiruv maydonlarini qo'shamiz —
       ularsiz mijoz kabineti shartnomani telefon bo'yicha topa
       olmaydi. Hujjat ID'si to'g'ri bo'lsa ham shu ish bajariladi. */
    const kerak = {};
    const tel = String(data.customerPhone || '').replace(/\D/g, '').slice(-9);
    const raq = String(data.number || '').replace(/\D/g, '').slice(-9);
    if (tel && data.phoneNormalized !== tel) kerak.phoneNormalized = tel;
    if (raq && data.numberNormalized !== raq) kerak.numberNormalized = raq;

    if (!properId || docSnap.id === properId) {
      if (Object.keys(kerak).length) {
        await docSnap.ref.update(kerak);
        qidiruv++;
      }
      skipped++;
      continue;
    }
    await db.collection(COLLECTION).doc(properId).set(Object.assign({}, data, kerak));
    await db.collection(COLLECTION).doc(docSnap.id).delete();
    migrated++;
    if (Object.keys(kerak).length) qidiruv++;
  }
  return { migrated, skipped, qidiruv };
}

exports.handler = async function (event) {
  /* V261: imzolangan havola orqali shartnoma PDF'i (GET ?t=...) */
  if (event.httpMethod === 'GET') {
    const PH = require('./lib/pdfHavola');
    const qs = event.queryStringParameters || {};
    /* V283: kvitansiya (kv) va ogohlantirish xati (og) */
    const hk = PH.tekshir(qs.t, 'kv') || PH.tekshir(qs.t, 'og');
    if (hk) {
      const tur = PH.tekshir(qs.t, 'kv') ? 'kv' : 'og';
      if (qs.r !== '1' && qs.y !== '1') return PH.pdfOyna(tur === 'kv' ? 'To‘lov kvitansiyasi' : 'Talabnoma');
      try {
        const [docId, oy] = String(hk.id).split('|');
        const { data, id } = await shartnomaOl({ id: docId }, hk.decoded);
        const HP = require('./lib/hujjatPdf');
        let r;
        if (tur === 'kv') r = await HP.kvitansiya(Object.assign({ contractId: id }, data), Number(oy));
        else {
          const at = Number(oy) || Date.now();
          const yoz = (data.undiruv || []).find(x => x.tur === 'xat' && x.at === at) || {};
          r = await HP.ogohXat(Object.assign({ contractId: id }, data), { at, kim: yoz.kim, sozlama: await hujjatSozlama() });
        }
        return PH.pdfJavob(r.buf, r.nom, qs.y === '1');
      } catch (e) { return PH.xatoSahifa(e.statusCode === 403 ? 'Ruxsat yo‘q' : (e.statusCode === 404 ? e.message : 'PDF tayyorlanmadi')); }
    }
    const h = PH.tekshir(qs.t, 'sh');
    if (!h) return PH.xatoSahifa('Havola eskirgan yoki noto‘g‘ri');
    if (qs.r !== '1' && qs.y !== '1') return PH.pdfOyna('Shartnoma');   /* V275: logotipli oyna */
    try {
      const { data, id } = await shartnomaOl({ id: h.id }, h.decoded);
      const buf = await buildContractPdfBuffer(Object.assign({ contractId: id }, data));
      return PH.pdfJavob(buf, 'Shartnoma-' + (data.contractId || id) + '.pdf', qs.y === '1');
    } catch (e) { return PH.xatoSahifa(e.statusCode === 403 ? 'Ruxsat yo‘q' : 'PDF tayyorlanmadi'); }
  }
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  let decoded;
  try {
    decoded = await requireAdmin(event, { feature: 'credit' });
  } catch (err) {
    return { statusCode: err.statusCode || 401, body: JSON.stringify({ ok: false, error: err.message }) };
  }

  let body = {};
  try { body = JSON.parse(event.body || '{}'); } catch (_) {}

  try {
    let result;
    switch (body.action) {
      case 'list':          result = await listContracts(decoded, body); break;
      case 'add':            result = await addContract(body, decoded); break;
      case 'updatePayment':  result = await updatePayment(body, decoded); break;
      case 'updateContract': result = await updateContract(body, decoded); break;
      case 'updateStatus':   result = await updateStatus(body, decoded); break;
      case 'arxiv':          result = await arxivAmal(body, decoded); break;   /* V282 */
      case 'muammoli':       result = await muammoliAmal(body, decoded); break; /* V282 */
      case 'undiruvYoz':     result = await undiruvYoz(body, decoded); break;   /* V283 */
      case 'hujjatSozlama': { const s = await hujjatSozlama(); result = { rahbar: s.rahbar || '', lavozim: s.lavozim || 'Rahbar', imzo: decoded.superAdmin === true ? (s.imzo || '') : (s.imzo ? 'bor' : '') }; break; }   /* V285 */
      case 'hujjatSozlamaSaqla': result = await hujjatSozlamaSaqla(body, decoded); break;   /* V285 */
      case 'kvHavola': {     /* V283: to'lov kvitansiyasi */
        const { data, id } = await shartnomaOl(body, decoded);
        const oy = Number(body.month);
        const p = (data.payments || []).find(x => x.month === oy);
        if (!p || p.status !== 'paid') { const e = new Error('Bu oy to‘lanmagan — kvitansiya yo‘q'); e.statusCode = 404; throw e; }
        result = { url: '/.netlify/functions/admin-credit?t=' + require('./lib/pdfHavola').yarat('kv', id + '|' + oy, decoded), nom: require('./lib/hujjatPdf').kvRaqam(Object.assign({ contractId: id }, data), oy) + '.pdf' };
        break;
      }
      case 'ogohXat': {      /* V283: rasmiy ogohlantirish xati (undiruv 4-bosqich) */
        const { ref, data, id } = await shartnomaOl(body, decoded);
        /* V284: talabnoma raqami, summasi va nazorat kodi shu paytda qayd qilinadi — keyin tekshirish uchun */
        const at = Date.now(), om = require('./lib/hujjatPdf').ogohMalumot(Object.assign({ contractId: data.contractId || id }, data), at);
        if (!om.kech.length) { const e = new Error('Mijozda muddati o‘tgan to‘lov yo‘q — talabnoma kerak emas'); e.statusCode = 400; throw e; }
        const yoz = { at, kim: jKim(decoded), tur: 'xat', natija: 'xat', izoh: 'Talabnoma ' + om.raqam + ' tayyorlandi', raqam: om.raqam, kod: om.kod, summa: Math.round(om.kechSum) };
        await ref.update({ undiruv: (Array.isArray(data.undiruv) ? data.undiruv : []).concat([yoz]).slice(-60) });
        await J.yoz(decoded, { bolim: 'credit', amal: 'undiruv', obyektId: id, obyekt: jBelgi(data, id), matn: 'Talabnoma ' + om.raqam + ' tayyorlandi · ' + jPul(om.kechSum, data.currency) });
        result = { url: '/.netlify/functions/admin-credit?t=' + require('./lib/pdfHavola').yarat('og', id + '|' + at, decoded), raqam: om.raqam };
        break;
      }
      case 'botHavola':      result = await botHavolaOl(body, decoded); break;
      case 'eslatmaYubor':   result = await eslatmaYubor(body, decoded); break;
      case 'tgUzish':        result = await tgUzish(body, decoded); break;
      case 'tgQurilma':      result = await tgQurilma(body, decoded); break;
      case 'ichkiSaqla':     result = await ichkiSaqla(body, decoded); break;
      case 'oyIzoh':         result = await oyIzoh(body, decoded); break;
      case 'oyIzohOchir':    result = await oyIzohOchir(body, decoded); break;
      case 'pdf':            result = await shartnomaPdf(body, decoded); break;
      case 'pdfHavola': {   /* V261 */
        const { data, id } = await shartnomaOl(body, decoded);
        result = { url: '/.netlify/functions/admin-credit?t=' + require('./lib/pdfHavola').yarat('sh', id, decoded), nom: 'Shartnoma-' + (data.contractId || id) + '.pdf' };
        break;
      }
      case 'migrate':        result = await migrateContracts(decoded); break;
      default: {
        const err = new Error("Noma'lum amal");
        err.statusCode = 400;
        throw err;
      }
    }
    return { statusCode: 200, body: JSON.stringify({ ok: true, ...result }) };
  } catch (err) {
    console.error('ADMIN-CREDIT XATOSI:', err);
    return { statusCode: err.statusCode || 500, body: JSON.stringify({ ok: false, error: err.message, muammoli: !!err.muammoli }) };
  }
};
