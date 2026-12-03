/* ==================================================================
   V261 — PDF'NI ODDIY HAVOLA ORQALI YUKLASH (blob o'rniga)
   ------------------------------------------------------------------
   MUAMMO: panel PDF'ni brauzer xotirasida (blob:) yasab "yuklab
   olardi". Ba'zi kompyuterlarda (Chrome "qayerga saqlash" so'rasa,
   antivirus tekshirsa) yuklash "Failed" bo'lib, fayl ochilmasdi
   (ERR_FAILED).
   YECHIM: server 3 daqiqalik IMZOLANGAN havola beradi; brauzer PDF'ni
   oddiy fayl kabi oladi — yangi oynada ochiladi (ko'rish, chop etish,
   saqlash) yoki to'g'ridan-to'g'ri yuklanadi.
   Havola: kim (uid), qaysi hujjat, qachongacha — HMAC bilan imzolangan,
   o'zgartirib bo'lmaydi; muddati o'tsa ishlamaydi.
   ================================================================== */
const crypto = require('crypto');
const UMR = 3 * 60000;
function sir() {
  return crypto.createHash('sha256').update('pdfhavola|' + (process.env.KABINET_TOKEN_SECRET || '') + '|' + (process.env.FIREBASE_PRIVATE_KEY || '') + '|' + (process.env.FIREBASE_PROJECT_ID || '')).digest();
}
const b64u = (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function yarat(tur, id, decoded) {
  const p = { t: tur, id: String(id), u: decoded.uid, s: decoded.superAdmin === true ? 1 : 0, e: Date.now() + UMR };
  if (decoded.perms) p.p = decoded.perms;
  const j = b64u(JSON.stringify(p));
  return j + '.' + b64u(crypto.createHmac('sha256', sir()).update(j).digest()).slice(0, 32);
}
function tekshir(token, tur) {
  const [j, imzo] = String(token || '').split('.');
  if (!j || !imzo) return null;
  const kerak = b64u(crypto.createHmac('sha256', sir()).update(j).digest()).slice(0, 32);
  if (kerak.length !== imzo.length || !crypto.timingSafeEqual(Buffer.from(kerak), Buffer.from(imzo))) return null;
  let p; try { p = JSON.parse(Buffer.from(j.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')); } catch (e) { return null; }
  if (!p || p.t !== tur || !(p.e > Date.now())) return null;
  /* requireAdmin qaytaradigan obyektga o'xshash */
  return { id: p.id, decoded: { uid: p.u, superAdmin: p.s === 1, admin: true, perms: p.p } };
}
function pdfJavob(buf, nom, yuklash) {
  const toza = String(nom || 'hujjat.pdf').replace(/[^A-Za-z0-9._-]/g, '_');
  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': (yuklash ? 'attachment' : 'inline') + '; filename="' + toza + '"',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer'
    },
    body: buf.toString('base64'),
    isBase64Encoded: true
  };
}
const xatoSahifa = (matn) => ({ statusCode: 410, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  body: '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Havola eskirgan</title>' +
    '<body style="font-family:system-ui,sans-serif;background:#0B1224;color:#E4ECFB;display:grid;place-items:center;min-height:90vh;text-align:center">' +
    '<div><h2>' + matn + '</h2><p style="color:#98A2B3">Admin paneldan PDF tugmasini qayta bosing.</p></div></body>' });
module.exports = { yarat, tekshir, pdfJavob, xatoSahifa, UMR };
