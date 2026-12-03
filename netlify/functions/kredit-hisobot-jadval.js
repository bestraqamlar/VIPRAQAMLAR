/* V271 — har kuni 23:55 (Toshkent) kredit hisobotlarini admin Telegramga yuboradi.
   Kunlik har kuni; haftalik — yakshanba; oylik — oyning oxirgi kuni.
   Netlify jadvali: netlify.toml → schedule = "55 18 * * *" (UTC). */
const { jadvalOk } = require('./lib/jadvalQalqon');
const KH = require('./kredit-hisobot');
exports.handler = async function (event) {
  if (!(await jadvalOk(event, 'kredit-hisobot-jadval', 16 * 3600))) return { statusCode: 403, body: 'forbidden' };
  const natija = await KH.jadvalIshi(Date.now());
  return { statusCode: 200, body: JSON.stringify({ ok: true, natija }) };
};
