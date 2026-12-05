// ===========================================================================
// KREDIT MIJOZLARIGA TELEGRAM XABARLARI  (V215)
// ---------------------------------------------------------------------------
// MIJOZ SO'ROVI: "50 tadan ortiq kredit shartnoma bor, har oy ularni o'zim
// eslatib turaman — shuni botga o'tkazmoqchimiz. Mijoz botga bir marta
// o'zining shaxsiy ma'lumoti bilan kiradi; har oy to'lasa 'X-oy to'lov
// to'landi' deb xabar, qarzdorlik bo'lsa jiddiy, qonuniy qilib; to'lov
// kuniga 1 hafta, 3 kun va 1 kun qolganda eslatish. Admin qaysi mijoz
// ulanganini va qachon qanday xabar borganini ko'rib tursin."
//
// Bu fayl — butun tizimning YAGONA manbai:
//   • qaysi kuni qaysi xabar ketishi (bosqichlar),
//   • xabar matnlari (bitta joyda — tahrirlash oson),
//   • yuborish va jurnalga yozish,
//   • mijozning shaxsiy bot havolasi (imzolangan).
// Uni check-credit-payments.js (jadval), admin-credit.js (to'lov
// tasdig'i) va customer-bot-webhook.js (bot) ishlatadi.
//
// QONUNIY MATN QOIDASI: xabarlarda FAQAT shartnomada haqiqatan yozilgan
// shartlar keltiriladi (lib/contractPdf.js, 3-bo'lim): 30 kun kechiksa
// shartnoma bir tomonlama bekor bo'ladi, to'langan mablag' va raqam
// qaytarilmaydi. To'qima jarima, sud yoki boshqa tahdid YO'Q — bu ham
// to'g'ri emas, ham mijozni qochiradi.
// ===========================================================================
const crypto = require('crypto');

const KUN = 24 * 60 * 60 * 1000;
const TOSHKENT = 5 * 60 * 60 * 1000;          // UTC+5, yozgi vaqt yo'q
const SUPPORT_PHONE = '+998878880101';
const BEKOR_KUN = 30;                           // shartnoma 3-bo'limi

/* Eslatma bosqichlari (kunlar) */
const OLDIN = [7, 3, 1, 0];                     // to'lov kunigacha
const KECHIK = [1, 3, 7, 14, 21, 28];           // muddat o'tgandan keyin

/* Xabarlar faqat kunduzi ketadi — kechasi telefon jiringlamasin */
const SOAT_BOSH = 9, SOAT_OXIR = 20;

const kunT = (ts) => Math.floor((Number(ts) + TOSHKENT) / KUN);   // Toshkent sanasi (kun raqami)
const soatT = (ts) => new Date(Number(ts) + TOSHKENT).getUTCHours();
const kunduzmi = (now) => { const h = soatT(now); return h >= SOAT_BOSH && h < SOAT_OXIR; };

function sana(ts){
  const d = new Date(Number(ts) + TOSHKENT);
  const ik = (n) => String(n).padStart(2, '0');
  return ik(d.getUTCDate()) + '.' + ik(d.getUTCMonth() + 1) + '.' + d.getUTCFullYear();
}
function pul(n, cur){
  const s = Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return String(cur || '').toUpperCase() === 'USD' ? s + ' $' : s + " so'm";
}
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function chiroyliRaqam(n){
  const d = String(n || '').replace(/\D/g, '').slice(-9);
  if(d.length !== 9) return String(n || '');
  return '+998 ' + d.slice(0, 2) + ' ' + d.slice(2, 5) + ' ' + d.slice(5, 7) + ' ' + d.slice(7);
}

/* ---------------- Shartnoma holati ---------------- */
/* V231: to'lovning o'z summasi (1-oy boshqa bo'lishi mumkin) */
function summa(p, d){ return Number(p && p.amount) > 0 ? Number(p.amount) : (Number(d && d.monthlyPayment) || 0); }
function holat(d, now){
  now = now || Date.now();
  const payments = Array.isArray(d.payments) ? d.payments.slice().sort((a, b) => a.month - b.month) : [];
  const oylik = Number(d.monthlyPayment) || 0;
  const jami = Number(d.totalMonths) || payments.length || 0;
  const tolangan = payments.filter(p => p.status === 'paid').length;
  const kutilmoqda = payments.filter(p => p.status !== 'paid');
  const bugun = kunT(now);
  const kechikkan = kutilmoqda.filter(p => kunT(p.dueDate) < bugun);
  const keyingi = kutilmoqda.find(p => kunT(p.dueDate) >= bugun) || null;
  const yopiq = d.contractStatus === 'cancelled' || d.contractStatus === 'completed';
  const eskiKechik = kechikkan[0] || null;
  return {
    payments, oylik, jami, tolangan, yopiq,
    qolganOy: Math.max(0, payments.length - tolangan),
    qarz: kutilmoqda.reduce((s, p) => s + summa(p, d), 0),
    kechikkan, kechikSumma: kechikkan.reduce((s, p) => s + summa(p, d), 0),
    kechikKun: eskiKechik ? bugun - kunT(eskiKechik.dueDate) : 0,
    eskiKechik, keyingi,
    keyingiKun: keyingi ? kunT(keyingi.dueDate) - bugun : null,
    hammasi: payments.length > 0 && tolangan === payments.length
  };
}

/* ---------------- Xabar matnlari ----------------
   HTML (Telegram parse_mode). Har biri {tur, matn} qaytaradi. */
const bosh = (d) => `Hurmatli <b>${esc(d.customerName || 'mijoz')}</b>,`;
const pastki = () => `\n\n📞 Murojaat: ${SUPPORT_PHONE}`;
const shartRaqam = (d) => `<b>№ ${esc(d.contractId || '')}</b> shartnoma (${esc(chiroyliRaqam(d.number))})`;

function matnOldin(d, p, kunlar){
  const h = holat(d);
  const qachon = kunlar === 0 ? '<b>bugun</b>'
    : kunlar === 1 ? '<b>ertaga</b>'
    : `<b>${kunlar} kundan keyin</b>`;
  const sarl = kunlar === 0 ? '📌 <b>Bugun to‘lov kuni</b>'
    : kunlar === 1 ? '⏰ <b>Ertaga to‘lov kuni</b>'
    : '📅 <b>To‘lov eslatmasi</b>';
  return sarl + '\n\n' + bosh(d) + '\n\n'
    + `${shartRaqam(d)} bo‘yicha <b>${p.month}-oy</b> to‘lovi ${qachon} — <b>${sana(p.dueDate)}</b>.\n\n`
    + `💰 Summa: <b>${pul(summa(p, d), d.currency)}</b>\n`
    + `📊 To‘langan: ${h.tolangan} / ${h.payments.length} oy\n\n`
    + (kunlar <= 1
        ? 'Iltimos, to‘lovni o‘z vaqtida amalga oshiring.'
        : 'To‘lovni oldindan rejalashtirib qo‘yishingizni so‘raymiz.')
    + pastki();
}

function matnTolandi(d, p){
  const h = holat(d);
  if(h.hammasi){
    return '🎉 <b>Barcha to‘lovlar yakunlandi!</b>\n\n' + bosh(d) + '\n\n'
      + `${shartRaqam(d)} bo‘yicha <b>${p.month}-oy</b> to‘lovi qabul qilindi va shu bilan barcha `
      + `${h.payments.length} oylik to‘lov to‘liq yakunlandi. Ishonchingiz uchun rahmat!\n\n`
      + 'Shartnomaning 4-bo‘limiga muvofiq, raqam 5 (besh) ish kuni ichida operatorning rasmiy '
      + 'shoxobchasida nomingizga o‘tkaziladi. Pasportingiz asl nusxasi bilan kelishingiz kerak bo‘ladi — '
      + 'vaqtini menejerimiz siz bilan kelishib oladi.' + pastki();
  }
  return '✅ <b>To‘lov qabul qilindi</b>\n\n' + bosh(d) + '\n\n'
    + `${shartRaqam(d)} bo‘yicha <b>${p.month}-oy</b> to‘lovi (${pul(summa(p, d), d.currency)}) qabul qilindi.\n\n`
    + `📊 To‘langan: <b>${h.tolangan} / ${h.payments.length}</b> oy\n`
    + `💳 Qolgan qarz: <b>${pul(h.qarz, d.currency)}</b>\n`
    + (h.keyingi ? `📅 Keyingi to‘lov: <b>${h.keyingi.month}-oy, ${sana(h.keyingi.dueDate)}</b>\n` : '')
    + (h.kechikkan.length ? `\n⚠️ Diqqat: hali ${h.kechikkan.length} oylik to‘lov kechikmoqda (${pul(h.kechikSumma, d.currency)}).\n` : '')
    + '\nRahmat!' + pastki();
}

/* Kechikish — bosqich oshgan sari jiddiyroq. */
function matnKechik(d, kun){
  const h = holat(d);
  const qoldi = Math.max(0, BEKOR_KUN - kun);
  const qator = `${shartRaqam(d)} bo‘yicha to‘lov muddati <b>${kun} kun</b> o‘tib ketdi.\n\n`
    + `⚠️ Kechikkan: <b>${h.kechikkan.length} oy</b> — <b>${pul(h.kechikSumma, d.currency)}</b>\n`
    + `📅 Birinchi kechikkan to‘lov: ${h.eskiKechik ? h.eskiKechik.month + '-oy, ' + sana(h.eskiKechik.dueDate) : '—'}\n`;
  const band = 'Shartnomaning 3-bo‘limiga muvofiq, to‘lov muddatidan 30 (o‘ttiz) kun va undan ortiq '
    + 'kechiksa, shartnoma bir tomonlama tarzda bekor hisoblanadi va bunday holatda to‘langan mablag‘ '
    + 'va raqamning o‘zi qaytarib berilmaydi.';
  if(kun < 3){
    return '⚠️ <b>To‘lov muddati o‘tdi</b>\n\n' + bosh(d) + '\n\n' + qator + '\n'
      + 'Iltimos, qarzdorlikni zudlik bilan bartaraf eting. Agar to‘lovni amalga oshirgan bo‘lsangiz, '
      + 'chekni menejerimizga yuboring.' + pastki();
  }
  if(kun < 14){
    return '❗️ <b>RASMIY OGOHLANTIRISH</b>\n\n' + bosh(d) + '\n\n' + qator + '\n'
      + band + `\n\nShartnoma bekor bo‘lishiga <b>${qoldi} kun</b> qoldi. Qarzdorlikni darhol to‘lashingizni `
      + 'talab qilamiz.' + pastki();
  }
  if(kun < 28){
    return '‼️ <b>TAKRORIY RASMIY OGOHLANTIRISH</b>\n\n' + bosh(d) + '\n\n' + qator + '\n'
      + band + `\n\n⏳ Shartnoma bekor bo‘lishiga <b>${qoldi} kun</b> qoldi.\n\n`
      + 'Qarzdorlik to‘lanmasa, shartnoma shartlari to‘liq qo‘llanadi. To‘lov bo‘yicha qiyinchilik '
      + 'bo‘lsa, bugunoq menejerimiz bilan bog‘laning.' + pastki();
  }
  return '🚨 <b>SO‘NGGI OGOHLANTIRISH</b>\n\n' + bosh(d) + '\n\n' + qator + '\n'
    + band + `\n\n⛔️ Shartnoma <b>${qoldi} kundan keyin</b> bekor qilinadi. Bu — so‘nggi ogohlantirish.\n\n`
    + 'Shartnomani saqlab qolish uchun qarzdorlikni darhol to‘lang yoki menejerimiz bilan bog‘laning.' + pastki();
}

function matnBekor(d){
  return '⛔️ <b>SHARTNOMA BEKOR QILINDI</b>\n\n' + bosh(d) + '\n\n'
    + `${shartRaqam(d)} bo‘yicha to‘lov 30 kundan ortiq kechikkani sababli, shartnomaning 3-bo‘limiga `
    + 'muvofiq ushbu shartnoma bir tomonlama tarzda bekor qilindi. Shartnoma shartlariga ko‘ra to‘langan '
    + 'mablag‘ va raqam qaytarib berilmaydi.' + pastki();
}

/* Bot / admin "hozir yuborish" — joriy holat bo'yicha mos matn */
function matnHolat(d, now){
  const h = holat(d, now);
  if(h.yopiq || h.hammasi) return { tur: 'holat', matn: shartnomaKarta(d, now) };
  if(h.kechikkan.length) return { tur: 'kechik', matn: matnKechik(d, h.kechikKun) };
  if(h.keyingi) return { tur: 'oldin', matn: matnOldin(d, h.keyingi, h.keyingiKun) };
  return { tur: 'holat', matn: shartnomaKarta(d, now) };
}

/* Botdagi "Shartnomalarim" kartochkasi */
function shartnomaKarta(d, now){
  const h = holat(d, now);
  const foiz = h.payments.length ? Math.round(h.tolangan / h.payments.length * 10) : 0;
  const chiziq = '▰'.repeat(foiz) + '▱'.repeat(10 - foiz);
  let hol;
  if(d.contractStatus === 'cancelled') hol = '⛔️ Bekor qilingan';
  else if(h.hammasi || d.contractStatus === 'completed') hol = '🎉 To‘liq yakunlangan';
  else if(h.kechikkan.length) hol = `⚠️ ${h.kechikKun} kun kechikmoqda`;
  else hol = '✅ Jadval bo‘yicha';
  return `📄 <b>Shartnoma № ${esc(d.contractId || '')}</b>\n`
    + `📱 ${esc(chiroyliRaqam(d.number))}\n\n`
    + `${chiziq}  ${h.tolangan} / ${h.payments.length} oy\n\n`
    + `Holat: <b>${hol}</b>\n`
    + `💰 Oylik to‘lov: <b>${pul(h.oylik, d.currency)}</b>\n`
    + (h.qarz > 0 ? `💳 Qolgan qarz: <b>${pul(h.qarz, d.currency)}</b>\n` : '')
    + (h.kechikkan.length ? `⚠️ Kechikkan: <b>${pul(h.kechikSumma, d.currency)}</b>\n` : '')
    + (h.keyingi && !h.yopiq ? `📅 Keyingi to‘lov: <b>${h.keyingi.month}-oy, ${sana(h.keyingi.dueDate)}</b>`
        + (h.keyingiKun === 0 ? ' (bugun)' : h.keyingiKun === 1 ? ' (ertaga)' : ` (${h.keyingiKun} kundan keyin)`) + '\n' : '');
}

function jadvalMatni(d, now){
  const h = holat(d, now);
  const bugun = kunT(now || Date.now());
  const qatorlar = h.payments.map(p => {
    const b = p.status === 'paid' ? '✅' : (kunT(p.dueDate) < bugun ? '⚠️' : '▫️');
    return `${b} ${String(p.month).padStart(2, ' ')}-oy · ${sana(p.dueDate)}`
      + (p.status === 'paid' && p.paidAt ? ` · to‘landi ${sana(p.paidAt)}` : '');
  });
  return `🗓 <b>To‘lov jadvali — № ${esc(d.contractId || '')}</b>\n\n<code>${qatorlar.join('\n')}</code>\n\n`
    + `Har oyning ${d.paymentDay || 1}-sanasi · ${pul(h.oylik, d.currency)}`;
}

/* ---------------- Qaysi eslatma ketishi kerak ----------------
   Qaytaradi: null yoki { tur:'oldin'|'kechik', kalit, oy, kun, matn }
   `p.tg` — o'sha oy uchun yuborilganlar: { o7:ts, o3:ts, o1:ts, o0:ts, k1:ts, … }.
   O'TKAZIB YUBORILGAN BOSQICH: tizim bir necha kun ishlamay qolsa yoki
   shartnoma kech qo'shilsa, eski bosqichlar BIRMA-BIR yuborilmaydi —
   faqat eng so'nggisi (haqiqiy kunlar soni bilan) yuboriladi. */
function kerakliEslatma(d, now){
  const h = holat(d, now);
  if(h.yopiq || h.hammasi) return null;
  if(h.kechikkan.length){
    const p = h.eskiKechik, kun = h.kechikKun, tg = p.tg || {};
    const yetgan = KECHIK.filter(k => kun >= k);
    if(!yetgan.length) return null;
    const eng = Math.max(...yetgan);
    if(tg['k' + eng]) return null;
    return { tur: 'kechik', oy: p.month, kun, kalitlar: yetgan.map(k => 'k' + k), kalit: 'k' + eng, matn: matnKechik(d, kun) };
  }
  if(!h.keyingi) return null;
  const p = h.keyingi, kun = h.keyingiKun, tg = p.tg || {};
  const yetgan = OLDIN.filter(m => kun <= m);
  if(!yetgan.length) return null;
  const eng = Math.min(...yetgan);
  if(tg['o' + eng]) return null;
  return { tur: 'oldin', oy: p.month, kun, kalitlar: yetgan.map(m => 'o' + m), kalit: 'o' + eng, matn: matnOldin(d, p, kun) };
}

/* ---------------- Yuborish ---------------- */
async function yubor(chatId, matn, kb){
  const token = process.env.CUSTOMER_BOT_TOKEN;
  if(!token || !chatId) return { ok: false, xato: 'bot yoki chat yo‘q' };
  try{
    const body = { chat_id: chatId, text: matn, parse_mode: 'HTML', disable_web_page_preview: true };
    if(kb) body.reply_markup = kb;
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
    const j = await r.json().catch(() => ({}));
    /* 403 — mijoz botni bloklagan: admin buni jurnalda ko'radi */
    return j && j.ok ? { ok: true } : { ok: false, xato: (j && j.description) || ('HTTP ' + r.status), blok: r.status === 403 };
  }catch(e){
    return { ok: false, xato: String((e && e.message) || e) };
  }
}

/* V283: hujjat (PDF) yuborish — to'lov kvitansiyasi */
async function hujjatYubor(chatId, buf, nom, izoh){
  const token = process.env.CUSTOMER_BOT_TOKEN;
  if(!token || !chatId) return { ok: false, xato: 'bot yoki chat yo‘q' };
  try{
    const f = new FormData();
    f.append('chat_id', String(chatId));
    if(izoh){ f.append('caption', izoh); f.append('parse_mode', 'HTML'); }
    f.append('document', new Blob([buf], { type: 'application/pdf' }), nom);
    const r = await fetch(`https://api.telegram.org/bot${token}/sendDocument`, { method: 'POST', body: f });
    const j = await r.json().catch(() => ({}));
    return j && j.ok ? { ok: true } : { ok: false, xato: (j && j.description) || ('HTTP ' + r.status), blok: r.status === 403 };
  }catch(e){ return { ok: false, xato: String((e && e.message) || e) }; }
}

/* ==================================================================
   V251 — BIR SHARTNOMA, BIR NECHTA QURILMA (Telegram chat)
   ------------------------------------------------------------------
   Ilgari shartnomada bitta `customerChatId` bor edi — mijoz boshqa
   telefondan ulansa, eskisi O'CHIB ketardi va hech qayerda qolmasdi.
   Endi `tgQurilmalar` ro'yxati:
     { chatId, ism, username, usul, at (oxirgi ulanish), birinchi,
       faol (true/false), uzilganAt, uzganKim }
   `tgChatIdlar` — FAOL chatlar (bot qidiruvi uchun, array-contains).
   `customerChatId` — eng oxirgi ulangan faol qurilma (eski kod uchun).
   Eski shartnomalar: `customerChatId` o'zi 1-qurilma sifatida o'qiladi.
   ================================================================== */
const QURILMA_MAX = 12;
function qurilmalar(d){
  const q = (Array.isArray(d && d.tgQurilmalar) ? d.tgQurilmalar : []).map(x => Object.assign({}, x, { chatId: String(x.chatId) }));
  if(d && d.customerChatId && !q.some(x => x.chatId === String(d.customerChatId))){
    const u = d.tgUlangan || {};
    q.push({ chatId: String(d.customerChatId), ism: u.ism || null, username: u.username || null,
             usul: u.usul || null, at: u.at || null, birinchi: u.at || null, faol: true });
  }
  return q;
}
function faolChatlar(d){ return qurilmalar(d).filter(x => x.faol !== false).map(x => x.chatId); }
function qurilmaPatch(q){
  /* juda ko'payib ketmasin: faollari + eng yangi uzilganlari */
  const faol = q.filter(x => x.faol !== false);
  const uzilgan = q.filter(x => x.faol === false).sort((a, b) => (b.uzilganAt || b.at || 0) - (a.uzilganAt || a.at || 0));
  const toza = faol.concat(uzilgan).slice(0, Math.max(QURILMA_MAX, faol.length));
  const asosiy = faol.slice().sort((a, b) => (b.at || 0) - (a.at || 0))[0];
  return { tgQurilmalar: toza, tgChatIdlar: faol.map(x => x.chatId), customerChatId: asosiy ? asosiy.chatId : null };
}
/* Barcha FAOL qurilmalarga yuboradi. Bittasiga yetsa ham ok:true. */
async function yuborHammaga(d, matn, kb, yuborFn){
  const chats = faolChatlar(d);
  if(!chats.length) return { ok: false, xato: 'bot yoki chat yo‘q', soni: 0, jami: 0 };
  const f = yuborFn || yubor;
  const nat = [];
  for(const c of chats) nat.push(Object.assign({ chatId: c }, await f(c, matn, kb)));
  const yetdi = nat.filter(n => n.ok).length;
  return yetdi
    ? { ok: true, soni: yetdi, jami: nat.length, xato: yetdi < nat.length ? nat.filter(n => !n.ok).map(n => n.xato).join('; ') : undefined }
    : { ok: false, soni: 0, jami: nat.length, xato: nat.map(n => n.xato).join('; '), blok: nat.every(n => n.blok) };
}

/* Jurnal yozuvi (shartnoma hujjatida `tgJurnal`, oxirgi 80 tasi) */
const JURNAL_MAX = 80;
const TUR_NOMI = {
  oldin: 'Eslatma', tolandi: 'To‘lov tasdig‘i', kechik: 'Qarzdorlik ogohlantirishi',
  bekor: 'Bekor qilish xabari', ulandi: 'Botga ulandi', uzildi: 'Botdan uzildi',
  qolda: 'Qo‘lda yuborildi', yakun: 'Yakunlandi', holat: 'Holat'
};
function jurnalYozuvi(tur, natija, extra){
  return Object.assign({
    at: Date.now(), tur, ok: !!(natija && natija.ok),
    xato: natija && !natija.ok ? String(natija.xato || '').slice(0, 140) : ''
  }, extra || {});
}
function jurnalgaQosh(eski, yozuv){
  const a = Array.isArray(eski) ? eski.slice(-(JURNAL_MAX - 1)) : [];
  a.push(yozuv);
  return a;
}

/* ---------------- Shaxsiy bot havolasi ----------------
   t.me/<bot>?start=kr_<ID>_<imzo>. Imzo — shartnoma ID'sidan maxfiy
   kalit bilan (HMAC). Havolani soxtalashtirib, birovning shartnomasiga
   ulanib bo'lmaydi. Havola mijozning o'ziga beriladi (admin nusxalab
   yuboradi) — xuddi shartnoma PDF'idagi QR kabi. */
function sir(){
  if(process.env.CONTRACT_QR_SECRET) return String(process.env.CONTRACT_QR_SECRET);
  return crypto.createHash('sha256')
    .update('vipraqamlar-shartnoma-qr|' + (process.env.FIREBASE_PRIVATE_KEY || 'zaxira')).digest('hex');
}
function imzo(id){
  return crypto.createHmac('sha256', sir()).update('tg|' + String(id || '').trim().toUpperCase())
    .digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '').slice(0, 12);
}
const botNomi = () => String(process.env.CUSTOMER_BOT_USERNAME || 'vip_raqamlar_bot').replace(/[^\w]/g, '');
function startKod(id){ return 'kr_' + String(id).trim().toUpperCase() + '_' + imzo(id); }
function botHavola(id){ return 'https://t.me/' + botNomi() + '?start=' + startKod(id); }
/* "/start kr_AB12345_xxxx" -> "AB12345" yoki null */
function havolaTekshir(param){
  const m = /^kr_([A-Za-z0-9]{2,20})_([A-Za-z0-9_-]{8,16})$/.exec(String(param || '').trim());
  if(!m) return null;
  const id = m[1].toUpperCase();
  const kut = imzo(id);
  const bor = m[2];
  if(kut.length !== bor.length) return null;
  return crypto.timingSafeEqual(Buffer.from(kut), Buffer.from(bor)) ? id : null;
}

/* Pasportni solishtirish uchun: "AD 1234567" -> "AD1234567" */
const pasportToza = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');


/* V216: OY IZOHLARI. Admin har oy to'loviga izoh yozadi ("5 kundan keyin
   to'layman dedi"). Izohda va'da sanasi (YYYY-MM-DD) va `tinch` belgisi
   bo'lsa — shu sana tugaguncha (Toshkent vaqti) botdan QARZ
   OGOHLANTIRISHI yuborilmaydi. 30 kunlik bekor qilish muddati
   o'zgarmaydi (shartnoma 3-bo'limi). */
function vadaOxiri(sanaStr){
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(sanaStr || ''));
  if(!m) return 0;
  return Date.UTC(+m[1], +m[2] - 1, +m[3] + 1) - TOSHKENT;   /* o'sha kun 24:00 Toshkent */
}
function tinchGacha(p){
  const iz = Array.isArray(p && p.izohlar) ? p.izohlar : [];
  let eng = 0;
  iz.forEach(z => { if(z && z.tinch && z.vada){ const t = vadaOxiri(z.vada); if(t > eng) eng = t; } });
  return eng;
}

module.exports = {
  qurilmalar, faolChatlar, qurilmaPatch, yuborHammaga, QURILMA_MAX,
  summa, vadaOxiri, tinchGacha,
  KUN, TOSHKENT, OLDIN, KECHIK, BEKOR_KUN, SUPPORT_PHONE, TUR_NOMI,
  kunT, soatT, kunduzmi, sana, pul, esc, chiroyliRaqam,
  holat, kerakliEslatma,
  matnOldin, matnTolandi, matnKechik, matnBekor, matnHolat, shartnomaKarta, jadvalMatni,
  yubor, hujjatYubor, jurnalYozuvi, jurnalgaQosh,
  imzo, startKod, botHavola, havolaTekshir, pasportToza
};
