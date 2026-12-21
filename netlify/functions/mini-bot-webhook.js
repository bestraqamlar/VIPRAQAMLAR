/* ==================================================================
   V326 — YANGI TELEGRAM BOT: «faqat ilova»
   ------------------------------------------------------------------
   Bu bot savol-javob qilmaydi — mijozga bitta narsani beradi:
   zamonaviy ilova (/mini). Har qanday xabarga ilovani ochish tugmasi
   bilan javob qaytaradi; raqam yozsa — shu raqam bo'yicha qidiruv
   bilan ochadi.

   Netlify → Environment variables:
     MINI_BOT_TOKEN   — BotFather bergan token (MAXFIY, chatga yozilmaydi)
     MINI_BOT_SECRET  — o'zingiz o'ylab topgan uzun maxfiy so'z
                        (Telegram har so'rovda shuni yuboradi; begona
                        odam bot nomidan so'rov yubora olmaydi)

   Bir martalik sozlash (deploydan keyin brauzerda oching):
     https://SAYT/.netlify/functions/mini-bot-webhook?setup=MINI_BOT_SECRET
   Bu webhook, menyu tugmasi, buyruqlar va bot tavsifini o'rnatadi.

   V343 — RO'YXATDAN O'TISH: /start → telefon raqami (tugma yoki qo'lda) →
   viloyat (tugmalar) → «Ilovani ochish». Ma'lumot mini_mijoz/{tgId} da
   saqlanadi; ilovada buyurtma oynasi shu ma'lumot bilan to'lib ochiladi.
   Hammasi oddiy xabar orqali ishlaydi — webhookni qayta sozlash shart emas.
   ================================================================== */
const admin = require('firebase-admin');
const MB = require('./lib/miniBaza');
if (!admin.apps.length) {
  try {
    admin.initializeApp({ credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID, clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n') }) });
  } catch (e) {}
}
const db = admin.apps.length ? admin.firestore() : null;
let MENYU_OK = false, WH_OK = false;
try { if (db) db.settings({ preferRest: true }); } catch (e) {}
const TG = 'https://api.telegram.org/bot';
const sayt = () => (process.env.URL || process.env.SITE_URL || 'https://vipraqamlar.uz').replace(/\/+$/, '');
const esc = (s) => String(s == null ? '' : s).replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));
const javob = (k, o) => ({ statusCode: k, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, body: JSON.stringify(o) });

async function tg(metod, body) {
  const token = process.env.MINI_BOT_TOKEN;
  if (!token) return { ok: false, description: 'MINI_BOT_TOKEN yo‘q' };
  try {
    const r = await Promise.race([
      fetch(TG + token + '/' + metod, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }),
      new Promise((_, x) => setTimeout(() => x(new Error('vaqt')), 8000))
    ]);
    return await r.json().catch(() => ({ ok: false }));
  } catch (e) { return { ok: false, description: e.message }; }
}

/* kir: 'q7777' (qidiruv) yoki 'n901234567' (kanal postidagi raqam); eski chaqiriqlarda faqat raqamlar */
const ilova = (q) => { q = String(q || ''); if (/^n\d{9}$/.test(q)) return sayt() + '/mini?n=' + q.slice(1); q = q.replace(/^q/, ''); return sayt() + '/mini' + (q ? '?q=' + q : ''); };
const yorliq = (q) => /^n\d{9}$/.test(String(q || '')) ? '📱 +998 ' + MB.fmt(q.slice(1)) : (q ? '🔎 «' + String(q).replace(/^q/, '') + '» — ko‘rish' : '📱 Raqam tanlash');
const tugma = (matn, q) => ({ inline_keyboard: [[{ text: matn, web_app: { url: ilova(q) } }]] });

function salom(ism) {
  return '👋 Assalomu alaykum' + (ism ? ', <b>' + esc(ism) + '</b>' : '') + '!\n\n' +
    'Chiroyli raqamni tanlang va bir zumda buyurtma bering — menejer o‘zi qo‘ng‘iroq qiladi.';
}

/* V358: majburiy obuna — kanal (bot kanalda admin bo'lishi kerak) */
const OBUNA = () => String(process.env.MINI_OBUNA_KANAL || '@vip_raqamlar_uz').trim();
const obunaHavola = () => 'https://t.me/' + OBUNA().replace(/^@/, '');
/* V393: true / false / null (null — tekshirib bo'lmadi). Ilova faqat true bo'lsa beriladi. */
async function obunami(userId) { return MB.obunaTek(userId, process.env.MINI_BOT_TOKEN, true); /* bot har safar yangidan tekshiradi */ }
const obunaTugma = () => ({ inline_keyboard: [[{ text: '📢 Kanalga obuna bo‘lish', url: obunaHavola() }], [{ text: '✅ Obuna bo‘ldim', callback_data: 'obuna' }]] });

async function sozlash() {
  const url = sayt() + '/.netlify/functions/mini-bot-webhook';
  const r = {};
  r.webhook = await tg('setWebhook', { url, secret_token: process.env.MINI_BOT_SECRET, allowed_updates: ['message', 'callback_query'], drop_pending_updates: true });
  /* V354: doimiy «Raqamlar» menyu tugmasi kerak emas — ilova ro'yxatdan o'tgach xabar tugmasi bilan beriladi */
  r.menyu = await tg('setChatMenuButton', { menu_button: { type: 'default' } });
  r.buyruqlar = await tg('setMyCommands', { commands: [{ command: 'start', description: 'Raqam tanlash' }] });
  r.qisqa = await tg('setMyShortDescription', { short_description: 'Chiroyli raqamlar — tanlang va bir zumda buyurtma bering.' });
  r.tavsif = await tg('setMyDescription', { description: 'VIP RAQAMLAR — chiroyli telefon raqamlari.\n\nRaqam tanlang, buyurtma bering — menejer o‘zi qo‘ng‘iroq qiladi.\n\n«Start» ni bosing.' });
  return r;
}

exports.handler = async function (event) {
  /* V401: kutilmagan xato bo'lsa ham Telegram'ga 200 — aks holda u xabarni qayta-qayta yuborib, mijozga takror javoblar ketadi */
  try { return await asosiy(event); } catch (e) { console.error('MINI-BOT xato:', e && e.message); return javob(200, { ok: true }); }
};
async function asosiy(event) {
  const SECRET = process.env.MINI_BOT_SECRET || '';
  /* bir martalik sozlash */
  if (event.httpMethod === 'GET') {
    const qs = event.queryStringParameters || {};
    if (!qs.setup) return javob(200, { ok: true, bot: 'mini', izoh: 'Sozlash uchun ?setup=MINI_BOT_SECRET' });
    if (!SECRET || SECRET.length < 12 || qs.setup !== SECRET) return javob(403, { ok: false, error: 'Maxfiy so‘z noto‘g‘ri (MINI_BOT_SECRET kamida 12 belgi bo‘lsin)' });
    if (!process.env.MINI_BOT_TOKEN) return javob(503, { ok: false, error: 'MINI_BOT_TOKEN sozlanmagan' });
    return javob(200, { ok: true, natija: await sozlash() });
  }
  if (event.httpMethod !== 'POST') return javob(405, { ok: false });
  /* faqat Telegram (maxfiy sarlavha bilan) */
  const h = event.headers || {};
  const kelgan = h['x-telegram-bot-api-secret-token'] || h['X-Telegram-Bot-Api-Secret-Token'] || '';
  if (!SECRET || kelgan !== SECRET) return javob(200, { ok: true });

  let u = {}; try { u = JSON.parse(event.body || '{}'); } catch (e) {}
  /* V358: eski webhook faqat 'message' olardi — «Obuna bo'ldim» tugmasi uchun callback_query ham kerak (bir marta o'zi tuzatiladi) */
  if (!WH_OK) {
    WH_OK = true;
    try { const w = await tg('getWebhookInfo', {}); const au = (w && w.ok && w.result.allowed_updates) || [];
      if (w && w.ok && w.result.url && au.indexOf('callback_query') < 0) await tg('setWebhook', { url: w.result.url, secret_token: SECRET, allowed_updates: ['message', 'callback_query'] }); } catch (e) {}
  }
  if (u.callback_query) return javob(200, await tugmaBosildi(u.callback_query));
  const m = u.message;
  if (!m || !m.chat || m.chat.type !== 'private') return javob(200, { ok: true });
  const chat = m.chat.id, ism = (m.from && m.from.first_name) || '', matn = String(m.text || '').trim();

  const uid = String((m.from && m.from.id) || chat);
  const ref = db ? db.collection(MB.MIJOZ).doc(uid) : null;
  let mj = {};
  let yangiMj = false;
  if (ref) { try { const sn = await ref.get(); mj = sn.exists ? sn.data() : {}; yangiMj = !sn.exists; } catch (e) {} }
  const saqla = async (o) => { Object.assign(mj, o); if (ref) { try { await ref.set(Object.assign({ yangilandi: Date.now() }, o), { merge: true }); } catch (e) {} } };
  /* V380: admin statistikasi — Telegram username/ism o'zgarsa yoki 1 soatdan beri yozilmagan bo'lsa avtomatik yangilanadi */
  if (ref && m.from) {
    const un = String(m.from.username || ''), ti = [m.from.first_name, m.from.last_name].filter(Boolean).join(' ').slice(0, 80);
    if (yangiMj || mj.username !== un || mj.tgIsm !== ti || !(Date.now() - (+mj.oxirgi || 0) < 3600000)) {
      const o = { username: un, tgIsm: ti, oxirgi: Date.now(), til: String(m.from.language_code || '').slice(0, 8) };
      if (yangiMj) Object.assign(o, { yaratildi: Date.now(), manba: 'bot' });
      if (m.from.is_premium) o.premium = true;
      await saqla(o);
    }
  }
  const telSora = (izoh) => tg('sendMessage', { chat_id: chat, parse_mode: 'HTML',
    text: (izoh ? izoh + '\n\n' : '') + '📱 <b>Telefon raqamingizni yuboring</b>\nTugmani bosing yoki yozing: 90 123 45 67',
    reply_markup: { keyboard: [[{ text: '📱 Telefon raqamni yuborish', request_contact: true }]], resize_keyboard: true, one_time_keyboard: true, input_field_placeholder: '90 123 45 67' } });
  const vilSora = () => {
    const kb = []; for (let i = 0; i < MB.VIL.length; i += 2) kb.push(MB.VIL.slice(i, i + 2).map((t) => ({ text: t })));
    return tg('sendMessage', { chat_id: chat, parse_mode: 'HTML', text: '📍 <b>Viloyatingizni tanlang</b>', reply_markup: { keyboard: kb, resize_keyboard: true, one_time_keyboard: true } });
  };
  /* ilova tugmasini berishdan oldin — kanalga obunani tekshiramiz */
  const ber = async (q) => {
    /* V400: false — aniq obuna emas: ilova berilmaydi. null — Telegram tekshirtirmadi (bot kanalda admin emas): mijozni yo'qotmaymiz, adminga ogohlantirish ketadi */
    if ((await obunami(uid)) === false) {
      await saqla({ q: q || null });
      return tg('sendMessage', { chat_id: chat, parse_mode: 'HTML', text: '📢 <b>Kanalimizga obuna bo‘ling</b>\nYangi raqamlar va aksiyalar shu yerda. Obuna bo‘lgach «✅ Obuna bo‘ldim» ni bosing.', reply_markup: obunaTugma() });
    }
    if (mj.q) await saqla({ q: null });
    return tg('sendMessage', { chat_id: chat, text: salom(mj.ism || ism), parse_mode: 'HTML', reply_markup: tugma(yorliq(q), q) });
  };
  const tayyor = async (q) => {
    await tg('sendMessage', { chat_id: chat, parse_mode: 'HTML', text: '✅ Ro‘yxatdan o‘tdingiz', reply_markup: { remove_keyboard: true } });
    return ber(q);
  };
  const toliq = () => !!(mj.tel && mj.vil);

  /* V354: eski doimiy «Raqamlar» menyu tugmasini (bir marta) olib tashlaymiz — webhookni qayta sozlash shart emas */
  if (!MENYU_OK) { MENYU_OK = true; await tg('setChatMenuButton', { menu_button: { type: 'default' } }); }

  /* 1) /start */
  if (/^\/start/.test(matn)) {
    const p = matn.split(/\s+/)[1] || '';
    const q = /^q\d{1,9}$/.test(p) || /^n\d{9}$/.test(p) ? p : '';
    if (!ref || toliq()) { await ber(q); return javob(200, { ok: true }); }
    await saqla({ ism: mj.ism || [m.from && m.from.first_name, m.from && m.from.last_name].filter(Boolean).join(' ').slice(0, 80), username: (m.from && m.from.username) || '', q: q || null });
    if (!mj.tel) await telSora('👋 Assalomu alaykum' + (ism ? ', <b>' + esc(ism) + '</b>' : '') + '!');
    else await vilSora();
    return javob(200, { ok: true });
  }
  /* 2) kontakt (tugma orqali) */
  if (m.contact) {
    if (m.contact.user_id && String(m.contact.user_id) !== uid) { await telSora('⚠️ Iltimos, o‘zingizning raqamingizni yuboring.'); return javob(200, { ok: true }); }
    const t = MB.d9Ol(m.contact.phone_number);
    if (!t) { await telSora('⚠️ Bu raqam O‘zbekiston raqamiga o‘xshamadi.'); return javob(200, { ok: true }); }
    await saqla({ tel: t, telTasdiq: true });
    if (!mj.vil) await vilSora(); else await tayyor(mj.q);
    return javob(200, { ok: true });
  }
  /* 3) viloyat tanlandi */
  if (ref && MB.VIL.indexOf(matn) > -1 && mj.tel) {
    await saqla({ vil: matn });
    await tayyor(mj.q);
    return javob(200, { ok: true });
  }
  /* 4) telefon hali yo'q — yozilgan raqamni telefon sifatida qabul qilamiz */
  if (ref && !mj.tel) {
    const t = MB.d9Ol(matn);
    if (t) { await saqla({ tel: t, telTasdiq: false }); await vilSora(); }
    else await telSora('⚠️ 9 ta raqam yozing.');
    return javob(200, { ok: true });
  }
  if (ref && !mj.vil) { await vilSora(); return javob(200, { ok: true }); }

  const d = matn.replace(/\D/g, '');
  if (d.length >= 2 && d.length <= 12 && /^[\d\s+\-()]+$/.test(matn)) {
    const q = d.replace(/^998/, '').slice(-7);
    if ((await obunami(uid)) === false) { await ber('q' + q); return javob(200, { ok: true }); }
    await tg('sendMessage', { chat_id: chat, text: '🔎 <b>' + esc(q) + '</b> bilan tugaydigan raqamlar:', parse_mode: 'HTML', reply_markup: tugma('🔎 «' + q + '» — ko‘rish', q) });
    return javob(200, { ok: true });
  }
  await ber('');
  return javob(200, { ok: true });
}
/* «✅ Obuna bo'ldim» */
async function tugmaBosildi(c) {
  if (c.data !== 'obuna' || !c.from) { await tg('answerCallbackQuery', { callback_query_id: c.id }); return { ok: true }; }
  const uid = String(c.from.id), chat = (c.message && c.message.chat && c.message.chat.id) || c.from.id;
  const ob = await obunami(uid);
  /* V400: obuna emasligi ANIQ bo'lsa — berilmaydi; tekshirib bo'lmasa (null) — mijoz to'xtatilmaydi, adminga ogohlantirish ketadi */
  if (ob === false) { await tg('answerCallbackQuery', { callback_query_id: c.id, text: 'Siz hali obuna bo‘lmagansiz. Avval kanalga obuna bo‘ling, keyin «✅ Obuna bo‘ldim» ni bosing.', show_alert: true }); return { ok: true }; }
  await tg('answerCallbackQuery', { callback_query_id: c.id, text: 'Rahmat! ✅' });
  let mj = {}; const ref = db ? db.collection(MB.MIJOZ).doc(uid) : null;
  if (ref) { try { const sn = await ref.get(); mj = sn.exists ? sn.data() : {}; } catch (e) {} }
  if (c.message) await tg('editMessageText', { chat_id: chat, message_id: c.message.message_id, text: '✅ Obuna tasdiqlandi' });
  const q = mj.q || '';
  await tg('sendMessage', { chat_id: chat, text: salom(mj.ism || c.from.first_name || ''), parse_mode: 'HTML', reply_markup: tugma(yorliq(q), q) });
  if (ref && q) { try { await ref.set({ q: null }, { merge: true }); } catch (e) {} }
  return { ok: true };
}
exports._ichki = { salom, ilova, sozlash };
