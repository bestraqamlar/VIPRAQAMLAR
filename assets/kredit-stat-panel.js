/* ==================================================================
   V271 — ADMIN PANEL: "KREDIT STATISTIKASI" bo'limi
   ------------------------------------------------------------------
   Hisob — assets/kredit-stat.js (PDF hisobot bilan AYNAN bir xil).
   Ma'lumot — admin-credit "list" (creCall), sozlama/PDF — kredit-hisobot.
   ================================================================== */
(function(){
  'use strict';
  const KS = window.KreditStat;
  if(!KS) return;
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const son = (n) => Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const qisqa = (n) => { n = Number(n) || 0; const a = Math.abs(n);
    if(a >= 1e9) return (n/1e9).toFixed(1).replace(/\.0$/,'') + ' mlrd';
    if(a >= 1e6) return (n/1e6).toFixed(1).replace(/\.0$/,'') + ' mln';
    if(a >= 1e3) return Math.round(n/1e3) + ' ming';
    return String(Math.round(n)); };
  const foiz = (v, k) => v == null ? '—' : (v > 0 ? '+' : '') + v.toFixed(k == null ? 1 : k) + '%';
  const p2 = (n) => String(n).padStart(2, '0');
  const sana = (ts) => { const d = new Date(Number(ts) + KS.TZ); return p2(d.getUTCDate()) + '.' + p2(d.getUTCMonth() + 1); };
  const OYLAR = ['Yanvar','Fevral','Mart','Aprel','May','Iyun','Iyul','Avgust','Sentabr','Oktabr','Noyabr','Dekabr'];
  const oyNomi = (k, q) => { const [y, m] = k.split('-'); const n = OYLAR[Number(m) - 1]; return q ? n.slice(0, 3) : n + ' ' + y; };
  /* pul: { UZS, USD } → html (so'm katta, $ kichik) */
  /* V273: dollar summalar kurs bo'yicha (standart $1 = 12 000) so'mga
     o'girilib UMUMIYGA qo'shiladi — hamma joyda bitta so'm summa */
  const jamSom = (o) => (Number(o.UZS) || 0) + (Number(o.USD) || 0) * S.kurs;
  const pul = (o) => '<span class="ks-uzs">' + son(jamSom(o)) + ' <small>so‘m</small></span>' +
    (o.USD ? '<span class="ks-usd-n">shundan ' + son(o.USD) + ' $ → so‘mga o‘girildi</span>' : '');
  const pulMatn = (o) => son(jamSom(o)) + ' so‘m';

  const S = { tanla: Date.now(), contracts: [], kurs: 12000, maqsad: KS.MAQSAD_FOIZ, seg: 'kun', qidir: '', tartib: 'oylik', yuklandi: false, band: false };
  try{ const s = localStorage.getItem('ks_seg'); if(s) S.seg = s; }catch(e){}

  /* ---------- server ---------- */
  async function khCall(action, extra, yangi){
    const u = firebase.auth().currentUser;
    if(!u) throw new Error('Kirish kerak');
    const tok = await u.getIdToken(!!yangi);
    let res;
    try{
      res = await fetch('/.netlify/functions/kredit-hisobot', { method:'POST',
        headers:{ 'Content-Type':'application/json', 'Authorization':'Bearer ' + tok },
        body: JSON.stringify(Object.assign({ action }, extra || {})) });
    }catch(e){ if(!yangi) return khCall(action, extra, true); throw new Error('Internet bilan aloqa yo‘q'); }
    const d = await res.json().catch(() => ({}));
    if(res.status === 401 && !yangi) return khCall(action, extra, true);
    if(!res.ok || d.error) throw new Error(d.error || ('Server xatosi (' + res.status + ')'));
    return d;
  }
  const toast = (m, t) => { if(typeof panelToast === 'function') panelToast(m, t); else alert(m); };

  /* ---------- skelet ---------- */
  function skelet(){
    const p = $('#paneKreditstat');
    if(!p || p.dataset.tayyor) return p;
    p.dataset.tayyor = '1';
    const sup = window.CURRENT_ADMIN_IS_SUPER === true;
    p.innerHTML =
      '<div class="ks-wrap">' +
      '<header class="ks-hero">' +
        '<div class="ks-hero-l"><div class="ks-eyebrow"><i></i>Kredit portfeli · jonli hisob</div>' +
        '<h2>Kredit statistikasi</h2><p id="ksVaqt">Yuklanmoqda…</p></div>' +
        '<div class="ks-hero-r">' +
          '<label class="ks-inp" title="Dollarni so‘mga o‘girish kursi (o‘sish foizi uchun)"><span>$ kursi</span><input id="ksKurs" type="number" inputmode="numeric" min="1000" max="100000" step="10"' + (sup ? '' : ' disabled') + '></label>' +
          '<label class="ks-inp" title="Har oy uchun o‘sish maqsadi"><span>Maqsad, %</span><input id="ksMaqsad" type="number" inputmode="numeric" min="1" max="500"' + (sup ? '' : ' disabled') + '></label>' +
          (sup ? '<button class="ks-btn ks-btn-g" id="ksSaqla" type="button">Saqlash</button>' : '') +
          '<button class="ks-btn" id="ksYangila" type="button" title="Yangilash"><svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg></button>' +
        '</div>' +
      '</header>' +
      '<section class="ks-goal ks-card" id="ksGoal"></section>' +
      '<section class="ks-kpis" id="ksKpi"></section>' +
      '<section class="ks-card ks-und" id="ksUnd"></section>' +
      '<section class="ks-card ks-par" id="ksPar"></section>' +
      '<section class="ks-card ks-dyn">' +
        '<div class="ks-sec-h"><h3>Dinamika</h3>' +
          '<div class="ks-seg" role="tablist">' +
            '<button data-seg="kun">Kunlik</button><button data-seg="hafta">Haftalik</button><button data-seg="oy">Oylik</button><button data-seg="yil">Yillik</button><i class="ks-seg-ind"></i>' +
          '</div></div>' +
        '<div class="ks-dnav" id="ksDnav"><button type="button" data-dsil="-1" aria-label="Oldingi">‹</button><b id="ksDnom"></b><button type="button" data-dsil="1" aria-label="Keyingi">›</button><span id="ksDjami"></span></div>' +
        '<div id="ksChart" class="ks-chart"></div>' +
        '<div id="ksJad" class="ks-jad"></div>' +
      '</section>' +
      '<section class="ks-card ks-adm" id="ksAdmin"></section>' +
      '<section class="ks-card ks-mij">' +
        '<div class="ks-sec-h"><h3>Mijozlar: oyiga to‘lov va intizom</h3>' +
          '<div class="ks-mij-ctl"><input id="ksQidir" type="search" placeholder="Ism, raqam yoki shartnoma…">' +
          '<select id="ksTartib"><option value="oylik">Oylik to‘lov ↓</option><option value="intizom">Intizom ↑ (yomonlar oldin)</option><option value="qarz">Qarz ↓</option><option value="kech">Kechikkan ↓</option><option value="yangi">Yangi oldin</option></select></div></div>' +
        '<div id="ksMijoz"></div>' +
      '</section>' +
      (sup ? '<section class="ks-card ks-pdf">' +
        '<div class="ks-sec-h"><h3>Bank uslubidagi PDF hisobotlar</h3><span class="ks-muted">Avtomatik 23:55 da: har kuni — kunlik · 7, 14, 21, 28-kun — haftalik · oy oxiri — oylik · 31-dekabr — yillik</span></div>' +
        '<div class="ks-pdf-g">' +
          ['kun','hafta','oy','yil'].map(t => '<div class="ks-pdf-i"><b>' + ({kun:'Kunlik',hafta:'Haftalik',oy:'Oylik',yil:'Yillik'})[t] + '</b><span>' + ({kun:'Bugungi kreditlar, to‘lovlar va oy boshidan jami', hafta:'Oy ichidagi joriy hafta (1–7, 8–14 …)', oy:'Oyning 1-kunidan, o‘sish va maqsad', yil:'1-yanvardan, oylar kesimida'})[t] + '</span>' +
            '<div><button class="ks-btn" data-pdf="' + t + '" data-amal="ochish" type="button">Ko‘rish</button><button class="ks-btn ks-btn-g" data-pdf="' + t + '" data-amal="yubor" type="button">Telegramga</button></div></div>').join('') +
        '</div>' +
      '</section>' : '<p class="ks-muted" style="text-align:center">Siz kiritgan shartnomalar bo‘yicha statistika. Umumiy PDF hisobotlar — bosh adminda.</p>') +
      '</div>';

    p.querySelectorAll('[data-dsil]').forEach(b => b.addEventListener('click', () => {
      const n = Number(b.dataset.dsil);
      S.tanla = S.seg === 'oy' ? KS.yilQosh(S.tanla, n) : KS.oyQosh(S.tanla, n);
      if(S.tanla > Date.now()) S.tanla = Date.now();
      dinamika();
    }));
    p.querySelectorAll('.ks-seg button').forEach(b => b.addEventListener('click', () => { S.seg = b.dataset.seg; try{ localStorage.setItem('ks_seg', S.seg); }catch(e){} dinamika(); }));
    $('#ksYangila', p).addEventListener('click', () => yukla(true));
    $('#ksQidir', p).addEventListener('input', (e) => { S.qidir = e.target.value; mijozlar(); });
    $('#ksTartib', p).addEventListener('change', (e) => { S.tartib = e.target.value; mijozlar(); });
    const saq = $('#ksSaqla', p);
    if(saq) saq.addEventListener('click', async () => {
      const kurs = Number($('#ksKurs').value), maqsad = Number($('#ksMaqsad').value);
      saq.disabled = true;
      try{ const d = await khCall('sozlamaSaqla', { kurs, maqsad }); S.kurs = d.kurs; S.maqsad = d.maqsad; toast('Saqlandi', 'ok'); chiz(); }
      catch(e){ toast(e.message, 'err'); }
      saq.disabled = false;
    });
    p.querySelectorAll('[data-pdf]').forEach(b => b.addEventListener('click', () => pdf(b)));
    /* kun / hafta / oy bosilsa — batafsil */
    const och = (e) => { const c = e.target.closest('#ksMijoz tr[data-cid]'); if(c){ const m = modalOl(); m.dataset.dan = ''; return mijozOyna(c.dataset.cid, false); }
      const el = e.target.closest('#ksChart [data-dan], #ksJad tr[data-dan], .ks-kpi[data-dan]'); if(el) batafsil(el.dataset.dan, el.dataset.gacha); };
    p.addEventListener('click', och);
    p.addEventListener('keydown', (e) => { if(e.key === 'Enter') och(e); });
    return p;
  }

  async function pdf(b){
    const tur = b.dataset.pdf;
    if(b.dataset.amal === 'ochish'){
      const w = window.open('', '_blank');
      try{ if(w) w.document.write('<!doctype html><meta charset="utf-8"><title>VIP RAQAMLAR</title><link rel="icon" href="/assets/logo-circle.png"><body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#0B1224;color:#C9D4E6;font:600 15px system-ui,sans-serif">⏳ Hisobot tayyorlanmoqda…</body>'); }catch(e){}
      b.classList.add('ks-load');
      try{ const d = await khCall('havola', { tur }); if(w) w.location.href = d.url; else location.href = d.url; }
      catch(e){ if(w) w.close(); toast(e.message, 'err'); }
      b.classList.remove('ks-load');
      return;
    }
    b.classList.add('ks-load'); b.disabled = true;
    try{ await khCall('yubor', { tur }); toast('PDF admin Telegramga yuborildi', 'ok'); }
    catch(e){ toast(e.message, 'err'); }
    b.classList.remove('ks-load'); b.disabled = false;
  }

  /* panel.js dagi ro'yxat (filtrsiz bo'lsa) — qayta so'rovsiz */
  function keshRoyxat(){
    try{
      if(typeof creditFilterUid !== 'undefined' && creditFilterUid) return [];
      return (typeof currentCreditContracts !== 'undefined' && Array.isArray(currentCreditContracts)) ? currentCreditContracts : [];
    }catch(e){ return []; }
  }
  /* ---------- yuklash ---------- */
  async function yukla(majburiy){
    const p = skelet(); if(!p || S.band) return;
    S.band = true;
    p.classList.add('ks-yuk');
    try{
      const [l, s] = await Promise.all([
        (!majburiy && keshRoyxat().length)
          ? Promise.resolve({ contracts: keshRoyxat() })
          : (typeof creCall === 'function' ? creCall('list', {}) : Promise.reject(new Error('Kredit moduli yuklanmadi'))),
        khCall('sozlama').catch(() => null)
      ]);
      S.contracts = (l && l.contracts) || [];
      if(s){ S.kurs = s.kurs; S.maqsad = s.maqsad; }
      S.yuklandi = true;
      chiz();
    }catch(e){
      $('#ksVaqt').innerHTML = '<span class="ks-xato">Yuklanmadi: ' + esc(e.message) + '</span>';
    }
    S.band = false;
    p.classList.remove('ks-yuk');
  }

  /* ---------- chizish ---------- */
  function chiz(){
    const now = Date.now(), o = { now, kurs: S.kurs, maqsad: S.maqsad };
    const k = $('#ksKurs'), m = $('#ksMaqsad');
    if(k && document.activeElement !== k) k.value = S.kurs;
    if(m && document.activeElement !== m) m.value = S.maqsad;
    const d = new Date(now + KS.TZ);
    $('#ksVaqt').textContent = S.contracts.length + ' ta shartnoma · ' + p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()) + ' holatiga · $1 = ' + son(S.kurs) + ' so‘m';
    maqsadBlok(o); kpilar(o); undiruvBlok(o); parBlok(o); adminBlok(o); dinamika(); mijozlar();
    if(typeof window.__ksJonlantir === 'function') window.__ksJonlantir();
  }

  function maqsadBlok(o){
    const oy = KS.oylar(S.contracts, 12, o), j = oy.joriy, mq = S.maqsad;
    const bajar = j.bajarildi == null ? 0 : j.bajarildi;
    const pr = Math.max(0, Math.min(1, bajar / 100));
    const R = 54, L = 2 * Math.PI * R;
    const holat = j.prognozOsish == null ? 'neytral' : (j.prognozOsish >= mq ? 'yaxshi' : (j.prognozOsish >= 0 ? 'orta' : 'yomon'));
    const birlik = j.prognoz - j.oldingi;
    const oxirgi = oy.oylar.filter(x => !x.joriy).slice(-1)[0];
    $('#ksGoal').className = 'ks-goal ks-card ks-h-' + holat;
    $('#ksGoal').innerHTML =
      '<div class="ks-ring"><svg viewBox="0 0 128 128"><circle cx="64" cy="64" r="' + R + '" class="ks-ring-bg"/>' +
        '<circle cx="64" cy="64" r="' + R + '" class="ks-ring-fg" style="stroke-dasharray:' + L.toFixed(1) + ';stroke-dashoffset:' + L.toFixed(1) + '" data-off="' + (L * (1 - pr)).toFixed(1) + '"/></svg>' +
        '<div class="ks-ring-c"><b>' + (j.bajarildi == null ? '—' : Math.round(bajar) + '%') + '</b><span>maqsaddan</span></div></div>' +
      '<div class="ks-goal-m">' +
        '<div class="ks-eyebrow"><i></i>Oylik maqsad: har oy kamida +' + mq + '%</div>' +
        '<div class="ks-goal-big"><span>Shu oy prognozi</span><b class="ks-osish ks-' + holat + '">' + foiz(j.prognozOsish) + '</b>' +
          '<em>' + (j.prognozOsish == null ? 'o‘tgan oy ma‘lumoti yo‘q' : (j.prognozOsish >= mq ? 'maqsad bajarilmoqda ✓' : 'maqsaddan ' + (mq - j.prognozOsish).toFixed(1) + ' p.p. kam')) + '</em></div>' +
        '<div class="ks-goal-g">' +
          '<div><span>Shu oy tushumi</span><b>' + qisqa(j.tushum) + '</b><small>so‘m</small></div>' +
          '<div><span>O‘tgan oy</span><b>' + qisqa(j.oldingi) + '</b><small>so‘m</small></div>' +
          '<div><span>Maqsad (+' + mq + '%)</span><b>' + qisqa(j.maqsad) + '</b><small>so‘m</small></div>' +
          '<div><span>Oy oxiri prognozi</span><b>' + qisqa(j.prognoz) + '</b><small>' + j.qolganKun + ' kun qoldi</small></div>' +
          '<div><span>O‘zgarish birligi</span><b class="' + (birlik >= 0 ? 'ks-plus' : 'ks-minus') + '">' + (birlik >= 0 ? '+' : '−') + qisqa(Math.abs(birlik)) + '</b><small>prognoz − o‘tgan oy</small></div>' +
          '<div><span>Kuniga kerak</span><b>' + qisqa(j.kerakKunlik) + '</b><small>maqsadga yetish uchun</small></div>' +
        '</div>' +
        '<div class="ks-goal-f">' +
          '<span>O‘rtacha oylik o‘sish: <b class="' + ((oy.ortachaOsish || 0) >= mq ? 'ks-plus' : '') + '">' + foiz(oy.ortachaOsish) + '</b></span>' +
          (oxirgi && oxirgi.osishFoiz != null ? '<span>' + oyNomi(oxirgi.oy) + ': <b class="' + (oxirgi.osishFoiz >= 0 ? 'ks-plus' : 'ks-minus') + '">' + foiz(oxirgi.osishFoiz) + '</b> (' + (oxirgi.osishBirlik >= 0 ? '+' : '−') + qisqa(Math.abs(oxirgi.osishBirlik)) + ')</span>' : '') +
          '<span>Berilgan kredit prognozi: <b>' + qisqa(j.prognozBerilgan) + '</b></span>' +
        '</div>' +
      '</div>';
    requestAnimationFrame(() => requestAnimationFrame(() => { const c = $('#ksGoal .ks-ring-fg'); if(c) c.style.strokeDashoffset = c.dataset.off; }));
  }

  function kpilar(o){
    const now = o.now, kb = KS.kunBoshi(now);
    const bugun = KS.davr(S.contracts, kb, kb + KS.KUN, o);
    const oh = KS.oyHaftasi(now);   /* V275: oy ichidagi hafta (har oy 0 dan) */
    const hafta = KS.davr(S.contracts, oh.dan, oh.gacha, o);
    const oy = KS.davr(S.contracts, KS.oyBoshi(now), KS.oyQosh(now, 1), o);
    const pf = KS.portfel(S.contracts, o);
    const K = [
      { l:'Bugungi tushum', v: pul(bugun.tushum), s: bugun.tush.length + ' ta to‘lov · ' + bugun.yangi.length + ' ta yangi kredit', c:'g', ic:'M4 17l5-5 4 4 7-7M14 9h6v6', dd:[kb, kb + KS.KUN] },
      { l:'Shu hafta tushumi', v: pul(hafta.tushum), s: oh.n + '-hafta (' + sana(oh.dan) + '–' + sana(oh.gacha - 1) + ') · kuniga ' + pulMatn(hafta.ortachaKunlik), c:'b', ic:'M3 6h18M3 12h18M3 18h12', dd:[oh.dan, oh.gacha] },
      { l:'Shu oy tushumi', v: pul(oy.tushum), s: oyNomi(KS.oyKalit(now)) + ' 1-kunidan · kuniga ' + pulMatn(oy.ortachaKunlik), c:'v', ic:'M4 20V10M10 20V4M16 20v-7M22 20H2', dd:[KS.oyBoshi(now), KS.oyQosh(now, 1)] },
      { l:'Oyiga kutilayotgan oqim', v: pul(pf.oqim), s: 'barcha faol shartnomalar bo‘yicha', c:'b', ic:'M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6' },
      { l:'Mijoz o‘rtacha oyiga', v: pul({ UZS: pf.faolSoni ? pf.oqimEkv / pf.faolSoni : 0, USD: 0 }), s: 'bitta faol mijoz bizga beradi', c:'v', ic:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0' },
      { l:'Faol mijozlar', v: '<span class="kpi-n">' + pf.faolSoni + '</span>', s: 'jami ' + pf.jamiSoni + ' ta shartnoma', c:'g', ic:'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8' },
      { l:'Qolgan qarz', v: pul(pf.qarz), s: 'faol shartnomalar bo‘yicha', c:'a', ic:'M3 7h18v13H3zM16 3H8l-1 4h10z' },
      { l:'Muddati o‘tgan', v: pul(pf.kech), s: 'kechikkan to‘lovlar', c: (pf.kech.UZS || pf.kech.USD) ? 'r' : 'g', ic:'M12 8v5M12 16.5h.01M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z' }
    ];
    $('#ksKpi').innerHTML = K.map((x, i) =>
      '<div class="ks-kpi ks-c-' + x.c + (x.dd ? ' ks-bos" tabindex="0" role="button" data-dan="' + x.dd[0] + '" data-gacha="' + x.dd[1] : '') + '" style="--i:' + i + '"><div class="ks-kpi-h"><span class="ks-ic"><svg viewBox="0 0 24 24"><path d="' + x.ic + '"/></svg></span><span class="ks-kpi-l">' + x.l + '</span></div>' +
      '<div class="ks-kpi-v">' + x.v + '</div><div class="ks-kpi-s">' + esc(x.s) + '</div>' + (x.dd ? '<span class="ks-kpi-go">Kim to‘ladi ›</span>' : '') + '</div>').join('');
  }

  function undiruvBlok(o){
    const now = o.now, u = KS.undiruv(S.contracts, KS.oyBoshi(now), KS.oyQosh(now, 1), o);
    const ij = KS.mijozIntizom(S.contracts, o);
    const kerakO = ij.length ? ij.reduce((a, x) => a + (x.usd ? x.oylik * S.kurs : x.oylik), 0) / ij.length : 0;
    const amalO = ij.length ? ij.reduce((a, x) => a + (x.usd ? x.ortachaTolov * S.kurs : x.ortachaTolov), 0) / ij.length : 0;
    const f = u.foiz == null ? 0 : u.foiz, rang = u.foiz == null ? '' : (f >= 90 ? 'g' : f >= 70 ? 'a' : 'r');
    const oyPr = u.oyigaEkv > 0 ? Math.min(100, u.oyigaTolandiEkv / u.oyigaEkv * 100) : 0;
    const yaxshi = ij.filter(x => x.intizom >= 99.5).length, kech = ij.filter(x => x.kechSoni > 0).length;
    $('#ksUnd').innerHTML =
      '<div class="ks-sec-h"><h3>To‘lov intizomi — ' + oyNomi(KS.oyKalit(now)) + '</h3><span class="ks-badge ks-c-' + rang + '">Undiruv ' + (u.foiz == null ? '—' : f.toFixed(1) + '%') + '</span></div>' +
      '<div class="ks-und-g">' +
        '<div class="ks-und-i"><span>Oyiga to‘lanishi kerak</span><b>' + pul(u.oyiga) + '</b>' +
          '<div class="ks-bar"><i style="--w:' + oyPr.toFixed(1) + '%"></i></div><small>' + oyPr.toFixed(0) + '% yig‘ildi · ' + pulMatn(u.oyigaTolandi) + '</small></div>' +
        '<div class="ks-und-i"><span>Bugungacha kerak edi → to‘landi</span><b>' + pul(u.tolandi) + '</b>' +
          '<div class="ks-bar ks-bar-' + rang + '"><i style="--w:' + Math.min(100, f).toFixed(1) + '%"></i></div><small>' + pulMatn(u.kerak) + ' dan · ' + u.tolandiSoni + '/' + u.kerakSoni + ' ta to‘lov</small></div>' +
        '<div class="ks-und-i"><span>Bitta mijoz o‘rtacha</span><b>' + qisqa(amalO) + ' <small>/ ' + qisqa(kerakO) + ' so‘m</small></b>' +
          '<div class="ks-bar"><i style="--w:' + (kerakO > 0 ? Math.min(100, amalO / kerakO * 100) : 0).toFixed(1) + '%"></i></div><small>to‘lashi kerak ' + qisqa(kerakO) + ' — amalda oyiga ' + qisqa(amalO) + ' to‘lab kelmoqda</small></div>' +
        '<div class="ks-und-i"><span>Mijozlar holati</span><b><span class="ks-plus">' + yaxshi + '</span> <small>o‘z vaqtida</small> · <span class="ks-minus">' + kech + '</span> <small>kechikkan</small></b>' +
          '<div class="ks-bar ks-bar-g"><i style="--w:' + (ij.length ? yaxshi / ij.length * 100 : 0).toFixed(1) + '%"></i></div><small>' + ij.length + ' ta faol mijoz</small></div>' +
      '</div>';
  }

  /* ---------- dinamika: kunlik / haftalik / oylik ---------- */
  function dinamika(){
    const p = $('#paneKreditstat'); if(!p || !S.yuklandi) return;
    p.querySelectorAll('.ks-seg button').forEach((b, i) => { const on = b.dataset.seg === S.seg; b.classList.toggle('on', on); if(on) p.querySelector('.ks-seg').style.setProperty('--x', i); });
    const now = Date.now(), o = { now, kurs: S.kurs, maqsad: S.maqsad };
    /* V275: HAR OY 0 DAN — kunlar va haftalar tanlangan oy ichida, oylar
       tanlangan yil ichida, yillar alohida (har yil 0 dan) */
    if(!(S.tanla <= now)) S.tanla = now;
    const t = S.tanla;
    let qator = [], nom = '', keyingiBor = false;
    const ozgar = (x) => ({ t: x.tushum, b: x.berilgan, n: x.yangiSoni, e: x.tushumEkv, os: x.joriy ? null : x.osishFoiz, osHaqiqiy: x.osishFoiz, bir: x.osishBirlik, j: x.joriy, dan: x.dan, gacha: x.gacha });
    if(S.seg === 'kun'){
      const kunlar = []; for(let d = KS.oyBoshi(t); d < KS.oyQosh(t, 1) && d <= now; d += KS.KUN) kunlar.push({ dan: d, gacha: d + KS.KUN });
      qator = KS.seriya(S.contracts, kunlar, o).map((x, i) => Object.assign(ozgar(x), { l: sana(x.dan), os: i ? x.osishFoiz : null, bir: i ? x.osishBirlik : null }));
      nom = oyNomi(KS.oyKalit(t)); keyingiBor = KS.oyQosh(t, 1) <= now;
    } else if(S.seg === 'hafta'){
      const h = KS.oyHaftalari(t).filter(x => x.dan <= now);
      qator = KS.seriya(S.contracts, h, o).map((x, i) => Object.assign(ozgar(x), { l: x.n + '-hafta', lt: x.n + '-hafta (' + sana(x.dan) + '–' + sana(x.gacha - 1) + ')', os: i && !x.joriy ? x.osishFoiz : null, bir: i ? x.osishBirlik : null }));
      nom = oyNomi(KS.oyKalit(t)); keyingiBor = KS.oyQosh(t, 1) <= now;
    } else if(S.seg === 'oy'){
      qator = KS.yilOylari(S.contracts, t, o).map(x => Object.assign(ozgar(x), { l: oyNomi(x.oy, true), lt: oyNomi(x.oy) }));
      nom = KS.yilKalit(t) + '-yil'; keyingiBor = KS.yilQosh(t, 1) <= now;
    } else {
      qator = KS.yillar(S.contracts, o).map(x => Object.assign(ozgar(x), { l: x.yil, lt: x.yil + '-yil' }));
      nom = 'Barcha yillar';
    }
    const dn = $('#ksDnav'); dn.classList.toggle('yil', S.seg === 'yil');
    $('#ksDnom').textContent = nom;
    dn.querySelector('[data-dsil="1"]').disabled = !keyingiBor;
    const jT = { UZS: 0, USD: 0 }; qator.forEach(x => { jT.UZS += x.t.UZS; jT.USD += x.t.USD; });
    $('#ksDjami').innerHTML = (S.seg === 'yil' ? 'Jami' : nom + ' — 0 dan') + ': <b>' + pulMatn(jT) + '</b>';
    const max = Math.max(1, ...qator.map(x => x.e));
    const mq = S.maqsad;
    const ort = qator.reduce((a, x) => a + x.e, 0) / (qator.length || 1);
    const yi = Number((100 - ort / max * 100).toFixed(1));
    $('#ksChart').innerHTML =
      '<div class="ks-ch-y"><span>' + qisqa(max) + '</span><span>' + qisqa(max / 2) + '</span><span>0</span></div>' +
      '<div class="ks-ch-b' + (qator.length > 16 ? ' zich' : '') + '" style="--n:' + qator.length + '">' +
        '<div class="ks-ch-avg" style="top:calc((100% - 22px) * ' + (yi/1 || 0) / 100 + ')"><span>o‘rtacha ' + qisqa(ort) + '</span></div>' +
        qator.map((x, i) => '<div class="ks-ch-c' + (x.j ? ' j' : '') + '" style="--i:' + i + '" tabindex="0" role="button" data-dan="' + x.dan + '" data-gacha="' + x.gacha + '">' +
          '<i class="ks-ch-bar ' + (x.os == null ? '' : x.os >= mq ? 'g' : x.os >= 0 ? 'a' : 'r') + '" style="--h:' + (x.e / max * 100).toFixed(2) + '%"></i>' +
          '<em>' + esc(x.l) + '</em>' +
          '<div class="ks-tip"><b>' + esc(x.lt || x.l) + '</b>' + pulMatn(x.t) + '<br>o‘sish: ' + foiz(x.os) + '<br>yangi: ' + x.n + ' ta<br><u>batafsil — bosing</u></div></div>').join('') +
      '</div>';
    requestAnimationFrame(() => requestAnimationFrame(() => $('#ksChart').classList.add('on')));
    $('#ksChart').classList.remove('on');
    const qr = qator.slice().reverse();
    const jamiT = { UZS: 0, USD: 0 }, jamiB = { UZS: 0, USD: 0 }; let jn = 0;
    qator.forEach(x => { jamiT.UZS += x.t.UZS; jamiT.USD += x.t.USD; jamiB.UZS += x.b.UZS; jamiB.USD += x.b.USD; jn += x.n; });
    const sarl = ({ kun:'Sana', hafta:'Hafta', oy:'Oy', yil:'Yil' })[S.seg];
    $('#ksJad').innerHTML =
      '<div class="ks-tbl-w"><table class="ks-tbl"><thead><tr><th>' + sarl + '</th><th class="r">Yangi kredit</th><th class="r">Berilgan</th><th class="r">Tushum</th><th class="r">O‘sish</th><th class="r">O‘zgarish birligi</th>' + (S.seg === 'oy' ? '<th>Maqsad +' + mq + '%</th>' : '') + '</tr></thead><tbody>' +
      qr.map(x => '<tr class="ks-bos' + (x.j ? ' j' : '') + '" tabindex="0" data-dan="' + x.dan + '" data-gacha="' + x.gacha + '"><td><b>' + esc(x.lt || x.l) + '</b>' + (x.j ? ' <span class="ks-jtag">joriy</span>' : '') + '<span class="ks-ochq">Batafsil ›</span></td><td class="r">' + (x.n || '—') + '</td><td class="r">' + ((x.b.UZS || x.b.USD) ? pulMatn(x.b) : '—') + '</td><td class="r ks-plus">' + ((x.t.UZS || x.t.USD) ? pulMatn(x.t) : '—') + '</td>' +
        '<td class="r"><span class="ks-chip ' + (x.os == null ? '' : x.os >= mq ? 'g' : x.os >= 0 ? 'a' : 'r') + '">' + foiz(x.os) + '</span></td>' +
        '<td class="r ' + (x.bir == null ? '' : x.bir >= 0 ? 'ks-plus' : 'ks-minus') + '">' + (x.bir == null ? '—' : (x.bir >= 0 ? '+' : '−') + son(Math.abs(x.bir))) + '</td>' +
        (S.seg === 'oy' ? '<td>' + (x.os == null ? '<span class="ks-muted">—</span>' : '<div class="ks-mini"><i style="--w:' + Math.max(0, Math.min(100, x.os / mq * 100)).toFixed(0) + '%"></i></div>') + '</td>' : '') + '</tr>').join('') +
      '</tbody><tfoot><tr><td>JAMI</td><td class="r">' + jn + '</td><td class="r">' + pulMatn(jamiB) + '</td><td class="r">' + pulMatn(jamiT) + '</td><td></td><td></td>' + (S.seg === 'oy' ? '<td></td>' : '') + '</tr></tfoot></table></div>' +
      '<p class="ks-izoh"><b>Kun, hafta yoki oyni bosing</b> — o‘sha davrda kim qancha to‘lagani va kim kredit olgani to‘liq chiqadi. Barcha summalar so‘mda: dollar shartnomalar $1 = ' + son(S.kurs) + ' so‘m bo‘yicha qo‘shilgan. Rang: <span class="ks-chip g">yashil</span> maqsad bajarildi · <span class="ks-chip a">sariq</span> o‘sish bor · <span class="ks-chip r">qizil</span> pasayish.</p>';
    belgila($('#ksJad'));
  }

  /* ---------- BATAFSIL: davr bo'yicha kim to'ladi, kim kredit oldi ---------- */
  /* davr turi: kun | hafta (oy ichidagi) | oy | yil */
  function davrTuri(dan, gacha){
    const kun = Math.round((gacha - dan) / KS.KUN);
    if(kun <= 1) return 'kun';
    if(KS.yilBoshi(dan) === dan && kun >= 365) return 'yil';
    if(KS.oyBoshi(dan) === dan && gacha === KS.oyQosh(dan, 1)) return 'oy';
    return 'hafta';
  }
  function davrNomi(dan, gacha){
    const tur = davrTuri(dan, gacha);
    if(tur === 'kun'){ const d = new Date(dan + KS.TZ); return p2(d.getUTCDate()) + '.' + p2(d.getUTCMonth() + 1) + '.' + d.getUTCFullYear(); }
    if(tur === 'oy') return oyNomi(KS.oyKalit(dan));
    if(tur === 'yil') return KS.yilKalit(dan) + '-yil';
    const h = KS.oyHaftasi(dan);
    return (h ? h.n + '-hafta · ' : '') + sana(dan) + '–' + sana(gacha - 1) + '.' + KS.yilKalit(dan);
  }
  function siljit(dan, gacha, n){
    const tur = davrTuri(dan, gacha);
    if(tur === 'kun') return [dan + n * KS.KUN, gacha + n * KS.KUN];
    if(tur === 'oy'){ const a = KS.oyQosh(dan, n); return [a, KS.oyQosh(a, 1)]; }
    if(tur === 'yil'){ const a = KS.yilQosh(dan, n); return [a, KS.yilQosh(a, 1)]; }
    const h = n < 0 ? KS.oldingiOyHaftasi(dan) : KS.oyHaftasi(gacha);
    return [h.dan, h.gacha];
  }
  const sanaVaqt = (ts) => { const x = new Date(Number(ts) + KS.TZ); return p2(x.getUTCDate()) + '.' + p2(x.getUTCMonth() + 1) + '.' + x.getUTCFullYear() + ' ' + p2(x.getUTCHours()) + ':' + p2(x.getUTCMinutes()); };
  const sanaT = (ts) => { const x = new Date(Number(ts) + KS.TZ); return p2(x.getUTCDate()) + '.' + p2(x.getUTCMonth() + 1) + '.' + x.getUTCFullYear(); };
  function modalOl(){
    let m = $('#ksModal');
    if(m) return m;
    m = document.createElement('div'); m.id = 'ksModal'; m.className = 'ks-modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
    document.body.appendChild(m);
    m.addEventListener('click', (e) => {
      if(e.target === m || e.target.closest('[data-yop]')) return yop();
      if(e.target.closest('[data-qayt]')) return batafsil(m.dataset.dan, m.dataset.gacha);
      const s = e.target.closest('[data-sil]'); if(s){ const [a, b] = siljit(Number(m.dataset.dan), Number(m.dataset.gacha), Number(s.dataset.sil)); return batafsil(a, b); }
      const t = e.target.closest('[data-ktab]'); if(t){ m.querySelectorAll('[data-ktab]').forEach(x => x.classList.toggle('on', x === t)); m.querySelectorAll('[data-kpane]').forEach(x => x.hidden = x.dataset.kpane !== t.dataset.ktab); return; }
      const c = e.target.closest('tr[data-cid]'); if(c && m.dataset.rejim === 'davr') return mijozOyna(c.dataset.cid, true);
    });
    m.addEventListener('input', (e) => { if(e.target.id !== 'ksMq') return; const q = e.target.value.toLowerCase().replace(/\s+/g, '');
      m.querySelectorAll('.ks-m-list tbody tr').forEach(tr => { tr.hidden = q && !tr.textContent.toLowerCase().replace(/\s+/g, '').includes(q); }); });
    document.addEventListener('keydown', (e) => { if(e.key === 'Escape' && m.classList.contains('on')) yop(); });
    return m;
  }
  function modalOch(m){ belgila(m); if(!m.classList.contains('on')){ document.documentElement.classList.add('ks-modal-ochiq'); requestAnimationFrame(() => m.classList.add('on')); } }

  /* ---------- MIJOZ: har bir oy — muddati, holati, QACHON to'lagani ---------- */
  function mijozOyna(cid, davrdan){
    const d = S.contracts.find(c => (c.contractId || c.id) === cid || c.id === cid);
    if(!d) return;
    const now = Date.now(), sh = KS.shartnoma(d, now), m = modalOl();
    const pays = (Array.isArray(d.payments) ? d.payments : []).slice().sort((a, b) => a.month - b.month);
    const v = (n) => son(sh.usd ? n * S.kurs : n) + ' so‘m' + (sh.usd ? ' <small class="ks-usd-n">(' + son(n) + ' $)</small>' : '');
    const pulB = (n) => pul(sh.usd ? { UZS: 0, USD: n } : { UZS: n, USD: 0 });
    const tolanganlar = pays.filter(p => p.status === 'paid');
    const oxirgi = tolanganlar.map(p => KS.vaqt(p.paidAt)).filter(Boolean).sort((a, b) => b - a)[0];
    const keyingi = pays.find(p => p.status !== 'paid');
    const ij = KS.mijozIntizom([d], { now })[0];
    const qatorlar = pays.map(p => {
      const due = KS.vaqt(p.dueDate), paid = p.status === 'paid', pa = KS.vaqt(p.paidAt);
      let holat, cls;
      if(paid){
        const fark = pa && due ? Math.round((KS.kunBoshi(pa) - KS.kunBoshi(due)) / KS.KUN) : 0;
        holat = fark > 0 ? 'To‘landi · ' + fark + ' kun kech' : (fark < 0 ? 'To‘landi · ' + (-fark) + ' kun oldin' : 'To‘landi · o‘z vaqtida'); cls = fark > 0 ? 'a' : 'g';
      } else if(due && due < now){ holat = 'Kechikmoqda · ' + Math.max(1, Math.round((KS.kunBoshi(now) - KS.kunBoshi(due)) / KS.KUN)) + ' kun'; cls = 'r'; }
      else { holat = 'Kutilmoqda'; cls = ''; }
      return '<tr><td><b>' + p.month + '-oy</b>' + (p.month === 1 ? '<small>boshlang‘ich to‘lov</small>' : '') + '</td><td>' + (due ? sanaT(due) : '—') + '</td>' +
        '<td><span class="ks-chip ks-holat ' + cls + '">' + holat + '</span></td><td>' + (paid && pa ? '<b>' + sanaVaqt(pa) + '</b> <button type="button" class="kv-b" data-kv-id="' + esc(d.id) + '" data-kv-oy="' + p.month + '" title="Kvitansiya (PDF)">🧾 Kvitansiya</button>' : '<span class="ks-muted">—</span>') + '</td>' +
        '<td class="r"><b class="' + (paid ? 'ks-plus' : '') + '">' + v(KS.summa(p, d)) + '</b></td></tr>';
    }).join('');
    m.dataset.rejim = 'mijoz';
    m.innerHTML =
      '<div class="ks-m-box">' +
        '<div class="ks-m-h">' +
          (davrdan && m.dataset.dan ? '<button class="ks-m-nav" data-qayt type="button" aria-label="Orqaga">‹</button>' : '<span class="ks-m-bo"></span>') +
          '<div class="ks-m-t"><span>Mijoz · ' + esc(sh.contractId) + '</span><b>' + esc(sh.ism || '—') + '</b></div>' +
          '<button class="ks-m-x" data-yop type="button" aria-label="Yopish">✕</button>' +
        '</div>' +
        '<div class="ks-m-info">' +
          '<span>Raqam: <b>' + esc(sh.raqam || '—') + '</b></span>' + (sh.tel ? '<span>Tel: <b>' + esc(sh.tel) + '</b></span>' : '') +
          '<span>Kredit berilgan: <b>' + (sh.berilgan ? sanaT(sh.berilgan) : '—') + '</b></span><span>Muddat: <b>' + sh.oy + ' oy</b></span>' +
          '<span>Oxirgi to‘lov: <b>' + (oxirgi ? sanaVaqt(oxirgi) : '—') + '</b></span>' +
          (keyingi ? '<span>Keyingi to‘lov: <b>' + sanaT(KS.vaqt(keyingi.dueDate)) + '</b></span>' : '<span class="ks-plus"><b>To‘liq yopilgan ✓</b></span>') +
        '</div>' +
        '<div class="ks-m-sum">' +
          '<div class="ks-c-b"><span>Jami summa</span><b>' + pulB(sh.jami) + '</b><small>oyiga ' + son(sh.usd ? sh.oylik * S.kurs : sh.oylik) + ' so‘m</small></div>' +
          '<div class="ks-c-g"><span>To‘langan</span><b>' + pulB(sh.tolangan) + '</b><small>' + tolanganlar.length + ' / ' + pays.length + ' oy to‘langan</small></div>' +
          '<div class="' + (sh.kechSoni ? 'ks-c-r' : 'ks-c-v') + '"><span>Qolgan qarz</span><b>' + pulB(sh.qarz) + '</b><small>' + (sh.kechSoni ? sh.kechSoni + ' ta to‘lov kechikmoqda' : 'intizom ' + Math.round(ij ? ij.intizom : 100) + '%') + '</small></div>' +
        '</div>' +
        '<div class="ks-m-body"><table class="ks-tbl ks-m-list"><thead><tr><th>Oy</th><th>To‘lov muddati</th><th>Holat</th><th>To‘langan sana</th><th class="r">Summa</th></tr></thead><tbody>' + qatorlar + '</tbody></table></div>' +
      '</div>';
    modalOch(m);
  }

  function batafsil(dan, gacha){
    dan = Number(dan); gacha = Number(gacha);
    const now = Date.now(), d = KS.davr(S.contracts, dan, gacha, { now, kurs: S.kurs });
    const birKun = Math.round((gacha - dan) / KS.KUN) <= 1;
    /* bir mijoz bir necha marta to'lagan bo'lsa — jamlab ham ko'rsatamiz */
    const odam = new Map();
    d.tush.forEach(t => { const k = t.contractId; const o = odam.get(k) || { ism: t.ism, raqam: t.raqam, contractId: k, usd: t.usd, summa: 0, soni: 0, oylar: [] };
      o.summa += t.summa; o.soni++; o.oylar.push(t.oy); odam.set(k, o); });
    const vaqt = (ts) => sanaVaqt(ts);
    const v = (usd, n) => son(usd ? n * S.kurs : n) + ' so‘m' + (usd ? ' <small class="ks-usd-n">(' + son(n) + ' $)</small>' : '');
    const m = modalOl();
    m.dataset.dan = dan; m.dataset.gacha = gacha; m.dataset.rejim = 'davr';
    const keyingiYoq = gacha > now;
    const tolovJ = d.tush.slice().sort((a, b) => b.ts - a.ts);
    const odamJ = Array.from(odam.values()).sort((a, b) => (b.usd ? b.summa * S.kurs : b.summa) - (a.usd ? a.summa * S.kurs : a.summa));
    const oldTab = (m.querySelector('[data-ktab].on') || {}).dataset ? m.querySelector('[data-ktab].on').dataset.ktab : 'tolov';
    m.innerHTML =
      '<div class="ks-m-box">' +
        '<div class="ks-m-h">' +
          '<button class="ks-m-nav" data-sil="-1" type="button" aria-label="Oldingi">‹</button>' +
          '<div class="ks-m-t"><span>' + ({ kun:'Kunlik', hafta:'Haftalik', oy:'Oylik', yil:'Yillik' })[davrTuri(dan, gacha)] + ' hisobot</span><b>' + esc(davrNomi(dan, gacha)) + '</b></div>' +
          '<button class="ks-m-nav" data-sil="1" type="button" aria-label="Keyingi"' + (keyingiYoq ? ' disabled' : '') + '>›</button>' +
          '<button class="ks-m-x" data-yop type="button" aria-label="Yopish">✕</button>' +
        '</div>' +
        '<div class="ks-m-sum">' +
          '<div class="ks-c-g"><span>Tushum</span><b>' + pul(d.tushum) + '</b><small>' + d.tush.length + ' ta to‘lov · ' + odam.size + ' ta mijoz</small></div>' +
          '<div class="ks-c-b"><span>Berilgan kredit</span><b>' + pul(d.berilgan) + '</b><small>' + d.yangi.length + ' ta yangi shartnoma</small></div>' +
          (birKun ? '' : '<div class="ks-c-v"><span>O‘rtacha kunlik tushum</span><b>' + pul(d.ortachaKunlik) + '</b><small>' + d.kunSoni + ' kun bo‘yicha</small></div>') +
        '</div>' +
        '<div class="ks-m-tabs"><button data-ktab="tolov" class="' + (oldTab !== 'kredit' && oldTab !== 'odam' ? 'on' : '') + '">To‘lovlar <i>' + d.tush.length + '</i></button>' +
          '<button data-ktab="odam" class="' + (oldTab === 'odam' ? 'on' : '') + '">Mijozlar bo‘yicha <i>' + odam.size + '</i></button>' +
          '<button data-ktab="kredit" class="' + (oldTab === 'kredit' ? 'on' : '') + '">Kredit olganlar <i>' + d.yangi.length + '</i></button></div>' +
        '<input id="ksMq" class="ks-m-q" type="search" placeholder="Ism, raqam yoki shartnoma bo‘yicha qidirish…">' +
        '<div class="ks-m-body">' +
          '<div data-kpane="tolov"' + (oldTab === 'kredit' || oldTab === 'odam' ? ' hidden' : '') + '>' + (!tolovJ.length ? '<div class="ks-bosh">Bu davrda to‘lov bo‘lmagan</div>' :
            '<table class="ks-tbl ks-m-list"><thead><tr><th>Mijoz</th><th>To‘langan sana</th><th>Raqam</th><th>Oy</th><th class="r">Summa</th></tr></thead><tbody>' +
            tolovJ.map(t => '<tr class="ks-bos" data-cid="' + esc(t.contractId) + '"><td><b>' + esc(t.ism || '—') + '</b><small>' + esc(t.contractId) + '</small></td><td>' + vaqt(t.ts) + (t.oy === 1 ? ' <small>boshlang‘ich</small>' : '') + '</td><td class="ks-raq">' + esc(t.raqam) + '</td><td>' + t.oy + '-oy</td><td class="r ks-plus"><b class="ks-plus">' + v(t.usd, t.summa) + '</b></td></tr>').join('') +
            '</tbody><tfoot><tr><td>JAMI</td><td>' + d.tush.length + ' ta</td><td></td><td></td><td class="r">' + pulMatn(d.tushum) + '</td></tr></tfoot></table>') + '</div>' +
          '<div data-kpane="odam"' + (oldTab === 'odam' ? '' : ' hidden') + '>' + (!odamJ.length ? '<div class="ks-bosh">Bu davrda to‘lov bo‘lmagan</div>' :
            '<table class="ks-tbl ks-m-list"><thead><tr><th>Mijoz</th><th>Raqam</th><th>To‘lovlar</th><th class="r">Jami to‘ladi</th></tr></thead><tbody>' +
            odamJ.map(o => '<tr class="ks-bos" data-cid="' + esc(o.contractId) + '"><td><b>' + esc(o.ism || '—') + '</b><small>' + esc(o.contractId) + '</small></td><td class="ks-raq">' + esc(o.raqam) + '</td><td>' + o.soni + ' ta (' + o.oylar.sort((a, b) => a - b).join(', ') + '-oy)</td><td class="r"><b class="ks-plus">' + v(o.usd, o.summa) + '</b></td></tr>').join('') +
            '</tbody></table>') + '</div>' +
          '<div data-kpane="kredit"' + (oldTab === 'kredit' ? '' : ' hidden') + '>' + (!d.yangi.length ? '<div class="ks-bosh">Bu davrda yangi kredit berilmagan</div>' :
            '<table class="ks-tbl ks-m-list"><thead><tr><th>Mijoz</th><th>Berilgan sana</th><th>Raqam</th><th>Muddat</th><th class="r">Oylik</th><th class="r">Jami summa</th></tr></thead><tbody>' +
            d.yangi.slice().reverse().map(x => '<tr class="ks-bos" data-cid="' + esc(x.contractId) + '"><td><b>' + esc(x.ism || '—') + '</b><small>' + esc(x.contractId) + (x.tel ? ' · ' + esc(x.tel) : '') + '</small></td><td>' + vaqt(x.berilgan) + '</td><td class="ks-raq">' + esc(x.raqam) + '</td><td>' + x.oy + ' oy</td><td class="r">' + v(x.usd, x.oylik) + '</td><td class="r"><b>' + v(x.usd, x.jami) + '</b></td></tr>').join('') +
            '</tbody><tfoot><tr><td>JAMI</td><td>' + d.yangi.length + ' ta</td><td></td><td></td><td></td><td class="r">' + pulMatn(d.berilgan) + '</td></tr></tfoot></table>') + '</div>' +
        '</div>' +
      '</div>';
    modalOch(m);
  }
  function yop(){ const m = $('#ksModal'); if(!m) return; m.classList.remove('on'); document.documentElement.classList.remove('ks-modal-ochiq'); }

  /* telefon uchun: har katakka ustun nomi (CSS kartochka ko'rinishi) */
  function belgila(el){
    if(!el) return;
    el.querySelectorAll('table').forEach(t => {
      const n = Array.from(t.querySelectorAll('thead th')).map(th => th.textContent.trim());
      t.querySelectorAll('tbody tr, tfoot tr').forEach(tr => Array.from(tr.children).forEach((td, i) => td.setAttribute('data-l', n[i] || '')));
    });
  }

  /* ---------- V283: PORTFEL SIFATI (PAR) ---------- */
  function parBlok(o){
    const el = $('#ksPar'); if(!el) return;
    const p = KS.parHisob(S.contracts, o), tr = KS.parTarix(S.contracts, 6, o);
    const rang = (f) => f <= 5 ? 'g' : f <= 10 ? 'a' : 'r';
    const baho = p.par30F <= 5 ? 'Sog‘lom portfel' : p.par30F <= 10 ? 'E’tibor talab qiladi' : 'Xavfli — undiruvni kuchaytiring';
    const max = Math.max(10, ...tr.map(x => x.par30F)) * 1.15;
    const R = 46, L = 2 * Math.PI * R, ulush = Math.min(1, p.par30F / 20);
    el.innerHTML =
      '<div class="ks-sec-h"><h3>Portfel sifati — PAR</h3><span class="ks-badge ks-c-' + rang(p.par30F) + '">' + baho + '</span></div>' +
      '<div class="par-g">' +
        '<div class="par-asosiy ks-c-' + rang(p.par30F) + '">' +
          '<div class="par-ring"><svg viewBox="0 0 110 110"><circle cx="55" cy="55" r="' + R + '" class="par-bg"/><circle cx="55" cy="55" r="' + R + '" class="par-fg" style="stroke-dasharray:' + L.toFixed(1) + ';stroke-dashoffset:' + L.toFixed(1) + '" data-off="' + (L * (1 - ulush)).toFixed(1) + '"/></svg>' +
            '<div><b>' + p.par30F.toFixed(1) + '%</b><span>PAR30</span></div></div>' +
          '<div class="par-m"><b>Qarzning ' + p.par30F.toFixed(1) + '% i 30 kundan ortiq kechikkan</b>' +
            '<p>' + qisqa(p.par30) + ' so‘m · ' + p.soni30 + ' ta mijoz · jami faol qarz ' + qisqa(p.jami) + ' so‘m</p>' +
            '<div class="par-shkala"><i style="--w:' + Math.min(100, p.par30F / 20 * 100).toFixed(1) + '%"></i><span style="left:25%">5%</span><span style="left:50%">10%</span></div>' +
            '<small>Bank me’yori: 5% gacha — yaxshi, 5–10% — e’tibor, 10% dan yuqori — xavfli.</small></div>' +
        '</div>' +
        '<div class="par-k"><span>PAR1</span><b class="ks-' + (p.par1F <= 10 ? 'plus' : 'minus') + '">' + p.par1F.toFixed(1) + '%</b><small>1+ kun kechikkan · ' + qisqa(p.par1) + '</small></div>' +
        '<div class="par-k"><span>PAR30</span><b class="ks-' + (p.par30F <= 5 ? 'plus' : 'minus') + '">' + p.par30F.toFixed(1) + '%</b><small>30+ kun · ' + qisqa(p.par30) + '</small></div>' +
        '<div class="par-k"><span>PAR90</span><b class="ks-' + (p.par90F <= 2 ? 'plus' : 'minus') + '">' + p.par90F.toFixed(1) + '%</b><small>90+ kun · ' + qisqa(p.par90) + '</small></div>' +
      '</div>' +
      '<div class="par-tr"><div class="par-tr-h">PAR30 oxirgi 6 oyda <i>(oy oxiridagi holat)</i></div><div class="par-tr-b">' +
        tr.map((x, i) => '<div class="par-tr-c' + (x.joriy ? ' j' : '') + '" style="--i:' + i + '"><em>' + x.par30F.toFixed(1) + '%</em><i class="' + rang(x.par30F) + '" style="--h:' + Math.max(2, x.par30F / max * 100).toFixed(1) + '%"></i><span>' + oyNomi(x.oy, true) + '</span></div>').join('') +
        '<div class="par-tr-me" style="bottom:calc(' + (5 / max * 100).toFixed(1) + '% + 22px)"><span>5% me’yor</span></div>' +
      '</div></div>';
    requestAnimationFrame(() => requestAnimationFrame(() => { const c = el.querySelector('.par-fg'); if(c) c.style.strokeDashoffset = c.dataset.off; el.querySelector('.par-tr-b').classList.add('on'); }));
  }

  /* ---------- V283: ADMINLAR BO'YICHA SIFAT ---------- */
  const NOMLAR = {};
  async function nomlarniOl(uids){
    const kerak = uids.filter(u => u && u !== '—' && !(u in NOMLAR));
    if(!kerak.length) return;
    kerak.forEach(u => { NOMLAR[u] = null; });
    try{ const r = await khCall('adminNomlar', { uids: kerak }); Object.assign(NOMLAR, r.nomlar || {}); adminBlok({ now: Date.now(), kurs: S.kurs }); }catch(e){}
  }
  function adminBlok(o){
    const el = $('#ksAdmin'); if(!el) return;
    const r = KS.adminSifat(S.contracts, o);
    nomlarniOl(r.map(x => x.uid));
    const mening = window.CURRENT_ADMIN_UID || '';
    const nom = (u) => u === '—' ? 'Eski (egasiz) shartnomalar' : (NOMLAR[u] || (u === mening ? (window.CURRENT_ADMIN_NAME || 'Siz') : 'Admin ' + u.slice(0, 5)));
    const BAHO = { A: ['A', 'g', 'A’lo'], B: ['B', 'b', 'Yaxshi'], C: ['C', 'a', 'O‘rtacha'], D: ['D', 'r', 'Xavfli'] };
    el.innerHTML = '<div class="ks-sec-h"><h3>Adminlar bo‘yicha kredit sifati</h3><span class="ks-muted">Kim yaxshi mijoz olib kelyapti — PAR30 bo‘yicha baho</span></div>' +
      (!r.length ? '<div class="ks-bosh">Ma’lumot yo‘q</div>' :
      '<div class="ad-list">' + r.map((a, i) => { const b = BAHO[a.baho];
        return '<div class="ad-k" style="--i:' + i + '"><div class="ad-h"><span class="ad-av">' + esc(nom(a.uid).slice(0, 1).toUpperCase()) + '</span><div><b>' + esc(nom(a.uid)) + (a.uid === mening ? ' <i class="ad-siz">siz</i>' : '') + '</b><small>' + a.soni + ' ta shartnoma · ' + a.yopilgan + ' ta yopilgan</small></div>' +
          '<span class="ad-baho ks-c-' + b[1] + '" title="' + b[2] + '">' + b[0] + '</span></div>' +
          '<div class="ad-g"><span><i>Berilgan</i><b>' + qisqa(a.berilgan) + '</b></span><span><i>Yig‘ilgan</i><b class="ks-plus">' + qisqa(a.tolangan) + '</b></span><span><i>Faol qarz</i><b>' + qisqa(a.faolQarz) + '</b></span>' +
          '<span><i>PAR30</i><b class="' + (a.par30F <= 5 ? 'ks-plus' : 'ks-minus') + '">' + a.par30F.toFixed(1) + '%</b></span><span><i>Muammoli</i><b class="' + (a.muammoli ? 'ks-minus' : '') + '">' + a.muammoli + ' ta</b></span><span><i>Intizom</i><b>' + Math.round(a.intizom) + '%</b></span></div>' +
          '<div class="ks-mini ' + (a.intizom >= 90 ? 'g' : a.intizom >= 70 ? 'a' : 'r') + '"><i style="--w:' + Math.min(100, a.intizom).toFixed(0) + '%"></i></div></div>'; }).join('') + '</div>');
  }

  function mijozlar(){
    if(!S.yuklandi) return;
    const now = Date.now();
    let r = KS.mijozIntizom(S.contracts, { now, kurs: S.kurs });
    const q = S.qidir.trim().toLowerCase().replace(/\s+/g, '');
    if(q) r = r.filter(x => (x.ism + x.raqam + x.contractId + x.tel).toLowerCase().replace(/\s+/g, '').includes(q));
    const e = (x, v) => x.usd ? v * S.kurs : v;
    const T = { oylik: (a, b) => e(b, b.oylik) - e(a, a.oylik), intizom: (a, b) => a.intizom - b.intizom, qarz: (a, b) => e(b, b.qarz) - e(a, a.qarz), kech: (a, b) => e(b, b.kechSumma) - e(a, a.kechSumma), yangi: (a, b) => b.berilgan - a.berilgan };
    r.sort(T[S.tartib] || T.oylik);
    const v = (x, n) => son(x.usd ? n * S.kurs : n) + (x.usd ? ' <small class="ks-usd-n">(' + son(n) + ' $)</small>' : '');
    $('#ksMijoz').innerHTML = !r.length ? '<div class="ks-bosh">Faol mijoz topilmadi</div>' :
      '<div class="ks-tbl-w"><table class="ks-tbl ks-tbl-m"><thead><tr><th>Mijoz</th><th>Raqam</th><th class="r">Oyiga kerak</th><th class="r">Amalda o‘rtacha</th><th>Intizom</th><th class="r">Qolgan qarz</th><th class="r">Kechikkan</th></tr></thead><tbody>' +
      r.slice(0, 300).map(x => { const c = x.intizom >= 99.5 ? 'g' : x.intizom >= 70 ? 'a' : 'r';
        return '<tr class="ks-bos" tabindex="0" data-cid="' + esc(x.contractId) + '"><td><b>' + esc(x.ism || '—') + '</b><small>' + esc(x.contractId) + ' · ' + x.otganOy + '/' + x.oy + ' oy</small></td><td class="ks-raq">' + esc(x.raqam) + '</td>' +
        '<td class="r">' + v(x, x.oylik) + '</td><td class="r ' + (x.ortachaTolov + 0.5 >= x.oylik ? 'ks-plus' : 'ks-minus') + '">' + v(x, x.ortachaTolov) + '</td>' +
        '<td><div class="ks-int"><div class="ks-mini ' + c + '"><i style="--w:' + Math.min(100, x.intizom).toFixed(0) + '%"></i></div><span>' + Math.round(x.intizom) + '%</span></div></td>' +
        '<td class="r">' + v(x, x.qarz) + '</td><td class="r ' + (x.kechSoni ? 'ks-minus' : 'ks-muted') + '">' + (x.kechSoni ? v(x, x.kechSumma) + ' <small>(' + x.kechSoni + ')</small>' : '—') + '</td></tr>'; }).join('') +
      '</tbody></table></div>';
    belgila($('#ksMijoz'));
  }

  /* sonlarni yumshoq sanab chiqish */
  window.__ksJonlantir = function(){
    if(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.querySelectorAll('#paneKreditstat .ks-uzs, #paneKreditstat .ks-usd, #paneKreditstat .kpi-n').forEach(el => {
      const tn = Array.from(el.childNodes).find(n => n.nodeType === 3 && /\d/.test(n.nodeValue));
      if(!tn) return;
      const m = tn.nodeValue.match(/^(\+ )?([\d ]+)(.*)$/); if(!m) return;
      const yangi = Number(m[2].replace(/\s/g, '')); if(!(yangi > 0)) return;
      const t0 = performance.now(), dur = 700;
      const q = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        tn.nodeValue = (m[1] || '') + son(yangi * e) + m[3]; if(k < 1 && el.isConnected) requestAnimationFrame(q); };
      requestAnimationFrame(q);
    });
  };

  window.KSPanel = { yukla, chiz, S, batafsil, mijozOyna };
})();
