// ===========================================================================
// KREDIT MIJOZI — BOTDAGI "📄 SHARTNOMALARIM"  (V215)
// ---------------------------------------------------------------------------
// Mijoz botga BIR MARTA ulanadi, keyin hamma xabar o'zi keladi.
// Ulanishning uch yo'li (eng qulayidan boshlab):
//
//   1) SHAXSIY HAVOLA — admin panelidan nusxalab mijozga yuboriladi:
//        t.me/<bot>?start=kr_<ID>_<imzo>
//      Mijoz bosadi -> darhol ulanadi. Hech narsa yozmaydi.
//      Imzo maxfiy kalit bilan — havolani to'qib bo'lmaydi.
//
//   2) TELEFON + PASPORT — "📄 Shartnomalarim" -> «📱 Raqamimni yuborish».
//      Raqam Telegram'ning o'z tugmasi orqali keladi (qo'lda yozib
//      bo'lmaydi, birovning kontakti o'tmaydi). Shu raqamga yozilgan
//      shartnoma(lar) topilsa — ikkinchi tasdiq: pasport seriya va
//      raqami (pasport kiritilmagan bo'lsa — kreditga olingan raqamning
//      oxirgi 4 xonasi). Mos kelsa, shu odamning BARCHA shartnomalari
//      birdaniga ulanadi.
//
//   3) SHARTNOMA RAQAMI + RAQAM — eski yo'l (customer-bot-webhook.js da),
//      telefon boshqa bo'lsa.
//
// Xatolikdan himoya: 3 marta noto'g'ri tasdiq -> 1 soat kutish.
// ===========================================================================
const K = require('./kreditXabar');

const KR_BTN = {
  KONTAKT: '📱 Raqamimni yuborish',
  ID: '🔑 Shartnoma raqami bilan',
  BEKOR: '🔁 Bekor qilish'
};
const KR_QADAMLAR = ['kr_kontakt', 'kr_tasdiq'];
const URINISH_MAX = 3;
const BLOK_MS = 60 * 60 * 1000;

function kontaktKb(){
  return { keyboard: [[{ text: KR_BTN.KONTAKT, request_contact: true }], [KR_BTN.ID], [KR_BTN.BEKOR]], resize_keyboard: true };
}
function bekorKb(){ return { keyboard: [[KR_BTN.BEKOR]], resize_keyboard: true }; }

function kartaKb(id){
  return { inline_keyboard: [[
    { text: '🗓 To‘lov jadvali', callback_data: 'kr_jadval|' + id },
    { text: '📄 Shartnoma PDF', callback_data: 'download_contract|' + id }
  ]] };
}

/* ctx: { db, send, sendHtml, saveSession, withRetry, mainMenuKeyboard } */
function yaratish(ctx){
  const { db, sendHtml, saveSession, withRetry, mainMenuKeyboard } = ctx;
  const C = () => db.collection('credit_contracts');

  /* V251: shu chat FAOL qurilma bo'lgan barcha shartnomalar (yangi
     `tgChatIdlar` + eski `customerChatId` — ikkalasidan, takrorsiz) */
  async function mening(chatId){
    const id = String(chatId);
    const [a, b] = await Promise.all([
      withRetry(() => C().where('tgChatIdlar', 'array-contains', id).get()).catch(() => ({ docs: [] })),
      withRetry(() => C().where('customerChatId', '==', id).get())
    ]);
    const bor = {}, out = [];
    for(const d of a.docs.concat(b.docs)){
      if(bor[d.id]) continue;
      const data = d.data();
      if(!K.faolChatlar(data).includes(id)) continue;     /* admin uzgan qurilma */
      bor[d.id] = 1; out.push({ ref: d.ref, id: d.id, data });
    }
    return out;
  }

  /* V251: admin UZIB qo'ygan qurilmami? (mijoz o'zi qayta ulana olmaydi) */
  function adminUzgan(c, chatId){
    const q = K.qurilmalar(c.data).find(x => x.chatId === String(chatId));
    return !!(q && q.faol === false && q.uzganKim);
  }
  const UZILGAN_MATN = '⚠️ Bu Telegram hisobi shartnomadan admin tomonidan uzilgan. Qayta ulash uchun menejerga murojaat qiling: ';

  /* Bir yoki bir nechta shartnomani shu chatga bog'laydi */
  async function bogla(royxat, chatId, from, usul){
    const tgUlangan = {
      at: Date.now(), usul,
      ism: [from && from.first_name, from && from.last_name].filter(Boolean).join(' ').slice(0, 80) || null,
      username: (from && from.username) || null
    };
    /* V251: qurilma RO'YXATGA qo'shiladi — avvalgi qurilmalar o'chmaydi */
    for(const c of royxat){
      if(adminUzgan(c, chatId)) continue;
      const q = K.qurilmalar(c.data);
      const i = q.findIndex(x => x.chatId === String(chatId));
      const yangi = { chatId: String(chatId), ism: tgUlangan.ism, username: tgUlangan.username, usul, at: tgUlangan.at, faol: true, uzilganAt: null, uzganKim: null };
      const qayta = i >= 0;
      if(qayta) q[i] = Object.assign({}, q[i], yangi, { birinchi: q[i].birinchi || q[i].at || tgUlangan.at });
      else q.push(Object.assign({ birinchi: tgUlangan.at }, yangi));
      const patch = Object.assign(K.qurilmaPatch(q), {
        tgUlangan,
        tgJurnal: K.jurnalgaQosh(c.data.tgJurnal, K.jurnalYozuvi('ulandi', { ok: true }, { usul, qayta, qurilma: tgUlangan.ism || tgUlangan.username || String(chatId), soni: q.filter(x => x.faol !== false).length }))
      });
      await withRetry(() => c.ref.update(patch));
      Object.assign(c.data, patch);
    }
  }

  async function kartalarniYubor(chatId, royxat){
    /* faollari oldin, keyin yopilganlari */
    const tartib = royxat.slice().sort((a, b) => {
      const ay = K.holat(a.data).yopiq ? 1 : 0, by = K.holat(b.data).yopiq ? 1 : 0;
      return ay - by;
    });
    for(const c of tartib){
      await sendHtml(chatId, K.shartnomaKarta(c.data), kartaKb(c.data.contractId || c.id));
    }
  }

  const XUSH = (n) => '✅ <b>Siz botga ulandingiz!</b>\n\n'
    + (n > 1 ? `Sizning <b>${n} ta</b> shartnomangiz shu Telegram'ga bog‘landi.\n\n` : '')
    + 'Endi sizga avtomatik ravishda:\n'
    + '📅 to‘lov kunidan <b>7, 3 va 1 kun oldin</b> eslatma,\n'
    + '✅ har bir to‘lov qabul qilinganda <b>tasdiq</b>,\n'
    + '⚠️ to‘lov kechiksa — <b>rasmiy ogohlantirish</b> keladi.\n\n'
    + 'Shartnomalaringizni istalgan payt «📄 Shartnomalarim» tugmasi orqali ko‘rasiz.';

  /* ---------- 1) Shaxsiy havola: /start kr_<ID>_<imzo> ---------- */
  async function havola(chatId, from, param){
    const id = K.havolaTekshir(param);
    if(!id){
      await sendHtml(chatId, '⚠️ Havola noto‘g‘ri yoki to‘liq ochilmadi.\n\n'
        + '«📄 Shartnomalarim» tugmasini bosib, telefon raqamingiz orqali ulaning.', mainMenuKeyboard());
      return;
    }
    let doc = await withRetry(() => C().doc(id).get());
    if(!doc.exists){
      const s = await withRetry(() => C().where('contractId', '==', id).limit(1).get());
      doc = s.empty ? null : s.docs[0];
    }
    if(!doc){
      await sendHtml(chatId, 'Shartnoma topilmadi. Menejerimiz bilan bog‘laning: ' + K.SUPPORT_PHONE, mainMenuKeyboard());
      return;
    }
    const c = { ref: doc.ref, id: doc.id, data: doc.data() };
    if(adminUzgan(c, chatId)){
      await sendHtml(chatId, UZILGAN_MATN + K.SUPPORT_PHONE, mainMenuKeyboard());
      return;
    }
    if(!K.faolChatlar(c.data).includes(String(chatId))){
      await bogla([c], chatId, from, 'havola');
      await sendHtml(chatId, XUSH(1), mainMenuKeyboard());
    }else{
      await sendHtml(chatId, 'Bu shartnoma allaqachon shu Telegram‘ga ulangan ✅', mainMenuKeyboard());
    }
    await kartalarniYubor(chatId, [c]);
  }

  /* ---------- "📄 Shartnomalarim" tugmasi ---------- */
  async function menyu(chatId, session){
    const royxat = await mening(chatId);
    if(royxat.length){
      await kartalarniYubor(chatId, royxat);
      await sendHtml(chatId, 'Boshqa shartnomangiz ham bo‘lsa — /yangi_shartnoma', mainMenuKeyboard());
      return;
    }
    await royxatdanOtish(chatId);
  }
  async function royxatdanOtish(chatId){
    await saveSession(chatId, { step: 'kr_kontakt' });
    await sendHtml(chatId,
      '📄 <b>Shartnomalarim</b>\n\n'
      + 'Bo‘lib to‘lash shartnomangizni shu botga ulang — keyin to‘lov eslatmalari va tasdiqlar '
      + 'o‘zi kelib turadi.\n\n'
      + '<b>1-qadam:</b> pastdagi «📱 Raqamimni yuborish» tugmasini bosing '
      + '(shartnomada yozilgan telefon raqamingiz bo‘lishi kerak).\n\n'
      + 'Telefoningiz boshqa bo‘lsa — «🔑 Shartnoma raqami bilan».',
      kontaktKb());
  }

  /* ---------- Qadamlar ---------- */
  async function qadam(chatId, message, session){
    if(KR_QADAMLAR.indexOf(session.step) === -1) return false;
    const text = String(message.text || '').trim();
    const from = message.from || {};

    if(text === KR_BTN.BEKOR){
      await saveSession(chatId, { step: 'menu' });
      await sendHtml(chatId, 'Bekor qilindi.', mainMenuKeyboard());
      return true;
    }
    /* Buyruq (/start ...) yoki asosiy menyu tugmasi bosilsa — bu jarayon
       to'xtaydi va xabarni odatdagi ishlovchi oladi (mijoz "qotib"
       qolmasin). */
    if(text.charAt(0) === '/' || (ctx.menyuTugmalari && ctx.menyuTugmalari.indexOf(text) > -1)){
      await saveSession(chatId, { step: 'menu' });
      return false;
    }

    /* Bloklangan (ko'p noto'g'ri urinish) */
    if(session.blokGacha && Date.now() < session.blokGacha){
      const daq = Math.ceil((session.blokGacha - Date.now()) / 60000);
      await sendHtml(chatId, `⛔️ Ko‘p marta noto‘g‘ri kiritildi. ${daq} daqiqadan keyin qayta urinib ko‘ring `
        + `yoki menejerga murojaat qiling: ${K.SUPPORT_PHONE}`, mainMenuKeyboard());
      return true;
    }

    if(session.step === 'kr_kontakt'){
      if(text === KR_BTN.ID){
        await saveSession(chatId, { step: 'awaiting_contract_id' });
        await sendHtml(chatId, 'Shartnoma raqamini kiriting (masalan: <b>AB12345</b>):', bekorKb());
        return true;
      }
      const kontakt = message.contact;
      if(!kontakt){
        await sendHtml(chatId, 'Raqamni <b>qo‘lda yozib bo‘lmaydi</b> — pastdagi «📱 Raqamimni yuborish» tugmasini bosing.', kontaktKb());
        return true;
      }
      if(String(kontakt.user_id || '') !== String(from.id || '')){
        await sendHtml(chatId, 'Bu sizning raqamingiz emas. Faqat o‘z raqamingizni yuboring.', kontaktKb());
        return true;
      }
      const tel9 = String(kontakt.phone_number || '').replace(/\D/g, '').slice(-9);
      const s = await withRetry(() => C().where('phoneNormalized', '==', tel9).get());
      const topildi = s.docs.map(d => ({ id: d.id, data: d.data() }));
      if(!topildi.length){
        await sendHtml(chatId,
          `+998 ${tel9.slice(0, 2)} ${tel9.slice(2, 5)} ${tel9.slice(5, 7)} ${tel9.slice(7)} raqamiga shartnoma topilmadi.\n\n`
          + 'Shartnomada boshqa telefon yozilgan bo‘lishi mumkin — «🔑 Shartnoma raqami bilan» ulaning.',
          { keyboard: [[KR_BTN.ID], [KR_BTN.BEKOR]], resize_keyboard: true });
        return true;
      }
      const pasportBor = topildi.some(c => K.pasportToza(c.data.passportNumber).length >= 5);
      await saveSession(chatId, { step: 'kr_tasdiq', krTel: tel9, krIds: topildi.map(c => c.id),
        krUsul: pasportBor ? 'pasport' : 'raqam4', urinish: 0 });
      await sendHtml(chatId,
        `✅ Shu raqamga <b>${topildi.length} ta</b> shartnoma topildi.\n\n`
        + '<b>2-qadam — tasdiqlash:</b> ' + (pasportBor
          ? 'pasportingiz <b>seriya va raqamini</b> yozing (masalan: <b>AD1234567</b>).'
          : 'kreditga olgan raqamingizning <b>oxirgi 4 ta</b> raqamini yozing.')
        + '\n\nBu boshqa odam sizning shartnomangizga ulanib olmasligi uchun.',
        bekorKb());
      return true;
    }

    if(session.step === 'kr_tasdiq'){
      const docs = [];
      for(const id of (session.krIds || []).slice(0, 20)){
        const d = await withRetry(() => C().doc(id).get());
        if(d.exists) docs.push({ ref: d.ref, id: d.id, data: d.data() });
      }
      let mos;
      if(session.krUsul === 'pasport'){
        const kir = K.pasportToza(text);
        mos = docs.filter(c => { const p = K.pasportToza(c.data.passportNumber); return p.length >= 5 && p === kir; });
      }else{
        const kir = text.replace(/\D/g, '');
        mos = kir.length === 4 ? docs.filter(c => String(c.data.numberNormalized || c.data.number || '').replace(/\D/g, '').slice(-4) === kir) : [];
      }
      if(!mos.length){
        const urinish = (session.urinish || 0) + 1;
        console.warn('KREDIT BOT: tasdiq mos kelmadi, chatId=', chatId, 'urinish=', urinish);
        if(urinish >= URINISH_MAX){
          await saveSession(chatId, { step: 'menu', blokGacha: Date.now() + BLOK_MS });
          await sendHtml(chatId, `⛔️ ${URINISH_MAX} marta noto‘g‘ri kiritildi. 1 soatdan keyin qayta urinib ko‘ring `
            + `yoki menejerga murojaat qiling: ${K.SUPPORT_PHONE}`, mainMenuKeyboard());
          return true;
        }
        await saveSession(chatId, Object.assign({}, session, { urinish }));
        await sendHtml(chatId, `❌ Mos kelmadi. Yana ${URINISH_MAX - urinish} ta urinish qoldi.`, bekorKb());
        return true;
      }
      const ruxsat = mos.filter(c => !adminUzgan(c, chatId));
      if(!ruxsat.length){
        await saveSession(chatId, { step: 'menu' });
        await sendHtml(chatId, UZILGAN_MATN + K.SUPPORT_PHONE, mainMenuKeyboard());
        return true;
      }
      mos = ruxsat;
      await bogla(mos, chatId, from, session.krUsul === 'pasport' ? 'telefon+pasport' : 'telefon+raqam');
      await saveSession(chatId, { step: 'menu' });
      await sendHtml(chatId, XUSH(mos.length), mainMenuKeyboard());
      await kartalarniYubor(chatId, mos);
      return true;
    }
    return false;
  }

  /* Bloklangan bo'lsa — menyudan ham kira olmasin */
  async function blokmi(chatId, session){
    if(session && session.blokGacha && Date.now() < session.blokGacha){
      const daq = Math.ceil((session.blokGacha - Date.now()) / 60000);
      await sendHtml(chatId, `⛔️ ${daq} daqiqadan keyin qayta urinib ko‘ring yoki menejerga murojaat qiling: ${K.SUPPORT_PHONE}`, mainMenuKeyboard());
      return true;
    }
    return false;
  }

  /* ---------- Inline tugmalar ---------- */
  async function callback(chatId, data){
    if(data.indexOf('kr_jadval|') === 0){
      const id = data.split('|')[1];
      const d = await withRetry(() => C().doc(id).get());
      /* faqat O'Z shartnomasi */
      if(!d.exists || !K.faolChatlar(d.data()).includes(String(chatId))){
        await sendHtml(chatId, 'Shartnoma topilmadi.', mainMenuKeyboard());
        return true;
      }
      await sendHtml(chatId, K.jadvalMatni(d.data()), kartaKb(id));
      return true;
    }
    return false;
  }

  return { havola, menyu, royxatdanOtish, qadam, blokmi, callback, bogla, mening };
}

module.exports = { yaratish, KR_BTN, KR_QADAMLAR };
