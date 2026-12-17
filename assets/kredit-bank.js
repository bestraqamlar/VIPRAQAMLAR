/* ==================================================================
   V283 — BANK USLUBIDAGI KREDIT VOSITALARI
   ------------------------------------------------------------------
   1) KREDIT QARORI — yangi shartnoma kiritilayotganda pasport/telefon,
      oylik to'lov va muddatga qarab: "Berish mumkin / Ehtiyot bilan /
      Tavsiya etilmaydi" + sabablar + tavsiya etilgan oylik chegara.
   2) UNDIRUV — kechikkan mijozlar 5 bosqichda (Eslatma → Qo'ng'iroq →
      Muammoli → Rasmiy ogohlantirish → Sudga tayyorlov), "bugun
      qo'ng'iroq qilish kerak" ro'yxati, natija yozish, va'da sanasi,
      rasmiy ogohlantirish xati (PDF).
   3) KVITANSIYA — to'langan oy uchun PDF (data-kv-id / data-kv-oy).
   ================================================================== */
(function(){
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const son = (n) => Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const p2 = (n) => String(n).padStart(2, '0');
  const sana = (ts) => { const d = new Date(Number(ts) + 5 * 3600000); return p2(d.getUTCDate()) + '.' + p2(d.getUTCMonth() + 1) + '.' + d.getUTCFullYear(); };
  const sanaQ = (ts) => { const d = new Date(Number(ts) + 5 * 3600000); return p2(d.getUTCDate()) + '.' + p2(d.getUTCMonth() + 1) + ' ' + p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()); };
  const toast = (m, t) => { if(typeof panelToast === 'function') panelToast(m, t); else alert(m); };
  const KS = () => window.KreditStat;
  const hamma = () => { try{ return (typeof currentCreditContracts !== 'undefined' && Array.isArray(currentCreditContracts)) ? currentCreditContracts : []; }catch(e){ return []; } };
  const KURS = () => (window.KSPanel && window.KSPanel.S && window.KSPanel.S.kurs) || 12000;

  /* PDF'ni oynada ochish (bosish ichida oyna ochiladi — brauzer to'smaydi) */
  async function pdfOch(action, extra){
    const w = window.open('', '_blank');
    try{ if(w) w.document.write('<!doctype html><meta charset="utf-8"><title>VIP RAQAMLAR</title><link rel="icon" href="/assets/logo-circle.png"><body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#0B1224;color:#C9D4E6;font:600 15px system-ui,sans-serif">⏳ Hujjat tayyorlanmoqda…</body>'); }catch(e){}
    try{ const r = await creCall(action, extra); if(w && !w.closed) w.location.replace(r.url); else location.href = r.url; return r; }
    catch(e){ if(w) w.close(); toast(e.message, 'err'); return null; }
  }

  /* ================= 3) KVITANSIYA ================= */
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-kv-id]');
    if(!b) return;
    e.preventDefault(); e.stopPropagation();
    pdfOch('kvHavola', { id: b.dataset.kvId, month: Number(b.dataset.kvOy) });
  }, true);

  /* ================= 1) KREDIT QARORI ================= */
  const Q = { j: null, kalit: '' };
  const DARAJA_NOM = { A: 'A’lo', B: 'Yaxshi', C: 'O‘rtacha', D: 'Xavfli', E: 'Muammoli', N: 'Yangi' };
  function qarorHisob(j){
    const oylik = Number(($('#crMonthly') || {}).value) || 0;
    const muddat = Number(($('#crMonths') || {}).value) || 0;
    const usd = String(($('#crCurrency') || {}).value || '').toLowerCase() === 'usd';
    const v = usd ? 'USD' : 'UZS', bel = usd ? ' $' : ' so‘m';
    const omillar = []; let daraja = 0;   /* 0 ok, 1 ehtiyot, 2 rad */
    const q = (d, t, matn) => { omillar.push({ d, t, matn }); daraja = Math.max(daraja, d); };
    if(!j || !j.topildi){
      q(0, 'Yangi mijoz', 'Oldin bizda shartnomasi bo‘lmagan');
      const pas = String(($('#crPassport') || {}).value || '').replace(/\W/g, '');
      if(pas.length < 7) q(1, 'Pasport kiritilmagan', 'Pasportsiz tarixni to‘liq tekshirib bo‘lmaydi');
      if(oylik && muddat > 12) q(1, 'Uzoq muddat', muddat + ' oy — yangi mijoz uchun 12 oydan oshmagani ma’qul');
      return { daraja, omillar, tavsiya: 'Birinchi kredit: boshlang‘ich to‘lovni kamida 1 oylik miqdorida oling, muddat 12 oygacha.', limit: null, v, bel };
    }
    const p = j.profil, yuk = (j.yuk && j.yuk[v]) || 0, eng = (j.engKatta && j.engKatta[v]) || 0;
    const r = j.royxat || [];
    if(p.daraja === 'A' || p.daraja === 'B') q(0, 'Reyting ' + p.daraja + ' — ' + DARAJA_NOM[p.daraja], p.vaqtida + '/' + p.kelganOylar + ' to‘lov o‘z vaqtida');
    else if(p.daraja === 'C') q(1, 'Reyting C — o‘rtacha', 'Oldin kechikishlar bo‘lgan (eng katta ' + p.maxDpd + ' kun)');
    else if(p.daraja === 'D') q(2, 'Reyting D — xavfli', 'Jiddiy kechikishlar: eng katta ' + p.maxDpd + ' kun');
    else if(p.daraja === 'E') q(2, 'Reyting E — muammoli', 'Uzoq qarzdorlik yoki bekor qilingan shartnoma');
    else q(0, 'Tarix yangi', 'To‘lov muddatlari hali kelmagan');
    if(p.hozirgiDpd > 30) q(2, 'Hozir ' + p.hozirgiDpd + ' kun kechikmoqda', 'Avvalgi qarzi yopilmaguncha yangi kredit berilmaydi');
    else if(p.hozirgiDpd > 0) q(1, 'Hozir ' + p.hozirgiDpd + ' kun kechikmoqda', 'Avval joriy qarzni yopishini so‘rang');
    if(p.bekor > 0) q(2, p.bekor + ' ta bekor qilingan shartnoma', 'Oldin shartnoma bajarilmagan');
    const muammoli = r.filter(x => x.holat === 'muammoli').length;
    if(muammoli) q(2, muammoli + ' ta muammoli shartnoma', 'Muammoli qarz bor');
    if(p.faol >= 2) q(1, p.faol + ' ta faol kredit', 'Bir vaqtda ko‘p kredit — to‘lov yuki og‘ir');
    else if(p.faol === 1) q(0, '1 ta faol kredit', 'Oyiga ' + son(yuk) + bel + ' to‘layapti');
    if(oylik && eng){
      const jami = yuk + oylik;
      if(jami > eng * 2) q(1, 'Oylik yuk ' + son(jami) + bel, 'Oldin muammosiz to‘lagan eng katta oylik — ' + son(eng) + bel + ' (2 baravardan ko‘p)');
      else q(0, 'Oylik yuk me’yorda', 'Jami ' + son(jami) + bel + ' · oldin ' + son(eng) + bel + ' gacha muammosiz to‘lagan');
    }
    if(j.boshqaAdmin) q(0, 'Boshqa admin mijozi', 'Shartnomalari boshqa adminda ham bor');
    const limit = eng ? Math.max(0, Math.round(eng * 1.5 - yuk)) : null;
    const tavsiya = daraja === 2 ? 'Kredit berish tavsiya etilmaydi. Faqat to‘liq oldindan to‘lov yoki kafil bilan.'
      : daraja === 1 ? 'Ehtiyot bilan: boshlang‘ich to‘lovni oshiring, muddatni qisqartiring' + (limit ? ', oylik to‘lov ' + son(limit) + bel + ' dan oshmasin' : '') + '.'
      : 'Kredit berish mumkin' + (limit ? '. Tavsiya etilgan oylik chegara: ' + son(limit) + bel : '') + '.';
    return { daraja, omillar, tavsiya, limit, v, bel };
  }
  function qarorChiz(){
    const quti = $('#krOgoh'); if(!quti || quti.hidden || !Q.j) return;
    const j = Q.j, h = qarorHisob(j), p = j.profil;
    const VERD = [['ok', '✓', 'Berish mumkin'], ['ehtiyot', '!', 'Ehtiyot bilan'], ['rad', '✕', 'Tavsiya etilmaydi']][h.daraja];
    const HOLAT = { faol: ['Faol', 'b'], kech: ['Kechikmoqda', 'a'], muammoli: ['Muammoli', 'r'], yopilgan: ['Yopilgan', 'g'], bekor: ['Bekor', 'r'], arxiv: ['Arxivda', 'n'] };
    quti.className = 'kr-ogoh kq kq-' + VERD[0];
    quti.innerHTML =
      '<div class="kq-h"><span class="kq-ic">' + VERD[1] + '</span><div class="kq-t"><small>Kredit qarori' + (j.topildi ? ' · ' + esc(j.ism || '') : '') + '</small><b>' + VERD[2] + '</b></div>' +
        (j.topildi ? '<span class="kq-reyting kr-b kr-' + p.daraja + '">' + (p.daraja === 'N' ? '•' : p.daraja) + '</span>' : '<span class="kq-reyting yangi">Yangi</span>') + '</div>' +
      '<ul class="kq-om">' + h.omillar.map(o => '<li class="d' + o.d + '"><i>' + ['✓', '!', '✕'][o.d] + '</i><div><b>' + esc(o.t) + '</b><span>' + esc(o.matn) + '</span></div></li>').join('') + '</ul>' +
      '<div class="kq-tav">💡 ' + esc(h.tavsiya) + '</div>' +
      (j.topildi && j.royxat && j.royxat.length ? '<details class="kq-tarix"><summary>Oldingi shartnomalari (' + j.royxat.length + ')</summary><div>' +
        j.royxat.map(x => { const hh = HOLAT[x.holat] || ['—', 'n']; return '<div class="kq-r"><b>№ ' + esc(x.contractId) + '</b><span>' + esc(x.raqam) + '</span><span>' + son(x.oylik) + (x.valyuta === 'USD' ? ' $' : '') + ' × ' + x.oy + '</span><span>' + son(x.tolangan) + ' / ' + son(x.jami) + '</span><i class="kq-hl ' + hh[1] + '">' + hh[0] + (x.dpd ? ' · ' + x.dpd + ' kun' : '') + '</i></div>'; }).join('') +
      '</div></details>' : '');
  }
  async function qarorTekshir(){
    const quti = $('#krOgoh'); if(!quti) return;
    const P = String(($('#crPassport') || {}).value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const T = String(($('#crPhone') || {}).value || '').replace(/\D/g, '').slice(-9);
    const kalit = (P.length >= 7 ? P : '') + '|' + (T.length === 9 ? T : '');
    if(kalit === '|'){ Q.j = null; Q.kalit = ''; return; }
    if(kalit === Q.kalit){ qarorChiz(); return; }
    Q.kalit = kalit;
    try{
      const tok = await firebase.auth().currentUser.getIdToken();
      const res = await fetch('/.netlify/functions/admin-kredit-tarixi', { method:'POST', headers:{ 'Content-Type':'application/json', 'Authorization':'Bearer ' + tok },
        body: JSON.stringify({ action:'tekshir', pasport: P.length >= 7 ? P : '', tel: T.length === 9 ? T : '' }) });
      const j = await res.json().catch(() => ({}));
      if(Q.kalit !== kalit || !res.ok || !j.ok) return;
      Q.j = j;
      quti.hidden = false;
      qarorChiz();
    }catch(e){}
  }
  function qarorUla(){
    /* pasport/telefon tekshiruvini panel.js (krYangiTekshir) bajaradi va natijani shu yerga beradi */
    ['crMonthly', 'crMonths', 'crCurrency'].forEach(id => { const el = document.getElementById(id); if(el){ el.addEventListener('input', () => qarorChiz()); el.addEventListener('change', () => qarorChiz()); } });
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', qarorUla); else qarorUla();
  window.KreditQaror = { hisob: qarorHisob, chiz: qarorChiz, Q };

  /* ================= 2) UNDIRUV ================= */
  const U = { bosqich: 'bugun', qidir: '' };
  const NATIJA = { javob: 'Javob berdi', vada: 'Va’da berdi', javobsiz: 'Javob bermadi', rad: 'Bosh tortdi', tolaydi: 'To‘layapti', raqam: 'Raqam o‘chiq', boshqa: 'Boshqa', xat: 'Ogohlantirish xati' };
  const NATIJA_RANG = { javob: 'b', vada: 'g', javobsiz: 'a', rad: 'r', tolaydi: 'g', raqam: 'r', boshqa: 'n', xat: 'v' };
  const TUR = { qongiroq: '📞 Qo‘ng‘iroq', uchrashuv: '🤝 Uchrashuv', xabar: '💬 Xabar', izoh: '📝 Izoh', xat: '📄 Xat' };
  const BRANG = { 1: '#7FA0FF', 2: '#FFB340', 3: '#FF8A4C', 4: '#FF5F6D', 5: '#B42318' };

  async function undYukla(majburiy){
    const p = $('#paneUndiruv'); if(!p) return;
    if(majburiy || !hamma().length){
      if(!hamma().length) p.innerHTML = '<div class="un-wrap"><div class="ark-yuk">Yuklanmoqda…</div></div>';
      try{
        const filtr = (typeof creditFilterUid !== 'undefined' && creditFilterUid) ? { viewUid: creditFilterUid } : {};
        const d = await creCall('list', filtr); currentCreditContracts = d.contracts || [];
      }catch(e){ p.innerHTML = '<div class="un-wrap"><div class="ark-bosh ks-minus">Yuklanmadi: ' + esc(e.message) + '</div></div>'; return; }
    }
    undChiz();
  }
  function royxat(){
    const K = KS(), now = Date.now();
    return hamma().filter(d => !d.arxiv).map(d => { const u = K.undiruvBosqich(d, now); return u ? Object.assign({ d }, u) : null; }).filter(Boolean);
  }
  /* V313: undiruv markazi — aniq va tartibli ish navbati */
  const nisbiy = (ts) => { const m = Math.floor(Math.max(0, Date.now() - ts) / 60000); if(m < 60) return m + ' daq oldin'; const h = Math.floor(m / 60); if(h < 24) return h + ' soat oldin'; const k = Math.floor(h / 24); return k === 1 ? 'kecha' : k + ' kun oldin'; };
  const UIC = {
    phone:'<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>', pen:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    doc:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>', user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
    search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', refresh:'<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>', sign:'<path d="M3 17c3-1 4-6 6-6s1 5 3 5 3-4 5-4 2 2 4 2"/><path d="M3 21h18"/>',
    chev:'<path d="m6 9 6 6 6-6"/>', alert:'<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>', hand:'<path d="M7 11V7a5 5 0 0 1 10 0v4"/><rect x="4" y="11" width="16" height="10" rx="2"/>',
    cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', users:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20c.8-3.4 3.6-5.5 7-5.5s6.2 2.1 7 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.8c1.8.8 3 2.6 3.5 5.2"/>'
  };
  const uic = (k) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + (UIC[k] || '') + '</svg>';
  U.tartib = U.tartib || 'dpd'; U.ochiq = U.ochiq || {};
  function undChiz(){
    const p = $('#paneUndiruv'); if(!p) return;
    const K = KS(), now = Date.now(), kurs = KURS();
    const r = royxat();
    const e = (x) => String(x.d.currency || '').toUpperCase() === 'USD' ? x.kechSumma * kurs : x.kechSumma;
    const jami = r.reduce((a, x) => a + e(x), 0), bugun = r.filter(x => x.bugunKerak);
    const vada = r.filter(x => x.oxirgi && x.oxirgi.vadaSana && x.oxirgi.vadaSana + 86400000 > now);
    const vadaOtgan = r.filter(x => x.oxirgi && x.oxirgi.vadaSana && x.oxirgi.vadaSana + 86400000 <= now);
    const aloqasiz = r.filter(x => !x.oxirgi);
    const bos = K.BOSQICHLAR.map(b => { const l = r.filter(x => x.bosqich.n === b.n); return Object.assign({}, b, { soni: l.length, summa: l.reduce((a, x) => a + e(x), 0) }); });
    let l = U.bosqich === 'bugun' ? bugun : U.bosqich === 'vada' ? vada : U.bosqich === 'aloqasiz' ? aloqasiz : U.bosqich === 'hammasi' ? r : r.filter(x => String(x.bosqich.n) === String(U.bosqich));
    const q = U.qidir.trim().toLowerCase().replace(/\s+/g, '');
    if(q) l = l.filter(x => ((x.d.customerName || '') + (x.d.number || '') + (x.d.customerPhone || '') + (x.d.contractId || '')).toLowerCase().replace(/\s+/g, '').includes(q));
    const srt = { dpd: (a, b) => b.dpd - a.dpd, summa: (a, b) => e(b) - e(a), aloqa: (a, b) => (a.oxirgi ? a.oxirgi.at : 0) - (b.oxirgi ? b.oxirgi.at : 0), bosqich: (a, b) => b.bosqich.n - a.bosqich.n || b.dpd - a.dpd };
    l.sort(srt[U.tartib] || srt.dpd);
    const qisqa = (n) => n >= 1e9 ? (n / 1e9).toFixed(1).replace(/\.0$/, '') + ' mlrd' : n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + ' mln' : n >= 1e3 ? Math.round(n / 1e3) + ' ming' : son(n);
    const filtrNom = U.bosqich === 'bugun' ? 'Bugun aloqa qilish kerak' : U.bosqich === 'vada' ? 'Va’da berganlar' : U.bosqich === 'aloqasiz' ? 'Hali aloqa qilinmagan' : U.bosqich === 'hammasi' ? 'Barcha qarzdorlar' : (K.BOSQICHLAR[Number(U.bosqich) - 1] || {}).nom;
    const tez = (k, n, nom, iz, cls) => '<button type="button" class="ud-tz ' + cls + (String(U.bosqich) === k ? ' on' : '') + '" data-un="' + k + '"><b>' + n + '</b><span>' + nom + '</span><small>' + iz + '</small></button>';
    p.innerHTML = '<div class="ud">' +
      (() => {
        /* bu oy undirilgan — qarzdorlarning shu oydagi to'lovlari */
        const ob = K.oyBoshi(now); let undir = 0, undirN = 0;
        r.forEach(x => (Array.isArray(x.d.payments) ? x.d.payments : []).forEach(pp => { if(pp.status === 'paid' && K.vaqt(pp.paidAt) >= ob){ undir += K.summa(pp, x.d) * (String(x.d.currency || '').toUpperCase() === 'USD' ? kurs : 1); undirN++; } }));
        const ulush = jami ? bos.map(b => '<i style="--bc:' + BRANG[b.n] + ';width:' + (b.summa / jami * 100).toFixed(2) + '%" title="' + b.nom + ': ' + qisqa(b.summa) + '"></i>').join('') : '';
        const kontakt = r.length ? Math.round((r.length - aloqasiz.length) / r.length * 100) : 100, L = 2 * Math.PI * 30;
        return '<header class="ud-hero2">' +
          '<div class="ud-h2-fon" aria-hidden="true"><i></i><i></i></div>' +
          '<div class="ud-h2-top"><span class="ud-eye"><i></i>Undiruv markazi · jonli</span>' +
            '<div class="ud-hero-a">' + (window.CURRENT_ADMIN_IS_SUPER ? '<button type="button" class="ud-ib gl" id="hsOch" title="Talabnoma: rahbar imzosi va ismi">' + uic('sign') + '<span>Imzo</span></button>' : '') +
            '<button type="button" class="ud-ib gl" id="unYangila" title="Yangilash">' + uic('refresh') + '</button></div></div>' +
          '<div class="ud-h2-g">' +
            '<div class="ud-h2-main"><span>Muddati o‘tgan qarz</span><b><em class="ud-cnt" data-v="' + Math.round(jami) + '">' + qisqa(jami) + '</em><small>so‘m</small></b>' +
              '<div class="ud-ulush">' + ulush + '</div>' +
              '<div class="ud-ulush-l">' + bos.filter(b => b.soni).map(b => '<span style="--bc:' + BRANG[b.n] + '"><i></i>' + b.nom + ' · ' + qisqa(b.summa) + '</span>').join('') + '</div></div>' +
            '<div class="ud-h2-ring" title="Qarzdorlarning necha foizi bilan aloqa qilingan"><svg viewBox="0 0 72 72"><circle cx="36" cy="36" r="30" class="bg"/><circle cx="36" cy="36" r="30" class="fg" style="stroke-dasharray:' + L + ';stroke-dashoffset:' + (L * (1 - kontakt / 100)) + '"/></svg><div><b>' + kontakt + '%</b><span>aloqa qilingan</span></div></div>' +
            '<div class="ud-h2-kp">' +
              '<div><span>' + uic('users') + 'Qarzdorlar</span><b>' + r.length + '</b><small>' + aloqasiz.length + ' tasi bilan aloqa yo‘q</small></div>' +
              '<div class="' + (bugun.length ? 'a' : 'g') + '"><span>' + uic('phone') + 'Bugun aloqa</span><b>' + bugun.length + '</b><small>' + (bugun.length ? 'qo‘ng‘iroq kutmoqda' : 'hammasi bilan gaplashilgan ✓') + '</small></div>' +
              '<div class="g"><span>' + uic('cal') + 'Va’da</span><b>' + vada.length + '</b><small>' + (vadaOtgan.length ? '<em>' + vadaOtgan.length + ' tasi buzgan</em>' : 'sana kutilmoqda') + '</small></div>' +
              '<div class="v"><span>' + uic('hand') + 'Bu oy undirildi</span><b>' + qisqa(undir) + '</b><small>' + undirN + ' ta to‘lov qaytdi</small></div>' +
            '</div></div></header>';
      })() +
      '<section class="ud-nav">' +
        '<div class="ud-tezlar">' + tez('bugun', bugun.length, 'Bugun', 'aloqa kerak', 'a') + tez('vada', vada.length, 'Va’da', 'sana kutilmoqda', 'g') + tez('aloqasiz', aloqasiz.length, 'Aloqasiz', 'hech kim qo‘ng‘iroq qilmagan', 'n') + tez('hammasi', r.length, 'Hammasi', qisqa(jami) + ' so‘m', 'b') + '</div>' +
        '<div class="ud-yol" role="tablist" aria-label="Bosqichlar">' + bos.map(b => '<button type="button" class="ud-st' + (String(U.bosqich) === String(b.n) ? ' on' : '') + (b.soni ? '' : ' nol') + '" data-un="' + b.n + '" style="--bc:' + BRANG[b.n] + '">' +
            '<i>' + b.n + '</i><span><b>' + b.nom + '</b><small>' + (b.gacha > 1e6 ? b.dan + '+ kun' : b.dan + '–' + b.gacha + ' kun') + '</small></span><em><b>' + b.soni + '</b>' + (b.summa ? qisqa(b.summa) : '') + '</em></button>').join('') + '</div>' +
      '</section>' +
      '<section class="ud-bar"><h3>' + esc(filtrNom || '') + ' <span>' + l.length + ' ta</span></h3>' +
        '<label class="ud-q">' + uic('search') + '<input type="search" id="unQidir" placeholder="Ism, raqam, telefon, shartnoma…" value="' + esc(U.qidir) + '" autocomplete="off"></label>' +
        '<select id="unTartib" aria-label="Saralash"><option value="dpd">Eng ko‘p kechikkan</option><option value="summa">Eng katta qarz</option><option value="aloqa">Eng uzoq aloqasiz</option><option value="bosqich">Bosqich bo‘yicha</option></select></section>' +
      (U.bosqich !== 'bugun' && U.bosqich !== 'vada' && U.bosqich !== 'hammasi' && U.bosqich !== 'aloqasiz' ? (() => { const b = K.BOSQICHLAR[Number(U.bosqich) - 1]; return '<div class="ud-qoida" style="--bc:' + BRANG[b.n] + '"><i>' + b.n + '</i><div><b>' + b.nom + ' — nima qilish kerak:</b> ' + esc(b.amal) + '</div></div>'; })() : '') +
      (!l.length ? '<div class="ud-bosh"><b>' + (U.bosqich === 'bugun' ? '🎉 Bugun aloqa qilinadigan mijoz yo‘q' : 'Bu yerda hech kim yo‘q') + '</b><p>' + (U.bosqich === 'bugun' ? 'Hamma qarzdorlar bilan oxirgi 3 kunda bog‘lanilgan yoki va’da sanasi kelmagan.' : 'Boshqa bosqichni tanlang yoki qidiruvni tozalang.') + '</p></div>' :
      '<div class="ud-list ud-grid">' + l.map((x, i) => {
        const d = x.d, usd = String(d.currency || '').toUpperCase() === 'USD', o = x.oxirgi, bel = usd ? ' $' : ' so‘m', ochiq = !!U.ochiq[d.id];
        const vadaBuzdi = o && o.vadaSana && o.vadaSana + 86400000 <= now;
        const tel = d.customerPhone ? String(d.customerPhone).replace(/[^\d+]/g, '') : '';
        const sh = K.shartnoma(d, now), f = sh.jami ? Math.round(sh.tolangan / sh.jami * 100) : 0, L = 2 * Math.PI * 15;
        const ism = String(d.customerName || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || '?';
        const bnom = ({ 4: 'Rasmiy ogohlantirish', 5: 'Sudga tayyorlov' }[x.bosqich.n] || x.bosqich.nom);
        return '<article class="ud-r ud-c' + (ochiq ? ' ochiq' : '') + (x.bugunKerak ? ' bugun' : '') + '" style="--i:' + Math.min(i, 12) + ';--bc:' + BRANG[x.bosqich.n] + '">' +
          '<div class="ud-c-fon" aria-hidden="true"></div>' +
          '<div class="ud-c-top" data-un-och="' + esc(d.id) + '">' +
            '<span class="ud-c-av">' + esc(ism) + '</span>' +
            '<span class="ud-c-who"><b>' + esc(d.customerName || '—') + '</b><small>' + esc(d.number || '') + ' · № ' + esc(d.contractId || d.id) + '</small></span>' +
            '<span class="ud-c-dpd"><b>' + x.dpd + '</b><i>kun<br>kechikdi</i></span>' +
          '</div>' +
          '<div class="ud-c-bos"><span class="ud-c-seg">' + [1, 2, 3, 4, 5].map(n => '<u class="' + (n < x.bosqich.n ? 'o' : n === x.bosqich.n ? 'on' : '') + '" style="--dc:' + BRANG[n] + '"></u>').join('') + '</span>' +
            '<b>' + x.bosqich.n + '-bosqich · ' + esc(bnom) + '</b>' + (x.bugunKerak ? '<em class="ud-c-bugun">bugun aloqa kerak</em>' : '') + '</div>' +
          '<div class="ud-c-g">' +
            '<div class="k"><span>Kechikkan</span><b>' + son(x.kechSumma) + '<small>' + bel + '</small></b><small>' + x.kechSoni + ' oylik to‘lov</small></div>' +
            '<div><span>Qolgan qarz</span><b>' + son(x.qarz) + '<small>' + bel + '</small></b><small>oyiga ' + son(d.monthlyPayment || 0) + bel + '</small></div>' +
            '<div class="ud-c-ring" title="To‘langan: ' + son(sh.tolangan) + ' / ' + son(sh.jami) + '"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" class="bg"/><circle cx="18" cy="18" r="15" class="fg" style="stroke-dasharray:' + L + ';stroke-dashoffset:' + (L * (1 - f / 100)) + '"/></svg><b>' + f + '%</b><span>to‘langan</span></div>' +
          '</div>' +
          '<div class="ud-c-ox">' + (o ? '<span class="ud-c-ox-h"><em class="un-nt c-' + (NATIJA_RANG[o.natija] || 'n') + '">' + (NATIJA[o.natija] || o.natija) + '</em><small>' + (TUR[o.tur] || '') + ' · ' + nisbiy(o.at) + ' · ' + esc(String(o.kim || '').split('@')[0]) + '</small></span>' +
              (o.vadaSana ? '<span class="ud-c-vada' + (vadaBuzdi ? ' buz' : '') + '">🤝 Va’da: <b>' + sana(o.vadaSana) + '</b>' + (vadaBuzdi ? ' — buzildi' : '') + '</span>' : '') +
              (o.izoh ? '<p>“' + esc(o.izoh) + '”</p>' : '')
            : '<span class="ud-c-yoq">' + uic('alert') + 'Hali aloqa qilinmagan — birinchi qo‘ng‘iroqni qiling</span>') + '</div>' +
          '<div class="ud-c-act">' + (tel ? '<a class="ud-a tel" href="tel:' + esc(tel) + '" title="' + esc(d.customerPhone) + '" data-un-stop>' + uic('phone') + '<span>Qo‘ng‘iroq</span></a>' : '') +
            '<button type="button" class="ud-a yoz" data-un-yoz="' + esc(d.id) + '">' + uic('pen') + '<span>Natija yozish</span></button>' +
            '<button type="button" class="ud-a ' + (x.bosqich.n >= 4 ? 'xat' : '') + '" data-un-xat="' + esc(d.id) + '" title="Talabnoma (rasmiy ogohlantirish xati)">' + uic('doc') + '</button>' +
            '<button type="button" class="ud-a ud-chev" data-un-och="' + esc(d.id) + '" title="Batafsil">' + uic('chev') + '</button></div>' +
          (ochiq ? '<div class="ud-det">' +
            '<div class="ud-det-g"><div><span>Telefon</span><b>' + (d.customerPhone ? '<a href="tel:' + esc(tel) + '">' + esc(d.customerPhone) + '</a>' : '—') + '</b></div>' +
              '<div><span>Bosqich amali</span><b>' + esc(x.bosqich.amal || '') + '</b></div></div>' +
            '<div class="ud-tl"><span class="ud-tl-h">Aloqa tarixi</span>' + (x.yozuvlar.length ? x.yozuvlar.slice(0, 12).map(y => '<div class="ud-tl-q"><i class="c-' + (NATIJA_RANG[y.natija] || 'n') + '"></i><div><b>' + (TUR[y.tur] || '') + ' — ' + (NATIJA[y.natija] || '') + '</b><small>' + sanaQ(y.at) + ' · ' + esc(String(y.kim || '').split('@')[0]) + (y.vadaSana ? ' · va’da: ' + sana(y.vadaSana) : '') + '</small>' + (y.izoh ? '<p>“' + esc(y.izoh) + '”</p>' : '') + '</div></div>').join('') : '<p class="ud-yoq2">Hali aloqa yozuvi yo‘q.</p>') + '</div>' +
            '<div class="ud-det-a"><button type="button" class="ud-a" data-un-mijoz="' + esc(d.contractId || d.id) + '">' + uic('user') + '<span>Mijoz kartasi</span></button></div>' +
          '</div>' : '') +
        '</article>'; }).join('') + '</div>') +
      '</div>';
    p.querySelectorAll('[data-un]').forEach(b => b.addEventListener('click', () => { U.bosqich = b.dataset.un; undChiz(); }));
    const qi = $('#unQidir'); qi.addEventListener('input', () => { U.qidir = qi.value; const pos = qi.selectionStart; undChiz(); const n = $('#unQidir'); n.focus(); try{ n.setSelectionRange(pos, pos); }catch(e){} });
    const ts = $('#unTartib'); ts.value = U.tartib; ts.addEventListener('change', () => { U.tartib = ts.value; undChiz(); });
    $('#unYangila').addEventListener('click', () => undYukla(true));
    const hs = $('#hsOch'); if(hs) hs.addEventListener('click', sozlamaOyna);
    p.querySelectorAll('[data-un-och]').forEach(b => b.addEventListener('click', (ev) => { if(ev.target.closest('[data-un-stop],[data-un-yoz],[data-un-xat]')) return; const id = b.dataset.unOch; U.ochiq[id] = !U.ochiq[id]; undChiz(); }));
    p.querySelectorAll('[data-un-yoz]').forEach(b => b.addEventListener('click', (ev) => { ev.stopPropagation(); yozOyna(b.dataset.unYoz); }));
    p.querySelectorAll('[data-un-xat]').forEach(b => b.addEventListener('click', async (ev) => { ev.stopPropagation(); const r2 = await pdfOch('ogohXat', { id: b.dataset.unXat }); if(r2){ await undYukla(true); } }));
    p.querySelectorAll('[data-un-mijoz]').forEach(b => b.addEventListener('click', () => {
      if(window.KSPanel){ if(!window.KSPanel.S.contracts.length) window.KSPanel.S.contracts = hamma(); window.KSPanel.mijozOyna(b.dataset.unMijoz, false); }
    }));
    const t = $('#unTabSon'); if(t){ t.textContent = bugun.length; t.style.display = bugun.length ? '' : 'none'; }
    p.querySelectorAll('.ud-cnt').forEach(el => { const v = Number(el.dataset.v) || 0, e0 = U.eskiJami || 0; U.eskiJami = v; if(e0 === v || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
      const t0 = performance.now(); const f = (tt) => { const k = Math.min(1, (tt - t0) / 900), x = 1 - Math.pow(1 - k, 4); if(!el.isConnected) return; el.textContent = qisqa(e0 + (v - e0) * x); if(k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); });
  }

  function yozOyna(id){
    const d = hamma().find(x => x.id === id); if(!d) return;
    let m = $('#unOyna');
    if(!m){ m = document.createElement('div'); m.id = 'unOyna'; m.className = 'ark-oyna'; document.body.appendChild(m);
      m.addEventListener('click', (e) => { if(e.target === m || e.target.closest('[data-un-yop]')) m.classList.remove('on'); }); }
    const ertaga = new Date(Date.now() + 5 * 3600000 + 2 * 86400000).toISOString().slice(0, 10);
    m.innerHTML = '<div class="ark-quti un-quti">' +
      '<div class="ark-h"><span class="ark-ic">📞</span><div><b>' + esc(d.customerName || '—') + '</b><small>' + esc(d.customerPhone || '') + ' · № ' + esc(d.contractId || d.id) + '</small></div><button type="button" class="ark-x" data-un-yop>✕</button></div>' +
      '<div class="un-f"><label>Aloqa turi</label><div class="un-seg">' + ['qongiroq', 'uchrashuv', 'xabar', 'izoh'].map((k, i) => '<label><input type="radio" name="unTur" value="' + k + '"' + (i === 0 ? ' checked' : '') + '><span>' + TUR[k] + '</span></label>').join('') + '</div></div>' +
      '<div class="un-f"><label>Natija</label><div class="un-nat">' + ['vada', 'javob', 'javobsiz', 'tolaydi', 'rad', 'raqam', 'boshqa'].map((k, i) => '<label class="c-' + NATIJA_RANG[k] + '"><input type="radio" name="unNat" value="' + k + '"' + (i === 0 ? ' checked' : '') + '><span>' + NATIJA[k] + '</span></label>').join('') + '</div></div>' +
      '<div class="un-f" id="unVadaF"><label>Qachon to‘layman dedi?</label><input type="date" id="unVada" value="' + ertaga + '"></div>' +
      '<div class="un-f"><label>Izoh</label><textarea id="unIzoh" maxlength="400" placeholder="Masalan: “oylik chiqqanda, 15-da to‘layman dedi”"></textarea></div>' +
      '<div class="ark-amal"><button type="button" class="ark-btn" data-un-yop>Bekor qilish</button><button type="button" class="ark-btn ark-arxiv on" id="unSaqla">Saqlash</button></div></div>';
    const vf = m.querySelector('#unVadaF');
    m.querySelectorAll('input[name="unNat"]').forEach(r => r.addEventListener('change', () => { vf.hidden = m.querySelector('input[name="unNat"]:checked').value !== 'vada'; }));
    requestAnimationFrame(() => m.classList.add('on'));
    const ok = m.querySelector('#unSaqla');
    ok.addEventListener('click', async () => {
      const natija = m.querySelector('input[name="unNat"]:checked').value;
      ok.disabled = true; ok.classList.add('band');
      try{
        const r = await creCall('undiruvYoz', { id, tur: m.querySelector('input[name="unTur"]:checked').value, natija, izoh: m.querySelector('#unIzoh').value, vadaSana: natija === 'vada' ? m.querySelector('#unVada').value : '' });
        d.undiruv = (Array.isArray(d.undiruv) ? d.undiruv : []).concat([r.yozuv]);
        m.classList.remove('on'); toast('Natija yozildi', 'ok'); undChiz();
      }catch(e){ ok.disabled = false; ok.classList.remove('band'); toast(e.message, 'err'); }
    });
  }


  /* ================= V285: HUJJAT SOZLAMALARI (rahbar imzosi) =================
     Rahbar imzosini ekranda CHIZADI (barmoq/sichqoncha) yoki qog'ozdagi imzo
     suratini YUKLAYDI — oq fon avtomatik olib tashlanadi, imzo qirqiladi.
     Saqlangan imzo Talabnomaga qo'yiladi. Faqat bosh admin. */
  function imzoTozala(canvas){
    /* oq/kulrang fonni shaffof qilish, siyohni to'q ko'k qilish, chetlarini qirqish */
    const c = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
    const img = c.getImageData(0, 0, w, h), d = img.data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for(let i = 0; i < d.length; i += 4){
      const yor = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114);
      const a = d[i + 3] === 0 ? 0 : Math.max(0, Math.min(255, (205 - yor) * 2.2));
      d[i] = 16; d[i + 1] = 38; d[i + 2] = 110; d[i + 3] = a;
      if(a > 40){ const p = i / 4, x = p % w, y = (p / w) | 0; if(x < x0) x0 = x; if(x > x1) x1 = x; if(y < y0) y0 = y; if(y > y1) y1 = y; }
    }
    if(x1 < 0) return null;
    c.putImageData(img, 0, 0);
    const pad = 6, cw = Math.min(w, x1 - x0 + pad * 2), ch = Math.min(h, y1 - y0 + pad * 2);
    const k = Math.min(1, 600 / cw, 200 / ch);
    const o = document.createElement('canvas'); o.width = Math.round(cw * k); o.height = Math.round(ch * k);
    o.getContext('2d').drawImage(canvas, Math.max(0, x0 - pad), Math.max(0, y0 - pad), cw, ch, 0, 0, o.width, o.height);
    return o.toDataURL('image/png');
  }
  async function sozlamaOyna(){
    let s; try{ s = await creCall('hujjatSozlama', {}); }catch(e){ return toast(e.message, 'err'); }
    let m = $('#hsOyna');
    if(!m){ m = document.createElement('div'); m.id = 'hsOyna'; m.className = 'ark-oyna'; document.body.appendChild(m);
      m.addEventListener('click', (e) => { if(e.target === m || e.target.closest('[data-hs-yop]')) m.classList.remove('on'); }); }
    let imzo = s.imzo || '';
    m.innerHTML = '<div class="ark-quti hs-quti">' +
      '<div class="ark-h"><span class="ark-ic">✍</span><div><b>Hujjat sozlamalari</b><small>Talabnomadagi rahbar imzosi va ismi</small></div><button type="button" class="ark-x" data-hs-yop>✕</button></div>' +
      '<div class="un-f"><label>Rahbar F.I.Sh.</label><input id="hsRahbar" class="hs-inp" maxlength="80" placeholder="Masalan: Rustamov A. B." value="' + esc(s.rahbar || '') + '"></div>' +
      '<div class="un-f"><label>Lavozimi</label><input id="hsLavozim" class="hs-inp" maxlength="60" value="' + esc(s.lavozim || 'Rahbar') + '"></div>' +
      '<div class="un-f"><label>Imzo</label><div class="un-seg hs-tab"><label><input type="radio" name="hsT" value="chiz" checked><span>✍ Ekranda chizish</span></label><label><input type="radio" name="hsT" value="yukla"><span>📷 Rasm yuklash</span></label></div></div>' +
      '<div class="hs-chiz"><canvas id="hsPad" width="900" height="300"></canvas><div class="hs-chiz-a"><span>Shu yerga rahbar o‘zi imzo qo‘ysin</span><button type="button" class="ark-btn" id="hsTozala">Tozalash</button></div></div>' +
      '<div class="hs-yukla" hidden><label class="hs-fayl"><input type="file" id="hsFayl" accept="image/*"><span>Oq qog‘ozdagi imzo suratini tanlang — fon avtomatik olib tashlanadi</span></label></div>' +
      '<div class="hs-old"><span>Hujjatda ko‘rinishi:</span><div class="hs-qogoz"><div class="hs-imzo" id="hsKor">' + (imzo ? '<img src="' + imzo + '" alt="imzo">' : '<i>imzo yo‘q — “Elektron tasdiqlangan” belgisi chiqadi</i>') + '</div><div class="hs-chiziq"></div><small>(imzo)</small><b id="hsKorIsm">' + esc(s.rahbar || '') + '</b></div>' +
        (imzo ? '<button type="button" class="ark-btn ark-muammo" id="hsOchir">Imzoni o‘chirish</button>' : '') + '</div>' +
      '<p class="hs-izoh">Imzoni faqat rahbarning o‘zi qo‘yishi kerak. Imzo maxfiy joyda saqlanadi va faqat Talabnomaga qo‘yiladi.</p>' +
      '<div class="ark-amal"><button type="button" class="ark-btn" data-hs-yop>Bekor qilish</button><button type="button" class="ark-btn ark-arxiv on" id="hsSaqla">Saqlash</button></div></div>';
    requestAnimationFrame(() => m.classList.add('on'));
    const pad = m.querySelector('#hsPad'), ctx = pad.getContext('2d');
    let chizildi = false, oz = null, yangiImzo = undefined;
    const tozalaPad = () => { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, pad.width, pad.height); chizildi = false; };
    tozalaPad();
    const nuqta = (e) => { const r = pad.getBoundingClientRect(); return [(e.clientX - r.left) * pad.width / r.width, (e.clientY - r.top) * pad.height / r.height]; };
    pad.addEventListener('pointerdown', (e) => { e.preventDefault(); pad.setPointerCapture(e.pointerId); oz = nuqta(e); });
    pad.addEventListener('pointermove', (e) => { if(!oz) return; const n = nuqta(e);
      ctx.strokeStyle = '#10266E'; ctx.lineWidth = Math.max(3, 7 - Math.hypot(n[0] - oz[0], n[1] - oz[1]) / 12); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(oz[0], oz[1]); ctx.lineTo(n[0], n[1]); ctx.stroke(); oz = n; chizildi = true; });
    const tugat = () => { if(!oz) return; oz = null; if(chizildi){ const c2 = document.createElement('canvas'); c2.width = pad.width; c2.height = pad.height; c2.getContext('2d').drawImage(pad, 0, 0); yangiImzo = imzoTozala(c2); kor(); } };
    pad.addEventListener('pointerup', tugat); pad.addEventListener('pointercancel', tugat); pad.addEventListener('pointerleave', tugat);
    m.querySelector('#hsTozala').addEventListener('click', () => { tozalaPad(); yangiImzo = undefined; kor(); });
    const kor = () => { const v = yangiImzo !== undefined ? yangiImzo : imzo; m.querySelector('#hsKor').innerHTML = v ? '<img src="' + v + '" alt="imzo">' : '<i>imzo yo‘q — “Elektron tasdiqlangan” belgisi chiqadi</i>'; };
    m.querySelectorAll('input[name="hsT"]').forEach(r => r.addEventListener('change', () => { const t = m.querySelector('input[name="hsT"]:checked').value; m.querySelector('.hs-chiz').hidden = t !== 'chiz'; m.querySelector('.hs-yukla').hidden = t !== 'yukla'; }));
    m.querySelector('#hsFayl').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0]; if(!f) return;
      const img = new Image(); img.onload = () => { const k = Math.min(1, 1400 / img.width); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src);
        yangiImzo = imzoTozala(c); if(!yangiImzo) toast('Rasmda imzo topilmadi — oq qog‘ozga to‘q siyohda qo‘yilgan imzoni suratga oling', 'err'); kor(); };
      img.src = URL.createObjectURL(f);
    });
    m.querySelector('#hsRahbar').addEventListener('input', (e) => { m.querySelector('#hsKorIsm').textContent = e.target.value; });
    const och = m.querySelector('#hsOchir'); if(och) och.addEventListener('click', () => { yangiImzo = null; imzo = ''; kor(); och.remove(); });
    m.querySelector('#hsSaqla').addEventListener('click', async (e) => {
      const b = e.currentTarget; b.disabled = true; b.classList.add('band');
      try{
        await creCall('hujjatSozlamaSaqla', { rahbar: m.querySelector('#hsRahbar').value, lavozim: m.querySelector('#hsLavozim').value, imzo: yangiImzo === undefined ? undefined : yangiImzo });
        m.classList.remove('on'); toast('Hujjat sozlamalari saqlandi', 'ok');
      }catch(err){ b.disabled = false; b.classList.remove('band'); toast(err.message, 'err'); }
    });
  }

  window.UndiruvPanel = { yukla: undYukla, chiz: undChiz, U, sozlamaOyna, imzoTozala };
})();
