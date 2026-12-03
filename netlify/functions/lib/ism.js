/* V245: SAYTDA mijozning faqat FAMILIYASI va ISMI ko'rsatiladi —
   otasining ismi (va "o'g'li/qizi") olib tashlanadi. Telefonda uzun ism
   qatorni buzib yuborardi. Shartnoma PDF'ida esa to'liq F.I.Sh. qoladi.
   "RUSTAMOV ASADBEK OLIMJON O'G'LI" -> "RUSTAMOV ASADBEK" */
function qisqaIsm(s){
  const q = String(s || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  return q.slice(0, 2).join(' ');
}
module.exports = { qisqaIsm };
