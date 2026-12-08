/* ==================================================================
   V286 — VIP AUKSION (admin panel bo'limi)
   * Lot yaratish: raqam, operator, boshlang'ich narx, oshish foizi (odatiy 15%), hudud, vaqt.
   * Lotlar: jonli holat, taymer, joriy narx, yetakchi, bekor qilish.
   * Ishtirokchilar: pasport ma'lumotlari, tasdiqlash / rad etish.
   Server: netlify/functions/auksion.js (adm_* amallar, 'numbers' ruxsati)
   ================================================================== */
(function(){
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const son = (n) => Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const p2 = (n) => String(n).padStart(2, '0');
  const sv = (ts) => { const d = new Date(Number(ts) + 5 * 3600000); return p2(d.getUTCDate()) + '.' + p2(d.getUTCMonth() + 1) + '.' + d.getUTCFullYear() + ' ' + p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()); };
  const raqam = (d9) => { const s = String(d9 || ''); return s.length === 9 ? '+998 ' + s.slice(0, 2) + ' ' + s.slice(2, 5) + '-' + s.slice(5, 7) + '-' + s.slice(7) : s; };
  const toast = (m, t) => { if(typeof panelToast === 'function') panelToast(m, t); else alert(m); };
  const S = { bolim: 'lotlar', lotlar: [], ish: [], filtr: 'kutish', tm: 0, eski: {} };

  async function api(action, extra, qayta){
    const u = firebase.auth().currentUser; if(!u) throw new Error('Avval tizimga kiring');
    const tok = await u.getIdToken(!!qayta);
    let r;
    try{ r = await fetch('/.netlify/functions/auksion', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tok }, body: JSON.stringify(Object.assign({ action }, extra || {})) }); }
    catch(e){ throw new Error('Internet bilan aloqa yo‘q'); }
    const j = await r.json().catch(() => null);
    if(r.status === 401 && !qayta) return api(action, extra, true);
    if(!j || !j.ok) throw new Error((j && j.error) || ('Server xatosi (HTTP ' + r.status + ')'));
    return j;
  }

  const HOL = { faol: ['Jonli', 'g'], yopilmoqda: ['Yopilmoqda', 'a'], rejada: ['Rejada', 'b'], yakunlandi: ['Yakunlandi', 'n'], bekor: ['Bekor qilingan', 'r'] };
  const ISH = { kutish: ['Tekshiruvda', 'a'], tasdiq: ['Tasdiqlangan', 'g'], rad: ['Rad etilgan', 'r'] };

  function skelet(){
    const p = $('#paneAuksion'); if(!p || p.dataset.tayyor) return p;
    p.dataset.tayyor = '1';
    p.innerHTML = '<div class="aup">' +
      '<div class="aup-h"><div><h2>🔨 VIP Auksion <span class="aup-jonli" id="auJonli"><i></i>JONLI</span></h2><p>Haftalik ochiq auksion: lot yarating, ishtirokchilarni tasdiqlang, savdoni jonli kuzating.</p></div>' +
        '<button type="button" class="aup-btn asosiy" data-au-yangi>+ Yangi lot</button></div>' +
      '<div class="aup-stat" id="auStat"></div>' +
      '<div class="aup-tab"><button type="button" data-au-b="lotlar" class="on">Lotlar</button><button type="button" data-au-b="ish">Ishtirokchilar <span id="auKutSon" class="aup-son" hidden>0</span></button>' +
        '<a class="aup-ochiq" href="/#/auksion" target="_blank" rel="noopener">Saytda ko‘rish ↗</a></div>' +
      '<div id="auTana"></div></div>';
    p.addEventListener('click', bosish);
    return p;
  }

  function statChiz(){
    const f = S.lotlar.filter(l => l.holat === 'faol' || l.holat === 'yopilmoqda'), r = S.lotlar.filter(l => l.holat === 'rejada');
    const y = S.lotlar.filter(l => l.holat === 'yakunlandi' && l.natija && l.natija.narx);
    const kut = S.ish.filter(i => i.holat === 'kutish').length;
    const st = S.stat || {};
    const yangi = [['Jonli lotlar', f.length, 'g'], ['👁 Hozir onlayn', (st.onlayn || 0) + (S.onlIsh ? ' · ' + S.onlIsh + ' ishtirokchi' : ''), 'g'], ['Faol ishtirokchilar', st.ishtirokchi || 0, 'n'], ['Jami taklif (faol)', st.stavka || 0, 'o'], ['Rejada', r.length, 'b'], ['Sotilgan', y.length + ' · ' + son(y.reduce((a, l) => a + l.natija.narx, 0)) + ' so‘m', 'o'], ['Tekshiruvda', kut, kut ? 'a' : 'n'], ['Jami ro‘yxatdan o‘tgan', S.ish.length, 'n']];
    const box = $('#auStat');
    if(box.children.length !== yangi.length) box.innerHTML = yangi.map(x => '<div class="aup-s ' + x[2] + '"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>').join('');
    else yangi.forEach((x, i) => { const el = box.children[i], b = el.querySelector('b'); el.className = 'aup-s ' + x[2]; if(b.textContent !== String(x[1])){ b.textContent = x[1]; el.classList.add('oz'); setTimeout(() => el.classList.remove('oz'), 900); } });
    const j = $('#auJonli'); if(j) j.title = 'Oxirgi yangilanish: ' + new Date().toLocaleTimeString();
    const b = $('#auKutSon'); if(b){ b.textContent = kut; b.hidden = !kut; }
    const t = $('#auTabSon'); if(t){ t.textContent = kut; t.style.display = kut ? '' : 'none'; }
  }

  function lotlarChiz(){
    if(!S.lotlar.length) return '<div class="aup-bosh">Hali lot yo‘q. <b>«+ Yangi lot»</b> tugmasi bilan birinchi auksionni e’lon qiling.</div>';
    return '<div class="aup-lotlar">' + S.lotlar.map(l => {
      const h = HOL[l.holat] || HOL.rejada, n = l.natija;
      const eski = S.eski[l.id], yangiS = eski !== undefined && eski !== l.stavkaSoni;
      return '<div class="aup-lot ' + h[1] + (yangiS ? ' yangi' : '') + (l.qatnashchilar && l.qatnashchilar.length ? ' keng' : '') + '">' +
        '<div class="aup-lot-h"><span class="aup-chip ' + h[1] + '">' + (h[1] === 'g' ? '<i></i>' : '') + h[0] + '</span><span class="aup-op">' + esc(l.operator || '') + '</span><span class="aup-koz" title="Hozir shu lotni ko‘rib turganlar">👁 ' + (l.onlayn || 0) + '</span><span class="aup-id">№' + esc(String(l.id).slice(-5).toUpperCase()) + '</span></div>' +
        '<div class="aup-raqam">' + esc(l.raqam) + '</div>' +
        '<div class="aup-g">' +
          '<div><span>Boshlang‘ich</span><b>' + son(l.boshNarx) + '</b></div>' +
          '<div><span>Har stavka</span><b>+' + (l.foiz || 15) + '% · keyingi ' + son(l.keyingi) + '</b></div>' +
          '<div><span>Joriy</span><b class="o">' + (l.stavkaSoni ? son(l.joriy) : '—') + '</b></div>' +
          '<div><span>Stavka / ishtirokchi</span><b>' + l.stavkaSoni + ' / ' + l.ishtirokchiSoni + '</b></div></div>' +
        '<div class="aup-vaqt">🕐 ' + sv(l.boshlanish) + ' → ' + sv(l.tugash) + (l.uzaytirildi ? ' <em>(+' + l.uzaytirildi + '× uzaytirildi)</em>' : '') +
          (l.holat === 'faol' || l.holat === 'rejada' ? ' · <b data-au-tm data-t="' + (l.holat === 'rejada' ? l.boshlanish : l.tugash) + '"></b>' : '') + '</div>' +
        (l.yetakchi && l.holat !== 'yakunlandi' ? '<div class="aup-yet">👑 Yetakchi: <b>' + esc(l.yetakchi) + '</b> · ' + esc(raqam(l.yetakchiTel)) + '</div>' : '') +
        (l.qatnashchilar ? '<div class="aup-qat"><div class="aup-qat-h"><b>Ishtirokchilar · ' + l.qatnashchilar.length + '</b><span>jonli <i></i></span></div>' +
          (l.qatnashchilar.length ? '<table><thead><tr><th>#</th><th>Kod</th><th>F.I.Sh. / telefon</th><th>Eng yuqori</th><th>Taklif</th></tr></thead><tbody>' +
            l.qatnashchilar.map((q, i) => '<tr class="' + (i === 0 && q.narx ? 'top' : '') + (q.holat === 'kutish' ? ' kut' : '') + '"><td>' + (i + 1) + '</td><td class="mono">' + esc(q.kod) + '</td><td><b>' + esc(q.fish || '—') + '</b>' + (q.holat === 'kutish' ? ' <em>tekshiruvda</em>' : '') + '<br><a href="tel:+998' + esc(q.tel || '') + '">' + esc(raqam(q.tel)) + '</a></td><td class="o">' + (q.narx ? son(q.narx) : '—') + '</td><td>' + (q.soni || 0) + '</td></tr>').join('') + '</tbody></table>'
          : '<p class="aup-izoh">Hali hech kim taklif bermadi.</p>') +
          (l.oxirgi && l.oxirgi.length ? '<div class="aup-oxirgi">' + l.oxirgi.slice(0, 5).map(o => '<span><b>' + esc(o.kod) + '</b> ' + son(o.narx) + ' · ' + sv(o.at).slice(-5) + '</span>').join('') + '</div>' : '') + '</div>' : '') +
        (l.holat === 'yakunlandi' ? '<div class="aup-nat">' + (n && n.kod ? '🏆 G‘olib <b>' + esc(n.kod) + '</b>' + (l.yetakchiTel ? ' · ' + esc(raqam(l.yetakchiTel)) : '') + ' · <b>' + son(n.narx) + ' so‘m</b><br><small>G‘olib bilan bog‘laning: 24 soat ichida to‘lov va shartnoma.</small>' : 'Stavkasiz yakunlandi') + '</div>' : '') +
        '<div class="aup-a">' +
          (!l.stavkaSoni && l.holat !== 'yakunlandi' && l.holat !== 'bekor' ? '<button type="button" class="aup-btn" data-au-tahrir="' + esc(l.id) + '">Tahrirlash</button>' : '') +
          (l.holat !== 'yakunlandi' && l.holat !== 'bekor' ? '<button type="button" class="aup-btn xavf" data-au-bekor="' + esc(l.id) + '">Bekor qilish</button>' : '') +
          (l.holat === 'yakunlandi' && l.yetakchiTel ? '<a class="aup-btn" href="tel:+998' + esc(l.yetakchiTel) + '">📞 Qo‘ng‘iroq</a>' : '') +
        '</div></div>';
    }).join('') + '</div>';
  }

  function ishChiz(){
    const r = S.ish.filter(i => S.filtr === 'hammasi' || i.holat === S.filtr);
    const sanoq = (h) => S.ish.filter(i => h === 'hammasi' || i.holat === h).length;
    return '<div class="aup-f">' + [['kutish', 'Tekshiruvda'], ['tasdiq', 'Tasdiqlangan'], ['rad', 'Rad etilgan'], ['hammasi', 'Hammasi']].map(f => '<button type="button" data-au-f="' + f[0] + '" class="' + (S.filtr === f[0] ? 'on' : '') + '">' + f[1] + ' <small>' + sanoq(f[0]) + '</small></button>').join('') + '</div>' +
      (!r.length ? '<div class="aup-bosh">Bu bo‘limda ariza yo‘q.</div>' :
      '<div class="aup-ish">' + r.map(i => {
        const h = ISH[i.holat] || ISH.kutish;
        const yosh = i.tugilgan ? Math.floor((Date.now() - Date.parse(i.tugilgan)) / (365.25 * 864e5)) : '';
        return '<div class="aup-i">' +
          '<div class="aup-i-h"><b>' + esc(i.fish) + '</b><span class="aup-chip ' + h[1] + '">' + h[0] + '</span><span class="aup-id">' + esc(i.kod) + '</span></div>' +
          '<div class="aup-i-g">' +
            '<div><span>Telefon</span><b>' + esc(raqam(i.tel || i.id)) + '</b></div>' +
            '<div><span>Pasport</span><b class="mono">' + esc(String(i.pasport || '').replace(/^([A-Z]{2})/, '$1 ')) + '</b></div>' +
            '<div><span>JSHSHIR</span><b class="mono">' + esc(i.jshshir) + '</b></div>' +
            '<div><span>Tug‘ilgan</span><b>' + esc(String(i.tugilgan || '').split('-').reverse().join('.')) + (yosh ? ' <small>(' + yosh + ' yosh)</small>' : '') + '</b></div>' +
            '<div class="keng"><span>Manzil</span><b>' + esc(i.manzil) + '</b></div>' +
            '<div><span>Ariza</span><b>' + sv(i.at) + '</b></div>' +
            (i.sabab && i.holat === 'rad' ? '<div class="keng"><span>Rad sababi</span><b>' + esc(i.sabab) + '</b></div>' : '') +
          '</div>' +
          '<div class="aup-a">' +
            (i.holat !== 'tasdiq' ? '<button type="button" class="aup-btn yashil" data-au-tasdiq="' + esc(i.tel || i.id) + '">✓ Tasdiqlash</button>' : '') +
            (i.holat !== 'rad' ? '<button type="button" class="aup-btn xavf" data-au-rad="' + esc(i.tel || i.id) + '">Rad etish</button>' : '') +
          '</div></div>';
      }).join('') + '</div>');
  }

  function chiz(){
    skelet(); statChiz();
    const t = $('#auTana'); if(!t) return;
    t.innerHTML = S.bolim === 'lotlar' ? lotlarChiz() : ishChiz();
    document.querySelectorAll('[data-au-b]').forEach(b => b.classList.toggle('on', b.dataset.auB === S.bolim));
    tik();
  }
  function tik(){
    const n = Date.now();
    document.querySelectorAll('[data-au-tm]').forEach(el => {
      const ms = Math.max(0, +el.dataset.t - n);
      const k = Math.floor(ms / 864e5), s = Math.floor(ms % 864e5 / 36e5), d = Math.floor(ms % 36e5 / 6e4), sn = Math.floor(ms % 6e4 / 1e3);
      el.textContent = (k ? k + ' kun ' : '') + p2(s) + ':' + p2(d) + ':' + p2(sn);
    });
  }

  async function yukla(jim){
    skelet();
    if(!jim && !S.lotlar.length) $('#auTana').innerHTML = '<div class="aup-bosh">Yuklanmoqda…</div>';
    try{
      const [a, b] = await Promise.all([api('adm_royxat'), api('adm_ishtirokchilar')]);
      S.lotlar = a.lotlar || []; S.ish = b.royxat || []; S.stat = a.stat || null; S.onlIsh = a.onlaynIshtirokchi || 0;
      const t = $('#auTana'); if(t) t.classList.toggle('jim', !!jim);
      chiz();
      S.eski = {}; S.lotlar.forEach(l => { S.eski[l.id] = l.stavkaSoni; });
    }catch(e){ if(!jim) $('#auTana').innerHTML = '<div class="aup-bosh xato">' + esc(e.message) + '</div>'; }
    clearInterval(S.tm);
    S.tm = setInterval(() => {
      const p = $('#paneAuksion'); if(!p || !p.offsetParent){ clearInterval(S.tm); return; }
      tik();
      S.sanoq = (S.sanoq || 0) + 1;
      if(S.sanoq % 5 === 0 && !document.hidden && !$('.aup-oyna') && !S.yuklanmoqda){ S.yuklanmoqda = true; yukla(true).finally(() => { S.yuklanmoqda = false; }); }
    }, 1000);
  }

  /* ---------- oynalar ---------- */
  function oyna(html, ulash){
    const m = document.createElement('div'); m.className = 'ark-oyna aup-oyna';
    m.innerHTML = '<div class="ark-quti aup-quti">' + html + '</div>';
    document.body.appendChild(m); requestAnimationFrame(() => m.classList.add('on'));
    const yop = () => { m.classList.remove('on'); setTimeout(() => m.remove(), 250); };
    m.addEventListener('click', (e) => { if(e.target === m || e.target.closest('[data-yop]')) yop(); });
    ulash && ulash(m, yop);
  }
  const dtl = (ts) => { const d = new Date(ts); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + 'T' + p2(d.getHours()) + ':' + p2(d.getMinutes()); };
  function lotOyna(l){
    const kel = new Date(); kel.setMinutes(0, 0, 0); kel.setHours(kel.getHours() + 1);
    const bosh = l ? l.boshlanish : kel.getTime(), davom = l ? (l.tugash - l.boshlanish) : 7 * 864e5;
    const DAV = [[36e5, '1 soat'], [3 * 36e5, '3 soat'], [864e5, '1 kun'], [3 * 864e5, '3 kun'], [7 * 864e5, '7 kun (haftalik)'], [0, 'Boshqa — tugash vaqtini tanlash']];
    const tanlangan = DAV.some(d => d[0] === davom) ? davom : 0;
    oyna('<button type="button" class="ark-x" data-yop>✕</button><h3>' + (l ? 'Lotni tahrirlash' : 'Yangi auksion lot') + '</h3>' +
      '<div class="aup-form">' +
        '<label class="keng">Telefon raqami<input id="auR" placeholder="90 777 77 77" value="' + esc(l ? l.d9 || String(l.raqam).replace(/\D/g, '').slice(-9) : '') + '" inputmode="numeric"></label>' +
        '<label>Operator<select id="auOp">' + ['Beeline', 'Ucell', 'Mobiuz', 'Uzmobile', 'Humans'].map(o => '<option' + (l && l.operator === o ? ' selected' : '') + '>' + o + '</option>').join('') + '</select></label>' +
        '<label>Boshlang‘ich narx (so‘m)<input id="auB" inputmode="numeric" value="' + (l ? son(l.boshNarx) : '') + '" placeholder="5 000 000"></label>' +
        '<label>Har stavkada oshish (%)<input id="auQ" inputmode="numeric" value="' + (l ? (l.foiz || 15) : 15) + '" placeholder="15"></label>' +
        '<label>Hudud<select id="auH">' + ['Toshkent sh.', 'Toshkent vil.', 'Andijon', 'Buxoro', 'Farg‘ona', 'Jizzax', 'Xorazm', 'Namangan', 'Navoiy', 'Qashqadaryo', 'Qoraqalpog‘iston', 'Samarqand', 'Sirdaryo', 'Surxondaryo', 'Butun respublika'].map(h => '<option' + (l && l.hudud === h ? ' selected' : '') + '>' + h + '</option>').join('') + '</select></label>' +
        '<p class="aup-izoh keng" id="auMisol"></p>' +
        '<label>Boshlanish<input id="auBosh" type="datetime-local" value="' + dtl(bosh) + '"></label>' +
        '<label>Davomiyligi<select id="auDav">' + DAV.map(d => '<option value="' + d[0] + '"' + (d[0] === tanlangan ? ' selected' : '') + '>' + d[1] + '</option>').join('') + '</select></label>' +
        '<label id="auTugL" ' + (tanlangan ? 'hidden' : '') + '>Tugash<input id="auTug" type="datetime-local" value="' + dtl(bosh + davom) + '"></label>' +
        '<label class="keng">Tavsif (ixtiyoriy)<textarea id="auT" rows="2" maxlength="300" placeholder="Masalan: 7 ta yetti, eng kuchli kombinatsiya">' + esc(l ? l.tavsif : '') + '</textarea></label>' +
      '</div>' +
      '<p class="aup-izoh">Stavka qo‘yilgach lotni o‘zgartirib bo‘lmaydi. Mijoz narx yozmaydi — tizim keyingi narxni o‘zi hisoblaydi. Oxirgi 2 daqiqada stavka qo‘yilsa, muddat avtomatik 2 daqiqaga uzayadi.</p>' +
      '<div class="ark-amal"><button type="button" class="aup-btn" data-yop>Bekor</button><button type="button" class="aup-btn asosiy" data-saqla>' + (l ? 'Saqlash' : 'E’lon qilish') + '</button></div>',
    (m, yop) => {
      const pul = (id) => { const i = $(id, m); i.addEventListener('input', () => { const v = i.value.replace(/\D/g, ''); i.value = v ? son(+v) : ''; }); };
      pul('#auB');
      const misol = () => { const b = +$('#auB', m).value.replace(/\D/g, ''), f = +$('#auQ', m).value.replace(/\D/g, '') || 15; let x = b, q = []; for(let i = 0; i < 4 && b; i++){ q.push(son(x)); x = Math.ceil(x * (1 + f / 100) / 1000) * 1000; } $('#auMisol', m).innerHTML = b ? 'Narxlar zanjiri: <b>' + q.join(' → ') + ' → …</b>' : 'Har bir keyingi taklif joriy narxdan avtomatik shuncha foiz yuqori bo‘ladi.'; };
      $('#auB', m).addEventListener('input', misol); $('#auQ', m).addEventListener('input', misol); misol();
      $('#auDav', m).addEventListener('change', (e) => { $('#auTugL', m).hidden = e.target.value !== '0'; });
      $('[data-saqla]', m).addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        const boshlanish = new Date($('#auBosh', m).value).getTime();
        const dv = +$('#auDav', m).value;
        const tugash = dv ? boshlanish + dv : new Date($('#auTug', m).value).getTime();
        btn.disabled = true; btn.textContent = 'Saqlanmoqda…';
        try{
          await api('adm_lot_saqla', { id: l ? l.id : undefined, raqam: $('#auR', m).value, operator: $('#auOp', m).value, boshNarx: +$('#auB', m).value.replace(/\D/g, ''), foiz: +$('#auQ', m).value.replace(/\D/g, '') || 15, hudud: $('#auH', m).value, boshlanish, tugash, tavsif: $('#auT', m).value });
          yop(); toast(l ? 'Lot yangilandi' : '🔨 Lot e’lon qilindi', 'success'); S.bolim = 'lotlar'; yukla();
        }catch(err){ btn.disabled = false; btn.textContent = l ? 'Saqlash' : 'E’lon qilish'; toast(err.message, 'error'); }
      });
    });
  }
  function radOyna(tel){
    const i = S.ish.find(x => (x.tel || x.id) === tel) || {};
    oyna('<button type="button" class="ark-x" data-yop>✕</button><h3>Arizani rad etish</h3><p class="aup-izoh"><b>' + esc(i.fish) + '</b> (' + esc(i.kod) + ') — sabab mijozga Telegram orqali yuboriladi. <b>Faol auksionlardagi barcha stavkalari bekor qilinadi</b>, narx va yetakchi qolgan stavkalardan qayta hisoblanadi.</p>' +
      '<div class="aup-sabablar">' + ['Pasport ma’lumotlari noto‘g‘ri', 'JSHSHIR pasportga mos emas', 'F.I.Sh. to‘liq emas', 'Manzil to‘liq emas', 'Telefon egasi boshqa shaxs'].map(s => '<button type="button" data-s>' + s + '</button>').join('') + '</div>' +
      '<textarea id="auSab" rows="2" maxlength="200" placeholder="Sabab"></textarea>' +
      '<div class="ark-amal"><button type="button" class="aup-btn" data-yop>Bekor</button><button type="button" class="aup-btn xavf" data-ok>Rad etish</button></div>',
    (m, yop) => {
      m.addEventListener('click', async (e) => {
        const s = e.target.closest('[data-s]'); if(s){ $('#auSab', m).value = s.textContent; return; }
        const ok = e.target.closest('[data-ok]'); if(!ok) return;
        const sabab = $('#auSab', m).value.trim(); if(!sabab){ toast('Sababni yozing', 'error'); return; }
        ok.disabled = true;
        try{ const j = await api('adm_tasdiq', { tel, holat: 'rad', sabab }); yop(); toast('Ariza rad etildi' + (j.bekorLot ? ' · ' + j.bekorLot + ' ta lotdagi stavkalari bekor qilindi' : ''), 'success'); yukla(); }
        catch(err){ ok.disabled = false; toast(err.message, 'error'); }
      });
    });
  }

  async function bosish(e){
    const t = e.target;
    const b = t.closest('[data-au-b]'); if(b){ S.bolim = b.dataset.auB; chiz(); return; }
    const f = t.closest('[data-au-f]'); if(f){ S.filtr = f.dataset.auF; chiz(); return; }
    if(t.closest('[data-au-yangi]')) return lotOyna(null);
    const tr = t.closest('[data-au-tahrir]'); if(tr) return lotOyna(S.lotlar.find(l => l.id === tr.dataset.auTahrir));
    const bk = t.closest('[data-au-bekor]');
    if(bk){
      if(!confirm('Lot bekor qilinsinmi? Saytdan olib tashlanadi.')) return;
      try{ await api('adm_lot_bekor', { id: bk.dataset.auBekor }); toast('Lot bekor qilindi', 'success'); yukla(); }catch(err){ toast(err.message, 'error'); }
      return;
    }
    const ts = t.closest('[data-au-tasdiq]');
    if(ts){
      ts.disabled = true; ts.textContent = '…';
      try{ await api('adm_tasdiq', { tel: ts.dataset.auTasdiq, holat: 'tasdiq' }); toast('✓ Ishtirokchi tasdiqlandi — mijozga xabar ketdi', 'success'); yukla(); }
      catch(err){ ts.disabled = false; ts.textContent = '✓ Tasdiqlash'; toast(err.message, 'error'); }
      return;
    }
    const rd = t.closest('[data-au-rad]'); if(rd) return radOyna(rd.dataset.auRad);
  }

  window.AuksionPanel = { yukla, S };
})();
