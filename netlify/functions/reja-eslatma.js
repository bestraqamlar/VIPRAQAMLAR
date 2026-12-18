/* ==================================================================
   V302 — «MAQSAD VA ISHLAR» ESLATMALARI (har 5 daqiqada)
   * eslatmaAt vaqti kelgan yozuvlar → Telegram (rasm bo'lsa rasm bilan)
   * takrorlanuvchi ishlar → keyingi sanaga o'tkaziladi
   * har kuni 08:00 (Toshkent) — kunlik reja: bugungi ishlar, muddati
     yaqin/o'tgan qarzlar
   Qidiruv bitta maydon bo'yicha (eslatmaAt <= hozir) — qo'shimcha
   Firestore indeksi talab qilinmaydi; yuborilganda eslatmaAt = null.
   ================================================================== */
const admin = require('firebase-admin');
const { jadvalOk } = require('./lib/jadvalQalqon');
const { yubor } = require('./lib/rejaTg');
if (!admin.apps.length) {
  admin.initializeApp({ credential: admin.credential.cert({
    projectId: process.env.FIREBASE_PROJECT_ID, clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n') }) });
}
const db = admin.firestore();
try { db.settings({ preferRest: true }); } catch (e) {}

const p2 = (n) => String(n).padStart(2, '0');
const son = (n) => (Math.round(Number(n) * 100) / 100).toLocaleString('ru-RU').replace(/,/g, '.').replace(/ /g, ' ');
const esc = (s) => String(s || '').replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));
const bugun = (now) => new Date(now + 5 * 3600000).toISOString().slice(0, 10);
const sanaKor = (s) => s ? s.split('-').reverse().join('.') : '';
const HAFTA = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];

function keyingiSana(sana, takror) {
  const d = new Date(sana + 'T00:00:00Z');
  if (takror === 'kun') d.setUTCDate(d.getUTCDate() + 1);
  else if (takror === 'hafta') d.setUTCDate(d.getUTCDate() + 7);
  else if (takror === 'oy') d.setUTCMonth(d.getUTCMonth() + 1);
  return d.toISOString().slice(0, 10);
}
const bugunmi = (x, kun) => {
  if (x.sana === kun) return true;
  if (!x.sana || x.sana > kun || !x.takror || x.takror === 'yoq') return false;
  if (x.takror === 'kun') return true;
  if (x.takror === 'hafta') return (Date.parse(kun) - Date.parse(x.sana)) % (7 * 864e5) === 0;
  if (x.takror === 'oy') return x.sana.slice(8) === kun.slice(8);
  return false;
};
function matnTuz(x) {
  if (x.tur === 'qarz') {
    const kim = esc(x.kim) + (x.tel ? ' (' + esc(x.tel) + ')' : '');
    return (x.yonalish === 'berdim' ? '💰 <b>Qarzni qaytarib olish vaqti</b>\n\n👤 ' + kim + ' sizga qaytarishi kerak' : '💸 <b>Qarzni qaytarish vaqti</b>\n\n👤 Siz ' + kim + ' ga qaytarishingiz kerak') +
      '\n💵 Qoldiq: <b>' + son(x.qoldiq) + ' ' + (x.valyuta === 'USD' ? '$' : 'so‘m') + '</b>' + (x.qoldiq < x.summa ? ' (jami ' + son(x.summa) + ')' : '') +
      (x.muddat ? '\n📅 Muddat: ' + sanaKor(x.muddat) : '') + (x.izoh ? '\n📝 ' + esc(x.izoh) : '');
  }
  if (x.tur === 'maqsad') {
    const q = x.qadamlar || [], ok = q.filter(t => t.ok).length;
    return '🎯 <b>Maqsad eslatmasi: ' + esc(x.nom) + '</b>' + (q.length ? '\n📈 Bajarildi: ' + ok + '/' + q.length + ' (' + Math.round(ok / q.length * 100) + '%)' : '') + (x.muddat ? '\n📅 Muddat: ' + sanaKor(x.muddat) : '') + (x.izoh ? '\n\n' + esc(x.izoh) : '');
  }
  return '⏰ <b>Eslatma: ' + esc(x.nom) + '</b>' + (x.muhim ? ' ❗️' : '') + '\n🕐 ' + sanaKor(x.eslatmaSana) + (x.eslatmaVaqt ? ' ' + x.eslatmaVaqt : '') + (x.izoh ? '\n\n' + esc(x.izoh) : '');
}
async function chatOl(uid, kesh) {
  if (kesh[uid] !== undefined) return kesh[uid];
  try { const s = await db.collection('reja_sozlama').doc(uid).get(); kesh[uid] = s.exists ? s.data() : {}; } catch (e) { kesh[uid] = {}; }
  return kesh[uid];
}

exports.handler = async function (event) {
  if (!(await jadvalOk(event, 'reja-eslatma', 200))) return { statusCode: 403, body: 'forbidden' };
  const now = Date.now(), kesh = {};
  let soni = 0;
  const sayt = (process.env.URL || 'https://vipraqamlar.uz').replace(/\/+$/, '');
  const tugma = [[{ text: '📋 Panelda ochish', url: sayt + '/panel-boshqaruv.html#reja' }]];
  /* 1) vaqti kelgan eslatmalar */
  const snap = await db.collection('reja_yozuv').where('eslatmaAt', '<=', now).limit(100).get();
  for (const d of snap.docs) {
    const x = d.data(); if (!x.eslatmaAt) continue;
    const soz = await chatOl(x.uid, kesh);
    let rasm = '';
    if (x.rasmlar && x.rasmlar[0]) { try { const r = await db.collection('reja_rasm').doc(x.rasmlar[0]).get(); if (r.exists) rasm = r.data().data; } catch (e) {} }
    const ok = await yubor(soz.chatId || '', matnTuz(x), rasm, tugma);
    const patch = { oxirgiEslatma: now, eslatmaAt: null };
    if (x.tur === 'ish' && x.takror && x.takror !== 'yoq' && x.eslatmaSana) {
      let s = x.eslatmaSana, t = 0;
      do { s = keyingiSana(s, x.takror); t = Date.parse(s + 'T' + (x.eslatmaVaqt || '09:00') + ':00+05:00'); } while (t <= now);
      patch.eslatmaSana = s; patch.eslatmaAt = t;
    }
    if (!ok) patch.eslatmaXato = now;
    await d.ref.update(patch);
    soni++;
  }
  /* 2) ertalabki kunlik reja — 08:00–08:09 Toshkent */
  const t = new Date(now + 5 * 3600000), kun = bugun(now);
  if (t.getUTCHours() === 8 && t.getUTCMinutes() < 10) {
    const [ishS, qarzS] = await Promise.all([db.collection('reja_yozuv').where('tur', '==', 'ish').limit(3000).get(), db.collection('reja_yozuv').where('tur', '==', 'qarz').limit(3000).get()]);
    const guruh = {};
    ishS.docs.forEach(d => { const x = d.data(); const bajarilgan = x.takror && x.takror !== 'yoq' ? (x.bajarilganKunlar || []).includes(kun) : x.bajarildi; if (bugunmi(x, kun) && !bajarilgan) (guruh[x.uid] = guruh[x.uid] || { ish: [], qarz: [] }).ish.push(x); });
    qarzS.docs.forEach(d => { const x = d.data(); if (!x.yopildi && x.muddat && x.muddat <= keyingiSana(kun, 'kun') ) (guruh[x.uid] = guruh[x.uid] || { ish: [], qarz: [] }).qarz.push(x); });
    for (const [uid, g] of Object.entries(guruh)) {
      const soz = await chatOl(uid, kesh);
      if (soz.ertalab === false || soz.digestKun === kun) continue;
      g.ish.sort((a, b) => (b.muhim - a.muhim) || String(a.vaqt || '99').localeCompare(String(b.vaqt || '99')));
      const matn = '☀️ <b>Xayrli tong! ' + HAFTA[t.getUTCDay()] + ', ' + sanaKor(kun) + '</b>\n' +
        (g.ish.length ? '\n📋 <b>Bugungi ishlar (' + g.ish.length + '):</b>\n' + g.ish.slice(0, 25).map(x => (x.muhim ? '❗️ ' : '▫️ ') + (x.vaqt ? x.vaqt + ' — ' : '') + esc(x.nom)).join('\n') : '\n📋 Bugunga ish rejalashtirilmagan.') +
        (g.qarz.length ? '\n\n💵 <b>Qarzlar (muddati keldi):</b>\n' + g.qarz.slice(0, 15).map(x => (x.yonalish === 'berdim' ? '⬅️ ' + esc(x.kim) + ' qaytaradi: ' : '➡️ ' + esc(x.kim) + ' ga qaytarasiz: ') + son(x.qoldiq) + ' ' + (x.valyuta === 'USD' ? '$' : 'so‘m') + (x.muddat < kun ? ' ⚠️ muddati o‘tgan' : '')).join('\n') : '');
      await yubor(soz.chatId || '', matn, '', tugma);
      try { await db.collection('reja_sozlama').doc(uid).set({ digestKun: kun }, { merge: true }); } catch (e) {}
    }
  }
  /* 3) V319 — KUN TARTIBI: blok eslatmalari, ertalabki reja, kechki yakun */
  try { soni += await kunTartibi(now, kun, t, sayt, kesh); } catch (e) { console.error('kun tartibi:', e.message); }
  return { statusCode: 200, body: 'ok ' + soni };
};

const KT = { ish: 'Ish', sotuv: 'Sotuv / mijoz', uchr: 'Uchrashuv', oqish: 'O‘qish', sport: 'Sport', oila: 'Oila', ibodat: 'Ibodat', dam: 'Dam olish' };
const dq = (v) => { const [h, m] = String(v).split(':').map(Number); return h * 60 + m; };
const davom = (k) => { const m = dq(k.t) - dq(k.b); return m >= 60 ? (Math.floor(m / 60) + ' soat' + (m % 60 ? ' ' + (m % 60) + ' daq' : '')) : m + ' daq'; };
async function kunTartibi(now, kun, t, sayt, kesh) {
  const { keyingi, STANDART, kunId } = require('./admin-kun')._ichki;
  const tugma = [[{ text: '🗓 Kun tartibini ochish', url: sayt + '/panel-boshqaruv.html#kun' }]];
  const sozKesh = {};
  const sozOl = async (uid) => { if (!sozKesh[uid]) { const s = await db.collection('kun_sozlama').doc(uid).get(); sozKesh[uid] = Object.assign({}, STANDART, s.exists ? s.data() : {}); } return sozKesh[uid]; };
  let soni = 0;
  /* a) blok boshlanishidan oldin */
  const snap = await db.collection('kun_reja').where('keyingiEslatma', '<=', now).limit(100).get();
  for (const d of snap.docs) {
    const x = d.data(); if (!x.keyingiEslatma) continue;
    const soz = await sozOl(x.uid), chat = (await chatOl(x.uid, kesh)).chatId || '';
    const bloklar = (x.bloklar || []).map(k => Object.assign({}, k));
    const vaqtli = bloklar.filter(k => !k.ok && !k.es && Date.parse(x.sana + 'T00:00:00+05:00') + (dq(k.b) - (soz.eslatmaDaq || 0)) * 60000 <= now);
    for (const k of vaqtli) {
      const bosh = Date.parse(x.sana + 'T00:00:00+05:00') + dq(k.b) * 60000;
      if (bosh >= now - 5 * 60000) {
        const keyin = bloklar.find(z => dq(z.b) >= dq(k.t) && !z.ok);
        const qoldi = Math.round((bosh - now) / 60000);
        const matn = '⏰ <b>' + k.b + ' — ' + esc(k.nom) + '</b>' + (k.muhim ? ' ❗️' : '') +
          '\n' + (qoldi > 0 ? qoldi + ' daqiqadan keyin boshlanadi' : 'Hozir boshlanadi') + ' · ' + davom(k) + ' (' + k.b + '–' + k.t + ')' +
          '\n🗂 ' + (KT[k.tur] || 'Ish') + (k.izoh ? '\n📝 ' + esc(k.izoh) : '') +
          (keyin ? '\n\n➡️ Keyingisi: ' + keyin.b + ' ' + esc(keyin.nom) : '');
        await yubor(chat, matn, '', tugma); soni++;
      }
      k.es = true;
    }
    await d.ref.update({ bloklar, keyingiEslatma: keyingi(x.sana, bloklar, soz, now + 1000) });
  }
  /* b) ertalabki reja va kechki yakun — har bir foydalanuvchining o'z vaqtida */
  const hozirD = t.getUTCHours() * 60 + t.getUTCMinutes();
  const oyna = (v) => { const m = dq(v); return hozirD >= m && hozirD < m + 10; };
  const sozS = await db.collection('kun_sozlama').limit(50).get();
  for (const sd of sozS.docs) {
    const uid = sd.id, soz = Object.assign({}, STANDART, sd.data());
    if (soz.tg === false) continue;
    const ert = soz.ertalab !== false && oyna(soz.ertalabVaqt) && soz.ertalabKun !== kun;
    const kech = soz.kechki !== false && oyna(soz.kechkiVaqt) && soz.kechkiKun !== kun;
    if (!ert && !kech) continue;
    const chat = (await chatOl(uid, kesh)).chatId || '';
    const ks = await db.collection('kun_reja').doc(kunId(uid, kun)).get();
    const x = ks.exists ? ks.data() : {}, bl = x.bloklar || [], top = (x.top3 || []).filter(q => q.t);
    if (ert) {
      const jami = bl.reduce((a, k) => a + dq(k.t) - dq(k.b), 0);
      const matn = '☀️ <b>Bugungi kun tartibi — ' + HAFTA[t.getUTCDay()] + ', ' + sanaKor(kun) + '</b>\n' +
        (bl.length ? '\n' + bl.slice(0, 30).map(k => (k.muhim ? '❗️ ' : '▫️ ') + k.b + '–' + k.t + '  ' + esc(k.nom)).join('\n') + '\n\n🕐 Rejalashtirilgan: ' + (Math.round(jami / 6) / 10) + ' soat'
          : '\nBugunga hali reja tuzilmagan. 5 daqiqa ajrating — rejali kun ikki baravar samarali o‘tadi.') +
        (top.length ? '\n\n🎯 <b>Kunning asosiy ishlari:</b>\n' + top.map((q, i) => (i + 1) + '. ' + esc(q.t)).join('\n') : '') +
        await kunQoidaMatn(uid, kun);
      await yubor(chat, matn, '', tugma); soni++;
      await sd.ref.set({ ertalabKun: kun }, { merge: true });
    }
    if (kech) {
      const ok = bl.filter(k => k.ok), yoq = bl.filter(k => !k.ok);
      const foiz = bl.length ? Math.round(ok.length / bl.length * 100) : 0;
      const ertaga = sanaQoshK(kun, 1);
      const es = await db.collection('kun_reja').doc(kunId(uid, ertaga)).get();
      const ertagaBor = es.exists && (es.data().bloklar || []).length;
      const matn = '🌙 <b>Kun yakuni — ' + sanaKor(kun) + '</b>\n' +
        (bl.length ? '\n✅ Bajarildi: <b>' + ok.length + '/' + bl.length + ' (' + foiz + '%)</b>' + (foiz >= 80 ? ' — zo‘r kun! 🔥' : foiz >= 50 ? ' — yaxshi.' : '') +
          (yoq.length ? '\n\n⏳ Bajarilmay qolgan:\n' + yoq.slice(0, 10).map(k => '▫️ ' + k.b + ' ' + esc(k.nom)).join('\n') + '\n<i>Panelda ularni ertaga ko‘chirish mumkin.</i>' : '')
          : '\nBugun kun tartibi tuzilmagan edi.') +
        '\n\n📝 Kun xulosasini yozing: kayfiyat, nima yaxshi bo‘ldi, nimani o‘rgandingiz.' +
        (ertagaBor ? '' : '\n🗓 Ertangi kun hali rejalashtirilmagan — hozir 5 daqiqada tuzib qo‘ying.');
      await yubor(chat, matn, '', tugma); soni++;
      await sd.ref.set({ kechkiKun: kun }, { merge: true });
    }
  }
  return soni;
}
/* V320: «Shaxsiy rivojlanish» — ertalabki xabarga bugungi qoida */
async function kunQoidaMatn(uid, kun) {
  try {
    const K = require('../../assets/rivoj-kontent.js');
    const r = await db.collection('rivoj').doc(String(uid).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 120) || 'x').get();
    const q = K.kunQoidasi(kun, r.exists ? r.data().qoidalar : []);
    return q ? '\n\n📜 <b>Bugungi qoida</b> (' + esc(q.bn) + '):\n<i>' + esc(q.t) + '</i>' : '';
  } catch (e) { return ''; }
}
const sanaQoshK = (s, k) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + k); return d.toISOString().slice(0, 10); };
exports._ichki = { keyingiSana, bugunmi, matnTuz };
