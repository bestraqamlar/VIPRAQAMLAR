/* ==================================================================
   V343 — «YANGI TELEGRAM ILOVA» (admin panel bo'limi)
   Alohida baza: bu yerga qo'shilgan raqamlar FAQAT yangi Telegram
   ilovada (/mini) chiqadi. Sayt, diler va «Baza raqam» o'zgarmaydi.
   Narx kartochkasi bosilsa — shu narxdagi raqamlar; «Raqam qo'shish»:
   Dona yoki Bir nechta (eskisidek). Server: netlify/functions/admin-mini.js
   ================================================================== */
(function(){
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const son = (n) => Math.round(+n || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  /* V379: manfiy narx — dollar ($) */
  const nm = (p) => +p < 0 ? '$' + son(-p) : son(p) + ' so‘m';
  const nq = (p) => +p < 0 ? '$' + son(-p) : son(p);
  const fmt = (d) => d.slice(0, 2) + ' ' + d.slice(2, 5) + '-' + d.slice(5, 7) + '-' + d.slice(7);
  const toast = (m, t) => { if(typeof panelToast === 'function') panelToast(m, t); };
  const OPRANG = ['#FFC20E', '#7B3FE4', '#E5303A', '#0A7CFF', '#FF6A13', '#1FA75C', '#8E9BB0'];
  const OPYOZ = ['#111', '#fff', '#fff', '#fff', '#fff', '#fff', '#fff'];
  const IC = {
    plus: '<path d="M12 5v14M5 12h14"/>', l: '<path d="m15 18-6-6 6-6"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', s: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    tg: '<path d="M21 4 3 11l6 2 2 6 3-4 5 4z"/><path d="m9 13 8-6"/>', trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.3"/>', lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    move: '<path d="M5 12h14M13 6l6 6-6 6"/>', ar: '<path d="m9 18 6-6-6-6"/>'
  };
  const ic = (k) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + (IC[k] || '') + '</svg>';
  const S = { bol: 'raqam', st: null, sv: 'mijoz', sq: '', sh: '', sko: 60, manba: 'baza', gf: 'hammasi', sozlama: { foiz: { 6: 0, 12: 0, 24: 0 }, kurs: 12800 }, narxlar: [], ops: ['Beeline','Ucell','Mobiuz','Uzmobile','Humans','Perfectum','Boshqa'], joriy: null, list: [], filtr: 'hammasi', q: '', ko: 150, tanl: new Set(), qid: null };

  async function api(action, extra, qayta){
    const u = window.firebase && firebase.auth().currentUser; if(!u) throw new Error('Avval tizimga kiring');
    const tok = await u.getIdToken(!!qayta); let r;
    try{ r = await fetch('/.netlify/functions/admin-mini', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tok }, body: JSON.stringify(Object.assign({ action }, extra || {})) }); }
    catch(e){ throw new Error('Internet bilan aloqa yo‘q'); }
    const j = await r.json().catch(() => null);
    if(r.status === 401 && !qayta) return api(action, extra, true);
    if(!j || !j.ok) throw new Error((j && j.error) || ('Server xatosi (HTTP ' + r.status + ')'));
    return j;
  }
  const och = (rows) => { const r = String(rows || ''), out = []; for(let i = 0; i + 11 <= r.length; i += 11) out.push({ d: r.substr(i, 9), o: +r[i + 9] || 0, f: +r[i + 10] || 0 }); return out; };
  const pane = () => $('#paneMini');
  const opChip = (o) => '<span class="mn-op" style="background:' + OPRANG[o] + ';color:' + OPYOZ[o] + '">' + esc(S.ops[o] || '') + '</span>';

  /* ---------- V380: bo'limlar — Statistika / Raqamlar; Baza va Diler ---------- */
  const gfMos = (x, g) => g === 'hammasi' || !g || (g === 'aksiya' && (x.e || x.a)) || (g === 'bolib' && x.m) ||
    (g === 'diler' && x.dl > 0) || (g === 'baza' && ((x.n || 0) + (x.b || 0) - (x.dl || 0)) > 0);
  const mbChip = (x) => x.f & 4 ? '<span class="mn-mb dl">🤝 Diler</span>' : '<span class="mn-mb">🏢 Baza</span>';
  const bolimlar = () => '<nav class="mn-tabs" aria-label="Bo‘limlar">' + [['stat', IC2.stat, 'Statistika'], ['raqam', IC2.db, 'Raqamlar']].map((t) =>
    '<button type="button" data-bo="' + t[0] + '" class="' + (S.bol === t[0] ? 'on' : '') + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + t[1] + '</svg>' + t[2] + '</button>').join('') + '</nav>';
  const IC2 = {
    stat: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', db: '<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v13c0 1.7 3.6 3 8 3s8-1.3 8-3v-13M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    us: '<circle cx="9" cy="8" r="3.6"/><path d="M2.5 20c.8-3.4 3.4-5.3 6.5-5.3s5.7 1.9 6.5 5.3M16 4.6a3.6 3.6 0 0 1 0 6.8M18.5 14.9c1.6.8 2.7 2.5 3 5.1"/>',
    ok: '<path d="M9 12.5l2 2 4-4.5"/><circle cx="12" cy="12" r="9"/>', bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    sum: '<path d="M3 7h18v10H3z"/><circle cx="12" cy="12" r="2.6"/><path d="M6.5 10v4M17.5 10v4"/>', up: '<path d="M4 17l6-6 4 4 6-7"/><path d="M15 8h5v5"/>',
    rf: '<path d="M20 11a8 8 0 0 0-14.6-4.5M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5M20 20v-4h-4"/>'
  };
  const HOL = [["Yangi", '#2E7CF6'], ["Bog'lanildi", '#8B5CF6'], ["Yo'lda", '#F59E0B'], ["Yakunlandi", '#16A34A'], ["Bekor qilindi", '#E5484D']];
  const holRang = (h) => (HOL.find((x) => x[0] === h) || [0, '#8E9BB0'])[1];
  const holPill = (h) => '<span class="mn-hp" style="--h:' + holRang(h) + '"><i></i>' + esc(h) + '</span>';
  const sana = (ms) => { if(!ms) return '—'; const d = new Date(ms), p = (n) => (n < 10 ? '0' : '') + n; return p(d.getDate()) + '.' + p(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); };
  const qachon = (ms) => { if(!ms) return '—'; const s = (Date.now() - ms) / 1000; if(s < 90) return 'hozirgina'; if(s < 3600) return Math.round(s / 60) + ' daqiqa oldin'; if(s < 86400) return Math.round(s / 3600) + ' soat oldin'; if(s < 86400 * 30) return Math.round(s / 86400) + ' kun oldin'; return sana(ms).slice(0, 10); };
  const bosh = (ism) => esc(String(ism || '?').trim().charAt(0).toUpperCase() || '?');
  const AVR = ['#2E7CF6', '#8B5CF6', '#0EA5A4', '#F59E0B', '#E5484D', '#16A34A', '#DB2777'];
  const avRang = (id) => AVR[(String(id).split('').reduce((a, c) => a + c.charCodeAt(0), 0)) % AVR.length];
  const telK = (t) => t ? '+998 ' + fmt(t) : '—';
  const narxB = (o) => o.usd ? '$' + son(o.price) : son(o.price) + ' so‘m';

  async function statYukla(majbur){
    ornat(); const P = pane(); if(!P) return;
    if(!S.st || majbur){ if(!S.st) P.innerHTML = '<div class="mn">' + bolimlar() + '<div class="mn-yukl"><span></span><span></span><span></span></div></div>';
      try{ const j = await api('stat'); S.st = { mijozlar: j.mijozlar || [], buyurtmalar: j.buyurtmalar || [], tezlik: j.tezlik || null, vaqt: j.vaqt }; if(majbur) toast('Yangilandi', 'ok'); }
      catch(e){ P.innerHTML = '<div class="mn">' + bolimlar() + '<div class="mn-bosh"><b>Statistika yuklanmadi</b><small>' + esc(e.message) + '</small></div></div>'; return; } }
    statChiz();
  }
  function statChiz(){
    const P = pane(); if(!P || !S.st) return;
    const M = S.st.mijozlar, O = S.st.buyurtmalar, bugun = new Date(); bugun.setHours(0, 0, 0, 0); const b0 = bugun.getTime(), h7 = Date.now() - 7 * 86400000;
    const royx = M.filter((m) => m.tel && m.vil).length, mBug = M.filter((m) => m.yaratildi >= b0).length, m7 = M.filter((m) => m.yaratildi >= h7).length;
    const oBug = O.filter((o) => o.vaqt >= b0).length, yak = O.filter((o) => o.status === 'Yakunlandi');
    const sumS = yak.filter((o) => !o.usd).reduce((a, o) => a + o.price, 0), sumU = yak.filter((o) => o.usd).reduce((a, o) => a + o.price, 0);
    const faolB = O.filter((o) => o.status !== 'Yakunlandi' && o.status !== 'Bekor qilindi').length;
    const hs = {}; O.forEach((o) => { hs[o.status] = (hs[o.status] || 0) + 1; });
    const holat = HOL.map((h) => [h[0], hs[h[0]] || 0]).concat(Object.keys(hs).filter((k) => !HOL.some((h) => h[0] === k)).map((k) => [k, hs[k]]));
    const vs = {}; M.forEach((m) => { if(m.vil) vs[m.vil] = (vs[m.vil] || 0) + 1; }); const vl = Object.keys(vs).map((k) => [k, vs[k]]).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const vmax = vl.length ? vl[0][1] : 1, omax = Math.max(1, ...holat.map((h) => h[1]));
    const kpi = (ik, v, t, s) => '<div class="mn-sk"><span class="mn-sk-i">' + '<svg viewBox="0 0 24 24" aria-hidden="true">' + ik + '</svg></span><div><b>' + v + '</b><small>' + t + '</small>' + (s ? '<em>' + s + '</em>' : '') + '</div></div>';
    const q = S.sq.trim().toLowerCase(), qd = q.replace(/\D/g, '');
    const mos = (m) => !q || (m.ism + ' ' + m.tgIsm + ' ' + m.username + ' ' + m.vil + ' ' + m.id).toLowerCase().indexOf(q.replace(/^@/, '')) > -1 || (qd.length >= 2 && (m.tel || '').indexOf(qd) > -1);
    const omos = (o) => (!S.sh || o.status === S.sh) && (!q || (o.name + ' ' + o.region + ' ' + o.status).toLowerCase().indexOf(q) > -1 || (qd.length >= 2 && ((o.d9 || '').indexOf(qd) > -1 || (o.tel || '').indexOf(qd) > -1)));
    const ML = S.sv === 'mijoz' ? M.filter(mos) : [], OL = S.sv === 'buy' ? O.filter(omos) : [];
    P.innerHTML = '<div class="mn">' + bolimlar() +
      '<section class="mn-hero mn-sh"><div class="mn-hero-t"><div><span class="mn-kick">' + ic('tg') + 'Yangi Telegram ilova · statistika</span><h2>Mijozlar va buyurtmalar</h2>' +
        '<p>Bot va ilova orqali kirgan har bir odam, Telegram username’i bilan. Ustiga bosing — to‘liq ma’lumot.</p></div>' +
        '<div class="mn-hero-b"><span class="mn-upd">Yangilangan: ' + sana(S.st.vaqt).slice(11) + '</span><button type="button" class="mn-btn mn-btn-g" data-mn="syangi"><svg viewBox="0 0 24 24" aria-hidden="true">' + IC2.rf + '</svg>Yangilash</button></div></div>' +
        '<div class="mn-sks">' + kpi(IC2.us, son(M.length), 'Botga kirgan', 'bugun +' + son(mBug) + ' · 7 kun +' + son(m7)) + kpi(IC2.ok, son(royx), 'Ro‘yxatdan o‘tgan', 'telefon + viloyat') +
          kpi(IC2.bag, son(O.length), 'Buyurtmalar', 'bugun ' + son(oBug) + ' · faol ' + son(faolB)) + kpi(IC2.sum, son(sumS) + (sumU ? ' <small>+ $' + son(sumU) + '</small>' : ''), 'Yakunlangan savdo, so‘m', son(yak.length) + ' ta yakunlandi') + '</div></section>' +
      (S.st.tezlik ? (function(z){ const sn = (ms) => (ms / 1000).toFixed(1).replace('.', ',') + ' s';
        return '<section class="mn-pn mn-tz"><header><h3>Ilovaning ochilish tezligi</h3><small>bugun va kecha · ' + son(z.soni) + ' ta ochilish</small></header><div class="mn-tz-g">' +
          [['O‘rtacha', sn(z.med), z.med > 4000], ['Birinchi marta kirganlar', z.yangiMed ? sn(z.yangiMed) : '—', z.yangiMed > 5000], ['Eng sekin 10%', sn(z.p90), z.p90 > 6000], ['5 s dan sekin', son(z.sekin) + ' ta', z.sekin > 0], ['Kuchsiz telefonlar', son(z.kuchsiz) + ' ta', false]].map((x) =>
          '<div class="mn-tz-i' + (x[2] ? ' yo' : '') + '"><small>' + x[0] + '</small><b>' + x[1] + '</b></div>').join('') + '</div></section>'; })(S.st.tezlik) : '') +
      '<div class="mn-s2">' +
        '<section class="mn-pn"><header><h3>Buyurtma holatlari</h3><small>bosing — shu holatdagilar</small></header><div class="mn-hl2">' + holat.map((h) =>
          '<button type="button" data-sh="' + esc(h[0]) + '" class="mn-hr' + (S.sh === h[0] ? ' on' : '') + '" style="--h:' + holRang(h[0]) + '"><span class="mn-hr-t"><i></i>' + esc(h[0]) + '</span><b>' + son(h[1]) + '</b><span class="mn-hr-b"><span style="width:' + (h[1] ? Math.max(3, h[1] / omax * 100) : 0) + '%"></span></span></button>').join('') + '</div></section>' +
        '<section class="mn-pn"><header><h3>Viloyatlar</h3><small>ro‘yxatdan o‘tganlar</small></header><div class="mn-hl2">' + (vl.length ? vl.map((v) =>
          '<div class="mn-hr mn-hr-v"><span class="mn-hr-t">' + esc(v[0]) + '</span><b>' + son(v[1]) + '</b><span class="mn-hr-b"><span style="width:' + Math.max(3, v[1] / vmax * 100) + '%"></span></span></div>').join('') : '<div class="mn-bosh"><small>Hali ma’lumot yo‘q</small></div>') + '</div></section>' +
      '</div>' +
      '<div class="mn-bar"><div class="mn-seg"><button type="button" data-sv="mijoz" class="' + (S.sv === 'mijoz' ? 'on' : '') + '">Mijozlar <i>' + son(M.length) + '</i></button><button type="button" data-sv="buy" class="' + (S.sv === 'buy' ? 'on' : '') + '">Buyurtmalar <i>' + son(O.length) + '</i></button></div>' +
        (S.sh && S.sv === 'buy' ? '<button type="button" class="mn-lnk" data-sh="' + esc(S.sh) + '">✕ ' + esc(S.sh) + '</button>' : '') +
        '<label class="mn-qi mn-qi-s">' + ic('s') + '<input id="mnSQ" placeholder="Ism, @username, telefon yoki raqam" value="' + esc(S.sq) + '"></label></div>' +
      (S.sv === 'mijoz'
        ? '<div class="mn-tl"><div class="mn-tr mn-tr-h"><span>Mijoz</span><span>Telegram</span><span>Telefon</span><span>Viloyat</span><span>Kirgan</span><span>Buyurtma</span></div>' +
          (ML.length ? ML.slice(0, S.sko).map((m) => '<button type="button" class="mn-tr" data-mj="' + m.id + '"><span class="mn-tu"><i class="mn-av" style="--a:' + avRang(m.id) + '">' + bosh(m.ism || m.tgIsm) + '</i><span><b>' + esc(m.ism || m.tgIsm || 'Ismsiz') + '</b><small>' + (m.tel && m.vil ? '<em class="ok">ro‘yxatdan o‘tgan</em>' : '<em>to‘liq emas</em>') + '</small></span></span>' +
            '<span class="mn-un">' + (m.username ? '@' + esc(m.username) : '<small>username yo‘q</small>') + '</span><span class="mn-tt">' + telK(m.tel) + '</span><span>' + esc(m.vil || '—') + '</span><span title="' + sana(m.yaratildi) + '">' + qachon(m.yaratildi) + '</span><span>' + (m.bs ? '<b class="mn-bsn">' + m.bs + '</b>' : '<small>—</small>') + '</span></button>').join('')
          : '<div class="mn-bosh"><small>' + (M.length ? 'Topilmadi' : 'Hali hech kim botga kirmagan') + '</small></div>') + '</div>' +
          (ML.length > S.sko ? '<button type="button" class="mn-btn mn-btn-w" data-mn="syana">Yana ko‘rsatish (' + son(ML.length - S.sko) + ')</button>' : '')
        : '<div class="mn-tl"><div class="mn-tr mn-tr-h mn-tr-o"><span>Raqam</span><span>Mijoz</span><span>To‘lov</span><span>Holat</span><span>Sana</span></div>' +
          (OL.length ? OL.slice(0, S.sko).map((o) => '<button type="button" class="mn-tr mn-tr-o" data-bid="' + esc(o.id) + '"><span><b class="mn-tt">' + (o.d9 ? fmt(o.d9) : esc(o.number)) + '</b><small>' + narxB(o) + '</small></span>' +
            '<span><b>' + esc(o.name || '—') + '</b><small>' + esc(o.phone || '') + '</small></span><span>' + (o.tolov === 'installment' ? '🗓 ' + o.oy + ' oy<small>' + (o.ousd ? '$' + son(o.oylik) : son(o.oylik) + ' so‘m') + 'dan</small>' : 'Naqd') + '</span>' +
            '<span>' + holPill(o.status) + '</span><span title="' + sana(o.vaqt) + '">' + qachon(o.vaqt) + '</span></button>').join('')
          : '<div class="mn-bosh"><small>' + (O.length ? 'Bu filtrda buyurtma yo‘q' : 'Hali buyurtma yo‘q') + '</small></div>') + '</div>' +
          (OL.length > S.sko ? '<button type="button" class="mn-btn mn-btn-w" data-mn="syana">Yana ko‘rsatish (' + son(OL.length - S.sko) + ')</button>' : '')) +
      '</div>';
    const si = $('#mnSQ', P); let qt = 0;
    si.addEventListener('input', () => { clearTimeout(qt); qt = setTimeout(() => { S.sq = si.value; S.sko = 60; const pos = si.selectionStart; statChiz(); const s2 = $('#mnSQ'); s2.focus(); try{ s2.setSelectionRange(pos, pos); }catch(e){} }, 220); });
  }
  function oynaYasa(){
    const ov = document.createElement('div'); ov.className = 'mn-ov'; document.body.appendChild(ov);
    const yop = () => { ov.remove(); document.removeEventListener('keydown', esk); }; const esk = (e) => { if(e.key === 'Escape') yop(); };
    document.addEventListener('keydown', esk); ov.addEventListener('mousedown', (e) => { if(e.target === ov) yop(); });
    ov.addEventListener('click', (e) => { if(e.target.closest('[data-y]')) yop(); const m = e.target.closest('[data-mj2]'); if(m){ yop(); mijozOyna(m.dataset.mj2); } });
    return ov;
  }
  const qator2 = (k, v) => '<div class="mn-dk"><small>' + k + '</small><b>' + v + '</b></div>';
  const buyKart = (o) => '<div class="mn-bk"><div><b class="mn-tt">' + (o.d9 ? '+998 ' + fmt(o.d9) : esc(o.number)) + '</b><small>' + narxB(o) + ' · ' + (o.tolov === 'installment' ? o.oy + ' oy, ' + (o.ousd ? '$' + son(o.oylik) : son(o.oylik) + ' so‘m') + 'dan' : 'naqd') + ' · ' + sana(o.vaqt) + '</small></div>' + holPill(o.status) + '</div>';
  async function mijozOyna(id){
    const ov = oynaYasa();
    const ram = (m, l, kut) => {
      const ism = m.ism || m.tgIsm || 'Ismsiz';
      ov.innerHTML = '<div class="mn-m mn-mj" role="dialog" aria-modal="true"><header class="mn-mj-h"><i class="mn-av mn-av-l" style="--a:' + avRang(m.id) + '">' + bosh(ism) + '</i><div><h3>' + esc(ism) + (m.premium ? ' <span class="mn-pr" title="Telegram Premium">★</span>' : '') + '</h3>' +
        (m.username ? '<a class="mn-uname" href="https://t.me/' + encodeURIComponent(m.username) + '" target="_blank" rel="noopener">@' + esc(m.username) + '</a>' : '<span class="mn-uname mn-uname-y">username yo‘q</span>') +
        '<small class="mn-sync">' + (kut ? 'Telegram’dan yangilanmoqda…' : 'Telegram ID: ' + esc(m.id)) + '</small></div><button type="button" class="mn-ikb" data-y aria-label="Yopish">' + ic('x') + '</button></header>' +
        (m.bio ? '<div class="mn-bio">' + esc(m.bio) + '</div>' : '') +
        '<div class="mn-dg">' + qator2('Telefon', telK(m.tel) + (m.tel ? (m.telTasdiq ? ' <em class="ok">✓ tasdiqlangan</em>' : ' <em>qo‘lda yozilgan</em>') : '')) + qator2('Viloyat', esc(m.vil || '—')) +
          qator2('Telegram’dagi ismi', esc(m.tgIsm || '—')) + qator2('Holati', m.tel && m.vil ? '<em class="ok">Ro‘yxatdan o‘tgan</em>' : '<em>Ro‘yxatdan to‘liq o‘tmagan</em>') +
          qator2('Birinchi kirgan', sana(m.yaratildi)) + qator2('Oxirgi faollik', qachon(m.oxirgi)) + qator2('Ilovani ochgan', m.ochdi ? son(m.ochdi) + ' marta' : '—') + qator2('Qayerdan', m.manba === 'ilova' ? 'Ilova' : 'Bot') + qator2('Bosh ekranda', m.bes ? '<em class="ok">📲 Ha, ikonka qo‘shgan</em>' : 'Yo‘q') + '</div>' +
        '<div class="mn-dh"><h4>Buyurtmalari</h4><span>' + (l ? son(l.length) + ' ta' : '…') + '</span></div>' +
        '<div class="mn-bkl">' + (l ? (l.length ? l.map(buyKart).join('') : '<div class="mn-bosh"><small>Buyurtma bermagan</small></div>') : '<div class="mn-yukl"><span></span><span></span><span></span></div>') + '</div>' +
        '<div class="mn-m-f">' + (m.tel ? '<a class="mn-btn" href="tel:+998' + m.tel + '">📞 Qo‘ng‘iroq</a>' : '') +
          '<a class="mn-btn mn-btn-a" href="' + (m.username ? 'https://t.me/' + encodeURIComponent(m.username) : 'tg://user?id=' + encodeURIComponent(m.id)) + '" target="_blank" rel="noopener">' + ic('tg') + 'Telegram’da yozish</a></div></div>';
    };
    const bor = (S.st && S.st.mijozlar.find((x) => x.id === id)) || { id };
    ram(bor, null, true);
    try{ const j = await api('mijoz', { id }); const m = j.mijoz;
      if(S.st){ const i = S.st.mijozlar.findIndex((x) => x.id === id); if(i > -1) Object.assign(S.st.mijozlar[i], { username: m.username, tgIsm: m.tgIsm }); }
      if(document.body.contains(ov)) ram(m, j.buyurtmalar || [], false); }
    catch(e){ if(document.body.contains(ov)) ram(bor, [], false); toast(e.message, 'err'); }
  }
  function buyOyna(id){
    const o = S.st && S.st.buyurtmalar.find((x) => x.id === id); if(!o) return;
    const mj = S.st.mijozlar.find((m) => (o.tg && m.id === o.tg) || (o.tel && m.tel === o.tel));
    const ov = oynaYasa();
    ov.innerHTML = '<div class="mn-m mn-mj" role="dialog" aria-modal="true"><header class="mn-m-h"><div><span>Buyurtma</span><h3 class="mn-tt">' + (o.d9 ? '+998 ' + fmt(o.d9) : esc(o.number)) + '</h3></div><button type="button" class="mn-ikb" data-y aria-label="Yopish">' + ic('x') + '</button></header>' +
      '<div class="mn-dg">' + qator2('Holat', holPill(o.status)) + qator2('Narx', narxB(o)) + qator2('To‘lov', o.tolov === 'installment' ? 'Bo‘lib to‘lash · ' + o.oy + ' oy · ' + (o.ousd ? '$' + son(o.oylik) : son(o.oylik) + ' so‘m') + 'dan' : 'Naqd') +
        qator2('Operator', esc(o.operator || '—')) + qator2('Mijoz', esc(o.name || '—')) + qator2('Telefon', esc(o.phone || '—')) + qator2('Viloyat', esc(o.region || '—')) + qator2('Sana', sana(o.vaqt)) + '</div>' +
      '<div class="mn-izoh2">Holat asosiy «Buyurtmalar» bo‘limida o‘zgartiriladi — mijozga bot orqali avtomatik xabar boradi.</div>' +
      '<div class="mn-m-f"><button type="button" class="mn-btn" data-y>Yopish</button>' + (mj ? '<button type="button" class="mn-btn mn-btn-a" data-mj2="' + mj.id + '">Mijoz ma’lumoti' + (mj.username ? ' · @' + esc(mj.username) : '') + '</button>' : '') + '</div></div>';
  }

  /* ---------- asosiy ekran: narxlar ---------- */
  function boshChiz(){
    const P = pane(); if(!P) return;
    const jami = S.narxlar.reduce((a, x) => a + (x.n || 0), 0), band = S.narxlar.reduce((a, x) => a + (x.b || 0), 0), ak = S.narxlar.reduce((a, x) => a + (x.a || 0), 0);
    P.innerHTML = '<div class="mn">' + bolimlar() +
      '<section class="mn-hero"><div class="mn-hero-t"><div><span class="mn-kick">' + ic('tg') + 'Yangi Telegram ilova · alohida baza</span><h2>Raqamlar narx bo‘yicha</h2>' +
        '<p>Bu yerga qo‘shilgan raqamlar faqat yangi Telegram ilovada chiqadi. Sayt, diler va «Baza raqam» avvalgidek.</p></div>' +
        '<div class="mn-hero-b"><button type="button" class="mn-btn mn-btn-g" data-mn="soz">⚙️ Bo‘lib to‘lash foizi</button><button type="button" class="mn-btn mn-btn-g" data-mn="bot">' + ic('tg') + 'Bot va kanal</button><button type="button" class="mn-btn mn-btn-a" data-mn="qosh">' + ic('plus') + 'Raqam qo‘shish</button></div></div>' +
        '<div class="mn-kpis"><div class="mn-kpi"><b>' + son(jami) + '</b><small>sotuvda</small></div><div class="mn-kpi"><b>' + son(band) + '</b><small>band (buyurtma)</small></div>' +
        '<div class="mn-kpi"><b>' + son(ak) + '</b><small>aksiyada</small></div><div class="mn-kpi"><b>' + S.narxlar.length + '</b><small>narx</small></div></div></section>' +
      '<div class="mn-qq"><label class="mn-qi">' + ic('s') + '<input id="mnQ" inputmode="numeric" placeholder="Barcha narxlardan raqam qidirish (masalan 4444)" value="' + esc(S.qid || '') + '"></label></div>' +
      '<div id="mnQN"></div>' +
      /* V379: qo'shimcha bo'limlar — Aksiya va Bo'lib to'lash narxlari */
      '<div class="mn-seg mn-gf">' + [['hammasi', 'Barcha narxlar', S.narxlar.length], ['baza', '🏢 Baza', S.narxlar.filter((x) => gfMos(x, 'baza')).length], ['diler', '🤝 Diler', S.narxlar.filter((x) => gfMos(x, 'diler')).length], ['aksiya', '🔥 Aksiya', S.narxlar.filter((x) => x.e || x.a).length], ['bolib', '🗓 Bo‘lib to‘lash', S.narxlar.filter((x) => x.m).length]].map((t) =>
        '<button type="button" data-gf="' + t[0] + '" class="' + (S.gf === t[0] ? 'on' : '') + '">' + t[1] + ' <i>' + t[2] + '</i></button>').join('') + '</div>' +
      '<div class="mn-grid">' + (S.narxlar.length ? S.narxlar.filter((x) => gfMos(x, S.gf)).map((x) =>
        '<button type="button" class="mn-pc" data-narx="' + x.price + '">' + (x.e ? '<s class="mn-pc-e">' + nq(x.price < 0 ? -x.e : x.e) + '</s>' : '') + '<span class="mn-pc-p">' + nq(x.price) + (x.price < 0 ? '' : ' <small>so‘m</small>') + '</span>' +
        (x.m ? '<span class="mn-pc-m">🗓 24 oy: ' + oyN(x.m, x.mu) + 'dan</span>' : '') +
        '<span class="mn-pc-s"><b>' + son(x.n || 0) + '</b> sotuvda' + (x.b ? ' · <i>' + son(x.b) + ' band</i>' : '') + (x.a ? ' · <em>' + son(x.a) + ' aksiya</em>' : '') + '</span>' +
        ((S.gf === 'baza' || S.gf === 'diler' || x.dl) ? '<span class="mn-pc-mb"><span class="mn-mb">🏢 ' + son((x.n || 0) + (x.b || 0) - (x.dl || 0)) + ' baza</span>' + (x.dl ? '<span class="mn-mb dl">🤝 ' + son(x.dl) + ' diler</span>' : '') + '</span>' : '') +
        '<span class="mn-pc-ar">' + ic('ar') + '</span></button>').join('') :
        '<div class="mn-bosh"><b>Hali raqam yo‘q</b><small>«Raqam qo‘shish» ni bosing — narxni yozasiz va raqamlarni qo‘shasiz. Narx kartochkasi o‘zi paydo bo‘ladi.</small></div>') +
      '</div></div>';
    const q = $('#mnQ', P); let qt = 0;
    q.addEventListener('input', () => { clearTimeout(qt); qt = setTimeout(() => qidir(q.value), 250); });
    if(S.qid) qidir(S.qid);
  }
  async function qidir(v){
    S.qid = String(v || '').replace(/\D/g, '');
    const el = $('#mnQN'); if(!el) return;
    if(S.qid.length < 2){ el.innerHTML = ''; return; }
    el.innerHTML = '<div class="mn-yukl"><span></span><span></span><span></span></div>';
    try{
      const j = await api('qidir', { k: S.qid });
      el.innerHTML = '<div class="mn-ql"><div class="mn-ql-h">Topildi: <b>' + j.natija.length + (j.natija.length >= 300 ? '+' : '') + '</b></div>' +
        (j.natija.map((x) => '<button type="button" class="mn-qr" data-narx="' + x.price + '" data-tq="' + x.d + '"><b>' + fmt(x.d) + '</b>' + opChip(x.o) + (x.f & 1 ? '<span class="mn-bd">band</span>' : '') + (x.f & 2 ? '<span class="mn-ak">aksiya</span>' : '') + mbChip(x) + '<span class="mn-qr-p">' + nm(x.price) + '</span></button>').join('') || '<div class="mn-bosh"><small>Hech narsa topilmadi</small></div>') + '</div>';
    }catch(e){ el.innerHTML = '<div class="mn-bosh"><small>' + esc(e.message) + '</small></div>'; }
  }

  /* ---------- narx ichi ---------- */
  async function narxOch(price, qidQ){
    S.joriy = +price; S.filtr = ['baza', 'diler', 'aksiya'].indexOf(S.gf) > -1 ? S.gf : 'hammasi'; S.q = qidQ || ''; S.ko = 150; S.tanl = new Set();
    const P = pane(); P.innerHTML = '<div class="mn"><div class="mn-yukl"><span></span><span></span><span></span></div></div>';
    try{ const j = await api('narx', { price: S.joriy }); S.list = och(j.rows); S.aks = j.aks || {}; if(j.ops) S.ops = j.ops; narxChiz(); }
    catch(e){ P.innerHTML = '<div class="mn"><div class="mn-bosh"><b>Ochilmadi</b><small>' + esc(e.message) + '</small><button type="button" class="mn-btn" data-mn="orqa">Orqaga</button></div></div>'; }
  }
  function korinadi(){
    const q = S.q.replace(/\D/g, '');
    return S.list.filter((x) => (S.filtr === 'hammasi' || (S.filtr === 'sotuvda' && !(x.f & 1)) || (S.filtr === 'band' && (x.f & 1)) || (S.filtr === 'aksiya' && (x.f & 2)) || (S.filtr === 'baza' && !(x.f & 4)) || (S.filtr === 'diler' && (x.f & 4))) && (!q || x.d.indexOf(q) > -1));
  }
  function narxChiz(){
    const P = pane(); if(!P) return;
    const L = S.list, n = L.filter((x) => !(x.f & 1)).length, b = L.length - n, a = L.filter((x) => x.f & 2).length, dl = L.filter((x) => x.f & 4).length;
    const kor = korinadi();
    P.innerHTML = '<div class="mn">' +
      '<div class="mn-nh"><button type="button" class="mn-ikb" data-mn="orqa" aria-label="Orqaga">' + ic('l') + '</button>' +
        '<div class="mn-nh-t"><small>Narx</small><h2>' + nq(S.joriy) + (S.joriy < 0 ? '' : ' <span>so‘m</span>') + '</h2></div>' +
        '<div class="mn-nh-r"><button type="button" class="mn-btn" data-mn="eski" title="Ilovada narx ustida chizilgan holda ko‘rinadi">' + ic('tag') + (eskiOl() ? 'Eski narx: <s>' + son(eskiOl()) + '</s>' : 'Eski narx qo‘yish') + '</button>' +
        '<button type="button" class="mn-btn" data-mn="bolib" title="24 oylik bo‘lib to‘lash — oylik summa">🗓 ' + (bolibOl() ? '24 oy: ' + oyN(bolibOl(), bolibU()) + 'dan' : 'Bo‘lib to‘lash qo‘shish') + '</button>' +
        '<button type="button" class="mn-btn mn-btn-a" data-mn="qosh">' + ic('plus') + 'Raqam qo‘shish</button></div></div>' +
      '<div class="mn-bar"><div class="mn-seg">' + [['hammasi', 'Hammasi', L.length], ['sotuvda', 'Sotuvda', n], ['band', 'Band', b], ['aksiya', 'Aksiya', a], ['baza', '🏢 Baza', L.length - dl], ['diler', '🤝 Diler', dl]].map((t) =>
        '<button type="button" data-flt="' + t[0] + '" class="' + (S.filtr === t[0] ? 'on' : '') + '">' + t[1] + ' <i>' + son(t[2]) + '</i></button>').join('') + '</div>' +
        '<label class="mn-qi mn-qi-s">' + ic('s') + '<input id="mnQ2" inputmode="numeric" placeholder="Shu narx ichida qidirish" value="' + esc(S.q) + '"></label></div>' +
      '<div class="mn-tb" id="mnTb"' + (S.tanl.size ? '' : ' hidden') + '><b id="mnTbN">' + S.tanl.size + ' ta tanlandi</b>' +
        '<button type="button" class="mn-btn mn-btn-s mn-btn-ak" data-ko="aksnarx">' + ic('tag') + 'Aksiya narxi</button><button type="button" class="mn-btn mn-btn-s" data-ko="aksiya1">' + ic('tag') + 'Aksiya</button><button type="button" class="mn-btn mn-btn-s" data-ko="aksiya0">Aksiyani olish</button>' +
        '<button type="button" class="mn-btn mn-btn-s" data-ko="diler1">🤝 Diler</button><button type="button" class="mn-btn mn-btn-s" data-ko="diler0">🏢 Baza</button>' +
        '<button type="button" class="mn-btn mn-btn-s" data-ko="band0">Sotuvga qaytarish</button><button type="button" class="mn-btn mn-btn-s" data-ko="kochir">' + ic('move') + 'Boshqa narxga</button>' +
        '<button type="button" class="mn-btn mn-btn-s mn-btn-tg" data-ko="kanal">' + ic('tg') + 'Kanalga yuborish</button>' +
        '<button type="button" class="mn-btn mn-btn-s mn-btn-q" data-ko="ochir">' + ic('trash') + 'O‘chirish</button><button type="button" class="mn-lnk" data-ko="bekor">Bekor</button></div>' +
      '<div class="mn-list">' + (kor.length ? '<label class="mn-r mn-r-h"><input type="checkbox" id="mnHam"' + (kor.length && kor.slice(0, S.ko).every((x) => S.tanl.has(x.d)) ? ' checked' : '') + '><span>Raqam</span><span>Operator va holat</span><span></span></label>' +
        kor.slice(0, S.ko).map(qator).join('') : '<div class="mn-bosh"><small>' + (L.length ? 'Bu filtrda raqam yo‘q' : 'Bu narxda hali raqam yo‘q — «Raqam qo‘shish» ni bosing') + '</small></div>') +
      (kor.length > S.ko ? '<button type="button" class="mn-btn mn-btn-w" data-mn="yana">Yana ko‘rsatish (' + son(kor.length - S.ko) + ' ta)</button>' : '') + '</div></div>';
    const q = $('#mnQ2', P); let qt = 0;
    q.addEventListener('input', () => { clearTimeout(qt); qt = setTimeout(() => { S.q = q.value; S.ko = 150; const pos = q.selectionStart; narxChiz(); const q2 = $('#mnQ2'); q2.focus(); try{ q2.setSelectionRange(pos, pos); }catch(e){} }, 200); });
    const h = $('#mnHam', P); if(h) h.addEventListener('change', () => { kor.slice(0, S.ko).forEach((x) => h.checked ? S.tanl.add(x.d) : S.tanl.delete(x.d)); narxChiz(); });
  }
  const qator = (x) => '<label class="mn-r' + (x.f & 1 ? ' bnd' : '') + '"><input type="checkbox" data-tn="' + x.d + '"' + (S.tanl.has(x.d) ? ' checked' : '') + '><b class="mn-rq">' + fmt(x.d) + '</b>' +
    '<span class="mn-hl">' + opChip(x.o) + (x.f & 1 ? '<span class="mn-bd">band</span>' : '<span class="mn-sv">sotuvda</span>') + (x.f & 2 ? '<span class="mn-ak">aksiya' + (S.aks && S.aks[x.d] ? ' · <s>' + nq(S.aks[x.d]) + '</s> → ' + nq(S.joriy) + ' (−' + Math.round((Math.abs(S.aks[x.d]) - Math.abs(S.joriy)) / Math.abs(S.aks[x.d]) * 100) + '%)' : '') + '</span>' : '') + '<button type="button" class="mn-mb mn-mb-b' + (x.f & 4 ? ' dl' : '') + '" data-bir="manba" data-d="' + x.d + '" title="Bosing — ' + (x.f & 4 ? 'o‘z bazamizga' : 'dilerga') + ' o‘tkazish">' + (x.f & 4 ? '🤝 Diler' : '🏢 Baza') + '</button></span>' +
    '<span class="mn-ra"><button type="button" class="mn-ib' + (x.f & 2 ? ' on' : '') + '" data-bir="aksiya" data-d="' + x.d + '" title="Aksiya">' + ic('tag') + '</button>' +
    '<button type="button" class="mn-ib' + (x.f & 1 ? ' on' : '') + '" data-bir="band" data-d="' + x.d + '" title="' + (x.f & 1 ? 'Sotuvga qaytarish' : 'Band qilish') + '">' + ic('lock') + '</button>' +
    '<button type="button" class="mn-ib mn-ib-q" data-bir="ochir" data-d="' + x.d + '" title="O‘chirish">' + ic('trash') + '</button></span></label>';

  const eskiOl = () => { const x = S.narxlar.find((n) => n.price === S.joriy); return x && x.e ? x.e : 0; };
  const bolibOl = () => { const x = S.narxlar.find((n) => n.price === S.joriy); return x && x.m ? x.m : 0; };
  /* V381: oylik summa valyutasi alohida (x.mu = dollar) */
  const bolibU = () => { const x = S.narxlar.find((n) => n.price === S.joriy); return x && x.m ? !!x.mu : S.joriy < 0; };
  const oyN = (v, u) => u ? '$' + son(v) : son(v) + ' so‘m';

  /* ---------- V344: kanalga yuborish oynasi ---------- */
  function kanalOyna(d9s){
    const tan = S.list.filter((x) => d9s.indexOf(x.d) > -1 && !(x.f & 1)).slice(0, 10);
    if(!tan.length){ toast('Sotuvdagi raqam tanlang (band raqam yuborilmaydi)', 'err'); return; }
    const e = eskiOl();
    const ov = document.createElement('div'); ov.className = 'mn-ov'; document.body.appendChild(ov);
    const yop = () => ov.remove();
    ov.addEventListener('mousedown', (ev) => { if(ev.target === ov) yop(); });
    ov.innerHTML = '<div class="mn-m" role="dialog" aria-modal="true"><header class="mn-m-h"><div><span>Telegram kanal</span><h3>Kanalga yangi raqam yuborish</h3></div><button type="button" class="mn-ikb" data-y aria-label="Yopish">' + ic('x') + '</button></header>' +
      '<div class="mn-izoh2">Har bir raqam alohida post bo‘lib ketadi: kartochka rasmi, narx' + (e ? ' (eski narx ustidan chizilgan)' : '') + ' va tagida <b>«📱 Raqam tanlash»</b> tugmasi. Post boshqa odamga yuborilsa ham tugma ishlaydi.' + (S.kanal ? '<br>Kanal: <b>' + esc(S.kanal) + '</b>' : '<br><b style="color:#F04E5E">Netlify’da MINI_KANAL sozlanmagan</b>') + '</div>' +
      '<div class="mn-kp">' + tan.map((x) => '<div class="mn-kp-i"><div class="mn-kp-k"><b>' + fmt(x.d) + '</b>' + opChip(x.o) + (x.f & 2 ? '<span class="mn-ak">aksiya</span>' : '') + '</div><div class="mn-kp-n">' + (e ? '<s>' + son(e) + '</s> ' : '') + son(S.joriy) + ' so‘m</div><div class="mn-kp-t">📱 Raqam tanlash</div></div>').join('') + '</div>' +
      (d9s.length > tan.length ? '<small class="mn-izoh">' + (d9s.length - tan.length) + ' ta raqam o‘tkazib yuborildi (band yoki 10 tadan ortiq)</small>' : '') +
      '<label class="mn-f"><span>Qo‘shimcha matn (ixtiyoriy)</span><textarea id="mnKm" rows="2" maxlength="300" placeholder="Masalan: Faqat bugun! Muddatli to‘lov ham bor."></textarea></label>' +
      '<div class="mn-m-f"><button type="button" class="mn-btn" data-y>Bekor</button><button type="button" class="mn-btn mn-btn-a" id="mnKy">' + ic('tg') + tan.length + ' ta post yuborish</button></div></div>';
    $$('[data-y]', ov).forEach((b) => b.addEventListener('click', yop));
    $('#mnKy', ov).addEventListener('click', async () => {
      const btn = $('#mnKy', ov); btn.disabled = true; btn.textContent = 'Yuborilmoqda…';
      try{
        const j = await api('kanal', { price: S.joriy, d9s: tan.map((x) => x.d), matn: $('#mnKm', ov).value });
        const xt = j.natija.filter((x) => !x.ok);
        toast(j.yuborildi + ' ta post kanalga ketdi' + (xt.length ? ' · ' + xt.length + ' tasi ketmadi: ' + (xt[0].xato || '') : ''), j.yuborildi ? 'ok' : 'err');
        if(j.yuborildi){ yop(); S.tanl = new Set(); narxChiz(); } else { btn.disabled = false; btn.innerHTML = ic('tg') + 'Qayta urinish'; }
      }catch(err){ toast(err.message, 'err'); btn.disabled = false; btn.innerHTML = ic('tg') + 'Qayta urinish'; }
    });
  }

  /* ---------- V346: bot va kanal holati, bir bosishda ulash ---------- */
  function botOyna(){
    const ov = document.createElement('div'); ov.className = 'mn-ov'; document.body.appendChild(ov);
    const yop = () => ov.remove();
    ov.addEventListener('mousedown', (ev) => { if(ev.target === ov) yop(); });
    const chiz = (j, kut) => {
      ov.innerHTML = '<div class="mn-m" role="dialog" aria-modal="true"><header class="mn-m-h"><div><span>Ishga tushirish</span><h3>Bot va kanal holati</h3></div><button type="button" class="mn-ikb" data-y aria-label="Yopish">' + ic('x') + '</button></header>' +
        (kut ? '<div class="mn-yukl"><span></span><span></span><span></span></div>' :
        (j.xato ? '<div class="mn-bosh"><small>' + esc(j.xato) + '</small></div>' :
        '<div class="mn-ch">' + j.tekshiruv.map((x) => '<div class="mn-ch-i ' + (x.ok ? 'ok' : 'yo') + '"><i>' + (x.ok ? '✓' : '!') + '</i><div><b>' + esc(x.nom) + '</b>' + (x.izoh ? '<small>' + esc(x.izoh) + '</small>' : '') + '</div></div>').join('') + '</div>' +
        (j.tayyor ? '<div class="mn-izoh2"><b>Hammasi tayyor ✅</b><br>Botga Start bosib sinab ko‘ring' + (j.bot ? ': <b>@' + esc(j.bot) + '</b>' : '') + '.</div>' : '<div class="mn-izoh2">Qizil «!» qatorlarni to‘g‘rilang. Netlify’da kalit qo‘shsangiz, saytni qayta deploy qiling, keyin bu yerga qaytib «Botni ulash» ni bosing.</div>'))) +
        '<div class="mn-m-f"><button type="button" class="mn-btn" data-y>Yopish</button><button type="button" class="mn-btn" id="mnBh">Qayta tekshirish</button><button type="button" class="mn-btn mn-btn-a" id="mnBu">' + ic('tg') + 'Botni ulash</button></div></div>';
      $$('[data-y]', ov).forEach((b) => b.addEventListener('click', yop));
      $('#mnBh', ov).addEventListener('click', () => ishla('holat'));
      $('#mnBu', ov).addEventListener('click', () => ishla('ulash'));
    };
    const ishla = async (a) => { chiz(null, true); try{ const j = await api(a); chiz(j); if(a === 'ulash') toast(j.tekshiruv.find((x) => /Webhook/.test(x.nom) && x.ok) ? 'Bot saytga ulandi' : 'Ulanmadi — qizil qatorlarni ko‘ring', 'ok'); }catch(e){ chiz({ xato: e.message }); } };
    ishla('holat');
  }

  async function amal(action, d9s, extra, xabar){
    try{
      const j = await api(action, Object.assign({ price: S.joriy, d9s }, extra || {}));
      S.narxlar = j.narxlar || S.narxlar;
      const r = await api('narx', { price: S.joriy }); S.list = och(r.rows); S.aks = r.aks || {}; S.tanl = new Set();
      narxChiz(); toast(xabar || 'Saqlandi', 'ok');
    }catch(e){ toast(e.message, 'err'); }
  }

  /* V381: bo'lib to'lash oynasi — oylik summa va uning valyutasi (asosiy narxdan alohida) */
  function bolibOyna(){
    const ov = document.createElement('div'); ov.className = 'mn-ov'; document.body.appendChild(ov);
    const yop = () => ov.remove(); ov.addEventListener('mousedown', (e) => { if(e.target === ov) yop(); });
    ov.innerHTML = '<div class="mn-m" role="dialog" aria-modal="true"><header class="mn-m-h"><div><span>Narx: ' + nm(S.joriy) + ' (katalogda)</span><h3>Bo‘lib to‘lash — 24 oylik oylik summa</h3></div><button type="button" class="mn-ikb" data-y aria-label="Yopish">' + ic('x') + '</button></header>' +
      '<div class="mn-2 mn-2v"><label class="mn-f"><span>Oylik summa (24 oy)</span><input id="mnBo" inputmode="numeric" placeholder="392 000" value="' + (bolibOl() ? son(bolibOl()) : '') + '"></label>' +
      '<label class="mn-f"><span>Valyuta</span><select id="mnBv"><option value="som"' + (bolibU() ? '' : ' selected') + '>so‘m</option><option value="usd"' + (bolibU() ? ' selected' : '') + '>$ dollar</option></select></label></div>' +
      '<small class="mn-izoh" id="mnBs"></small>' +
      '<div class="mn-izoh2">Asosiy narx katalogda o‘z valyutasida chiqadi. Oylik to‘lov esa faqat «Bo‘lib to‘lash» bo‘limida shu yerda tanlangan valyutada ko‘rinadi.</div>' +
      '<div class="mn-m-f">' + (bolibOl() ? '<button type="button" class="mn-btn mn-btn-q" id="mnBx">Olib tashlash</button>' : '') + '<button type="button" class="mn-btn" data-y>Bekor</button><button type="button" class="mn-btn mn-btn-a" id="mnBk">Saqlash</button></div></div>';
    const i = $('#mnBo', ov), vv = $('#mnBv', ov);
    const kor = () => { const v = +i.value.replace(/\D/g, ''); i.value = v ? son(v) : ''; const u = vv.value === 'usd'; $('#mnBs', ov).textContent = v ? '6 oy: ' + oyN(oyH(v, 6, u), u) + ' · 12 oy: ' + oyN(oyH(v, 12, u), u) + ' · 24 oy: ' + oyN(v, u) + ' (oyiga)' : ''; };
    i.addEventListener('input', kor); vv.addEventListener('change', kor); kor(); i.focus();
    $$('[data-y]', ov).forEach((b) => b.addEventListener('click', yop));
    const saq = async (m24) => { try{ const j = await api('bolib', { price: S.joriy, m24, mcur: vv.value }); S.narxlar = j.narxlar || S.narxlar; narxChiz(); toast(m24 ? 'Bo‘lib to‘lash saqlandi' : 'Bo‘lib to‘lash olib tashlandi', 'ok'); yop(); } catch(e){ toast(e.message, 'err'); } };
    $('#mnBk', ov).addEventListener('click', () => { const v = +i.value.replace(/\D/g, ''); if(!v){ toast('Oylik summani yozing', 'err'); i.focus(); return; } saq(v); });
    const x = $('#mnBx', ov); if(x) x.addEventListener('click', () => saq(0));
  }

  /* V379: bo'lib to'lash hisobi — ilova va server bilan bir xil */
  function oyH(m24, oy, usd){ const f = (S.sozlama && S.sozlama.foiz) || {}, f24 = +f[24] || 0, fm = +f[oy] || 0; if(oy === 24) return m24; const v = (m24 * 24) / (1 + f24 / 100) * (1 + fm / 100) / oy; return usd ? Math.ceil(v - 1e-6) : Math.ceil(v / 1000 - 1e-6) * 1000; }

  /* ---------- V379: sozlama — foizlar va dollar kursi ---------- */
  function sozOyna(){
    const sz = S.sozlama || { foiz: {}, kurs: 12800 }, f = sz.foiz || {};
    const ov = document.createElement('div'); ov.className = 'mn-ov'; document.body.appendChild(ov);
    const yop = () => ov.remove(); ov.addEventListener('mousedown', (e) => { if(e.target === ov) yop(); });
    ov.innerHTML = '<div class="mn-m" role="dialog" aria-modal="true"><header class="mn-m-h"><div><span>Yangi Telegram ilova</span><h3>Bo‘lib to‘lash sozlamasi</h3></div><button type="button" class="mn-ikb" data-y aria-label="Yopish">' + ic('x') + '</button></header>' +
      '<div class="mn-izoh2">Har bir narxga <b>24 oylik oylik summa</b> kiritasiz. Ilova 6 va 12 oylik to‘lovni shu foizlar bo‘yicha o‘zi hisoblaydi:<br>jami(24) = oylik × 24 → naqd asos = jami ÷ (1 + %24) → jami(oy) = asos × (1 + %oy) → oylik = jami ÷ oy.</div>' +
      '<div class="mn-3">' + [6, 12, 24].map((oy) => '<label class="mn-f"><span>' + oy + ' oy — ustama %</span><input data-fz="' + oy + '" inputmode="decimal" value="' + (f[oy] != null ? f[oy] : 0) + '"></label>').join('') + '</div>' +
      '<label class="mn-f"><span>Dollar kursi (saralash uchun, 1$ = so‘m)</span><input id="mnKurs" inputmode="numeric" value="' + son(sz.kurs || 12800) + '"></label>' +
      '<div class="mn-izoh2" id="mnMis"></div>' +
      '<div class="mn-m-f"><button type="button" class="mn-btn" data-y>Bekor</button><button type="button" class="mn-btn mn-btn-a" id="mnSs">Saqlash</button></div></div>';
    const misol = () => { const ff = {}; $$('[data-fz]', ov).forEach((i) => { ff[i.dataset.fz] = +String(i.value).replace(',', '.') || 0; }); const old = S.sozlama; S.sozlama = { foiz: ff };
      $('#mnMis', ov).innerHTML = 'Misol: 24 oyga oyiga <b>392 000</b> bo‘lsa → 12 oy: <b>' + son(oyH(392000, 12)) + '</b> · 6 oy: <b>' + son(oyH(392000, 6)) + '</b> (oyiga)'; S.sozlama = old; };
    $$('[data-fz]', ov).forEach((i) => i.addEventListener('input', misol)); misol();
    $$('[data-y]', ov).forEach((b) => b.addEventListener('click', yop));
    $('#mnSs', ov).addEventListener('click', async () => {
      const foiz = {}; $$('[data-fz]', ov).forEach((i) => { foiz[i.dataset.fz] = String(i.value).replace(',', '.'); });
      try{ const j = await api('sozlama', { foiz, kurs: +$('#mnKurs', ov).value.replace(/\D/g, '') }); S.sozlama = j.sozlama; toast('Saqlandi — ilovada darhol yangilanadi', 'ok'); yop(); }
      catch(e){ toast(e.message, 'err'); }
    });
  }

  /* ---------- raqam qo'shish oynasi: Dona / Bir nechta ---------- */
  function qoshOyna(){
    let rejim = 'dona';
    const ov = document.createElement('div'); ov.className = 'mn-ov'; document.body.appendChild(ov);
    const yop = () => { ov.remove(); document.removeEventListener('keydown', esk); };
    const esk = (e) => { if(e.key === 'Escape') yop(); }; document.addEventListener('keydown', esk);
    ov.addEventListener('mousedown', (e) => { if(e.target === ov) yop(); });
    const chiz = () => {
      ov.innerHTML = '<div class="mn-m" role="dialog" aria-modal="true"><header class="mn-m-h"><div><span>Yangi Telegram ilova</span><h3>Raqam qo‘shish</h3></div><button type="button" class="mn-ikb" data-y aria-label="Yopish">' + ic('x') + '</button></header>' +
        '<div class="mn-seg mn-seg-w"><button type="button" data-rj="dona" class="' + (rejim === 'dona' ? 'on' : '') + '">Dona</button><button type="button" data-rj="kop" class="' + (rejim === 'kop' ? 'on' : '') + '">Bir nechta</button></div>' +
        '<div class="mn-f"><span>Raqam qayerdan</span><div class="mn-seg mn-seg-w mn-mbs"><button type="button" data-ms="baza" class="' + (S.manba !== 'diler' ? 'on' : '') + '">🏢 O‘z bazamiz</button><button type="button" data-ms="diler" class="' + (S.manba === 'diler' ? 'on' : '') + '">🤝 Diler bazasi</button></div></div>' +
        '<div class="mn-2"><label class="mn-f"><span>Narx</span><input id="mnP" inputmode="numeric" placeholder="4 700 000" value="' + (S.joriy ? son(Math.abs(S.joriy)) : '') + '"></label>' +
        '<label class="mn-f"><span>Valyuta</span><select id="mnV"><option value="som"' + (S.joriy < 0 ? '' : ' selected') + '>so‘m</option><option value="usd"' + (S.joriy < 0 ? ' selected' : '') + '>$ dollar</option></select></label></div>' +
        (S.narxlar.length ? '<div class="mn-chips">' + S.narxlar.slice(0, 14).map((x) => '<button type="button" data-pp="' + x.price + '">' + nq(x.price) + '</button>').join('') + '</div>' : '') +
        (rejim === 'dona'
          ? '<label class="mn-f"><span>Raqam</span><input id="mnD" inputmode="tel" placeholder="90 123 45 67" autocomplete="off"></label>'
          : '<label class="mn-f"><span>Raqamlar — har qatorga bittadan (vergul bilan ham bo‘ladi)</span><textarea id="mnK" rows="8" placeholder="90 123 45 67&#10;+998 93 777 11 22&#10;977001122"></textarea><small id="mnKs" class="mn-izoh">0 ta raqam</small></label>') +
        '<div class="mn-2"><label class="mn-f"><span>Operator</span><select id="mnO"><option value="">Avtomatik (prefiksdan)</option>' + S.ops.map((o, i) => '<option value="' + i + '">' + esc(o) + '</option>').join('') + '</select></label>' +
        '<label class="mn-ck"><input type="checkbox" id="mnA"><span>Aksiya</span></label></div>' +
        '<label class="mn-f" id="mnEw" hidden><span>Aksiya: eski narx (ilovada ustidan chizilgan holda chiqadi)</span><input id="mnE" inputmode="numeric" placeholder="5 500 000" value="' + (eskiOl() ? son(eskiOl()) : '') + '"></label>' +
        '<label class="mn-ck mn-ck-w"><input type="checkbox" id="mnB"' + (bolibOl() ? ' checked' : '') + '><span>Bo‘lib to‘lashga ham beriladi</span></label>' +
        '<label class="mn-f" id="mnBw"' + (bolibOl() ? '' : ' hidden') + '><span>24 oylik bo‘lib to‘lash — OYLIK summa (6 va 12 oy foiz bo‘yicha o‘zi hisoblanadi)</span><div class="mn-2 mn-2v"><input id="mnM" inputmode="numeric" placeholder="392 000" value="' + (bolibOl() ? son(bolibOl()) : '') + '"><select id="mnMv" aria-label="Oylik summa valyutasi"><option value="som"' + (bolibU() ? '' : ' selected') + '>so‘m</option><option value="usd"' + (bolibU() ? ' selected' : '') + '>$ dollar</option></select></div><small class="mn-izoh" id="mnMs"></small><small class="mn-izoh">Asosiy narx katalogda o‘z valyutasida, oylik to‘lov esa «Bo‘lib to‘lash»da shu valyutada ko‘rinadi.</small></label>' +
        '<div class="mn-m-f"><button type="button" class="mn-btn" data-y>Bekor</button><button type="button" class="mn-btn mn-btn-a" id="mnSaq">' + ic('plus') + 'Qo‘shish</button></div></div>';
      $$('[data-y]', ov).forEach((b) => b.addEventListener('click', yop));
      $$('[data-rj]', ov).forEach((b) => b.addEventListener('click', () => { rejim = b.dataset.rj; chiz(); }));
      $$('[data-ms]', ov).forEach((b) => b.addEventListener('click', () => { S.manba = b.dataset.ms; $$('[data-ms]', ov).forEach((y) => y.classList.toggle('on', y === b)); }));
      $$('[data-pp]', ov).forEach((b) => b.addEventListener('click', () => { $('#mnP', ov).value = son(Math.abs(b.dataset.pp)); $('#mnV', ov).value = +b.dataset.pp < 0 ? 'usd' : 'som'; $('#mnV', ov).dispatchEvent(new Event('change')); }));
      const ak = $('#mnA', ov); ak.addEventListener('change', () => { $('#mnEw', ov).hidden = !ak.checked; });
      const bb = $('#mnB', ov); bb.addEventListener('change', () => { $('#mnBw', ov).hidden = !bb.checked; hisobKor(); });
      const mi = $('#mnM', ov), hisobKor = () => { const v = +mi.value.replace(/\D/g, ''); mi.value = v ? son(v) : ''; const u = $('#mnMv', ov).value === 'usd' ? '$' : '';
        $('#mnMs', ov).textContent = v ? '6 oy: ' + u + son(oyH(v, 6, !!u)) + ' · 12 oy: ' + u + son(oyH(v, 12, !!u)) + ' · 24 oy: ' + u + son(v) + (u ? '' : ' so‘m') + ' (oyiga)' : ''; };
      mi.addEventListener('input', hisobKor); hisobKor();
      /* V381: oylik valyutasi — qo'lda tanlanmaguncha narx valyutasiga ergashadi; tanlansa alohida qoladi */
      const mv = $('#mnMv', ov); let mvQol = !!bolibOl();
      mv.addEventListener('change', () => { mvQol = true; hisobKor(); });
      const ergash = () => { if(!mvQol){ mv.value = $('#mnV', ov).value; hisobKor(); } };
      $('#mnV', ov).addEventListener('change', ergash); ergash();
      const ei = $('#mnE', ov); ei.addEventListener('input', () => { const v = ei.value.replace(/\D/g, ''); ei.value = v ? son(v) : ''; });
      const p = $('#mnP', ov); p.addEventListener('input', () => { const v = p.value.replace(/\D/g, ''); p.value = v ? son(v) : ''; });
      const k = $('#mnK', ov); if(k) k.addEventListener('input', () => { const n = k.value.split(/[\n,;]+/).filter((t) => { let d = t.replace(/\D/g, ''); if(d.length === 12 && d.indexOf('998') === 0) d = d.slice(3); return d.length === 9; }).length; $('#mnKs', ov).textContent = son(n) + ' ta raqam aniqlandi'; });
      const d = $('#mnD', ov); if(d) d.addEventListener('keydown', (e) => { if(e.key === 'Enter') saqla(); });
      $('#mnSaq', ov).addEventListener('click', saqla);
      (S.joriy ? (d || k) : p).focus();
    };
    async function saqla(){
      const btn = $('#mnSaq', ov); if(btn.disabled) return;
      const usd = $('#mnV', ov).value === 'usd', price0 = +$('#mnP', ov).value.replace(/\D/g, ''), price = usd ? -price0 : price0;
      if(!price0){ toast('Narxni yozing', 'err'); $('#mnP', ov).focus(); return; }
      const eski = $('#mnA', ov).checked ? +$('#mnE', ov).value.replace(/\D/g, '') : 0, m24 = $('#mnB', ov).checked ? +$('#mnM', ov).value.replace(/\D/g, '') : 0;
      if(eski && eski <= price0){ toast('Eski narx yangi narxdan katta bo‘lishi kerak', 'err'); $('#mnE', ov).focus(); return; }
      if($('#mnB', ov).checked && !m24){ toast('24 oylik oylik summani yozing', 'err'); $('#mnM', ov).focus(); return; }
      const b = { price: price0, cur: usd ? 'usd' : 'som', op: $('#mnO', ov).value === '' ? null : +$('#mnO', ov).value, aksiya: $('#mnA', ov).checked, manba: S.manba };
      if(rejim === 'dona') b.d9 = $('#mnD', ov).value; else b.matn = $('#mnK', ov).value;
      btn.disabled = true; btn.textContent = 'Saqlanmoqda…';
      try{
        const j = await api('qosh', b);
        S.narxlar = j.narxlar || S.narxlar;
        /* aksiya eski narxi va bo'lib to'lash summasi — shu narx guruhiga */
        if(j.qoshildi || S.narxlar.some((x) => x.price === price)){
          if(eski){ try{ const e2 = await api('eski', { price, eski }); S.narxlar = e2.narxlar || S.narxlar; }catch(er){ toast(er.message, 'err'); } }
          if(m24){ try{ const b2 = await api('bolib', { price, m24, mcur: $('#mnMv', ov).value }); S.narxlar = b2.narxlar || S.narxlar; }catch(er){ toast(er.message, 'err'); } }
        }
        let m = son(j.qoshildi) + ' ta raqam qo‘shildi';
        if(j.takrorSoni) m += ' · ' + son(j.takrorSoni) + ' tasi bazada bor — tashlab ketildi' + (j.takror[0] ? ' (' + fmt(j.takror[0].d) + ' — ' + nm(j.takror[0].price) + (j.takrorSoni > 1 ? ' va boshqalar' : '') + ')' : '');
        if(j.ichkiSoni) m += ' · ro‘yxatda ' + son(j.ichkiSoni) + ' ta qayta yozilgan — bittasi olindi';
        if(j.tozalandi) m += ' · bazadagi ' + son(j.tozalandi) + ' ta takror tozalandi';
        if(j.xatoSoni) m += ' · ' + son(j.xatoSoni) + ' qator tushunilmadi';
        toast(m, j.qoshildi ? 'ok' : 'err');
        if(rejim === 'dona' && j.qoshildi){ $('#mnD', ov).value = ''; $('#mnD', ov).focus(); btn.disabled = false; btn.innerHTML = ic('plus') + 'Qo‘shish'; }
        else if(j.qoshildi) yop();
        else { btn.disabled = false; btn.innerHTML = ic('plus') + 'Qo‘shish'; }
        if(S.joriy === price){ const r = await api('narx', { price }); S.list = och(r.rows); S.aks = r.aks || {}; narxChiz(); }
        else if(S.joriy == null) boshChiz();
      }catch(e){ toast(e.message, 'err'); btn.disabled = false; btn.innerHTML = ic('plus') + 'Qo‘shish'; }
    }
    chiz();
  }

  /* ---------- hodisalar ---------- */
  function ornat(){
    const P = pane(); if(!P || P.dataset.mn) return; P.dataset.mn = '1';
    P.addEventListener('click', async (e) => {
      const t = e.target, x = t.closest('[data-mn],[data-narx],[data-flt],[data-bir],[data-ko],[data-gf],[data-bo],[data-sv],[data-sh],[data-mj],[data-bid]'); if(!x) return;
      if(x.dataset.bo){ S.bol = x.dataset.bo; S.joriy = null; if(S.bol === 'stat') statYukla(); else yukla(); return; }
      if(x.dataset.sv){ S.sv = x.dataset.sv; S.sko = 60; statChiz(); return; }
      if(x.dataset.sh != null){ S.sh = S.sh === x.dataset.sh ? '' : x.dataset.sh; S.sv = 'buy'; S.sko = 60; statChiz(); return; }
      if(x.dataset.mj){ mijozOyna(x.dataset.mj); return; }
      if(x.dataset.bid){ buyOyna(x.dataset.bid); return; }
      if(x.dataset.mn === 'syana'){ S.sko += 120; statChiz(); return; }
      if(x.dataset.mn === 'syangi'){ statYukla(true); return; }
      if(x.dataset.gf){ S.gf = x.dataset.gf; boshChiz(); return; }
      if(x.dataset.narx){ narxOch(x.dataset.narx, x.dataset.tq || ''); return; }
      if(x.dataset.flt){ S.filtr = x.dataset.flt; S.ko = 150; narxChiz(); return; }
      if(x.dataset.mn === 'orqa'){ S.joriy = null; S.tanl = new Set(); yukla(); return; }
      if(x.dataset.mn === 'qosh'){ qoshOyna(); return; }
      if(x.dataset.mn === 'bot'){ botOyna(); return; }
      if(x.dataset.mn === 'soz'){ sozOyna(); return; }
      if(x.dataset.mn === 'bolib'){
        bolibOyna(); return;
      }
      if(x.dataset.mn === 'yana'){ S.ko += 300; narxChiz(); return; }
      if(x.dataset.mn === 'eski'){
        const v = prompt('Eski narx' + (S.joriy < 0 ? ' ($)' : ' (so‘m)') + ' — ilovada narx ustida chizilgan holda ko‘rinadi.\nOlib tashlash uchun bo‘sh qoldiring:', eskiOl() ? son(eskiOl()) : '');
        if(v === null) return;
        try{ const j = await api('eski', { price: S.joriy, eski: String(v).replace(/\D/g, '') }); S.narxlar = j.narxlar || S.narxlar; narxChiz(); toast(+String(v).replace(/\D/g, '') ? 'Eski narx qo‘yildi' : 'Eski narx olib tashlandi', 'ok'); }
        catch(e2){ toast(e2.message, 'err'); }
        return;
      }
      if(x.dataset.bir){
        e.preventDefault(); const d = x.dataset.d, r = S.list.find((y) => y.d === d); if(!r) return;
        if(x.dataset.bir === 'aksiya'){ if((r.f & 2) && S.aks && S.aks[d]) return amal('aksOl', [d], null, 'Aksiyadan olindi — eski narxiga qaytdi'); return amal('belgi', [d], { aksiya: !(r.f & 2) }, r.f & 2 ? 'Aksiyadan olindi' : 'Aksiyaga qo‘shildi'); }
        if(x.dataset.bir === 'manba') return amal('belgi', [d], { diler: !(r.f & 4) }, r.f & 4 ? 'O‘z bazamizga o‘tkazildi' : 'Diler bazasiga o‘tkazildi');
        if(x.dataset.bir === 'band') return amal('belgi', [d], { band: !(r.f & 1) }, r.f & 1 ? 'Sotuvga qaytarildi — ilovada yana chiqadi' : 'Band qilindi — ilovada ko‘rinmaydi');
        if(x.dataset.bir === 'ochir'){ if(confirm(fmt(d) + ' raqamini o‘chirasizmi?')) return amal('ochir', [d], null, 'O‘chirildi'); return; }
      }
      if(x.dataset.ko){
        const d9s = Array.from(S.tanl); const k = x.dataset.ko;
        if(k === 'bekor'){ S.tanl = new Set(); narxChiz(); return; }
        if(!d9s.length) return;
        if(k === 'kanal') return kanalOyna(d9s);
        if(k === 'aksiya1') return amal('belgi', d9s, { aksiya: true }, d9s.length + ' ta raqam aksiyaga qo‘shildi');
        if(k === 'aksiya0'){ const ak = d9s.filter((d) => S.aks && S.aks[d]), bosh = d9s.filter((d) => !(S.aks && S.aks[d]));
          if(ak.length){ try{ await api('aksOl', { price: S.joriy, d9s: ak }); }catch(e2){ toast(e2.message, 'err'); return; } }
          if(bosh.length) return amal('belgi', bosh, { aksiya: false }, d9s.length + ' ta raqam aksiyadan olindi');
          return amal('royxat', [], null, d9s.length + ' ta raqam aksiyadan olindi — eski narxiga qaytdi'); }
        if(k === 'aksnarx'){
          const v = prompt('Tanlangan ' + d9s.length + ' ta raqamning AKSIYA narxi' + (S.joriy < 0 ? ' ($)' : ' (so‘m)') + '.\nHozirgi narx: ' + nm(S.joriy) + ' — ilovada ustidan chizilib, chegirma foizi bilan chiqadi:', '');
          const y = +String(v || '').replace(/\D/g, ''); if(!y) return;
          if(y >= Math.abs(S.joriy)){ toast('Aksiya narxi hozirgi narxdan arzon bo‘lsin', 'err'); return; }
          try{ const j = await api('aksNarx', { price: S.joriy, d9s, yangi: S.joriy < 0 ? -y : y }); S.narxlar = j.narxlar || S.narxlar; toast(j.soni + ' ta raqam aksiyaga qo‘yildi: ' + nm(S.joriy < 0 ? -y : y) + ' (−' + Math.round((Math.abs(S.joriy) - y) / Math.abs(S.joriy) * 100) + '%)', 'ok');
            const r2 = await api('narx', { price: S.joriy }); S.list = och(r2.rows); S.aks = r2.aks || {}; S.tanl = new Set(); narxChiz(); }
          catch(e2){ toast(e2.message, 'err'); }
          return; }
        if(k === 'diler1') return amal('belgi', d9s, { diler: true }, d9s.length + ' ta raqam — diler bazasi');
        if(k === 'diler0') return amal('belgi', d9s, { diler: false }, d9s.length + ' ta raqam — o‘z bazamiz');
        if(k === 'band0') return amal('belgi', d9s, { band: false }, d9s.length + ' ta raqam sotuvga qaytarildi');
        if(k === 'ochir'){ if(confirm(d9s.length + ' ta raqamni o‘chirasizmi?')) return amal('ochir', d9s, null, d9s.length + ' ta raqam o‘chirildi'); return; }
        if(k === 'kochir'){ const v = prompt('Yangi narxni yozing (so‘m):', ''); const yangi = +String(v || '').replace(/\D/g, ''); if(yangi) return amal('kochir', d9s, { yangi }, d9s.length + ' ta raqam ' + son(yangi) + ' so‘mga o‘tkazildi'); return; }
      }
    });
    P.addEventListener('change', (e) => {
      const c = e.target.closest('[data-tn]'); if(!c) return;
      c.checked ? S.tanl.add(c.dataset.tn) : S.tanl.delete(c.dataset.tn);
      const tb = $('#mnTb'); if(tb){ tb.hidden = !S.tanl.size; $('#mnTbN').textContent = S.tanl.size + ' ta tanlandi'; }
    });
  }
  async function yukla(){
    ornat(); const P = pane(); if(!P) return;
    if(S.bol === 'stat') return statYukla();
    if(S.joriy != null) return narxOch(S.joriy, S.q);
    if(!S.narxlar.length) P.innerHTML = '<div class="mn"><div class="mn-yukl"><span></span><span></span><span></span></div></div>';
    try{ const j = await api('royxat'); S.narxlar = j.narxlar || []; if(j.ops) S.ops = j.ops; S.kanal = j.kanal || ''; if(j.sozlama) S.sozlama = j.sozlama; boshChiz(); }
    catch(e){ P.innerHTML = '<div class="mn"><div class="mn-bosh"><b>Yuklanmadi</b><small>' + esc(e.message) + '</small></div></div>'; }
  }
  window.MiniPanel = { yukla, _S: S };
})();
