// XAVFSIZLIK — MARKAZIY ADMIN TEKSHIRUVI.
//
// MUAMMO (ilgari): har bir funksiya faqat `admin.auth().verifyIdToken()`
// muvaffaqiyatli o'tishini tekshirar edi — bu FAQAT "bu odam Firebase
// loyihasida ro'yxatdan o'tgan, HAQIQIY hisobga ega" degani, "bu odam
// ADMIN" degani EMAS. Agar Firebase konsolida Email/Parol provayderida
// o'z-o'zini ro'yxatdan o'tkazish (self-signup) yoqilgan bo'lsa — bu
// odatiy standart holat — unda HAR KIM ochiq (maxfiy bo'lmagan) Firebase
// Web API kalitidan foydalanib o'ziga hisob ochib, shu tokenni yuborib,
// o'zini ADMIN sifatida tanitib qo'ya oladi. Natijada: butun mijozlar
// bazasi, operator login-parollari, kredit shartnomalari va h.k. — barchasi
// xavf ostida qoladi.
//
// YECHIM: endi token muvaffaqiyatli tekshirilishi YETARLI EMAS — token
// ichida Firebase Custom Claim sifatida `admin: true` borligi ham
// tekshiriladi. Bu claim FAQAT server tomonidan (Admin SDK orqali) —
// aynan shu loyihadagi admin-grant-role.js yoki admin-manage-admins.js
// funksiyasi orqali — beriladi, oddiy foydalanuvchi o'ziga o'zi bera
// olmaydi.
//
// "BOSHQARUV" (ko'p adminli) tizimi — qo'shimcha ikki qatlam:
//   1. superAdmin claim — FAQAT qo'lda, maxfiy kalit orqali
//      (admin-grant-role.js) beriladi. Bosh admin — HAMMASIGA ruxsatli.
//   2. perms claim — "Boshqaruv" bo'limidan yaratilgan sub-adminlarga
//      biriktiriladigan, bo'lim-bo'lim (masalan {numbers:1, orders:1})
//      ruxsatlar ro'yxati. Bu claim UMUMAN yo'q bo'lsa (eski, tizimdan
//      OLDIN yaratilgan admin hisoblar) — hech narsa buzilmasin deb,
//      TO'LIQ huquqli deb hisoblanadi (orqaga moslik).
//
// MUHIM: yangi bosh-admin hisobga bu huquqni berish uchun
// admin-grant-role.js fayldagi yo'riqnomaga qarang.

const admin = require('firebase-admin');
/* V276: tasdiqlangan kirish 7 kun amal qiladi (ilgari 24 soat — har kuni qayta tasdiq bezor qilardi) */
const TFA_MUDDAT = 7 * 86400;

/* TUZATISH (V105): Admin SDK SHU YERDA ishga tushiriladi.
   ------------------------------------------------------------------
   Ilgari har bir funksiya `admin.initializeApp(...)` ni O'ZI chaqirardi.
   Yangi funksiya yozilganda buni unutish juda oson — natijada
   `admin.auth()` "app/no-app" xatosini tashlardi va foydalanuvchi
   "Token yaroqsiz, muddati o'tgan yoki hisob to'xtatilgan (app/no-app)"
   degan CHALG'ITUVCHI xabarni ko'rardi (aslida token mutlaqo soz edi —
   server ulanmagan edi). Aynan shu "Kanal posti" bo'limida yuz berdi:
   admin-post-rasm.js `requireAdmin` ni chaqirardi, lekin SDK ishga
   tushirilmagan edi.

   Endi tekshiruvning O'ZI ulanishni ta'minlaydi, ya'ni `requireAdmin`
   ni chaqirgan har qanday funksiya avtomatik to'g'ri ishlaydi.
   `admin.apps.length` qalqoni bor — allaqachon ishga tushirilgan
   bo'lsa, ikkinchi marta ishga tushirilmaydi. */
let ULANISH_XATOSI = null;
if (!admin.apps.length) {
  /* try/catch: muhit o'zgaruvchilari yo'q yoki noto'g'ri bo'lsa
     `initializeApp` SHU YERDA, fayl yuklanayotganda xato tashlaydi va
     butun funksiya 500 bilan qulardi (foydalanuvchi "Server xatosi"dan
     boshqa hech narsa ko'rmasdi). Endi xato eslab qolinadi va
     `requireAdmin` uni TUSHUNARLI xabar bilan qaytaradi. */
  try {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n')
      })
    });
  } catch (e) {
    ULANISH_XATOSI = (e && e.message) || 'sabab noma\'lum';
  }
}

/**
 * event ichidan Firebase ID tokenni oladi, tekshiradi va uning
 * `admin: true` maxsus huquqiga (custom claim) ega ekanini tasdiqlaydi.
 * `opts.feature` berilsa — shu bo'limga (masalan 'watch', 'operators')
 * aniq ruxsati borligini ham tekshiradi (bosh admin va "perms" claim'i
 * umuman yo'q eski hisoblar avtomatik o'tadi).
 * Muvaffaqiyatli bo'lsa — dekodlangan tokenni (uid, email, ...) qaytaradi.
 * Aks holda xato tashlaydi (chaqiruvchi buni ushlab, 401/403 qaytarishi kerak).
 */
async function requireAdmin(event, opts) {
  if (ULANISH_XATOSI || !admin.apps.length) {
    /* Bu TOKEN muammosi EMAS — serverning Firebase'ga ulanishi sozlanmagan
       (FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY).
       Xabar aniq bo'lsin, aks holda admin bekorga parolini almashtiradi. */
    const err = new Error('Server Firebase\'ga ulanmagan \u2014 FIREBASE_* muhit '
      + 'o\'zgaruvchilarini tekshiring (Netlify \u2192 Site configuration \u2192 '
      + 'Environment variables)' + (ULANISH_XATOSI ? ': ' + ULANISH_XATOSI : ''));
    err.statusCode = 500;
    throw err;
  }

  const authHeader = event.headers.authorization || event.headers.Authorization || '';
  const idToken = authHeader.replace(/^Bearer\s+/i, '');
  if (!idToken) {
    const err = new Error("Token yo'q");
    err.statusCode = 401;
    throw err;
  }

  let decoded;
  try {
    // checkRevoked=true: agar bu hisobning tokenlari majburan bekor
    // qilingan bo'lsa (masalan "Boshqaruv" bo'limidan to'xtatilgan yoki
    // o'chirilgan bo'lsa — qarang: admin-manage-admins.js), ESKI (hali
    // muddati o'tmagan) token ham SHU ZAHOTIYOQ rad etiladi. Aks holda
    // to'xtatilgan admin o'zining eski (10 daqiqagacha yaroqli) tokeni
    // bilan ishlashda davom etishi mumkin bo'lardi.
    decoded = await admin.auth().verifyIdToken(idToken, true);
  } catch (e) {
    // TASHXIS UCHUN: xabar oxiriga HAQIQIY sabab kodi (masalan
    // "auth/id-token-expired", "app/invalid-credential" va h.k.) qavs
    // ichida qo'shiladi — aks holda "yaroqsiz" degan bitta umumiy xabar
    // orqasida chindan ham token eskirgani, admin panelga qaytadan
    // kirish kerakligi, yoki server konfiguratsiyasida (masalan noto'g'ri
    // FIREBASE_* muhit o'zgaruvchilari) xato borligini FARQLAB bo'lmaydi.
    const reason = (e && (e.code || e.message)) || "sabab noma'lum";
    const err = new Error("Token yaroqsiz, muddati o'tgan yoki hisob to'xtatilgan (" + reason + ")");
    err.statusCode = 401;
    throw err;
  }

  if (decoded.admin !== true) {
    const err = new Error('Bu hisobda admin huquqi yo\'q');
    err.statusCode = 403;
    throw err;
  }

  /* V260 — IKKI BOSQICHLI KIRISH (2FA).
     2FA yoqilgan hisobda (`tfaOn` claim) har bir YANGI kirish (Firebase
     `auth_time`) Authenticator kodi bilan tasdiqlanishi shart: server
     kod to'g'ri bo'lsa `tfa = auth_time` claim'ini yozadi. Parol
     o'g'irlansa ham — o'g'ri yangi kirish qiladi, uning `auth_time` i
     boshqacha bo'ladi va kodsiz HECH NARSA qila olmaydi.
     (Firestore qoidalari ham xuddi shu shartni tekshiradi.) */
  /* V262: tasdiqlangan seans ham 24 soatdan keyin yaroqsiz — o'g'irlangan
     uzoq muddatli seans bilan kirib bo'lmaydi (qayta kirish + qayta tasdiq). */
  /* V276: BIR NECHTA QURILMA. Ilgari tasdiqlangan seans bitta edi (`tfa`):
     telefondan kirib tasdiqlansa, kompyuterdagi seans "tasdiqlanmagan"
     bo'lib qolardi va panel "Authenticator kodini kiriting" deb to'xtardi.
     Endi tasdiqlangan seanslar RO'YXATI (`tfaL`, oxirgi 6 ta) saqlanadi —
     har bir qurilma o'z kirishini bir marta tasdiqlaydi va ishlayveradi.
     Yangi kirish (parol bilan) baribir Telegram tasdig'isiz ishlamaydi. */
  if (decoded.tfaOn === true && Date.now() / 1000 - Number(decoded.tfaAt || decoded.auth_time) > TFA_MUDDAT && !(opts && opts.tfaShartEmas)) {
    const err = new Error('Kirish tasdig‘i muddati tugadi (24 soat) — qayta tasdiqlang.');
    err.statusCode = 401;
    err.tfaKerak = true;
    throw err;
  }
  if (decoded.tfaOn === true && !seansTasdiqlangan(decoded) && !(opts && opts.tfaShartEmas)) {
    const err = new Error('Kirish tasdiqlanmagan — kirishni tasdiqlang (Telegram)');
    err.statusCode = 401;
    err.tfaKerak = true;
    throw err;
  }

  const isSuper = decoded.superAdmin === true;

  // Sub-admin profili "to'xtatilgan" (active:false) bo'lsa — token hali
  // texnik jihatdan yaroqli bo'lsa ham darhol rad etamiz. (Odatda
  // to'xtatishda revokeRefreshTokens ham chaqiriladi, lekin bu — qo'shimcha,
  // darhol ta'sir qiladigan xavfsizlik qatlami.)
  if (!isSuper) {
    try {
      const db = admin.firestore();
      const profSnap = await db.collection('admins').doc(decoded.uid).get();
      if (profSnap.exists && profSnap.data().active === false) {
        const err = new Error("Bu admin hisobi vaqtincha to'xtatilgan");
        err.statusCode = 403;
        throw err;
      }
    } catch (e) {
      if (e.statusCode) throw e;
      // Firestore o'qishda kutilmagan (masalan vaqtinchalik tarmoq) xato
      // bo'lsa ham davom etamiz — aks holda Firestore'dagi vaqtinchalik
      // nosozlik BARCHA adminlarni tizimdan chiqarib yuborgan bo'lardi.
    }
  }

  if (opts && opts.feature) {
    const hasAccess =
      isSuper ||
      decoded.perms === undefined ||               // eski admin — hammasiga ruxsat
      decoded.perms[opts.feature] === 1;
    if (!hasAccess) {
      const err = new Error("Bu bo'limga ruxsatingiz yo'q");
      err.statusCode = 403;
      throw err;
    }
  }

  return decoded;
}

/**
 * requireAdmin bilan bir xil, lekin qo'shimcha ravishda hisobda
 * superAdmin (ENG KATTA / bosh admin) huquqi borligini ham talab qiladi.
 * "Boshqaruv" bo'limi (admin qo'shish/o'chirish, ruxsatlarni boshqarish)
 * FAQAT shu tekshiruvdan o'tgan so'rovlarga ochiq.
 */
async function requireSuperAdmin(event) {
  const decoded = await requireAdmin(event);
  if (decoded.superAdmin !== true) {
    const err = new Error('Bu amal faqat bosh admin uchun');
    err.statusCode = 403;
    throw err;
  }
  return decoded;
}

/* V266: shu seans tasdiqlanganmi va tasdiq 24 soatdan eskirmaganmi.
   (Ilgari 24 soat KIRISH vaqtidan hisoblanardi — bir necha kun avval
   kirgan admin tasdiqlansa ham darhol "yopiq" bo'lib qolardi va panel
   saqlangan nusxaga o'tib, tugmalar ishlamay qolardi.) */
function tfaYangimi(decoded) {
  if (!decoded || decoded.tfaOn !== true) return true;
  if (!seansTasdiqlangan(decoded)) return false;
  return Date.now() / 1000 - Number(decoded.tfaAt || decoded.auth_time) <= TFA_MUDDAT;
}
/* V276: shu seans (auth_time) tasdiqlanganlar ro'yxatidami */
function seansTasdiqlangan(decoded) {
  const at = Number(decoded.auth_time);
  return Number(decoded.tfa) === at || (Array.isArray(decoded.tfaL) && decoded.tfaL.map(Number).includes(at));
}
/* V276: yangi tasdiq uchun claim'lar (eski seanslar saqlanadi, oxirgi 6 ta) */
function tasdiqClaim(eskiClaims, authTime) {
  const at = Number(authTime), eski = Array.isArray(eskiClaims && eskiClaims.tfaL) ? eskiClaims.tfaL.map(Number) : [];
  if (eskiClaims && eskiClaims.tfa) eski.push(Number(eskiClaims.tfa));
  const L = Array.from(new Set(eski.filter(x => x > 0 && x !== at))).sort((a, b) => a - b).slice(-11).concat([at]);   /* V304: 12 ta qurilma/seans */
  return { tfa: at, tfaL: L, tfaAt: Math.floor(Date.now() / 1000) };
}

module.exports = { tfaYangimi, seansTasdiqlangan, tasdiqClaim, TFA_MUDDAT, requireAdmin, requireSuperAdmin };
