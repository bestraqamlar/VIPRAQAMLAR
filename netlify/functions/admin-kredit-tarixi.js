/* ==================================================================
   V240 — KREDIT TARIXI (admin)
     action 'tekshir' — yangi shartnoma kiritilayotganda pasport/telefon
                        bo'yicha mijozning OLDINGI tarixi (qora ro'yxat).
                        Faqat qisqa xulosa qaytadi (oylar ro'yxatisiz).
     action 'pdf'     — "Kredit tarixi ma'lumotnomasi" PDF (base64).
   Hisob: lib/kreditReyting.js. Bu ICHKI baho — davlat KATM tarixi emas.
   ================================================================== */
const admin = require('firebase-admin');
const crypto = require('crypto');
const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');
const { requireAdmin } = require('./lib/adminAuth');
const R = require('./lib/kreditReyting');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n')
    })
  });
}
const db = admin.firestore();
try { db.settings({ preferRest: true }); } catch (e) {}

const H = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const xato = (kod, m) => ({ statusCode: kod, headers: H, body: JSON.stringify({ ok: false, error: m }) });

async function hammaShartnomalar(){
  const snap = await db.collection('credit_contracts').get();
  return snap.docs.map(d => Object.assign({ id: d.id }, d.data()));
}
function qisqaXulosa(p){
  const o = Object.assign({}, p); delete o.oylar; return o;
}

/* ---------------- PDF ---------------- */
const RANG = { ok:'#1B7A4B', kam:'#C99A06', orta:'#D9730D', jiddiy:'#C4321F', muammo:'#7A1712', kelmagan:'#9AA3B2' };
const DRANG = { A:'#1B7A4B', B:'#4C9A2A', C:'#C99A06', D:'#D9730D', E:'#B3261E', N:'#6B7482' };
const C = { ink:'#12161D', body:'#2B3240', muted:'#6B7482', hair:'#D7DCE4', zebra:'#F4F6F9', accent:'#B8862B' };
const M = 46, PW = 595.28, PH = 841.89, CW = PW - M * 2;
function wa(x){
  return require('./lib/pdfMatn').lotin(String(x == null ? '' : x)).replace(/[ʻʼ′´`‘’]/g, "'").replace(/№/g, 'No.').replace(/[−‒–—]/g, '-')
    .replace(/[^\x20-\x7E -ÿ“”•…]/g, '');
}
const pul = (n, cur) => Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (String(cur || '').toUpperCase() === 'USD' ? ' $' : " so'm");
function sanaT(ts){ const d = new Date(Number(ts) + 5 * 3600000); const p = (n) => String(n).padStart(2, '0'); return p(d.getUTCDate()) + '.' + p(d.getUTCMonth() + 1) + '.' + d.getUTCFullYear(); }
function niqob(pas){ const p = R.pasportKalit(pas); return p.length >= 7 ? p.slice(0, 2) + ' ' + p.slice(2, 4) + '***' + p.slice(-2) : '—'; }
function sir(){ return process.env.CONTRACT_QR_SECRET || process.env.FIREBASE_PRIVATE_KEY || 'vip'; }

function pdfQur(p, shartnomalar){
  return new Promise((resolve, reject) => {
    try{
      const doc = new PDFDocument({ size: 'A4', margin: M, bufferPages: true }); require('./lib/pdfMatn').kiyin(doc);   /* V278: kirill/ʻ belgilar PDF'da buzilmasin */
      const ch = []; doc.on('data', c => ch.push(c)); doc.on('end', () => resolve(Buffer.concat(ch))); doc.on('error', reject);
      const now = Date.now();
      const raqam = 'KT-' + new Date(now + 5 * 3600000).toISOString().slice(0, 10).replace(/-/g, '') + '-' + crypto.randomBytes(2).toString('hex').toUpperCase();
      const c0 = shartnomalar[0] || {};
      const val = c0.currency || 'UZS';

      /* sarlavha */
      doc.rect(M, 30, CW, 3).fill(C.accent);
      doc.font('Helvetica-Bold').fontSize(15).fillColor(C.ink).text('VIP RAQAMLAR', M, 46, { characterSpacing: 1.2 });
      doc.font('Helvetica').fontSize(8.4).fillColor(C.muted).text('vipraqamlar.uz  ·  +998 87 888 01 01', M, 65);
      const bx = M + CW - 176;
      doc.lineWidth(0.6).strokeColor(C.hair).rect(bx, 44, 176, 40).stroke();
      doc.font('Helvetica').fontSize(7.4).fillColor(C.muted).text('MA\'LUMOTNOMA RAQAMI', bx + 10, 51, { width: 156, characterSpacing: 0.6 });
      doc.font('Helvetica-Bold').fontSize(11).fillColor(C.ink).text(raqam, bx + 10, 63, { width: 156, lineBreak: false });
      doc.moveTo(M, 100).lineTo(M + CW, 100).lineWidth(0.8).strokeColor('#9AA3B2').stroke();

      doc.font('Helvetica-Bold').fontSize(14).fillColor(C.ink).text("KREDIT TARIXI MA'LUMOTNOMASI", M, 116, { width: CW, align: 'center', characterSpacing: 0.5 });
      doc.font('Helvetica').fontSize(8.8).fillColor(C.muted).text('Berilgan sana: ' + sanaT(now) + '   ·   Ichki to\'lov intizomi bahosi', M, 136, { width: CW, align: 'center' });

      /* mijoz va reyting */
      let y = 164;
      doc.roundedRect(M, y, CW, 104, 8).lineWidth(0.8).strokeColor(C.hair).stroke();
      doc.font('Helvetica').fontSize(7.6).fillColor(C.muted).text('MIJOZ', M + 16, y + 14, { characterSpacing: 0.8 });
      doc.font('Helvetica-Bold').fontSize(13).fillColor(C.ink).text(wa(p.ism || c0.customerName || '—'), M + 16, y + 27, { width: CW - 200 });
      doc.font('Helvetica').fontSize(9).fillColor(C.body)
        .text('Pasport: ' + niqob(c0.passportNumber) + '      Telefon: ' + wa(c0.customerPhone || '—'), M + 16, y + 50, { width: CW - 200 })
        .text('Shartnomalar: ' + p.shartnomalar + '  (faol ' + p.faol + ', yopilgan ' + p.yopilgan + ', bekor ' + p.bekor + ')', M + 16, y + 66, { width: CW - 200 });
      /* reyting nishoni */
      const dx = M + CW - 150, dc = DRANG[p.daraja] || C.ink;
      doc.roundedRect(dx, y + 12, 134, 80, 8).fill(dc);
      doc.font('Helvetica-Bold').fontSize(38).fillColor('#FFFFFF').text(p.daraja === 'N' ? '-' : p.daraja, dx, y + 18, { width: 64, align: 'center' });
      doc.font('Helvetica-Bold').fontSize(11).text(wa(p.darajaNom), dx + 60, y + 26, { width: 70 });
      doc.font('Helvetica').fontSize(9).text(p.ball == null ? 'ball: -' : 'ball: ' + p.ball + ' / 100', dx + 60, y + 44, { width: 70 });
      doc.font('Helvetica').fontSize(7.2).text(wa(p.darajaIzoh), dx + 8, y + 70, { width: 118, align: 'center' });

      /* ko'rsatkichlar */
      y += 122;
      const kat = [
        ['Jami shartnoma summasi', pul(p.jamiSumma, val)], ["To'langan", pul(p.tolanganSumma, val)], ['Qolgan qarz', pul(p.qarz, val)],
        ["Muddati kelgan oylar", String(p.kelganOylar)], ["O'z vaqtida to'langan", p.vaqtida + (p.kelganOylar ? ' (' + Math.round(p.vaqtida / p.kelganOylar * 100) + '%)' : '')],
        ['Eng katta kechikish', p.maxDpd + ' kun'], ["O'rtacha kechikish", p.ortDpd + ' kun'], ['Hozirgi kechikish', p.hozirgiDpd + ' kun']
      ];
      const kw = CW / 4;
      kat.forEach((k, i) => {
        const x = M + (i % 4) * kw, yy = y + Math.floor(i / 4) * 44;
        doc.rect(x + 2, yy, kw - 4, 40).fill(C.zebra);
        doc.font('Helvetica').fontSize(7).fillColor(C.muted).text(wa(k[0]).toUpperCase(), x + 10, yy + 7, { width: kw - 20, characterSpacing: 0.3 });
        doc.font('Helvetica-Bold').fontSize(10.5).fillColor(C.ink).text(wa(k[1]), x + 10, yy + 21, { width: kw - 20 });
      });

      /* taqsimot chizig'i */
      y += 100;
      doc.font('Helvetica-Bold').fontSize(9).fillColor(C.ink).text("TO'LOV INTIZOMI (muddati kelgan to'lovlar bo'yicha)", M, y);
      y += 16;
      const jami = Math.max(1, p.kelganOylar);
      let x = M;
      R.ORALIQ.forEach(o => {
        const n = p.oraliqlar[o.k] || 0; if(!n) return;
        const w = CW * n / jami;
        doc.rect(x, y, w, 12).fill(RANG[o.k]); x += w;
      });
      if(!p.kelganOylar) doc.rect(M, y, CW, 12).fill(C.hair);
      y += 20;
      let lx = M;
      R.ORALIQ.forEach(o => {
        doc.rect(lx, y + 2, 8, 8).fill(RANG[o.k]);
        const t = wa(o.nom) + ' (' + (o.k === 'ok' ? '0' : o.k === 'kam' ? '1-7' : o.k === 'orta' ? '8-30' : o.k === 'jiddiy' ? '31-60' : '60+') + ' kun): ' + (p.oraliqlar[o.k] || 0);
        doc.font('Helvetica').fontSize(7.4).fillColor(C.body).text(t, lx + 11, y + 2, { lineBreak: false });
        lx += doc.widthOfString(t) + 24;
      });

      /* oyma-oy jadval */
      y += 26;
      const col = { sh: M + 8, oy: M + 92, md: M + 130, sm: M + 210, hl: M + 320, kn: M + CW - 70 };
      const bosh = () => {
        doc.rect(M, y, CW, 18).fill('#EDF0F5');
        doc.font('Helvetica-Bold').fontSize(7.6).fillColor(C.muted);
        doc.text('SHARTNOMA', col.sh, y + 6).text('OY', col.oy, y + 6).text('MUDDAT', col.md, y + 6).text('SUMMA', col.sm, y + 6)
           .text('HOLAT', col.hl, y + 6).text('KECHIKISH', col.kn, y + 6, { width: 62, align: 'right' });
        y += 18;
      };
      bosh();
      p.oylar.forEach((o, i) => {
        if(y > PH - 90){ doc.addPage(); y = M; bosh(); }
        if(i % 2) doc.rect(M, y, CW, 16).fill(C.zebra);
        doc.circle(col.hl + 3, y + 8, 3).fill(RANG[o.oraliq] || C.hair);
        const hl = o.holat === 'tolangan' ? (o.dpd ? "To'langan (kechikib)" : "To'langan") : o.holat === 'kechikmoqda' ? "To'lanmagan" : 'Muddati kelmagan';
        doc.font('Helvetica').fontSize(8).fillColor(C.body)
          .text(wa(o.shartnoma), col.sh, y + 5, { width: 80, lineBreak: false })
          .text(String(o.oy), col.oy, y + 5).text(sanaT(o.muddat), col.md, y + 5)
          .text(pul(o.summa, o.valyuta), col.sm, y + 5, { width: 100, lineBreak: false })
          .text(hl, col.hl + 10, y + 5, { width: 160, lineBreak: false });
        doc.font('Helvetica-Bold').fillColor(o.dpd ? RANG[o.oraliq] : C.muted)
          .text(o.dpd == null ? '-' : (o.dpd ? o.dpd + ' kun' : '0'), col.kn, y + 5, { width: 62, align: 'right' });
        y += 16;
      });

      /* QR va izoh */
      if(y > PH - 150){ doc.addPage(); y = M; }
      y += 18;
      const imzo = crypto.createHmac('sha256', sir()).update(raqam + '|' + p.daraja + '|' + p.ball).digest('hex').slice(0, 10).toUpperCase();
      const qrMatn = 'VIPRAQAMLAR|' + raqam + '|' + wa(p.ism) + '|' + p.daraja + '|' + (p.ball == null ? '-' : p.ball) + '|' + sanaT(now) + '|' + imzo;
      try{
        const qr = QRCode.create(qrMatn, { errorCorrectionLevel: 'M' });
        const n = qr.modules.size, k = 84 / (n + 8);
        doc.rect(M, y, 84, 84).fill('#FFFFFF');
        for(let r = 0; r < n; r++) for(let cc = 0; cc < n; cc++) if(qr.modules.data[r * n + cc]) doc.rect(M + (cc + 4) * k, y + (r + 4) * k, k + 0.1, k + 0.1).fill(C.ink);
      }catch(e){}
      doc.font('Helvetica-Bold').fontSize(8.4).fillColor(C.ink).text('Tekshiruv kodi: ' + imzo, M + 96, y + 8);
      doc.font('Helvetica').fontSize(7.8).fillColor(C.muted).text(
        "Ushbu ma'lumotnoma VIP RAQAMLAR ichki hisobidagi shartnomalar asosida avtomatik tuzilgan va faqat shu " +
        "shartnomalar bo'yicha to'lov intizomini aks ettiradi. U davlat kredit byurosi (KATM) ma'lumoti emas. " +
        "Kechikish - to'lov muddatidan haqiqiy to'langan kungacha o'tgan kunlar.", M + 96, y + 24, { width: CW - 96 });

      const sahifa = doc.bufferedPageRange();
      for(let i = 0; i < sahifa.count; i++){
        doc.switchToPage(i);
        doc.page.margins.bottom = 0;
        doc.font('Helvetica').fontSize(7).fillColor(C.muted).text(raqam + '  ·  ' + (i + 1) + ' / ' + sahifa.count, M, PH - 30, { width: CW, align: 'right', lineBreak: false });
      }
      doc.end();
    }catch(e){ reject(e); }
  });
}

async function tarixPdf(id, decoded){
  const hamma = await hammaShartnomalar();
  const c = hamma.find(x => x.id === String(id || '') || x.contractId === String(id || ''));
  if(!c){ const e = new Error('Shartnoma topilmadi'); e.statusCode = 404; throw e; }
  if(decoded.superAdmin !== true && c.addedByUid !== decoded.uid){ const e = new Error("Bu shartnomaga ruxsatingiz yo'q"); e.statusCode = 403; throw e; }
  const k = R.mijozKaliti(c);
  const mos = hamma.filter(x => R.mijozKaliti(x) === k);
  const p = Object.assign(R.profil(mos), { ism: c.customerName || '' });
  return { buf: await pdfQur(p, mos), nom: 'Kredit-tarixi-' + (c.contractId || c.id) + '.pdf' };
}

exports.handler = async function (event) {
  /* V261: imzolangan havola orqali PDF (GET ?t=...) */
  if (event.httpMethod === 'GET') {
    const PH = require('./lib/pdfHavola');
    const qs = event.queryStringParameters || {};
    const h = PH.tekshir(qs.t, 'kt');
    if (!h) return PH.xatoSahifa('Havola eskirgan yoki noto‘g‘ri');
    if (qs.r !== '1' && qs.y !== '1') return PH.pdfOyna('Kredit tarixi');   /* V275: logotipli oyna */
    try { const r = await tarixPdf(h.id, h.decoded); return PH.pdfJavob(r.buf, r.nom, qs.y === '1'); }
    catch (e) { return PH.xatoSahifa(e.statusCode === 403 ? 'Ruxsat yo‘q' : 'PDF tayyorlanmadi'); }
  }
  if (event.httpMethod !== 'POST') return xato(405, 'POST');
  let decoded;
  try { decoded = await requireAdmin(event, { feature: 'credit' }); }
  catch (e) { return xato(e.statusCode || 401, e.message); }
  let body = {}; try { body = JSON.parse(event.body || '{}'); } catch (e) {}
  try{
    const hamma = await hammaShartnomalar();
    if(body.action === 'tekshir'){
      const pas = R.pasportKalit(body.pasport), tel = R.telKalit(body.tel);
      const mos = hamma.filter(c => (pas.length >= 7 && R.pasportKalit(c.passportNumber) === pas) ||
                                    (tel.length === 9 && (c.phoneNormalized || R.telKalit(c.customerPhone)) === tel));
      if(!mos.length) return { statusCode: 200, headers: H, body: JSON.stringify({ ok: true, topildi: false }) };
      const p = R.profil(mos);
      /* V283: KREDIT QARORI uchun — hozirgi oylik yuk, eng katta muvaffaqiyatli
         oylik to'lov va shartnomalar ro'yxati (qisqa) */
      const KS = require('../../assets/kredit-stat.js'), now = Date.now();
      const yuk = { UZS: 0, USD: 0 }, engKatta = { UZS: 0, USD: 0 };
      const royxat = mos.map(c => {
        const s = KS.shartnoma(c, now), h = KS.holatSanada(c, now), v = s.usd ? 'USD' : 'UZS';
        if (s.faol) yuk[v] += s.oylik;
        const pays = (c.payments || []).filter(x => x.status === 'paid');
        const kechTolagan = pays.some(x => (Number(x.paidAt) || 0) - (Number(x.dueDate) || 0) > 7 * 86400000);
        if (pays.length >= 2 && !kechTolagan && !(c.arxiv && c.arxiv.sabab !== 'yopildi')) engKatta[v] = Math.max(engKatta[v], s.oylik);
        return { contractId: c.contractId || c.id, raqam: c.number || '', oylik: s.oylik, valyuta: v, oy: s.oy, tolangan: s.tolangan, jami: s.jami, qarz: s.qarz,
          holat: c.arxiv ? 'arxiv' : (s.faol ? (h.maxDpd >= 30 || c.muammoliQolda ? 'muammoli' : h.maxDpd >= 1 ? 'kech' : 'faol') : (s.bekor || c.contractStatus === 'cancelled' ? 'bekor' : 'yopilgan')),
          dpd: h.maxDpd, berilgan: s.berilgan };
      }).sort((a, b) => b.berilgan - a.berilgan).slice(0, 8);
      return { statusCode: 200, headers: H, body: JSON.stringify({ ok: true, topildi: true, ism: mos[0].customerName || '', profil: qisqaXulosa(p),
        boshqaAdmin: mos.some(c => c.addedByUid && c.addedByUid !== decoded.uid), yuk, engKatta, royxat }) };
    }
    if(body.action === 'pdfHavola'){
      /* ruxsatni hozir tekshiramiz (havola keyin ishlatiladi) */
      const c = hamma.find(x => x.id === String(body.id || '') || x.contractId === String(body.id || ''));
      if(!c) return xato(404, 'Shartnoma topilmadi');
      if(decoded.superAdmin !== true && c.addedByUid !== decoded.uid) return xato(403, "Bu shartnomaga ruxsatingiz yo'q");
      const t = require('./lib/pdfHavola').yarat('kt', c.id, decoded);
      return { statusCode: 200, headers: H, body: JSON.stringify({ ok: true, url: '/.netlify/functions/admin-kredit-tarixi?t=' + t, nom: 'Kredit-tarixi-' + (c.contractId || c.id) + '.pdf' }) };
    }
    if(body.action === 'pdf'){
      const c = hamma.find(x => x.id === String(body.id || '') || x.contractId === String(body.id || ''));
      if(!c) return xato(404, 'Shartnoma topilmadi');
      if(decoded.superAdmin !== true && c.addedByUid !== decoded.uid) return xato(403, "Bu shartnomaga ruxsatingiz yo'q");
      const k = R.mijozKaliti(c);
      const mos = hamma.filter(x => R.mijozKaliti(x) === k);
      const p = Object.assign(R.profil(mos), { ism: c.customerName || '' });
      const buf = await pdfQur(p, mos);
      return { statusCode: 200, headers: H, body: JSON.stringify({ ok: true, nom: 'Kredit-tarixi-' + (c.contractId || c.id) + '.pdf', pdf: buf.toString('base64') }) };
    }
    return xato(400, "Noma'lum amal");
  }catch(e){
    console.error('KREDIT TARIXI XATOSI:', e && e.message);
    return xato(500, e.message || 'Server xatosi');
  }
};
exports._pdfQur = pdfQur;
