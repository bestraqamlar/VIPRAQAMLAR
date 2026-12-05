/* ==================================================================
   V284 — RASMIY HUJJATLAR: TO'LOV KVITANSIYASI va TALABNOMA
   ------------------------------------------------------------------
   Bank/yuridik hujjat ko'rinishi:
     * himoya to'ri (gilosh) chegara, seriya va raqam, chiqish sanasi;
     * tomonlar bloklari (to'lov oluvchi / to'lovchi, kimdan / kimga);
     * summa RAQAM va SO'Z bilan (bank qoidasi);
     * elektron muhr (kvitansiya) yoki "M.O'." joyi (talabnoma);
     * QR kod — skaner qilinsa, saytda hujjatning HAQIQIYLIGI tekshiriladi
       (/h/<raqam>/<nazorat kodi> → hujjat-tekshir funksiyasi).
   Nazorat kodi — maxfiy kalit bilan HMAC; summa yoki sana o'zgartirilgan
   soxta nusxada kod mos kelmaydi.
   ================================================================== */
const PDFDocument = require('pdfkit');
const crypto = require('crypto');
const B = require('./contractPdf');
const PM = require('./pdfMatn');
let LOGO = null; try { LOGO = require('./logoVip'); } catch (e) {}

const C = { ink: '#10161F', body: '#2B3240', muted: '#667085', line: '#C9D0DA', hair: '#E3E7ED', soft: '#F5F7FA',
  navy: '#0B2A5B', green: '#0B7A43', greenSoft: '#EAF7F0', red: '#B42318', redSoft: '#FDF0EE', muhr: '#1B3FA0', gold: '#A57B1B' };
const W = 595.28, H = 841.89, M = 46, CW = W - 2 * M;
const TZ = 5 * 3600000;
const p2 = (n) => String(n).padStart(2, '0');
const sana = (ts) => { const d = new Date(Number(ts) + TZ); return p2(d.getUTCDate()) + '.' + p2(d.getUTCMonth() + 1) + '.' + d.getUTCFullYear(); };
const soat = (ts) => { const d = new Date(Number(ts) + TZ); return p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()); };
const OYLAR = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const sanaSoz = (ts) => { const d = new Date(Number(ts) + TZ); return d.getUTCFullYear() + '-yil ' + d.getUTCDate() + '-' + OYLAR[d.getUTCMonth()]; };
const son = (n) => Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const usdmi = (d) => String(d.currency || '').toUpperCase() === 'USD';
const pul = (n, d) => son(n) + (usdmi(d) ? ' AQSh dollari' : " so'm");
const summa = (p, d) => Number(p && p.amount) > 0 ? Number(p.amount) : (Number(d.monthlyPayment) || 0);
const vaqt = (v) => { if (!v) return 0; if (typeof v === 'number') return v; if (v.toMillis) return v.toMillis(); if (v._seconds) return v._seconds * 1000; const n = Date.parse(v); return isNaN(n) ? 0 : n; };
const niqob = (ism) => String(ism || '').split(/\s+/).filter(Boolean).slice(0, 2).map(s => s[0] + '***').join(' ');

/* ---------------- SUMMA SO'Z BILAN (o'zbek lotin) ---------------- */
const BIR = ['', 'bir', 'ikki', 'uch', "to'rt", 'besh', 'olti', 'yetti', 'sakkiz', "to'qqiz"];
const ON = ['', "o'n", 'yigirma', "o'ttiz", 'qirq', 'ellik', 'oltmish', 'yetmish', 'sakson', "to'qson"];
function uchlik(n) {
  const y = Math.floor(n / 100), o = Math.floor(n % 100 / 10), b = n % 10, r = [];
  if (y) r.push(BIR[y] + ' yuz');
  if (o) r.push(ON[o]);
  if (b) r.push(BIR[b]);
  return r.join(' ');
}
function sonSoz(n) {
  n = Math.round(Math.abs(Number(n) || 0));
  if (!n) return 'nol';
  const qism = [[1e9, 'milliard'], [1e6, 'million'], [1e3, 'ming'], [1, '']], r = [];
  for (const [b, nom] of qism) {
    const q = Math.floor(n / b) % 1000;
    if (q) r.push(uchlik(q) + (nom ? ' ' + nom : ''));
  }
  return r.join(' ').replace(/\s+/g, ' ').trim();
}
const pulSoz = (n, d) => { const s = sonSoz(n); return s.charAt(0).toUpperCase() + s.slice(1) + (usdmi(d) ? ' AQSh dollari' : " so'm"); };

/* ---------------- himoya va tekshiruv ---------------- */
function sir() { return process.env.CONTRACT_QR_SECRET || process.env.FIREBASE_PRIVATE_KEY || 'vip'; }
function nazoratKodi(s) { return crypto.createHmac('sha256', sir()).update('hujjat|' + s).digest('hex').slice(0, 10).toUpperCase(); }
const kvRaqam = (d, oy) => 'KV-' + String(d.contractId || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase() + '-' + p2(oy);
const tekshirHavola = (raqam, kod) => 'https://' + B.SELLER_SITE + '/h/' + encodeURIComponent(raqam) + '/' + kod;
function kvKodi(d, p) { return nazoratKodi(kvRaqam(d, p.month) + '|' + summa(p, d) + '|' + (vaqt(p.paidAt) || vaqt(p.dueDate))); }
function ogKodi(raqam, kechSum, at) { return nazoratKodi(raqam + '|' + Math.round(kechSum) + '|' + at); }

function yarat(chiz, info) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: 'A4', margin: M, bufferPages: true, info }); PM.kiyin(doc);
      const ch = []; doc.on('data', c => ch.push(c)); doc.on('end', () => resolve(Buffer.concat(ch))); doc.on('error', reject);
      chiz(doc); doc.end();
    } catch (e) { reject(e); }
  });
}

/* himoya to'ri — sahifa chetidagi to'lqinli chiziqlar (banknota/blanka uslubi) */
function gilosh(doc, x, y, w, h, rang) {
  doc.save();
  try { doc.opacity(0.32); } catch (e) {}
  doc.lineWidth(0.35).strokeColor(rang);
  for (let k = 0; k < 3; k++) {
    const yy = y + 3 + k * 2.2;
    doc.moveTo(x, yy);
    for (let t = 0; t <= w; t += 3) doc.lineTo(x + t, yy + Math.sin((t / 9) + k * 1.3) * 1.6);
    doc.stroke();
    const y2 = y + h - 3 - k * 2.2;
    doc.moveTo(x, y2);
    for (let t = 0; t <= w; t += 3) doc.lineTo(x + t, y2 + Math.sin((t / 9) + k * 1.3) * 1.6);
    doc.stroke();
  }
  try { doc.opacity(1); } catch (e) {}
  doc.restore();
  doc.lineWidth(1.2).strokeColor(rang).rect(x, y, w, h).stroke();
  doc.lineWidth(0.4).strokeColor(rang).rect(x + 4, y + 4, w - 8, h - 8).stroke();
}
function suvBelgi(doc, matn, rang) {
  doc.save();
  try { doc.opacity(0.045); } catch (e) {}
  doc.rotate(-32, { origin: [W / 2, H / 2] });
  doc.font('Helvetica-Bold').fontSize(74).fillColor(rang).text(matn, 0, H / 2 - 40, { width: W, align: 'center', lineBreak: false });
  doc.restore();
}
function halqaMatn(doc, matn, cx, cy, r, bosh, yon, o, oraliq) {
  doc.font('Helvetica-Bold').fontSize(o);
  const h = String(matn).split(''), en = h.map(x => doc.widthOfString(x) + oraliq), jami = en.reduce((a, b) => a + b, 0);
  let b = bosh - yon * (jami / r) / 2;
  h.forEach((x, i) => {
    const a = b + yon * (en[i] / r) / 2;
    doc.save(); doc.translate(cx + r * Math.cos(a), cy + r * Math.sin(a)); doc.rotate((a * 180 / Math.PI) + (yon > 0 ? 90 : -90));
    doc.text(x, -en[i] / 2, -o * 0.72, { lineBreak: false, width: en[i], align: 'center' }); doc.restore();
    b += yon * (en[i] / r);
  });
}
/* elektron muhr: tepada kompaniya, pastda hujjat turi, markazda holat */
function muhr(doc, cx, cy, r, rang, past, markaz, sanaM) {
  doc.save();
  try { doc.opacity(0.9); } catch (e) {}
  doc.translate(cx, cy); doc.rotate(-12); doc.translate(-cx, -cy);
  doc.lineWidth(2).strokeColor(rang).circle(cx, cy, r).stroke();
  doc.lineWidth(0.7).circle(cx, cy, r - 5).stroke();
  doc.lineWidth(0.6).circle(cx, cy, r - 17).stroke();
  doc.fillColor(rang);
  halqaMatn(doc, r >= 44 ? B.SELLER_NAME + ' * ' + B.SELLER_CITY.toUpperCase().replace(' SHAHRI', '') : B.SELLER_NAME, cx, cy, r - 11.5, -Math.PI / 2, 1, r >= 44 ? 6.4 : 6, 0.9);
  halqaMatn(doc, past, cx, cy, r - 11, Math.PI / 2, -1, 5, 0.6);
  /* markaziy yozuv ichki halqaga sig'sin */
  const ichki = 2 * (r - 17) - 6;
  let fo = 10; doc.font('Helvetica-Bold'); while (fo > 5 && doc.fontSize(fo).widthOfString(markaz) > ichki) fo -= 0.5;
  doc.fontSize(fo).text(markaz, cx - 40, cy - fo + 1, { width: 80, align: 'center', lineBreak: false });
  doc.font('Helvetica-Bold').fontSize(6.2).text(sanaM, cx - 40, cy + 3, { width: 80, align: 'center', lineBreak: false });
  try { doc.opacity(1); } catch (e) {}
  doc.restore();
}
/* Kompaniya blanka sarlavhasi */
function blanka(doc, rang, sarlavha, ostSarlavha) {
  doc.rect(0, 0, W, 5).fill(rang);
  if (LOGO && LOGO.rang) { try { doc.image(LOGO.rang, M, 40, { height: 40 }); } catch (e) {} }
  doc.font('Helvetica-Bold').fontSize(9.5).fillColor(C.ink).text(B.SELLER_NAME, W - M - 260, 41, { width: 260, align: 'right' });
  doc.font('Helvetica').fontSize(7.8).fillColor(C.muted)
    .text(B.SELLER_ADDRESS, W - M - 260, 54, { width: 260, align: 'right' })
    .text('Tel.: ' + B.SUPPORT_PHONE + '   ·   ' + B.SELLER_SITE, W - M - 260, 65, { width: 260, align: 'right' });
  doc.moveTo(M, 90).lineTo(W - M, 90).lineWidth(1.6).strokeColor(rang).stroke();
  doc.moveTo(M, 93).lineTo(W - M, 93).lineWidth(0.5).strokeColor(rang).stroke();
  doc.font('Helvetica-Bold').fontSize(17).fillColor(C.ink).text(sarlavha, M, 108, { width: CW, align: 'center', characterSpacing: 1.6 });
  if (ostSarlavha) doc.font('Helvetica').fontSize(9.5).fillColor(C.muted).text(ostSarlavha, M, doc.y + 2, { width: CW, align: 'center' });
  return doc.y + 14;
}
function rekvizit(doc, x, y, w, sarl, qatorlar, rang) {
  doc.rect(x, y, w, 18).fill(rang);
  doc.font('Helvetica-Bold').fontSize(8).fillColor('#FFFFFF').text(sarl, x + 10, y + 5.5, { characterSpacing: 1, lineBreak: false });
  let yy = y + 24;
  qatorlar.forEach(([l, v, q]) => {
    doc.font('Helvetica').fontSize(7.6).fillColor(C.muted).text(l, x + 10, yy, { width: w - 20 });
    doc.font(q ? 'Helvetica-Bold' : 'Helvetica').fontSize(9.4).fillColor(C.ink).text(v || '-', x + 10, doc.y + 1, { width: w - 20 });
    yy = doc.y + 6;
  });
  const h = yy - y + 2;
  doc.lineWidth(0.6).strokeColor(C.line).rect(x, y, w, h).stroke();
  return y + h;
}
function pastQator(doc, matn) {
  const r = doc.bufferedPageRange();
  for (let i = 0; i < r.count; i++) {
    doc.switchToPage(i); doc.page.margins.bottom = 0;
    doc.moveTo(M, H - 54).lineTo(W - M, H - 54).lineWidth(0.5).strokeColor(C.line).stroke();
    doc.font('Helvetica').fontSize(7).fillColor(C.muted).text(matn, M, H - 46, { width: CW - 60, lineBreak: false })
      .text((i + 1) + ' / ' + r.count, W - M - 60, H - 46, { width: 60, align: 'right', lineBreak: false });
  }
}

/* =================== TO'LOV KVITANSIYASI =================== */
function kvitansiya(d, oy) {
  const pays = (Array.isArray(d.payments) ? d.payments : []).slice().sort((a, b) => a.month - b.month);
  const p = pays.find(x => x.month === Number(oy));
  if (!p || p.status !== 'paid') { const e = new Error('Bu oy to‘lanmagan — kvitansiya yo‘q'); e.statusCode = 404; return Promise.reject(e); }
  const s = summa(p, d), pa = vaqt(p.paidAt) || vaqt(p.dueDate);
  const jami = pays.reduce((a, x) => a + summa(x, d), 0);
  const tolangan = pays.filter(x => x.status === 'paid').reduce((a, x) => a + summa(x, d), 0);
  const raqam = kvRaqam(d, p.month), kod = kvKodi(d, p);
  const qolgan = Math.max(0, jami - tolangan);
  return yarat((doc) => {
    suvBelgi(doc, "TO'LANDI", C.green);
    gilosh(doc, 22, 22, W - 44, H - 44, C.green);
    let y = blanka(doc, C.green, "TO'LOV KVITANSIYASI", "Bo'lib to'lash shartnomasi bo'yicha to'lov qabul qilinganligi to'g'risida");
    /* seriya / raqam / sana qatori */
    const kat = [['Seriya va raqam', raqam], ['Sana', sana(pa)], ['Vaqt (Toshkent)', soat(pa)], ['Shartnoma', 'No. ' + (d.contractId || '-')]];
    const kw = CW / 4;
    kat.forEach(([l, v], i) => {
      const x = M + i * kw;
      doc.rect(x, y, kw - 6, 40).fill(C.soft);
      doc.font('Helvetica').fontSize(7.4).fillColor(C.muted).text(l.toUpperCase(), x + 9, y + 8, { width: kw - 20, characterSpacing: 0.5 });
      doc.font('Helvetica-Bold').fontSize(10.5).fillColor(C.ink).text(v, x + 9, y + 21, { width: kw - 20, lineBreak: false });
    });
    y += 54;
    /* tomonlar */
    const half = (CW - 12) / 2;
    const y1 = rekvizit(doc, M, y, half, "TO'LOV OLUVCHI", [['Nomi', B.SELLER_NAME, true], ['Manzil', B.SELLER_ADDRESS], ['Aloqa', B.SUPPORT_PHONE + '  ·  ' + B.SELLER_SITE]], C.navy);
    const y2 = rekvizit(doc, M + half + 12, y, half, "TO'LOVCHI", [['F.I.Sh.', d.customerName || '-', true], ['Telefon', d.customerPhone || '-'], ['Raqam (shartnoma predmeti)', d.number || '-']], C.navy);
    y = Math.max(y1, y2) + 16;
    /* to'lov jadvali */
    const cols = [['No.', 30, 'center'], ["To'lov maqsadi", 245, 'left'], ["To'lov muddati", 90, 'center'], ['Summa', CW - 365, 'right']];
    doc.rect(M, y, CW, 22).fill(C.ink);
    let x = M; cols.forEach(([t, w, a]) => { doc.font('Helvetica-Bold').fontSize(8.4).fillColor('#FFFFFF').text(t, x + 8, y + 7, { width: w - 16, align: a }); x += w; });
    y += 22; x = M;
    const v = ['1', p.month + "-oy to'lovi" + (p.month === 1 ? " (boshlang'ich to'lov)" : '') + ' — shartnoma No. ' + (d.contractId || ''), sana(vaqt(p.dueDate)), pul(s, d)];
    cols.forEach(([t, w, a], i) => { doc.font(i === 3 ? 'Helvetica-Bold' : 'Helvetica').fontSize(9.4).fillColor(C.ink).text(v[i], x + 8, y + 8, { width: w - 16, align: a }); x += w; });
    y += 30;
    doc.moveTo(M, y).lineTo(W - M, y).lineWidth(0.6).strokeColor(C.line).stroke();
    doc.rect(M, y, CW, 26).fill(C.greenSoft);
    doc.font('Helvetica-Bold').fontSize(10.5).fillColor(C.green).text('JAMI QABUL QILINDI:', M + 10, y + 8).text(pul(s, d), M, y + 8, { width: CW - 10, align: 'right' });
    y += 34;
    doc.font('Helvetica').fontSize(8.6).fillColor(C.muted).text("Summa so'z bilan:", M, y);
    doc.font('Helvetica-Bold').fontSize(10).fillColor(C.ink).text(pulSoz(s, d), M + 84, y - 1, { width: CW - 84 });
    y = doc.y + 14;
    /* shartnoma holati */
    const hol = [["Shartnoma bo'yicha jami", pul(jami, d)], ["Jami to'langan", pul(tolangan, d) + '  (' + pays.filter(x => x.status === 'paid').length + ' / ' + pays.length + ' oy)'],
      ['Qolgan qarz', qolgan ? pul(qolgan, d) : "0 — shartnoma to'liq yopildi"]];
    hol.forEach(([l, val], i) => {
      doc.font('Helvetica').fontSize(9).fillColor(C.muted).text(l, M, y, { width: 200 });
      doc.font(i === 2 ? 'Helvetica-Bold' : 'Helvetica').fontSize(9.6).fillColor(i === 2 && !qolgan ? C.green : C.ink).text(val, M + 200, y, { width: CW - 200 });
      y = doc.y + 4;
      doc.moveTo(M, y).lineTo(W - M, y).lineWidth(0.4).dash(1.5, { space: 2 }).strokeColor(C.line).stroke().undash();
      y += 6;
    });
    y += 10;
    /* imzo, muhr, QR */
    const qrO = 92;
    doc.font('Helvetica').fontSize(8.6).fillColor(C.muted).text("To'lovni qabul qildi:", M, y);
    doc.font('Helvetica-Bold').fontSize(10).fillColor(C.ink).text(p.paidBy ? String(p.paidBy).split('@')[0] : B.SELLER_NAME, M, y + 13);
    doc.font('Helvetica').fontSize(8).fillColor(C.muted).text('(kassir / mas’ul xodim)', M, y + 27);
    muhr(doc, M + 230, y + 46, 46, C.green, 'ELEKTRON KVITANSIYA', "TO'LANDI", sana(pa));
    B.qrChiz(doc, tekshirHavola(raqam, kod), W - M - qrO, y, qrO);
    doc.font('Helvetica').fontSize(7).fillColor(C.muted).text('Haqiqiyligini tekshirish', W - M - qrO - 10, y + qrO + 3, { width: qrO + 10, align: 'center' });
    y += qrO + 26;
    doc.roundedRect(M, y, CW, 50, 6).fill(C.soft);
    doc.font('Helvetica-Bold').fontSize(9).fillColor(C.ink).text('Nazorat kodi: ' + kod, M + 12, y + 10);
    doc.font('Helvetica').fontSize(7.6).fillColor(C.muted).text("Kvitansiya " + B.SELLER_NAME + " tizimida elektron shaklda tuzilgan va qo'lda imzo talab qilmaydi. Haqiqiyligini QR kodni skaner qilib yoki " +
      B.SELLER_SITE + "/h/" + raqam + "/" + kod + " manzili orqali tekshiring. Nazorat kodi mos kelmagan nusxa haqiqiy emas.", M + 12, y + 23, { width: CW - 24 });
    pastQator(doc, B.SELLER_NAME + '  ·  Kvitansiya ' + raqam + '  ·  ' + sana(pa) + ' ' + soat(pa) + '  ·  ' + B.SELLER_SITE);
  }, { Title: "To'lov kvitansiyasi " + raqam, Author: B.SELLER_NAME, Subject: 'Shartnoma ' + (d.contractId || '') }).then(buf => ({ buf, nom: 'Kvitansiya-' + raqam + '.pdf', raqam, kod }));
}

/* =================== TALABNOMA (rasmiy ogohlantirish) =================== */
function ogohMalumot(d, at) {
  const pays = (Array.isArray(d.payments) ? d.payments : []).slice().sort((a, b) => a.month - b.month);
  const kech = pays.filter(p => p.status !== 'paid' && at - vaqt(p.dueDate) >= 86400000);
  const kechSum = kech.reduce((a, p) => a + summa(p, d), 0);
  const raqam = 'TN-' + String(d.contractId || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase() + '-' + new Date(at + TZ).toISOString().slice(2, 10).replace(/-/g, '');
  return { pays, kech, kechSum, raqam, kod: ogKodi(raqam, kechSum, at) };
}
function ogohXat(d, opts) {
  const at = (opts && opts.at) || Date.now();
  opts = opts || {};
  const { pays, kech, kechSum, raqam, kod } = ogohMalumot(d, at);
  const jami = pays.reduce((a, x) => a + summa(x, d), 0);
  const tolangan = pays.filter(x => x.status === 'paid').reduce((a, x) => a + summa(x, d), 0);
  const eng = kech[0] ? Math.floor((at - vaqt(kech[0].dueDate)) / 86400000) : 0;
  const muddat = at + 10 * 86400000;
  return yarat((doc) => {
    gilosh(doc, 22, 22, W - 44, H - 44, C.navy);
    doc.rect(0, 0, W, 5).fill(C.red);
    if (LOGO && LOGO.rang) { try { doc.image(LOGO.rang, M, 40, { height: 40 }); } catch (e) {} }
    doc.font('Helvetica-Bold').fontSize(9.5).fillColor(C.ink).text(B.SELLER_NAME, W - M - 260, 41, { width: 260, align: 'right' });
    doc.font('Helvetica').fontSize(7.8).fillColor(C.muted).text(B.SELLER_ADDRESS, W - M - 260, 54, { width: 260, align: 'right' })
      .text('Tel.: ' + B.SUPPORT_PHONE + '   ·   ' + B.SELLER_SITE, W - M - 260, 65, { width: 260, align: 'right' });
    doc.moveTo(M, 90).lineTo(W - M, 90).lineWidth(1.6).strokeColor(C.navy).stroke();
    doc.moveTo(M, 93).lineTo(W - M, 93).lineWidth(0.5).strokeColor(C.navy).stroke();
    /* chiqish raqami (chap) va oluvchi (o'ng) — rasmiy xat andozasi */
    let y = 106;
    doc.font('Helvetica').fontSize(9).fillColor(C.muted).text('Chiqish raqami:', M, y);
    doc.font('Helvetica-Bold').fontSize(10).fillColor(C.ink).text(raqam, M, y + 12);
    doc.font('Helvetica').fontSize(9).fillColor(C.muted).text('Sana:', M, y + 30);
    doc.font('Helvetica-Bold').fontSize(10).fillColor(C.ink).text(sanaSoz(at), M, y + 42);
    const ox = M + CW * 0.48, ow = CW * 0.52;
    doc.font('Helvetica-Bold').fontSize(10.5).fillColor(C.ink).text('Fuqaro ' + (d.customerName || '-') + 'ga', ox, y, { width: ow });
    doc.font('Helvetica').fontSize(9.2).fillColor(C.body)
      .text('Manzil: ' + (d.permanentAddress || "ko'rsatilmagan"), ox, doc.y + 3, { width: ow })
      .text('Telefon: ' + (d.customerPhone || '-'), ox, doc.y + 2, { width: ow })
      .text(d.passportNumber ? 'Pasport: ' + d.passportNumber : '', ox, doc.y + 2, { width: ow });
    y = Math.max(doc.y, y + 58) + 22;
    doc.font('Helvetica-Bold').fontSize(18).fillColor(C.red).text('TALABNOMA', M, y, { width: CW, align: 'center', characterSpacing: 3 });
    doc.font('Helvetica').fontSize(9.6).fillColor(C.muted).text("(qarzni sudgacha ixtiyoriy to'lash to'g'risida rasmiy ogohlantirish)", M, doc.y + 2, { width: CW, align: 'center' });
    y = doc.y + 16;
    const bandlar = [
      'Siz bilan ' + sana(vaqt(d.createdAt)) + ' kuni tuzilgan No. ' + (d.contractId || '-') + " bo'lib to'lash sharti bilan mobil telefon raqamini sotish shartnomasiga muvofiq sizga " +
        (d.number || '') + ' raqami topshirilgan. Shartnomaning umumiy summasi ' + pul(jami, d) + ', shundan ' + pul(tolangan, d) + " to'langan.",
      "Shartnomada belgilangan to'lov jadvali buzilgan. " + sanaSoz(at) + " holatiga ko'ra muddati o'tgan qarzdorlik quyidagicha (eng uzoq kechikish — " + eng + ' kun):'
    ];
    const band = (n, matn) => {
      doc.font('Helvetica-Bold').fontSize(10).fillColor(C.ink).text(n + '.', M, y, { width: 20 });
      doc.font('Helvetica').fontSize(9.7).fillColor(C.body).text(matn, M + 20, y, { width: CW - 20, align: 'justify', lineGap: 1.8 });
      y = doc.y + 7;
    };
    band(1, bandlar[0]); band(2, bandlar[1]);
    /* qarz jadvali */
    const cols = [['To‘lov', 80, 'left'], ['Muddati', 100, 'center'], ['Kechikish', 100, 'center'], ['Summa', CW - 300, 'right']];
    doc.rect(M + 20, y, CW - 20, 20).fill(C.navy);
    let x = M + 20; const kk = (CW - 20) / CW;
    cols.forEach(([t, w, a]) => { doc.font('Helvetica-Bold').fontSize(8.6).fillColor('#fff').text(t, x + 8, y + 6, { width: w * kk - 16, align: a }); x += w * kk; });
    y += 20;
    kech.forEach((p, i) => {
      if (i % 2) doc.rect(M + 20, y, CW - 20, 19).fill(C.soft);
      x = M + 20; const v = [p.month + '-oy', sana(vaqt(p.dueDate)), Math.floor((at - vaqt(p.dueDate)) / 86400000) + ' kun', pul(summa(p, d), d)];
      cols.forEach(([t, w, a], k) => { doc.font(k === 3 ? 'Helvetica-Bold' : 'Helvetica').fontSize(9.2).fillColor(C.ink).text(v[k], x + 8, y + 5.5, { width: w * kk - 16, align: a }); x += w * kk; });
      y += 19;
    });
    doc.rect(M + 20, y, CW - 20, 24).fill(C.redSoft);
    doc.font('Helvetica-Bold').fontSize(10.4).fillColor(C.red).text("MUDDATI O'TGAN QARZ JAMI:", M + 28, y + 7.5).text(pul(kechSum, d), M, y + 7.5, { width: CW - 8, align: 'right' });
    y += 30;
    doc.font('Helvetica-Oblique').fontSize(9).fillColor(C.body).text("(" + pulSoz(kechSum, d) + ')', M + 20, y, { width: CW - 20 });
    y = doc.y + 12;
    band(3, "Yuqoridagilarga asosan, shartnoma shartlari va O'zbekiston Respublikasi Fuqarolik kodeksining majburiyatlarni lozim darajada bajarish haqidagi " +
      "talablariga muvofiq, sizdan muddati o'tgan " + pul(kechSum, d) + " qarzni " + sanaSoz(muddat) + "ga qadar (ushbu talabnoma olingan kundan boshlab 10 kun ichida) to'lashingizni " +
      "yoki to'lov rejasini kelishish uchun " + B.SUPPORT_PHONE + " raqamiga yoki " + B.SELLER_ADDRESS + " manzilidagi ofisga murojaat qilishingizni TALAB QILAMIZ.");
    band(4, "Ko'rsatilgan muddatda qarz to'lanmasa yoki murojaat qilinmasa, " + B.SELLER_NAME + " qarzni undirish uchun belgilangan tartibda sudga murojaat qilish huquqiga ega. " +
      "Bunda sud xarajatlari va davlat boji qonunchilikda belgilangan tartibda qarzdor zimmasiga yuklatilishi mumkin.");
    band(5, "Qarz to'langanidan so'ng ushbu talabnoma bo'yicha da'volar to'xtatiladi va shartnoma odatiy tartibda davom etadi.");
    if (y > H - 54 - 168) { doc.addPage(); gilosh(doc, 22, 22, W - 44, H - 44, C.navy); y = M + 16; }
    y += 4;
    /* V285: IMZO va MUHR.
       * Rahbarning HAQIQIY imzosi (bosh admin panelda yuklagan rasm) bo'lsa — chiziq ustiga qo'yiladi.
       * Bo'lmasa — "Elektron tasdiqlangan" belgisi: kim, qachon, nazorat kodi (soxta qo'l imzosi CHIZILMAYDI).
       * Kompaniyaning elektron muhri — imzo ustiga qisman tushib turadi (haqiqiy hujjatdagidek). */
    const yi = y, sz = (opts && opts.sozlama) || {};
    const lavozim = sz.lavozim || 'Rahbar', rahbar = sz.rahbar || '';
    doc.font('Helvetica-Bold').fontSize(10).fillColor(C.ink).text(B.SELLER_NAME, M, yi);
    doc.font('Helvetica').fontSize(8.6).fillColor(C.muted).text(lavozim + (rahbar ? '' : ' / vakolatli shaxs'), M, yi + 14);
    let imzoBor = false;
    if (sz.imzo) {
      try {
        const buf = Buffer.from(String(sz.imzo).replace(/^data:image\/\w+;base64,/, ''), 'base64');
        doc.image(buf, M + 4, yi + 22, { fit: [150, 34], align: 'center', valign: 'bottom' });
        imzoBor = true;
      } catch (e) {}
    }
    if (!imzoBor) {
      doc.save(); doc.roundedRect(M, yi + 24, 170, 26, 4).lineWidth(0.6).strokeColor(C.muhr).dash(1.5, { space: 1.5 }).stroke().undash(); doc.restore();
      doc.font('Helvetica-Bold').fontSize(7.4).fillColor(C.muhr).text('ELEKTRON TASDIQLANGAN', M + 8, yi + 28, { width: 154, characterSpacing: 0.6 });
      doc.font('Helvetica').fontSize(6.6).fillColor(C.muhr).text(String((opts && opts.kim) || B.SELLER_NAME).split('@')[0] + '  ·  ' + sana(at) + ' ' + soat(at) + '  ·  ' + kod, M + 8, yi + 39, { width: 154, lineBreak: false });
    }
    doc.moveTo(M, yi + 54).lineTo(M + 170, yi + 54).lineWidth(0.7).strokeColor(C.ink).stroke();
    doc.font('Helvetica').fontSize(7.6).fillColor(C.muted).text('(imzo)', M, yi + 58);
    if (rahbar) doc.font('Helvetica-Bold').fontSize(8.4).fillColor(C.ink).text(rahbar, M + 40, yi + 57.5, { width: 130, align: 'right' });
    else doc.font('Helvetica').fontSize(7.6).fillColor(C.muted).text('(F.I.Sh.)', M + 40, yi + 58, { width: 130, align: 'right' });
    /* kompaniyaning elektron muhri */
    muhr(doc, M + 224, yi + 34, 36, C.muhr, 'TOSHKENT', 'TASDIQ', sana(at));
    /* QR */
    const qrO = 74;
    B.qrChiz(doc, tekshirHavola(raqam, kod), W - M - qrO, yi - 4, qrO);
    doc.font('Helvetica').fontSize(6.8).fillColor(C.muted).text('Haqiqiyligini tekshirish', W - M - qrO - 10, yi + qrO - 1, { width: qrO + 10, align: 'center' });
    y = yi + qrO + 12;
    /* olganlik haqida */
    doc.roundedRect(M, y, CW, 62, 6).lineWidth(0.8).strokeColor(C.line).stroke();
    doc.font('Helvetica-Bold').fontSize(9.4).fillColor(C.ink).text('Talabnomani oldim, mazmuni bilan tanishdim:', M + 12, y + 10);
    doc.font('Helvetica').fontSize(8.6).fillColor(C.body).text('Qarzdor: ' + (d.customerName || '-'), M + 12, y + 28);
    doc.moveTo(M + 12, y + 48).lineTo(M + 170, y + 48).lineWidth(0.6).strokeColor(C.ink).stroke();
    doc.moveTo(M + 200, y + 48).lineTo(M + 360, y + 48).stroke();
    doc.font('Helvetica').fontSize(7.4).fillColor(C.muted).text('(imzo)', M + 12, y + 51).text('(sana: «___» __________ 20__ y.)', M + 200, y + 51);
    doc.font('Helvetica').fontSize(7.4).fillColor(C.muted).text('Nazorat kodi: ' + kod, W - M - 150, y + 10, { width: 138, align: 'right' });
    pastQator(doc, B.SELLER_NAME + '  ·  Talabnoma ' + raqam + '  ·  ' + sana(at) + '  ·  2 nusxada: biri qarzdorga, biri ' + B.SELLER_NAME + 'da qoladi');
  }, { Title: 'Talabnoma ' + raqam, Author: B.SELLER_NAME, Subject: 'Shartnoma ' + (d.contractId || '') }).then(buf => ({ buf, nom: 'Talabnoma-' + raqam + '.pdf', raqam, kod }));
}

module.exports = { kvitansiya, ogohXat, ogohMalumot, kvRaqam, kvKodi, ogKodi, nazoratKodi, sonSoz, pulSoz, niqob, summa, vaqt, sana, soat };
