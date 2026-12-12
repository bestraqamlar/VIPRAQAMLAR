/* ==================================================================
   V262 — PANELGA KIRISHNI TELEGRAM ORQALI TASDIQLASH
   ------------------------------------------------------------------
   Har bir YANGI kirishda (Firebase `auth_time`) admin botiga xabar
   ketadi: kim, qaysi qurilma, IP, joylashuv, vaqt + 6 xonali kod va
   ikki tugma [✅ Ruxsat] [❌ Rad etish].
     * ✅ bosilsa — AYNAN SHU kirish ochiladi;
     * ❌ bosilsa — shu hisobning barcha seanslari o'chiriladi;
     * yoki kirayotgan odam Telegramdagi kodni panelga yozadi
       (bosh admin o'zi kirayotganda qulay).

   NEGA ORQADAN "O'ZI TASDIQLAB" BO'LMAYDI:
     1) Tasdiq faqat Telegram webhook'i orqali keladi; webhook maxfiy
        so'z bilan himoyalangan bo'lsa (panel → Sozlamalar → "Botlarni
        himoyalash") tugma qabul qilinadi, aks holda tugma ishlamaydi
        va faqat KOD yo'li qoladi.
     2) Tugmani faqat BOSH ADMIN bosa oladi: Telegram foydalanuvchi ID'si
        KIRISH_TASDIQ_IDS da bo'lsa, yoki chat shaxsiy (u o'zi), yoki
        guruh EGASI (creator). Guruhdagi boshqa a'zolar bosolmaydi.
     3) So'rov ID'si 120 bitli tasodifiy — taxmin qilib bo'lmaydi.
     4) Kod bazada faqat XESH ko'rinishida; 5 ta xato → so'rov yopiladi.
     5) Ruxsat FAQAT so'ragan seansga (uid + auth_time) beriladi va
        5 daqiqada eskiradi. Tasdiq claim'ini panel emas, SERVER yozadi.
     6) Tasdiqlangan seans ham 24 soatdan keyin yaroqsiz (adminAuth).
   ================================================================== */
const crypto = require('crypto');
const KOL = 'kirish_sorov';
const UMR = 5 * 60000;
const KOD_XATO_MAX = 5;

const esc = (s) => String(s == null ? '' : s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const xesh = (id, kod) => crypto.createHash('sha256').update(id + '|' + String(kod)).digest('hex');
const tgSozlangan = () => !!(process.env.TELEGRAM_BOT_TOKEN && (process.env.KIRISH_TASDIQ_CHAT || process.env.TELEGRAM_CHAT_ID));
const chatId = () => process.env.KIRISH_TASDIQ_CHAT || process.env.TELEGRAM_CHAT_ID;

async function tg(method, payload) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 7000);
  try {
    const r = await fetch('https://api.telegram.org/bot' + process.env.TELEGRAM_BOT_TOKEN + '/' + method, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: ac.signal });
    return await r.json().catch(() => ({}));
  } catch (e) { return { ok: false }; } finally { clearTimeout(t); }
}

function qurilma(ua) {
  ua = String(ua || '');
  const os = /Windows/i.test(ua) ? 'Windows' : /Android/i.test(ua) ? 'Android' : /iPhone|iPad/i.test(ua) ? 'iPhone/iPad' : /Mac OS/i.test(ua) ? 'Mac' : /Linux/i.test(ua) ? 'Linux' : '?';
  const br = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /YaBrowser/.test(ua) ? 'Yandex' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Brauzer';
  return br + ' · ' + os;
}
function joy(event) {
  const h = (event && event.headers) || {};
  const ip = String(h['x-nf-client-connection-ip'] || h['client-ip'] || (h['x-forwarded-for'] || '').split(',')[0] || '').trim().slice(0, 60);
  let geo = '';
  try {
    const g = JSON.parse(Buffer.from(String(h['x-nf-geo'] || ''), 'base64').toString('utf8') || '{}');
    geo = [g.city, g.subdivision && g.subdivision.name, g.country && (g.country.name || g.country.code)].filter(Boolean).join(', ');
  } catch (e) {}
  return { ip, geo, ua: String(h['user-agent'] || '').slice(0, 300) };
}

/* Yangi so'rov (yoki shu seansning hali ochiq so'rovi) */
async function sorovYarat(db, admin, decoded, event, ism) {
  const now = Date.now();
  /* bitta hisobdan 15 daqiqada ko'pi bilan 6 ta so'rov (bot spam bo'lmasin) */
  const eski = await db.collection(KOL).where('uid', '==', decoded.uid).get();
  let soni = 0, mavjud = null;
  eski.docs.forEach(d => {
    const x = d.data() || {};
    if (now - (x.at || 0) > 86400000) { d.ref.delete().catch(() => {}); return; }   /* 1 kundan eskisi tozalanadi */
    if (now - (x.at || 0) < 15 * 60000) soni++;
    if (x.authTime === decoded.auth_time && x.holat === 'kutish' && x.gacha > now) mavjud = { id: d.id, x };
  });
  if (mavjud) return { id: mavjud.id, gacha: mavjud.x.gacha, qayta: true };
  if (soni >= 6) { const e = new Error("Juda ko'p urinish. 15 daqiqadan keyin qayta kiring."); e.statusCode = 429; throw e; }

  const id = crypto.randomBytes(15).toString('base64').replace(/[^A-Za-z0-9]/g, '').slice(0, 20) + crypto.randomBytes(3).toString('hex');
  const kod = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  const j = joy(event);
  const d = { uid: decoded.uid, email: decoded.email || '', ism: String(ism || '').slice(0, 80), authTime: decoded.auth_time,
    ip: j.ip, geo: j.geo, ua: j.ua, holat: 'kutish', at: now, gacha: now + UMR, kodXesh: xesh(id, kod), xato: 0 };
  await db.collection(KOL).doc(id).set(d);

  const vaqt = new Date(now + 5 * 3600000).toISOString().replace('T', ' ').slice(0, 16);
  const matn = '🔐 <b>Admin panelga kirishga urinish</b>\n\n' +
    '👤 ' + esc(d.ism || d.email) + (d.ism && d.email ? ' (' + esc(d.email) + ')' : '') + '\n' +
    '💻 ' + esc(qurilma(j.ua)) + '\n' +
    '🌐 IP: <code>' + esc(j.ip || '?') + '</code>' + (j.geo ? '\n📍 ' + esc(j.geo) : '') + '\n' +
    '🕒 ' + vaqt + ' (Toshkent)\n\n' +
    '🔑 Kod: <code>' + kod + '</code>  (5 daqiqa)\n\n' +
    'Bu siz yoki adminingiz bo‘lsa — <b>✅ Ruxsat</b>. Bilmasangiz — <b>❌ Rad eting</b> va parolni almashtiring.';
  const r = await tg('sendMessage', { chat_id: chatId(), text: matn, parse_mode: 'HTML', disable_web_page_preview: true,
    reply_markup: { inline_keyboard: [[{ text: '✅ Ruxsat berish', callback_data: 'kr|ok|' + id }, { text: '❌ Rad etish', callback_data: 'kr|no|' + id }]] } });
  if (r && r.ok && r.result) await db.collection(KOL).doc(id).set({ msgId: r.result.message_id, chat: String(r.result.chat.id) }, { merge: true });
  return { id, gacha: d.gacha, yuborildi: !!(r && r.ok) };
}

/* Bosh admin bosdimi? */
async function tasdiqlovchimi(from, chat) {
  const fid = String((from && from.id) || '');
  if (!fid) return false;
  const royxat = String(process.env.KIRISH_TASDIQ_IDS || '').split(/[\s,]+/).filter(Boolean);
  if (royxat.length) return royxat.includes(fid);
  if (chat && chat.type === 'private') return String(chat.id) === fid;
  try {
    const r = await tg('getChatMember', { chat_id: chat.id, user_id: Number(fid) });
    return !!(r && r.ok && r.result && r.result.status === 'creator');
  } catch (e) { return false; }
}

/* Webhook'dan (order-status-webhook.js) — "kr|ok|<id>" / "kr|no|<id>" */
async function callback(db, cb, himoya) {
  const javob = (t, alert) => tg('answerCallbackQuery', { callback_query_id: cb.id, text: t, show_alert: !!alert });
  const [, amal, id] = String(cb.data || '').split('|');
  if (!himoya || himoya === 'yoq') return javob('Xavfsizlik: avval panel → Sozlamalar → "Botlarni himoyalash" ni bosing. Hozircha kod orqali kiriladi.', true);
  if (!/^[A-Za-z0-9]{20,40}$/.test(id || '')) return javob('Noto‘g‘ri so‘rov');
  if (!(await tasdiqlovchimi(cb.from, cb.message && cb.message.chat))) return javob('Faqat bosh admin tasdiqlay oladi', true);
  const ref = db.collection(KOL).doc(id);
  const s = await ref.get();
  if (!s.exists) return javob('So‘rov topilmadi');
  const d = s.data() || {};
  if (d.holat !== 'kutish') return javob('Bu so‘rov allaqachon hal qilingan');
  if (Date.now() > d.gacha) { await ref.set({ holat: 'eskirdi' }, { merge: true }); return javob('So‘rov eskirgan (5 daqiqa o‘tdi)', true); }
  const kim = [cb.from.first_name, cb.from.last_name].filter(Boolean).join(' ') || ('@' + (cb.from.username || cb.from.id));
  const holat = amal === 'ok' ? 'ok' : 'rad';
  await ref.set({ holat, hal: Date.now(), halKim: String(cb.from.id), halIsm: kim }, { merge: true });
  /* V304: ✅ bosilishi bilan tasdiq claim'i SERVERDA darhol yoziladi.
     Ilgari claim faqat panel `tekshir` so'raganda yozilardi — telefonda
     admin Telegram'ga o'tganda brauzer sahifani "muzlatib" qo'yadi,
     qaytganda 5 daqiqa o'tgan bo'lsa ruxsat "eskirdi" bo'lib, kreditlar
     401 "tasdiqlanmagan" xatosida qolib ketardi. */
  if (holat === 'ok' && d.uid && d.authTime) {
    try {
      const admin = require('firebase-admin');
      const u = await admin.auth().getUser(d.uid);
      const c = Object.assign({}, u.customClaims || {}, require('./adminAuth').tasdiqClaim(u.customClaims, d.authTime));
      await admin.auth().setCustomUserClaims(d.uid, c);
      await ref.set({ claim: Date.now() }, { merge: true });
    } catch (e) {}
  }
  try {
    await tg('editMessageReplyMarkup', { chat_id: cb.message.chat.id, message_id: cb.message.message_id,
      reply_markup: { inline_keyboard: [[{ text: holat === 'ok' ? '✅ Ruxsat berildi — ' + kim : '❌ Rad etildi — ' + kim, callback_data: 'noop' }]] } });
  } catch (e) {}
  return javob(holat === 'ok' ? '✅ Kirishga ruxsat berildi' : '❌ Rad etildi — seanslar yopiladi');
}

/* Telegram xabaridagi tugmalarni yangilash (kod bilan kirilganda / eskirganda) */
async function xabarniYangila(d, matn) {
  if (!d || !d.msgId || !d.chat) return;
  await tg('editMessageReplyMarkup', { chat_id: d.chat, message_id: d.msgId, reply_markup: { inline_keyboard: [[{ text: matn, callback_data: 'noop' }]] } });
}

module.exports = { KOL, UMR, KOD_XATO_MAX, xesh, sorovYarat, callback, tasdiqlovchimi, tgSozlangan, xabarniYangila, qurilma, joy };
