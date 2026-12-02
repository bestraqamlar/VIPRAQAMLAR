/* ==================================================================
   V232 — HUJJAT SKANERI (AI orqali)
   ------------------------------------------------------------------
   MIJOZ: "skaner umuman o'qimayapti yoki hamma harfni olib ketyapti.
   Bizga ism-familiya, pasport seriya va raqami, tug'ilgan sana va
   manzil kerak — rasm tutgandan srazi o'qib olsin."

   Telefonda ishlaydigan OCR (Tesseract) og'ir kutubxonani yuklay
   olmasdi va o'zbek hujjatlarini yomon o'qirdi. Endi rasm shu
   funksiyaga keladi va Claude (Anthropic) uni o'qib, faqat kerakli
   maydonlarni JSON ko'rinishida qaytaradi.

   MAXFIYLIK:
     * faqat admin (kredit huquqi bilan) chaqira oladi;
     * rasm HECH QAYERDA SAQLANMAYDI — na Firebase'da, na diskda, na
       logda. Faqat o'qish uchun Anthropic API'ga yuboriladi va javob
       qaytgach xotiradan chiqadi;
     * logga faqat natija bor/yo'qligi yoziladi, shaxsiy ma'lumot emas.

   Kerakli sozlama: ANTHROPIC_API_KEY (allaqachon bor — AI yordamchi
   ham shuni ishlatadi).
   ================================================================== */
const { requireAdmin } = require('./lib/adminAuth');

const H = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const MODEL = 'claude-sonnet-5';
const MAX_BAYT = 4.5 * 1024 * 1024;      /* base64 matn uzunligi chegarasi */
const TURLAR = ['image/jpeg', 'image/png', 'image/webp'];

const KOMANDA = `Sen O'zbekiston shaxsini tasdiqlovchi hujjatlarni (biometrik pasport, ID-karta, eski pasport, haydovchilik guvohnomasi) o'qiydigan yordamchisan.
Rasmdagi hujjatdan FAQAT quyidagilarni o'qib, FAQAT JSON qaytar (boshqa hech qanday matn yozma):
{
  "familiya": "lotin harflarida, bosh harf katta (masalan: Rustamov)",
  "ism": "lotin harflarida (masalan: Asadbek)",
  "otasiningIsmi": "lotin harflarida, bo'lmasa bo'sh qator",
  "pasport": "seriya va raqam birga, bo'sh joysiz, katta harflarda (masalan: AD1234567)",
  "tugilganSana": "YYYY-MM-DD",
  "jshshir": "14 xonali shaxsiy raqam (PINFL), bo'lmasa bo'sh",
  "manzil": "doimiy yashash manzili — hujjatda (yoki propiska muhrida) YOZILGAN bo'lsa, lotin harflarida; yozilmagan bo'lsa bo'sh qator",
  "hujjatTuri": "pasport | id-karta | boshqa",
  "aniq": true yoki false — barcha topilgan maydonlar aniq o'qildimi
}
Qoidalar:
- Kirill harflarida yozilgan bo'lsa ham LOTINGA o'gir (o'zbek lotin alifbosi: o', g', sh, ch).
- MRZ (<<< qatorlar) bo'lsa — undan tekshir; ism va familiyani MRZ dan emas, hujjatdagi to'liq yozuvdan ol.
- Ko'rinmagan yoki ishonchsiz maydonni TO'QIMA — bo'sh qator qoldir.
- Rasm hujjat bo'lmasa: {"xato":"hujjat emas"}.`;

function toza(v, n){ return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n || 120); }
/* Har so'zning faqat BIRINCHI harfi katta: "OLIMJON O'G'LI" -> "Olimjon O'g'li" */
function bosh(s){ return s.toLowerCase().replace(/(^|[\s\-])(\S)/g, (m, a, b) => a + b.toUpperCase()); }

exports.handler = async function (event) {
  if (event.httpMethod !== 'POST') return { statusCode: 405, headers: H, body: '{"ok":false}' };
  try {
    await requireAdmin(event, { feature: 'credit' });
  } catch (err) {
    return { statusCode: err.statusCode || 401, headers: H, body: JSON.stringify({ ok: false, error: err.message }) };
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    return { statusCode: 500, headers: H, body: JSON.stringify({ ok: false, error: "ANTHROPIC_API_KEY sozlanmagan (Netlify → Environment variables)" }) };
  }

  let body = {};
  try { body = JSON.parse(event.body || '{}'); } catch (e) {}
  const rasmlar = (Array.isArray(body.rasmlar) ? body.rasmlar : [body]).filter(Boolean).slice(0, 2);
  const kontent = [];
  for (const r of rasmlar) {
    const data = String(r.rasm || '').replace(/^data:[^,]+,/, '');
    const tur = TURLAR.includes(r.tur) ? r.tur : 'image/jpeg';
    if (!data || data.length > MAX_BAYT || !/^[A-Za-z0-9+/=]+$/.test(data.slice(0, 200))) {
      return { statusCode: 400, headers: H, body: JSON.stringify({ ok: false, error: 'Rasm noto‘g‘ri yoki juda katta' }) };
    }
    kontent.push({ type: 'image', source: { type: 'base64', media_type: tur, data } });
  }
  if (!kontent.length) return { statusCode: 400, headers: H, body: JSON.stringify({ ok: false, error: 'Rasm yo‘q' }) };
  kontent.push({ type: 'text', text: rasmlar.length > 1 ? 'Bu bitta hujjatning ikki tomoni. Ikkalasidan ma\'lumotni birlashtir.' : 'Hujjatni o\'qi.' });

  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: MODEL, max_tokens: 600, system: KOMANDA, messages: [{ role: 'user', content: kontent }] })
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((j && j.error && j.error.message) || ('AI javob bermadi (HTTP ' + res.status + ')'));
    const matn = (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
    const m = matn.match(/\{[\s\S]*\}/);
    let d = {};
    try { d = m ? JSON.parse(m[0]) : {}; } catch (e) { d = {}; }
    if (d.xato) return { statusCode: 200, headers: H, body: JSON.stringify({ ok: false, error: 'Rasmda hujjat topilmadi — hujjatni to‘liq, aniq suratga oling' }) };

    const ism = [toza(d.familiya, 40), toza(d.ism, 40), toza(d.otasiningIsmi, 50)].filter(Boolean).map(bosh).join(' ');
    let pas = toza(d.pasport, 20).toUpperCase().replace(/[^A-Z0-9]/g, '');
    const pm = pas.match(/^([A-Z]{2})(\d{7})$/);
    const sana = /^\d{4}-\d{2}-\d{2}$/.test(toza(d.tugilganSana, 10)) ? toza(d.tugilganSana, 10) : '';
    const jsh = toza(d.jshshir, 20).replace(/\D/g, '');
    const natija = {
      toliqIsm: ism,
      hujjatRaqami: pm ? pm[1] + ' ' + pm[2] : pas,
      tugilganSana: sana,
      manzil: toza(d.manzil, 300),
      jshshir: jsh.length === 14 ? jsh : '',
      hujjatTuri: toza(d.hujjatTuri, 20),
      ishonchli: d.aniq === true && !!(ism && pm && sana)
    };
    console.log('HUJJAT O‘QILDI', JSON.stringify({ ism: !!natija.toliqIsm, pas: !!natija.hujjatRaqami, sana: !!sana, manzil: !!natija.manzil }));
    if (!natija.toliqIsm && !natija.hujjatRaqami && !natija.tugilganSana) {
      return { statusCode: 200, headers: H, body: JSON.stringify({ ok: false, error: 'Hujjatdagi yozuvlar o‘qilmadi — yorug‘roq joyda, aniqroq suratga oling' }) };
    }
    return { statusCode: 200, headers: H, body: JSON.stringify({ ok: true, natija }) };
  } catch (err) {
    console.error('HUJJAT SKANERI XATOSI:', err && err.message);
    return { statusCode: 502, headers: H, body: JSON.stringify({ ok: false, error: err.message || 'AI xatosi' }) };
  }
};
