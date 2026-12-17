/* ==================================================================
   V305 — ADMIN PANEL: "UMUMIY STATISTIKA" (biznes moliyasi)
   ------------------------------------------------------------------
   Manba: admin-moliya (Kirim-chiqim + Kredit to'lovlari + portfel).
   Hisob shu yerda: davr, oylar, foyda, marja, o'sish, prognoz,
   kategoriyalar, byudjet, tahlil, oylik hisobot (P&L), jurnal.
   Kirim/Chiqim oynasi (yozuvOyna) "Kirim-chiqim" bo'limida ham ishlatiladi.
   ================================================================== */
(function(){
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const son = (n) => (n < 0 ? '−' : '') + Math.round(Math.abs(Number(n) || 0)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const qisqa = (n) => { n = Number(n) || 0; const a = Math.abs(n), z = n < 0 ? '−' : '';
    if(a >= 1e9) return z + (a/1e9).toFixed(a >= 1e10 ? 0 : 1).replace(/\.0$/,'') + ' mlrd';
    if(a >= 1e6) return z + (a/1e6).toFixed(a >= 1e8 ? 0 : 1).replace(/\.0$/,'') + ' mln';
    if(a >= 1e3) return z + Math.round(a/1e3) + ' ming';
    return z + Math.round(a); };
  const pul = (n) => son(n) + ' <small>so‘m</small>';
  const TZ = 5 * 3600000, KUN = 86400000;
  const p2 = (n) => String(n).padStart(2, '0');
  const tz = (ts) => new Date(Number(ts) + TZ);
  const oyKalit = (ts) => { const d = tz(ts); return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1); };
  const kunKalit = (ts) => { const d = tz(ts); return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()); };
  const oyBoshi = (ts, n) => { const d = tz(ts); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + (n || 0), 1) - TZ; };
  const kunBoshi = (ts) => { const d = tz(ts); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - TZ; };
  const yilBoshi = (ts) => Date.UTC(tz(ts).getUTCFullYear(), 0, 1) - TZ;
  const OYLAR = ['Yanvar','Fevral','Mart','Aprel','May','Iyun','Iyul','Avgust','Sentabr','Oktabr','Noyabr','Dekabr'];
  const oyNomi = (k, q) => { const [y, m] = k.split('-'); const n = OYLAR[Number(m) - 1]; return q ? n.slice(0, 3) : n + ' ' + y; };
  const sanaM = (ts) => { const d = tz(ts); return p2(d.getUTCDate()) + '.' + p2(d.getUTCMonth() + 1) + '.' + d.getUTCFullYear(); };
  const soatM = (ts) => { const d = tz(ts); return p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()); };
  const bugunS = () => kunKalit(Date.now());
  const foizM = (v) => v == null || !isFinite(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(Math.abs(v) >= 100 ? 0 : 1).replace(/\.0$/, '') + '%';
  const ozg = (yangi, eski) => (eski ? (yangi - eski) / Math.abs(eski) * 100 : (yangi ? null : 0));
  const toast = (m, t) => { if(typeof window.panelToast === 'function') window.panelToast(m, t || 'ok'); else alert(m); };
  const IC = {
    up:'<path d="M7 17 17 7"/><path d="M8 7h9v9"/>', down:'<path d="M7 7l10 10"/><path d="M17 8v9H8"/>',
    wallet:'<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z"/><circle cx="16" cy="14.5" r="1.3"/>',
    chart:'<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>', target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    refresh:'<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>', gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    plus:'<path d="M12 5v14M5 12h14"/>', minus:'<path d="M5 12h14"/>', card:'<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18"/>',
    bulb:'<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
    dl:'<path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/>', search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', pie:'<path d="M21 12A9 9 0 1 1 12 3v9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>'
  };
  const ic = (k) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + (IC[k] || '') + '</svg>';

  const KIRIM_C = ['#2FD48F','#4F7DFF','#9B7BFF','#22C3D9','#FFB340','#7BD389','#5AA9FF','#C38BFF'];
  const CHIQIM_C = ['#FF5F6D','#FF8A3D','#FFB340','#E86AB0','#B07BFF','#FF7A9A','#F2C14E','#8E9BB0','#D9644A','#6FA8DC','#A3A3A3','#C9A227'];
  const EMOJI = { 'Vip raqamlar':'📱', 'Raqam sotuvi':'📱', 'Kredit to‘lovlari':'🏦', 'Kredit to‘lovi (qo‘lda)':'🏦', 'Investitsiya kiritildi':'💼', 'Oylik xazna':'🏛', 'Xizmat haqi':'🧾', 'Boshqalar':'📦', 'Boshqa':'📦',
    'Investitsiya Raqam':'📲', 'Investitsiya':'📈', 'Ofis uchun':'🏢', 'Ijara':'🏠', 'Maosh':'👥', 'Reklama':'📣', 'Taksi':'🚕', 'Ovqatlanish':'🍽', 'Aloqa va internet':'📶', 'Soliq va to‘lovlar':'🧾', 'O‘zim uchun':'🙋', "O'zim uchun":'🙋' };
  const KAT_STD = {
    income: ['Vip raqamlar', 'Kredit to‘lovi (qo‘lda)', 'Investitsiya kiritildi', 'Xizmat haqi', 'Oylik xazna', 'Boshqalar'],
    expense: ['Investitsiya Raqam', 'Investitsiya', 'Ofis uchun', 'Ijara', 'Maosh', 'Reklama', 'Taksi', 'Ovqatlanish', 'Aloqa va internet', 'Soliq va to‘lovlar', "O'zim uchun", 'Boshqa']
  };
  const KAT_IZOH = { 'Investitsiya Raqam':'raqam sotib olish', 'Investitsiya':'biznesga sarmoya', 'Boshqa':'tavsifini yozing' };

  let rzW = 0;
  /* V308: kanal (mijoz qayerdan keldi / reklama qayerga) va operator */
  const KANAL = ['Instagram', 'Telegram', 'Sayt', 'Auksion', 'OLX', 'Tanish / qayta mijoz', 'Diler / hamkor', 'Ofisga kelgan', 'Boshqa'];
  const KANAL_E = { 'Instagram':'📸', 'Telegram':'✈️', 'Sayt':'🌐', 'Auksion':'🔨', 'OLX':'🛒', 'Tanish / qayta mijoz':'🤝', 'Diler / hamkor':'🏪', 'Ofisga kelgan':'🏢', 'Boshqa':'📦', 'Kredit to‘lovlari':'🏦', 'Belgilanmagan':'❔' };
  const KOD_OP = { '90':'Beeline','91':'Beeline','92':'Beeline','33':'Humans','50':'Ucell','93':'Ucell','94':'Ucell','87':'Mobiuz','88':'Mobiuz','97':'Mobiuz','70':'Uzmobile','77':'Uzmobile','95':'Uzmobile','99':'Uzmobile','80':'Perfektum','98':'Perfektum' };
  const OP_RANG = { Beeline:'#F5C400', Ucell:'#7B3FE4', Humans:'#E8862E', Mobiuz:'#E5303A', Uzmobile:'#1F7AE0', Perfektum:'#1FA75C', 'Noma’lum':'#8E9BB0' };
  function opAniqla(raqam, izoh){
    let d = String(raqam || '').replace(/\D/g, '');
    if(d.length < 9){ const m = String(izoh || '').match(/(?:\+?998[\s-]?)?\(?(\d{2})\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}/); if(m) d = m[1]; }
    if(d.length >= 12 && d.startsWith('998')) d = d.slice(3);
    return KOD_OP[d.slice(0, 2)] || '';
  }
  const S = { d: null, oGuruh: 'sabab', at: 0, band: false, davr: 'oy', siljish: 0, jFiltr: 'hammasi', jKat: '', jQidir: '', jSoni: 15, hover: -1 };
  try{ const v = localStorage.getItem('ml_davr'); if(v) S.davr = v; const g = localStorage.getItem('ml_og'); if(g) S.oGuruh = g; }catch(e){}

  /* ---------- server ---------- */
  async function mlCall(action, extra, yangi){
    const u = window.firebase && firebase.auth().currentUser;
    if(!u) throw new Error('Kirish kerak');
    const tok = await u.getIdToken(!!yangi);
    let res;
    try{
      res = await fetch('/.netlify/functions/admin-moliya', { method:'POST',
        headers:{ 'Content-Type':'application/json', 'Authorization':'Bearer ' + tok },
        body: JSON.stringify(Object.assign({ action }, extra || {})) });
    }catch(e){ if(!yangi) return mlCall(action, extra, true); throw new Error('Internet bilan aloqa yo‘q'); }
    const d = await res.json().catch(() => ({}));
    if(res.status === 401 && !yangi){
      if(/tasdiq/i.test(d.error || '') && typeof window.tfaQayta === 'function') await window.tfaQayta();
      return mlCall(action, extra, true);
    }
    if(!res.ok || !d.ok) throw new Error(d.error || ('Server xatosi (' + res.status + ')'));
    return d;
  }

  /* ---------- ma'lumotni tayyorlash ---------- */
  function yozuvlar(){
    const d = S.d; if(!d) return [];
    const kurs = d.soz.kurs || 12000;
    const r = d.tx.map(t => ({ id:t.id, type:t.type, amount:t.amount, valyuta:t.valyuta, eq: t.amount * (t.valyuta === 'USD' ? kurs : 1),
      cat:t.category, izoh:t.izoh, ts:t.ts, src:t.src, uid:t.uid, tahrir: d.super || t.uid === d.men,
      kanal:t.kanal || '', raqam:t.raqam || '', op: opAniqla(t.raqam, t.izoh) }));
    if(d.kredit && d.soz.kreditQosh){
      d.kredit.tushum.forEach((k, i) => r.push({ id:'k' + i, type:'income', amount:k.s, valyuta:k.v, eq: k.s * (k.v === 'USD' ? kurs : 1),
        cat:'Kredit to‘lovlari', izoh: [k.ism, k.raqam, k.oy ? k.oy + '-oy to‘lovi' : ''].filter(Boolean).join(' · '), ts:k.ts, src:'kredit', cid:k.cid, tahrir:false, kanal:'', raqam:k.raqam || '', op: opAniqla(k.raqam, '') }));
    }
    return r.sort((a, b) => b.ts - a.ts);
  }
  function hisob(E, dan, gacha){
    const o = { kirim:0, chiqim:0, kredit:0, soni:0, kirimK:{}, chiqimK:{}, kirimSoni:0, chiqimSoni:0 };
    E.forEach(e => {
      if(e.ts < dan || e.ts >= gacha) return;
      o.soni++;
      if(e.type === 'income'){ o.kirim += e.eq; o.kirimSoni++; o.kirimK[e.cat] = (o.kirimK[e.cat] || 0) + e.eq; if(e.src === 'kredit') o.kredit += e.eq; }
      else { o.chiqim += e.eq; o.chiqimSoni++; o.chiqimK[e.cat] = (o.chiqimK[e.cat] || 0) + e.eq; }
    });
    o.foyda = o.kirim - o.chiqim;
    o.marja = o.kirim ? o.foyda / o.kirim * 100 : null;
    return o;
  }
  function davrOl(){
    const now = Date.now(), sil = S.siljish;
    let dan, gacha, nom, oldD, oldG, oylar = 1;
    if(S.davr === 'oy'){ dan = oyBoshi(now, sil); gacha = oyBoshi(now, sil + 1); nom = oyNomi(oyKalit(dan)); oldD = oyBoshi(now, sil - 1); oldG = dan; }
    else if(S.davr === '3oy' || S.davr === '6oy' || S.davr === '12oy'){
      oylar = parseInt(S.davr, 10);
      gacha = oyBoshi(now, 1 + sil * oylar); dan = oyBoshi(now, 1 + sil * oylar - oylar);
      nom = oyNomi(oyKalit(dan), true) + ' ' + tz(dan).getUTCFullYear() + ' — ' + oyNomi(oyKalit(gacha - 1), true) + ' ' + tz(gacha - 1).getUTCFullYear();
      oldG = dan; oldD = oyBoshi(dan, -oylar);
    }
    else if(S.davr === 'yil'){
      const y = tz(now).getUTCFullYear() + sil; dan = Date.UTC(y, 0, 1) - TZ; gacha = Date.UTC(y + 1, 0, 1) - TZ; nom = y + '-yil'; oldD = Date.UTC(y - 1, 0, 1) - TZ; oldG = dan; oylar = 12;
    }
    else { dan = 0; gacha = now + KUN; nom = 'Butun davr'; oldD = 0; oldG = 0; oylar = 0; }
    return { dan, gacha, nom, oldD, oldG, oylar };
  }
  /* oxirgi n oy seriyasi */
  function oySeriya(E, n, oxiri){
    const r = [];
    for(let i = n - 1; i >= 0; i--){
      const dan = oyBoshi(oxiri, -i), gacha = oyBoshi(oxiri, -i + 1);
      const h = hisob(E, dan, gacha); h.kalit = oyKalit(dan); h.dan = dan; h.gacha = gacha; r.push(h);
    }
    return r;
  }
  /* Kassa boshlanish nuqtasi: aniq vaqt (admin "qo'limizda shuncha bor" deb kiritgan) yoki sana */
  function kassaBosh(){
    const z = S.d.soz;
    if(Number(z.boshAt) > 0) return Number(z.boshAt) + 1;
    return z.boshSana ? Date.parse(z.boshSana + 'T00:00:00+05:00') : 0;
  }
  function kassa(E, gacha){
    const d = S.d, bs = kassaBosh();
    let k = Number(d.soz.boshBalans) || 0;
    E.forEach(e => { if(e.ts >= bs && (gacha == null || e.ts < gacha)) k += e.type === 'income' ? e.eq : -e.eq; });
    return k;
  }

  /* V307: mini grafik (sparkline) — 100×32 maydon, chiziq + gradient soya */
  let SPK = 0;
  function spark(vals, rang, opt){
    opt = opt || {};
    const v = (vals || []).map(Number).filter(isFinite);
    if(v.length < 2) return '';
    const id = 'mlsg' + (++SPK), W = 100, H = opt.h || 32;
    const mx = Math.max(...v), mn = Math.min(...v), d = (mx - mn) || 1;
    const p = v.map((x, i) => [i / (v.length - 1) * W, 2 + (1 - (x - mn) / d) * (H - 4)]);
    const line = p.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(2) + ' ' + q[1].toFixed(2)).join(' ');
    const o = p[p.length - 1];
    return '<svg class="ml-spk" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' +
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + rang + '" stop-opacity=".32"/><stop offset="1" stop-color="' + rang + '" stop-opacity="0"/></linearGradient></defs>' +
      '<path d="' + line + ' L' + W + ' ' + H + ' L0 ' + H + 'Z" fill="url(#' + id + ')"/>' +
      '<path d="' + line + '" fill="none" stroke="' + rang + '" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>' +
      '<circle cx="' + o[0] + '" cy="' + o[1] + '" r="2.6" fill="' + rang + '" vector-effect="non-scaling-stroke"/></svg>';
  }
  /* V307: sonlar "sanab" chiqadi — <span class="ml-cnt" data-v data-k> */
  const ESKI_V = {};
  const kamHarakat = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const cnt = (v, k, ishora) => '<span class="ml-cnt" data-v="' + Math.round(v) + '" data-k="' + k + '"' + (ishora ? ' data-i="1"' : '') + '>' + (ishora && v > 0 ? '+' : '') + son(v) + '</span>';
  function sanash(root){
    $$('.ml-cnt', root).forEach(el => {
      const v = Number(el.dataset.v) || 0, k = el.dataset.k, iz = el.dataset.i === '1';
      const eski = ESKI_V[k] != null ? ESKI_V[k] : (k ? v * .82 : v);
      ESKI_V[k] = v;
      const f = (x) => (iz && x > 0 ? '+' : '') + son(x);
      if(kamHarakat || eski === v){ el.textContent = f(v); return; }
      const t0 = performance.now(), dur = 900;
      const q = (t) => { const a = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - a, 4);
        if(!el.isConnected) return; el.textContent = f(eski + (v - eski) * e); if(a < 1) requestAnimationFrame(q); };
      requestAnimationFrame(q);
    });
  }
  const ekv = (o) => (Number(o && o.UZS) || 0) + (Number(o && o.USD) || 0) * ((S.d && S.d.soz.kurs) || 12000);
  const katRang = (type, cat, i) => type === 'income' ? (cat === 'Kredit to‘lovlari' ? '#4F7DFF' : KIRIM_C[i % KIRIM_C.length]) : CHIQIM_C[i % CHIQIM_C.length];
  const adminIsm = (e) => e.src === 'kredit' ? 'Kredit bo‘limi' : (!e.uid ? 'Telegram bot' : ((S.d.adminlar || {})[e.uid] || (e.uid === S.d.men ? 'Siz' : 'Admin')));

  /* ---------- skelet ---------- */
  function skelet(){
    const p = $('#paneMoliya');
    if(!p || p.dataset.tayyor) return p;
    p.dataset.tayyor = '1';
    p.innerHTML =
      '<div class="ml-wrap">' +
      '<header class="ml-hero">' +
        '<div class="ml-hero-l"><div class="ml-eyebrow"><i></i>Biznes moliyasi · jonli hisob</div>' +
          '<h2>Umumiy statistika</h2><p id="mlVaqt">Yuklanmoqda…</p></div>' +
        '<div class="ml-hero-r">' +
          '<button type="button" class="ml-btn ml-btn-kirim" data-mlqosh="income">' + ic('plus') + 'Kirim</button>' +
          '<button type="button" class="ml-btn ml-btn-chiqim" data-mlqosh="expense">' + ic('minus') + 'Chiqim</button>' +
          '<button type="button" class="ml-btn ml-ikon" id="mlYangila" title="Yangilash" aria-label="Yangilash">' + ic('refresh') + '</button>' +
          '<button type="button" class="ml-btn ml-ikon" id="mlSozB" title="Sozlamalar" aria-label="Sozlamalar" hidden>' + ic('gear') + '</button>' +
        '</div>' +
      '</header>' +
      '<section class="ml-top">' +
        '<div class="ml-balans" id="mlBalans"></div>' +
        '<div class="ml-maqsad ml-card" id="mlMaqsad"></div>' +
      '</section>' +
      '<div class="ml-davr-bar">' +
        '<div class="ml-seg" role="tablist" id="mlSeg">' +
          '<button data-davr="oy">Oy</button><button data-davr="3oy">3 oy</button><button data-davr="6oy">6 oy</button><button data-davr="12oy">12 oy</button><button data-davr="yil">Yil</button><button data-davr="hammasi">Hammasi</button>' +
        '</div>' +
        '<div class="ml-dnav"><button type="button" data-sil="-1" aria-label="Oldingi">‹</button><b id="mlDnom"></b><button type="button" data-sil="1" aria-label="Keyingi">›</button></div>' +
      '</div>' +
      '<section class="ml-kpis" id="mlKpi"></section>' +
      '<section class="ml-osish" id="mlOsish"></section>' +
      '<section class="ml-card ml-grafik"><div class="ml-sec-h"><h3>' + ic('chart') + 'Oylik dinamika — 12 oy</h3>' +
        '<div class="ml-leg"><span class="ml-l-k">Kirim</span><span class="ml-l-c">Chiqim</span><span class="ml-l-f">Sof foyda</span></div></div>' +
        '<div class="ml-chart" id="mlChart"></div></section>' +
      '<section class="ml-ikki">' +
        '<div class="ml-card" id="mlManba"></div>' +
        '<div class="ml-card" id="mlSarf"></div>' +
      '</section>' +
      '<section class="ml-ikki">' +
        '<div class="ml-card" id="mlTahlil"></div>' +
        '<div class="ml-card" id="mlOqim"></div>' +
      '</section>' +
      '<section class="ml-card" id="mlKredit"></section>' +
      '<section class="ml-card" id="mlPl"></section>' +
      '<section class="ml-card" id="mlJurnal">' +
        '<div class="ml-sec-h"><h3>' + ic('card') + 'Operatsiyalar jurnali</h3><span class="ml-muted" id="mlJSoni"></span></div>' +
        '<div class="ml-jf">' +
          '<label class="ml-qidir">' + ic('search') + '<input id="mlJQ" type="search" placeholder="Qidirish: sabab, tavsif, summa…" autocomplete="off"></label>' +
          '<div class="ml-chips" id="mlJTur"><button data-jt="hammasi">Hammasi</button><button data-jt="income">Kirim</button><button data-jt="expense">Chiqim</button><button data-jt="kredit">Kredit</button></div>' +
          '<select id="mlJKat" aria-label="Kategoriya"><option value="">Barcha sabablar</option></select>' +
        '</div>' +
        '<div class="ml-jmx" id="mlJMaxsus" hidden></div>' +
        '<div id="mlJList"></div>' +
      '</section>' +
      '</div>';
    p.addEventListener('click', bosish);
    $('#mlJQ', p).addEventListener('input', (e) => { S.jQidir = e.target.value.trim().toLowerCase(); S.jSoni = 15; jurnalChiz(); });
    $('#mlJKat', p).addEventListener('change', (e) => { S.jKat = e.target.value; S.jSoni = 15; jurnalChiz(); });
    return p;
  }

  function bosish(e){
    const t = e.target;
    const q = t.closest('[data-mlqosh]'); if(q){ yozuvOyna({ type: q.dataset.mlqosh }); return; }
    if(t.closest('#mlYangila')){ yukla(true); return; }
    if(t.closest('#mlSozB')){ sozOyna(); return; }
    const sg = t.closest('[data-davr]'); if(sg){ S.davr = sg.dataset.davr; S.siljish = 0; try{ localStorage.setItem('ml_davr', S.davr); }catch(_){} chiz(); return; }
    const sl = t.closest('[data-sil]'); if(sl){ if(S.davr === 'hammasi') return; S.siljish = Math.min(0, S.siljish + Number(sl.dataset.sil)); chiz(); return; }
    const jt = t.closest('[data-jt]'); if(jt){ S.jMaxsus = null; S.jFiltr = jt.dataset.jt; S.jSoni = 15; jurnalChiz(); return; }
    if(t.closest('#mlJMx')){ S.jMaxsus = null; S.jFiltr = 'hammasi'; jurnalChiz(); return; }
    if(t.closest('#mlJYana')){ S.jSoni += 30; jurnalChiz(); return; }
    const row = t.closest('[data-mlid]'); if(row){ const e2 = yozuvlar().find(x => x.id === row.dataset.mlid); if(e2) tafsilot(e2); return; }
    const bj = t.closest('[data-mlbyudjet]'); if(bj){ byudjetOyna(bj.dataset.mlbyudjet); return; }
    if(t.closest('#mlCsv')){ csv(); return; }
    const og = t.closest('[data-og]'); if(og){ S.oGuruh = og.dataset.og; try{ localStorage.setItem('ml_og', S.oGuruh); }catch(_){} osishChiz(yozuvlar(), davrOl(), null); return; }
    const oj = t.closest('[data-oj]'); if(oj){ S.jQidir = ''; const q = $('#mlJQ'); if(q) q.value = ''; S.jKat = oj.dataset.ojk === 'sabab' ? oj.dataset.oj : ''; S.jFiltr = oj.dataset.ot; S.jMaxsus = oj.dataset.ojk !== 'sabab' ? { k: oj.dataset.ojk, v: oj.dataset.oj } : null; S.jSoni = 15; jKatTold(); const sel = $('#mlJKat'); if(sel) sel.value = S.jKat; jurnalChiz(); $('#mlJurnal').scrollIntoView({ behavior:'smooth', block:'start' }); return; }
    const kat = t.closest('[data-mlkat]'); if(kat){ S.jKat = kat.dataset.mlkat; S.jFiltr = kat.dataset.mltur || 'hammasi'; const s = $('#mlJKat'); if(s){ jKatTold(); s.value = S.jKat; } jurnalChiz(); $('#mlJurnal').scrollIntoView({ behavior:'smooth', block:'start' }); return; }
    const pl = t.closest('[data-mloy]'); if(pl){ const n = pl.dataset.mloy.split('-'); const now = tz(Date.now()); S.davr = 'oy'; S.siljish = (Number(n[0]) - now.getUTCFullYear()) * 12 + (Number(n[1]) - 1 - now.getUTCMonth()); chiz(); $('#paneMoliya').scrollIntoView({ behavior:'smooth', block:'start' }); }
  }

  /* ---------- chizish ---------- */
  function chiz(){
    const p = skelet(); if(!p || !S.d) return;
    const d = S.d, E = yozuvlar(), now = Date.now();
    $('#mlSozB').hidden = !d.super;
    $$('#mlSeg [data-davr]').forEach(b => b.classList.toggle('on', b.dataset.davr === S.davr));
    const D = davrOl();
    $('#mlDnom').textContent = D.nom;
    $$('.ml-dnav button').forEach(b => { b.disabled = S.davr === 'hammasi' || (b.dataset.sil === '1' && S.siljish >= 0); });
    /* davr hali tugamagan bo'lsa — oldingi davrning AYNAN shuncha qismi bilan solishtiriladi
       (masalan 14-dekabrgacha ↔ 14-noyabrgacha), aks holda chala oy to'liq oy bilan solishtirilib noto'g'ri foiz chiqadi */
    const oldOxir = D.oldG && D.gacha > now ? Math.min(D.oldG, D.oldD + (now - D.dan)) : D.oldG;
    const H = hisob(E, D.dan, D.gacha), O = D.oldG ? hisob(E, D.oldD, oldOxir) : null;
    if(O) O.qisman = oldOxir < D.oldG;

    balansChiz(E, D, H);
    maqsadChiz(E);
    kpiChiz(E, D, H, O);
    osishChiz(E, D, H);
    grafikChiz(oySeriya(E, 12, D.davr === 'oy' && S.siljish < 0 ? D.dan : (S.davr !== 'hammasi' && S.siljish < 0 ? D.gacha - 1 : now)));
    katChiz('income', H, O);
    katChiz('expense', H, O);
    tahlilChiz(E, H, D);
    oqimChiz(E, D, H);
    kreditChiz();
    plChiz(E);
    jKatTold();
    jurnalChiz();
    $('#mlVaqt').textContent = 'Yangilandi: ' + soatM(S.at) + ' · ' + (d.super ? 'butun biznes (barcha adminlar)' : 'siz kiritgan yozuvlar') + ' · $1 = ' + son(d.soz.kurs) + ' so‘m';
  }

  function balansChiz(E, D, H){
    const d = S.d, z = d.soz, k = kassa(E), now = Date.now();
    const aniq = Number(z.boshAt) > 0;
    const keyin = aniq ? hisob(E, kassaBosh(), now + KUN) : null;
    const topCh = Object.keys(H.chiqimK).sort((a, b) => H.chiqimK[b] - H.chiqimK[a])[0];
    const topKi = Object.keys(H.kirimK).sort((a, b) => H.kirimK[b] - H.kirimK[a])[0];
    /* oxirgi 30 kun — kun oxiridagi kassa */
    /* orqaga hisob: o'sha kun oxiridagi qoldiq = hozirgi qoldiq − undan keyingi kirim + undan keyingi rasxod */
    const seriya = []; for(let i = 29; i >= 0; i--){ const g = kunBoshi(now) - i * KUN + KUN; let q = k; if(i) E.forEach(e => { if(e.ts >= g && e.ts <= now) q -= e.type === 'income' ? e.eq : -e.eq; }); seriya.push(q); }
    const k30 = seriya[0], d30 = k - k30;
    const jami = H.kirim + H.chiqim, kUlush = jami ? H.kirim / jami * 100 : 50;
    const har100 = H.kirim ? Math.round(H.chiqim / H.kirim * 100) : null;
    const izoh = aniq
      ? 'Kiritilgan: ' + sanaM(z.boshAt) + ', ' + soatM(z.boshAt) + ' — ' + son(z.boshBalans) + ' so‘m' + (keyin.soni ? ' · keyin +' + qisqa(keyin.kirim) + ' / −' + qisqa(keyin.chiqim) : '')
      : 'Haqiqiy summa kiritilmagan — hozircha yozuvlar bo‘yicha hisob';
    $('#mlBalans').innerHTML =
      '<div class="ml-b-fon" aria-hidden="true"><i></i><i></i><i></i></div>' +
      '<div class="ml-b-ust"><span class="ml-b-nom"><i>' + ic('wallet') + '</i>Qo‘limizdagi pul</span>' +
        (d.super ? '<button type="button" class="ml-b-moslash" id="mlKassaB">' + (aniq ? '✎ Moslash' : '＋ Haqiqiy summani kiritish') + '</button>' : '') + '</div>' +
      '<div class="ml-b-asos"><div>' +
        '<b class="ml-b-son ' + (k < 0 ? 'ml-minus' : '') + '">' + cnt(k, 'kassa') + '<small>so‘m</small></b>' +
        '<div class="ml-b-chip"><em class="' + (d30 >= 0 ? 'up' : 'dn') + '">' + (d30 >= 0 ? '▲ +' : '▼ −') + qisqa(Math.abs(d30)) + '</em><span>30 kunda</span></div>' +
        '<p class="ml-b-iz' + (aniq ? '' : ' ogoh') + '">' + (aniq ? '<i class="ml-b-ok">✓</i>' : '<i class="ml-b-wr">!</i>') + esc(izoh) + '</p>' +
      '</div><div class="ml-b-spk">' + spark(seriya, '#6EE7B7', { h: 40 }) + '<span>30 kunlik qoldiq</span></div></div>' +
      '<div class="ml-b-davr"><span>' + esc(D.nom) + '</span><i></i></div>' +
      '<div class="ml-b-ikki">' +
        '<button type="button" class="ml-b-t kir" data-mlkat="" data-mltur="income">' +
          '<span class="ml-b-t-i">' + ic('down') + '</span>' +
          '<span class="ml-b-t-m"><span>Bizga berilgan <em>kirim</em></span><b>' + cnt(H.kirim, 'kir', true) + '</b>' +
          '<small>' + H.kirimSoni + ' ta amal' + (H.kredit ? ' · kredit ' + qisqa(H.kredit) : (topKi ? ' · ' + esc(topKi) : '')) + '</small></span></button>' +
        '<button type="button" class="ml-b-t chiq" data-mlkat="" data-mltur="expense">' +
          '<span class="ml-b-t-i">' + ic('up') + '</span>' +
          '<span class="ml-b-t-m"><span>Bizdan chiqqan <em>rasxod</em></span><b>−' + cnt(H.chiqim, 'chq') + '</b>' +
          '<small>' + H.chiqimSoni + ' ta amal' + (topCh ? ' · ' + esc(topCh) : '') + '</small></span></button>' +
      '</div>' +
      '<div class="ml-b-ulush" title="Kirim va rasxod nisbati"><i style="width:' + kUlush.toFixed(1) + '%"></i></div>' +
      '<div class="ml-b-natija"><span>' + (har100 == null ? 'Bu davrda kirim yo‘q' : 'Har 100 so‘m kirimdan <b>' + har100 + '</b> so‘m rasxodga ketdi') + '</span>' +
        '<b class="' + (H.foyda < 0 ? 'ml-minus' : 'ml-plus') + '"><small>Qoldi</small>' + cnt(H.foyda, 'qol', true) + '</b></div>';
    const kb = $('#mlKassaB'); if(kb) kb.addEventListener('click', kassaOyna);
    sanash($('#mlBalans'));
  }

  function kassaOyna(){
    const z = S.d.soz, k = kassa(yozuvlar());
    const pn = oyna('<h3>' + ic('wallet') + ' Qo‘limizda hozir qancha pul bor?</h3>' +
      '<p class="ml-izoh" style="margin-top:0">Naqd + karta + hisob raqamdagi <b>hozirgi haqiqiy</b> summani yozing. Shu daqiqadan boshlab har bir kirim qo‘shiladi, har bir rasxod ayiriladi — “Qo‘limizdagi pul” doim aniq bo‘ladi.</p>' +
      '<label class="ml-f-sum"><input id="mlKSum" inputmode="numeric" autocomplete="off" value="' + (Number(z.boshAt) > 0 ? son(k).replace('−', '-') : '') + '" placeholder="0"><span class="ml-f-val"><button type="button" class="on">so‘m</button></span></label>' +
      '<p class="ml-izoh">Hozir hisob bo‘yicha: <b>' + son(k) + ' so‘m</b>. Farq bo‘lsa — yozilmay qolgan kirim/rasxod bor degani.</p>' +
      '<div class="ml-f-xato" id="mlKX"></div><div class="ml-f-btn"><button type="button" class="ml-btn ml-f-saq" id="mlKSaq">Saqlash</button></div>', 'ml-kichik');
    const inp = $('#mlKSum', pn);
    inp.addEventListener('input', () => { const m = /^\s*[-−]/.test(inp.value), v = inp.value.replace(/\D/g, ''); inp.value = (m ? '-' : '') + (v ? Number(v).toLocaleString('ru-RU').replace(/\u00a0|,/g, ' ') : ''); });
    setTimeout(() => inp.focus(), 60);
    const saq = async (ev) => {
      const b = $('#mlKSaq', pn); if(b.disabled) return;
      const raw = inp.value.replace(/[^\d-]/g, '');
      if(!raw || raw === '-'){ $('#mlKX', pn).textContent = 'Summani kiriting'; return; }
      b.disabled = true;
      try{ const r = await mlCall('kassa', { summa: Number(raw) }); S.d.soz = r.soz; yop(); chiz(); toast('Qo‘limizdagi pul: ' + son(Number(raw)) + ' so‘m'); }
      catch(err){ $('#mlKX', pn).textContent = err.message; b.disabled = false; }
    };
    $('#mlKSaq', pn).addEventListener('click', saq);
    inp.addEventListener('keydown', (e) => { if(e.key === 'Enter'){ e.preventDefault(); saq(); } });
  }

  function maqsadChiz(E){
    const d = S.d, el = $('#mlMaqsad'), now = Date.now();
    const dan = oyBoshi(now), gacha = oyBoshi(now, 1), h = hisob(E, dan, gacha);
    const otgan = Math.max(1, (now - dan) / KUN), jami = (gacha - dan) / KUN;
    const prog = h.foyda / otgan * jami;
    const seriya = oySeriya(E, 7, now).slice(0, 6).filter(m => m.soni);
    const ortF = seriya.length ? seriya.reduce((s, m) => s + m.foyda, 0) / seriya.length : 0;
    const maqsad = d.soz.maqsadFoyda || (ortF > 0 ? Math.round(ortF * 1.1 / 100000) * 100000 : 0);
    const f = maqsad ? Math.max(0, Math.min(100, h.foyda / maqsad * 100)) : 0;
    const L = 2 * Math.PI * 46, cls = f >= 100 ? 'ml-h-yaxshi' : (prog >= maqsad ? 'ml-h-yaxshi' : (prog >= maqsad * .7 ? 'ml-h-orta' : 'ml-h-yomon'));
    el.className = 'ml-maqsad ml-card ' + (maqsad ? cls : '');
    el.innerHTML =
      '<div class="ml-ring"><svg viewBox="0 0 110 110"><circle class="ml-ring-bg" cx="55" cy="55" r="46"/><circle class="ml-ring-fg" cx="55" cy="55" r="46" style="stroke-dasharray:' + L + ';stroke-dashoffset:' + (L * (1 - f / 100)) + '"/></svg>' +
        '<div class="ml-ring-c"><b>' + (maqsad ? Math.round(f) + '%' : '—') + '</b><span>maqsad</span></div></div>' +
      '<div class="ml-mq-t"><span class="ml-eyebrow2">' + ic('target') + oyNomi(oyKalit(now)) + ' — foyda maqsadi</span>' +
        '<b>' + (maqsad ? son(maqsad) + ' <small>so‘m</small>' : 'Belgilanmagan') + '</b>' +
        '<div class="ml-mq-g">' +
          '<div><span>Hozircha</span><b class="' + (h.foyda < 0 ? 'ml-minus' : '') + '">' + qisqa(h.foyda) + '</b></div>' +
          '<div><span>Oy oxiriga prognoz</span><b class="' + (prog < 0 ? 'ml-minus' : '') + '">' + qisqa(prog) + '</b></div>' +
          '<div><span>6 oy o‘rtachasi</span><b>' + qisqa(ortF) + '</b></div>' +
        '</div>' +
        '<div class="ml-mq-oy"><span>Oy o‘tdi: <b>' + Math.floor(otgan) + '</b> / ' + Math.round(jami) + ' kun</span><i><em style="width:' + Math.min(100, otgan / jami * 100).toFixed(1) + '%"></em><u style="left:' + Math.min(100, f).toFixed(1) + '%" title="Maqsad bajarilishi"></u></i></div>' +
        (!d.soz.maqsadFoyda && maqsad ? '<small class="ml-muted">Avtomatik: o‘rtacha foyda + 10%' + (d.super ? ' · ⚙ da o‘zgartiring' : '') + '</small>' : '') +
      '</div>';
  }

  function kpiChiz(E, D, H, O){
    const now = Date.now(), M12 = oySeriya(E, 12, D.gacha > now ? now : D.gacha - 1);
    const toliq = oySeriya(E, 7, now).slice(0, 6).filter(m => m.soni);
    const ortF = toliq.length ? toliq.reduce((a, m) => a + m.foyda, 0) / toliq.length : 0;
    const kunSoni = Math.max(1, (Math.min(now, D.gacha) - D.dan) / KUN);
    const kunlik = []; for(let i = 29; i >= 0; i--){ const g = kunBoshi(now) - i * KUN; kunlik.push(hisob(E, g, g + KUN).kirim); }
    const ppM = (O && O.marja != null && H.marja != null) ? H.marja - O.marja : null;
    const kart = (o, i) => {
      const dCls = o.dlt == null ? '' : ((o.dlt >= 0) === o.yax ? 'ml-d-yax' : 'ml-d-yom');
      return '<div class="ml-kpi ' + o.cls + '" style="--i:' + i + '">' +
        '<div class="ml-kpi-h"><span class="ml-ic">' + ic(o.ikon) + '</span><span class="ml-kpi-l">' + o.nom + '</span>' +
        (o.dlt !== undefined ? '<em class="ml-delta ' + dCls + '">' + (o.dlt == null ? '—' : o.dltM || foizM(o.dlt)) + '</em>' : '') + '</div>' +
        '<div class="ml-kpi-v">' + o.v + '</div>' +
        '<div class="ml-kpi-spk">' + spark(o.spk, o.rang) + '</div>' +
        '<div class="ml-kpi-s">' + o.iz + '</div></div>';
    };
    const fCls = H.foyda < 0 ? 'ml-c-r' : 'ml-c-b';
    $('#mlKpi').innerHTML = [
      { cls: fCls, ikon: 'wallet', nom: 'Sof foyda', rang: H.foyda < 0 ? '#F04E5E' : '#4F7DFF',
        v: '<span class="ml-son ' + (H.foyda < 0 ? 'ml-minus' : '') + '">' + cnt(H.foyda, 'kf') + ' <small>so‘m</small></span>',
        dlt: O ? ozg(H.foyda, O.foyda) : undefined, yax: true, spk: M12.map(m => m.foyda),
        iz: O ? 'oldingi davr' + (O.qisman ? ' (shu kungacha)' : '') + ': <b>' + qisqa(O.foyda) + '</b>' : '12 oy dinamikasi' },
      { cls: 'ml-c-g', ikon: 'pie', nom: 'Rentabellik (marja)', rang: '#22C58B',
        v: '<span class="ml-son">' + (H.marja == null ? '—' : Math.round(H.marja) + '<small>%</small>') + '</span>',
        dlt: O ? ppM : undefined, dltM: ppM == null ? null : (ppM >= 0 ? '+' : '−') + Math.abs(Math.round(ppM)) + ' p.p.', yax: true, spk: M12.map(m => m.marja == null ? 0 : Math.max(-100, m.marja)),
        iz: 'kirimning qancha qismi foyda bo‘lib qoladi' },
      { cls: 'ml-c-v', ikon: 'clock', nom: 'Oyiga o‘rtacha foyda', rang: '#9B7BFF',
        v: '<span class="ml-son">' + cnt(ortF, 'ko') + ' <small>so‘m</small></span>', spk: toliq.map(m => m.foyda),
        iz: 'oxirgi ' + toliq.length + ' to‘liq oy bo‘yicha' },
      { cls: 'ml-c-a', ikon: 'up', nom: 'Kuniga o‘rtacha kirim', rang: '#F5A524',
        v: '<span class="ml-son">' + cnt(H.kirim / kunSoni, 'kk') + ' <small>so‘m</small></span>', spk: kunlik,
        iz: 'rasxod kuniga <b>' + qisqa(H.chiqim / kunSoni) + '</b> · 30 kunlik grafik' }
    ].map(kart).join('');
    sanash($('#mlKpi'));
  }
  function oySoni(E){
    if(!E.length) return 1;
    const eng = E.reduce((m, e) => Math.min(m, e.ts), Infinity);
    const a = tz(eng), b = tz(Date.now());
    return (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth() + 1;
  }

  /* --- 12 oylik grafik (SVG) --- */
  function grafikChiz(M){
    const el = $('#mlChart'); rzW = el.clientWidth;
    const W = Math.max(300, Math.round(el.clientWidth || 760)), Hh = W < 500 ? 210 : 260, pl = W < 500 ? 46 : 58, pr = 8, pt = 14, pb = 30;
    const maxV = Math.max(1, ...M.map(m => Math.max(m.kirim, m.chiqim)));
    const minF = Math.min(0, ...M.map(m => m.foyda));
    const top = maxV * 1.08, bot = minF * 1.08;
    const y = (v) => pt + (top - v) / (top - bot) * (Hh - pt - pb);
    const gw = (W - pl - pr) / M.length, bw = Math.min(18, gw * .3);
    let g = '';
    for(let i = 0; i <= 4; i++){
      const v = bot + (top - bot) * i / 4, yy = y(v);
      g += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + yy + '" y2="' + yy + '" class="ml-gl"/><text x="' + (pl - 8) + '" y="' + (yy + 4) + '" class="ml-gt" text-anchor="end">' + qisqa(v) + '</text>';
    }
    if(bot < 0) g += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(0) + '" y2="' + y(0) + '" class="ml-g0"/>';
    let bars = '', pts = [];
    const ustB = (x, yt, w, h) => { if(h <= 0) return ''; const r = Math.min(w / 2, 5, h); return 'M' + x + ' ' + (yt + h) + 'V' + (yt + r) + 'Q' + x + ' ' + yt + ' ' + (x + r) + ' ' + yt + 'H' + (x + w - r) + 'Q' + (x + w) + ' ' + yt + ' ' + (x + w) + ' ' + (yt + r) + 'V' + (yt + h) + 'Z'; };
    const joriyK = oyKalit(Date.now());
    M.forEach((m, i) => {
      const cx = pl + gw * i + gw / 2, y0 = y(0);
      bars += '<g class="ml-gcol' + (m.kalit === joriyK ? ' joriy' : '') + '" data-gi="' + i + '"><rect class="ml-ghit" x="' + (pl + gw * i + 2) + '" y="' + pt + '" width="' + (gw - 4) + '" height="' + (Hh - pt - pb) + '" rx="8"/>' +
        '<path class="ml-gk" d="' + ustB(cx - bw - 1.5, y(m.kirim), bw, Math.max(0, y0 - y(m.kirim))) + '" style="--d:' + i * 30 + 'ms"/>' +
        '<path class="ml-gc" d="' + ustB(cx + 1.5, y(m.chiqim), bw, Math.max(0, y0 - y(m.chiqim))) + '" style="--d:' + (i * 30 + 15) + 'ms"/>' +
        '<text x="' + cx + '" y="' + (Hh - 10) + '" class="ml-gt" text-anchor="middle">' + (W < 500 ? oyNomi(m.kalit, true).slice(0, 1) + oyNomi(m.kalit, true).slice(1, 3).toLowerCase() : oyNomi(m.kalit, true)) + '</text></g>';
      pts.push([cx, y(m.foyda)]);
    });
    /* silliq egri chiziq (Catmull-Rom → Bezier) */
    const path = pts.map((p, i) => {
      if(!i) return 'M' + p[0].toFixed(1) + ' ' + p[1].toFixed(1);
      const p0 = pts[i - 2] || pts[i - 1], p1 = pts[i - 1], p3 = pts[i + 1] || p;
      const c1 = [p1[0] + (p[0] - p0[0]) / 6, p1[1] + (p[1] - p0[1]) / 6], c2 = [p[0] - (p3[0] - p1[0]) / 6, p[1] - (p3[1] - p1[1]) / 6];
      return 'C' + c1.map(n => n.toFixed(1)).join(' ') + ' ' + c2.map(n => n.toFixed(1)).join(' ') + ' ' + p[0].toFixed(1) + ' ' + p[1].toFixed(1);
    }).join(' ');
    const area = path + ' L' + pts[pts.length - 1][0].toFixed(1) + ' ' + y(0) + ' L' + pts[0][0].toFixed(1) + ' ' + y(0) + 'Z';
    const defs = '<defs><linearGradient id="mlGk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34E0A1"/><stop offset="1" stop-color="#14A974"/></linearGradient>' +
      '<linearGradient id="mlGc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF7A86"/><stop offset="1" stop-color="#E23D50"/></linearGradient>' +
      '<linearGradient id="mlGf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4F7DFF" stop-opacity=".22"/><stop offset="1" stop-color="#4F7DFF" stop-opacity="0"/></linearGradient></defs>';
    const dots = pts.map((p, i) => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3.5" class="ml-gfd' + (M[i].foyda < 0 ? ' neg' : '') + '"/>').join('');
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + Hh + '" role="img" aria-label="12 oylik kirim, chiqim va foyda">' + defs + g + bars +
      '<path d="' + area + '" class="ml-gfa"/><path d="' + path + '" class="ml-gf"/>' + dots + '</svg><div class="ml-tip" id="mlTip" hidden></div>';
    const tip = $('#mlTip'), svg = el.querySelector('svg');
    const kor = (i) => {
      const m = M[i]; if(!m) return;
      tip.hidden = false;
      tip.innerHTML = '<b>' + oyNomi(m.kalit) + '</b><span class="ml-t-k">Kirim <i>' + son(m.kirim) + '</i></span><span class="ml-t-c">Chiqim <i>' + son(m.chiqim) + '</i></span>' +
        '<span class="ml-t-f">Foyda <i class="' + (m.foyda < 0 ? 'ml-minus' : '') + '">' + son(m.foyda) + '</i></span>' + (m.marja != null ? '<span>Marja <i>' + Math.round(m.marja) + '%</i></span>' : '');
      const r = svg.getBoundingClientRect(), x = (pl + gw * i + gw / 2) / W * r.width;
      tip.style.left = Math.max(70, Math.min(r.width - 70, x)) + 'px';
      $$('.ml-gcol', el).forEach((c, j) => c.classList.toggle('on', j === i));
    };
    $$('.ml-gcol', el).forEach(c => {
      c.addEventListener('mouseenter', () => kor(+c.dataset.gi));
      c.addEventListener('click', () => kor(+c.dataset.gi));
    });
    el.addEventListener('mouseleave', () => { tip.hidden = true; $$('.ml-gcol', el).forEach(c => c.classList.remove('on')); });
  }


  /* ==================================================================
     V308 — O'SISH MARKAZI: pul qayerdan ko'p keladi, qayerga ko'p ketadi
     ================================================================== */
  const GURUH = {
    sabab: (e) => e.cat,
    kanal: (e) => e.src === 'kredit' ? 'Kredit to‘lovlari' : (e.kanal || 'Belgilanmagan'),
    op: (e) => e.op || 'Noma’lum'
  };
  const INVEST = /investitsiya/i;
  function guruhla(E, type, fn, dan, gacha){
    const r = {}; E.forEach(e => { if(e.type !== type || e.ts < dan || e.ts >= gacha) return; const k = fn(e); r[k] = (r[k] || 0) + e.eq; }); return r;
  }
  function trendlar(E, type, fn){
    const now = Date.now(), oylar = [];
    for(let i = 5; i >= 0; i--) oylar.push(guruhla(E, type, fn, oyBoshi(now, -i), oyBoshi(now, -i + 1)));
    return (k) => oylar.map(o => o[k] || 0);
  }
  /* oxirgi 3 to'liq oy o'rtachasi ↔ undan oldingi 3 oy (joriy oy prognoz bilan) */
  function trendFoiz(ser){
    const kun = Math.max(1, (Date.now() - oyBoshi(Date.now())) / KUN), oyK = (oyBoshi(Date.now(), 1) - oyBoshi(Date.now())) / KUN;
    const s = ser.slice(); s[5] = s[5] / kun * oyK;
    const a = (s[3] + s[4] + s[5]) / 3, b = (s[0] + s[1] + s[2]) / 3;
    return b ? (a - b) / b * 100 : (a ? 100 : 0);
  }
  function osishChiz(E, D){
    const el = $('#mlOsish'); if(!el) return;
    const fnK = GURUH[S.oGuruh] || GURUH.sabab;
    const kir = guruhla(E, 'income', fnK, D.dan, D.gacha), chq = guruhla(E, 'expense', GURUH.sabab, D.dan, D.gacha);
    const jK = Object.values(kir).reduce((a, b) => a + b, 0), jC = Object.values(chq).reduce((a, b) => a + b, 0);
    const tK = trendlar(E, 'income', fnK), tC = trendlar(E, 'expense', GURUH.sabab);
    const sorted = (o) => Object.keys(o).map(k => ({ k, v: o[k] })).sort((a, b) => b.v - a.v);
    const K = sorted(kir), C = sorted(chq);
    /* Pareto: nechta manba kirimning 80% ini beradi */
    let yig = 0, p80 = 0; for(const x of K){ yig += x.v; p80++; if(yig >= jK * .8) break; }
    const rangK = (k, i) => S.oGuruh === 'op' ? (OP_RANG[k] || '#8E9BB0') : (k === 'Kredit to‘lovlari' ? '#4F7DFF' : k === 'Belgilanmagan' ? '#8E9BB0' : KIRIM_C[i % KIRIM_C.length]);
    const ikon = (k, type) => type === 'expense' ? (EMOJI[k] || '•') : S.oGuruh === 'kanal' ? (KANAL_E[k] || '•') : S.oGuruh === 'op' ? '<i class="ml-op-n" style="--c:' + (OP_RANG[k] || '#8E9BB0') + '">' + esc(k.slice(0, 1)) + '</i>' : (EMOJI[k] || '•');
    const qator = (x, i, jami, type, rang, ser, ojk) => {
      const f = jami ? x.v / jami * 100 : 0, tr = trendFoiz(ser), yax = type === 'income' ? tr >= 0 : tr <= 0;
      const inv = type === 'expense' && INVEST.test(x.k);
      const belgi = Math.abs(tr) < 8 ? '<em class="ml-tr n">≈ barqaror</em>' : '<em class="ml-tr ' + (yax ? 'y' : 'q') + '">' + (tr > 0 ? '▲ ' : '▼ ') + Math.round(Math.abs(tr)) + '%</em>';
      return '<button type="button" class="ml-oq' + (i === 0 ? ' bir' : '') + '" data-oj="' + esc(x.k) + '" data-ojk="' + ojk + '" data-ot="' + (type === 'income' ? (x.k === 'Kredit to‘lovlari' ? 'kredit' : 'income') : 'expense') + '" style="--c:' + rang + ';--f:' + f.toFixed(1) + '%">' +
        '<span class="ml-oq-r">' + (i + 1) + '</span>' +
        '<span class="ml-oq-m"><span class="ml-oq-n">' + ikon(x.k, type) + ' ' + esc(x.k) + (inv ? '<small class="ml-inv" title="O‘sishga sarmoya — oddiy xarajat emas">sarmoya</small>' : '') + '</span>' +
          '<span class="ml-oq-bar"><i></i></span>' +
          '<span class="ml-oq-s"><b>' + son(x.v) + '</b><span>' + Math.round(f) + '%' + (type === 'expense' && jK ? ' · kirimning ' + Math.round(x.v / Math.max(1, jK) * 100) + '%' : '') + '</span></span></span>' +
        '<span class="ml-oq-t">' + spark(ser, rang, { h: 26 }) + belgi + '</span></button>';
    };
    const ro = (arr, jami, type, tfn, ojk) => arr.length ? arr.slice(0, 7).map((x, i) => qator(x, i, jami, type, type === 'income' ? rangK(x.k, i) : CHIQIM_C[i % CHIQIM_C.length], tfn(x.k), ojk)).join('') +
      (arr.length > 7 ? '<p class="ml-oq-yana">+ yana ' + (arr.length - 7) + ' ta — jami ' + qisqa(arr.slice(7).reduce((a, b) => a + b.v, 0)) + '</p>' : '') : '<div class="ml-bosh">Bu davrda yozuv yo‘q</div>';

    /* reklama samaradorligi: kanal bo'yicha reklama xarajati ↔ shu kanaldan kirim */
    const rek = {}; E.forEach(e => { if(e.type === 'expense' && /reklama/i.test(e.cat) && e.ts >= D.dan && e.ts < D.gacha){ const k = e.kanal || 'Kanal belgilanmagan'; rek[k] = (rek[k] || 0) + e.eq; } });
    const kanKir = guruhla(E, 'income', GURUH.kanal, D.dan, D.gacha);
    const roi = Object.keys(rek).map(k => ({ k, xar: rek[k], kir: kanKir[k] || 0 })).sort((a, b) => b.xar - a.xar);
    /* kanal belgilanganlik darajasi */
    const qolda = E.filter(e => e.type === 'income' && e.src !== 'kredit' && e.ts >= D.dan && e.ts < D.gacha);
    const belg = qolda.length ? qolda.filter(e => e.kanal).length / qolda.length * 100 : 100;

    /* tez o'sish uchun harakatlar */
    const H = [];
    const kirT = sorted(kir).map(x => ({ k: x.k, v: x.v, t: trendFoiz(tK(x.k)) })).filter(x => x.k !== 'Belgilanmagan' && x.k !== 'Noma’lum');
    const eng = kirT[0];
    if(eng) H.push({ i: '🎯', m: '<b>' + esc(eng.k) + '</b> — eng katta manba (' + Math.round(eng.v / Math.max(1, jK) * 100) + '%). Unga ko‘proq tovar, vaqt va reklama ajrating: shu manbani 20% oshirish ≈ <b>+' + qisqa(eng.v * .2) + '</b> qo‘shimcha kirim.' });
    const tez = kirT.filter(x => x.t > 15 && x !== eng).sort((a, b) => b.t - a.t)[0];
    if(tez) H.push({ i: '🚀', m: '<b>' + esc(tez.k) + '</b> eng tez o‘smoqda (+' + Math.round(tez.t) + '%/3 oy). Hozir kichik, lekin tez o‘sayotgan manbaga erta sarmoya — eng arzon o‘sish.' });
    const tush = kirT.filter(x => x.t < -15 && x.v > jK * .05).sort((a, b) => a.t - b.t)[0];
    if(tush) H.push({ i: '⚠️', m: '<b>' + esc(tush.k) + '</b> kirimi ' + Math.round(-tush.t) + '% kamaymoqda — sababini aniqlang (narx, raqobat, reklama to‘xtagan?).' });
    const cT = sorted(chq).filter(x => !INVEST.test(x.k)).map(x => ({ k: x.k, v: x.v, t: trendFoiz(tC(x.k)) })).sort((a, b) => b.v - a.v);
    /* reklama o'zini oqlayotgan bo'lsa (1 so'm → 1+ so'm) — uni qisqartirish tavsiya qilinmaydi */
    const rekOqlaydi = roi.some(r => r.k !== 'Kanal belgilanmagan' && r.xar > 0 && r.kir / r.xar >= 1);
    const cT2 = cT.filter(x => !(rekOqlaydi && /reklama/i.test(x.k)));
    const kesish = cT2.filter(x => x.t > 20).sort((a, b) => b.v - a.v)[0] || cT2[0];
    if(kesish && jC) H.push({ i: '✂️', m: '<b>' + esc(kesish.k) + '</b> — ' + (kesish.t > 20 ? 'tez o‘sayotgan' : 'eng katta') + ' operatsion xarajat (' + qisqa(kesish.v) + '). 15% qisqartirish = oyiga <b>+' + qisqa(kesish.v * .15 / Math.max(1, D.oylar || 1)) + '</b> sof foyda.' });
    const yaxRoi = roi.filter(r => r.xar > 0 && r.kir / r.xar >= 3).sort((a, b) => b.kir / b.xar - a.kir / a.xar)[0];
    if(yaxRoi) H.push({ i: '📣', m: '<b>' + esc(yaxRoi.k) + '</b> reklamasi eng samarali: 1 so‘m → <b>' + (yaxRoi.kir / yaxRoi.xar).toFixed(1) + ' so‘m</b> kirim. Shu kanal byudjetini oshiring.' });
    if(S.d.kredit){ const kech = ekv(S.d.kredit.portfel.kech); if(kech > 0) H.push({ i: '🏦', m: 'Kechikkan kredit <b>' + qisqa(kech) + '</b> — undirilsa, kassaga darhol pul tushadi (yangi sotuv kerak emas).' }); }
    if(belg < 70 && qolda.length >= 3) H.push({ i: '🏷', m: 'Kirimlarning faqat <b>' + Math.round(belg) + '%</b> ida mijoz kanali belgilangan. Har bir kirimda “Mijoz qayerdan keldi” ni tanlang — shunda qaysi kanal pul olib kelishi aniq ko‘rinadi.' });

    const sw = (v, n) => '<button type="button" data-og="' + v + '" class="' + (S.oGuruh === v ? 'on' : '') + '">' + n + '</button>';
    el.innerHTML =
      '<div class="ml-os-h"><div><span class="ml-eyebrow"><i></i>O‘sish markazi · ' + esc(D.nom) + '</span><h3>Pul qayerdan ko‘p keladi, qayerga ko‘p ketadi</h3>' +
        '<p>' + (K.length ? 'Kirimning <b>80%</b> i <b>' + p80 + ' ta</b> manbadan keladi' + (K[0] ? ' · №1: <b>' + esc(K[0].k) + '</b>' : '') : 'Bu davrda kirim yo‘q') + (C[0] ? ' · eng ko‘p rasxod: <b>' + esc(C[0].k) + '</b>' : '') + '</p></div>' +
        '<div class="ml-os-sw" role="tablist" aria-label="Kirimni guruhlash">' + sw('sabab', 'Sabab') + sw('kanal', 'Kanal') + sw('op', 'Operator') + '</div></div>' +
      '<div class="ml-os-g">' +
        '<div class="ml-os-c kir"><div class="ml-os-ch"><span>' + ic('down') + '</span><b>Pul qayerdan keladi</b><em>+' + qisqa(jK) + '</em></div>' + ro(K, jK, 'income', tK, S.oGuruh) +
          (S.oGuruh !== 'sabab' ? '<div class="ml-os-q"><span>Kanal belgilangan kirimlar</span><i><em style="width:' + belg.toFixed(0) + '%"></em></i><b>' + Math.round(belg) + '%</b></div>' : '') + '</div>' +
        '<div class="ml-os-c chq"><div class="ml-os-ch"><span>' + ic('up') + '</span><b>Pul qayerga ketadi</b><em>−' + qisqa(jC) + '</em></div>' + ro(C, jC, 'expense', tC, 'sabab') + '</div>' +
      '</div>' +
      '<div class="ml-os-g2">' +
        '<div class="ml-os-c ml-os-roi"><div class="ml-os-ch"><span>' + ic('target') + '</span><b>Reklama samaradorligi</b><em>1 so‘m → ? so‘m</em></div>' +
          (roi.length ? roi.slice(0, 5).map(r => { const x = r.xar ? r.kir / r.xar : 0, cls = x >= 3 ? 'y' : x >= 1 ? 'n' : 'q';
            return '<div class="ml-roi ' + cls + '"><span>' + (KANAL_E[r.k] || '📣') + ' ' + esc(r.k) + '</span><small>reklama ' + qisqa(r.xar) + ' → kirim ' + qisqa(r.kir) + '</small><b>' + (r.k === 'Kanal belgilanmagan' ? '—' : x.toFixed(1) + '×') + '</b></div>'; }).join('')
            : '<p class="ml-izoh" style="margin:0">Reklama xarajatini yozganda <b>qaysi kanal</b> ekanini tanlang, kirimda esa <b>mijoz qayerdan keldi</b> ni belgilang — shu yerda har bir kanal necha barobar pul qaytarayotgani chiqadi.</p>') + '</div>' +
        '<div class="ml-os-c ml-os-hr"><div class="ml-os-ch"><span>' + ic('bulb') + '</span><b>Tez o‘sish uchun nima qilish kerak</b></div>' +
          (H.length ? '<ol>' + H.slice(0, 5).map(h => '<li><i>' + h.i + '</i><span>' + h.m + '</span></li>').join('') + '</ol>' : '<p class="ml-izoh">Ma’lumot yig‘ilgach tavsiyalar shu yerda chiqadi.</p>') + '</div>' +
      '</div>';
  }

  /* --- manbalar / xarajatlar --- */
  function katChiz(type, H, O){
    const kirim = type === 'income', el = $(kirim ? '#mlManba' : '#mlSarf');
    const K = kirim ? H.kirimK : H.chiqimK, OK = O ? (kirim ? O.kirimK : O.chiqimK) : {};
    const jami = kirim ? H.kirim : H.chiqim;
    const arr = Object.keys(K).map(k => ({ k, v: K[k] })).sort((a, b) => b.v - a.v);
    const byud = S.d.byudjet || {};
    let html = '<div class="ml-sec-h"><h3>' + ic(kirim ? 'up' : 'pie') + (kirim ? 'Pul qayerdan keldi' : 'Pul nimaga sarflandi') + '</h3><b class="ml-sec-j ' + (kirim ? 'ml-plus' : 'ml-minus') + '">' + (kirim ? '+' : '−') + qisqa(jami) + '</b></div>';
    if(!arr.length){ el.innerHTML = html + '<div class="ml-bosh">Bu davrda ' + (kirim ? 'kirim' : 'chiqim') + ' yo‘q</div>'; return; }
    /* donut */
    const L = 2 * Math.PI * 38; let ofs = 0, seg = '';
    arr.forEach((a, i) => { const f = a.v / jami; seg += '<circle cx="50" cy="50" r="38" style="stroke:' + katRang(type, a.k, i) + ';stroke-dasharray:' + (L * f) + ' ' + L + ';stroke-dashoffset:' + (-ofs) + '"/>'; ofs += L * f; });
    html += '<div class="ml-kat-w"><div class="ml-donut"><svg viewBox="0 0 100 100">' + seg + '</svg><div><b>' + arr.length + '</b><span>' + (kirim ? 'manba' : 'yo‘nalish') + '</span></div></div><div class="ml-kat-l">';
    arr.forEach((a, i) => {
      const f = a.v / jami * 100, dl = O ? ozg(a.v, OK[a.k] || 0) : null, b = !kirim && byud[a.k];
      const oyLim = b ? b * Math.max(1, davrOl().oylar || 1) : 0;
      html += '<button type="button" class="ml-kat" data-mlkat="' + esc(a.k) + '" data-mltur="' + (a.k === 'Kredit to‘lovlari' ? 'kredit' : type) + '" style="--c:' + katRang(type, a.k, i) + ';--f:' + f.toFixed(1) + '%">' +
        '<span class="ml-kat-n"><i></i>' + (EMOJI[a.k] || '•') + ' ' + esc(a.k) + '</span>' +
        '<span class="ml-kat-v"><b>' + son(a.v) + '</b><em>' + Math.round(f) + '%</em>' +
        (dl != null && O ? '<small class="' + ((dl >= 0) === kirim ? 'ml-plus' : 'ml-minus') + '">' + foizM(dl) + '</small>' : '') + '</span>' +
        '<span class="ml-kat-bar"><i></i></span>' +
        (b ? '<span class="ml-byud ' + (a.v > oyLim ? 'oshdi' : '') + '">Byudjet: ' + qisqa(a.v) + ' / ' + qisqa(oyLim) + (a.v > oyLim ? ' — oshib ketdi!' : '') + '</span>' : '') +
      '</button>';
    });
    html += '</div></div>';
    if(!kirim && S.d.super) html += '<div class="ml-sec-f"><button type="button" class="ml-link" data-mlbyudjet="">' + ic('target') + 'Oylik byudjet (limit) belgilash</button></div>';
    el.innerHTML = html;
  }

  /* --- tahlil va tavsiyalar --- */
  function tahlilChiz(E, H, D){
    const now = Date.now(), d = S.d, T = [];
    const M = oySeriya(E, 7, now), joriy = M[6], toliq = M.slice(0, 6).filter(m => m.soni);
    const otgan = M[5];
    const kunlar = Math.max(1, (now - oyBoshi(now)) / KUN), oyK = (oyBoshi(now, 1) - oyBoshi(now)) / KUN;
    const progF = joriy.foyda / kunlar * oyK, progC = joriy.chiqim / kunlar * oyK;
    if(otgan.soni){
      const dl = ozg(progF, otgan.foyda);
      T.push({ t: dl == null ? 'n' : (dl >= 0 ? 'y' : 'q'), m: 'Shu sur’atda <b>' + oyNomi(joriy.kalit) + '</b> foydasi ≈ <b>' + qisqa(progF) + '</b> bo‘ladi — o‘tgan oyga (' + qisqa(otgan.foyda) + ') nisbatan <b>' + foizM(dl) + '</b>.' });
    }
    if(toliq.length >= 2){
      const y3 = toliq.slice(-3), e3 = toliq.slice(0, Math.max(0, toliq.length - 3));
      const a = y3.reduce((s, m) => s + m.foyda, 0) / y3.length;
      if(e3.length){
        const b = e3.reduce((s, m) => s + m.foyda, 0) / e3.length, dl = ozg(a, b);
        T.push({ t: a >= b ? 'y' : 'q', m: (a >= b ? '📈 Biznes <b>o‘syapti</b>' : '📉 Foyda <b>pasaymoqda</b>') + ': oxirgi 3 oy o‘rtacha <b>' + qisqa(a) + '</b>/oy, undan oldin <b>' + qisqa(b) + '</b>/oy (' + foizM(dl) + ').' });
      } else T.push({ t: 'n', m: 'Oxirgi oylar o‘rtacha foydasi: <b>' + qisqa(a) + '</b>/oy.' });
      const ortC = toliq.reduce((s, m) => s + m.chiqim, 0) / toliq.length;
      if(kunlar >= 5 && ortC && progC > ortC * 1.25) T.push({ t: 'q', m: 'Bu oy xarajat sur’ati odatdagidan <b>' + Math.round((progC / ortC - 1) * 100) + '%</b> yuqori (o‘rtacha ' + qisqa(ortC) + ', prognoz ' + qisqa(progC) + ').' });
      /* kategoriya sakrashi */
      const katO = {}; toliq.slice(-3).forEach(m => Object.keys(m.chiqimK).forEach(k => { katO[k] = (katO[k] || 0) + m.chiqimK[k] / Math.min(3, toliq.length); }));
      if(kunlar >= 5) Object.keys(joriy.chiqimK).map(k => ({ k, p: joriy.chiqimK[k] / kunlar * oyK })).filter(o => katO[o.k] > 0 && o.p > katO[o.k] * 1.6 && o.p - katO[o.k] > 500000)
        .sort((a, b) => (b.p - katO[b.k]) - (a.p - katO[a.k])).slice(0, 2)
        .forEach(o => T.push({ t: 'q', m: '<b>' + esc(o.k) + '</b> xarajati keskin oshmoqda: oyiga odatda ' + qisqa(katO[o.k]) + ', bu oy shu sur’atda ' + qisqa(o.p) + ' bo‘ladi.' }));
    }
    const ch = Object.keys(H.chiqimK).sort((a, b) => H.chiqimK[b] - H.chiqimK[a]);
    if(ch.length && H.chiqim) T.push({ t: 'n', m: 'Eng katta xarajat (' + esc(D.nom) + '): <b>' + esc(ch[0]) + '</b> — ' + Math.round(H.chiqimK[ch[0]] / H.chiqim * 100) + '% (' + qisqa(H.chiqimK[ch[0]]) + ').' });
    const kr = Object.keys(H.kirimK).sort((a, b) => H.kirimK[b] - H.kirimK[a]);
    if(kr.length && H.kirim && H.kirimK[kr[0]] / H.kirim > .7 && kr.length > 1) T.push({ t: 'q', m: 'Kirimning <b>' + Math.round(H.kirimK[kr[0]] / H.kirim * 100) + '%</b> bitta manbadan (' + esc(kr[0]) + ') — daromadni diversifikatsiya qilish xavfni kamaytiradi.' });
    if(H.marja != null) T.push({ t: H.marja >= 30 ? 'y' : (H.marja >= 10 ? 'n' : 'q'), m: 'Har 100 000 so‘m kirimdan <b>' + son(Math.max(-1e9, H.marja * 1000)) + ' so‘m</b> foyda qolmoqda (marja ' + Math.round(H.marja) + '%).' });
    const byud = d.byudjet || {};
    Object.keys(byud).forEach(k => { const v = joriy.chiqimK[k] || 0; if(v > byud[k]) T.push({ t: 'q', m: '<b>' + esc(k) + '</b> oylik byudjetdan oshdi: ' + qisqa(v) + ' / ' + qisqa(byud[k]) + '.' }); else if(v > byud[k] * .85) T.push({ t: 'n', m: '<b>' + esc(k) + '</b> byudjetining ' + Math.round(v / byud[k] * 100) + '% sarflandi.' }); });
    if(d.kredit){
      const kech = ekv(d.kredit.portfel.kech);
      if(kech > 0) T.push({ t: 'q', m: 'Kredit bo‘yicha <b>' + qisqa(kech) + '</b> kechikkan to‘lov bor — undiruv kassaga tez pul olib keladi.' });
    }
    if(toliq.length){
      const ortNet = toliq.reduce((s, m) => s + m.foyda, 0) / toliq.length, k = kassa(E);
      if(ortNet < 0 && k > 0) T.push({ t: 'q', m: '⚠ O‘rtacha oyiga <b>' + qisqa(-ortNet) + '</b> manfiy oqim: hozirgi kassa taxminan <b>' + Math.max(0, Math.floor(k / -ortNet)) + ' oy</b>ga yetadi.' });
    }
    if(!T.length) T.push({ t: 'n', m: 'Tahlil uchun ma’lumot kam — kirim va chiqimlarni muntazam yozib boring.' });
    $('#mlTahlil').innerHTML = '<div class="ml-sec-h"><h3>' + ic('bulb') + 'Tahlil va xulosalar</h3></div><ul class="ml-tahlil">' +
      T.slice(0, 7).map(x => '<li class="ml-t-' + x.t + '">' + x.m + '</li>').join('') + '</ul>';
  }

  /* --- pul oqimi (waterfall) --- */
  function oqimChiz(E, D, H){
    const d = S.d;
    /* davr boshi va oxiridagi qoldiq — kassa nuqtasidan hisoblanadi */
    const oxir = D.gacha > Date.now() ? kassa(E) : kassa(E, D.gacha);
    const bosh = oxir - H.foyda;
    const mx = Math.max(1, Math.abs(bosh), Math.abs(oxir), bosh + H.kirim, H.kirim, H.chiqim);
    const w = (v) => Math.max(2, Math.abs(v) / mx * 100);
    const q = (nom, v, cls, izoh) => '<div class="ml-wf ' + cls + '"><span class="ml-wf-n">' + nom + '</span><span class="ml-wf-b"><i style="width:' + w(v) + '%"></i></span><b>' + (cls === 'k' ? '+' : cls === 'c' ? '−' : '') + son(Math.abs(v) * (cls === 'k' || cls === 'c' ? 1 : Math.sign(v) || 1)) + '</b>' + (izoh ? '<small>' + izoh + '</small>' : '') + '</div>';
    $('#mlOqim').innerHTML = '<div class="ml-sec-h"><h3>' + ic('wallet') + 'Pul oqimi — ' + esc(D.nom) + '</h3></div>' +
      '<div class="ml-wfs">' +
        q('Davr boshida', bosh, 'b', D.dan ? 'kassa qoldig‘i' : 'boshlang‘ich qoldiq') +
        q('Kirim', H.kirim, 'k', H.kredit ? 'shundan kredit to‘lovlari ' + qisqa(H.kredit) : '') +
        q('Chiqim', H.chiqim, 'c', '') +
        q('Davr oxirida', oxir, oxir < 0 ? 'm' : 'o', (H.foyda >= 0 ? 'o‘sdi ' : 'kamaydi ') + qisqa(Math.abs(H.foyda))) +
      '</div>' +
      '<p class="ml-izoh">“Bizdagi pul” = boshlang‘ich qoldiq + barcha kirimlar − barcha chiqimlar' + (d.soz.kreditQosh && d.kredit ? ' (kredit to‘lovlari avtomatik kirim)' : '') + '.</p>';
  }

  /* --- kredit bloki --- */
  function kreditChiz(){
    const el = $('#mlKredit'), k = S.d.kredit;
    if(!k){ el.hidden = true; return; }
    el.hidden = false;
    const now = Date.now(), p = k.portfel, kurs = S.d.soz.kurs;
    const kel = []; for(let i = 0; i < 6; i++){ const dan = oyBoshi(now, i), gacha = oyBoshi(now, i + 1); kel.push({ kalit: oyKalit(dan), v: k.kutish.filter(x => !x.kech && x.ts >= dan && x.ts < gacha).reduce((s, x) => s + x.s * (x.v === 'USD' ? kurs : 1), 0) }); }
    const buOy = kel[0].v, mx = Math.max(1, ...kel.map(x => x.v));
    const bu = k.tushum.filter(t => t.ts >= oyBoshi(now)).reduce((s, t) => s + t.s * (t.v === 'USD' ? kurs : 1), 0);
    el.innerHTML = '<div class="ml-sec-h"><h3>' + ic('card') + 'Kredit — kelajakdagi pul</h3><a href="#" class="ml-link" data-mltab="kreditstat">Kredit statistikasi →</a></div>' +
      '<div class="ml-kr-g">' +
        '<div><span>Faol shartnomalar</span><b>' + p.faol + '</b><small>jami ' + p.jami + '</small></div>' +
        '<div><span>Mijozlardagi qarz</span><b>' + qisqa(ekv(p.qarz)) + '</b><small>kelajakda kassaga tushadi</small></div>' +
        '<div><span>Bu oy tushdi</span><b class="ml-plus">' + qisqa(bu) + '</b><small>kutilmoqda yana ' + qisqa(buOy) + '</small></div>' +
        '<div><span>Kechikkan</span><b class="' + (ekv(p.kech) ? 'ml-minus' : '') + '">' + qisqa(ekv(p.kech)) + '</b><small>undirilishi kerak</small></div>' +
      '</div>' +
      '<div class="ml-kel"><span class="ml-muted">Keyingi 6 oyda kutilayotgan kredit tushumi</span><div class="ml-kel-g">' +
        kel.map(x => '<div><i style="height:' + Math.round(Math.max(4, x.v / mx * 78)) + 'px"></i><b>' + qisqa(x.v) + '</b><span>' + oyNomi(x.kalit, true) + '</span></div>').join('') +
      '</div></div>' +
      (S.d.soz.kreditQosh ? '' : '<p class="ml-izoh">Kredit to‘lovlari umumiy kirimga qo‘shilmayapti (sozlamada o‘chirilgan).</p>');
    const a = el.querySelector('[data-mltab]');
    if(a) a.addEventListener('click', (e) => { e.preventDefault(); const t = document.querySelector('.tab[data-tab="kreditstat"]'); if(t) t.click(); });
  }

  /* --- oylik hisobot (P&L) --- */
  function plChiz(E){
    const n = Math.min(24, Math.max(6, oySoni(E)));
    const M = oySeriya(E, n, Date.now()).reverse();
    let jk = 0, jc = 0, jkr = 0;
    const rows = M.map((m, i) => {
      jk += m.kirim; jc += m.chiqim; jkr += m.kredit;
      const old = M[i + 1], dl = old ? ozg(m.foyda, old.foyda) : null;
      return '<tr data-mloy="' + m.kalit + '"><th>' + oyNomi(m.kalit) + (i === 0 ? ' <em>joriy</em>' : '') + '</th><td class="ml-plus">' + son(m.kirim) + '</td><td class="ml-sub">' + (m.kredit ? son(m.kredit) : '—') + '</td>' +
        '<td class="ml-minus">' + son(m.chiqim) + '</td><td class="' + (m.foyda < 0 ? 'ml-minus' : '') + '"><b>' + son(m.foyda) + '</b></td><td>' + (m.marja == null ? '—' : Math.round(m.marja) + '%') + '</td>' +
        '<td class="' + (dl == null ? '' : dl >= 0 ? 'ml-plus' : 'ml-minus') + '">' + (old && old.soni ? foizM(dl) : '—') + '</td></tr>';
    }).join('');
    $('#mlPl').innerHTML = '<div class="ml-sec-h"><h3>' + ic('chart') + 'Oylik moliyaviy hisobot (foyda va zarar)</h3><button type="button" class="ml-btn ml-btn-s" id="mlCsv">' + ic('dl') + 'Excel (CSV)</button></div>' +
      '<div class="ml-tw"><table class="ml-t"><thead><tr><th>Oy</th><th>Kirim</th><th>shundan kredit</th><th>Chiqim</th><th>Sof foyda</th><th>Marja</th><th>O‘sish</th></tr></thead><tbody>' + rows + '</tbody>' +
      '<tfoot><tr><th>Jami (' + n + ' oy)</th><td class="ml-plus">' + son(jk) + '</td><td class="ml-sub">' + son(jkr) + '</td><td class="ml-minus">' + son(jc) + '</td><td><b>' + son(jk - jc) + '</b></td><td>' + (jk ? Math.round((jk - jc) / jk * 100) + '%' : '—') + '</td><td></td></tr>' +
      '<tr><th>Oyiga o‘rtacha</th><td>' + son(jk / n) + '</td><td class="ml-sub">' + son(jkr / n) + '</td><td>' + son(jc / n) + '</td><td><b>' + son((jk - jc) / n) + '</b></td><td></td><td></td></tr></tfoot></table></div>';
  }
  function csv(){
    const E = yozuvlar();
    const q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const rows = [['Sana','Vaqt','Turi','Sabab / kategoriya','Kanal','Operator','Raqam','Tavsif','Summa','Valyuta','So‘mda','Manba','Kim'].map(q).join(';')];
    E.forEach(e => rows.push([sanaM(e.ts), soatM(e.ts), e.type === 'income' ? 'Kirim' : 'Chiqim', e.cat, e.kanal, e.op, e.raqam, e.izoh, e.amount, e.valyuta === 'USD' ? 'USD' : 'UZS', Math.round(e.eq), e.src === 'kredit' ? 'Kredit' : (e.src === 'panel' ? 'Panel' : 'Bot'), adminIsm(e)].map(q).join(';')));
    const b = new Blob(['﻿' + rows.join('\r\n')], { type:'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'umumiy-statistika-' + bugunS() + '.csv';
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* --- jurnal --- */
  function jKatTold(){
    const s = $('#mlJKat'); if(!s) return;
    const kat = Array.from(new Set(yozuvlar().map(e => e.cat))).sort();
    const v = S.jKat;
    s.innerHTML = '<option value="">Barcha sabablar</option>' + kat.map(k => '<option value="' + esc(k) + '">' + esc(k) + '</option>').join('');
    s.value = kat.includes(v) ? v : '';
  }
  function jurnalChiz(){
    const el = $('#mlJList'); if(!el || !S.d) return;
    $$('#mlJTur [data-jt]').forEach(b => b.classList.toggle('on', b.dataset.jt === S.jFiltr));
    let E = yozuvlar();
    const mx = $('#mlJMaxsus'); if(mx){ mx.hidden = !S.jMaxsus; if(S.jMaxsus) mx.innerHTML = 'Filtr: <b>' + esc(S.jMaxsus.v) + '</b> <button type="button" id="mlJMx">✕</button>'; }
    if(S.jFiltr === 'income') E = E.filter(e => e.type === 'income');
    else if(S.jFiltr === 'expense') E = E.filter(e => e.type === 'expense');
    else if(S.jFiltr === 'kredit') E = E.filter(e => e.src === 'kredit');
    if(S.jKat) E = E.filter(e => e.cat === S.jKat);
    if(S.jMaxsus){ const fn = GURUH[S.jMaxsus.k]; if(fn) E = E.filter(e => fn(e) === S.jMaxsus.v); }
    if(S.jQidir){ const q = S.jQidir.replace(/\s/g, ''); E = E.filter(e => (e.cat + ' ' + e.izoh + ' ' + adminIsm(e)).toLowerCase().includes(S.jQidir) || String(Math.round(e.amount)).includes(q)); }
    const jk = E.filter(e => e.type === 'income').reduce((s, e) => s + e.eq, 0), jc = E.filter(e => e.type === 'expense').reduce((s, e) => s + e.eq, 0);
    $('#mlJSoni').innerHTML = E.length + ' ta · <span class="ml-plus">+' + qisqa(jk) + '</span> · <span class="ml-minus">−' + qisqa(jc) + '</span>';
    if(!E.length){ el.innerHTML = '<div class="ml-bosh">Hech narsa topilmadi</div>'; return; }
    let html = '', kun = '';
    E.slice(0, S.jSoni).forEach(e => {
      const k = kunKalit(e.ts);
      if(k !== kun){
        kun = k;
        const kj = E.filter(x => kunKalit(x.ts) === k).reduce((s, x) => s + (x.type === 'income' ? x.eq : -x.eq), 0);
        html += '<div class="ml-jkun"><span>' + (k === bugunS() ? 'Bugun' : k === kunKalit(Date.now() - KUN) ? 'Kecha' : sanaM(e.ts)) + '</span><b class="' + (kj < 0 ? 'ml-minus' : 'ml-plus') + '">' + (kj > 0 ? '+' : '') + son(kj) + '</b></div>';
      }
      const kir = e.type === 'income';
      html += '<button type="button" class="ml-jr ' + (kir ? 'kir' : 'chiq') + '" data-mlid="' + esc(e.id) + '">' +
        '<span class="ml-jr-i">' + (EMOJI[e.cat] || (kir ? '💰' : '💸')) + '</span>' +
        '<span class="ml-jr-m"><b>' + esc(e.cat) + (e.kanal ? '<i class="ml-jr-kn">' + (KANAL_E[e.kanal] || '') + ' ' + esc(e.kanal) + '</i>' : '') + (e.op ? '<i class="ml-jr-op" style="--c:' + (OP_RANG[e.op] || '#8E9BB0') + '">' + esc(e.op) + '</i>' : '') + '</b><small>' + (e.izoh ? esc(e.izoh) + ' · ' : '') + soatM(e.ts) + ' · ' + esc(adminIsm(e)) + '</small></span>' +
        '<span class="ml-jr-s"><b>' + (kir ? '+' : '−') + son(e.amount) + (e.valyuta === 'USD' ? ' $' : '') + '</b>' + (e.src === 'kredit' ? '<em>Kredit</em>' : e.src === 'panel' ? '' : '<em>Bot</em>') + '</span></button>';
    });
    if(E.length > S.jSoni) html += '<button type="button" class="ml-yana" id="mlJYana">Yana ko‘rsatish (' + (E.length - S.jSoni) + ')</button>';
    el.innerHTML = html;
  }

  /* ---------- oynalar ---------- */
  function oyna(html, cls){
    let ov = $('#mlOv');
    if(!ov){ ov = document.createElement('div'); ov.id = 'mlOv'; ov.className = 'ml-ov'; document.body.appendChild(ov);
      ov.addEventListener('click', (e) => { if(e.target === ov || e.target.closest('[data-mlyop]')) yop(); });
      document.addEventListener('keydown', (e) => { if(e.key === 'Escape' && ov.classList.contains('on')) yop(); }); }
    ov.innerHTML = '<div class="ml-pn ' + (cls || '') + '" role="dialog" aria-modal="true"><button type="button" class="ml-x" data-mlyop aria-label="Yopish">✕</button>' + html + '</div>';
    ov.classList.add('on'); document.body.classList.add('ml-qulf');
    return ov.firstChild;
  }
  function yop(){ const ov = $('#mlOv'); if(ov){ ov.classList.remove('on'); ov.innerHTML = ''; } document.body.classList.remove('ml-qulf'); }

  /* Kirim / Chiqim qo'shish yoki tahrirlash.
     o = { type, yozuv?, saqlandi? } */
  function yozuvOyna(o){
    o = o || {};
    const e = o.yozuv || null;
    const st = { type: e ? e.type : (o.type === 'income' ? 'income' : 'expense'), cat: e ? e.cat : '', valyuta: e ? e.valyuta : 'UZS', kanal: e ? (e.kanal || '') : '' };
    const katlar = (t) => {
      const std = ((S.d && S.d.kategoriyalar && S.d.kategoriyalar[t]) ? KAT_STD[t] : KAT_STD[t]).slice();
      if(S.d) S.d.tx.forEach(x => { if(x.type === t && !std.includes(x.category) && std.length < 22) std.push(x.category); });
      if(st.cat && st.type === t && !std.includes(st.cat)) std.push(st.cat);
      return std.filter((v, i, a) => a.indexOf(v) === i && !(v === "O'zim uchun" && a.includes('O‘zim uchun')));
    };
    const pn = oyna(
      '<div class="ml-f-tur"><button type="button" data-ft="income">' + ic('plus') + 'Kirim</button><button type="button" data-ft="expense">' + ic('minus') + 'Chiqim</button></div>' +
      '<h3 id="mlFSar"></h3>' +
      '<label class="ml-f-sum"><input id="mlFSumma" inputmode="decimal" autocomplete="off" placeholder="0"><span class="ml-f-val"><button type="button" data-fv="UZS">so‘m</button><button type="button" data-fv="USD">$</button></span></label>' +
      '<div class="ml-f-tez" id="mlFTez"></div>' +
      '<div class="ml-f-l" id="mlFKatL"></div><div class="ml-f-kat" id="mlFKat"></div>' +
      '<div class="ml-f-yangi" hidden id="mlFYangiW"><input id="mlFYangi" maxlength="40" placeholder="Yangi sabab nomi (masalan: Ta’mirlash)"></div>' +
      '<div id="mlFKanW"><div class="ml-f-l" id="mlFKanL"></div><div class="ml-f-kat ml-f-kan" id="mlFKan"></div>' +
        '<div class="ml-f-rq" id="mlFRqW"><input id="mlFRq" inputmode="tel" maxlength="17" placeholder="Sotilgan raqam (ixtiyoriy): 90 123 45 67"><b id="mlFOp"></b></div></div>' +
      '<label class="ml-f-l" for="mlFIzoh" id="mlFIzohL">Tavsif <span>ixtiyoriy</span></label>' +
      '<textarea id="mlFIzoh" maxlength="300" rows="2" placeholder="Nima uchun? Kimga? Batafsil yozing…"></textarea>' +
      '<div class="ml-f-q"><label>Sana<input type="date" id="mlFSana"></label></div>' +
      '<div class="ml-f-xato" id="mlFXato"></div>' +
      '<div class="ml-f-btn">' + (e ? '<button type="button" class="ml-btn ml-f-och" id="mlFOch">O‘chirish</button>' : '') + '<button type="button" class="ml-btn ml-f-saq" id="mlFSaq">Saqlash</button></div>', 'ml-forma');
    const sum = $('#mlFSumma', pn), izoh = $('#mlFIzoh', pn), sana = $('#mlFSana', pn);
    sana.max = bugunS(); sana.value = e ? kunKalit(e.ts) : bugunS();
    if(e){ sum.value = son(e.amount); izoh.value = e.izoh || ''; }
    const rq = $('#mlFRq', pn), opB = $('#mlFOp', pn);
    if(e && e.raqam) rq.value = e.raqam.replace(/^(\d{2})(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3 $4');
    const opYangila = () => { const o2 = opAniqla(rq.value, ''); opB.textContent = o2; opB.style.setProperty('--c', OP_RANG[o2] || 'transparent'); opB.hidden = !o2; };
    rq.addEventListener('input', opYangila); opYangila();
    const formatla = () => { const raw = sum.value.replace(/[^\d.,]/g, '').replace(',', '.'); const [b, k] = raw.split('.'); sum.value = (b ? Number(b).toLocaleString('ru-RU').replace(/ |,/g, ' ') : '') + (k != null ? '.' + k.slice(0, 2) : ''); };
    sum.addEventListener('input', formatla);
    const qiymat = () => Number(sum.value.replace(/\s/g, '').replace(',', '.')) || 0;
    const chizF = () => {
      pn.classList.toggle('kir', st.type === 'income'); pn.classList.toggle('chiq', st.type === 'expense');
      $$('[data-ft]', pn).forEach(b => b.classList.toggle('on', b.dataset.ft === st.type));
      $$('[data-fv]', pn).forEach(b => b.classList.toggle('on', b.dataset.fv === st.valyuta));
      $('#mlFSar', pn).textContent = e ? (st.type === 'income' ? 'Kirimni tahrirlash' : 'Chiqimni tahrirlash') : (st.type === 'income' ? 'Pul keldi — kirim' : 'Pul chiqdi — chiqim');
      $('#mlFKatL', pn).innerHTML = st.type === 'income' ? 'Nimadan tushdi? <b>*</b>' : 'Sababi — nimaga sarflandi? <b>*</b>';
      const k = katlar(st.type);
      $('#mlFKat', pn).innerHTML = k.map(c => '<button type="button" data-fk="' + esc(c) + '" class="' + (c === st.cat ? 'on' : '') + '">' + (EMOJI[c] || '•') + ' ' + esc(c) + (KAT_IZOH[c] && st.type === 'expense' ? '<small>' + KAT_IZOH[c] + '</small>' : '') + '</button>').join('') +
        '<button type="button" data-fk="__yangi" class="ml-fk-yangi">＋ Boshqa sabab</button>';
      const tez = st.valyuta === 'USD' ? [50, 100, 500, 1000] : [50000, 100000, 500000, 1000000, 5000000];
      $('#mlFTez', pn).innerHTML = tez.map(v => '<button type="button" data-fs="' + v + '">' + (st.valyuta === 'USD' ? '$' + v : qisqa(v)) + '</button>').join('');
      const kanKerak = st.type === 'income' || /reklama/i.test(st.cat);
      $('#mlFKanW', pn).hidden = !kanKerak;
      $('#mlFRqW', pn).hidden = st.type !== 'income';
      $('#mlFKanL', pn).innerHTML = st.type === 'income' ? 'Mijoz qayerdan keldi? <span>o‘sish tahlili uchun muhim</span>' : 'Qaysi kanal reklamasi? <span>samaradorlikni hisoblash uchun</span>';
      $('#mlFKan', pn).innerHTML = KANAL.map(k => '<button type="button" data-fkn="' + esc(k) + '" class="' + (k === st.kanal ? 'on' : '') + '">' + (KANAL_E[k] || '') + ' ' + esc(k) + '</button>').join('');
      const kerak = /^(Boshqa|Boshqalar|Investitsiya)$/.test(st.cat);
      $('#mlFIzohL', pn).innerHTML = 'Tavsif <span>' + (kerak ? 'tavsiya etiladi — nima uchun?' : 'ixtiyoriy') + '</span>';
      izoh.placeholder = st.cat === 'Investitsiya' ? 'Qaysi loyihaga? Masalan: 10 ta raqam sotib olindi' : (st.cat === 'Boshqa' || st.cat === 'Boshqalar' ? 'Nima uchun? Batafsil yozing…' : 'Izoh (ixtiyoriy)…');
    };
    pn.addEventListener('click', (ev) => {
      const t = ev.target;
      const ft = t.closest('[data-ft]'); if(ft){ if(st.type !== ft.dataset.ft){ st.type = ft.dataset.ft; st.cat = ''; } chizF(); return; }
      const fv = t.closest('[data-fv]'); if(fv){ st.valyuta = fv.dataset.fv; chizF(); return; }
      const fs = t.closest('[data-fs]'); if(fs){ sum.value = son(fs.dataset.fs); return; }
      const fkn = t.closest('[data-fkn]'); if(fkn){ st.kanal = st.kanal === fkn.dataset.fkn ? '' : fkn.dataset.fkn; $$('[data-fkn]', pn).forEach(b => b.classList.toggle('on', b.dataset.fkn === st.kanal)); return; }
      const fk = t.closest('[data-fk]'); if(fk){
        if(fk.dataset.fk === '__yangi'){ $('#mlFYangiW', pn).hidden = false; st.cat = ''; $$('[data-fk]', pn).forEach(b => b.classList.toggle('on', b === fk)); $('#mlFYangi', pn).focus(); return; }
        st.cat = fk.dataset.fk; $('#mlFYangiW', pn).hidden = true; $('#mlFXato', pn).textContent = ''; chizF();
        if(/^(Boshqa|Boshqalar|Investitsiya)$/.test(st.cat)) izoh.focus();
        return;
      }
    });
    chizF();
    setTimeout(() => { if(!e) sum.focus(); }, 60);
    const och = $('#mlFOch', pn);
    if(och) och.addEventListener('click', async () => {
      if(!confirm('Bu yozuv o‘chirilsinmi? Hisob-kitobdan ham chiqadi.')) return;
      och.disabled = true;
      try{ await mlCall('ochir', { id: e.id }); toast('O‘chirildi'); yop(); S.d.tx = S.d.tx.filter(x => x.id !== e.id); chiz(); if(o.saqlandi) o.saqlandi(); }
      catch(err){ $('#mlFXato', pn).textContent = err.message; och.disabled = false; }
    });
    $('#mlFSaq', pn).addEventListener('click', async (ev) => {
      const b = ev.currentTarget, x = $('#mlFXato', pn);
      const amount = qiymat();
      const yangiK = $('#mlFYangiW', pn).hidden ? '' : $('#mlFYangi', pn).value.trim();
      const cat = yangiK || st.cat;
      if(!(amount > 0)){ x.textContent = 'Summani kiriting'; sum.focus(); return; }
      if(!cat){ x.textContent = st.type === 'expense' ? 'Sababini tanlang — pul nimaga sarflandi?' : 'Pul qayerdan kelganini tanlang'; $('#mlFKat', pn).classList.remove('silk'); void pn.offsetWidth; $('#mlFKat', pn).classList.add('silk'); return; }
      b.disabled = true; b.textContent = 'Saqlanmoqda…';
      try{
        const kanKerak = st.type === 'income' || /reklama/i.test(cat);
        const body = { type: st.type, amount, valyuta: st.valyuta, category: cat, izoh: izoh.value.trim(), sana: sana.value, kanal: kanKerak ? st.kanal : '', raqam: st.type === 'income' ? rq.value : '' };
        if(e) await mlCall('tahrir', Object.assign({ id: e.id }, body)); else await mlCall('qosh', body);
        if(typeof window.vibrate === 'function') window.vibrate(60);
        toast((st.type === 'income' ? '+' : '−') + son(amount) + (st.valyuta === 'USD' ? ' $' : ' so‘m') + ' · ' + cat + (e ? ' — yangilandi' : ' — saqlandi'));
        yop();
        if(o.saqlandi) o.saqlandi();
        if($('#paneMoliya') && $('#paneMoliya').dataset.tayyor) yukla(true);
      }catch(err){ x.textContent = err.message; b.disabled = false; b.textContent = 'Saqlash'; }
    });
    [sum, izoh].forEach(i => i.addEventListener('keydown', (ev) => { if(ev.key === 'Enter' && (i === sum || ev.ctrlKey || ev.metaKey)){ ev.preventDefault(); $('#mlFSaq', pn).click(); } }));
  }

  function tafsilot(e){
    if(e.tahrir){ yozuvOyna({ yozuv: e }); return; }
    oyna('<h3>' + (EMOJI[e.cat] || '') + ' ' + esc(e.cat) + '</h3>' +
      '<div class="ml-taf"><div><span>Summa</span><b class="' + (e.type === 'income' ? 'ml-plus' : 'ml-minus') + '">' + (e.type === 'income' ? '+' : '−') + son(e.amount) + (e.valyuta === 'USD' ? ' $' : ' so‘m') + '</b></div>' +
      '<div><span>Sana</span><b>' + sanaM(e.ts) + ' ' + soatM(e.ts) + '</b></div>' +
      '<div><span>Kim / qayerdan</span><b>' + esc(adminIsm(e)) + '</b></div>' +
      (e.izoh ? '<div><span>Tavsif</span><b>' + esc(e.izoh) + '</b></div>' : '') + '</div>' +
      '<p class="ml-izoh">' + (e.src === 'kredit' ? 'Bu yozuv Kredit bo‘limidan avtomatik olinadi — o‘zgartirish uchun shartnomaning o‘zini oching.' : 'Bu yozuvni faqat uni kiritgan admin yoki bosh admin o‘zgartira oladi.') + '</p>', 'ml-kichik');
  }

  function sozOyna(){
    const s = S.d.soz;
    const pn = oyna('<h3>' + ic('gear') + ' Umumiy statistika sozlamalari</h3>' +
      '<label class="ml-f-l">Boshlang‘ich kassa qoldig‘i, so‘m</label><input id="mlSBal" inputmode="numeric" value="' + son(s.boshBalans) + '">' +
      '<label class="ml-f-l">Qaysi sanadan hisoblansin <span>bo‘sh — barcha yozuvlar</span></label><input id="mlSSana" type="date" value="' + esc(s.boshSana) + '">' +
      '<label class="ml-f-l">Oylik sof foyda maqsadi, so‘m <span>0 — avtomatik</span></label><input id="mlSMaq" inputmode="numeric" value="' + son(s.maqsadFoyda) + '">' +
      '<label class="ml-f-l">Dollar kursi ($1 = … so‘m)</label><input id="mlSKurs" inputmode="numeric" value="' + son(s.kurs) + '">' +
      '<label class="ml-sw"><input type="checkbox" id="mlSKr"' + (s.kreditQosh ? ' checked' : '') + '><span></span>Kredit to‘lovlarini avtomatik kirim deb qo‘shish</label>' +
      '<p class="ml-izoh">Agar kredit to‘lovlarini Kirim-chiqim bo‘limida ham qo‘lda yozayotgan bo‘lsangiz — ikki marta hisoblanmasligi uchun buni o‘chiring.</p>' +
      '<div class="ml-f-xato" id="mlSX"></div><div class="ml-f-btn"><button type="button" class="ml-btn ml-f-saq" id="mlSSaq">Saqlash</button></div>', 'ml-kichik');
    const n = (id) => Number(($(id, pn).value || '').replace(/[^\d-]/g, '')) || 0;
    $('#mlSSaq', pn).addEventListener('click', async (ev) => {
      const b = ev.currentTarget; b.disabled = true;
      try{
        const r = await mlCall('soz_saqla', { boshBalans: n('#mlSBal'), boshSana: $('#mlSSana', pn).value, maqsadFoyda: n('#mlSMaq'), kurs: n('#mlSKurs'), kreditQosh: $('#mlSKr', pn).checked });
        S.d.soz = r.soz; yop(); chiz(); toast('Sozlamalar saqlandi');
      }catch(err){ $('#mlSX', pn).textContent = err.message; b.disabled = false; }
    });
  }

  function byudjetOyna(){
    const E = yozuvlar(), byud = S.d.byudjet || {};
    const M = oySeriya(E, 4, Date.now()).slice(0, 3);
    const kat = Array.from(new Set(KAT_STD.expense.concat(Object.keys(byud), E.filter(e => e.type === 'expense').map(e => e.cat))));
    const pn = oyna('<h3>' + ic('target') + ' Oylik xarajat byudjeti</h3><p class="ml-izoh">Har bir yo‘nalish uchun oyiga eng ko‘pi bilan qancha sarflash mumkin. Oshib ketsa — tahlilda ogohlantirish chiqadi (Telegram bot ham shu limitlardan foydalanadi).</p>' +
      '<div class="ml-byl">' + kat.map(k => { const o = M.reduce((s, m) => s + (m.chiqimK[k] || 0), 0) / 3;
        return '<label><span>' + (EMOJI[k] || '•') + ' ' + esc(k) + '<small>3 oy o‘rtacha: ' + qisqa(o) + '</small></span><input inputmode="numeric" data-byk="' + esc(k) + '" value="' + (byud[k] ? son(byud[k]) : '') + '" placeholder="limit yo‘q"></label>'; }).join('') + '</div>' +
      '<div class="ml-f-xato" id="mlBX"></div><div class="ml-f-btn"><button type="button" class="ml-btn ml-f-saq" id="mlBSaq">Saqlash</button></div>', 'ml-kichik');
    $('#mlBSaq', pn).addEventListener('click', async (ev) => {
      const b = ev.currentTarget; b.disabled = true; b.textContent = 'Saqlanmoqda…';
      try{
        for(const i of $$('[data-byk]', pn)){
          const k = i.dataset.byk, v = Number(i.value.replace(/\D/g, '')) || 0;
          if((byud[k] || 0) !== v){ await mlCall('byudjet', { category: k, limit: v }); if(v) byud[k] = v; else delete byud[k]; }
        }
        S.d.byudjet = byud; yop(); chiz(); toast('Byudjet saqlandi');
      }catch(err){ $('#mlBX', pn).textContent = err.message; b.disabled = false; b.textContent = 'Saqlash'; }
    });
  }

  /* ---------- yuklash ---------- */
  async function yukla(majbur){
    const p = skelet(); if(!p) return;
    if(S.band) return;
    if(!majbur && S.d && Date.now() - S.at < 60000){ chiz(); return; }
    S.band = true; p.classList.add('ml-yuk');
    if(!S.d) $('#mlKpi').innerHTML = '<div class="ml-skel"></div><div class="ml-skel"></div><div class="ml-skel"></div><div class="ml-skel"></div>';
    try{
      S.d = await mlCall('hammasi'); S.at = Date.now(); chiz();
    }catch(err){
      $('#mlVaqt').innerHTML = '<span class="ml-minus">Yuklab bo‘lmadi: ' + esc(err.message) + '</span>';
      if(!S.d) $('#mlKpi').innerHTML = '<div class="ml-card ml-bosh">Ma’lumot olinmadi. <button type="button" class="ml-btn" id="mlYangila">Qayta urinish</button></div>';
    }finally{ S.band = false; p.classList.remove('ml-yuk'); }
  }

  /* Kirim-chiqim bo'limidagi ➕/➖ tugmalari ham shu oynani ochadi */
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('#finOpenIncomeBtn, #finOpenExpenseBtn');
    if(!b) return;
    e.stopPropagation(); e.preventDefault();
    yozuvOyna({ type: b.id === 'finOpenIncomeBtn' ? 'income' : 'expense', saqlandi: () => { try{ if(typeof window.loadFinanceSummary === 'function') window.loadFinanceSummary(); }catch(_){} } });
  }, true);

  let rzT = 0;
  window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { const el = $('#mlChart'); if(el && S.d && el.clientWidth && Math.abs(el.clientWidth - rzW) > 30){ rzW = el.clientWidth; chiz(); } }, 250); });
  /* V309: Boshqaruv paneli uchun — ma'lumotni chizmasdan olish va qisqa xulosa */
  let MAL_P = null;
  async function malumot(maxAge){
    if(S.d && Date.now() - S.at < (maxAge == null ? 60000 : maxAge)) return S.d;
    if(MAL_P) return MAL_P;
    MAL_P = (async () => { try{ S.d = await mlCall('hammasi'); S.at = Date.now(); return S.d; } finally { MAL_P = null; } })();
    return MAL_P;
  }
  function xulosa(){
    if(!S.d) return null;
    const E = yozuvlar();
    return { E: E.map(e => ({ type: e.type, eq: e.eq, ts: e.ts, cat: e.cat, src: e.src, izoh: e.izoh, kanal: e.kanal })), kassa: kassa(E), kassaAniq: Number(S.d.soz.boshAt) > 0, kurs: S.d.soz.kurs || 12000 };
  }
  window.MoliyaPanel = { yukla, yozuvOyna, malumot, xulosa, _S: S };
  if(/#moliya\b/.test(location.hash)){ const t = () => { const tab = document.querySelector('.tab[data-tab="moliya"]'); if(tab && window.firebase && firebase.auth().currentUser && window.__WHOAMI) tab.click(); else setTimeout(t, 900); }; setTimeout(t, 900); }
})();
