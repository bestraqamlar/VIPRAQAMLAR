/* ==================================================================
   V260 — ADMINLAR UCHUN IKKI BOSQICHLI KIRISH (2FA, Authenticator)
   ------------------------------------------------------------------
   Amallar (hammasi admin tokeni bilan):
     holat     — 2FA yoqilganmi, shu kirish tasdiqlanganmi
     boshla    — yangi maxfiy kalit + QR (hali yoqilmaydi)
     yoqish    {kod}  — QR skanerlangach birinchi kod → 2FA yoqiladi
     tasdiq    {kod}  — har bir yangi kirishda kod → shu kirish ochiladi
     ochirish  {kod}  — 2FA ni o'chirish (amaldagi kod bilan)
     tiklash   {uid}  — FAQAT bosh admin: telefonini yo'qotgan adminning
                        2FA sini o'chiradi (u keyin qayta yoqadi)
     royxat          — FAQAT bosh admin: kimda 2FA yoqilgan

   XAVFSIZLIK:
     * maxfiy kalit `admin_2fa` kolleksiyasida, SHIFRLANGAN (AES-256-GCM,
       kalit — server muhitidan; bazani o'qigan odam ham ocholmaydi);
       kolleksiya firestore.rules da YO'Q — brauzerdan umuman yopiq;
     * noto'g'ri kod: 15 daqiqada 5 marta → 15 daqiqa qulf;
     * bir kod ikki marta ishlatilmaydi (oxirgi qadam eslab qolinadi);
     * claim'lar ALMASHTIRILMAYDI — mavjudlariga qo'shiladi.
   ================================================================== */
const admin = require('firebase-admin');
const crypto = require('crypto');
const { requireAdmin } = require('./lib/adminAuth');
const T = require('./lib/totp');
const J = require('./lib/jurnal');

const H = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const javob = (kod, o) => ({ statusCode: kod, headers: H, body: JSON.stringify(o) });
const KOL = 'admin_2fa';
const XATO_MAX = 5, QULF_MS = 15 * 60000;

function kalit() {
  const s = process.env.TFA_KALIT || ('tfa|' + (process.env.FIREBASE_PRIVATE_KEY || '') + '|' + (process.env.FIREBASE_PROJECT_ID || ''));
  return crypto.createHash('sha256').update(s).digest();
}
function shifrla(matn) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', kalit(), iv);
  const x = Buffer.concat([c.update(matn, 'utf8'), c.final()]);
  return [iv.toString('base64'), c.getAuthTag().toString('base64'), x.toString('base64')].join('.');
}
function och(s) {
  try {
    const [iv, tag, x] = String(s || '').split('.').map(v => Buffer.from(v, 'base64'));
    const d = crypto.createDecipheriv('aes-256-gcm', kalit(), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(x), d.final()]).toString('utf8');
  } catch (e) { return ''; }
}

async function majburiymi(db) {
  try { const s = await db.collection('sys_config').doc('kirish_tasdiq').get(); return !!(s.exists && s.data().majburiy); } catch (e) { return false; }
}
async function claimQosh(uid, qosh, olib) {
  const u = await admin.auth().getUser(uid);
  const c = Object.assign({}, u.customClaims || {}, qosh || {});
  (olib || []).forEach(k => { delete c[k]; });
  await admin.auth().setCustomUserClaims(uid, c);
}

/* Noto'g'ri urinishlar hisobi. true — qulflangan. */
async function qulfmi(ref, d) {
  return (d.qulfGacha || 0) > Date.now();
}
async function xatoYoz(ref, d) {
  const hozir = Date.now();
  const yangi = (d.xatoBosh && hozir - d.xatoBosh < QULF_MS) ? (d.xatoSoni || 0) + 1 : 1;
  const patch = { xatoSoni: yangi, xatoBosh: yangi === 1 ? hozir : d.xatoBosh };
  if (yangi >= XATO_MAX) { patch.qulfGacha = hozir + QULF_MS; patch.xatoSoni = 0; patch.xatoBosh = 0; }
  await ref.set(patch, { merge: true });
  return Math.max(0, XATO_MAX - yangi);
}

/* Kodni tekshiradi (shifrlangan kalit bilan), takrorni to'sadi */
async function kodTekshir(ref, d, kod, maydon) {
  if (await qulfmi(ref, d)) {
    const daq = Math.ceil(((d.qulfGacha || 0) - Date.now()) / 60000);
    return { ok: false, kod: 429, xato: "Ko'p noto'g'ri urinish. " + daq + " daqiqadan keyin qayta urining." };
  }
  const sir = och(d[maydon]);
  const q = T.tekshir(sir, kod);
  if (q < 0 || (d.oxirgiQadam && q <= d.oxirgiQadam)) {
    const qoldi = await xatoYoz(ref, d);
    return { ok: false, kod: 400, xato: q >= 0 ? 'Bu kod allaqachon ishlatilgan. Keyingi kodni kuting.' : "Kod noto'g'ri. Yana " + qoldi + " ta urinish qoldi." };
  }
  await ref.set({ oxirgiQadam: q, xatoSoni: 0, xatoBosh: 0, qulfGacha: 0 }, { merge: true });
  return { ok: true };
}

exports.handler = async function (event) {
  if (event.httpMethod !== 'POST') return javob(405, { ok: false });
  let decoded;
  try { decoded = await requireAdmin(event, { tfaShartEmas: true }); }
  catch (err) { return javob(err.statusCode || 401, { ok: false, error: err.message }); }

  let b = {};
  try { b = JSON.parse(event.body || '{}'); } catch (e) {}
  const db = admin.firestore();
  const ref = db.collection(KOL).doc(decoded.uid);
  const amal = String(b.action || '');

  try {
    const snap = await ref.get();
    const d = snap.exists ? (snap.data() || {}) : {};
    const yoqilgan = decoded.tfaOn === true && !!d.sir;
    const shuKirishOk = require('./lib/adminAuth').tfaYangimi(decoded);

    if (amal === 'holat') return javob(200, { ok: true, yoqilgan, tasdiqlangan: shuKirishOk });

    /* Yoqilgan 2FA bilan, lekin shu kirish tasdiqlanmagan holatda
       faqat 'tasdiq' ruxsat — boshqa hech narsa. */
    if (!shuKirishOk && amal !== 'tasdiq') return javob(401, { ok: false, error: 'Avval Authenticator kodini kiriting', tfaKerak: true });

    if (amal === 'boshla') {
      if (yoqilgan) return javob(400, { ok: false, error: '2FA allaqachon yoqilgan' });
      const sir = T.yangiSir();
      await ref.set({ kutish: shifrla(sir), kutishAt: Date.now() }, { merge: true });
      const uri = T.otpauth(sir, decoded.email || decoded.uid);
      let qr = '';
      try { qr = await require('qrcode').toDataURL(uri, { margin: 1, width: 240 }); } catch (e) {}
      return javob(200, { ok: true, sir: sir.replace(/(.{4})/g, '$1 ').trim(), uri, qr });
    }

    if (amal === 'yoqish') {
      if (yoqilgan) return javob(400, { ok: false, error: '2FA allaqachon yoqilgan' });
      if (!d.kutish || Date.now() - (d.kutishAt || 0) > 30 * 60000) return javob(400, { ok: false, error: "QR eskirgan. Qaytadan \"Yoqish\" ni bosing." });
      const r = await kodTekshir(ref, d, b.kod, 'kutish');
      if (!r.ok) return javob(r.kod, { ok: false, error: r.xato });
      await ref.set({ sir: d.kutish, kutish: admin.firestore.FieldValue.delete(), yoqilganAt: Date.now(), email: decoded.email || '' }, { merge: true });
      await claimQosh(decoded.uid, Object.assign({ tfaOn: true }, require('./lib/adminAuth').tasdiqClaim((await admin.auth().getUser(decoded.uid)).customClaims, decoded.auth_time)));
      await J.yoz(decoded, { bolim: 'admins', amal: 'ruxsat', obyekt: decoded.email || decoded.uid, matn: '2FA (ikki bosqichli kirish) yoqildi' });
      return javob(200, { ok: true, yangilash: true });
    }

    if (amal === 'tasdiq') {
      if (!d.sir) return javob(400, { ok: false, error: 'Authenticator yoqilmagan — Telegram orqali tasdiqlang' });
      if (shuKirishOk) return javob(200, { ok: true });
      const r = await kodTekshir(ref, d, b.kod, 'sir');
      if (!r.ok) return javob(r.kod, { ok: false, error: r.xato });
      await claimQosh(decoded.uid, require('./lib/adminAuth').tasdiqClaim((await admin.auth().getUser(decoded.uid)).customClaims, decoded.auth_time));
      return javob(200, { ok: true, yangilash: true });
    }

    if (amal === 'ochirish') {
      if (!yoqilgan) return javob(200, { ok: true });
      const r = await kodTekshir(ref, d, b.kod, 'sir');
      if (!r.ok) return javob(r.kod, { ok: false, error: r.xato });
      await ref.delete();
      /* V262: Telegram tasdig'i majburiy bo'lsa — tfaOn qoladi (faqat Authenticator o'chadi) */
      if (!(await majburiymi(db))) await claimQosh(decoded.uid, null, ['tfaOn', 'tfa', 'tfaL']);
      await J.yoz(decoded, { bolim: 'admins', amal: 'ruxsat', obyekt: decoded.email || decoded.uid, matn: '2FA o‘chirildi' });
      return javob(200, { ok: true, yangilash: true });
    }

    if (amal === 'tiklash' || amal === 'royxat') {
      if (decoded.superAdmin !== true) return javob(403, { ok: false, error: 'Faqat bosh admin' });
      if (amal === 'royxat') {
        const s = await db.collection(KOL).get();
        return javob(200, { ok: true, yoqilganlar: s.docs.filter(x => (x.data() || {}).sir).map(x => ({ uid: x.id, email: x.data().email || '', at: x.data().yoqilganAt || 0 })) });
      }
      const uid = String(b.uid || '').slice(0, 128);
      if (!uid || uid === decoded.uid) return javob(400, { ok: false, error: "O'zingizniki uchun \"O'chirish\" dan foydalaning" });
      await db.collection(KOL).doc(uid).delete();
      await claimQosh(uid, null, (await majburiymi(db)) ? ['tfa', 'tfaL'] : ['tfaOn', 'tfa', 'tfaL']);
      await admin.auth().revokeRefreshTokens(uid);
      await J.yoz(decoded, { bolim: 'admins', amal: 'ruxsat', obyekt: uid, matn: 'Adminning 2FA si bosh admin tomonidan tiklandi (o‘chirildi)' });
      return javob(200, { ok: true });
    }

    return javob(400, { ok: false, error: "Noma'lum amal" });
  } catch (err) {
    console.error('ADMIN-2FA XATOSI:', err && err.message);
    return javob(500, { ok: false, error: err.message });
  }
};
