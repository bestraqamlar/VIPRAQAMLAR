/* ==================================================================
   V286 — BOTNI "ISSIQ" SAQLASH
   ------------------------------------------------------------------
   Netlify funksiyasi bir necha daqiqa ishlatilmasa "uxlab qoladi" va
   keyingi xabarga 2–4 soniya kechikib javob beradi (sovuq start —
   bot "qotib qoldi" degan taassurot). Bu jadval har 4 daqiqada bot
   funksiyasini "uyg'otib" turadi: bot hech narsa qilmaydi, faqat
   tayyor turadi. Xarajat juda kam (kuniga ~360 ta bo'sh chaqiruv).
   ================================================================== */
const MANZILLAR = ['customer-bot-webhook', 'auksion'];
exports.handler = async function () {
  const asos = process.env.URL || process.env.DEPLOY_PRIME_URL || '';
  if (!asos) return { statusCode: 200, body: 'URL yo‘q' };
  const n = await Promise.all(MANZILLAR.map(f => fetch(asos + '/.netlify/functions/' + f, { method: 'POST', headers: { 'x-isitish': '1', 'Content-Type': 'application/json' }, body: '{}' })
    .then(r => f + ':' + r.status).catch(e => f + ':xato')));
  /* V286: bot menyusidagi tugma — tezkor mini-ilova (sovuq startda bir marta) */
  if (!global.__menyu && process.env.CUSTOMER_BOT_TOKEN) {
    try {
      const sayt = (process.env.SITE_URL || 'https://vipraqamlar.uz').replace(/\/+$/, '');
      const r = await fetch('https://api.telegram.org/bot' + process.env.CUSTOMER_BOT_TOKEN + '/setChatMenuButton', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ menu_button: { type: 'web_app', text: 'Katalog', web_app: { url: sayt + '/tg' } } }) }).then(x => x.json());
      if (r && r.ok) global.__menyu = 1;
    } catch (e) {}
  }
  return { statusCode: 200, body: n.join(' ') };
};
