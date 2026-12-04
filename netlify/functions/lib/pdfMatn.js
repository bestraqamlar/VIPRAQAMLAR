/* ==================================================================
   V278 — PDF MATNINI "TOZALASH" (barcha PDF'lar uchun umumiy)
   ------------------------------------------------------------------
   MUAMMO: PDF'larda standart shriftlar (Times/Helvetica) ishlatiladi —
   ular faqat lotin harflarini biladi. Manzil (yoki ism) kirillda
   yozilsa ("Андижон ш., ...") yoki o'zbekcha belgi (ʻ ʼ) bo'lsa, PDF'da
   tushunarsiz belgilar chiqardi: "A >C">C$CD" BD4<C = Dt0CÄ0...".
   Panelda (tahrirlashda) esa hammasi to'g'ri ko'rinardi.
   YECHIM: PDF'ga yozilayotgan HAR BIR matn avtomatik:
     * kirill → o'zbek lotin (Андижон → Andijon, Ғ → G', Ў → O', Ш → Sh)
     * ʻ ʼ ‘ ’ ` → '   ·   № → No.   ·   uzun tire → -
     * shriftda yo'q qolgan belgilar olib tashlanadi (axlat chiqmaydi)
   Bazadagi ma'lumot O'ZGARMAYDI — faqat PDF'dagi ko'rinish.
   ================================================================== */
const KIR = {
  'А':'A','Б':'B','В':'V','Г':'G','Д':'D','Е':'E','Ё':'Yo','Ж':'J','З':'Z','И':'I','Й':'Y','К':'K','Л':'L','М':'M','Н':'N','О':'O','П':'P','Р':'R','С':'S','Т':'T','У':'U','Ф':'F','Х':'X','Ц':'Ts','Ч':'Ch','Ш':'Sh','Щ':'Sh','Ъ':"'",'Ы':'I','Ь':'','Э':'E','Ю':'Yu','Я':'Ya',
  'Ў':"O'",'Қ':'Q','Ғ':"G'",'Ҳ':'H','Ң':'Ng','Ә':'A','Ө':'O','Ү':'U','Ұ':'U','І':'I','Ї':'Yi','Є':'Ye','Ґ':'G'
};
Object.keys(KIR).forEach(k => { const v = KIR[k]; KIR[k.toLowerCase()] = v.toLowerCase(); });
const UNLI = /[AEIOUaeiouАЕЁИОУЭЮЯЎаеёиоуэюяў'ʼʻ’‘\s-]/;

function lotin(s) {
  const t = String(s == null ? '' : s);
  if (!/[Ѐ-ӿ]/.test(t)) return t;
  let r = '';
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    /* "Е" so'z boshida yoki unlidan keyin — "Ye" (Ербек → Yerbek, Шавкиев) */
    if ((c === 'Е' || c === 'е') && (i === 0 || UNLI.test(t[i - 1]) || !/[Ѐ-ӿA-Za-z]/.test(t[i - 1]))) {
      r += c === 'Е' ? (t[i + 1] && t[i + 1] === t[i + 1].toUpperCase() && /[Ѐ-ӿ]/.test(t[i + 1]) ? 'YE' : 'Ye') : 'ye'; continue;
    }
    if (KIR[c] !== undefined) {
      let v = KIR[c];
      /* butunlay katta harfli so'zda "SH", "CH" ham katta bo'lsin */
      if (v.length > 1 && c === c.toUpperCase() && t[i + 1] && /[Ѐ-ӿ]/.test(t[i + 1]) && t[i + 1] === t[i + 1].toUpperCase()) v = v.toUpperCase();
      r += v;
    } else r += c;
  }
  return r;
}
function tozala(s) {
  return lotin(s)
    .replace(/[ʻʼ′´`‛]/g, "'").replace(/№/g, 'No.').replace(/[−‒]/g, '-')
    /* WinAnsi (standart shrift) da bor belgilar qoladi (« » “ ” ‘ ’ – — • …), qolgani olib tashlanadi */
    .replace(/[^\x09\x0A\x0D\x20-\x7E -ÿ‘’“”„–—•…€]/g, '');
}
/* PDFKit hujjatiga ulash: text / widthOfString / heightOfString matni avtomatik tozalanadi */
function kiyin(doc) {
  if (!doc || doc.__pdfMatn) return doc;
  doc.__pdfMatn = true;
  ['text', 'widthOfString', 'heightOfString'].forEach(m => {
    const asl = doc[m];
    if (typeof asl !== 'function') return;
    doc[m] = function (matn, ...q) { return asl.call(this, (typeof matn === 'string' || typeof matn === 'number') ? tozala(matn) : matn, ...q); };
  });
  return doc;
}
module.exports = { lotin, tozala, kiyin };
