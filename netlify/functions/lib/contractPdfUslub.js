/* ==================================================================
   V246 — SHARTNOMA PDF: 3 TA RASMIY DIZAYN VARIANTI
   ------------------------------------------------------------------
   MIJOZ: "shartnoma umumiy ko'rinishi oddiy — qonuniy, jiddiy,
   banklardagiday turmayapti. 3 xil variant ko'rsat, yoqqanini qilamiz."

     'klassik'    — BANK KLASSIK: to'q ko'k sarlavha lentasi, gilyosh
                    (himoya to'lqinlari), serif shrift, to'liq to'rli
                    jadvallar, suv belgisi.
     'korporativ' — KORPORATIV: chapda to'q ko'k vertikal chiziq,
                    asosiy ko'rsatkichlar kartochkalarda, holatlar
                    rangli "tabletka"larda, zamonaviy sans-serif.
     'davlat'     — DAVLAT HUJJATI: har sahifada qo'sh ramka va burchak
                    bezaklari, markazda gilyosh rozetka, "blanka"
                    ko'rinishidagi maydonlar (yozuv ostida chiziq).

   Hammasida bir xil MAZMUN (lib/contractPdf.js → BANDLAR): kirish
   (preambula), tomonlar, xaridor ma'lumotlari, predmet, to'lov tartibi,
   raqamni o'tkazish, to'lov jadvali, yakuniy qoidalar, rekvizitlar,
   imzo, muhr o'rni (M.O'.) va QR kod.
   ================================================================== */
const PDFDocument = require('pdfkit');
const LOGO = require('./logoVip');
const B = require('./contractPdf');

const PW = 595.28, PH = 841.89;
const OYLAR = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
/* "RUSTAMOV ASADBEK OLIMJON O'G'LI" -> "RUSTAMOV A. O." (imzo yonida) */
function imzoIsm(s){
  const q = String(s || '').replace(/\s+/g, ' ').trim().split(' ').filter(w => !/^(o'?g'?li|qizi|o‘g‘li)$/i.test(w));
  if(!q.length) return '';
  return q[0] + (q[1] ? ' ' + q[1][0] + '.' : '') + (q[2] ? ' ' + q[2][0] + '.' : '');
}
function uzSana(ts){
  if(!ts) return '«___» ________ 20__ yil';
  const d = new Date(ts);
  return '«' + String(d.getDate()).padStart(2, '0') + '» ' + OYLAR[d.getMonth()] + ' ' + d.getFullYear() + ' yil';
}

/* ---------------- MAVZULAR ---------------- */
const MAVZU = {
  klassik: {
    nom: 'Bank klassik',
    F: { r: 'Times-Roman', b: 'Times-Bold', i: 'Times-Italic', s: 'Helvetica', sb: 'Helvetica-Bold' },
    C: { ink: '#0E1A2B', body: '#1F2A3A', muted: '#5B6778', line: '#8FA3BD', soft: '#E9EEF6', zebra: '#F6F8FB',
         asosiy: '#0B2545', ikkinchi: '#1D4E89', ok: '#166534', kech: '#B91C1C', kut: '#6B7280', fon: '#FFFFFF' },
    L: 50, R: 50, TOP: 50, matnO: 10.4, sarlO: 11
  },
  korporativ: {
    nom: 'Korporativ',
    F: { r: 'Helvetica', b: 'Helvetica-Bold', i: 'Helvetica-Oblique', s: 'Helvetica', sb: 'Helvetica-Bold' },
    C: { ink: '#0B1B33', body: '#334155', muted: '#64748B', line: '#D5DEEA', soft: '#EEF3FA', zebra: '#F7F9FC',
         asosiy: '#0F2D5C', ikkinchi: '#2563EB', ok: '#15803D', kech: '#DC2626', kut: '#64748B', fon: '#FFFFFF' },
    L: 68, R: 44, TOP: 44, matnO: 9.4, sarlO: 10.5
  },
  davlat: {
    /* V248: TANLANGAN DIZAYN (mijoz: "C ni qil") — davlat hujjati shakli,
       VIP RAQAMLAR brend ranglarida (qora + qizil) va o'z logotipi bilan */
    nom: 'Davlat hujjati (brend)',
    F: { r: 'Times-Roman', b: 'Times-Bold', i: 'Times-Italic', s: 'Times-Roman', sb: 'Times-Bold' },
    C: { ink: '#111418', body: '#232A33', muted: '#5E6670', line: '#A3A9B1', soft: '#F2F3F5', zebra: '#F8F8F9',
         asosiy: '#151B23', ikkinchi: '#C8102E', ok: '#166534', kech: '#B42318', kut: '#5F6B66', fon: '#FFFFFF' },
    L: 62, R: 62, TOP: 64, matnO: 10.4, sarlO: 11, logo: 'rang'
  }
};

/* ---------------- BEZAKLAR ---------------- */
/* Gilyosh — banknot/blankalardagi himoya to'lqinlari */
function gilyoshLenta(doc, x, y, w, h, rang, n, alfa){
  doc.save();
  try{ doc.opacity(alfa == null ? 1 : alfa); }catch(e){}
  doc.lineWidth(0.35).strokeColor(rang);
  for(let k = 0; k < (n || 6); k++){
    const faza = k * Math.PI / (n || 6);
    doc.moveTo(x, y + h / 2 + Math.sin(faza) * h / 2);
    for(let t = 0; t <= w; t += 2){
      doc.lineTo(x + t, y + h / 2 + Math.sin(t / 9 + faza) * h / 2 * Math.cos(t / 47 + k));
    }
    doc.stroke();
  }
  doc.restore();
}
function rozetka(doc, cx, cy, R, rang, alfa, egri){
  doc.save();
  try{ doc.opacity(alfa == null ? 1 : alfa); }catch(e){}
  doc.lineWidth(0.4).strokeColor(rang);
  const N = egri || 18;
  for(let k = 0; k < N; k++){
    const f = k * 2 * Math.PI / N;
    for(let t = 0; t <= 360; t += 3){
      const a = t * Math.PI / 180;
      const r = R * (0.62 + 0.38 * Math.cos(6 * a + f) * 0.5 + 0.19 * Math.sin(11 * a - f));
      const px = cx + r * Math.cos(a), py = cy + r * Math.sin(a);
      if(t === 0) doc.moveTo(px, py); else doc.lineTo(px, py);
    }
    doc.closePath().stroke();
  }
  doc.restore();
}
function suvBelgi(doc, T, matn){
  doc.save();
  try{ doc.opacity(0.045); }catch(e){}
  doc.rotate(-32, { origin: [PW / 2, PH / 2] });
  doc.font(T.F.b).fontSize(64).fillColor(T.C.asosiy)
     .text(matn, 0, PH / 2 - 32, { width: PW, align: 'center', lineBreak: false, characterSpacing: 6 });
  doc.restore();
}

/* Har sahifaning foni (matndan OLDIN chiziladi) */
function sahifaFoni(doc, T, birinchi){
  const C = T.C;
  if(T.kalit === 'klassik'){
    suvBelgi(doc, T, 'VIP RAQAMLAR');
    if(!birinchi){
      doc.save().rect(0, 0, PW, 6).fill(C.asosiy).restore();
      gilyoshLenta(doc, 0, 8, PW, 8, C.ikkinchi, 4, 0.35);
    }
  } else if(T.kalit === 'korporativ'){
    doc.save().rect(0, 0, 40, PH).fill(C.asosiy).restore();
    doc.save().rect(40, 0, 4, PH).fill(C.ikkinchi).restore();
    /* vertikal yozuv */
    doc.save();
    doc.rotate(-90, { origin: [22, PH - 60] });
    doc.font(T.F.b).fontSize(8).fillColor('#FFFFFF')
       .text('VIP RAQAMLAR   ·   RASMIY SHARTNOMA   ·   VIPRAQAMLAR.UZ', 22, PH - 64, { lineBreak: false, characterSpacing: 2.2 });
    doc.restore();
    suvBelgi(doc, T, 'VIP RAQAMLAR');
  } else {
    /* qo'sh ramka + burchak bezaklari */
    const m1 = 22, m2 = 28;
    doc.save().lineWidth(1.6).strokeColor(C.asosiy).rect(m1, m1, PW - 2 * m1, PH - 2 * m1).stroke().restore();
    doc.save().lineWidth(0.5).strokeColor(C.ikkinchi).rect(m2, m2, PW - 2 * m2, PH - 2 * m2).stroke().restore();
    [[m2, m2], [PW - m2, m2], [m2, PH - m2], [PW - m2, PH - m2]].forEach(([x, y]) => {
      doc.save().rect(x - 5, y - 5, 10, 10).fill(C.asosiy).restore();
      doc.save().rect(x - 2.5, y - 2.5, 5, 5).fill('#FFFFFF').restore();
    });
    gilyoshLenta(doc, m2 + 8, m2 + 3, PW - 2 * m2 - 16, 6, C.ikkinchi, 3, 0.4);
    gilyoshLenta(doc, m2 + 8, PH - m2 - 9, PW - 2 * m2 - 16, 6, C.ikkinchi, 3, 0.4);
    rozetka(doc, PW / 2, PH / 2 + 20, 150, C.ikkinchi, 0.045, 16);
  }
}

/* ---------------- QURUVCHI ---------------- */
function buildThemed(contract, kalit, opt){
  opt = opt || {};
  const T = Object.assign({ kalit }, MAVZU[kalit] || MAVZU.klassik);
  if(opt.ranglar) T.C = Object.assign({}, T.C, opt.ranglar);
  if(opt.logo) T.logo = opt.logo;
  const F = T.F, C = T.C;
  const X = T.L, W = PW - T.L - T.R;
  const PAST = kalit === 'davlat' ? 92 : 70;   /* pastki zaxira (kolontitul) */

  return new Promise((resolve, reject) => {
    try{
      const doc = new PDFDocument({ size: 'A4', margins: { top: T.TOP, left: T.L, right: T.R, bottom: PAST }, bufferPages: true,
        info: { Title: 'Shartnoma ' + (contract.contractId || ''), Author: B.SELLER_NAME, Subject: "Bo'lib to'lash sharti bilan raqam sotish shartnomasi" } }); require('./pdfMatn').kiyin(doc);   /* V278: kirill/ʻ belgilar PDF'da buzilmasin */
      const bo = []; doc.on('data', c => bo.push(c)); doc.on('end', () => resolve(Buffer.concat(bo))); doc.on('error', reject);
      doc.on('pageAdded', () => { sahifaFoni(doc, T, false); doc.y = T.TOP + (T.kalit === 'klassik' ? 16 : 6); doc.x = X; });
      sahifaFoni(doc, T, true);

      const now = Date.now(), cur = contract.currency;
      const payments = contract.payments || [];
      const months = contract.jadvalV === 2 ? payments.length : (contract.totalMonths || payments.length || 0);
      const monthly = Number(contract.monthlyPayment) || 0;
      const pSum = (p) => Number(p.amount) > 0 ? Number(p.amount) : monthly;
      const total = payments.reduce((s, p) => s + pSum(p), 0) + Math.max(0, months - payments.length) * monthly;
      const paidN = payments.filter(p => p.status === 'paid').length;
      const paidS = payments.filter(p => p.status === 'paid').reduce((s, p) => s + pSum(p), 0);
      const qarz = Math.max(0, total - paidS);
      const kechN = payments.filter(p => B.paymentState(p, now) === 'overdue').length;
      const pul = (n) => B.fmtMoney(n, cur);
      const ism = contract.customerName || '—';
      const pas = B.pasportMatn(contract.passportNumber);
      const jsh = /^\d{14}$/.test(String(contract.jshshir || '')) ? String(contract.jshshir) : '—';

      const joy = (h) => { if(doc.y + h > PH - PAST) doc.addPage(); };
      const hair = (y, x1, x2, rang, qal) => doc.save().lineWidth(qal || 0.5).strokeColor(rang || C.line).moveTo(x1 == null ? X : x1, y).lineTo(x2 == null ? X + W : x2, y).stroke().restore();

      /* ======== SARLAVHA ======== */
      if(kalit === 'klassik'){
        doc.save().rect(0, 0, PW, 92).fill(C.asosiy).restore();
        gilyoshLenta(doc, 0, 6, PW, 80, '#FFFFFF', 7, 0.07);
        doc.save().rect(0, 92, PW, 3).fill(C.ikkinchi).restore();
        doc.font(F.b).fontSize(22).fillColor('#FFFFFF').text(B.SELLER_NAME, X, 26, { characterSpacing: 3, lineBreak: false });
        doc.font(F.s).fontSize(8).fillColor('#C9D6EA')
           .text('MOBIL RAQAMLAR SAVDOSI  ·  ' + B.SELLER_SITE.toUpperCase() + '  ·  ' + B.SUPPORT_PHONE, X, 55, { characterSpacing: 0.8, lineBreak: false });
        doc.font(F.s).fontSize(8).fillColor('#C9D6EA').text(B.SELLER_ADDRESS, X, 67, { lineBreak: false });
        /* o'ngda raqam bloki */
        const bx = PW - T.R - 150;
        doc.save().lineWidth(0.8).strokeColor('#8FB0E0').rect(bx, 24, 150, 46).stroke().restore();
        doc.font(F.s).fontSize(7).fillColor('#C9D6EA').text('SHARTNOMA RAQAMI', bx + 10, 32, { characterSpacing: 1, lineBreak: false });
        doc.font(F.sb).fontSize(15).fillColor('#FFFFFF').text(String(contract.contractId || '—'), bx + 10, 45, { characterSpacing: 1.5, lineBreak: false });
        doc.y = 118;
        doc.font(F.b).fontSize(17).fillColor(C.ink).text('SHARTNOMA Nº ' + (contract.contractId || ''), X, doc.y, { width: W, align: 'center', characterSpacing: 1 });
        doc.font(F.i).fontSize(11).fillColor(C.body).text("bo'lib to'lash sharti bilan mobil telefon raqamini sotish to'g'risida", X, doc.y + 2, { width: W, align: 'center' });
        doc.y += 14;
      } else if(kalit === 'korporativ'){
        /* monogramma */
        doc.save().roundedRect(X, 40, 44, 44, 10).fill(C.asosiy).restore();
        doc.save().roundedRect(X + 30, 70, 14, 14, 4).fill(C.ikkinchi).restore();
        doc.font(F.b).fontSize(17).fillColor('#FFFFFF').text('VR', X, 53, { width: 44, align: 'center', lineBreak: false });
        doc.font(F.b).fontSize(17).fillColor(C.ink).text(B.SELLER_NAME, X + 58, 43, { characterSpacing: 1.6, lineBreak: false });
        doc.font(F.r).fontSize(8).fillColor(C.muted).text('Mobil raqamlar savdosi  ·  ' + B.SELLER_SITE + '  ·  ' + B.SUPPORT_PHONE, X + 58, 64, { lineBreak: false });
        doc.font(F.r).fontSize(8).fillColor(C.muted).text(B.SELLER_ADDRESS, X + 58, 75, { lineBreak: false });
        const bw = 150, bx = X + W - bw;
        doc.save().roundedRect(bx, 38, bw, 50, 8).fill(C.soft).restore();
        doc.font(F.b).fontSize(6.8).fillColor(C.ikkinchi).text('SHARTNOMA Nº', bx + 12, 47, { characterSpacing: 1.2, lineBreak: false });
        doc.font(F.b).fontSize(15).fillColor(C.asosiy).text(String(contract.contractId || '—'), bx + 12, 58, { lineBreak: false });
        doc.font(F.r).fontSize(7.6).fillColor(C.muted).text(B.fmtDate(contract.createdAt), bx + 12, 75, { lineBreak: false });
        doc.y = 112;
        doc.font(F.b).fontSize(18).fillColor(C.ink).text("Bo'lib to'lash sharti bilan raqam", X, doc.y, { width: W });
        doc.font(F.b).fontSize(18).fillColor(C.ikkinchi).text('sotish shartnomasi', X, doc.y, { width: W });
        doc.y += 10;
        /* asosiy ko'rsatkichlar kartochkalari */
        const kart = [['Umumiy summa', pul(total)], ["Oylik to'lov", pul(monthly)], ['Muddat', months + ' oy'], ["To'lov kuni", 'har oy ' + (contract.paymentDay || 1) + '-sana']];
        const kw = (W - 3 * 8) / 4, ky = doc.y;
        kart.forEach((k, i) => {
          const kx = X + i * (kw + 8);
          doc.save().roundedRect(kx, ky, kw, 50, 8).fill(i === 0 ? C.asosiy : C.soft).restore();
          doc.font(F.b).fontSize(6.8).fillColor(i === 0 ? '#9FB8E6' : C.muted).text(k[0].toUpperCase(), kx + 11, ky + 11, { width: kw - 20, characterSpacing: 0.8, lineBreak: false });
          doc.font(F.b).fontSize(13).fillColor(i === 0 ? '#FFFFFF' : C.ink).text(k[1], kx + 11, ky + 25, { width: kw - 16, lineBreak: false });
        });
        doc.y = ky + 66;
      } else {
        const logo = T.logo && LOGO[T.logo];
        if(logo){
          /* V247: kompaniyaning o'z logotipi — orqasida xira gilyosh rozetka */
          const lw = 150, lh = lw / LOGO.nisbat;
          rozetka(doc, PW / 2, 50 + lh / 2, 62, C.ikkinchi, 0.16, 14);
          doc.image(logo, PW / 2 - lw / 2, 50, { width: lw });
          doc.y = 50 + lh + 10;
        } else {
          rozetka(doc, PW / 2, 78, 26, C.asosiy, 0.85, 12);
          doc.save().circle(PW / 2, 78, 12).fill('#FFFFFF').restore();
          doc.font(F.b).fontSize(9).fillColor(C.asosiy).text('VR', PW / 2 - 12, 74, { width: 24, align: 'center', lineBreak: false });
          doc.font(F.b).fontSize(16).fillColor(C.ink).text(B.SELLER_NAME, X, 112, { width: W, align: 'center', characterSpacing: 4 });
        }
        doc.font(F.r).fontSize(9).fillColor(C.muted).text(B.SELLER_ADDRESS + '  ·  ' + B.SUPPORT_PHONE + '  ·  ' + B.SELLER_SITE, X, doc.y + 1, { width: W, align: 'center' });
        doc.y += 6; hair(doc.y, X, X + W, C.asosiy, 1.2); hair(doc.y + 2.5, X, X + W, C.asosiy, 0.4);
        doc.y += 18;
        doc.font(F.b).fontSize(17).fillColor(C.ink).text('SHARTNOMA Nº ' + (contract.contractId || ''), X, doc.y, { width: W, align: 'center', characterSpacing: 1.5 });
        doc.font(F.i).fontSize(11).fillColor(C.body).text("bo'lib to'lash sharti bilan mobil telefon raqamini sotish to'g'risida", X, doc.y + 2, { width: W, align: 'center' });
        doc.y += 14;
      }

      /* Joy va sana — rasmiy hujjatlardagi qator */
      const jy = doc.y;
      doc.font(F.b).fontSize(10.5).fillColor(C.ink).text(B.SELLER_CITY, X, jy, { lineBreak: false });
      doc.font(F.b).fontSize(10.5).fillColor(C.ink).text(uzSana(contract.createdAt), X, jy, { width: W, align: 'right', lineBreak: false });
      doc.y = jy + 22;

      /* ======== KIRISH (preambula) ======== */
      doc.font(F.r).fontSize(T.matnO).fillColor(C.body);
      doc.text('', X, doc.y);
      doc.font(F.b).text('«' + B.SELLER_NAME + '»', { continued: true }).font(F.r)
         .text(` (manzil: ${B.SELLER_ADDRESS}; keyingi o'rinlarda «Sotuvchi» deb yuritiladi) bir tomondan, va fuqaro `, { continued: true })
         .font(F.b).text(ism + ' ', { continued: true }).font(F.r)
         .text(`(pasport: ${pas}${jsh !== '—' ? ', JSHSHIR: ' + jsh : ''}; keyingi o'rinlarda «Xaridor» deb yuritiladi) ikkinchi tomondan, `
             + `birgalikda «Tomonlar» deb yuritiluvchilar, quyidagilar haqida ushbu shartnomani tuzdilar:`, { width: W, align: 'justify', lineGap: 2.4 });
      doc.y += 12;

      /* ======== BO'LIM SARLAVHASI ======== */
      const bolim = (n, matn) => {
        joy(70);
        const y = doc.y;
        if(kalit === 'korporativ'){
          doc.save().roundedRect(X, y, 20, 20, 5).fill(C.ikkinchi).restore();
          doc.font(F.b).fontSize(9.5).fillColor('#FFFFFF').text(String(n), X, y + 5.5, { width: 20, align: 'center', lineBreak: false });
          doc.font(F.b).fontSize(T.sarlO).fillColor(C.ink).text(matn.toUpperCase(), X + 30, y + 5, { characterSpacing: 0.8, lineBreak: false });
          hair(y + 26, X, X + W, C.line, 0.6);
          doc.y = y + 36;
        } else if(kalit === 'klassik'){
          doc.font(F.b).fontSize(T.sarlO).fillColor(C.asosiy).text(n + '. ' + matn.toUpperCase(), X, y, { width: W, align: 'center', characterSpacing: 0.8 });
          const tw = Math.min(W, doc.widthOfString(n + '. ' + matn.toUpperCase()) + 40);
          hair(doc.y + 2, X + (W - tw) / 2, X + (W + tw) / 2, C.ikkinchi, 0.8);
          doc.y += 12;
        } else {
          doc.font(F.b).fontSize(T.sarlO).fillColor(C.ink).text('§ ' + n + '.  ' + matn.toUpperCase(), X, y, { width: W, align: 'center', characterSpacing: 1 });
          const yy = doc.y + 3;
          hair(yy, X + W / 2 - 40, X + W / 2 + 40, C.asosiy, 1);
          doc.y = yy + 12;
        }
      };
      /* raqamlangan bandlar */
      const bandlar = (n, list) => {
        list.forEach((t, i) => {
          joy(40);
          const y0 = doc.y;
          if(kalit === 'korporativ'){
            doc.font(F.b).fontSize(8.6).fillColor(C.ikkinchi).text(n + '.' + (i + 1), X, y0 + 0.6, { width: 26, lineBreak: false });
            doc.font(F.r).fontSize(T.matnO).fillColor(C.body).text(t, X + 28, y0, { width: W - 28, align: 'justify', lineGap: 2 });
          } else {
            doc.font(F.b).fontSize(T.matnO).fillColor(C.ink).text(n + '.' + (i + 1) + '. ', X, y0, { continued: true })
               .font(F.r).fillColor(C.body).text(t, { width: W, align: 'justify', lineGap: 2.2 });
          }
          doc.y += 4;
        });
        doc.y += 6;
      };

      /* ======== 1. TOMONLAR va XARIDOR MA'LUMOTLARI ======== */
      bolim(1, "Xaridor (mijoz) ma'lumotlari");
      const kv = [
        ['Familiyasi, ismi, otasining ismi', ism, true],
        ['Pasport seriyasi va raqami', pas, true],
        ['JSHSHIR (PINFL)', jsh],
        ["Tug'ilgan sanasi", B.sanaMatn(contract.birthDate)],
        ['Doimiy yashash manzili', String(contract.permanentAddress || '').trim() || '—'],
        ['Telefon raqami', contract.customerPhone || '—'],
        ['Hudud', contract.region || '—']
      ];
      if(kalit === 'klassik'){
        const lw = 175;
        kv.forEach((r, i) => {
          doc.font(r[2] ? F.b : F.r).fontSize(10.4);
          const h = Math.max(22, doc.heightOfString(String(r[1]), { width: W - lw - 16 }) + 10);
          joy(h); const y = doc.y;
          doc.save().rect(X, y, lw, h).fill(C.soft).restore();
          doc.save().lineWidth(0.6).strokeColor(C.line).rect(X, y, W, h).stroke().moveTo(X + lw, y).lineTo(X + lw, y + h).stroke().restore();
          doc.font(F.b).fontSize(9.4).fillColor(C.asosiy).text(r[0], X + 8, y + 6.5, { width: lw - 14 });
          doc.font(r[2] ? F.b : F.r).fontSize(10.4).fillColor(C.ink).text(String(r[1]), X + lw + 8, y + 5.5, { width: W - lw - 16 });
          doc.y = y + h;
        });
      } else if(kalit === 'korporativ'){
        /* 2 ustunli kartochka: yorliq tepada, qiymat pastda */
        const top = doc.y, cw = (W - 24) / 2;
        const toq = kv.filter(r => r[0] !== 'Doimiy yashash manzili');
        const rows = Math.ceil(toq.length / 2), rh = 36;
        const adr = kv.find(r => r[0] === 'Doimiy yashash manzili');
        doc.font(F.r).fontSize(9.6);
        const ah = Math.max(36, doc.heightOfString(String(adr[1]), { width: W - 24 }) + 22);
        const H = rows * rh + ah + 16;
        joy(H);
        const t0 = doc.y;
        doc.save().roundedRect(X, t0, W, H, 10).fill(C.zebra).restore();
        doc.save().lineWidth(0.6).strokeColor(C.line).roundedRect(X, t0, W, H, 10).stroke().restore();
        toq.forEach((r, i) => {
          const cx = X + 12 + (i % 2) * (cw + 0), cy = t0 + 10 + Math.floor(i / 2) * rh;
          doc.font(F.b).fontSize(6.8).fillColor(C.muted).text(r[0].toUpperCase(), cx, cy, { width: cw - 10, characterSpacing: 0.7, lineBreak: false });
          doc.font(r[2] ? F.b : F.r).fontSize(r[2] ? 10.6 : 9.8).fillColor(C.ink).text(String(r[1]), cx, cy + 11, { width: cw - 10, lineBreak: false });
        });
        const ay = t0 + 10 + rows * rh;
        hair(ay - 4, X + 12, X + W - 12, C.line, 0.5);
        doc.font(F.b).fontSize(6.8).fillColor(C.muted).text(adr[0].toUpperCase(), X + 12, ay + 2, { characterSpacing: 0.7, lineBreak: false });
        doc.font(F.r).fontSize(9.6).fillColor(C.ink).text(String(adr[1]), X + 12, ay + 13, { width: W - 24 });
        doc.y = t0 + H;
        void top;
      } else {
        /* blanka: "Yorliq: ______qiymat______" */
        kv.forEach((r) => {
          doc.font(F.r).fontSize(10.4);
          const lw = 190, vw = W - lw;
          const h = Math.max(20, doc.heightOfString(String(r[1]), { width: vw - 6 }) + 8);
          joy(h); const y = doc.y;
          doc.font(F.r).fontSize(10).fillColor(C.muted).text(r[0] + ':', X, y + 4, { width: lw - 8, lineBreak: false });
          doc.font(r[2] ? F.b : F.r).fontSize(10.6).fillColor(C.ink).text(String(r[1]), X + lw, y + 3, { width: vw - 6 });
          doc.save().lineWidth(0.5).dash(1.2, { space: 1.6 }).strokeColor(C.line).moveTo(X + lw, y + h - 1).lineTo(X + W, y + h - 1).stroke().undash().restore();
          doc.y = y + h + 2;
        });
      }
      doc.y += 6;
      doc.font(F.i).fontSize(8.6).fillColor(C.muted).text(B.BANDLAR.rozilik(), X, doc.y, { width: W, align: 'justify', lineGap: 1.4 });
      doc.y += 14;

      /* ======== 2. PREDMET va SHARTLAR ======== */
      bolim(2, 'Shartnoma predmeti va narxi');
      doc.font(F.r).fontSize(T.matnO).fillColor(C.body).text(B.BANDLAR.predmet(), X, doc.y, { width: W, align: 'justify', lineGap: 2.2 });
      doc.y += 8;
      const shart = [['Sotilayotgan raqam', contract.number || '—', true], ['Shartnoma umumiy summasi', pul(total), true],
        ["Oylik to'lov", pul(monthly), true], ["To'lov muddati", months + ' oy'],
        ["To'lov kuni", 'har oyning ' + (contract.paymentDay || 1) + '-sanasi'], ['Hozirgi holat', paidN + ' / ' + months + " oy to'langan"]];
      {
        const rh = kalit === 'korporativ' ? 30 : 24, per = 3, cw = W / 2;
        joy(per * rh + 10); const top = doc.y;
        if(kalit === 'korporativ') doc.save().roundedRect(X, top, W, per * rh, 8).fill(C.soft).restore();
        else if(kalit === 'klassik') doc.save().rect(X, top, W, per * rh).fill(C.zebra).restore();
        shart.forEach((r, i) => {
          const c = Math.floor(i / per), j = i % per, x = X + c * cw, y = top + j * rh;
          if(kalit !== 'korporativ') doc.save().lineWidth(0.6).strokeColor(C.line).rect(x, y, cw, rh).stroke().restore();
          doc.font(kalit === 'korporativ' ? F.b : F.r).fontSize(kalit === 'korporativ' ? 6.8 : 9).fillColor(C.muted)
             .text(kalit === 'korporativ' ? r[0].toUpperCase() : r[0] + ':', x + 10, y + (kalit === 'korporativ' ? 6 : 7), { width: kalit === 'korporativ' ? cw - 20 : cw * 0.5, lineBreak: false, characterSpacing: kalit === 'korporativ' ? 0.6 : 0 });
          doc.font(r[2] ? F.b : F.r).fontSize(r[2] ? 11 : 10).fillColor(C.ink)
             .text(String(r[1]), kalit === 'korporativ' ? x + 10 : x + cw * 0.5, y + (kalit === 'korporativ' ? 15 : 6.5), { width: cw * 0.5 - 10, lineBreak: false, align: kalit === 'korporativ' ? 'left' : 'right' });
        });
        doc.y = top + per * rh + 14;
      }

      /* ======== 3–4. BANDLAR ======== */
      bolim(3, "To'lov tartibi va tomonlarning majburiyatlari");
      bandlar(3, B.BANDLAR.tolov());
      bolim(4, "Raqamni Xaridor nomiga o'tkazish");
      bandlar(4, B.BANDLAR.otkazish());

      /* ======== 5. TO'LOV JADVALI ======== */
      bolim(5, "To'lov jadvali");
      const col = { m: X + 8, d: X + 50, s: X + W * 0.42, h: X + W * 0.62 };
      const sw = W * 0.18, hw = X + W - col.h - 8;
      const tH = 22, rH = kalit === 'korporativ' ? 19 : 17;
      const bosh = () => {
        joy(tH + rH * 3); const y = doc.y;
        if(kalit === 'klassik'){ doc.save().rect(X, y, W, tH).fill(C.asosiy).restore(); }
        else if(kalit === 'korporativ'){ doc.save().roundedRect(X, y, W, tH, 6).fill(C.asosiy).restore(); }
        else { hair(y, X, X + W, C.asosiy, 1.2); hair(y + tH, X, X + W, C.asosiy, 1.2); doc.save().rect(X, y + 1, W, tH - 2).fill(C.soft).restore(); }
        const rang = kalit === 'davlat' ? C.asosiy : '#FFFFFF';
        doc.font(kalit === 'davlat' ? F.b : F.sb).fontSize(7.8).fillColor(rang);
        doc.text('Nº', col.m, y + 7.5, { width: 30, lineBreak: false, characterSpacing: 0.6 });
        doc.text("TO'LOV SANASI", col.d, y + 7.5, { width: 110, lineBreak: false, characterSpacing: 0.6 });
        doc.text('SUMMASI', col.s, y + 7.5, { width: sw, align: 'right', lineBreak: false, characterSpacing: 0.6 });
        doc.text('HOLATI', col.h, y + 7.5, { width: hw, align: 'right', lineBreak: false, characterSpacing: 0.6 });
        doc.y = y + tH;
      };
      bosh();
      payments.forEach((p, i) => {
        if(doc.y + rH > PH - PAST){ doc.addPage(); bosh(); }
        const y = doc.y, st = B.paymentState(p, now);
        if(i % 2 === 1 && kalit !== 'klassik') doc.save().rect(X, y, W, rH).fill(C.zebra).restore();
        if(kalit === 'klassik'){
          doc.save().lineWidth(0.5).strokeColor(C.line).rect(X, y, W, rH).stroke()
             .moveTo(col.d - 8, y).lineTo(col.d - 8, y + rH).moveTo(col.s - 8, y).lineTo(col.s - 8, y + rH).moveTo(col.h - 4, y).lineTo(col.h - 4, y + rH).stroke().restore();
        } else hair(y + rH, X, X + W, C.line, 0.4);
        const ty = y + (rH - 9) / 2 + 0.5;
        doc.font(F.b).fontSize(9).fillColor(C.ink).text(String(p.month), col.m, ty, { width: 30, lineBreak: false });
        doc.font(F.r).fontSize(9).fillColor(C.body).text(B.fmtDate(p.dueDate), col.d, ty, { width: 110, lineBreak: false });
        doc.font(F.b).fontSize(9).fillColor(C.ink).text(pul(pSum(p)), col.s, ty, { width: sw, align: 'right', lineBreak: false });
        const rang = st === 'paid' ? C.ok : st === 'overdue' ? C.kech : C.kut;
        if(kalit === 'korporativ'){
          const lab = B.STATE_LABELS[st];
          doc.font(F.b).fontSize(7.6);
          const pw = doc.widthOfString(lab) + 16, px = X + W - 8 - pw;
          const fon = st === 'paid' ? '#DCFCE7' : st === 'overdue' ? '#FEE2E2' : '#EEF2F7';
          doc.save().roundedRect(px, y + 3, pw, rH - 6, (rH - 6) / 2).fill(fon).restore();
          doc.fillColor(rang).text(lab, px, y + (rH - 7.6) / 2 + 0.6, { width: pw, align: 'center', lineBreak: false });
        } else {
          doc.font(st === 'upcoming' ? F.r : F.b).fontSize(8.8).fillColor(rang).text(B.STATE_LABELS[st], col.h, ty, { width: hw, align: 'right', lineBreak: false });
        }
        doc.y = y + rH;
      });
      /* JAMI */
      {
        joy(28); const y = doc.y;
        doc.save().rect(X, y, W, 24).fill(kalit === 'korporativ' ? C.soft : C.soft).restore();
        hair(y, X, X + W, C.asosiy, 1);
        doc.font(F.b).fontSize(10).fillColor(C.asosiy)
           .text('JAMI', col.m, y + 7.5, { lineBreak: false })
           .text(pul(total), col.s, y + 7.5, { width: sw, align: 'right', lineBreak: false })
           .text(paidN + ' / ' + months + " oy to'langan", col.h - 40, y + 7.5, { width: hw + 40, align: 'right', lineBreak: false });
        doc.y = y + 34;
      }
      /* qisqa hisob */
      {
        joy(56); const y = doc.y, bw = (W - 20) / 3;
        [["To'langan", pul(paidS), C.ok], ['Qolgan qarz', pul(qarz), C.ink], ['Kechikkan oylar', String(kechN), kechN ? C.kech : C.muted]].forEach((k, i) => {
          const x = X + i * (bw + 10);
          if(kalit === 'korporativ') doc.save().roundedRect(x, y, bw, 44, 8).fill(C.zebra).restore();
          doc.save().lineWidth(0.6).strokeColor(C.line);
          if(kalit === 'korporativ') doc.roundedRect(x, y, bw, 44, 8).stroke(); else doc.rect(x, y, bw, 44).stroke();
          doc.restore();
          if(kalit !== 'korporativ') doc.save().rect(x, y, 3, 44).fill(C.asosiy).restore();
          doc.font(kalit === 'korporativ' ? F.b : F.r).fontSize(7.6).fillColor(C.muted).text(k[0].toUpperCase(), x + 12, y + 9, { characterSpacing: 0.6, lineBreak: false });
          doc.font(F.b).fontSize(13.5).fillColor(k[2]).text(k[1], x + 12, y + 22, { width: bw - 20, lineBreak: false });
        });
        doc.y = y + 60;
      }

      /* ======== 6. YAKUNIY QOIDALAR ======== */
      bolim(6, 'Yakuniy qoidalar');
      bandlar(6, B.BANDLAR.yakun());

      /* ======== 7. REKVIZITLAR va IMZOLAR ======== */
      joy(250);
      bolim(7, 'Tomonlarning rekvizitlari va imzolari');
      {
        const top = doc.y, cw = (W - 20) / 2;
        const ustun = (x, sarl, satrlar, imzoIsm) => {
          if(kalit === 'klassik') doc.save().rect(x, top, cw, 20).fill(C.asosiy).restore();
          else if(kalit === 'korporativ') doc.save().roundedRect(x, top, cw, 22, 6).fill(C.soft).restore();
          else { hair(top + 19, x, x + cw, C.asosiy, 1); }
          doc.font(kalit === 'davlat' ? F.b : F.sb).fontSize(9).fillColor(kalit === 'klassik' ? '#FFFFFF' : C.asosiy)
             .text(sarl, x + 10, top + 6.5, { width: cw - 20, characterSpacing: 1.2, lineBreak: false });
          let y = top + 30;
          satrlar.forEach(([k, v]) => {
            doc.font(F.r).fontSize(8.6).fillColor(C.muted).text(k, x, y, { width: 72, lineBreak: false });
            doc.font(F.b).fontSize(9.2).fillColor(C.ink).text(v, x + 74, y - 0.5, { width: cw - 74 });
            y = Math.max(doc.y, y + 12) + 3;
          });
          return y;
        };
        const y1 = ustun(X, 'SOTUVCHI', [['Nomi:', '«' + B.SELLER_NAME + '»'], ['Manzil:', B.SELLER_ADDRESS], ['Telefon:', B.SUPPORT_PHONE], ['Sayt:', B.SELLER_SITE]]);
        const y2 = ustun(X + cw + 20, 'XARIDOR', [['F.I.Sh.:', ism], ['Pasport:', pas], ['JSHSHIR:', jsh], ['Manzil:', String(contract.permanentAddress || '').trim() || '—'], ['Telefon:', contract.customerPhone || '—']]);
        const sy = Math.max(y1, y2) + 34;
        /* imzo: ______________ / RUSTAMOV A. O. / */
        [[X, B.SELLER_NAME], [X + cw + 20, imzoIsm(ism) || ism]].forEach(([x, nm]) => {
          const lw = cw * 0.5;
          hair(sy, x, x + lw, C.ink, 0.7);
          doc.font(F.r).fontSize(8).fillColor(C.muted).text('(imzo)', x, sy + 4, { width: lw, align: 'center', lineBreak: false });
          /* ism bitta qatorga sig'sin — kerak bo'lsa shrift kichrayadi */
          let fs = 9.2; doc.font(F.b);
          while(fs > 6.5 && doc.fontSize(fs).widthOfString('/ ' + nm + ' /') > cw - lw - 8) fs -= 0.3;
          doc.fontSize(fs).fillColor(C.ink).text('/ ' + nm + ' /', x + lw + 6, sy - 10, { width: cw - lw - 4, lineBreak: false, ellipsis: true });
        });
        doc.font(F.b).fontSize(9).fillColor(C.muted).text("M.O'.", X, sy + 22, { lineBreak: false });
        try{ B.muhrChiz(doc, X + cw * 0.25, sy - 4, 38); }catch(e){}
        /* QR — xaridor ustuni ostida */
        const havola = B.qrHavola(contract.contractId), q = 70;
        if(havola){
          try{ B.qrChiz(doc, havola, X + W - q, sy + 18, q); }catch(e){}
          doc.font(F.r).fontSize(7.2).fillColor(C.muted).text("Hujjatni tekshirish uchun\nQR kodni skanerlang", X + cw + 20, sy + 34, { width: cw - q - 10, align: 'right' });
        }
        doc.y = sy + 18 + q + 10;
      }

      /* ======== KOLONTITUL (har sahifa) ======== */
      const r = doc.bufferedPageRange();
      for(let i = 0; i < r.count; i++){
        doc.switchToPage(r.start + i);
        doc.page.margins.bottom = 0;
        const y = PH - (kalit === 'davlat' ? 74 : 44);
        hair(y, X, X + W, kalit === 'korporativ' ? C.line : C.asosiy, kalit === 'korporativ' ? 0.5 : 0.8);
        doc.font(F.r).fontSize(7.6).fillColor(C.muted)
           .text('Shartnoma Nº ' + (contract.contractId || '') + '  ·  ' + B.SELLER_NAME + '  ·  ' + B.SELLER_SITE, X, y + 6, { width: W * 0.7, lineBreak: false });
        doc.font(F.b).fontSize(7.6).fillColor(C.asosiy).text((i + 1) + ' / ' + r.count, X, y + 6, { width: W, align: 'right', lineBreak: false });
        doc.font(F.r).fontSize(6.8).fillColor(C.muted)
           .text('Hujjat haqiqiyligini ' + B.VERIFY_URL + ' sahifasida yoki QR kod orqali tekshirish mumkin.', X, y + 17, { width: W, align: 'center', lineBreak: false });
      }
      doc.end();
    }catch(e){ reject(e); }
  });
}

module.exports = { buildThemed, MAVZU, uzSana };
