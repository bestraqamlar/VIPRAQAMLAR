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
const yorliq = (q) => /^n\d{9}$/.test(String(q || '')) ? '📱 +998 ' + MB.fmt(q.slice(1)) + ' — ko‘rish' : (q ? '🔎 «' + String(q).replace(/^q/, '') + '» raqamlarini ko‘rish' : '📱 Ilovani ochish');
const tugma = (matn, q) => ({ inline_keyboard: [[{ text: matn, web_app: { url: ilova(q) } }]] });

function salom(ism) {
  return '👋 Assalomu alaykum' + (ism ? ', <b>' + esc(ism) + '</b>' : '') + '!\n\n' +
    '<b>VIP RAQAMLAR</b> — chiroyli va oson eslab qolinadigan raqamlar.\n\n' +
    '🔎 Raqamni istalgan raqamlari bo‘yicha toping\n' +
    '✨ Chiroyli naqshlar: 7777, 4545, 1234…\n' +
    '💰 Narx va operator bo‘yicha tanlang\n' +
    '⚡ 1 daqiqada buyurtma bering — menejer o‘zi qo‘ng‘iroq qiladi\n\n' +
    'Pastdagi tugmani bosing 👇';
}

async function sozlash() {
  const url = sayt() + '/.netlify/functions/mini-bot-webhook';
  const r = {};
  r.webhook = await tg('setWebhook', { url, secret_token: process.env.MINI_BOT_SECRET, allowed_updates: ['message'], drop_pending_updates: true });
  r.menyu = await tg('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Raqamlar', web_app: { url: ilova() } } });
  r.buyruqlar = await tg('setMyCommands', { commands: [{ command: 'start', description: 'Raqamlarni ochish' }] });
  r.qisqa = await tg('setMyShortDescription', { short_description: 'Chiroyli raqamlar katalogi — qidiring, tanlang, 1 daqiqada buyurtma bering.' });
  r.tavsif = await tg('setMyDescription', { description: 'VIP RAQAMLAR — chiroyli va oson eslab qolinadigan telefon raqamlari.\n\n🔎 Istalgan raqamlari bo‘yicha qidiruv\n✨ Chiroyli naqshlar\n💰 Narx va operator bo‘yicha tanlash\n⚡ 1 daqiqada buyurtma\n\n«Start» ni bosing.' });
  return r;
}

exports.handler = async function (event) {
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
  const m = u.message;
  if (!m || !m.chat || m.chat.type !== 'private') return javob(200, { ok: true });
  const chat = m.chat.id, ism = (m.from && m.from.first_name) || '', matn = String(m.text || '').trim();

  const uid = String((m.from && m.from.id) || chat);
  const ref = db ? db.collection(MB.MIJOZ).doc(uid) : null;
  let mj = {};
  if (ref) { try { const sn = await ref.get(); mj = sn.exists ? sn.data() : {}; } catch (e) {} }
  const saqla = async (o) => { Object.assign(mj, o); if (ref) { try { await ref.set(Object.assign({ yangilandi: Date.now() }, o), { merge: true }); } catch (e) {} } };
  const telSora = (izoh) => tg('sendMessage', { chat_id: chat, parse_mode: 'HTML',
    text: (izoh ? izoh + '\n\n' : '') + '📱 <b>Telefon raqamingizni yuboring</b>\n\nPastdagi tugmani bosing yoki raqamni yozing (masalan: 90 123 45 67). Buyurtma berganingizda menejer shu raqamga qo‘ng‘iroq qiladi.',
    reply_markup: { keyboard: [[{ text: '📱 Telefon raqamni yuborish', request_contact: true }]], resize_keyboard: true, one_time_keyboard: true, input_field_placeholder: '90 123 45 67' } });
  const vilSora = () => {
    const kb = []; for (let i = 0; i < MB.VIL.length; i += 2) kb.push(MB.VIL.slice(i, i + 2).map((t) => ({ text: t })));
    return tg('sendMessage', { chat_id: chat, parse_mode: 'HTML', text: '📍 <b>Viloyatingizni tanlang</b>', reply_markup: { keyboard: kb, resize_keyboard: true, one_time_keyboard: true } });
  };
  const tayyor = async (q) => {
    await tg('sendMessage', { chat_id: chat, parse_mode: 'HTML', text: '✅ <b>Rahmat, ro‘yxatdan o‘tdingiz!</b>\n📱 +998 ' + esc(MB.fmt(mj.tel || '')) + ' · 📍 ' + esc(mj.vil || ''), reply_markup: { remove_keyboard: true } });
    return tg('sendMessage', { chat_id: chat, text: salom(mj.ism || ism), parse_mode: 'HTML', reply_markup: tugma(yorliq(q), q) });
  };
  const toliq = () => !!(mj.tel && mj.vil);

  /* 1) /start */
  if (/^\/start/.test(matn)) {
    const p = matn.split(/\s+/)[1] || '';
    const q = /^q\d{1,9}$/.test(p) || /^n\d{9}$/.test(p) ? p : '';
    if (!ref || toliq()) { await tg('sendMessage', { chat_id: chat, text: salom(mj.ism || ism), parse_mode: 'HTML', reply_markup: tugma(yorliq(q), q) }); return javob(200, { ok: true }); }
    await saqla({ ism: mj.ism || [m.from && m.from.first_name, m.from && m.from.last_name].filter(Boolean).join(' ').slice(0, 80), username: (m.from && m.from.username) || '', q: q || null });
    if (!mj.tel) await telSora('👋 Assalomu alaykum' + (ism ? ', <b>' + esc(ism) + '</b>' : '') + '!\n<b>VIP RAQAMLAR</b> ga xush kelibsiz.');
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
    await tayyor(mj.q); await saqla({ q: null });
    return javob(200, { ok: true });
  }
  /* 4) telefon hali yo'q — yozilgan raqamni telefon sifatida qabul qilamiz */
  if (ref && !mj.tel) {
    const t = MB.d9Ol(matn);
    if (t) { await saqla({ tel: t, telTasdiq: false }); await vilSora(); }
    else await telSora('⚠️ Raqamni to‘liq yozing: 9 ta raqam.');
    return javob(200, { ok: true });
  }
  if (ref && !mj.vil) { await vilSora(); return javob(200, { ok: true }); }

  const d = matn.replace(/\D/g, '');
  if (d.length >= 2 && d.length <= 12 && /^[\d\s+\-()]+$/.test(matn)) {
    const q = d.replace(/^998/, '').slice(-7);
    await tg('sendMessage', { chat_id: chat, text: '🔎 <b>' + esc(q) + '</b> bilan tugaydigan raqamlarni ilovada ko‘ring:', parse_mode: 'HTML', reply_markup: tugma('🔎 «' + q + '» ni qidirish', q) });
    return javob(200, { ok: true });
  }
  await tg('sendMessage', { chat_id: chat, text: 'Raqamlarni ko‘rish va buyurtma berish uchun ilovani oching 👇\n\n<i>Maslahat: oxirgi raqamlarni yozib yuborsangiz (masalan, 7777), ilova shu qidiruv bilan ochiladi.</i>', parse_mode: 'HTML', reply_markup: tugma('📱 Ilovani ochish') });
  return javob(200, { ok: true });
};
exports._ichki = { salom, ilova, sozlash };
