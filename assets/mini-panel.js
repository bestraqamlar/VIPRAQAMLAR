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
  const S = { narxlar: [], ops: ['Beeline','Ucell','Mobiuz','Uzmobile','Humans','Perfectum','Boshqa'], joriy: null, list: [], filtr: 'hammasi', q: '', ko: 150, tanl: new Set(), qid: null };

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

  /* ---------- asosiy ekran: narxlar ---------- */
  function boshChiz(){
    const P = pane(); if(!P) return;
    const jami = S.narxlar.reduce((a, x) => a + (x.n || 0), 0), band = S.narxlar.reduce((a, x) => a + (x.b || 0), 0), ak = S.narxlar.reduce((a, x) => a + (x.a || 0), 0);
    P.innerHTML = '<div class="mn">' +
      '<section class="mn-hero"><div class="mn-hero-t"><div><span class="mn-kick">' + ic('tg') + 'Yangi Telegram ilova · alohida baza</span><h2>Raqamlar narx bo‘yicha</h2>' +
        '<p>Bu yerga qo‘shilgan raqamlar faqat yangi Telegram ilovada chiqadi. Sayt, diler va «Baza raqam» avvalgidek.</p></div>' +
        '<div class="mn-hero-b"><button type="button" class="mn-btn mn-btn-g" data-mn="bot">' + ic('tg') + 'Bot va kanal</button><button type="button" class="mn-btn mn-btn-a" data-mn="qosh">' + ic('plus') + 'Raqam qo‘shish</button></div></div>' +
        '<div class="mn-kpis"><div class="mn-kpi"><b>' + son(jami) + '</b><small>sotuvda</small></div><div class="mn-kpi"><b>' + son(band) + '</b><small>band (buyurtma)</small></div>' +
        '<div class="mn-kpi"><b>' + son(ak) + '</b><small>aksiyada</small></div><div class="mn-kpi"><b>' + S.narxlar.length + '</b><small>narx</small></div></div></section>' +
      '<div class="mn-qq"><label class="mn-qi">' + ic('s') + '<input id="mnQ" inputmode="numeric" placeholder="Barcha narxlardan raqam qidirish (masalan 4444)" value="' + esc(S.qid || '') + '"></label></div>' +
      '<div id="mnQN"></div>' +
      '<div class="mn-grid">' + (S.narxlar.length ? S.narxlar.map((x) =>
        '<button type="button" class="mn-pc" data-narx="' + x.price + '">' + (x.e ? '<s class="mn-pc-e">' + son(x.e) + '</s>' : '') + '<span class="mn-pc-p">' + son(x.price) + ' <small>so‘m</small></span>' +
        '<span class="mn-pc-s"><b>' + son(x.n || 0) + '</b> sotuvda' + (x.b ? ' · <i>' + son(x.b) + ' band</i>' : '') + (x.a ? ' · <em>' + son(x.a) + ' aksiya</em>' : '') + '</span>' +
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
        (j.natija.map((x) => '<button type="button" class="mn-qr" data-narx="' + x.price + '" data-tq="' + x.d + '"><b>' + fmt(x.d) + '</b>' + opChip(x.o) + (x.f & 1 ? '<span class="mn-bd">band</span>' : '') + (x.f & 2 ? '<span class="mn-ak">aksiya</span>' : '') + '<span class="mn-qr-p">' + son(x.price) + ' so‘m</span></button>').join('') || '<div class="mn-bosh"><small>Hech narsa topilmadi</small></div>') + '</div>';
    }catch(e){ el.innerHTML = '<div class="mn-bosh"><small>' + esc(e.message) + '</small></div>'; }
  }

  /* ---------- narx ichi ---------- */
  async function narxOch(price, qidQ){
    S.joriy = +price; S.filtr = 'hammasi'; S.q = qidQ || ''; S.ko = 150; S.tanl = new Set();
    const P = pane(); P.innerHTML = '<div class="mn"><div class="mn-yukl"><span></span><span></span><span></span></div></div>';
    try{ const j = await api('narx', { price: S.joriy }); S.list = och(j.rows); if(j.ops) S.ops = j.ops; narxChiz(); }
    catch(e){ P.innerHTML = '<div class="mn"><div class="mn-bosh"><b>Ochilmadi</b><small>' + esc(e.message) + '</small><button type="button" class="mn-btn" data-mn="orqa">Orqaga</button></div></div>'; }
  }
  function korinadi(){
    const q = S.q.replace(/\D/g, '');
    return S.list.filter((x) => (S.filtr === 'hammasi' || (S.filtr === 'sotuvda' && !(x.f & 1)) || (S.filtr === 'band' && (x.f & 1)) || (S.filtr === 'aksiya' && (x.f & 2))) && (!q || x.d.indexOf(q) > -1));
  }
  function narxChiz(){
    const P = pane(); if(!P) return;
    const L = S.list, n = L.filter((x) => !(x.f & 1)).length, b = L.length - n, a = L.filter((x) => x.f & 2).length;
    const kor = korinadi();
    P.innerHTML = '<div class="mn">' +
      '<div class="mn-nh"><button type="button" class="mn-ikb" data-mn="orqa" aria-label="Orqaga">' + ic('l') + '</button>' +
        '<div class="mn-nh-t"><small>Narx</small><h2>' + son(S.joriy) + ' <span>so‘m</span></h2></div>' +
        '<div class="mn-nh-r"><button type="button" class="mn-btn" data-mn="eski" title="Ilovada narx ustida chizilgan holda ko‘rinadi">' + ic('tag') + (eskiOl() ? 'Eski narx: <s>' + son(eskiOl()) + '</s>' : 'Eski narx qo‘yish') + '</button>' +
        '<button type="button" class="mn-btn mn-btn-a" data-mn="qosh">' + ic('plus') + 'Raqam qo‘shish</button></div></div>' +
      '<div class="mn-bar"><div class="mn-seg">' + [['hammasi', 'Hammasi', L.length], ['sotuvda', 'Sotuvda', n], ['band', 'Band', b], ['aksiya', 'Aksiya', a]].map((t) =>
        '<button type="button" data-flt="' + t[0] + '" class="' + (S.filtr === t[0] ? 'on' : '') + '">' + t[1] + ' <i>' + son(t[2]) + '</i></button>').join('') + '</div>' +
        '<label class="mn-qi mn-qi-s">' + ic('s') + '<input id="mnQ2" inputmode="numeric" placeholder="Shu narx ichida qidirish" value="' + esc(S.q) + '"></label></div>' +
      '<div class="mn-tb" id="mnTb"' + (S.tanl.size ? '' : ' hidden') + '><b id="mnTbN">' + S.tanl.size + ' ta tanlandi</b>' +
        '<button type="button" class="mn-btn mn-btn-s" data-ko="aksiya1">' + ic('tag') + 'Aksiya</button><button type="button" class="mn-btn mn-btn-s" data-ko="aksiya0">Aksiyani olish</button>' +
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
    '<span class="mn-hl">' + opChip(x.o) + (x.f & 1 ? '<span class="mn-bd">band</span>' : '<span class="mn-sv">sotuvda</span>') + (x.f & 2 ? '<span class="mn-ak">aksiya</span>' : '') + '</span>' +
    '<span class="mn-ra"><button type="button" class="mn-ib' + (x.f & 2 ? ' on' : '') + '" data-bir="aksiya" data-d="' + x.d + '" title="Aksiya">' + ic('tag') + '</button>' +
    '<button type="button" class="mn-ib' + (x.f & 1 ? ' on' : '') + '" data-bir="band" data-d="' + x.d + '" title="' + (x.f & 1 ? 'Sotuvga qaytarish' : 'Band qilish') + '">' + ic('lock') + '</button>' +
    '<button type="button" class="mn-ib mn-ib-q" data-bir="ochir" data-d="' + x.d + '" title="O‘chirish">' + ic('trash') + '</button></span></label>';

  const eskiOl = () => { const x = S.narxlar.find((n) => n.price === S.joriy); return x && x.e ? x.e : 0; };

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
      const r = await api('narx', { price: S.joriy }); S.list = och(r.rows); S.tanl = new Set();
      narxChiz(); toast(xabar || 'Saqlandi', 'ok');
    }catch(e){ toast(e.message, 'err'); }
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
        '<label class="mn-f"><span>Narx (so‘m)</span><input id="mnP" inputmode="numeric" placeholder="4 700 000" value="' + (S.joriy ? son(S.joriy) : '') + '"></label>' +
        (S.narxlar.length ? '<div class="mn-chips">' + S.narxlar.slice(0, 14).map((x) => '<button type="button" data-pp="' + x.price + '">' + son(x.price) + '</button>').join('') + '</div>' : '') +
        (rejim === 'dona'
          ? '<label class="mn-f"><span>Raqam</span><input id="mnD" inputmode="tel" placeholder="90 123 45 67" autocomplete="off"></label>'
          : '<label class="mn-f"><span>Raqamlar — har qatorga bittadan (vergul bilan ham bo‘ladi)</span><textarea id="mnK" rows="8" placeholder="90 123 45 67&#10;+998 93 777 11 22&#10;977001122"></textarea><small id="mnKs" class="mn-izoh">0 ta raqam</small></label>') +
        '<div class="mn-2"><label class="mn-f"><span>Operator</span><select id="mnO"><option value="">Avtomatik (prefiksdan)</option>' + S.ops.map((o, i) => '<option value="' + i + '">' + esc(o) + '</option>').join('') + '</select></label>' +
        '<label class="mn-ck"><input type="checkbox" id="mnA"><span>Aksiya</span></label></div>' +
        '<div class="mn-m-f"><button type="button" class="mn-btn" data-y>Bekor</button><button type="button" class="mn-btn mn-btn-a" id="mnSaq">' + ic('plus') + 'Qo‘shish</button></div></div>';
      $$('[data-y]', ov).forEach((b) => b.addEventListener('click', yop));
      $$('[data-rj]', ov).forEach((b) => b.addEventListener('click', () => { rejim = b.dataset.rj; chiz(); }));
      $$('[data-pp]', ov).forEach((b) => b.addEventListener('click', () => { $('#mnP', ov).value = son(b.dataset.pp); }));
      const p = $('#mnP', ov); p.addEventListener('input', () => { const v = p.value.replace(/\D/g, ''); p.value = v ? son(v) : ''; });
      const k = $('#mnK', ov); if(k) k.addEventListener('input', () => { const n = k.value.split(/[\n,;]+/).filter((t) => { let d = t.replace(/\D/g, ''); if(d.length === 12 && d.indexOf('998') === 0) d = d.slice(3); return d.length === 9; }).length; $('#mnKs', ov).textContent = son(n) + ' ta raqam aniqlandi'; });
      const d = $('#mnD', ov); if(d) d.addEventListener('keydown', (e) => { if(e.key === 'Enter') saqla(); });
      $('#mnSaq', ov).addEventListener('click', saqla);
      (S.joriy ? (d || k) : p).focus();
    };
    async function saqla(){
      const btn = $('#mnSaq', ov); if(btn.disabled) return;
      const price = +$('#mnP', ov).value.replace(/\D/g, '');
      if(!price){ toast('Narxni yozing', 'err'); $('#mnP', ov).focus(); return; }
      const b = { price, op: $('#mnO', ov).value === '' ? null : +$('#mnO', ov).value, aksiya: $('#mnA', ov).checked };
      if(rejim === 'dona') b.d9 = $('#mnD', ov).value; else b.matn = $('#mnK', ov).value;
      btn.disabled = true; btn.textContent = 'Saqlanmoqda…';
      try{
        const j = await api('qosh', b);
        S.narxlar = j.narxlar || S.narxlar;
        let m = son(j.qoshildi) + ' ta raqam qo‘shildi';
        if(j.takrorSoni) m += ' · ' + son(j.takrorSoni) + ' tasi bazada bor edi' + (j.takror[0] ? ' (' + fmt(j.takror[0].d) + ' — ' + son(j.takror[0].price) + ')' : '');
        if(j.xatoSoni) m += ' · ' + son(j.xatoSoni) + ' qator tushunilmadi';
        toast(m, j.qoshildi ? 'ok' : 'err');
        if(rejim === 'dona' && j.qoshildi){ $('#mnD', ov).value = ''; $('#mnD', ov).focus(); btn.disabled = false; btn.innerHTML = ic('plus') + 'Qo‘shish'; }
        else if(j.qoshildi) yop();
        else { btn.disabled = false; btn.innerHTML = ic('plus') + 'Qo‘shish'; }
        if(S.joriy === price){ const r = await api('narx', { price }); S.list = och(r.rows); narxChiz(); }
        else if(S.joriy == null) boshChiz();
      }catch(e){ toast(e.message, 'err'); btn.disabled = false; btn.innerHTML = ic('plus') + 'Qo‘shish'; }
    }
    chiz();
  }

  /* ---------- hodisalar ---------- */
  function ornat(){
    const P = pane(); if(!P || P.dataset.mn) return; P.dataset.mn = '1';
    P.addEventListener('click', async (e) => {
      const t = e.target, x = t.closest('[data-mn],[data-narx],[data-flt],[data-bir],[data-ko]'); if(!x) return;
      if(x.dataset.narx){ narxOch(x.dataset.narx, x.dataset.tq || ''); return; }
      if(x.dataset.flt){ S.filtr = x.dataset.flt; S.ko = 150; narxChiz(); return; }
      if(x.dataset.mn === 'orqa'){ S.joriy = null; S.tanl = new Set(); yukla(); return; }
      if(x.dataset.mn === 'qosh'){ qoshOyna(); return; }
      if(x.dataset.mn === 'bot'){ botOyna(); return; }
      if(x.dataset.mn === 'yana'){ S.ko += 300; narxChiz(); return; }
      if(x.dataset.mn === 'eski'){
        const v = prompt('Eski narx (so‘m) — ilovada narx ustida chizilgan holda ko‘rinadi.\nOlib tashlash uchun bo‘sh qoldiring:', eskiOl() ? son(eskiOl()) : '');
        if(v === null) return;
        try{ const j = await api('eski', { price: S.joriy, eski: String(v).replace(/\D/g, '') }); S.narxlar = j.narxlar || S.narxlar; narxChiz(); toast(+String(v).replace(/\D/g, '') ? 'Eski narx qo‘yildi' : 'Eski narx olib tashlandi', 'ok'); }
        catch(e2){ toast(e2.message, 'err'); }
        return;
      }
      if(x.dataset.bir){
        e.preventDefault(); const d = x.dataset.d, r = S.list.find((y) => y.d === d); if(!r) return;
        if(x.dataset.bir === 'aksiya') return amal('belgi', [d], { aksiya: !(r.f & 2) }, r.f & 2 ? 'Aksiyadan olindi' : 'Aksiyaga qo‘shildi');
        if(x.dataset.bir === 'band') return amal('belgi', [d], { band: !(r.f & 1) }, r.f & 1 ? 'Sotuvga qaytarildi — ilovada yana chiqadi' : 'Band qilindi — ilovada ko‘rinmaydi');
        if(x.dataset.bir === 'ochir'){ if(confirm(fmt(d) + ' raqamini o‘chirasizmi?')) return amal('ochir', [d], null, 'O‘chirildi'); return; }
      }
      if(x.dataset.ko){
        const d9s = Array.from(S.tanl); const k = x.dataset.ko;
        if(k === 'bekor'){ S.tanl = new Set(); narxChiz(); return; }
        if(!d9s.length) return;
        if(k === 'kanal') return kanalOyna(d9s);
        if(k === 'aksiya1') return amal('belgi', d9s, { aksiya: true }, d9s.length + ' ta raqam aksiyaga qo‘shildi');
        if(k === 'aksiya0') return amal('belgi', d9s, { aksiya: false }, d9s.length + ' ta raqam aksiyadan olindi');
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
    if(S.joriy != null) return narxOch(S.joriy, S.q);
    if(!S.narxlar.length) P.innerHTML = '<div class="mn"><div class="mn-yukl"><span></span><span></span><span></span></div></div>';
    try{ const j = await api('royxat'); S.narxlar = j.narxlar || []; if(j.ops) S.ops = j.ops; S.kanal = j.kanal || ''; boshChiz(); }
    catch(e){ P.innerHTML = '<div class="mn"><div class="mn-bosh"><b>Yuklanmadi</b><small>' + esc(e.message) + '</small></div></div>'; }
  }
  window.MiniPanel = { yukla, _S: S };
})();
