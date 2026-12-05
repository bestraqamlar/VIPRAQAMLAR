/* ==================================================================
   V271 — KREDIT STATISTIKASI (umumiy hisob moduli)
   ------------------------------------------------------------------
   BIR XIL hisob ikki joyda ishlatiladi:
     * admin panel → "Kredit statistikasi" bo'limi (brauzer: window.KreditStat)
     * kechki/haftalik/oylik PDF hisobot (server: require)
   Shu sabab panel va PDF dagi raqamlar HECH QACHON farq qilmaydi.

   Atamalar:
     berilgan kredit — shartnomaning jami summasi (barcha oylar, 1-oy/bosh
                       to'lov ham ichida); "kreditga" = jami − 1-oy to'lovi
     tushum          — haqiqatda to'langan oylar (status: paid, paidAt bo'yicha)
     oylik oqim      — faol shartnomalar bo'yicha har oy kutiladigan to'lovlar
     ekvivalent      — so'm + dollar × kurs (o'sish foizini hisoblash uchun)
   Vaqt — Toshkent (UTC+5).
   ================================================================== */
(function (root, f) {
  if (typeof module === 'object' && module.exports) module.exports = f();
  else root.KreditStat = f();
})(typeof self !== 'undefined' ? self : this, function () {
  const TZ = 5 * 3600000, KUN = 86400000;
  const MAQSAD_FOIZ = 30;

  const kunKalit = (ts) => new Date(Number(ts) + TZ).toISOString().slice(0, 10);
  const oyKalit = (ts) => new Date(Number(ts) + TZ).toISOString().slice(0, 7);
  /* Toshkent kunining boshi (UTC ms) */
  function kunBoshi(ts) { const d = new Date(Number(ts) + TZ); d.setUTCHours(0, 0, 0, 0); return d.getTime() - TZ; }
  function oyBoshi(ts) { const d = new Date(Number(ts) + TZ); d.setUTCDate(1); d.setUTCHours(0, 0, 0, 0); return d.getTime() - TZ; }
  function oyQosh(ts, n) { const d = new Date(Number(ts) + TZ); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); d.setUTCHours(0, 0, 0, 0); return d.getTime() - TZ; }
  const oyKunlari = (ts) => { const d = new Date(Number(ts) + TZ); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); };

  const xatomi = (d) => !!(d && d.arxiv && d.arxiv.sabab && d.arxiv.sabab !== 'yopildi');
  const usdmi = (d) => String((d && d.currency) || '').toUpperCase() === 'USD';
  const summa = (p, d) => Number(p && p.amount) > 0 ? Number(p.amount) : (Number(d && d.monthlyPayment) || 0);
  const vaqt = (v) => { if (!v) return 0; if (typeof v === 'number') return v; if (v.toMillis) return v.toMillis(); if (v._seconds) return v._seconds * 1000; const n = Date.parse(v); return isNaN(n) ? 0 : n; };
  const bosh = () => ({ UZS: 0, USD: 0 });
  const qosh = (o, d, v) => { o[usdmi(d) ? 'USD' : 'UZS'] += Number(v) || 0; };
  const ekv = (o, kurs) => (o.UZS || 0) + (o.USD || 0) * (kurs || 0);

  /* Bitta shartnoma — tekis ko'rinish */
  function shartnoma(d, now) {
    const pays = (Array.isArray(d.payments) ? d.payments : []).slice().sort((a, b) => a.month - b.month);
    const jami = pays.reduce((s, p) => s + summa(p, d), 0) || (Number(d.monthlyPayment) || 0) * (Number(d.totalMonths) || 0);
    const birinchi = pays.length ? summa(pays[0], d) : 0;
    const tolangan = pays.filter(p => p.status === 'paid').reduce((s, p) => s + summa(p, d), 0);
    /* V282: "xato" deb Umumiy arxivga o'tkazilgan shartnoma hisobga KIRMAYDI.
       Bekor qilingan, lekin qarzi qolgan shartnoma — qarzdor (Muammoli),
       u hisobda qoladi. */
    const bekor = xatomi(d), yopilgan = d.contractStatus === 'completed' || d.contractStatus === 'closed' || d.contractStatus === 'archived';
    const kech = pays.filter(p => p.status !== 'paid' && Number(p.dueDate) < now);
    return {
      id: d.id, contractId: d.contractId || d.id, ism: d.customerName || '', raqam: d.number || '', tel: d.customerPhone || '',
      valyuta: usdmi(d) ? 'USD' : 'UZS', usd: usdmi(d),
      berilgan: vaqt(d.qoshilganAt) || vaqt(d.createdAt),
      oy: pays.length || Number(d.totalMonths) || 0, oylik: Number(d.monthlyPayment) || 0,
      jami, birinchi, kredit: Math.max(0, jami - birinchi), tolangan, qarz: Math.max(0, jami - tolangan),
      faol: !bekor && !yopilgan && tolangan < jami, bekor,
      kechSumma: kech.reduce((s, p) => s + summa(p, d), 0), kechSoni: kech.length,
      admin: d.addedByUid || ''
    };
  }

  /* Hamma to'lovlar (tushum) ro'yxati */
  function tushumlar(contracts) {
    const r = [];
    (contracts || []).forEach(d => {
      (Array.isArray(d.payments) ? d.payments : []).forEach(p => {
        if (p.status !== 'paid' || xatomi(d)) return;
        const t = vaqt(p.paidAt) || vaqt(p.dueDate);
        if (!t) return;
        r.push({ ts: t, summa: summa(p, d), usd: usdmi(d), valyuta: usdmi(d) ? 'USD' : 'UZS', oy: p.month, contractId: d.contractId || d.id, ism: d.customerName || '', raqam: d.number || '' });
      });
    });
    return r.sort((a, b) => a.ts - b.ts);
  }

  /* [dan, gacha) oraliq bo'yicha to'liq hisob */
  function davr(contracts, dan, gacha, opts) {
    opts = opts || {};
    const now = opts.now || Date.now(), kurs = opts.kurs || 0;
    const sh = (contracts || []).map(d => shartnoma(d, now));
    const yangi = sh.filter(s => s.berilgan >= dan && s.berilgan < gacha && !s.bekor).sort((a, b) => a.berilgan - b.berilgan);
    const tush = tushumlar(contracts).filter(t => t.ts >= dan && t.ts < gacha);
    const berilgan = bosh(), kredit = bosh(), tushum = bosh();
    yangi.forEach(s => { berilgan[s.valyuta] += s.jami; kredit[s.valyuta] += s.kredit; });
    tush.forEach(t => { tushum[t.valyuta] += t.summa; });
    /* kunlar bo'yicha */
    const kunlar = [];
    for (let t = kunBoshi(dan); t < gacha; t += KUN) {
      const k = kunKalit(t);
      const y = yangi.filter(s => kunKalit(s.berilgan) === k), tt = tush.filter(x => kunKalit(x.ts) === k);
      const b = bosh(), u = bosh(); y.forEach(s => { b[s.valyuta] += s.jami; }); tt.forEach(x => { u[x.valyuta] += x.summa; });
      kunlar.push({ kun: k, ts: t, yangiSoni: y.length, berilgan: b, tushum: u, tolovSoni: tt.length });
    }
    const kunSoni = Math.max(1, Math.round((Math.min(gacha, now) - dan) / KUN) || 1);
    return {
      dan, gacha, yangi, tush, berilgan, kredit, tushum,
      kunlar, kunSoni,
      ortachaKunlik: { UZS: tushum.UZS / kunSoni, USD: tushum.USD / kunSoni },
      ortachaKunlikBerilgan: { UZS: berilgan.UZS / kunSoni, USD: berilgan.USD / kunSoni },
      tushumEkv: ekv(tushum, kurs), berilganEkv: ekv(berilgan, kurs)
    };
  }

  /* Portfel: faol shartnomalar, oylik oqim, qarz */
  function portfel(contracts, opts) {
    const now = (opts && opts.now) || Date.now(), kurs = (opts && opts.kurs) || 0;
    const sh = (contracts || []).map(d => shartnoma(d, now));
    const faol = sh.filter(s => s.faol);
    const oqim = bosh(), qarz = bosh(), kech = bosh();
    faol.forEach(s => { oqim[s.valyuta] += s.oylik; qarz[s.valyuta] += s.qarz; kech[s.valyuta] += s.kechSumma; });
    const mijozlar = faol.slice().sort((a, b) => (b.oylik * (b.usd ? kurs || 1 : 1)) - (a.oylik * (a.usd ? kurs || 1 : 1)));
    return { faolSoni: faol.length, jamiSoni: sh.length, oqim, qarz, kech, oqimEkv: ekv(oqim, kurs), qarzEkv: ekv(qarz, kurs),
      ortachaMijoz: { UZS: faol.filter(s => !s.usd).length ? oqim.UZS / faol.filter(s => !s.usd).length : 0, USD: faol.filter(s => s.usd).length ? oqim.USD / faol.filter(s => s.usd).length : 0 },
      mijozlar };
  }

  /* Oylar seriyasi + o'sish + 30% maqsad */
  function oylar(contracts, n, opts) {
    const now = (opts && opts.now) || Date.now(), kurs = (opts && opts.kurs) || 0, maqsad = (opts && opts.maqsad) || MAQSAD_FOIZ;
    const r = [];
    for (let i = n - 1; i >= 0; i--) {
      const dan = oyQosh(now, -i), gacha = oyQosh(now, -i + 1);
      const d = davr(contracts, dan, gacha, { now, kurs });
      r.push({ oy: oyKalit(dan), dan, gacha, tushum: d.tushum, berilgan: d.berilgan, yangiSoni: d.yangi.length, tushumEkv: d.tushumEkv, berilganEkv: d.berilganEkv, joriy: i === 0 });
    }
    r.forEach((m, i) => {
      const o = r[i - 1];
      m.osishFoiz = o && o.tushumEkv > 0 ? ((m.tushumEkv - o.tushumEkv) / o.tushumEkv) * 100 : null;
      m.osishBirlik = o ? m.tushumEkv - o.tushumEkv : null;
      m.berilganOsish = o && o.berilganEkv > 0 ? ((m.berilganEkv - o.berilganEkv) / o.berilganEkv) * 100 : null;
    });
    /* joriy oy prognozi va maqsad */
    const joriy = r[r.length - 1], oldingi = r[r.length - 2];
    const otgan = Math.max(1, (now - joriy.dan) / KUN), jamiKun = oyKunlari(now);
    const prognoz = joriy.tushumEkv / otgan * jamiKun;
    const maqsadSumma = oldingi ? oldingi.tushumEkv * (1 + maqsad / 100) : 0;
    const prognozBerilgan = joriy.berilganEkv / otgan * jamiKun;
    const maqsadBerilgan = oldingi ? oldingi.berilganEkv * (1 + maqsad / 100) : 0;
    const osishlar = r.slice(1).filter(m => !m.joriy && m.osishFoiz != null).map(m => m.osishFoiz);
    return {
      oylar: r, maqsadFoiz: maqsad,
      joriy: {
        tushum: joriy.tushumEkv, prognoz, maqsad: maqsadSumma, oldingi: oldingi ? oldingi.tushumEkv : 0,
        prognozOsish: oldingi && oldingi.tushumEkv > 0 ? (prognoz / oldingi.tushumEkv - 1) * 100 : null,
        bajarildi: maqsadSumma > 0 ? Math.min(999, joriy.tushumEkv / maqsadSumma * 100) : null,
        kerakKunlik: maqsadSumma > 0 ? Math.max(0, (maqsadSumma - joriy.tushumEkv) / Math.max(1, jamiKun - otgan)) : 0,
        qolganKun: Math.max(0, Math.ceil(jamiKun - otgan)),
        berilgan: joriy.berilganEkv, prognozBerilgan, maqsadBerilgan
      },
      ortachaOsish: osishlar.length ? osishlar.reduce((a, b) => a + b, 0) / osishlar.length : null
    };
  }

  /* Haftalar seriyasi (oxirgi n hafta, har biri 7 kun) */
  function haftalar(contracts, n, opts) {
    const now = (opts && opts.now) || Date.now(), kurs = (opts && opts.kurs) || 0;
    const oxiri = kunBoshi(now) + KUN, r = [];
    for (let i = n - 1; i >= 0; i--) {
      const gacha = oxiri - i * 7 * KUN, dan = gacha - 7 * KUN;
      const d = davr(contracts, dan, gacha, { now, kurs });
      r.push({ dan, gacha, tushum: d.tushum, berilgan: d.berilgan, yangiSoni: d.yangi.length, tushumEkv: d.tushumEkv });
    }
    r.forEach((h, i) => { const o = r[i - 1]; h.osishFoiz = o && o.tushumEkv > 0 ? (h.tushumEkv - o.tushumEkv) / o.tushumEkv * 100 : null; });
    return r;
  }


  /* V271: UNDIRUV — shu oyda to'lanishi KERAK bo'lgan summa va undan
     qanchasi haqiqatda to'langan (bank tilida "collection rate").
     kerak   — muddati [dan, min(gacha, now)] ichidagi barcha oylar
     tolandi — shulardan to'langanlari
     oyiga   — butun oy bo'yicha jadvaldagi summa (kutilayotgan oqim) */
  function undiruv(contracts, dan, gacha, opts) {
    const now = (opts && opts.now) || Date.now(), kurs = (opts && opts.kurs) || 0;
    const kerak = bosh(), tolandi = bosh(), oyiga = bosh(), oyigaTolandi = bosh();
    let kerakSoni = 0, tolandiSoni = 0;
    const chegara = Math.min(gacha, now);
    (contracts || []).forEach(d => {
      if (xatomi(d)) return;
      (Array.isArray(d.payments) ? d.payments : []).forEach(p => {
        const due = vaqt(p.dueDate); if (!due || due < dan || due >= gacha) return;
        const v = summa(p, d);
        qosh(oyiga, d, v); if (p.status === 'paid') qosh(oyigaTolandi, d, v);
        if (due >= chegara) return;
        qosh(kerak, d, v); kerakSoni++;
        if (p.status === 'paid') { qosh(tolandi, d, v); tolandiSoni++; }
      });
    });
    const kE = ekv(kerak, kurs), tE = ekv(tolandi, kurs);
    return { kerak, tolandi, oyiga, oyigaTolandi, kerakSoni, tolandiSoni, kerakEkv: kE, tolandiEkv: tE,
      foiz: kE > 0 ? tE / kE * 100 : null, oyigaEkv: ekv(oyiga, kurs), oyigaTolandiEkv: ekv(oyigaTolandi, kurs) };
  }

  /* Har bir faol mijoz: oyiga to'lashi kerak — haqiqatda oyiga o'rtacha to'layapti */
  function mijozIntizom(contracts, opts) {
    const now = (opts && opts.now) || Date.now();
    return (contracts || []).map(d => {
      const s = shartnoma(d, now);
      if (!s.faol) return null;
      const pays = Array.isArray(d.payments) ? d.payments : [];
      const otgan = pays.filter(p => vaqt(p.dueDate) <= now);
      const kerak = otgan.reduce((a, p) => a + summa(p, d), 0);
      const oylarSoni = Math.max(1, otgan.length);
      const ortacha = s.tolangan / oylarSoni;
      return Object.assign(s, { kerakHozir: kerak, ortachaTolov: ortacha, intizom: kerak > 0 ? Math.min(999, s.tolangan / kerak * 100) : 100, otganOy: otgan.length });
    }).filter(Boolean);
  }

  /* V275: OY ICHIDAGI HAFTALAR — har oy 0 dan: 1–7, 8–14, 15–21, 22–28, 29–oxiri */
  const yilBoshi = (ts) => { const d = new Date(Number(ts) + TZ); return Date.UTC(d.getUTCFullYear(), 0, 1) - TZ; };
  const yilQosh = (ts, n) => { const d = new Date(Number(ts) + TZ); return Date.UTC(d.getUTCFullYear() + n, 0, 1) - TZ; };
  const yilKalit = (ts) => new Date(Number(ts) + TZ).toISOString().slice(0, 4);
  function oyHaftalari(ts) {
    const b = oyBoshi(ts), oxiri = oyQosh(ts, 1), r = [];
    for (let i = 0; b + i * 7 * KUN < oxiri; i++) {
      const dan = b + i * 7 * KUN, gacha = Math.min(oxiri, dan + 7 * KUN);
      r.push({ n: i + 1, dan, gacha });
    }
    /* 29–31 kunlar alohida qisqa hafta bo'lib qoladi */
    return r;
  }
  /* ts tushgan oy-haftasi */
  function oyHaftasi(ts) { return oyHaftalari(ts).find(h => ts >= h.dan && ts < h.gacha); }
  /* oldingi oy-haftasi (1-hafta bo'lsa — o'tgan oyning oxirgisi) */
  function oldingiOyHaftasi(ts) {
    const h = oyHaftasi(ts); if (h.n > 1) return oyHaftalari(ts)[h.n - 2];
    const o = oyHaftalari(oyQosh(ts, -1)); return o[o.length - 1];
  }
  /* seriya: berilgan [dan,gacha] bo'laklar bo'yicha hisob + o'sish */
  function seriya(contracts, bolaklar, opts) {
    const now = (opts && opts.now) || Date.now(), kurs = (opts && opts.kurs) || 0;
    const r = bolaklar.map(b => { const d = davr(contracts, b.dan, b.gacha, { now, kurs });
      return Object.assign({}, b, { tushum: d.tushum, berilgan: d.berilgan, yangiSoni: d.yangi.length, tolovSoni: d.tush.length, tushumEkv: d.tushumEkv, berilganEkv: d.berilganEkv, joriy: now >= b.dan && now < b.gacha }); });
    r.forEach((m, i) => { const o = i ? r[i - 1] : (opts && opts.oldingi ? (() => { const d = davr(contracts, opts.oldingi.dan, opts.oldingi.gacha, { now, kurs }); return { tushumEkv: d.tushumEkv }; })() : null);
      m.osishFoiz = o && o.tushumEkv > 0 ? (m.tushumEkv - o.tushumEkv) / o.tushumEkv * 100 : null;
      m.osishBirlik = o ? m.tushumEkv - o.tushumEkv : null; });
    return r;
  }
  /* yil oylari (Yanvar → joriy oy), Yanvar o'tgan yilning Dekabri bilan solishtiriladi */
  function yilOylari(contracts, ts, opts) {
    const now = (opts && opts.now) || Date.now(), b = yilBoshi(ts), r = [];
    for (let i = 0; i < 12; i++) { const dan = oyQosh(b, i); if (dan > now) break; r.push({ oy: oyKalit(dan), dan, gacha: oyQosh(dan, 1) }); }
    return seriya(contracts, r, Object.assign({}, opts, { oldingi: { dan: oyQosh(b, -1), gacha: b } }));
  }
  /* yillar — birinchi shartnomadan joriy yilgacha, har yil 0 dan */
  function yillar(contracts, opts) {
    const now = (opts && opts.now) || Date.now();
    let min = now; (contracts || []).forEach(d => { const t = vaqt(d.qoshilganAt) || vaqt(d.createdAt); if (t && t < min) min = t;
      (d.payments || []).forEach(p => { const x = p.status === 'paid' ? (vaqt(p.paidAt) || vaqt(p.dueDate)) : 0; if (x && x < min) min = x; }); });
    const r = []; for (let y = yilBoshi(min); y <= now; y = yilQosh(y, 1)) r.push({ yil: yilKalit(y), dan: y, gacha: yilQosh(y, 1) });
    return seriya(contracts, r, opts);
  }

  /* ==================================================================
     V283 — PORTFEL SIFATI (PAR), UNDIRUV BOSQICHLARI, ADMIN SIFATI
     ------------------------------------------------------------------
     PAR (Portfolio at Risk) — bank ko'rsatkichi: faol qarzning necha
     foizi N kundan ortiq kechikkan shartnomalarda turibdi.
       PAR30 = (30+ kun kechikkan shartnomalarning QOLGAN qarzi) / (jami qolgan qarz)
     Har qanday sana uchun hisoblanadi (o'sha kungi holat) — oylar trendi.
     ================================================================== */
  function holatSanada(d, at) {
    const pays = Array.isArray(d.payments) ? d.payments : [];
    let qarz = 0, maxDpd = 0;
    pays.forEach(p => {
      const s = summa(p, d), pa = vaqt(p.paidAt), due = vaqt(p.dueDate);
      const tolanganEdi = p.status === 'paid' && (!pa || pa <= at);
      if (!tolanganEdi) {
        qarz += s;
        if (due && due < at) maxDpd = Math.max(maxDpd, Math.floor((at - due) / KUN));
      }
    });
    return { qarz, maxDpd };
  }
  function parHisob(contracts, opts) {
    const at = (opts && opts.at) || (opts && opts.now) || Date.now(), kurs = (opts && opts.kurs) || 0;
    const r = { jami: 0, par1: 0, par30: 0, par90: 0, soni: 0, soni30: 0, soni90: 0 };
    (contracts || []).forEach(d => {
      if (xatomi(d) || d.contractStatus === 'completed') return;
      const t = vaqt(d.qoshilganAt) || vaqt(d.createdAt);
      if (t && t > at) return;
      const h = holatSanada(d, at); if (h.qarz <= 0) return;
      const e = usdmi(d) ? h.qarz * kurs : h.qarz;
      r.jami += e; r.soni++;
      if (h.maxDpd >= 1) r.par1 += e;
      if (h.maxDpd >= 30) { r.par30 += e; r.soni30++; }
      if (h.maxDpd >= 90) { r.par90 += e; r.soni90++; }
    });
    const f = (x) => r.jami > 0 ? x / r.jami * 100 : 0;
    return Object.assign(r, { par1F: f(r.par1), par30F: f(r.par30), par90F: f(r.par90) });
  }
  /* oxirgi n oy oxiridagi PAR30 (joriy oy — bugungi) */
  function parTarix(contracts, n, opts) {
    const now = (opts && opts.now) || Date.now(), r = [];
    for (let i = n - 1; i >= 0; i--) {
      const at = i === 0 ? now : oyQosh(now, -i + 1) - 1;
      r.push(Object.assign({ oy: oyKalit(at), at, joriy: i === 0 }, parHisob(contracts, Object.assign({}, opts, { at }))));
    }
    return r;
  }

  /* UNDIRUV BOSQICHLARI (kechikish kunlari bo'yicha) */
  const BOSQICHLAR = [
    { n: 1, k: 'eslatma',  dan: 1,  gacha: 6,   nom: 'Eslatma',               amal: 'Bot avtomatik eslatadi' },
    { n: 2, k: 'qongiroq', dan: 7,  gacha: 29,  nom: 'Qo‘ng‘iroq',           amal: 'Admin qo‘ng‘iroq qiladi, natijani yozadi' },
    { n: 3, k: 'muammoli', dan: 30, gacha: 59,  nom: 'Muammoli',              amal: 'Uchrashuv, to‘lov rejasi kelishiladi' },
    { n: 4, k: 'ogoh',     dan: 60, gacha: 89,  nom: 'Rasmiy ogohlantirish',  amal: 'Rasmiy xat (PDF) topshiriladi' },
    { n: 5, k: 'sud',      dan: 90, gacha: 1e9, nom: 'Sudga tayyorlov',       amal: 'Hujjatlar yig‘iladi, huquqshunosga' }
  ];
  function undiruvBosqich(d, now) {
    now = now || Date.now();
    if (xatomi(d) || d.arxiv || d.contractStatus === 'completed' || d.contractStatus === 'cancelled') return null;
    const h = holatSanada(d, now);
    if (h.maxDpd < 1 && !d.muammoliQolda) return null;
    let b = BOSQICHLAR.find(x => h.maxDpd >= x.dan && h.maxDpd <= x.gacha) || BOSQICHLAR[0];
    if (d.muammoliQolda && b.n < 3) b = BOSQICHLAR[2];
    const yoz = Array.isArray(d.undiruv) ? d.undiruv.slice().sort((a, c) => (c.at || 0) - (a.at || 0)) : [];
    const kech = (Array.isArray(d.payments) ? d.payments : []).filter(p => p.status !== 'paid' && vaqt(p.dueDate) < now);
    return { bosqich: b, dpd: h.maxDpd, qarz: h.qarz, kechSumma: kech.reduce((s, p) => s + summa(p, d), 0), kechSoni: kech.length,
      oxirgi: yoz[0] || null, yozuvlar: yoz,
      bugunKerak: b.n >= 2 && (!yoz[0] || now - yoz[0].at > 3 * KUN) && !(yoz[0] && yoz[0].vadaSana && vaqt(yoz[0].vadaSana) + KUN > now) };
  }

  /* ADMIN SIFATI — kim qancha kredit berdi va qanchasi muammoli bo'ldi */
  function adminSifat(contracts, opts) {
    const now = (opts && opts.now) || Date.now(), kurs = (opts && opts.kurs) || 0;
    const g = {};
    (contracts || []).forEach(d => {
      if (xatomi(d)) return;
      const k = d.addedByUid || '—';
      const s = shartnoma(d, now), e = (x) => s.usd ? x * kurs : x;
      const o = g[k] = g[k] || { uid: k, soni: 0, berilgan: 0, tolangan: 0, faolQarz: 0, par30: 0, muammoli: 0, yopilgan: 0, intizomJ: 0, intizomN: 0, kechSoni: 0 };
      o.soni++; o.berilgan += e(s.jami); o.tolangan += e(s.tolangan);
      const h = holatSanada(d, now);
      if (s.faol) {
        o.faolQarz += e(h.qarz);
        if (h.maxDpd >= 30) o.par30 += e(h.qarz);
        if (h.maxDpd >= 30 || d.muammoliQolda) o.muammoli++;
        if (h.maxDpd >= 1) o.kechSoni++;
      } else o.yopilgan++;
      const pays = (d.payments || []).filter(p => vaqt(p.dueDate) <= now);
      const kerak = pays.reduce((a, p) => a + summa(p, d), 0);
      if (kerak > 0) { o.intizomJ += Math.min(1, s.tolangan / kerak) * 100; o.intizomN++; }
    });
    return Object.values(g).map(o => Object.assign(o, {
      par30F: o.faolQarz > 0 ? o.par30 / o.faolQarz * 100 : 0,
      intizom: o.intizomN ? o.intizomJ / o.intizomN : 100,
      baho: (() => { const p = o.faolQarz > 0 ? o.par30 / o.faolQarz * 100 : 0; return p <= 5 ? 'A' : p <= 10 ? 'B' : p <= 20 ? 'C' : 'D'; })()
    })).sort((a, b) => b.berilgan - a.berilgan);
  }

  return { holatSanada, parHisob, parTarix, BOSQICHLAR, undiruvBosqich, adminSifat, xatomi, yilBoshi, yilQosh, yilKalit, oyHaftalari, oyHaftasi, oldingiOyHaftasi, seriya, yilOylari, yillar, undiruv, mijozIntizom, TZ, KUN, MAQSAD_FOIZ, kunKalit, oyKalit, kunBoshi, oyBoshi, oyQosh, oyKunlari, shartnoma, tushumlar, davr, portfel, oylar, haftalar, ekv, summa, vaqt };
});
