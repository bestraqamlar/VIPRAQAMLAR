/* ==================================================================
   V271 — KREDIT HISOBOTI PDF (kunlik / haftalik / oylik) — bank uslubi
   ------------------------------------------------------------------
   Tuzilishi:
     sarlavha (logo, hisobot nomi, davr, raqami)  →  asosiy ko'rsatkichlar
     (KPI kartochkalari)  →  jadval(lar)  →  diagramma (haftalik/oylik)
     →  maqsad (oyiga +30%)  →  pastki qator (rekvizit, sahifa).
   Hisob — assets/kredit-stat.js (admin paneldagi bilan AYNAN bir xil).
   ================================================================== */
const PDFDocument = require('pdfkit');
const KS = require('../../../assets/kredit-stat.js');
let LOGO = null; try { LOGO = require('./logoVip'); } catch (e) {}

const C = { ink: '#151B23', red: '#C8102E', muted: '#667085', line: '#D0D5DD', soft: '#F4F6F9', zebra: '#F8F9FB', green: '#067647', amber: '#B54708', blue: '#1D4ED8' };
const W = 595.28, H = 841.89, M = 36, CW = W - 2 * M;

function wa(x) {
  return require('./pdfMatn').lotin(String(x == null ? '' : x)).replace(/[ʻʼ′´`‘’]/g, "'").replace(/№/g, 'No.').replace(/[−‒–—]/g, '-')
    .replace(/[^\x20-\x7E -ÿ]/g, '');
}
const son = (n) => Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
/* V273: dollar summalar KURS bo'yicha so'mga o'girilib umumiyga qo'shiladi */
let KURS = 12000;
const pul = (o) => son((o.UZS || 0) + (o.USD || 0) * KURS) + " so'm";
const sm = (usd, n) => son(usd ? n * KURS : n) + (usd ? ' *' : '');
const p2 = (n) => String(n).padStart(2, '0');
const sana = (ts) => { const d = new Date(Number(ts) + KS.TZ); return p2(d.getUTCDate()) + '.' + p2(d.getUTCMonth() + 1) + '.' + d.getUTCFullYear(); };
const sanaVaqt = (ts) => { const d = new Date(Number(ts) + KS.TZ); return sana(ts) + ' ' + p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()); };
const OYLAR = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
const oyNomi = (k) => { const [y, m] = k.split('-'); return OYLAR[Number(m) - 1] + ' ' + y; };
const foiz = (v) => v == null ? '-' : (v > 0 ? '+' : '') + v.toFixed(1) + '%';

function yarat(opts) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: 'A4', margin: M, bufferPages: true, info: { Title: wa(opts.sarlavha), Author: 'VIP RAQAMLAR' } }); require('./pdfMatn').kiyin(doc);   /* V278: kirill/ʻ belgilar PDF'da buzilmasin */
      const bufs = []; doc.on('data', b => bufs.push(b)); doc.on('end', () => resolve(Buffer.concat(bufs)));
      opts.chiz(doc);
      /* pastki qator har sahifada */
      const r = doc.bufferedPageRange();
      for (let i = 0; i < r.count; i++) {
        doc.switchToPage(i); doc.page.margins.bottom = 0;
        doc.moveTo(M, H - 40).lineTo(W - M, H - 40).lineWidth(.6).strokeColor(C.line).stroke();
        doc.font('Helvetica').fontSize(7).fillColor(C.muted)
          .text(wa('VIP RAQAMLAR  ·  Toshkent sh., Chilonzor t., 8-mavze, 13B  ·  Ichki hisobot - maxfiy'), M, H - 32, { width: CW - 80, lineBreak: false })
          .text((i + 1) + ' / ' + r.count, W - M - 80, H - 32, { width: 80, align: 'right', lineBreak: false });
      }
      doc.end();
    } catch (e) { reject(e); }
  });
}

function sarlavha(doc, nom, davr, raqam, now) {
  if (LOGO && LOGO.rang) { try { doc.image(LOGO.rang, M, 26, { height: 34 }); } catch (e) {} }
  doc.font('Helvetica-Bold').fontSize(16).fillColor(C.ink).text(wa(nom), M + 110, 26, { width: CW - 110, align: 'right' });
  doc.font('Helvetica').fontSize(9).fillColor(C.muted).text(wa(davr), M + 110, 47, { width: CW - 110, align: 'right' });
  doc.rect(M, 70, CW, 2).fill(C.red);
  doc.rect(M, 72, CW, .6).fill(C.ink);
  doc.font('Helvetica').fontSize(7.5).fillColor(C.muted)
    .text(wa('Hisobot No. ' + raqam + '   ·   Tuzilgan: ' + sanaVaqt(now) + ' (Toshkent)   ·   Dollar so\'mga o\'girilgan: $1 = ' + son(KURS) + " so'm (* - dollar shartnoma)"), M, 78, { width: CW });
  return 98;
}
function bolim(doc, y, matn) {
  if (y > H - 120) { doc.addPage(); y = M; }
  doc.rect(M, y, 3, 13).fill(C.red);
  doc.font('Helvetica-Bold').fontSize(10.5).fillColor(C.ink).text(wa(matn).toUpperCase(), M + 9, y + 1.5, { characterSpacing: .4 });
  return y + 22;
}
function kpi(doc, y, items) {
  const n = items.length, gap = 8, w = (CW - gap * (n - 1)) / n, h = 60;
  items.forEach((it, i) => {
    const x = M + i * (w + gap);
    doc.roundedRect(x, y, w, h, 6).fill(C.soft);
    doc.rect(x, y + 8, 2.5, h - 16).fill(it.rang || C.ink);
    doc.font('Helvetica').fontSize(7.2).fillColor(C.muted).text(wa(it.l).toUpperCase(), x + 10, y + 9, { width: w - 16, characterSpacing: .3 });
    const qat = String(it.v).split(' + ');
    if (qat.length > 1) {
      doc.font('Helvetica-Bold').fontSize(10.5).fillColor(it.rang || C.ink).text(wa(qat[0]), x + 10, y + 20, { width: w - 16, lineBreak: false, ellipsis: true });
      doc.font('Helvetica-Bold').fontSize(9).fillColor(it.rang || C.ink).text(wa('+ ' + qat.slice(1).join(' + ')), x + 10, y + 32, { width: w - 16, lineBreak: false, ellipsis: true });
    } else doc.font('Helvetica-Bold').fontSize(it.kichik ? 11 : 13).fillColor(it.rang || C.ink).text(wa(it.v), x + 10, y + 21, { width: w - 16, lineBreak: false, ellipsis: true });
    if (it.s) doc.font('Helvetica').fontSize(6.8).fillColor(C.muted).text(wa(it.s), x + 10, y + 45, { width: w - 16, height: 10, ellipsis: true });
  });
  return y + h + 14;
}
/* cols: [{t, w, a:'right'|'left'|'center', f(row)}] ; rows ; jami: row */
function jadval(doc, y, cols, rows, jami) {
  const sum = cols.reduce((s, c) => s + c.w, 0), k = CW / sum, RH = 17;
  const bosh = () => {
    doc.rect(M, y, CW, 20).fill(C.ink);
    let x = M;
    cols.forEach(c => { doc.font('Helvetica-Bold').fontSize(7.4).fillColor('#FFFFFF').text(wa(c.t), x + 5, y + 6.5, { width: c.w * k - 10, align: c.a || 'left', lineBreak: false }); x += c.w * k; });
    y += 20;
  };
  bosh();
  if (!rows.length) {
    doc.rect(M, y, CW, 26).fill(C.zebra);
    doc.font('Helvetica-Oblique').fontSize(8.5).fillColor(C.muted).text(wa('Bu davrda yozuv yo\'q'), M, y + 9, { width: CW, align: 'center' });
    return y + 34;
  }
  rows.forEach((r, i) => {
    if (y > H - 70) { doc.addPage(); y = M; bosh(); }
    if (i % 2) doc.rect(M, y, CW, RH).fill(C.zebra);
    let x = M;
    cols.forEach(c => { doc.font(c.b ? 'Helvetica-Bold' : 'Helvetica').fontSize(7.8).fillColor(c.rang ? c.rang(r) : C.ink).text(wa(c.f(r, i)), x + 5, y + 5, { width: c.w * k - 10, align: c.a || 'left', lineBreak: false, ellipsis: true }); x += c.w * k; });
    y += RH;
  });
  if (jami) {
    if (y > H - 70) { doc.addPage(); y = M; }
    doc.moveTo(M, y).lineTo(W - M, y).lineWidth(1).strokeColor(C.ink).stroke();
    const ikki = jami.some(v => String(v || '').includes(' + '));
    const jh = ikki ? 28 : 20;
    doc.rect(M, y, CW, jh).fill('#EEF1F5');
    let x = M;
    cols.forEach((c, i) => { const v = jami[i]; if (v != null && v !== '') {
      const q = String(v).split(' + ');
      doc.font('Helvetica-Bold').fontSize(8).fillColor(C.ink).text(wa(q[0]), x + 5, y + (ikki ? 5 : 6.5), { width: c.w * k - 10, align: c.a || 'left', lineBreak: false });
      if (q.length > 1) doc.text(wa('+ ' + q.slice(1).join(' + ')), x + 5, y + 15, { width: c.w * k - 10, align: c.a || 'left', lineBreak: false });
    } x += c.w * k; });
    y += jh;
  }
  return y + 14;
}
function diagramma(doc, y, kunlar, kurs) {
  if (y > H - 200) { doc.addPage(); y = M; }
  const h = 110, x0 = M + 30, w = CW - 40;
  const vals = kunlar.map(d => KS.ekv(d.tushum, kurs)), max = Math.max(1, ...vals);
  doc.rect(M, y, CW, h + 34).fill(C.soft);
  [0, .5, 1].forEach(f => { const yy = y + 12 + h - h * f; doc.moveTo(x0, yy).lineTo(x0 + w, yy).lineWidth(.4).strokeColor(C.line).stroke();
    doc.font('Helvetica').fontSize(6).fillColor(C.muted).text(son(max * f / (max >= 1e6 ? 1e6 : 1)) + (max >= 1e6 ? 'm' : ''), M + 2, yy - 3, { width: 26, align: 'right' }); });
  const bw = w / vals.length;
  vals.forEach((v, i) => {
    const bh = h * v / max, x = x0 + i * bw + bw * .18;
    doc.rect(x, y + 12 + h - bh, bw * .64, Math.max(bh, v ? 1 : 0)).fill(i === vals.length - 1 ? C.red : C.ink);
    if (vals.length <= 31 && (vals.length <= 10 || i % 3 === 0 || i === vals.length - 1)) doc.font('Helvetica').fontSize(5.8).fillColor(C.muted).text((kunlar[i].yorliq || (kunlar[i].kun.slice(8, 10) + '.' + kunlar[i].kun.slice(5, 7))), x - 4, y + h + 16, { width: bw * .64 + 8, align: 'center' });
  });
  doc.font('Helvetica').fontSize(6.5).fillColor(C.muted).text(wa((kunlar[0] && kunlar[0].yorliq ? 'Oylik' : 'Kunlik') + ' tushum, so\'m ($1 = ' + son(kurs) + ' so\'m)'), M + 6, y + h + 25);
  return y + h + 48;
}

/* ===================== KUNLIK ===================== */
function kunlik(contracts, o) {
  const now = o.now, kurs = o.kurs, dan = KS.kunBoshi(now), gacha = dan + KS.KUN;
  const d = KS.davr(contracts, dan, gacha, { now, kurs }), pf = KS.portfel(contracts, { now, kurs });
  return yarat({ sarlavha: 'Kunlik kredit hisoboti ' + sana(now), chiz: (doc) => {
    let y = sarlavha(doc, 'KUNLIK KREDIT HISOBOTI', sana(now) + ' kun yakuni bo\'yicha', 'K-' + KS.kunKalit(now).replace(/-/g, ''), now);
    const ob = KS.davr(contracts, KS.oyBoshi(now), gacha, { now, kurs });   /* oy boshidan (har oy 0 dan) */
    y = kpi(doc, y, [
      { l: 'Yangi shartnomalar', v: d.yangi.length + ' ta', s: 'bugun rasmiylashtirilgan', rang: C.blue },
      { l: 'Berilgan kredit (jami)', v: pul(d.berilgan), s: 'kreditga: ' + pul(d.kredit), kichik: true },
      { l: 'Bugungi tushum', v: pul(d.tushum), s: d.tush.length + ' ta to\'lov', rang: C.green, kichik: true },
      { l: oyNomi(KS.oyKalit(now)).split(' ')[0] + ' 1-kunidan', v: pul(ob.tushum), s: ob.tush.length + ' ta to\'lov · ' + ob.yangi.length + ' ta kredit', rang: C.green, kichik: true }
    ]);
    y = bolim(doc, y, 'Bugun berilgan kreditlar');
    y = jadval(doc, y, [
      { t: 'No.', w: 30, a: 'center', f: (r, i) => i + 1 },
      { t: 'Shartnoma', w: 62, f: r => r.contractId, b: true },
      { t: 'Mijoz (F.I.O.)', w: 120, f: r => r.ism },
      { t: 'Raqam', w: 80, f: r => r.raqam },
      { t: 'Muddat', w: 40, a: 'center', f: r => r.oy + ' oy' },
      { t: 'Oylik to\'lov', w: 70, a: 'right', f: r => sm(r.usd, r.oylik) },
      { t: '1-oy to\'lovi', w: 66, a: 'right', f: r => sm(r.usd, r.birinchi) },
      { t: 'Jami summa', w: 78, a: 'right', f: r => sm(r.usd, r.jami), b: true }
    ], d.yangi, ['', 'JAMI', d.yangi.length + ' ta mijoz', '', '', '', '', pul(d.berilgan)]);
    y = bolim(doc, y, 'Bugun qabul qilingan to\'lovlar');
    y = jadval(doc, y, [
      { t: 'No.', w: 30, a: 'center', f: (r, i) => i + 1 },
      { t: 'Vaqt', w: 50, f: r => r.oy === 1 ? 'boshlang\'ich' : sanaVaqt(r.ts).slice(11) },
      { t: 'Shartnoma', w: 66, f: r => r.contractId, b: true },
      { t: 'Mijoz', w: 140, f: r => r.ism },
      { t: 'Raqam', w: 86, f: r => r.raqam },
      { t: 'Oy', w: 34, a: 'center', f: r => r.oy + '-oy' },
      { t: 'Summa', w: 84, a: 'right', f: r => sm(r.usd, r.summa), b: true, rang: () => C.green }
    ], d.tush, ['', '', 'JAMI', d.tush.length + ' ta to\'lov', '', '', pul(d.tushum)]);
    y = bolim(doc, y, 'Portfel holati');
    const u = KS.undiruv(contracts, KS.oyBoshi(now), KS.oyQosh(now, 1), { now, kurs });
    kpi(doc, y, [
      { l: 'Qolgan qarz (faol)', v: pul(pf.qarz), kichik: true },
      { l: 'Oy undiruvi', v: u.foiz == null ? '-' : u.foiz.toFixed(1) + '%', s: pul(u.tolandi) + ' / ' + pul(u.kerak), rang: u.foiz == null ? C.ink : (u.foiz >= 90 ? C.green : u.foiz >= 70 ? C.amber : C.red), kichik: true },
      { l: 'Muddati o\'tgan', v: pul(pf.kech), rang: pf.kech.UZS || pf.kech.USD ? C.red : C.green, kichik: true },
      { l: 'Oyiga kutilayotgan', v: pul(pf.oqim), s: 'barcha faol shartnomalar', kichik: true }
    ]);
  } });
}

/* ===================== DAVRIY (haftalik / oylik) ===================== */
function davriy(contracts, o) {
  const now = o.now, kurs = o.kurs, tur = o.tur;
  /* V275: HAR OY 0 DAN — hafta = oy ichidagi hafta (1-7, 8-14 ...), oy = 1-kundan,
     yil = 1-yanvardan. Taqqoslash: oldingi shunday davr bilan. */
  const gacha = KS.kunBoshi(now) + KS.KUN;
  const oh = KS.oyHaftasi(now), ooh = KS.oldingiOyHaftasi(now);
  const dan = tur === 'oy' ? KS.oyBoshi(now) : tur === 'yil' ? KS.yilBoshi(now) : oh.dan;
  const oldDan = tur === 'oy' ? KS.oyQosh(now, -1) : tur === 'yil' ? KS.yilQosh(now, -1) : ooh.dan;
  const oldGacha = tur === 'hafta' ? ooh.gacha : dan;
  const d = KS.davr(contracts, dan, gacha, { now, kurs }), old = KS.davr(contracts, oldDan, oldGacha, { now, kurs });
  const pf = KS.portfel(contracts, { now, kurs }), oy = KS.oylar(contracts, 6, { now, kurs, maqsad: o.maqsad });
  const osish = old.tushumEkv > 0 ? (d.tushumEkv - old.tushumEkv) / old.tushumEkv * 100 : null;
  const nom = tur === 'oy' ? 'OYLIK KREDIT HISOBOTI' : tur === 'yil' ? 'YILLIK KREDIT HISOBOTI' : 'HAFTALIK KREDIT HISOBOTI';
  const davrMatn = tur === 'oy' ? oyNomi(KS.oyKalit(now)) + ' (' + sana(dan) + ' - ' + sana(now) + ')'
    : tur === 'yil' ? KS.yilKalit(now) + '-yil (' + sana(dan) + ' - ' + sana(now) + ')'
    : oyNomi(KS.oyKalit(now)) + ', ' + oh.n + '-hafta (' + sana(dan) + ' - ' + sana(now) + ')';
  const yilOy = tur === 'yil' ? KS.yilOylari(contracts, now, { now, kurs }) : null;
  return yarat({ sarlavha: nom + ' ' + davrMatn, chiz: (doc) => {
    let y = sarlavha(doc, nom, davrMatn, (tur === 'oy' ? 'O-' : tur === 'yil' ? 'Y-' : 'H-') + KS.kunKalit(now).replace(/-/g, ''), now);
    y = kpi(doc, y, [
      { l: 'Jami tushum', v: pul(d.tushum), s: d.tush.length + ' ta to\'lov', rang: C.green, kichik: true },
      { l: 'O\'rtacha kunlik', v: pul(d.ortachaKunlik), s: d.kunSoni + ' kun bo\'yicha', kichik: true },
      { l: 'Yangi kreditlar', v: d.yangi.length + ' ta', s: pul(d.berilgan), rang: C.blue },
      { l: tur === 'yil' ? 'O\'tgan yilga nisbatan' : tur === 'oy' ? 'O\'tgan oyga nisbatan' : 'Oldingi haftaga nisbatan', v: foiz(osish), s: 'farq: ' + son(d.tushumEkv - old.tushumEkv) + " so'm", rang: osish == null ? C.ink : (osish >= 0 ? C.green : C.red) }
    ]);
    /* maqsad */
    const j = oy.joriy;
    y = bolim(doc, y, 'Maqsad: har oy +' + oy.maqsadFoiz + '% o\'sish');
    const bh = 44; doc.roundedRect(M, y, CW, bh, 6).fill(C.soft);
    const pr = Math.max(0, Math.min(1, (j.bajarildi || 0) / 100));
    doc.font('Helvetica-Bold').fontSize(9).fillColor(C.ink).text(wa('Shu oy tushumi: ' + son(j.tushum) + " so'm   ·   Maqsad: " + son(j.maqsad) + "   ·   Prognoz: " + son(j.prognoz) + ' (' + foiz(j.prognozOsish) + ')'), M + 10, y + 8, { width: CW - 20 });
    doc.roundedRect(M + 10, y + 26, CW - 20, 8, 4).fill('#E4E7EC');
    doc.roundedRect(M + 10, y + 26, Math.max(4, (CW - 20) * pr), 8, 4).fill(pr >= 1 ? C.green : (pr >= .6 ? C.amber : C.red));
    y += bh + 6;
    doc.font('Helvetica').fontSize(7.5).fillColor(C.muted).text(wa((j.bajarildi == null ? 'Oldingi oy ma\'lumoti yo\'q' : 'Bajarildi: ' + j.bajarildi.toFixed(0) + '%') + '   ·   Maqsadga yetish uchun kuniga o\'rtacha ' + son(j.kerakKunlik) + " so'm kerak (" + j.qolganKun + ' kun qoldi)' + (oy.ortachaOsish != null ? '   ·   O\'rtacha oylik o\'sish: ' + foiz(oy.ortachaOsish) : '')), M, y, { width: CW });
    y += 20;
    const u = KS.undiruv(contracts, KS.oyBoshi(now), KS.oyQosh(now, 1), { now, kurs });
    y = bolim(doc, y, 'To\'lov intizomi - ' + oyNomi(KS.oyKalit(now)));
    y = kpi(doc, y, [
      { l: 'Oyiga to\'lanishi kerak', v: pul(u.oyiga), s: 'jadval bo\'yicha butun oy', kichik: true },
      { l: 'Bugungacha kerak edi', v: pul(u.kerak), s: u.kerakSoni + ' ta to\'lov', kichik: true },
      { l: 'Shundan to\'landi', v: pul(u.tolandi), s: u.tolandiSoni + ' ta to\'lov', rang: C.green, kichik: true },
      { l: 'Undiruv darajasi', v: u.foiz == null ? '-' : u.foiz.toFixed(1) + '%', s: 'to\'langan / kerak', rang: u.foiz == null ? C.ink : (u.foiz >= 90 ? C.green : u.foiz >= 70 ? C.amber : C.red) }
    ]);
    if (tur === 'yil') {
      /* yil: oylar kesimida (har oy 0 dan), diagramma ham oylar bo'yicha */
      y = bolim(doc, y, KS.yilKalit(now) + '-yil: oylar kesimida');
      const jY = (k) => yilOy.reduce((s, x) => s + x[k], 0);
      y = jadval(doc, y, [
        { t: 'Oy', w: 90, f: r => oyNomi(r.oy) + (r.joriy ? ' *' : ''), b: true },
        { t: 'Yangi', w: 40, a: 'center', f: r => r.yangiSoni || '-' },
        { t: 'Berilgan, so\'m', w: 100, a: 'right', f: r => son(r.berilganEkv) },
        { t: 'Tushum, so\'m', w: 100, a: 'right', f: r => son(r.tushumEkv), b: true, rang: () => C.green },
        { t: 'O\'zgarish', w: 82, a: 'right', f: r => r.osishBirlik == null ? '-' : (r.osishBirlik > 0 ? '+' : '') + son(r.osishBirlik), rang: r => r.osishBirlik == null ? C.muted : (r.osishBirlik >= 0 ? C.green : C.red) },
        { t: 'O\'sish', w: 56, a: 'right', f: r => r.joriy ? '-' : foiz(r.osishFoiz), rang: r => r.osishFoiz == null || r.joriy ? C.muted : (r.osishFoiz >= oy.maqsadFoiz ? C.green : (r.osishFoiz >= 0 ? C.amber : C.red)), b: true }
      ], yilOy, ['JAMI', String(jY('yangiSoni')), son(jY('berilganEkv')), son(jY('tushumEkv')), '', '']);
      const ortOy = yilOy.length ? jY('tushumEkv') / yilOy.length : 0;
      doc.font('Helvetica').fontSize(7.5).fillColor(C.muted).text(wa('O\'rtacha oylik tushum: ' + son(ortOy) + " so'm   ·   O'rtacha kunlik: " + pul(d.ortachaKunlik)), M, y - 8, { width: CW });
      y += 8;
      y = diagramma(doc, y, yilOy.map(m => ({ kun: m.oy + '-01', yorliq: oyNomi(m.oy).slice(0, 3), tushum: m.tushum })), kurs);
    } else {
      y = bolim(doc, y, 'Kunlar kesimida');
      const kj = (k) => d.kunlar.reduce((s, x) => s + x[k], 0);
      y = jadval(doc, y, [
        { t: 'Sana', w: 60, f: r => sana(r.ts), b: true },
        { t: 'Yangi', w: 36, a: 'center', f: r => r.yangiSoni || '-' },
        { t: 'Berilgan kredit, so\'m', w: 120, a: 'right', f: r => (r.berilgan.UZS || r.berilgan.USD) ? son(KS.ekv(r.berilgan, KURS)) : '-' },
        { t: 'To\'lovlar soni', w: 60, a: 'center', f: r => r.tolovSoni || '-' },
        { t: 'Tushum, so\'m', w: 120, a: 'right', f: r => (r.tushum.UZS || r.tushum.USD) ? son(KS.ekv(r.tushum, KURS)) : '-', rang: () => C.green, b: true }
      ], d.kunlar, ['JAMI', String(kj('yangiSoni')), son(KS.ekv(d.berilgan, KURS)), String(kj('tolovSoni')), son(KS.ekv(d.tushum, KURS))]);
      doc.font('Helvetica').fontSize(7.5).fillColor(C.muted).text(wa('O\'rtacha kunlik tushum: ' + pul(d.ortachaKunlik) + '   ·   O\'rtacha kunlik berilgan: ' + pul(d.ortachaKunlikBerilgan)), M, y - 8, { width: CW });
      y += 8;
      y = diagramma(doc, y, d.kunlar, kurs);
    }
    if (tur !== 'yil') {
    y = bolim(doc, y, 'Oylar dinamikasi (6 oy)');
    y = jadval(doc, y, [
      { t: 'Oy', w: 90, f: r => oyNomi(r.oy) + (r.joriy ? ' *' : ''), b: true },
      { t: 'Yangi', w: 40, a: 'center', f: r => r.yangiSoni },
      { t: 'Berilgan, so\'m', w: 100, a: 'right', f: r => son(r.berilganEkv) },
      { t: 'Tushum, so\'m', w: 100, a: 'right', f: r => son(r.tushumEkv), b: true },
      { t: 'O\'zgarish', w: 82, a: 'right', f: r => r.osishBirlik == null ? '-' : (r.osishBirlik > 0 ? '+' : '') + son(r.osishBirlik), rang: r => r.osishBirlik == null ? C.muted : (r.osishBirlik >= 0 ? C.green : C.red) },
      { t: 'O\'sish', w: 56, a: 'right', f: r => foiz(r.osishFoiz), rang: r => r.osishFoiz == null ? C.muted : (r.osishFoiz >= oy.maqsadFoiz ? C.green : (r.osishFoiz >= 0 ? C.amber : C.red)), b: true }
    ], oy.oylar, null);
    }
    doc.font('Helvetica').fontSize(7).fillColor(C.muted).text(wa('* joriy oy - hali tugamagan. O\'sish rangi: yashil - maqsad (+' + oy.maqsadFoiz + '%) bajarilgan, sariq - o\'sish bor, qizil - pasayish.'), M, y - 8, { width: CW });
    y += 10;
    if (tur === 'oy') {
      y = bolim(doc, y, 'Davrda berilgan kreditlar');
      jadval(doc, y, [
        { t: 'Sana', w: 56, f: r => sana(r.berilgan) },
        { t: 'Shartnoma', w: 62, f: r => r.contractId, b: true },
        { t: 'Mijoz', w: 130, f: r => r.ism },
        { t: 'Raqam', w: 82, f: r => r.raqam },
        { t: 'Muddat', w: 40, a: 'center', f: r => r.oy + ' oy' },
        { t: 'Oylik', w: 64, a: 'right', f: r => sm(r.usd, r.oylik) },
        { t: 'Jami', w: 78, a: 'right', f: r => sm(r.usd, r.jami), b: true }
      ], d.yangi, ['', 'JAMI', d.yangi.length + ' ta', '', '', '', pul(d.berilgan)]);
    }
  } });
}

async function hisobotPdf(contracts, opts) {
  const o = Object.assign({ now: Date.now(), kurs: 12000, tur: 'kun' }, opts || {});
  KURS = Number(o.kurs) > 0 ? Number(o.kurs) : 12000;
  const buf = o.tur === 'kun' ? await kunlik(contracts, o) : await davriy(contracts, o);
  /* Telegram izohi uchun qisqa xulosa */
  const now = o.now, kurs = o.kurs;
  const dan = o.tur === 'kun' ? KS.kunBoshi(now) : o.tur === 'oy' ? KS.oyBoshi(now) : o.tur === 'yil' ? KS.yilBoshi(now) : KS.oyHaftasi(now).dan;
  const d = KS.davr(contracts, dan, KS.kunBoshi(now) + KS.KUN, { now, kurs });
  const oy = KS.oylar(contracts, 2, { now, kurs, maqsad: o.maqsad });
  const nom = ({ kun: 'Kunlik', hafta: 'Haftalik', oy: 'Oylik', yil: 'Yillik' })[o.tur] || 'Kunlik';
  const ob = KS.davr(contracts, KS.oyBoshi(now), KS.kunBoshi(now) + KS.KUN, { now, kurs });
  const izoh = '📊 ' + nom + ' kredit hisoboti — ' + sana(now) + '\n\n' +
    '🆕 Yangi kreditlar: ' + d.yangi.length + ' ta · ' + pul(d.berilgan) + '\n' +
    '💰 Tushum: ' + pul(d.tushum) + ' (' + d.tush.length + ' ta to‘lov)\n' +
    (o.tur !== 'kun' ? '📈 O‘rtacha kunlik: ' + pul(d.ortachaKunlik) + '\n' : '') +
    (o.tur === 'kun' || o.tur === 'hafta' ? '🗓 Oy boshidan (1-kundan): ' + pul(ob.tushum) + '\n' : '') +
    '🎯 Oylik maqsad (+' + oy.maqsadFoiz + '%): ' + (oy.joriy.bajarildi == null ? '—' : oy.joriy.bajarildi.toFixed(0) + '% bajarildi') +
    (oy.joriy.prognozOsish != null ? ' · prognoz ' + foiz(oy.joriy.prognozOsish) : '');
  const nomFayl = nom + '-kredit-hisobot-' + KS.kunKalit(now) + '.pdf';
  return { buf, izoh, nom: nomFayl };
}
module.exports = { hisobotPdf, wa, pul, son };
