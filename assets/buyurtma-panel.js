/* ==================================================================
   V310 — BUYURTMALAR MARKAZI (CRM uslubi)
   ------------------------------------------------------------------
   Ma'lumot — currentOrdersCache (Firestore onSnapshot, jonli).
   Holat o'zgartirish — window.buyurtmaHolat (panel.js, bitta joyda).
   Ko'rinishlar: Ro'yxat (kunlar bo'yicha) va Kanban (sudrab o'tkazish).
   Buyurtma bosilsa — o'ng tomonda batafsil oyna: mijoz, to'lov, holat
   bosqichlari, vaqt chizig'i (kim, qachon) va admin izohlari.
   Eski ro'yxat (renderAdminOrders) shu modulga yo'naltiriladi —
   status filtri ham umumiy (orderStatusFilter), ya'ni "5 daqiqa"
   banneri va boshqa havolalar avvalgidek ishlaydi.
   ================================================================== */
(function(){
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const son = (n) => (n < 0 ? '−' : '') + Math.round(Math.abs(Number(n) || 0)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const qisqa = (n) => { n = Number(n) || 0; const a = Math.abs(n);
    if(a >= 1e9) return (n / 1e9).toFixed(1).replace(/\.0$/, '') + ' mlrd';
    if(a >= 1e6) return (n / 1e6).toFixed(a >= 1e8 ? 0 : 1).replace(/\.0$/, '') + ' mln';
    if(a >= 1e3) return Math.round(n / 1e3) + ' ming';
    return String(Math.round(n)); };
  const TZ = 5 * 3600000, KUN = 86400000;
  const p2 = (n) => String(n).padStart(2, '0');
  const tz = (ts) => new Date(Number(ts) + TZ);
  const kunBoshi = (ts) => { const d = tz(ts); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - TZ; };
  const soatM = (ts) => { const d = tz(ts); return p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()); };
  const sanaM = (ts) => { const d = tz(ts); return p2(d.getUTCDate()) + '.' + p2(d.getUTCMonth() + 1) + '.' + d.getUTCFullYear(); };
  const HAFTA = ['Yakshanba','Dushanba','Seshanba','Chorshanba','Payshanba','Juma','Shanba'];
  const OYLAR = ['yanvar','fevral','mart','aprel','may','iyun','iyul','avgust','sentabr','oktabr','noyabr','dekabr'];
  const nisbiy = (ts) => { const d = Math.max(0, Date.now() - ts), m = Math.floor(d / 60000);
    if(m < 1) return 'hozirgina'; if(m < 60) return m + ' daq oldin'; const h = Math.floor(m / 60); if(h < 24) return h + ' soat oldin';
    const k = Math.floor(h / 24); return k === 1 ? 'kecha' : k < 30 ? k + ' kun oldin' : sanaM(ts); };
  const davom = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); if(s < 60) return s + ' s'; const m = Math.floor(s / 60); if(m < 60) return m + ' daq'; const h = Math.floor(m / 60); if(h < 24) return h + ' soat ' + (m % 60) + ' daq'; return Math.floor(h / 24) + ' kun ' + (h % 24) + ' soat'; };
  const kamHarakat = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const toast = (m, t) => { if(typeof window.panelToast === 'function') window.panelToast(m, t || 'ok'); };
  const IC = {
    search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    kanban:'<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="10" rx="1.5"/><rect x="17" y="4" width="4" height="13" rx="1.5"/>',
    dl:'<path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/>', phone:'<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    check:'<path d="M20 6 9 17l-5-5"/>', x:'<path d="M6 6l12 12M18 6 6 18"/>', copy:'<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
    map:'<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>', cart:'<path d="M3 4h2l2.2 10.2a2 2 0 0 0 2 1.6h7.6a2 2 0 0 0 2-1.5L21 8H6"/><circle cx="10" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', trend:'<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>', bolt:'<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    wallet:'<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z"/><circle cx="16" cy="14.5" r="1.3"/>', ban:'<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
    note:'<path d="M4 4h16v12l-4 4H4z"/><path d="M16 20v-4h4M8 9h8M8 13h5"/>', more:'<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>', send:'<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>'
  };
  const ic = (k) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + (IC[k] || '') + '</svg>';
  const HOLATLAR = [
    { k: 'Yangi', n: 'Yangi', c: '#4F7DFF', cls: 'yangi' },
    { k: "Bog'lanildi", n: 'Bog‘lanildi', c: '#9B7BFF', cls: 'bog' },
    { k: "Yo'lda", n: 'Yo‘lda', c: '#F5A524', cls: 'yol' },
    { k: 'Yakunlandi', n: 'Sotildi', c: '#22C58B', cls: 'yak' },
    { k: 'Bekor qilindi', n: 'Bekor', c: '#F04E5E', cls: 'bek' }
  ];
  const HM = {}; HOLATLAR.forEach(h => { HM[h.k] = h; });
  const holat = (o) => HM[o.status] ? o.status : 'Yangi';
  const OP_RANG = { Beeline:'#F5C400', Ucell:'#7B3FE4', Humans:'#E8862E', Mobiuz:'#E5303A', Uzmobile:'#1F7AE0', Perfektum:'#1FA75C' };
  function operator(o){
    if(o.operator && OP_RANG[o.operator]) return o.operator;
    let d = String(o.number || '').replace(/\D/g, ''); if(d.startsWith('998')) d = d.slice(3);
    try{ return (typeof CODE_TO_OPERATOR !== 'undefined' && CODE_TO_OPERATOR[d.slice(0, 2)]) || ''; }catch(e){ return ''; }
  }
  const kurs = () => { try{ const m = window.MoliyaPanel && window.MoliyaPanel._S && window.MoliyaPanel._S.d; return (m && m.soz && m.soz.kurs) || 12000; }catch(e){ return 12000; } };
  const narxSom = (o) => { const v = Number(o.price) || 0; return String(o.currency || '').toUpperCase() === 'USD' ? v * kurs() : v; };
  const narxM = (o) => !o.price ? '—' : String(o.currency || '').toUpperCase() === 'USD' ? son(o.price) + ' $' : son(o.price) + ' so‘m';
  const raqamM = (o) => { try{ return typeof buyurtmaRaqami === 'function' ? buyurtmaRaqami(o.number) : (o.number || ''); }catch(e){ return o.number || ''; } };
  const ism2 = (s) => String(s || '?').trim().split(/\s+/).slice(0, 2).map(x => x[0] || '').join('').toUpperCase() || '?';
  const kutmoqda = (o) => { try{ return typeof kutKutyaptimi === 'function' ? kutKutyaptimi(o) : holat(o) === 'Yangi' && !o.firstContactAt; }catch(e){ return false; } };
  const telHref = (t) => 'tel:' + String(t || '').replace(/[^\d+]/g, '');
  const sotuvVaqti = (o) => o.status === 'Yakunlandi' ? (Number(o.yakunlanganAt) || Number(o.statusAt) || 0) : 0;
  const buyurtmalar = () => { try{ return Array.isArray(currentOrdersCache) ? currentOrdersCache : []; }catch(e){ return []; } };
  const filtrH = () => { try{ return typeof orderStatusFilter === 'string' ? orderStatusFilter : 'all'; }catch(e){ return 'all'; } };
  const filtrHQoy = (v) => { try{ orderStatusFilter = v; }catch(e){} };

  const S = { qidir: '', davr: 'hammasi', tolov: '', op: '', tartib: 'yangi', korinish: 'royxat', soni: 40, ochiq: null, korilgan: new Set(), birinchi: true, eski: {} };
  try{ const v = JSON.parse(localStorage.getItem('bm_soz') || '{}'); ['davr', 'tolov', 'tartib', 'korinish'].forEach(k => { if(v[k]) S[k] = v[k]; }); }catch(e){}
  const saqla = () => { try{ localStorage.setItem('bm_soz', JSON.stringify({ davr: S.davr, tolov: S.tolov, tartib: S.tartib, korinish: S.korinish })); }catch(e){} };

  /* ---------- skelet ---------- */
  function skelet(){
    const p = $('#paneOrders'); if(!p) return null;
    if(p.querySelector('.bm')) return p;
    const w = document.createElement('div'); w.className = 'bm';
    w.innerHTML =
      '<header class="bm-hero">' +
        '<div class="bm-hero-l"><span class="bm-eye"><i></i>Jonli · <b id="bmJonliT">hozir</b></span><h2>Buyurtmalar markazi</h2><p id="bmIzoh">Saytdan, Telegram botdan kelgan barcha buyurtmalar</p></div>' +
        '<div class="bm-hero-r">' +
          '<label class="bm-q">' + ic('search') + '<input id="bmQ" type="search" placeholder="Raqam, ism yoki telefon…  ( / )" autocomplete="off"></label>' +
          '<div class="bm-vw" role="tablist"><button type="button" data-bmvw="royxat" title="Ro‘yxat">' + ic('list') + '<span>Ro‘yxat</span></button><button type="button" data-bmvw="kanban" title="Kanban">' + ic('kanban') + '<span>Kanban</span></button></div>' +
          '<button type="button" class="bm-btn" id="bmCsv" title="Excel (CSV)">' + ic('dl') + '</button>' +
        '</div></header>' +
      '<section class="bm-kpis" id="bmKpi"></section>' +
      '<section class="bm-pipe" id="bmPipe"></section>' +
      '<section class="bm-flt" id="bmFlt"></section>' +
      '<section class="bm-list" id="bmList"></section>';
    p.insertBefore(w, p.firstChild);
    p.classList.add('bm-on');
    w.addEventListener('click', bosish);
    $('#bmQ', w).addEventListener('input', (e) => { S.qidir = e.target.value.trim().toLowerCase(); S.soni = 40; royxatChiz(); });
    w.addEventListener('change', (e) => {
      const t = e.target;
      if(t.id === 'bmOp'){ S.op = t.value; S.soni = 40; royxatChiz(); }
      if(t.id === 'bmTartib'){ S.tartib = t.value; saqla(); royxatChiz(); }
    });
    return p;
  }

  /* ---------- filtrlash ---------- */
  function filtrla(arr, holatsiz){
    const now = Date.now(); let d0 = 0;
    if(S.davr === 'bugun') d0 = kunBoshi(now); else if(S.davr === '7') d0 = now - 7 * KUN; else if(S.davr === '30') d0 = now - 30 * KUN;
    const q = S.qidir, qd = q.replace(/\D/g, '');
    let r = arr.filter(o => {
      if(d0 && Number(o.createdAtSort) < d0) return false;
      if(S.tolov === 'naqd' && o.paymentType === 'installment') return false;
      if(S.tolov === 'bolib' && o.paymentType !== 'installment') return false;
      if(S.op && operator(o) !== S.op) return false;
      if(q){
        const txt = ((o.name || '') + ' ' + (o.region || '') + ' ' + (o.source || '')).toLowerCase();
        const raq = (String(o.number || '') + ' ' + String(o.phone || '')).replace(/\D/g, '');
        if(!(txt.includes(q) || (qd.length >= 2 && raq.includes(qd)))) return false;
      }
      return true;
    });
    if(!holatsiz){ const h = filtrH(); if(h !== 'all') r = r.filter(o => holat(o) === h); }
    const k = { yangi: (a, b) => b.createdAtSort - a.createdAtSort, eski: (a, b) => a.createdAtSort - b.createdAtSort,
      narx: (a, b) => narxSom(b) - narxSom(a), kutish: (a, b) => (kutmoqda(b) ? 1 : 0) - (kutmoqda(a) ? 1 : 0) || a.createdAtSort - b.createdAtSort };
    return r.slice().sort(k[S.tartib] || k.yangi);
  }

  /* ---------- KPI ---------- */
  function spark(vals, rang){
    const v = vals.map(Number); if(v.length < 2) return '';
    const W = 100, H = 28, mx = Math.max(...v, 1), p = v.map((x, i) => [i / (v.length - 1) * W, 2 + (1 - x / mx) * (H - 4)]);
    const L = p.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' '), id = 'bms' + Math.random().toString(36).slice(2, 7);
    return '<svg class="bm-spk" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + rang + '" stop-opacity=".3"/><stop offset="1" stop-color="' + rang + '" stop-opacity="0"/></linearGradient></defs><path d="' + L + ' L' + W + ' ' + H + ' L0 ' + H + 'Z" fill="url(#' + id + ')"/><path d="' + L + '" fill="none" stroke="' + rang + '" stroke-width="1.8" vector-effect="non-scaling-stroke"/></svg>';
  }
  const cnt = (v, k, suf) => '<span class="bm-cnt" data-v="' + v + '" data-k="' + k + '" data-s="' + (suf || '') + '">' + son(v) + (suf || '') + '</span>';
  function sanash(root){
    $$('.bm-cnt', root).forEach(el => {
      const v = Number(el.dataset.v) || 0, k = el.dataset.k, suf = el.dataset.s || '';
      const e = S.eski[k] != null ? S.eski[k] : 0; S.eski[k] = v;
      if(kamHarakat || e === v){ el.textContent = son(v) + suf; return; }
      const t0 = performance.now();
      const q = (t) => { const a = Math.min(1, (t - t0) / 800), x = 1 - Math.pow(1 - a, 4); if(!el.isConnected) return; el.textContent = son(e + (v - e) * x) + suf; if(a < 1) requestAnimationFrame(q); };
      requestAnimationFrame(q);
    });
  }
  function kpiChiz(O){
    const now = Date.now(), bugun = kunBoshi(now), kecha = bugun - KUN;
    const bB = O.filter(o => o.createdAtSort >= bugun).length, bK = O.filter(o => o.createdAtSort >= kecha && o.createdAtSort < now - KUN).length;
    const kut = O.filter(kutmoqda), engEski = kut.reduce((m, o) => Math.min(m, Number(o.createdAtSort) || now), now);
    const o30 = O.filter(o => o.createdAtSort >= now - 30 * KUN), o60 = O.filter(o => o.createdAtSort >= now - 60 * KUN && o.createdAtSort < now - 30 * KUN);
    const konv = (a) => a.length ? a.filter(o => o.status === 'Yakunlandi').length / a.length * 100 : 0;
    const k30 = konv(o30), k60 = konv(o60);
    const jv = o30.filter(o => o.firstContactAt).map(o => o.firstContactAt - o.createdAtSort).filter(x => x >= 0);
    const ortJ = jv.length ? jv.reduce((a, b) => a + b, 0) / jv.length : null;
    const sotuv30 = O.filter(o => sotuvVaqti(o) >= now - 30 * KUN).reduce((a, o) => a + narxSom(o), 0);
    const sotuv60 = O.filter(o => sotuvVaqti(o) >= now - 60 * KUN && sotuvVaqti(o) < now - 30 * KUN).reduce((a, o) => a + narxSom(o), 0);
    const bek30 = o30.length ? o30.filter(o => o.status === 'Bekor qilindi').length / o30.length * 100 : 0;
    const ser = (fn) => { const r = []; for(let i = 13; i >= 0; i--){ const a = bugun - i * KUN; r.push(fn(a, a + KUN)); } return r; };
    const sB = ser((a, b) => O.filter(o => o.createdAtSort >= a && o.createdAtSort < b).length);
    const sS = ser((a, b) => O.filter(o => sotuvVaqti(o) >= a && sotuvVaqti(o) < b).reduce((x, o) => x + narxSom(o), 0));
    const sK = ser((a, b) => { const z = O.filter(o => o.createdAtSort >= a && o.createdAtSort < b); return z.length ? z.filter(o => o.status === 'Yakunlandi').length / z.length * 100 : 0; });
    const dl = (a, b, yax) => { if(!b && !a) return ''; const d = b ? (a - b) / b * 100 : 100; const c = Math.abs(d) < 1 ? 'n' : ((d > 0) === (yax !== false) ? 'y' : 'q'); return '<em class="bm-d ' + c + '">' + (d > 0 ? '▲' : d < 0 ? '▼' : '') + ' ' + (b ? Math.abs(Math.round(d)) + '%' : 'yangi') + '</em>'; };
    const K = [
      { cls: 'b', ikon: 'cart', nom: 'Bugun keldi', v: cnt(bB, 'bb'), d: dl(bB, bK), s: 'kecha shu paytgacha: ' + bK, spk: spark(sB, '#4F7DFF'), f: 'Yangi' },
      { cls: kut.length ? (now - engEski > 5 * 60000 ? 'r puls' : 'a') : 'g', ikon: 'clock', nom: 'Javob kutmoqda', v: cnt(kut.length, 'kut'), d: '',
        s: kut.length ? 'eng uzog‘i: <b>' + davom(now - engEski) + '</b>' : 'hammasiga javob berilgan ✓', f: 'Yangi' },
      { cls: 'v', ikon: 'trend', nom: 'Konversiya · 30 kun', v: cnt(Math.round(k30), 'kv', '%'), d: dl(k30, k60), s: o30.filter(o => o.status === 'Yakunlandi').length + ' / ' + o30.length + ' buyurtma sotildi', spk: spark(sK, '#9B7BFF'), f: 'Yakunlandi' },
      { cls: ortJ != null && ortJ > 5 * 60000 ? 'r' : 'g', ikon: 'bolt', nom: 'O‘rtacha javob', v: '<span>' + (ortJ == null ? '—' : davom(ortJ)) + '</span>', d: '', s: 'maqsad: 5 daqiqagacha', f: '' },
      { cls: 'g', ikon: 'wallet', nom: 'Sotuv · 30 kun', v: '<span>' + qisqa(sotuv30) + '</span><small>so‘m</small>', d: dl(sotuv30, sotuv60), s: 'oldingi 30 kun: ' + qisqa(sotuv60), spk: spark(sS, '#22C58B'), f: 'Yakunlandi' },
      { cls: bek30 > 40 ? 'r' : 'n', ikon: 'ban', nom: 'Bekor · 30 kun', v: cnt(Math.round(bek30), 'bk', '%'), d: '', s: o30.filter(o => o.status === 'Bekor qilindi').length + ' ta bekor qilindi', f: 'Bekor qilindi' }
    ];
    $('#bmKpi').innerHTML = K.map((x, i) => '<button type="button" class="bm-kpi bm-' + x.cls + '" style="--i:' + i + '"' + (x.f ? ' data-bmh="' + x.f + '"' : '') + '>' +
      '<span class="bm-kpi-h"><span class="bm-ic">' + ic(x.ikon) + '</span><span class="bm-kpi-n">' + x.nom + '</span>' + x.d + '</span>' +
      '<span class="bm-kpi-v">' + x.v + '</span>' + (x.spk ? '<span class="bm-kpi-sp">' + x.spk + '</span>' : '') + '<span class="bm-kpi-s">' + x.s + '</span></button>').join('');
    sanash($('#bmKpi'));
  }

  /* ---------- holatlar tasmasi ---------- */
  function pipeChiz(O){
    const F = filtrla(O, true), h = filtrH();
    const c = {}; HOLATLAR.forEach(x => { c[x.k] = 0; }); F.forEach(o => { c[holat(o)]++; });
    const sum = {}; HOLATLAR.forEach(x => { sum[x.k] = F.filter(o => holat(o) === x.k).reduce((a, o) => a + narxSom(o), 0); });
    const jami = F.length || 1;
    $('#bmPipe').innerHTML = '<div class="bm-tabs">' +
      '<button type="button" data-bmh="all" class="' + (h === 'all' ? 'on' : '') + '"><span>Barchasi</span><b>' + F.length + '</b></button>' +
      HOLATLAR.map(x => '<button type="button" data-bmh="' + esc(x.k) + '" class="' + (h === x.k ? 'on' : '') + '" style="--c:' + x.c + '"><i></i><span>' + x.n + '</span><b>' + c[x.k] + '</b>' + (sum[x.k] ? '<small>' + qisqa(sum[x.k]) + '</small>' : '') + '</button>').join('') + '</div>' +
      '<div class="bm-ulush" title="Holatlar ulushi">' + HOLATLAR.map(x => c[x.k] ? '<i style="--c:' + x.c + ';width:' + (c[x.k] / jami * 100).toFixed(2) + '%" title="' + x.n + ': ' + c[x.k] + '"></i>' : '').join('') + '</div>';
  }

  function fltChiz(O){
    const ops = Array.from(new Set(O.map(operator).filter(Boolean))).sort();
    const ch = (k, v, n) => '<button type="button" data-bm' + k + '="' + v + '" class="' + (S[k === 'dv' ? 'davr' : 'tolov'] === v ? 'on' : '') + '">' + n + '</button>';
    $('#bmFlt').innerHTML =
      '<div class="bm-chips">' + ch('dv', 'bugun', 'Bugun') + ch('dv', '7', '7 kun') + ch('dv', '30', '30 kun') + ch('dv', 'hammasi', 'Hammasi') + '</div>' +
      '<div class="bm-chips">' + ch('tl', '', 'Barcha to‘lov') + ch('tl', 'naqd', '💵 Naqd') + ch('tl', 'bolib', '💳 Bo‘lib') + '</div>' +
      '<select id="bmOp" aria-label="Operator"><option value="">Barcha operatorlar</option>' + ops.map(o => '<option' + (S.op === o ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select>' +
      '<select id="bmTartib" aria-label="Saralash"><option value="yangi">Eng yangisi</option><option value="eski">Eng eskisi</option><option value="kutish">Javob kutayotganlar avval</option><option value="narx">Narx — qimmati avval</option></select>';
    $('#bmTartib').value = S.tartib;
  }

  /* ---------- ro'yxat ---------- */
  function holatPill(o){ const h = HM[holat(o)]; return '<span class="bm-st bm-st-' + h.cls + '" style="--c:' + h.c + '"><i></i>' + h.n + '</span>'; }
  function vaqtCell(o){
    if(kutmoqda(o)){ try{ return typeof kutTaymer === 'function' ? kutTaymer(o) : ''; }catch(e){ return ''; } }
    return '<span class="bm-vq" title="' + esc(sanaM(o.createdAtSort) + ' ' + soatM(o.createdAtSort)) + '">' + nisbiy(o.createdAtSort) + '</span>';
  }
  function qator(o, i){
    const op = operator(o), r = raqamM(o), h = HM[holat(o)], yangi = !S.birinchi && !S.korilgan.has(o.id);
    const bolib = o.paymentType === 'installment';
    return '<div class="bm-row' + (yangi ? ' bm-flash' : '') + (S.ochiq === o.id ? ' sel' : '') + '" data-bmid="' + esc(o.id) + '" style="--c:' + h.c + ';--o:' + (OP_RANG[op] || '#8E9BB0') + ';--i:' + Math.min(i, 12) + '" tabindex="0">' +
      '<span class="bm-av">' + esc(ism2(o.name)) + (op ? '<em title="' + esc(op) + '"></em>' : '') + '</span>' +
      '<span class="bm-m"><b class="bm-raq">' + (r ? esc(r) : '<i class="bm-noraq">raqam ko‘rsatilmagan</i>') + '</b>' +
        '<small>' + esc(o.name || 'Ismsiz') + (o.region ? ' · ' + esc(o.region) : '') + (o.source && o.source !== 'Sayt' ? ' · <u>' + esc(o.source) + '</u>' : '') + '</small></span>' +
      '<span class="bm-pay ' + (bolib ? 'bolib' : 'naqd') + '">' + (bolib ? '💳 ' + esc(o.installmentMonths || '') + ' oy' : '💵 Naqd') + '</span>' +
      '<span class="bm-narx">' + narxM(o) + '</span>' +
      holatPill(o) +
      '<span class="bm-vaqt">' + vaqtCell(o) + '</span>' +
      '<span class="bm-act">' +
        (o.phone ? '<a class="bm-ib tel" href="' + esc(telHref(o.phone)) + '" title="Qo‘ng‘iroq: ' + esc(o.phone) + '" data-bmstop>' + ic('phone') + '</a>' : '') +
        (holat(o) === 'Yangi' ? '<button type="button" class="bm-ib ok" data-bmtez="Bog\'lanildi" title="Bog‘lanildi deb belgilash">' + ic('check') + '</button>' : '') +
        '<button type="button" class="bm-ib" data-bmochir title="Batafsil">' + ic('more') + '</button>' +
      '</span></div>';
  }
  function royxatChiz(){
    const O = buyurtmalar(); pipeChiz(O);
    const el = $('#bmList'); if(!el) return;
    $$('[data-bmvw]').forEach(b => b.classList.toggle('on', b.dataset.bmvw === S.korinish));
    if(S.korinish === 'kanban'){ kanbanChiz(O); return; }
    const F = filtrla(O);
    if(!F.length){ el.innerHTML = '<div class="bm-bosh"><span>' + ic('search') + '</span><b>' + (O.length ? 'Bu filtr bo‘yicha buyurtma yo‘q' : 'Hali buyurtma tushmagan') + '</b><small>' + (O.length ? 'Filtrlarni o‘zgartirib ko‘ring' : 'Yangi buyurtma kelishi bilan shu yerda paydo bo‘ladi') + '</small></div>'; return; }
    let html = '', kun = -1;
    const guruh = S.tartib === 'yangi' || S.tartib === 'eski';
    F.slice(0, S.soni).forEach((o, i) => {
      const k = kunBoshi(o.createdAtSort);
      if(guruh && k !== kun){
        kun = k;
        const shu = F.filter(x => kunBoshi(x.createdAtSort) === k), d = tz(k), bugun = kunBoshi(Date.now());
        const nom = k === bugun ? 'Bugun' : k === bugun - KUN ? 'Kecha' : d.getUTCDate() + '-' + OYLAR[d.getUTCMonth()] + ', ' + HAFTA[d.getUTCDay()].toLowerCase();
        html += '<div class="bm-kun"><b>' + nom + '</b><span>' + shu.length + ' ta · ' + qisqa(shu.reduce((a, x) => a + narxSom(x), 0)) + ' so‘m</span><i></i></div>';
      }
      html += qator(o, i);
    });
    if(F.length > S.soni) html += '<button type="button" class="bm-yana" id="bmYana">Yana ko‘rsatish · ' + (F.length - S.soni) + ' ta qoldi</button>';
    el.innerHTML = html;
    try{ if(typeof kutYangila === 'function') kutYangila(); }catch(e){}
    F.slice(0, S.soni).forEach(o => S.korilgan.add(o.id));
  }

  /* ---------- kanban ---------- */
  function kanbanChiz(O){
    const F = filtrla(O, true), el = $('#bmList');
    el.innerHTML = '<div class="bm-kb">' + HOLATLAR.map(h => {
      const L = F.filter(o => holat(o) === h.k), sum = L.reduce((a, o) => a + narxSom(o), 0);
      return '<div class="bm-kc" data-bmkol="' + esc(h.k) + '" style="--c:' + h.c + '"><div class="bm-kc-h"><i></i><b>' + h.n + '</b><span>' + L.length + '</span><small>' + (sum ? qisqa(sum) : '') + '</small></div>' +
        '<div class="bm-kc-b">' + L.slice(0, 60).map(o => { const op = operator(o);
          return '<div class="bm-kk" draggable="true" data-bmid="' + esc(o.id) + '" style="--o:' + (OP_RANG[op] || '#8E9BB0') + '"><span class="bm-kk-t"><b>' + esc(raqamM(o) || '—') + '</b>' + (op ? '<em>' + esc(op) + '</em>' : '') + '</span>' +
            '<small>' + esc(o.name || '') + '</small><span class="bm-kk-f"><span>' + narxM(o) + '</span>' + vaqtCell(o) + '</span></div>'; }).join('') +
          (L.length > 60 ? '<div class="bm-kk-yana">+ yana ' + (L.length - 60) + ' ta — davrni toraytiring</div>' : '') + (L.length ? '' : '<div class="bm-kk-bosh">bo‘sh</div>') + '</div></div>';
    }).join('') + '</div><p class="bm-kb-iz">Kartochkani boshqa ustunga sudrab o‘tkazing — holat o‘zgaradi.</p>';
    try{ if(typeof kutYangila === 'function') kutYangila(); }catch(e){}
    $$('.bm-kk', el).forEach(k => {
      k.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', k.dataset.bmid); e.dataTransfer.effectAllowed = 'move'; k.classList.add('sud'); });
      k.addEventListener('dragend', () => k.classList.remove('sud'));
    });
    $$('.bm-kc', el).forEach(c => {
      c.addEventListener('dragover', (e) => { e.preventDefault(); c.classList.add('ust'); });
      c.addEventListener('dragleave', () => c.classList.remove('ust'));
      c.addEventListener('drop', (e) => { e.preventDefault(); c.classList.remove('ust'); const id = e.dataTransfer.getData('text/plain'); if(id) holatQoy(id, c.dataset.bmkol); });
    });
  }

  /* ---------- holat o'zgartirish ---------- */
  async function holatQoy(id, yangi){
    const o = buyurtmalar().find(x => x.id === id); if(!o || holat(o) === yangi) return;
    if(yangi === 'Yakunlandi' && !confirm('“' + (raqamM(o) || 'Buyurtma') + '” SOTILDI deb belgilansinmi?\nRaqam sotuvdagi bazadan olib tashlanadi.')) return;
    if(yangi === 'Bekor qilindi' && !confirm('Buyurtma bekor qilinsinmi?\nRaqam yana sotuvga qaytadi.')) return;
    if(typeof window.buyurtmaHolat !== 'function') return;
    /* buyurtmaHolat holatni keshda DARHOL (birinchi await'dan oldin) almashtiradi —
       shuning uchun chaqiruvdan so'ng darhol chizamiz (kutmasdan) */
    const ish = window.buyurtmaHolat(id, yangi); chiz();
    if(typeof window.vibrate === 'function') window.vibrate(60);
    try{ await ish; toast((raqamM(o) || 'Buyurtma') + ' → ' + HM[yangi].n); chiz(); }
    catch(err){ chiz(); toast('Holat o‘zgarmadi: ' + err.message, 'err'); }
  }

  /* ---------- batafsil oyna ---------- */
  function tafsilot(id){
    const o = buyurtmalar().find(x => x.id === id); if(!o) return;
    S.ochiq = id;
    let ov = $('#bmDr');
    if(!ov){
      ov = document.createElement('div'); ov.id = 'bmDr'; ov.className = 'bm-dr';
      document.body.appendChild(ov);
      ov.addEventListener('click', (e) => {
        if(e.target === ov || e.target.closest('[data-bmyop]')){ yop(); return; }
        const s = e.target.closest('[data-bmset]'); if(s){ holatQoy(S.ochiq, s.dataset.bmset); return; }
        const cp = e.target.closest('[data-bmcopy]'); if(cp){ try{ navigator.clipboard.writeText(cp.dataset.bmcopy); toast('Nusxa olindi: ' + cp.dataset.bmcopy); }catch(_){} return; }
        if(e.target.closest('#bmIzohB')) izohQosh();
      });
      document.addEventListener('keydown', (e) => { if(e.key === 'Escape' && ov.classList.contains('on')) yop(); });
    }
    const op = operator(o), h = holat(o), bolib = o.paymentType === 'installment';
    const qadam = HOLATLAR.map(x => '<button type="button" data-bmset="' + esc(x.k) + '" class="' + (x.k === h ? 'on' : '') + '" style="--c:' + x.c + '">' + (x.k === h ? ic('check') : '') + '<span>' + x.n + '</span></button>').join('');
    const t = [];
    t.push({ ts: o.createdAtSort, m: 'Buyurtma keldi', s: (o.source || 'Sayt'), c: '#4F7DFF' });
    if(o.firstContactAt) t.push({ ts: o.firstContactAt, m: 'Mijoz bilan bog‘lanildi', s: (o.firstContactName ? esc(o.firstContactName) + ' · ' : '') + 'javob: ' + davom(o.firstContactAt - o.createdAtSort), c: o.firstContactAt - o.createdAtSort > 5 * 60000 ? '#F04E5E' : '#9B7BFF' });
    if(o.status === 'Yakunlandi' && (o.yakunlanganAt || o.statusAt)) t.push({ ts: o.yakunlanganAt || o.statusAt, m: 'Sotildi ✓', s: esc(o.yakunlaganIsm || ''), c: '#22C58B' });
    else if(o.statusAt && h !== 'Yangi') t.push({ ts: o.statusAt, m: 'Holat: ' + HM[h].n, s: '', c: HM[h].c });
    (Array.isArray(o.adminIzohlar) ? o.adminIzohlar : []).forEach(z => t.push({ ts: z.at, m: '💬 ' + esc(z.t), s: esc(z.kim || ''), c: '#8E9BB0' }));
    t.sort((a, b) => a.ts - b.ts);
    const tel = String(o.phone || '').trim(), raq = raqamM(o);
    ov.innerHTML = '<aside class="bm-dp" role="dialog" aria-modal="true" style="--c:' + HM[h].c + ';--o:' + (OP_RANG[op] || '#8E9BB0') + '">' +
      '<header class="bm-dp-h"><button type="button" class="bm-dp-x" data-bmyop aria-label="Yopish">' + ic('x') + '</button>' +
        '<span class="bm-dp-op">' + (op ? esc(op) : 'Raqam') + '</span><h3>' + (raq ? esc(raq) : 'Raqam ko‘rsatilmagan') + (raq ? '<button type="button" class="bm-cp" data-bmcopy="' + esc(raq) + '" title="Nusxa">' + ic('copy') + '</button>' : '') + '</h3>' +
        '<div class="bm-dp-p"><b>' + narxM(o) + '</b>' + holatPill(o) + '</div></header>' +
      '<div class="bm-dp-b">' +
        '<div class="bm-dp-act">' + (tel ? '<a class="bm-big tel" href="' + esc(telHref(tel)) + '">' + ic('phone') + 'Qo‘ng‘iroq</a>' : '') +
          (h === 'Yangi' ? '<button type="button" class="bm-big ok" data-bmset="Bog\'lanildi">' + ic('check') + 'Bog‘lanildi</button>' : '') +
          (h !== 'Yakunlandi' && h !== 'Bekor qilindi' ? '<button type="button" class="bm-big yak" data-bmset="Yakunlandi">' + ic('wallet') + 'Sotildi</button>' : '') + '</div>' +
        '<div class="bm-sec"><span class="bm-sec-n">Holat</span><div class="bm-step">' + qadam + '</div></div>' +
        '<div class="bm-sec"><span class="bm-sec-n">Mijoz</span><div class="bm-kv">' +
          '<div><span>Ism</span><b>' + esc(o.name || '—') + '</b></div>' +
          '<div><span>Telefon</span><b>' + (tel ? '<a href="' + esc(telHref(tel)) + '">' + esc(tel) + '</a><button type="button" class="bm-cp" data-bmcopy="' + esc(tel) + '">' + ic('copy') + '</button>' : '—') + '</b></div>' +
          '<div><span>Viloyat</span><b>' + esc(o.region || '—') + '</b></div>' +
          '<div><span>Qayerdan</span><b>' + esc(o.source || 'Sayt') + (o.smsVerified ? ' · <i class="bm-ok">SMS ✓</i>' : '') + '</b></div>' +
          (o.location && typeof o.location.lat === 'number' ? '<div><span>Manzil</span><b><a href="' + esc(typeof buildYandexGoLink === 'function' ? buildYandexGoLink(o.location.lat, o.location.lng) : '#') + '" target="_blank" rel="noopener">' + ic('map') + ' Xaritada ochish</a></b></div>' : '') +
        '</div></div>' +
        '<div class="bm-sec"><span class="bm-sec-n">To‘lov</span><div class="bm-kv">' +
          '<div><span>Turi</span><b>' + (bolib ? '💳 Bo‘lib to‘lash · ' + esc(o.installmentMonths || '') + ' oy' : '💵 Naqd') + '</b></div>' +
          (bolib && o.monthlyPayment ? '<div><span>Oylik</span><b>' + son(o.monthlyPayment) + ' so‘m</b></div>' : '') +
          (o.installmentDownPayment !== undefined ? '<div><span>Bosh to‘lov</span><b>' + son(o.installmentDownPayment) + ' so‘m</b></div>' : '') +
          (o.installmentTariff || o.cashTariffName ? '<div><span>Tarif</span><b>' + esc(o.installmentTariff || o.cashTariffName) + (o.cashTariffPrice ? ' · ' + son(o.cashTariffPrice) + '/oy' : '') + '</b></div>' : '') +
          (o.promoCode ? '<div><span>Promokod</span><b>' + esc(o.promoCode) + (o.discount ? ' · −' + son(o.discount) : '') + '</b></div>' : '') +
        '</div></div>' +
        '<div class="bm-sec"><span class="bm-sec-n">Tarix</span><ol class="bm-tl">' + t.map(x => '<li style="--c:' + x.c + '"><i></i><span><b>' + x.m + '</b><small>' + sanaM(x.ts) + ' ' + soatM(x.ts) + (x.s ? ' · ' + x.s : '') + '</small></span></li>').join('') + '</ol></div>' +
        '<div class="bm-sec"><span class="bm-sec-n">Izoh qo‘shish</span><div class="bm-izoh"><textarea id="bmIzohT" maxlength="300" rows="2" placeholder="Masalan: ertaga 15:00 da qayta qo‘ng‘iroq qilish kerak"></textarea><button type="button" id="bmIzohB" class="bm-btn bm-send" aria-label="Qo‘shish">' + ic('send') + '</button></div></div>' +
      '</div></aside>';
    ov.classList.add('on'); document.body.classList.add('bm-qulf');
    $$('.bm-row').forEach(r => r.classList.toggle('sel', r.dataset.bmid === id));
  }
  function yop(){ const ov = $('#bmDr'); if(ov){ ov.classList.remove('on'); } document.body.classList.remove('bm-qulf'); S.ochiq = null; $$('.bm-row.sel').forEach(r => r.classList.remove('sel')); }
  async function izohQosh(){
    const ta = $('#bmIzohT'), t = (ta.value || '').trim(); if(!t || !S.ochiq) return;
    const kim = String(window.CURRENT_ADMIN_NAME || '').slice(0, 60), z = { t: t.slice(0, 300), at: Date.now(), kim };
    const o = buyurtmalar().find(x => x.id === S.ochiq);
    try{
      await db.collection('orders').doc(S.ochiq).update({ adminIzohlar: firebase.firestore.FieldValue.arrayUnion(z) });
      if(o){ o.adminIzohlar = (o.adminIzohlar || []).concat([z]); }
      ta.value = ''; toast('Izoh saqlandi'); tafsilot(S.ochiq);
    }catch(e){ toast('Izoh saqlanmadi: ' + e.message, 'err'); }
  }

  /* ---------- hodisalar ---------- */
  function bosish(e){
    const t = e.target;
    if(t.closest('[data-bmstop]')) return;
    const h = t.closest('[data-bmh]'); if(h){ filtrHQoy(h.dataset.bmh); S.soni = 40; try{ const tb = document.querySelector('#orderFilterTabs .of-tab[data-status="' + h.dataset.bmh + '"]'); if(tb) document.querySelectorAll('#orderFilterTabs .of-tab').forEach(x => x.classList.toggle('active', x === tb)); }catch(_){} royxatChiz(); return; }
    const dv = t.closest('[data-bmdv]'); if(dv){ S.davr = dv.dataset.bmdv; S.soni = 40; saqla(); fltChiz(buyurtmalar()); royxatChiz(); return; }
    const tl = t.closest('[data-bmtl]'); if(tl){ S.tolov = tl.dataset.bmtl; S.soni = 40; saqla(); fltChiz(buyurtmalar()); royxatChiz(); return; }
    const vw = t.closest('[data-bmvw]'); if(vw){ S.korinish = vw.dataset.bmvw; saqla(); royxatChiz(); return; }
    if(t.closest('#bmYana')){ S.soni += 60; royxatChiz(); return; }
    if(t.closest('#bmCsv')){ csv(); return; }
    const tz2 = t.closest('[data-bmtez]'); if(tz2){ const r = tz2.closest('[data-bmid]'); if(r) holatQoy(r.dataset.bmid, tz2.dataset.bmtez); return; }
    const r = t.closest('[data-bmid]'); if(r){ tafsilot(r.dataset.bmid); return; }
  }
  document.addEventListener('keydown', (e) => {
    const p = $('#paneOrders'); if(!p || !p.classList.contains('active')) return;
    if(e.key === '/' && !/input|textarea|select/i.test((document.activeElement || {}).tagName || '')){ e.preventDefault(); const q = $('#bmQ'); if(q) q.focus(); }
    if(e.key === 'Enter' && document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('bm-row')) tafsilot(document.activeElement.dataset.bmid);
  });

  function csv(){
    const F = filtrla(buyurtmalar());
    const q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const rows = [['Sana','Vaqt','Raqam','Operator','Ism','Telefon','Viloyat','Narx','Valyuta','To‘lov','Holat','Qayerdan','Javob vaqti (daq)','Kim bog‘landi'].map(q).join(';')];
    F.forEach(o => rows.push([sanaM(o.createdAtSort), soatM(o.createdAtSort), raqamM(o), operator(o), o.name, o.phone, o.region, o.price || 0, o.currency || 'UZS', o.paymentType === 'installment' ? 'Bo‘lib ' + (o.installmentMonths || '') + ' oy' : 'Naqd', HM[holat(o)].n, o.source || 'Sayt',
      o.firstContactAt ? Math.round((o.firstContactAt - o.createdAtSort) / 60000) : '', o.firstContactName || ''].map(q).join(';')));
    const b = new Blob(['﻿' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8' }), a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = 'buyurtmalar-' + sanaM(Date.now()) + '.csv'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ---------- asosiy chizish ---------- */
  let chT = 0;
  function chiz(){
    const p = skelet(); if(!p) return;
    const O = buyurtmalar();
    kpiChiz(O); fltChiz(O); royxatChiz();
    S.birinchi = false; S.chizildi = Date.now();
    const j = $('#bmJonliT'); if(j) j.textContent = 'yangilandi ' + soatM(Date.now());
    if(S.ochiq && $('#bmDr.on')) tafsilot(S.ochiq);
  }
  /* panel.js dagi eski ro'yxat chizuvchisini shu markazga yo'naltiramiz */
  function ulash(){
    try{
      if(typeof renderAdminOrders === 'function' && !renderAdminOrders.__bm){
        const eski = renderAdminOrders;
        const yangi = function(orders){ try{ updateStatusCounts(orders || buyurtmalar()); }catch(e){} clearTimeout(chT); chT = setTimeout(chiz, 30); };
        yangi.__bm = true; yangi.__eski = eski;
        renderAdminOrders = yangi;
      }
    }catch(e){ console.error('Buyurtmalar markazi ulanmadi:', e); }
  }
  ulash();
  /* bo'lim ochiq bo'lsa — har 30 s da nisbiy vaqtlar va KPI yangilansin */
  setInterval(() => { const p = $('#paneOrders'); if(p && p.classList.contains('active') && !document.hidden && !$('#bmDr.on')) chiz(); }, 30000);
  document.addEventListener('click', (e) => { const t = e.target.closest && e.target.closest('.tab[data-tab="orders"]'); if(t) setTimeout(chiz, 40); });
  window.BuyurtmaPanel = { chiz, tafsilot, _S: S };
})();
