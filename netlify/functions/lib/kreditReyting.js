/* ==================================================================
   V240 — KREDIT REYTINGI (ichki to'lov intizomi bahosi)
   ------------------------------------------------------------------
   MIJOZ: "kredit statusini qilmoqchiman — necha kun o'tib ketgan
   bo'lsa qizil, sariq... my.gov'dagi kredit tarixi kabi, rasmiy katta
   kompaniyadagidek".

   Bu BIZNING ICHKI bahomiz (davlat KATM tarixi EMAS) — faqat o'zimizdagi
   shartnomalardan hisoblanadi.

   1) Har bir to'lov uchun KECHIKKAN KUNLAR (DPD — days past due):
        to'langan:  to'langan kun − muddat kuni (manfiy bo'lsa 0)
        to'lanmagan, muddati o'tgan: bugun − muddat kuni (hozir davom etmoqda)
        muddati kelmagan: hisobga olinmaydi
   2) Rang oraliqlari (banklardagi standart):
        0 kun        — o'z vaqtida   (yashil)
        1–7 kun      — kichik        (sariq)
        8–30 kun     — kechikish     (to'q sariq)
        31–60 kun    — jiddiy        (qizil)
        60+ kun      — muammoli      (to'q qizil)
   3) Mijoz = bir pasport (bo'lmasa telefon) bo'yicha HAMMA shartnomalari.
      Ball 0–100 va reyting A–E.

   DIQQAT: aynan shu hisob admin panelda (assets/panel.js → KR) ham
   bor. Biri o'zgarsa — ikkinchisi ham o'zgartirilsin (sinov:
   scratchpad/v240/tenglik.cjs).
   ================================================================== */
const KUN = 86400000, TOSHKENT = 5 * 3600000;
const kunT = (ts) => Math.floor((Number(ts) + TOSHKENT) / KUN);

const ORALIQ = [
  { k: 'ok',      max: 0,        nom: "O'z vaqtida" },
  { k: 'kam',     max: 7,        nom: 'Kichik kechikish' },
  { k: 'orta',    max: 30,       nom: 'Kechikish' },
  { k: 'jiddiy',  max: 60,       nom: 'Jiddiy kechikish' },
  { k: 'muammo',  max: Infinity, nom: 'Muammoli' }
];
const DARAJA = {
  A: { nom: "A'lo",      izoh: "To'lovlar o'z vaqtida" },
  B: { nom: 'Yaxshi',    izoh: 'Kamdan-kam, qisqa kechikishlar' },
  C: { nom: "O'rtacha",  izoh: 'Kechikishlar bo‘lgan' },
  D: { nom: 'Xavfli',    izoh: "Jiddiy kechikishlar" },
  E: { nom: 'Muammoli',  izoh: "Uzoq qarzdorlik yoki bekor qilingan shartnoma" },
  N: { nom: 'Yangi',     izoh: "Hali to'lov muddati kelmagan" }
};

function oraliq(dpd){ for(const o of ORALIQ) if(dpd <= o.max) return o.k; return 'muammo'; }
function pasportKalit(s){ return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function telKalit(s){ return String(s || '').replace(/\D/g, '').slice(-9); }
function mijozKaliti(c){
  const p = pasportKalit(c.passportNumber);
  if(p.length >= 7) return 'P:' + p;
  const t = c.phoneNormalized || telKalit(c.customerPhone);
  if(t && t.length === 9) return 'T:' + t;
  return 'C:' + (c.contractId || c.id || '');
}

/* Bitta to'lovning holati */
function tolovDpd(p, bugun){
  const muddat = kunT(p.dueDate);
  if(p.status === 'paid'){
    const t = p.paidAt ? kunT(p.paidAt) : muddat;
    return { dpd: Math.max(0, t - muddat), tolangan: true, davom: false };
  }
  if(muddat < bugun) return { dpd: bugun - muddat, tolangan: false, davom: true };
  return null;   /* muddati kelmagan */
}

/* Bir mijozning shartnomalari -> profil */
function profil(shartnomalar, now){
  now = now || Date.now();
  const bugun = kunT(now);
  const oylar = [];
  let bekor = 0, faol = 0, yopilgan = 0, jami = 0, tolangan = 0;
  for(const c of shartnomalar){
    const oylik = Number(c.monthlyPayment) || 0;
    if(c.contractStatus === 'cancelled') bekor++;
    else if(c.contractStatus === 'completed') yopilgan++;
    else faol++;
    for(const p of (Array.isArray(c.payments) ? c.payments : [])){
      const s = Number(p.amount) > 0 ? Number(p.amount) : oylik;
      jami += s;
      if(p.status === 'paid') tolangan += s;
      const h = tolovDpd(p, bugun);
      oylar.push({
        shartnoma: c.contractId || c.id || '', oy: p.month, muddat: p.dueDate, summa: s,
        holat: h ? (h.tolangan ? 'tolangan' : 'kechikmoqda') : 'kutilmoqda',
        dpd: h ? h.dpd : null, oraliq: h ? oraliq(h.dpd) : 'kelmagan',
        valyuta: c.currency || 'UZS'
      });
    }
  }
  oylar.sort((a, b) => a.muddat - b.muddat);
  const kelgan = oylar.filter(o => o.dpd !== null);
  const vaqtida = kelgan.filter(o => o.dpd === 0).length;
  const maxDpd = kelgan.reduce((m, o) => Math.max(m, o.dpd), 0);
  const kech = kelgan.filter(o => o.dpd > 0);
  const ortDpd = kech.length ? Math.round(kech.reduce((s, o) => s + o.dpd, 0) / kech.length) : 0;
  const hozirgi = kelgan.filter(o => o.holat === 'kechikmoqda').reduce((m, o) => Math.max(m, o.dpd), 0);
  const kech30 = kelgan.filter(o => o.dpd > 30).length;

  let ball = null, daraja = 'N';
  if(kelgan.length || bekor){
    const ulush = kelgan.length ? vaqtida / kelgan.length : 0;
    let b = 100;
    b -= (1 - ulush) * 30;
    b -= Math.min(20, maxDpd * 0.3);
    b -= Math.min(15, ortDpd * 0.4);
    b -= Math.min(35, hozirgi * 0.6);
    b -= Math.min(20, kech30 * 6);
    b -= bekor * 50;
    b = Math.max(0, Math.min(100, Math.round(b)));
    daraja = b >= 85 ? 'A' : b >= 70 ? 'B' : b >= 50 ? 'C' : b >= 30 ? 'D' : 'E';
    /* qat'iy qoidalar (hozirgi holat ustun) */
    if(bekor > 0 || hozirgi > 60) daraja = 'E';
    else if(hozirgi > 30) daraja = 'D';
    else if(hozirgi > 7 && daraja < 'C') daraja = 'C';
    /* ball reyting oralig'iga moslanadi */
    const ORAL = { A:[85,100], B:[70,84], C:[50,69], D:[30,49], E:[0,29] };
    ball = Math.max(ORAL[daraja][0], Math.min(ORAL[daraja][1], b));
  }
  return {
    ball, daraja, darajaNom: DARAJA[daraja].nom, darajaIzoh: DARAJA[daraja].izoh,
    shartnomalar: shartnomalar.length, faol, yopilgan, bekor,
    jamiSumma: jami, tolanganSumma: tolangan, qarz: Math.max(0, jami - tolangan),
    kelganOylar: kelgan.length, vaqtida, maxDpd, ortDpd, hozirgiDpd: hozirgi,
    oraliqlar: ORALIQ.reduce((a, o) => (a[o.k] = kelgan.filter(x => x.oraliq === o.k).length, a), {}),
    oylar
  };
}

/* Hamma shartnomalar -> { kalit: profil } va shartnoma -> kalit */
function hammasi(shartnomalar, now){
  const guruh = {};
  for(const c of shartnomalar){ const k = mijozKaliti(c); (guruh[k] = guruh[k] || []).push(c); }
  const natija = {};
  for(const k of Object.keys(guruh)) natija[k] = Object.assign(profil(guruh[k], now), { kalit: k, ism: guruh[k][0].customerName || '' });
  return natija;
}

module.exports = { ORALIQ, DARAJA, oraliq, mijozKaliti, pasportKalit, telKalit, profil, hammasi, kunT };
