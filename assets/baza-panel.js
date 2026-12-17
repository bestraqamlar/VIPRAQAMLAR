/* ==================================================================
   V312 — RAQAMLAR BAZASI (yagona bo'lim)
   ------------------------------------------------------------------
   Avval uchta alohida bo'lim edi: "Baza raqam", "Raqam to'lovi" va
   "Shaxsiy baza". Endi hammasi BITTA joyda:
     * Umumiy baza  — o'zimizning BARCHA raqamlarimiz bitta ro'yxatda
                      (raqam bo'yicha birlashtiriladi):
                        🛒 sotuvda      — numbers (baza = asosiy)
                        ✋ qo'limizda   — personal_numbers
                        🏦 kredit to'lov — number_payments
                      + ichki tafsilot (kimning nomida, tarif, kredit,
                        tannarx → foyda) — admin-baza.js, saytga chiqmaydi
     * To'lovlar    — eski "Raqam to'lovi" (eslatmalar, to'landi) — o'z
                      kodi bilan, shu yerga ko'chirilgan
     * Qo'limizdagi — eski "Shaxsiy baza" — o'z kodi bilan, shu yerda
   Eski bo'lim tugmalari menyudan yashiriladi; ularga havola (mobil
   kartochka, eslatma) bosilsa — shu bo'limning kerakli qismi ochiladi.
   ================================================================== */
(function(){
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const son = (n) => Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const qisqa = (n) => { n = Number(n) || 0; const a = Math.abs(n), z = n < 0 ? '−' : '';
    if(a >= 1e9) return z + (a / 1e9).toFixed(1).replace(/\.0$/, '') + ' mlrd';
    if(a >= 1e6) return z + (a / 1e6).toFixed(a >= 1e8 ? 0 : 1).replace(/\.0$/, '') + ' mln';
    if(a >= 1e3) return z + Math.round(a / 1e3) + ' ming';
    return z + Math.round(a); };
  const KUN = 86400000, TZ = 5 * 3600000;
  const kunBoshi = (ts) => { const d = new Date(ts + TZ); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - TZ; };
  const toast = (m, t) => { if(typeof window.panelToast === 'function') window.panelToast(m, t || 'ok'); };
  const kamHarakat = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const IC = {
    search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
    sim:'<path d="M7 3h7l5 5v13H7z"/><rect x="9.5" y="11" width="7" height="7" rx="1"/>', bank:'<path d="M3 10h18L12 4z"/><path d="M5 10v8M9 10v8M15 10v8M19 10v8M3 20h18"/>',
    wallet:'<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z"/><circle cx="16" cy="14.5" r="1.3"/>', cart:'<path d="M3 4h2l2.2 10.2a2 2 0 0 0 2 1.6h7.6a2 2 0 0 0 2-1.5L21 8H6"/><circle cx="10" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/>',
    hand:'<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12"/><path d="M11 11.5v-7a1.5 1.5 0 0 1 3 0V12"/><path d="M14 11.5V6a1.5 1.5 0 0 1 3 0v8.5a6 6 0 0 1-6 6h-.5a6 6 0 0 1-5-2.7L3.6 15a1.5 1.5 0 0 1 2.5-1.7L8 15.5"/>',
    cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', alert:'<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    box:'<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>', x:'<path d="M6 6l12 12M18 6 6 18"/>', check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>', edit:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    dl:'<path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/>', refresh:'<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>', plus:'<path d="M12 5v14M5 12h14"/>',
    grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>', arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>'
  };
  const ic = (k) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + (IC[k] || '') + '</svg>';
  const OP_RANG = { Beeline:'#F5C400', Ucell:'#7B3FE4', Humans:'#E8862E', Mobiuz:'#E5303A', Uzmobile:'#1F7AE0', Perfektum:'#1FA75C' };
  const MANBA = ['UZEX auksion', 'Operator ofisi', 'Shaxsdan sotib olindi', 'Diler', 'O‘zimizniki', 'Boshqa'];
  const raq9 = (s) => { let d = String(s || '').replace(/\D/g, ''); if(d.startsWith('998') && d.length >= 12) d = d.slice(3); return d.slice(-9); };
  const raqM = (s) => { const d = raq9(s); return d.length === 9 ? '+998 ' + d.slice(0, 2) + ' ' + d.slice(2, 5) + ' ' + d.slice(5, 7) + ' ' + d.slice(7) : String(s || ''); };
  const kurs = () => { try{ const m = window.MoliyaPanel && window.MoliyaPanel._S && window.MoliyaPanel._S.d; return (m && m.soz && m.soz.kurs) || 12000; }catch(e){ return 12000; } };
  const som = (v, val) => (Number(v) || 0) * (String(val || '').toUpperCase() === 'USD' ? kurs() : 1);
  const ruxsat = (k) => { try{ return typeof hasFeaturePerm === 'function' ? hasFeaturePerm(k) : true; }catch(e){ return true; } };
  const opKod = (d9) => { try{ return (typeof CODE_TO_OPERATOR !== 'undefined' && CODE_TO_OPERATOR[d9.slice(0, 2)]) || ''; }catch(e){ return ''; } };
  const sanaTs = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? Date.parse(s + 'T00:00:00+05:00') : 0;

  const S = { T: {}, NP: {}, PN: {}, yuklandi: false, at: 0, qidir: '', op: '', f: 'hammasi', tartib: 'tolov', ochiq: null, eski: {}, xato: '', bolim: 'umumiy', kochdi: false };
  try{ const b = localStorage.getItem('bz_bolim'); if(b) S.bolim = b; }catch(e){}

  /* ---------- ma'lumot ---------- */
  function sotuvdagilar(){
    let N = []; try{ N = Array.isArray(currentNumbersCache) ? currentNumbersCache : []; }catch(e){}
    const biz = (n) => { try{ return typeof nbBazasi === 'function' ? nbBazasi(n) === 'asosiy' : !n.sellerId; }catch(e){ return !n.sellerId; } };
    return N.filter(n => biz(n) && !n.sold);
  }
  async function bazaCall(action, extra){
    const u = firebase.auth().currentUser; if(!u) throw new Error('Kirish kerak');
    const run = async (yangi) => {
      const tok = await u.getIdToken(!!yangi);
      const r = await fetch('/.netlify/functions/admin-baza', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tok }, body: JSON.stringify(Object.assign({ action }, extra || {})) });
      const d = await r.json().catch(() => ({}));
      if(r.status === 401 && !yangi){ if(/tasdiq/i.test(d.error || '') && typeof window.tfaQayta === 'function') await window.tfaQayta(); return run(true); }
      if(!r.ok || !d.ok) throw new Error(d.error || ('Server xatosi (' + r.status + ')'));
      return d;
    };
    return run(false);
  }
  async function yukla(majbur){
    if(!majbur && S.yuklandi && Date.now() - S.at < 30000){ chiz(); return; }
    chiz();
    const ish = [];
    if(ruxsat('numbers')) ish.push(bazaCall('royxat').then(d => { S.T = d.tafsilot || {}; S.xato = ''; }).catch(e => { S.xato = e.message; }));
    if(ruxsat('tolov') && typeof db !== 'undefined') ish.push(db.collection('number_payments').get().then(sn => {
      const m = {}; sn.docs.forEach(x => { const v = x.data(); if(v.status === 'archived') return; const k = raq9(v.number); if(k) m[k] = Object.assign({ id: x.id }, v); }); S.NP = m;
    }).catch(() => {}));
    if(ruxsat('personalbase') && typeof db !== 'undefined') ish.push(db.collection('personal_numbers').get().then(sn => {
      const m = {}; sn.docs.forEach(x => { const v = x.data(); const k = raq9(v.number); if(k) m[k] = Object.assign({ id: x.id }, v); }); S.PN = m;
    }).catch(() => {}));
    await Promise.allSettled(ish);
    S.yuklandi = true; S.at = Date.now(); chiz();
  }

  /* uch manbani raqam (9 xona) bo'yicha birlashtiramiz */
  function birlashtir(){
    const M = {}, ol = (d9) => (M[d9] = M[d9] || { d9 });
    sotuvdagilar().forEach(n => { const d = raq9(n.number); if(d.length === 9) ol(d).sotuv = n; });
    Object.keys(S.PN).forEach(d => { ol(d).shaxsiy = S.PN[d]; });
    Object.keys(S.NP).forEach(d => { ol(d).tolov = S.NP[d]; });
    return Object.values(M).map(yozuv);
  }
  function yozuv(m){
    const n = m.sotuv, p = m.shaxsiy, np = m.tolov, now = Date.now();
    const t = S.T['d_' + m.d9] || (n && S.T[n.id]) || {};
    const narx = n ? som(n.price, n.currency) : (p ? Number(p.cashPrice) || 0 : 0);
    const tannarx = t.olinganNarx ? som(t.olinganNarx, t.olinganValyuta) : 0;
    let kredit = t.kredit || '', kOylik = t.kreditOylik || 0, kQolgan = t.kreditQolganOy || 0, kManba = kredit ? 'qolda' : '';
    if(np){ kredit = 'bor'; kOylik = Number(np.creditMonthly) || 0; kQolgan = Math.max(0, (Number(np.totalMonths) || 0) - (Number(np.paidMonths) || 0)); kManba = 'tolov'; }
    const dueTs = np ? sanaTs(np.dueDate) : 0, qolganKun = dueTs ? Math.round((dueTs - kunBoshi(now)) / KUN) : null;
    const qoshildi = (n && (Number(n.addedAt) || Number(n.createdAtSort))) || (p && Number(p.createdAtSort)) || (np && Number(np.createdAt)) || 0;
    const tolMaydon = [t.egasi, t.tarif || (np && np.tariffName), kredit, t.olinganNarx].filter(Boolean).length;
    return { m, n, p, np, t, key: 'd_' + m.d9, d9: m.d9, raq: raqM(m.d9), op: (n && n.operator) || (np && np.operator) || opKod(m.d9),
      narx, tannarx, foyda: tannarx && narx ? narx - tannarx : null,
      egasi: t.egasi || '', tarif: t.tarif || (np && np.tariffName) || '', tarifNarx: t.tarifNarx || (np && Number(np.tariffMonthly)) || 0,
      kredit, kOylik, kQolgan, kManba, kQoldiq: t.kreditQoldiq || (np ? kOylik * kQolgan : 0), keyingi: np && np.dueDate || '', qolganKun, tolovOylik: np ? (Number(np.creditMonthly) || 0) + (Number(np.tariffMonthly) || 0) : 0,
      sotuvda: !!n && !n.reserved, band: !!(n && n.reserved), qolimizda: !!p && p.status !== 'yopiq', shaxsiyYopiq: !!p && p.status === 'yopiq',
      vip: !!n && (n.tag === 'vip' || !!n.tier), tier: n && (n.tier || (n.tag === 'vip' ? 'vip' : '')) || '',
      kun: qoshildi ? Math.floor((now - qoshildi) / KUN) : null, qoshildi, toliq: tolMaydon >= 3, bosh: tolMaydon === 0 };
  }

  /* ---------- eski bo'limlarni shu yerga ko'chirish ---------- */
  function kochir(){
    if(S.kochdi) return;
    const tj = $('#bzTolovJoy'), sj = $('#bzShaxsiyJoy'), pt = $('#paneTolov'), ps = $('#panePersonalbase');
    if(tj && pt && ruxsat('tolov')) while(pt.firstChild) tj.appendChild(pt.firstChild);
    if(sj && ps && ruxsat('personalbase')) while(ps.firstChild) sj.appendChild(ps.firstChild);
    S.kochdi = true;
  }
  /* eski menyu tugmalarini yashirish (mobil kartochkalarda ham chiqmasin) */
  function menyuTozala(){
    if(!ruxsat('numbers')) return;
    ['tolov', 'personalbase'].forEach(k => { const b = document.querySelector('.tab[data-tab="' + k + '"]'); if(b && b.style.display !== 'none') b.style.display = 'none'; });
    const b = document.querySelector('.tab[data-tab="bazaraqam"] .tab-label'); if(b && b.textContent !== 'Raqamlar bazasi') b.textContent = 'Raqamlar bazasi';
  }
  setInterval(() => { if(window.__WHOAMI) menyuTozala(); }, 1500);
  /* eski bo'limga havola bosilsa — shu yerning kerakli qismi */
  document.addEventListener('click', (e) => {
    const t = e.target.closest && e.target.closest('.tab[data-tab="tolov"], .tab[data-tab="personalbase"]');
    if(!t || !ruxsat('numbers')) return;
    e.preventDefault(); e.stopImmediatePropagation();
    bolimgaOt(t.dataset.tab === 'tolov' ? 'tolov' : 'shaxsiy');
  }, true);
  function bolimgaOt(b){
    S.bolim = b; try{ localStorage.setItem('bz_bolim', b); }catch(_){}
    const tab = document.querySelector('.tab[data-tab="bazaraqam"]');
    if(tab && !$('#paneBazaraqam').classList.contains('active')) tab.click(); else bolimKor();
  }

  /* ---------- skelet ---------- */
  function skelet(){
    const p = $('#paneBazaraqam'); if(!p) return null;
    if(p.querySelector('.bz')) return p;
    const w = document.createElement('div'); w.className = 'bz';
    const bol = [['umumiy', 'grid', 'Umumiy baza', true], ['tolov', 'cal', 'To‘lovlar', ruxsat('tolov')], ['shaxsiy', 'hand', 'Qo‘limizdagi', ruxsat('personalbase')]].filter(x => x[3]);
    w.innerHTML =
      '<header class="bz-hero"><div><span class="bz-eye"><i></i>Sotuvdagi · qo‘limizdagi · kreditdagi — hammasi bir joyda</span><h2>Raqamlar bazasi</h2>' +
        '<p>O‘zimizning har bir raqamimiz: kimning nomida, tarifi, krediti va keyingi to‘lovi, qanchaga olingani va foydasi. Ichki ma’lumot saytga chiqmaydi.</p></div>' +
        '<div class="bz-hero-r"><div class="bz-qosh"><button type="button" class="bz-qosh-b" id="bzQoshB">' + ic('plus') + '<span>Raqam qo‘shish</span></button>' +
          '<div class="bz-qosh-m" id="bzQoshM" hidden>' +
            (ruxsat('numbers') ? '<button type="button" data-bzqosh="sotuv">' + ic('cart') + '<span><b>Sotuvga qo‘yish</b><small>saytda ko‘rinadi</small></span></button>' : '') +
            (ruxsat('tolov') ? '<button type="button" data-bzqosh="tolov">' + ic('bank') + '<span><b>Kredit to‘lovi</b><small>oylik to‘lov va eslatma</small></span></button>' : '') +
            (ruxsat('personalbase') ? '<button type="button" data-bzqosh="shaxsiy">' + ic('hand') + '<span><b>Qo‘limizdagi raqam</b><small>naqd va 24 oy narxi</small></span></button>' : '') +
          '</div></div></div></header>' +
      '<nav class="bz-bolim" id="bzBolim" role="tablist">' + bol.map(x => '<button type="button" data-bzb="' + x[0] + '">' + ic(x[1]) + '<span>' + x[2] + '</span><b id="bzBn_' + x[0] + '"></b></button>').join('') + '<i class="bz-bolim-ind"></i></nav>' +
      '<div id="bzUmumiy">' +
        '<div class="bz-toolbar"><label class="bz-q">' + ic('search') + '<input id="bzQ" type="search" placeholder="Raqam, egasi, tarif…" autocomplete="off"></label>' +
          '<button type="button" class="bz-btn" id="bzYangila" title="Yangilash">' + ic('refresh') + '</button><button type="button" class="bz-btn" id="bzCsv" title="Excel (CSV)">' + ic('dl') + '</button></div>' +
        '<section class="bz-kpis" id="bzKpi"></section>' +
        '<section class="bz-ops" id="bzOps"></section>' +
        '<section class="bz-flt" id="bzFlt"></section>' +
        '<section class="bz-list" id="bzList"></section>' +
      '</div>' +
      '<div id="bzTolovJoy" class="bz-joy" hidden></div>' +
      '<div id="bzShaxsiyJoy" class="bz-joy" hidden></div>';
    p.insertBefore(w, p.firstChild); p.classList.add('bz-on');
    kochir();
    w.addEventListener('click', bosish);
    $('#bzQ', w).addEventListener('input', (e) => { S.qidir = e.target.value.trim().toLowerCase(); royxat(); });
    w.addEventListener('change', (e) => { if(e.target.id === 'bzTartib'){ S.tartib = e.target.value; royxat(); } });
    document.addEventListener('click', (e) => { const m = $('#bzQoshM'); if(m && !m.hidden && !e.target.closest('.bz-qosh')) m.hidden = true; });
    return p;
  }

  function bolimKor(){
    const p = skelet(); if(!p) return;
    if(!$('[data-bzb="' + S.bolim + '"]')) S.bolim = 'umumiy';
    $$('[data-bzb]').forEach(b => b.classList.toggle('on', b.dataset.bzb === S.bolim));
    const on = $('[data-bzb].on'), ind = $('.bz-bolim-ind');
    if(on && ind){ ind.style.width = on.offsetWidth + 'px'; ind.style.transform = 'translateX(' + on.offsetLeft + 'px)'; }
    $('#bzUmumiy').hidden = S.bolim !== 'umumiy'; $('#bzTolovJoy').hidden = S.bolim !== 'tolov'; $('#bzShaxsiyJoy').hidden = S.bolim !== 'shaxsiy';
    try{
      if(S.bolim === 'tolov' && typeof loadTolov === 'function') loadTolov();
      if(S.bolim === 'shaxsiy'){ if(typeof loadPersonalBaseStats === 'function') loadPersonalBaseStats(); if(typeof loadPersonalNumbersCount === 'function') loadPersonalNumbersCount(); }
    }catch(e){}
    if(S.bolim === 'umumiy') yukla(Date.now() - S.at > 5000);
  }

  const cnt = (v, k, pul) => '<span class="bz-cnt" data-v="' + Math.round(v) + '" data-k="' + k + '"' + (pul ? ' data-p="1"' : '') + '>' + (pul ? qisqa(v) : son(v)) + '</span>';
  function sanash(root){
    $$('.bz-cnt', root).forEach(el => { const v = Number(el.dataset.v) || 0, k = el.dataset.k, pul = el.dataset.p === '1', f = (x) => pul ? qisqa(x) : son(x);
      const e = S.eski[k] != null ? S.eski[k] : 0; S.eski[k] = v; if(kamHarakat || e === v){ el.textContent = f(v); return; }
      const t0 = performance.now(); const q = (t) => { const a = Math.min(1, (t - t0) / 800), x = 1 - Math.pow(1 - a, 4); if(!el.isConnected) return; el.textContent = f(e + (v - e) * x); if(a < 1) requestAnimationFrame(q); }; requestAnimationFrame(q); });
  }

  function chiz(){
    const p = skelet(); if(!p) return;
    const Y = birlashtir(); S.Y = Y;
    const sotuv = Y.filter(y => y.sotuvda || y.band), qol = Y.filter(y => y.qolimizda), kr = Y.filter(y => y.kredit === 'bor');
    const krOy = kr.reduce((a, y) => a + (y.kManba === 'tolov' ? y.tolovOylik : y.kOylik + (y.tarifNarx || 0)), 0);
    const yaqin = Y.filter(y => y.qolganKun != null && y.qolganKun <= 7), kech = Y.filter(y => y.qolganKun != null && y.qolganKun < 0);
    const yaqinSum = yaqin.reduce((a, y) => a + y.tolovOylik, 0);
    const tan = Y.filter(y => y.foyda != null), foyda = tan.reduce((a, y) => a + y.foyda, 0);
    const bosh = Y.filter(y => !y.toliq);
    /* bo'lim tugmalaridagi sonlar */
    const bn = (k, v, cls) => { const el = $('#bzBn_' + k); if(el){ el.textContent = v; el.className = cls || ''; } };
    bn('umumiy', Y.length); bn('tolov', kech.length ? kech.length + ' kech' : Object.keys(S.NP).length, kech.length ? 'qizil' : ''); bn('shaxsiy', Object.values(S.PN).filter(x => x.status !== 'yopiq').length);
    const K = [
      { c: 'b', ikon: 'sim', n: 'Jami raqamlar', v: cnt(Y.length, 'j'), s: sotuv.length + ' sotuvda · ' + qol.length + ' qo‘limizda · ' + kr.length + ' kreditli', f: 'hammasi' },
      { c: 'g', ikon: 'cart', n: 'Sotuvda', v: cnt(sotuv.length, 's'), s: 'qiymati <b>' + qisqa(sotuv.reduce((a, y) => a + y.narx, 0)) + '</b>' + (tan.length ? ' · foyda ' + qisqa(foyda) : ''), f: 'sotuvda' },
      { c: 'v', ikon: 'hand', n: 'Qo‘limizda', v: cnt(qol.length, 'q'), s: 'naqd qiymati <b>' + qisqa(qol.reduce((a, y) => a + (Number(y.p.cashPrice) || 0), 0)) + '</b>', f: 'qolimizda' },
      { c: 'a', ikon: 'bank', n: 'Kreditli raqamlar', v: cnt(kr.length, 'k'), s: kr.length ? 'oyiga <b>' + qisqa(krOy) + '</b> to‘lov' : 'kreditli raqam yo‘q', f: 'kredit' },
      { c: kech.length ? 'r puls' : (yaqin.length ? 'a' : 'g'), ikon: 'cal', n: '7 kunda to‘lov', v: cnt(yaqin.length, 'y'), s: kech.length ? '<b>' + kech.length + ' ta kechikkan!</b> · ' + qisqa(yaqinSum) : (yaqin.length ? 'jami <b>' + qisqa(yaqinSum) + '</b> tashlash kerak' : 'yaqin to‘lov yo‘q ✓'), f: kech.length ? 'kech' : 'yaqin' },
      { c: bosh.length ? 'r' : 'g', ikon: 'alert', n: 'To‘ldirilmagan', v: cnt(bosh.length, 'b'), s: bosh.length ? 'egasi, tarif, kredit — kiriting' : 'hammasi to‘liq ✓', f: 'bosh' }
    ];
    $('#bzKpi').innerHTML = K.map((x, i) => '<button type="button" class="bz-kpi bz-' + x.c + '" style="--i:' + i + '" data-bzf="' + x.f + '"><span class="bz-kpi-h"><span class="bz-ic">' + ic(x.ikon) + '</span><span>' + x.n + '</span></span><span class="bz-kpi-v">' + x.v + '</span><span class="bz-kpi-s">' + x.s + '</span></button>').join('');
    const ops = {}; Y.forEach(y => { const k = y.op || 'Boshqa'; (ops[k] = ops[k] || { n: 0, q: 0 }); ops[k].n++; ops[k].q += y.narx; });
    const OL = Object.keys(ops).sort((a, b) => ops[b].n - ops[a].n), mx = Math.max(1, ...OL.map(k => ops[k].n));
    $('#bzOps').innerHTML = '<button type="button" class="bz-op' + (!S.op ? ' on' : '') + '" data-bzop="" style="--c:#4F7DFF"><span><i></i>Hammasi</span><b>' + Y.length + '</b></button>' +
      OL.map(k => '<button type="button" class="bz-op' + (S.op === k ? ' on' : '') + '" data-bzop="' + esc(k) + '" style="--c:' + (OP_RANG[k] || '#8E9BB0') + ';--f:' + (ops[k].n / mx * 100).toFixed(1) + '%"><span><i></i>' + esc(k) + '</span><b>' + ops[k].n + '</b><small>' + qisqa(ops[k].q) + '</small><em></em></button>').join('');
    const fl = [['hammasi', 'Hammasi'], ['sotuvda', '🛒 Sotuvda'], ['qolimizda', '✋ Qo‘limizda'], ['kredit', '🏦 Kreditli'], ['yaqin', '📅 To‘lov yaqin'], ['kech', '⚠ Kechikkan'], ['bosh', 'To‘ldirilmagan'], ['vip', '⭐ VIP'], ['eski', '30+ kun']];
    $('#bzFlt').innerHTML = '<div class="bz-chips">' + fl.map(f => '<button type="button" data-bzf="' + f[0] + '" class="' + (S.f === f[0] ? 'on' : '') + '">' + f[1] + '</button>').join('') + '</div>' +
      '<select id="bzTartib" aria-label="Saralash"><option value="tolov">To‘lovi yaqinlar avval</option><option value="yangi">Yangi qo‘shilgan</option><option value="narx">Narx — qimmati</option><option value="foyda">Foyda — ko‘pi</option><option value="eski">Eng uzoq turgan</option></select>';
    $('#bzTartib').value = S.tartib;
    sanash($('#bzKpi'));
    royxat();
  }

  function filtrla(){
    let Y = (S.Y || []).slice();
    if(S.op) Y = Y.filter(y => (y.op || 'Boshqa') === S.op);
    const f = S.f;
    if(f === 'sotuvda') Y = Y.filter(y => y.sotuvda || y.band); else if(f === 'qolimizda') Y = Y.filter(y => y.qolimizda);
    else if(f === 'kredit') Y = Y.filter(y => y.kredit === 'bor'); else if(f === 'yaqin') Y = Y.filter(y => y.qolganKun != null && y.qolganKun <= 7);
    else if(f === 'kech') Y = Y.filter(y => y.qolganKun != null && y.qolganKun < 0); else if(f === 'bosh') Y = Y.filter(y => !y.toliq);
    else if(f === 'vip') Y = Y.filter(y => y.vip); else if(f === 'eski') Y = Y.filter(y => y.kun != null && y.kun >= 30);
    if(S.qidir){ const q = S.qidir, qd = q.replace(/\D/g, ''); Y = Y.filter(y => (qd.length >= 2 && y.d9.includes(qd)) || (y.egasi + ' ' + y.tarif + ' ' + y.op + ' ' + (y.t.izoh || '') + ' ' + (y.t.manba || '')).toLowerCase().includes(q)); }
    const big = 1e9;
    const k = { tolov: (a, b) => (a.qolganKun == null ? big : a.qolganKun) - (b.qolganKun == null ? big : b.qolganKun) || b.qoshildi - a.qoshildi,
      yangi: (a, b) => b.qoshildi - a.qoshildi, narx: (a, b) => b.narx - a.narx, foyda: (a, b) => (b.foyda == null ? -1e15 : b.foyda) - (a.foyda == null ? -1e15 : a.foyda), eski: (a, b) => (b.kun || 0) - (a.kun || 0) };
    return Y.sort(k[S.tartib] || k.tolov);
  }

  function chiplar(y){
    return (y.sotuvda ? '<i class="bz-ch s" title="Saytda sotuvda">🛒 sotuvda</i>' : '') + (y.band ? '<i class="bz-ch b">band</i>' : '') +
      (y.qolimizda ? '<i class="bz-ch q" title="Shaxsiy baza">✋ qo‘limizda</i>' : '') + (y.shaxsiyYopiq ? '<i class="bz-ch y">yopiq</i>' : '') +
      (y.np ? '<i class="bz-ch t" title="Raqam to‘lovi">🏦 to‘lov</i>' : '') + (y.vip ? '<i class="bz-ch v">' + esc(String(y.tier || 'VIP').toUpperCase()) + '</i>' : '');
  }
  function kreditCell(y){
    if(y.np){
      const k = y.qolganKun, cls = k == null ? '' : k < 0 ? 'kech' : k <= 3 ? 'yaqin' : '';
      return '<span class="bz-kr bor">🏦 ' + qisqa(y.tolovOylik) + '/oy · ' + y.kQolgan + ' oy</span>' +
        (k != null ? '<small class="bz-due ' + cls + '">' + (k < 0 ? Math.abs(k) + ' kun kechikdi!' : k === 0 ? 'bugun to‘lash kerak' : k + ' kundan keyin to‘lov') + '</small>' : '');
    }
    if(y.kredit === 'bor') return '<span class="bz-kr bor">🏦 ' + (y.kOylik ? qisqa(y.kOylik) + '/oy' : 'bor') + (y.kQolgan ? ' · ' + y.kQolgan + ' oy' : '') + '</span>';
    if(y.kredit === 'yoq') return '<span class="bz-kr yoq">✓ Kreditsiz</span>';
    return '<span class="bz-kr nom">Kredit: noma’lum</span>';
  }
  function royxat(){
    const el = $('#bzList'); if(!el) return;
    const Y = filtrla();
    if(!S.Y || !S.Y.length){ el.innerHTML = '<div class="bz-bosh">' + ic('box') + '<b>' + (S.yuklandi ? 'Hali raqam yo‘q' : 'Yuklanmoqda…') + '</b><small>Yuqoridagi “Raqam qo‘shish” orqali sotuvga qo‘ying, kredit to‘lovi yoki qo‘limizdagi raqam qo‘shing.</small></div>'; return; }
    if(!Y.length){ el.innerHTML = '<div class="bz-bosh">' + ic('search') + '<b>Bu filtr bo‘yicha raqam yo‘q</b></div>'; return; }
    el.innerHTML = (S.xato ? '<div class="bz-xato">Ichki ma’lumot yuklanmadi: ' + esc(S.xato) + '</div>' : '') +
      '<div class="bz-th"><span>Raqam</span><span>Kimning nomida</span><span>Tarif</span><span>Kredit / to‘lov</span><span>Narx / foyda</span><span>Turibdi</span></div>' +
      Y.map((y, i) => '<button type="button" class="bz-row' + (y.bosh ? ' bosh' : '') + (y.qolganKun != null && y.qolganKun < 0 ? ' kech' : '') + (S.ochiq === y.key ? ' sel' : '') + '" data-bzid="' + esc(y.key) + '" style="--c:' + (OP_RANG[y.op] || '#8E9BB0') + ';--i:' + Math.min(i, 14) + '">' +
        '<span class="bz-r1"><span class="bz-sim">' + esc((y.op || '?').slice(0, 1)) + '</span><span><b>' + esc(y.raq) + '</b><small class="bz-chs">' + esc(y.op || '—') + chiplar(y) + '</small></span></span>' +
        '<span class="bz-c" data-l="Nomida">' + (y.egasi ? '<b>' + esc(y.egasi) + '</b>' + (y.t.egasiTel ? '<small>' + esc(y.t.egasiTel) + '</small>' : '') : '<em class="bz-yoz">+ kiriting</em>') + '</span>' +
        '<span class="bz-c" data-l="Tarif">' + (y.tarif ? '<b>' + esc(y.tarif) + '</b>' + (y.tarifNarx ? '<small>' + son(y.tarifNarx) + ' so‘m/oy</small>' : '') : '<em class="bz-yoz">+ kiriting</em>') + '</span>' +
        '<span class="bz-c bz-krc" data-l="Kredit">' + kreditCell(y) + '</span>' +
        '<span class="bz-c bz-nf" data-l="Narx"><b>' + (y.n && y.n.price ? son(y.n.price) + (String(y.n.currency).toUpperCase() === 'USD' ? ' $' : ' so‘m') : y.p && y.p.cashPrice ? son(y.p.cashPrice) + ' so‘m' : '—') + '</b>' +
          (y.foyda != null ? '<small class="' + (y.foyda < 0 ? 'bz-minus' : 'bz-plus') + '">foyda ' + (y.foyda > 0 ? '+' : '') + qisqa(y.foyda) + '</small>' : (y.p && y.p.monthlyPayment && !y.n ? '<small>24 oy: ' + qisqa(y.p.monthlyPayment) + '/oy</small>' : '<small>tannarx yo‘q</small>')) + '</span>' +
        '<span class="bz-c bz-kun" data-l="Turibdi">' + (y.kun == null ? '—' : '<b class="' + (y.kun >= 30 ? 'bz-eski' : '') + '">' + y.kun + ' kun</b>') + '</span></button>').join('');
  }

  /* ---------- tahrir oynasi ---------- */
  function oyna(key){
    const y = (S.Y || []).find(x => x.key === key); if(!y) return;
    S.ochiq = key;
    const t = y.t;
    let ov = $('#bzOv');
    if(!ov){ ov = document.createElement('div'); ov.id = 'bzOv'; ov.className = 'bz-ov'; document.body.appendChild(ov);
      ov.addEventListener('click', (e) => { if(e.target === ov || e.target.closest('[data-bzyop]')){ yop(); return; }
        const g = e.target.closest('[data-bzgo]'); if(g){ const v = g.dataset.bzgo, d9 = g.dataset.d9; yop(); oting(v, d9); } });
      document.addEventListener('keydown', (e) => { if(e.key === 'Escape' && ov.classList.contains('on')) yop(); }); }
    const kr = t.kredit || (y.kManba === 'tolov' ? 'bor' : '');
    const manba = [];
    if(y.n) manba.push('<div class="bz-mb s"><span>' + ic('cart') + '</span><div><b>Saytda sotuvda' + (y.band ? ' · band' : '') + '</b><small>' + (y.n.price ? son(y.n.price) + (String(y.n.currency).toUpperCase() === 'USD' ? ' $' : ' so‘m') : 'narx yo‘q') + (y.vip ? ' · ' + esc(String(y.tier || 'VIP').toUpperCase()) : '') + '</small></div><button type="button" data-bzgo="sotuv" data-d9="' + y.d9 + '">Ochish' + ic('arrow') + '</button></div>');
    if(y.p) manba.push('<div class="bz-mb q"><span>' + ic('hand') + '</span><div><b>Qo‘limizda' + (y.p.status === 'yopiq' ? ' · yopiq' : '') + '</b><small>naqd ' + son(y.p.cashPrice || 0) + ' · 24 oy ' + son(y.p.monthlyPayment || 0) + '/oy</small></div><button type="button" data-bzgo="shaxsiy" data-d9="' + y.d9 + '">Ochish' + ic('arrow') + '</button></div>');
    if(y.np) manba.push('<div class="bz-mb t"><span>' + ic('bank') + '</span><div><b>Kredit to‘lovi · ' + son(y.tolovOylik) + '/oy</b><small>' + y.kQolgan + ' oy qoldi' + (y.keyingi ? ' · keyingi: ' + esc(String(y.keyingi).split('-').reverse().join('.')) + (y.qolganKun != null ? ' (' + (y.qolganKun < 0 ? Math.abs(y.qolganKun) + ' kun kechikdi' : y.qolganKun + ' kun qoldi') + ')' : '') : '') + '</small></div><button type="button" data-bzgo="tolov" data-d9="' + y.d9 + '">Ochish' + ic('arrow') + '</button></div>');
    const qosh = [];
    if(!y.n && ruxsat('numbers')) qosh.push('<button type="button" data-bzgo="+sotuv" data-d9="' + y.d9 + '">' + ic('cart') + 'Sotuvga qo‘yish</button>');
    if(!y.np && ruxsat('tolov')) qosh.push('<button type="button" data-bzgo="+tolov" data-d9="' + y.d9 + '">' + ic('bank') + 'Kredit to‘lovi qo‘shish</button>');
    if(!y.p && ruxsat('personalbase')) qosh.push('<button type="button" data-bzgo="+shaxsiy" data-d9="' + y.d9 + '">' + ic('hand') + 'Qo‘limizdagilarga</button>');
    ov.innerHTML = '<aside class="bz-dp" role="dialog" aria-modal="true" style="--c:' + (OP_RANG[y.op] || '#8E9BB0') + '">' +
      '<header class="bz-dp-h"><button type="button" class="bz-x" data-bzyop aria-label="Yopish">' + ic('x') + '</button>' +
        '<span class="bz-dp-op">' + esc(y.op || 'Raqam') + '</span><h3>' + esc(y.raq) + '</h3>' +
        '<div class="bz-dp-p">' + chiplar(y) + (y.kun != null ? '<span class="bz-dp-k">' + y.kun + ' kundan beri</span>' : '') + '</div></header>' +
      '<div class="bz-dp-b"><div class="bz-dp-l">' +
        '<div class="bz-sec"><span class="bz-sec-n">' + ic('grid') + 'Bu raqam qayerda</span><div class="bz-mbs">' + (manba.join('') || '<p class="bz-maxfiy">Hech qayerda yo‘q</p>') + '</div>' +
          (qosh.length ? '<div class="bz-qoshq">' + qosh.join('') + '</div>' : '') + '</div>' +
        (ruxsat('numbers') ? '<p class="bz-maxfiy">🔒 Egasi, tarif, kredit va tannarx faqat admin panelda ko‘rinadi — saytga chiqmaydi.</p>' : '') +
        '</div>' +
        (ruxsat('numbers') ? '<div class="bz-dp-r">' +
        '<div class="bz-sec"><span class="bz-sec-n">' + ic('user') + 'Kimning nomida</span><div class="bz-g2">' +
          '<label>To‘liq ism<input id="bzEgasi" maxlength="80" value="' + esc(t.egasi || '') + '" placeholder="Masalan: Karimov Jasur"></label>' +
          '<label>Telefoni<input id="bzEgasiTel" maxlength="20" inputmode="tel" value="' + esc(t.egasiTel || '') + '" placeholder="+998 90 123 45 67"></label></div></div>' +
        '<div class="bz-sec"><span class="bz-sec-n">' + ic('sim') + 'Tarif</span><div class="bz-g2">' +
          '<label>Tarif nomi<input id="bzTarif" maxlength="60" value="' + esc(t.tarif || (y.np && y.np.tariffName) || '') + '" placeholder="Masalan: Status 50"></label>' +
          '<label>Oylik narxi, so‘m<input id="bzTarifNarx" inputmode="numeric" value="' + (y.tarifNarx ? son(y.tarifNarx) : '') + '" placeholder="0"></label></div></div>' +
        '<div class="bz-sec"><span class="bz-sec-n">' + ic('bank') + 'Kredit</span>' +
          (y.kManba === 'tolov' ? '<div class="bz-np">Kredit <b>To‘lovlar</b> qismidan avtomatik olinadi: oyiga <b>' + son(y.np.creditMonthly) + '</b>' + (y.np.tariffMonthly ? ' + ' + son(y.np.tariffMonthly) + ' tarif' : '') + ' · ' + y.kQolgan + ' oy qoldi.</div>' : '') +
          '<div class="bz-seg" id="bzKr"><button type="button" data-kr="yoq" class="' + (kr === 'yoq' ? 'on' : '') + '">Krediti yo‘q</button><button type="button" data-kr="bor" class="' + (kr === 'bor' ? 'on' : '') + '">Krediti bor</button><button type="button" data-kr="" class="' + (!kr ? 'on' : '') + '">Bilmayman</button></div>' +
          '<div class="bz-g3" id="bzKrW"' + (kr === 'bor' ? '' : ' hidden') + '><label>Oylik to‘lov<input id="bzKrOy" inputmode="numeric" value="' + (t.kreditOylik ? son(t.kreditOylik) : '') + '" placeholder="0"></label>' +
            '<label>Qolgan oylar<input id="bzKrQ" inputmode="numeric" value="' + (t.kreditQolganOy || '') + '" placeholder="0"></label><label>Qolgan qarz<input id="bzKrS" inputmode="numeric" value="' + (t.kreditQoldiq ? son(t.kreditQoldiq) : '') + '" placeholder="0"></label></div></div>' +
        '<div class="bz-sec"><span class="bz-sec-n">' + ic('wallet') + 'Qanchaga olingan (tannarx)</span><div class="bz-g3">' +
          '<label>Olingan narxi<input id="bzOl" inputmode="numeric" value="' + (t.olinganNarx ? son(t.olinganNarx) : '') + '" placeholder="0"></label>' +
          '<label>Valyuta<select id="bzOlV"><option value="UZS">so‘m</option><option value="USD"' + (t.olinganValyuta === 'USD' ? ' selected' : '') + '>$</option></select></label>' +
          '<label>Sana<input id="bzOlS" type="date" value="' + esc(t.olinganSana || '') + '"></label></div>' +
          '<label class="bz-full">Qayerdan olingan<select id="bzManba"><option value="">— tanlang —</option>' + MANBA.map(m => '<option' + (t.manba === m ? ' selected' : '') + '>' + m + '</option>').join('') + '</select></label>' +
          '<div class="bz-foyda" id="bzFoyda"></div></div>' +
        '<div class="bz-sec"><span class="bz-sec-n">' + ic('edit') + 'Izoh</span><textarea id="bzIzoh" maxlength="400" rows="3" placeholder="Masalan: hujjatlari ofisda, egasi ishonchnoma bergan…">' + esc(t.izoh || '') + '</textarea></div>' +
        '</div>' : '') +
      '</div>' +
      (ruxsat('numbers') ? '<footer class="bz-dp-f"><div class="bz-xato2" id="bzX"></div><button type="button" class="bz-bek" data-bzyop>Bekor qilish</button><button type="button" class="bz-saq" id="bzSaq">' + ic('check') + 'Saqlash</button></footer>' : '') +
      '</aside>';
    ov.classList.toggle('yakka', !ruxsat('numbers')); ov.classList.add('on'); document.body.classList.add('bz-qulf');
    if(!ruxsat('numbers')) return;
    const pn = ov.firstChild;
    const nf = (id2) => Number(($('#' + id2, pn).value || '').replace(/\D/g, '')) || 0;
    const foyda = () => { const tn = nf('bzOl') * ($('#bzOlV', pn).value === 'USD' ? kurs() : 1), el = $('#bzFoyda', pn);
      if(!tn || !y.narx){ el.innerHTML = ''; return; } const f = y.narx - tn;
      el.innerHTML = 'Sotilsa foyda: <b class="' + (f < 0 ? 'bz-minus' : 'bz-plus') + '">' + (f > 0 ? '+' : '') + son(f) + ' so‘m</b> (' + Math.round(f / tn * 100) + '%)'; };
    $$('input[inputmode="numeric"]', pn).forEach(i => i.addEventListener('input', () => { const v = i.value.replace(/\D/g, ''); i.value = v ? son(v) : ''; foyda(); }));
    $('#bzOlV', pn).addEventListener('change', foyda); foyda();
    let krTan = kr;
    $('#bzKr', pn).addEventListener('click', (e) => { const b = e.target.closest('[data-kr]'); if(!b) return; krTan = b.dataset.kr; $$('[data-kr]', pn).forEach(x => x.classList.toggle('on', x === b)); $('#bzKrW', pn).hidden = krTan !== 'bor'; });
    $('#bzSaq', pn).addEventListener('click', async (e) => {
      const btn = e.currentTarget; btn.disabled = true; btn.textContent = 'Saqlanmoqda…';
      const v = { numberId: y.key, raqam: y.raq, egasi: $('#bzEgasi', pn).value, egasiTel: $('#bzEgasiTel', pn).value, tarif: $('#bzTarif', pn).value, tarifNarx: nf('bzTarifNarx'),
        kredit: krTan, kreditOylik: nf('bzKrOy'), kreditQolganOy: nf('bzKrQ'), kreditQoldiq: nf('bzKrS'), olinganNarx: nf('bzOl'), olinganValyuta: $('#bzOlV', pn).value,
        olinganSana: $('#bzOlS', pn).value, manba: $('#bzManba', pn).value, izoh: $('#bzIzoh', pn).value };
      try{ const d = await bazaCall('saqla', v); S.T[y.key] = d.tafsilot; toast(y.raq + ' — saqlandi'); yop(); chiz(); }
      catch(err){ $('#bzX', pn).textContent = err.message; btn.disabled = false; btn.innerHTML = ic('check') + 'Saqlash'; }
    });
  }
  function yop(){ const ov = $('#bzOv'); if(ov) ov.classList.remove('on'); document.body.classList.remove('bz-qulf'); S.ochiq = null; $$('.bz-row.sel').forEach(r => r.classList.remove('sel')); }

  /* boshqa qismga o'tish (va kerak bo'lsa — raqamni oldindan yozib qo'yish) */
  function oting(v, d9){
    const raq = d9 ? d9.slice(0, 2) + ' ' + d9.slice(2, 5) + ' ' + d9.slice(5, 7) + ' ' + d9.slice(7) : '';
    const yoz = (id, val) => setTimeout(() => { const i = document.getElementById(id); if(i && val){ i.value = val; i.dispatchEvent(new Event('input', { bubbles: true })); } }, 350);
    if(v === 'tolov' || v === '+tolov'){
      S.bolim = 'tolov'; bolimKor();
      if(v === '+tolov'){ setTimeout(() => { const b = $('#tlvAddBtn'); if(b) b.click(); }, 250); yoz('tlvNumber', raq); }
      else yoz('tlvSearch', d9);
      return;
    }
    if(v === 'shaxsiy' || v === '+shaxsiy'){
      S.bolim = 'shaxsiy'; bolimKor();
      if(v === '+shaxsiy'){ setTimeout(() => { const b = $('#pbAddNumberCard'); if(b) b.click(); }, 250); yoz('pbNumberInput', '+998 ' + raq); }
      else setTimeout(() => { const b = $('#pbViewNumbersCard'); if(b) b.click(); }, 250);
      return;
    }
    if(v === 'sotuv'){ const tb = document.querySelector('.tab[data-tab="numbers"]'); if(tb) tb.click(); yoz('numberSearchInput', d9); return; }
    if(v === '+sotuv'){ const tb = document.querySelector('.tab[data-tab="qoshish"]') || document.querySelector('.tab[data-tab="numbers"]'); if(tb) tb.click(); yoz('newNumber', raq); }
  }

  function bosish(e){
    const t = e.target;
    const b = t.closest('[data-bzb]'); if(b){ S.bolim = b.dataset.bzb; try{ localStorage.setItem('bz_bolim', S.bolim); }catch(_){} bolimKor(); return; }
    if(t.closest('#bzQoshB')){ const m = $('#bzQoshM'); m.hidden = !m.hidden; return; }
    const q = t.closest('[data-bzqosh]'); if(q){ $('#bzQoshM').hidden = true; oting('+' + q.dataset.bzqosh, ''); return; }
    const f = t.closest('[data-bzf]'); if(f && f.dataset.bzf){ S.f = f.dataset.bzf; chiz(); return; }
    const o = t.closest('[data-bzop]'); if(o){ S.op = o.dataset.bzop; chiz(); return; }
    const r = t.closest('[data-bzid]'); if(r){ oyna(r.dataset.bzid); return; }
    if(t.closest('#bzYangila')){ try{ if(typeof refreshNumbers === 'function') refreshNumbers(); }catch(_){} yukla(true); return; }
    if(t.closest('#bzCsv')){ csv(); return; }
  }
  function csv(){
    const q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const rows = [['Raqam','Operator','Sotuvda','Qo‘limizda','Kredit to‘lovi','Narx','Kimning nomida','Egasi tel','Tarif','Tarif/oy','Kredit','To‘lov/oy','Qolgan oy','Keyingi to‘lov','Tannarx','Foyda (so‘m)','Qayerdan','Turibdi (kun)','Izoh'].map(q).join(';')];
    filtrla().forEach(y => rows.push([y.raq, y.op, y.sotuvda ? 'ha' : y.band ? 'band' : '', y.qolimizda ? 'ha' : '', y.np ? 'ha' : '', Math.round(y.narx), y.egasi, y.t.egasiTel, y.tarif, y.tarifNarx,
      y.kredit === 'bor' ? 'bor' : y.kredit === 'yoq' ? 'yo‘q' : '', y.np ? y.tolovOylik : y.kOylik, y.kQolgan, y.keyingi, y.t.olinganNarx || '', y.foyda == null ? '' : Math.round(y.foyda), y.t.manba, y.kun, y.t.izoh].map(q).join(';')));
    const bl = new Blob(['\ufeff' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8' }), a = document.createElement('a');
    a.href = URL.createObjectURL(bl); a.download = 'raqamlar-bazasi.csv'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* "Baza raqam" tugmasi bosilganda — shu markaz */
  try{ if(typeof refreshBazaraqamPane === 'function'){ refreshBazaraqamPane = function(){ skelet(); bolimKor(); }; } }catch(e){}
  document.addEventListener('vip:numbers-cache', () => { const p = $('#paneBazaraqam'); if(p && p.classList.contains('active') && S.bolim === 'umumiy') chiz(); });
  /* eski bo'limlar ichida saqlangandan keyin umumiy ko'rinish yangilansin */
  ['tlvSave', 'pbAddNumberBtn'].forEach(id => document.addEventListener('click', (e) => { if(e.target.closest && e.target.closest('#' + id)) S.at = 0; }));
  window.BazaPanel = { yukla, chiz, bolimgaOt, _S: S };
})();
