/* ==================================================================
   V319 — KUN TARTIBI (admin panel)
   Soatma-soat kunlik reja: bloklar (sudrab ko'chirish/cho'zish),
   «Hozir» kartasi va fokus rejimi, kunning 3 asosiy ishi, odatlar,
   «Maqsad va ishlar»dagi bugungi ishlarni joylash, kun xulosasi,
   hafta va oy ko'rinishi, statistika va shaxsiy tavsiyalar, shablonlar.
   Server: netlify/functions/admin-kun.js · eslatmalar: reja-eslatma.js
   ================================================================== */
(function(){
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const p2 = (n) => String(n).padStart(2, '0');
  const toast = (m, t) => { if(typeof panelToast === 'function') panelToast(m, t); };
  const bugun = () => new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10);
  const hozirDaq = () => { const d = new Date(Date.now() + 5 * 3600000); return d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60; };
  const sanaQosh = (s, k) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + k); return d.toISOString().slice(0, 10); };
  const hk = (s) => new Date(s + 'T00:00:00Z').getUTCDay();
  const d2m = (v) => { const [h, m] = String(v || '0:0').split(':').map(Number); return h * 60 + m; };
  const m2d = (m) => { m = Math.max(0, Math.min(1440, Math.round(m))); return p2(Math.floor(m / 60)) + ':' + p2(m % 60); };
  const davom = (m) => m >= 60 ? Math.floor(m / 60) + ' soat' + (m % 60 ? ' ' + (m % 60) + ' daq' : '') : m + ' daq';
  const soatK = (m) => { const s = Math.round(m / 6) / 10; return String(s).replace('.', ','); };
  const OY = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
  const OYB = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
  const HAFTA = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
  const HQ = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'];
  const TUR = {
    ish:    { n: 'Ish',           c: '#4F7DFF' },
    sotuv:  { n: 'Sotuv / mijoz', c: '#22B07D' },
    uchr:   { n: 'Uchrashuv',     c: '#8B6CF6' },
    oqish:  { n: 'O‘qish',        c: '#E0A13A' },
    sport:  { n: 'Sport',         c: '#2FA4D8' },
    oila:   { n: 'Oila',          c: '#E26D9A' },
    ibodat: { n: 'Ibodat',        c: '#3FA7A0' },
    dam:    { n: 'Dam olish',     c: '#8E9BB0' }
  };
  const SAMARALI = ['ish', 'sotuv', 'uchr', 'oqish'];
  const KAYF = [['😞', 'Yomon'], ['🙁', 'Past'], ['😐', 'O‘rtacha'], ['🙂', 'Yaxshi'], ['😄', 'A’lo']];
  const IC = {
    l: '<path d="m15 18-6-6 6-6"/>', r: '<path d="m9 18 6-6-6-6"/>', plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    ok: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', fire: '<path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 2 1.3 3 2.5 3 0-3-1-5-0-8z"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.3"/>', bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>', more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
    play: '<path d="M7 4v16l13-8z"/>', list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>', moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', tpl: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11"/>', bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>', arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'
  };
  const ic = (k) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + (IC[k] || '') + '</svg>';
  const yangiId = () => 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  const S = { soz: null, K: {}, F: {}, kun: bugun(), kor: 'kun', yuklandi: false, ishlar: null, tgBor: false, xato: '', kut: {}, tim: {}, holat: '', drag: null, fokus: null, menyu: '' };
  try{ const k = localStorage.getItem('kn_kor'); if(['kun', 'hafta', 'oy'].includes(k)) S.kor = k; }catch(e){}

  /* ---------- server ---------- */
  async function chaqir(fn, action, extra, qayta){
    const u = window.firebase && firebase.auth().currentUser; if(!u) throw new Error('Avval tizimga kiring');
    const tok = await u.getIdToken(!!qayta);
    let r;
    try{ r = await fetch('/.netlify/functions/' + fn, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tok }, body: JSON.stringify(Object.assign({ action }, extra || {})) }); }
    catch(e){ throw new Error('Internet bilan aloqa yo‘q'); }
    const j = await r.json().catch(() => null);
    if(r.status === 401 && !qayta) return chaqir(fn, action, extra, true);
    if(!j || !j.ok) throw new Error((j && j.error) || ('Server xatosi (HTTP ' + r.status + ')'));
    return j;
  }
  const api = (a, e) => chaqir('admin-kun', a, e);

  /* ---------- ma'lumot ---------- */
  const bosh = (s) => ({ sana: s, bloklar: [], top3: [], odat: {}, xulosa: {} });
  const kunOl = (s) => S.K[s] || bosh(s);
  const bloklar = (s) => (kunOl(s).bloklar || []).slice().sort((a, b) => d2m(a.b) - d2m(b.b));
  const daqiqa = (k) => d2m(k.t) - d2m(k.b);
  const foiz = (s) => { const b = kunOl(s).bloklar || []; return b.length ? Math.round(b.filter(k => k.ok).length / b.length * 100) : null; };
  const yaxshiKun = (s) => { const f = foiz(s); return f !== null && f >= 60; };
  function ketma(){
    let s = bugun(), n = 0;
    if(!yaxshiKun(s)) s = sanaQosh(s, -1);
    while(yaxshiKun(s) && n < 400){ n++; s = sanaQosh(s, -1); }
    return n;
  }
  function odatKetma(id){
    let s = bugun(), n = 0;
    if(!(kunOl(s).odat || {})[id]) s = sanaQosh(s, -1);
    while((kunOl(s).odat || {})[id] && n < 400){ n++; s = sanaQosh(s, -1); }
    return n;
  }
  const haftaBoshi = (s) => sanaQosh(s, -((hk(s) + 6) % 7));
  const haftaKunlari = (s) => { const b = haftaBoshi(s); return Array.from({ length: 7 }, (_, i) => sanaQosh(b, i)); };
  const oyKunlari = (s) => { const b = s.slice(0, 8) + '01', n = new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7), 0)).getUTCDate(); return Array.from({ length: n }, (_, i) => sanaQosh(b, i)); };
  const oyTori = (s) => { const b = s.slice(0, 8) + '01', bosh0 = haftaBoshi(b); return Array.from({ length: 42 }, (_, i) => sanaQosh(bosh0, i)); };
  const sanaUz = (s) => { const d = new Date(s + 'T00:00:00Z'); return d.getUTCDate() + '-' + OY[d.getUTCMonth()]; };

  /* ---------- saqlash (kutib, birlashtirib) ---------- */
  function holatYoz(h){ S.holat = h; const el = $('#knHolat'); if(el){ el.dataset.h = h; el.textContent = h === 'kut' ? 'Saqlanmoqda…' : h === 'ok' ? 'Saqlandi' : h === 'xato' ? 'Saqlanmadi — qayta urinilmoqda' : ''; } }
  function saqla(sana, qism, darhol){
    S.K[sana] = Object.assign(kunOl(sana), JSON.parse(JSON.stringify(qism)));
    S.kut[sana] = Object.assign(S.kut[sana] || {}, qism);
    holatYoz('kut');
    clearTimeout(S.tim[sana]);
    S.tim[sana] = setTimeout(() => yubor(sana), darhol ? 0 : 600);
  }
  async function yubor(sana, urinish){
    const q = S.kut[sana]; if(!q) return; delete S.kut[sana];
    try{ const j = await api('kun_saqla', { sana, qism: q }); if(j.kun && S.K[sana]) S.K[sana].yangilandi = j.kun.yangilandi; if(!Object.keys(S.kut).length) holatYoz('ok'); }
    catch(e){ S.kut[sana] = Object.assign(q, S.kut[sana] || {}); holatYoz('xato'); if((urinish || 0) < 4) S.tim[sana] = setTimeout(() => yubor(sana, (urinish || 0) + 1), 2500 * ((urinish || 0) + 1)); else toast('Kun tartibi saqlanmadi: ' + e.message, 'error'); }
  }
  const bloklarSaqla = (sana, arr) => saqla(sana, { bloklar: arr.slice().sort((a, b) => d2m(a.b) - d2m(b.b)) });

  async function kerakli(sanalar){
    const yoq = sanalar.filter(s => !S.F[s]);
    if(!yoq.length) return false;
    yoq.forEach(s => { S.F[s] = 1; });
    try{ const j = await api('kunlar', { sanalar: yoq }); Object.assign(S.K, j.kunlar || {}); return true; }
    catch(e){ yoq.forEach(s => { delete S.F[s]; }); return false; }
  }
  function korinishSanalari(){
    if(S.kor === 'hafta') return haftaKunlari(S.kun).concat(haftaKunlari(sanaQosh(S.kun, -7)));
    if(S.kor === 'oy') return oyTori(S.kun);
    return [sanaQosh(S.kun, -1), S.kun, sanaQosh(S.kun, 1)];
  }
  async function ishlarYukla(){
    try{ const j = await chaqir('admin-reja', 'royxat'); S.ishlar = (j.yozuvlar || []).filter(x => x.tur === 'ish'); }
    catch(e){ S.ishlar = S.ishlar || []; }
    if(S.kor === 'kun') yonChiz();
  }

  async function yukla(){
    const pane = $('#paneKun'); if(!pane) return;
    if(!$('.kn', pane)) pane.innerHTML = '<div class="kn" id="kn"><div class="kn-yukl"><span></span><span></span><span></span></div></div>';
    if(!S.yuklandi){
      const t = bugun(), ss = new Set();
      for(let i = -35; i <= 7; i++) ss.add(sanaQosh(t, i));
      korinishSanalari().forEach(s => ss.add(s));
      try{
        const j = await api('boshla', { sanalar: [...ss] });
        S.soz = j.soz; S.K = j.kunlar || {}; S.tgBor = !!j.tgBor; ss.forEach(s => { S.F[s] = 1; }); S.yuklandi = true; S.xato = '';
      }catch(e){ S.xato = e.message; }
      ishlarYukla();
    } else {
      kerakli(korinishSanalari()).then(y => { if(y) chiz(); });
      ishlarYukla();
    }
    chiz();
  }

  /* ---------- umumiy ko'rinish ---------- */
  function halqa(f, o){ const r = 26, c = 2 * Math.PI * r; return '<svg class="kn-ring" viewBox="0 0 64 64" width="' + (o || 64) + '" height="' + (o || 64) + '"><circle cx="32" cy="32" r="' + r + '" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="6"/><circle cx="32" cy="32" r="' + r + '" fill="none" stroke="#6E8FFF" stroke-width="6" stroke-linecap="round" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + (c * (1 - (f || 0) / 100)).toFixed(1) + '" transform="rotate(-90 32 32)"/><text x="32" y="37" text-anchor="middle" font-size="15" font-weight="800" fill="#fff">' + (f == null ? '—' : f + '%') + '</text></svg>'; }

  function hisob(sanalar){
    const r = { rejali: 0, jamiB: 0, okB: 0, reja: 0, bajar: 0, samarali: 0, tur: {}, kayf: [], odat: 0, odatMax: 0, foizlar: [] };
    const t = bugun(), od = (S.soz && S.soz.odatlar) || [];
    sanalar.forEach(s => {
      const k = kunOl(s), b = k.bloklar || [];
      if(b.length){ r.rejali++; r.foizlar.push(foiz(s)); }
      b.forEach(x => { const m = daqiqa(x); r.jamiB++; r.reja += m; r.tur[x.tur] = (r.tur[x.tur] || 0) + m; if(x.ok){ r.okB++; r.bajar += m; if(SAMARALI.includes(x.tur)) r.samarali += m; } });
      if(k.xulosa && k.xulosa.kayfiyat) r.kayf.push(k.xulosa.kayfiyat);
      if(s <= t && od.length){ r.odatMax += od.length; r.odat += od.filter(o => (k.odat || {})[o.id]).length; }
    });
    r.ortacha = r.foizlar.length ? Math.round(r.foizlar.reduce((a, b) => a + b, 0) / r.foizlar.length) : null;
    r.foiz = r.jamiB ? Math.round(r.okB / r.jamiB * 100) : null;
    r.kayfO = r.kayf.length ? Math.round(r.kayf.reduce((a, b) => a + b, 0) / r.kayf.length * 10) / 10 : null;
    r.odatF = r.odatMax ? Math.round(r.odat / r.odatMax * 100) : null;
    return r;
  }

  function hero(){
    const s = S.kun, t = bugun(), d = new Date(s + 'T00:00:00Z');
    let sarlavha, kichik, ss;
    if(S.kor === 'kun'){ sarlavha = HAFTA[d.getUTCDay()] + ', ' + sanaUz(s); kichik = s === t ? 'Bugun' : s === sanaQosh(t, 1) ? 'Ertaga' : s === sanaQosh(t, -1) ? 'Kecha' : d.getUTCFullYear() + '-yil'; ss = [s]; }
    else if(S.kor === 'hafta'){ const h = haftaKunlari(s); sarlavha = sanaUz(h[0]) + ' — ' + sanaUz(h[6]); kichik = h.includes(t) ? 'Shu hafta' : 'Hafta'; ss = h; }
    else { sarlavha = OYB[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); kichik = s.slice(0, 7) === t.slice(0, 7) ? 'Shu oy' : 'Oy'; ss = oyKunlari(s); }
    const h = hisob(ss), st = ketma();
    const kpi = (ik, v, l) => '<div class="kn-kpi">' + ic(ik) + '<b>' + v + '</b><small>' + l + '</small></div>';
    return '<header class="kn-hero">' +
      '<div class="kn-hero-t"><div class="kn-hero-l"><span class="kn-kick">' + ic('clock') + 'Kun tartibi · ' + esc(kichik) + '</span><h2>' + esc(sarlavha) + '</h2>' +
        '<div class="kn-nav"><button type="button" data-knnav="-1" aria-label="Oldingi">' + ic('l') + '</button><button type="button" class="kn-bugunb" data-knnav="0"' + (s === t ? ' disabled' : '') + '>Bugun</button><button type="button" data-knnav="1" aria-label="Keyingi">' + ic('r') + '</button>' +
        '<button type="button" class="kn-sanab" data-knsanab title="Sana tanlash" aria-label="Sana tanlash">' + ic('cal') + '</button><span class="kn-sanaw"><input type="date" id="knSana" class="kn-sanai" value="' + s + '" tabindex="-1" aria-hidden="true"></span></div></div>' +
        '<div class="kn-hero-r"><div class="kn-seg" role="tablist">' + [['kun', 'Kun'], ['hafta', 'Hafta'], ['oy', 'Oy']].map(([k, n]) => '<button type="button" data-knkor="' + k + '" class="' + (S.kor === k ? 'on' : '') + '">' + n + '</button>').join('') + '</div>' +
        '<button type="button" class="kn-ikb" data-knsoz aria-label="Sozlamalar">' + ic('gear') + '</button></div></div>' +
      '<div class="kn-kpis"><div class="kn-kpi kn-kpi-r">' + halqa(h.foiz) + '<div><b>' + h.okB + ' / ' + h.jamiB + '</b><small>blok bajarildi</small></div></div>' +
        kpi('clock', soatK(h.reja) + ' <i>soat</i>', 'rejalashtirilgan') +
        kpi('bolt', soatK(h.samarali) + ' <i>soat</i>', 'samarali vaqt') +
        kpi('fire', st + ' <i>kun</i>', 'ketma-ket (≥60%)') +
        (S.kor === 'kun' ? kpi('target', (function(){ const q = (kunOl(s).top3 || []).filter(x => x.t); return q.length ? q.filter(x => x.ok).length + ' / ' + q.length : '—'; })(), 'asosiy ishlar') : kpi('chart', h.ortacha == null ? '—' : h.ortacha + '%', 'o‘rtacha bajarilish')) +
      '</div></header>';
  }

  /* ---------- KUN ---------- */
  function hozirKarta(){
    const s = S.kun, t = bugun(), bl = bloklar(s);
    if(!bl.length){
      const shb = ((S.soz && S.soz.shablonlar) || []), mos = shb.find(x => (x.kunlar || []).includes(hk(s))) || shb[0];
      const kecha = bloklar(sanaQosh(s, -1)).filter(k => !k.ok && k.tur !== 'dam');
      if(s < t) return '<section class="kn-bosh"><div class="kn-bosh-i">' + ic('list') + '</div><div><b>Bu kunda reja bo‘lmagan</b><small>O‘tgan kunlarni ham to‘ldirish mumkin — statistika aniqroq bo‘ladi.</small></div><div class="kn-bosh-a"><button type="button" class="kn-btn" data-knyangi>' + ic('plus') + 'Blok qo‘shish</button></div></section>';
      return '<section class="kn-bosh"><div class="kn-bosh-i">' + ic('bulb') + '</div><div><b>' + (s === t ? 'Bugungi kun hali rejalashtirilmagan' : 'Bu kun hali rejalashtirilmagan') + '</b><small>Rejani 5 daqiqada tuzing — soatma-soat rejali kun ancha samarali o‘tadi. Kerakli vaqtda Telegram eslatadi.</small></div>' +
        '<div class="kn-bosh-a">' + (mos ? '<button type="button" class="kn-btn kn-btn-a" data-knshab="' + esc(mos.id) + '">' + ic('tpl') + '«' + esc(mos.nom) + '» shablonini qo‘llash</button>' : '') +
        (kecha.length ? '<button type="button" class="kn-btn" data-knkecha>' + ic('copy') + 'Kechagi bajarilmaganlar (' + kecha.length + ')</button>' : '') +
        '<button type="button" class="kn-btn" data-knyangi>' + ic('plus') + 'O‘zim tuzaman</button></div></section>';
    }
    if(s !== t) return '';
    const n = hozirDaq(), joriy = bl.find(k => d2m(k.b) <= n && n < d2m(k.t)), keyin = bl.find(k => d2m(k.b) > n);
    const keyinH = keyin ? '<div class="kn-hz-k"><small>Keyingisi</small><b><span style="--c:' + TUR[keyin.tur].c + '"></span>' + keyin.b + ' · ' + esc(keyin.nom) + '</b><em>' + davom(Math.round(d2m(keyin.b) - n)) + 'dan keyin</em></div>' : '<div class="kn-hz-k"><small>Keyingisi</small><b>Bugungi reja shu bilan tugaydi</b></div>';
    if(!joriy) return '<section class="kn-hz bosh"><div class="kn-hz-m"><span class="kn-hz-l">Hozir</span><h3>Bo‘sh vaqt</h3><p>' + (keyin ? 'Keyingi blokka tayyorlaning yoki qisqa dam oling.' : 'Kunni yakunlang: xulosa yozing va ertangi kunni rejalashtiring.') + '</p></div>' + keyinH + '</section>';
    const jami = daqiqa(joriy), o = n - d2m(joriy.b), f = Math.min(100, Math.round(o / jami * 100));
    return '<section class="kn-hz" style="--c:' + TUR[joriy.tur].c + '"><div class="kn-hz-m"><span class="kn-hz-l"><i></i>Hozir · ' + joriy.b + '–' + joriy.t + '</span><h3>' + esc(joriy.nom) + '</h3>' +
      '<div class="kn-hz-bar"><span style="width:' + f + '%"></span></div><p><b>' + davom(Math.max(1, Math.round(jami - o))) + '</b> qoldi · ' + TUR[joriy.tur].n + '</p>' +
      '<div class="kn-hz-a">' + (joriy.ok ? '<span class="kn-hz-ok">' + ic('ok') + 'Bajarildi</span>' : '<button type="button" class="kn-btn kn-btn-a" data-knok="' + joriy.id + '">' + ic('ok') + 'Bajarildi</button>') +
      '<button type="button" class="kn-btn" data-knfokus="' + joriy.id + '">' + ic('play') + 'Fokus rejimi</button></div></div>' + keyinH + '</section>';
  }

  function joylash(bl){
    /* bir vaqtga to'g'ri kelgan bloklarni yonma-yon ustunlarga bo'lamiz */
    const r = [], klaster = [];
    let oxir = -1;
    const yop = () => { const n = Math.max(1, ...klaster.map(x => x.col + 1)); klaster.forEach(x => { x.n = n; }); klaster.length = 0; };
    bl.forEach(k => {
      const b = d2m(k.b), t = d2m(k.t);
      if(b >= oxir && klaster.length) yop();
      const band = klaster.filter(x => x.t > b).map(x => x.col);
      let col = 0; while(band.includes(col)) col++;
      const y = { k, b, t, col }; klaster.push(y); r.push(y); oxir = Math.max(oxir, t);
    });
    if(klaster.length) yop();
    return r;
  }
  function tlChiz(){
    const s = S.kun, bl = bloklar(s), soz = S.soz || {}, t = bugun();
    let b0 = soz.boshSoat == null ? 6 : soz.boshSoat, b1 = soz.oxirSoat || 23;
    bl.forEach(k => { b0 = Math.min(b0, Math.floor(d2m(k.b) / 60)); b1 = Math.max(b1, Math.ceil(d2m(k.t) / 60)); });
    b1 = Math.min(24, b1);
    const HH = window.innerWidth < 600 ? 58 : 66;
    S.tl = { b0, b1, HH };
    let h = '';
    for(let i = b0; i <= b1; i++) h += '<div class="kn-hr' + (i === b1 ? ' oxir' : '') + '" style="top:' + ((i - b0) * HH) + 'px"><span>' + p2(i % 24) + ':00</span></div>';
    const n = hozirDaq();
    const blokH = joylash(bl).map(y => {
      const k = y.k, top = (y.b - b0 * 60) / 60 * HH, bal = Math.max(22, (y.t - y.b) / 60 * HH - 3), m = y.t - y.b;
      const otgan = s < t || (s === t && y.t <= n), hoz = s === t && y.b <= n && n < y.t;
      const w = 100 / y.n;
      const kl = 'kn-b' + (k.ok ? ' ok' : '') + (otgan && !k.ok ? ' qoldi' : '') + (hoz ? ' hoz' : '') + (bal < 44 ? ' ix' : '') + (k.muhim ? ' muh' : '');
      return '<div class="' + kl + '" data-kb="' + k.id + '" style="--c:' + TUR[k.tur].c + ';top:' + top.toFixed(1) + 'px;height:' + bal.toFixed(1) + 'px;left:calc(' + (y.col * w) + '% + 2px);width:calc(' + w + '% - 4px)" tabindex="0">' +
        '<button type="button" class="kn-chk" data-knok="' + k.id + '" aria-label="Bajarildi">' + ic('ok') + '</button>' +
        '<div class="kn-b-t"><b>' + (k.muhim ? '<em>!</em>' : '') + esc(k.nom) + '</b><small>' + k.b + '–' + k.t + ' · ' + davom(m) + (bal >= 60 ? ' · ' + TUR[k.tur].n : '') + '</small>' + (bal >= 84 && k.izoh ? '<p>' + esc(k.izoh) + '</p>' : '') + '</div>' +
        '<span class="kn-rs" data-knrs aria-hidden="true"></span></div>';
    }).join('');
    const nowL = s === t && n >= b0 * 60 && n <= b1 * 60 ? '<div class="kn-now" id="knNow" style="top:' + ((n - b0 * 60) / 60 * HH).toFixed(1) + 'px"><span>' + m2d(n) + '</span></div>' : '';
    return '<div class="kn-tlw"><div class="kn-tl" id="knTl" style="height:' + ((b1 - b0) * HH) + 'px;--hh:' + (HH / 2) + 'px">' + h + '<div class="kn-tl-q" id="knTlQ">' + blokH + nowL + '</div></div></div>';
  }
  function asboblar(){
    const s = S.kun, bl = bloklar(s), kecha = bloklar(sanaQosh(s, -1)).filter(k => !k.ok && k.tur !== 'dam'), qoldi = bl.filter(k => !k.ok);
    const shb = (S.soz && S.soz.shablonlar) || [];
    return '<div class="kn-asb"><div class="kn-asb-l"><button type="button" class="kn-btn kn-btn-a" data-knyangi>' + ic('plus') + 'Blok qo‘shish</button>' +
      '<div class="kn-dd"><button type="button" class="kn-btn" data-knmenyu="shab">' + ic('tpl') + 'Shablon</button>' + (S.menyu === 'shab' ? '<div class="kn-dd-m">' +
        shb.map(x => '<button type="button" data-knshab="' + esc(x.id) + '"><b>' + esc(x.nom) + '</b><small>' + (x.bloklar || []).length + ' ta blok' + ((x.kunlar || []).length ? ' · ' + x.kunlar.map(i => HQ[i]).join(', ') : '') + '</small></button>').join('') +
        (bl.length ? '<button type="button" data-knshabsaq><b>+ Shu kunni shablon qilish</b><small>Keyin bir bosishda qo‘llaysiz</small></button>' : '') + (!shb.length && !bl.length ? '<p>Shablon yo‘q. Avval kunni tuzing.</p>' : '') + '</div>' : '') + '</div>' +
      '<div class="kn-dd"><button type="button" class="kn-btn" data-knmenyu="yana">' + ic('more') + 'Yana</button>' + (S.menyu === 'yana' ? '<div class="kn-dd-m">' +
        '<button type="button" data-knkecha' + (kecha.length ? '' : ' disabled') + '><b>Kechagi bajarilmaganlarni olib kelish</b><small>' + (kecha.length ? kecha.length + ' ta blok' : 'Yo‘q') + '</small></button>' +
        '<button type="button" data-knertaga' + (qoldi.length ? '' : ' disabled') + '><b>Bajarilmaganlarni ertaga ko‘chirish</b><small>' + (qoldi.length ? qoldi.length + ' ta blok' : 'Hammasi bajarilgan') + '</small></button>' +
        '<button type="button" data-knnusxa><b>Kunni boshqa sanaga nusxalash</b><small>Masalan, ertangi kunga</small></button>' +
        '<button type="button" class="qiz" data-kntoza' + (bl.length ? '' : ' disabled') + '><b>Kunni tozalash</b><small>Barcha bloklar o‘chadi</small></button></div>' : '') + '</div></div>' +
      '<span class="kn-holat" id="knHolat" data-h="' + S.holat + '"></span></div>';
  }

  function yonChiz(){
    const el = $('#knYon'); if(!el) return;
    el.innerHTML = yonHtml();
  }
  function yonHtml(){
    const s = S.kun, k = kunOl(s), top = [0, 1, 2].map(i => (k.top3 || [])[i] || { t: '', ok: false });
    const od = (S.soz && S.soz.odatlar) || [], x = k.xulosa || {};
    const bugunmi = (y, kun) => { if(y.sana === kun) return true; if(!y.sana || y.sana > kun || !y.takror || y.takror === 'yoq') return false; if(y.takror === 'kun') return true; if(y.takror === 'hafta') return Math.round((Date.parse(kun) - Date.parse(y.sana)) / 864e5) % 7 === 0; if(y.takror === 'oy') return y.sana.slice(8) === kun.slice(8); return false; };
    const bajar = (y) => y.takror && y.takror !== 'yoq' ? (y.bajarilganKunlar || []).includes(s) : !!y.bajarildi;
    const ulangan = new Set((k.bloklar || []).map(b => b.ishId).filter(Boolean));
    const ishlar = (S.ishlar || []).filter(y => bugunmi(y, s) && !bajar(y) && !ulangan.has(y.id)).sort((a, b) => (b.muhim - a.muhim) || String(a.vaqt || '99').localeCompare(String(b.vaqt || '99')));
    const kech = (S.ishlar || []).filter(y => s === bugun() && (!y.takror || y.takror === 'yoq') && !y.bajarildi && y.sana && y.sana < s && !ulangan.has(y.id));
    const kart = (ik, n, ichi, qo) => '<section class="kn-k">' + '<header><span>' + ic(ik) + n + '</span>' + (qo || '') + '</header>' + ichi + '</section>';
    return kart('target', 'Kunning 3 asosiy ishi', '<div class="kn-top">' + top.map((q, i) => '<div class="kn-top-r' + (q.ok ? ' ok' : '') + '"><button type="button" class="kn-chk2" data-kntop="' + i + '"' + (q.t ? '' : ' disabled') + ' aria-label="Bajarildi">' + ic('ok') + '</button><input data-kntopi="' + i + '" maxlength="120" value="' + esc(q.t) + '" placeholder="' + ['Eng muhim ish — hal qiluvchi natija', 'Ikkinchi muhim ish', 'Uchinchi ish'][i] + '"></div>').join('') + '</div><p class="kn-izoh">Kun shu 3 ishni bajarsangiz — muvaffaqiyatli.</p>') +
      kart('fire', 'Odatlar', od.length ? '<div class="kn-od">' + od.map(o => { const on = !!(k.odat || {})[o.id], st = odatKetma(o.id); return '<button type="button" class="kn-od-b' + (on ? ' on' : '') + '" data-knodat="' + esc(o.id) + '"' + (s > bugun() ? ' disabled' : '') + '><span>' + ic('ok') + '</span><b>' + esc(o.nom) + '</b>' + (st ? '<em>' + st + ' kun</em>' : '') + '</button>'; }).join('') + '</div>' : '<p class="kn-izoh">Odat qo‘shish uchun ⚙ sozlamalarni oching.</p>', '<button type="button" class="kn-lnk" data-knsoz>Tahrirlash</button>') +
      (S.ishlar === null ? '' : kart('list', 'Maqsad va ishlardan', (ishlar.length || kech.length ? '<div class="kn-is">' + kech.concat(ishlar).slice(0, 12).map(y => '<div class="kn-is-r' + (y.sana < s ? ' kech' : '') + '"><div><b>' + (y.muhim ? '<em>!</em>' : '') + esc(y.nom) + '</b><small>' + (y.sana < s ? 'kechikkan · ' + y.sana.split('-').reverse().join('.') : y.vaqt ? 'soat ' + y.vaqt : 'vaqti belgilanmagan') + '</small></div><button type="button" class="kn-btn kn-btn-s" data-knjoy="' + esc(y.id) + '">Joylash' + ic('arrow') + '</button></div>').join('') + '</div>' : '<p class="kn-izoh">Bu kunga «Maqsad va ishlar» bo‘limida ish yo‘q yoki hammasi jadvalga joylangan.</p>'), '<button type="button" class="kn-lnk" data-knreja>Ochish</button>')) +
      kart('moon', 'Kun xulosasi', '<div class="kn-xl"><div class="kn-xl-q"><small>Kayfiyat</small><div class="kn-kf">' + KAYF.map((q, i) => '<button type="button" data-knkayf="' + (i + 1) + '" class="' + (x.kayfiyat === i + 1 ? 'on' : '') + '" title="' + q[1] + '">' + q[0] + '</button>').join('') + '</div></div>' +
        '<div class="kn-xl-q"><small>Energiya</small><div class="kn-en">' + [1, 2, 3, 4, 5].map(i => '<button type="button" data-knen="' + i + '" class="' + ((x.energiya || 0) >= i ? 'on' : '') + '" aria-label="' + i + '"></button>').join('') + '</div></div>' +
        '<label>Bugun nima yaxshi bo‘ldi?<textarea id="knXY" rows="2" maxlength="600" placeholder="Kichik g‘alabalar ham hisob">' + esc(x.yaxshi || '') + '</textarea></label>' +
        '<label>Nimani o‘rgandim / nimani yaxshilayman?<textarea id="knXS" rows="2" maxlength="600">' + esc(x.saboq || '') + '</textarea></label>' +
        '<label>Ertangi eng muhim ish<input id="knXE" maxlength="600" value="' + esc(x.ertaga || '') + '" placeholder="Ertangi «Asosiy ishlar»ga avtomatik qo‘shiladi"></label>' +
        '<button type="button" class="kn-btn kn-btn-a kn-btn-w" data-knxsaq>' + ic('ok') + 'Xulosani saqlash</button></div>');
  }

  function kunChiz(){
    return hozirKarta() + '<div class="kn-asos"><section class="kn-jad">' + asboblar() + tlChiz() + '<div class="kn-turlar">' + Object.keys(TUR).map(k => '<span style="--c:' + TUR[k].c + '">' + TUR[k].n + '</span>').join('') + '</div></section><aside class="kn-yon" id="knYon">' + yonHtml() + '</aside></div>';
  }

  /* ---------- HAFTA ---------- */
  function turBarlar(h){
    const jami = Object.values(h.tur).reduce((a, b) => a + b, 0);
    if(!jami) return '<p class="kn-izoh">Hali ma’lumot yo‘q.</p>';
    return '<div class="kn-tb">' + Object.keys(TUR).filter(k => h.tur[k]).sort((a, b) => h.tur[b] - h.tur[a]).map(k => '<div class="kn-tb-r" style="--c:' + TUR[k].c + '"><span>' + TUR[k].n + '</span><div><i style="width:' + Math.max(3, Math.round(h.tur[k] / jami * 100)) + '%"></i></div><b>' + soatK(h.tur[k]) + ' s</b><em>' + Math.round(h.tur[k] / jami * 100) + '%</em></div>').join('') + '</div>';
  }
  function haftaChiz(){
    const kunlar = haftaKunlari(S.kun), t = bugun(), h = hisob(kunlar), ot = hisob(haftaKunlari(sanaQosh(S.kun, -7)));
    const ust = kunlar.map(s => {
      const bl = bloklar(s), f = foiz(s), d = new Date(s + 'T00:00:00Z');
      return '<div class="kn-hk' + (s === t ? ' bugun' : '') + (s < t ? ' otgan' : '') + '"><button type="button" class="kn-hk-h" data-knkun="' + s + '"><span>' + HQ[d.getUTCDay()] + '</span><b>' + d.getUTCDate() + '</b>' + (f == null ? '<em class="b">—</em>' : '<em>' + f + '%</em>') + '</button>' +
        '<div class="kn-hk-b">' + (bl.length ? bl.map(k => '<button type="button" class="kn-hb' + (k.ok ? ' ok' : '') + '" data-knhb="' + s + '|' + k.id + '" style="--c:' + TUR[k.tur].c + '"><small>' + k.b + '</small><b>' + esc(k.nom) + '</b></button>').join('') : '<p>Reja yo‘q</p>') +
        '<button type="button" class="kn-hk-p" data-knyangi="' + s + '">' + ic('plus') + '</button></div></div>';
    }).join('');
    const farq = (a, b) => a == null || b == null ? '' : '<em class="' + (a >= b ? 'up' : 'dn') + '">' + (a >= b ? '+' : '−') + Math.abs(a - b) + '% o‘tgan haftaga</em>';
    return '<div class="kn-hafta">' + ust + '</div>' +
      '<div class="kn-st2"><section class="kn-k"><header><span>' + ic('chart') + 'Hafta natijasi</span></header><div class="kn-mk">' +
        '<div><small>Bajarilish</small><b>' + (h.foiz == null ? '—' : h.foiz + '%') + '</b>' + farq(h.foiz, ot.foiz) + '</div>' +
        '<div><small>Samarali vaqt</small><b>' + soatK(h.samarali) + ' soat</b>' + (ot.samarali ? '<em class="' + (h.samarali >= ot.samarali ? 'up' : 'dn') + '">' + (h.samarali >= ot.samarali ? '+' : '−') + soatK(Math.abs(h.samarali - ot.samarali)) + ' s o‘tgan haftaga</em>' : '') + '</div>' +
        '<div><small>Rejali kunlar</small><b>' + h.rejali + ' / 7</b></div>' +
        '<div><small>Odatlar</small><b>' + (h.odatF == null ? '—' : h.odatF + '%') + '</b></div>' +
        '<div><small>O‘rtacha kayfiyat</small><b>' + (h.kayfO == null ? '—' : KAYF[Math.round(h.kayfO) - 1][0] + ' ' + String(h.kayfO).replace('.', ',')) + '</b></div></div></section>' +
      '<section class="kn-k"><header><span>' + ic('clock') + 'Vaqt qayerga ketdi</span></header>' + turBarlar(h) + '</section></div>' + maslahatlar(kunlar, 'hafta');
  }

  /* ---------- OY ---------- */
  function oyChiz(){
    const t = bugun(), oy = S.kun.slice(0, 7), tori = oyTori(S.kun), h = hisob(oyKunlari(S.kun));
    const kat = tori.map(s => {
      const f = foiz(s), bl = bloklar(s), k = kunOl(s), d = +s.slice(8), boshqa = s.slice(0, 7) !== oy;
      const dar = f == null ? 0 : f >= 80 ? 4 : f >= 60 ? 3 : f >= 30 ? 2 : 1;
      return '<button type="button" class="kn-ok' + (boshqa ? ' tash' : '') + (s === t ? ' bugun' : '') + (s > t ? ' kel' : '') + '" data-knkun="' + s + '" data-d="' + dar + '"><span>' + d + '</span>' +
        (bl.length ? '<b>' + (f == null ? '' : f + '%') + '</b><small>' + bl.length + ' blok</small><i style="width:' + (f || 0) + '%"></i>' : '') + (k.xulosa && k.xulosa.kayfiyat ? '<em>' + KAYF[k.xulosa.kayfiyat - 1][0] + '</em>' : '') + '</button>';
    }).join('');
    const odat = ((S.soz && S.soz.odatlar) || []).map(o => { const ss = oyKunlari(S.kun).filter(s => s <= t), n = ss.filter(s => (kunOl(s).odat || {})[o.id]).length; return { o, n, max: ss.length }; });
    return '<div class="kn-oyw"><section class="kn-k kn-oy"><div class="kn-oy-h">' + ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'].map(x => '<span>' + x + '</span>').join('') + '</div><div class="kn-oy-g">' + kat + '</div>' +
      '<div class="kn-leg"><span>Bajarilish:</span><i data-d="1"></i>&lt;30%<i data-d="2"></i>30–59%<i data-d="3"></i>60–79%<i data-d="4"></i>80%+</div></section>' +
      '<div class="kn-oy-y"><section class="kn-k"><header><span>' + ic('chart') + 'Oy natijasi</span></header><div class="kn-mk kn-mk2">' +
        '<div><small>Bajarilish</small><b>' + (h.foiz == null ? '—' : h.foiz + '%') + '</b></div><div><small>Rejali kunlar</small><b>' + h.rejali + '</b></div>' +
        '<div><small>Samarali vaqt</small><b>' + soatK(h.samarali) + ' s</b></div><div><small>Bajarilgan bloklar</small><b>' + h.okB + '</b></div>' +
        '<div><small>Odatlar</small><b>' + (h.odatF == null ? '—' : h.odatF + '%') + '</b></div><div><small>Kayfiyat</small><b>' + (h.kayfO == null ? '—' : String(h.kayfO).replace('.', ',') + ' / 5') + '</b></div></div></section>' +
      (odat.length ? '<section class="kn-k"><header><span>' + ic('fire') + 'Odatlar shu oy</span></header><div class="kn-tb">' + odat.map(x => '<div class="kn-tb-r" style="--c:#6E8FFF"><span>' + esc(x.o.nom) + '</span><div><i style="width:' + (x.max ? Math.round(x.n / x.max * 100) : 0) + '%"></i></div><b>' + x.n + '/' + x.max + '</b><em>' + odatKetma(x.o.id) + ' kun</em></div>').join('') + '</div></section>' : '') +
      '<section class="kn-k"><header><span>' + ic('clock') + 'Vaqt qayerga ketdi</span></header>' + turBarlar(h) + '</section></div></div>' + maslahatlar(oyKunlari(S.kun), 'oy');
  }

  /* ---------- shaxsiy tavsiyalar ---------- */
  function maslahatlar(sanalar, davr){
    const t = bugun(), ss = sanalar.filter(s => s <= t), h = hisob(ss), m = [];
    const rejasiz = ss.filter(s => !bloklar(s).length).length;
    if(ss.length >= 3 && rejasiz / ss.length > .3) m.push(['list', 'Rejasiz kunlar: <b>' + rejasiz + ' ta</b>', 'Shu ' + (davr === 'oy' ? 'oyda' : 'haftada') + ' ' + rejasiz + ' kun rejasiz o‘tgan. Kechqurun 5 daqiqa ajratib ertangi kunni tuzib qo‘ying — Telegram ham eslatadi.']);
    const hk2 = {}; ss.forEach(s => { const f = foiz(s); if(f != null){ const d = hk(s); (hk2[d] = hk2[d] || []).push(f); } });
    const hO = Object.entries(hk2).filter(([, a]) => a.length >= 1).map(([d, a]) => [+d, a.reduce((x, y) => x + y, 0) / a.length]);
    if(hO.length >= 3){ hO.sort((a, b) => b[1] - a[1]); const e = hO[0], y = hO[hO.length - 1]; if(e[1] - y[1] >= 15) m.push(['chart', 'Eng samarali kun: <b>' + HAFTA[e[0]] + '</b>', HAFTA[e[0]] + ' kunlari o‘rtacha ' + Math.round(e[1]) + '% bajarasiz, ' + HAFTA[y[0]].toLowerCase() + ' kunlari — ' + Math.round(y[1]) + '%. Eng muhim ishlarni ' + HAFTA[e[0]].toLowerCase() + 'ga qo‘ying, ' + HAFTA[y[0]].toLowerCase() + 'ni yengilroq rejalang.']); }
    const jami = Object.values(h.tur).reduce((a, b) => a + b, 0);
    if(jami >= 300){ const sot = (h.tur.sotuv || 0) / jami; if(sot < .2) m.push(['bolt', 'Sotuvga vaqt kam: <b>' + Math.round(sot * 100) + '%</b>', 'Daromad aynan sotuv va mijozlar bilan ishlashdan keladi. Har kuni kamida 2 soatlik «Sotuv / mijoz» blokini kunning eng tetik vaqtiga qo‘ying.']); }
    if(h.jamiB >= 10 && h.foiz != null && h.foiz < 50) m.push(['target', 'Reja haddan tashqari og‘ir', 'Bloklarning faqat ' + h.foiz + '% bajarilgan. Kuniga kamroq, lekin aniq blok qo‘ying va bloklar orasida 10–15 daqiqa bo‘sh joy qoldiring.']);
    const sportK = [], sportsiz = []; ss.forEach(s => { const k = kunOl(s), kf = k.xulosa && k.xulosa.kayfiyat; if(!kf) return; const sp = (k.bloklar || []).some(b => b.tur === 'sport' && b.ok) || (k.odat || {}).sport; (sp ? sportK : sportsiz).push(kf); });
    const or = (a) => a.reduce((x, y) => x + y, 0) / a.length;
    if(sportK.length >= 2 && sportsiz.length >= 2 && or(sportK) - or(sportsiz) >= .4) m.push(['fire', 'Sport kayfiyatni ko‘taradi', 'Sport qilgan kunlaringizda kayfiyat o‘rtacha <b>' + or(sportK).toFixed(1).replace('.', ',') + '</b>, qilmaganlarda — ' + or(sportsiz).toFixed(1).replace('.', ',') + '. Ertalabki sportni tashlamang.']);
    const st = ketma(); if(st >= 3) m.push(['fire', st + ' kun ketma-ket!', 'Zanjirni uzmang: bugun ham kamida 60% bajaring. Har bir kun odatni mustahkamlaydi.']);
    if(!m.length) m.push(['bulb', 'Davom eting', 'Har kuni reja tuzib, kechqurun xulosa yozsangiz — bu yerda shaxsiy tavsiyalar paydo bo‘ladi: qaysi kun samarali, vaqt qayerga ketyapti, nima kayfiyatni ko‘taradi.']);
    return '<section class="kn-k kn-msl"><header><span>' + ic('bulb') + 'Siz uchun tavsiyalar</span></header><div class="kn-msl-g">' + m.slice(0, 4).map(x => '<div class="kn-msl-i">' + ic(x[0]) + '<div><b>' + x[1] + '</b><p>' + x[2] + '</p></div></div>').join('') + '</div></section>';
  }

  /* ---------- asosiy chizish ---------- */
  function chiz(){
    const root = $('#kn'); if(!root) return;
    if(S.xato && !S.yuklandi){ root.innerHTML = '<div class="kn-xato"><b>Kun tartibi yuklanmadi</b><small>' + esc(S.xato) + '</small><button type="button" class="kn-btn kn-btn-a" data-knqayta>Qayta urinish</button></div>'; return; }
    if(!S.yuklandi) return;
    const skrol = window.scrollY;
    root.innerHTML = hero() + (S.kor === 'kun' ? kunChiz() : S.kor === 'hafta' ? haftaChiz() : oyChiz());
    holatYoz(S.holat === 'ok' ? '' : S.holat);
    if(S.kor === 'kun' && !S.skrollandi){
      S.skrollandi = true;
      const w = $('.kn-tlw', root), bl = bloklar(S.kun), hz = hozirDaq();
      let n = bl[0] ? d2m(bl[0].b) : 8 * 60;
      if(S.kun === bugun()){ const j = bl.find(k => d2m(k.b) <= hz && hz < d2m(k.t)); n = j ? Math.min(d2m(j.b), hz - 60) : hz - 60; }
      if(w && S.tl) w.scrollTop = Math.max(0, (n - S.tl.b0 * 60) / 60 * S.tl.HH - 16);
    }
    if(Math.abs(window.scrollY - skrol) > 2) window.scrollTo(0, skrol);
  }
  function jonli(){
    const pane = $('#paneKun');
    if(!pane || !S.yuklandi || pane.offsetParent === null || S.kor !== 'kun' || S.drag || S.fokus || $('.kn-m-ov.on')) return;
    if(document.activeElement && pane.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    const w = $('.kn-tlw'), st = w ? w.scrollTop : 0;
    chiz();
    const w2 = $('.kn-tlw'); if(w2) w2.scrollTop = st;
  }

  /* ---------- amallar ---------- */
  function bosKun(s, b, t){
    const bl = bloklar(s);
    for(let m = Math.max(b, 0); m + t <= 24 * 60; m += 15){ if(!bl.some(k => d2m(k.b) < m + t && m < d2m(k.t))) return m; }
    return b;
  }
  function blokOzgar(id, fn, sana){
    const s = sana || S.kun, bl = bloklar(s).map(k => Object.assign({}, k)), k = bl.find(x => x.id === id); if(!k) return null;
    fn(k); bloklarSaqla(s, bl); return k;
  }
  function okAlmash(id, sana){
    const s = sana || S.kun;
    const k = blokOzgar(id, (x) => { x.ok = !x.ok; }, s);
    if(k && k.ishId && S.ishlar){
      const y = S.ishlar.find(z => z.id === k.ishId);
      if(y){ const takr = y.takror && y.takror !== 'yoq';
        chaqir('admin-reja', 'belgi', takr ? { id: y.id, maydon: 'kun', sana: s, qiymat: k.ok } : { id: y.id, maydon: 'bajarildi', qiymat: k.ok }).then(j => { if(j.yozuv) Object.assign(y, j.yozuv); }).catch(() => {}); }
    }
    if(k && k.ok){ const bl = bloklar(s); if(bl.length && bl.every(x => x.ok)) toast('Barcha bloklar bajarildi — zo‘r kun! 🔥'); }
    chiz();
  }
  function shablonQolla(id, sana){
    const s = sana || S.kun, x = ((S.soz && S.soz.shablonlar) || []).find(z => z.id === id); if(!x) return;
    const bl = bloklar(s), qosh = (x.bloklar || []).filter(n => !bl.some(k => k.b === n.b && k.nom === n.nom)).map(n => ({ id: yangiId(), b: n.b, t: n.t, nom: n.nom, tur: n.tur || 'ish', izoh: '', ok: false, muhim: false }));
    bloklarSaqla(s, bl.concat(qosh)); S.menyu = ''; toast('«' + x.nom + '» qo‘llandi: ' + qosh.length + ' ta blok'); chiz();
  }
  function kechaniOl(){
    const s = S.kun, kecha = bloklar(sanaQosh(s, -1)).filter(k => !k.ok && k.tur !== 'dam'); if(!kecha.length) return;
    const bl = bloklar(s), q = [];
    kecha.forEach(k => { const m = daqiqa(k), b = bosKun(s, d2m(k.b), m); const y = { id: yangiId(), b: m2d(b), t: m2d(b + m), nom: k.nom, tur: k.tur, izoh: k.izoh || '', ok: false, muhim: k.muhim, ishId: k.ishId }; bl.push(y); q.push(y); });
    bloklarSaqla(s, bl); S.menyu = ''; toast(q.length + ' ta blok bugunga olib kelindi'); chiz();
  }
  function ertagaKochir(){
    const s = S.kun, e = sanaQosh(s, 1), qoldi = bloklar(s).filter(k => !k.ok); if(!qoldi.length) return;
    const be = bloklar(e).map(k => Object.assign({}, k));
    qoldi.forEach(k => { const m = daqiqa(k), b = (function(){ for(let x = d2m(k.b); x + m <= 1440; x += 15){ if(!be.some(z => d2m(z.b) < x + m && x < d2m(z.t))) return x; } return d2m(k.b); })(); be.push({ id: yangiId(), b: m2d(b), t: m2d(b + m), nom: k.nom, tur: k.tur, izoh: k.izoh || '', ok: false, muhim: k.muhim, ishId: k.ishId }); });
    bloklarSaqla(e, be); bloklarSaqla(s, bloklar(s).filter(k => k.ok)); S.menyu = ''; toast(qoldi.length + ' ta blok ertaga ko‘chirildi'); chiz();
  }
  function ishJoyla(id){
    const y = (S.ishlar || []).find(z => z.id === id); if(!y) return;
    const s = S.kun, n = s === bugun() ? Math.ceil(hozirDaq() / 15) * 15 : ((S.soz && S.soz.boshSoat) || 8) * 60 + 120;
    const xohish = /^\d{2}:\d{2}$/.test(y.vaqt || '') ? d2m(y.vaqt) : n, b = bosKun(s, xohish, 60);
    bloklarSaqla(s, bloklar(s).concat([{ id: yangiId(), b: m2d(b), t: m2d(b + 60), nom: y.nom, tur: 'ish', izoh: y.izoh ? String(y.izoh).slice(0, 500) : '', ok: false, muhim: !!y.muhim, ishId: y.id }]));
    toast('«' + y.nom + '» ' + m2d(b) + ' ga joylandi'); chiz();
  }

  /* ---------- oynalar ---------- */
  function oyna(html, kl){
    let ov = $('#knOv');
    if(!ov){ ov = document.createElement('div'); ov.id = 'knOv'; ov.className = 'kn-m-ov'; document.body.appendChild(ov);
      ov.addEventListener('mousedown', (e) => { if(e.target === ov) oynaYop(); });
      document.addEventListener('keydown', (e) => { if(e.key === 'Escape' && ov.classList.contains('on')) oynaYop(); }); }
    ov.innerHTML = '<div class="kn-m ' + (kl || '') + '" role="dialog" aria-modal="true">' + html + '</div>';
    ov.classList.add('on'); document.body.classList.add('kn-qulf');
    $$('[data-knyop]', ov).forEach(b => b.addEventListener('click', oynaYop));
    return ov.firstChild;
  }
  function oynaYop(){ const ov = $('#knOv'); if(ov){ ov.classList.remove('on'); ov.innerHTML = ''; } document.body.classList.remove('kn-qulf'); }

  function blokOyna(sana, id, b0, t0){
    const s = sana || S.kun, k = id ? bloklar(s).find(x => x.id === id) : null;
    const n = s === bugun() ? Math.ceil(hozirDaq() / 30) * 30 : 9 * 60;
    const bb = k ? k.b : m2d(b0 != null ? b0 : bosKun(s, n, 60)), tt = k ? k.t : m2d(t0 != null ? t0 : d2m(bb) + 60);
    let tur = k ? k.tur : 'ish', muhim = k ? !!k.muhim : false;
    const pn = oyna('<header class="kn-m-h"><div><span>' + (k ? 'Blokni tahrirlash' : 'Yangi blok') + '</span><h3>' + HAFTA[hk(s)] + ', ' + sanaUz(s) + '</h3></div><button type="button" class="kn-x" data-knyop aria-label="Yopish">' + ic('x') + '</button></header>' +
      '<div class="kn-m-b"><label class="kn-f">Nima qilasiz?<input id="kmNom" maxlength="120" value="' + esc(k ? k.nom : '') + '" placeholder="Masalan: Mijozlarga qo‘ng‘iroq — 20 ta" autocomplete="off"></label>' +
        '<div class="kn-f2"><label class="kn-f">Boshlanishi<input type="time" id="kmB" step="300" value="' + bb + '"></label><label class="kn-f">Tugashi<input type="time" id="kmT" step="300" value="' + (tt === '24:00' ? '23:59' : tt) + '"></label></div>' +
        '<div class="kn-dv" id="kmDv">' + [15, 30, 45, 60, 90, 120, 180].map(m => '<button type="button" data-dv="' + m + '">' + (m < 60 ? m + ' daq' : (m / 60 + ' soat').replace('.5', ',5')) + '</button>').join('') + '</div>' +
        '<div class="kn-f"><span>Turi</span><div class="kn-tc" id="kmTur">' + Object.keys(TUR).map(x => '<button type="button" data-tur="' + x + '" style="--c:' + TUR[x].c + '" class="' + (x === tur ? 'on' : '') + '">' + TUR[x].n + '</button>').join('') + '</div></div>' +
        '<button type="button" class="kn-sw' + (muhim ? ' on' : '') + '" id="kmMuh"><i></i><span><b>Muhim</b><small>Ertalabki rejada va eslatmada ❗️ bilan ajratiladi</small></span></button>' +
        '<label class="kn-f">Izoh<textarea id="kmIz" rows="2" maxlength="500" placeholder="Kerakli tafsilot, havola, telefon…">' + esc(k ? k.izoh || '' : '') + '</textarea></label>' +
        '<p class="kn-xt" id="kmX"></p></div>' +
      '<footer class="kn-m-f">' + (k ? '<button type="button" class="kn-btn kn-btn-q" id="kmOch">' + ic('trash') + 'O‘chirish</button>' : '') + '<span></span><button type="button" class="kn-btn" data-knyop>Bekor qilish</button><button type="button" class="kn-btn kn-btn-a" id="kmSaq">' + ic('ok') + 'Saqlash</button></footer>', 'kn-m-blok');
    const nom = $('#kmNom', pn); setTimeout(() => { if(!k) nom.focus(); }, 60);
    $('#kmDv', pn).addEventListener('click', (e) => { const x = e.target.closest('[data-dv]'); if(!x) return; $('#kmT', pn).value = m2d(Math.min(1439, d2m($('#kmB', pn).value) + Number(x.dataset.dv))); });
    $('#kmTur', pn).addEventListener('click', (e) => { const x = e.target.closest('[data-tur]'); if(!x) return; tur = x.dataset.tur; $$('[data-tur]', pn).forEach(z => z.classList.toggle('on', z === x)); });
    $('#kmMuh', pn).addEventListener('click', (e) => { muhim = !muhim; e.currentTarget.classList.toggle('on', muhim); });
    const saq = () => {
      const v = { nom: nom.value.trim(), b: $('#kmB', pn).value, t: $('#kmT', pn).value };
      if(v.t === '23:59') v.t = '24:00';
      if(!v.nom){ $('#kmX', pn).textContent = 'Nima qilishingizni yozing'; nom.focus(); return; }
      if(!/^\d{2}:\d{2}$/.test(v.b) || !/^\d{2}:\d{2}$/.test(v.t) || d2m(v.t) <= d2m(v.b)){ $('#kmX', pn).textContent = 'Tugash vaqti boshlanishidan keyin bo‘lsin'; return; }
      const bl = bloklar(s).map(x => Object.assign({}, x));
      if(k){ const x = bl.find(z => z.id === k.id); Object.assign(x, v, { tur, muhim, izoh: $('#kmIz', pn).value.trim() }); }
      else bl.push(Object.assign({ id: yangiId(), ok: false }, v, { tur, muhim, izoh: $('#kmIz', pn).value.trim() }));
      bloklarSaqla(s, bl); oynaYop(); chiz();
    };
    $('#kmSaq', pn).addEventListener('click', saq);
    nom.addEventListener('keydown', (e) => { if(e.key === 'Enter'){ e.preventDefault(); saq(); } });
    if(k) $('#kmOch', pn).addEventListener('click', () => { bloklarSaqla(s, bloklar(s).filter(x => x.id !== k.id)); oynaYop(); toast('Blok o‘chirildi'); chiz(); });
  }

  function sozOyna(){
    const z = JSON.parse(JSON.stringify(S.soz || {}));
    z.odatlar = z.odatlar || []; z.shablonlar = z.shablonlar || [];
    const soatOpt = (a, b, v) => Array.from({ length: b - a + 1 }, (_, i) => a + i).map(h => '<option value="' + h + '"' + (h === v ? ' selected' : '') + '>' + p2(h % 24) + ':00' + (h === 24 ? ' (yarim tun)' : '') + '</option>').join('');
    const odatH = () => z.odatlar.map((o, i) => '<div class="kn-sr"><input data-odn="' + i + '" maxlength="60" value="' + esc(o.nom) + '"><button type="button" class="kn-ikb2" data-odo="' + i + '" aria-label="O‘chirish">' + ic('trash') + '</button></div>').join('') || '<p class="kn-izoh">Odat yo‘q</p>';
    const shabH = () => z.shablonlar.map((x, i) => '<div class="kn-sh"><div><b>' + esc(x.nom) + '</b><small>' + x.bloklar.length + ' ta blok · bo‘sh kunda taklif qilinadi:</small><div class="kn-hq">' + [1, 2, 3, 4, 5, 6, 0].map(d => '<button type="button" data-shk="' + i + '|' + d + '" class="' + ((x.kunlar || []).includes(d) ? 'on' : '') + '">' + HQ[d] + '</button>').join('') + '</div></div><button type="button" class="kn-ikb2" data-sho="' + i + '" aria-label="O‘chirish">' + ic('trash') + '</button></div>').join('') || '<p class="kn-izoh">Shablon yo‘q. Kunni tuzib, «Shablon → Shu kunni shablon qilish»ni bosing.</p>';
    const tg = (id, on, n, iz) => '<button type="button" class="kn-sw' + (on ? ' on' : '') + '" data-sw="' + id + '"><i></i><span><b>' + n + '</b><small>' + iz + '</small></span></button>';
    const pn = oyna('<header class="kn-m-h"><div><span>Kun tartibi</span><h3>Sozlamalar</h3></div><button type="button" class="kn-x" data-knyop aria-label="Yopish">' + ic('x') + '</button></header>' +
      '<div class="kn-m-b kn-m-2"><div class="kn-col">' +
        '<div class="kn-sec"><span class="kn-sec-n">' + ic('clock') + 'Kun soatlari</span><div class="kn-f2"><label class="kn-f">Kun boshlanishi<select id="ksB">' + soatOpt(0, 12, z.boshSoat) + '</select></label><label class="kn-f">Kun tugashi<select id="ksT">' + soatOpt(16, 24, z.oxirSoat) + '</select></label></div></div>' +
        '<div class="kn-sec"><span class="kn-sec-n">' + ic('bell') + 'Telegram eslatmalari</span>' + (S.tgBor ? '' : '<p class="kn-ogoh">Telegram chat ulanmagan. «Maqsad va ishlar» → Sozlamalar bo‘limida chat ID ni kiriting.</p>') +
          tg('tg', z.tg !== false, 'Eslatmalar yoqilgan', 'Barcha Telegram xabarlari') +
          '<label class="kn-f">Blok boshlanishidan oldin<select id="ksE">' + [[0, 'Eslatmasin'], [5, '5 daqiqa oldin'], [10, '10 daqiqa oldin'], [15, '15 daqiqa oldin'], [30, '30 daqiqa oldin']].map(([v, n]) => '<option value="' + v + '"' + (v === z.eslatmaDaq ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></label>' +
          '<div class="kn-f2b">' + tg('ertalab', z.ertalab !== false, 'Ertalabki reja', 'Bugungi bloklar ro‘yxati') + '<input type="time" id="ksEV" value="' + esc(z.ertalabVaqt || '07:00') + '"></div>' +
          '<div class="kn-f2b">' + tg('kechki', z.kechki !== false, 'Kechki yakun', 'Natija + ertangi reja eslatmasi') + '<input type="time" id="ksKV" value="' + esc(z.kechkiVaqt || '21:30') + '"></div>' +
          '<button type="button" class="kn-btn" id="ksSin">' + ic('bell') + 'Sinov xabari yuborish</button></div></div>' +
      '<div class="kn-col"><div class="kn-sec"><span class="kn-sec-n">' + ic('fire') + 'Odatlar (har kuni belgilanadi)</span><div id="ksOd">' + odatH() + '</div><div class="kn-sr"><input id="ksOdY" maxlength="60" placeholder="Yangi odat, masalan: 10 ming qadam"><button type="button" class="kn-btn" id="ksOdQ">' + ic('plus') + 'Qo‘shish</button></div></div>' +
        '<div class="kn-sec"><span class="kn-sec-n">' + ic('tpl') + 'Shablonlar</span><div id="ksSh">' + shabH() + '</div></div></div>' +
      '<p class="kn-xt" id="ksX"></p></div>' +
      '<footer class="kn-m-f"><span></span><button type="button" class="kn-btn" data-knyop>Bekor qilish</button><button type="button" class="kn-btn kn-btn-a" id="ksSaq">' + ic('ok') + 'Saqlash</button></footer>', 'kn-m-soz');
    const sw = {}; $$('[data-sw]', pn).forEach(b => { sw[b.dataset.sw] = b.classList.contains('on'); b.addEventListener('click', () => { sw[b.dataset.sw] = !sw[b.dataset.sw]; b.classList.toggle('on', sw[b.dataset.sw]); }); });
    const odYig = () => { $$('[data-odn]', pn).forEach(i => { z.odatlar[+i.dataset.odn].nom = i.value; }); };
    pn.addEventListener('click', (e) => {
      const o = e.target.closest('[data-odo]'); if(o){ odYig(); z.odatlar.splice(+o.dataset.odo, 1); $('#ksOd', pn).innerHTML = odatH(); return; }
      const sh = e.target.closest('[data-sho]'); if(sh){ z.shablonlar.splice(+sh.dataset.sho, 1); $('#ksSh', pn).innerHTML = shabH(); return; }
      const sk = e.target.closest('[data-shk]'); if(sk){ const [i, d] = sk.dataset.shk.split('|').map(Number), x = z.shablonlar[i]; x.kunlar = x.kunlar || []; const j = x.kunlar.indexOf(d); if(j > -1) x.kunlar.splice(j, 1); else x.kunlar.push(d); sk.classList.toggle('on', j < 0); }
    });
    $('#ksOdQ', pn).addEventListener('click', () => { const i = $('#ksOdY', pn), v = i.value.trim(); if(!v) return; odYig(); z.odatlar.push({ id: 'o' + Date.now().toString(36), nom: v }); i.value = ''; $('#ksOd', pn).innerHTML = odatH(); });
    $('#ksOdY', pn).addEventListener('keydown', (e) => { if(e.key === 'Enter'){ e.preventDefault(); $('#ksOdQ', pn).click(); } });
    $('#ksSin', pn).addEventListener('click', async (e) => { const b = e.currentTarget; b.disabled = true; try{ const j = await api('sinov'); toast(j.ok ? 'Sinov xabari yuborildi — Telegramni tekshiring' : j.error); }catch(er){ toast(er.message, 'error'); } b.disabled = false; });
    $('#ksSaq', pn).addEventListener('click', async (e) => {
      odYig();
      const b = e.currentTarget; b.disabled = true;
      const v = Object.assign(z, { boshSoat: +$('#ksB', pn).value, oxirSoat: +$('#ksT', pn).value, eslatmaDaq: +$('#ksE', pn).value, tg: sw.tg, ertalab: sw.ertalab, kechki: sw.kechki, ertalabVaqt: $('#ksEV', pn).value, kechkiVaqt: $('#ksKV', pn).value });
      v.odatlar = v.odatlar.filter(o => o.nom.trim());
      try{ const j = await api('soz_saqla', { soz: v }); S.soz = j.soz; S.skrollandi = false; oynaYop(); toast('Sozlamalar saqlandi'); chiz(); }
      catch(er){ $('#ksX', pn).textContent = er.message; b.disabled = false; }
    });
  }

  function nusxaOyna(){
    const s = S.kun, e = sanaQosh(s, 1);
    const pn = oyna('<header class="kn-m-h"><div><span>Nusxalash</span><h3>' + sanaUz(s) + ' rejasini…</h3></div><button type="button" class="kn-x" data-knyop aria-label="Yopish">' + ic('x') + '</button></header>' +
      '<div class="kn-m-b"><label class="kn-f">Qaysi sanaga<input type="date" id="knNs" value="' + e + '"></label><p class="kn-izoh">Bloklar «bajarilmagan» holatda qo‘shiladi. U kundagi mavjud bloklar o‘chmaydi.</p></div>' +
      '<footer class="kn-m-f"><span></span><button type="button" class="kn-btn" data-knyop>Bekor qilish</button><button type="button" class="kn-btn kn-btn-a" id="knNsQ">' + ic('copy') + 'Nusxalash</button></footer>', 'kn-m-kich');
    $('#knNsQ', pn).addEventListener('click', async () => {
      const d = $('#knNs', pn).value; if(!/^\d{4}-\d{2}-\d{2}$/.test(d) || d === s) return;
      await kerakli([d]);
      const bd = bloklar(d), q = bloklar(s).filter(k => !bd.some(x => x.b === k.b && x.nom === k.nom)).map(k => ({ id: yangiId(), b: k.b, t: k.t, nom: k.nom, tur: k.tur, izoh: k.izoh || '', ok: false, muhim: k.muhim }));
      bloklarSaqla(d, bd.concat(q)); oynaYop(); toast(q.length + ' ta blok ' + sanaUz(d) + 'ga nusxalandi');
    });
  }
  function shablonSaqlaOyna(){
    const s = S.kun;
    const pn = oyna('<header class="kn-m-h"><div><span>Shablon</span><h3>Shu kunni shablon qilish</h3></div><button type="button" class="kn-x" data-knyop aria-label="Yopish">' + ic('x') + '</button></header>' +
      '<div class="kn-m-b"><label class="kn-f">Shablon nomi<input id="knShN" maxlength="40" placeholder="Masalan: Shanba kuni"></label>' +
      '<div class="kn-f"><span>Qaysi kunlari taklif qilinsin</span><div class="kn-hq" id="knShK">' + [1, 2, 3, 4, 5, 6, 0].map(d => '<button type="button" data-d="' + d + '" class="' + (d === hk(s) ? 'on' : '') + '">' + HQ[d] + '</button>').join('') + '</div></div><p class="kn-xt" id="knShX"></p></div>' +
      '<footer class="kn-m-f"><span></span><button type="button" class="kn-btn" data-knyop>Bekor qilish</button><button type="button" class="kn-btn kn-btn-a" id="knShQ">' + ic('ok') + 'Saqlash</button></footer>', 'kn-m-kich');
    $('#knShK', pn).addEventListener('click', (e) => { const b = e.target.closest('[data-d]'); if(b) b.classList.toggle('on'); });
    $('#knShQ', pn).addEventListener('click', async (e) => {
      const nom = $('#knShN', pn).value.trim(); if(!nom){ $('#knShX', pn).textContent = 'Nom yozing'; return; }
      const z = JSON.parse(JSON.stringify(S.soz)); z.shablonlar = (z.shablonlar || []).concat([{ id: 's' + Date.now().toString(36), nom, kunlar: $$('#knShK .on', pn).map(b => +b.dataset.d), bloklar: bloklar(s).map(k => ({ b: k.b, t: k.t, nom: k.nom, tur: k.tur })) }]);
      e.currentTarget.disabled = true;
      try{ const j = await api('soz_saqla', { soz: z }); S.soz = j.soz; oynaYop(); S.menyu = ''; toast('Shablon saqlandi'); chiz(); }catch(er){ $('#knShX', pn).textContent = er.message; e.currentTarget.disabled = false; }
    });
  }

  /* ---------- fokus rejimi ---------- */
  function fokus(id){
    const k = bloklar(S.kun).find(x => x.id === id); if(!k) return;
    const s = S.kun, oxir = Date.parse(s + 'T00:00:00+05:00') + d2m(k.t) * 60000, boshT = Date.parse(s + 'T00:00:00+05:00') + d2m(k.b) * 60000;
    let ov = document.createElement('div'); ov.className = 'kn-fk'; document.body.appendChild(ov); document.body.classList.add('kn-qulf');
    ov.innerHTML = '<div class="kn-fk-i" style="--c:' + TUR[k.tur].c + '"><span class="kn-fk-l">Fokus rejimi · ' + k.b + '–' + k.t + '</span><h2>' + esc(k.nom) + '</h2>' +
      '<div class="kn-fk-r"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="54" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="6"/><circle id="knFkC" cx="60" cy="60" r="54" fill="none" stroke="#6E8FFF" stroke-width="6" stroke-linecap="round" stroke-dasharray="339.3" transform="rotate(-90 60 60)"/></svg><b id="knFkT">--:--</b><small>qoldi</small></div>' +
      (k.izoh ? '<p>' + esc(k.izoh) + '</p>' : '<p>Telefonni chetga qo‘ying. Faqat shu ish.</p>') +
      '<div class="kn-fk-a"><button type="button" class="kn-btn kn-btn-a" data-fk="ok">' + ic('ok') + 'Bajarildi</button><button type="button" class="kn-btn kn-btn-g" data-fk="yop">Chiqish</button></div></div>';
    const yangila = () => {
      const q = Math.max(0, oxir - Date.now()), j = Math.max(1, oxir - boshT), f = Math.min(1, Math.max(0, 1 - q / j));
      const m = Math.floor(q / 60000), sn = Math.floor(q / 1000) % 60;
      const t = $('#knFkT', ov); if(t) t.textContent = (m >= 60 ? Math.floor(m / 60) + ':' + p2(m % 60) : p2(m)) + ':' + p2(sn);
      const c = $('#knFkC', ov); if(c) c.setAttribute('stroke-dashoffset', (339.3 * (1 - f)).toFixed(1));
      if(q <= 0 && !S.fokus.tugadi){ S.fokus.tugadi = true; toast('«' + k.nom + '» vaqti tugadi'); }
    };
    const yop = () => { clearInterval(S.fokus.int); ov.remove(); document.body.classList.remove('kn-qulf'); S.fokus = null; chiz(); };
    S.fokus = { int: setInterval(yangila, 1000) }; yangila();
    ov.addEventListener('click', (e) => { const b = e.target.closest('[data-fk]'); if(!b) return; if(b.dataset.fk === 'ok' && !k.ok) okAlmash(k.id); yop(); });
    const esc2 = (e) => { if(e.key === 'Escape' && S.fokus){ document.removeEventListener('keydown', esc2); yop(); } }; document.addEventListener('keydown', esc2);
  }

  /* ---------- sudrash (ko'chirish va cho'zish) ---------- */
  function sudrashBosh(e){
    if(S.kor !== 'kun' || e.button > 0) return;
    const el = e.target.closest('.kn-b'); if(!el || e.target.closest('.kn-chk')) return;
    const k = bloklar(S.kun).find(x => x.id === el.dataset.kb); if(!k) return;
    const d = { el, k, y0: e.clientY, mode: e.target.closest('[data-knrs]') ? 'rs' : 'mv', b: d2m(k.b), t: d2m(k.t), siljidi: false, faol: e.pointerType !== 'touch', id: e.pointerId, top: parseFloat(el.style.top), h: parseFloat(el.style.height) };
    if(!d.faol){ d.tm = setTimeout(() => { d.faol = true; el.classList.add('sud'); if(navigator.vibrate) try{ navigator.vibrate(12); }catch(x){} }, 380); }
    S.drag = d;
  }
  function sudrashHar(e){
    const d = S.drag; if(!d || e.pointerId !== d.id) return;
    const dy = e.clientY - d.y0;
    if(!d.faol){ if(Math.abs(dy) > 8){ clearTimeout(d.tm); S.drag = null; } return; }
    if(Math.abs(dy) > 4) d.siljidi = true;
    if(!d.siljidi) return;
    e.preventDefault();
    d.el.classList.add('sud');
    const HH = S.tl.HH, dm = Math.round(dy / HH * 60 / 15) * 15;
    if(d.mode === 'mv'){ const len = d.t - d.b; let nb = Math.max(0, Math.min(1440 - len, d.b + dm)); d.nb = nb; d.nt = nb + len; d.el.style.top = (d.top + (nb - d.b) / 60 * HH) + 'px'; }
    else { let nt = Math.max(d.b + 15, Math.min(1440, d.t + dm)); d.nb = d.b; d.nt = nt; d.el.style.height = Math.max(22, (nt - d.b) / 60 * HH - 3) + 'px'; }
    const sm = $('small', d.el); if(sm) sm.textContent = m2d(d.nb) + '–' + m2d(d.nt) + ' · ' + davom(d.nt - d.nb);
  }
  function sudrashOxir(e){
    const d = S.drag; if(!d || (e.pointerId !== d.id && e.type !== 'pointercancel')) return;
    clearTimeout(d.tm); S.drag = null;
    if(d.siljidi && d.nb != null){
      d.el.dataset.endi = '1';
      if(d.nb !== d.b || d.nt !== d.t) blokOzgar(d.k.id, (x) => { x.b = m2d(d.nb); x.t = m2d(d.nt); });
      setTimeout(chiz, 0);
    } else d.el.classList.remove('sud');
  }

  /* ---------- hodisalar ---------- */
  function bosish(e){
    const t = e.target;
    if(t.closest('[data-knqayta]')){ S.yuklandi = false; S.xato = ''; yukla(); return; }
    if(!t.closest('.kn-dd') && S.menyu){ S.menyu = ''; chiz(); if(!t.closest('[data-knmenyu]')) return; }
    const a = (sel) => t.closest(sel);
    let x;
    if((x = a('[data-knnav]'))){ const v = +x.dataset.knnav; S.kun = v === 0 ? bugun() : S.kor === 'kun' ? sanaQosh(S.kun, v) : S.kor === 'hafta' ? sanaQosh(S.kun, v * 7) : (function(){ const d = new Date(S.kun.slice(0, 8) + '01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + v); return d.toISOString().slice(0, 10); })(); S.skrollandi = false; chiz(); kerakli(korinishSanalari()).then(y => { if(y) chiz(); }); return; }
    if((x = a('[data-knkor]'))){ S.kor = x.dataset.knkor; try{ localStorage.setItem('kn_kor', S.kor); }catch(er){} S.skrollandi = false; chiz(); kerakli(korinishSanalari()).then(y => { if(y) chiz(); }); return; }
    if((x = a('[data-knkun]'))){ S.kun = x.dataset.knkun; S.kor = 'kun'; S.skrollandi = false; try{ localStorage.setItem('kn_kor', 'kun'); }catch(er){} chiz(); kerakli(korinishSanalari()).then(y => { if(y) chiz(); }); return; }
    if((x = a('[data-knhb]'))){ const [s, id] = x.dataset.knhb.split('|'); blokOyna(s, id); return; }
    if(a('[data-knsanab]')){ const i = $('#knSana'); if(i){ try{ i.showPicker(); }catch(er){ i.focus(); i.click(); } } return; }
    if(a('[data-knsoz]')){ sozOyna(); return; }
    if((x = a('[data-knmenyu]'))){ S.menyu = S.menyu === x.dataset.knmenyu ? '' : x.dataset.knmenyu; chiz(); return; }
    if((x = a('[data-knshab]'))){ shablonQolla(x.dataset.knshab); return; }
    if(a('[data-knshabsaq]')){ S.menyu = ''; chiz(); shablonSaqlaOyna(); return; }
    if(a('[data-knkecha]')){ kechaniOl(); return; }
    if(a('[data-knertaga]')){ ertagaKochir(); return; }
    if(a('[data-knnusxa]')){ S.menyu = ''; chiz(); nusxaOyna(); return; }
    if(a('[data-kntoza]')){ if(confirm(sanaUz(S.kun) + ' — barcha bloklar o‘chirilsinmi?')){ bloklarSaqla(S.kun, []); S.menyu = ''; chiz(); } return; }
    if((x = a('[data-knyangi]'))){ blokOyna(x.dataset.knyangi || S.kun); return; }
    if((x = a('[data-knok]'))){ okAlmash(x.dataset.knok); return; }
    if((x = a('[data-knfokus]'))){ fokus(x.dataset.knfokus); return; }
    if((x = a('[data-knjoy]'))){ ishJoyla(x.dataset.knjoy); return; }
    if(a('[data-knreja]')){ const tb = document.querySelector('.tab[data-tab="reja"]'); if(tb) tb.click(); return; }
    if((x = a('[data-kntop]'))){ const k = kunOl(S.kun), top = [0, 1, 2].map(i => Object.assign({ t: '', ok: false }, (k.top3 || [])[i])); top[+x.dataset.kntop].ok = !top[+x.dataset.kntop].ok; saqla(S.kun, { top3: top }); yonChiz(); hisobYangila(); return; }
    if((x = a('[data-knodat]'))){ const o = Object.assign({}, kunOl(S.kun).odat || {}), id = x.dataset.knodat; if(o[id]) delete o[id]; else o[id] = true; saqla(S.kun, { odat: o }); yonChiz(); return; }
    if((x = a('[data-knkayf]'))){ $$('[data-knkayf]').forEach(b => b.classList.toggle('on', b === x)); return; }
    if((x = a('[data-knen]'))){ const n = +x.dataset.knen; $$('[data-knen]').forEach(b => b.classList.toggle('on', +b.dataset.knen <= n)); return; }
    if(a('[data-knxsaq]')){
      const kf = $('[data-knkayf].on'), en = $$('[data-knen].on').length;
      const v = { kayfiyat: kf ? +kf.dataset.knkayf : 0, energiya: en, yaxshi: $('#knXY').value.trim(), saboq: $('#knXS').value.trim(), ertaga: $('#knXE').value.trim() };
      saqla(S.kun, { xulosa: v }, true);
      if(v.ertaga){ const e2 = sanaQosh(S.kun, 1), ke = kunOl(e2), top = [0, 1, 2].map(i => Object.assign({ t: '', ok: false }, (ke.top3 || [])[i]));
        if(!top.some(q => q.t === v.ertaga)){ const bo = top.findIndex(q => !q.t); if(bo > -1){ top[bo] = { t: v.ertaga, ok: false }; saqla(e2, { top3: top }); } } }
      toast('Kun xulosasi saqlandi' + (v.ertaga ? ' · ertangi asosiy ishlarga qo‘shildi' : ''));
      return;
    }
    if(S.kor === 'kun'){
      const bl = a('.kn-b');
      if(bl){ if(bl.dataset.endi){ delete bl.dataset.endi; return; } if(!t.closest('.kn-chk')) blokOyna(S.kun, bl.dataset.kb); return; }
      const q = a('#knTl');
      if(q && S.tl){ const r = q.getBoundingClientRect(), y = e.clientY - r.top, m = S.tl.b0 * 60 + Math.floor(y / S.tl.HH * 60 / 30) * 30; blokOyna(S.kun, null, m, m + 60); }
    }
  }
  function hisobYangila(){ const h = $('.kn-hero'); if(h){ const w = document.createElement('div'); w.innerHTML = hero(); h.replaceWith(w.firstChild); } }
  function kiritish(e){
    const t = e.target;
    if(t.matches('[data-kntopi]')){
      const k = kunOl(S.kun), top = [0, 1, 2].map(i => Object.assign({ t: '', ok: false }, (k.top3 || [])[i]));
      top[+t.dataset.kntopi].t = t.value; if(!t.value.trim()) top[+t.dataset.kntopi].ok = false;
      saqla(S.kun, { top3: top });
      const chk = t.parentNode.querySelector('[data-kntop]'); if(chk) chk.disabled = !t.value.trim();
    }
  }
  function tugma(e){
    if(e.key === 'Enter' && e.target.matches('[data-kntopi]')){ e.preventDefault(); const n = $('[data-kntopi="' + (+e.target.dataset.kntopi + 1) + '"]'); if(n) n.focus(); else e.target.blur(); }
    if((e.key === 'Enter' || e.key === ' ') && e.target.matches('.kn-b')){ e.preventDefault(); blokOyna(S.kun, e.target.dataset.kb); }
  }

  function ornat(){
    const pane = $('#paneKun'); if(!pane || pane.dataset.kn) return;
    pane.dataset.kn = '1';
    pane.addEventListener('click', bosish);
    pane.addEventListener('input', kiritish);
    pane.addEventListener('keydown', tugma);
    pane.addEventListener('change', (e) => { if(e.target.id === 'knSana' && /^\d{4}-\d{2}-\d{2}$/.test(e.target.value)){ S.kun = e.target.value; S.skrollandi = false; chiz(); kerakli(korinishSanalari()).then(y => { if(y) chiz(); }); } });
    pane.addEventListener('pointerdown', sudrashBosh);
    document.addEventListener('pointermove', sudrashHar, { passive: false });
    document.addEventListener('pointerup', sudrashOxir);
    document.addEventListener('pointercancel', sudrashOxir);
    document.addEventListener('touchmove', (e) => { if(S.drag && S.drag.faol) e.preventDefault(); }, { passive: false });
    setInterval(jonli, 30000);
    document.addEventListener('visibilitychange', () => { if(!document.hidden) jonli(); });
    let en = window.innerWidth; window.addEventListener('resize', () => { if(Math.abs(window.innerWidth - en) > 60 && (en < 600) !== (window.innerWidth < 600)){ en = window.innerWidth; jonli(); } else en = window.innerWidth; });
  }

  /* Telegram tugmasidan kelganda (#kun) — bo'limni o'zi ochadi */
  function hashOch(){
    const h = String(location.hash || '').replace('#', '');
    if(h !== 'kun' && h !== 'reja') return;
    let n = 0;
    const t = setInterval(() => { n++;
      const tb = document.querySelector('.tab[data-tab="' + h + '"]');
      if(tb && tb.offsetParent !== null && window.firebase && firebase.auth && firebase.auth().currentUser){ clearInterval(t); tb.click(); try{ history.replaceState(null, '', location.pathname + location.search); }catch(e){} }
      if(n > 60) clearInterval(t);
    }, 500);
  }

  function init(){ ornat(); hashOch(); }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.KunPanel = { yukla: () => { ornat(); return yukla(); }, _S: S, _ichki: { joylash, hisob, ketma, bosKun } };
})();
