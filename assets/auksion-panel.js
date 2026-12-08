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
  const S = { bolim: 'boshqaruv', lotlar: [], ish: [], ariza: [], filtr: 'kutish', tm: 0, eski: {}, lf: 'hammasi', lq: '', zf: 'kutish', gf: 'hammasi', dash: null, jur: null, soz: null };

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
      '<div class="aup-tab">' + [['boshqaruv', 'Boshqaruv paneli'], ['lotlar', 'Lotlar'], ['zakalat', 'Zakalatlar <span id="auZakSon" class="aup-son" hidden>0</span>'], ['ish', 'Ishtirokchilar <span id="auKutSon" class="aup-son" hidden>0</span>'], ['golib', 'G‘oliblar va to‘lovlar <span id="auGolSon" class="aup-son q" hidden>0</span>'], ['jurnal', 'Jurnal'], ['sozlama', 'Sozlamalar']].map((t, i) => '<button type="button" data-au-b="' + t[0] + '"' + (i ? '' : ' class="on"') + '>' + t[1] + '</button>').join('') +
        '<a class="aup-ochiq" href="/#/auksion" target="_blank" rel="noopener">Saytda ko‘rish ↗</a></div>' +
      '<div id="auTana"></div></div>';
    p.addEventListener('click', bosish);
    p.addEventListener('input', (e) => { if(e.target.id === 'auLq'){ S.lq = e.target.value.trim(); chiz(); } });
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
    const zk = S.ariza.filter(a => a.holat === 'kutish').length, zb = $('#auZakSon'); if(zb){ zb.textContent = zk; zb.hidden = !zk; }
    const gk = S.lotlar.filter(l => l.holat === 'yakunlandi' && l.natija && l.natija.kod && l.natija.tolov !== 'tolandi').length, gb = $('#auGolSon'); if(gb){ gb.textContent = gk; gb.hidden = !gk; }
    const t = $('#auTabSon'); if(t){ t.textContent = kut; t.style.display = kut ? '' : 'none'; }
  }

  function lotlarChiz(){
    const HL = [['hammasi', 'Hammasi'], ['faol', 'Jonli'], ['rejada', 'Rejada'], ['yakunlandi', 'Yakunlangan'], ['bekor', 'Bekor qilingan']];
    const filt = S.lotlar.filter(l => (S.lf === 'hammasi' || l.holat === S.lf || (S.lf === 'faol' && l.holat === 'yopilmoqda')) && (!S.lq || (l.d9 || '').indexOf(S.lq) > -1 || String(l.lotRaqam || '').toLowerCase().indexOf(S.lq.toLowerCase()) > -1));
    const asbob = '<div class="aup-asb"><div class="aup-f">' + HL.map(h => '<button type="button" data-au-lf="' + h[0] + '" class="' + (S.lf === h[0] ? 'on' : '') + '">' + h[1] + ' <small>' + S.lotlar.filter(l => h[0] === 'hammasi' || l.holat === h[0] || (h[0] === 'faol' && l.holat === 'yopilmoqda')).length + '</small></button>').join('') + '</div>' +
      '<div class="aup-asb-o"><input id="auLq" placeholder="Raqam yoki lot № bo‘yicha qidirish" value="' + esc(S.lq) + '"><button type="button" class="aup-btn" data-au-csv="lotlar">⬇ Excel (CSV)</button></div></div>';
    const asl = S.lotlar; S.lotlar = filt;
    const html = asbob + lotlarChizAsl();
    S.lotlar = asl; return html;
  }
  function lotlarChizAsl(){
    if(!S.lotlar.length) return '<div class="aup-bosh">Hali lot yo‘q. <b>«+ Yangi lot»</b> tugmasi bilan birinchi auksionni e’lon qiling.</div>';
    return '<div class="aup-lotlar">' + S.lotlar.map(l => {
      const h = HOL[l.holat] || HOL.rejada, n = l.natija;
      const eski = S.eski[l.id], yangiS = eski !== undefined && eski !== l.stavkaSoni;
      return '<div class="aup-lot ' + h[1] + (yangiS ? ' yangi' : '') + (l.qatnashchilar && l.qatnashchilar.length ? ' keng' : '') + '">' +
        '<div class="aup-lot-h"><span class="aup-chip ' + h[1] + '">' + (h[1] === 'g' ? '<i></i>' : '') + h[0] + '</span><span class="aup-op">' + esc(l.operator || '') + '</span><span class="aup-koz" title="Hozir shu lotni ko‘rib turganlar">👁 ' + (l.onlayn || 0) + '</span><span class="aup-id">' + esc(l.lotRaqam || '№' + String(l.id).slice(-5).toUpperCase()) + '</span></div>' +
        '<div class="aup-raqam">' + esc(l.raqam) + '</div>' +
        '<div class="aup-g">' +
          '<div><span>Boshlang‘ich</span><b>' + son(l.boshNarx) + '</b></div>' +
          '<div><span>Har stavka</span><b>+' + (l.foiz || 15) + '% · keyingi ' + son(l.keyingi) + '</b></div>' +
          '<div><span>Joriy</span><b class="o">' + (l.stavkaSoni ? son(l.joriy) : '—') + '</b></div>' +
          '<div><span>Stavka / ishtirokchi</span><b>' + l.stavkaSoni + ' / ' + l.ishtirokchiSoni + '</b></div>' +
          (l.zakalat ? '<div><span>Zakalat</span><b>' + son(l.zakalat) + ' · ' + l.zakalatFoiz + '%</b></div>' : '') +
          (l.tezkorNarx ? '<div><span>Tezkor bitim</span><b>' + son(l.tezkorNarx) + '</b></div>' : '') + '</div>' +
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

  /* ================= V296: KORPORATIV BO'LIMLAR ================= */
  const sana = (ts) => ts ? sv(ts) : '—';
  function csv(nom, sarlavha, qatorlar){
    const q = [sarlavha].concat(qatorlar).map(r => r.map(x => '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"').join(';')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + q], { type: 'text/csv;charset=utf-8' })); a.download = nom + '-' + new Date().toISOString().slice(0, 10) + '.csv'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function boshqaruvChiz(){
    const d = S.dash; if(!d) return '<div class="aup-bosh">Yuklanmoqda…</div>';
    const k = d.kpi, max = Math.max(1, ...d.kunlik.map(x => x.summa));
    const kart = (nom, qiy, iz, cls) => '<div class="aup-kpi ' + (cls || '') + '"><span>' + nom + '</span><b>' + qiy + '</b>' + (iz ? '<small>' + iz + '</small>' : '') + '</div>';
    return '<div class="aup-kpilar">' +
      kart('Sotuv hajmi', son(k.sotuvSumma) + ' <i>so‘m</i>', k.sotilgan + ' ta lot sotildi', 'oltin') +
      kart('Tushum (to‘langan)', son(k.tolanganSumma) + ' <i>so‘m</i>', 'Kutilmoqda: ' + son(k.kutilayotganSumma), 'yashil') +
      kart('O‘rtacha narx o‘sishi', '+' + Math.round(k.ortachaOsish * 100) + '%', 'boshlang‘ich narxga nisbatan', '') +
      kart('Muddati o‘tgan to‘lov', k.muddatiOtgan, k.muddatiOtgan ? 'G‘oliblar bo‘limida hal qiling' : 'hammasi joyida', k.muddatiOtgan ? 'qizil' : '') +
      kart('Lotlar', k.jamiLot, 'jonli ' + k.faol + ' · rejada ' + k.rejada + ' · yakunlangan ' + k.yakunlangan, '') +
      kart('Takliflar', son(k.jamiStavka), 'tezkor bitim: ' + k.tezkor, '') +
      kart('Ishtirokchilar', k.ishtirokchi, 'tasdiqlangan ' + k.tasdiqlangan + ' · tekshiruvda ' + k.tekshiruvda + ' · blok ' + k.blok, '') +
      kart('Zakalatlar', son(k.zakalatUshlab) + ' <i>so‘m</i>', 'kutilmoqda ' + k.zakalatKutish + ' · qaytarish ' + k.zakalatQaytarish, k.zakalatKutish ? 'sariq' : '') +
    '</div>' +
    '<div class="aup-ikki">' +
      '<div class="aup-blok"><div class="aup-blok-h"><b>Sotuvlar — oxirgi 30 kun</b><span>so‘m</span></div><div class="aup-bar">' +
        d.kunlik.map(x => '<div title="' + x.kun.split('-').reverse().join('.') + ': ' + son(x.summa) + ' so‘m · ' + x.soni + ' ta"><i style="height:' + Math.max(2, Math.round(x.summa / max * 100)) + '%"></i><small>' + (Number(x.kun.slice(8)) % 5 === 0 ? x.kun.slice(8) : '') + '</small></div>').join('') + '</div></div>' +
      '<div class="aup-blok"><div class="aup-blok-h"><b>Operatorlar bo‘yicha</b><span>sotuv</span></div>' + (d.operatorlar.length ? d.operatorlar.map(o => { const p = Math.round(o.summa / Math.max(1, k.sotuvSumma) * 100); return '<div class="aup-opq"><span>' + esc(o.operator) + ' <small>' + o.soni + ' ta</small></span><div><i style="width:' + p + '%"></i></div><b>' + son(o.summa) + '</b></div>'; }).join('') : '<p class="aup-izoh">Hali sotuv yo‘q.</p>') + '</div>' +
    '</div>' +
    '<div class="aup-blok"><div class="aup-blok-h"><b>Eng yuqori o‘sish (TOP-8)</b></div>' + (d.top.length ? '<table class="aup-jad"><thead><tr><th>Lot</th><th>Raqam</th><th>Operator</th><th>Boshlang‘ich</th><th>Yakuniy</th><th>O‘sish</th><th>Takliflar</th></tr></thead><tbody>' +
      d.top.map(t => '<tr><td class="mono">' + esc(t.lotRaqam || '—') + '</td><td><b>' + esc(t.raqam) + '</b></td><td>' + esc(t.operator || '') + '</td><td>' + son(t.bosh) + '</td><td class="o">' + son(t.narx) + '</td><td class="g">+' + Math.round(t.osish * 100) + '%</td><td>' + t.stavka + '</td></tr>').join('') + '</tbody></table>' : '<p class="aup-izoh">Hali yakunlangan savdo yo‘q.</p>') + '</div>';
  }
  const ZH = { kutish: ['Tekshiruvda', 'a'], tasdiq: ['Tasdiqlangan', 'g'], rad: ['Rad etilgan', 'r'], golib: ['G‘olib (to‘lovga)', 'o'], qaytarish: ['Qaytarish kerak', 'b'], qaytarildi: ['Qaytarildi', 'n'], ushlandi: ['Ushlab qolindi', 'r'] };
  function zakalatChiz(){
    const F = [['kutish', 'Tekshiruvda'], ['qaytarish', 'Qaytarish kerak'], ['tasdiq', 'Tasdiqlangan'], ['hammasi', 'Hammasi']];
    const r = S.ariza.filter(a => a.zakalat && (S.zf === 'hammasi' || a.holat === S.zf));
    return '<div class="aup-asb"><div class="aup-f">' + F.map(f => '<button type="button" data-au-zf="' + f[0] + '" class="' + (S.zf === f[0] ? 'on' : '') + '">' + f[1] + ' <small>' + S.ariza.filter(a => a.zakalat && (f[0] === 'hammasi' || a.holat === f[0])).length + '</small></button>').join('') + '</div>' +
      '<div class="aup-asb-o"><button type="button" class="aup-btn" data-au-csv="zakalat">⬇ Excel (CSV)</button></div></div>' +
      (r.length ? '<div class="aup-blok p0"><table class="aup-jad"><thead><tr><th>Sana</th><th>Lot</th><th>Ishtirokchi</th><th>Telefon</th><th>Zakalat</th><th>Holat</th><th></th></tr></thead><tbody>' +
        r.map(a => { const h = ZH[a.holat] || ['—', 'n']; return '<tr><td>' + sana(a.at) + '</td><td class="mono">' + esc(a.lotRaqam || '') + '<br><small>' + esc(raqam(a.d9)) + '</small></td><td><b>' + esc(a.fish || '') + '</b><br><small class="mono">' + esc(a.kod) + '</small></td><td><a href="tel:+998' + esc(a.tel) + '">' + esc(raqam(a.tel)) + '</a></td><td class="o">' + son(a.zakalat) + '</td><td><span class="aup-chip ' + h[1] + '">' + h[0] + '</span></td><td class="amal">' +
          (a.holat === 'kutish' ? '<button type="button" class="aup-btn yashil kichik" data-au-zh="tasdiq" data-id="' + esc(a.lotId + '_' + a.tel) + '">✓ To‘lov keldi</button><button type="button" class="aup-btn xavf kichik" data-au-zh="rad" data-id="' + esc(a.lotId + '_' + a.tel) + '">Rad</button>' : '') +
          (a.holat === 'qaytarish' ? '<button type="button" class="aup-btn kichik" data-au-zh="qaytarildi" data-id="' + esc(a.lotId + '_' + a.tel) + '">💸 Qaytarildi</button>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>'
        : '<div class="aup-bosh">Bu bo‘limda yozuv yo‘q.</div>');
  }
  function golibChiz(){
    const now = Date.now();
    const g = S.lotlar.filter(l => l.holat === 'yakunlandi' && l.natija && l.natija.kod);
    const F = [['hammasi', 'Hammasi'], ['kutilmoqda', 'To‘lov kutilmoqda'], ['otgan', 'Muddati o‘tgan'], ['tolandi', 'To‘langan']];
    const mos = (l, f) => f === 'hammasi' || (f === 'tolandi' ? l.natija.tolov === 'tolandi' : f === 'otgan' ? l.natija.tolov !== 'tolandi' && l.natija.tolovMuddat && l.natija.tolovMuddat < now : l.natija.tolov !== 'tolandi');
    const r = g.filter(l => mos(l, S.gf));
    return '<div class="aup-asb"><div class="aup-f">' + F.map(f => '<button type="button" data-au-gf="' + f[0] + '" class="' + (S.gf === f[0] ? 'on' : '') + '">' + f[1] + ' <small>' + g.filter(l => mos(l, f[0])).length + '</small></button>').join('') + '</div>' +
      '<div class="aup-asb-o"><button type="button" class="aup-btn" data-au-csv="golib">⬇ Excel (CSV)</button></div></div>' +
      (r.length ? '<div class="aup-blok p0"><table class="aup-jad"><thead><tr><th>Yakunlandi</th><th>Lot / raqam</th><th>G‘olib</th><th>Yakuniy narx</th><th>To‘lov</th><th>Muddat</th><th></th></tr></thead><tbody>' +
        r.map(l => { const n = l.natija, ot = n.tolov !== 'tolandi' && n.tolovMuddat && n.tolovMuddat < now; const q = (l.qatnashchilar || []).find(x => x.kod === n.kod) || S.ish.find(x => x.kod === n.kod) || {};
          return '<tr class="' + (ot ? 'qizil' : '') + '"><td>' + sana(n.at) + (n.tezkor ? '<br><small>⚡ tezkor bitim</small>' : '') + '</td><td><span class="mono">' + esc(l.lotRaqam || '') + '</span><br><b>' + esc(l.raqam) + '</b></td><td><b>' + esc(q.fish || n.kod) + '</b><br><small class="mono">' + esc(n.kod) + '</small> · <a href="tel:+998' + esc(n.tel || l.yetakchiTel) + '">' + esc(raqam(n.tel || l.yetakchiTel)) + '</a>' + (n.oldingi ? '<br><small>oldingi g‘olib bekor: ' + esc(n.oldingi) + '</small>' : '') + '</td><td class="o">' + son(n.narx) + '</td><td><span class="aup-chip ' + (n.tolov === 'tolandi' ? 'g' : ot ? 'r' : 'a') + '">' + (n.tolov === 'tolandi' ? 'To‘langan' : ot ? 'Muddati o‘tgan' : 'Kutilmoqda') + '</span></td><td>' + (n.tolov === 'tolandi' ? sana(n.tolanganAt) : sana(n.tolovMuddat)) + '</td><td class="amal">' +
            (n.tolov !== 'tolandi' ? '<button type="button" class="aup-btn yashil kichik" data-au-tolov="' + esc(l.id) + '">✓ To‘landi</button><button type="button" class="aup-btn xavf kichik" data-au-gbekor="' + esc(l.id) + '">To‘lamadi → keyingisiga</button>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>'
        : '<div class="aup-bosh">Bu bo‘limda yozuv yo‘q.</div>');
  }
  function jurnalChiz(){
    if(!S.jur) return '<div class="aup-bosh">Yuklanmoqda…</div>';
    return '<div class="aup-asb"><p class="aup-izoh">Har bir admin harakati o‘zgarmas jurnalga yoziladi: kim, qachon, nima qildi.</p><div class="aup-asb-o"><button type="button" class="aup-btn" data-au-csv="jurnal">⬇ Excel (CSV)</button></div></div>' +
      (S.jur.length ? '<div class="aup-blok p0"><table class="aup-jad"><thead><tr><th>Vaqt</th><th>Admin</th><th>Amal</th><th>Tafsilot</th></tr></thead><tbody>' + S.jur.map(j => '<tr><td>' + sana(j.at) + '</td><td>' + esc(j.kim) + '</td><td><b>' + esc(j.amal) + '</b></td><td>' + esc(j.tafsil) + '</td></tr>').join('') + '</tbody></table></div>' : '<div class="aup-bosh">Jurnal bo‘sh.</div>');
  }
  function sozlamaChiz(){
    const z = S.soz; if(!z) return '<div class="aup-bosh">Yuklanmoqda…</div>';
    return '<div class="aup-blok"><div class="aup-blok-h"><b>Auksion qoidalari va sozlamalari</b><span>yangi lotlarga va mijoz sahifasidagi qoidalarga qo‘llanadi</span></div><div class="aup-form">' +
      '<label>Har stavkada oshish (%)<input id="szF" inputmode="numeric" value="' + z.foiz + '"></label>' +
      '<label>Zakalat, odatiy (%) <small>0 — talab qilinmaydi</small><input id="szZ" inputmode="decimal" value="' + z.zakalatFoiz + '"></label>' +
      '<label>Oxirgi daqiqada uzaytirish (daq)<input id="szU" inputmode="numeric" value="' + z.uzaytirDaq + '"></label>' +
      '<label>G‘olib to‘lov muddati (kun)<input id="szT" inputmode="numeric" value="' + z.tolovKun + '"></label>' +
      '<label>Komissiya (%) <small>hisobot uchun</small><input id="szK" inputmode="decimal" value="' + (z.komissiya || 0) + '"></label>' +
      '<label>Ishtirokchilar turi<select id="szI">' + ['Jismoniy va yuridik shaxslar', 'Faqat jismoniy shaxslar', 'Faqat yuridik shaxslar'].map(x => '<option' + (z.ishtirokTuri === x ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></label>' +
      '<label class="keng">Zakalat to‘lov rekvizitlari <small>mijozga ko‘rinadi</small><textarea id="szM" rows="4" placeholder="Masalan:&#10;Karta: 8600 **** **** 1234 (VIP RAQAMLAR MCHJ)&#10;Izohda lot raqami va F.I.Sh. ni yozing">' + esc(z.tolovMatn || '') + '</textarea></label>' +
      '</div><div class="ark-amal"><button type="button" class="aup-btn asosiy" data-au-szsaqla>Saqlash</button></div></div>';
  }

  function chiz(){
    skelet(); statChiz();
    const t = $('#auTana'); if(!t) return;
    const qf = document.activeElement && document.activeElement.id === 'auLq';
    t.innerHTML = ({ boshqaruv: boshqaruvChiz, lotlar: lotlarChiz, zakalat: zakalatChiz, ish: ishChiz, golib: golibChiz, jurnal: jurnalChiz, sozlama: sozlamaChiz }[S.bolim] || lotlarChiz)();
    if(qf){ const i = $('#auLq'); if(i){ i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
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
      const [a, b, c] = await Promise.all([api('adm_royxat'), api('adm_ishtirokchilar'), api('adm_arizalar')]);
      S.lotlar = a.lotlar || []; S.ish = b.royxat || []; S.ariza = c.royxat || [];
      if(S.bolim === 'boshqaruv') S.dash = await api('adm_dashboard');
      if(S.bolim === 'jurnal' && !jim) S.jur = (await api('adm_jurnal')).royxat;
      if(!S.soz) S.soz = (await api('adm_sozlama')).sozlama; S.stat = a.stat || null; S.onlIsh = a.onlaynIshtirokchi || 0;
      const t = $('#auTana'); if(t) t.classList.toggle('jim', !!jim);
      if(jim && S.bolim === 'sozlama' && $('#szF')){ statChiz(); } else chiz();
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
        '<label>Zakalat (%) <small>0 — talab qilinmaydi</small><input id="auZ" inputmode="decimal" value="' + (l ? (l.zakalatFoiz || 0) : ((S.soz && S.soz.zakalatFoiz) || 0)) + '"></label>' +
        '<label>Tezkor bitim narxi <small>ixtiyoriy</small><input id="auTz" inputmode="numeric" value="' + (l && l.tezkorNarx ? son(l.tezkorNarx) : '') + '" placeholder="—"></label>' +
        '<label class="keng">Ishtirokchilar turi<select id="auIt">' + ['Jismoniy va yuridik shaxslar', 'Faqat jismoniy shaxslar', 'Faqat yuridik shaxslar'].map(x => '<option' + (l && l.ishtirokTuri === x ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></label>' +
        '<label>Boshlanish<input id="auBosh" type="datetime-local" value="' + dtl(bosh) + '"></label>' +
        '<label>Davomiyligi<select id="auDav">' + DAV.map(d => '<option value="' + d[0] + '"' + (d[0] === tanlangan ? ' selected' : '') + '>' + d[1] + '</option>').join('') + '</select></label>' +
        '<label id="auTugL" ' + (tanlangan ? 'hidden' : '') + '>Tugash<input id="auTug" type="datetime-local" value="' + dtl(bosh + davom) + '"></label>' +
        '<label class="keng">Tavsif (ixtiyoriy)<textarea id="auT" rows="2" maxlength="300" placeholder="Masalan: 7 ta yetti, eng kuchli kombinatsiya">' + esc(l ? l.tavsif : '') + '</textarea></label>' +
      '</div>' +
      '<p class="aup-izoh">Stavka qo‘yilgach lotni o‘zgartirib bo‘lmaydi. Mijoz narx yozmaydi — tizim keyingi narxni o‘zi hisoblaydi. Oxirgi 2 daqiqada stavka qo‘yilsa, muddat avtomatik 2 daqiqaga uzayadi.</p>' +
      '<div class="ark-amal"><button type="button" class="aup-btn" data-yop>Bekor</button><button type="button" class="aup-btn asosiy" data-saqla>' + (l ? 'Saqlash' : 'E’lon qilish') + '</button></div>',
    (m, yop) => {
      const pul = (id) => { const i = $(id, m); i.addEventListener('input', () => { const v = i.value.replace(/\D/g, ''); i.value = v ? son(+v) : ''; }); };
      pul('#auB'); pul('#auTz');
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
          await api('adm_lot_saqla', { id: l ? l.id : undefined, raqam: $('#auR', m).value, operator: $('#auOp', m).value, boshNarx: +$('#auB', m).value.replace(/\D/g, ''), foiz: +$('#auQ', m).value.replace(/\D/g, '') || 15, hudud: $('#auH', m).value, zakalatFoiz: +String($('#auZ', m).value).replace(',', '.') || 0, tezkorNarx: +$('#auTz', m).value.replace(/\D/g, '') || 0, ishtirokTuri: $('#auIt', m).value, boshlanish, tugash, tavsif: $('#auT', m).value });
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
    const b = t.closest('[data-au-b]'); if(b){ S.bolim = b.dataset.auB; chiz(); if(['boshqaruv', 'jurnal'].includes(S.bolim)) yukla();  return; }
    const lf = t.closest('[data-au-lf]'); if(lf){ S.lf = lf.dataset.auLf; chiz(); return; }
    const zf = t.closest('[data-au-zf]'); if(zf){ S.zf = zf.dataset.auZf; chiz(); return; }
    const gf = t.closest('[data-au-gf]'); if(gf){ S.gf = gf.dataset.auGf; chiz(); return; }
    const cv = t.closest('[data-au-csv]');
    if(cv){
      const k = cv.dataset.auCsv;
      if(k === 'lotlar') csv('auksion-lotlar', ['Lot', 'Raqam', 'Operator', 'Hudud', 'Holat', 'Boshlang‘ich', 'Joriy/yakuniy', 'Takliflar', 'Ishtirokchilar', 'Zakalat %', 'Tezkor narx', 'Boshlanish', 'Tugash', 'G‘olib', 'To‘lov'], S.lotlar.map(l => [l.lotRaqam, l.raqam, l.operator, l.hudud, l.holat, l.boshNarx, l.natija ? l.natija.narx : l.joriy, l.stavkaSoni, l.ishtirokchiSoni, l.zakalatFoiz, l.tezkorNarx, sana(l.boshlanish), sana(l.tugash), l.natija ? l.natija.kod : '', l.natija ? l.natija.tolov : '']));
      if(k === 'zakalat') csv('auksion-zakalatlar', ['Sana', 'Lot', 'Raqam', 'Kod', 'F.I.Sh.', 'Telefon', 'Zakalat', 'Holat'], S.ariza.filter(a => a.zakalat).map(a => [sana(a.at), a.lotRaqam, raqam(a.d9), a.kod, a.fish, '+998' + a.tel, a.zakalat, (ZH[a.holat] || [a.holat])[0]]));
      if(k === 'golib') csv('auksion-goliblar', ['Yakunlandi', 'Lot', 'Raqam', 'G‘olib kodi', 'Telefon', 'Narx', 'To‘lov', 'Muddat'], S.lotlar.filter(l => l.holat === 'yakunlandi' && l.natija && l.natija.kod).map(l => [sana(l.natija.at), l.lotRaqam, l.raqam, l.natija.kod, '+998' + (l.natija.tel || l.yetakchiTel), l.natija.narx, l.natija.tolov, sana(l.natija.tolovMuddat)]));
      if(k === 'jurnal') csv('auksion-jurnal', ['Vaqt', 'Admin', 'Amal', 'Tafsilot'], (S.jur || []).map(j => [sana(j.at), j.kim, j.amal, j.tafsil]));
      return;
    }
    const zh = t.closest('[data-au-zh]');
    if(zh){
      let sabab = '';
      if(zh.dataset.auZh === 'rad'){ sabab = prompt('Rad etish sababi (mijozga yuboriladi):', 'To‘lov topilmadi') || ''; if(!sabab) return; }
      zh.disabled = true;
      try{ await api('adm_ariza_holat', { id: zh.dataset.id, holat: zh.dataset.auZh, sabab }); toast('✓ Saqlandi — mijozga xabar ketdi', 'success'); yukla(true); }catch(err){ zh.disabled = false; toast(err.message, 'error'); }
      return;
    }
    const tl = t.closest('[data-au-tolov]');
    if(tl){ if(!confirm('To‘lov to‘liq qabul qilindimi?')) return; tl.disabled = true; try{ await api('adm_tolov', { id: tl.dataset.auTolov }); toast('✓ To‘lov qayd etildi', 'success'); yukla(true); }catch(err){ tl.disabled = false; toast(err.message, 'error'); } return; }
    const gb = t.closest('[data-au-gbekor]');
    if(gb){
      const sabab = prompt('G‘olib to‘lov qilmadi. Uning zakalati ushlanadi, o‘zi bloklanadi va raqam keyingi eng yuqori taklif egasiga o‘tadi.\n\nIzoh:', 'Belgilangan muddatda to‘lov qilinmadi');
      if(sabab === null) return;
      gb.disabled = true;
      try{ const j = await api('adm_golib_bekor', { id: gb.dataset.auGbekor, sabab }); toast(j.yangi && j.yangi.kod ? 'Yangi g‘olib: ' + j.yangi.kod + ' · ' + son(j.yangi.narx) + ' so‘m' : 'Boshqa taklif yo‘q — lot sotilmadi', 'success'); yukla(true); }catch(err){ gb.disabled = false; toast(err.message, 'error'); }
      return;
    }
    if(t.closest('[data-au-szsaqla]')){
      const v = (id) => ($('#' + id) || {}).value;
      try{ const j = await api('adm_sozlama_saqla', { foiz: +v('szF'), zakalatFoiz: +String(v('szZ')).replace(',', '.'), uzaytirDaq: +v('szU'), tolovKun: +v('szT'), komissiya: +String(v('szK')).replace(',', '.'), ishtirokTuri: v('szI'), tolovMatn: v('szM') }); S.soz = j.sozlama; toast('✓ Sozlamalar saqlandi', 'success'); chiz(); }catch(err){ toast(err.message, 'error'); }
      return;
    }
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
