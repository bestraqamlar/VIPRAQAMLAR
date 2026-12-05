/* ==================================================================
   V284 — HUJJAT HAQIQIYLIGINI TEKSHIRISH (ochiq sahifa)
   ------------------------------------------------------------------
   Kvitansiya va talabnomadagi QR kod: /h/<raqam>/<nazorat kodi>
   Javob — oddiy sahifa: "✓ Haqiqiy hujjat" (qisqa ma'lumot, ism
   yashirilgan) yoki "✕ Hujjat tasdiqlanmadi".
   Shaxsiy ma'lumot ochilmaydi: ism faqat bosh harflar bilan.
   Ko'p urinishga qarshi: kod 10 belgili HMAC — taxmin qilib bo'lmaydi.
   ================================================================== */
const admin = require('firebase-admin');
if (!admin.apps.length) {
  admin.initializeApp({ credential: admin.credential.cert({
    projectId: process.env.FIREBASE_PROJECT_ID, clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n') }) });
}
const db = admin.firestore();
try { db.settings({ preferRest: true }); } catch (e) {}
const HP = require('./lib/hujjatPdf');
const crypto = require('crypto');

const teng = (a, b) => { a = String(a || ''); b = String(b || ''); return a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b)); };
const e = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));

function sahifa(ok, sarl, qatorlar) {
  const rang = ok ? '#12B76A' : '#F04438';
  return { statusCode: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer' },
    body: '<!doctype html><html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Hujjatni tekshirish — VIP RAQAMLAR</title>' +
      '<link rel="icon" href="/assets/logo-circle.png"><meta name="robots" content="noindex">' +
      '<style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0B1224;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#E4ECFB;padding:20px;box-sizing:border-box}' +
      '.k{width:min(440px,100%);background:#111A33;border:1px solid #1E2A47;border-radius:22px;padding:26px;text-align:center;box-shadow:0 30px 60px -30px #000}' +
      '.i{width:74px;height:74px;border-radius:50%;margin:0 auto 14px;display:grid;place-items:center;font-size:38px;font-weight:900;color:#fff;background:' + rang + ';box-shadow:0 0 0 8px ' + rang + '33}' +
      'h1{margin:0 0 6px;font-size:21px}p{margin:0 0 16px;color:#98A2B3;font-size:14px}.q{text-align:left;border-top:1px solid #1E2A47}.q div{display:flex;justify-content:space-between;gap:12px;padding:10px 2px;border-bottom:1px solid #1E2A47;font-size:14px}' +
      '.q span{color:#98A2B3}.q b{text-align:right}.f{margin-top:16px;font-size:12px;color:#667085}img{height:34px;margin-bottom:12px}</style></head><body><div class="k">' +
      '<img src="/assets/logo-circle.png" alt=""><div class="i">' + (ok ? '✓' : '✕') + '</div><h1>' + e(sarl) + '</h1>' +
      (ok ? '<p>Hujjat VIP RAQAMLAR tizimida ro‘yxatdan o‘tgan va o‘zgartirilmagan.</p>' : '<p>Bunday hujjat topilmadi yoki nazorat kodi mos kelmadi. Hujjat soxta bo‘lishi mumkin — +998 87 888-01-01 raqamiga murojaat qiling.</p>') +
      (qatorlar && qatorlar.length ? '<div class="q">' + qatorlar.map(([a, b]) => '<div><span>' + e(a) + '</span><b>' + e(b) + '</b></div>').join('') + '</div>' : '') +
      '<div class="f">vipraqamlar.uz · hujjatlarni tekshirish xizmati</div></div></body></html>' };
}

exports.handler = async function (event) {
  let yol = '';
  try { yol = event.rawUrl ? new URL(event.rawUrl).pathname : String(event.path || ''); } catch (x) { yol = String(event.path || ''); }
  const qs = event.queryStringParameters || {};
  const b = yol.split('?')[0].split('/').filter(Boolean);
  const i = b.indexOf('h');
  const raqam = decodeURIComponent(qs.r || (i > -1 ? b[i + 1] : '') || '').toUpperCase().slice(0, 40);
  const kod = String(qs.k || (i > -1 ? b[i + 2] : '') || '').toUpperCase().replace(/[^A-F0-9]/g, '').slice(0, 10);
  if (!/^(KV|TN)-[A-Z0-9]{2,30}-\d{2,6}$/.test(raqam) || kod.length !== 10) return sahifa(false, 'Havola noto‘g‘ri', []);
  try {
    const m = raqam.match(/^(KV|TN)-([A-Z0-9]+)-(\d+)$/);
    const snap = await db.collection('credit_contracts').get();
    const toza = (s) => String(s || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    const d = snap.docs.map(x => Object.assign({ id: x.id }, x.data())).find(x => toza(x.contractId || x.id) === m[2]);
    if (!d) return sahifa(false, 'Hujjat tasdiqlanmadi', []);
    if (m[1] === 'KV') {
      const p = (d.payments || []).find(x => x.month === Number(m[3]));
      if (!p || p.status !== 'paid' || !teng(HP.kvKodi(Object.assign({ contractId: d.contractId || d.id }, d), p), kod)) return sahifa(false, 'Hujjat tasdiqlanmadi', []);
      const s = HP.summa(p, d), pa = HP.vaqt(p.paidAt) || HP.vaqt(p.dueDate);
      return sahifa(true, 'Haqiqiy kvitansiya', [['Kvitansiya', raqam], ['To‘lovchi', HP.niqob(d.customerName)], ['Summa', Math.round(s).toLocaleString('ru-RU').replace(/ /g, ' ') + (String(d.currency).toUpperCase() === 'USD' ? ' $' : ' so‘m')], ['Sana', HP.sana(pa) + ' ' + HP.soat(pa)], ['Maqsad', p.month + '-oy to‘lovi']]);
    }
    const y = (d.undiruv || []).find(x => x.tur === 'xat' && x.raqam === raqam);
    if (!y || !teng(y.kod, kod)) return sahifa(false, 'Hujjat tasdiqlanmadi', []);
    return sahifa(true, 'Haqiqiy talabnoma', [['Talabnoma', raqam], ['Kimga', HP.niqob(d.customerName)], ['Sana', HP.sana(y.at)], ['Qarz summasi', Math.round(y.summa || 0).toLocaleString('ru-RU').replace(/ /g, ' ') + (String(d.currency).toUpperCase() === 'USD' ? ' $' : ' so‘m')]]);
  } catch (x) {
    console.error('HUJJAT-TEKSHIR', x && x.message);
    return { statusCode: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }, body: 'Vaqtincha tekshirib bo‘lmadi, keyinroq urinib ko‘ring.' };
  }
};
