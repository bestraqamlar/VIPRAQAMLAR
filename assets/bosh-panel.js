/* ==================================================================
   V309 — BOSHQARUV PANELI (jonli boshqaruv markazi)
   ------------------------------------------------------------------
   Kirilganda hamma narsa O'ZI yuklanadi va jonli yangilanadi:
     * buyurtmalar — Firestore onSnapshot (panel.js), har 2 s tekshiriladi
     * kredit — saqlangan nusxadan darhol, keyin serverdan (har 2 daqiqa)
     * kirim-chiqim — admin-moliya (har 60 s)
     * saytdagi tashrifchilar — har 20 s, vazifalar va auksion — har 60 s
   Faqat shu bo'lim ochiq va oyna faol bo'lganda so'rov yuboriladi.
   Kun chegarasi — Toshkent vaqti (UTC+5). Bugun ↔ kecha xuddi shu
   soatgacha solishtiriladi (aniq taqqoslash).
   ================================================================== */
(function(){
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const son = (n) => (n < 0 ? '−' : '') + Math.round(Math.abs(Number(n) || 0)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const qisqa = (n) => { n = Number(n) || 0; const a = Math.abs(n), z = n < 0 ? '−' : '';
    if(a >= 1e9) return z + (a / 1e9).toFixed(1).replace(/\.0$/, '') + ' mlrd';
    if(a >= 1e6) return z + (a / 1e6).toFixed(a >= 1e8 ? 0 : 1).replace(/\.0$/, '') + ' mln';
    if(a >= 1e3) return z + Math.round(a / 1e3) + ' ming';
    return z + Math.round(a); };
  const TZ = 5 * 3600000, KUN = 86400000;
  const p2 = (n) => String(n).padStart(2, '0');
  const tz = (ts) => new Date(Number(ts) + TZ);
  const kunBoshi = (ts) => { const d = tz(ts); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - TZ; };
  const soatM = (ts) => { const d = tz(ts); return p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()); };
  const HAFTA = ['Yakshanba','Dushanba','Seshanba','Chorshanba','Payshanba','Juma','Shanba'];
  const HQ = ['Ya','Du','Se','Ch','Pa','Ju','Sh'];
  const OYLAR = ['yanvar','fevral','mart','aprel','may','iyun','iyul','avgust','sentabr','oktabr','noyabr','dekabr'];
  const vaqt = (v) => { if(!v) return 0; if(typeof v === 'number') return v; if(v.toMillis) return v.toMillis(); if(v.seconds) return v.seconds * 1000; if(v._seconds) return v._seconds * 1000; const n = Date.parse(v); return isNaN(n) ? 0 : n; };
  const nisbiy = (ts) => { const d = Math.max(0, Date.now() - ts), m = Math.floor(d / 60000);
    if(m < 1) return 'hozirgina'; if(m < 60) return m + ' daq oldin'; const h = Math.floor(m / 60); if(h < 24) return h + ' soat oldin';
    const k = Math.floor(h / 24); return k === 1 ? 'kecha' : k + ' kun oldin'; };
  const foizM = (v) => v == null || !isFinite(v) ? '' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(Math.round(v)) + '%';
  const ruxsat = (k) => { try{ return typeof hasFeaturePerm === 'function' ? hasFeaturePerm(k) : true; }catch(e){ return true; } };
  const kamHarakat = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const IC = {
    cart:'<path d="M3 4h2l2.2 10.2a2 2 0 0 0 2 1.6h7.6a2 2 0 0 0 2-1.5L21 8H6"/><circle cx="10" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/>',
    check:'<path d="M20 6 9 17l-5-5"/>', down:'<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>', up:'<path d="M12 19V5"/><path d="m5 12 7-7 7 7"/>',
    bank:'<path d="M3 10h18L12 4z"/><path d="M5 10v8M9 10v8M15 10v8M19 10v8M3 20h18"/>', eye:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    refresh:'<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>', bolt:'<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    phone:'<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>', clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    alert:'<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>', box:'<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
    list:'<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3 6 1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2"/>', gavel:'<path d="m14 13-8.5 8.5a2.1 2.1 0 0 1-3-3L11 10"/><path d="m16 16 6-6M8 8l6-6M9 7l8 8M21 11l-8-8"/>',
    chart:'<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>', wallet:'<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z"/><circle cx="16" cy="14.5" r="1.3"/>',
    funnel:'<path d="M3 4h18l-7 8v6l-4 2v-8z"/>', pulse:'<path d="M3 12h4l3-8 4 16 3-8h4"/>', arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>'
  };
  const ic = (k) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + (IC[k] || '') + '</svg>';
  const OP_RANG = { Beeline:'#F5C400', Ucell:'#7B3FE4', Humans:'#E8862E', Mobiuz:'#E5303A', Uzmobile:'#1F7AE0', Perfektum:'#1FA75C' };

  const S = { tayyor: false, rejim: 'buyurtma', imzo: '', at: { kredit: 0, moliya: 0, vis: 0, vaz: 0, auk: 0 }, chizildi: 0,
    vaz: null, auk: null, kreditYuk: false, xato: {}, eski: {} };
  try{ const r = localStorage.getItem('bp_rejim'); if(r) S.rejim = r; }catch(e){}

  /* ---------- manbalar ---------- */
  const buyurtmalar = () => { try{ return Array.isArray(currentOrdersCache) ? currentOrdersCache : []; }catch(e){ return []; } };
  const raqamlar = () => { try{ return Array.isArray(currentNumbersCache) ? currentNumbersCache : []; }catch(e){ return []; } };
  function kreditlar(){
    try{ if(Array.isArray(currentCreditContracts) && currentCreditContracts.length) return currentCreditContracts; }catch(e){}
    try{ const k = typeof krdKeshdanOl === 'function' ? krdKeshdanOl() : null; if(k) return k.royxat; }catch(e){}
    return [];
  }
  const moliya = () => { try{ return window.MoliyaPanel && ruxsat('finance') ? window.MoliyaPanel.xulosa() : null; }catch(e){ return null; } };
  const kurs = () => { const m = moliya(); return (m && m.kurs) || 12000; };
  const narx = (o) => { const v = Number(o.price) || 0; return String(o.currency || '').toUpperCase() === 'USD' ? v * kurs() : v; };
  const sotuvVaqti = (o) => o.status === 'Yakunlandi' ? (Number(o.yakunlanganAt) || Number(o.statusAt) || 0) : 0;
  const summaP = (p, d) => { try{ return typeof crSumma === 'function' ? crSumma(p, d) : (Number(p.amount) || Number(d.monthlyPayment) || 0); }catch(e){ return 0; } };
  const usdmi = (d) => String((d && d.currency) || '').toUpperCase() === 'USD';
  const yopiq = (d) => d.contractStatus === 'cancelled' || d.contractStatus === 'completed' || d.contractStatus === 'archived' || (d.arxiv && d.arxiv.sabab && d.arxiv.sabab !== 'yopildi');

  /* ---------- hisob ---------- */
  function hisobla(){
    const now = Date.now(), bugun = kunBoshi(now), kecha = bugun - KUN, shuPaytKecha = now - KUN;
    const O = buyurtmalar(), N = raqamlar(), C = kreditlar(), M = moliya(), K = kurs();
    const ichida = (ts, a, b) => ts >= a && ts < b;
    const r = { now, bugun };
    /* buyurtmalar */
    r.bBugun = O.filter(o => ichida(Number(o.createdAtSort), bugun, now + 1)).length;
    r.bKecha = O.filter(o => ichida(Number(o.createdAtSort), kecha, shuPaytKecha + 1)).length;
    r.kutyapti = O.filter(o => typeof kutKutyaptimi === 'function' ? kutKutyaptimi(o) : (o.status || 'Yangi') === 'Yangi' && !o.firstContactAt);
    r.kutKech = r.kutyapti.filter(o => now - Number(o.createdAtSort) >= 5 * 60000);
    const sotuvlar = O.filter(o => sotuvVaqti(o));
    const sB = sotuvlar.filter(o => ichida(sotuvVaqti(o), bugun, now + 1)), sK = sotuvlar.filter(o => ichida(sotuvVaqti(o), kecha, shuPaytKecha + 1));
    r.sBugun = sB.length; r.sKecha = sK.length;
    r.sSumBugun = sB.reduce((a, o) => a + narx(o), 0); r.sSumKecha = sK.reduce((a, o) => a + narx(o), 0);
    /* 30 kunlik kunlik seriyalar */
    const kunlar = []; for(let i = 29; i >= 0; i--) kunlar.push(bugun - i * KUN);
    const idx = (ts) => { const i = Math.floor((ts - kunlar[0]) / KUN); return i >= 0 && i < 30 ? i : -1; };
    const z = () => new Array(30).fill(0);
    r.kunlar = kunlar;
    r.serB = z(); r.serS = z(); r.serSS = z(); r.serK = z(); r.serC = z(); r.serKr = z();
    O.forEach(o => { const i = idx(Number(o.createdAtSort)); if(i >= 0) r.serB[i]++; const t = sotuvVaqti(o); const j = idx(t); if(j >= 0){ r.serS[j]++; r.serSS[j] += narx(o); } });
    /* moliya */
    r.moliya = !!M;
    if(M){
      r.kirBugun = 0; r.chqBugun = 0; r.kirKecha = 0; r.chqKecha = 0;
      M.E.forEach(e => {
        const i = idx(e.ts); if(i >= 0){ if(e.type === 'income') r.serK[i] += e.eq; else r.serC[i] += e.eq; }
        if(ichida(e.ts, bugun, now + 1)){ if(e.type === 'income') r.kirBugun += e.eq; else r.chqBugun += e.eq; }
        else if(ichida(e.ts, kecha, shuPaytKecha + 1)){ if(e.type === 'income') r.kirKecha += e.eq; else r.chqKecha += e.eq; }
      });
      r.kassa = M.kassa; r.kassaAniq = M.kassaAniq;
    }
    /* kredit */
    r.kredit = C.length > 0 || ruxsat('credit');
    r.kTushBugun = 0; r.kTushKecha = 0; r.kKutBugun = []; r.kKech = { n: 0, sum: 0, muammo: 0 }; r.kFaol = 0; r.kQarz = 0; r.k7 = z().slice(0, 7); r.k7n = z().slice(0, 7);
    const lenta = [];
    C.forEach(d => {
      if(yopiq(d)) return;
      const k1 = usdmi(d) ? K : 1, pays = Array.isArray(d.payments) ? d.payments : [];
      let qarz = 0, kechS = 0, kechEng = 0;
      pays.forEach(p => {
        const s = summaP(p, d) * k1, due = vaqt(p.dueDate);
        if(p.status === 'paid'){
          const pt = vaqt(p.paidAt) || due;
          const i = idx(pt); if(i >= 0) r.serKr[i] += s;
          if(ichida(pt, bugun, now + 1)) r.kTushBugun += s; else if(ichida(pt, kecha, shuPaytKecha + 1)) r.kTushKecha += s;
          if(pt > now - 3 * KUN) lenta.push({ ts: pt, t: 'kredit', m: '<b>' + esc(d.customerName || 'Mijoz') + '</b> kredit to‘lovi', s: '+' + qisqa(s), cls: 'kir', tab: 'credit' });
        } else {
          qarz += s;
          if(due < bugun){ kechS += s; kechEng = kechEng ? Math.min(kechEng, due) : due; }
          else if(due < bugun + KUN) r.kKutBugun.push({ ism: d.customerName || 'Mijoz', raqam: d.number || '', tel: d.customerPhone || '', s, oy: p.month });
          const j = Math.floor((due - bugun) / KUN); if(j >= 0 && j < 7){ r.k7[j] += s; r.k7n[j]++; }
        }
      });
      if(qarz > 0){ r.kFaol++; r.kQarz += qarz; }
      if(kechS > 0){ r.kKech.n++; r.kKech.sum += kechS; if(now - kechEng >= 30 * KUN) r.kKech.muammo++; }
    });
    r.kKutBugunSum = r.kKutBugun.reduce((a, x) => a + x.s, 0);
    /* raqamlar */
    const sotuvda = N.filter(n => !n.sold && !n.reserved);
    r.nJami = N.length; r.nSotuvda = sotuvda.length; r.nVip = N.filter(n => n.tag === 'vip' || n.tier).length;
    r.nEski = sotuvda.filter(n => Number(n.addedAt) && now - Number(n.addedAt) >= 30 * KUN).length;
    r.nHafta = N.filter(n => (Number(n.addedAt) || Number(n.createdAtSort) || 0) >= now - 7 * KUN).length;
    const op = {}; sotuvda.forEach(n => { const k = n.operator || 'Boshqa'; op[k] = (op[k] || 0) + 1; });
    r.nOp = Object.keys(op).map(k => ({ k, v: op[k] })).sort((a, b) => b.v - a.v);
    /* voronka — 30 kun */
    const o30 = O.filter(o => Number(o.createdAtSort) >= now - 30 * KUN);
    r.v = { jami: o30.length, boglandi: o30.filter(o => o.firstContactAt || (o.status && o.status !== 'Yangi')).length,
      sotildi: o30.filter(o => o.status === 'Yakunlandi').length, bekor: o30.filter(o => o.status === 'Bekor qilindi').length };
    const jv = o30.filter(o => o.firstContactAt).map(o => o.firstContactAt - o.createdAtSort).filter(x => x >= 0);
    r.v.javob = jv.length ? jv.reduce((a, b) => a + b, 0) / jv.length : null;
    r.v.summa = o30.filter(o => o.status === 'Yakunlandi').reduce((a, o) => a + narx(o), 0);
    /* jonli lenta */
    O.slice(0, 40).forEach(o => {
      const t = Number(o.createdAtSort); if(t > now - 3 * KUN) lenta.push({ ts: t, t: 'buyurtma', m: 'Yangi buyurtma: <b>' + esc(o.number || '') + '</b>' + (o.name ? ' — ' + esc(o.name) : ''), s: o.price ? qisqa(narx(o)) : '', cls: 'yangi', tab: 'orders' });
      const st = sotuvVaqti(o); if(st > now - 3 * KUN) lenta.push({ ts: st, t: 'sotuv', m: 'Sotildi: <b>' + esc(o.number || '') + '</b>' + (o.yakunlaganIsm ? ' · ' + esc(o.yakunlaganIsm) : ''), s: o.price ? '+' + qisqa(narx(o)) : '', cls: 'kir', tab: 'orders' });
    });
    if(M) M.E.forEach(e => { if(e.src !== 'kredit' && e.ts > now - 3 * KUN) lenta.push({ ts: e.ts, t: e.type === 'income' ? 'kirim' : 'chiqim', m: (e.type === 'income' ? 'Kirim: ' : 'Rasxod: ') + '<b>' + esc(e.cat) + '</b>' + (e.izoh ? ' · ' + esc(e.izoh) : ''), s: (e.type === 'income' ? '+' : '−') + qisqa(e.eq), cls: e.type === 'income' ? 'kir' : 'chq', tab: 'moliya' }); });
    r.lenta = lenta.filter(x => x.ts <= now + 60000).sort((a, b) => b.ts - a.ts).slice(0, 14);
    return r;
  }

  /* ---------- chizish ---------- */
  function spark(vals, rang, h){
    const v = vals.map(Number); if(v.length < 2) return '';
    const W = 100, H = h || 30, mx = Math.max(...v), mn = Math.min(0, ...v), d = (mx - mn) || 1;
    const p = v.map((x, i) => [i / (v.length - 1) * W, 2 + (1 - (x - mn) / d) * (H - 4)]);
    const L = p.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' '), id = 'bpg' + Math.random().toString(36).slice(2, 7), o = p[p.length - 1];
    return '<svg class="bp-spk" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + rang + '" stop-opacity=".3"/><stop offset="1" stop-color="' + rang + '" stop-opacity="0"/></linearGradient></defs>' +
      '<path d="' + L + ' L' + W + ' ' + H + ' L0 ' + H + 'Z" fill="url(#' + id + ')"/><path d="' + L + '" fill="none" stroke="' + rang + '" stroke-width="1.8" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>' +
      '<circle cx="' + o[0] + '" cy="' + o[1] + '" r="2.4" fill="' + rang + '"/></svg>';
  }
  const cnt = (v, k, pul) => '<span class="bp-cnt" data-v="' + Math.round(v) + '" data-k="' + k + '"' + (pul ? ' data-p="1"' : '') + '>' + (pul ? qisqa(v) : son(v)) + '</span>';
  function sanash(root){
    $$('.bp-cnt', root).forEach(el => {
      const v = Number(el.dataset.v) || 0, k = el.dataset.k, pul = el.dataset.p === '1', f = (x) => pul ? qisqa(x) : son(x);
      const e = S.eski[k] != null ? S.eski[k] : 0; S.eski[k] = v;
      if(kamHarakat || e === v){ el.textContent = f(v); return; }
      el.classList.add('bp-yangi'); setTimeout(() => el.classList.remove('bp-yangi'), 1200);
      const t0 = performance.now(), dur = 800;
      const q = (t) => { const a = Math.min(1, (t - t0) / dur), x = 1 - Math.pow(1 - a, 4); if(!el.isConnected) return; el.textContent = f(e + (v - e) * x); if(a < 1) requestAnimationFrame(q); };
      requestAnimationFrame(q);
    });
  }
  const delta = (b, k, yax) => { if(!k && !b) return '<em class="bp-d n">kecha ham 0</em>'; const d = k ? (b - k) / k * 100 : 100;
    const cls = Math.abs(d) < 1 ? 'n' : ((d > 0) === (yax !== false) ? 'y' : 'q');
    return '<em class="bp-d ' + cls + '">' + (d > 0 ? '▲ ' : d < 0 ? '▼ ' : '') + (k ? foizM(d).replace(/^[+−]/, '') : 'yangi') + '</em><small class="bp-dk">kecha shu paytgacha: ' + (typeof k === 'number' && k > 999 ? qisqa(k) : son(k)) + '</small>'; };

  function skelet(){
    const p = $('#paneDashboard'); if(!p) return null;
    if(p.querySelector('.bp')) return p;
    const w = document.createElement('div'); w.className = 'bp';
    w.innerHTML =
      '<header class="bp-hero"><div class="bp-hero-l"><span class="bp-salom" id="bpSalom"></span><h2 id="bpSana"></h2></div>' +
        '<div class="bp-hero-r"><span class="bp-jonli" id="bpJonli"><i></i><b>Jonli</b><span id="bpVaqt">yuklanmoqda…</span></span>' +
        '<span class="bp-sayt" id="bpSayt" title="Hozir saytda">' + ic('eye') + '<b id="bpSaytN">0</b><span>saytda</span></span>' +
        '<button type="button" class="bp-btn" id="bpYangila" aria-label="Yangilash" title="Hammasini yangilash">' + ic('refresh') + '</button></div></header>' +
      '<section class="bp-bugun" id="bpBugun"></section>' +
      '<section class="bp-diqqat" id="bpDiqqat"></section>' +
      '<section class="bp-g2"><div class="bp-card bp-grafik" id="bpGrafik"></div><div class="bp-card" id="bpKredit"></div></section>' +
      '<section class="bp-g3"><div class="bp-card" id="bpVoronka"></div><div class="bp-card" id="bpLenta"></div><div class="bp-card" id="bpOmbor"></div></section>' +
      '<section id="bpAdminJoy"></section>';
    p.insertBefore(w, p.firstChild);
    p.classList.add('bp-on'); document.body.classList.add('bp-faol');
    const ad = $('#dashAdminCard'); if(ad) $('#bpAdminJoy').appendChild(ad);
    w.addEventListener('click', bosish);
    return p;
  }

  function bosish(e){
    const t = e.target;
    if(t.closest('#bpYangila')){ yangila(true); return; }
    const r = t.closest('[data-bprejim]'); if(r){ S.rejim = r.dataset.bprejim; try{ localStorage.setItem('bp_rejim', S.rejim); }catch(_){} grafikChiz(S.r); return; }
    const tb = t.closest('[data-bptab]'); if(tb){ const x = document.querySelector('.tab[data-tab="' + tb.dataset.bptab + '"]'); if(x) x.click(); return; }
  }

  function chiz(){
    const p = skelet(); if(!p) return;
    const r = hisobla(); S.r = r; S.chizildi = Date.now();
    const d = tz(r.now), soat = d.getUTCHours();
    const ism = String(window.CURRENT_ADMIN_NAME || '').split(/[\s@]/)[0];
    $('#bpSalom').textContent = (soat < 5 ? 'Xayrli tun' : soat < 11 ? 'Xayrli tong' : soat < 17 ? 'Xayrli kun' : soat < 22 ? 'Xayrli kech' : 'Xayrli tun') + (ism ? ', ' + ism : '') + ' 👋';
    $('#bpSana').textContent = HAFTA[d.getUTCDay()] + ', ' + d.getUTCDate() + '-' + OYLAR[d.getUTCMonth()];
    bugunChiz(r); diqqatChiz(r); grafikChiz(r); kreditChiz(r); voronkaChiz(r); lentaChiz(r); omborChiz(r);
    sanash($('.bp'));
    vaqtYoz();
  }

  function bugunChiz(r){
    const T = [];
    if(ruxsat('orders')){
      T.push({ cls: 'b', ikon: 'cart', nom: 'Buyurtmalar', v: cnt(r.bBugun, 'bb'), u: 'ta', d: delta(r.bBugun, r.bKecha), spk: r.serB, rang: '#4F7DFF', tab: 'orders',
        sub: r.kutyapti.length ? '<span class="bp-ogoh">' + r.kutyapti.length + ' tasi javob kutmoqda</span>' : 'hammasiga javob berilgan ✓' });
      T.push({ cls: 'g', ikon: 'check', nom: 'Sotuvlar', v: cnt(r.sBugun, 'sb'), u: 'ta', d: delta(r.sSumBugun, r.sSumKecha), spk: r.serSS, rang: '#22C58B', tab: 'orders',
        sub: 'summa: <b>' + qisqa(r.sSumBugun) + '</b> so‘m' });
    }
    if(r.moliya){
      T.push({ cls: 'k', ikon: 'down', nom: 'Kirim', v: cnt(r.kirBugun, 'kb', true), u: 'so‘m', d: delta(r.kirBugun, r.kirKecha), spk: r.serK, rang: '#12B886', tab: 'moliya',
        sub: 'kassada: <b>' + qisqa(r.kassa) + '</b>' + (r.kassaAniq ? '' : ' <i class="bp-taxm">taxminiy</i>') });
      T.push({ cls: 'r', ikon: 'up', nom: 'Rasxod', v: cnt(r.chqBugun, 'cb', true), u: 'so‘m', d: delta(r.chqBugun, r.chqKecha, false), spk: r.serC, rang: '#F04E5E', tab: 'moliya',
        sub: 'bugun qoldi: <b class="' + (r.kirBugun - r.chqBugun < 0 ? 'bp-minus' : 'bp-plus') + '">' + (r.kirBugun - r.chqBugun > 0 ? '+' : '') + qisqa(r.kirBugun - r.chqBugun) + '</b>' });
    }
    if(r.kredit && ruxsat('credit')){
      T.push({ cls: 'v', ikon: 'bank', nom: 'Kredit to‘lovlari', v: cnt(r.kTushBugun, 'kt', true), u: 'so‘m', d: delta(r.kTushBugun, r.kTushKecha), spk: r.serKr, rang: '#9B7BFF', tab: 'credit',
        sub: r.kKutBugun.length ? 'bugun yana kutilmoqda: <b>' + qisqa(r.kKutBugunSum) + '</b> (' + r.kKutBugun.length + ' ta)' : 'bugun boshqa to‘lov yo‘q' });
    }
    $('#bpBugun').innerHTML = '<div class="bp-sec-h"><h3>Bugun</h3><span>kechaning xuddi shu vaqtiga nisbatan</span></div><div class="bp-tiles">' +
      T.map((x, i) => '<button type="button" class="bp-tile bp-' + x.cls + '" data-bptab="' + x.tab + '" style="--i:' + i + '">' +
        '<span class="bp-tile-h"><span class="bp-ic">' + ic(x.ikon) + '</span><span class="bp-tile-n">' + x.nom + '</span>' + x.d.split('<small')[0] + '</span>' +
        '<span class="bp-tile-v"><b>' + x.v + '</b><small>' + x.u + '</small></span>' +
        '<span class="bp-tile-s">' + spark(x.spk, x.rang, 28) + '</span>' +
        '<span class="bp-tile-f">' + x.sub + '</span><span class="bp-tile-k">' + (x.d.match(/<small class="bp-dk">(.*?)<\/small>/) || ['', ''])[1] + '</span></button>').join('') + '</div>';
  }

  function diqqatChiz(r){
    const D = [];
    if(ruxsat('orders') && r.kutyapti.length) D.push({ dar: r.kutKech.length ? 'q' : 'a', ikon: 'phone', n: r.kutyapti.length, m: 'buyurtma javob kutmoqda', s: r.kutKech.length ? r.kutKech.length + ' tasi 5 daqiqadan oshdi — hoziroq qo‘ng‘iroq qiling' : 'tezroq bog‘laning', tab: 'orders' });
    if(ruxsat('credit') && r.kKutBugun.length) D.push({ dar: 'a', ikon: 'bank', n: r.kKutBugun.length, m: 'mijoz bugun to‘lashi kerak', s: qisqa(r.kKutBugunSum) + ' so‘m · ' + r.kKutBugun.slice(0, 3).map(x => esc(x.ism)).join(', '), tab: 'credit' });
    if(ruxsat('credit') && r.kKech.n) D.push({ dar: 'q', ikon: 'alert', n: r.kKech.n, m: 'shartnomada kechikkan to‘lov', s: qisqa(r.kKech.sum) + ' so‘m' + (r.kKech.muammo ? ' · ' + r.kKech.muammo + ' tasi 30+ kun' : ''), tab: 'undiruv' });
    if(S.vaz && S.vaz.length) D.push({ dar: S.vaz.some(v => v.dueAt && v.dueAt < Date.now()) ? 'q' : 'b', ikon: 'list', n: S.vaz.length, m: 'faol vazifa', s: esc(S.vaz[0].text || '').slice(0, 60), tab: 'vazifalar' });
    if(S.auk && S.auk.jonli) D.push({ dar: 'b', ikon: 'gavel', n: S.auk.jonli, m: 'jonli auksion loti', s: S.auk.ishtirokchi + ' ishtirokchi · ' + S.auk.stavka + ' stavka' + (S.auk.onlayn ? ' · ' + S.auk.onlayn + ' kishi kuzatmoqda' : ''), tab: 'auksion' });
    if(ruxsat('numbers') && r.nEski) D.push({ dar: 'b', ikon: 'box', n: r.nEski, m: 'raqam 30+ kundan beri sotilmagan', s: 'narxini ko‘rib chiqing yoki aksiyaga qo‘ying', tab: 'numbers' });
    $('#bpDiqqat').innerHTML = '<div class="bp-sec-h"><h3>' + (D.length ? 'Diqqat talab qiladi' : 'Hammasi joyida') + '</h3><span>' + (D.length ? 'bosing — kerakli bo‘limga o‘tadi' : 'shoshilinch ish yo‘q ✓') + '</span></div>' +
      (D.length ? '<div class="bp-dq">' + D.map(x => '<button type="button" class="bp-dqi ' + x.dar + '" data-bptab="' + x.tab + '"><span class="bp-dq-i">' + ic(x.ikon) + '</span>' +
        '<span class="bp-dq-m"><b><i>' + x.n + '</i> ' + x.m + '</b><small>' + x.s + '</small></span><span class="bp-dq-a">' + ic('arrow') + '</span></button>').join('') + '</div>' : '');
  }

  function grafikChiz(r){
    const el = $('#bpGrafik'); if(!el || !r) return;
    const R = [['buyurtma', 'Buyurtmalar', ruxsat('orders')], ['sotuv', 'Sotuv summasi', ruxsat('orders')], ['pul', 'Kirim / rasxod', r.moliya]].filter(x => x[2]);
    if(!R.length){ el.hidden = true; return; }
    if(!R.some(x => x[0] === S.rejim)) S.rejim = R[0][0];
    let A, B, nomA, nomB, pul = false;
    if(S.rejim === 'buyurtma'){ A = r.serB; B = r.serS; nomA = 'Buyurtma'; nomB = 'Sotildi'; }
    else if(S.rejim === 'sotuv'){ A = r.serSS; B = null; nomA = 'Sotuv'; pul = true; }
    else { A = r.serK; B = r.serC; nomA = 'Kirim'; nomB = 'Rasxod'; pul = true; }
    const W = Math.max(300, el.clientWidth - 40 || 700), H = W < 500 ? 190 : 290, pl = pul ? 46 : 30, pb = 26, pt = 10;
    const mx = Math.max(1, ...A, ...(B || [0])) * 1.12, gw = (W - pl - 6) / 30, bw = Math.max(3, Math.min(B ? 9 : 16, gw * (B ? .36 : .62)));
    const y = (v) => pt + (1 - v / mx) * (H - pt - pb);
    let g = ''; for(let i = 0; i <= 3; i++){ const v = mx / 1.12 * i / 3, yy = y(v); g += '<line x1="' + pl + '" x2="' + W + '" y1="' + yy + '" y2="' + yy + '" class="bp-gl"/><text x="' + (pl - 6) + '" y="' + (yy + 4) + '" text-anchor="end" class="bp-gt">' + (pul ? qisqa(v) : Math.round(v)) + '</text>'; }
    const ort = A.reduce((a, b) => a + b, 0) / 30;
    const ustB = (x, yt, w, h) => { if(h <= .5) return ''; const rr = Math.min(w / 2, 4, h); return 'M' + x + ' ' + (yt + h) + 'V' + (yt + rr) + 'Q' + x + ' ' + yt + ' ' + (x + rr) + ' ' + yt + 'H' + (x + w - rr) + 'Q' + (x + w) + ' ' + yt + ' ' + (x + w) + ' ' + (yt + rr) + 'V' + (yt + h) + 'Z'; };
    let bars = '';
    r.kunlar.forEach((k, i) => {
      const cx = pl + gw * i + gw / 2, y0 = y(0), bugunmi = i === 29, dd = tz(k);
      bars += '<g class="bp-gc' + (bugunmi ? ' bugun' : '') + (dd.getUTCDay() === 0 ? ' yak' : '') + '" data-gi="' + i + '"><rect class="bp-ghit" x="' + (pl + gw * i) + '" y="' + pt + '" width="' + gw + '" height="' + (H - pt - pb) + '" rx="5"/>' +
        (B ? '<path class="bp-ga" d="' + ustB(cx - bw - 1, y(A[i]), bw, y0 - y(A[i])) + '"/><path class="bp-gb" d="' + ustB(cx + 1, y(B[i]), bw, y0 - y(B[i])) + '"/>'
           : '<path class="bp-ga" d="' + ustB(cx - bw / 2, y(A[i]), bw, y0 - y(A[i])) + '"/>') +
        (((i % (W < 500 ? 5 : 3) === 2 && i < (W < 500 ? 26 : 28)) || bugunmi) ? '<text x="' + cx + '" y="' + (H - 8) + '" text-anchor="middle" class="bp-gt">' + (bugunmi ? 'Bugun' : dd.getUTCDate() + '.' + p2(dd.getUTCMonth() + 1)) + '</text>' : '') + '</g>';
    });
    const sA = A.reduce((a, b) => a + b, 0), sB = B ? B.reduce((a, b) => a + b, 0) : 0;
    const engI = A.indexOf(Math.max(...A)), engD = tz(r.kunlar[engI]);
    const f = (v) => pul ? qisqa(v) : son(v);
    el.innerHTML = '<div class="bp-sec-h"><h3>' + ic('chart') + '30 kunlik dinamika</h3><div class="bp-seg">' + R.map(x => '<button type="button" data-bprejim="' + x[0] + '" class="' + (x[0] === S.rejim ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</div></div>' +
      '<div class="bp-gx"><div><span>' + nomA + ' · 30 kun</span><b>' + f(sA) + '</b></div>' + (B ? '<div><span>' + nomB + ' · 30 kun</span><b>' + f(sB) + '</b></div>' : '') +
        '<div><span>Kuniga o‘rtacha</span><b>' + f(ort) + '</b></div><div><span>Eng yaxshi kun</span><b>' + (Math.max(...A) ? engD.getUTCDate() + '-' + OYLAR[engD.getUTCMonth()].slice(0, 3) + ' · ' + f(A[engI]) : '—') + '</b></div></div>' +
      '<div class="bp-chart"><svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" class="' + (S.rejim === 'pul' ? 'pul' : S.rejim) + '">' + g +
        (ort ? '<line x1="' + pl + '" x2="' + W + '" y1="' + y(ort) + '" y2="' + y(ort) + '" class="bp-gort"/><text x="' + (pl + 4) + '" y="' + (y(ort) - 5) + '" text-anchor="start" class="bp-gt bp-gort-t">o‘rtacha ' + (pul ? qisqa(ort) : (Math.round(ort * 10) / 10)) + '</text>' : '') + bars + '</svg>' +
        '<div class="bp-tip" id="bpTip" hidden></div></div>' +
      '<div class="bp-leg"><span class="a">' + nomA + '</span>' + (B ? '<span class="b">' + nomB + '</span>' : '') + '<span class="o">o‘rtacha</span></div>';
    const tip = $('#bpTip', el), svg = el.querySelector('svg');
    const kor = (i) => { const dd = tz(r.kunlar[i]); tip.hidden = false;
      tip.innerHTML = '<b>' + (i === 29 ? 'Bugun' : HQ[dd.getUTCDay()] + ', ' + dd.getUTCDate() + '-' + OYLAR[dd.getUTCMonth()]) + '</b><span class="a">' + nomA + ' <i>' + f(A[i]) + '</i></span>' + (B ? '<span class="b">' + nomB + ' <i>' + f(B[i]) + '</i></span>' : '') +
        (S.rejim === 'buyurtma' && A[i] ? '<span>Konversiya <i>' + Math.round(B[i] / A[i] * 100) + '%</i></span>' : '') + (S.rejim === 'pul' ? '<span>Qoldi <i>' + qisqa(A[i] - B[i]) + '</i></span>' : '');
      const rc = svg.getBoundingClientRect(), x = (pl + gw * i + gw / 2) / W * rc.width; tip.style.left = Math.max(70, Math.min(rc.width - 70, x)) + 'px';
      $$('.bp-gc', el).forEach((c, j) => c.classList.toggle('on', j === i)); };
    $$('.bp-gc', el).forEach(c => { c.addEventListener('mouseenter', () => kor(+c.dataset.gi)); c.addEventListener('click', () => kor(+c.dataset.gi)); });
    el.querySelector('.bp-chart').addEventListener('mouseleave', () => { tip.hidden = true; $$('.bp-gc', el).forEach(c => c.classList.remove('on')); });
  }

  function kreditChiz(r){
    const el = $('#bpKredit'); if(!el) return;
    if(!ruxsat('credit')){ el.hidden = true; return; }
    const mx = Math.max(1, ...r.k7);
    el.innerHTML = '<div class="bp-sec-h"><h3>' + ic('bank') + 'Kredit — bugun va 7 kun</h3>' + (S.kreditYuk ? '<span class="bp-yuk">yangilanmoqda…</span>' : '<a href="#" class="bp-link" data-bptab="credit">Kredit →</a>') + '</div>' +
      '<div class="bp-kr-top"><div><span>Bugun tushdi</span><b class="bp-plus">' + cnt(r.kTushBugun, 'kt2', true) + '</b></div><div><span>Bugun kutilmoqda</span><b>' + cnt(r.kKutBugunSum, 'kk2', true) + '</b></div>' +
        '<div><span>Kechikkan</span><b class="' + (r.kKech.sum ? 'bp-minus' : '') + '">' + cnt(r.kKech.sum, 'kq2', true) + '</b></div><div><span>Faol · qolgan qarz</span><b>' + r.kFaol + ' · ' + qisqa(r.kQarz) + '</b></div></div>' +
      '<div class="bp-k7">' + r.k7.map((v, i) => { const dd = tz(r.bugun + i * KUN); return '<div class="' + (i === 0 ? 'bugun' : '') + '"><b>' + (v ? qisqa(v) : '—') + '</b><i><em style="height:' + Math.max(v ? 8 : 0, v / mx * 100) + '%"></em></i><span>' + (i === 0 ? 'Bugun' : HQ[dd.getUTCDay()]) + '</span><small>' + (r.k7n[i] ? r.k7n[i] + ' ta' : '') + '</small></div>'; }).join('') + '</div>' +
      '<div class="bp-kr-l"><span class="bp-mini-h">Bugun to‘lashi kerak</span>' + (r.kKutBugun.length ? r.kKutBugun.slice(0, 5).map(x => '<div class="bp-kr-q"><span class="bp-av">' + esc((x.ism || '?').trim().slice(0, 1).toUpperCase()) + '</span><span><b>' + esc(x.ism) + '</b><small>' + esc(x.raqam) + (x.oy ? ' · ' + x.oy + '-oy' : '') + '</small></span><b>' + qisqa(x.s) + '</b>' +
        (x.tel ? '<a class="bp-tel" href="tel:' + esc(String(x.tel).replace(/[^\d+]/g, '')) + '" title="Qo‘ng‘iroq">' + ic('phone') + '</a>' : '') + '</div>').join('') + (r.kKutBugun.length > 5 ? '<small class="bp-more">+ yana ' + (r.kKutBugun.length - 5) + ' ta</small>' : '')
        : '<div class="bp-bosh">Bugun to‘lov muddati yo‘q ✓</div>') + '</div>' +
      (!kreditlar().length ? '<div class="bp-bosh">' + (S.kreditYuk ? 'Kredit ma’lumoti yuklanmoqda…' : 'Shartnomalar yo‘q') + '</div>' : '');
  }

  function voronkaChiz(r){
    const el = $('#bpVoronka'); if(!el) return;
    if(!ruxsat('orders')){ el.hidden = true; return; }
    const v = r.v, q = [['Buyurtma keldi', v.jami, '#4F7DFF'], ['Bog‘lanildi', v.boglandi, '#9B7BFF'], ['Sotildi', v.sotildi, '#22C58B']];
    const kd = (ms) => ms == null ? '—' : ms < 60000 ? Math.round(ms / 1000) + ' s' : ms < 3600000 ? Math.round(ms / 60000) + ' daq' : (ms / 3600000).toFixed(1) + ' soat';
    el.innerHTML = '<div class="bp-sec-h"><h3>' + ic('funnel') + 'Sotuv voronkasi</h3><span>30 kun</span></div>' +
      '<div class="bp-vr">' + q.map((x, i) => { const f = v.jami ? x[1] / v.jami * 100 : 0, oldin = i ? q[i - 1][1] : 0;
        return '<div class="bp-vq" style="--c:' + x[2] + ';--f:' + Math.max(f, x[1] ? 6 : 0).toFixed(1) + '%"><span>' + x[0] + '</span><i><em></em></i><b>' + x[1] + '</b>' + (i ? '<small>' + (oldin ? Math.round(x[1] / oldin * 100) : 0) + '%</small>' : '<small></small>') + '</div>'; }).join('') + '</div>' +
      '<div class="bp-vx"><div><span>Konversiya</span><b class="bp-plus">' + (v.jami ? Math.round(v.sotildi / v.jami * 100) : 0) + '%</b></div><div><span>O‘rt. javob</span><b class="' + (v.javob > 5 * 60000 ? 'bp-minus' : '') + '">' + kd(v.javob) + '</b></div>' +
        '<div><span>Bekor</span><b>' + v.bekor + '</b></div><div><span>Sotuv summasi</span><b>' + qisqa(v.summa) + '</b></div></div>';
  }

  function lentaChiz(r){
    const el = $('#bpLenta'); if(!el) return;
    const IK = { buyurtma: 'cart', sotuv: 'check', kredit: 'bank', kirim: 'down', chiqim: 'up' };
    el.innerHTML = '<div class="bp-sec-h"><h3>' + ic('pulse') + 'Jonli lenta</h3><span>oxirgi 3 kun</span></div>' +
      (r.lenta.length ? '<div class="bp-ln">' + r.lenta.map(x => '<button type="button" class="bp-lq ' + x.cls + (Date.now() - x.ts < 10 * 60000 ? ' yangi' : '') + '" data-bptab="' + x.tab + '"><span class="bp-lq-i">' + ic(IK[x.t]) + '</span><span class="bp-lq-m">' + x.m + '<small>' + soatM(x.ts) + ' · ' + nisbiy(x.ts) + '</small></span>' + (x.s ? '<b>' + x.s + '</b>' : '') + '</button>').join('') + '</div>'
        : '<div class="bp-bosh">Hozircha harakat yo‘q</div>');
  }

  function omborChiz(r){
    const el = $('#bpOmbor'); if(!el) return;
    if(!ruxsat('numbers')){ el.hidden = true; return; }
    const mx = Math.max(1, ...r.nOp.map(x => x.v));
    el.innerHTML = '<div class="bp-sec-h"><h3>' + ic('box') + 'Raqamlar ombori</h3><a href="#" class="bp-link" data-bptab="numbers">Raqamlar →</a></div>' +
      '<div class="bp-om-top"><div><b>' + cnt(r.nSotuvda, 'ns') + '</b><span>sotuvda</span></div><div><b>' + r.nVip + '</b><span>VIP</span></div><div><b>' + r.nHafta + '</b><span>7 kunda qo‘shildi</span></div><div><b class="' + (r.nEski ? 'bp-ogoh-t' : '') + '">' + r.nEski + '</b><span>30+ kun turibdi</span></div></div>' +
      '<div class="bp-op">' + (r.nOp.length ? r.nOp.slice(0, 6).map(x => '<div style="--c:' + (OP_RANG[x.k] || '#8E9BB0') + ';--f:' + (x.v / mx * 100).toFixed(1) + '%"><span><i></i>' + esc(x.k) + '</span><em><u></u></em><b>' + x.v + '</b></div>').join('') : '<div class="bp-bosh">' + (r.nJami ? '' : 'Raqamlar yuklanmoqda…') + '</div>') + '</div>';
  }

  function vaqtYoz(){
    const el = $('#bpVaqt'); if(!el) return;
    const s = Math.round((Date.now() - (S.yangilandi || S.chizildi)) / 1000);
    el.textContent = s < 5 ? 'hozir yangilandi' : s < 60 ? s + ' s oldin' : Math.floor(s / 60) + ' daq oldin';
    const n = document.getElementById('liveVisitors'), b = $('#bpSaytN');
    if(n && b && b.textContent !== n.textContent){ b.textContent = n.textContent; b.parentElement.classList.add('bp-yangi'); setTimeout(() => b.parentElement.classList.remove('bp-yangi'), 1000); }
  }

  /* ---------- ma'lumot yuklash (avtomatik, parallel) ---------- */
  async function kreditYukla(){
    if(!ruxsat('credit') || typeof creCall !== 'function') return;
    S.kreditYuk = true;
    try{
      const d = await creCall('list', {});
      try{ currentCreditContracts = d.contracts || []; }catch(e){}
      try{ if(typeof krdKeshgaYoz === 'function') krdKeshgaYoz(d.contracts || []); }catch(e){}
      S.at.kredit = Date.now(); S.xato.kredit = '';
    }catch(e){ S.xato.kredit = e.message; }
    finally{ S.kreditYuk = false; }
  }
  async function moliyaYukla(){
    if(!ruxsat('finance') || !window.MoliyaPanel || !window.MoliyaPanel.malumot) return;
    try{ await window.MoliyaPanel.malumot(55000); S.at.moliya = Date.now(); }catch(e){ S.xato.moliya = e.message; }
  }
  async function vazYukla(){
    if(!ruxsat('vazifalar') || typeof db === 'undefined') return;
    try{ const sn = await db.collection('admin_tasks').where('completed', '==', false).limit(30).get(); S.vaz = sn.docs.map(x => x.data()).sort((a, b) => (a.dueAt || 9e15) - (b.dueAt || 9e15)); S.at.vaz = Date.now(); }catch(e){}
  }
  async function aukYukla(){
    if(!ruxsat('numbers')) return;
    try{ const res = await fetch('/.netlify/functions/auksion?r=royxat', { cache: 'no-store' }); const d = await res.json(); if(d && d.stat) S.auk = d.stat; S.at.auk = Date.now(); }catch(e){}
  }
  function visYukla(){ try{ if(typeof updateVisitorStats === 'function') updateVisitorStats(); S.at.vis = Date.now(); }catch(e){} }

  async function yangila(majbur){
    if(!faolmi()) return;
    const now = Date.now(), ish = [];
    const btn = $('#bpYangila'); if(majbur && btn) btn.classList.add('ayl');
    if(majbur || now - S.at.kredit > 120000) ish.push(kreditYukla());
    if(majbur || now - S.at.moliya > 60000) ish.push(moliyaYukla());
    if(majbur || now - S.at.vaz > 60000) ish.push(vazYukla());
    if(majbur || now - S.at.auk > 60000) ish.push(aukYukla());
    if(majbur || now - S.at.vis > 20000) visYukla();
    if(majbur && ruxsat('numbers') && typeof refreshNumbers === 'function') ish.push(Promise.resolve().then(() => refreshNumbers()).catch(() => {}));
    if(ish.length){ chiz(); await Promise.allSettled(ish); }
    S.yangilandi = Date.now(); chiz();
    if(btn) btn.classList.remove('ayl');
  }
  const faolmi = () => { const p = $('#paneDashboard'); return !!(p && p.classList.contains('active') && !document.hidden && window.firebase && firebase.auth().currentUser); };
  /* buyurtmalar o'zgarganini arzon "imzo" orqali bilib olamiz */
  function imzo(){
    const O = buyurtmalar(), C = kreditlar(), m = window.MoliyaPanel && window.MoliyaPanel._S && window.MoliyaPanel._S.at;
    return O.length + ':' + (O[0] ? O[0].id + (O[0].status || '') : '') + ':' + O.slice(0, 30).map(o => (o.status || '').slice(0, 2) + (o.firstContactAt ? 1 : 0)).join('') + ':' + C.length + ':' + (m || 0) + ':' + raqamlar().length + ':' + (S.vaz ? S.vaz.length : '') + ':' + (S.auk ? S.auk.stavka : '');
  }
  setInterval(() => {
    if(!faolmi()) return;
    const im = imzo();
    if(im !== S.imzo){ S.imzo = im; S.yangilandi = Date.now(); chiz(); }
    else vaqtYoz();
  }, 2000);
  setInterval(() => { if(faolmi()) yangila(false); }, 20000);
  /* kun almashganda (yarim tun) — qayta chizish */
  setInterval(() => { if(faolmi() && S.r && kunBoshi(Date.now()) !== S.r.bugun) chiz(); }, 60000);
  document.addEventListener('visibilitychange', () => { if(!document.hidden && faolmi()) yangila(false); });
  document.addEventListener('vip:numbers-cache', () => { if(faolmi()) chiz(); });

  function boshla(){
    S.tayyor = true;
    if(skelet()) chiz();
    yangila(false);
  }
  /* bo'limga qaytilganda — darhol yangilash */
  document.addEventListener('click', (e) => { const t = e.target.closest && e.target.closest('.tab[data-tab="dashboard"]'); if(t) setTimeout(() => yangila(false), 50); });
  /* panel ochilishini kutamiz (login + 2FA tugagach) */
  (function kut(){
    if(window.firebase && firebase.auth && firebase.auth().currentUser && window.__WHOAMI && document.getElementById('paneDashboard')){ boshla(); return; }
    setTimeout(kut, 400);
  })();
  let rzT = 0, rzW = innerWidth; window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { if(Math.abs(innerWidth - rzW) < 20) return; rzW = innerWidth; if(faolmi() && S.r) grafikChiz(S.r); }, 250); });
  window.BoshPanel = { yangila, chiz, _S: S };
})();
