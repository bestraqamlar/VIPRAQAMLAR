/* ==================================================================
   V282 — UMUMIY ARXIV (panelning eng pastidagi bo'lim)
   ------------------------------------------------------------------
   Kredit bo'limini toza saqlash uchun: krediti yopilgan va boshqa
   murojaat qilmaydigan mijozlar, yoki xato kiritilgan shartnomalar
   shu yerga o'tadi — kredit ro'yxatida joy egallamaydi.
     * Arxivga: faqat to'liq yopilgan YOKI hech narsa to'lanmagan
       (xato / qaytarildi) — sabab tanlanadi.
     * Qarzi qolgan, qisman to'lagan mijoz — arxivga EMAS, "Muammoli"ga
       (server ham shuni tekshiradi).
     * "Arxivdan chiqarish" — shartnoma avvalgi holatiga qaytadi.
   Ma'lumot: admin-credit (list / arxiv / muammoli).
   ================================================================== */
(function(){
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const son = (n) => Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const p2 = (n) => String(n).padStart(2, '0');
  const sana = (ts) => { const d = new Date(Number(ts) + 5 * 3600000); return p2(d.getUTCDate()) + '.' + p2(d.getUTCMonth() + 1) + '.' + d.getUTCFullYear(); };
  const toast = (m, t) => { if(typeof panelToast === 'function') panelToast(m, t); else alert(m); };
  const SABAB = { yopildi: 'To‘liq yopilgan', xato: 'Xato kiritilgan', qaytarildi: 'Raqam qaytarildi', boshqa: 'Boshqa sabab' };
  const SABAB_RANG = { yopildi: 'g', xato: 'r', qaytarildi: 'a', boshqa: 'b' };
  const S = { bolim: '', qidir: '', sabab: '' };

  function hamma(){ try{ return (typeof currentCreditContracts !== 'undefined' && Array.isArray(currentCreditContracts)) ? currentCreditContracts : []; }catch(e){ return []; } }
  const arxivdagilar = () => hamma().filter(d => d.arxiv);
  const KS = () => window.KreditStat;

  async function royxatniYangila(){
    try{
      const filtr = (typeof creditFilterUid !== 'undefined' && creditFilterUid) ? { viewUid: creditFilterUid } : {};
      const data = await creCall('list', filtr);
      currentCreditContracts = data.contracts || [];
      try{ if(typeof krdKeshgaYoz === 'function') krdKeshgaYoz(currentCreditContracts); }catch(e){}
    }catch(e){ throw e; }
  }

  /* sidebardagi son */
  window.arxivSoniniYangila = function(){
    const b = $('#arxivTabSon'); if(!b) return;
    const n = arxivdagilar().length;
    b.textContent = n; b.style.display = n ? '' : 'none';
  };

  /* ---------------- ARXIVGA O'TKAZISH OYNASI ---------------- */
  function oyna(html){
    let m = $('#arkOyna');
    if(!m){
      m = document.createElement('div'); m.id = 'arkOyna'; m.className = 'ark-oyna'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
      document.body.appendChild(m);
      m.addEventListener('click', (e) => { if(e.target === m || e.target.closest('[data-ark-yop]')) yop(); });
      document.addEventListener('keydown', (e) => { if(e.key === 'Escape' && m.classList.contains('on')) yop(); });
    }
    m.innerHTML = '<div class="ark-quti">' + html + '</div>';
    requestAnimationFrame(() => m.classList.add('on'));
    return m;
  }
  function yop(){ const m = $('#arkOyna'); if(m) m.classList.remove('on'); }

  function arxivgaOyna(id){
    const d = hamma().find(x => x.id === id); if(!d) return;
    const sh = KS() ? KS().shartnoma(d, Date.now()) : null;
    const v = (n) => son(n) + (sh && sh.usd ? ' $' : ' so‘m');
    const toliq = sh ? (sh.tolangan >= sh.jami - 0.5 || d.contractStatus === 'completed') : false;
    const hechNarsa = sh ? sh.tolangan <= sh.birinchi + 0.5 : false;
    const qarzli = !toliq && !hechNarsa;
    const m = oyna(
      '<div class="ark-h"><span class="ark-ic ' + (qarzli ? 'r' : 'b') + '">' + (qarzli ? '⚠' : '🗄') + '</span><div><b>' + esc(d.customerName || '—') + '</b><small>' + esc(d.number || '') + ' · № ' + esc(d.contractId || d.id) + '</small></div><button type="button" class="ark-x" data-ark-yop aria-label="Yopish">✕</button></div>' +
      (sh ? '<div class="ark-sum"><span>Jami <b>' + v(sh.jami) + '</b></span><span>To‘langan <b class="ks-plus">' + v(sh.tolangan) + '</b></span><span>Qarz <b class="' + (sh.qarz > 0 ? 'ks-minus' : '') + '">' + v(sh.qarz) + '</b></span></div>' : '') +
      (qarzli
        ? '<div class="ark-ogoh"><b>Bu mijoz arxivga o‘tmaydi.</b> U qisman to‘lagan va qarzi qolgan — bunday mijoz <b>Muammoli</b> bo‘limida turishi kerak, aks holda qarz unutilib ketadi.</div>' +
          '<div class="ark-amal"><button type="button" class="ark-btn" data-ark-yop>Bekor qilish</button><button type="button" class="ark-btn ark-muammo on" data-ark-muammo="' + esc(id) + '">Muammoliga o‘tkazish</button></div>'
        : (toliq
          ? '<p class="ark-p">Kredit <b>to‘liq yopilgan</b>. Shartnoma kredit bo‘limidan chiqadi va <b>Umumiy arxiv</b>da saqlanadi. Statistika va hisobotlarda to‘lovlari qoladi. Kerak bo‘lsa istalgan vaqtda arxivdan chiqarasiz.</p>'
          : '<p class="ark-p">Mijoz <b>birinchi oydan keyin hech narsa to‘lamagan</b>. Arxivga o‘tkazish sababini tanlang — shartnoma kredit bo‘limidan, qarzdorlik va statistikadan chiqadi, eslatmalar to‘xtaydi.</p>' +
            '<div class="ark-sabab">' + ['xato', 'qaytarildi', 'boshqa'].map((k, i) => '<label><input type="radio" name="arkSabab" value="' + k + '"' + (i === 0 ? ' checked' : '') + '><span>' + SABAB[k] + '</span></label>').join('') + '</div>') +
          '<textarea id="arkIzoh" maxlength="300" placeholder="Izoh (ixtiyoriy): masalan, “raqam boshqa mijozga sotildi”"></textarea>' +
          '<div class="ark-amal"><button type="button" class="ark-btn" data-ark-yop>Bekor qilish</button><button type="button" class="ark-btn ark-arxiv on" data-ark-ok="' + esc(id) + '">Arxivga o‘tkazish</button></div>')
    );
    const ok = m.querySelector('[data-ark-ok]');
    if(ok) ok.addEventListener('click', async () => {
      const sabab = (m.querySelector('input[name="arkSabab"]:checked') || {}).value || 'yopildi';
      ok.disabled = true; ok.classList.add('band');
      try{
        await creCall('arxiv', { id, amal: 'qoy', sabab, izoh: (m.querySelector('#arkIzoh') || {}).value || '' });
        yop(); toast('Umumiy arxivga o‘tkazildi', 'ok');
        await royxatniYangila(); qaytaChiz();
      }catch(e){
        ok.disabled = false; ok.classList.remove('band');
        if(/Muammoli/i.test(String(e.message))){ yop(); return muammoliSora(id, e.message); }
        toast(e.message, 'err');
      }
    });
    const mb = m.querySelector('[data-ark-muammo]');
    if(mb) mb.addEventListener('click', async () => { mb.disabled = true; await muammoliQoy(id, true); yop(); });
  }
  function muammoliSora(id, matn){
    const m = oyna('<div class="ark-h"><span class="ark-ic r">⚠</span><div><b>Arxivga o‘tmaydi</b><small>' + esc(matn) + '</small></div><button type="button" class="ark-x" data-ark-yop>✕</button></div>' +
      '<div class="ark-amal"><button type="button" class="ark-btn" data-ark-yop>Bekor qilish</button><button type="button" class="ark-btn ark-muammo on" data-ark-muammo="1">Muammoliga o‘tkazish</button></div>');
    m.querySelector('[data-ark-muammo]').addEventListener('click', async () => { await muammoliQoy(id, true); yop(); });
  }
  async function muammoliQoy(id, qiymat){
    try{
      await creCall('muammoli', { id, qiymat });
      const d = hamma().find(x => x.id === id);
      if(d){ if(qiymat) d.muammoliQolda = { at: Date.now() }; else delete d.muammoliQolda; }
      toast(qiymat ? '“Muammoli” bo‘limiga o‘tkazildi' : '“Muammoli” belgisi olib tashlandi', 'ok');
      qaytaChiz();
    }catch(e){ toast(e.message, 'err'); }
  }
  function qaytaChiz(){
    try{ if(typeof renderCreditList === 'function') renderCreditList(currentCreditContracts); }catch(e){}
    window.arxivSoniniYangila();
    if($('#paneArxiv') && $('#paneArxiv').classList.contains('active')) chiz();
  }

  /* kredit kartochkasidagi tugmalar */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-arxivga]');
    if(a){ e.preventDefault(); e.stopPropagation(); return arxivgaOyna(a.dataset.arxivga); }
    const mq = e.target.closest('[data-muammoli]');
    if(mq){ e.preventDefault(); e.stopPropagation(); return muammoliQoy(mq.dataset.muammoli, mq.dataset.q === '1'); }
  }, true);

  /* ---------------- UMUMIY ARXIV BO'LIMI ---------------- */
  async function yukla(){
    const p = $('#paneArxiv'); if(!p) return;
    if(!hamma().length){
      p.innerHTML = '<div class="ark-wrap"><div class="ark-yuk">Yuklanmoqda…</div></div>';
      try{ await royxatniYangila(); }catch(e){ p.innerHTML = '<div class="ark-wrap"><div class="ark-bosh ks-minus">Yuklanmadi: ' + esc(e.message) + '</div></div>'; return; }
    }
    chiz();
  }

  function chiz(){
    const p = $('#paneArxiv'); if(!p) return;
    const ark = arxivdagilar();
    window.arxivSoniniYangila();
    const bolimlar = [
      { k: 'kredit', nom: 'Kredit', izoh: 'Yopilgan va xato kiritilgan shartnomalar', n: ark.length,
        ic: '<rect x="3" y="6" width="18" height="13" rx="2.4"/><path d="M3 10h18"/><path d="M7 15h4"/>' }
    ];
    if(!S.bolim){
      p.innerHTML = '<div class="ark-wrap">' +
        '<header class="ark-hero"><div class="ark-hero-ic"><svg viewBox="0 0 24 24"><rect x="2.5" y="3.5" width="19" height="5" rx="1.5"/><path d="M4.5 8.5v10a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-10M10 12.5h4"/></svg></div>' +
          '<div><h2>Umumiy arxiv</h2><p>Ishdan chiqqan yozuvlar shu yerda saqlanadi — asosiy bo‘limlarda joy egallamaydi va chalkashtirmaydi. Istalgan vaqtda qaytarish mumkin.</p></div></header>' +
        '<div class="ark-bolimlar">' + bolimlar.map((b, i) =>
          '<button type="button" class="ark-bolim" data-ark-bolim="' + b.k + '" style="--i:' + i + '"><span class="ark-bolim-ic"><svg viewBox="0 0 24 24">' + b.ic + '</svg></span>' +
          '<span class="ark-bolim-m"><b>' + b.nom + '</b><small>' + b.izoh + '</small></span><span class="ark-bolim-n">' + b.n + '</span><span class="ark-bolim-o">›</span></button>').join('') +
        '</div></div>';
      p.querySelectorAll('[data-ark-bolim]').forEach(b => b.addEventListener('click', () => { S.bolim = b.dataset.arkBolim; chiz(); }));
      return;
    }
    /* Kredit arxivi */
    const K = KS(), now = Date.now();
    let r = ark.slice().sort((a, b) => (b.arxiv.at || 0) - (a.arxiv.at || 0));
    const sanoq = { '': r.length }; Object.keys(SABAB).forEach(k => { sanoq[k] = r.filter(d => d.arxiv.sabab === k).length; });
    if(S.sabab) r = r.filter(d => d.arxiv.sabab === S.sabab);
    const q = S.qidir.trim().toLowerCase().replace(/\s+/g, '');
    if(q) r = r.filter(d => ((d.customerName || '') + (d.number || '') + (d.contractId || '') + (d.customerPhone || '')).toLowerCase().replace(/\s+/g, '').includes(q));
    p.innerHTML = '<div class="ark-wrap">' +
      '<div class="ark-top"><button type="button" class="ark-orqa" data-ark-orqa aria-label="Orqaga">‹</button><div><h2>Kredit arxivi</h2><p>' + ark.length + ' ta shartnoma · kredit bo‘limida ko‘rinmaydi</p></div></div>' +
      '<div class="ark-ctl"><input type="search" id="arkQidir" placeholder="Ism, raqam, telefon yoki shartnoma…" value="' + esc(S.qidir) + '">' +
        '<div class="ark-chips">' + [['', 'Hammasi']].concat(Object.keys(SABAB).map(k => [k, SABAB[k]])).map(([k, n]) =>
          '<button type="button" class="ark-chip' + (S.sabab === k ? ' on' : '') + (k ? ' c-' + SABAB_RANG[k] : '') + '" data-ark-sabab="' + k + '">' + n + ' <i>' + sanoq[k] + '</i></button>').join('') + '</div></div>' +
      (!r.length ? '<div class="ark-bosh"><b>' + (ark.length ? 'Mos yozuv topilmadi' : 'Arxiv bo‘sh') + '</b><p>' + (ark.length ? 'Qidiruv yoki filtrni o‘zgartiring.' : 'Kredit bo‘limida shartnomani ochib, “Umumiy arxivga” tugmasini bossangiz — shu yerga tushadi.') + '</p></div>' :
      '<div class="ark-list">' + r.map((d, i) => {
        const sh = K ? K.shartnoma(d, now) : { jami: 0, tolangan: 0, qarz: 0, usd: false };
        const v = (n) => son(n) + (sh.usd ? ' $' : ' so‘m');
        const sb = d.arxiv.sabab || 'boshqa';
        return '<article class="ark-k" style="--i:' + Math.min(i, 12) + '">' +
          '<div class="ark-k-h"><div class="ark-k-m"><b>' + esc(d.customerName || '—') + '</b><small>' + esc(d.number || '—') + ' · № ' + esc(d.contractId || d.id) + (d.customerPhone ? ' · ' + esc(d.customerPhone) : '') + '</small></div>' +
            '<span class="ark-teg c-' + (SABAB_RANG[sb] || 'b') + '">' + (SABAB[sb] || sb) + '</span></div>' +
          '<div class="ark-k-g"><span><i>Jami</i><b>' + v(sh.jami) + '</b></span><span><i>To‘langan</i><b class="ks-plus">' + v(sh.tolangan) + '</b></span>' +
            '<span><i>Arxivga o‘tgan</i><b>' + sana(d.arxiv.at) + '</b></span><span><i>Kim</i><b>' + esc(String(d.arxiv.kim || '—').split('@')[0]) + '</b></span></div>' +
          (d.arxiv.izoh ? '<p class="ark-k-i">“' + esc(d.arxiv.izoh) + '”</p>' : '') +
          '<div class="ark-k-a"><button type="button" class="ark-btn" data-ark-pdf="' + esc(d.contractId || d.id) + '">Shartnoma PDF</button>' +
            '<button type="button" class="ark-btn ark-qayt" data-ark-chiqar="' + esc(d.id) + '">↩ Arxivdan chiqarish</button></div>' +
        '</article>'; }).join('') + '</div>') +
      '</div>';
    p.querySelector('[data-ark-orqa]').addEventListener('click', () => { S.bolim = ''; chiz(); });
    const qi = p.querySelector('#arkQidir');
    qi.addEventListener('input', () => { S.qidir = qi.value; const pos = qi.selectionStart; chiz(); const n = $('#arkQidir'); n.focus(); try{ n.setSelectionRange(pos, pos); }catch(e){} });
    p.querySelectorAll('[data-ark-sabab]').forEach(b => b.addEventListener('click', () => { S.sabab = b.dataset.arkSabab; chiz(); }));
    p.querySelectorAll('[data-ark-pdf]').forEach(b => b.addEventListener('click', () => { if(typeof pdfHavolaOch === 'function') pdfHavolaOch('admin-credit', 'pdfHavola', b.dataset.arkPdf, false); }));
    p.querySelectorAll('[data-ark-chiqar]').forEach(b => b.addEventListener('click', async () => {
      const id = b.dataset.arkChiqar, d = hamma().find(x => x.id === id);
      if(!confirm('“' + ((d && d.customerName) || id) + '” shartnomasi arxivdan chiqarilib, Kredit bo‘limiga qaytarilsinmi?')) return;
      b.disabled = true; b.classList.add('band');
      try{
        await creCall('arxiv', { id, amal: 'chiqar' });
        toast('Arxivdan chiqarildi — Kredit bo‘limida', 'ok');
        await royxatniYangila(); qaytaChiz();
      }catch(e){ b.disabled = false; b.classList.remove('band'); toast(e.message, 'err'); }
    }));
  }

  window.ArxivPanel = { yukla, chiz, arxivgaOyna, S };
})();
