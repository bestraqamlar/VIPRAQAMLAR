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
const UMR = 10 * 60000;   /* V275: oyna ochiq turganda yuklab olish/chop etish ham ishlasin */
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
/* V275: PDF'NI SAYT LOGOSI BILAN OCHISH.
   Muammo: PDF to'g'ridan-to'g'ri ochilganda brauzer yorlig'ida PDF
   dasturining (Adobe/Chrome) belgisi chiqardi — bizning sayt emasdek.
   Endi havola avval kichik sahifa ochadi: yorliqda VIP RAQAMLAR logosi
   va nomi, tepada "Yuklab olish" / "Chop etish", ichida PDF.
   Telefonda (u yerda PDF iframe ichida ko'rinmaydi) — to'g'ridan PDF. */
function pdfOyna(sarlavha) {
  const t = String(sarlavha || 'Hujjat').replace(/[<>&"']/g, '');
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' },
    body: '<!doctype html><html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>' + t + ' — VIP RAQAMLAR</title>' +
      '<link rel="icon" href="/assets/logo-circle.png"><link rel="apple-touch-icon" href="/assets/icon-512.png"><meta name="theme-color" content="#0B1224">' +
      '<style>*{box-sizing:border-box}html,body{margin:0;height:100%;background:#0B1224;color:#E4ECFB;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}' +
      '.bar{height:58px;display:flex;align-items:center;gap:12px;padding:0 16px;background:linear-gradient(90deg,#111A33,#0B1224);border-bottom:1px solid #1E2A47}' +
      '.bar img{width:34px;height:34px;border-radius:50%}.bar b{font-size:15px;letter-spacing:.01em}.bar small{display:block;color:#98A2B3;font-size:12px;font-weight:500}' +
      '.sp{flex:1}.bar a,.bar button{height:38px;padding:0 14px;border-radius:10px;border:1px solid #2A3A60;background:#16213F;color:#E4ECFB;font:600 13px/1 inherit;text-decoration:none;cursor:pointer;display:inline-flex;align-items:center}' +
      '.bar a.k{background:#4F7DFF;border-color:#4F7DFF;color:#fff}iframe{display:block;width:100%;height:calc(100% - 58px);border:0;background:#525659}' +
      '@media(max-width:560px){.bar small{display:none}.bar a,.bar button{padding:0 10px}}</style></head><body>' +
      '<div class="bar"><img src="/assets/logo-circle.png" alt=""><div><b>VIP RAQAMLAR</b><small>' + t + '</small></div><span class="sp"></span>' +
      '<button type="button" id="ch">Chop etish</button><a class="k" id="yu" href="#">Yuklab olish</a></div>' +
      '<iframe id="f" title="' + t + '"></iframe>' +
      '<script>(function(){var q=location.search,r=q+(q?"&":"?")+"r=1";' +
      'if(/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)){location.replace(r);return;}' +
      'var f=document.getElementById("f");f.src=r;document.getElementById("yu").href=q+(q?"&":"?")+"y=1";' +
      'document.getElementById("ch").onclick=function(){try{f.contentWindow.focus();f.contentWindow.print();}catch(e){window.open(r,"_blank");}};})();</script>' +
      '</body></html>'
  };
}
module.exports = { yarat, tekshir, pdfJavob, pdfOyna, xatoSahifa, UMR };
