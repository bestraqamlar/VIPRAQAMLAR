/* ==================================================================
   V262 — KIRISH TASDIG'I (Telegram) — panel bilan aloqa
   ------------------------------------------------------------------
   Amallar (admin tokeni bilan; tasdiqlanmagan seans ham chaqira oladi):
     sorov            — Telegram'ga "kirishga urinish" xabari (ID qaytadi)
     tekshir {id}     — bosh admin bosdimi? ✅ bo'lsa SHU seans ochiladi
     kod {id, kod}    — Telegramdagi 6 xonali kod bilan ochish
     siyosat          — FAQAT bosh admin: hamma adminlar uchun majburiy
                        qilish / o'chirish ({yoq:true|false}), holatini olish
   Lib: lib/kirishTasdiq.js (xavfsizlik izohi o'sha yerda).

   FAVQULODDA (Telegram ishlamay qolsa): Netlify muhitiga
   KIRISH_TASDIQ_OCHIQ=1 qo'yilsa — tasdiq vaqtincha so'ralmaydi.
   Buni faqat Netlify hisobiga kira oladigan odam qila oladi.
   ================================================================== */
const admin = require('firebase-admin');
const { requireAdmin } = require('./lib/adminAuth');
const K = require('./lib/kirishTasdiq');
const J = require('./lib/jurnal');

const H = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const javob = (kod, o) => ({ statusCode: kod, headers: H, body: JSON.stringify(o) });
const SIYOSAT = () => admin.firestore().collection('sys_config').doc('kirish_tasdiq');

async function claimQosh(uid, qosh, olib) {
  const u = await admin.auth().getUser(uid);
  const c = Object.assign({}, u.customClaims || {}, qosh || {});
  (olib || []).forEach(k => { delete c[k]; });
  await admin.auth().setCustomUserClaims(uid, c);
}
async function ochish(decoded) { const u = await admin.auth().getUser(decoded.uid); await claimQosh(decoded.uid, require('./lib/adminAuth').tasdiqClaim(u.customClaims, decoded.auth_time)); }

async function hammaAdminlar() {
  const r = []; let sahifa;
  do {
    const l = await admin.auth().listUsers(1000, sahifa);
    l.users.forEach(u => { if (u.customClaims && u.customClaims.admin === true) r.push(u); });
    sahifa = l.pageToken;
  } while (sahifa);
  return r;
}

exports.handler = async function (event) {
  if (event.httpMethod !== 'POST') return javob(405, { ok: false });
  let decoded;
  try { decoded = await requireAdmin(event, { tfaShartEmas: true }); }
  catch (err) { return javob(err.statusCode || 401, { ok: false, error: err.message }); }
  let b = {}; try { b = JSON.parse(event.body || '{}'); } catch (e) {}
  const db = admin.firestore();
  const ochiq = require('./lib/adminAuth').tfaYangimi(decoded);

  try {
    if (b.action === 'sorov') {
      if (ochiq) return javob(200, { ok: true, ochiq: true });
      const t2 = await db.collection('admin_2fa').doc(decoded.uid).get().catch(() => null);
      const authenticator = !!(t2 && t2.exists && (t2.data() || {}).sir);
      if (process.env.KIRISH_TASDIQ_OCHIQ === '1') {
        await ochish(decoded);
        await J.yoz(decoded, { bolim: 'admins', amal: 'ruxsat', obyekt: decoded.email || decoded.uid, matn: 'Kirish tasdiqsiz ochildi (KIRISH_TASDIQ_OCHIQ=1)' });
        return javob(200, { ok: true, ochiq: true, yangilash: true });
      }
      if (!K.tgSozlangan()) {
        if (authenticator) return javob(200, { ok: true, telegram: false, authenticator: true });
        /* Telegram ham, Authenticator ham yo'q — qulflab qo'ymaymiz */
        await ochish(decoded);
        await J.yoz(decoded, { bolim: 'admins', amal: 'ruxsat', obyekt: decoded.email || decoded.uid, matn: 'Telegram sozlanmagan — kirish tasdiqsiz ochildi' });
        return javob(200, { ok: true, ochiq: true, yangilash: true });
      }
      let ism = '';
      try { const a = await db.collection('admins').doc(decoded.uid).get(); if (a.exists) ism = (a.data() || {}).name || ''; } catch (e) {}
      const r = await K.sorovYarat(db, admin, decoded, event, ism);
      return javob(200, { ok: true, id: r.id, gacha: r.gacha, telegram: true, yuborildi: r.yuborildi !== false, authenticator });
    }

    if (b.action === 'tekshir' || b.action === 'kod') {
      const id = String(b.id || '');
      if (!/^[A-Za-z0-9]{20,40}$/.test(id)) return javob(400, { ok: false, error: 'Noto‘g‘ri so‘rov' });
      const ref = db.collection(K.KOL).doc(id);
      const s = await ref.get();
      if (!s.exists) return javob(404, { ok: false, error: 'So‘rov topilmadi' });
      const d = s.data() || {};
      /* FAQAT shu seans: boshqa kirish (boshqa auth_time) bu ruxsatdan foydalana olmaydi */
      if (d.uid !== decoded.uid || Number(d.authTime) !== Number(decoded.auth_time)) return javob(403, { ok: false, error: 'Bu so‘rov sizniki emas' });

      if (b.action === 'kod' && d.holat === 'kutish') {
        if (Date.now() > d.gacha) { await ref.set({ holat: 'eskirdi' }, { merge: true }); return javob(200, { ok: true, holat: 'eskirdi' }); }
        const kod = String(b.kod || '').replace(/\D/g, '');
        if (kod.length !== 6 || K.xesh(id, kod) !== d.kodXesh) {
          const xato = (d.xato || 0) + 1;
          await ref.set(xato >= K.KOD_XATO_MAX ? { xato, holat: 'yopildi' } : { xato }, { merge: true });
          if (xato >= K.KOD_XATO_MAX) { await K.xabarniYangila(d, '⛔ 5 marta noto‘g‘ri kod — so‘rov yopildi'); return javob(200, { ok: true, holat: 'yopildi' }); }
          return javob(400, { ok: false, error: "Kod noto'g'ri. Yana " + (K.KOD_XATO_MAX - xato) + ' ta urinish qoldi.' });
        }
        await ref.set({ holat: 'ok', hal: Date.now(), halIsm: 'kod orqali' }, { merge: true });
        await K.xabarniYangila(d, '✅ Kod bilan kirildi');
        d.holat = 'ok'; d.hal = Date.now();
      }
      if (d.holat === 'kutish' && Date.now() > d.gacha) { await ref.set({ holat: 'eskirdi' }, { merge: true }); await K.xabarniYangila(d, '⌛ Eskirdi'); return javob(200, { ok: true, holat: 'eskirdi' }); }
      if (d.holat === 'ok') {
        /* V266: eski (5 daqiqadan oldingi) ruxsat bilan seansni "yangilab"
           bo'lmaydi — har 24 soatda YANGI tasdiq kerak. */
        if (Date.now() - Number(d.hal || 0) > K.UMR) {
          /* V304: ✅ bosilganda claim serverda yozilgan — seans hozir ochiq bo'lsa
             panel ochiladi (muddat UZAYTIRILMAYDI); aks holda yangi tasdiq kerak */
          return javob(200, ochiq ? { ok: true, holat: 'ok', yangilash: true } : { ok: true, holat: 'eskirdi' });
        }
        await ochish(decoded);
        if (!d.ishlatildi) {
          await ref.set({ ishlatildi: Date.now() }, { merge: true });
          await J.yoz(decoded, { bolim: 'admins', amal: 'ruxsat', obyekt: decoded.email || decoded.uid, matn: 'Panelga kirish tasdiqlandi (' + (d.halIsm || 'Telegram') + ') · IP ' + (d.ip || '?') + (d.geo ? ' · ' + d.geo : '') });
        }
        return javob(200, { ok: true, holat: 'ok', yangilash: true });
      }
      if (d.holat === 'rad') {
        if (!d.chiqarildi) {
          await ref.set({ chiqarildi: Date.now() }, { merge: true });
          try { await admin.auth().revokeRefreshTokens(decoded.uid); } catch (e) {}
          await J.yoz(decoded, { bolim: 'admins', amal: 'ruxsat', obyekt: decoded.email || decoded.uid, matn: 'Kirish RAD ETILDI (' + (d.halIsm || '') + ') · IP ' + (d.ip || '?') + (d.geo ? ' · ' + d.geo : '') });
        }
        return javob(200, { ok: true, holat: 'rad' });
      }
      return javob(200, { ok: true, holat: d.holat, gacha: d.gacha });
    }

    if (b.action === 'siyosat') {
      if (decoded.superAdmin !== true) return javob(403, { ok: false, error: 'Faqat bosh admin' });
      if (!ochiq) return javob(401, { ok: false, error: 'Avval kirishni tasdiqlang' });
      if (typeof b.yoq !== 'boolean') {
        const s = await SIYOSAT().get();
        return javob(200, { ok: true, yoqilgan: !!(s.exists && s.data().majburiy), telegram: K.tgSozlangan() });
      }
      if (b.yoq && !K.tgSozlangan()) return javob(400, { ok: false, error: 'Avval Netlify’da TELEGRAM_BOT_TOKEN va TELEGRAM_CHAT_ID sozlang' });
      const adminlar = await hammaAdminlar();
      const t2 = await db.collection('admin_2fa').get();
      const authOn = new Set(t2.docs.filter(x => (x.data() || {}).sir).map(x => x.id));
      for (const u of adminlar) {
        if (b.yoq) {
          /* o'zini qulflab qo'ymasin: shu seansi darhol tasdiqlangan */
          await claimQosh(u.uid, u.uid === decoded.uid ? Object.assign({ tfaOn: true }, require('./lib/adminAuth').tasdiqClaim(u.customClaims, decoded.auth_time)) : { tfaOn: true });
        } else if (!authOn.has(u.uid)) {
          await claimQosh(u.uid, null, ['tfaOn', 'tfa', 'tfaL']);
        }
      }
      await SIYOSAT().set({ majburiy: b.yoq, at: Date.now(), kim: decoded.email || decoded.uid }, { merge: true });
      await J.yoz(decoded, { bolim: 'admins', amal: 'ruxsat', obyekt: 'Barcha adminlar', matn: 'Telegram orqali kirish tasdig‘i ' + (b.yoq ? 'YOQILDI' : 'o‘chirildi') + ' (' + adminlar.length + ' ta admin)' });
      return javob(200, { ok: true, yoqilgan: b.yoq, soni: adminlar.length, yangilash: true });
    }
    return javob(400, { ok: false, error: "Noma'lum amal" });
  } catch (err) {
    console.error('ADMIN-KIRISH XATOSI:', err && err.message);
    return javob(err.statusCode || 500, { ok: false, error: err.message });
  }
};
