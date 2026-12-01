# V216 — Kredit: har oy to'loviga izoh (va'da sanasi bilan)

## Yuklanadigan fayllar (6 ta)
- panel-boshqaruv.html
- assets/panel.js
- assets/panel-dizayn.css
- netlify/functions/admin-credit.js
- netlify/functions/check-credit-payments.js
- netlify/functions/lib/kreditXabar.js

Keyin Netlify: **Clear cache and deploy site**. Yangi sozlama kerak emas.

## Qanday ishlaydi
1. Kredit → shartnomani oching → "Oylar bo'yicha jadval"dagi oyni bosing.
2. Shu oy uchun panel ochiladi: "To'landi deb belgilash" tugmasi va izoh maydoni.
3. Izoh yozing ("Mijoz 5 kundan keyin to'layman dedi"). Xohlasangiz va'da sanasini tanlang (+3 / +5 / +7 kun yoki taqvimdan).
4. Sana tanlansa: "Shu sanagacha botdan qarz ogohlantirishi yubormaslik" belgisi chiqadi (ixtiyoriy).
   - Sana o'tgach, to'lanmagan bo'lsa — bot bitta ogohlantirish bilan davom etadi.
   - 30 kunlik avtomatik bekor qilish muddati o'zgarmaydi.

## Ko'rinishi
- Izohi bor oy katakchasida 💬 belgisi.
- Kartochka sarlavhasida: 🤝 Va'da: 05.12.2026 (sariq) yoki 🤝 Va'da buzildi (qizil).
- Kartochka ichida "💬 Izohlar" — barcha oylar izohlari, kim va qachon yozgani bilan; ✕ bilan o'chiriladi.
- Yangi filtr: "🤝 Va'da berganlar".
- Bir oyga bir nechta izoh yozish mumkin (tarix saqlanadi). Shartnomani tahrirlaganda izohlar o'chmaydi.
