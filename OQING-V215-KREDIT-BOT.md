# V215 — KREDIT MIJOZLARI UCHUN TELEGRAM BOT

Mijoz botga **bir marta** ulanadi — keyin hamma narsa o'zi ishlaydi.

## Mijozga nima keladi (avtomatik)
| Qachon | Xabar |
|---|---|
| To'lov kunidan 7, 3, 1 kun oldin va to'lov kuni | 📅 Eslatma: qaysi oy, sana, summa |
| Admin to'lovni tasdiqlashi bilan | ✅ "X-oy to'lovi qabul qilindi", qolgan qarz, keyingi to'lov |
| Oxirgi to'lov | 🎉 Yakunlandi + raqam 5 ish kunida nomiga o'tkaziladi (shartnoma 4-bo'lim) |
| Kechikish: 1-kun | ⚠️ To'lov muddati o'tdi |
| 3, 7-kun | ❗ RASMIY OGOHLANTIRISH (shartnoma 3-bo'limi, bekor bo'lishiga N kun) |
| 14, 21-kun | ‼️ TAKRORIY RASMIY OGOHLANTIRISH |
| 28-kun | 🚨 SO'NGGI OGOHLANTIRISH |
| 30 kundan oshsa | ⛔ Shartnoma bekor qilindi (avvalgidek avtomatik) |

Xabarlar faqat **09:00–20:00** (Toshkent) oralig'ida ketadi. Har biri bir marta.
Matnlarda faqat shartnomada haqiqatan yozilgan shartlar keltiriladi.

## Mijoz qanday ulanadi
1. **Shaxsiy havola (eng oson).** Admin panel → Kredit → shartnoma → «🔗 Bot havolasini
   nusxalash» → mijozga SMS/Telegram'da yuborasiz. Mijoz bosadi — ulandi.
2. **O'zi botdan:** «📄 Shartnomalarim» → «📱 Raqamimni yuborish» → pasport seriya va raqami
   (pasport kiritilmagan shartnomada — kreditga olgan raqamning oxirgi 4 xonasi).
   Shu odamning barcha shartnomalari birdaniga ulanadi.
3. **Shartnoma raqami bilan** — telefon boshqa bo'lsa (eski usul).

3 marta noto'g'ri tasdiq → 1 soat blok.

## Admin panelda (Kredit bo'limi)
- Har shartnomada **✈️ ✓** — botga ulangan, **✈️ —** — ulanmagan.
- Tepada: «Botga ulangan: 34 / 52» va «✈️ Botga ulanmagan» filtri.
- Shartnoma ichida: qachon, qaysi yo'l bilan ulangan; **xabarlar tarixi** (qachon, qanday
  xabar, yetib bordimi — mijoz botni bloklagan bo'lsa qizil bilan ko'rinadi).
- Tugmalar: havolani nusxalash, «📨 Hozir eslatma yuborish», «🔌 Uzish».
- To'lovni tasdiqlaganingizda pastda «Mijozga xabar yuborildi» chiqadi.

## Sozlash
Yangi sozlama kerak emas: `CUSTOMER_BOT_TOKEN`, `CUSTOMER_BOT_USERNAME` (mavjud) ishlatiladi.
`check-credit-payments` endi har soatda ishlaydi (netlify.toml).

## O'zgargan fayllar
netlify.toml, panel-boshqaruv.html, assets/panel.js, assets/panel-dizayn.css,
netlify/functions/check-credit-payments.js, admin-credit.js, customer-bot-webhook.js,
netlify/functions/lib/kreditXabar.js (yangi), lib/kreditBot.js (yangi)
