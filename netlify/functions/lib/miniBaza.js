/* ==================================================================
   V343 — YANGI TELEGRAM ILOVA: ALOHIDA BAZA (umumiy yordamchilar)
   ------------------------------------------------------------------
   Bu baza saytdagi «numbers» dan butunlay alohida: bu yerga qo'shilgan
   raqamlar FAQAT yangi Telegram ilovada (/mini) ko'rinadi.

   Tuzilishi (tez va arzon — 20 000+ raqamda ham bitta-ikkita o'qish):
     mini_paket/p{narx}  — shu narxdagi barcha raqamlar BITTA hujjatda:
         { price, rows, n, b, a, updatedAt }
         rows — har bir raqam 11 belgi: 9 ta raqam + operator (0..6) + belgi (0..3)
                belgi (bitlar): 1 = band, 2 = aksiya, 4 = diler bazasidan (V380; aks holda o'z bazamiz)
     mini_meta/asosiy    — { ver, narxlar: { "4700000": { n, b, a } }, updatedAt }
         ver har o'zgarishda +1 — ilova shu bilan yangi ma'lumotni darhol oladi.
     mini_mijoz/{tgId}   — bot orqali ro'yxatdan o'tgan mijoz (telefon, viloyat)
   Hammasi faqat serverda (Firestore qoidalariga kiritilmaydi).
   ================================================================== */
const OPS = ['Beeline', 'Ucell', 'Mobiuz', 'Uzmobile', 'Humans', 'Perfectum', 'Boshqa'];
const PREFIKS = {
  '90': 0, '91': 0,
  '93': 1, '94': 1, '50': 1,
  '97': 2, '88': 2, '87': 2,
  '95': 3, '99': 3, '77': 3,
  '33': 4,
  '98': 5
};
const L = 11;
const PAKET = 'mini_paket', META = 'mini_meta', MIJOZ = 'mini_mijoz';
const VIL = ['Toshkent shahri', 'Toshkent viloyati', 'Andijon', 'Buxoro', 'Farg‘ona', 'Jizzax', 'Xorazm', 'Namangan', 'Navoiy', 'Qashqadaryo', 'Qoraqalpog‘iston', 'Samarqand', 'Sirdaryo', 'Surxondaryo'];

const opAniqla = (d9) => { const i = PREFIKS[String(d9).slice(0, 2)]; return i == null ? 6 : i; };
const pkey = (narx) => 'p' + Math.round(+narx || 0);

/* matndan 9 xonali raqam: «+998 90 123-45-67», «901234567», «998901234567» */
function d9Ol(s) {
  let d = String(s == null ? '' : s).replace(/\D/g, '');
  if (d.length === 12 && d.indexOf('998') === 0) d = d.slice(3);
  return /^\d{9}$/.test(d) ? d : '';
}
/* «bir nechta» matnidan raqamlar ro'yxati (qator, vergul, nuqta-vergul bilan) */
function royxatOl(matn) {
  const togri = [], xato = [];
  String(matn || '').split(/[\n,;]+/).forEach((q) => {
    const t = q.trim(); if (!t) return;
    const d = d9Ol(t);
    if (d) togri.push(d); else xato.push(t.slice(0, 40));
  });
  return { togri, xato };
}
/* rows → [{d, o, f}] */
function och(rows) {
  const r = String(rows || ''), out = [];
  for (let i = 0; i + L <= r.length; i += L) out.push({ d: r.substr(i, 9), o: +r[i + 9] || 0, f: +r[i + 10] || 0 });
  return out;
}
const yop = (arr) => arr.map((x) => x.d + String(x.o) + String(x.f & 7)).join('');
function sanoq(arr) {
  let n = 0, b = 0, a = 0, dl = 0;
  for (const x of arr) { if (x.f & 1) b++; else n++; if (x.f & 2) a++; if (x.f & 4) dl++; }
  return { n, b, a, dl };
}
const fmt = (d) => d.slice(0, 2) + ' ' + d.slice(2, 5) + '-' + d.slice(5, 7) + '-' + d.slice(7);
const son = (n) => Math.round(+n || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

module.exports = { OPS, PREFIKS, L, PAKET, META, MIJOZ, VIL, opAniqla, pkey, d9Ol, royxatOl, och, yop, sanoq, fmt, son };

/* Telegram WebApp initData imzosini tekshirish (MINI_BOT_TOKEN bilan) */
const crypto = require('crypto');
/* V405: imzo tekshiruvi ishonchliroq:
   - Telegram 2024 yildan initData ga «signature» maydonini qo'shdi; uni hash hisobiga kiritish/kiritmaslik
     mijoz ilovasiga qarab farq qilishi mumkin — IKKALA usul ham tekshiriladi;
   - bir nechta bot bo'lsa (masalan eski va yangi bot) — Netlify'da MINI_BOT_TOKENS = token1,token2 qo'shish mumkin. */
function initData(initData, botToken, maxYosh) {
  if (!initData) return null;
  const tokenlar = [botToken].concat(String(process.env.MINI_BOT_TOKENS || '').split(',')).map((t) => String(t || '').trim()).filter(Boolean);
  if (!tokenlar.length) return null;
  let p; try { p = new URLSearchParams(String(initData)); } catch (e) { return null; }
  const hash = p.get('hash'); if (!hash || !/^[a-f0-9]{64}$/i.test(hash)) return null;
  p.delete('hash');
  const qator = (bilanSig) => { const q = []; for (const [k, v] of p.entries()) { if (!bilanSig && k === 'signature') continue; q.push(k + '=' + v); } q.sort(); return q.join('\n'); };
  const variantlar = p.has('signature') ? [qator(false), qator(true)] : [qator(false)];
  const b = Buffer.from(String(hash).toLowerCase());
  let mos = false;
  for (const tk of tokenlar) {
    const sir = crypto.createHmac('sha256', 'WebAppData').update(tk).digest();
    for (const dcs of variantlar) {
      const a = Buffer.from(crypto.createHmac('sha256', sir).update(dcs).digest('hex'));
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) { mos = true; break; }
    }
    if (mos) break;
  }
  if (!mos) return null;
  const ad = +p.get('auth_date') || 0; if (!ad || Date.now() - ad * 1000 > (maxYosh || 7 * 86400000)) return null;
  let u = null; try { u = JSON.parse(p.get('user') || 'null'); } catch (e) {}
  if (!u || !/^\d{3,20}$/.test(String(u.id || ''))) return null;
  return { id: String(u.id), ism: [u.first_name, u.last_name].filter(Boolean).join(' ').slice(0, 80), username: String(u.username || '').slice(0, 64) };
}
/* V405: imzo nega o'tmaganini bilish uchun (adminga ogohlantirishda) */
function initDataSabab(initData, botToken) {
  if (!initData) return 'initData bo‘sh — ilova bot tugmasi orqali emas, oddiy havola orqali ochilgan';
  if (!botToken && !process.env.MINI_BOT_TOKENS) return 'MINI_BOT_TOKEN sozlanmagan';
  let p; try { p = new URLSearchParams(String(initData)); } catch (e) { return 'initData buzilgan'; }
  const ad = +p.get('auth_date') || 0;
  if (ad && Date.now() - ad * 1000 > 7 * 86400000) return 'initData eskirgan (ilova 7 kundan beri yopilmagan)';
  return 'imzo mos kelmadi — Netlify’dagi MINI_BOT_TOKEN ilovani ochgan botniki emas (ehtimol boshqa bot)';
}
module.exports.initDataSabab = initDataSabab;
module.exports.initData = initData;

/* V379: valyuta va bo'lib to'lash
   Narx manfiy bo'lsa — DOLLAR ($) narx (masalan -1500 = $1 500); musbat — so'm.
   Bo'lib to'lash: admin narx guruhiga 24 oylik OYLIK summani (m) kiritadi; sozlamadagi
   foizlar (foiz[6|12|24] — naqd narxga ustama, %) bo'yicha 6 va 12 oylik hisoblanadi:
     jami24 = m*24;  asos = jami24 / (1 + f24/100);  jami(oy) = asos * (1 + f(oy)/100);  oylik = jami / oy */
const usdmi = (p) => +p < 0;
const narxMatn = (p) => usdmi(p) ? '$' + son(-p) : son(p) + ' so‘m';
const somga = (p, kurs) => usdmi(p) ? -p * (+kurs || 12800) : +p;
function oylikHisob(g, sz, oy, usd) {
  if (!g || !(+g.m > 0)) return 0;
  const f = (sz && sz.foiz) || {}, f24 = +f[24] || 0, fm = +f[oy] || 0;
  const asos = (+g.m * 24) / (1 + f24 / 100), jami = asos * (1 + fm / 100), v = jami / oy;
  if (oy === 24) return +g.m;
  return usd ? Math.ceil(v - 1e-6) : Math.ceil(v / 1000 - 1e-6) * 1000;
}
module.exports.usdmi = usdmi; module.exports.narxMatn = narxMatn; module.exports.somga = somga; module.exports.oylikHisob = oylikHisob;

/* V393: kanalga obuna — true (obunachi), false (obuna emas), null (tekshirib bo'lmadi: bot kanalda admin emas yoki xato).
   Obunachi 5 daqiqa eslab qolinadi; obuna bo'lmagan har safar qayta tekshiriladi. */
const OB_KESH = new Map();
const obunaKanal = () => String(process.env.MINI_OBUNA_KANAL || '@vip_raqamlar_uz').trim();
async function obunaTek(uid, token, yangi) {
  token = token || process.env.MINI_BOT_TOKEN; if (!token || !uid) return null;
  const k = String(uid), x = OB_KESH.get(k); if (!yangi && x && Date.now() - x < 300000) return true;
  try {
    /* V401: Telegram 5 soniyada javob bermasa — kutib qolmaymiz (null: mijoz to'xtatilmaydi) */
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 5000);
    const r = await fetch('https://api.telegram.org/bot' + token + '/getChatMember', { method: 'POST', signal: ac.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: obunaKanal(), user_id: Number(uid) }) }).then((q) => q.json()).finally(() => clearTimeout(tm));
    if (!r || !r.ok || !r.result) { console.error('OBUNA tekshirilmadi:', r && r.description); obunaOgohlantir(r && r.description); return null; }
    const ha = ['creator', 'administrator', 'member'].indexOf(r.result.status) > -1 || (r.result.status === 'restricted' && !!r.result.is_member);
    if (ha) { OB_KESH.set(k, Date.now()); if (OB_KESH.size > 5000) OB_KESH.clear(); } else OB_KESH.delete(k);
    return ha;
  } catch (e) { return null; }
}
/* V399: obunani tekshirib bo'lmasa (odatda — bot kanalda admin emas) — adminga ogohlantirish (soatiga ko'pi bilan 1 marta) */
let OG_T = 0;
function obunaOgohlantir(sabab) {
  const t = process.env.TELEGRAM_BOT_TOKEN, c = process.env.TELEGRAM_CHAT_ID;
  if (!t || !c || Date.now() - OG_T < 3600000) return; OG_T = Date.now();
  const d = String(sabab || '');
  const izoh = /inaccessible|not enough rights|administrator|CHAT_ADMIN_REQUIRED/i.test(d) ? 'mini ilova boti kanalda ADMIN emas'
    : /chat not found/i.test(d) ? 'kanal topilmadi — MINI_OBUNA_KANAL noto‘g‘ri yoki bot kanalga umuman qo‘shilmagan'
    : /not a member|kicked|blocked/i.test(d) ? 'bot kanaldan chiqarib yuborilgan' : 'Telegram javobi: ' + d.slice(0, 160);
  const matn = '⚠️ Telegram ilova: kanalga obunani TEKSHIRIB BO‘LMAYAPTI — hozir mijozlar obunasiz ham kirmoqda.\n\nSabab: ' + izoh + '\n\n' +
    'Tuzatish: mini ilova botini ' + obunaKanal() + ' kanaliga ADMIN qilib qo‘shing (Kanal → Administratorlar → Administrator qo‘shish).';
  fetch('https://api.telegram.org/bot' + t + '/sendMessage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: c, text: matn }) }).catch(() => {});
}
module.exports.obunaTek = obunaTek; module.exports.obunaKanal = obunaKanal;
