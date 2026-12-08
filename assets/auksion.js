/* ==================================================================
   V286 — VIP AUKSION (mijoz qismi)
   ------------------------------------------------------------------
   Kerak bo'lgandagina yuklanadi (#/auksion ochilganda) — asosiy sayt
   og'irlashmaydi. Server: netlify/functions/auksion.js
   * jonli taymer (server vaqti bilan moslangan), narx animatsiyasi;
   * ishtirokchi: Telegram orqali kirish → to'liq ma'lumot (pasport) →
     qoidalarga rozilik → admin tasdig'i → stavka;
   * yangilanish: ro'yxat 5 s, ochiq lot 2 s (sahifa yashirin bo'lsa to'xtaydi).
   ================================================================== */
(function(){
  'use strict';
  const FN = '/.netlify/functions/';
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const son = (n) => Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const qisqa = (n) => n >= 1e6 ? (Math.round(n / 1e5) / 10).toString().replace('.', ',') + ' mln' : n >= 1e3 ? son(n / 1e3) + ' ming' : son(n);
  const p2 = (n) => String(n).padStart(2, '0');
  const RU = () => (window.LANG || document.documentElement.lang) === 'ru';
  const T = (uz, ru) => RU() && ru ? ru : uz;
  const sanaVaqt = (ts) => { const d = new Date(Number(ts) + 5 * 3600000); return p2(d.getUTCDate()) + '.' + p2(d.getUTCMonth() + 1) + ' · ' + p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()); };
  const haptic = (t) => { try{ const h = window.Telegram && Telegram.WebApp && Telegram.WebApp.HapticFeedback; if(h){ t === 'ok' ? h.notificationOccurred('success') : t === 'xato' ? h.notificationOccurred('error') : h.impactOccurred('light'); } else if(navigator.vibrate) navigator.vibrate(t === 'xato' ? [30, 40, 30] : 18); }catch(e){} };
  const toast = (m, t) => { if(typeof window.toast === 'function') window.toast(m, t === 'xato' ? 'bad' : 'good'); else { const d = document.createElement('div'); d.className = 'ak-toast ' + (t || ''); d.textContent = m; document.body.appendChild(d); setTimeout(() => d.classList.add('on'), 10); setTimeout(() => { d.classList.remove('on'); setTimeout(() => d.remove(), 400); }, 3200); } };

  const S = { lotlar: [], farq: 0, men: null, tel: '', token: '', ochiq: null, lot: null, tmRoy: 0, tmLot: 0, tmTik: 0, oldYetakchi: {}, yuklandi: false };
  const hozir = () => Date.now() + S.farq;

  /* ---------------- kabinet tokeni (sayt bilan umumiy) ---------------- */
  const TOKEN = /^\d{9}\.\d{10,16}\.[\w-]{8,64}$/;
  function tokenOl(){
    try{ const o = JSON.parse(localStorage.getItem('vip_kabinet') || 'null'); if(o && TOKEN.test(o.token || '')) return o.token; }catch(e){}
    try{ const m = document.cookie.match(/(?:^|; )vipkab=([^;]*)/); const c = m ? decodeURIComponent(m[1]) : ''; if(TOKEN.test(c)) return c; }catch(e){}
    return '';
  }
  function tokenSaqla(token, tel){
    try{ localStorage.setItem('vip_kabinet', JSON.stringify({ tel, token, at: Date.now() })); }catch(e){}
    try{ document.cookie = 'vipkab=' + encodeURIComponent(token) + '; expires=' + new Date(Date.now() + 365 * 864e5).toUTCString() + '; path=/; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : ''); }catch(e){}
  }
  async function tgKirish(){
    const w = window.Telegram && Telegram.WebApp; if(!w || !w.initData) return false;
    try{
      const r = await fetch(FN + 'api-kabinet-tg', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ initData: w.initData }) }).then(x => x.json());
      if(r && r.ok && r.token){ tokenSaqla(r.token, r.phone); return true; }
    }catch(e){}
    return false;
  }
  async function post(action, extra){
    const r = await fetch(FN + 'auksion', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ action, token: S.token }, extra || {})) });
    const j = await r.json().catch(() => ({}));
    if(!r.ok || !j.ok){ const e = new Error(j.error || T('Xatolik — qayta urinib ko‘ring', 'Ошибка')); e.kirish = j.kirish; e.lot = j.lot; e.yangilandi = j.yangilandi; if(j.now) S.farq = j.now - Date.now(); throw e; }
    return j;
  }
  /* V290: tekshiruv natijasini kuzatish — tasdiqlansa yoki rad etilsa darhol ko'rinadi */
  async function holatniKuzat(){
    if(!S.token || !S.men || S.men.holat !== 'kutish') return;
    const eski = S.men.holat;
    try{ const j = await post('men'); S.men = j.ishtirokchi; }catch(e){ return; }
    if(!S.men || S.men.holat === eski) return;
    S.imzo = '';
    if(S.men.holat === 'tasdiq'){ toast(T('✓ Shaxsiy ma’lumotlaringiz tasdiqlandi!', '✓ Ваши данные подтверждены!')); haptic('ok'); }
    if(S.men.holat === 'rad'){ toast(T('✕ Ma’lumotlaringiz tasdiqlanmadi: ', '✕ Данные не подтверждены: ') + (S.men.sabab || ''), 'xato'); haptic('xato'); }
    chizRoyxat(); royxatOl(); if(S.lot && S.ochiq){ lotOl(S.ochiq); lotniYangila(S.lot, true); }
  }
  async function menniOl(){
    S.token = tokenOl();
    if(!S.token && await tgKirish()) S.token = tokenOl();
    if(!S.token){ S.men = null; return; }
    try{ const j = await post('men'); S.men = j.ishtirokchi; S.tel = j.tel; S.arizalar = j.arizalar || {}; S.tolovMatn = j.tolovMatn || ''; }
    catch(e){ if(e.kirish){ S.token = ''; S.men = null; } }
  }

  /* ---------------- yuklash ---------------- */
  async function royxatOl(){
    try{
      const j = await fetch(FN + 'auksion?r=royxat').then(x => x.json());
      if(j && j.ok){ S.farq = j.now - Date.now(); S.lotlar = j.lotlar || []; S.stat = j.stat || null; S.qoida = j.qoida || S.qoida || null; S.yuklandi = true; chizRoyxat(); statChiz(); }
    }catch(e){ if(!S.yuklandi) $('#akLotlar').innerHTML = '<div class="ak-bosh">' + T('Ulanib bo‘lmadi. Internetni tekshiring.', 'Нет соединения') + '</div>'; }
  }
  async function lotOl(id){
    try{
      const j = await fetch(FN + 'auksion?r=lot&id=' + encodeURIComponent(id)).then(x => x.json());
      if(j && j.ok && S.ochiq === id){ S.farq = j.now - Date.now(); lotniYangila(j.lot); }
    }catch(e){}
  }

  /* ---------------- taymer ---------------- */
  function qolgan(ms){
    ms = Math.max(0, ms);
    const k = Math.floor(ms / 864e5), s = Math.floor(ms % 864e5 / 36e5), d = Math.floor(ms % 36e5 / 6e4), sn = Math.floor(ms % 6e4 / 1e3);
    return { k, s, d, sn, matn: (k ? k + T(' kun ', ' д ') : '') + p2(s) + ':' + p2(d) + ':' + p2(sn) };
  }
  function tik(){
    const n = hozir();
    document.querySelectorAll('[data-ak-tm]').forEach(el => {
      const bosh = +el.dataset.bosh, tug = +el.dataset.tug;
      const rej = n < bosh, ms = rej ? bosh - n : tug - n;
      if(ms <= 0 && !rej){ if(el.dataset.lenta){ el.querySelector('.ak-ln-v').textContent = T('Vaqt tugadi', 'Время вышло'); el.classList.add('tugadi'); return; } el.innerHTML = '<b>' + T('Yakunlanmoqda…', 'Завершается…') + '</b>'; el.closest('[data-ak-lot]') && el.closest('[data-ak-lot]').classList.add('tugadi'); return; }
      const q = qolgan(ms);
      if(el.dataset.katta){
        el.innerHTML = '<span class="ak-tm-l">' + (rej ? T('Boshlanishiga', 'До начала') : T('Tugashiga', 'До конца')) + '</span><div class="ak-flip">' +
          (q.k ? '<i><b>' + q.k + '</b><small>' + T('kun', 'дн') + '</small></i>' : '') +
          '<i><b>' + p2(q.s) + '</b><small>' + T('soat', 'час') + '</small></i><i><b>' + p2(q.d) + '</b><small>' + T('daq', 'мин') + '</small></i><i class="sn"><b>' + p2(q.sn) + '</b><small>' + T('son', 'сек') + '</small></i></div>';
      }else if(el.dataset.lenta){
        el.querySelector('.ak-ln-l').innerHTML = rej ? T('Boshlanishiga', 'До начала') : T('Tugash<br>muddati', 'Срок<br>окончания');
        const v = el.querySelector('.ak-ln-v');
        if(v.dataset.seg){
          v.innerHTML = (q.k ? '<i><b>' + q.k + '</b><small>' + T('kun', 'дн') + '</small></i>' : '') + '<i><b>' + p2(q.s) + '</b><small>' + T('soat', 'ч') + '</small></i><i><b>' + p2(q.d) + '</b><small>' + T('daq', 'м') + '</small></i><i><b>' + p2(q.sn) + '</b><small>' + T('son', 'с') + '</small></i>';
        }else v.textContent = q.matn;
        const pr = el.querySelector('.ak-pr i'); if(pr) pr.style.width = rej ? '0%' : Math.min(100, Math.max(0, (n - bosh) / (tug - bosh) * 100)).toFixed(2) + '%';
      }else el.innerHTML = '<span>' + (rej ? T('Boshlanadi', 'Начало через') : T('Tugaydi', 'Осталось')) + '</span><b>' + q.matn + '</b>';
      const yaqin = !rej && ms < 120000;
      el.classList.toggle('yaqin', yaqin);
    });
  }

  /* ---------------- ko'rinish ---------------- */
  const HOLAT = { faol: ['jonli', 'JONLI'], yopilmoqda: ['jonli', 'JONLI'], rejada: ['reja', 'TEZ ORADA'], yakunlandi: ['tugadi', 'YAKUNLANDI'] };
  function raqamHtml(r){
    const m = String(r || '').replace(/^\+998\s?/, '').match(/^(\d{2})\s?(\d{3})-?(\d{2})-?(\d{2})$/);
    return m ? '<span class="ak-r-k">+998 ' + m[1] + '</span><span class="ak-r-a">' + m[2] + '<i>-</i>' + m[3] + '<i>-</i>' + m[4] + '</span>' : esc(r);
  }
  const keyingiNarx = (l) => l.keyingi || (l.stavkaSoni ? Math.ceil(l.joriy * (1 + (l.foiz || 15) / 100) / 1000) * 1000 : l.boshNarx);
  const OP_RANG = { beeline: '#f2b705', ucell: '#7b2ff7', mobiuz: '#e3262f', uzmobile: '#1f63c6', humans: '#ff6a00', perfectum: '#ee6b2d', perfektum: '#ee6b2d' };
  const opRang = (o) => OP_RANG[String(o || '').toLowerCase().replace(/[^a-z]/g, '')] || '#3d7bff';
  const sim = (d9) => { const s = String(d9 || ''); return s.length === 9 ? s.slice(0, 2) + ' ' + s.slice(2, 5) + ' ' + s.slice(5, 7) + ' ' + s.slice(7) : s; };
  /* V288: operator logotiplari — saytning o'z fayllari (assets/operators) */
  const OP_LOGO = { beeline: 'beeline.png', ucell: 'ucell.png', mobiuz: 'mobiuz.png', uzmobile: 'uzmobile.png', humans: 'humans.svg', perfektum: 'perfektum.svg', perfectum: 'perfektum.svg' };
  const opLogo = (o) => { const k = String(o || '').toLowerCase().replace(/[^a-z]/g, ''); return OP_LOGO[k] ? '/assets/operators/' + OP_LOGO[k] : ''; };
  const ZAXIRA_IKON = '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="9" cy="16" r="3.2" fill="currentColor"/><path d="M14 9.5a9 9 0 0 1 0 13M18.5 6a14 14 0 0 1 0 20M23 3a19 19 0 0 1 0 26" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';
  const simHtml = (l, katta) => {
    const d9 = String(l.d9 || String(l.raqam || '').replace(/\D/g, '').slice(-9)), logo = opLogo(l.operator);
    const raqam = d9.length === 9
      ? '<span class="ak-sim-r" aria-label="+998 ' + esc(sim(d9)) + '"><small>+998</small><i class="k">' + d9.slice(0, 2) + '</i><b>' + d9.slice(2, 5) + '</b><b>' + d9.slice(5, 7) + '</b><b>' + d9.slice(7) + '</b></span>'
      : '<span class="ak-sim-r"><b>' + esc(d9) + '</b></span>';
    return '<div class="ak-sim' + (katta ? ' katta' : '') + '" style="--op:' + opRang(l.operator) + '">' +
      '<span class="ak-sim-op' + (logo ? ' logo' : '') + '" title="' + esc(l.operator || '') + '">' + (logo ? '<img src="' + logo + '" alt="' + esc(l.operator || '') + '" decoding="async" onerror="this.parentNode.classList.remove(\'logo\');this.outerHTML=\'' + ZAXIRA_IKON.replace(/"/g, '&quot;') + '\'">' : ZAXIRA_IKON) + '</span>' +
      raqam + '</div>';
  };
  /* V293: kartochka — "xususiy bank / auksion uyi" uslubi: bitta oltin urg'u,
     ingichka chiziqlar, jadval ko'rinishidagi qatorlar, katta toza raqam. */
  /* V294: PREMIUM kartochka — qora "metall" karta, oltin gravyura raqam,
     soat siferblatidek taymer, metall oltin tugma. Kunduzgi rejimda ham
     karta qora qoladi (premium karta kabi). */
  /* V295: jonli statistika — nechta lot, nechta ishtirokchi, kim onlayn */
  const KOZ = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  function statChiz(){
    const b = $('#akStat'), st = S.stat; if(!b || !st) return;
    const kat = [['jonli', st.jonli, T('Jonli lot', 'В эфире'), 'q'], ['onlayn', st.onlayn, T('Hozir onlayn', 'Онлайн'), 'y'], ['ishtirokchi', st.ishtirokchi, T('Ishtirokchi', 'Участники'), ''], ['stavka', st.stavka, T('Jami taklif', 'Ставок'), ''], ['rejada', st.rejada, T('Tez orada', 'Скоро'), '']];
    if(!b.firstChild){
      const IK = { jonli: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3"/><circle cx="12" cy="12" r="4"/>', onlayn: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', ishtirokchi: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c0-3 2.5-5.2 5.5-5.2s5.5 2.2 5.5 5.2"/><path d="M16 5.5a3 3 0 0 1 0 5.6M17.5 13.9c1.9.6 3 2.4 3 5.1"/>', stavka: '<path d="M4 19h16"/><path d="M7 15l4-4 3 3 5-6"/>', rejada: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>' };
      b.innerHTML = kat.map(k => '<div class="ak-st-k ' + k[3] + '" data-st="' + k[0] + '"><i class="ak-st-i"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + (IK[k[0]] || '') + '</svg></i><div><b>' + son(k[1]) + '</b><span>' + (k[3] ? '<i class="ak-nuq"></i>' : '') + k[2] + '</span></div></div>').join('');
      return;
    }
    kat.forEach(k => { const el = b.querySelector('[data-st="' + k[0] + '"] b'); if(el && el.textContent !== son(k[1])){ el.textContent = son(k[1]); el.parentNode.classList.remove('oz'); void el.offsetWidth; el.parentNode.classList.add('oz'); } });
  }
  const kodQisqa = (k) => String(k || '').replace(/^A-0*/, '') || '?';
  function qatHtml(l){
    const k = (l.kodlar || []).slice().reverse(), kor = k.slice(0, 5);
    const men = S.men && S.men.kod;
    return kor.map(x => '<i class="' + (x === l.yetakchi ? 'yet' : '') + (x === men ? ' men' : '') + '" title="' + esc(x) + '">' + esc(kodQisqa(x)) + '</i>').join('') + (k.length > 5 ? '<i class="ko">+' + (k.length - 5) + '</i>' : '') + (k.length ? '' : '<em>' + T('Hali ishtirokchi yo‘q', 'Пока нет участников') + '</em>');
  }
  /* V297: RASMIY BIRJA USLUBI — oq kartochka, SIM-plastinka, ikki ustunli
     ma'lumot, ko'k «Tugash muddati» lentasi, «Batafsil»» havolasi. */
  /* V299: PLASTIK KARTA O'LCHAMIDA (85,6×54 mm nisbati 1.586) —
     bank kartasidek ixcham: tepada holat va lot, o'rtada katta raqam,
     pastda narx, taymer va ochish tugmasi. */
  function lotKarta(l, i){
    const h = HOLAT[l.holat] || HOLAT.rejada, menikimi = S.men && l.yetakchi && l.yetakchi === S.men.kod, tug = l.holat === 'yakunlandi';
    const joriy = tug ? (l.natija && l.natija.narx) : (l.stavkaSoni ? l.joriy : 0);
    const d9 = String(l.d9 || String(l.raqam || '').replace(/\D/g, '').slice(-9)), logo = opLogo(l.operator);
    const sim = d9.length === 9 ? d9.slice(0, 2) + ' ' + d9.slice(2, 5) + ' ' + d9.slice(5, 7) + ' ' + d9.slice(7) : d9;
    return '<article class="ak-lot ak-karta ak-' + h[0] + (menikimi ? ' meniki' : '') + '" data-ak-lot="' + esc(l.id) + '" style="--i:' + i + '" tabindex="0" role="button">' +
      '<i class="ak-k-nur" aria-hidden="true"></i>' +
      '<div class="ak-lot-h"><span class="ak-holat ak-' + h[0] + '">' + (h[0] === 'jonli' ? '<i class="ak-nuq"></i>' : '') + T(h[1], { JONLI: 'LIVE', 'TEZ ORADA': 'СКОРО', YAKUNLANDI: 'ЗАВЕРШЁН' }[h[1]]) + '</span>' +
        '<span class="ak-lotno">' + esc(l.lotRaqam || 'LOT ' + String(l.id).slice(-5).toUpperCase()) + '<span class="ak-koz">' + KOZ + '<b data-f="onl">' + (l.onlayn || 0) + '</b></span></span></div>' +
      '<div class="ak-k-raqam"><span class="ak-k-chip">' + (logo ? '<img src="' + logo + '" alt="' + esc(l.operator || '') + '" decoding="async" onerror="this.remove()">' : esc((l.operator || '?').slice(0, 1))) + '</span><b>' + esc(sim) + '</b></div>' +
      '<div class="ak-k-narx"><div><span>' + (tug ? T('Yakuniy narx', 'Итоговая цена') : T('Joriy narx', 'Текущая цена')) + '</span><b data-f="joriy">' + (joriy ? son(joriy) + ' <small>so‘m</small>' : '<em>' + T('Taklif yo‘q', 'Ставок нет') + '</em>') + '</b></div>' +
        '<div class="o"><span>' + T('Boshlang‘ich', 'Старт') + '</span><b>' + son(l.boshNarx) + '</b></div></div>' +
      '<div class="ak-k-past">' +
        (tug ? '<div class="ak-lenta tugadi"><span class="ak-ln-l"></span><span class="ak-ln-v">' + (l.natija && l.natija.kod ? T('G‘olib', 'Победитель') + ' ' + esc(l.natija.kod) : T('Yakunlandi', 'Завершён')) + '</span></div>'
          : '<div class="ak-lenta" data-ak-tm data-lenta="1" data-bosh="' + l.boshlanish + '" data-tug="' + l.tugash + '"><span class="ak-ln-l"></span><span class="ak-ln-v"></span></div>') +
        '<span class="ak-k-ish" title="' + T('Ishtirokchilar', 'Участники') + '"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c0-3 2.5-5.2 5.5-5.2s5.5 2.2 5.5 5.2"/><path d="M16 5.5a3 3 0 0 1 0 5.6M17.5 13.9c1.9.6 3 2.4 3 5.1"/></svg><b data-f="ish">' + l.ishtirokchiSoni + '</b></span>' +
        '<span class="ak-ochish" aria-label="' + T('Batafsil', 'Подробнее') + '">' + (menikimi && !tug ? T('Yetakchisiz', 'Лидер') : T('Batafsil', 'Подробнее')) + '</span>' +
      '</div>' +
    '</article>';
  }
  /* jonli: kartalarni qayta chizmasdan, faqat o'zgargan qiymatni yangilash */
  function joyidaYangila(l){
    const el = document.querySelector('[data-ak-lot="' + (window.CSS && CSS.escape ? CSS.escape(l.id) : l.id) + '"]'); if(!el) return;
    const eski = S.oldYetakchi[l.id];
    const j = el.querySelector('[data-f="joriy"]');
    if(j && l.stavkaSoni) j.innerHTML = son(l.joriy) + ' <small>so‘m</small>';
    const ish = el.querySelector('[data-f="ish"]'); if(ish) ish.textContent = l.ishtirokchiSoni;
    const k = el.querySelector('[data-f="key"]'); if(k) k.textContent = son(keyingiNarx(l));
    const tm = el.querySelector('[data-ak-tm]'); if(tm){ tm.dataset.tug = l.tugash; }
    const onl = el.querySelector('[data-f="onl"]'); if(onl) onl.textContent = l.onlayn || 0;
    const qat = el.querySelector('[data-f="qat"]'); if(qat){ const h = qatHtml(l); if(qat.innerHTML !== h) qat.innerHTML = h; }
    const stv = el.querySelector('[data-f="stv"]'); if(stv) stv.textContent = l.stavkaSoni || 0;
    if(eski && eski.n !== l.stavkaSoni){
      el.classList.remove('yangi'); void el.offsetWidth; el.classList.add('yangi');
      if(S.men && eski.y === S.men.kod && l.yetakchi !== S.men.kod){ toast(T('⚡ Stavkangizdan oshirishdi: ', '⚡ Вашу ставку перебили: ') + l.raqam, 'xato'); haptic('xato'); }
    }
  }
  function menHolati(){
    if(!S.token) return '<button type="button" class="ak-men kirish" data-ak-kir><span><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></span><div><b>' + T('Ro‘yxatdan o‘tish / Kirish', 'Регистрация / Вход') + '</b><small>' + T('Telefon raqam + Telegram kodi, 20 soniyada', 'Телефон + код Telegram') + '</small></div></button>';
    if(!S.men) return '<button type="button" class="ak-men royxat" data-ak-royxat><span><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg></span><div><b>' + T('Ishtirokchi bo‘lish', 'Стать участником') + '</b><small>' + T('Pasport ma’lumotlari bilan ro‘yxatdan o‘ting', 'Регистрация с паспортом') + '</small></div></button>';
    if(S.men.holat === 'blok') return '<div class="ak-men rad"><span><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/></svg></span><div><b>' + T('Ishtirok cheklangan', 'Участие ограничено') + '</b><small>' + esc(S.men.sabab || '') + '</small></div></div>';
    if(S.men.holat === 'kutish') return '<div class="ak-men kutish"><span><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span><div><b>' + T('Shaxsiy ma’lumotlar tekshirilmoqda', 'Данные на проверке') + '</b><small>№ ' + esc(S.men.kod) + ' · ' + T('stavka qo‘yishingiz mumkin', 'можно делать ставки') + '</small></div><button type="button" class="ak-chiq mening" data-ak-mening>' + T('Mening savdolarim', 'Мои торги') + '</button><button type="button" class="ak-chiq" data-ak-chiq>' + T('Chiqish', 'Выйти') + '</button></div>';
    if(S.men.holat === 'rad') return '<button type="button" class="ak-men rad" data-ak-royxat><span><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/></svg></span><div><b>' + T('Ariza qaytarildi', 'Заявка отклонена') + '</b><small>' + esc(S.men.sabab || '') + ' · ' + T('tuzatib qayta yuboring', 'исправьте') + '</small></div></button>';
    return '<div class="ak-men tasdiq"><span><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><div><b>' + T('Tasdiqlangan ishtirokchi', 'Подтверждённый участник') + '</b><small>№ ' + esc(S.men.kod) + ' · ' + esc(S.men.fish || '') + '</small></div><button type="button" class="ak-chiq mening" data-ak-mening>' + T('Mening savdolarim', 'Мои торги') + '</button><button type="button" class="ak-chiq" data-ak-chiq>' + T('Chiqish', 'Выйти') + '</button></div>';
  }
  function skelet(){
    const ilova = $('#akIlova'); if(!ilova || ilova.dataset.tayyor) return;
    ilova.dataset.tayyor = '1';
    ilova.innerHTML = '<div class="ak-wrap">' +
      '<header class="ak-hero"><div class="ak-hero-fon"><i></i><i></i><i></i></div>' +
        '<div class="ak-hero-m"><span class="ak-eyebrow"><i class="ak-nuq"></i>' + T('Ochiq elektron auksion', 'Открытый электронный аукцион') + '</span>' +
        '<h1>' + T('VIP raqamlar <span>auksioni</span>', 'Аукцион <span>VIP-номеров</span>') + '</h1>' +
        '<p>' + T('Noyob telefon raqamlari ochiq elektron savdoda sotiladi. Narx har bir taklifda oshib boradi, g‘olib — muddat tugagandagi eng yuqori taklif egasi.', 'Редкие номера на открытых электронных торгах. Победитель — участник с наибольшей ставкой.') + '</p>' +
        '<div id="akMen"></div></div>' +
        '<svg class="ak-bolg" viewBox="0 0 120 120" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M38 26 64 52M26 38l26 26M30 30l22 22M58 46l34 34a7 7 0 0 1-10 10L48 56"/><rect x="18" y="98" width="56" height="10" rx="4"/></g></svg>' +
      '</header>' +
      '<div class="ak-sarl"><h2>' + T('Lotlar', 'Лоты') + ' <small id="akLotSon"></small></h2><button type="button" class="ak-qoida-b" data-ak-qoida>' + T('Auksion qoidalari', 'Правила') + '</button></div>' +
      '<div id="akStat" class="ak-stat"></div>' +
      '<div class="ak-asb">' +
        '<div class="ak-tablar" role="tablist">' + [['faol', T('Jonli', 'В эфире')], ['rejada', T('Tez orada', 'Скоро')], ['yakun', T('Yakunlangan', 'Завершённые')]].map((t, i) => '<button type="button" role="tab" data-ak-tab="' + t[0] + '"' + (i ? '' : ' class="on"') + '>' + t[1] + ' <small data-tabson="' + t[0] + '"></small></button>').join('') + '</div>' +
        '<div class="ak-filtr">' +
          '<label class="ak-fq"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="akQ" inputmode="numeric" placeholder="' + T('Raqam bo‘yicha qidirish: 777', 'Поиск по номеру: 777') + '" autocomplete="off"></label>' +
          '<select id="akOp" aria-label="Operator"><option value="">' + T('Operator', 'Оператор') + '</option></select>' +
          '<select id="akSort" aria-label="Saralash"><option value="vaqt">' + T('Tugash vaqti', 'По времени') + '</option><option value="arzon">' + T('Arzonroq', 'Дешевле') + '</option><option value="qimmat">' + T('Qimmatroq', 'Дороже') + '</option><option value="faol">' + T('Eng faol', 'Активные') + '</option><option value="yangi">' + T('Yangilari', 'Новые') + '</option></select>' +
        '</div></div>' +
      '<div id="akLotlar" class="ak-lotlar"><div class="ak-sk"></div><div class="ak-sk"></div></div>' +
      '<div id="akKoproq" class="ak-koproq" hidden><button type="button" data-ak-koproq>' + T('Yana ko‘rsatish', 'Показать ещё') + '</button></div>' +
      '</div>';
  }
  /* V296: tab + filtr + saralash + sahifalash */
  const F = { tab: 'faol', q: '', op: '', sort: 'vaqt', son: 9 };
  const tabi = (l) => l.holat === 'yakunlandi' ? 'yakun' : l.holat === 'rejada' ? 'rejada' : 'faol';
  const narxi = (l) => l.holat === 'yakunlandi' && l.natija ? l.natija.narx : (l.stavkaSoni ? l.joriy : l.boshNarx);
  function filtrla(){
    let a = S.lotlar.filter(l => tabi(l) === F.tab);
    if(F.q) a = a.filter(l => String(l.d9 || '').indexOf(F.q) > -1);
    if(F.op) a = a.filter(l => l.operator === F.op);
    const srt = { vaqt: (x, y) => F.tab === 'yakun' ? y.tugash - x.tugash : (F.tab === 'rejada' ? x.boshlanish - y.boshlanish : x.tugash - y.tugash), arzon: (x, y) => narxi(x) - narxi(y), qimmat: (x, y) => narxi(y) - narxi(x), faol: (x, y) => (y.stavkaSoni - x.stavkaSoni) || (y.onlayn - x.onlayn), yangi: (x, y) => (y.yaratildi || 0) - (x.yaratildi || 0) };
    return a.sort(srt[F.sort] || srt.vaqt);
  }
  function asbobYangila(){
    ['faol', 'rejada', 'yakun'].forEach(t => { const el = document.querySelector('[data-tabson="' + t + '"]'); if(el){ const n = S.lotlar.filter(l => tabi(l) === t).length; el.textContent = n || ''; } });
    const op = $('#akOp'); if(op){ const ops = [...new Set(S.lotlar.map(l => l.operator).filter(Boolean))].sort(); const h = '<option value="">' + T('Operator', 'Оператор') + '</option>' + ops.map(o => '<option' + (o === F.op ? ' selected' : '') + '>' + esc(o) + '</option>').join(''); if(op.dataset.h !== h){ op.innerHTML = h; op.dataset.h = h; } }
  }
  function chizRoyxat(){
    skelet();
    const m = $('#akMen'); if(m) m.innerHTML = menHolati();
    const box = $('#akLotlar'); if(!box) return;
    const ls = $('#akLotSon'); if(ls){ const n = S.lotlar.filter(l => l.holat === 'faol' || l.holat === 'yopilmoqda').length; ls.textContent = n ? n + ' ' + T('ta jonli', 'в эфире') : ''; }
    asbobYangila();
    const kor = filtrla(), faol = kor.slice(0, F.son), tugagan = [];
    const k = $('#akKoproq'); if(k) k.hidden = kor.length <= F.son;
    const imzo = faol.map(l => l.id + ':' + l.holat + ':' + (S.men && l.yetakchi === S.men.kod ? 1 : 0) + ':' + ((S.arizalar || {})[l.id] || '')).join('|') + '#' + (S.men ? S.men.holat : S.token ? 't' : '') + '#' + JSON.stringify(F);
    if(imzo === S.imzo && box.querySelector('[data-ak-lot]')){
      S.lotlar.forEach(joyidaYangila);
    }else{
      S.imzo = imzo;
      chizBox(box, faol, tugagan);
    }
    S.lotlar.forEach(l => { S.oldYetakchi[l.id] = { n: l.stavkaSoni, y: l.yetakchi }; });
    tik();
  }
  function chizBox(box, faol, tugagan){
    if(!faol.length){ box.innerHTML = '<div class="ak-bosh"><b>' + (F.q || F.op ? T('Filtr bo‘yicha lot topilmadi', 'По фильтру ничего не найдено') : F.tab === 'faol' ? T('Hozir jonli savdo yo‘q', 'Сейчас нет активных торгов') : F.tab === 'rejada' ? T('Rejalashtirilgan lot yo‘q', 'Нет запланированных лотов') : T('Yakunlangan savdolar yo‘q', 'Нет завершённых торгов')) + '</b><p>' + T('Yangi lotlar har hafta e’lon qilinadi.', 'Новые лоты каждую неделю.') + '</p></div>'; return; }
    box.innerHTML = faol.map(lotKarta).join('') + (tugagan.length ? '<h3 class="ak-ost">' + T('Yakunlangan auksionlar', 'Завершённые') + '</h3>' + tugagan.map((l, i) => lotKarta(l, i + faol.length)).join('') : '');
  }

  /* ---------------- LOT OYNASI ---------------- */
  function oyna(){
    let m = $('#akOyna');
    if(m) return m;
    m = document.createElement('div'); m.id = 'akOyna'; m.className = 'ak-oyna'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
    document.body.appendChild(m);
    m.addEventListener('click', (e) => {
      if(e.target === m || e.target.closest('[data-ak-yop]')) return lotYop();
            if(e.target.closest('#akStavkaB')) return stavkaTasdiq();
      if(e.target.closest('[data-ak-tezkor]')) return tezkorTasdiq();
      const az = e.target.closest('[data-ak-ariza]'); if(az) return arizaBer(az);
      const ps = e.target.closest('.ak-pasport summary'); if(ps) setTimeout(() => { S.pasportOchiq = !!($('.ak-pasport') || {}).open; }, 0);
      if(e.target.closest('[data-ak-kir]')) return kirish();
      if(e.target.closest('[data-ak-royxat]')) return royxatOyna();
    });
    return m;
  }
  function lotOch(id){
    S.ochiq = id; setTimeout(pingYubor, 50);
    const l = S.lotlar.find(x => x.id === id);
    const m = oyna();
    m.innerHTML = '<div class="ak-quti"><div class="ak-yuk"><i></i>' + T('Yuklanmoqda…', 'Загрузка…') + '</div></div>';
    document.documentElement.classList.add('ak-ochiq');
    requestAnimationFrame(() => m.classList.add('on'));
    if(l) lotniYangila(Object.assign({ stavkalar: [] }, l), true);
    lotOl(id);
    clearInterval(S.tmLot); S.tmLot = setInterval(() => { if(!document.hidden && S.ochiq) lotOl(S.ochiq); }, 1500);
    try{ history.pushState({ akLot: id }, ''); }catch(e){}
  }
  function lotYop(){
    S.ochiq = null; S.lot = null; clearInterval(S.tmLot);
    const m = $('#akOyna'); if(m) m.classList.remove('on');
    document.documentElement.classList.remove('ak-ochiq');
  }
  window.addEventListener('popstate', () => { if(S.ochiq) lotYop(); });

  function lotniYangila(l, birinchi){
    const eski = S.lot;
    const m = $('#akOyna'); if(!m || S.ochiq !== l.id) return;
    if(!birinchi && eski && eski.id === l.id && JSON.stringify(eski) === JSON.stringify(l) && $('.ak-quti', m).childElementCount > 1) return;   /* o'zgarish yo'q */
    S.lot = l;
    const men = S.men, meniki = men && l.yetakchi === men.kod;
    /* oshirib ketishdi — ogohlantirish */
    if(eski && men && eski.yetakchi === men.kod && l.yetakchi && l.yetakchi !== men.kod){ toast(T('⚡ Stavkangizdan oshirishdi!', '⚡ Вашу ставку перебили!'), 'xato'); haptic('xato'); }
    const minimal = keyingiNarx(l);
    const narx = l.holat === 'yakunlandi' && l.natija ? l.natija.narx : (l.stavkaSoni ? l.joriy : l.boshNarx);
    const yangiStavka = eski && eski.id === l.id && l.stavkaSoni > (eski.stavkaSoni || 0);
    const qism = $('.ak-quti', m);
    const html =
      '<button type="button" class="ak-x" data-ak-yop aria-label="Yopish">✕</button>' +
      '<div class="ak-d-h"><span class="ak-chip ak-' + (HOLAT[l.holat] || HOLAT.rejada)[0] + '">' + ((HOLAT[l.holat] || HOLAT.rejada)[0] === 'jonli' ? '<i class="ak-nuq"></i>' : '') + T((HOLAT[l.holat] || HOLAT.rejada)[1], '') + '</span><span class="ak-lotno">LOT №' + esc(String(l.id).slice(-5).toUpperCase()) + ' · ' + esc(l.operator || '') + '</span></div>' +
      simHtml(l, true) +
      (l.tavsif ? '<p class="ak-tavsif">' + esc(l.tavsif) + '</p>' : '') +
      lotPasport(l) +
      (l.holat === 'yakunlandi' ? '' : '<div class="ak-tm katta" data-ak-tm data-katta="1" data-bosh="' + l.boshlanish + '" data-tug="' + l.tugash + '"></div>') +
      '<div class="ak-d-narx' + (yangiStavka ? ' yangi' : '') + '"><span>' + (l.holat === 'yakunlandi' ? T('Yakuniy narx', 'Итоговая цена') : l.stavkaSoni ? T('Joriy narx', 'Текущая цена') : T('Boshlang‘ich narx', 'Стартовая цена')) + '</span>' +
        '<b>' + son(narx) + ' <small>so‘m</small></b>' +
        '<div class="ak-d-meta"><span>' + T('Boshlang‘ich', 'Старт') + ': <b>' + son(l.boshNarx) + '</b></span><span>' + T('Har stavka', 'Шаг') + ': <b>+' + (l.foiz || 15) + '%</b></span><span>' + T('Stavkalar', 'Ставки') + ': <b>' + l.stavkaSoni + '</b></span><span>' + T('Yetakchi', 'Лидер') + ': <b>' + (l.yetakchi ? esc(l.yetakchi) + (meniki ? ' (' + T('siz', 'вы') + ')' : '') : '—') + '</b></span>' + (l.uzaytirildi ? '<span>⏱ ' + T('uzaytirildi', 'продлён') + ': ' + l.uzaytirildi + '×</span>' : '') + '</div></div>' +
      (meniki && l.holat !== 'yakunlandi' ? '<div class="ak-meniki-katta">👑 ' + T('Siz yetakchisiz! Kimdir oshirsa — Telegramga xabar keladi.', 'Вы лидируете!') + '</div>' : '') +
      (l.holat === 'yakunlandi' ? '<div class="ak-natija">' + (l.natija && l.natija.kod ? '<span>🏆</span><div><b>' + T('G‘olib', 'Победитель') + ': ' + esc(l.natija.kod) + (men && l.natija.kod === men.kod ? ' — ' + T('bu siz! Tabriklaymiz 🎉', 'это вы! 🎉') : '') + '</b><small>' + T('Yakunlandi', 'Завершён') + ': ' + sanaVaqt(l.natija.at) + '</small></div>' : '<span>⌛</span><div><b>' + T('Stavka bo‘lmadi', 'Ставок не было') + '</b></div>') + '</div>'
        : stavkaPanel(l, minimal)) +
      ishtirokchilarBlok(l) +
      '<div class="ak-feed-h"><b>' + T('Stavkalar tarixi', 'История ставок') + '</b><span>' + T('jonli', 'live') + ' <i class="ak-nuq"></i></span></div>' +
      '<div class="ak-feed">' + ((l.stavkalar || []).length ? l.stavkalar.map((s, i) => '<div class="ak-f' + (i === 0 ? ' top' : '') + (yangiStavka && i === 0 ? ' kirdi' : '') + (men && s.kod === men.kod ? ' men' : '') + '"><span class="ak-f-k">' + esc(s.kod) + (men && s.kod === men.kod ? ' · ' + T('siz', 'вы') : '') + '</span><b>' + son(s.narx) + ' so‘m</b><small>' + sanaVaqt(s.at) + '</small></div>').join('') : '<div class="ak-f bosh">' + T('Hali stavka yo‘q — birinchi bo‘ling!', 'Пока нет ставок') + '</div>') + '</div>' +
      '<details class="ak-qoida"><summary>' + T('Auksion qoidalari', 'Правила аукциона') + '</summary>' + qoidalar() + '</details>';
    const qoidaOchiq = !!($('.ak-qoida', m) || {}).open, sc = qism.scrollTop;
    qism.innerHTML = html;
    if(qoidaOchiq) $('.ak-qoida', m).open = true;
    qism.scrollTop = sc;
    if(eski && eski.id === l.id && eski.keyingi && eski.keyingi !== l.keyingi){ const b = $('.ak-taklif', m); if(b){ b.classList.add('yangilandi'); } }
    tik();
    if(yangiStavka) haptic();
  }
  function ishtirokchilarBlok(l){
    const eng = {};
    (l.stavkalar || []).forEach(x => { if(!eng[x.kod] || x.narx > eng[x.kod].narx) eng[x.kod] = { narx: x.narx, soni: (eng[x.kod] || {}).soni || 0 }; eng[x.kod].soni++; });
    const ro = (l.kodlar || []).map(k => ({ k, narx: (eng[k] || {}).narx || 0, soni: (eng[k] || {}).soni || 0 })).sort((a, b) => b.narx - a.narx);
    const men = S.men && S.men.kod;
    return '<div class="ak-ish-b"><div class="ak-feed-h"><b>' + T('Ishtirokchilar', 'Участники') + ' · ' + ro.length + '</b><span>' + KOZ + ' ' + (l.onlayn || 0) + ' ' + T('kishi kuzatmoqda', 'смотрят') + '</span></div>' +
      (ro.length ? '<div class="ak-ish-l">' + ro.map((x, i) => '<div class="' + (i === 0 && x.narx ? 'top' : '') + (x.k === men ? ' men' : '') + '"><i>' + (i + 1) + '</i><b>' + esc(x.k) + (x.k === men ? ' · ' + T('siz', 'вы') : '') + '</b><span>' + (x.narx ? son(x.narx) + ' so‘m' : '—') + '</span><small>' + x.soni + ' ' + T('taklif', 'ст.') + '</small></div>').join('') + '</div>'
        : '<div class="ak-f bosh">' + T('Hali hech kim qatnashmadi — birinchi bo‘ling!', 'Пока никто не участвует') + '</div>') + '</div>';
  }
  /* V296: LOT PASPORTI — birja uslubidagi rasmiy jadval */
  function lotPasport(l){
    const q = S.qoida || {};
    const qator = (k, v) => '<tr><th>' + k + '</th><td>' + v + '</td></tr>';
    return '<details class="ak-pasport"' + (S.pasportOchiq ? ' open' : '') + '><summary>' + T('Lot ma’lumotlari', 'Информация о лоте') + '<span>' + esc(l.lotRaqam || '') + '</span></summary><table>' +
      qator(T('Lot raqami', 'Номер лота'), esc(l.lotRaqam || String(l.id).slice(-6).toUpperCase())) +
      qator(T('Telefon raqami', 'Номер телефона'), '<b>' + esc(l.raqam) + '</b>') +
      qator(T('Operator', 'Оператор'), esc(l.operator || '—')) +
      qator(T('Hudud', 'Регион'), esc(l.hudud || 'Toshkent sh.')) +
      qator(T('Ishtirokchilar', 'Участники'), esc(l.ishtirokTuri || q.ishtirokTuri || 'Jismoniy va yuridik shaxslar')) +
      qator(T('Savdo turi', 'Тип торгов'), T('Ochiq auksion, narx oshib boradi', 'Открытый аукцион на повышение') + (l.tezkorNarx ? ' · ' + T('tezkor bitim mavjud', 'есть блиц-цена') : '')) +
      qator(T('Boshlang‘ich narx', 'Стартовая цена'), son(l.boshNarx) + ' so‘m') +
      qator(T('Oshish qadami', 'Шаг'), '+' + (l.foiz || 15) + '% ' + T('(avtomatik)', '(авто)')) +
      (l.zakalat ? qator(T('Zakalat (garov)', 'Задаток'), son(l.zakalat) + ' so‘m · ' + l.zakalatFoiz + '%') : qator(T('Zakalat (garov)', 'Задаток'), T('talab qilinmaydi', 'не требуется'))) +
      (l.tezkorNarx ? qator(T('Tezkor bitim narxi', 'Блиц-цена'), son(l.tezkorNarx) + ' so‘m') : '') +
      qator(T('Savdo boshlanishi', 'Начало'), sanaVaqt(l.boshlanish)) +
      qator(T('Savdo tugashi', 'Окончание'), sanaVaqt(l.tugash) + (l.uzaytirildi ? ' <em>(' + T('uzaytirildi', 'продлён') + ' ' + l.uzaytirildi + '×)</em>' : '')) +
      qator(T('Uzaytirish', 'Продление'), T('oxirgi ', 'последние ') + (q.uzaytirDaq || 2) + T(' daqiqada taklif tushsa +', ' мин: ставка +') + (q.uzaytirDaq || 2) + T(' daqiqa', ' мин')) +
      qator(T('To‘lov muddati', 'Срок оплаты'), (q.tolovKun || 3) + T(' kun (g‘olib bo‘lgandan keyin)', ' дн. после победы')) +
    '</table></details>';
  }
  function zakalatPanel(l){
    const h = (S.arizalar || {})[l.id];
    if(h === 'tasdiq' || h === 'golib') return '';
    if(h === 'kutish') return '<div class="ak-panel zak"><b>' + T('Zakalat tekshirilmoqda', 'Задаток на проверке') + '</b><p>' + T('To‘lovingiz tasdiqlangach shu lotda taklif bera olasiz. Natija Telegramga keladi.', 'После подтверждения сможете делать ставки.') + '</p>' + tolovBlok(l) + '</div>';
    return '<div class="ak-panel zak"><b>' + T('Qatnashish uchun zakalat', 'Задаток для участия') + ': ' + son(l.zakalat) + ' so‘m</b><p>' + T('Zakalat — jiddiy niyat kafolati. Yutqazsangiz to‘liq qaytariladi; g‘olib bo‘lsangiz to‘lovga hisoblanadi. G‘olib to‘lamasa, zakalat qaytarilmaydi.', 'Задаток возвращается проигравшим.') + '</p>' + tolovBlok(l) +
      '<button type="button" class="ak-asosiy katta" data-ak-ariza>' + T('Ariza berish', 'Подать заявку') + '</button>' + (h === 'rad' ? '<p class="ak-ogoh">' + T('Oldingi zakalat tasdiqlanmagan — qayta yuboring', 'Предыдущий задаток отклонён') + '</p>' : '') + '</div>';
  }
  const tolovBlok = () => S.tolovMatn ? '<div class="ak-tolov"><span>' + T('To‘lov rekvizitlari', 'Реквизиты') + '</span><pre>' + esc(S.tolovMatn) + '</pre></div>' : '';
  function stavkaPanel(l, minimal){
    if(l.holat === 'rejada') return '<div class="ak-panel reja">' + T('Auksion boshlanishini kuting. Shu vaqtgacha ishtirokchi sifatida ro‘yxatdan o‘ting.', 'Ожидайте начала.') + (S.men && S.men.holat === 'tasdiq' ? '' : '<button type="button" class="ak-asosiy" ' + (S.token ? 'data-ak-royxat' : 'data-ak-kir') + '>' + (S.token ? T('Ro‘yxatdan o‘tish', 'Регистрация') : T('Telegram orqali kirish', 'Войти через Telegram')) + '</button>') + '</div>';
    if(!S.token) return '<div class="ak-panel"><b>' + T('Stavka qo‘yish uchun kiring', 'Войдите, чтобы сделать ставку') + '</b><p>' + T('Telefon raqamingiz Telegram orqali tasdiqlanadi.', 'Номер подтверждается через Telegram.') + '</p><button type="button" class="ak-asosiy" data-ak-kir>🔐 ' + T('Telegram orqali kirish', 'Войти через Telegram') + '</button></div>';
    if(!S.men || S.men.holat === 'rad') return '<div class="ak-panel"><b>' + T('Ishtirokchi sifatida ro‘yxatdan o‘ting', 'Зарегистрируйтесь как участник') + '</b><p>' + T('Davlat auksionlaridagi kabi: F.I.Sh., pasport, JSHSHIR. Ma’lumotlar faqat shartnoma uchun.', 'Как на гос. аукционах: ФИО, паспорт, ПИНФЛ.') + '</p><button type="button" class="ak-asosiy" data-ak-royxat>📝 ' + T('Ro‘yxatdan o‘tish', 'Регистрация') + '</button></div>';
    if(S.men.holat === 'blok') return '<div class="ak-panel"><b>' + T('Ishtirok cheklangan', 'Участие ограничено') + '</b><p>' + esc(S.men.sabab || '') + '</p></div>';
    if(l.zakalat && !['tasdiq', 'golib'].includes((S.arizalar || {})[l.id])) return zakalatPanel(l);
    if(S.men.kod === l.yetakchi) return '<div class="ak-panel"><b>' + T('Siz yetakchisiz', 'Вы лидируете') + '</b><p>' + T('O‘z stavkangizni oshira olmaysiz — boshqa ishtirokchi oshirsa, qayta stavka qo‘yasiz.', 'Ждите ставок других участников.') + '</p></div>';
    const asos = l.stavkaSoni ? l.joriy : 0;
    return '<div class="ak-panel stavka"><div class="ak-taklif"><span>' + T('Sizning taklifingiz', 'Ваша ставка') + '</span>' +
        '<b>' + son(minimal) + ' <small>so‘m</small></b>' +
        '<em>' + (asos ? son(asos) + ' + ' + (l.foiz || 15) + '% ' + T('(avtomatik hisoblandi)', '(рассчитано автоматически)') : T('Birinchi taklif — boshlang‘ich narx', 'Первая ставка — стартовая цена')) + '</em></div>' +
      '<button type="button" class="ak-asosiy katta" id="akStavkaB">' + son(minimal) + ' ' + T('so‘m taklif qilish', 'сум — сделать ставку') + '</button>' +
      (l.tezkorNarx && (l.joriy || 0) < l.tezkorNarx ? '<button type="button" class="ak-tezkor" data-ak-tezkor>' + T('Tezkor bitim', 'Купить сразу') + ' — ' + son(l.tezkorNarx) + ' so‘m<small>' + T('auksionni kutmasdan darhol sotib olish', 'без ожидания конца торгов') + '</small></button>' : '') +
      (S.men && S.men.holat === 'kutish' ? '<p class="ak-tekshir">⏳ ' + T('Shaxsiy ma’lumotlaringiz tekshirilmoqda — stavka qo‘yaverishingiz mumkin. Ma’lumotlar tasdiqlanmasa, stavkalaringiz bekor qilinadi.', 'Данные на проверке — ставки принимаются.') + '</p>' : '') +
      '<p class="ak-ogoh">' + T('Narxni tizim o‘zi hisoblaydi. Boshqa ishtirokchi oldinroq taklif bersa, yangi narx shu yerda darhol chiqadi.', 'Цена считается автоматически.') + '</p></div>';
  }
  function qoidalar(){
    return '<ol class="ak-ol">' + [
      T('Auksion ochiq, ko‘tariluvchi narx usulida o‘tkaziladi. G‘olib — muddat tugagandagi eng yuqori stavka egasi.', 'Открытый аукцион на повышение.'),
      T('Qatnashish uchun telefon raqami Telegram orqali tasdiqlangan va pasport ma’lumotlari bilan ro‘yxatdan o‘tgan 18 yoshdan katta shaxs bo‘lish kerak. Ro‘yxatdan o‘tgan zahoti stavka qo‘yish mumkin; ma’lumotlar tekshiruvdan o‘tmasa, ishtirokchining stavkalari bekor qilinadi. Bitta pasport — bitta ishtirokchi.', 'Участник: 18+, паспорт, подтверждение.'),
      T('Har bir keyingi taklif joriy narxdan avtomatik 15% yuqori bo‘ladi — narxni tizim hisoblaydi, ishtirokchi faqat tasdiqlaydi. Qo‘yilgan stavka qaytarib olinmaydi.', 'Каждая ставка автоматически +15%. Ставку нельзя отменить.'),
      T('Oxirgi ' + ((S.qoida || {}).uzaytirDaq || 2) + ' daqiqada stavka qo‘yilsa, auksion muddati avtomatik ' + ((S.qoida || {}).uzaytirDaq || 2) + ' daqiqaga uzayadi — hamma teng imkoniyatga ega bo‘ladi.', 'Продление в последние минуты.'),
      T('Zakalat belgilangan lotlarda qatnashish uchun avval zakalat to‘lanib, ariza tasdiqlanishi kerak. Yutqazganlarga zakalat to‘liq qaytariladi; g‘olibniki to‘lovga hisoblanadi.', 'Задаток возвращается проигравшим.'),
      T('«Tezkor bitim» narxi belgilangan lotni shu narxda darhol sotib olish mumkin — auksion shu zahoti yakunlanadi.', 'Блиц-цена завершает аукцион сразу.'),
      T('G‘olib ' + ((S.qoida || {}).tolovKun || 3) + ' kun ichida to‘liq to‘lovni amalga oshiradi. To‘lanmasa, g‘oliblik bekor qilinadi, zakalat qaytarilmaydi, raqam keyingi eng yuqori taklif egasiga o‘tadi va g‘olib keyingi auksionlarda qatnasha olmaydi.', 'Оплата в течение 24 часов.'),
      T('Raqam to‘lovdan so‘ng g‘olib nomiga rasmiylashtiriladi va shartnoma tuziladi. Ishtirokchilar ro‘yxatda faqat raqami (A-0001) bilan ko‘rinadi — shaxsiy ma’lumotlar oshkor etilmaydi.', 'Данные участников не раскрываются.')
    ].map(x => '<li>' + x + '</li>').join('') + '</ol>';
  }
  function stavkaTasdiq(){
    const l = S.lot; if(!l) return;
    const narx = keyingiNarx(l);
    const m = document.createElement('div'); m.className = 'ak-tasdiq';
    m.innerHTML = '<div class="ak-tasdiq-q"><span class="ak-bolg-k">🔨</span><b>' + T('Stavkani tasdiqlang', 'Подтвердите ставку') + '</b><div class="ak-t-narx">' + son(narx) + ' <small>so‘m</small></div><p>' + esc(l.raqam) + '<br>' + T('Stavka qaytarib olinmaydi. Yutsangiz, 24 soat ichida to‘lov qilasiz.', 'Ставку нельзя отменить.') + '</p>' +
      '<div class="ak-t-a"><button type="button" data-y>' + T('Bekor', 'Отмена') + '</button><button type="button" class="ak-asosiy" data-ok>' + T('Tasdiqlayman', 'Подтверждаю') + '</button></div></div>';
    document.body.appendChild(m); requestAnimationFrame(() => m.classList.add('on'));
    const yop = () => { m.classList.remove('on'); setTimeout(() => m.remove(), 300); };
    m.addEventListener('click', async (e) => {
      if(e.target === m || e.target.closest('[data-y]')) return yop();
      const ok = e.target.closest('[data-ok]'); if(!ok) return;
      ok.disabled = true; ok.classList.add('band');
      try{
        const j = await post('stavka', { id: l.id, narx });
        yop(); haptic('ok'); toast(T('✓ Stavka qabul qilindi — siz yetakchisiz!', '✓ Ставка принята!'));
        S.farq = j.now - Date.now(); lotniYangila(j.lot);
        const i = S.lotlar.findIndex(x => x.id === j.lot.id); if(i > -1){ S.lotlar[i] = Object.assign(S.lotlar[i], j.lot); chizRoyxat(); }
        const d = $('#akOyna .ak-d-narx'); if(d){ d.classList.add('meniki'); }
      }catch(err){ yop(); toast(err.message, 'xato'); haptic('xato'); if(err.lot){ lotniYangila(err.lot); const b = $('#akOyna .ak-taklif'); if(b){ b.classList.remove('yangilandi'); void b.offsetWidth; b.classList.add('yangilandi'); } } else lotOl(l.id); }
    });
  }

  /* ---------------- kirish ---------------- */
  async function arizaBer(btn){
    const l = S.lot; if(!l) return;
    btn.disabled = true; btn.classList.add('band');
    try{
      const j = await post('ariza', { id: l.id });
      S.arizalar = S.arizalar || {}; S.arizalar[l.id] = j.ariza.holat;
      haptic('ok'); toast(j.ariza.holat === 'tasdiq' ? T('✓ Ariza qabul qilindi — taklif berishingiz mumkin', '✓ Заявка принята') : T('✓ Ariza yuborildi. Zakalatni to‘lang — tasdiqlangach xabar keladi', '✓ Заявка отправлена'));
      lotniYangila(l, true);
    }catch(err){ toast(err.message, 'xato'); haptic('xato'); btn.disabled = false; btn.classList.remove('band'); }
  }
  function tezkorTasdiq(){
    const l = S.lot; if(!l || !l.tezkorNarx) return;
    const m = document.createElement('div'); m.className = 'ak-tasdiq';
    m.innerHTML = '<div class="ak-tasdiq-q"><b>' + T('Tezkor bitim', 'Блиц-покупка') + '</b><div class="ak-t-narx">' + son(l.tezkorNarx) + ' <small>so‘m</small></div><p>' + esc(l.raqam) + '<br>' + T('Auksion darhol yakunlanadi va siz g‘olib bo‘lasiz. To‘lov muddati: ', 'Аукцион завершится сразу. Срок оплаты: ') + ((S.qoida || {}).tolovKun || 3) + T(' kun.', ' дн.') + '</p>' +
      '<div class="ak-t-a"><button type="button" data-y>' + T('Bekor', 'Отмена') + '</button><button type="button" class="ak-asosiy" data-ok>' + T('Sotib olaman', 'Покупаю') + '</button></div></div>';
    document.body.appendChild(m); requestAnimationFrame(() => m.classList.add('on'));
    const yop = () => { m.classList.remove('on'); setTimeout(() => m.remove(), 300); };
    m.addEventListener('click', async (e) => {
      if(e.target === m || e.target.closest('[data-y]')) return yop();
      const ok = e.target.closest('[data-ok]'); if(!ok) return;
      ok.disabled = true; ok.classList.add('band');
      try{ const j = await post('tezkor', { id: l.id, narx: l.tezkorNarx }); yop(); haptic('ok'); toast(T('🏆 Tabriklaymiz! Raqam sizniki — operator bog‘lanadi', '🏆 Поздравляем!')); lotniYangila(j.lot, true); royxatOl(); }
      catch(err){ yop(); toast(err.message, 'xato'); haptic('xato'); lotOl(l.id); }
    });
  }
  async function meningOyna(){
    const m = document.createElement('div'); m.className = 'ak-oyna on ak-mening'; m.setAttribute('role', 'dialog');
    m.innerHTML = '<div class="ak-quti"><button type="button" class="ak-x" data-y>✕</button><h2 class="ak-q-sarl">' + T('Mening savdolarim', 'Мои торги') + '</h2><div class="ak-yuk"><i></i>' + T('Yuklanmoqda…', 'Загрузка…') + '</div></div>';
    document.body.appendChild(m);
    m.addEventListener('click', (e) => { if(e.target === m || e.target.closest('[data-y]')){ m.classList.remove('on'); setTimeout(() => m.remove(), 300); return; } const l = e.target.closest('[data-men-lot]'); if(l){ m.remove(); lotOch(l.dataset.menLot); } });
    try{
      const j = await post('mening');
      const HZ = { kutish: T('Zakalat tekshirilmoqda', 'Задаток проверяется'), tasdiq: T('Zakalat tasdiqlangan', 'Задаток подтверждён'), rad: T('Zakalat rad etildi', 'Задаток отклонён'), qaytarish: T('Zakalat qaytariladi', 'Задаток будет возвращён'), qaytarildi: T('Zakalat qaytarildi', 'Задаток возвращён'), golib: T('G‘olib — zakalat to‘lovga hisoblanadi', 'Победа'), ushlandi: T('Zakalat ushlab qolindi', 'Задаток удержан') };
      const ar = {}; (j.arizalar || []).forEach(a => { ar[a.lotId] = a; });
      const lotlar = j.lotlar || [];
      const qator = (l) => {
        const h = l.menGolib ? ['golib', T('G‘olib', 'Победа')] : l.holat === 'yakunlandi' ? ['yutqazdi', T('Yakunlandi', 'Завершён')] : l.menYetakchi ? ['yet', T('Siz yetakchisiz', 'Вы лидер')] : ['oshdi', T('Sizdan oshirishgan', 'Вас перебили')];
        return '<button type="button" class="ak-ml" data-men-lot="' + esc(l.id) + '"><div><b>' + esc(l.raqam) + '</b><small>' + esc(l.lotRaqam || '') + ' · ' + esc(l.operator || '') + (ar[l.id] ? ' · ' + (HZ[ar[l.id].holat] || '') : '') + '</small></div><div class="o"><span class="ak-ml-h ' + h[0] + '">' + h[1] + '</span><b>' + son(l.holat === 'yakunlandi' && l.natija ? l.natija.narx : l.joriy) + ' so‘m</b>' + (l.menGolib && l.natija && l.natija.tolov !== 'tolandi' ? '<small>' + T('To‘lov kutilmoqda', 'Ожидается оплата') + '</small>' : l.menGolib ? '<small>' + T('To‘langan', 'Оплачено') + '</small>' : '') + '</div></button>';
      };
      const faqatAriza = (j.arizalar || []).filter(a => !lotlar.some(l => l.id === a.lotId));
      $('.ak-quti', m).innerHTML = '<button type="button" class="ak-x" data-y>✕</button><h2 class="ak-q-sarl">' + T('Mening savdolarim', 'Мои торги') + '</h2>' +
        '<div class="ak-ml-s"><div><b>' + lotlar.length + '</b><span>' + T('Qatnashgan', 'Участвовал') + '</span></div><div><b>' + lotlar.filter(l => l.menYetakchi && l.holat !== 'yakunlandi').length + '</b><span>' + T('Yetakchi', 'Лидер') + '</span></div><div><b>' + lotlar.filter(l => l.menGolib).length + '</b><span>' + T('Yutgan', 'Выиграл') + '</span></div></div>' +
        (lotlar.length || faqatAriza.length ? lotlar.map(qator).join('') + faqatAriza.map(a => '<button type="button" class="ak-ml" data-men-lot="' + esc(a.lotId) + '"><div><b>+998 ' + esc(String(a.d9 || '').replace(/^(\d{2})(\d{3})(\d{2})(\d{2})$/, '$1 $2-$3-$4')) + '</b><small>' + esc(a.lotRaqam || '') + ' · ' + (HZ[a.holat] || '') + '</small></div><div class="o"><b>' + son(a.zakalat) + ' so‘m</b><small>' + T('zakalat', 'задаток') + '</small></div></button>').join('')
          : '<div class="ak-bosh"><b>' + T('Hali savdoda qatnashmagansiz', 'Вы ещё не участвовали') + '</b></div>');
    }catch(err){ $('.ak-quti', m).innerHTML = '<button type="button" class="ak-x" data-y>✕</button><div class="ak-bosh">' + esc(err.message) + '</div>'; }
  }

  /* V289: KIRISH OYNASI — telefon → Telegram orqali 4 xonali kod.
     Kodni Telegramning o'zi (rasmiy «Verification Codes» chati) yuboradi;
     bu imkon bo'lmasa — botimiz orqali. Bir marta ro'yxatdan o'tgan
     mijoz keyingi safar faqat shu kod bilan kiradi (ma'lumotlar saqlangan). */
  async function kirish(){
    if(await tgKirish()){ await kirdi(); return; }
    kirishOyna();
  }
  async function kirdi(){
    await menniOl(); S.imzo = ''; chizRoyxat(); if(S.lot) lotniYangila(S.lot, true);
    if(S.men){ toast(T('✓ Xush kelibsiz! Siz ', '✓ Добро пожаловать! Вы ') + S.men.kod); }
    else{ toast(T('✓ Kirdingiz. Endi bir marta ro‘yxatdan o‘ting', '✓ Вы вошли. Пройдите регистрацию')); setTimeout(royxatOyna, 450); }
  }
  const telFmt = (d) => (d.length > 0 ? d.slice(0, 2) : '') + (d.length > 2 ? ' ' + d.slice(2, 5) : '') + (d.length > 5 ? ' ' + d.slice(5, 7) : '') + (d.length > 7 ? ' ' + d.slice(7, 9) : '');
  function kirishOyna(){
    const TG_IKON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M21.5 4.2 18.4 19c-.2 1-.9 1.3-1.8.8l-4.7-3.5-2.3 2.2c-.3.3-.5.5-1 .5l.3-4.8 8.8-7.9c.4-.3-.1-.5-.6-.2L6.2 13 1.5 11.6c-1-.3-1-1 .2-1.5L20.1 3c.9-.3 1.6.2 1.4 1.2z"/></svg>';
    const m = document.createElement('div'); m.className = 'ak-oyna on ak-kir'; m.setAttribute('role', 'dialog');
    let tel = '', taymer = 0, havola = '';
    m.innerHTML = '<div class="ak-quti">' +
      '<button type="button" class="ak-x" data-y aria-label="Yopish">✕</button>' +
      '<div class="ak-kq" data-q="1">' +
        '<div class="ak-kir-ic">' + TG_IKON + '</div>' +
        '<b class="ak-kir-s">' + T('Auksionga kirish', 'Вход в аукцион') + '</b>' +
        '<p class="ak-kir-p">' + T('Telefon raqamingizni yozing — Telegram orqali 4 xonali kod yuboramiz. Ro‘yxatdan bir marta o‘tasiz, keyin faqat kod bilan kirasiz.', 'Введите номер — пришлём код в Telegram.') + '</p>' +
        '<label class="ak-tel"><span>+998</span><input id="kTel" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="90 123 45 67" maxlength="12"></label>' +
        '<button type="button" class="ak-asosiy katta ak-tgb" data-kod>' + TG_IKON + ' ' + T('Telegram orqali kod olish', 'Получить код в Telegram') + '</button>' +
        '<small class="ak-kir-i">' + T('Kod shu raqamga ochilgan Telegram akkauntingizga keladi', 'Код придёт в ваш Telegram') + '</small>' +
      '</div>' +
      '<div class="ak-kq" data-q="2" hidden>' +
        '<div class="ak-kir-ic ok">✈️</div>' +
        '<b class="ak-kir-s">' + T('Kodni kiriting', 'Введите код') + '</b>' +
        '<p class="ak-kir-p" id="kXabar"></p>' +
        '<a class="ak-asosiy ak-botb" id="kBot" target="_blank" rel="noopener" hidden>' + TG_IKON + ' ' + T('Botni ochib kodni olish', 'Открыть бота') + '</a>' +
        '<div class="ak-otp" id="kOtp">' + [0, 1, 2, 3].map(i => '<input inputmode="numeric" maxlength="1" autocomplete="' + (i ? 'off' : 'one-time-code') + '" aria-label="' + (i + 1) + '-raqam">').join('') + '</div>' +
        '<button type="button" class="ak-asosiy katta" data-tekshir>' + T('Kirish', 'Войти') + '</button>' +
        '<div class="ak-kir-a"><button type="button" data-orqa>← ' + T('Raqamni o‘zgartirish', 'Изменить номер') + '</button><button type="button" data-qayta disabled id="kQayta"></button></div>' +
      '</div></div>';
    document.body.appendChild(m);
    const $m = (q) => m.querySelector(q);
    const yop = () => { clearInterval(taymer); m.classList.remove('on'); setTimeout(() => m.remove(), 300); };
    const bosqich = (n) => { m.querySelectorAll('.ak-kq').forEach(x => x.hidden = x.dataset.q !== String(n)); };
    const ti = $m('#kTel');
    try{ const o = JSON.parse(localStorage.getItem('vip_kabinet') || 'null'); if(o && /^\d{9}$/.test(o.tel || '')) ti.value = telFmt(o.tel); }catch(e){}
    ti.addEventListener('input', () => { let d = ti.value.replace(/\D/g, ''); if(d.length > 9 && d.indexOf('998') === 0) d = d.slice(3); ti.value = telFmt(d.slice(0, 9)); });
    setTimeout(() => ti.focus(), 350);
    const otp = [...m.querySelectorAll('#kOtp input')];
    const kodOl = () => otp.map(i => i.value).join('');
    otp.forEach((inp, i) => {
      inp.addEventListener('input', () => {
        const v = inp.value.replace(/\D/g, '');
        if(v.length > 1){ v.slice(0, 4).split('').forEach((c, k) => { if(otp[k]) otp[k].value = c; }); (otp[Math.min(v.length, 4) - 1] || inp).focus(); }
        else{ inp.value = v; if(v && otp[i + 1]) otp[i + 1].focus(); }
        otp.forEach(x => x.classList.toggle('t', !!x.value));
        if(kodOl().length === 4) tekshir();
      });
      inp.addEventListener('keydown', (e) => { if(e.key === 'Backspace' && !inp.value && otp[i - 1]){ otp[i - 1].focus(); otp[i - 1].value = ''; otp[i - 1].classList.remove('t'); } });
      inp.addEventListener('paste', (e) => { const t = (e.clipboardData && e.clipboardData.getData('text') || '').replace(/\D/g, ''); if(t.length >= 4){ e.preventDefault(); t.slice(0, 4).split('').forEach((c, k) => { otp[k].value = c; otp[k].classList.add('t'); }); otp[3].focus(); tekshir(); } });
    });
    const qaytaTaymer = (sek) => {
      const b = $m('#kQayta'); let q = sek || 60; clearInterval(taymer);
      const yoz = () => { b.disabled = q > 0; b.textContent = q > 0 ? T('Qayta yuborish', 'Повторно') + ' · 0:' + p2(q) : T('Kodni qayta yuborish', 'Отправить снова'); };
      yoz(); taymer = setInterval(() => { q--; yoz(); if(q <= 0) clearInterval(taymer); }, 1000);
    };
    async function kodSo(btn){
      tel = ti.value.replace(/\D/g, '');
      if(tel.length !== 9){ ti.parentNode.classList.add('xato'); toast(T('Telefon raqamini to‘liq yozing', 'Введите номер полностью'), 'xato'); haptic('xato'); setTimeout(() => ti.parentNode.classList.remove('xato'), 1600); return; }
      btn.disabled = true; btn.classList.add('band');
      try{
        const r = await fetch(FN + 'api-kabinet-kod', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'tg_kod', phone: tel }) });
        const j = await r.json().catch(() => ({}));
        if(!j.ok) throw new Error(j.error || T('Kod yuborilmadi — qayta urining', 'Не удалось отправить код'));
        const raqam = '<b>+998 ' + esc(telFmt(tel)) + '</b>';
        if(j.usul === 'bot'){
          havola = j.havola || '';
          $m('#kXabar').innerHTML = T('Kodni botimiz yuboradi: pastdagi tugmani bosing, Telegramda «Start» va «Raqamimni yuborish» ni bosing — 4 xonali kod keladi. Raqam: ', 'Код пришлёт наш бот. Номер: ') + raqam;
          const a = $m('#kBot'); a.href = havola; a.hidden = false;
          try{ window.open(havola, '_blank'); }catch(e){}
        }else{
          $m('#kXabar').innerHTML = '✅ ' + T('Kod Telegramga yuborildi! Telegram ilovangizdagi <b>«Verification Codes»</b> chatini oching, 4 xonali kodni nusxalab shu yerga yozing. Raqam: ', 'Код отправлен в Telegram (чат «Verification Codes»). Номер: ') + raqam;
          $m('#kBot').hidden = true;
        }
        bosqich(2); haptic('ok'); qaytaTaymer(j.kutish || 60);
        otp.forEach(x => { x.value = ''; x.classList.remove('t'); }); setTimeout(() => otp[0].focus(), 300);
      }catch(err){ toast(err.message, 'xato'); haptic('xato'); }
      btn.disabled = false; btn.classList.remove('band');
    }
    let tekshirilmoqda = false;
    async function tekshir(){
      const kod = kodOl(); if(kod.length !== 4 || tekshirilmoqda) return;
      tekshirilmoqda = true; const b = $m('[data-tekshir]'); b.classList.add('band');
      try{
        const r = await fetch(FN + 'api-kabinet-kod', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'tekshir', phone: tel, code: kod, manba: 'auksion' }) });
        const j = await r.json().catch(() => ({}));
        if(!j.ok || !j.token) throw new Error(j.error || T('Kod noto‘g‘ri', 'Неверный код'));
        tokenSaqla(j.token, tel); S.token = j.token;
        m.querySelector('#kOtp').classList.add('ok'); haptic('ok');
        setTimeout(() => { yop(); kirdi(); }, 500);
      }catch(err){
        const o = $m('#kOtp'); o.classList.remove('sil'); void o.offsetWidth; o.classList.add('sil');
        toast(err.message, 'xato'); haptic('xato');
        otp.forEach(x => { x.value = ''; x.classList.remove('t'); }); otp[0].focus();
      }
      tekshirilmoqda = false; b.classList.remove('band');
    }
    ti.addEventListener('keydown', (e) => { if(e.key === 'Enter') kodSo($m('[data-kod]')); });
    m.addEventListener('click', (e) => {
      if(e.target === m || e.target.closest('[data-y]')) return yop();
      const k = e.target.closest('[data-kod]'); if(k) return kodSo(k);
      if(e.target.closest('[data-tekshir]')) return tekshir();
      if(e.target.closest('[data-orqa]')){ clearInterval(taymer); bosqich(1); return ti.focus(); }
      const q = e.target.closest('[data-qayta]'); if(q && !q.disabled) return kodSo(q);
    });
  }
  function chiqish(){
    try{ localStorage.removeItem('vip_kabinet'); }catch(e){}
    try{ document.cookie = 'vipkab=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'; }catch(e){}
    S.token = ''; S.men = null; S.imzo = ''; chizRoyxat(); toast(T('Chiqdingiz', 'Вы вышли'));
  }

  /* ---------------- RO'YXATDAN O'TISH ---------------- */
  function royxatOyna(){
    if(!S.token) return kirish();
    const e0 = S.men || {};
    const m = document.createElement('div'); m.className = 'ak-oyna on ak-ro'; m.setAttribute('role', 'dialog');
    m.innerHTML = '<div class="ak-quti">' +
      '<button type="button" class="ak-x" data-y aria-label="Yopish">✕</button>' +
      '<div class="ak-ro-h"><span>🪪</span><div><b>' + T('Ishtirokchi sifatida ro‘yxatdan o‘tish', 'Регистрация участника') + '</b><small>' + T('Ma’lumotlar pasportdagidek yozilsin — g‘olib bilan shu ma’lumotlar bo‘yicha shartnoma tuziladi', 'Данные как в паспорте') + '</small></div></div>' +
      '<div class="ak-steps"><i class="on">1</i><span></span><i>2</i><span></span><i>3</i></div>' +
      '<div class="ak-ro-q" data-q="1">' +
        '<label>' + T('Familiya, ism, otasining ismi', 'ФИО') + '<input id="arFish" autocomplete="name" placeholder="Rustamov Asadbek Anvar o‘g‘li" value="' + esc(e0.fish || '') + '"></label>' +
        '<div class="ak-2"><label>' + T('Pasport seriya va raqami', 'Серия и номер паспорта') + '<input id="arPas" autocomplete="off" maxlength="10" placeholder="AD 1234567"></label>' +
        '<label>' + T('JSHSHIR (PINFL)', 'ПИНФЛ') + '<input id="arJsh" inputmode="numeric" maxlength="14" placeholder="14 ' + T('xonali', 'цифр') + '"></label></div>' +
        '<div class="ak-2"><label>' + T('Tug‘ilgan sana', 'Дата рождения') + '<input id="arTug" type="date"></label>' +
        '<label>' + T('Telefon (tasdiqlangan)', 'Телефон') + '<input value="+998 ' + esc(S.tel || '') + '" disabled></label></div>' +
        '<label>' + T('Doimiy yashash manzili', 'Адрес прописки') + '<input id="arMan" placeholder="' + T('Viloyat, tuman, ko‘cha, uy', 'Область, район, улица, дом') + '"></label>' +
        '<button type="button" class="ak-asosiy katta" data-keyingi>' + T('Davom etish', 'Далее') + ' →</button></div>' +
      '<div class="ak-ro-q" data-q="2" hidden><div class="ak-qoida-q">' + qoidalar() + '</div>' +
        '<label class="ak-cb"><input type="checkbox" id="arOf"><span>' + T('Auksion qoidalari bilan tanishdim va roziman', 'С правилами согласен') + '</span></label>' +
        '<label class="ak-cb"><input type="checkbox" id="arYosh"><span>' + T('18 yoshdan kattaman, ma’lumotlarim to‘g‘ri', 'Мне 18+, данные верны') + '</span></label>' +
        '<label class="ak-cb"><input type="checkbox" id="arShax"><span>' + T('Shaxsiy ma’lumotlarim auksion va shartnoma uchun ishlatilishiga roziman', 'Согласен на обработку данных') + '</span></label>' +
        '<div class="ak-t-a"><button type="button" data-orqaga>← ' + T('Orqaga', 'Назад') + '</button><button type="button" class="ak-asosiy" data-yubor>' + T('Arizani yuborish', 'Отправить') + '</button></div></div>' +
      '<div class="ak-ro-q" data-q="3" hidden><div class="ak-ok"><span>✓</span><b>' + T('Ariza yuborildi!', 'Заявка отправлена!') + '</b><p>' + T('Endi darhol stavka qo‘yishingiz mumkin! Shaxsiy ma’lumotlaringiz fonda tekshiriladi — natija shu yerda va Telegramda ko‘rinadi.', 'После проверки придёт уведомление в Telegram.') + '</p><div class="ak-kod" id="arKod"></div><button type="button" class="ak-asosiy" data-y>🔨 ' + T('Auksionga o‘tish', 'К аукциону') + '</button></div></div>' +
      '</div>';
    document.body.appendChild(m);
    const q = (n) => { m.querySelectorAll('.ak-ro-q').forEach(x => x.hidden = x.dataset.q !== String(n)); m.querySelectorAll('.ak-steps i').forEach((x, i) => x.classList.toggle('on', i < n)); };
    const pas = m.querySelector('#arPas');
    pas.addEventListener('input', () => { let v = pas.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); v = v.slice(0, 2).replace(/[^A-Z]/g, '') + v.slice(2).replace(/\D/g, ''); pas.value = v.length > 2 ? v.slice(0, 2) + ' ' + v.slice(2, 9) : v; });
    m.querySelector('#arJsh').addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 14); });
    const xatoKor = (id, matn) => { const el = m.querySelector(id); el.classList.add('xato'); el.focus(); toast(matn, 'xato'); haptic('xato'); setTimeout(() => el.classList.remove('xato'), 2400); };
    m.addEventListener('click', async (e) => {
      if(e.target.closest('[data-y]')){ m.classList.remove('on'); setTimeout(() => m.remove(), 300); return; }
      if(e.target.closest('[data-orqaga]')) return q(1);
      if(e.target.closest('[data-keyingi]')){
        const fish = m.querySelector('#arFish').value.trim();
        if(fish.split(/\s+/).length < 2) return xatoKor('#arFish', T('F.I.Sh. ni to‘liq yozing', 'Введите ФИО'));
        if(!/^[A-Z]{2}\d{7}$/.test(pas.value.replace(/\s/g, ''))) return xatoKor('#arPas', T('Pasport: 2 harf + 7 raqam', 'Паспорт: 2 буквы + 7 цифр'));
        if(!/^[3-6]\d{13}$/.test(m.querySelector('#arJsh').value)) return xatoKor('#arJsh', T('JSHSHIR — 14 xonali raqam', 'ПИНФЛ — 14 цифр'));
        if(!m.querySelector('#arTug').value) return xatoKor('#arTug', T('Tug‘ilgan sanani kiriting', 'Дата рождения'));
        if(m.querySelector('#arMan').value.trim().length < 8) return xatoKor('#arMan', T('Manzilni to‘liq yozing', 'Введите адрес'));
        return q(2);
      }
      const y = e.target.closest('[data-yubor]');
      if(y){
        if(!m.querySelector('#arOf').checked || !m.querySelector('#arYosh').checked || !m.querySelector('#arShax').checked){ toast(T('Uchala bandga rozilik bildiring', 'Отметьте все пункты'), 'xato'); haptic('xato'); return; }
        y.disabled = true; y.classList.add('band');
        try{
          const j = await post('royxatdan', { fish: m.querySelector('#arFish').value, pasport: pas.value, jshshir: m.querySelector('#arJsh').value, tugilgan: m.querySelector('#arTug').value, manzil: m.querySelector('#arMan').value, oferta: true });
          S.men = j.ishtirokchi; m.querySelector('#arKod').textContent = T('Ishtirokchi raqamingiz', 'Ваш номер') + ': ' + (S.men && S.men.kod || '');
          q(3); haptic('ok'); chizRoyxat(); if(S.lot) lotniYangila(S.lot);
        }catch(err){ y.disabled = false; y.classList.remove('band'); toast(err.message, 'xato'); haptic('xato'); if(/F\.I\.Sh|Pasport|JSHSHIR|sana|manzil|18/i.test(err.message)) q(1); }
      }
    });
  }

  /* ---------------- ochish ---------------- */
  let ULANDI = false;
  function shriftYukla(){
    if(document.getElementById('akShrift')) return;
    const l = document.createElement('link'); l.id = 'akShrift'; l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&display=swap';
    document.head.appendChild(l);
  }
  function sidOl(){
    let s = ''; try{ s = localStorage.getItem('ak_sid') || ''; }catch(e){}
    if(!/^[a-z0-9]{8,32}$/.test(s)){ s = (Date.now().toString(36) + Math.random().toString(36).slice(2, 12)).slice(0, 20); try{ localStorage.setItem('ak_sid', s); }catch(e){} }
    return s;
  }
  function pingYubor(){
    try{ fetch(FN + 'auksion', { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true, body: JSON.stringify({ action: 'ping', sid: sidOl(), lot: S.ochiq || '', token: S.token || '' }) }).catch(() => {}); }catch(e){}
  }
  async function och(){
    skelet();
    if(!ULANDI){
      ULANDI = true;
      const ilova = $('#akIlova');
      ilova.addEventListener('click', (e) => {
        const l = e.target.closest('[data-ak-lot]'); if(l) return lotOch(l.dataset.akLot);
        if(e.target.closest('[data-ak-kir]')) return kirish();
        if(e.target.closest('[data-ak-chiq]')) return chiqish();
        const tb = e.target.closest('[data-ak-tab]'); if(tb){ F.tab = tb.dataset.akTab; F.son = 9; document.querySelectorAll('[data-ak-tab]').forEach(x => x.classList.toggle('on', x === tb)); S.imzo = ''; chizRoyxat(); haptic(); return; }
        if(e.target.closest('[data-ak-koproq]')){ F.son += 9; S.imzo = ''; chizRoyxat(); return; }
        if(e.target.closest('[data-ak-mening]')) return meningOyna();
        if(e.target.closest('[data-ak-royxat]')) return royxatOyna();
        if(e.target.closest('[data-ak-qoida]')){ const m = document.createElement('div'); m.className = 'ak-oyna on'; m.innerHTML = '<div class="ak-quti"><button type="button" class="ak-x" data-y>✕</button><h2 class="ak-q-sarl">' + T('Auksion qoidalari', 'Правила аукциона') + '</h2>' + qoidalar() + '</div>'; document.body.appendChild(m); m.addEventListener('click', (ev) => { if(ev.target === m || ev.target.closest('[data-y]')){ m.classList.remove('on'); setTimeout(() => m.remove(), 300); } }); }
      });
      let qT = 0;
      ilova.addEventListener('input', (e) => { if(e.target.id === 'akQ'){ e.target.value = e.target.value.replace(/\D/g, '').slice(0, 9); clearTimeout(qT); qT = setTimeout(() => { F.q = e.target.value; F.son = 9; S.imzo = ''; chizRoyxat(); }, 150); } });
      ilova.addEventListener('change', (e) => { if(e.target.id === 'akOp'){ F.op = e.target.value; } else if(e.target.id === 'akSort'){ F.sort = e.target.value; } else return; F.son = 9; S.imzo = ''; chizRoyxat(); });
      ilova.addEventListener('keydown', (e) => { if(e.key === 'Enter'){ const l = e.target.closest('[data-ak-lot]'); if(l) lotOch(l.dataset.akLot); } });
      document.addEventListener('keydown', (e) => { if(e.key === 'Escape' && S.ochiq) lotYop(); });
    }
    await Promise.all([royxatOl(), menniOl()]);
    chizRoyxat();
    pingYubor(); clearInterval(S.tmPing); S.tmPing = setInterval(() => { if(!document.hidden && location.hash.indexOf('auksion') > -1) pingYubor(); }, 20000);
    clearInterval(S.tmMen); S.tmMen = setInterval(() => { if(!document.hidden && location.hash.indexOf('auksion') > -1) holatniKuzat(); }, 8000);
    clearInterval(S.tmRoy); S.tmRoy = setInterval(() => { if(!document.hidden && !S.ochiq && location.hash.indexOf('auksion') > -1) royxatOl(); }, 2500);
    clearInterval(S.tmTik); S.tmTik = setInterval(() => { if(!document.hidden) tik(); }, 1000);
    const lid = new URLSearchParams(location.search).get('lot'); if(lid) lotOch(lid);
  }
  window.Auksion = { och, S, lotOch };
})();
