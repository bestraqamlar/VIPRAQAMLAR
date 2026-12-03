// ===========================================================================
// KREDIT TO'LOVLARI — AVTOMATIK ESLATMA VA OGOHLANTIRISHLAR  (V215)
// ---------------------------------------------------------------------------
// Har soatda ishga tushadi (netlify.toml), lekin mijozga xabar FAQAT
// kunduzi (Toshkent vaqti 09:00–20:00) ketadi.
//
// MIJOZGA (u botga ulangan bo'lsa — `customerChatId`):
//   • to'lov kunigacha:  7 kun, 3 kun, 1 kun qolganda va to'lov kuni;
//   • muddat o'tsa:      1, 3, 7, 14, 21, 28-kunlarda — har safar
//                        jiddiyroq, shartnomaning 3-bo'limiga tayangan
//                        rasmiy ogohlantirish;
//   • 30 kundan oshsa:   shartnoma bekor qilinadi va bu haqida xabar;
//   • to'lov tasdiqlansa: "X-oy to'lovi qabul qilindi" — ODATDA darhol
//                        (admin-credit.js), bu yerda faqat zaxira sifatida.
// Har bir bosqich BIR MARTA yuboriladi (to'lov ichidagi `tg` belgilari),
// har bir xabar shartnomaning `tgJurnal` iga yoziladi — admin panelda
// "qachon, qanday xabar ketgani" ko'rinadi.
//
// ADMINGA (avvalgidek): to'lov muddati kelganda bir martalik xabar va
// shartnoma bekor qilinganda xabar.
//
// Matnlar va bosqichlar: lib/kreditXabar.js
// ===========================================================================
const admin = require('firebase-admin');
const { jadvalOk } = require('./lib/jadvalQalqon');
const K = require('./lib/kreditXabar');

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
db.settings({ preferRest: true });

async function notifyAdmin(text){
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if(!token || !chatId) return;
  try{
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text })
    });
  }catch(e){ /* admin xabari muhim, lekin jarayonni to'xtatmaydi */ }
}

/* Bitta shartnomani qayta ishlaydi. Qaytaradi: { patch, xulosa } yoki null.
   Alohida funksiya — sinovda vaqtni "surib" tekshirish uchun. */
async function shartnomaniTekshir(data, now, opts){
  opts = opts || {};
  const yubor = opts.yubor || K.yubor;
  const adminga = opts.adminga || notifyAdmin;
  if(!Array.isArray(data.payments)) return null;
  if(data.contractStatus === 'cancelled' || data.contractStatus === 'completed') return null;

  let payments = data.payments.map(p => Object.assign({}, p, { tg: Object.assign({}, p.tg || {}) }));
  let jurnal = Array.isArray(data.tgJurnal) ? data.tgJurnal.slice() : [];
  let changed = false;
  /* V251: barcha FAOL qurilmalarga yuboriladi */
  const chat = K.faolChatlar(data).length ? true : null;
  const yuborH = (matn) => K.yuborHammaga(data, matn, null, yubor);
  const kunduz = K.kunduzmi(now);
  const xulosa = [];

  /* (1) Admin uchun — "to'lov vaqti keldi" (bir martalik, avvalgidek) */
  for(const p of payments){
    if(p.status !== 'paid' && p.dueDate < now && !p.overdueNotified){
      await adminga(`⏰ To'lov vaqti keldi!\n\n👤 ${data.customerName}\n📱 ${data.number}\n🗓 ${p.month}-oy to'lovi\n💰 ${K.pul(K.summa(p, data), data.currency)}`
        + (chat ? '\n✈️ Mijoz botga ulangan — unga avtomatik eslatma yuboriladi.' : '\n⚪️ Mijoz botga ulanmagan.'));
      p.overdueNotified = true; changed = true;
    }
  }

  const joriy = Object.assign({}, data, { payments });
  const h = K.holat(joriy, now);

  /* (2) 30 KUNDAN OSHDI — shartnoma bekor (shartnoma 3-bo'limi, avvalgidek) */
  if(h.kechikkan.length && h.kechikKun > K.BEKOR_KUN){
    await adminga(`🚫 Shartnoma AVTOMATIK BEKOR QILINDI (30 kundan ortiq to'lov kechikkani uchun)\n\n📄 ${data.contractId}\n👤 ${data.customerName}\n📱 ${data.number}`);
    if(chat){
      const r = await yuborH(K.matnBekor(joriy));
      jurnal = K.jurnalgaQosh(jurnal, K.jurnalYozuvi('bekor', r, { kun: h.kechikKun }));
    }
    xulosa.push('bekor');
    return { patch: { payments, contractStatus: 'cancelled', tgJurnal: jurnal }, xulosa };
  }

  if(chat && kunduz){
    /* (3) Zaxira: to'lov tasdig'i darhol ketmagan bo'lsa (3 kun ichida) */
    for(const p of payments){
      if(p.status === 'paid' && p.paidAt && !p.tg.tolandi && (now - p.paidAt) < 3 * K.KUN){
        const r = await yuborH(K.matnTolandi(Object.assign({}, data, { payments }), p));
        p.tg.tolandi = now; changed = true;
        jurnal = K.jurnalgaQosh(jurnal, K.jurnalYozuvi('tolandi', r, { oy: p.month }));
        xulosa.push('tolandi:' + p.month);
      }
    }
    /* (4) Eslatma yoki ogohlantirish — kuniga ko'pi bilan BITTA */
    let e = K.kerakliEslatma(Object.assign({}, data, { payments }), now);
    /* V216: admin izohida "va'da sanasigacha ogohlantirmaslik" belgilangan
       bo'lsa — qarz ogohlantirishi shu sanagacha kutadi (belgilanmaydi,
       sana o'tgach keyingi soatda bitta xabar bilan yetib oladi). */
    if(e && e.tur === 'kechik'){
      const tp = payments.find(x => x.month === e.oy);
      if(tp && now < K.tinchGacha(tp)){ xulosa.push('tinch:' + e.oy); e = null; }
    }
    if(e){
      const r = await yuborH(e.matn);
      const p = payments.find(x => x.month === e.oy);
      /* Yuborilmasa ham belgilanadi: mijoz botni bloklagan bo'lsa,
         har soatda qayta-qayta urinib yotmaslik uchun. Xato jurnalda. */
      e.kalitlar.forEach(k => { if(!p.tg[k]) p.tg[k] = now; });
      changed = true;
      jurnal = K.jurnalgaQosh(jurnal, K.jurnalYozuvi(e.tur, r, { oy: e.oy, kun: e.kun, bosqich: e.kalit }));
      xulosa.push(e.kalit + ':' + e.oy);
    }
  }

  if(!changed) return null;
  return { patch: { payments, tgJurnal: jurnal }, xulosa };
}

exports.shartnomaniTekshir = shartnomaniTekshir;

/* V236: ICHKI ESLATMALAR — faqat adminga.
   1) admin belgilagan sana kelganda (bir marta);
   2) raqamning operator krediti to'lov kuni (har oy bir marta).
   Kunduzi (09–20 Toshkent) yuboriladi. Qaytaradi: patch yoki null. */
async function ichkiTekshir(data, now, adminga){
  const ich = data.ichki;
  if(!ich || !K.kunduzmi(now)) return null;
  const t = new Date(now + 5 * 3600000);
  const bugunStr = t.toISOString().slice(0, 10);
  const oyStr = bugunStr.slice(0, 7);
  const sarl = `📄 ${data.contractId || ''} · 👤 ${data.customerName || ''}\n📱 ${data.number || ''}`
    + (ich.egasi ? `\n🪪 Nomida: ${ich.egasi}` : '') + (ich.tarif ? `\n📶 Tarif: ${ich.tarif}` : '');
  const yangi = Object.assign({}, ich);
  let ozgardi = false;
  if(ich.eslatma && ich.eslatma.sana && !ich.eslatma.yuborildi && ich.eslatma.sana <= bugunStr){
    await adminga(`🔔 ESLATMA (${ich.eslatma.sana.split('-').reverse().join('.')})\n\n${sarl}`
      + (ich.eslatma.matn ? `\n\n📝 ${ich.eslatma.matn}` : ''));
    yangi.eslatma = Object.assign({}, ich.eslatma, { yuborildi: now });
    ozgardi = true;
  }
  const op = ich.opKredit;
  if(op && op.kun && ich.opOxirgi !== oyStr){
    const oyOxiri = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
    const maqsad = Math.min(op.kun, oyOxiri), bugunK = t.getUTCDate();
    /* aynan o'sha kun (server o'sha kuni ishlamay qolsa — 2 kungacha yetib oladi) */
    if(bugunK >= maqsad && bugunK <= maqsad + 2){
      await adminga(`📶 OPERATOR KREDITI — bugun to'lov kuni (har oyning ${op.kun}-sanasi)\n\n${sarl}`
        + (op.summa ? `\n💰 ${K.pul(op.summa)}` : ''));
      yangi.opOxirgi = oyStr;
      ozgardi = true;
    }
  }
  return ozgardi ? { ichki: yangi } : null;
}
exports.ichkiTekshir = ichkiTekshir;

exports.handler = async function (event) {
  /* XAVFSIZLIK (V73): jadval bo'yicha ishlaydi. V215: endi soatlik —
     "eng kam oraliq" 50 daqiqa. Qarang: lib/jadvalQalqon.js */
  if (!(await jadvalOk(event, 'check-credit-payments', 3000))) return { statusCode: 403, body: 'forbidden' };

  try{
    const snap = await db.collection('credit_contracts').get();
    const now = Date.now();
    let n = 0;
    for(const doc of snap.docs){
      try{
        const d0 = doc.data();
        const r = await shartnomaniTekshir(d0, now);
        let ip = null;
        try{ ip = await ichkiTekshir(d0, now, notifyAdmin); }catch(e){ console.error('ICHKI ESLATMA XATOSI', doc.id, e && e.message); }
        if(r || ip){ await doc.ref.update(Object.assign({}, r ? r.patch : {}, ip || {})); n++; }
      }catch(e){ console.error('KREDIT ESLATMA XATOSI', doc.id, e && e.message); }
    }
    return { statusCode: 200, body: 'ok: ' + n + ' ta shartnoma yangilandi' };
  }catch(err){
    console.error('CHECK-CREDIT-PAYMENTS XATOSI:', err);
    return { statusCode: 500, body: err.message };
  }
};
