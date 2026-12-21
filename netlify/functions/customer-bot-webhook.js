// MIJOZ UCHUN TELEGRAM BOT — sayt bilan bir xil ma'lumotlardan foydalanadi
// ---------------------------------------------------------------------------
// Tugmali menyu (asosiy) + erkin savolga AI javob berish (aralash rejim).
// AI faqat mijoz tugma bosmasdan erkin matn yozganda ishga tushadi —
// buyurtma to'ldirish bosqichlariga (ism/telefon/viloyat) aralashmaydi.
// Botning AI javoblarini (ohang, tayyor javoblar) admin panelidagi
// "💬 Telegram AI" bo'limidan boshqarasiz (Firestore: site_settings/telegram_bot).
//
// Kerakli Environment variables (Netlify):
//   CUSTOMER_BOT_TOKEN, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, ANTHROPIC_API_KEY,
//   FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY

const admin = require('firebase-admin');
const { sanaUz, sanaVaqtUz } = require('./lib/sana');   // V121: kun.oy.yil

/* Instagram sahifamiz — BITTA joyda. Nik o'zgarsa faqat shu ikki
   qator tahrirlanadi (sayt tomonida ham shu nik ishlatiladi). */
const INSTAGRAM_NIK = 'vipnumbers_uz';
const INSTAGRAM_URL = 'https://instagram.com/' + INSTAGRAM_NIK;
const { getBotControl } = require('./lib/botControl');
const { checkAndMarkKnown } = require('./lib/knownCustomers');
const { updateAdminList } = require('./lib/adminList');
const { buildContractPdfBuffer } = require('./lib/contractPdf');
// "STANDART TOIFA" — operator API'laridan JONLI qidiruv (saytdagi bilan bir xil).
// Bu bir xil Node jarayoni, shuning uchun HTTP orqali emas, to'g'ridan-to'g'ri
// chaqiramiz (api-live-search.js ham shu funksiyani ishlatadi).
const { searchAll } = require('./lib/operators');

const { webhookTekshir } = require('./lib/webhookSirri');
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
db.settings({ preferRest: true }); // Netlify Functions'da gRPC ulanish muammosini oldini oladi

/* Vaqtinchalik "quota" xatoliklarida qayta urinib ko'radi (Google shuni tavsiya qiladi) */
async function withRetry(fn, retries = 3, delayMs = 1500){
  for(let i = 0; i <= retries; i++){
    try{ return await fn(); }
    catch(err){
      const msg = String(err && err.message || err);
      if(i === retries || !msg.includes('Quota exceeded')) throw err;
      await new Promise(r => setTimeout(r, delayMs * (i + 1)));
    }
  }
}

const OPERATORS = ['Beeline', 'Ucell', 'Mobiuz', 'Humans', 'Uzmobile', 'Perfektum'];
const OPERATOR_EMOJI = { Beeline:'🟡', Ucell:'🟣', Mobiuz:'🔴', Humans:'🟠', Uzmobile:'🔵', Perfektum:'🟢' };
const REGIONS = [
  ['Toshkent shahri', 'Toshkent viloyati'],
  ['Andijon', "Farg'ona"],
  ['Namangan', 'Samarqand'],
  ['Buxoro', 'Xorazm'],
  ['Navoiy', 'Qashqadaryo'],
  ['Surxondaryo', 'Jizzax'],
  ['Sirdaryo', "Qoraqalpog'iston"]
];
const DISTRICTS_BY_REGION = {
  'Toshkent shahri': [
    'Bektemir tumani', "Mirzo Ulug'bek tumani", 'Mirobod tumani', 'Olmazor tumani', "Sirg'ali tumani", 'Uchtepa tumani',
    'Chilonzor tumani', 'Shayxontohur tumani', 'Yunusobod tumani', 'Yakkasaroy tumani', 'Yashnobod tumani'
  ],
  'Toshkent viloyati': [
    'Angren shahri', 'Bekobod tumani', 'Bekobod shahri', "Bo'ka tumani", "Bo'stonliq tumani", 'Zangiota tumani',
    'Qibray tumani', 'Quyichirchiq tumani', "Oqqo'rg'on tumani", 'Olmaliq shahri', 'Ohangaron tumani', 'Ohangaron shahri',
    'Parkent tumani', 'Piskent tumani', 'Toshkent tumani', "O'rtachirchiq tumani", 'Chinoz tumani', 'Chirchiq shahri',
    'Yuqorichirchiq tumani', "Yangiyo'l tumani", "Yangiyo'l shahri"
  ],
  'Andijon': [
    'Andijon tumani', 'Andijon shahri', 'Asaka tumani', 'Asaka shahri', 'Baliqchi tumani', "Bo'z tumani",
    'Buloqboshi tumani', 'Jalaquduq tumani', 'Izboskan tumani', 'Qorasuv shahri', "Qo'rg'ontepa tumani",
    'Marhamat tumani', "Oltinko'l tumani", 'Paxtaobod tumani', "Ulug'nor tumani", 'Xonobod shahri',
    "Xo'jaobod tumani", 'Shahrixon tumani'
  ],
  "Farg'ona": [
    'Beshariq tumani', "Bog'dod tumani", 'Buvayda tumani', "Dang'ara tumani", 'Yozyovon tumani', 'Kirguli tumani',
    'Quva tumani', 'Quvasoy shahri', "Qo'qon shahri", "Qo'shtepa tumani", "Marg'ilon shahri", 'Oltiariq tumani',
    'Rishton tumani', "So'x tumani", 'Toshloq tumani', "O'zbekiston tumani", "Uchko'prik tumani",
    "Farg'ona tumani", "Farg'ona shahri", 'Furqat tumani'
  ],
  'Namangan': [
    'Kosonsoy tumani', 'Mingbuloq tumani', 'Namangan tumani', 'Namangan shahri', 'Norin tumani', 'Pop tumani',
    "To'raqo'rg'on tumani", 'Uychi tumani', "Uchqo'rg'on tumani", 'Chortoq tumani', 'Chust tumani', "Yangiqo'rg'on tumani"
  ],
  'Samarqand': [
    "Bulung'ur tumani", 'Jomboy tumani', 'Ishtixon tumani', "Kattaqo'rg'on tumani", "Kattaqo'rg'on shahri",
    "Qo'shrabot tumani", 'Narpay tumani', 'Nurobod tumani', 'Oqdaryo tumani', 'Paxtachi tumani', 'Payariq tumani',
    "Pastdarg'om tumani", 'Samarqand tumani', 'Samarqand shahri', 'Toyloq tumani', 'Urgut tumani'
  ],
  'Buxoro': [
    'Buxoro tumani', 'Buxoro shahri', 'Vobkent tumani', "G'ijduvon tumani", 'Jondor tumani', 'Kogon tumani',
    'Kogon shahri', 'Qorovulbozor tumani', "Qorako'l tumani", 'Olot tumani', 'Peshku tumani', 'Romitan tumani', 'Shofirkon tumani'
  ],
  'Xorazm': [
    "Bog'ot tumani", 'Gurlan tumani', "Qo'shko'pir tumani", 'Pitnyak tumani', 'Urganch tumani', 'Urganch shahri',
    'Xazorasp tumani', 'Xiva tumani', 'Xiva shahri', 'Xonqa tumani', 'Shovot tumani', 'Yangiariq tumani', 'Yangibozor tumani'
  ],
  'Navoiy': [
    'Zarafshon shahri', 'Karmana tumani', 'Konimex tumani', 'Qiziltepa tumani', 'Navbahor tumani',
    'Navoiy shahri', 'Nurota tumani', 'Tomdi tumani', 'Uchquduq tumani', 'Xatirchi tumani'
  ],
  'Qashqadaryo': [
    "G'uzor tumani", 'Dehqonobod tumani', 'Kasbi tumani', 'Kitob tumani', 'Koson tumani', 'Qamashi tumani',
    'Qarshi tumani', 'Qarshi shahri', 'Mirishkor tumani', 'Muborak tumani', 'Nishon tumani', 'Chiroqchi tumani',
    'Shahrisabz tumani', "Yakkabog' tumani", "Ko'kdala tumani"
  ],
  'Surxondaryo': [
    'Angor tumani', 'Bandixon tumani', 'Boysun tumani', 'Denov tumani', "Jarqo'rg'on tumani", 'Qiziriq tumani',
    "Qumqo'rg'on tumani", 'Muzrabot tumani', 'Oltinsoy tumani', 'Sariosiyo tumani', 'Termiz tumani', 'Termiz shahri',
    'Uzun tumani', 'Sherobod tumani', "Sho'rchi tumani"
  ],
  'Jizzax': [
    'Arnasoy tumani', 'Baxmal tumani', "G'allaorol tumani", "Do'stlik tumani", 'Jizzax shahri', 'Zarbdor tumani',
    'Zafarobod tumani', 'Zomin tumani', "Mirzacho'l tumani", 'Paxtakor tumani', 'Forish tumani',
    'Sharof Rashidov tumani', 'Yangiobod tumani'
  ],
  'Sirdaryo': [
    'Boyovut tumani', 'Guliston tumani', 'Guliston shahri', 'Mirzaobod tumani', 'Oqoltin tumani', 'Sayxunobod tumani',
    'Sardoba tumani', 'Sirdaryo tumani', 'Xovos tumani', 'Shirin shahri', 'Yangiyer shahri'
  ],
  "Qoraqalpog'iston": [
    'Amudaryo tumani', 'Beruniy tumani', 'Kegeyli tumani', "Qanliko'l tumani", "Qorao'zak tumani",
    "Qo'ng'irot tumani", "Mo'ynoq tumani", 'Nukus tumani', 'Nukus shahri', 'Taxiatosh shahri',
    "Taxtako'pir tumani", "To'rtko'l tumani", "Xo'jayli tumani", 'Chimboy tumani', 'Shumanay tumani',
    "Ellikqal'a tumani", "Bo'zatov tumani"
  ]
};
function regionDisplayName(region){
  if(region === 'Toshkent shahri' || region === 'Toshkent viloyati') return region;
  if(region === "Qoraqalpog'iston") return "Qoraqalpog'iston Respublikasi";
  return `${region} viloyati`;
}
const BTN = {
  CHOOSE: '🔢 Raqam tanlash',
  PREMIUM: '💎 Premium raqamlar',
  STANDARD: '🌐 Standart raqamlar', // ENDI asosiy menyuda ko'rsatilmaydi (pastga qarang), lekin kod ishlab turadi
  SALE: '🔥 Aksiya raqamlar',
  ZAKAZ: '🛒 Zakaz qilish',
  CONTACT: '📞 Biz bilan aloqa',
  MYORDERS: '📋 Buyurtmalarim',
  CONTRACTS: '📄 Shartnomalarim',
  INSTALLMENT: "💳 Bo'lib to'lashga Raqamlar",
  PREV_PAGE: '◀️ Orqaga',
  NEXT_PAGE: 'Keyingisi ▶️',
  BACK: '⬅️ Orqaga',
  CANCEL: '🔁 Bekor qilish',
  STEP_BACK: '🔙 Orqaga',
  SHARE_CONTACT: '📱 Raqamimni yuborish',
  CONFIRM_YES: '✅ Tasdiqlash',
  CONFIRM_NO: '❌ Bekor qilish'
};
/* "Zakaz qilish" bo'limida mijoz tanlaydigan kompaniyalar — admin panelda
   xuddi shu 4 ta operator uchun narx belgilanadi (number_price_categories). */
const ZAKAZ_OPERATORS = ['Ucell', 'Humans', 'Beeline', 'Mobiuz', 'Uzmobile', 'Perfektum'];
// "Raqam tanlash" — saytdagi kabi, mijoz aniq bitta kompaniyani tanlashi
// (yoki "Barchasi") mumkin. Tartib saytdagi kartochkalar bilan bir xil.
const RAQAM_BARCHASI = '🌐 Barchasi';
const RAQAM_OPERATORS = ['Ucell', 'Humans', 'Beeline', 'Mobiuz', 'Uzmobile', 'Perfektum'];

/* ---------------- TEZLIK CHEGARASI (flood himoyasi) ----------------
   Bitta chat'dan daqiqasiga 25 tadan ko'p xabar kelsa — ortiqchasi
   e'tiborsiz qoldiriladi. Bu "bot bilan odam gaplashishi" uchun juda
   katta chegara (odam daqiqasiga 25 marta yozmaydi), lekin avtomatik
   skript uchun devor: bazaga spam yozib to'ldirib bo'lmaydi.
   Hisoblagich funksiya XOTIRASIDA turadi — bazaga qo'shimcha o'qish/
   yozish qilinmaydi (ya'ni tekin). */
const TEZLIK = new Map();
const TEZLIK_CHEGARA = 25;
function tezlikOk(chatId){
  const kalit = String(chatId);
  const endi = Date.now();
  const q = TEZLIK.get(kalit);
  if(!q || endi - q.at > 60000){ TEZLIK.set(kalit, { at: endi, n: 1 }); return true; }
  q.n++;
  if(TEZLIK.size > 5000) TEZLIK.clear();      // xotira cheksiz o'smasin
  return q.n <= TEZLIK_CHEGARA;
}

/* ---------------- Seans (Firestore'da, chatId bo'yicha) ---------------- */
/* "Chala qolgan" bosqichlar: mijoz buyurtmani boshlab, oxiriga
   yetkazmasdan chatni yopib ketishi mumkin. Shundan keyin u qaytib
   kelib RAQAM YOZSA, bot uni hali ham "ismingizni kiriting" deb
   kutayotgan bo'lsa — yozgan raqamini ISM deb qabul qilardi va
   oxirida bo'm-bo'sh buyurtma ("+998 00-000-00-00", narxi noma'lum)
   yozilib qolardi. Shuning uchun bu bosqichlar ESKIRADI. */
const CHALA_BOSQICHLAR = ['awaiting_name','awaiting_phone','awaiting_region','awaiting_district','confirm','kabinet_bind','kr_kontakt','kr_tasdiq'];
const SEANS_MUDDATI = 30 * 60 * 1000;      // 30 daqiqa

async function getSession(chatId){
  const doc = await withRetry(() => db.collection('bot_sessions').doc(String(chatId)).get());
  if(doc.exists && doc.data().data){
    try{
      const s = JSON.parse(doc.data().data);
      const vaqt = Number(doc.data().stepAt || 0);
      if(s && CHALA_BOSQICHLAR.indexOf(s.step) !== -1 &&
         vaqt && (Date.now() - vaqt) > SEANS_MUDDATI){
        return { step: 'menu' };            // eskirgan — toza boshlanadi
      }
      return s;
    }catch(e){}
  }
  return { step: 'menu' };
}
async function saveSession(chatId, session){
  await withRetry(() => db.collection('bot_sessions').doc(String(chatId)).set({
    data: JSON.stringify(session), stepAt: Date.now()
  }, { merge: true }));
}
/* Mijozning Telegram profil ismi va username'ini saqlaydi — admin panelidagi
   "mijozlar ro'yxati"da ko'rsatish uchun. Sessiya bilan bir hujjatda,
   merge:true bilan (bir-birini ustidan yozib yubormasligi uchun). */
/* V286: profil faqat o'zgarganda yoki 6 soatda bir marta yoziladi
   (ilgari HAR xabarda bazaga yozilardi — bu javobni sekinlashtirardi) */
const PROFIL_KESH = new Map();
async function saveCustomerProfile(chatId, from){
  if(!from) return;
  const name = [from.first_name, from.last_name].filter(Boolean).join(' ') || null;
  const username = from.username || null;
  const kalit = String(chatId), imzo = (name || '') + '|' + (username || ''), eski = PROFIL_KESH.get(kalit);
  if(eski && eski.imzo === imzo && Date.now() - eski.at < 6 * 3600000) return;
  PROFIL_KESH.set(kalit, { imzo, at: Date.now() });
  if(PROFIL_KESH.size > 5000) PROFIL_KESH.clear();
  try{
    await withRetry(() => db.collection('bot_sessions').doc(String(chatId)).set({ name, username, lastSeenAt: Date.now() }, { merge: true }));
  }catch(e){ /* muhim emas */ }
}
/* Mijoz bir tugmani bosgach, o'sha eski xabardagi tugmalarni olib tashlaydi —
   shunda eski (allaqachon bosilgan) tugmalar chatda "tirik" qolib, mijozni
   chalg'itmaydi. Xabar juda eski/o'zgarmagan bo'lsa Telegram xato qaytarishi
   mumkin — bu muhim emas, e'tiborsiz qoldiriladi. */
async function clearInlineButtons(chatId, messageId){
  if(!messageId) return;
  try{
    await tg('editMessageReplyMarkup', { chat_id: chatId, message_id: messageId, reply_markup: { inline_keyboard: [] } });
  }catch(e){ /* muhim emas */ }
}

/* ============ KABINET KODI: yordamchi funksiyalar (V131) ============ */
function kabinetKontaktKb(){
  return { keyboard: [[{ text: '📱 Raqamimni yuborish', request_contact: true }], [BTN.CANCEL]],
           resize_keyboard: true, one_time_keyboard: true };
}

/* 4 xonali kodni yaratadi, XESHINI saqlaydi va chatga yuboradi.
   Kodning o'zi bazaga YOZILMAYDI. Xabar ikki xil qulaylik beradi:
     * <code> ichidagi kod — Telegram'da bosilsa O'ZI nusxalanadi;
     * "Bir bosishda kirish" havolasi — bir martalik kalit bilan,
       boshqa brauzerdan (Safari, Chrome) kirish uchun qulay. */
async function kabinetKodYubor(chatId, tel9){
  const crypto2 = require('crypto');
  const kod = String(crypto2.randomInt(1000, 10000));
  const xesh = crypto2.createHash('sha256').update(tel9 + ':' + kod + ':kabinet').digest('hex');
  await withRetry(() => db.collection('kabinet_login_codes').doc(tel9).set({
    hash: xesh, expiresAt: Date.now() + 5 * 60 * 1000, sentAt: Date.now(), attempts: 0,
    chatId: String(chatId)
  }));

  /* Bir martalik kirish kaliti — token EMAS (token 1 yil amal
     qiladi, uni chat tarixida qoldirish noto'g'ri bo'lardi). */
  const kalit = crypto2.randomBytes(18).toString('base64url');
  await withRetry(() => db.collection('kabinet_login_keys').doc(kalit).set({
    tel9, expiresAt: Date.now() + 10 * 60 * 1000, createdAt: Date.now()
  }));

  const sayt = (process.env.SITE_URL || 'https://vipraqamlar.uz').replace(/\/+$/, '');
  await sendHtml(chatId,
    '🔐 <b>Kabinetga kirish kodi</b>\n\n'
    + '<code>' + kod + '</code>\n'
    + '<i>Kodni bosing — o\'zi nusxalanadi.</i>\n\n'
    + 'Kod 5 daqiqa amal qiladi.\n'
    + '⚠️ Bu kodni <b>hech kimga</b> bermang.',
    { inline_keyboard: [[{ text: '⚡️ Bir bosishda kirish', url: sayt + '/#/kirish?k=' + kalit }]] });
}

/* Deep link (`/start k_<nonce>`) kelganda bajariladigan jarayon. */
async function kabinetKodJarayoni(chatId, message, nonce, oldingi){
  if(!/^[\w-]{10,64}$/.test(String(nonce || ''))){
    await send(chatId, 'Havola yaroqsiz. Saytga qaytib qaytadan urinib ko\'ring.', mainMenuKeyboard());
    return { statusCode: 200, body: 'ok' };
  }
  const ref = db.collection('kabinet_login_nonces').doc(nonce);
  const snap = await withRetry(() => ref.get());
  if(!snap.exists){
    await send(chatId, 'Havola yaroqsiz yoki ishlatilgan. Saytga qaytib qaytadan urinib ko\'ring.', mainMenuKeyboard());
    return { statusCode: 200, body: 'ok' };
  }
  const d = snap.data() || {};
  /* Bir martalik: o'qilishi bilan o'chiriladi. */
  try{ await ref.delete(); }catch(e){}
  if(Date.now() > (Number(d.expiresAt) || 0)){
    await send(chatId, 'Havola muddati tugadi. Saytga qaytib qaytadan urinib ko\'ring.', mainMenuKeyboard());
    return { statusCode: 200, body: 'ok' };
  }
  const tel9 = String(d.tel9 || '').replace(/\D/g, '').slice(-9);
  if(!/^\d{9}$/.test(tel9)){
    await send(chatId, 'Havola yaroqsiz.', mainMenuKeyboard());
    return { statusCode: 200, body: 'ok' };
  }

  /* 1-yo'l: bu raqam shu Telegram hisobi orqali ALLAQACHON
     tasdiqlangan bo'lsa — darhol kod. */
  let tasdiqlangan = false;
  try{
    const bog = await withRetry(() => db.collection('kabinet_chatids').doc(tel9).get());
    if(bog.exists && String((bog.data() || {}).chatId || '') === String(chatId)) tasdiqlangan = true;
  }catch(e){}

  if(tasdiqlangan){
    await kabinetKodYubor(chatId, tel9);
    /* Mijozning oldingi ishi buzilmasin. */
    if(oldingi){
      await saveSession(chatId, oldingi);
      await send(chatId, "Davom etamiz — to'xtagan joyingizdan.", contactKeyboard());
    }
    return { statusCode: 200, body: 'ok' };
  }

  /* 2-yo'l: raqamni Telegram tugmasi bilan tasdiqlatamiz. */
  await saveSession(chatId, { step: 'kabinet_bind', bindTel: tel9, bindAt: Date.now(), oldin: oldingi || null });
  await sendHtml(chatId,
    '🔐 <b>Kabinetga kirish</b>\n\n'
    + 'Xavfsizlik uchun raqamingizni bir marta tasdiqlang.\n\n'
    + 'Pastdagi <b>«📱 Raqamimni yuborish»</b> tugmasini bosing — '
    + 'kod shu yerga darhol keladi.',
    kabinetKontaktKb());
  return { statusCode: 200, body: 'ok' };
}

/* ---------------- Telegram yordamchi funksiyalari ---------------- */
async function tg(method, payload){
  const token = process.env.CUSTOMER_BOT_TOKEN;
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  return res.json();
}
async function send(chatId, text, keyboard, opts){
  /* V286: ilgari har xabardan OLDIN "yozmoqda..." alohida so'rov bilan
     kutilardi — har javob ~0.3 s sekinlashardi. Xabar baribir darhol
     ketadi, shuning uchun bu qadam olib tashlandi. */
  const payload = { chat_id: chatId, text };
  if(keyboard) payload.reply_markup = keyboard;
  if(opts && opts.html) payload.parse_mode = 'HTML';
  return tg('sendMessage', payload);
}
/* Professional ko'rinish uchun — HTML formatlangan xabar (bold, italic va h.k.) */
function sendHtml(chatId, text, keyboard){ return send(chatId, text, keyboard, { html: true }); }

/* Qidiruv kabi bir necha soniya cho'zilishi mumkin bo'lgan amallarda —
   alohida "🔍 Qidirilmoqda..." degan xabar yubormasdan, Telegram'ning
   O'ZINING "yozmoqda..." ko'rsatkichini (chat suhbat tepasida) amal
   davomida tirik saqlaymiz. Telegram'da bu belgi atigi ~5 soniya turadi,
   shu sabab uzoqroq amallarda muntazam yangilab turiladi. Xabar bo'lmagani
   uchun keyin uni o'chirish ham shart emas — ekran toza qoladi. */
async function withTyping(chatId, fn){
  await tg('sendChatAction', { chat_id: chatId, action: 'typing' }).catch(() => {});
  const timer = setInterval(() => {
    tg('sendChatAction', { chat_id: chatId, action: 'typing' }).catch(() => {});
  }, 4000);
  try{
    return await fn();
  }finally{
    clearInterval(timer);
  }
}
function replyKb(rows){ return { keyboard: rows.filter(r => r && r.length), resize_keyboard: true }; }
function inlineKb(rows){ return { inline_keyboard: rows }; }

/* ==================================================================
   "ILOVADA OCHISH" TUGMASI (V149)
   ------------------------------------------------------------------
   MUAMMO. Savdo asosan Telegram orqali ketadi, lekin botdagi raqamni
   mijoz MINI ILOVADA ochib ko'ra olmasdi — ilovaga kirib, o'sha
   raqamni QO'LDA qidirishi kerak edi. Ko'p mijoz shu yerda
   yo'qolardi.

   Endi har bir raqam xabarida shu tugma chiqadi va bosilganda mini
   ilova AYNAN o'sha raqam kartochkasi bilan ochiladi.

   TEXNIK IZOH. `web_app` turidagi tugma mini ilovani Telegram ICHIDA
   ochadi (brauzerga chiqmaydi). U FAQAT shaxsiy yozishmada ishlaydi —
   kanal va guruhlarda Telegram bunday tugmaga ruxsat bermaydi, shu
   sabab u yerda oddiy havola kerak bo'ladi (OQING-V149.md ga qarang).

   Manzildagi `?r=` ni ilova o'qiydi: `assets/app.js` dagi
   `botdanRaqamOch()` funksiyasiga qarang. */
/* V324: mini ilova yoqilgan. Kerak bo'lsa vaqtincha o'chirish:
   Netlify → Environment variables: MINI_ILOVA = 0 (kod o'zgartirmasdan). */
const MINI_ILOVA = process.env.MINI_ILOVA !== '0';
function ilovaTugmasi(item){
  if(!MINI_ILOVA) return null;
  const sayt = (process.env.SITE_URL || 'https://vipraqamlar.uz').replace(/\/+$/, '');
  const id = String((item && item.id) || '').trim();
  if(!id) return null;
  /* V325: og'ir to'liq sayt emas — yengil mini ilova (tg.html) aynan shu raqam oynasi bilan ochiladi */
  const d9 = String((item && item.number) || '').replace(/\D/g, '').slice(-9);
  return { text: '📱 Ilovada ochish', web_app: { url: sayt + '/tg?r=' + encodeURIComponent(id) + (d9.length === 9 ? '&n=' + d9 : '') } };
}

/* V286: tezkor mini-ilova (tg.html) — katalog, qidiruv, buyurtma va
   auksion Telegram ICHIDA, bot orqali xabar almashmasdan (oddiy
   telefonda ham bir zumda). */
function miniIlovaTugmalari(){
  if(!MINI_ILOVA) return [];
  const sayt = (process.env.SITE_URL || 'https://vipraqamlar.uz').replace(/\/+$/, '');
  /* V324: VIP Auksion tugmasi olib tashlandi */
  return [{ text: '⚡ Tezkor katalog', web_app: { url: sayt + '/tg' } }];
}
function mainMenuKeyboard(){
  return replyKb([
    miniIlovaTugmalari(),
    [BTN.CHOOSE],
    [BTN.PREMIUM, BTN.SALE],
    [BTN.ZAKAZ, BTN.MYORDERS],
    [BTN.CONTRACTS, BTN.CONTACT],
    [BTN.INSTALLMENT]
  ]);
}
function raqamOpLabel(op){ return `${OPERATOR_EMOJI[op] || '📶'} ${op}`; }
// Tugma matnidan ("🔵 Uzmobile") qaysi operator bosilganini aniq topish
// uchun — regex bilan taxmin qilmasdan, aynan shu labellar ro'yxatidan.
const RAQAM_OP_BY_LABEL = Object.fromEntries(RAQAM_OPERATORS.map(op => [raqamOpLabel(op), op]));
function raqamOperatorKeyboard(){
  const rows = [[RAQAM_BARCHASI]];
  for(let i = 0; i < RAQAM_OPERATORS.length; i += 2){
    rows.push([raqamOpLabel(RAQAM_OPERATORS[i]), raqamOpLabel(RAQAM_OPERATORS[i+1])]);
  }
  rows.push([BTN.BACK]);
  return replyKb(rows);
}
function zakazOperatorKeyboard(){
  const rows = [];
  for(let i = 0; i < ZAKAZ_OPERATORS.length; i += 2){
    rows.push([ZAKAZ_OPERATORS[i], ZAKAZ_OPERATORS[i+1]]);
  }
  rows.push([BTN.CANCEL, BTN.STEP_BACK]);
  return replyKb(rows);
}
function confirmKeyboard(){ return replyKb([[BTN.CONFIRM_YES, BTN.CONFIRM_NO]]); }
function backKeyboard(){ return replyKb([[BTN.BACK]]); }
function cancelKeyboard(){ return replyKb([[BTN.CANCEL, BTN.STEP_BACK]]); }
function regionKeyboard(){
  const rows = REGIONS.map(r => [...r]);
  rows.push([BTN.CANCEL, BTN.STEP_BACK]);
  return replyKb(rows);
}
function districtKeyboard(region){
  const districts = DISTRICTS_BY_REGION[region] || [];
  const rows = [];
  for(let i = 0; i < districts.length; i += 2){
    rows.push(districts.slice(i, i + 2));
  }
  rows.push([BTN.CANCEL, BTN.STEP_BACK]);
  return replyKb(rows);
}
// MUHIM: mijoz iltimosiga ko'ra "kontaktni ulashish" tugmasi ATAYLAB
// olib tashlangan — mijoz o'z raqamini FAQAT qo'lda yozib yuborishi kerak
// (bu "o'yin uchun" soxta buyurtma berishning oldini oladi; raqam quyida
// haqiqiy O'zbekiston operator kodlariga qarshi tekshiriladi).
function contactKeyboard(){
  /* V130: Telegram'ning o'z "raqamni yuborish" tugmasi qo'shildi —
     mijoz qo'lda yozib xato qilmasin, va ayni paytda raqami kabinet
     uchun ham tasdiqlangan bo'lsin (qarang: kabinet_chatids). */
  return { keyboard: [
    [{ text: '📱 Raqamimni yuborish', request_contact: true }],
    [BTN.CANCEL, BTN.STEP_BACK]
  ], resize_keyboard: true };
}

/* VALYUTA — adminkada raqamga "dollar" belgilangan bo'lsa (currency:'USD'),
   narx so'mda emas, dollarda ko'rsatiladi. Ikkinchi argument raqam obyekti
   ham, oddiy 'USD' satri ham bo'lishi mumkin; berilmasa — so'm (eski xulq). */
function isUsd(cur){
  const c = (cur && typeof cur === 'object') ? cur.currency : cur;
  return typeof c === 'string' && c.toLowerCase() === 'usd';
}
function formatPrice(n, cur){
  const t = Number(n).toLocaleString('ru-RU').replace(/,/g, ' ');
  return isUsd(cur) ? (t + ' $') : (t + " so'm");
}
/* Mijoz ismiga tasodifan (yoki ataylab) "<", "&" kabi belgilar yozib
   qo'yishi mumkin — bu HTML rejimidagi xabarni butunlay yuborilmay
   qolishiga sabab bo'lishi mumkin edi. Shu sabab ekranga chiqarishdan
   oldin xavfsiz qilib "escape" qilamiz. */
function escapeHtml(s){
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function getInstallmentRates(){
  try{
    const doc = await withRetry(() => db.collection('site_settings').doc('general').get());
    const r = (doc.exists && doc.data().installmentRates) || {};
    return {
      6: Number(r[6]) || 0,
      12: Number(r[12]) || 0,
      24: Number(r[24]) || 0,
      36: Number(r[36]) || 0
    };
  }catch(e){
    return { 6: 0, 12: 0, 24: 0, 36: 0 };
  }
}
/* Manbasidan qat'i nazar (VIP bazamiz turlicha formatda, operatorlardan
   jonli qidiruv esa hech qanday formatsiz "+998901234567" qaytaradi) —
   BARCHA raqamlar mijozga bir xil, o'qish oson ko'rinishda: "+998 XX-XXX-XX-XX". */
function displayNumber(numberStr){
  const digits = String(numberStr || '').replace(/\D/g, '');
  const nine = (digits.startsWith('998') ? digits.slice(3) : digits).slice(-9).padStart(9, '0');
  /* V182: xx xxx xx xx — chiziqchasiz */
  return `+998 ${nine.slice(0,2)} ${nine.slice(2,5)} ${nine.slice(5,7)} ${nine.slice(7,9)}`;
}
function localDigits(numberStr){ return (numberStr || '').replace(/\D/g, '').slice(5); }
/* Mijoz tugma bosmasdan to'g'ridan-to'g'ri raqam yozganmi?
   ("331010111", "0707", "+998 90 123 45 67"). */
function faqatRaqammi(text){
  const t = String(text || '').trim();
  if(!t) return false;
  if(t.replace(/[\d\s+()\-.]/g, '').length) return false;     // harf bor
  const d = t.replace(/\D/g, '');
  return d.length >= 3 && d.length <= 12;
}

/* Raqam HAQIQIYmi? `displayNumber` bo'sh qiymatdan ham ko'rinish yasaydi
   ("+998 00-000-00-00"), shu sabab buyurtma yozishdan OLDIN shu yerda
   tekshiriladi: raqamsiz yoki nol-raqamli buyurtma umuman yozilmaydi. */
function raqamHaqiqiymi(numberStr){
  const d = String(numberStr || '').replace(/\D/g, '');
  const nine = (d.startsWith('998') ? d.slice(3) : d).slice(-9);
  return nine.length === 9 && !/^0+$/.test(nine) && nine.slice(0, 2) !== '00';
}

/* "Premium" ko'rinish — oddiy 0-9 o'rniga qalin Unicode raqamlar
   (Mathematical Sans-Serif Bold). Faqat MIJOZGA CHATDA ko'rsatiladigan
   matnlarda ishlatiladi (ro'yxat, batafsil, "Buyurtmalarim"). Firestore'ga
   yoziladigan qiymatlar (orders.number, shartnoma PDF va h.k.) ATAYLAB
   ODDIY ASCII holida qoldiriladi — chunki PDF shrifti bu maxsus Unicode
   belgilarni chizolmaydi (shartnoma buzilib qolardi) va boshqa joylarda
   raqam qidirish/solishtirish ASCII kutadi. */
const PREMIUM_DIGITS = ['𝟬','𝟭','𝟮','𝟯','𝟰','𝟱','𝟲','𝟳','𝟴','𝟵'];
function premiumNumber(str){ return String(str || '').replace(/[0-9]/g, d => PREMIUM_DIGITS[d]); }
/* Natijalarni ro'yxat qilib ko'rsatadi (qidiruv/premium/aksiya uchun umumiy) */
const LIST_PAGE_SIZE = 10;
async function showNumberList(chatId, session, items, emptyText, emptyExtraKeyboard, page){
  if(items.length === 0){
    if(emptyExtraKeyboard){
      await tg('sendChatAction', { chat_id: chatId, action: 'typing' });
      await tg('sendMessage', { chat_id: chatId, text: emptyText, reply_markup: emptyExtraKeyboard });
    }else{
      await send(chatId, emptyText, backKeyboard());
    }
    return;
  }

  page = page || 0;
  const totalPages = Math.ceil(items.length / LIST_PAGE_SIZE);
  if(page >= totalPages) page = totalPages - 1;
  if(page < 0) page = 0;
  const pageItems = items.slice(page * LIST_PAGE_SIZE, (page + 1) * LIST_PAGE_SIZE);

  // Mijoz iltimosiga ko'ra ro'yxat IKKI USTUNLI panjara (grid) ko'rinishida
  // chiqadi — bir qatorda IKKITA raqam yonma-yon, faqat raqamning o'zi
  // (operator doiracha belgisisiz — mijoz buni keraksiz deb topdi, narx
  // ham ko'rsatilmaydi). To'liq narx/shart/operator ustiga bosilganda
  // (session.candidates orqali) ochiladi.
  const btnLabel = item => premiumNumber(displayNumber(item.number));

  session.step = 'list_shown';
  session.candidates = {};
  pageItems.forEach(item => { session.candidates[btnLabel(item)] = item.id; });
  // Sahifalar orasida almashish uchun — to'liq ro'yxatning faqat ID+raqam+
  // narx+operatorini saqlaymiz ("Orqaga" bosilganda yoki sahifa
  // almashtirilganda shu yerdan qayta chizamiz, Firestore'ga qayta
  // murojaat qilmasdan).
  session.listAll = items.map(item => ({ id: item.id, number: item.number, operator: item.operator, price: item.price }));
  session.listPage = page;
  session.listEmptyText = emptyText;
  await saveSession(chatId, session);

  const rows = [];
  for(let i = 0; i < pageItems.length; i += 2){
    const pair = [btnLabel(pageItems[i])];
    if(pageItems[i+1]) pair.push(btnLabel(pageItems[i+1]));
    rows.push(pair);
  }
  // Mijoz "◀️ Orqaga" (avvalgi sahifa) va "⬅️ Orqaga" (ro'yxatdan butunlay
  // chiqish) ikkalasi ham "Orqaga" deb chalkashtirilganini aytdi — shu
  // sabab ro'yxatdan butunlay chiqish tugmasi endi "🔁 Bekor qilish".
  const navRow = [];
  if(page > 0) navRow.push(BTN.PREV_PAGE);
  if(page < totalPages - 1) navRow.push(BTN.NEXT_PAGE);
  if(navRow.length) rows.push(navRow);
  rows.push([BTN.CANCEL]);

  // Topilgan sonini har doim aytib beramiz ("X ta raqam topildi"), yolg'iz
  // "👇" belgisi (katta emoji bo'lib ko'rinib, noqulay chiqqan edi) olib
  // tashlandi.
  let pageInfo = `✨ ${items.length} ta raqam topildi`;
  if(totalPages > 1) pageInfo += ` (${page + 1}/${totalPages}-sahifa)`;
  await send(chatId, pageInfo, replyKb(rows));
}

// "instOnly" — mijoz "💳 Bo'lib to'lashga Raqamlar" bo'limi orqali kirgan
// bo'lsa true: naqt narx BUTUNLAY ko'rsatilmaydi, faqat "Bo'lib to'lash"
// tugmasi chiqadi (boshqa hamma joyda — Premium/Aksiya/Raqam tanlash va
// h.k. — bu ta'sir qilmaydi, ular hardoimgiday ikkala variantni chiqaradi).
async function showNumberDetail(chatId, item, instOnly){
  const plainNumber = premiumNumber(displayNumber(item.number));
  const opEmoji = OPERATOR_EMOJI[item.operator] || '📶';
  let text = `<b>${plainNumber}</b>\n`;
  if(item.operator) text += `${opEmoji} ${escapeHtml(item.operator)}\n`;

  const hideCash = !!(instOnly && item.installment);
  if(!hideCash){
    text += `\n💵 Narxi: <b>${formatPrice(item.price, item)}</b>\n`;
    if(item.onSale && item.oldPrice > item.price){
      text += `<s>⚠️ Eski narxi : ${formatPrice(item.oldPrice, item)}</s>\n`;
    }
  }
  // To'liq ma'lumot — botda har doim ko'rinadi (oylik tarif, muddat,
  // nomiga chiqish sharti bo'lsa).
  if(item.monthlyTariff){
    text += `📶 Oylik tarif: <b>${formatPrice(item.monthlyTariff)}</b>\n`;
  }
  if(item.tariffMonths){
    text += `✅ ${item.tariffMonths} oydan so'ng istalgan tarifga o'tib olishingiz mumkin.\n`;
  }
  if(item.ownershipTransfer){
    text += `📝 Sizning nomingizga rasmiylashtiriladi.\n`;
  }
  // Dollarlik raqam — faqat naqt to'lov (bo'lib to'lash hisob-kitobi so'mda)
  if(item.installment && !isUsd(item)){
    text += `💰 Raqamni 6, 12, 24 oygacha bo'lib to'lash sharti bilan olish mumkin.\n`;
  }
  if(item.reserved){
    text += `\n⚠️ Bu raqam hozir band qilinmoqda.`;
  }else{
    text += `✍️ Ushbu raqamga buyurtma berishni istaysizmi?`;
  }

  // "Orqaga" bosilganda ASOSIY MENYUGA emas, aynan shu raqam turgan
  // RO'YXATGA (bitta qadam orqaga) qaytadi — mijoz raqam tanlashda davom
  // etaveradi, boshidan boshlashga majbur bo'lmaydi. Shu sabab bu yerda
  // 'backmenu' emas, alohida 'backtolist' ishlatiladi.
  const buttons = item.reserved
    ? [[{ text: '⬅️ Orqaga', callback_data: 'backtolist' }]]
    : hideCash
      ? [
          [{ text: "💳 Bo'lib to'lash", callback_data: `installment|${item.id}` }],
          [{ text: '⬅️ Orqaga', callback_data: 'backtolist' }]
        ]
      : item.installment
        ? [
            [
              { text: "💵 Naqt to'lov", callback_data: `buy|${item.id}` },
              { text: "💳 Bo'lib to'lash", callback_data: `installment|${item.id}` }
            ],
            [{ text: '⬅️ Orqaga', callback_data: 'backtolist' }]
          ]
        : [
            [{ text: "🛒 Buyurtma berish", callback_data: `buy|${item.id}` }],
            [{ text: '⬅️ Orqaga', callback_data: 'backtolist' }]
          ];
  /* "Ilovada ochish" — eng tepaga, chunki mijoz avval ko'rib,
     keyin buyurtma beradi. Band raqamda ham ko'rsatiladi: mijoz
     o'xshash raqamlarni ilovada ko'rib chiqishi mumkin. */
  const ilova = ilovaTugmasi(item);
  const tugmalar = ilova ? [[ilova], ...buttons] : buttons;

  await tg('sendChatAction', { chat_id: chatId, action: 'typing' });
  await tg('sendMessage', { chat_id: chatId, text, parse_mode: 'HTML', reply_markup: inlineKb(tugmalar) });
}

/* ---------------- "Zakaz qilish" — narx/shartlar kartochkasi ---------------- */
function zakazMaskedNumber(pattern){ return premiumNumber(`+998 (**)-***-${pattern.slice(0,2)}-${pattern.slice(2)}`); }
/* Narx+tarifni (aksiya bo'lsa aksiya narxi/tarifi) bitta joydan olib
   beradi — kartochkada VA "Umumiy summa"da bir xil son ishlatilishi uchun. */
function zakazEffectivePrice(d){ return (d.onSale && d.salePrice) ? d.salePrice : (d.fullPrice || 0); }
function zakazEffectiveTariff(d){ return (d.onSale && d.saleMonthlyTariff) ? d.saleMonthlyTariff : (d.monthlyTariff || 0); }
async function showZakazPriceCard(chatId, session){
  const d = session.zakazPriceData;
  const opEmoji = OPERATOR_EMOJI[session.zakazOperator] || '📶';
  let text = `${opEmoji} <b>${escapeHtml(session.zakazOperator)}</b>\n<b>${zakazMaskedNumber(session.zakazPattern)}</b>\n\n`;

  if(!d){
    text += "Narx hali belgilanmagan — so'rovingizni qoldiring, operatorimiz tez orada narxini aytadi.\n\n✍️ Zakaz berishni istaysizmi?";
  }else{
    const tariff = zakazEffectiveTariff(d);
    if(d.onSale && d.salePrice){
      text += `💵 Narxi: <s>${formatPrice(d.fullPrice)}</s>\n`;
      text += `🔥 Aksiyada: <b>${formatPrice(d.salePrice)}</b>\n`;
    }else{
      text += `💵 Narxi: <b>${formatPrice(d.fullPrice)}</b>\n`;
    }
    if(tariff) text += `📶 Oylik tarif: <b>${formatPrice(tariff)}</b>\n`;
    if(d.tariffMonths) text += `✅ ${d.tariffMonths} oydan so'ng istalgan tarifga o'tib olishingiz mumkin\n`;
    if(d.installmentAvailable){
      text += `💳 Bo'lib to'lash: <b>${d.installmentMonths} oyga, oyiga ${formatPrice(d.installmentMonthly)}</b>\n`;
      if(d.downPayment) text += `💰 Bosh to'lov: <b>${formatPrice(d.downPayment)}</b>\n`;
    }
    text += d.ownershipTransfer
      ? `📝 Sizning nomingizga rasmiylashtiriladi\n`
      : `📝 Rasmiylashtirilmaydi (tayyor faol holatda beriladi)\n`;
    text += `\n✅ Umumiy summa: <b>${formatPrice(zakazEffectivePrice(d) + tariff)}</b>\n`;
    text += `\n✍️ Ushbu shartlarda zakaz berishni istaysizmi?`;
  }

  await tg('sendChatAction', { chat_id: chatId, action: 'typing' });
  await tg('sendMessage', {
    chat_id: chatId, text, parse_mode: 'HTML',
    reply_markup: inlineKb([
      [{ text: '✅ Tasdiqlash', callback_data: 'zakazconfirm' }, { text: '❌ Bekor qilish', callback_data: 'zakazcancel' }]
    ])
  });
}

/* number_price_categories'dan operator+pattern bo'yicha narx qidiradi va
   narx kartochkasini ko'rsatadi. "Zakaz qilish"ning oddiy oqimida HAM,
   "Raqam tanlash"da topilmagan raqamdan bevosita "Zakaz berish" bosilganda
   HAM ishlatiladi — ikkalasida ham bir xil natija bo'lishi uchun. */
async function zakazLookupAndShowPrice(chatId, session, operator, pattern){
  const docId = `${operator}_${pattern}`;
  let priceData = null;
  try{
    const doc = await withRetry(() => db.collection('number_price_categories').doc(docId).get());
    if(doc.exists) priceData = doc.data();
  }catch(e){ console.error('Zakaz narx qidirishda xato:', e); }
  session.zakazOperator = operator;
  session.zakazPattern = pattern;
  session.zakazPriceData = priceData;
  session.step = 'zakaz_confirm_price';
  await saveSession(chatId, session);
  await showZakazPriceCard(chatId, session);
}

/* ---------------- Admin bildirishnomasi (buyurtma tushganda) ---------------- */
async function notifyAdmin(orderId, payload){
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if(!token || !chatId) return;
  let text =
`🔔 Yangi buyurtma (Telegram bot orqali)

📱 Buyurtma raqami: ${payload.number}
👤 Mijoz ismi: ${payload.name}
☎️ Ishlab turgan raqami: ${payload.phone}
📍 Manzil: ${payload.region}
🕐 Vaqti: ${payload.time}
🌐 Qayerdan: Telegram bot`;
  // Standart (jonli) buyurtmani darhol ajratib ko'rsatamiz — bu raqam
  // katalogda yo'q, admin uni operatordan band qilishi kerak.
  if(payload.catalogType === 'Standart'){
    text += `\n📚 Toifa: Standart (jonli baza)`;
  }
  if(payload.operator){
    text += `\n📶 Operator: ${payload.operator}`;
  }
  // Dollarlik raqam — summa adminga aniq ko'rinsin
  if(isUsd(payload.currency)){
    text += `\n💲 Summa: ${formatPrice(payload.price || 0, 'USD')}`;
  }
  if(payload.installmentMonths){
    text += `\n💳 To'lov turi: ${payload.installmentMonths} oyga bo'lib to'lash (oyiga ${formatPrice(payload.installmentMonthly)})`;
  }

  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      reply_markup: {
        inline_keyboard: [
          [{ text: "📞 Bog'lanildi", callback_data: `st|${orderId}|B` }],
          [{ text: '✅ Yakunlandi', callback_data: `st|${orderId}|Y` }],
          [{ text: '❌ Bekor qilindi', callback_data: `st|${orderId}|C` }]
        ]
      }
    })
  });
  try{
    const data = await res.json();
    if(data.ok && data.result && data.result.message_id){
      await db.collection('orders').doc(orderId).update({ adminMessageId: data.result.message_id });
    }
  }catch(e){ /* muhim emas */ }
}

function docToItem(doc){
  const d = doc.data();
  return {
    id: doc.id,
    number: d.number || '',
    operator: d.operator || '',
    price: d.price || 0,
    oldPrice: d.oldPrice || 0,
    currency: d.currency || 'UZS',
    tag: d.tag || 'oddiy',
    installment: !!d.installment,
    featured: !!d.featured,
    onSale: !!d.onSale,
    reserved: !!d.reserved,
    monthlyTariff: d.monthlyTariff || 0,
    tariffMonths: d.tariffMonths || 0,
    ownershipTransfer: !!d.ownershipTransfer
  };
}

/* ================================================================
   STANDART TOIFA — operatorlardan jonli qidiruv (Firestore'da yo'q)
   ----------------------------------------------------------------
   Bu raqamlarning 'numbers' kolleksiyasida HUJJATI YO'Q — ular faqat
   operator API'sida yashaydi. Shu sabab buyurtma yozilganda numberId
   null bo'ladi va 'numbers' hujjati YANGILANMAYDI (aks holda Firestore
   "NOT_FOUND" xatosi beradi). Saytdagi (index.html) mantiq bilan bir xil.
   ================================================================ */

/* Mijoz yozgan matndan 7 katakli maska yasaydi (lib/operators.js kutgan
   format: ['','','','0','7','0','7']). Ikki xil yozuvni tushunadi:
   - faqat raqam ("0707") → oxirgi raqamlar deb qabul qilinadi;
   - 7 belgili shablon ("__1_777") → noma'lum joylar "_" yoki "*". */
function parseStandardMask(raw){
  const s = String(raw || '').trim().replace(/[\s-]/g, '');
  if(s.length === 7 && /^[0-9_*xX]+$/.test(s)){
    const boxes = Array.from(s).map(ch => (ch >= '0' && ch <= '9') ? ch : '');
    return boxes.some(b => b !== '') ? boxes : null;
  }
  const digits = s.replace(/\D/g, '');
  if(digits.length < 3 || digits.length > 7) return null;
  return new Array(7 - digits.length).fill('').concat(Array.from(digits));
}

/* Operator sozlamalari adminkadan (Firestore) o'qiladi. Hujjat bo'lmasa
   ham qidiruv to'xtamasin — lib/operators.js standart qiymatlar bilan
   ishlayveradi. */
async function loadOperatorConfig(){
  try{
    const doc = await withRetry(() => db.collection('operator_config').doc('main').get());
    return (doc.exists && doc.data()) || {};
  }catch(e){ return {}; }
}

/* Jonli natijani showNumberList/showNumberDetail kutgan ko'rinishga keltiradi.
   ID "live:" bilan boshlanadi — katalog hujjat ID'lari bilan hech qachon
   chalkashmaydi, shu belgi bo'yicha "jonli" ekanini bilamiz. */
function liveToItem(x){
  return {
    id: 'live:' + x.number,
    number: x.number,
    operator: x.operator || '',
    price: x.price || 0,
    oldPrice: 0,
    onSale: false,
    installment: false,   // jonli raqamlarga bo'lib to'lash taklif qilinmaydi
    featured: false,
    reserved: false,
    live: true
  };
}

/* ================================================================
   AI JAVOB BERISH (erkin matnli xabarlarga) — "Aralash" rejim:
   Tugmali menyu o'zgarishsiz qoladi, lekin mijoz tugma bosmasdan
   erkin savol yozsa (masalan "0101 raqami bormi", "narxi qancha"),
   shu bo'lim javob beradi. Buyurtma to'ldirish bosqichlarida
   (ism/telefon/viloyat so'ralayotganda) bu ishlamaydi — o'sha yerlar
   hali ham qat'iy qoidalar bilan ishlaydi, aralashmaymiz.
   ================================================================ */
const CLAUDE_MODEL = 'claude-sonnet-5';
const MAX_TOOL_ROUNDS = 4;
const MAX_REPLY_WORDS = 15;

/* Javob matnini HECH QACHON 15 so'zdan oshirmaslik uchun xavfsizlik to'sig'i
   (AI ko'rsatmaga rioya qilmagan taqdirda ham kafolatlaydi). */
function capWords(text, maxWords = MAX_REPLY_WORDS){
  if(!text) return text;
  const words = text.trim().split(/\s+/);
  if(words.length <= maxWords) return text.trim();
  return words.slice(0, maxWords).join(' ') + '…';
}

/* ---------------- Ovozli xabar yuborgan mijozlar ro'yxati (adminga) ----------------
   Bot ovozli/audio xabarni O'QIMAYDI va mijozga javob YOZMAYDI — faqat
   ismini adminning ICHKI Telegram botiga bitta doimiy xabarni tahrirlab
   (edit) yangilanadigan raqamlangan ro'yxat qilib yuboradi. Bu ro'yxat
   Telegram Business boti bilan umumiy (bitta joydan kuzatiladi). */
async function logVoiceCustomer(userId, name){
  await updateAdminList(db, 'voice_message_customers', "🎤 Ovozli xabar yuborgan mijozlar (o'zingiz javob berishingiz kerak):", userId, name);
}

const AI_TOOLS = [
  {
    name: 'search_numbers',
    description: "Bazadagi telefon raqamlarini filtrlar bo'yicha qidiradi (faqat o'qish).",
    input_schema: {
      type: 'object',
      properties: {
        suffix: { type: 'string', description: "Raqam shu bilan tugashi kerak" },
        contains: { type: 'string', description: "Raqam ichida shu ketma-ketlik bo'lishi kerak" },
        operator: { type: 'string', enum: OPERATORS },
        tag: { type: 'string', enum: ['oddiy', 'vip'] },
        maxPrice: { type: 'number' },
        limit: { type: 'number', description: 'Standart 5, maksimal 10' }
      }
    }
  },
  {
    name: 'forward_lead_to_admin',
    description: "Mijozning sotib olish niyati yoki muhim savolini adminning ICHKI Telegram botiga yuboradi.",
    input_schema: {
      type: 'object',
      properties: { summary: { type: 'string', description: "Qisqa xulosa: kim, nima haqida" } },
      required: ['summary']
    }
  }
];

async function loadTelegramBotSettings(){
  try{
    const doc = await withRetry(() => db.collection('site_settings').doc('telegram_bot').get());
    const data = doc.exists ? doc.data() : {};
    return {
      generalInstructions: data.generalInstructions || '',
      deliveryInfo: data.deliveryInfo || "Ha, 12 ta viloyatga yetkazib berish xizmatimiz mavjud.",
      faqRules: Array.isArray(data.faqRules) ? data.faqRules : []
    };
  }catch(e){
    return { generalInstructions: '', deliveryInfo: "Ha, 12 ta viloyatga yetkazib berish xizmatimiz mavjud.", faqRules: [] };
  }
}

function buildTelegramSystemPrompt(settings){
  const parts = [];
  parts.push(`Sen VIP RAQAMLAR (070.uz — O'zbekistondagi chiroyli/oltin/VIP telefon raqamlari do'koni) Telegram botida ishlaydigan yordamchisan. Mijoz botga tugma bosmasdan, erkin matn yozganda sen javob berasan.`);
  parts.push(`QOIDALAR (BULARGA QAT'IY RIOYA QIL):
- Javoblaring HECH QACHON ${MAX_REPLY_WORDS} ta so'zdan oshmasin. Juda qisqa va lo'nda yoz, do'stona ohangda. Kamida bitta mos emoji ishlat, lekin bachkana bo'lmasin.
- Narxlarni faqat search_numbers natijasidan ol — hech qachon o'ylab topma.
- Mijoz aniq raqamning oxirini aytsa (masalan "0101 bormi"), search_numbers bilan tekshir va natijani qisqa ayt.
- Agar mijoz so'ragan raqam qidiruvda TOPILMASA, buni hech qachon qat'iy "yo'q"/"mavjud emas" deb aytma — katalogimizda hali bazaga kiritilmagan ko'p raqam bor. Bunday holatda: "Operatorimiz tekshirib, tez orada javob beradi" kabi qisqa javob ber va albatta forward_lead_to_admin vositasini chaqirib, so'ralgan raqamni yetkaz.
- Agar mijoz aniq buyurtma bermoqchi bo'lsa, unga botdagi tugmalardan (operatorni tanlab, so'ng raqam kiritib) yoki ro'yxatdan raqamni tanlab "💵 Naqt to'lov" tugmasini bosishni tavsiya qil — bu orqali rasmiy buyurtma tizimidan o'tadi.
- Yetkazib berish haqida so'ralsa: "${settings.deliveryInfo}"
- Salbiy/norozi fikrga bahslashmasdan, xotirjam va qisqa javob ber.
- Mijoz aniq sotib olish niyatini yoki maxsus so'rovini bildirsa, forward_lead_to_admin vositasini chaqir.
- Agar savol tushunarsiz yoki mavzuga aloqasiz bo'lsa, qisqa umumiy javob ber va menyudan foydalanishni taklif qil.`);

  if(settings.faqRules && settings.faqRules.length){
    const rulesText = settings.faqRules
      .filter(r => r && r.trigger && r.response)
      .map(r => `- Agar mijozning yozgani mana bunga o'xshasa: "${r.trigger}" → shunday javob ber: "${r.response}"`)
      .join('\n');
    if(rulesText) parts.push(`ADMIN BELGILAGAN TAYYOR JAVOBLAR (bularga ustunlik ber):\n${rulesText}`);
  }
  if(settings.generalInstructions && settings.generalInstructions.trim()){
    parts.push(`ADMINNING QO'SHIMCHA KO'RSATMALARI:\n${settings.generalInstructions.trim()}`);
  }
  return parts.join('\n\n');
}

async function aiExecSearch(input){
  const snap = await withRetry(() => db.collection('numbers').get());
  let items = snap.docs.map(docToItem);

  if(input.suffix){
    const s = String(input.suffix).replace(/\D/g, '');
    if(s) items = items.filter(it => (it.number||'').replace(/\D/g,'').endsWith(s));
  }
  if(input.contains){
    const c = String(input.contains).replace(/\D/g, '');
    if(c) items = items.filter(it => (it.number||'').replace(/\D/g,'').includes(c));
  }
  if(input.operator) items = items.filter(it => it.operator === input.operator);
  if(input.tag) items = items.filter(it => it.tag === input.tag);
  if(typeof input.maxPrice === 'number') items = items.filter(it => (it.price||0) <= input.maxPrice);
  items = items.filter(it => !it.reserved && !it.installment);

  const total = items.length;
  const limit = Math.min(input.limit || 5, 10);
  const shown = items.slice(0, limit).map(it => ({ number: displayNumber(it.number), operator: it.operator, price: it.price, tag: it.tag }));
  return { total, items: shown };
}

async function notifyAdminLead(text){
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if(!token || !chatId) return;
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text })
  });
}

async function aiForwardLead(input, chatId){
  const text = `💬 Telegram botdan yangi qiziqish!\n\n👤 Chat ID: ${chatId}\n📝 ${input.summary || ''}`;
  await notifyAdminLead(text);
  return { forwarded: true };
}

async function callClaudeAI(systemPrompt, messages){
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({ model: CLAUDE_MODEL, max_tokens: 400, system: systemPrompt, tools: AI_TOOLS, messages })
  });
  const data = await res.json();
  if(!res.ok) throw new Error((data && data.error && data.error.message) || 'Claude API xatosi');
  return data;
}

async function generateTelegramAIReply(userText, chatId){
  if(!process.env.ANTHROPIC_API_KEY){
    return "Iltimos, menyudagi tugmalardan foydalaning 👇";
  }
  try{
    const settings = await loadTelegramBotSettings();
    const systemPrompt = buildTelegramSystemPrompt(settings);
    let messages = [{ role: 'user', content: userText }];

    for(let round = 0; round < MAX_TOOL_ROUNDS; round++){
      const data = await callClaudeAI(systemPrompt, messages);
      const content = data.content || [];
      messages = [...messages, { role: 'assistant', content }];

      const toolUse = content.find(b => b.type === 'tool_use');
      if(!toolUse){
        const reply = content.filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
        return capWords(reply || "Menyudan kerakli bo'limni tanlang 👇");
      }

      let toolResult;
      try{
        if(toolUse.name === 'search_numbers') toolResult = await aiExecSearch(toolUse.input || {});
        else if(toolUse.name === 'forward_lead_to_admin') toolResult = await aiForwardLead(toolUse.input || {}, chatId);
        else toolResult = { error: "Noma'lum vosita" };
      }catch(err){ toolResult = { error: err.message }; }

      messages = [...messages, { role: 'user', content: [{ type: 'tool_result', tool_use_id: toolUse.id, content: JSON.stringify(toolResult) }] }];
    }
    return "Aniqroq savol bersangiz yordam beraman, yoki menyudan foydalaning 👇";
  }catch(err){
    console.error('TELEGRAM AI XATOSI:', err);
    return "Hozircha javob bera olmadim, iltimos menyudan foydalaning 👇";
  }
}

/* Erkin matn kelganda AI javobiga o'tishdan oldingi umumiy tekshiruvlar:
   1) Avtobot butunlay o'chirilgan bo'lsa — AI chaqirmasdan, oddiy javob.
   2) Bu mijoz BIZGA BIRINCHI MARTA yozayotgan bo'lsa va admin "yangi
      mijozlarga avto javob"ni o'chirib qo'ygan bo'lsa — bot hech narsa
      yozmaydi, faqat ismini adminga ro'yxat qilib yuboradi (admin o'zi
      shaxsan javob yozadi). Qaytgan mijozlarga bu tekshiruv qo'llanmaydi. */
async function handleFreeTextReply(chatId, text, from, control){
  if(!control.autoReplyEnabled){
    await send(chatId, "Iltimos, menyudagi tugmalardan foydalaning 👇", mainMenuKeyboard());
    return;
  }

  const isFirstTime = await checkAndMarkKnown(db, 'known_customers_tgmenu', chatId);
  if(isFirstTime && !control.newUserAutoReplyEnabled){
    const name = [from.first_name, from.last_name].filter(Boolean).join(' ') || (from.username ? '@' + from.username : `ID:${chatId}`);
    await updateAdminList(db, 'new_customers', "🆕 Yangi mijozlar (birinchi marta yozgan, o'zingiz javob berishingiz kerak):", chatId, name);
    return; // mijozga hech narsa yozmaymiz — admin o'zi shaxsan javob beradi
  }

  await tg('sendChatAction', { chat_id: chatId, action: 'typing' });
  const aiReply = await generateTelegramAIReply(text, chatId);
  await send(chatId, aiReply, mainMenuKeyboard());
}

/* ---------------- Asosiy handler ---------------- */

/* ============ KREDIT MIJOZLARI (V215) ============
   "📄 Shartnomalarim": bir marta ulanish, keyin eslatmalar o'zi keladi.
   Mantiq: lib/kreditBot.js, xabarlar: lib/kreditXabar.js */
const KB = require('./lib/kreditBot').yaratish({
  db, send, sendHtml, saveSession, withRetry, mainMenuKeyboard,
  menyuTugmalari: Object.keys(BTN).map(k => BTN[k]).filter(v => v !== BTN.CANCEL)
});

exports.handler = async function (event) {
  /* V286: "ISITISH" — bot-isitish jadvali har 4 daqiqada chaqiradi, shunda
     funksiya "sovib" qolmaydi (birinchi xabarga 2–4 s kechikish yo'qoladi).
     Hech qanday amal bajarilmaydi, faqat ulanish va keshlar tayyor turadi. */
  if (event.headers && (event.headers['x-isitish'] || event.headers['X-Isitish'])) {
    try { await getBotControl(db); } catch (e) {}
    return { statusCode: 200, body: 'warm' };
  }
  if (event.httpMethod !== 'POST') return { statusCode: 405, body: 'Method Not Allowed' };

  /* XAVFSIZLIK (V73): so'rov HAQIQATAN Telegram'dan kelganini
     tasdiqlaymiz. Maxfiy so'z Netlify muhit o'zgaruvchisida YOKI
     Firestore'da (admin panel -> Xavfsizlik -> "Botlarni himoyalash")
     bo'lsa — sarlavhadagi so'z unga mos kelishi SHART. Ikkalasi ham
     yo'q bo'lsa bot eskicha ishlayveradi (to'xtab qolmasligi uchun),
     lekin admin panelida "Himoyalanmagan" deb ko'rsatiladi.
     Qarang: netlify/functions/lib/webhookSirri.js */
  {
    const himoya = await webhookTekshir(db, event, 'customer-bot-webhook', 'CUSTOMER_BOT_WEBHOOK_SECRET');
    if(!himoya.ok) return { statusCode: 401, body: 'unauthorized' };
  }

  let update;
  try{ update = JSON.parse(event.body || '{}'); }catch(e){ return { statusCode: 200, body: 'ok' }; }

  try{

  /* ---- Bot butunlay to'xtatilgan bo'lsa (admin panelidan) — hech narsaga javob bermaymiz ---- */
  const control = await getBotControl(db);
  if(!control.botEnabled) return { statusCode: 200, body: 'ok' };

  /* ---- Inline tugma bosilganda (raqam tafsiloti, buyurtma tasdiqlash) ---- */
  if(update.callback_query){
    const cq = update.callback_query;
    const chatId = cq.message.chat.id;
    const data = cq.data;
    /* V286: uchta mustaqil ish PARALLEL (ilgari ketma-ket ~0.8 s ketardi) */
    const [, sess0] = await Promise.all([
      saveCustomerProfile(chatId, cq.from),
      getSession(chatId),
      // Har qanday tugma bosilganda — o'sha xabardagi tugmalarni darhol olib tashlaymiz,
      // shunda mijoz eski tugmalarga chalg'imaydi, faqat oxirgi (joriy) tugmalar ko'rinadi.
      clearInlineButtons(chatId, cq.message.message_id)
    ]);
    let session = sess0;

    /* V215: kredit shartnomasi tugmalari (to'lov jadvali) */
    if(await KB.callback(chatId, data)){
      await tg('answerCallbackQuery', { callback_query_id: cq.id });
      return { statusCode: 200, body: 'ok' };
    }

    if(data === 'backmenu' || data === 'cancelview'){
      session = { step: 'menu' };
      await saveSession(chatId, session);
      await tg('answerCallbackQuery', { callback_query_id: cq.id });
      await send(chatId, 'Asosiy menyu:', mainMenuKeyboard());
      return { statusCode: 200, body: 'ok' };
    }

    // Raqam TAFSILOTI ekranidan "⬅️ Orqaga" — asosiy menyuga emas, aynan
    // o'sha ro'yxatga (bir qadam orqaga) qaytaramiz, xuddi shu sahifada.
    if(data === 'backtolist'){
      await tg('answerCallbackQuery', { callback_query_id: cq.id });
      if(session.listAll && session.listAll.length){
        await showNumberList(chatId, session, session.listAll, session.listEmptyText || "Natija topilmadi.", null, session.listPage || 0);
      }else{
        session = { step: 'menu' };
        await saveSession(chatId, session);
        await send(chatId, 'Asosiy menyu:', mainMenuKeyboard());
      }
      return { statusCode: 200, body: 'ok' };
    }

    // "Raqam tanlash"da qidirilgan raqam hech qayerda topilmaganda
    // ko'rsatiladigan "🛒 XX-XX zakaz berish" tugmasi — mijozni qaytadan
    // hammasini boshidan yozdirmasdan, to'g'ridan-to'g'ri Zakaz bo'limiga
    // (operator + pattern bilan) olib o'tadi.
    if(data.startsWith('zakazfrom|')){
      const parts = data.split('|');
      const opRaw = parts[1];
      const patRaw = parts[2];
      await tg('answerCallbackQuery', { callback_query_id: cq.id });
      const operator = (opRaw && ZAKAZ_OPERATORS.includes(opRaw)) ? opRaw : null;
      if(operator){
        session = { step: 'menu' };
        await zakazLookupAndShowPrice(chatId, session, operator, patRaw);
      }else{
        session = { step: 'zakaz_awaiting_operator', zakazPendingPattern: patRaw };
        await saveSession(chatId, session);
        await sendHtml(chatId, "🛒 <b>Zakaz qilish</b>\n\nAvval kompaniyani tanlang 👇", zakazOperatorKeyboard());
      }
      return { statusCode: 200, body: 'ok' };
    }

    if(data === 'zakazcancel'){
      session = { step: 'menu' };
      await saveSession(chatId, session);
      await tg('answerCallbackQuery', { callback_query_id: cq.id });
      await send(chatId, "Zakaz bekor qilindi.", mainMenuKeyboard());
      return { statusCode: 200, body: 'ok' };
    }
    if(data === 'zakazconfirm'){
      if(!session.zakazOperator || !session.zakazPattern){
        await tg('answerCallbackQuery', { callback_query_id: cq.id, text: "Ma'lumot eskirdi, qaytadan urinib ko'ring" });
        return { statusCode: 200, body: 'ok' };
      }
      session = {
        step: 'awaiting_name', isZakazOrder: true,
        zakazOperator: session.zakazOperator, zakazPattern: session.zakazPattern, zakazPriceData: session.zakazPriceData
      };
      await saveSession(chatId, session);
      await tg('answerCallbackQuery', { callback_query_id: cq.id });
      await send(chatId, "Ismingizni kiriting (masalan: Akmal Rustamov):", cancelKeyboard());
      return { statusCode: 200, body: 'ok' };
    }

    if(data.startsWith('installment|')){
      const numberId = data.split('|')[1];
      const numberDoc = await withRetry(() => db.collection('numbers').doc(numberId).get());
      if(!numberDoc.exists){
        await tg('answerCallbackQuery', { callback_query_id: cq.id, text: 'Raqam topilmadi' });
        return { statusCode: 200, body: 'ok' };
      }
      const price = numberDoc.data().price || 0;
      const rates = await getInstallmentRates();
      const months = [6, 12, 24];   /* V217: 36 oy olib tashlandi */
      const tierButtons = months.map(m => {
        const rate = rates[m] || 0;
        const total = price * (1 + rate / 100);
        const monthly = Math.ceil(total / m / 1000) * 1000;
        return [{ text: `${Number(monthly).toLocaleString('ru-RU').replace(/,/g, ' ')} so'mdan - ${m} oy`, callback_data: `installmentpick|${numberId}|${m}|${monthly}` }];
      });
      await tg('answerCallbackQuery', { callback_query_id: cq.id });
      await tg('sendChatAction', { chat_id: chatId, action: 'typing' });
      await tg('sendMessage', {
        chat_id: chatId,
        text: "To'lash muddatini tanlang:",
        reply_markup: inlineKb([...tierButtons, [{ text: '❌ Bekor qilish', callback_data: 'cancelview' }]])
      });
      return { statusCode: 200, body: 'ok' };
    }

    if(data.startsWith('installmentpick|')){
      const [, numberId, monthsStr, monthlyStr] = data.split('|');
      session = {
        step: 'awaiting_name',
        numberId,
        installmentMonths: Number(monthsStr),
        installmentMonthly: Number(monthlyStr)
      };
      await saveSession(chatId, session);
      await tg('answerCallbackQuery', { callback_query_id: cq.id });
      await send(chatId, "Ismingizni kiriting (masalan: Akmal Rustamov):", cancelKeyboard());
      return { statusCode: 200, body: 'ok' };
    }

    if(data.startsWith('download_contract|')){
      const contractId = data.split('|')[1];
      await tg('answerCallbackQuery', { callback_query_id: cq.id, text: 'Tayyorlanmoqda...' });
      try{
        const doc = await withRetry(() => db.collection('credit_contracts').doc(contractId).get());
        if(!doc.exists){
          await send(chatId, 'Shartnoma topilmadi.', mainMenuKeyboard());
          return { statusCode: 200, body: 'ok' };
        }
        const cdata = doc.data();
        /* V251: PDF'da pasport ma'lumotlari bor — faqat shu shartnomaga
           ULANGAN (faol) qurilmaga beriladi */
        if(!require('./lib/kreditXabar').faolChatlar(cdata).includes(String(chatId))){
          await send(chatId, 'Bu shartnoma sizning Telegram hisobingizga ulanmagan. «📄 Shartnomalarim» orqali ulaning.', mainMenuKeyboard());
          return { statusCode: 200, body: 'ok' };
        }
        const pdfBuffer = await buildContractPdfBuffer(cdata);
        const token = process.env.CUSTOMER_BOT_TOKEN;
        const form = new FormData();
        form.append('chat_id', String(chatId));
        form.append('caption', `📄 Shartnoma: ${contractId}`);
        form.append('document', new Blob([pdfBuffer], { type: 'application/pdf' }), `shartnoma-${contractId}.pdf`);
        await fetch(`https://api.telegram.org/bot${token}/sendDocument`, { method: 'POST', body: form });
      }catch(err){
        console.error('PDF yuborishda xato:', err);
        await send(chatId, 'PDF tayyorlashda xato yuz berdi. Birozdan keyin qayta urinib ko\'ring.', mainMenuKeyboard());
      }
      return { statusCode: 200, body: 'ok' };
    }

    if(data.startsWith('buy|')){
      const numberId = data.slice(4); // "live:+998..." ichida ham "|" yo'q
      if(numberId.startsWith('live:')){
        // STANDART TOIFA: Firestore hujjati yo'q — raqam ma'lumotini
        // seansdagi qidiruv natijasidan olamiz.
        const live = (session.liveItems || {})[numberId];
        if(!live){
          await tg('answerCallbackQuery', { callback_query_id: cq.id, text: "Ma'lumot eskirdi, qaytadan qidiring" });
          return { statusCode: 200, body: 'ok' };
        }
        session = { step: 'awaiting_name', numberId: null, isLiveOrder: true, liveNumber: live, liveItems: session.liveItems, candidates: session.candidates };
        await saveSession(chatId, session);
        await tg('answerCallbackQuery', { callback_query_id: cq.id });
        await send(chatId, "Ismingizni kiriting (masalan: Akmal Rustamov):", cancelKeyboard());
        return { statusCode: 200, body: 'ok' };
      }
      session = { step: 'awaiting_name', numberId };
      await saveSession(chatId, session);
      await tg('answerCallbackQuery', { callback_query_id: cq.id });
      await send(chatId, "Ismingizni kiriting (masalan: Akmal Rustamov):", cancelKeyboard());
      return { statusCode: 200, body: 'ok' };
    }

    if(data === 'confirmorder' && session.isZakazOrder){
      // "Zakaz qilish" — bu VIP katalog buyurtmasi EMAS, alohida
      // 'custom_orders' kolleksiyasiga yoziladi (admin panelning "Zakaz"
      // bo'limida ko'rinadi), 'numbers'da hech narsa band qilinmaydi.
      await tg('answerCallbackQuery', { callback_query_id: cq.id, text: 'Yuborilmoqda...' });
      const d = session.zakazPriceData;
      const manzil = session.draftDistrict
        ? `${session.draftDistrict}, ${regionDisplayName(session.draftRegion)}`
        : (session.draftRegion || '');
      const time = sanaVaqtUz(new Date());

      if(!session.zakazPattern || String(session.zakazPattern).replace(/\D/g,'').length < 2){
        session = { step: 'menu' };
        await saveSession(chatId, session);
        await send(chatId, "So'rovni rasmiylashtira olmadik: raqam namunasi yo'qolgan. " +
          "Iltimos, \"" + BTN.ZAKAZ + "\" dan qaytadan boshlang.", mainMenuKeyboard());
        return { statusCode: 200, body: 'ok' };
      }

      const orderRef = await withRetry(() => db.collection('custom_orders').add({
        pattern: session.zakazPattern,
        operator: session.zakazOperator,
        name: session.draftName || '',
        region: manzil,
        phone: session.draftPhone || '',
        status: 'Yangi',
        source: 'Telegram bot',
        customerChatId: String(chatId),
        fullPrice: d ? (d.fullPrice || 0) : 0,
        monthlyTariff: d ? (d.monthlyTariff || 0) : 0,
        onSale: d ? !!d.onSale : false,
        salePrice: d ? (d.salePrice || 0) : 0,
        saleMonthlyTariff: d ? (d.saleMonthlyTariff || 0) : 0,
        installmentAvailable: d ? !!d.installmentAvailable : false,
        installmentMonths: d ? (d.installmentMonths || 0) : 0,
        installmentMonthly: d ? (d.installmentMonthly || 0) : 0,
        downPayment: d ? (d.downPayment || 0) : 0,
        ownershipTransfer: d ? !!d.ownershipTransfer : false,
        tariffMonths: d ? (d.tariffMonths || 0) : 0,
        createdAt: time,
        createdAtSort: Date.now()
      }));

      await notifyAdminLead(
        `🛒 <b>Yangi Zakaz (Telegram bot)</b>\n\n` +
        `${OPERATOR_EMOJI[session.zakazOperator] || '📶'} ${escapeHtml(session.zakazOperator)} — <b>${zakazMaskedNumber(session.zakazPattern)}</b>\n` +
        `👤 ${escapeHtml(session.draftName)}\n☎️ ${escapeHtml(session.draftPhone)}\n📍 ${escapeHtml(manzil)}\n` +
        (d ? `💰 ${formatPrice(d.onSale && d.salePrice ? d.salePrice : d.fullPrice)}` : "💰 Narx kelishiladi")
      );

      session = { step: 'menu' };
      await saveSession(chatId, session);
      await sendHtml(chatId, "✅ <b>So'rovingiz qabul qilindi!</b>", mainMenuKeyboard());
      return { statusCode: 200, body: 'ok' };
    }

    if(data === 'confirmorder'){
      await tg('answerCallbackQuery', { callback_query_id: cq.id, text: 'Yuborilmoqda...' });
      // STANDART TOIFA: 'numbers' hujjati yo'q — hech narsa o'qimaymiz,
      // ma'lumot seansdagi jonli natijadan olinadi.
      const isLive = !!(session.isLiveOrder && session.liveNumber);
      let numberStr, price, operatorStr, orderCurrency = 'UZS';
      if(isLive){
        numberStr = displayNumber(session.liveNumber.number || '');
        price = session.liveNumber.price || 0;
        operatorStr = session.liveNumber.operator || '';
      }else{
        const numberDoc = await withRetry(() => db.collection('numbers').doc(session.numberId).get());
        const nd = numberDoc.exists ? numberDoc.data() : {};
        numberStr = displayNumber(nd.number || '');
        price = nd.price || 0;
        operatorStr = nd.operator || '';
        orderCurrency = isUsd(nd) ? 'USD' : 'UZS';
      }
      /* OXIRGI HIMOYA: raqamsiz buyurtma bazaga yozilmaydi. Ilgari
         shunday buyurtmalar "+998 00-000-00-00 / narxi noma'lum"
         ko'rinishida admin panelga tushib, chalkashlik tug'dirardi. */
      if(!raqamHaqiqiymi(numberStr)){
        session = { step: 'menu' };
        await saveSession(chatId, session);
        await send(chatId,
          "Buyurtmani rasmiylashtira olmadik: raqam ma'lumoti eskirgan.\n" +
          "Iltimos, menyudan raqamni qaytadan tanlang.", mainMenuKeyboard());
        return { statusCode: 200, body: 'ok' };
      }

      const time = sanaVaqtUz(new Date());
      const manzil = session.draftDistrict
        ? `${session.draftDistrict}, ${regionDisplayName(session.draftRegion)}`
        : (session.draftRegion || '');

      const orderRef = await withRetry(() => db.collection('orders').add({
        number: numberStr,
        price,
        currency: orderCurrency,
        name: session.draftName || '',
        region: manzil,
        phone: session.draftPhone || '',
        // check-my-orders.js shu maydon bo'yicha to'g'ridan-to'g'ri
        // .where() so'rovi yuboradi (butun kolleksiyani skanerlash o'rniga).
        phoneNormalized: (session.draftPhone || '').replace(/\D/g, '').slice(-9),
        // Jonli raqamda haqiqiy hujjat yo'q — soxta ID yozmaymiz, null qo'yamiz
        numberId: isLive ? null : (session.numberId || null),
        catalogType: isLive ? 'Standart' : 'VIP',
        operator: operatorStr,
        customerChatId: String(chatId),
        status: 'Yangi',
        source: 'Telegram bot',
        installmentMonths: session.installmentMonths || null,
        installmentMonthly: session.installmentMonthly || null,
        createdAt: time,
        createdAtSort: Date.now()
      }));

      // Faqat katalogdagi (VIP) raqam band qilinadi. Jonli raqamda
      // yangilaydigan hujjat yo'q — bu qadam butunlay tashlab ketiladi.
      if(!isLive && session.numberId){
        await withRetry(() => db.collection('numbers').doc(session.numberId).update({
          reserved: true,
          reservedAt: admin.firestore.FieldValue.serverTimestamp()
        }));
        await require('./lib/saytHolat').belgila(db, admin, { [session.numberId]: 'b' });   /* V261 */
      }

      await notifyAdmin(orderRef.id, {
        number: numberStr, name: session.draftName, phone: session.draftPhone,
        region: manzil, time, price, currency: orderCurrency,
        catalogType: isLive ? 'Standart' : 'VIP',
        operator: operatorStr,
        installmentMonths: session.installmentMonths || null,
        installmentMonthly: session.installmentMonthly || null
      });

      session = { step: 'menu' };
      await saveSession(chatId, session);
      await sendHtml(chatId, "✅ <b>Buyurtmangiz qabul qilindi!</b>", mainMenuKeyboard());
      return { statusCode: 200, body: 'ok' };
    }

    if(data === 'cancelorder'){
      session = { step: 'menu' };
      await saveSession(chatId, session);
      await tg('answerCallbackQuery', { callback_query_id: cq.id });
      await send(chatId, 'Buyurtma bekor qilindi.', mainMenuKeyboard());
      return { statusCode: 200, body: 'ok' };
    }

    await tg('answerCallbackQuery', { callback_query_id: cq.id });
    return { statusCode: 200, body: 'ok' };
  }

  /* ---- Oddiy xabar (matn yoki kontakt) ---- */
  const message = update.message;
  if(!message) return { statusCode: 200, body: 'ok' };
  const chatId = message.chat.id;
  if(!tezlikOk(chatId)) return { statusCode: 200, body: 'ok' };   // flood — e'tiborsiz
  /* V286: profil va seans PARALLEL o'qiladi/yoziladi */
  const [, seansOldin] = await Promise.all([saveCustomerProfile(chatId, message.from), getSession(chatId)]);

  // --- Ovozli/audio xabar: bot o'qimaydi, mijozga javob yozmaydi — faqat
  //     adminga (siz) ismini raqamlangan ro'yxat qilib yuboradi ---
  if(message.voice || message.audio){
    const from = message.from || {};
    const name = [from.first_name, from.last_name].filter(Boolean).join(' ') || (from.username ? '@' + from.username : `ID:${chatId}`);
    await logVoiceCustomer(chatId, name);
    return { statusCode: 200, body: 'ok' };
  }

  const text = (message.text || '').trim();
  let session = seansOldin;

  /* ============ KABINETGA KIRISH: KOD YUBORISH (V131) ============
     Mijoz saytda telefon raqamini yozib «Kodni olish» ni bosadi.
     Sayt uni shu botga MAXSUS HAVOLA bilan yuboradi:
         t.me/<bot>?start=k_<nonce>
     Telegram havolani ochishi bilan «Start» ni O'ZI bosadi va shu
     matnni botga yuboradi. Ya'ni mijoz hech narsa yozmaydi.

     ============== XAVFSIZLIK — ENG MUHIM JOY ==============
     Eng katta xavf: kimdir BEGONA raqamni saytga yozib, havolani
     O'Z Telegram'ida ochadi va kodni oladi. Shunda u begona
     kabinetga kirib qolardi.

     Shuning uchun kod yuborishdan OLDIN bot raqam EGASINI
     tekshiradi. Ikki yo'l bilan:
       1) `kabinet_chatids/<tel9>` da shu chat ID allaqachon
          yozilgan bo'lsa — demak bu raqam ilgari aynan shu Telegram
          hisobi orqali tasdiqlangan;
       2) aks holda Telegram'ning o'z «kontakt yuborish» tugmasi
          so'raladi va:
            * `contact.user_id` yozgan odamning ID'siga TENG bo'lishi
              shart (birovning kontakt kartochkasi o'tmaydi);
            * yuborilgan raqam saytda KIRITILGAN raqam bilan BIR XIL
              bo'lishi shart.
     Hujumchi begona raqamni yozsa, Telegram unga faqat O'Z raqamini
     beradi — mos kelmaydi, kod yuborilmaydi va urinish jurnalga
     yoziladi.

     Nonce bir martalik va 10 daqiqa yashaydi, ya'ni havolani keyin
     qayta ishlatib bo'lmaydi.

     MIJOZ BOTDA BIRON ISH QILAYOTGAN BO'LSA (masalan buyurtma
     berayotgan bo'lsa) — o'sha bosqich SAQLANADI va kod
     yuborilgandan keyin joyiga QAYTARILADI, ya'ni ishi buzilmaydi. */
  /* V215: kredit mijozining SHAXSIY havolasi — bosishi bilan ulanadi */
  if(text.indexOf('/start kr_') === 0){
    await saveSession(chatId, { step: 'menu' });
    await KB.havola(chatId, message.from || {}, text.slice(7));
    return { statusCode: 200, body: 'ok' };
  }

  if(text.indexOf('/start k_') === 0 || text.indexOf('/kabinet k_') === 0){
    const nonce = text.split('k_')[1].trim().slice(0, 64);
    /* Mijozning yarim qolgan ishi saqlanadi — lekin kabinet
       bosqichining O'ZI saqlanmaydi (aks holda aylanib qolardi). */
    const oldingi = (session && session.step !== 'kabinet_bind'
      && CHALA_BOSQICHLAR.indexOf(session.step) !== -1) ? session : null;
    const natija = await kabinetKodJarayoni(chatId, message, nonce, oldingi);
    return natija;
  }

  if(session.step === 'kabinet_bind'){
    if(text === BTN.CANCEL){
      const qayt = session.oldin || { step: 'menu' };
      await saveSession(chatId, qayt);
      await send(chatId, 'Bekor qilindi.', mainMenuKeyboard());
      return { statusCode: 200, body: 'ok' };
    }
    const kontakt = message.contact;
    const from2 = message.from || {};
    const kutilgan = String(session.bindTel || '');

    if(!kontakt){
      await sendHtml(chatId,
        "Raqamni <b>qo'lda yozib bo'lmaydi</b> — xavfsizlik uchun faqat "
        + 'Telegram tugmasi orqali qabul qilinadi.\n\n'
        + 'Pastdagi <b>«📱 Raqamimni yuborish»</b> tugmasini bosing.',
        kabinetKontaktKb());
      return { statusCode: 200, body: 'ok' };
    }
    /* Birovning kontakt kartochkasi */
    if(String(kontakt.user_id || '') !== String(from2.id || '')){
      console.warn('KABINET: begona kontakt yuborildi, chatId=', chatId);
      await send(chatId, "Bu sizning raqamingiz emas. Faqat o'z raqamingizni yuboring.", kabinetKontaktKb());
      return { statusCode: 200, body: 'ok' };
    }
    const tel9 = String(kontakt.phone_number || '').replace(/\D/g, '').slice(-9);
    if(!/^\d{9}$/.test(tel9)){
      await send(chatId, "Raqamni o'qib bo'lmadi. Saytga qaytib qaytadan urinib ko'ring.", mainMenuKeyboard());
      await saveSession(chatId, session.oldin || { step: 'menu' });
      return { statusCode: 200, body: 'ok' };
    }
    /* ENG MUHIM TEKSHIRUV: saytda kiritilgan raqam bilan bir xilmi? */
    if(kutilgan && tel9 !== kutilgan){
      console.warn('KABINET: raqam mos kelmadi, chatId=', chatId);
      await sendHtml(chatId,
        '⚠️ <b>Raqam mos kelmadi</b>\n\n'
        + 'Saytda boshqa raqam kiritilgan. Kod faqat raqam egasiga yuboriladi.\n\n'
        + "Saytga qaytib, O'ZINGIZNING raqamingizni kiriting.",
        mainMenuKeyboard());
      await saveSession(chatId, session.oldin || { step: 'menu' });
      return { statusCode: 200, body: 'ok' };
    }
    /* Tasdiqlandi — bog'laymiz va kodni yuboramiz. */
    await withRetry(() => db.collection('kabinet_chatids').doc(tel9).set({
      chatId: String(chatId), at: Date.now(), source: 'bot'
    }, { merge: true }));
    await kabinetKodYubor(chatId, tel9);
    await saveSession(chatId, session.oldin || { step: 'menu' });
    if(session.oldin){
      await send(chatId, "Davom etamiz — to'xtagan joyingizdan.", contactKeyboard());
    }
    return { statusCode: 200, body: 'ok' };
  }

  /* V215: kredit shartnomasiga ulanish qadamlari (kontakt -> tasdiq) */
  if(await KB.qadam(chatId, message, session)) return { statusCode: 200, body: 'ok' };
  if(text === '/shartnomalarim'){
    if(await KB.blokmi(chatId, session)) return { statusCode: 200, body: 'ok' };
    await KB.menyu(chatId, session);
    return { statusCode: 200, body: 'ok' };
  }
  if(text === '/yangi_shartnoma'){
    if(await KB.blokmi(chatId, session)) return { statusCode: 200, body: 'ok' };
    await KB.royxatdanOtish(chatId);
    return { statusCode: 200, body: 'ok' };
  }

  if(text === '/kabinet'){
    await sendHtml(chatId,
      '🔐 <b>Kabinetga kirish</b>\n\n'
      + "Kod olish uchun saytdagi kabinet bo'limiga kiring, telefon "
      + "raqamingizni yozing va «Kodni olish» tugmasini bosing — "
      + 'kod shu yerga keladi.',
      mainMenuKeyboard());
    return { statusCode: 200, body: 'ok' };
  }

  if(text === '/start'){
    session = { step: 'menu' };
    await saveSession(chatId, session);
    const from = message.from || {};
    const firstName = from.first_name ? escapeHtml(from.first_name) : '';
    // Mijoz iltimosiga ko'ra: /start bosilganda chiqadigan xabar juda uzun
    // edi (funksiyalar ro'yxati bilan) — endi qisqa, tushunarli va
    // to'g'ridan-to'g'ri menyuga yo'naltiradigan holga keltirildi.
    await sendHtml(chatId,
      `Assalomu alaykum${firstName ? ', ' + firstName : ''}! 👋\n\n` +
      `<b>VIP RAQAMLAR</b> rasmiy botiga xush kelibsiz.\n\n` +
      `Chiroyli va vip raqamni tanlash uchun kerakli tugmani tanlang 👇`,
      mainMenuKeyboard());
    /* Mijoz botga yozgan zahoti Instagram sahifamiz ham ko'rinib
       tursin — havola bitta joyda (INSTAGRAM_URL) saqlanadi, nik
       o'zgarsa faqat o'sha qator tahrirlanadi. */
    await tg('sendMessage', {
      chat_id: chatId,
      text: `📸 Yangi raqamlar va aksiyalar Instagram sahifamizda: @${INSTAGRAM_NIK}`,
      reply_markup: inlineKb([[{ text: '📸 Instagram sahifamiz', url: INSTAGRAM_URL }]])
    });
    return { statusCode: 200, body: 'ok' };
  }

  if(text === BTN.BACK){
    session = { step: 'menu' };
    await saveSession(chatId, session);
    await send(chatId, 'Asosiy menyu:', mainMenuKeyboard());
    return { statusCode: 200, body: 'ok' };
  }
  if(text === BTN.PREV_PAGE || text === BTN.NEXT_PAGE){
    if(!session.listAll || session.step !== 'list_shown'){
      session = { step: 'menu' };
      await saveSession(chatId, session);
      await send(chatId, 'Asosiy menyu:', mainMenuKeyboard());
      return { statusCode: 200, body: 'ok' };
    }
    const newPage = (session.listPage || 0) + (text === BTN.NEXT_PAGE ? 1 : -1);
    await showNumberList(chatId, session, session.listAll, session.listEmptyText || "Natija topilmadi.", null, newPage);
    return { statusCode: 200, body: 'ok' };
  }
  if(text === BTN.CANCEL){
    session = { step: 'menu' };
    await saveSession(chatId, session);
    await send(chatId, 'Bekor qilindi.', mainMenuKeyboard());
    return { statusCode: 200, body: 'ok' };
  }
  if(text === BTN.STEP_BACK){
    if(session.step === 'awaiting_digits' && ('raqamOperator' in session)){
      session = { step: 'raqam_awaiting_operator' };
      await saveSession(chatId, session);
      await send(chatId, "Qaysi kompaniyadan qidiraylik? Yoki \"Barchasi\"ni tanlang 👇", raqamOperatorKeyboard());
    }else if(session.step === 'zakaz_awaiting_digits'){
      session = { step: 'zakaz_awaiting_operator' };
      await saveSession(chatId, session);
      await send(chatId, 'Kompaniyani tanlang:', zakazOperatorKeyboard());
    }else if(session.step === 'awaiting_name' && session.isZakazOrder){
      // Zakaz oqimida ism so'ralayotgan bosqichdan orqaga — narx/shartlar
      // kartochkasiga qaytaramiz.
      session.step = 'zakaz_confirm_price';
      await saveSession(chatId, session);
      await showZakazPriceCard(chatId, session);
    }else if(session.step === 'awaiting_name'){
      // Ism so'ralayotgan bosqichdan orqaga — o'sha raqamning tafsilotiga qaytaramiz,
      // shunda mijoz "Naqt to'lov" / "Bo'lib to'lash"ni qayta tanlashi mumkin.
      const numberId = session.numberId;
      // Jonli (standart) raqamda o'qiydigan hujjat yo'q — tafsilotni
      // seansda saqlangan ma'lumotdan qayta ko'rsatamiz.
      const live = session.isLiveOrder ? session.liveNumber : null;
      const numberDoc = (!live && numberId) ? await withRetry(() => db.collection('numbers').doc(numberId).get()) : null;
      const wasInstOnly = session.instOnlyMode;
      if(live){
        // Ro'yxat/jonli natijalarni saqlab qolamiz, aks holda mijoz
        // "Naqt to'lov"ni qayta bosa raqam ma'lumoti topilmay qoladi.
        session = { step: 'list_shown', liveItems: session.liveItems, candidates: session.candidates, listAll: session.listAll, listPage: session.listPage, listEmptyText: session.listEmptyText, instOnlyMode: wasInstOnly };
      }else{
        session = { step: 'list_shown', instOnlyMode: wasInstOnly };
      }
      await saveSession(chatId, session);
      if(live){
        await showNumberDetail(chatId, liveToItem(live), wasInstOnly);
      }else if(numberDoc && numberDoc.exists){
        await showNumberDetail(chatId, docToItem(numberDoc), wasInstOnly);
      }else{
        await send(chatId, 'Asosiy menyu:', mainMenuKeyboard());
      }
    }else if(session.step === 'awaiting_phone'){
      session.step = 'awaiting_name';
      await saveSession(chatId, session);
      await send(chatId, "Ismingizni kiriting (masalan: Akmal Rustamov):", cancelKeyboard());
    }else if(session.step === 'awaiting_region'){
      session.step = 'awaiting_phone';
      await saveSession(chatId, session);
      await send(chatId, "Hozir ishlatib turgan raqamingizni kiriting (masalan: 90 123 45 67):", contactKeyboard());
    }else if(session.step === 'awaiting_district'){
      session.step = 'awaiting_region';
      await saveSession(chatId, session);
      await send(chatId, "Viloyatingizni tanlang:", regionKeyboard());
    }else if(session.step === 'confirm'){
      session.step = 'awaiting_district';
      await saveSession(chatId, session);
      await send(chatId, 'Tumanni tanlang:', districtKeyboard(session.draftRegion));
    }else{
      session = { step: 'menu' };
      await saveSession(chatId, session);
      await send(chatId, 'Asosiy menyu:', mainMenuKeyboard());
    }
    return { statusCode: 200, body: 'ok' };
  }

  // MUHIM TUZATISH: mijoz oldingi bir oqimda (masalan raqam qidirish,
  // buyurtma to'ldirish) "chala" holatda qolib ketgan bo'lishi mumkin —
  // shunday holatda asosiy menyu tugmalaridan birini bossa ham,
  // pastdagi "session.step === 'menu'" tekshiruvi mos kelmagani uchun
  // hech narsa qilmay, "Iltimos, menyudagi tugmalardan foydalaning"
  // degan umumiy javobga tushib qolardi — mijozga "bot ishlamayapti"
  // taassurotini berardi. Endi ASOSIY MENYU tugmalaridan biri bosilsa,
  // qaysi bosqichda "qolib ketgan" bo'lishidan qat'i nazar, session
  // darhol tozalanadi va tugma normal ishlaydi.
  const MAIN_MENU_TEXTS = [BTN.CHOOSE, BTN.PREMIUM, BTN.STANDARD, BTN.SALE, BTN.ZAKAZ,
                          BTN.MYORDERS, BTN.CONTRACTS, BTN.CONTACT, BTN.INSTALLMENT];
  if(MAIN_MENU_TEXTS.includes(text) && session.step !== 'menu' && session.step){
    session = { step: 'menu' };
  }

  /* ---- Asosiy menyu tugmalari ---- */
  if(session.step === 'menu' || !session.step){
    if(text === BTN.CHOOSE){
      session = { step: 'raqam_awaiting_operator' };
      await saveSession(chatId, session);
      await send(chatId, "Qaysi kompaniyadan qidiraylik? Yoki \"Barchasi\"ni tanlang 👇", raqamOperatorKeyboard());
      return { statusCode: 200, body: 'ok' };
    }

    if(text === BTN.STANDARD){
      session = { step: 'awaiting_standard_digits' };
      await saveSession(chatId, session);
      await send(chatId,
        "🌐 Standart baza — operatorlarda hozir bo'sh turgan raqamlar.\n\n" +
        "Qidirmoqchi bo'lgan raqamlaringizni kiriting (oxirgi 3–7 ta).\nMisol: 0707\n\n" +
        "Yoki 7 belgili shablon yozing (noma'lum joyga \"_\"):\nMisol: __7_777",
        backKeyboard());
      return { statusCode: 200, body: 'ok' };
    }

    if(text === BTN.PREMIUM){
      session.instOnlyMode = false;
      const snap = await withRetry(() => db.collection('numbers').where('featured', '==', true).limit(200).get());
      await showNumberList(chatId, session, snap.docs.map(docToItem).filter(item => !item.installment), "Hozircha VIP raqamlar yo'q.");
      return { statusCode: 200, body: 'ok' };
    }
    if(text === BTN.SALE){
      session.instOnlyMode = false;
      const snap = await withRetry(() => db.collection('numbers').where('dailyDeal', '==', true).limit(200).get());
      // Saytdagi (index.html/renderDailyDeal) bilan bir xil mantiq: muddati
      // (dealExpiresAt) o'tib ketgan aksiya raqamlari endi ko'rsatilmaydi.
      const now = Date.now();
      const activeDocs = snap.docs.filter(d => {
        const dd = d.data();
        return !dd.dealExpiresAt || dd.dealExpiresAt > now;
      });
      await showNumberList(chatId, session, activeDocs.map(docToItem).filter(item => !item.installment), "Hozircha bugungi aksiyadagi raqamlar yo'q.");
      return { statusCode: 200, body: 'ok' };
    }
    if(text === BTN.INSTALLMENT){
      // Bu bo'lim orqali ochilgan har bir raqamda naqt narx ko'rsatilmaydi —
      // shu sababdan "instOnlyMode" seansda saqlanadi (showNumberDetail
      // shundan foydalanadi).
      session.instOnlyMode = true;
      const snap = await withRetry(() => db.collection('numbers').where('installment', '==', true).limit(200).get());
      await showNumberList(chatId, session, snap.docs.map(docToItem), "Hozircha bo'lib to'lashga raqamlar yo'q.");
      return { statusCode: 200, body: 'ok' };
    }
    if(text === BTN.CONTACT){
      const contactText =
`📞 <b>Biz bilan bog'laning</b>

☎️ Call Markaz: <b>87 888 01 01</b> | <b>88 862 01 01</b>
👨‍💻 Operator: @Vip_raqamlar_admin
🆔 Telegram kanal: @Vip_raqamlar_uz
📸 Instagram: @${INSTAGRAM_NIK}

🚚 O'zbekistonning istalgan hududiga yetkazib berish mavjud.`;
      await tg('sendChatAction', { chat_id: chatId, action: 'typing' });
      await tg('sendMessage', {
        chat_id: chatId,
        text: contactText,
        parse_mode: 'HTML',
        reply_markup: inlineKb([
          [{ text: "📋 VIP RAQAMLAR RO'YXATI", url: 'https://t.me/vip_raqamlar_uz' }],
          [{ text: '📸 Instagram sahifamiz', url: INSTAGRAM_URL }]
        ])
      });
      return { statusCode: 200, body: 'ok' };
    }
    if(text === BTN.MYORDERS){
      const snap = await withRetry(() => db.collection('orders').where('customerChatId', '==', String(chatId)).limit(20).get());
      const orders = snap.docs.map(d => d.data());
      if(orders.length === 0){
        await sendHtml(chatId, "Sizda hali buyurtmalar yo'q. 🔢 <b>Raqam tanlash</b> bo'limidan boshlang!", mainMenuKeyboard());
      }else{
        const ORDER_STATUS_ICON = {
          'Yangi': '🆕', "Bog'lanildi": '📞', 'Yakunlandi': '✅', 'Bekor qilindi': '❌'
        };
        const list = orders
          .sort((a,b)=> (b.createdAtSort||0) - (a.createdAtSort||0))
          .map(o => {
            const icon = ORDER_STATUS_ICON[o.status] || '📌';
            return `📱 <b>${escapeHtml(premiumNumber(o.number))}</b>\n💰 ${formatPrice(o.price)}\n${icon} Holati: <b>${escapeHtml(o.status)}</b>`;
          })
          .join('\n\n▪️▪️▪️\n\n');
        await sendHtml(chatId, `📋 <b>Sizning buyurtmalaringiz</b>\n\n${list}`, mainMenuKeyboard());
      }
      return { statusCode: 200, body: 'ok' };
    }
    if(text === BTN.CONTRACTS){
      /* V215: ulangan bo'lsa — shartnomalar darhol; aks holda bir martalik ulanish */
      if(await KB.blokmi(chatId, session)) return { statusCode: 200, body: 'ok' };
      await KB.menyu(chatId, session);
      return { statusCode: 200, body: 'ok' };
    }
    if(text === BTN.ZAKAZ){
      session = { step: 'zakaz_awaiting_operator' };
      await saveSession(chatId, session);
      await sendHtml(chatId,
        "🛒 <b>Zakaz qilish</b>\n\nBizda hozircha mavjud bo'lmagan, lekin sizga yoqqan raqam naqshini buyurtma qilishingiz mumkin.\n\nAvval kompaniyani tanlang 👇",
        zakazOperatorKeyboard());
      return { statusCode: 200, body: 'ok' };
    }

    /* MIJOZ TUGMA BOSMASDAN RAQAM YOZSA — darhol qidiramiz.
       Ilgari bunday xabarga "menyudagi tugmalardan foydalaning" degan
       javob kelardi va mijoz buni "bot ishlamayapti" deb tushunardi. */
    if(faqatRaqammi(text)){
      session = { step: 'awaiting_digits', raqamOperator: null };
      await saveSession(chatId, session);
      return await exports.handler(event);
    }

    await handleFreeTextReply(chatId, text, message.from || {}, control);
    return { statusCode: 200, body: 'ok' };
  }

  /* ---- "Raqam tanlash": 1-qadam — kompaniya (yoki "Barchasi") tanlandi ---- */
  if(session.step === 'raqam_awaiting_operator'){
    if(text !== RAQAM_BARCHASI && !RAQAM_OP_BY_LABEL[text]){
      await send(chatId, "Iltimos, ro'yxatdan tanlang.", raqamOperatorKeyboard());
      return { statusCode: 200, body: 'ok' };
    }
    const chosenOperator = text === RAQAM_BARCHASI ? null : RAQAM_OP_BY_LABEL[text];
    session = { step: 'awaiting_digits', raqamOperator: chosenOperator };
    await saveSession(chatId, session);
    const prompt = chosenOperator
      ? `${OPERATOR_EMOJI[chosenOperator] || '📶'} <b>${escapeHtml(chosenOperator)}</b> tanlandi.\n\nXohlagan raqamingizning oxirgi 4 ta raqamini kiriting.\nMisol: 0707`
      : "Xohlagan raqamingizning oxirgi 4 ta raqamini kiriting.\nMisol: 0707";
    await sendHtml(chatId, prompt, replyKb([[BTN.STEP_BACK]]));
    return { statusCode: 200, body: 'ok' };
  }

  /* ---- Raqam qidirish: kompaniya tanlangandan keyin raqam kutilmoqda ---- */
  if(session.step === 'awaiting_digits'){
    let digits = text.replace(/\D/g, '');
    /* Mijoz butun raqamni yozishi ham mumkin ("901234567",
       "+998 90 123 45 67") — bunda oxirgi 4 tasi bo'yicha qidiramiz,
       "noto'g'ri kiritdingiz" deb qaytarmaymiz. */
    if(digits.length > 4) digits = digits.slice(-4);
    if(!digits || digits.length !== 4){
      await send(chatId, "Iltimos, oxirgi 4 ta raqamni kiriting. Misol: 0707", replyKb([[BTN.STEP_BACK]]));
      return { statusCode: 200, body: 'ok' };
    }

    const wantOp = session.raqamOperator || null;
    const dedup = (a, b) => {
      const seen = new Set();
      const out = [];
      [...a, ...b].forEach(item => { if(!seen.has(item.number)){ seen.add(item.number); out.push(item); } });
      return out;
    };

    // Qidiruv davomida alohida xabar yubormasdan, tepada Telegram'ning
    // o'zining "yozmoqda..." ko'rsatkichini tirik saqlaymiz.
    let dbMatchesAll = [];
    let liveItems = [];
    let usedFallback = false;
    await withTyping(chatId, async () => {
      // Avval tezkor (indekslangan) qidiruv — barcha operatorlar orasidan,
      // yangi qo'shilgan raqamlar uchun
      try{
        const snap = await withRetry(() => db.collection('numbers')
          .where('last4', '==', digits)
          .limit(50).get());
        dbMatchesAll = snap.docs.map(docToItem).filter(item => !item.reserved && !item.installment);
      }catch(e){ /* indeks hali tayyor bo'lmasa, pastdagi zaxira qidiruv ishlaydi */ }

      // Agar topilmasa (yoki indeks yo'q bo'lsa) — bazadagi BARCHA raqamlarni
      // (sahifalab, cheklovsiz, operatordan qat'iy nazar) tekshirib chiqamiz —
      // bu eski raqamlarni ham, bazada qancha bo'lsa ham, albatta topadi.
      if(dbMatchesAll.length === 0){
        const allDocs = [];
        let lastDoc = null;
        while(true){
          let q = db.collection('numbers')
            .orderBy(admin.firestore.FieldPath.documentId())
            .limit(300);
          if(lastDoc) q = q.startAfter(lastDoc);
          const pageSnap = await withRetry(() => q.get());
          if(pageSnap.empty) break;
          allDocs.push(...pageSnap.docs);
          lastDoc = pageSnap.docs[pageSnap.docs.length - 1];
          if(pageSnap.docs.length < 300) break;
        }
        dbMatchesAll = allDocs.map(docToItem)
          .filter(item => !item.reserved && !item.installment && localDigits(item.number).endsWith(digits));
      }

      // Saytdagi kabi: "Raqam tanlash" endi VIP bazamiz bilan operatorlardan
      // JONLI (Standart) qidiruvni BITTA umumiy ro'yxatga birlashtirib
      // ko'rsatadi. Agar mijoz ANIQ bitta kompaniyani tanlagan bo'lsa,
      // AVVAL faqat o'shandan qidiriladi (searchAll'ga operator filtri
      // beriladi — tezroq ham). Faqat o'sha kompaniyada hech narsa
      // topilmasa, boshqa kompaniyalardan ham ko'rsatiladi (pastda).
      try{
        const boxes = parseStandardMask(digits);
        const config = await loadOperatorConfig();
        const result = await searchAll(boxes, config, { limit: 40, operator: wantOp || undefined });
        liveItems = (result.items || []).map(liveToItem);
      }catch(e){ console.error('Jonli qidiruv xatosi (Raqam tanlash):', e); }
    });

    let dbMatches = wantOp ? dbMatchesAll.filter(item => item.operator === wantOp) : dbMatchesAll;
    let combined = dedup(liveItems, dbMatches);

    // Tanlangan kompaniyada hech narsa topilmadi — boshqa kompaniyalardan
    // variantlar ko'rsatamiz (mijoz butunlay bo'sh natija bilan qolmasin).
    if(wantOp && combined.length === 0){
      usedFallback = true;
      await withTyping(chatId, async () => {
        try{
          const boxes = parseStandardMask(digits);
          const config = await loadOperatorConfig();
          const result = await searchAll(boxes, config, { limit: 40 });
          liveItems = (result.items || []).map(liveToItem);
        }catch(e){ console.error('Jonli qidiruv xatosi (zaxira):', e); }
      });
      dbMatches = dbMatchesAll;
      combined = dedup(liveItems, dbMatches);
    }

    // Jonli raqamlarning Firestore'da hujjati yo'q — narx/operatorni
    // seansda saqlaymiz (Standart qidiruvdagi kabi), keyin buyurtma
    // shundan yoziladi.
    session.liveItems = {};
    liveItems.forEach(it => { session.liveItems[it.id] = { number: it.number, price: it.price, operator: it.operator }; });

    const emptyText = wantOp
      ? `${wantOp} kompaniyasida ${digits} raqami topilmadi, boshqa kompaniyalarda ham yo'q`
      : `${digits} raqami sotuvda mavjud emas`;
    // Raqam topilmasa (yoki tanlangan kompaniyada topilmay, boshqasidan
    // ko'rsatilsa ham) — mijoz shu aniq raqamni "Zakaz qilish" orqali
    // buyurtma qilib qo'yishi uchun tugma har doim birga boradi.
    const zakazBtn = { text: `🛒 ${digits.slice(0,2)}-${digits.slice(2)} zakaz berish`, callback_data: `zakazfrom|${wantOp || ''}|${digits}` };
    if(usedFallback && combined.length > 0){
      await tg('sendMessage', {
        chat_id: chatId, text: `ℹ️ ${wantOp}da topilmadi, boshqa kompaniyalardagi variantlar:`,
        reply_markup: inlineKb([[zakazBtn]])
      });
    }
    await showNumberList(chatId, session, combined, emptyText, inlineKb([[zakazBtn]]));
    return { statusCode: 200, body: 'ok' };
  }

  /* ---- STANDART TOIFA: operatorlardan jonli qidiruv ---- */
  if(session.step === 'awaiting_standard_digits'){
    const boxes = parseStandardMask(text);
    if(!boxes){
      await send(chatId, "Iltimos, 3–7 ta raqam kiriting (misol: 0707) yoki 7 belgili shablon yozing (misol: __7_777).", backKeyboard());
      return { statusCode: 200, body: 'ok' };
    }

    // Operatorlarga ~20 ta so'rov ketadi — bir necha soniya. Alohida xabar
    // yubormasdan, tepada "yozmoqda..." ko'rsatkichini tirik saqlaymiz.
    let items = [];
    let searchFailed = false;
    await withTyping(chatId, async () => {
      try{
        const config = await loadOperatorConfig();
        const result = await searchAll(boxes, config, { limit: 40 });
        items = (result.items || []).map(liveToItem);
      }catch(err){
        console.error('Standart qidiruv xatosi:', err);
        searchFailed = true;
      }
    });

    if(searchFailed){
      session = { step: 'menu' };
      await saveSession(chatId, session);
      await send(chatId, "Operatorlar hozir javob bermayapti. Birozdan keyin qayta urinib ko'ring.", mainMenuKeyboard());
      return { statusCode: 200, body: 'ok' };
    }

    // Jonli raqamlarning Firestore'da hujjati yo'q — narx/operatorni
    // seansda saqlaymiz, keyin buyurtma shundan yoziladi.
    session.liveItems = {};
    items.forEach(it => { session.liveItems[it.id] = { number: it.number, price: it.price, operator: it.operator }; });

    await showNumberList(chatId, session, items,
      "Bu shablon bo'yicha operatorlarda bo'sh raqam topilmadi. Boshqa raqamlarni sinab ko'ring.",
      inlineKb([[{ text: '📋 Raqam ro\'yxati', url: 'https://t.me/vip_raqamlar_uz' }]]));
    return { statusCode: 200, body: 'ok' };
  }

  /* ---- "Zakaz qilish": 1-qadam — kompaniya tanlandi ---- */
  if(session.step === 'zakaz_awaiting_operator'){
    if(!ZAKAZ_OPERATORS.includes(text)){
      await send(chatId, "Iltimos, ro'yxatdan kompaniyani tanlang.", zakazOperatorKeyboard());
      return { statusCode: 200, body: 'ok' };
    }
    // "Raqam tanlash"da topilmagan raqamdan "Zakaz berish" bosilgan bo'lsa,
    // pattern allaqachon ma'lum — endi faqat kompaniya kerak edi, digit
    // qayta so'ralmaydi.
    if(session.zakazPendingPattern){
      const pattern = session.zakazPendingPattern;
      session = { step: 'menu' };
      await zakazLookupAndShowPrice(chatId, session, text, pattern);
      return { statusCode: 200, body: 'ok' };
    }
    session = { step: 'zakaz_awaiting_digits', zakazOperator: text };
    await saveSession(chatId, session);
    await send(chatId, `${OPERATOR_EMOJI[text] || '📶'} ${text} tanlandi.\n\nXohlagan raqamingizning oxirgi 4 ta raqamini kiriting.\nMisol: 0707`, backKeyboard());
    return { statusCode: 200, body: 'ok' };
  }

  /* ---- "Zakaz qilish": 2-qadam — 4 raqam kiritildi, narx/shartlar ko'rsatiladi ---- */
  if(session.step === 'zakaz_awaiting_digits'){
    const digits = text.replace(/\D/g, '');
    if(digits.length !== 4){
      await send(chatId, "Iltimos, oxirgi 4 ta raqamni kiriting. Misol: 0707", backKeyboard());
      return { statusCode: 200, body: 'ok' };
    }
    await zakazLookupAndShowPrice(chatId, session, session.zakazOperator, digits);
    return { statusCode: 200, body: 'ok' };
  }

  /* ---- Ro'yxatdan bittasini tanlash (tugma matni = raqam) ---- */
  if(session.candidates && session.candidates[text]){
    const numberId = session.candidates[text];
    // "live:" — standart toifadagi raqam, Firestore'dan o'qiladigan hujjat yo'q
    if(numberId.startsWith('live:')){
      const live = (session.liveItems || {})[numberId];
      if(live){
        await showNumberDetail(chatId, liveToItem(live), session.instOnlyMode);
      }else{
        await send(chatId, "Ma'lumot eskirdi, iltimos qaytadan qidiring.", mainMenuKeyboard());
      }
      return { statusCode: 200, body: 'ok' };
    }
    const numberDoc = await withRetry(() => db.collection('numbers').doc(numberId).get());
    if(numberDoc.exists){
      await showNumberDetail(chatId, docToItem(numberDoc), session.instOnlyMode);
    }
    return { statusCode: 200, body: 'ok' };
  }

  /* ---- Shartnoma tekshirish: ID ---- */
  if(session.step === 'awaiting_contract_id'){
    session.contractIdDraft = text.trim().toUpperCase();
    session.step = 'awaiting_contract_phone';
    await saveSession(chatId, session);
    await send(chatId, 'Sotib olgan raqamingizni kiriting (shartnomadagi raqam):', cancelKeyboard());
    return { statusCode: 200, body: 'ok' };
  }

  /* ---- Shartnoma tekshirish: 2-omil (raqam) va to'liq ma'lumot ---- */
  if(session.step === 'awaiting_contract_phone'){
    const numVal = text.replace(/\D/g, '');
    const contractId = session.contractIdDraft;
    session = { step: 'menu' };
    await saveSession(chatId, session);

    const notFoundMsg = "Ma'lumot topilmadi. ID va raqamni tekshiring.";
    if(!contractId || !numVal || numVal.length < 9){
      await send(chatId, notFoundMsg, mainMenuKeyboard());
      return { statusCode: 200, body: 'ok' };
    }

    const doc = await withRetry(() => db.collection('credit_contracts').doc(contractId).get());
    if(!doc.exists){
      await send(chatId, notFoundMsg, mainMenuKeyboard());
      return { statusCode: 200, body: 'ok' };
    }
    const cdata = doc.data();
    const docNumDigits = (cdata.number || '').replace(/\D/g, '');
    if(!docNumDigits.endsWith(numVal.slice(-9))){
      await send(chatId, notFoundMsg, mainMenuKeyboard());
      return { statusCode: 200, body: 'ok' };
    }

    // Mijoz ID+raqam bilan shartnomani tasdiqladi — kelajakda kunlik to'lov
    // eslatmalari (2 kun oldin / kuni / kechiksa) shu chatga avtomatik
    // yuborilishi uchun chat ID'sini shartnomaga bog'lab qo'yamiz
    // (agar hali bog'lanmagan bo'lsa).
    /* V251: bir shartnoma bir nechta qurilmaga ulanadi (avvalgilari o'chmaydi).
       Admin uzib qo'ygan qurilma bo'lsa — qayta ulanmaydi, menejerga yo'naltiriladi. */
    const KX = require('./lib/kreditXabar');
    const ql = KX.qurilmalar(cdata).find(x => x.chatId === String(chatId));
    if(ql && ql.faol === false){
      await sendHtml(chatId, '⚠️ Bu Telegram hisobi shartnomadan admin tomonidan uzilgan. Qayta ulash uchun menejerga murojaat qiling: +998878880101');
    }else if(!ql){
      await KB.bogla([{ ref: doc.ref, id: doc.id, data: cdata }], chatId, message.from || {}, 'shartnoma+raqam');
      await sendHtml(chatId, '✅ Shartnoma shu Telegram\u2018ga ulandi — endi to\u2018lov eslatmalari va tasdiqlar avtomatik keladi.');
    }

    const now = Date.now();
    const paidCount = (cdata.payments || []).filter(p => p.status === 'paid').length;
    const totalMonths = cdata.totalMonths || 0;
    const CONTRACT_STATUS_LABELS = {
      active: "To'lov muvaffaqiyatli bajarilmoqda",
      trouble: "To'lov uzilishlari ko'p",
      cancelling: "Shartnoma bekor qilish jarayonida",
      cancelled: "Shartnoma bekor bo'ldi",
      completed: "Shartnoma muvaffaqiyatli yakunlandi"
    };
    const stLabel = CONTRACT_STATUS_LABELS[cdata.contractStatus] || CONTRACT_STATUS_LABELS.active;

    const monthsLines = (cdata.payments || []).map(p=>{
      let label;
      if(p.status === 'paid') label = "✅ To'landi";
      else if(p.dueDate < now) label = '⚠️ Kechikmoqda';
      else label = 'Muddati kelmagan';
      const d = new Date(p.dueDate);
      const dateStr = `${String(d.getDate()).padStart(2,'0')}.${String(d.getMonth()+1).padStart(2,'0')}.${d.getFullYear()}`;
      return `${p.month}-oy (${dateStr}): ${label}`;
    }).join('\n');

    const summary =
`📄 <b>Shartnoma: ${escapeHtml(contractId)}</b>

👤 Mijoz: <b>${escapeHtml(cdata.customerName)}</b>
📱 Raqam: <b>${escapeHtml(premiumNumber(cdata.number))}</b>
🗓 Muddat: ${totalMonths} oy
💰 Oylik to'lov: <b>${formatPrice(cdata.monthlyPayment)}</b>
✅ To'landi: <b>${paidCount} / ${totalMonths}</b> oy

${monthsLines}

● <b>${stLabel}</b>`;

    await tg('sendChatAction', { chat_id: chatId, action: 'typing' });
    await tg('sendMessage', {
      chat_id: chatId, text: summary, parse_mode: 'HTML',
      reply_markup: inlineKb([[{ text: '📄 Shartnomani yuklab olish', callback_data: `download_contract|${contractId}` }]])
    });
    await send(chatId, 'Asosiy menyu:', mainMenuKeyboard());
    return { statusCode: 200, body: 'ok' };
  }

  /* ---- Buyurtma: ism ----
     MUHIM: bu yerga mijoz ba'zan RAQAM yozadi (o'zini hali qidiruvda
     deb o'ylab). Ilgari u raqam "ism" bo'lib yozilardi va natijada
     admin panelda ism o'rnida "331010111" turgan, raqami esa
     "+998 00-000-00-00" bo'lgan bo'sh buyurtma paydo bo'lardi.
     Endi faqat ISMga o'xshash matn qabul qilinadi. */
  if(session.step === 'awaiting_name'){
    const sonlar = (text || '').replace(/\D/g, '');
    const harflar = (text || '').replace(/[^A-Za-z\u0400-\u04FF\u02BB\u2018\u2019']/g, '');
    if(sonlar.length >= 4 && harflar.length < 3){
      await send(chatId,
        "Bu raqamga o'xshayapti \uD83D\uDE42\n\n" +
        "Hozir <b>ISMINGIZ</b> kerak (masalan: Akmal Rustamov). " +
        "Telefon raqamingizni keyingi qadamda so'raymiz.\n\n" +
        "Agar raqam qidirmoqchi bo'lsangiz \u2014 pastdagi \"" + BTN.CANCEL + "\" tugmasini bosing.",
        cancelKeyboard(), { html: true });
      return { statusCode: 200, body: 'ok' };
    }
    if(harflar.length < 2){
      await send(chatId, "Ismingizni to'liqroq yozing (masalan: Akmal Rustamov).", cancelKeyboard());
      return { statusCode: 200, body: 'ok' };
    }
    session.draftName = String(text).slice(0, 80);
    session.step = 'awaiting_phone';
    await saveSession(chatId, session);
    await send(chatId, "Hozir ishlatib turgan raqamingizni kiriting (masalan: 90 123 45 67):", contactKeyboard());
    return { statusCode: 200, body: 'ok' };
  }

  /* ---- Buyurtma: telefon (matn yoki kontakt) ---- */
  if(session.step === 'awaiting_phone'){
    const phone = message.contact ? message.contact.phone_number : text;
    if(!phone){
      await send(chatId, "Iltimos, raqamingizni kiriting.", contactKeyboard());
      return { statusCode: 200, body: 'ok' };
    }
    const VALID_UZ_CODES = ['20','33','50','55','70','77','78','80','87','88','90','91','92','93','94','95','97','98','99'];
    let rawDigits = phone.replace(/\D/g, '');
    if(rawDigits.startsWith('998')) rawDigits = rawDigits.slice(3);
    rawDigits = rawDigits.slice(0, 9);
    if(rawDigits.length < 9 || !VALID_UZ_CODES.includes(rawDigits.slice(0, 2))){
      await send(chatId, "Bunday raqam mavjud emas. Iltimos, to'g'ri O'zbekiston raqamini kiriting (masalan: 90 123 45 67).", contactKeyboard());
      return { statusCode: 200, body: 'ok' };
    }
    /* V130: mijoz Telegram tugmasi bilan O'Z kontaktini yuborgan
       bo'lsa — kabinet uchun ham bog'lab qo'yamiz. Bu "bepul" imkon:
       keyin saytda kod so'rasa, darhol ishlaydi. */
    if(message.contact && String(message.contact.user_id || '') === String((message.from || {}).id || '')){
      try{
        await withRetry(() => db.collection('kabinet_chatids').doc(rawDigits).set({
          chatId: String(chatId), at: Date.now(), source: 'order'
        }, { merge: true }));
      }catch(e){ /* muhim emas — buyurtma to'xtab qolmasin */ }
    }
    session.draftPhone = phone;
    session.step = 'awaiting_region';
    await saveSession(chatId, session);
    await send(chatId, "Viloyatingizni tanlang:", regionKeyboard());
    return { statusCode: 200, body: 'ok' };
  }

  /* ---- Buyurtma: viloyat ---- */
  if(session.step === 'awaiting_region'){
    const validRegion = REGIONS.some(row => row.includes(text));
    if(!validRegion){
      await send(chatId, "Iltimos, ro'yxatdan viloyatni tanlang.", regionKeyboard());
      return { statusCode: 200, body: 'ok' };
    }
    session.draftRegion = text;
    session.step = 'awaiting_district';
    await saveSession(chatId, session);
    await send(chatId, 'Tumanni tanlang:', districtKeyboard(text));
    return { statusCode: 200, body: 'ok' };
  }

  /* ---- Buyurtma: tuman ---- */
  if(session.step === 'awaiting_district'){
    const districts = DISTRICTS_BY_REGION[session.draftRegion] || [];
    if(!districts.includes(text)){
      await send(chatId, "Iltimos, ro'yxatdan tumanni tanlang.", districtKeyboard(session.draftRegion));
      return { statusCode: 200, body: 'ok' };
    }
    session.draftDistrict = text;
    session.step = 'confirm';
    await saveSession(chatId, session);

    // Jonli (standart) raqamda o'qiydigan hujjat yo'q — seansdagi ma'lumot.
    // "Zakaz" buyurtmasida ham 'numbers' hujjati yo'q — narx seansdagi
    // number_price_categories natijasidan olinadi (topilmagan bo'lishi ham mumkin).
    let numberStr, priceStr;
    if(session.isZakazOrder){
      const d = session.zakazPriceData;
      numberStr = `${OPERATOR_EMOJI[session.zakazOperator] || '📶'} ${zakazMaskedNumber(session.zakazPattern)}`;
      priceStr = d ? formatPrice(zakazEffectivePrice(d) + zakazEffectiveTariff(d)) : "Kelishiladi";
    }else if(session.isLiveOrder && session.liveNumber){
      numberStr = premiumNumber(displayNumber(session.liveNumber.number || ''));
      priceStr = formatPrice(session.liveNumber.price || 0);
    }else{
      const numberDoc = await withRetry(() => db.collection('numbers').doc(session.numberId).get());
      const nd = numberDoc.exists ? numberDoc.data() : {};
      /* Hujjat topilmasa (raqam sotilgan/o'chirilgan yoki seans eskirgan) —
         "bo'sh" buyurtma yasamaymiz, mijozni menyuga qaytaramiz. */
      if(!raqamHaqiqiymi(nd.number)){
        session = { step: 'menu' };
        await saveSession(chatId, session);
        await send(chatId,
          "Afsus, bu raqam endi mavjud emas (sotilgan yoki olib qo'yilgan).\n" +
          "Iltimos, menyudan yangi raqam tanlang.", mainMenuKeyboard());
        return { statusCode: 200, body: 'ok' };
      }
      numberStr = premiumNumber(displayNumber(nd.number || ''));
      priceStr = formatPrice(nd.price || 0, nd);
    }
    const manzil = `${session.draftDistrict}, ${regionDisplayName(session.draftRegion)}`;

    // Mijoz iltimosiga ko'ra — qisqa, aniq, kam so'zli (uzun matn qator
    // pastga tushib ketishiga sabab bo'lardi).
    let summary =
`✅ <b>Ma'lumotlaringizni tasdiqlang</b>

👤 FIO: <b>${escapeHtml(session.draftName)}</b>
📱 Raqam: <b>${numberStr}</b>
💰 Narxi: <b>${priceStr}</b>
☎️ Tel: <b>${escapeHtml(session.draftPhone)}</b>
📍 <b>${escapeHtml(manzil)}</b>`;
    if(session.installmentMonths){
      summary += `\n💳 To'lov turi: <b>${session.installmentMonths} oyga bo'lib to'lash</b> (oyiga ${formatPrice(session.installmentMonthly)})`;
    }
    if(session.isZakazOrder && session.zakazPriceData && session.zakazPriceData.installmentAvailable){
      summary += `\n💳 Bo'lib to'lash: <b>${session.zakazPriceData.installmentMonths} oyga, oyiga ${formatPrice(session.zakazPriceData.installmentMonthly)}</b>`;
    }

    await tg('sendChatAction', { chat_id: chatId, action: 'typing' });
    await tg('sendMessage', {
      chat_id: chatId, text: summary, parse_mode: 'HTML',
      reply_markup: inlineKb([
        [{ text: '✅ Ha', callback_data: 'confirmorder' }, { text: "❌ Yo'q", callback_data: 'cancelorder' }]
      ])
    });
    return { statusCode: 200, body: 'ok' };
  }

  if(faqatRaqammi(text)){
    session = { step: 'awaiting_digits', raqamOperator: null };
    await saveSession(chatId, session);
    return await exports.handler(event);
  }

  await handleFreeTextReply(chatId, text, message.from || {}, control);
  return { statusCode: 200, body: 'ok' };

  }catch(err){
    console.error('BOT XATOSI:', err);
    return { statusCode: 200, body: 'ok' };
  }
};
