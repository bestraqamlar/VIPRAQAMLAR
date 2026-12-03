/* ==================================================================
   V241 — ADMIN JURNALI
     action 'yoz' — panel (brauzer) o'zi bajargan o'zgarishlarni yozadi
                    (raqam o'chirish, buyurtma holati, narx, sozlama...).
                    KIM — so'rovdan emas, TEKSHIRILGAN tokendan olinadi:
                    bir admin boshqasining nomidan yozuv qo'sha olmaydi.
     action 'ol'  — jurnalni o'qish. FAQAT BOSH ADMIN.
                    Filtr: kim (uid), bolim, amal, qidiruv, dan/gacha,
                    sahifalash (oldin = oxirgi yozuv vaqti).
   Yozuvlarni hech kim (bosh admin ham) o'zgartira yoki o'chira olmaydi.
   ================================================================== */
const admin = require('firebase-admin');
const { requireAdmin } = require('./lib/adminAuth');
const J = require('./lib/jurnal');

const H = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const javob = (kod, o) => ({ statusCode: kod, headers: H, body: JSON.stringify(o) });

async function adminlarXaritasi(db) {
  const x = {};
  try {
    const s = await db.collection('admins').get();
    s.docs.forEach(d => { const a = d.data(); x[d.id] = { ism: a.name || '', login: a.loginHandle || '' }; });
  } catch (e) {}
  return x;
}

async function ol(db, body) {
  const kim = String(body.kim || '').slice(0, 128);
  const bolim = J.BOLIMLAR.includes(body.bolim) ? body.bolim : '';
  const amal = J.AMALLAR.includes(body.amal) ? body.amal : '';
  const q = String(body.q || '').toLowerCase().trim().slice(0, 60);
  const dan = Number(body.dan) || 0;
  let oldin = Number(body.oldin) || 0;
  const kerak = Math.min(Math.max(Number(body.limit) || 80, 10), 200);
  const filtr = kim || bolim || amal || q;

  /* Bitta maydon bo'yicha tartiblash (at) — qo'shimcha indeks talab
     qilinmaydi. Filtr xotirada qo'llanadi; ko'p bo'lsa bir necha
     bo'lak o'qiladi (eng ko'pi 2000 yozuv). */
  const natija = [];
  let korildi = 0, oxiri = false;
  while (natija.length < kerak && korildi < 2000) {
    let so = db.collection(J.KOL).orderBy('at', 'desc');
    if (oldin) so = so.where('at', '<', oldin);
    if (dan) so = so.where('at', '>=', dan);
    const bolak = filtr ? 300 : kerak - natija.length;
    const snap = await so.limit(bolak).get();
    korildi += snap.size;
    for (const d of snap.docs) {
      const y = Object.assign({ id: d.id }, d.data());
      oldin = y.at;
      if (kim && y.uid !== kim) continue;
      if (bolim && y.bolim !== bolim) continue;
      if (amal && y.amal !== amal) continue;
      if (q) {
        const m = [y.matn, y.obyekt, y.email, (y.royxat || []).join(' '), (y.ozgarish || []).map(o => o.m + ' ' + o.e + ' ' + o.y).join(' ')].join(' ').toLowerCase();
        if (!m.includes(q)) continue;
      }
      natija.push(y);
      if (natija.length >= kerak) break;
    }
    if (snap.size < bolak) { oxiri = true; break; }
  }
  return { yozuvlar: natija, keyingi: oxiri ? 0 : oldin, adminlar: await adminlarXaritasi(db) };
}

exports.handler = async function (event) {
  if (event.httpMethod !== 'POST') return javob(405, { ok: false });
  let decoded;
  try { decoded = await requireAdmin(event); }
  catch (err) { return javob(err.statusCode || 401, { ok: false, error: err.message }); }

  let body = {};
  try { body = JSON.parse(event.body || '{}'); } catch (e) {}
  const db = admin.firestore();

  try {
    if (body.action === 'yoz') {
      const list = (Array.isArray(body.yozuvlar) ? body.yozuvlar : []).slice(0, 50);
      await Promise.all(list.map(y => J.yoz(decoded, y, 'panel')));
      return javob(200, { ok: true, soni: list.length });
    }
    if (body.action === 'ol') {
      if (decoded.superAdmin !== true) return javob(403, { ok: false, error: 'Jurnalni faqat bosh admin ko‘ra oladi' });
      return javob(200, Object.assign({ ok: true }, await ol(db, body)));
    }
    return javob(400, { ok: false, error: "Noma'lum amal" });
  } catch (err) {
    console.error('ADMIN-JURNAL XATOSI:', err);
    return javob(500, { ok: false, error: err.message });
  }
};
