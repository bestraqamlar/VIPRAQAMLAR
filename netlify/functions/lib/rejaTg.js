/* V302: «Maqsad va ishlar» eslatmalari uchun Telegram yuboruvchi.
   Bot: PERSONAL_BOT_TOKEN (shaxsiy yordamchi bot) bo'lsa — o'sha,
   bo'lmasa admin boti (TELEGRAM_BOT_TOKEN).
   Chat: admin o'zi kiritgan chat ID, bo'lmasa shu botning standart chati. */
function botVaChat(chatId) {
  const shaxsiy = process.env.PERSONAL_BOT_TOKEN;
  const token = shaxsiy || process.env.TELEGRAM_BOT_TOKEN;
  const chat = String(chatId || '') || (shaxsiy ? process.env.PERSONAL_BOT_CHAT_ID : process.env.TELEGRAM_CHAT_ID) || '';
  return { token, chat };
}
async function vaqtli(p, ms) { return Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('vaqt')), ms || 8000))]); }
async function yubor(chatId, matn, rasmData, tugmalar) {
  const { token, chat } = botVaChat(chatId);
  if (!token || !chat) return false;
  try {
    const kb = tugmalar ? { inline_keyboard: tugmalar } : undefined;
    if (rasmData && /^data:image\/(jpeg|png|webp);base64,/.test(rasmData)) {
      const m = rasmData.match(/^data:(image\/\w+);base64,(.+)$/);
      const fd = new FormData();
      fd.append('chat_id', chat);
      fd.append('caption', matn.slice(0, 1000));
      fd.append('parse_mode', 'HTML');
      if (kb) fd.append('reply_markup', JSON.stringify(kb));
      fd.append('photo', new Blob([Buffer.from(m[2], 'base64')], { type: m[1] }), 'rasm.' + m[1].split('/')[1]);
      const r = await vaqtli(fetch('https://api.telegram.org/bot' + token + '/sendPhoto', { method: 'POST', body: fd }));
      const j = await r.json().catch(() => ({}));
      if (j.ok) return true;
    }
    const r = await vaqtli(fetch('https://api.telegram.org/bot' + token + '/sendMessage', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chat, text: matn, parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: kb }) }));
    const j = await r.json().catch(() => ({}));
    return !!j.ok;
  } catch (e) { return false; }
}
module.exports = { yubor, botVaChat };
