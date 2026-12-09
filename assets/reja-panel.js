/* ==================================================================
   V302 — MAQSAD VA ISHLAR (admin panel, shaxsiy kundalik)
   Bo'limlar: Bugun · Ishlar · Maqsadlar · Qarz daftari · Sozlamalar
   Server: netlify/functions/admin-reja.js · eslatmalar: reja-eslatma.js
   ================================================================== */
(function(){
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const son = (n) => { const x = Math.round((Number(n) || 0) * 100) / 100; const [b, k] = String(x).split('.'); return b.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (k ? '.' + k : ''); };
  const p2 = (n) => String(n).padStart(2, '0');
  const toast = (m, t) => { if(typeof panelToast === 'function') panelToast(m, t); else alert(m); };
  const bugun = () => new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10);
  const sanaQosh = (s, k) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + k); return d.toISOString().slice(0, 10); };
  const sanaKor = (s) => s ? s.split('-').reverse().join('.') : '';
  const OY = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
  const HAF = ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Jum', 'Shan'];
  const HAFTA = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
  const sanaUz = (s) => { const d = new Date(s + 'T00:00:00Z'); return d.getUTCDate() + '-' + OY[d.getUTCMonth()]; };
  const kunlarFarq = (s) => Math.round((Date.parse(s + 'T00:00:00Z') - Date.parse(bugun() + 'T00:00:00Z')) / 864e5);
  const S = { yoz: [], soz: { kurs: 12000 }, bolim: 'bugun', kun: bugun(), ishF: 'hammasi', qarzF: 'berdim', yuklandi: false, rasmKesh: {} };

  async function api(action, extra, qayta){
    const u = firebase.auth().currentUser; if(!u) throw new Error('Avval tizimga kiring');
    const tok = await u.getIdToken(!!qayta);
    let r;
    try{ r = await fetch('/.netlify/functions/admin-reja', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tok }, body: JSON.stringify(Object.assign({ action }, extra || {})) }); }
    catch(e){ throw new Error('Internet bilan aloqa yo‘q'); }
    const j = await r.json().catch(() => null);
    if(r.status === 401 && !qayta) return api(action, extra, true);
    if(!j || !j.ok) throw new Error((j && j.error) || ('Server xatosi (HTTP ' + r.status + ')'));
    return j;
  }
  const yangila = (y) => { const i = S.yoz.findIndex(x => x.id === y.id); if(i > -1) S.yoz[i] = y; else S.yoz.push(y); };

  /* ---------- hisob-kitob ---------- */
  const bugunmi = (x, kun) => {
    if(x.sana === kun) return true;
    if(!x.sana || x.sana > kun || !x.takror || x.takror === 'yoq') return false;
    if(x.takror === 'kun') return true;
    if(x.takror === 'hafta') return Math.round((Date.parse(kun) - Date.parse(x.sana)) / 864e5) % 7 === 0;
    if(x.takror === 'oy') return x.sana.slice(8) === kun.slice(8);
    return false;
  };
  const bajarilganmi = (x, kun) => x.takror && x.takror !== 'yoq' ? (x.bajarilganKunlar || []).includes(kun) : !!x.bajarildi;
  /* o'tgan kunlarda bajarilmay qolgan bir martalik ishlar */
  const kechikkan = () => S.yoz.filter(x => x.tur === 'ish' && (!x.takror || x.takror === 'yoq') && !x.bajarildi && x.sana && x.sana < bugun()).sort((a, b) => a.sana.localeCompare(b.sana));
  const ishlar = (kun) => S.yoz.filter(x => x.tur === 'ish' && bugunmi(x, kun)).sort((a, b) => (bajarilganmi(a, kun) - bajarilganmi(b, kun)) || (b.muhim - a.muhim) || String(a.vaqt || '99').localeCompare(String(b.vaqt || '99')));
  const maqsadFoiz = (m) => { const q = m.qadamlar || []; if(m.bajarildi) return 100; if(m.maqsadSumma > 0) return Math.min(100, Math.round((m.jamgarildi || 0) / m.maqsadSumma * 100)); return q.length ? Math.round(q.filter(t => t.ok).length / q.length * 100) : 0; };
  function qarzJami(){
    const k = Number(S.soz.kurs) || 12000, r = { berdim: { UZS: 0, USD: 0 }, oldim: { UZS: 0, USD: 0 }, otgan: 0 };
    S.yoz.filter(x => x.tur === 'qarz' && !x.yopildi).forEach(x => { r[x.yonalish][x.valyuta] += x.qoldiq; if(x.muddat && x.muddat < bugun()) r.otgan++; });
    r.berdimSom = r.berdim.UZS + r.berdim.USD * k; r.oldimSom = r.oldim.UZS + r.oldim.USD * k; r.sof = r.berdimSom - r.oldimSom;
    return r;
  }
  const pulKor = (o) => [o.UZS ? son(o.UZS) + ' so‘m' : '', o.USD ? son(o.USD) + ' $' : ''].filter(Boolean).join(' + ') || '0 so‘m';
  const halqa = (foiz, rang, o) => { const r = 26, c = 2 * Math.PI * r; return '<svg class="rj-halqa" viewBox="0 0 64 64" width="' + (o || 64) + '" height="' + (o || 64) + '"><circle cx="32" cy="32" r="' + r + '" stroke="var(--line)" stroke-width="6" fill="none"/><circle cx="32" cy="32" r="' + r + '" stroke="' + (rang || 'var(--blue)') + '" stroke-width="6" fill="none" stroke-linecap="round" stroke-dasharray="' + c + '" stroke-dashoffset="' + (c * (1 - foiz / 100)) + '" transform="rotate(-90 32 32)"/><text x="32" y="37" text-anchor="middle" font-size="15" font-weight="800" fill="currentColor">' + foiz + '%</text></svg>'; };

  /* ---------- AQLLI TEZ QO'SHISH (V303) ----------
     «ertaga 15:00 Beeline bilan uchrashuv», «har kuni 7:00 sport»,
     «juma hisobot !» — sana, vaqt, takror va muhimlik matndan olinadi. */
  const HAF_NOM = { yakshanba: 0, dushanba: 1, seshanba: 2, chorshanba: 3, payshanba: 4, juma: 5, shanba: 6 };
  function tahlil(matn){
    let t = ' ' + String(matn || '').replace(/\s+/g, ' ').trim() + ' ', sana = bugun(), vaqt = '', takror = 'yoq', muhim = false, sanaBor = false;
    const ol = (re) => { const m = t.match(re); if(m){ t = t.replace(m[0], ' '); } return m; };
    if(ol(/\s!+\s|\smuhim\s/i)) muhim = true;
    if(ol(/\shar\s+kuni\s/i)) takror = 'kun';
    else if(ol(/\shar\s+hafta\s/i)) takror = 'hafta';
    else if(ol(/\shar\s+oy\s/i)) takror = 'oy';
    let m = ol(/\s(?:soat\s*)?([01]?\d|2[0-3])[:.]([0-5]\d)\s/); if(m) vaqt = p2(m[1]) + ':' + m[2];
    else { m = ol(/\ssoat\s+([01]?\d|2[0-3])\s/i); if(m) vaqt = p2(m[1]) + ':00'; }
    if(ol(/\sindinga\s/i)){ sana = sanaQosh(bugun(), 2); sanaBor = true; }
    else if(ol(/\settaga\s|\sertaga\s/i)){ sana = sanaQosh(bugun(), 1); sanaBor = true; }
    else if(ol(/\sbugun\s/i)){ sanaBor = true; }
    if(!sanaBor){
      m = ol(/\s(yakshanba|dushanba|seshanba|chorshanba|payshanba|juma|shanba)(?:\s+kuni)?\s/i);
      if(m){ const bu = new Date(bugun() + 'T00:00:00Z').getUTCDay(); let f = (HAF_NOM[m[1].toLowerCase()] - bu + 7) % 7; if(f === 0) f = 7; sana = sanaQosh(bugun(), f); sanaBor = true; }
    }
    if(!sanaBor){ m = ol(/\s(\d{1,2})[./-](\d{1,2})(?:[./-](\d{2,4}))?\s/); if(m){ const y = m[3] ? (m[3].length === 2 ? '20' + m[3] : m[3]) : bugun().slice(0, 4); const s2 = y + '-' + p2(m[2]) + '-' + p2(m[1]); if(!isNaN(Date.parse(s2))){ sana = s2 < bugun() && !m[3] ? (Number(y) + 1) + s2.slice(4) : s2; sanaBor = true; } } }
    const nom = t.replace(/\s+/g, ' ').trim();
    return { nom: nom ? nom[0].toUpperCase() + nom.slice(1) : '', sana, vaqt, takror, muhim };
  }
  const sanaNomi = (k) => { const f = kunlarFarq(k); return f === 0 ? 'bugun' : f === 1 ? 'ertaga' : f === 2 ? 'indinga' : f === -1 ? 'kecha' : HAFTA[new Date(k + 'T00:00:00Z').getUTCDay()].toLowerCase() + ', ' + sanaUz(k); };
  function tezKorinish(){
    const i = $('#rjTezI'), b = $('#rjTezK'); if(!i || !b) return;
    const v = i.value.trim(); if(!v){ b.innerHTML = '<span>Masalan: <i>ertaga 15:00 Beeline bilan uchrashuv</i> · <i>har kuni 7:00 sport</i> · <i>juma hisobot !</i></span>'; return; }
    const x = tahlil(v);
    b.innerHTML = '<b>' + esc(x.nom || '…') + '</b>' + '<em>📅 ' + sanaNomi(x.sana) + '</em>' + (x.vaqt ? '<em>🕐 ' + x.vaqt + '</em>' : '') + (x.takror !== 'yoq' ? '<em>🔁 ' + TAK[x.takror] + '</em>' : '') + (x.muhim ? '<em class="q">❗ muhim</em>' : '') + (x.vaqt ? '<em class="t">🔔 15 daq oldin eslatiladi</em>' : '') + '<small>Enter — qo‘shish</small>';
  }
  async function tezQosh(){
    const i = $('#rjTezI'); const v = i.value.trim(); if(!v) return;
    const x = tahlil(v); if(!x.nom){ toast('Nima qilish kerakligini yozing', 'error'); return; }
    const d = Object.assign({ tur: 'ish', izoh: '', rasmlar: [] }, x);
    if(x.vaqt){ const e = eslatmaHisob('15', x.sana, x.vaqt); d.eslatmaSana = e.s; d.eslatmaVaqt = e.v; }
    i.disabled = true;
    try{ const j = await api('saqla', d); yangila(j.yozuv); i.value = ''; tezKorinish(); S.kun = x.sana; chiz(); toast('✓ Qo‘shildi: ' + x.nom + ' · ' + sanaNomi(x.sana), 'success'); }
    catch(err){ toast(err.message, 'error'); }
    i.disabled = false; i.focus();
  }
  /* eslatma variantlari → sana/vaqt */
  function eslatmaHisob(tur, sana, vaqt){
    if(!sana || tur === 'yoq') return { s: '', v: '' };
    const t = Date.parse(sana + 'T' + (vaqt || '09:00') + ':00+05:00');
    const daq = { vaqtida: 0, '15': 15, '60': 60, kecha: 0 }[tur];
    if(tur === 'ertalab') return { s: sana, v: '09:00' };
    if(tur === 'kecha'){ return { s: sanaQosh(sana, -1), v: '20:00' }; }
    const d = new Date(t - (daq || 0) * 60000 + 5 * 3600000);
    return { s: d.toISOString().slice(0, 10), v: p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()) };
  }

  /* ---------- skelet ---------- */
  function skelet(){
    const p = $('#paneReja'); if(!p || p.dataset.tayyor) return p;
    p.dataset.tayyor = '1';
    p.innerHTML = '<div class="rj">' +
      '<div class="rj-h"><div class="rj-h-y"><div><h2>Maqsad va ishlar</h2><p id="rjSalom"></p></div>' +
        '<div class="rj-tez"><button type="button" class="rj-btn" data-rj-yangi="maqsad">🎯 Maqsad</button><button type="button" class="rj-btn" data-rj-yangi="qarz">💵 Qarz</button></div></div>' +
        '<div class="rj-tq"><span class="rj-tq-ic">＋</span><input id="rjTezI" autocomplete="off" placeholder="Nima qilish kerak? Yozing va Enter bosing…"><button type="button" class="rj-tq-b" data-rj-tez>Qo‘shish</button></div>' +
        '<div class="rj-tq-k" id="rjTezK"></div></div>' +
      '<div class="rj-tab">' + [['bugun', '☀️ Bugun'], ['ishlar', '📋 Ishlar'], ['maqsad', '🎯 Maqsadlar'], ['qarz', '💵 Qarzlar']].map((t, i) => '<button type="button" data-rj-b="' + t[0] + '"' + (i ? '' : ' class="on"') + '>' + t[1] + '<small data-rj-son="' + t[0] + '"></small></button>').join('') +
        '<button type="button" class="rj-tab-soz" data-rj-b="sozlama" title="Sozlamalar">⚙</button></div>' +
      '<div id="rjTana"></div>' +
      '<button type="button" class="rj-fab" data-rj-fab aria-label="Qo‘shish">＋</button></div>';
    p.addEventListener('click', bosish);
    const ti = $('#rjTezI', p);
    ti.addEventListener('input', tezKorinish);
    ti.addEventListener('keydown', (e) => { if(e.key === 'Enter'){ e.preventDefault(); tezQosh(); } });
    tezKorinish();
    return p;
  }
  function chiz(){
    skelet();
    const d = new Date(Date.now() + 5 * 3600000), s = d.getUTCHours();
    const sal = $('#rjSalom'); if(sal) sal.textContent = (s < 5 ? 'Xayrli tun' : s < 12 ? 'Xayrli tong' : s < 18 ? 'Xayrli kun' : 'Xayrli kech') + ' · ' + HAFTA[d.getUTCDay()] + ', ' + sanaUz(bugun()) + ' ' + d.getUTCFullYear();
    document.querySelectorAll('[data-rj-b]').forEach(b => b.classList.toggle('on', b.dataset.rjB === S.bolim));
    if(S.yuklandi){
      const kun = bugun(), qol = ishlar(kun).filter(x => !bajarilganmi(x, kun)).length + kechikkan().length;
      const sn = { bugun: qol, ishlar: 0, maqsad: S.yoz.filter(x => x.tur === 'maqsad' && !x.bajarildi).length, qarz: S.yoz.filter(x => x.tur === 'qarz' && !x.yopildi).length };
      document.querySelectorAll('[data-rj-son]').forEach(e => { const n = sn[e.dataset.rjSon]; e.textContent = n || ''; });
    }
    const t = $('#rjTana'); if(!t) return;
    t.innerHTML = !S.yuklandi ? '<div class="rj-bosh">Yuklanmoqda…</div>' : ({ bugun: bugunChiz, ishlar: ishlarChiz, maqsad: maqsadChiz, qarz: qarzChiz, sozlama: sozlamaChiz }[S.bolim])();
    rasmlarniYukla(t);
  }

  /* ---------- karta qismlari ---------- */
  const rasmlarHtml = (x) => (x.rasmlar || []).length ? '<div class="rj-rasmlar">' + x.rasmlar.map(r => '<button type="button" class="rj-rasm" data-rj-rasm="' + esc(r) + '"><img data-rasm-id="' + esc(r) + '" alt=""></button>').join('') + '</div>' : '';
  const eslatmaHtml = (x) => x.eslatmaAt ? '<span class="rj-tg" title="Telegram eslatmasi">🔔 ' + sanaKor(x.eslatmaSana) + (x.eslatmaVaqt ? ' ' + x.eslatmaVaqt : '') + '</span>' : '';
  const TAK = { kun: 'har kuni', hafta: 'har hafta', oy: 'har oy' };
  function ishQator(x, kun){
    const ok = bajarilganmi(x, kun), m = x.maqsadId && S.yoz.find(y => y.id === x.maqsadId);
    return '<div class="rj-ish' + (ok ? ' ok' : '') + (x.muhim ? ' muhim' : '') + '" data-rj-tahrir="' + esc(x.id) + '">' +
      '<button type="button" class="rj-cb" data-rj-ok="' + esc(x.id) + '" data-kun="' + kun + '" aria-label="Bajarildi"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>' +
      '<div class="rj-ish-m"><b>' + esc(x.nom) + '</b>' +
        '<small>' + [x.vaqt ? '🕐 ' + x.vaqt : '', TAK[x.takror] ? '🔁 ' + TAK[x.takror] : '', m ? '🎯 ' + esc(m.nom) : '', x.muhim ? '<em>muhim</em>' : ''].filter(Boolean).join(' · ') + '</small>' +
        (x.izoh ? '<p>' + esc(x.izoh) + '</p>' : '') + rasmlarHtml(x) + '</div>' +
      '<div class="rj-ish-o">' + eslatmaHtml(x) + '</div></div>';
  }

  /* ---------- BUGUN ---------- */
  function bugunChiz(){
    const kun = bugun(), ish = ishlar(kun), ok = ish.filter(x => bajarilganmi(x, kun)).length;
    const mq = S.yoz.filter(x => x.tur === 'maqsad' && !x.bajarildi), mqF = mq.length ? Math.round(mq.reduce((a, m) => a + maqsadFoiz(m), 0) / mq.length) : 0;
    const q = qarzJami();
    const yaqin = []; for(let i = 1; i <= 7; i++){ const k = sanaQosh(kun, i); ishlar(k).filter(x => !bajarilganmi(x, k)).forEach(x => yaqin.push({ k, x })); }
    const qMuddat = S.yoz.filter(x => x.tur === 'qarz' && !x.yopildi && x.muddat && kunlarFarq(x.muddat) <= 7).sort((a, b) => a.muddat.localeCompare(b.muddat));
    return '<div class="rj-kpi">' +
      '<div class="rj-k ko"><div>' + halqa(ish.length ? Math.round(ok / ish.length * 100) : 0, '#2563eb') + '</div><div><span>Bugungi ishlar</span><b>' + ok + ' / ' + ish.length + '</b><small>' + (ish.length - ok ? (ish.length - ok) + ' ta qoldi' : ish.length ? 'Hammasi bajarildi 🎉' : 'Reja yo‘q') + '</small></div></div>' +
      '<div class="rj-k bi"><div>' + halqa(mqF, '#7c3aed') + '</div><div><span>Faol maqsadlar</span><b>' + mq.length + '</b><small>o‘rtacha bajarilish</small></div></div>' +
      '<div class="rj-k ya"><i>⬅</i><div><span>Menga qaytarishlari kerak</span><b>' + son(Math.round(q.berdimSom)) + ' <em>so‘m</em></b><small>' + pulKor(q.berdim) + '</small></div></div>' +
      '<div class="rj-k qi"><i>➡</i><div><span>Men qaytarishim kerak</span><b>' + son(Math.round(q.oldimSom)) + ' <em>so‘m</em></b><small>' + pulKor(q.oldim) + (q.otgan ? ' · ⚠ ' + q.otgan + ' ta muddati o‘tgan' : '') + '</small></div></div>' +
    '</div>' +
    '<div class="rj-ikki">' +
      '<div class="rj-ustun">' + (kechikkan().length ? '<div class="rj-blok kech"><div class="rj-blok-h"><b>⏳ Kechikkan ishlar · ' + kechikkan().length + '</b><button type="button" class="rj-btn kichik" data-rj-hammabugun>Hammasini bugunga</button></div>' +
        kechikkan().slice(0, 8).map(x => '<div class="rj-kech"><button type="button" class="rj-cb" data-rj-ok="' + esc(x.id) + '" data-kun="' + x.sana + '"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button><div><b>' + esc(x.nom) + '</b><small>' + sanaNomi(x.sana) + (x.vaqt ? ' · ' + x.vaqt : '') + '</small></div><button type="button" class="rj-btn kichik" data-rj-kochir="' + esc(x.id) + '">→ Bugun</button><button type="button" class="rj-btn kichik" data-rj-kochir="' + esc(x.id) + '" data-k="1">Ertaga</button></div>').join('') + '</div>' : '') +
      '<div class="rj-blok"><div class="rj-blok-h"><b>Bugungi reja</b><button type="button" class="rj-btn kichik" data-rj-yangi="ish">＋ Qo‘shish</button></div>' +
        (ish.length ? ish.map(x => ishQator(x, kun)).join('') : '<div class="rj-bosh kichik">Bugunga ish yo‘q. Yuqoridagi qatorga yozing — masalan <i>«15:00 mijozga qo‘ng‘iroq»</i>.</div>') + '</div></div>' +
      '<div class="rj-ustun">' +
        '<div class="rj-blok"><div class="rj-blok-h"><b>Maqsadlar</b><button type="button" class="rj-link" data-rj-b="maqsad">Hammasi →</button></div>' +
          (mq.length ? mq.slice(0, 5).map(m => { const f = maqsadFoiz(m); return '<div class="rj-mq-mini" style="--r:' + esc(m.rang || '#2563eb') + '"><div><b>' + esc(m.nom) + '</b><small>' + (m.muddat ? (kunlarFarq(m.muddat) >= 0 ? kunlarFarq(m.muddat) + ' kun qoldi' : 'muddati o‘tgan') : 'muddatsiz') + '</small></div><span>' + f + '%</span><i><s style="width:' + f + '%"></s></i></div>'; }).join('') : '<div class="rj-bosh kichik">Maqsad qo‘shing — yo‘l xaritasi shu yerda ko‘rinadi.</div>') + '</div>' +
        '<div class="rj-blok"><div class="rj-blok-h"><b>Yaqin 7 kun</b></div>' +
          (yaqin.length ? yaqin.slice(0, 8).map(y => '<div class="rj-yaqin"><span>' + HAF[new Date(y.k + 'T00:00:00Z').getUTCDay()] + ' ' + sanaUz(y.k) + '</span><b>' + esc(y.x.nom) + '</b>' + (y.x.vaqt ? '<small>' + y.x.vaqt + '</small>' : '') + '</div>').join('') : '<div class="rj-bosh kichik">Yaqin kunlarga reja yo‘q.</div>') + '</div>' +
        (qMuddat.length ? '<div class="rj-blok"><div class="rj-blok-h"><b>Qarz muddatlari</b><button type="button" class="rj-link" data-rj-b="qarz">Daftar →</button></div>' + qMuddat.slice(0, 6).map(x => { const f = kunlarFarq(x.muddat); return '<div class="rj-yaqin' + (f < 0 ? ' qizil' : '') + '"><span>' + (f < 0 ? Math.abs(f) + ' kun o‘tdi' : f === 0 ? 'bugun' : f + ' kundan keyin') + '</span><b>' + (x.yonalish === 'berdim' ? '⬅ ' : '➡ ') + esc(x.kim) + '</b><small>' + son(x.qoldiq) + (x.valyuta === 'USD' ? ' $' : ' so‘m') + '</small></div>'; }).join('') + '</div>' : '') +
      '</div></div>';
  }

  /* ---------- ISHLAR ---------- */
  function ishlarChiz(){
    const k0 = sanaQosh(S.kun, -3);
    const kunlar = []; for(let i = 0; i < 7; i++) kunlar.push(sanaQosh(k0, i));
    let r = ishlar(S.kun);
    if(S.ishF === 'qoldi') r = r.filter(x => !bajarilganmi(x, S.kun));
    if(S.ishF === 'muhim') r = r.filter(x => x.muhim);
    const takroriy = S.yoz.filter(x => x.tur === 'ish' && x.takror && x.takror !== 'yoq');
    return '<div class="rj-hafta"><button type="button" class="rj-ik" data-rj-kun="' + sanaQosh(S.kun, -7) + '">‹</button>' +
      kunlar.map(k => { const n = ishlar(k), ok = n.filter(x => bajarilganmi(x, k)).length; return '<button type="button" class="rj-kun' + (k === S.kun ? ' on' : '') + (k === bugun() ? ' bugun' : '') + '" data-rj-kun="' + k + '"><small>' + HAF[new Date(k + 'T00:00:00Z').getUTCDay()] + '</small><b>' + Number(k.slice(8)) + '</b><i>' + (n.length ? ok + '/' + n.length : '·') + '</i></button>'; }).join('') +
      '<button type="button" class="rj-ik" data-rj-kun="' + sanaQosh(S.kun, 7) + '">›</button><input type="date" id="rjSanaTanla" value="' + S.kun + '"></div>' +
      '<div class="rj-blok"><div class="rj-blok-h"><b>' + HAFTA[new Date(S.kun + 'T00:00:00Z').getUTCDay()] + ', ' + sanaUz(S.kun) + (S.kun === bugun() ? ' · bugun' : '') + '</b>' +
        '<div class="rj-f">' + [['hammasi', 'Hammasi'], ['qoldi', 'Bajarilmagan'], ['muhim', 'Muhim']].map(f => '<button type="button" data-rj-if="' + f[0] + '" class="' + (S.ishF === f[0] ? 'on' : '') + '">' + f[1] + '</button>').join('') + '<button type="button" class="rj-btn kichik asosiy" data-rj-yangi="ish">＋ Ish</button></div></div>' +
        (r.length ? r.map(x => ishQator(x, S.kun)).join('') : '<div class="rj-bosh kichik">Bu kunga ish yo‘q.</div>') + '</div>' +
      (takroriy.length ? '<div class="rj-blok"><div class="rj-blok-h"><b>Doimiy (takrorlanuvchi) ishlar</b><small>' + takroriy.length + ' ta</small></div><div class="rj-chiplar">' + takroriy.map(x => '<button type="button" data-rj-tahrir="' + esc(x.id) + '">🔁 ' + esc(x.nom) + ' <small>' + TAK[x.takror] + (x.vaqt ? ' · ' + x.vaqt : '') + '</small></button>').join('') + '</div></div>' : '');
  }

  /* ---------- MAQSADLAR ---------- */
  function maqsadChiz(){
    const m = S.yoz.filter(x => x.tur === 'maqsad').sort((a, b) => (a.bajarildi - b.bajarildi) || String(a.muddat || '9999').localeCompare(String(b.muddat || '9999')));
    if(!m.length) return '<div class="rj-bosh"><b>Hali maqsad yo‘q</b><p>Katta maqsadni kichik qadamlarga bo‘ling — har bir qadamni belgilaganingizda progress o‘sib boradi.</p><button type="button" class="rj-btn asosiy" data-rj-yangi="maqsad">＋ Birinchi maqsad</button></div>';
    return '<div class="rj-maqsadlar">' + m.map(x => {
      const f = maqsadFoiz(x), q = x.qadamlar || [], kf = x.muddat ? kunlarFarq(x.muddat) : null;
      const bog = S.yoz.filter(y => y.tur === 'ish' && y.maqsadId === x.id);
      return '<div class="rj-mq' + (x.bajarildi ? ' tugadi' : '') + '" style="--r:' + esc(x.rang || '#2563eb') + '">' +
        '<div class="rj-mq-h">' + halqa(f, x.rang || '#2563eb', 72) + '<div><span class="rj-toifa">' + esc(x.toifa || 'Maqsad') + '</span><b>' + esc(x.nom) + '</b><small>' + (x.bajarildi ? '✅ Erishildi' : kf == null ? 'Muddatsiz' : kf >= 0 ? '📅 ' + sanaKor(x.muddat) + ' · ' + kf + ' kun qoldi' : '⚠ Muddati ' + Math.abs(kf) + ' kun o‘tdi') + '</small></div>' +
          '<button type="button" class="rj-ik" data-rj-tahrir="' + esc(x.id) + '">✎</button></div>' +
        (x.izoh ? '<p class="rj-mq-iz">' + esc(x.izoh) + '</p>' : '') +
        (x.maqsadSumma > 0 ? '<div class="rj-jamg"><div><span>Jamg‘arildi</span><b>' + son(x.jamgarildi || 0) + '</b></div><i><s style="width:' + f + '%"></s></i><div class="o"><span>Maqsad</span><b>' + son(x.maqsadSumma) + '</b></div></div>' : '') +
        (q.length ? '<div class="rj-qadam">' + q.map((t, i) => '<label class="' + (t.ok ? 'ok' : '') + '"><input type="checkbox" data-rj-qadam="' + esc(x.id) + '" data-i="' + i + '"' + (t.ok ? ' checked' : '') + '><span>' + esc(t.t) + '</span></label>').join('') + '</div>' : '') +
        (bog.length ? '<div class="rj-bog">🔗 ' + bog.length + ' ta bog‘liq ish</div>' : '') +
        rasmlarHtml(x) + '<div class="rj-mq-f">' + eslatmaHtml(x) + (x.bajarildi ? '' : '<button type="button" class="rj-btn kichik" data-rj-mqok="' + esc(x.id) + '">🏁 Erishildi deb belgilash</button>') + '</div></div>';
    }).join('') + '</div>';
  }

  /* ---------- QARZ DAFTARI ---------- */
  function qarzChiz(){
    const q = qarzJami(), k = Number(S.soz.kurs) || 12000;
    const r = S.yoz.filter(x => x.tur === 'qarz' && (S.qarzF === 'yopilgan' ? x.yopildi : !x.yopildi && x.yonalish === S.qarzF)).sort((a, b) => String(a.muddat || '9999').localeCompare(String(b.muddat || '9999')));
    const son2 = (f) => S.yoz.filter(x => x.tur === 'qarz' && (f === 'yopilgan' ? x.yopildi : !x.yopildi && x.yonalish === f)).length;
    return '<div class="rj-qkpi">' +
      '<div class="ya"><span>⬅ Menga qaytarishlari kerak</span><b>' + son(Math.round(q.berdimSom)) + ' so‘m</b><small>' + pulKor(q.berdim) + '</small></div>' +
      '<div class="qi"><span>➡ Men qaytarishim kerak</span><b>' + son(Math.round(q.oldimSom)) + ' so‘m</b><small>' + pulKor(q.oldim) + '</small></div>' +
      '<div class="' + (q.sof >= 0 ? 'ya' : 'qi') + ' sof"><span>Sof balans</span><b>' + (q.sof >= 0 ? '+' : '−') + son(Math.abs(Math.round(q.sof))) + ' so‘m</b><small>1 $ = ' + son(k) + ' so‘m hisobida</small></div></div>' +
      '<div class="rj-blok"><div class="rj-blok-h"><div class="rj-f">' + [['berdim', 'Menga qarzdorlar'], ['oldim', 'Men qarzdorman'], ['yopilgan', 'Yopilganlar']].map(f => '<button type="button" data-rj-qf="' + f[0] + '" class="' + (S.qarzF === f[0] ? 'on' : '') + '">' + f[1] + ' <small>' + son2(f[0]) + '</small></button>').join('') + '</div>' +
        '<div class="rj-f"><button type="button" class="rj-btn kichik" data-rj-csv>⬇ Excel</button><button type="button" class="rj-btn kichik asosiy" data-rj-yangi="qarz">＋ Yozuv</button></div></div>' +
      (r.length ? '<div class="rj-qarzlar">' + r.map(x => {
        const tol = x.summa - x.qoldiq, f = Math.round(tol / x.summa * 100), kf = x.muddat ? kunlarFarq(x.muddat) : null, v = x.valyuta === 'USD' ? '$' : 'so‘m';
        return '<div class="rj-qz ' + x.yonalish + (x.yopildi ? ' yopiq' : '') + (kf != null && kf < 0 && !x.yopildi ? ' otgan' : '') + '">' +
          '<div class="rj-qz-h"><span class="rj-av">' + esc((x.kim || '?').trim().slice(0, 1).toUpperCase()) + '</span><div><b>' + esc(x.kim) + '</b><small>' + (x.tel ? '<a href="tel:' + esc(x.tel) + '">' + esc(x.tel) + '</a> · ' : '') + sanaKor(x.sana) + '</small></div>' +
            '<div class="o"><b>' + son(x.qoldiq) + ' ' + v + '</b><small>' + (x.yopildi ? '✅ to‘liq yopildi' : 'jami ' + son(x.summa) + ' ' + v) + '</small></div></div>' +
          '<div class="rj-qz-pr"><i><s style="width:' + f + '%"></s></i><span>' + f + '% qaytarildi</span></div>' +
          (x.izoh ? '<p>' + esc(x.izoh) + '</p>' : '') + rasmlarHtml(x) +
          ((x.tolovlar || []).length ? '<details class="rj-tar"><summary>To‘lovlar tarixi (' + x.tolovlar.length + ')</summary>' + x.tolovlar.slice().reverse().map(t => '<div><span>' + sanaKor(t.sana) + '</span><b>' + son(t.summa) + ' ' + v + '</b>' + (t.izoh ? '<small>' + esc(t.izoh) + '</small>' : '') + '</div>').join('') + '</details>' : '') +
          '<div class="rj-qz-f">' + (x.muddat ? '<span class="rj-muddat">' + (x.yopildi ? '📅 ' + sanaKor(x.muddat) : kf < 0 ? '⚠ Muddati ' + Math.abs(kf) + ' kun o‘tdi' : kf === 0 ? '📅 Bugun qaytarilishi kerak' : '📅 ' + sanaKor(x.muddat) + ' · ' + kf + ' kun qoldi') + '</span>' : '<span class="rj-muddat">Muddatsiz</span>') + eslatmaHtml(x) +
            '<span class="rj-sp"></span>' + (x.yopildi ? '' : '<button type="button" class="rj-btn kichik yashil" data-rj-tolov="' + esc(x.id) + '">＋ To‘lov</button>') + '<button type="button" class="rj-ik" data-rj-tahrir="' + esc(x.id) + '">✎</button></div></div>';
      }).join('') + '</div>' : '<div class="rj-bosh kichik">Bu bo‘limda yozuv yo‘q.</div>') + '</div>';
  }

  /* ---------- SOZLAMALAR ---------- */
  function sozlamaChiz(){
    const z = S.soz;
    return '<div class="rj-blok"><div class="rj-blok-h"><b>Telegram eslatmalari</b></div>' +
      '<p class="rj-iz">Eslatmalar va har kuni soat <b>08:00</b> dagi kunlik reja Telegramga yuboriladi. Chat ID bo‘sh bo‘lsa — ' + (z.standartChat ? 'standart admin chatiga' : '<b>standart chat sozlanmagan</b>, Chat ID kiriting') + '.<br>O‘z chat ID ingizni bilish: Telegramda <b>@userinfobot</b> ga yozing. Avval botimizga /start bosing.</p>' +
      '<div class="rj-form"><label>Telegram chat ID<input id="rjChat" inputmode="numeric" value="' + esc(z.chatId || '') + '" placeholder="masalan 123456789"></label>' +
      '<label>Dollar kursi (qarz hisoboti uchun)<input id="rjKurs" inputmode="numeric" value="' + esc(z.kurs || 12000) + '"></label>' +
      '<label class="rj-cbx keng"><input type="checkbox" id="rjErta"' + (z.ertalab !== false ? ' checked' : '') + '> Har kuni ertalab 08:00 da kunlik reja yuborilsin</label></div>' +
      '<div class="rj-amal"><button type="button" class="rj-btn" data-rj-sinov>Sinov xabari</button><button type="button" class="rj-btn asosiy" data-rj-szsaqla>Saqlash</button></div></div>';
  }

  /* ---------- rasmlar ---------- */
  async function rasmOl(id){
    if(S.rasmKesh[id]) return S.rasmKesh[id];
    S.rasmKesh[id] = api('rasm', { id }).then(j => j.data).catch(() => '');
    return S.rasmKesh[id];
  }
  function rasmlarniYukla(root){ root.querySelectorAll('img[data-rasm-id]').forEach(async (im) => { const d = await rasmOl(im.dataset.rasmId); if(d) im.src = d; }); }
  function siqish(fayl){
    return new Promise((ok, xato) => {
      const r = new FileReader();
      r.onload = () => { const im = new Image(); im.onload = () => {
        let w = im.width, h = im.height; const m = 1400; if(w > m || h > m){ const k = Math.min(m / w, m / h); w = Math.round(w * k); h = Math.round(h * k); }
        const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(im, 0, 0, w, h);
        let q = .82, d = c.toDataURL('image/jpeg', q); while(d.length > 460000 && q > .35){ q -= .1; d = c.toDataURL('image/jpeg', q); }
        d.length > 470000 ? xato(new Error('Rasm juda katta')) : ok(d);
      }; im.onerror = () => xato(new Error('Rasmni o‘qib bo‘lmadi')); im.src = r.result; };
      r.onerror = () => xato(new Error('Faylni o‘qib bo‘lmadi')); r.readAsDataURL(fayl);
    });
  }
  function korish(id){
    const m = document.createElement('div'); m.className = 'rj-lb'; m.innerHTML = '<img alt=""><button type="button">✕</button>';
    document.body.appendChild(m); rasmOl(id).then(d => { $('img', m).src = d; });
    m.addEventListener('click', () => m.remove());
  }

  /* ---------- tahrirlash oynasi (V303: oddiy — asosiylar ko'rinadi, qolgani «Qo'shimcha») ---------- */
  const ESL = [['yoq', 'Yo‘q'], ['vaqtida', 'Vaqtida'], ['15', '15 daq oldin'], ['60', '1 soat oldin'], ['ertalab', 'O‘sha kuni 09:00'], ['kecha', 'Bir kun oldin 20:00'], ['boshqa', 'Boshqa vaqt…']];
  function eslatmaTuri(y, sana, vaqt){
    if(!y.eslatmaSana) return y.id ? 'yoq' : (vaqt ? '15' : 'yoq');
    for(const k of ['vaqtida', '15', '60', 'ertalab', 'kecha']){ const e = eslatmaHisob(k, sana, vaqt); if(e.s === y.eslatmaSana && e.v === y.eslatmaVaqt) return k; }
    return 'boshqa';
  }
  function oyna(x, tur){
    tur = x ? x.tur : tur; const y = x || {};
    const rasmlar = (y.rasmlar || []).slice(), qadamlar = (y.qadamlar || []).map(q => Object.assign({}, q));
    const maqsadlar = S.yoz.filter(m => m.tur === 'maqsad' && !m.bajarildi);
    const RANG = ['#2563eb', '#7c3aed', '#059669', '#d97706', '#dc2626', '#0891b2', '#db2777', '#334155'];
    const SARL = { ish: x ? 'Ishni tahrirlash' : 'Yangi ish', maqsad: x ? 'Maqsadni tahrirlash' : 'Yangi maqsad', qarz: x ? 'Qarzni tahrirlash' : 'Yangi qarz yozuvi' };
    const sana0 = tur === 'qarz' ? (y.muddat || '') : tur === 'maqsad' ? (y.muddat || '') : (y.sana || S.kun || bugun());
    const vaqt0 = tur === 'ish' ? (y.vaqt || '') : '';
    let esl = eslatmaTuri(y, sana0, vaqt0);
    const qoshOchiq = !!(y.izoh || (y.rasmlar || []).length || (tur === 'ish' && (y.maqsadId || (y.takror && y.takror !== 'yoq'))) || esl === 'boshqa');
    const sanaChip = (id, val, bosh) => '<div class="rj-chip-q" data-sana-chip="' + id + '">' + (bosh ? '<button type="button" data-v="">Muddatsiz</button>' : '') + [[0, 'Bugun'], [1, 'Ertaga'], [2, 'Indinga'], [7, '1 haftadan keyin']].map(c => { const v = sanaQosh(bugun(), c[0]); return '<button type="button" data-v="' + v + '" class="' + (val === v ? 'on' : '') + '">' + c[1] + '</button>'; }).join('') + '<input type="date" id="' + id + '" value="' + esc(val) + '"></div>';
    const m = document.createElement('div'); m.className = 'ark-oyna rj-oyna';
    m.innerHTML = '<div class="ark-quti rj-quti"><button type="button" class="ark-x" data-yop>✕</button><h3>' + SARL[tur] + '</h3><div class="rj-form">' +
      (tur === 'qarz'
        ? '<div class="rj-seg keng"><label><input type="radio" name="rjYo" value="berdim"' + (y.yonalish !== 'oldim' ? ' checked' : '') + '><span>⬅ Men berdim<small>menga qaytarishadi</small></span></label><label><input type="radio" name="rjYo" value="oldim"' + (y.yonalish === 'oldim' ? ' checked' : '') + '><span>➡ Men oldim<small>men qaytaraman</small></span></label></div>' +
          '<label class="keng">Kim<input id="rjKim" value="' + esc(y.kim || '') + '" placeholder="Ism familiya" autocomplete="off"></label>' +
          '<label class="keng rj-summa">Summa<div><input id="rjSumma" inputmode="decimal" value="' + (y.summa ? son(y.summa) : '') + '" placeholder="0"><div class="rj-val"><label><input type="radio" name="rjVal" value="UZS"' + (y.valyuta !== 'USD' ? ' checked' : '') + '><span>so‘m</span></label><label><input type="radio" name="rjVal" value="USD"' + (y.valyuta === 'USD' ? ' checked' : '') + '><span>$</span></label></div></div></label>' +
          '<div class="keng rj-lbl"><span>Qaytarish muddati</span>' + sanaChip('rjMuddat', y.muddat || '', true) + '</div>'
        : '<label class="keng">' + (tur === 'ish' ? 'Nima qilish kerak?' : 'Maqsad') + '<input id="rjNom" value="' + esc(y.nom || '') + '" placeholder="' + (tur === 'ish' ? 'Masalan: Beeline bilan uchrashuv' : 'Masalan: Oyiga 100 ta raqam sotish') + '" autocomplete="off"></label>') +
      (tur === 'ish'
        ? '<div class="keng rj-lbl"><span>Qachon?</span>' + sanaChip('rjSana', y.sana || S.kun || bugun()) + '</div>' +
          '<label>Vaqt<input type="time" id="rjVaqt" value="' + esc(y.vaqt || '') + '"></label>' +
          '<label class="rj-cbx rj-muhim"><input type="checkbox" id="rjMuhim"' + (y.muhim ? ' checked' : '') + '><span>❗ Muhim</span></label>' : '') +
      (tur === 'maqsad'
        ? '<div class="keng rj-lbl"><span>Qachongacha?</span>' + sanaChip('rjMuddat', y.muddat || '', true) + '</div>' +
          '<div class="keng rj-qadamlar"><span>Qadamlar <small>— kichik vazifalarga bo‘ling</small></span><div id="rjQl"></div><div class="rj-qq"><input id="rjQi" placeholder="Qadam yozing va Enter"><button type="button" class="rj-btn kichik" data-qq>＋</button></div></div>' : '') +
      '<div class="keng rj-lbl"><span>🔔 Telegram eslatma</span><div class="rj-chip-q" id="rjEslK">' + ESL.filter(e => tur !== 'maqsad' || ['yoq', 'ertalab', 'kecha', 'boshqa'].includes(e[0])).map(e => '<button type="button" data-esl="' + e[0] + '" class="' + (esl === e[0] ? 'on' : '') + '">' + e[1] + '</button>').join('') + '</div>' +
        '<div class="rj-esl-b" id="rjEslB"' + (esl === 'boshqa' ? '' : ' hidden') + '><input type="date" id="rjES" value="' + esc(y.eslatmaSana || '') + '"><input type="time" id="rjEV" value="' + esc(y.eslatmaVaqt || '') + '"></div><small id="rjEslIz"></small></div>' +
      '<details class="keng rj-qosh"' + (qoshOchiq ? ' open' : '') + '><summary>Qo‘shimcha: ' + (tur === 'ish' ? 'takrorlash, maqsad, ' : tur === 'qarz' ? 'telefon, sana, ' : 'toifa, rang, jamg‘arma, ') + 'izoh, rasm</summary><div class="rj-form">' +
        (tur === 'ish' ? '<div class="keng rj-lbl"><span>Takrorlanadi</span><div class="rj-chip-q" id="rjTakK">' + [['yoq', 'Bir marta'], ['kun', 'Har kuni'], ['hafta', 'Har hafta'], ['oy', 'Har oy']].map(t => '<button type="button" data-tak="' + t[0] + '" class="' + ((y.takror || 'yoq') === t[0] ? 'on' : '') + '">' + t[1] + '</button>').join('') + '</div></div>' +
          (maqsadlar.length ? '<label class="keng">Maqsadga bog‘lash<select id="rjMq"><option value="">—</option>' + maqsadlar.map(q => '<option value="' + esc(q.id) + '"' + (y.maqsadId === q.id ? ' selected' : '') + '>' + esc(q.nom) + '</option>').join('') + '</select></label>' : '') : '') +
        (tur === 'qarz' ? '<label>Telefon<input id="rjTel" inputmode="tel" value="' + esc(y.tel || '') + '" placeholder="+998 …"></label><label>Berilgan sana<input type="date" id="rjSana" value="' + esc(y.sana || bugun()) + '"></label>' : '') +
        (tur === 'maqsad' ? '<label>Toifa<input id="rjToifa" list="rjToifalar" value="' + esc(y.toifa || '') + '" placeholder="Biznes, Moliya…"><datalist id="rjToifalar"><option>Biznes</option><option>Moliya</option><option>Shaxsiy</option><option>Sog‘liq</option><option>O‘qish</option><option>Oila</option></datalist></label>' +
          '<div class="rj-ranglar"><span>Rang</span>' + RANG.map(r => '<button type="button" data-rang="' + r + '" style="--r:' + r + '" class="' + ((y.rang || RANG[0]) === r ? 'on' : '') + '"></button>').join('') + '</div>' +
          '<label>Jamg‘arma maqsadi (so‘m)<input id="rjMs" inputmode="numeric" value="' + (y.maqsadSumma ? son(y.maqsadSumma) : '') + '" placeholder="ixtiyoriy"></label><label>Jamg‘arilgan<input id="rjJm" inputmode="numeric" value="' + (y.jamgarildi ? son(y.jamgarildi) : '') + '"></label>' : '') +
        '<label class="keng">Izoh<textarea id="rjIzoh" rows="2" placeholder="Batafsil…">' + esc(y.izoh || '') + '</textarea></label>' +
        '<div class="keng rj-yukla"><div id="rjRl"></div><label class="rj-yukla-b">📎 Rasm qo‘shish<input type="file" accept="image/*" multiple id="rjFayl" hidden></label></div>' +
      '</div></details>' +
      '</div><div class="ark-amal">' + (x ? '<button type="button" class="rj-btn xavf" data-ochir>O‘chirish</button><span class="rj-sp"></span>' : '') + '<button type="button" class="rj-btn" data-yop>Bekor</button><button type="button" class="rj-btn asosiy" data-saqla>Saqlash</button></div></div>';
    document.body.appendChild(m); requestAnimationFrame(() => m.classList.add('on'));
    setTimeout(() => { const f = $('#rjNom', m) || $('#rjKim', m); if(f && !x) f.focus(); }, 280);
    const yop = () => { m.classList.remove('on'); setTimeout(() => m.remove(), 250); };
    const rl = () => { const b = $('#rjRl', m); b.innerHTML = rasmlar.map((r, i) => '<span class="rj-th"><img data-rasm-id="' + esc(r) + '" alt=""><button type="button" data-rx="' + i + '">✕</button></span>').join(''); rasmlarniYukla(b); };
    const ql = () => { const b = $('#rjQl', m); if(b) b.innerHTML = qadamlar.map((q, i) => '<div class="rj-q1"><input type="checkbox" data-qk="' + i + '"' + (q.ok ? ' checked' : '') + '><span>' + esc(q.t) + '</span><button type="button" data-qx="' + i + '">✕</button></div>').join(''); };
    const v = (id) => ($(id, m) || {}).value || '';
    const eslIzoh = () => {
      const sana = tur === 'ish' ? v('#rjSana') : v('#rjMuddat'), vaqt = tur === 'ish' ? v('#rjVaqt') : '';
      const e = esl === 'boshqa' ? { s: v('#rjES'), v: v('#rjEV') || '09:00' } : eslatmaHisob(esl, sana, vaqt);
      const iz = $('#rjEslIz', m);
      iz.textContent = esl === 'yoq' ? (tur === 'qarz' && sana ? 'Eslatma qo‘yilmasa ham muddat kuni 09:00 da xabar keladi.' : '') : e.s ? '→ ' + sanaNomi(e.s) + ' soat ' + e.v + ' da Telegramga xabar keladi' : 'Avval sanani tanlang';
      return e;
    };
    rl(); ql(); eslIzoh();
    ['#rjSumma', '#rjMs', '#rjJm'].forEach(id => { const i = $(id, m); if(i) i.addEventListener('input', () => { const t = i.value.replace(/[^\d.]/g, ''); const [a, b] = t.split('.'); i.value = (a ? a.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : '') + (b !== undefined ? '.' + b.slice(0, 2) : ''); }); });
    m.addEventListener('input', (e) => { if(['rjSana', 'rjMuddat'].includes(e.target.id)){ e.target.closest('.rj-chip-q').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === e.target.value)); } eslIzoh(); });
    const qq = () => { const i = $('#rjQi', m); if(i && i.value.trim()){ qadamlar.push({ t: i.value.trim(), ok: false }); i.value = ''; ql(); } };
    const qi = $('#rjQi', m); if(qi) qi.addEventListener('keydown', (e) => { if(e.key === 'Enter'){ e.preventDefault(); qq(); } });
    m.addEventListener('keydown', (e) => { if(e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.id !== 'rjQi' && e.target.type !== 'file'){ e.preventDefault(); $('[data-saqla]', m).click(); } });
    $('#rjFayl', m).addEventListener('change', async (e) => {
      const f = [...e.target.files].slice(0, 8 - rasmlar.length); e.target.value = '';
      for(const fl of f){ try{ const d = await siqish(fl); const j = await api('rasm_yukla', { data: d }); S.rasmKesh[j.id] = Promise.resolve(d); rasmlar.push(j.id); rl(); }catch(err){ toast(err.message, 'error'); } }
    });
    m.addEventListener('click', async (e) => {
      if(e.target === m || e.target.closest('[data-yop]')) return yop();
      const sc = e.target.closest('[data-sana-chip] button');
      if(sc){ const w = sc.closest('[data-sana-chip]'); $('#' + w.dataset.sanaChip, m).value = sc.dataset.v; w.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === sc)); eslIzoh(); return; }
      const ek = e.target.closest('[data-esl]'); if(ek){ esl = ek.dataset.esl; m.querySelectorAll('[data-esl]').forEach(b => b.classList.toggle('on', b === ek)); $('#rjEslB', m).hidden = esl !== 'boshqa'; eslIzoh(); return; }
      const tk = e.target.closest('[data-tak]'); if(tk){ m.querySelectorAll('[data-tak]').forEach(b => b.classList.toggle('on', b === tk)); return; }
      const rx = e.target.closest('[data-rx]'); if(rx){ rasmlar.splice(+rx.dataset.rx, 1); rl(); return; }
      const qx = e.target.closest('[data-qx]'); if(qx){ qadamlar.splice(+qx.dataset.qx, 1); ql(); return; }
      const qk = e.target.closest('[data-qk]'); if(qk){ qadamlar[+qk.dataset.qk].ok = qk.checked; return; }
      if(e.target.closest('[data-qq]')) return qq();
      const rg = e.target.closest('[data-rang]'); if(rg){ m.querySelectorAll('[data-rang]').forEach(b => b.classList.toggle('on', b === rg)); return; }
      if(e.target.closest('[data-ochir]')){
        if(!confirm('O‘chirilsinmi?')) return;
        try{ await api('ochir', { id: x.id }); S.yoz = S.yoz.filter(z => z.id !== x.id); yop(); chiz(); toast('O‘chirildi', 'success'); }catch(err){ toast(err.message, 'error'); }
        return;
      }
      const sq = e.target.closest('[data-saqla]'); if(!sq) return;
      qq();
      const raqam = (id) => Number(v(id).replace(/[^\d.]/g, '')) || 0;
      const es = eslIzoh();
      const d = { tur, id: x ? x.id : undefined, izoh: v('#rjIzoh'), rasmlar, eslatmaSana: esl === 'yoq' ? '' : es.s, eslatmaVaqt: esl === 'yoq' ? '' : es.v };
      if(tur === 'qarz') Object.assign(d, { yonalish: (m.querySelector('[name=rjYo]:checked') || {}).value, kim: v('#rjKim'), tel: v('#rjTel'), summa: raqam('#rjSumma'), valyuta: (m.querySelector('[name=rjVal]:checked') || {}).value, sana: v('#rjSana'), muddat: v('#rjMuddat'), tolovlar: y.tolovlar || [] });
      else d.nom = v('#rjNom');
      if(tur === 'ish') Object.assign(d, { sana: v('#rjSana'), vaqt: v('#rjVaqt'), takror: (m.querySelector('[data-tak].on') || { dataset: { tak: 'yoq' } }).dataset.tak, maqsadId: v('#rjMq'), muhim: $('#rjMuhim', m).checked, bajarildi: !!y.bajarildi, bajarilganKunlar: y.bajarilganKunlar || [] });
      if(tur === 'maqsad') Object.assign(d, { toifa: v('#rjToifa'), muddat: v('#rjMuddat'), maqsadSumma: raqam('#rjMs'), jamgarildi: raqam('#rjJm'), rang: (m.querySelector('[data-rang].on') || { dataset: {} }).dataset.rang || '', qadamlar, bajarildi: !!y.bajarildi });
      sq.disabled = true; sq.textContent = 'Saqlanmoqda…';
      try{ const j = await api('saqla', d); yangila(j.yozuv); yop(); if(tur === 'ish') S.kun = j.yozuv.sana; chiz(); toast((x ? 'Saqlandi' : 'Qo‘shildi') + (j.yozuv.eslatmaAt ? ' · 🔔 eslatma qo‘yildi' : ''), 'success'); }
      catch(err){ sq.disabled = false; sq.textContent = 'Saqlash'; toast(err.message, 'error'); }
    });
  }
  function tolovOyna(x){
    const v = x.valyuta === 'USD' ? '$' : 'so‘m';
    const m = document.createElement('div'); m.className = 'ark-oyna rj-oyna';
    m.innerHTML = '<div class="ark-quti rj-quti kichik"><button type="button" class="ark-x" data-yop>✕</button><h3>To‘lov qo‘shish</h3><p class="rj-iz"><b>' + esc(x.kim) + '</b> · qoldiq <b>' + son(x.qoldiq) + ' ' + v + '</b></p><div class="rj-form">' +
      '<label>Summa (' + v + ')<input id="rjTs" inputmode="decimal" value="' + son(x.qoldiq) + '"></label><label>Sana<input type="date" id="rjTd" value="' + bugun() + '"></label><label class="keng">Izoh<input id="rjTi" placeholder="Naqd / karta…"></label></div>' +
      '<div class="ark-amal"><button type="button" class="rj-btn" data-yop>Bekor</button><button type="button" class="rj-btn asosiy" data-ok>Qo‘shish</button></div></div>';
    document.body.appendChild(m); requestAnimationFrame(() => m.classList.add('on'));
    const yop = () => { m.classList.remove('on'); setTimeout(() => m.remove(), 250); };
    m.addEventListener('click', async (e) => {
      if(e.target === m || e.target.closest('[data-yop]')) return yop();
      const ok = e.target.closest('[data-ok]'); if(!ok) return;
      ok.disabled = true;
      try{ const j = await api('tolov', { id: x.id, summa: Number($('#rjTs', m).value.replace(/[^\d.]/g, '')), sana: $('#rjTd', m).value, izoh: $('#rjTi', m).value }); yangila(j.yozuv); yop(); chiz(); toast(j.yozuv.yopildi ? '✅ Qarz to‘liq yopildi' : 'To‘lov qo‘shildi · qoldiq ' + son(j.yozuv.qoldiq) + ' ' + v, 'success'); }
      catch(err){ ok.disabled = false; toast(err.message, 'error'); }
    });
  }

  /* ---------- hodisalar ---------- */
  async function bosish(e){
    const t = e.target;
    const b = t.closest('[data-rj-b]'); if(b){ S.bolim = b.dataset.rjB; chiz(); return; }
    const yn = t.closest('[data-rj-yangi]'); if(yn) return oyna(null, yn.dataset.rjYangi);
    if(t.closest('[data-rj-tez]')) return tezQosh();
    if(t.closest('[data-rj-fab]')){ const i = $('#rjTezI'); if(i){ i.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => i.focus(), 300); } return; }
    const rs = t.closest('[data-rj-rasm]'); if(rs) return korish(rs.dataset.rjRasm);
    const kc = t.closest('[data-rj-kochir]');
    if(kc){ const x = S.yoz.find(y => y.id === kc.dataset.rjKochir); const yangiS = sanaQosh(bugun(), kc.dataset.k ? 1 : 0);
      try{ const j = await api('saqla', Object.assign({}, x, { sana: yangiS, eslatmaSana: '', eslatmaVaqt: '' })); yangila(j.yozuv); chiz(); toast('→ ' + sanaNomi(yangiS) + 'ga ko‘chirildi', 'success'); }catch(err){ toast(err.message, 'error'); } return; }
    if(t.closest('[data-rj-hammabugun]')){
      const k = kechikkan(); for(const x of k){ try{ const j = await api('saqla', Object.assign({}, x, { sana: bugun(), eslatmaSana: '', eslatmaVaqt: '' })); yangila(j.yozuv); }catch(err){} }
      chiz(); toast(k.length + ' ta ish bugunga ko‘chirildi', 'success'); return;
    }
    const kn = t.closest('[data-rj-kun]'); if(kn){ S.kun = kn.dataset.rjKun; chiz(); return; }
    const isf = t.closest('[data-rj-if]'); if(isf){ S.ishF = isf.dataset.rjIf; chiz(); return; }
    const qf = t.closest('[data-rj-qf]'); if(qf){ S.qarzF = qf.dataset.rjQf; chiz(); return; }
    if(!t.closest('[data-rj-ok]') && !t.closest('.rj-rasmlar')){ const th = t.closest('[data-rj-tahrir]'); if(th) return oyna(S.yoz.find(x => x.id === th.dataset.rjTahrir)); }
    const okb = t.closest('[data-rj-ok]');
    if(okb){
      const x = S.yoz.find(y => y.id === okb.dataset.rjOk), kun = okb.dataset.kun; if(!x) return;
      const takr = x.takror && x.takror !== 'yoq', yangi = !bajarilganmi(x, kun);
      try{ const j = await api('belgi', takr ? { id: x.id, maydon: 'kun', sana: kun, qiymat: yangi } : { id: x.id, maydon: 'bajarildi', qiymat: yangi }); yangila(j.yozuv); chiz(); if(yangi) toast('✓ Bajarildi', 'success'); }catch(err){ toast(err.message, 'error'); }
      return;
    }
    const qd = t.closest('[data-rj-qadam]');
    if(qd){ try{ const j = await api('belgi', { id: qd.dataset.rjQadam, maydon: 'qadam', i: +qd.dataset.i, qiymat: qd.checked }); yangila(j.yozuv); chiz(); }catch(err){ toast(err.message, 'error'); } return; }
    const mo = t.closest('[data-rj-mqok]');
    if(mo){ const x = S.yoz.find(y => y.id === mo.dataset.rjMqok); try{ const j = await api('saqla', Object.assign({}, x, { bajarildi: true })); yangila(j.yozuv); chiz(); toast('🏁 Tabriklaymiz! Maqsadga erishildi', 'success'); }catch(err){ toast(err.message, 'error'); } return; }
    const tl = t.closest('[data-rj-tolov]'); if(tl) return tolovOyna(S.yoz.find(x => x.id === tl.dataset.rjTolov));
    if(t.closest('[data-rj-csv]')){
      const q = [['Yo‘nalish', 'Kim', 'Telefon', 'Summa', 'Valyuta', 'Qaytarilgan', 'Qoldiq', 'Berilgan sana', 'Muddat', 'Holat', 'Izoh']].concat(S.yoz.filter(x => x.tur === 'qarz').map(x => [x.yonalish === 'berdim' ? 'Men berdim' : 'Men oldim', x.kim, x.tel, x.summa, x.valyuta, x.summa - x.qoldiq, x.qoldiq, sanaKor(x.sana), sanaKor(x.muddat), x.yopildi ? 'Yopilgan' : 'Ochiq', x.izoh]));
      const s = q.map(r => r.map(v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"').join(';')).join('\r\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + s], { type: 'text/csv;charset=utf-8' })); a.download = 'qarz-daftari-' + bugun() + '.csv'; document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 300);
      return;
    }
    if(t.closest('[data-rj-sinov]')){ try{ await api('sozlama', { chatId: $('#rjChat').value, kurs: $('#rjKurs').value, ertalab: $('#rjErta').checked }); const j = await api('sinov'); toast(j.ok ? '✓ Sinov xabari yuborildi — Telegramni tekshiring' : j.error, j.ok ? 'success' : 'error'); }catch(err){ toast(err.message, 'error'); } return; }
    if(t.closest('[data-rj-szsaqla]')){ try{ const j = await api('sozlama', { chatId: $('#rjChat').value, kurs: $('#rjKurs').value, ertalab: $('#rjErta').checked }); S.soz = Object.assign({}, S.soz, j.sozlama); toast('✓ Saqlandi', 'success'); chiz(); }catch(err){ toast(err.message, 'error'); } return; }
  }
  document.addEventListener('change', (e) => { if(e.target && e.target.id === 'rjSanaTanla' && e.target.value){ S.kun = e.target.value; chiz(); } });

  async function yukla(){
    skelet(); chiz();
    try{ const j = await api('royxat'); S.yoz = j.yozuvlar || []; S.soz = j.sozlama || S.soz; S.yuklandi = true; chiz(); }
    catch(e){ const t = $('#rjTana'); if(t) t.innerHTML = '<div class="rj-bosh">' + esc(e.message) + '</div>'; }
  }
  /* Telegram'dagi «Panelda ochish» tugmasi (#reja) — kirgandan keyin shu bo'lim ochiladi */
  if(location.hash === '#reja'){ let n = 0; const t = setInterval(() => { const b = document.querySelector('.tab[data-tab="reja"]'); if(b && b.offsetParent && window.firebase && firebase.auth().currentUser){ b.click(); clearInterval(t); } if(++n > 60) clearInterval(t); }, 500); }
  window.RejaPanel = { yukla, S };
})();
