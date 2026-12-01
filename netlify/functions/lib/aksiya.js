// ===========================================================================
// AKSIYA BO'LIMI — QAYSI RAQAM "AKSIYA" HISOBLANADI (V210)
// ---------------------------------------------------------------------------
// MIJOZ SO'ROVI: "saytga eng arzon 99 000 so'mdan boshlab raqam bo'ladi,
// uni alohida Aksiya bo'limida qilishimiz kerak".
//
// QOIDA (ikkalasi ham ishlaydi):
//   1) AVTOMATIK — narxi admin panelda qo'yilgan chegaradan
//      (site_settings/general.aksiyaChegara) oshmaydigan har bir raqam.
//      Admin raqam qo'shganda hech narsa belgilashi shart emas.
//   2) QO'LDA — raqam hujjatida `aksiya: true` (admin panelidagi
//      "Aksiya bo'limida ko'rsatish" katagi). Qimmatroq raqamni ham
//      shu yo'l bilan Aksiyaga qo'yish mumkin.
//
// Aksiya raqamlari VIP katalogga, bosh sahifaga va VIP SEO sahifalariga
// ARALASHMAYDI — faqat o'z bo'limida turadi (mijoz tanlovi).
//
// Dollarda narxlangan raqam avtomatik qoidaga tushmaydi: uning narxini
// so'mdagi chegara bilan solishtirib bo'lmaydi.
//
// MUHIM: xuddi shu qoida brauzerda ham bor (assets/app.js → aksiyami).
// O'zgartirsangiz IKKALASINI ham yangilang.
// ===========================================================================

// Admin hali chegara qo'ymagan bo'lsa ishlatiladigan qiymat.
// 0 qo'yilsa — avtomatik qoida o'chadi, faqat qo'lda belgilanganlar qoladi.
const AKSIYA_STD = 1000000;

function chegaraniTozala(v) {
  if (v === 0 || v === '0') return 0;
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 0 ? n : AKSIYA_STD;
}

// Funksiya "issiq" turganda sozlama qayta-qayta o'qilmaydi.
let KESH = { at: 0, qiymat: null };
async function chegaraOl(db) {
  if (KESH.qiymat != null && Date.now() - KESH.at < 60000) return KESH.qiymat;
  let qiymat = AKSIYA_STD;
  try {
    const s = await db.collection('site_settings').doc('general').get();
    const d = s.exists ? (s.data() || {}) : {};
    if (d.aksiyaChegara !== undefined && d.aksiyaChegara !== null && d.aksiyaChegara !== '') {
      qiymat = chegaraniTozala(d.aksiyaChegara);
    }
  } catch (e) { /* sozlama o'qilmasa — standart qiymat */ }
  KESH = { at: Date.now(), qiymat };
  return qiymat;
}

const dollarmi = (n) => String((n && n.currency) || '').toUpperCase() === 'USD';

function aksiyami(n, chegara) {
  if (!n) return false;
  if (n.aksiya === true) return true;
  const narx = Number(n.price) || 0;
  return chegara > 0 && narx > 0 && narx <= chegara && !dollarmi(n);
}

module.exports = { AKSIYA_STD, chegaraOl, chegaraniTozala, aksiyami };
