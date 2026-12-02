# V210 — AKSIYA BO'LIMI (arzon raqamlar, 99 000 so'mdan)

## Saytda
- Pastki menyuda (telefon) va yuqori menyuda (kompyuter) yangi **Aksiya** tabi.
- Bo'limda: "99 000 so'mdan" banneri (eng arzon raqamdan o'zi hisoblanadi),
  raqam bo'yicha qidiruv, saralash (arzoni / qimmati / tasodifiy), operatorlar.
- Aksiya raqamlari **VIP katalogda, bosh sahifada, karuselda, bo'lib to'lash
  ro'yxatida va VIP SEO sahifalarida ko'rinmaydi** — faqat o'z bo'limida.
- Google uchun alohida sahifa: **vipraqamlar.uz/aksiya** (sitemap'ga qo'shildi).

## Raqam qanday Aksiyaga tushadi
1. **Avtomatik** — narxi chegaradan oshmasa. Chegara:
   Admin panel → **Sozlamalar** → "🏷 AKSIYA — saytdagi arzon raqamlar bo'limi".
   Standart qiymat **1 000 000 so'm**. `0` qo'yilsa — avtomatik qoida o'chadi.
2. **Qo'lda** — raqamni qo'shishda yoki tahrirlashda
   "🏷 Aksiya bo'limida ko'rsatish" katagini belgilang (qimmatroq raqam uchun).

Dollarda narxlangan raqam avtomatik qoidaga tushmaydi.
Chegara saqlangach sayt 2 daqiqa ichida yangilanadi.

## Eslatma
Admin paneldagi eski **"Aksiya"** tabi (🔥 Bugungi aksiya — chegirmali VIP
raqamlar, taymer bilan) — bu boshqa narsa, o'zgarmadi.

## O'zgargan fayllar
index.html, sw.js, panel-boshqaruv.html, _redirects,
assets/app.js, assets/app2.js, assets/sayt-dizayn.css, assets/panel.js,
netlify/functions/api-index.js, netlify/functions/seo-toifa.js,
netlify/functions/sitemap.js, netlify/functions/lib/numIndex.js,
netlify/functions/lib/aksiya.js (yangi)
