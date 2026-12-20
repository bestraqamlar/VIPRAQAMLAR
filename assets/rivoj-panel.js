/* ==================================================================
   V320 — SHAXSIY RIVOJLANISH (admin panel)
   Akademiya: yo‘llar → darslar (o‘qish → vaziyatlar → test →
   amaliy vazifa → kodeksga qoida). Keyingi dars faqat testdan
   o‘tgach ochiladi. «Mening kodeksim» — asosiy kodeks + o‘zim
   yozgan qoidalar. «Bugungi qoida» — har kuni bitta qoida va
   «amal qildimmi?» belgisi.
   Kontent: assets/rivoj-kontent.js · server: admin-rivoj.js
   ================================================================== */
(function(){
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const toast = (m, t) => { if(typeof panelToast === 'function') panelToast(m, t); };
  const bugun = () => new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10);
  const sanaQosh = (s, k) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + k); return d.toISOString().slice(0, 10); };
  const OY = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
  const sanaUz = (s) => { const d = new Date(s + 'T00:00:00Z'); return d.getUTCDate() + '-' + OY[d.getUTCMonth()]; };
  const IC = {
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>', chat: '<path d="M4 5h16v11H9l-5 4z"/>', shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/>',
    brief: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V4h6v3M3 13h18"/>', city: '<path d="M3 21V9l6-4v16M9 21V3h8v18M17 21V11h4v10M2 21h20"/>', heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    home: '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/>', users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.3-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17" cy="9" r="2.8"/><path d="M17 14.5c2.4 0 4 1.5 4.5 4.5"/>',
    wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z"/><circle cx="16" cy="14.5" r="1.3"/>', wave: '<path d="M2 12c2-3 4-3 6 0s4 3 6 0 4-3 6 0 2 0 2 0"/><path d="M2 17c2-3 4-3 6 0s4 3 6 0 4-3 6 0"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.3"/>', mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>', ban: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>', book: '<path d="M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4z"/><path d="M20 4h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z"/>',
    ok: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', play: '<path d="M7 4v16l13-8z"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
    fire: '<path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 2 1.3 3 2.5 3 0-3-1-5-0-8z"/>', star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    scroll: '<path d="M6 3h11a2 2 0 0 1 2 2v13a3 3 0 0 1-3 3H7"/><path d="M6 3a2 2 0 0 0-2 2v2h4V5a2 2 0 0 0-2-2zM7 21a3 3 0 0 1-3-3v-1h9v1a3 3 0 0 0 3 3"/>', arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', left: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>', trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    print: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>', shirt: '<path d="M8 3 3 6l2 5 2-1v11h10V10l2 1 2-5-5-3c0 2-1.5 3-4 3S8 5 8 3z"/>', spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>', calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 18h.01M12 18h4"/>', walk: '<circle cx="13" cy="4" r="2"/><path d="m9 21 2-6 3 3v3M7 12l2-4 4 1 2 3 3 1M11 15l-1-4"/>', phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    quote: '<path d="M7 17c-2 0-3-1.5-3-3.5C4 10 6.5 7 9 6l.7 1.3C8 8.3 7.2 9.6 7 11c1.7 0 3 1.2 3 3s-1.3 3-3 3zM17 17c-2 0-3-1.5-3-3.5 0-3.5 2.5-6.5 5-7.5l.7 1.3c-1.7 1-2.5 2.3-2.7 3.7 1.7 0 3 1.2 3 3s-1.3 3-3 3z"/>'
  };
  const ic = (k) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + (IC[k] || '') + '</svg>';
  const QADAMLAR = [['oqish', 'O‘qish'], ['vaziyat', 'Vaziyatlar'], ['test', 'Test'], ['amal', 'Amaliyot'], ['kodeks', 'Kodeksim']];

  const S = { H: null, yuklandi: false, xato: '', kor: 'yol', kunQoida: null, bugun: bugun(), dars: null, qidir: '', ochiqYol: null };
  try{ const k = localStorage.getItem('rv_kor'); if(['yol', 'kodeks', 'kun', 'kalk'].includes(k)) S.kor = k; }catch(e){}
  const K = () => window.RivojKontent;

  async function api(action, extra, qayta){
    const u = window.firebase && firebase.auth().currentUser; if(!u) throw new Error('Avval tizimga kiring');
    const tok = await u.getIdToken(!!qayta);
    let r;
    try{ r = await fetch('/.netlify/functions/admin-rivoj', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tok }, body: JSON.stringify(Object.assign({ action }, extra || {})) }); }
    catch(e){ throw new Error('Internet bilan aloqa yo‘q'); }
    const j = await r.json().catch(() => null);
    if(r.status === 401 && !qayta) return api(action, extra, true);
    if(!j || !j.ok) throw new Error((j && j.error) || ('Server xatosi (HTTP ' + r.status + ')'));
    if(j.holat) S.H = j.holat;
    return j;
  }

  /* ---------- hisob ---------- */
  const otdi = (id) => !!(S.H && S.H.darslar[id] && S.H.darslar[id].otdi);
  const ochiq = () => K().ochiqlar(S.H ? S.H.darslar : {});
  const keyingiDars = () => K().DARSLAR.find(d => !otdi(d.id)) || null;
  const yolFoiz = (y) => Math.round(y.darslar.filter(d => otdi(d.id)).length / y.darslar.length * 100);
  function ketma(){
    const f = new Set((S.H && S.H.faollik) || []); let s = bugun(), n = 0;
    if(!f.has(s)) s = sanaQosh(s, -1);
    while(f.has(s) && n < 400){ n++; s = sanaQosh(s, -1); }
    return n;
  }
  const xpBer = (n) => { if(n > 0){ toast('+' + n + ' XP'); const el = $('.rv-xp-b'); if(el){ el.classList.remove('pul'); void el.offsetWidth; el.classList.add('pul'); } } };
  function halqa(f, o, rang){ const r = 26, c = 2 * Math.PI * r; return '<svg class="rv-ring" viewBox="0 0 64 64" width="' + (o || 64) + '" height="' + (o || 64) + '"><circle cx="32" cy="32" r="' + r + '" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="6"/><circle cx="32" cy="32" r="' + r + '" fill="none" stroke="' + (rang || '#6E8FFF') + '" stroke-width="6" stroke-linecap="round" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + (c * (1 - f / 100)).toFixed(1) + '" transform="rotate(-90 32 32)"/><text x="32" y="37" text-anchor="middle" font-size="14" font-weight="800" fill="currentColor">' + f + '%</text></svg>'; }

  /* ---------- yuklash ---------- */
  async function yukla(){
    const pane = $('#paneRivoj'); if(!pane) return;
    ornat();
    if(!$('.rv', pane)) pane.innerHTML = '<div class="rv" id="rv"><div class="kn-yukl"><span></span><span></span><span></span></div></div>';
    if(!K()){ S.xato = 'Kontent fayli yuklanmadi'; chiz(); return; }
    try{ const j = await api('holat'); S.kunQoida = j.kunQoida; S.bugun = j.bugun || bugun(); S.yuklandi = true; S.xato = ''; }
    catch(e){ S.xato = e.message; }
    chiz();
  }

  function hero(){
    const H = S.H, dr = H.daraja, jami = K().DARSLAR.length, ot = K().DARSLAR.filter(d => otdi(d.id)).length, f = Math.round(ot / jami * 100);
    const kd = keyingiDars(), ky = kd ? K().YOLLAR[kd.yi] : null, st = ketma();
    return '<header class="rv-hero"><div class="rv-hero-fon"><i></i><i></i></div>' +
      '<div class="rv-hero-t"><div class="rv-hero-l"><span class="rv-kick">' + ic('star') + 'Shaxsiy rivojlanish · Akademiya</span>' +
        '<h2>Kodeksingizni quring.<br><em>Hayotingizni o‘zgartiring.</em></h2>' +
        '<p>' + esc(K().POZITSIYA.split('. ')[0]) + '.</p></div>' +
        '<div class="rv-hero-r">' + halqa(f, 96) + '<div class="rv-hero-s"><b>' + ot + ' / ' + jami + '</b><small>dars tugatildi</small></div></div></div>' +
      '<div class="rv-stat">' +
        '<div class="rv-dar"><div class="rv-dar-t"><span>' + ic('star') + '<b>' + esc(dr.n) + '</b></span><small>' + dr.xp + ' XP' + (dr.keyingi ? ' · keyingi daraja «' + esc(dr.keyingiN) + '» — ' + dr.keyingi + ' XP' : '') + '</small></div><div class="rv-xp"><span class="rv-xp-b" style="width:' + dr.foiz + '%"></span></div></div>' +
        '<div class="rv-st"><b>' + ic('fire') + st + '</b><small>kun ketma-ket</small></div>' +
        '<button type="button" class="rv-st rv-st-b" data-rvkor="kun"><b>' + ic('moon') + usBall(S.bugun) + '<i> / 9</i></b><small>bugungi 4 ustun</small></button>' +
      '</div>' +
      (kd ? '<button type="button" class="rv-davom" data-rvdars="' + kd.id + '" style="--c:' + ky.rang + '"><span class="rv-davom-i">' + ic(ky.ik) + '</span><span class="rv-davom-t"><small>' + (ot ? 'Davom etish' : 'Birinchi dars') + ' · ' + esc(ky.n) + '</small><b>' + esc(kd.n) + '</b><em>' + kd.daq + ' daqiqa · ' + esc(kd.qisqa) + '</em></span><span class="rv-davom-b">' + ic('play') + 'Boshlash</span></button>'
        : '<div class="rv-davom tug"><span class="rv-davom-i">' + ic('star') + '</span><span class="rv-davom-t"><b>Barcha darslar tugatildi!</b><em>Endi kodeksingizni har oy qayta ko‘rib chiqing va «Bugungi qoida»ga amal qiling.</em></span></div>') +
      '<nav class="rv-tabs">' + [['yol', 'Akademiya', 'book'], ['kun', 'Bugun', 'sun'], ['kalk', 'Kalkulyator', 'calc'], ['kodeks', 'Mening kodeksim', 'scroll']].map(([k, n, i]) => '<button type="button" data-rvkor="' + k + '" class="' + (S.kor === k ? 'on' : '') + '">' + ic(i) + n + '</button>').join('') + '</nav></header>';
  }

  /* ---------- AKADEMIYA ---------- */
  function yollar(){
    const oc = ochiq();
    return '<div class="rv-yollar">' + K().YOLLAR.map((y, yi) => {
      const f = yolFoiz(y), tug = y.darslar.filter(d => otdi(d.id)).length, yopiq = !oc[y.darslar[0].id];
      return '<section class="rv-yol' + (yopiq ? ' yopiq' : '') + (f === 100 ? ' tug' : '') + '" style="--c:' + y.rang + ';--d:' + (yi * 60) + 'ms">' +
        '<header><span class="rv-yol-i">' + ic(y.ik) + '</span><div><small>' + (yi + 1) + '-yo‘l · ' + y.darslar.length + ' dars</small><h3>' + esc(y.n) + '</h3><p>' + esc(y.izoh) + '</p></div>' +
        '<span class="rv-yol-f">' + (yopiq ? ic('lock') : f === 100 ? ic('ok') : f + '%') + '</span></header>' +
        '<div class="rv-yol-bar"><i style="width:' + f + '%"></i></div>' +
        '<ol class="rv-dl">' + y.darslar.map((d, di) => {
          const h = (S.H.darslar || {})[d.id] || {}, o = otdi(d.id), op = oc[d.id], joriy = op && !o;
          return '<li class="' + (o ? 'ok' : joriy ? 'joriy' : 'yop') + '"><button type="button" data-rvdars="' + d.id + '"' + (op ? '' : ' disabled') + '>' +
            '<span class="rv-dn">' + (o ? ic('ok') : joriy ? (di + 1) : ic('lock')) + '</span><span class="rv-dt"><b>' + esc(d.n) + '</b><small>' + esc(d.qisqa) + ' · ' + d.daq + ' daq</small></span>' +
            (o ? '<em class="rv-ball' + (h.ball === 100 ? ' alo' : '') + '">' + h.ball + '%</em>' : joriy ? '<em class="rv-bosh">' + ic('play') + '</em>' : '') + '</button></li>';
        }).join('') + '</ol></section>';
    }).join('') + '</div>';
  }

  /* ---------- MENING KODEKSIM ---------- */
  function kodeks(){
    const H = S.H, qd = H.qoidalar || [], q = S.qidir.trim().toLowerCase(), mos = (t) => !q || String(t).toLowerCase().includes(q);
    const bolim = (b, i) => {
      const asos = b.q.filter(mos), oz = qd.filter(x => x.bolim === b.id && mos(x.t));
      if(q && !asos.length && !oz.length) return '';
      return '<section class="rv-kb" id="rvb-' + b.id + '"><header><span class="rv-kb-i">' + ic(b.ik) + '</span><h3><small>' + (i + 1) + '.</small> ' + esc(b.n) + '</h3>' + (b.yangi ? '<em>yangi bo‘lim</em>' : '') + '<span class="rv-kb-s">' + (b.q.length + qd.filter(x => x.bolim === b.id).length) + '</span></header>' +
        '<ol>' + asos.map(t => '<li>' + esc(t) + '</li>').join('') +
        oz.map(x => '<li class="oz" data-rvq="' + x.id + '"><span>' + esc(x.t) + '</span><em>o‘zim' + (x.darsId && K().darsOl(x.darsId) ? ' · «' + esc(K().darsOl(x.darsId).n) + '» darsidan' : '') + '</em><span class="rv-qa"><button type="button" data-rvqt="' + x.id + '" aria-label="Tahrirlash">' + ic('edit') + '</button><button type="button" data-rvqo="' + x.id + '" aria-label="O‘chirish">' + ic('trash') + '</button></span></li>').join('') + '</ol>' +
        '<div class="rv-kq"><input data-rvqi="' + b.id + '" maxlength="300" placeholder="O‘z qoidangizni qo‘shing…"><button type="button" class="kn-btn" data-rvqq="' + b.id + '">' + ic('plus') + 'Qo‘shish</button></div></section>';
    };
    return '<div class="rv-kod">' +
      '<div class="rv-kod-t"><div class="rv-qid">' + ic('search') + '<input id="rvQid" value="' + esc(S.qidir) + '" placeholder="Kodeksdan qidirish…"></div><button type="button" class="kn-btn" data-rvchop>' + ic('print') + 'Chop etish / PDF</button></div>' +
      '<section class="rv-poz">' + ic('quote') + '<div><small>Mening asosiy pozitsiyam</small><p>' + esc(K().POZITSIYA) + '</p></div></section>' +
      '<section class="rv-4u"><h4>' + ic('moon') + 'Erkakning 4 ustuni — ustuvorlik tartibida</h4><div class="rv-4u-g">' + K().USTUNLAR.map((u, i) => '<div class="rv-4u-i"><span>' + (i + 1) + '</span>' + ic(u.ik) + '<b>' + esc(u.n) + '</b><small>' + esc(u.iz) + '</small></div>').join('') + '</div></section>' +
      '<div class="rv-ikki"><section class="rv-k5"><h4>' + ic('star') + 'Mening 5 ta hayotiy tamoyilim</h4><ol>' + K().TAMOYIL5.map(t => '<li>' + esc(t) + '</li>').join('') + '</ol></section>' +
        '<section class="rv-k5"><h4>' + ic('chat') + '7 ta asosiy muloqot qoidam</h4><ol>' + K().MULOQOT7.map(t => '<li>' + esc(t) + '</li>').join('') + '</ol></section></div>' +
      '<nav class="rv-kmen">' + K().KODEKS.map((b, i) => '<a href="#rvb-' + b.id + '" data-rvgo="' + b.id + '">' + (i + 1) + '. ' + esc(b.n) + '</a>').join('') + '</nav>' +
      K().KODEKS.map(bolim).join('') +
      '<section class="rv-jav"><h4>' + ic('shield') + 'Mening shaxsiy javoblarim</h4><div class="rv-jav-g">' + K().JAVOBLAR.filter(x => mos(x[0] + ' ' + x[1])).map(x => '<div class="rv-jv"><small>' + esc(x[0]) + '</small><p>«' + esc(x[1]) + '»</p></div>').join('') + '</div></section></div>';
  }

  /* ---------- BUGUNGI QOIDA ---------- */
  function kunKor(){
    const q = S.kunQoida || K().kunQoidasi(bugun(), S.H.qoidalar), b = (S.H.kunlar || {})[S.bugun], kech = sanaQosh(S.bugun, -1), kb = (S.H.kunlar || {})[kech];
    const tarix = Array.from({ length: 30 }, (_, i) => sanaQosh(S.bugun, i - 29)).map(s => { const x = (S.H.kunlar || {})[s]; return '<i class="' + (x ? (x.amal ? 'ha' : 'yoq') : '') + (s === S.bugun ? ' bug' : '') + '" title="' + sanaUz(s) + (x ? (x.amal ? ' — amal qildim' : ' — qila olmadim') : '') + '"></i>'; }).join('');
    const amalSoni = Object.values(S.H.kunlar || {}).filter(x => x.amal).length;
    const so = [...K().DARSLAR].reverse().find(d => otdi(d.id)), sh = so ? S.H.darslar[so.id] : null;
    return '<div class="rv-kun"><section class="rv-qk"><span class="rv-kick2">' + ic('sun') + 'Bugungi qoida · ' + sanaUz(S.bugun) + '</span><blockquote>' + esc(q.t) + '</blockquote><small>' + esc(q.bn) + '</small>' +
      '<div class="rv-qk-a"><button type="button" class="kn-btn' + (b && b.amal ? ' kn-btn-a' : '') + '" data-rvamal="1">' + ic('ok') + 'Bugun amal qildim</button><button type="button" class="kn-btn' + (b && !b.amal ? ' rv-yoqb' : '') + '" data-rvamal="0">Bugun qila olmadim</button></div>' +
      '<label class="rv-qk-iz">Qanday vaziyatda qo‘lladim / nima xalaqit berdi?<textarea id="rvKunIz" rows="2" maxlength="500" placeholder="Masalan: mijoz baland gapirdi, men xotirjam qoldim…">' + esc(b ? b.izoh : '') + '</textarea></label>' +
      '<p class="rv-izoh">Bu qoida har kuni ertalab Telegramga ham keladi (Kun tartibi → ertalabki reja).</p></section>' +
      '<div class="rv-kun-y"><section class="kn-k"><header><span>' + ic('fire') + 'Oxirgi 30 kun</span><b class="rv-ks">' + amalSoni + ' kun amal</b></header><div class="rv-tar">' + tarix + '</div><div class="rv-leg"><i class="ha"></i>amal qildim<i class="yoq"></i>qila olmadim<i></i>belgilanmagan</div>' +
        (!kb ? '<button type="button" class="kn-btn kn-btn-s" data-rvkecha>Kechagi kunni belgilash</button>' : '') + '</section>' +
      (so ? '<section class="kn-k"><header><span>' + ic('target') + 'Oxirgi amaliy vazifa</span></header><b class="rv-vz-n">' + esc(so.n) + '</b><p class="rv-izoh">' + esc(so.vazifa) + '</p>' + (sh && sh.vazifa ? '<div class="rv-vz-j">' + esc(sh.vazifa).slice(0, 400) + '</div>' : '<button type="button" class="kn-btn kn-btn-s" data-rvdars="' + so.id + '" data-rvqadam="amal">Vazifani yozish</button>') + '</section>' : '') +
      '</div></div>';
  }

  /* ---------- BUGUNGI 4 USTUN ---------- */
  const usOl = (s) => Object.assign({ n: [false, false, false, false, false], sport: false, pul: false, muomala: false, kitob: false }, ((S.H && S.H.ustun) || {})[s] || {});
  const usBall = (s) => { const u = usOl(s); return u.n.filter(Boolean).length + ['sport', 'pul', 'muomala', 'kitob'].filter(k => u[k]).length; };
  function usAlmash(k){
    const s = S.usSana || S.bugun, u = usOl(s);
    if(k.startsWith('n')){ const i = +k.slice(1); u.n = u.n.slice(); u.n[i] = !u.n[i]; } else u[k] = !u[k];
    S.H.ustun = Object.assign({}, S.H.ustun || {}); S.H.ustun[s] = u;
    usYangila();
    clearTimeout(S.usT);
    S.usT = setTimeout(async () => { try{ const j = await api('ustun_belgi', { sana: s, u: usOl(s) }); xpBer(j.qoshXp); if(j.qoshXp >= 10 && usBall(s) === 9) toast('To‘liq kun! Barcha 4 ustun bajarildi 🔥'); usYangila(); }catch(er){ toast(er.message, 'error'); } }, 500);
  }
  function usYangila(){
    const el = $('.rv-us'); if(el){ const w = document.createElement('div'); w.innerHTML = ustunKor(); el.replaceWith(w.firstChild); }
    const h = $('.rv-hero .rv-st-b b'); if(h) h.innerHTML = ic('moon') + usBall(S.bugun) + '<i> / 9</i>';
    const x = $('.rv-dar'); if(x && S.H){ const dr = S.H.daraja; const t = $('.rv-dar-t small', x); if(t) t.textContent = dr.xp + ' XP' + (dr.keyingi ? ' · keyingi daraja «' + dr.keyingiN + '» — ' + dr.keyingi + ' XP' : ''); const b = $('.rv-xp-b', x); if(b) b.style.width = dr.foiz + '%'; }
  }
  function ustunKor(){
    const s = S.usSana || S.bugun, u = usOl(s), b = usBall(s), kech = sanaQosh(S.bugun, -1);
    const qator = (k, on, n, iz, ik, i) => '<button type="button" class="rv-usr' + (on ? ' on' : '') + '" data-rvus="' + k + '"><span class="rv-usr-n">' + i + '</span><span class="rv-usr-i">' + ic(ik) + '</span><span class="rv-usr-t"><b>' + n + '</b><small>' + iz + '</small></span><span class="rv-usr-c">' + ic('ok') + '</span></button>';
    const tarix = Array.from({ length: 14 }, (_, i) => sanaQosh(S.bugun, i - 13)).map(d => { const bb = usBall(d); return '<div class="rv-ust-c' + (d === s ? ' sel' : '') + '" title="' + sanaUz(d) + ': ' + bb + '/9"><i style="height:' + Math.max(6, bb / 9 * 100) + '%" class="' + (bb === 9 ? 'tol' : '') + '"></i><small>' + new Date(d + 'T00:00:00Z').getUTCDate() + '</small></div>'; }).join('');
    let st = 0, d = S.bugun; if(usBall(d) < 7) d = sanaQosh(d, -1); while(usBall(d) >= 7 && st < 400){ st++; d = sanaQosh(d, -1); }
    return '<section class="rv-us"><header><div><span class="rv-kick2">' + ic('moon') + 'Bugungi 4 ustun</span><h3>' + (s === S.bugun ? 'Bugun' : 'Kecha') + ', ' + sanaUz(s) + '</h3>' +
        '<div class="rv-us-sw"><button type="button" data-rvussana="' + S.bugun + '" class="' + (s === S.bugun ? 'on' : '') + '">Bugun</button><button type="button" data-rvussana="' + kech + '" class="' + (s === kech ? 'on' : '') + '">Kecha</button></div></div>' +
        '<div class="rv-us-r">' + halqa(Math.round(b / 9 * 100), 92, b === 9 ? '#22C58B' : '#6E8FFF') + '<div><b>' + b + ' / 9</b><small>' + (st ? st + ' kun ketma-ket (≥7)' : 'zanjirni boshlang') + '</small></div></div></header>' +
      '<div class="rv-us-g"><div class="rv-usr rv-usn' + (u.n.every(Boolean) ? ' on' : '') + '"><span class="rv-usr-n">1</span><span class="rv-usr-i">' + ic('moon') + '</span><span class="rv-usr-t"><b>5 mahal namoz vaqtida</b><small>Har birini o‘qiganingizda belgilang</small></span>' +
        '<div class="rv-nm">' + K().NAMOZLAR.map((n, i) => '<button type="button" data-rvus="n' + i + '" class="' + (u.n[i] ? 'on' : '') + '">' + (u.n[i] ? ic('ok') : '') + n + '</button>').join('') + '</div></div>' +
        qator('sport', u.sport, 'Tana — sport', 'Zal, mashq yoki kamida 8 ming qadam', 'bolt', 2) +
        qator('pul', u.pul, 'Pul uchun bitta muhim ish', 'Yangi mijoz, sotuv, biznesni o‘stiradigan qadam', 'wallet', 3) +
        qator('muomala', u.muomala, 'Hammaga bir xil muomala', 'Kibrlanmadim, birinchi salom berdim, hech kimni kamsitmadim', 'users', 4) +
        qator('kitob', u.kitob, 'Kamida 20 daqiqa o‘qidim', 'Qur’on, kitob yoki foydali bilim — bonus ustun', 'book', '+') + '</div>' +
      '<div class="rv-ust">' + tarix + '</div></section>';
  }

  /* ---------- O‘ZGARISH KALKULYATORI ---------- */
  S.kal = { oy: 6, on: { kitob: true, sport: true, pul: true, qadam: true, namoz: true, tel: true, til: false }, v: { oy: 6, kitob: 20, sport: 3, sportDaq: 60, pul: 1000000, pulFoiz: 0, qadam: 8, tel: 60, namoz: 5, til: 10 } };
  try{ const k = JSON.parse(localStorage.getItem('rv_kal') || 'null'); if(k && k.v && k.on){ Object.assign(S.kal.on, k.on); Object.assign(S.kal.v, k.v); } }catch(e){}
  const kalSaqla = () => { try{ localStorage.setItem('rv_kal', JSON.stringify({ on: S.kal.on, v: S.kal.v })); }catch(e){} };
  const nf = (n, k) => { const x = Math.round(n * Math.pow(10, k || 0)) / Math.pow(10, k || 0); const [a, b] = String(x).split('.'); return a.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (b ? ',' + b : ''); };
  function kalHisob(){
    const v = S.kal.v, oy = v.oy, kun = Math.round(oy * 30.4), hafta = kun / 7, r = {};
    { const sah = v.kitob * 0.75 * kun; r.kitob = { b: nf(sah / 250, sah / 250 < 10 ? 1 : 0) + ' ta kitob', s: '≈ ' + nf(sah) + ' sahifa · ' + nf(v.kitob * kun / 60) + ' soat o‘qish', m: nf(sah / 250, 0) + ' ta kitob o‘qigan bo‘lasiz' }; }
    { const m = v.sport * hafta, f = Math.min(1, v.sport / 3), o12 = Math.min(oy, 12), lo = (o12 * 0.35 + Math.max(0, oy - 12) * 0.15) * f, hi = (o12 * 0.7 + Math.max(0, oy - 12) * 0.3) * f;
      const holat = !v.sport ? 'Mashqsiz o‘zgarish bo‘lmaydi' : oy <= 1 ? 'Texnika o‘rnashadi, energiya va uyqu yaxshilanadi' : oy <= 3 ? 'Kuch sezilarli oshadi, kiyimda farq seziladi' : oy <= 6 ? 'Ko‘zga ko‘rinadigan o‘zgarish, gavda tiklanadi' : 'Butunlay boshqa tana va o‘ziga ishonch';
      r.sport = { b: nf(m) + ' ta mashg‘ulot', s: v.sport ? '≈ ' + nf(lo, 1) + '–' + nf(hi, 1) + ' kg mushak* · ' + holat : holat, m: nf(m) + ' ta mashg‘ulot — ' + holat.toLowerCase() }; }
    { const rr = v.pulFoiz / 100 / 12, n = Math.round(oy); let fv = 0; for(let i = 0; i < n; i++) fv = (fv + v.pul) * (1 + rr); const qo = v.pul * n;
      r.pul = { b: nf(fv) + ' so‘m', s: 'qo‘yilgan: ' + nf(qo) + (fv - qo > 1 ? ' · foyda: +' + nf(fv - qo) : ''), m: nf(fv) + ' so‘m jamg‘arma', fv, n }; }
    { const km = v.qadam * 1000 * 0.75 / 1000 * kun, kk = v.qadam * 1000 * 0.04 * kun;
      const tq = km >= 2500 ? 'Toshkentdan Moskvagacha piyoda' : km >= 1100 ? 'Toshkentdan Nukusgacha piyoda' : km >= 300 ? 'Toshkentdan Samarqandgacha piyoda' : km >= 100 ? 'Toshkentdan Chirchiqqa 2–3 marta borib-kelish' : 'yaxshi boshlanish';
      r.qadam = { b: nf(km) + ' km', s: '≈ ' + nf(kk) + ' kkal · ' + tq, m: nf(km) + ' km yurgan bo‘lasiz (' + tq + ')' }; }
    { const so = v.tel * kun / 60; r.tel = { b: nf(so) + ' soat', s: '= ' + nf(so / 8, 0) + ' ta to‘liq ish kuni yoki ~' + nf(so / 6, 0) + ' ta kitob', m: nf(so) + ' soat qo‘shimcha vaqt yutasiz' }; }
    { const j = v.namoz * kun; r.namoz = { b: nf(j) + ' namoz', s: v.namoz === 5 ? 'Har kuni 5 vaqt — kun namoz atrofida qurilgan' : 'Maqsad: kuniga 5 vaqt (hozir ' + v.namoz + ')', m: nf(j) + ' namozni vaqtida o‘qigan bo‘lasiz' }; }
    { const w = v.til * kun * 0.8, dar = w >= 4000 ? 'B2 — erkin muloqot' : w >= 2500 ? 'B1 — ishonchli muloqot' : w >= 1000 ? 'A2 — oddiy suhbat' : 'A1 — boshlang‘ich'; r.til = { b: nf(w) + ' ta so‘z', s: 'Taxminiy daraja: ' + dar, m: nf(w) + ' ta yangi so‘z (' + dar + ')' }; }
    r.foiz = { x: Math.pow(1.01, kun), y: Math.pow(0.99, kun), kun };
    return r;
  }
  const KAL = [
    ['kitob', 'Kitob o‘qish', 'book', [['kitob', 'Kuniga', 5, 120, 5, 'daqiqa']]],
    ['sport', 'Sport / zal', 'bolt', [['sport', 'Haftada', 0, 6, 1, 'marta'], ['sportDaq', 'Davomiyligi', 20, 120, 10, 'daqiqa']]],
    ['pul', 'Jamg‘arma', 'wallet', [['pul', 'Har oy', 100000, 20000000, 100000, 'so‘m'], ['pulFoiz', 'Yillik foyda (omonat/halol investitsiya)', 0, 30, 1, '%']]],
    ['qadam', 'Piyoda yurish', 'walk', [['qadam', 'Kuniga', 2, 20, 1, 'ming qadam']]],
    ['namoz', 'Namoz vaqtida', 'moon', [['namoz', 'Kuniga', 0, 5, 1, 'vaqt']]],
    ['tel', 'Telefonni kamaytirish', 'phone', [['tel', 'Kuniga kam', 10, 240, 10, 'daqiqa']]],
    ['til', 'Til o‘rganish', 'globe', [['til', 'Kuniga', 3, 50, 1, 'ta yangi so‘z']]]
  ];
  function kalk(){
    const v = S.kal.v, r = kalHisob();
    return '<div class="rv-kal"><section class="rv-kal-h"><div><span class="rv-kick2">' + ic('calc') + 'O‘zgarish kalkulyatori</span><h3>Har kuni oz-ozdan — <em id="kalOy">' + v.oy + ' oydan</em> keyin qayerda bo‘lasiz?</h3><p>Kunlik odatlaringizni kiriting — natija darhol hisoblanadi.</p></div>' +
      '<label class="rv-kal-oy"><span>Muddat: <b id="kalOyV">' + v.oy + ' oy</b></span><input type="range" min="1" max="36" step="1" value="' + v.oy + '" data-kv="oy"><span class="rv-kal-t"><i>1 oy</i><i>1 yil</i><i>3 yil</i></span></label></section>' +
      '<div class="rv-kal-g">' + KAL.map(([k, n, ikk, inp]) => '<section class="rv-kk' + (S.kal.on[k] ? ' on' : '') + '" data-kk="' + k + '"><header><span class="rv-kk-i">' + ic(ikk) + '</span><b>' + n + '</b><button type="button" class="rv-sw' + (S.kal.on[k] ? ' on' : '') + '" data-kal="' + k + '" aria-label="Yoqish"><i></i></button></header>' +
        inp.map(([vk, l, mn, mx, st, bir]) => '<label class="rv-kk-in"><span>' + l + ': <b data-kvv="' + vk + '">' + nf(v[vk]) + ' ' + bir + '</b></span><input type="range" min="' + mn + '" max="' + mx + '" step="' + st + '" value="' + v[vk] + '" data-kv="' + vk + '"></label>').join('') +
        '<div class="rv-kk-r"><b data-kr="' + k + '">' + r[k].b + '</b><small data-ks="' + k + '">' + r[k].s + '</small></div></section>').join('') + '</div>' +
      '<section class="rv-kal-n" id="kalNat">' + kalNat(r) + '</section>' +
      '<p class="rv-izoh">* Mushak o‘sishi — boshlovchi uchun to‘g‘ri ovqatlanish va uyqu bilan taxminiy oraliq; har kimda farq qiladi. Kitob — 250 sahifa, o‘qish tezligi ~45 sahifa/soat deb olingan.</p></div>';
  }
  function kalNat(r){
    const v = S.kal.v, on = S.kal.on, ro = KAL.filter(([k]) => on[k]).map(([k, n, ikk]) => '<li>' + ic(ikk) + '<span>' + r[k].m + '</span></li>').join('');
    const f = r.foiz;
    return '<div class="rv-kn-l"><span class="rv-kick2">' + ic('star') + 'Natija</span><h3>' + v.oy + ' oydan keyin siz:</h3><ul>' + (ro || '<li>Kamida bitta odatni yoqing</li>') + '</ul>' +
      '<button type="button" class="kn-btn kn-btn-a" data-kalodat>' + ic('plus') + 'Yoqilganlarni Kun tartibiga odat qilib qo‘shish</button></div>' +
      '<div class="rv-kn-r"><small>Har kuni 1% yaxshilansangiz</small><b>×' + nf(f.x, f.x < 10 ? 1 : 0) + '</b><small>' + f.kun + ' kunda · 1% yomonlashsangiz — ×' + nf(f.y, 2) + '</small>' + kalChiziq(f.kun) + '</div>';
  }
  function kalChiziq(kun){
    const W = 260, Hh = 90, n = 40, mx = Math.pow(1.01, kun);
    const pt = (fn) => Array.from({ length: n + 1 }, (_, i) => { const d = kun * i / n, y = fn(d); return (i / n * W).toFixed(1) + ',' + (Hh - Math.min(1, y / mx) * (Hh - 6) - 3).toFixed(1); }).join(' ');
    return '<svg viewBox="0 0 ' + W + ' ' + Hh + '" class="rv-kn-svg" preserveAspectRatio="none"><polyline points="' + pt(d => Math.pow(1.01, d)) + '" fill="none" stroke="#6E8FFF" stroke-width="3" stroke-linecap="round"/><polyline points="' + pt(d => Math.pow(0.99, d)) + '" fill="none" stroke="#F5A524" stroke-width="2" stroke-dasharray="4 4"/></svg>';
  }
  function kalYangila(){
    const v = S.kal.v, r = kalHisob();
    $$('[data-kvv]').forEach(el => { const k = el.dataset.kvv, d = KAL.flatMap(x => x[3]).find(x => x[0] === k); if(d) el.textContent = nf(v[k]) + ' ' + d[5]; });
    $$('[data-kr]').forEach(el => { el.textContent = r[el.dataset.kr].b; }); $$('[data-ks]').forEach(el => { el.textContent = r[el.dataset.ks].s; });
    const o = $('#kalOy'), ov = $('#kalOyV'); if(o) o.textContent = v.oy + ' oydan'; if(ov) ov.textContent = v.oy + ' oy';
    const nt = $('#kalNat'); if(nt) nt.innerHTML = kalNat(r);
  }
  async function kalOdat(b){
    const v = S.kal.v, on = S.kal.on;
    const yangi = [['kitob', 'Kitob o‘qish — ' + v.kitob + ' daqiqa'], ['sport', 'Sport / zal (haftada ' + v.sport + ' marta)'], ['pul', 'Jamg‘armaga ajratish'], ['qadam', v.qadam + ' ming qadam'], ['namoz', '5 mahal namoz vaqtida'], ['tel', 'Telefonsiz ' + v.tel + ' daqiqa'], ['til', v.til + ' ta yangi so‘z']].filter(([k]) => on[k]);
    if(!yangi.length) return;
    b.disabled = true;
    try{
      const j = await chaqirKun('boshla', { sanalar: [] }), soz = j.soz, bor = new Set((soz.odatlar || []).map(o => o.nom.toLowerCase()));
      let q = 0; yangi.forEach(([k, n]) => { if(!bor.has(n.toLowerCase()) && soz.odatlar.length < 12){ soz.odatlar.push({ id: 'k' + k + Date.now().toString(36).slice(-4), nom: n }); q++; } });
      if(q) await chaqirKun('soz_saqla', { soz });
      toast(q ? q + ' ta odat Kun tartibiga qo‘shildi — har kuni belgilab boring' : 'Bu odatlar Kun tartibida allaqachon bor');
    }catch(er){ toast(er.message, 'error'); }
    b.disabled = false;
  }
  async function chaqirKun(action, extra, qayta){
    const u = firebase.auth().currentUser; if(!u) throw new Error('Avval tizimga kiring');
    const tok = await u.getIdToken(!!qayta);
    const r = await fetch('/.netlify/functions/admin-kun', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tok }, body: JSON.stringify(Object.assign({ action }, extra || {})) });
    const j = await r.json().catch(() => null);
    if(r.status === 401 && !qayta) return chaqirKun(action, extra, true);
    if(!j || !j.ok) throw new Error((j && j.error) || 'Server xatosi');
    return j;
  }

  function chiz(){
    const root = $('#rv'); if(!root) return;
    if(S.xato && !S.yuklandi){ root.innerHTML = '<div class="kn-xato"><b>Bo‘lim yuklanmadi</b><small>' + esc(S.xato) + '</small><button type="button" class="kn-btn kn-btn-a" data-rvqayta>Qayta urinish</button></div>'; return; }
    if(!S.yuklandi) return;
    if(S.chizildi) root.classList.add('tinch'); S.chizildi = true;
    root.innerHTML = hero() + (S.kor === 'kodeks' ? kodeks() : S.kor === 'kun' ? ustunKor() + kunKor() : S.kor === 'kalk' ? kalk() : yollar());
  }

  /* ---------- DARS OYNASI (V322 — zamonaviy ko‘rinish) ---------- */
  const QIZOH = { oqish: 'g‘oya va qadamlar', vaziyat: '2 ta hayotiy vaziyat', test: '4 savol · ≥' + 75 + '%', amal: 'o‘zingiz haqida', kodeks: 'o‘z qoidangiz' };
  const belgila = (t) => esc(t).replace(/«([^»]{2,80})»/g, '<mark>«$1»</mark>');
  function konfetti(n){ let h = ''; const r = ['#6E8FFF', '#22C58B', '#F5C451', '#E26D9A', '#8B6CF6', '#2FA4D8']; for(let i = 0; i < (n || 48); i++) h += '<i style="left:' + (Math.random() * 100).toFixed(1) + '%;background:' + r[i % r.length] + ';--t:' + (1.6 + Math.random() * 1.6).toFixed(2) + 's;--k:' + (Math.random() * .6).toFixed(2) + 's;--r:' + Math.round(Math.random() * 720 - 360) + 'deg;--x:' + Math.round(Math.random() * 160 - 80) + 'px"></i>'; return '<div class="rv-konf" aria-hidden="true">' + h + '</div>'; }
  function darsOch(id, qadam){
    const d = K().darsOl(id); if(!d || !ochiq()[id]) return;
    S.dars = { id, qadam: qadam || 'oqish', ti: 0, jav: [], natija: null, kir: true, qch: {}, vt: {} };
    let ov = $('#rvDars');
    if(!ov){ ov = document.createElement('div'); ov.id = 'rvDars'; ov.className = 'rv-do'; document.body.appendChild(ov);
      ov.addEventListener('click', darsBos);
      ov.addEventListener('input', (e) => { if(e.target.id === 'rvVz'){ const n = e.target.value.trim().length, el = $('#rvVzN'), b = $('#rvVzB'); if(el) el.textContent = n + ' belgi'; if(b) b.style.width = Math.min(100, n / 20 * 100) + '%'; } });
      ov.addEventListener('scroll', (e) => { if(e.target.id === 'rvDb'){ const t = e.target, f = t.scrollHeight - t.clientHeight > 4 ? t.scrollTop / (t.scrollHeight - t.clientHeight) : 1; const pr = $('#rvProg'); if(pr) pr.style.width = Math.round(f * 100) + '%'; } }, true);
      document.addEventListener('keydown', (e) => {
        if(!ov.classList.contains('on') || !S.dars) return;
        if(e.key === 'Escape'){ darsYop(); return; }
        const D = S.dars; if(D.qadam !== 'test' || D.natija || /INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || '')) return;
        const m = { a: 0, b: 1, c: 2, d: 3, '1': 0, '2': 1, '3': 2, '4': 3 }[String(e.key).toLowerCase()];
        if(m != null && D.jav[D.ti] == null){ const b = $('[data-rvj="' + m + '"]', ov); if(b) b.click(); }
        else if(e.key === 'Enter'){ const b = $('[data-rvkey]', ov); if(b) b.click(); }
      }); }
    ov.classList.add('on'); document.body.classList.add('kn-qulf');
    darsChiz();
  }
  function darsYop(){ const ov = $('#rvDars'); if(ov){ ov.classList.remove('on'); ov.innerHTML = ''; } document.body.classList.remove('kn-qulf'); S.dars = null; chiz(); }
  function darsChiz(){
    const ov = $('#rvDars'), D = S.dars; if(!ov || !D) return;
    const d = K().darsOl(D.id), y = K().YOLLAR[d.yi], o = otdi(d.id), h = (S.H.darslar || {})[d.id] || {};
    const qi = D.qadam === 'tugadi' ? QADAMLAR.length : QADAMLAR.findIndex(x => x[0] === D.qadam);
    const ruxsat = (k) => ['oqish', 'vaziyat', 'test'].includes(k) || o;
    const nav = (chap, ong) => '<div class="rv-nav">' + (chap || '<span></span>') + (ong || '') + '</div>';
    const orqa = (k) => '<button type="button" class="kn-btn" data-rvq="' + k + '">' + ic('left') + 'Orqaga</button>';
    let tana = '', sarl = '';
    if(D.qadam === 'oqish'){
      sarl = 'O‘qish';
      const nq = Object.values(D.qch).filter(Boolean).length;
      tana = '<section class="rv-hero2 rv-goya">' + ic(y.ik) + '<span class="rv-h2-k">' + ic('quote') + 'Asosiy g‘oya</span><p>' + esc(d.goya) + '</p><div class="rv-h2-m"><span>' + ic('book') + d.matn.length + ' bo‘lim</span><span>' + ic('fire') + d.daq + ' daqiqa</span><span>' + ic('star') + '+' + K().XP.dars + ' XP</span></div></section>' +
        d.matn.map((p, i) => '<section class="rv-sek" style="--d:' + (i * 80) + 'ms"><span class="rv-sek-n">' + String(i + 1).padStart(2, '0') + '</span><p class="rv-p">' + belgila(p) + '</p></section>').join('') +
        '<section class="rv-qd"><header><h4>' + ic('target') + 'Amaliy qadamlar</h4><small>Bugun qaysilarini qilasiz? Belgilang — <b id="rvQn">' + nq + ' / ' + d.qadam.length + '</b></small></header><div class="rv-qd-g">' +
          d.qadam.map((t, i) => '<button type="button" class="rv-qdi' + (D.qch[i] ? ' on' : '') + '" data-rvqch="' + i + '"><span>' + (D.qch[i] ? ic('ok') : i + 1) + '</span><p>' + esc(t) + '</p></button>').join('') + '</div></section>' +
        nav('', '<button type="button" class="kn-btn kn-btn-a kn-btn-l" data-rvq="vaziyat">Vaziyatlarga o‘tish' + ic('arrow') + '</button>');
    }
    if(D.qadam === 'vaziyat'){
      sarl = 'Vaziyatlar';
      const tayyor = d.vaz.every((_, i) => D.vt[i]);
      tana = '<div class="rv-lead2"><b>Siz qanday yo‘l tutasiz?</b><span>Har bir vaziyatda o‘zingizga eng to‘g‘ri tuyulgan javobni tanlang.</span></div>' +
        d.vaz.map((v, i) => {
          const tan = D.vt[i], var2 = (i % 2 ? [['yaxshi', v.yaxshi], ['yomon', v.yomon]] : [['yomon', v.yomon], ['yaxshi', v.yaxshi]]);
          return '<section class="rv-vz' + (tan ? ' javob ' + (tan === 'yaxshi' ? 'tog' : 'xat') : '') + '" style="--d:' + (i * 90) + 'ms"><span class="rv-vz-l">' + ic('users') + 'Vaziyat ' + (i + 1) + ' / ' + d.vaz.length + '</span><h4>' + esc(v.v) + '</h4>' +
            '<div class="rv-vz-g">' + var2.map(([k, t], j) => '<button type="button" class="rv-vo ' + k + (tan === k ? ' tanl' : '') + '" data-rvvt="' + i + '|' + k + '"' + (tan ? ' disabled' : '') + '><span class="rv-vo-h">' + 'AB'[j] + '</span><p>' + esc(t) + '</p>' + (tan ? '<small>' + (k === 'yaxshi' ? ic('ok') + 'Kodeks bo‘yicha' : ic('x') + 'Ko‘pchilik shunday qiladi') + '</small>' : '') + '</button>').join('') + '</div>' +
            (tan ? '<p class="rv-vz-f">' + (tan === 'yaxshi' ? '<b>To‘g‘ri tanlov!</b> Aynan shu kodeksingizga mos.' : '<b>Bu odatiy reaksiya.</b> Kodeksingiz boshqa yo‘lni tanlaydi — B ni eslab qoling.').replace('B ni', (var2[0][0] === 'yaxshi' ? 'A' : 'B') + ' ni') + '</p>' : '') + '</section>';
        }).join('') +
        nav(orqa('oqish'), '<button type="button" class="kn-btn kn-btn-a kn-btn-l' + (tayyor ? '' : ' xira') + '" data-rvq="test">Testni boshlash' + ic('arrow') + '</button>');
    }
    if(D.qadam === 'test'){
      sarl = 'Test';
      if(D.natija){
        const n = D.natija;
        tana = '<section class="rv-nat ' + (n.otdi ? 'ok' : 'yoq') + '">' + (n.otdi ? konfetti() : '') + '<div class="rv-nat-r">' + halqa(n.foiz, 150, n.otdi ? '#22C58B' : '#F5A524') + '</div>' +
          '<h3>' + (n.otdi ? (n.foiz === 100 ? 'A’lo! Barcha javoblar to‘g‘ri' : 'Testdan o‘tdingiz!') : 'Hali o‘tmadingiz') + '</h3>' +
          '<p>' + n.togri + ' / ' + n.jami + ' to‘g‘ri javob' + (n.otdi ? '' : ' · o‘tish uchun kamida ' + K().OTISH + '% kerak') + '</p>' +
          (n.otdi && D.qoshXp ? '<div class="rv-xpb">' + ic('star') + '<b>+' + D.qoshXp + ' XP</b></div>' : '') +
          '<div class="rv-nat-q">' + n.tafsil.map((t, i) => '<span class="' + (t.ok ? 'ha' : 'yoq') + '">' + (t.ok ? ic('ok') : ic('x')) + (i + 1) + '-savol</span>').join('') + '</div>' +
          '<div class="rv-nav c">' + (n.otdi ? '<button type="button" class="kn-btn kn-btn-a kn-btn-l" data-rvq="amal">Amaliy vazifaga' + ic('arrow') + '</button>' : '<button type="button" class="kn-btn kn-btn-l" data-rvq="oqish">' + ic('book') + 'Qayta o‘qish</button><button type="button" class="kn-btn kn-btn-a kn-btn-l" data-rvqayt>Qayta topshirish</button>') + '</div></section>';
      } else {
        const q = d.test[D.ti], tan = D.jav[D.ti];
        tana = '<div class="rv-tq" data-n="' + (D.ti + 1) + '"><div class="rv-tq-p">' + d.test.map((_, i) => '<i class="' + (i < D.ti ? (D.jav[i] === d.test[i].t ? 'ha' : 'yoq') : i === D.ti ? 'joriy' : '') + '"></i>').join('') + '</div>' +
          '<span class="rv-vz-l">' + ic('target') + 'Savol ' + (D.ti + 1) + ' / ' + d.test.length + '</span><h3>' + esc(q.s) + '</h3>' +
          '<div class="rv-vr">' + q.v.map((v, i) => { const kl = tan == null ? '' : i === q.t ? 'togri' : i === tan ? 'xato' : 'xira'; return '<button type="button" data-rvj="' + i + '" class="' + kl + '"' + (tan != null ? ' disabled' : '') + ' style="--d:' + (i * 50) + 'ms"><span>' + (tan != null && i === q.t ? ic('ok') : tan === i ? ic('x') : 'ABCD'[i]) + '</span><em>' + esc(v) + '</em></button>'; }).join('') + '</div>' +
          (tan != null ? '<div class="rv-iz ' + (tan === q.t ? 'ha' : 'yoq') + '">' + ic(tan === q.t ? 'ok' : 'book') + '<p><b>' + (tan === q.t ? 'To‘g‘ri!' : 'Noto‘g‘ri.') + '</b> ' + esc(q.iz) + '</p></div>' + nav('', '<button type="button" class="kn-btn kn-btn-a kn-btn-l" data-rvkey>' + (D.ti < d.test.length - 1 ? 'Keyingi savol' : 'Natijani ko‘rish') + ic('arrow') + '</button>') : '<p class="rv-klav">Klaviaturada A–D yoki 1–4 tugmalarini bosishingiz mumkin</p>') + '</div>';
      }
    }
    if(D.qadam === 'amal'){
      sarl = 'Amaliyot';
      const n = (h.vazifa || '').length;
      tana = '<section class="rv-am rv-daf"><span class="rv-vz-l">' + ic('edit') + 'Amaliy vazifa</span><h3>' + esc(d.vazifa) + '</h3>' +
        '<div class="rv-daf-q"><textarea id="rvVz" rows="8" maxlength="3000" placeholder="Shu yerga yozing — bu faqat sizga ko‘rinadi. Rost yozing: bu sizning shaxsiy kundaligingiz.">' + esc(h.vazifa || '') + '</textarea></div>' +
        '<div class="rv-am-f"><small id="rvVzN">' + n + ' belgi</small><div class="rv-am-b"><i id="rvVzB" style="width:' + Math.min(100, n / 20 * 100) + '%"></i></div><small>20 belgidan keyin +' + K().XP.vazifa + ' XP</small></div></section>' +
        nav(orqa('test'), '<button type="button" class="kn-btn kn-btn-a kn-btn-l" data-rvvz>Saqlash va davom' + ic('arrow') + '</button>');
    }
    if(D.qadam === 'kodeks'){
      sarl = 'Kodeksim';
      const b = K().KODEKS.find(x => x.id === d.kodeks), oz = (S.H.qoidalar || []).filter(x => x.darsId === d.id);
      tana = '<section class="rv-am"><span class="rv-vz-l">' + ic('scroll') + 'Kodeksingizga qoida</span><h3>Bu darsdan o‘zingiz uchun 1–3 ta aniq qoida yozing</h3>' +
        '<p class="rv-izoh">Yaxshi qoida aniq va tekshiriladigan bo‘ladi — har kuni «amal qildimmi?» deb so‘ray olasiz. Namunani bosing va o‘zingizcha o‘zgartiring.</p>' +
        '<div class="rv-nam">' + d.namuna.map(t => '<button type="button" data-rvnam="' + esc(t) + '">' + ic('plus') + esc(t) + '</button>').join('') + '</div>' +
        '<div class="rv-kq"><input id="rvKq" maxlength="300" placeholder="Men …"><button type="button" class="kn-btn kn-btn-a" data-rvkq>' + ic('plus') + 'Kodeksga qo‘shish</button></div></section>' +
        '<section class="rv-hujjat"><header>' + ic('scroll') + '<div><small>Shaxsiy hayot kodeksim</small><b>' + esc(b.n) + '</b></div><em>' + (b.q.length + (S.H.qoidalar || []).filter(x => x.bolim === b.id).length) + ' qoida</em></header>' +
          '<ol>' + b.q.slice(-2).map(t => '<li>' + esc(t) + '</li>').join('') + oz.map(x => '<li class="yangi">' + esc(x.t) + '<span>yangi</span></li>').join('') + (oz.length ? '' : '<li class="bosh">Sizning qoidangiz shu yerda paydo bo‘ladi…</li>') + '</ol></section>' +
        nav(orqa('amal'), '<button type="button" class="kn-btn kn-btn-a kn-btn-l" data-rvq="tugadi">Darsni yakunlash' + ic('ok') + '</button>');
    }
    if(D.qadam === 'tugadi'){
      sarl = 'Dars yakunlandi';
      const kd = K().DARSLAR[d.tartib + 1], oz = (S.H.qoidalar || []).filter(x => x.darsId === d.id).length;
      tana = '<section class="rv-tug">' + konfetti(60) + '<div class="rv-tug-i">' + ic('star') + '</div><h2>Dars yakunlandi!</h2><p>«' + esc(d.n) + '» — siz bir qadam oldinga yurdingiz.</p>' +
        '<div class="rv-tug-g"><div><b>' + (h.ball || 0) + '%</b><small>test natijasi</small></div><div><b>' + (h.vazifa ? ic('ok') : '—') + '</b><small>amaliy vazifa</small></div><div><b>' + oz + '</b><small>yangi qoida</small></div><div><b>' + S.H.xp + '</b><small>jami XP</small></div></div>' +
        (kd && ochiq()[kd.id] ? '<button type="button" class="rv-kel" data-rvdars2="' + kd.id + '" style="--c:' + K().YOLLAR[kd.yi].rang + '"><span>' + ic(K().YOLLAR[kd.yi].ik) + '</span><div><small>Keyingi dars · ' + esc(K().YOLLAR[kd.yi].n) + '</small><b>' + esc(kd.n) + '</b></div>' + ic('arrow') + '</button>' : '') +
        '<button type="button" class="kn-btn kn-btn-l" data-rvyop>Akademiyaga qaytish</button></section>';
    }
    const yd = y.darslar;
    ov.innerHTML = '<div class="rv-dw' + (D.kir ? ' kir' : '') + '" style="--c:' + y.rang + '">' +
      '<aside class="rv-ds"><button type="button" class="rv-ds-x" data-rvyop aria-label="Yopish">' + ic('x') + '</button><div class="rv-ds-fon">' + ic(y.ik) + '</div><div class="rv-ds-t"><span class="rv-ds-y">' + ic(y.ik) + esc(y.n) + '</span><small>' + (d.di + 1) + '-dars · ' + yd.length + ' tadan</small><h2>' + esc(d.n) + '</h2><p>' + esc(d.qisqa) + '</p>' +
        '<div class="rv-ds-m"><span>' + ic('fire') + d.daq + ' daq</span><span>' + ic('star') + '+' + K().XP.dars + ' XP</span>' + (o ? '<span class="ok">' + ic('ok') + h.ball + '%</span>' : '') + '</div></div>' +
        '<ol class="rv-st5">' + QADAMLAR.map(([k, n], i) => '<li class="' + (i < qi ? 'otd' : i === qi ? 'on' : '') + (ruxsat(k) ? '' : ' yop') + '"><button type="button" data-rvq="' + k + '"' + (ruxsat(k) ? '' : ' disabled') + '><span>' + (i < qi || (o && i !== qi) ? ic('ok') : ruxsat(k) ? (i + 1) : ic('lock')) + '</span><div><b>' + n + '</b><small>' + QIZOH[k] + '</small></div></button></li>').join('') + '</ol>' +
        '<div class="rv-ds-yd"><small>Yo‘l bo‘yicha</small><div>' + yd.map(x => '<i class="' + (otdi(x.id) ? 'ok' : '') + (x.id === d.id ? ' bu' : '') + '"></i>').join('') + '</div></div></aside>' +
      '<main class="rv-dm"><div class="rv-dm-t"><span>' + esc(sarl) + '</span><button type="button" class="kn-x" data-rvyop aria-label="Yopish">' + ic('x') + '</button><div class="rv-prog"><i id="rvProg"></i></div></div>' +
      '<div class="rv-db" id="rvDb"><div class="rv-db-i" data-q="' + D.qadam + '">' + tana + '</div></div></main></div>';
    D.kir = false;
    const db = $('#rvDb', ov); if(db) db.scrollTop = 0;
  }
  async function darsBos(e){
    const D = S.dars; if(!D) return;
    const t = e.target, a = (s) => t.closest(s);
    const d = K().darsOl(D.id);
    let x;
    if(e.target === e.currentTarget || a('[data-rvyop]')){ darsYop(); return; }
    if((x = a('[data-rvqch]'))){ const i = +x.dataset.rvqch; D.qch[i] = !D.qch[i]; x.classList.toggle('on', D.qch[i]); x.firstChild.innerHTML = D.qch[i] ? ic('ok') : i + 1; const n = $('#rvQn'); if(n) n.textContent = Object.values(D.qch).filter(Boolean).length + ' / ' + d.qadam.length; return; }
    if((x = a('[data-rvvt]')) && !x.disabled){ const [i, k] = x.dataset.rvvt.split('|'); D.vt[i] = k; const db = $('#rvDb'), st = db ? db.scrollTop : 0; darsChiz(); const db2 = $('#rvDb'); if(db2) db2.scrollTop = st; return; }
    if((x = a('[data-rvq]')) && !x.disabled){ const k = x.dataset.rvq; if(k === 'test' && D.qadam !== 'test'){ D.ti = 0; D.jav = []; D.natija = null; } D.qadam = k; darsChiz(); return; }
    if((x = a('[data-rvj]')) && !x.disabled){ D.jav[D.ti] = +x.dataset.rvj; darsChiz(); return; }
    if(a('[data-rvkey]')){
      if(D.ti < d.test.length - 1){ D.ti++; darsChiz(); return; }
      const b = a('[data-rvkey]'); b.disabled = true;
      try{ const j = await api('test', { darsId: d.id, javoblar: D.jav }); D.natija = j.natija; D.qoshXp = j.qoshXp; xpBer(j.qoshXp); }
      catch(er){ toast(er.message, 'error'); b.disabled = false; return; }
      darsChiz(); return;
    }
    if(a('[data-rvqayt]')){ D.ti = 0; D.jav = []; D.natija = null; darsChiz(); return; }
    if(a('[data-rvvz]')){
      const b = a('[data-rvvz]'), v = $('#rvVz').value; b.disabled = true;
      try{ const j = await api('vazifa', { darsId: d.id, matn: v }); xpBer(j.qoshXp); D.qadam = 'kodeks'; darsChiz(); }
      catch(er){ toast(er.message, 'error'); b.disabled = false; }
      return;
    }
    if((x = a('[data-rvnam]'))){ const i = $('#rvKq'); i.value = x.dataset.rvnam; i.focus(); return; }
    if(a('[data-rvkq]')){
      const i = $('#rvKq'), v = i.value.trim(); if(v.length < 5){ i.focus(); return; }
      const b = a('[data-rvkq]'); b.disabled = true;
      try{ const j = await api('qoida_qosh', { bolim: d.kodeks, t: v, darsId: d.id }); xpBer(j.qoshXp); toast('Kodeksingizga qo‘shildi'); darsChiz(); }
      catch(er){ toast(er.message, 'error'); b.disabled = false; }
      return;
    }
    if((x = a('[data-rvdars2]'))){ darsOch(x.dataset.rvdars2); return; }
  }

  /* ---------- kodeksni chop etish ---------- */
  function chop(){
    const H = S.H, qd = H.qoidalar || [];
    const w = window.open('', '_blank'); if(!w){ toast('Brauzer yangi oynani blokladi', 'error'); return; }
    const h = '<!doctype html><html lang="uz"><head><meta charset="utf-8"><title>Shaxsiy hayot kodeksim</title><style>body{font:15px/1.6 Georgia,serif;color:#111;max-width:760px;margin:40px auto;padding:0 24px}h1{font-size:30px;text-align:center;margin:0}h1+p{text-align:center;color:#555;margin:4px 0 28px}h2{font-size:18px;border-bottom:2px solid #111;padding-bottom:4px;margin-top:28px}.poz{border-left:4px solid #1d3a8a;padding:10px 16px;background:#f3f5fb;font-style:italic}li{margin:4px 0}.oz{color:#1d3a8a}.oz::after{content:"  (o‘zim)";font-size:12px;color:#888}.jv b{display:block}.jv{margin:8px 0}@media print{body{margin:0}}</style></head><body>' +
      '<h1>SHAXSIY HAYOT KODEKSIM</h1><p>Mening qadriyatlarim, tamoyillarim va hayot qoidalarim · ' + sanaUz(bugun()) + ' ' + bugun().slice(0, 4) + '</p><div class="poz">' + esc(K().POZITSIYA) + '</div>' +
      K().KODEKS.map((b, i) => '<h2>' + (i + 1) + '. ' + esc(b.n.toUpperCase()) + '</h2><ol>' + b.q.map(t => '<li>' + esc(t) + '</li>').join('') + qd.filter(x => x.bolim === b.id).map(x => '<li class="oz">' + esc(x.t) + '</li>').join('') + '</ol>').join('') +
      '<h2>MENING 7 TA ASOSIY MULOQOT QOIDAM</h2><ol>' + K().MULOQOT7.map(t => '<li>' + esc(t) + '</li>').join('') + '</ol>' +
      '<h2>MENING SHAXSIY JAVOBLARIM</h2>' + K().JAVOBLAR.map(x => '<div class="jv"><b>' + esc(x[0]) + ':</b>«' + esc(x[1]) + '»</div>').join('') +
      '<h2>MENING 5 TA HAYOTIY TAMOYILIM</h2><ol>' + K().TAMOYIL5.map(t => '<li>' + esc(t) + '</li>').join('') + '</ol><script>setTimeout(function(){print()},300)<\/script></body></html>';
    w.document.open(); w.document.write(h); w.document.close();
  }

  /* ---------- hodisalar ---------- */
  async function bosish(e){
    const t = e.target, a = (s) => t.closest(s);
    let x;
    if(a('[data-rvqayta]')){ S.yuklandi = false; S.xato = ''; yukla(); return; }
    if((x = a('[data-rvus]'))){ usAlmash(x.dataset.rvus); return; }
    if((x = a('[data-rvussana]'))){ S.usSana = x.dataset.rvussana; chiz(); return; }
    if((x = a('[data-kal]'))){ S.kal.on[x.dataset.kal] = !S.kal.on[x.dataset.kal]; kalSaqla(); chiz(); return; }
    if(a('[data-kalodat]')){ kalOdat(a('[data-kalodat]')); return; }
    if((x = a('[data-rvkor]'))){ S.kor = x.dataset.rvkor; try{ localStorage.setItem('rv_kor', S.kor); }catch(er){} chiz(); return; }
    if((x = a('[data-rvdars]')) && !x.disabled){ darsOch(x.dataset.rvdars, x.dataset.rvqadam); return; }
    if((x = a('[data-rvgo]'))){ e.preventDefault(); const el = document.getElementById('rvb-' + x.dataset.rvgo); if(el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if(a('[data-rvchop]')){ chop(); return; }
    if((x = a('[data-rvqq]'))){
      const i = $('[data-rvqi="' + x.dataset.rvqq + '"]'), v = i.value.trim(); if(v.length < 5){ i.focus(); return; }
      x.disabled = true;
      try{ const j = await api('qoida_qosh', { bolim: x.dataset.rvqq, t: v }); xpBer(j.qoshXp); const y = window.scrollY; chiz(); window.scrollTo(0, y); toast('Qoida qo‘shildi'); }
      catch(er){ toast(er.message, 'error'); x.disabled = false; }
      return;
    }
    if((x = a('[data-rvqo]'))){ if(!confirm('Bu qoida o‘chirilsinmi?')) return; try{ await api('qoida_ochir', { id: x.dataset.rvqo }); const y = window.scrollY; chiz(); window.scrollTo(0, y); }catch(er){ toast(er.message, 'error'); } return; }
    if((x = a('[data-rvqt]'))){
      const q = (S.H.qoidalar || []).find(z => z.id === x.dataset.rvqt); if(!q) return;
      const v = prompt('Qoidani tahrirlang:', q.t); if(v == null || v.trim() === q.t) return;
      try{ await api('qoida_tahrir', { id: q.id, t: v }); const y = window.scrollY; chiz(); window.scrollTo(0, y); }catch(er){ toast(er.message, 'error'); }
      return;
    }
    if((x = a('[data-rvamal]')) || a('[data-rvkecha]')){
      const kecha = !!a('[data-rvkecha]'), amal = kecha ? confirm('Kecha «' + (K().kunQoidasi(sanaQosh(S.bugun, -1), S.H.qoidalar).t) + '» qoidasiga amal qildingizmi?\n\nOK — ha, Bekor — yo‘q') : x.dataset.rvamal === '1';
      try{ const j = await api('kun_belgi', { sana: kecha ? sanaQosh(S.bugun, -1) : S.bugun, amal, izoh: kecha ? '' : ($('#rvKunIz') || {}).value || '' }); xpBer(j.qoshXp); chiz(); if(!kecha) toast(amal ? 'Zo‘r! Zanjir davom etmoqda' : 'Belgilandi. Ertaga yana urinamiz'); }
      catch(er){ toast(er.message, 'error'); }
      return;
    }
  }

  function ornat(){
    const pane = $('#paneRivoj'); if(!pane || pane.dataset.rv) return;
    pane.dataset.rv = '1';
    pane.addEventListener('click', bosish);
    pane.addEventListener('input', (e) => { if(e.target.matches('[data-kv]')){ S.kal.v[e.target.dataset.kv] = Number(e.target.value); kalSaqla(); kalYangila(); return; } if(e.target.id === 'rvQid'){ S.qidir = e.target.value; const p = e.target.selectionStart; clearTimeout(S.qt); S.qt = setTimeout(() => { chiz(); const i = $('#rvQid'); if(i){ i.focus(); try{ i.setSelectionRange(p, p); }catch(er){} } }, 250); } });
    pane.addEventListener('keydown', (e) => { if(e.key === 'Enter' && e.target.matches('[data-rvqi]')){ e.preventDefault(); const b = $('[data-rvqq="' + e.target.dataset.rvqi + '"]'); if(b) b.click(); } });
    document.addEventListener('keydown', (e) => { if(e.key === 'Enter' && e.target.id === 'rvKq'){ e.preventDefault(); const b = $('[data-rvkq]'); if(b) b.click(); } });
  }

  window.RivojPanel = { yukla, _S: S };
})();
