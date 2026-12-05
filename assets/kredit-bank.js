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
  function undChiz(){
    const p = $('#paneUndiruv'); if(!p) return;
    const K = KS(), now = Date.now(), kurs = KURS();
    const r = royxat();
    const e = (x) => String(x.d.currency || '').toUpperCase() === 'USD' ? x.kechSumma * kurs : x.kechSumma;
    const jami = r.reduce((a, x) => a + e(x), 0), bugun = r.filter(x => x.bugunKerak);
    const vada = r.filter(x => x.oxirgi && x.oxirgi.vadaSana && x.oxirgi.vadaSana + 86400000 > now);
    const bos = K.BOSQICHLAR.map(b => { const l = r.filter(x => x.bosqich.n === b.n); return Object.assign({}, b, { soni: l.length, summa: l.reduce((a, x) => a + e(x), 0) }); });
    let l = U.bosqich === 'bugun' ? bugun : U.bosqich === 'vada' ? vada : U.bosqich === 'hammasi' ? r : r.filter(x => String(x.bosqich.n) === String(U.bosqich));
    const q = U.qidir.trim().toLowerCase().replace(/\s+/g, '');
    if(q) l = l.filter(x => ((x.d.customerName || '') + (x.d.number || '') + (x.d.customerPhone || '') + (x.d.contractId || '')).toLowerCase().replace(/\s+/g, '').includes(q));
    l.sort((a, b) => b.bosqich.n - a.bosqich.n || b.dpd - a.dpd);
    const qisqa = (n) => n >= 1e9 ? (n / 1e9).toFixed(1) + ' mlrd' : n >= 1e6 ? (n / 1e6).toFixed(1) + ' mln' : son(n);
    p.innerHTML = '<div class="un-wrap">' +
      '<header class="un-hero"><div><div class="ks-eyebrow"><i></i>Undiruv markazi</div><h2>Qarzni qaytarish</h2><p>Kechikkan mijozlar kechikish kunlariga qarab 5 bosqichda. Har bir aloqa natijasi yoziladi — keyingi admin nima qilinganini ko‘radi.</p></div>' +
        '<div class="un-hero-k"><div><span>Muddati o‘tgan qarz</span><b>' + qisqa(jami) + ' <small>so‘m</small></b></div><div><span>Qarzdorlar</span><b>' + r.length + '</b></div><div class="un-bugun"><span>Bugun aloqa kerak</span><b>' + bugun.length + '</b></div></div></header>' +
      '<div class="un-bosq">' +
        '<button type="button" class="un-b un-b-bugun' + (U.bosqich === 'bugun' ? ' on' : '') + '" data-un="bugun"><span class="un-b-n">' + bugun.length + '</span><b>Bugun</b><small>aloqa qilish kerak</small></button>' +
        bos.map(b => '<button type="button" class="un-b' + (String(U.bosqich) === String(b.n) ? ' on' : '') + '" data-un="' + b.n + '" style="--bc:' + BRANG[b.n] + '"><span class="un-b-n">' + b.soni + '</span><b>' + b.n + '. ' + b.nom + '</b><small>' + (b.gacha > 1e6 ? b.dan + '+ kun' : b.dan + '–' + b.gacha + ' kun') + ' · ' + qisqa(b.summa) + '</small></button>').join('') +
        '<button type="button" class="un-b' + (U.bosqich === 'vada' ? ' on' : '') + '" data-un="vada" style="--bc:#2FD48F"><span class="un-b-n">' + vada.length + '</span><b>Va’da berganlar</b><small>sana kutilmoqda</small></button>' +
      '</div>' +
      '<div class="un-ctl"><input type="search" id="unQidir" placeholder="Ism, raqam, telefon…" value="' + esc(U.qidir) + '"><button type="button" class="ark-btn" data-un="hammasi">Hammasi (' + r.length + ')</button><button type="button" class="ark-btn" id="unYangila">↻ Yangilash</button></div>' +
      (U.bosqich !== 'bugun' && U.bosqich !== 'vada' && U.bosqich !== 'hammasi' ? (() => { const b = K.BOSQICHLAR[Number(U.bosqich) - 1]; return '<div class="un-qoida" style="--bc:' + BRANG[b.n] + '"><b>' + b.n + '-bosqich: ' + b.nom + '</b> — ' + esc(b.amal) + '</div>'; })() : '') +
      (!l.length ? '<div class="ark-bosh"><b>' + (U.bosqich === 'bugun' ? '🎉 Bugun aloqa qilinadigan mijoz yo‘q' : 'Bu yerda hech kim yo‘q') + '</b><p>' + (U.bosqich === 'bugun' ? 'Hamma qarzdorlar bilan oxirgi 3 kunda bog‘lanilgan yoki va’da sanasi kelmagan.' : 'Filtrni o‘zgartiring.') + '</p></div>' :
      '<div class="un-list">' + l.map((x, i) => {
        const d = x.d, usd = String(d.currency || '').toUpperCase() === 'USD', o = x.oxirgi;
        return '<article class="un-k" style="--i:' + Math.min(i, 12) + ';--bc:' + BRANG[x.bosqich.n] + '">' +
          '<div class="un-k-h"><span class="un-dpd"><b>' + x.dpd + '</b><i>kun</i></span><div class="un-k-m"><b>' + esc(d.customerName || '—') + '</b><small>' + esc(d.number || '') + ' · № ' + esc(d.contractId || d.id) + '</small></div>' +
            '<span class="un-bt">' + x.bosqich.n + '. ' + x.bosqich.nom + '</span></div>' +
          '<div class="un-k-g"><span><i>Kechikkan</i><b class="ks-minus">' + son(x.kechSumma) + (usd ? ' $' : ' so‘m') + '</b><small>' + x.kechSoni + ' ta oy</small></span>' +
            '<span><i>Qolgan qarz</i><b>' + son(x.qarz) + (usd ? ' $' : ' so‘m') + '</b></span>' +
            '<span><i>Telefon</i><b>' + (d.customerPhone ? '<a href="tel:' + esc(String(d.customerPhone).replace(/[^\d+]/g, '')) + '">' + esc(d.customerPhone) + '</a>' : '—') + '</b></span></div>' +
          (o ? '<div class="un-oxirgi"><span class="un-nt c-' + (NATIJA_RANG[o.natija] || 'n') + '">' + (NATIJA[o.natija] || o.natija) + '</span><span>' + (TUR[o.tur] || '') + ' · ' + sanaQ(o.at) + ' · ' + esc(String(o.kim || '').split('@')[0]) + '</span>' +
              (o.vadaSana ? '<span class="un-vada">🤝 va’da: <b>' + sana(o.vadaSana) + '</b></span>' : '') + (o.izoh ? '<p>“' + esc(o.izoh) + '”</p>' : '') + '</div>'
            : '<div class="un-oxirgi bosh">Hali aloqa qilinmagan</div>') +
          (x.yozuvlar.length > 1 ? '<details class="un-tarix"><summary>Aloqa tarixi (' + x.yozuvlar.length + ')</summary>' + x.yozuvlar.slice(1, 12).map(y => '<div><i class="c-' + (NATIJA_RANG[y.natija] || 'n') + '"></i><span>' + sanaQ(y.at) + '</span><b>' + (TUR[y.tur] || '') + ' — ' + (NATIJA[y.natija] || '') + '</b>' + (y.izoh ? '<em>' + esc(y.izoh) + '</em>' : '') + '</div>').join('') + '</details>' : '') +
          '<div class="un-k-a"><button type="button" class="ark-btn un-yoz" data-un-yoz="' + esc(d.id) + '">📞 Natija yozish</button>' +
            '<button type="button" class="ark-btn' + (x.bosqich.n >= 4 ? ' un-xat-on' : '') + '" data-un-xat="' + esc(d.id) + '">📄 Talabnoma</button>' +
            '<button type="button" class="ark-btn" data-un-mijoz="' + esc(d.contractId || d.id) + '">👤 Mijoz</button></div>' +
        '</article>'; }).join('') + '</div>') +
      '</div>';
    p.querySelectorAll('[data-un]').forEach(b => b.addEventListener('click', () => { U.bosqich = b.dataset.un; undChiz(); }));
    const qi = $('#unQidir'); qi.addEventListener('input', () => { U.qidir = qi.value; const pos = qi.selectionStart; undChiz(); const n = $('#unQidir'); n.focus(); try{ n.setSelectionRange(pos, pos); }catch(e){} });
    $('#unYangila').addEventListener('click', () => undYukla(true));
    p.querySelectorAll('[data-un-yoz]').forEach(b => b.addEventListener('click', () => yozOyna(b.dataset.unYoz)));
    p.querySelectorAll('[data-un-xat]').forEach(b => b.addEventListener('click', async () => { const r = await pdfOch('ogohXat', { id: b.dataset.unXat }); if(r){ await undYukla(true); } }));
    p.querySelectorAll('[data-un-mijoz]').forEach(b => b.addEventListener('click', () => {
      if(window.KSPanel){ if(!window.KSPanel.S.contracts.length) window.KSPanel.S.contracts = hamma(); window.KSPanel.mijozOyna(b.dataset.unMijoz, false); }
    }));
    const t = $('#unTabSon'); if(t){ t.textContent = bugun.length; t.style.display = bugun.length ? '' : 'none'; }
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

  window.UndiruvPanel = { yukla: undYukla, chiz: undChiz, U };
})();
