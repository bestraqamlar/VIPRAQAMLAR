/* ==================================================================
   V320 — SHAXSIY RIVOJLANISH: kontent (kodeks + akademiya darslari)
   ------------------------------------------------------------------
   Bir xil ma'lumot ikki joyda ishlatiladi:
     * admin panel → «Shaxsiy rivojlanish» (brauzer: window.RivojKontent)
     * server: test baholash (admin-rivoj.js) va ertalabki Telegram
       xabaridagi «Bugungi qoida» (reja-eslatma.js) — require orqali
   Matnlarni shu faylda tahrirlash kifoya: panel ham, server ham
   avtomatik yangisini ishlatadi.
   ================================================================== */
(function (root, f) {
  if (typeof module === 'object' && module.exports) module.exports = f();
  else root.RivojKontent = f();
})(typeof self !== 'undefined' ? self : this, function () {

  /* ---------------- SHAXSIY HAYOT KODEKSIM (asos) ---------------- */
  const POZITSIYA = "Men hech kimdan ustun emasman, lekin hech kimdan kam ham emasman. Men o‘z qadrimni bilaman, boshqalarning qadrini ham hurmat qilaman. Men hayotimni boshqalarning fikri, bosimi yoki munosabatiga qarab emas, o‘z qadriyatlarim va maqsadlarim asosida boshqaraman.";

  const KODEKS = [
    { id: "ozim", n: "O‘zimga bo‘lgan munosabatim", ik: "user", q: [
      "Men o‘zimni hurmat qilaman va hech kimning oldida o‘zimni pastga urmayman.",
      "Men o‘zimni boshqalardan ustun qo‘ymayman va hech kim bilan o‘zimni solishtirib yashamayman.",
      "Men o‘z xatolarimni tan olaman, lekin xatolarim sabab o‘zimni qadrsiz hisoblamayman.",
      "Men har kuni kechagidan yaxshiroq inson bo‘lishga intilaman.",
      "Men o‘z vaqtim, sog‘lig‘im, obro‘yim va xotirjamligimni qadrlayman.",
      "Men har kimga o‘zimni isbotlashga majbur emasman.",
      "Men o‘zimga bergan va’dalarimni ham boshqalarga bergan va’dalarimdek muhim deb bilaman.",
      "Men o‘z kamchiliklarimni yashirmayman, ularni tuzatish ustida ishlayman.",
      "Men o‘zimni kamsitadigan muhitda uzoq qolmayman.",
      "Men o‘z qadrimni birovning e’tibori yoki maqtoviga bog‘lamayman." ] },
    { id: "muloqot", n: "Odamlar bilan muloqot", ik: "chat", q: [
      "Men har bir inson bilan hurmat asosida gaplashaman.",
      "Keragidan ortiq gapirmayman.",
      "Har bir gapga javob berishga shoshilmayman.",
      "Ko‘zga qarab, xotirjam va ishonchli gapiraman.",
      "Ovoz balandligini emas, fikrimning aniqligini kuchaytiraman.",
      "Birovning gapini bo‘lmayman, o‘z fikrimni ham oxirigacha yetkazaman.",
      "Men g‘iybat, tuhmat va behuda tortishuvlardan uzoq turaman.",
      "Birovning sirini saqlayman.",
      "Men eshitgan har bir gapga ishonmayman, avval haqiqatini aniqlayman.",
      "Men o‘zim bilmagan narsani bilgandek ko‘rsatmayman.",
      "Men har kimning fikrini eshitaman, lekin har bir fikrga bo‘ysunmayman.",
      "Men boshqalarning roziligini olish uchun o‘z prinsiplarimdan voz kechmayman." ] },
    { id: "chegara", n: "Shaxsiy chegaralarim", ik: "shield", q: [
      "Menga baland ovozda, haqorat yoki mensimaslik bilan gapirishlariga yo‘l qo‘ymayman.",
      "Meni kamsitadigan hazillarga indamay kulib qo‘shilmayman.",
      "Shaxsiy hayotimni kim bilan va qanchalik baham ko‘rishni o‘zim belgilayman.",
      "Men istamagan savolga javob bermaslik huquqiga egaman.",
      "«Yo‘q» deganimda, o‘zimni qayta-qayta oqlamayman.",
      "Mening vaqtim va rejalarim boshqalarning istagidan kam ahamiyatli emas.",
      "Mendan foydalanishga, aldashga yoki bosim o‘tkazishga urinishlarga qarshi turaman.",
      "Bir marta tushuntiraman, zarur bo‘lsa yana bir marta eslataman. Ammo cheksiz izoh berib yurmayman.",
      "Menga nisbatan hurmatsizlik takrorlansa, munosabatim va masofamni o‘zgartiraman.",
      "Men ham hech kimning shaxsiy chegarasini buzmayman." ] },
    { id: "ish", n: "Ish va biznesda", ik: "brief", q: [
      "Ishga vaqtida kelaman va vaqtimni qadrlayman.",
      "Va’da bersam, bajaraman. Bajarolmasam, oldindan xabar beraman.",
      "Pul va kelishuv masalasida aniq, halol va shaffof bo‘laman.",
      "Mijozga xushmuomala, xodimga adolatli, hamkorga hurmat bilan munosabatda bo‘laman.",
      "Hech kimning oldida yaltoqlanmayman, lekin hech kimni mensimay ham qo‘ymayman.",
      "Xodim bilan do‘stona munosabatda bo‘lishim mumkin, ammo ishdagi mas’uliyatni unutmayman.",
      "Birovning muvaffaqiyatiga hasad qilmayman, undan o‘rganaman.",
      "Muammoni odamlar oldida emas, imkon qadar alohida muhokama qilaman.",
      "Hissiyot bilan emas, dalil va natijalar asosida qaror qabul qilaman.",
      "Obro‘ orttirish uchun yolg‘on va’dalar bermayman.",
      "Men uchun tez foyda emas, uzoq muddatli ishonch muhim.",
      "Xato qilganimda mas’uliyatni boshqalarga yuklamayman." ] },
    { id: "kocha", n: "Ko‘chada va jamoat joylarida", ik: "city", q: [
      "Men o‘zimni xotirjam, tartibli va ishonchli tutaman.",
      "Begona insonlarga ham odob bilan munosabatda bo‘laman.",
      "Hech kim bilan keraksiz tortishuvga kirishmayman.",
      "Kimdir provokatsiya qilsa, hissiyotga berilmayman.",
      "Boshqalarning shaxsiy hududi va tinchligini hurmat qilaman.",
      "Navbat, yo‘l harakati va jamoat tartibiga rioya qilaman.",
      "Odamlarning tashqi ko‘rinishi, kiyimi yoki imkoniyatini masxara qilmayman.",
      "O‘zimni ko‘rsatish uchun baland ovozda gapirmayman.",
      "Zarur bo‘lsa yordam beraman, lekin o‘z xavfsizligimni ham hisobga olaman.",
      "Mojaroni kuch bilan emas, vazminlik bilan hal qilishga harakat qilaman." ] },
    { id: "ayol", n: "Ayollar va qizlar bilan munosabatda", ik: "heart", q: [
      "Har bir ayol va qizga avvalo inson sifatida hurmat bilan munosabatda bo‘laman.",
      "O‘zimni ko‘rsatish uchun maqtanmayman, boyligim yoki imkoniyatlarim bilan taassurot qoldirishga urinmayman.",
      "Suhbatda tinglashni ham, fikrimni bildirishni ham bilaman.",
      "Hech kimning e’tiborini majburlab olishga urinmayman.",
      "Rad javobini hurmat qilaman va qayta-qayta bezovta qilmayman.",
      "O‘zimga ham hurmatsizlik, manipulyatsiya yoki yolg‘on bilan munosabatda bo‘lishlariga yo‘l qo‘ymayman.",
      "Rashk, shubha va hissiyotlar sabab nazorat qilishga urinmayman.",
      "Munosabatda sadoqat, ishonch va ochiq muloqotni qadrlayman.",
      "Boshqa insonning shaxsiy hayoti, tanlovi va chegaralarini hurmat qilaman.",
      "Men e’tibor uchun o‘z qadrimni yo‘qotmayman.",
      "His-tuyg‘ularimni ochiq ifoda qilaman, lekin birovga bosim o‘tkazmayman.",
      "Menga mos kelmaydigan munosabatni faqat yolg‘iz qolmaslik uchun davom ettirmayman." ] },
    { id: "oila", n: "Oila va uyda", ik: "home", q: [
      "Ota-onamni hurmat qilaman va ularning mehnatini qadrlayman.",
      "Oilam bilan gaplashganda ham odob va hurmatni saqlayman.",
      "Yaqinlarimga mehr ko‘rsatishni zaiflik deb bilmayman.",
      "Uyda o‘z mas’uliyatimni bajaraman.",
      "Oilaviy muammolarni begonalarga tarqatmayman.",
      "Jahlim chiqqanda yaqinlarimni ranjitadigan so‘zlarni ishlatmayman.",
      "Oila a’zolarimning fikrini tinglayman, lekin muhim hayotiy qarorlarim uchun o‘z mas’uliyatimni his qilaman.",
      "Yaqinlarimning yordamini qadrlayman, lekin ulardan foydalanmayman.",
      "Uyimda ham boshqalarga hurmat va osoyishtalik yaratishga harakat qilaman." ] },
    { id: "dost", n: "Do‘stlar va tanishlar orasida", ik: "users", q: [
      "Men do‘stlarimga sodiqman, lekin noto‘g‘ri ishlarini qo‘llab-quvvatlamayman.",
      "Muvaffaqiyatimni ham, muammolarimni ham har kim bilan bo‘lishmayman.",
      "Pul sabab do‘stlikni buzmayman, lekin qarz va moliyaviy kelishuvlarni aniq qilaman.",
      "Meni faqat manfaat uchun eslaydigan insonlardan masofa saqlayman.",
      "Do‘stlarimning yutug‘idan xursand bo‘laman.",
      "Birovning oldida do‘stimni kamsitmayman.",
      "Do‘stlikda ham o‘zaro hurmat, ishonch va chegaralar bo‘lishi kerak." ] },
    { id: "pul", n: "Pul va moliyaviy intizom", ik: "wallet", q: [
      "Daromadimni hammaga aytishga majbur emasman.",
      "Pulim borligi uchun boshqalarga o‘zimni ko‘rsatmayman.",
      "Imkoniyatimdan ortiq xarajat qilmayman.",
      "Hissiyotga berilib qarz bermayman va qarz olmayman.",
      "Har bir moliyaviy qarorni o‘ylab qabul qilaman.",
      "Pul topish uchun vijdonim va obro‘yimni qurbon qilmayman.",
      "Daromadimning bir qismini kelajak uchun saqlayman.",
      "Boshqalarning boyligi yoki kambag‘alligiga qarab munosabat bildirmayman." ] },
    { id: "hissiyot", n: "Hissiyotlar va nizolarni boshqarish", ik: "wave", q: [
      "Men hissiyotlarimni boshqaraman, hissiyotlarim meni boshqarmaydi.",
      "Jahlim chiqqanda darhol javob qaytarmayman.",
      "G‘azab bilan qaror qabul qilmayman.",
      "Keraksiz bahsda o‘zimni isbotlashga urinmayman.",
      "Xato qilgan bo‘lsam, uzr so‘rashdan qochmayman.",
      "Boshqa inson xato qilganida ham uni haqorat qilmayman.",
      "Muammoni imkon qadar tinch yo‘l bilan hal qilaman.",
      "Kechirishim mumkin, lekin takroriy zararli munosabatga qaytishim shart emas.",
      "Men har bir vaziyatdan saboq olaman.",
      "Xotirjamlikni g‘alaba qozonishdan ustun qo‘yadigan vaziyatlar borligini bilaman." ] },
    { id: "intizom", n: "Vaqt, maqsad va intizom", ik: "target", q: [
      "Vaqtimni behuda sarflamayman.",
      "Har kuni maqsadlarim sari hech bo‘lmasa bitta qadam tashlayman.",
      "Kayfiyatim bo‘lmasa ham, muhim vazifalarimni bajarishga harakat qilaman.",
      "Boshlagan ishimni imkon qadar oxiriga yetkazaman.",
      "Boshqalarning hayotini kuzatib, o‘z hayotimni unutmayman.",
      "Sog‘lig‘im, tashqi ko‘rinishim va bilimim ustida ishlayman.",
      "Dam olishni ham, mehnat qilishni ham me’yorida olib boraman.",
      "Har bir qarorim kelajagimga qanday ta’sir qilishini o‘ylayman." ] },
    { id: "nutq", n: "Xalq oldida gapirish", ik: "mic", yangi: true, q: [
      "Chiqishdan oldin asosiy fikrimni bitta gapda ayta olishim kerak.",
      "Tayyorgarliksiz katta auditoriya oldiga chiqmayman — kamida uch marta ovoz chiqarib mashq qilaman.",
      "Hayajonni yashirmayman, uni nafas va tayyorgarlik bilan boshqaraman.",
      "Gapni pauza bilan boshlayman va pauza bilan tugataman.",
      "Bilmagan savolimga «Aniqlab, sizga javob beraman» deyman va va’damni bajaraman.",
      "Auditoriyani hurmat qilaman: vaqtni cho‘zmayman." ] },
    { id: "salomatlik", n: "Sog‘liq, energiya va ko‘rinish", ik: "bolt", yangi: true, q: [
      "Uyqumni qurbon qilib, sog‘lig‘imni qarzga olmayman.",
      "Haftada kamida 3 marta jismoniy mashq qilaman.",
      "Ozoda, tartibli va vaziyatga mos kiyinaman.",
      "Har kuni kamida 20 daqiqa o‘qiyman yoki yangi narsa o‘rganaman." ] },
    { id: "hech", n: "Men hech qachon qilmaydigan ishlar", ik: "ban", q: [
      "O‘zimni ko‘rsatish uchun yolg‘on gapirmayman.",
      "Birovning ortidan yomon gapirmayman.",
      "Odamlarni puliga, mavqeiga yoki tashqi ko‘rinishiga qarab baholamayman.",
      "Hurmatsizlikka hurmatsizlik bilan javob qaytarishga shoshilmayman.",
      "O‘z xatolarimni boshqalarga yuklamayman.",
      "Birovning sirini oshkor qilmayman.",
      "Hissiyot bilan tahdid qilmayman.",
      "O‘z manfaatim uchun birovdan foydalanmayman.",
      "Birovning muvaffaqiyatiga to‘siq bo‘lmayman.",
      "O‘z prinsiplarimni vaqtinchalik manfaat uchun sotmayman." ] }
  ];

  const MULOQOT7 = [
    "Keragidan ortiq gapirma.", "Har bir gapga javob berishga shoshilma.", "Ko‘zga qarab, xotirjam gapir.",
    "Ovoz balandligini emas, fikringning aniqligini kuchaytir.", "Va’da bersang, bajar.", "Birovning sirini saqla.",
    "O‘zingga nisbatan ham, boshqalarga nisbatan ham adolatli bo‘l." ];

  const JAVOBLAR = [
    ["Kimdir chegaramdan chiqsa", "Men siz bilan hurmat asosida gaplashishga tayyorman. Iltimos, siz ham shunday munosabatda bo‘ling."],
    ["Kimdir meni kamsitsa", "Bunday munosabatni qabul qilmayman."],
    ["Kimdir shaxsiy hayotimga aralashsa", "Bu mening shaxsiy masalam, bu haqda gaplashishni istamayman."],
    ["Kimdir bosim o‘tkazsa", "Men qarorimni aytdim. Iltimos, hurmat qiling."],
    ["Kimdir baland ovozda gapirsa", "Muammoni tinch gaplashib hal qilaylik."],
    ["Kimdir takroriy hurmatsizlik qilsa", "Bu tarzda suhbatni davom ettirmayman."],
    ["Biror taklifga rozi bo‘lmasam", "Rahmat, lekin bu safar rad etaman."],
    ["Kimdir uzr so‘rasa", "Uzringizni qabul qilaman. Kelgusida bu holat takrorlanmasligiga umid qilaman."],
    ["Kimdir qarz so‘rasa, lekin bermoqchi bo‘lmasam", "Hozir moliyaviy rejam bunga imkon bermaydi. Tushunasiz degan umiddaman."],
    ["Kimdir mendan daromadim haqida so‘rasa", "Ishlar yaxshi, shukur. Raqamlarni oila doirasida qoldiraman."],
    ["Kimdir boshqa birovni g‘iybat qilsa", "U kishi bu yerda yo‘q. Undan ko‘ra o‘zimizning ishimizni gaplashaylik."],
    ["Kimdir tanqid qilsa va u to‘g‘ri bo‘lsa", "To‘g‘ri aytdingiz, rahmat. Buni tuzataman."]
  ];

  const TAMOYIL5 = [
    "Men hech kimdan ustun emasman, lekin hech kimdan kam ham emasman.",
    "Men hurmat ko‘rsataman va hurmat kutaman.",
    "Men har bir insonning fikrini eshitaman, lekin har bir fikrga bo‘ysunmayman.",
    "Men hissiyotlarimni boshqaraman, hissiyotlarim meni boshqarmaydi.",
    "Men uchun vaqtim, obro‘yim va xotirjamligim qadrli." ];

  /* ---------------- AKADEMIYA: YO‘LLAR VA DARSLAR ----------------
     Har bir dars: o‘qish → vaziyatlar → test (≥75%) → amaliy vazifa
     → kodeksga o‘z qoidangizni yozish. Keyingi dars shundan keyin ochiladi. */
  const YOLLAR = [];

  YOLLAR.push({ id: "maqsad", n: "Hayot maqsadi va 4 ustun", ik: "moon", rang: "#C9A227",
    izoh: "Nima uchun yaratilganmiz va erkakning 4 ustuni: namoz, kuchli tana, moliyaviy kuch, kibrsizlik.",
    darslar: [
    { id: "h1", n: "Nima uchun yaratilganmiz", qisqa: "Hayotning ma’nosi — Islom nazarida", daq: 9, kodeks: "iymon",
      goya: "Hayot — sinov va omonat. Har bir kun — shu sinovning bir sahifasi; uni qanday to‘ldirishni o‘zimiz tanlaymiz.",
      matn: [
        "Qur’oni Karimda yaratilishimizning maqsadi aniq aytilgan: Alloh jin va insonlarni faqat Unga ibodat qilishlari uchun yaratganini bildiradi (Zoriyot surasi, 56-oyat, ma’nosi). Bu yerda ibodat faqat joynamoz ustidagi vaqt emas: halol niyat bilan qilingan har bir ish — oilani boqish, halol savdo, birovga yordam, o‘z sog‘lig‘ini asrash — ibodatga aylanadi.",
        "Ikkinchi ma’no — sinov: Alloh o‘lim va hayotni qaysi biringiz amalda go‘zalroq ekaningizni sinash uchun yaratganini aytadi (Mulk surasi, 2-oyat, ma’nosi). E’tibor bering: «ko‘proq» emas, «go‘zalroq» amal. Ya’ni sifat, ixlos va to‘g‘rilik muhim.",
        "Uchinchi ma’no — xalifalik va mas’uliyat: inson yerda xalifa — o‘ziga berilgan vaqt, sog‘liq, mol va oilaga mas’ul (Baqara surasi, 30-oyat). Payg‘ambarimiz (s.a.v.) «Hammangiz cho‘ponsiz va hammangiz o‘z qo‘l ostingizdagilar uchun mas’ulsiz» deganlar (Buxoriy, Muslim).",
        "Amallar niyatga bog‘liq (Buxoriy, Muslim). Shuning uchun eng katta birinchi ish — niyatni to‘g‘rilash: biznesni ham, sportni ham, o‘qishni ham «Allohning roziligi, oilamning rizqi va odamlarga foyda uchun» degan niyat bilan qilsangiz, butun kuningiz ma’noga ega bo‘ladi. Diniy masalalarda batafsil bilim uchun ishonchli imom yoki olimga murojaat qiling."
      ],
      qadam: [
        "Har kuni ertalab niyatni yangilang: «Bugungi ishimni halol va Alloh rozi bo‘ladigan qilib qilaman».",
        "Kunni Kun tartibida namoz vaqtlari atrofida rejalang — ular kunning tayanch nuqtalari.",
        "Har kuni Qur’ondan oz bo‘lsa ham o‘qing yoki ma’nosini tinglang (masalan, 1 sahifa yoki 10 daqiqa).",
        "Haftada bir marta o‘zingizdan so‘rang: «Vaqtim, sog‘lig‘im, molim va oilamga mas’uliyatimni qanday ado etyapman?»",
        "Diniy savollaringizni yozib boring va ishonchli imomdan so‘rang."
      ],
      vaz: [
        { v: "Ish ko‘p, «hozir vaqtim yo‘q, keyin» deb ibodat va oilani doim keyinga suryapsiz.", yomon: "Hayotni faqat pul va ish atrofida qurish, ma’no yo‘qolishi, charchoq va bo‘shliq.", yaxshi: "Kunni ibodat va oila vaqtlari atrofida qurish; ishni shu tayanchlar orasiga joylash." },
        { v: "Biznesda katta foyda keltiradigan, lekin halol bo‘lmagan imkoniyat chiqdi.", yomon: "«Hamma qiladi, bir marta mayli».", yaxshi: "Hayot sinov ekanini eslash: «Bu rizq emas, sinov» — va rad etish." }
      ],
      test: [
        { s: "Qur’onga ko‘ra inson nima uchun yaratilgan (Zoriyot, 56)?", v: ["Faqat boylik to‘plash uchun", "Allohga ibodat qilish uchun", "Dam olish uchun", "Boshqalardan ustun bo‘lish uchun"], t: 1, iz: "Zoriyot surasi 56-oyat ma’nosi: jin va insonlar ibodat uchun yaratilgan." },
        { s: "Islomda «ibodat» tushunchasi qanday?", v: ["Faqat namoz", "Halol niyat bilan qilingan har bir yaxshi ish ham ibodat bo‘ladi", "Faqat ramazonda", "Faqat masjidda"], t: 1, iz: "Halol mehnat, oilani boqish, yordam — niyat bilan ibodatga aylanadi." },
        { s: "Mulk surasi 2-oyatda qaysi amal haqida gap boradi?", v: ["Eng ko‘p amal", "Eng go‘zal amal", "Eng tez amal", "Eng qimmat amal"], t: 1, iz: "Sifat va ixlos — miqdordan muhim." },
        { s: "«Amallar niyatga bog‘liq» hadisidan qanday xulosa?", v: ["Niyat ahamiyatsiz", "Har ishni to‘g‘ri niyat bilan boshlash kerak", "Faqat ibodatda niyat kerak", "Niyat yashirin bo‘lishi shart emas"], t: 1, iz: "Niyat oddiy ishni ham ibodatga aylantiradi." }
      ],
      vazifa: "O‘zingiz uchun hayot maqsadingizni 3–5 gapda yozing: Alloh oldidagi, oilangiz oldidagi va jamiyat oldidagi mas’uliyatingiz nima?",
      namuna: ["Har kunni to‘g‘ri niyat bilan boshlayman.", "Halol bo‘lmagan foydani rizq emas, sinov deb bilaman."] },

    { id: "h2", n: "1-ustun: Namoz — kunning o‘qi", qisqa: "5 mahal, vaqtida", daq: 8, kodeks: "iymon",
      goya: "Namoz kun atrofida emas — kun namoz atrofida quriladi.",
      matn: [
        "Qur’onda namoz mo‘minlarga vaqtlari belgilangan farz ekani aytilgan (Niso surasi, 103-oyat, ma’nosi). Besh vaqt — Bomdod, Peshin, Asr, Shom, Xufton — kunni tabiiy beshta qismga bo‘ladi. Bu Allohning bergan eng mukammal kun tartibi.",
        "Namoz insonni fahsh va yomon ishlardan qaytaradi (Ankabut surasi, 45-oyat). Amaliy ma’noda: kuniga 5 marta to‘xtab, niyat, intizom va o‘z holatingizni tekshirasiz. Bu eng kuchli «reset» — jahl, shoshilish va g‘aflatdan qaytish.",
        "Vaqtida o‘qish — intizomning o‘zi. Bomdodga turgan odam kunni boshqalardan oldin boshlaydi. Muammo odatda niyatda emas, tizimda: uchrashuv namoz vaqtiga to‘g‘ri keladi, telefon alarmi yo‘q, joy topilmaydi.",
        "Tizim: rasmiy namoz vaqtlari taqvimidan foydalaning (O‘zbekiston musulmonlari idorasi taqvimi yoki ishonchli ilova). Kun tartibiga «Ibodat» bloklarini qo‘ying; uchrashuvlarni namoz vaqtlaridan keyin belgilang; ofis/do‘konda namoz uchun joy tayyorlang; mashinada joynamoz saqlang."
      ],
      qadam: [
        "Telefoningizga 5 vaqt uchun eslatma qo‘ying (rasmiy taqvim bo‘yicha).",
        "Kun tartibida har namoz uchun 15–20 daqiqalik «Ibodat» blokini qo‘ying.",
        "Uchrashuvlarni namoz vaqtiga to‘g‘ri kelmaydigan qilib belgilang: «Peshindan keyin, 13:30 da».",
        "Bomdod uchun: kechqurun ertaroq uxlash va budilnikni yotoqdan uzoqroq qo‘yish.",
        "«Bugun» bo‘limida har kuni 5 vaqtni belgilab boring — zanjirni ko‘rib turasiz."
      ],
      vaz: [
        { v: "Muhim mijoz bilan uchrashuv Asr vaqtiga to‘g‘ri kelyapti.", yomon: "Namozni «keyin o‘qirman» deb qazo qilish.", yaxshi: "«Uchrashuvni 17:00 ga belgilaylik» yoki uchrashuv oldidan namozni o‘qib olish. Ko‘p mijozlar buni hurmat qiladi." },
        { v: "Bomdodga turish qiyin, 3 kun ketma-ket o‘tkazib yubordingiz.", yomon: "«Menga bu to‘g‘ri kelmaydi» deb tashlash.", yaxshi: "Tizimni tuzatish: 23:00 gacha uxlash, budilnik uzoqda, kechki choy/qahvani kamaytirish." }
      ],
      test: [
        { s: "Niso surasi 103-oyatda namoz haqida nima deyilgan (ma’nosi)?", v: ["Ixtiyoriy amal", "Mo‘minlarga vaqtlari belgilangan farz", "Faqat juma kuni", "Faqat qariyalar uchun"], t: 1, iz: "Namoz vaqtlari belgilangan farz." },
        { s: "Namozni vaqtida o‘qishning eng katta to‘sig‘i ko‘pincha nima?", v: ["Niyat yo‘qligi", "Tizim yo‘qligi: eslatma, joy, reja", "Vaqt yetishmasligi", "Hech narsa"], t: 1, iz: "Tizim qurilsa, intizom osonlashadi." },
        { s: "Uchrashuv namoz vaqtiga to‘g‘ri kelsa?", v: ["Namozni qazo qilaman", "Uchrashuv vaqtini moslayman yoki oldin o‘qib olaman", "Uchrashuvni bekor qilaman", "Mijozga aytmayman"], t: 1, iz: "Ustuvorlik — rejalashtirishda ko‘rinadi." },
        { s: "Ankabut surasi 45-oyatga ko‘ra namozning ta’siri?", v: ["Boylik keltiradi", "Fahsh va yomon ishlardan qaytaradi", "Uyqu keltiradi", "Hech qanday"], t: 1, iz: "Namoz — kundalik ma’naviy «tozalash»." }
      ],
      vazifa: "Bugungi namoz vaqtlarini yozing va har biri uchun: qayerda bo‘lasiz, nima xalaqit berishi mumkin va uni qanday oldini olasiz?",
      namuna: ["Uchrashuvlarni namoz vaqtlaridan keyin belgilayman.", "5 mahal namoz uchun telefonimda eslatma doim yoqiq."] },

    { id: "h3", n: "2-ustun: Kuchli tana", qisqa: "Muntazam sport — majburiyat", daq: 7, kodeks: "salomatlik",
      goya: "Kuchli mo‘min Alloh nazdida kuchsiz mo‘mindan yaxshiroq va sevimliroq (Muslim).",
      matn: [
        "Tana — omonat. Sog‘liq Allohning ne’mati va bu haqda so‘raladi. Payg‘ambarimiz (s.a.v.) ikki ne’mat borki, ko‘p odamlar ularda aldanadi: sog‘liq va bo‘sh vaqt, deganlar (Buxoriy). Sport — ana shu ne’matga shukr.",
        "Erkak uchun jismoniy kuch — oila va o‘z himoyasi, mehnatga chidamlilik, o‘ziga ishonch va xotirjamlik. Zalda og‘irlik ko‘tarish intizom ham o‘rgatadi: natija faqat muntazamlikdan keladi, aldab bo‘lmaydi.",
        "Muntazamlik intensivlikdan muhim. Haftada 3 marta 60 daqiqa, bir yil davomida — haftada 6 marta, ikki oy qilib tashlagandan yuz barobar yaxshi. Alloh nazdida eng sevimli amal — oz bo‘lsa ham doimiy qilinadigani (Buxoriy, Muslim).",
        "Eng oddiy tizim: haftada 3 ta zal kuni (masalan, Du–Ch–Ju), qolgan kunlari 8–10 ming qadam. Batafsil dastur «Tana va zal» yo‘lida."
      ],
      qadam: [
        "Haftalik zal kunlarini tanlang va Kun tartibiga doimiy blok qiling.",
        "Sport kiyimini kechqurun tayyorlab qo‘ying (yoki mashinada saqlang).",
        "Har kuni kamida 8 ming qadam.",
        "Mashg‘ulot jurnalini yuriting: mashq, og‘irlik, takror.",
        "«Bugun» bo‘limida sportni har kuni belgilang."
      ],
      vaz: [
        { v: "Ish ko‘p, ikki haftadan beri zalga bormadingiz.", yomon: "«Keyingi oydan boshlayman».", yaxshi: "Bugun 30 daqiqa bo‘lsa ham borish yoki uyda 20 daqiqa mashq — zanjirni tiklash." },
        { v: "Zalda yonidagilar sizdan ancha kuchli.", yomon: "Uyalib, og‘irlikni oshirib, jarohat olish.", yaxshi: "O‘z darajangizda, to‘g‘ri texnika bilan; raqobat faqat o‘tgan haftadagi o‘zingiz bilan." }
      ],
      test: [
        { s: "«Kuchli mo‘min…» hadisi bizga nimani o‘rgatadi?", v: ["Kuch ahamiyatsiz", "Jismoniy va ma’naviy kuchga intilish yaxshi", "Faqat sportchilar uchun", "Kuch kibr keltiradi"], t: 1, iz: "Kuch — yaxshilik uchun qurol." },
        { s: "Sportda eng muhim omil?", v: ["Intensivlik", "Muntazamlik", "Qimmat zal", "Qo‘shimchalar"], t: 1, iz: "Oz bo‘lsa ham doimiy — eng sevimli amal." },
        { s: "Minimal tavsiya etilgan tizim?", v: ["Oyiga bir marta", "Haftada 3 zal + kunlik 8–10 ming qadam", "Har kuni 3 soat", "Faqat dam olish kuni"], t: 1, iz: "Oddiy va bardavom tizim." },
        { s: "Zalga 2 hafta bormagan bo‘lsangiz?", v: ["Keyingi oydan boshlash", "Bugun qisqa bo‘lsa ham boshlash", "Butunlay tashlash", "Ikki barobar og‘ir mashq"], t: 1, iz: "Zanjirni tiklash — eng muhimi." }
      ],
      vazifa: "Haftalik sport jadvalingizni yozing: qaysi kunlari, soat nechada, qayerda va qancha vaqt. Birinchi mashg‘ulot qachon?",
      namuna: ["Haftada 3 marta zalga boraman — ish ko‘p bo‘lsa ham.", "Har kuni kamida 8 ming qadam yuraman."] },

    { id: "h4", n: "3-ustun: Moliyaviy kuch va erkinlik", qisqa: "Yuqori qo‘l — pastki qo‘ldan yaxshi", daq: 8, kodeks: "pul",
      goya: "Moliyaviy erkinlik — boylikni ko‘rsatish emas, hech kimga qaram bo‘lmaslik va yaxshilik qila olish imkoni.",
      matn: [
        "Payg‘ambarimiz (s.a.v.) «Yuqori qo‘l pastki qo‘ldan yaxshiroq» deganlar (Buxoriy) — beruvchi oluvchidan yaxshi. Shuningdek: hech kim o‘z qo‘l mehnati bilan topganidan yaxshiroq taom yemagan (Buxoriy). Halol mehnat — sharaf.",
        "Erkak uchun moliyaviy kuch — oilani ta’minlash, ota-onaga yordam, sadaqa va zakot berish, qarzdan uzoq turish va qarorlarda erkinlik. Qarzdor odamning qarori ko‘pincha o‘ziniki emas.",
        "Erkinlik formulasi: daromad > xarajat + jamg‘arma o‘sadi + bilim/ko‘nikma qimmatlashadi + daromad manbalari ko‘payadi. Bitta mijoz, bitta xo‘jayin yoki bitta mahsulotga bog‘liq bo‘lish — xavf.",
        "Halollik — moliyaviy kuchning poydevori. Halol bo‘lmagan pul barakasiz va obro‘ni yemiradi. Ribo (foiz)li qarz va shubhali ishlardan uzoq turish, savdoda o‘lchov va so‘zda rostlik — barakaning kalitlari. Moliyaviy masalalarning shar’iy tomoni bo‘yicha ham ishonchli olimdan so‘rang."
      ],
      qadam: [
        "Har kirimdan birinchi navbatda jamg‘arma va sadaqa ulushini ajrating.",
        "Haftada kamida 1 ta «pul uchun» strategik ish qiling: yangi mijoz kanali, yangi mahsulot, narxni qayta ko‘rish.",
        "Qarzlarni ro‘yxat qiling va yopish rejasini tuzing.",
        "Daromad manbalarini sanang: bittami? Ikkinchisini rejalang.",
        "«Bugun» bo‘limida har kuni «pul uchun bitta ish»ni belgilang."
      ],
      vaz: [
        { v: "Daromad yaxshi, lekin hammasi bitta katta mijozdan.", yomon: "«Hozircha yaxshi-ku» deb xotirjam bo‘lish.", yaxshi: "Yangi mijoz kanallarini qurish: reklama, hamkorlar, onlayn sotuv." },
        { v: "Tez boyish uchun shubhali sxema taklif qilishdi.", yomon: "Foydaga uchib, rozi bo‘lish.", yaxshi: "Halol va shaffof bo‘lmagan ishdan voz kechish — baraka va obro‘ saqlanadi." }
      ],
      test: [
        { s: "«Yuqori qo‘l pastki qo‘ldan yaxshiroq» hadisining ma’nosi?", v: ["Baland bo‘lish yaxshi", "Beruvchi oluvchidan yaxshi — mustaqil bo‘lish va berish", "Boshqalardan ustun bo‘lish", "Ko‘p olish"], t: 1, iz: "Mustaqillik va saxovat." },
        { s: "Moliyaviy erkinlikning belgisi?", v: ["Qimmat mashina", "Hech kimga qaram bo‘lmay qaror qila olish", "Ko‘p qarz", "Daromadni hammaga aytish"], t: 1, iz: "Erkinlik — tanlov imkoni." },
        { s: "Bitta mijozga bog‘liq biznes?", v: ["Eng xavfsiz", "Xavfli — manbalarni ko‘paytirish kerak", "Ideal", "Ahamiyatsiz"], t: 1, iz: "Diversifikatsiya — himoya." },
        { s: "Moliyaviy kuchning poydevori?", v: ["Tezlik", "Halollik va baraka", "Tavakkal", "Tanishlar"], t: 1, iz: "Halol pul — barakali pul." }
      ],
      vazifa: "Hozirgi daromad manbalaringizni sanang va keyingi 6 oyda qo‘shimcha bitta manbani qanday qurasiz — 3 qadamda yozing.",
      namuna: ["Haftada kamida bitta ishni faqat daromadni o‘stirish uchun qilaman.", "Har kirimdan birinchi bo‘lib jamg‘arma va sadaqa ulushini ajrataman."] },

    { id: "h5", n: "4-ustun: Kibrsizlik", qisqa: "Hammaga bir xil muomala", daq: 7, kodeks: "ozim",
      goya: "Kibr — haqni inkor qilish va odamlarni mensimaslikdir (Muslim).",
      matn: [
        "Payg‘ambarimiz (s.a.v.) qalbida zarracha kibr bo‘lgan odam jannatga kirmasligini aytganlar va kibrni «haqni inkor qilish va odamlarni mensimaslik» deb ta’riflaganlar (Muslim). Chiroyli kiyim va poyabzal kibr emas — Alloh go‘zaldir va go‘zallikni sevadi (o‘sha hadis).",
        "Kibr belgilari: pastroqdagilarga (ishchi, haydovchi, ofitsiant) boshqacha ohangda gapirish; salomga javob bermaslik; o‘z xatosini tan olmaslik; boylarga yaltoqlanib, kambag‘alni sezmaslik.",
        "Hammaga bir xil muomala — eng ko‘zga ko‘rinadigan xarakter testi. Odamlar sizni katta mijozga qanday gapirishingizdan emas, farroshga qanday salom berishingizdan baholaydi.",
        "Muvaffaqiyat oshgani sari kibr xavfi ham oshadi. Shuning uchun kamtarlikni tizimli qiling: birinchi salom bering, har kimning ismini eslang, xatoni birinchi tan oling, rahmat aytishni unutmang. Kamtarlik — zaiflik emas, ichki kuch."
      ],
      qadam: [
        "Har kimga birinchi bo‘lib salom bering — qo‘riqchi, farrosh, haydovchiga ham.",
        "Xizmat ko‘rsatuvchilarga ismlari bilan murojaat qiling va rahmat ayting.",
        "Haftada bir marta: «Kimga boshqacha munosabatda bo‘ldim?» deb tekshiring.",
        "Xatoni birinchi bo‘lib tan oling.",
        "«Bugun» bo‘limida «Hammaga bir xil muomala» bandini belgilang."
      ],
      vaz: [
        { v: "Restoranda ofitsiant buyurtmangizni adashtirdi.", yomon: "Hamma oldida ovoz ko‘tarib, uni kamsitish.", yaxshi: "Xotirjam: «Men boshqasini buyurgan edim, almashtirib bera olasizmi? Rahmat.»" },
        { v: "Katta mijoz va oddiy mijoz bir vaqtda keldi.", yomon: "Oddiy mijozni kutdirib, faqat kattasi bilan shug‘ullanish.", yaxshi: "Navbat bo‘yicha, ikkalasiga ham bir xil hurmat bilan." }
      ],
      test: [
        { s: "Hadisda kibr qanday ta’riflangan?", v: ["Chiroyli kiyinish", "Haqni inkor qilish va odamlarni mensimaslik", "Boy bo‘lish", "Ko‘p gapirish"], t: 1, iz: "Chiroyli kiyim kibr emas — Alloh go‘zallikni sevadi." },
        { s: "Xarakterning eng ko‘rinadigan testi?", v: ["Boy odamga muomala", "Pastroqdagilarga muomala", "Ijtimoiy tarmoq", "Kiyim"], t: 1, iz: "Hammaga bir xil muomala — haqiqiy tarbiya." },
        { s: "Kamtarlikni tizimli qilish usuli?", v: ["Kam gapirish", "Birinchi salom berish, ism bilan murojaat, rahmat aytish", "Hech kimga e’tibor bermaslik", "Faqat dinda"], t: 1, iz: "Kichik odatlar kibrni yo‘qotadi." },
        { s: "Muvaffaqiyat oshgani sari nimaga ehtiyot bo‘lish kerak?", v: ["Kibrga", "Do‘stlarga", "Sportga", "Kitobga"], t: 0, iz: "Kibr xavfi muvaffaqiyat bilan o‘sadi." }
      ],
      vazifa: "Kimlar bilan muomalangiz boshqacha (yuqoriroq yoki pastroq) ekanini halol yozing va bu hafta ularga bir xil hurmat ko‘rsatish uchun nima qilasiz?",
      namuna: ["Har kimga birinchi bo‘lib salom beraman.", "Boyga ham, oddiy ishchiga ham bir xil ohangda gapiraman."] }
    ] });


  YOLLAR.push({ id: "poydevor", n: "Poydevor: men kimman", ik: "user", rang: "#4F7DFF",
    izoh: "O‘zingizga munosabat, chegaralar, hissiyot va intizom — kodeksingizning tayanchi.",
    darslar: [
    { id: "p1", n: "O‘zini hurmat qilish", qisqa: "Ustun ham emas, kam ham emas", daq: 7, kodeks: "ozim",
      goya: "O‘zini hurmat — kibr emas. Bu o‘z qadringni boshqalarning bahosiga bog‘lamaslik.",
      matn: [
        "O‘zini hurmat qilish ikki chetdan uzoq turishdir: biri — o‘zini pastga urish («men arzimayman», hamma oldida uzr so‘rab yurish), ikkinchisi — kibr («men hammadan yaxshiman»). Ikkalasi ham bir kasallikning belgisi: odam o‘z qadrini o‘zi belgilamay, boshqalar bilan solishtirib o‘lchaydi.",
        "Solishtirish — eng tez baxtsizlik yo‘li. Siz birovning «vitrinasi»ni (Instagram, mashinasi, gapi) o‘zingizning «ombor»ingiz (qiyinchilik, xato, charchoq) bilan solishtirasiz. Yagona to‘g‘ri solishtirish: bugungi men va kechagi men.",
        "Xato — xulq, shaxs emas. «Men xato qildim» va «men yaroqsizman» butunlay boshqa gaplar. Birinchisi tuzatiladi, ikkinchisi odamni falaj qiladi. Kuchli odam xatosini tez tan oladi, chunki uning qadri xatoga bog‘liq emas.",
        "O‘zingizga bergan va’da — eng muhim shartnoma. Har safar o‘zingizga «ertadan boshlayman» deb bajarmasangiz, ichingizdagi ishonch kamayadi. O‘zini hurmat kichik va’dalarni bajarishdan quriladi: 10 daqiqa o‘qish, aytilgan vaqtda turish."
      ],
      qadam: [
        "Har kuni kechqurun o‘zingizdan so‘rang: «Bugun kechagidan nimada yaxshiroq bo‘ldim?»",
        "O‘zingizga kuniga bitta kichik va’da bering va albatta bajaring (masalan, 07:00 da turish).",
        "Birov bilan solishtira boshlaganingizni sezsangiz, to‘xtating va «mening yo‘lim boshqa» deb ayting.",
        "Xato qilsangiz uch qadam: tan olish → tuzatish → saboqni bir gapda yozish.",
        "Sizni doimiy kamsitadigan muhitdan (suhbat, guruh, odam) vaqtingizni kamaytiring."
      ],
      vaz: [
        { v: "Majlisda xatoingizni boshliq hamma oldida aytdi.", yomon: "Qizarib, uzrni takrorlab, kun bo‘yi o‘zini yomon his qilish yoki aybni boshqaga ag‘darish.", yaxshi: "«Ha, bu mening xatoim. Ertagacha tuzataman» — qisqa, xotirjam, ko‘zga qarab." },
        { v: "Do‘stingiz yangi mashina oldi, siz hali ololmadingiz.", yomon: "Ichida hasad, «menda nega yo‘q» degan o‘y, uni kamsitish.", yaxshi: "Chin dildan tabriklash va «u buni qanday qildi, men nimani o‘rganishim mumkin?» deb o‘ylash." }
      ],
      test: [
        { s: "O‘zini hurmat qilish nimani anglatadi?", v: ["Hammadan ustun ekanini ko‘rsatish", "O‘z qadrini boshqalarning bahosiga bog‘lamaslik", "Hech qachon xato qilmaslik", "Hammaga yoqish"], t: 1, iz: "O‘zini hurmat — ichki o‘lchov. U kibr ham, o‘zini pastga urish ham emas." },
        { s: "Qaysi solishtirish foydali?", v: ["O‘zimni eng muvaffaqiyatli do‘stim bilan", "O‘zimni ijtimoiy tarmoqdagi odamlar bilan", "Bugungi o‘zimni kechagi o‘zim bilan", "Hech qanday solishtirish foydali emas"], t: 2, iz: "Yagona adolatli solishtirish — o‘zingizning o‘tgan holatingiz bilan." },
        { s: "Xato qilganingizda eng to‘g‘ri fikr qaysi?", v: ["«Men yaroqsizman»", "«Bu boshqalarning aybi»", "«Men xato qildim — tuzataman va saboq olaman»", "«Hech kim sezmasa bo‘ldi»"], t: 2, iz: "Xato — xulq, shaxs emas. Tan olish va tuzatish qadrni oshiradi." },
        { s: "O‘ziga ishonch eng avvalo nimadan quriladi?", v: ["Boshqalarning maqtovidan", "O‘ziga bergan kichik va’dalarni bajarishdan", "Qimmat kiyimdan", "Ko‘p gapirishdan"], t: 1, iz: "Har bir bajarilgan kichik va’da ichki ishonchni oshiradi." }
      ],
      vazifa: "Bugundan 7 kun davomida o‘zingizga har kuni bitta kichik va’da bering va kechqurun shu yerga natijani yozing. Bugun qanday va’da berasiz?",
      namuna: ["O‘zimga bergan va’dani 7 kundan 7 kun bajaraman — kichik bo‘lsa ham.", "Men faqat kechagi o‘zim bilan raqobatlashaman."] },

    { id: "p2", n: "Chegaralar va «Yo‘q» deyish", qisqa: "Bir marta tushuntir — cheksiz oqlanma", daq: 8, kodeks: "chegara",
      goya: "Chegara — devor emas, eshik. Kim, qachon va qanday kirishini o‘zingiz belgilaysiz.",
      matn: [
        "Shaxsiy chegara — sizga qanday munosabat qabul qilinadi va qanday munosabat qabul qilinmasligi haqidagi qoidangiz. Odamlar sizga qanday munosabatda bo‘lishni sizning reaksiyangizdan o‘rganadi: kamsituvchi hazilga kulsangiz, u takrorlanadi.",
        "«Yo‘q» — to‘liq gap. Rad etganda uzun izoh kerak emas. Ko‘p tushuntirish — o‘zingizni aybdor his qilayotganingiz belgisi va bu manipulyatorga «yana bosim qil» degan signal beradi. Formula: rahmat + qisqa rad + (xohlasangiz) muqobil.",
        "Chegarani qo‘yish uchun baqirish shart emas. Eng kuchli chegara — xotirjam, qisqa va takrorlanadigan gap: «Bunday ohangda gaplashmayman. Tinch gaplashsak, davom etamiz.»",
        "Chegara ikki tomonlama: siz ham birovning vaqti, shaxsiy hayoti va «yo‘q»ini hurmat qilasiz. Hurmat talab qilgan odam avvalo hurmat ko‘rsatadi."
      ],
      qadam: [
        "Sizni eng ko‘p bezovta qiladigan 3 vaziyatni yozing (masalan: kechikib qarz qaytarish, shaxsiy savollar).",
        "Har biriga bitta tayyor javob tayyorlang va ovoz chiqarib mashq qiling.",
        "Rad etishda «chunki…» bilan uzun izohni tashlang: «Rahmat, bu safar yo‘q.»",
        "Hurmatsizlik birinchi marta — xotirjam ogohlantirish; takrorlansa — masofa.",
        "Qaror berishga shoshilmang: «O‘ylab, ertaga aytaman» — eng yaxshi himoya."
      ],
      vaz: [
        { v: "Tanish uchinchi marta qarz so‘rayapti, oldingisini ham qaytarmagan.", yomon: "Uyalib yana berish yoki uzun-uzun bahona to‘qish.", yaxshi: "«Avvalgi kelishuvimiz yopilmagan. Shu yopilmaguncha yangi qarz bera olmayman.»" },
        { v: "Davrada sizni masxara qiluvchi hazil qilishdi, hamma kuldi.", yomon: "Noqulay bo‘lsa ham birga kulib qo‘yish.", yaxshi: "Jilmaymay, xotirjam: «Bu menga yoqmadi.» — va mavzuni o‘zgartirish." }
      ],
      test: [
        { s: "Rad etganda eng to‘g‘ri yondashuv qaysi?", v: ["Uzun izoh berish, toki xafa bo‘lmasin", "Rahmat + qisqa rad + kerak bo‘lsa muqobil", "Javob bermay qochish", "Baqirib rad etish"], t: 1, iz: "Qisqa va hurmatli rad — eng kuchli. Ortiqcha izoh bosimga yo‘l ochadi." },
        { s: "Odamlar sizga qanday munosabatda bo‘lishni nimadan o‘rganadi?", v: ["Kiyimingizdan", "Sizning reaksiyangizdan — nimaga yo‘l qo‘yishingizdan", "Daromadingizdan", "Hech narsadan"], t: 1, iz: "Yo‘l qo‘yilgan narsa takrorlanadi." },
        { s: "Hurmatsizlik takrorlansa, kodeks bo‘yicha nima qilasiz?", v: ["Javobiga xuddi shunday hurmatsizlik", "Hech narsa demay chidash", "Munosabat va masofani o‘zgartirish", "Hammaga shikoyat qilish"], t: 2, iz: "Bir marta tushuntirasiz, takrorlansa — masofa." },
        { s: "Chegara haqida qaysi gap to‘g‘ri?", v: ["Chegara faqat menga kerak, boshqalarniki muhim emas", "Chegara ikki tomonlama: men ham boshqalarnikini hurmat qilaman", "Chegara qo‘yish uchun qattiq gapirish kerak", "Yaqinlar bilan chegara kerak emas"], t: 1, iz: "Hurmat talab qilgan avval o‘zi hurmat ko‘rsatadi." }
      ],
      vazifa: "Sizni eng ko‘p bezovta qiladigan 3 vaziyat va har biriga o‘zingizning tayyor javobingizni yozing. Bu hafta ulardan birini hayotda qo‘llang.",
      namuna: ["Rad etganda bir gap bilan cheklanaman: «Rahmat, bu safar yo‘q.»", "Qaror talab qilinsa: «O‘ylab, ertaga aytaman.»"] },

    { id: "p3", n: "Hissiyotni boshqarish", qisqa: "Jahl — signal, buyruq emas", daq: 8, kodeks: "hissiyot",
      goya: "Qo‘zg‘atuvchi va javob orasida bo‘shliq bor. Kuch — shu bo‘shliqni kengaytirishda.",
      matn: [
        "Jahl, xafagarchilik, qo‘rquv — normal. Muammo hissiyotda emas, uning ta’sirida qilingan ishda: aytilgan og‘ir so‘z, yozilgan xabar, shoshilib qilingan qaror. Ko‘p pushaymonlar 30 soniyalik jahlning mahsuli.",
        "Jahl kelganda miya «xavf» rejimiga o‘tadi va mantiq ishlamay qoladi. Shuning uchun qoida oddiy: jahl paytida qaror qabul qilmang, xabar yubormang, javob qaytarishga shoshilmang. 90 soniya — kimyoviy to‘lqin pasayishi uchun kerakli vaqt.",
        "STOP usuli: To‘xta (gapni to‘xtat) — Tin ol (4 soniya olib, 6 soniya chiqar) — O‘yla (nima bo‘lyapti, men nimani xohlayman?) — Pozitsiyani tanla (javob berish, keyinroq gaplashish yoki chiqib ketish).",
        "G‘alaba qozonish va xotirjamlik o‘rtasida tanlov bo‘lsa, ko‘p vaziyatda xotirjamlik qimmatroq. Bahsda yutib, munosabatni yo‘qotish — mag‘lubiyat."
      ],
      qadam: [
        "Jahl kelganini tanadan sezishni o‘rganing: yuz qizishi, ovoz ko‘tarilishi, mushtlar tugilishi.",
        "Shu zahoti STOP: 3 marta chuqur nafas (4 soniya olish, 6 soniya chiqarish).",
        "Yozma javobni 1 soat kechiktiring; og‘ir xabarni «qoralama»da qoldiring.",
        "«Men hozir jahl bilan gapirmayin, 10 daqiqadan keyin gaplashaylik» — iborasini yod oling.",
        "Kechqurun yozing: bugun nima meni jahlga keltirdi va men qanday javob berdim?"
      ],
      vaz: [
        { v: "Mijoz telefonda ovozini ko‘tarib, sizni ayblayapti.", yomon: "Siz ham ovozni ko‘tarib, u bilan tortishish.", yaxshi: "Ovozni pasaytirib: «Tushunaman, vaziyat yoqimsiz. Keling, aniq nima bo‘lganini ko‘rib chiqaylik.»" },
        { v: "Xodim muhim ishni yana kechiktirdi, siz qattiq jahldasiz.", yomon: "Hammaning oldida unga baqirish.", yaxshi: "Nafas, 20 daqiqa kutish, keyin yakkama-yakka: fakt → oqibat → keyingi qadam." }
      ],
      test: [
        { s: "Jahl paytida eng to‘g‘ri ish qaysi?", v: ["Darhol javob qaytarish", "Muhim qaror qabul qilish", "To‘xtash, nafas olish va javobni kechiktirish", "Xabar yozib yuborish"], t: 2, iz: "Jahl paytida mantiq susayadi — avval to‘xtash kerak." },
        { s: "STOP usulidagi «T» nimani anglatadi?", v: ["Tortishish", "Tin olish (nafas)", "Tahdid", "Tugatish"], t: 1, iz: "To‘xta — Tin ol — O‘yla — Pozitsiyani tanla." },
        { s: "Og‘ir xabarni jahl bilan yozib qo‘ydingiz. Nima qilasiz?", v: ["Darhol yuboraman", "Qoralamada qoldirib, 1 soatdan keyin qayta o‘qiyman", "Boshqalarga ham ko‘rsataman", "Ovozli xabar qilib yuboraman"], t: 1, iz: "Kechiktirish — eng arzon sug‘urta." },
        { s: "Qaysi gap kodeksingizga mos?", v: ["Bahsda har doim yutish kerak", "Xotirjamlik ba’zan g‘alabadan qimmat", "Jahl — kuch belgisi", "Kechirish — zaiflik"], t: 1, iz: "Munosabat va xotirjamlik bahsdagi g‘alabadan qimmatroq bo‘lishi mumkin." }
      ],
      vazifa: "Oxirgi marta jahl bilan gapirgan vaziyatingizni yozing: nima bo‘ldi, nima dedingiz, STOP usuli bilan qanday bo‘lardi?",
      namuna: ["Jahl paytida 90 soniya hech narsa demayman va hech narsa yozmayman.", "Og‘ir xabarni 1 soat qoralamada saqlayman."] },

    { id: "p4", n: "Vaqt va intizom", qisqa: "Kayfiyat emas, tizim", daq: 7, kodeks: "intizom",
      goya: "Motivatsiya keladi va ketadi. Intizom — kayfiyat yo‘q kunda ham ishlaydigan tizim.",
      matn: [
        "Muvaffaqiyatli odamlar ko‘proq motivatsiyaga ega emas — ular kamroq qaror qabul qiladi. Ertalab nima qilish oldindan belgilangan bo‘lsa, iroda kuchi sarflanmaydi. Siz «Kun tartibi» bo‘limida aynan shuni qilyapsiz.",
        "Eng muhim ish — kunning eng tetik vaqtida. Odatda ertalabki 2–3 soat. Bu vaqtni telefon, xabarlar va mayda ishlar bilan «yeb qo‘ymang».",
        "Ikki daqiqa qoidasi: ish 2 daqiqadan kam vaqt olsa — darhol qiling. Katta ish qo‘rqitsa — birinchi 5 daqiqasini boshlang. Boshlash — eng qiyin qism.",
        "Boshqalarning hayotini kuzatish (ijtimoiy tarmoqlar) — eng qimmat vaqt o‘g‘risi. Kuniga 2 soat = yiliga 730 soat = 30 kun. O‘z hayotingizni quring, boshqalarnikini tomosha qilmang."
      ],
      qadam: [
        "Kechqurun ertangi kunning 3 asosiy ishini yozing (Kun tartibi → Asosiy ishlar).",
        "Ertalabki birinchi soatni eng muhim ishga bering — telefon xabarlari undan keyin.",
        "Ijtimoiy tarmoqlarga kunlik limit qo‘ying (masalan, 30 daqiqa).",
        "Katta ishni 25 daqiqalik bloklarga bo‘ling va Fokus rejimida bajaring.",
        "Haftada bir marta (yakshanba) haftani rejalashtiring va o‘tganini tahlil qiling."
      ],
      vaz: [
        { v: "Ertalab kayfiyat yo‘q, muhim hisobot kutmoqda.", yomon: "«Kayfiyat kelganda qilaman» — telefon titkilash.", yaxshi: "«Faqat 5 daqiqa boshlayman» — boshlangan ish o‘zi davom etadi." },
        { v: "Kun oxiri, hech narsa ulgurmadingiz, lekin band edingiz.", yomon: "Charchoqdan hammasini ertaga surish va xulosa qilmaslik.", yaxshi: "5 daqiqada: vaqt qayerga ketdi? Ertangi 3 asosiy ish nima?" }
      ],
      test: [
        { s: "Intizom va motivatsiyaning farqi nimada?", v: ["Farqi yo‘q", "Motivatsiya doimiy, intizom vaqtinchalik", "Intizom kayfiyat yo‘q kunda ham ishlaydigan tizim", "Intizom faqat sportchilarga kerak"], t: 2, iz: "Motivatsiya hissiyot, intizom — tizim va odat." },
        { s: "Eng muhim ishni qachon qilish kerak?", v: ["Kun oxirida", "Kunning eng tetik vaqtida, odatda ertalab", "Kayfiyat kelganda", "Dam olish kunida"], t: 1, iz: "Energiya eng yuqori vaqt — eng muhim ishga." },
        { s: "Katta ish qo‘rqitsa nima qilasiz?", v: ["Kechiktiraman", "Birinchi 5 daqiqasini boshlayman", "Boshqaga beraman", "Hammasini bir o‘tirishda qilishga urinaman"], t: 1, iz: "Boshlash eng qiyin qism; 5 daqiqa qoidasi to‘siqni yo‘qotadi." },
        { s: "Kuniga 2 soat ijtimoiy tarmoq yiliga qancha vaqt?", v: ["Taxminan 3 kun", "Taxminan 1 hafta", "Taxminan 30 kun", "Ahamiyatsiz"], t: 2, iz: "730 soat ≈ 30 kun — butun bir oy." }
      ],
      vazifa: "Bugungi kuningizni tahlil qiling: eng ko‘p vaqtingiz qayerga ketdi va ertaga qaysi 1 odatni o‘zgartirasiz?",
      namuna: ["Ertalabki birinchi soatda telefon xabarlarini ochmayman.", "Har kuni kechqurun ertangi 3 asosiy ishni yozaman."] },

    { id: "p5", n: "Prinsiplar va o‘z kodeksim", qisqa: "Hech qachon qilmaydigan ishlarim", daq: 9, kodeks: "hech",
      goya: "Prinsip — qulay paytda emas, qimmatga tushadigan paytda sinaladi.",
      matn: [
        "Kodeks — bu tayyor qarorlar to‘plami. Qiyin vaziyatda har safar noldan o‘ylab o‘tirmaysiz: «Men bunday qilmayman» degan javob oldindan bor. Bu sizni charchoqdan, bosimdan va pushaymondan himoya qiladi.",
        "Prinsip faqat narxi bo‘lganda haqiqiy: yolg‘on gapirib katta pul topish mumkin bo‘lgan joyda rost gapirish — mana prinsip. Qulay paytdagi halollik — shunchaki odat.",
        "Yaxshi qoida aniq bo‘ladi: «yaxshi odam bo‘laman» — noaniq; «birovning ortidan yomon gapirmayman» — aniq va tekshiriladi. Har bir qoidani «bugun amal qildimmi?» deb tekshira oladigan qilib yozing.",
        "Kodeks tirik hujjat. Har oy uni qayta o‘qing: qaysi qoidani buzdingiz, nima uchun? Yangi saboqlarni qo‘shing. Shu akademiyadagi har bir darsdan keyin siz unga o‘z qoidangizni qo‘shib borasiz."
      ],
      qadam: [
        "«Mening kodeksim» bo‘limini to‘liq o‘qing va har bir bo‘limdan eng muhim 1 qoidani belgilang.",
        "Noaniq qoidalarni aniq qiling: «Ko‘p gapirmayman» → «Suhbatda avval tinglayman, keyin gapiraman».",
        "Har kuni «Bugungi qoida»ni o‘qing va kechqurun amal qildingizmi — belgilang.",
        "Har oyning 1-kuni kodeksni qayta ko‘rib chiqing.",
        "Kodeksdagi «Shaxsiy javoblarim»ni yod oling — ular qiyin paytda o‘zi chiqadi."
      ],
      vaz: [
        { v: "Katta mijoz «hujjatda narxni boshqacha yozib bering» demoqda.", yomon: "«Bir marta mayli» — prinsipni vaqtinchalik foyda uchun sotish.", yaxshi: "«Hujjatlarni faqat haqiqiy summada rasmiylashtiraman. Boshqa masalada yordam beraman.»" },
        { v: "Do‘stlar davrasida yo‘q odamni muhokama qila boshlashdi.", yomon: "Qo‘shilib ketish, «hamma gapiryapti-ku».", yaxshi: "Qo‘shilmaslik va mavzuni boshqa tomonga burish." }
      ],
      test: [
        { s: "Prinsip qachon haqiqiy sinovdan o‘tadi?", v: ["Hamma ko‘rib turganda", "Unga amal qilish qimmatga tushganda", "Bayramlarda", "Hech qachon"], t: 1, iz: "Narxi bo‘lmagan prinsip — shunchaki odat." },
        { s: "Qaysi qoida yaxshi yozilgan?", v: ["Yaxshi odam bo‘laman", "Hamma narsani to‘g‘ri qilaman", "Birovning ortidan yomon gapirmayman", "Muvaffaqiyatli bo‘laman"], t: 2, iz: "Yaxshi qoida aniq va tekshiriladigan bo‘ladi." },
        { s: "Kodeksning asosiy foydasi nima?", v: ["Boshqalarga ko‘rsatish", "Qiyin vaziyatda tayyor qaror berishi", "Chiroyli hujjat bo‘lishi", "Hech qanday foydasi yo‘q"], t: 1, iz: "Kodeks — oldindan qabul qilingan qarorlar." },
        { s: "Kodeksni qanchada qayta ko‘rib chiqish tavsiya etiladi?", v: ["Hech qachon", "Har 5 yilda", "Har oy", "Faqat muammo bo‘lganda"], t: 2, iz: "Kodeks tirik hujjat — har oy qayta ko‘rib chiqiladi." }
      ],
      vazifa: "O‘z hayotingizdan 3 ta «hech qachon qilmayman» qoidasini yozing — ular sizning tajribangizdan, xatolaringizdan kelib chiqsin.",
      namuna: ["Vaqtinchalik foyda uchun hujjatni soxtalashtirmayman.", "Yo‘q odam haqida faqat uning oldida ayta oladigan gapni gapiraman."] }
    ] });

  YOLLAR.push({ id: "muloqot", n: "Muloqot san’ati", ik: "chat", rang: "#22B07D",
    izoh: "Kam, aniq va xotirjam gapirish; tinglash; qiyin suhbat va muzokara.",
    darslar: [
    { id: "m1", n: "7 ta muloqot qoidasi", qisqa: "Kam gapir, aniq gapir", daq: 7, kodeks: "muloqot",
      goya: "Kim kam va aniq gapirsa, uning har bir so‘zi og‘irroq eshitiladi.",
      matn: [
        "Ko‘p gapirish ko‘pincha xavotir belgisi: odam jimlikdan qo‘rqadi va bo‘shliqni to‘ldiradi. Xotirjam odam jimlikka chidaydi — u o‘ylab gapiradi. Shuning uchun kam gapiradigan odam ishonchliroq ko‘rinadi.",
        "Har bir gapga javob berish shart emas. Ayniqsa provokatsiyaga, g‘iybatga, ochiq-oydin bahsga. Javob bermaslik ham javob — va ko‘pincha eng kuchlisi.",
        "Ishonch ovoz balandligidan emas, aniqlikdan keladi. «Menimcha, balki, ehtimol…» bilan to‘la gap kuchsiz. Aniq gap: fikr → sabab → misol. Ko‘zga qarash (har 3–5 soniyada) va sekinroq gapirish ishonchni ikki barobar oshiradi.",
        "Va’da va sir — muloqotning poydevori. Bitta bajarilmagan va’da yoki bitta oshkor qilingan sir yillar davomida qurilgan ishonchni bir kunda buzadi."
      ],
      qadam: [
        "Gapirishdan oldin 1 soniya pauza qiling — bu sizni xotirjam ko‘rsatadi.",
        "Fikringizni 3 gapda ayting: asosiy fikr, sabab, misol.",
        "«Balki, menimcha, qandaydir» so‘zlarini kamaytiring.",
        "Suhbatda 60% tinglang, 40% gapiring.",
        "Va’da berishdan oldin «buni aniq bajara olamanmi?» deb so‘rang."
      ],
      vaz: [
        { v: "Uchrashuvda hamma bir-birini bo‘lib gapiryapti.", yomon: "Siz ham ovozni ko‘tarib, gapga suqilish.", yaxshi: "Kutib, pauzada aniq va qisqa: «Bir taklifim bor: …» — 3 gapda." },
        { v: "Kimdir sizni ataylab bahsga tortmoqda.", yomon: "Har bir gapiga javob qaytarib, uzoq bahslashish.", yaxshi: "«Sizning fikringizni tushundim. Menimcha boshqacha.» — va to‘xtash." }
      ],
      test: [
        { s: "Nega kam gapiradigan odam ishonchliroq ko‘rinadi?", v: ["Chunki u qo‘rqadi", "Chunki u jimlikka chidaydi va o‘ylab gapiradi", "Chunki u hech narsani bilmaydi", "Chunki u yoqimsiz"], t: 1, iz: "Xotirjamlik jimlikni ko‘tara olishda ko‘rinadi." },
        { s: "Ishonchli gapning tuzilishi qaysi?", v: ["Uzun kirish, keyin fikr", "Fikr → sabab → misol", "Faqat hissiyot", "Savol bilan javob"], t: 1, iz: "Aniq tuzilma fikrni kuchli qiladi." },
        { s: "Provokatsion gapga eng yaxshi javob ko‘pincha…", v: ["Undan ham qattiqroq gap", "Javob bermaslik yoki qisqa yakun", "Uzoq tushuntirish", "Hamma oldida janjal"], t: 1, iz: "Har bir gapga javob berish shart emas." },
        { s: "Suhbatda tinglash va gapirish nisbati qanday bo‘lgani yaxshi?", v: ["90% gapirish", "60% tinglash, 40% gapirish", "Faqat tinglash", "50% bo‘lish shart"], t: 1, iz: "Ko‘proq tinglagan odam ko‘proq tushunadi va hurmat qozonadi." }
      ],
      vazifa: "Ertangi bitta suhbatda (xodim, mijoz yoki oila) har gapdan oldin 1 soniya pauza qiling va fikringizni 3 gapda ayting. Natijani yozing: nima o‘zgardi?",
      namuna: ["Fikrimni 3 gapda aytaman: fikr, sabab, misol.", "Javobdan oldin 1 soniya pauza qilaman."] },

    { id: "m2", n: "Faol tinglash", qisqa: "Tushunish uchun tingla, javob uchun emas", daq: 7, kodeks: "muloqot",
      goya: "Ko‘pchilik javob berish uchun tinglaydi. Kam odam — tushunish uchun.",
      matn: [
        "Faol tinglash — suhbatdoshga uni chindan eshitayotganingizni ko‘rsatish. Bu eng arzon va eng kuchli hurmat ko‘rinishi. Odamlar ularni tinglagan odamni aqlli deb hisoblaydi.",
        "Uch qurol: 1) Qaytarish — «Demak, sizni … bezovta qilyapti, to‘g‘rimi?» 2) Ochiq savol — «Bu qanday bo‘ldi?», «Siz uchun eng muhimi nima?» 3) Pauza — gap tugagach 2 soniya kuting, ko‘pincha odam eng muhimini shundan keyin aytadi.",
        "Tinglashning dushmanlari: gapni bo‘lish, telefonga qarash, «menda ham shunday bo‘lgan» deb o‘zingizga burish, so‘ralmagan maslahat. Odam ba’zan yechim emas, eshitilishni xohlaydi.",
        "Biznesda tinglash pul keltiradi: mijoz nima xohlashini o‘zi aytadi. Unga raqam emas, «nima uchun kerak?» degan savol bering — u sizga qanday sotish kerakligini aytib beradi."
      ],
      qadam: [
        "Suhbat paytida telefonni ekrani pastga qaratib qo‘ying.",
        "Har bir muhim suhbatda kamida bir marta qaytaring: «Demak, siz … demoqchisiz».",
        "Yopiq savol («Yoqdimi?») o‘rniga ochiq savol bering («Nima yoqdi?»).",
        "Odam gapirib bo‘lgach, 2 soniya kuting.",
        "Maslahat berishdan oldin so‘rang: «Fikrimni aytaymi yoki shunchaki eshitib turaymi?»"
      ],
      vaz: [
        { v: "Mijoz: «Menga chiroyli raqam kerak».", yomon: "Darhol eng qimmat raqamlarni sanab ketish.", yaxshi: "«Raqam nima uchun — biznesmi, o‘zingizgami? Qaysi raqamlar sizga yoqadi?»" },
        { v: "Turmush o‘rtog‘ingiz yoki onangiz kunidan shikoyat qilyapti.", yomon: "Darhol maslahat berish yoki telefon titkilab «hm» deyish.", yaxshi: "Telefonni qo‘yib, ko‘zga qarab tinglash: «Bugun og‘ir bo‘libdi-da. Nima eng ko‘p charchatdi?»" }
      ],
      test: [
        { s: "Faol tinglashning maqsadi nima?", v: ["Javobni tayyorlash", "Suhbatdoshni chindan tushunish", "Gapni tezroq tugatish", "O‘zini aqlli ko‘rsatish"], t: 1, iz: "Tushunish uchun tinglash — asosiy farq." },
        { s: "Qaysi biri ochiq savol?", v: ["Yoqdimi?", "Kelasizmi?", "Siz uchun eng muhimi nima?", "Rozimisiz?"], t: 2, iz: "Ochiq savolga «ha/yo‘q» bilan javob berib bo‘lmaydi." },
        { s: "Odam gapirib bo‘lgach nima qilish foydali?", v: ["Darhol javob berish", "2 soniya pauza qilish", "Mavzuni o‘zgartirish", "Telefonga qarash"], t: 1, iz: "Pauzadan keyin odam ko‘pincha eng muhimini aytadi." },
        { s: "Qaysi biri tinglashga xalaqit beradi?", v: ["Qaytarish", "Ochiq savol", "«Menda ham shunday bo‘lgan» deb gapni o‘zingizga burish", "Ko‘zga qarash"], t: 2, iz: "Gapni o‘zingizga burish suhbatdoshni eshitilmagan his qildiradi." }
      ],
      vazifa: "Bugun bitta yaqin insoningiz bilan 10 daqiqa faqat tinglab suhbatlashing: telefon yo‘q, maslahat yo‘q, faqat savol va qaytarish. U nima dedi va siz nimani yangi bildingiz?",
      namuna: ["Suhbatda telefonni ekrani pastga qaratib qo‘yaman.", "Maslahatdan oldin «fikrimni aytaymi?» deb so‘rayman."] },

    { id: "m3", n: "Qiyin suhbat va tanqid", qisqa: "Odamni emas, xulqni tanqid qil", daq: 8, kodeks: "ish",
      goya: "Tanqid — xulq haqida, alohida va yechim bilan. Shunda u odamni o‘stiradi, sindirmaydi.",
      matn: [
        "Qiyin suhbatni kechiktirish uni osonlashtirmaydi — muammo o‘sadi. Lekin uni jahl paytida ham boshlamang. To‘g‘ri vaqt: hissiyot pasaygach, 24 soat ichida, yakkama-yakka.",
        "FOK formulasi: Fakt («Bu hafta hisobot ikki marta kechikdi») — Oqibat («Shu sabab mijozga javobni kechiktirdik») — Keyingi qadam («Hisobotni juma kuni soat 12 gacha topshirishni kelishaylik. Nima xalaqit beryapti?»). Odamga yorliq yopishtirmang: «sen dangasasan» emas, «bu ish kechikdi».",
        "Maqtov — ko‘pchilik oldida, tanqid — alohida. Bu oddiy qoida jamoada hurmatni saqlaydi.",
        "Tanqidni qabul qilish ham san’at. Birinchi reaksiya — himoyalanish. Uning o‘rniga: tinglang, aniqlashtiring («Qaysi joyini nazarda tutyapsiz?»), to‘g‘ri bo‘lsa — «Rahmat, tuzataman». Noto‘g‘ri bo‘lsa — xotirjam o‘z faktlaringizni ayting."
      ],
      qadam: [
        "Qiyin suhbat oldidan 3 qatorni yozing: fakt, oqibat, keyingi qadam.",
        "«Sen doim…», «Sen hech qachon…» iboralarini ishlatmang.",
        "Suhbatni savol bilan tugating: «Bunga nima xalaqit beryapti? Qanday yordam kerak?»",
        "Tanqid eshitganingizda avval «Tushundim» deng, keyin o‘ylang.",
        "Kelishuvni yozma qayd eting (xabar yoki vazifa)."
      ],
      vaz: [
        { v: "Xodim mijozga qo‘pol javob bergan.", yomon: "Hammaning oldida «Sen umuman ishlashni bilmaysan!» deyish.", yaxshi: "Alohida: «Kecha mijozga shunday javob berilgan (fakt). U shikoyat qildi (oqibat). Bundan keyin qiyin mijozni menga yo‘naltiring (qadam).»" },
        { v: "Hamkor sizning narxingizni qattiq tanqid qildi.", yomon: "Xafa bo‘lib, uni ham tanqid qilish.", yaxshi: "«Qaysi joyi qimmat tuyuldi? Solishtirgan narxingizni ko‘rsatsangiz, ko‘rib chiqaman.»" }
      ],
      test: [
        { s: "FOK formulasidagi harflar nimani anglatadi?", v: ["Fikr — Orzu — Kayfiyat", "Fakt — Oqibat — Keyingi qadam", "Foyda — Omad — Kelajak", "Fikr — Ogohlantirish — Kechirim"], t: 1, iz: "Fakt, oqibat, keyingi qadam — tanqidning aniq tuzilmasi." },
        { s: "Tanqid qayerda qilinadi?", v: ["Ko‘pchilik oldida, toki boshqalar ham o‘rgansin", "Alohida, yakkama-yakka", "Guruh chatida", "Umuman qilinmaydi"], t: 1, iz: "Maqtov — ko‘pchilik oldida, tanqid — alohida." },
        { s: "Qaysi ibora tanqidda xato?", v: ["Bu hisobot kechikdi", "Sen doim hammasini buzasan", "Nima xalaqit beryapti?", "Juma kuni 12 gacha kelishaylik"], t: 1, iz: "«Doim», «hech qachon» — odamga yorliq, xulq emas." },
        { s: "Sizni tanqid qilishsa, birinchi qadam?", v: ["Darhol himoyalanish", "Tinglash va aniqlashtirish", "Qarshi tanqid qilish", "Xafa bo‘lib ketish"], t: 1, iz: "Avval tushunish, keyin javob." }
      ],
      vazifa: "Kechiktirib yurgan bitta qiyin suhbatni tanlang. FOK bo‘yicha 3 qatorni shu yerga yozing va bu hafta suhbatni o‘tkazing.",
      namuna: ["Tanqid qilsam — alohida, fakt bilan va yechim taklif qilib.", "«Sen doim…» degan gapni ishlatmayman."] },

    { id: "m4", n: "Muzokara va kelishuv", qisqa: "Yutish emas, kelishish", daq: 8, kodeks: "ish",
      goya: "Eng yaxshi kelishuvdan keyin ikkala tomon ham yana ishlashni xohlaydi.",
      matn: [
        "Muzokarada kuchli tomon — ko‘proq ma’lumotga ega va ketishga tayyor tomon. Kelishuv bo‘lmasa nima qilishingizni oldindan biling (zaxira variant). Zaxirasiz muzokara — bosimga taslim bo‘lish.",
        "Birinchi raqamni aytgan tomon «langar» qo‘yadi — keyingi gaplar shu raqam atrofida bo‘ladi. Sotuvda narxni o‘zingiz asoslab ayting; xaridda esa avval ularning narxini so‘rang.",
        "Pozitsiya emas, manfaat: mijoz «arzonroq qiling» deydi (pozitsiya), lekin unga aslida bo‘lib to‘lash kerak bo‘lishi mumkin (manfaat). «Nega bu siz uchun muhim?» degan savol yangi yechim ochadi.",
        "Kelishuv yozma bo‘lsin: summa, muddat, kim nima qiladi. Og‘zaki kelishuv — kelajakdagi janjalning urug‘i. Kodeksingiz: pul va kelishuvda aniq, halol va shaffof."
      ],
      qadam: [
        "Muzokaradan oldin yozing: maqsadim, eng past chegaram, zaxira variantim.",
        "Chegirma bersangiz — evaziga nimadir so‘rang (oldindan to‘lov, tez qaror).",
        "Jimlikdan qo‘rqmang: narxni aytgach, birinchi gapirmang.",
        "«Nega bu siz uchun muhim?» savolini bering.",
        "Har bir kelishuvni xabar yoki shartnoma bilan yakunlang."
      ],
      vaz: [
        { v: "Mijoz: «Boshqa joyda 20% arzon».", yomon: "Darhol 20% tushirish.", yaxshi: "«Qaysi raqam va qanday shartlarda? Biz hujjat va kafolat beramiz. Bo‘lib to‘lash qulayligini taklif qila olaman.»" },
        { v: "Do‘stingiz bilan birga ish boshlayapsiz.", yomon: "«O‘zimizniki-ku, keyin kelishamiz» — hech narsa yozmaslik.", yaxshi: "Ulush, mas’uliyat va chiqish shartlarini boshidanoq yozib qo‘yish." }
      ],
      test: [
        { s: "Muzokarada kuchli tomon kim?", v: ["Baland gapiradigan", "Zaxira varianti bor va ketishga tayyor tomon", "Birinchi bo‘lib rozi bo‘lgan", "Ko‘p va’da bergan"], t: 1, iz: "Zaxira variant — bosimga qarshi eng kuchli qurol." },
        { s: "Chegirma bersangiz, to‘g‘ri yondashuv?", v: ["Hech narsa so‘ramaslik", "Evaziga nimadir so‘rash", "Keyingi safar narxni oshirish", "Faqat do‘stlarga berish"], t: 1, iz: "Shartsiz chegirma qadrsiz chegirma." },
        { s: "«Pozitsiya emas, manfaat» nimani anglatadi?", v: ["Talab ortidagi haqiqiy ehtiyojni topish", "Har doim o‘z pozitsiyasida turish", "Faqat foyda haqida o‘ylash", "Muzokarani to‘xtatish"], t: 0, iz: "«Nega bu muhim?» savoli yangi yechimlarni ochadi." },
        { s: "Do‘st bilan biznes kelishuvi qanday bo‘ladi?", v: ["Og‘zaki, ishonch yetarli", "Yozma: ulush, mas’uliyat, chiqish shartlari", "Umuman kerak emas", "Faqat muammo chiqsa"], t: 1, iz: "Yozma kelishuv do‘stlikni ham saqlaydi." }
      ],
      vazifa: "Yaqin kundagi bitta muzokara (sotuv, xarid, ijara) uchun yozing: maqsadim, eng past chegaram, zaxira variantim va evaziga nimani so‘rayman.",
      namuna: ["Har bir pul kelishuvini yozma qayd etaman.", "Chegirma bersam, evaziga shart qo‘yaman."] }
    ] });

  YOLLAR.push({ id: "nutq", n: "Xalq oldida gapirish", ik: "mic", rang: "#8B6CF6",
    izoh: "Hayajonni boshqarish, nutq tuzilishi, tana tili, savol-javob va amaliy chiqish.",
    darslar: [
    { id: "n1", n: "Hayajonni boshqarish", qisqa: "Qo‘rquv — energiya", daq: 7, kodeks: "nutq",
      goya: "Hayajon yo‘qolmaydi — u boshqariladi. Tajribali notiqlar ham hayajonlanadi, lekin to‘xtab qolmaydi.",
      matn: [
        "Ko‘pchilik uchun omma oldida gapirish eng katta qo‘rquvlardan biri. Bu normal: miya ko‘p ko‘zni «xavf» deb qabul qiladi. Yurak urishi, qo‘l titrashi, og‘iz qurishi — tanangiz sizni harakatga tayyorlayapti.",
        "Hayajonni «qo‘rquv» emas, «tayyorlik energiyasi» deb nomlang. Tadqiqotlar ko‘rsatadi: «Tinchlanaman» o‘rniga «Men hayajondaman va bu yaxshi» degan odam yaxshiroq chiqish qiladi.",
        "Eng kuchli dori — tayyorgarlik. Hayajonning 80% i «nima deyishni unutib qo‘yaman» qo‘rquvidan. Nutqni 3 marta ovoz chiqarib mashq qilgan odam unutmaydi; birinchi 30 soniyani esa yod oling — boshlanish ravon bo‘lsa, qolgani o‘zi ketadi.",
        "Chiqishdan oldin: quti nafas (4 soniya olish — 4 ushlash — 4 chiqarish — 4 ushlash) × 4 marta. Elkalarni tushiring, oyoqni yerga mahkam qo‘ying, suv iching. Sahnaga chiqqach — birinchi so‘zdan oldin 2 soniya jim turib, zalga qarang."
      ],
      qadam: [
        "Nutqning birinchi 30 soniyasini yod oling.",
        "Butun nutqni 3 marta ovoz chiqarib, vaqt o‘lchab mashq qiling.",
        "Chiqishdan oldin quti nafas: 4–4–4–4, to‘rt marta.",
        "O‘zingizga «Men hayajondaman — bu energiya» deng.",
        "Zalda 2–3 ta do‘stona yuzni toping va ularga qarab gapiring."
      ],
      vaz: [
        { v: "Yig‘ilishda kutilmaganda sizdan so‘z so‘rashdi.", yomon: "«Men tayyor emasman, keyin…» deb rad etish yoki tez-tez chalkash gapirish.", yaxshi: "Turib, 2 soniya pauza, keyin: «Qisqa ikki fikr aytaman: birinchidan…, ikkinchidan…»" },
        { v: "Chiqish o‘rtasida fikringizni unutdingiz.", yomon: "Vahimaga tushib, uzr so‘rab ketish.", yaxshi: "Pauza, suv ho‘plash, oxirgi gapni qayta aytish: «Demak, aytganimdek…» — fikr qaytadi." }
      ],
      test: [
        { s: "Chiqishdan oldingi hayajon haqida qaysi gap to‘g‘ri?", v: ["Tajribali notiqlar hech hayajonlanmaydi", "Hayajon boshqariladi va energiyaga aylanadi", "Hayajon bo‘lsa chiqmaslik kerak", "Hayajonni hech kim sezmasligi kerak"], t: 1, iz: "Hayajon normal; maqsad — uni boshqarish." },
        { s: "Hayajonga qarshi eng kuchli vosita?", v: ["Qahva", "Tayyorgarlik va ovoz chiqarib mashq", "Qog‘ozdan o‘qish", "Tez gapirish"], t: 1, iz: "Tayyorlangan odam unutishdan qo‘rqmaydi." },
        { s: "Quti nafas qanday?", v: ["Tez-tez nafas olish", "4 olish — 4 ushlash — 4 chiqarish — 4 ushlash", "Nafasni 30 soniya ushlash", "Faqat og‘iz bilan nafas"], t: 1, iz: "Ritmli nafas asab tizimini tinchlantiradi." },
        { s: "Fikrni unutib qo‘ysangiz nima qilasiz?", v: ["Uzr so‘rab sahnadan tushaman", "Pauza qilib, oxirgi gapni qayta aytaman", "Hazil qilib, boshqa mavzuga o‘taman", "Tez-tez gapiraman"], t: 1, iz: "Pauza tabiiy ko‘rinadi; takrorlash fikrni qaytaradi." }
      ],
      vazifa: "O‘zingiz haqingizda 1 daqiqalik tanishtiruv tayyorlang (kim, nima qilasiz, nimaga intilasiz). Birinchi 3 gapini shu yerga yozing va 3 marta ovoz chiqarib mashq qiling.",
      namuna: ["Chiqishdan oldin nutqni 3 marta ovoz chiqarib mashq qilaman.", "Birinchi so‘zdan oldin 2 soniya pauza qilaman."] },

    { id: "n2", n: "Nutq tuzilishi", qisqa: "Ilmoq — 3 fikr — chaqiriq", daq: 8, kodeks: "nutq",
      goya: "Tinglovchi bitta asosiy fikrni eslab qoladi. Uni oldindan tanlang.",
      matn: [
        "Har qanday nutq uchun formula: 1) Ilmoq — e’tiborni tortadigan savol, raqam yoki qisqa hikoya. 2) Asosiy fikr — bitta gapda. 3) Uchta dalil yoki qism (odamlar 3 ni yaxshi eslaydi). 4) Xulosa va chaqiriq — tinglovchi endi nima qilishi kerak.",
        "Qisqa javoblar uchun PREP formulasi: Pozitsiya («Menimcha, bo‘lib to‘lash xizmatini kengaytirish kerak») — Reason/sabab («chunki mijozlarning 40% shuni so‘rayapti») — Example/misol («o‘tgan oy 12 ta mijoz shu sabab ketdi») — Pozitsiya qaytadan («shuning uchun keyingi oydan boshlaylik»).",
        "Hikoya raqamdan kuchliroq eslab qolinadi. «Mijozlarimiz mamnun» o‘rniga: «Kecha bir mijoz qo‘ng‘iroq qilib, raqami tufayli yangi mijoz topganini aytdi». Bitta aniq hikoya o‘nta umumiy gapdan qimmat.",
        "Oxirgi gap birinchisidek muhim. «Ana shu, rahmat» bilan tugatmang. Asosiy fikrni takrorlang va aniq chaqiriq bilan yakunlang. Keyin pauza va «Rahmat»."
      ],
      qadam: [
        "Nutqingizning asosiy fikrini bitta gapda yozing. Yozolmasangiz — hali tayyor emassiz.",
        "Uchta dalil yoki qism tanlang, ortig‘ini olib tashlang.",
        "Bitta shaxsiy yoki mijoz hikoyasini qo‘shing.",
        "Oxirgi gapni yod oling: xulosa + chaqiriq.",
        "Qisqa javoblarda PREP: pozitsiya, sabab, misol, pozitsiya."
      ],
      vaz: [
        { v: "Jamoaga yangi qoidani tushuntirish kerak.", yomon: "15 daqiqa tartibsiz gapirish, oxirida «xullas shunaqa».", yaxshi: "«Bugundan bitta o‘zgarish (fikr). Uch sabab: … (dalillar). Shuning uchun dushanbadan har kim … (chaqiriq).»" },
        { v: "Investor: «Biznesingiz haqida 1 daqiqada gapiring».", yomon: "Kompaniya tarixidan boshlash.", yaxshi: "Muammo → yechim → raqam → nima so‘rayotganingiz. 4 gap, 60 soniya." }
      ],
      test: [
        { s: "Nutqning birinchi qismi nima bo‘lishi kerak?", v: ["Uzun uzr va kirish", "E’tiborni tortadigan ilmoq", "Barcha raqamlar", "Xulosa"], t: 1, iz: "Birinchi 30 soniya e’tiborni yutadi yoki yo‘qotadi." },
        { s: "PREP formulasida «E» nima?", v: ["Emotsiya", "Misol (example)", "Energiya", "Ehtimol"], t: 1, iz: "Pozitsiya — Sabab — Misol — Pozitsiya." },
        { s: "Nega 3 ta dalil tavsiya etiladi?", v: ["Tasodifan", "Odamlar 3 ni yaxshi eslab qoladi", "Ko‘p bo‘lsa yaxshi", "Bitta yetarli emas, 10 ta ko‘p"], t: 1, iz: "Uchlik — eslab qolish uchun eng qulay tuzilma." },
        { s: "Nutqni qanday tugatish kerak?", v: ["«Ana shu, rahmat»", "Asosiy fikr + aniq chaqiriq, keyin pauza", "Yangi mavzu boshlab", "Uzr so‘rab"], t: 1, iz: "Oxirgi gap eslab qolinadi — uni boy bermang." }
      ],
      vazifa: "Biznesingiz (VIP raqamlar) haqida 60 soniyalik nutq yozing: ilmoq, asosiy fikr, 3 dalil, chaqiriq. Shu yerga yozing.",
      namuna: ["Har bir nutqning asosiy fikrini bitta gapda yoza olaman.", "Nutqni aniq chaqiriq bilan tugataman."] },

    { id: "n3", n: "Tana tili va ovoz", qisqa: "Odamlar avval ko‘radi, keyin eshitadi", daq: 7, kodeks: "nutq",
      goya: "Gap va tana bir xil narsani aytsa — ishonchsiz ham ishonadi.",
      matn: [
        "Turish: oyoqlar elka kengligida, og‘irlik ikki oyoqqa teng, elkalar tushirilgan, ko‘krak ochiq. Chayqalmang va sahnada maqsadsiz yurmang. Harakat bo‘lsa — fikr almashganda bir-ikki qadam.",
        "Qo‘llar: belbog‘dan yuqori va ko‘rinadigan joyda. Cho‘ntak, qo‘l qovushtirish, yuzni ushlash — yopiqlik belgisi. Ochiq kaft ishonchni oshiradi. Raqam aytsangiz, barmoqlar bilan ko‘rsating.",
        "Ko‘z: bitta odamga bitta fikr — gap tugaguncha shu odamga qarang, keyingi fikrda boshqasiga. Qog‘oz yoki ekranga qarab o‘qimang. Shift va polga qarash ishonchni yo‘qotadi.",
        "Ovoz: tezlik — normaldan 20% sekin. Muhim so‘zdan oldin pauza qiling, u «unli tagiga chiziq» vazifasini bajaradi. Gap oxirida ovozni pasaytiring (savol kabi ko‘tarmang) — bu qat’iylik belgisi. «Ee, mm» o‘rniga — jim pauza."
      ],
      qadam: [
        "O‘zingizni 1 daqiqa videoga yozib, ovozsiz ko‘ring: tana nimani aytyapti?",
        "Keyin faqat ovozini eshiting: «ee, mm» nechta? Tezlik qanday?",
        "Gap oxirida ovozni pasaytirishni mashq qiling.",
        "Muhim raqam yoki so‘zdan oldin 1 soniya pauza qiling.",
        "Ko‘z qoidasi: bitta fikr — bitta odam."
      ],
      vaz: [
        { v: "Mijozga narxni aytyapsiz.", yomon: "Ko‘zni olib qochib, savol ohangida: «15 million…?»", yaxshi: "Ko‘zga qarab, xotirjam, gap oxirida ovozni pasaytirib: «Narxi — 15 million.» va pauza." },
        { v: "Taqdimot paytida qo‘llaringizni qayerga qo‘yishni bilmayapsiz.", yomon: "Cho‘ntakka solish yoki ko‘krakda qovushtirish.", yaxshi: "Belbog‘dan yuqorida, kaftlar ochiq, fikrga mos ishora." }
      ],
      test: [
        { s: "Gap oxirida ovoz qanday bo‘lishi kerak (tasdiq gapda)?", v: ["Ko‘tarilishi kerak", "Pasayishi kerak", "Baqirish kerak", "Farqi yo‘q"], t: 1, iz: "Ko‘tarilgan ohang savoldek eshitiladi va ishonchsizlik bildiradi." },
        { s: "«Ee, mm» o‘rniga nima ishlatiladi?", v: ["Tezroq gapirish", "Jim pauza", "Hazil", "«Xullas» so‘zi"], t: 1, iz: "Pauza — kuch belgisi, «ee» — ikkilanish." },
        { s: "Ko‘z bilan aloqa qoidasi?", v: ["Faqat shiftga qarash", "Bitta fikr — bitta odam", "Hech kimga qaramaslik", "Faqat birinchi qatorga"], t: 1, iz: "Bir fikr davomida bitta odamga qarash tabiiy va ishonchli." },
        { s: "Qaysi holat yopiqlik belgisi?", v: ["Ochiq kaft", "Qo‘llarni ko‘krakda qovushtirish", "Elkalar tushirilgan", "To‘g‘ri turish"], t: 1, iz: "Qovushtirilgan qo‘l himoyalanish signalini beradi." }
      ],
      vazifa: "60 soniyalik nutqingizni telefonga videoga yozing. Ko‘rib chiqing va yozing: nechta «ee» bo‘ldi, qo‘llar qayerda edi, tezlik qanday edi, nimani tuzatasiz?",
      namuna: ["Muhim gapni ko‘zga qarab va ovozni pasaytirib tugataman.", "«Ee» o‘rniga jim pauza qilaman."] },

    { id: "n4", n: "Savol-javob va kutilmagan vaziyat", qisqa: "Bilmasang — «aniqlab aytaman»", daq: 7, kodeks: "nutq",
      goya: "Savol-javobda sizning bilimingiz emas, xotirjamligingiz baholanadi.",
      matn: [
        "Savol-javob nutqdan ham muhimroq bo‘lishi mumkin: bu yerda odamlar haqiqiy sizni ko‘radi. Tayyorgarlik: ehtimoliy eng qiyin 5 savolni yozib, javobini oldindan tayyorlang.",
        "Savolga javob formulasi: tinglang (bo‘lmang) → minnatdorlik yoki qaytarish («Yaxshi savol, ya’ni narx haqida so‘rayapsiz») → qisqa javob → kerak bo‘lsa misol. Javob 30–60 soniyadan oshmasin.",
        "Bilmasangiz — bilgandek ko‘rsatmang (kodeksingiz!). «Bu bo‘yicha aniq raqamni hozir ayta olmayman. Aniqlab, ertaga sizga yozaman» — va albatta yozing. Bu obro‘ni oshiradi.",
        "Hujumkor savol: ovozni ko‘tarmang, uning ohangiga emas, mazmuniga javob bering. «Tushunaman, bu muhim masala. Fakt shunday: …» Agar savol savol emas, haqorat bo‘lsa: «Buni alohida muhokama qilishimiz mumkin» — va keyingi savolga o‘ting."
      ],
      qadam: [
        "Har chiqishdan oldin eng qiyin 5 savol va javobini yozing.",
        "Savolni oxirigacha tinglang, keyin 1 soniya pauza.",
        "Javobni 30–60 soniyada tugating.",
        "Bilmasangiz — «aniqlab aytaman» va 24 soat ichida javob bering.",
        "Hujumga ohang bilan emas, fakt bilan javob bering."
      ],
      vaz: [
        { v: "Kimdir hamma oldida: «Sizlar qimmat sotasizlar, bu firibgarlik!»", yomon: "Jahl bilan himoyalanish va uni ayblash.", yaxshi: "«Narx masalasi muhim. Narx raqam turi va hujjat kafolatidan kelib chiqadi. Xohlasangiz, alohida misollar bilan ko‘rsataman.»" },
        { v: "Javobini bilmaydigan texnik savol berildi.", yomon: "Taxmin qilib, ishonchli ohangda noto‘g‘ri javob berish.", yaxshi: "«Aniq ma’lumotni tekshirib, bugun kechgacha sizga yozaman.»" }
      ],
      test: [
        { s: "Javobini bilmagan savolga nima deysiz?", v: ["Taxminiy javob beraman", "Savolni eshitmagandek bo‘laman", "«Aniqlab, sizga aytaman» va va’damni bajaraman", "Mavzuni o‘zgartiraman"], t: 2, iz: "Bilmaganni bilgandek ko‘rsatmaslik — kodeksingiz qoidasi." },
        { s: "Hujumkor savolga qanday javob berasiz?", v: ["Ohangiga mos qattiq javob", "Mazmuniga xotirjam, fakt bilan", "Javob bermay chiqib ketaman", "Hazil bilan kamsitaman"], t: 1, iz: "Ohangga emas, mazmunga javob bering." },
        { s: "Savol-javobga eng yaxshi tayyorgarlik?", v: ["Hech narsa — improvizatsiya", "Eng qiyin 5 savolni yozib, javob tayyorlash", "Savollarga vaqt qoldirmaslik", "Faqat oson savollarni kutish"], t: 1, iz: "Qiyin savollarni oldindan ko‘rgan odam hayron qolmaydi." },
        { s: "Bitta javob qancha davom etgani yaxshi?", v: ["5 daqiqa", "30–60 soniya", "5 soniya", "Cheklov yo‘q"], t: 1, iz: "Qisqa javob ishonchli va hurmatli." }
      ],
      vazifa: "Mijozlar yoki hamkorlar sizga beradigan eng qiyin 5 savolni va har biriga 2–3 gaplik javobingizni yozing.",
      namuna: ["Bilmagan narsamni bilgandek ko‘rsatmayman — aniqlab, 24 soatda javob beraman.", "Hujumkor savolga fakt bilan, xotirjam javob beraman."] },

    { id: "n5", n: "Amaliy chiqish", qisqa: "2 daqiqalik nutq — boshidan oxirigacha", daq: 10, kodeks: "nutq",
      goya: "Notiq kitobdan emas, chiqishlardan tug‘iladi. Har chiqish — bitta qadam.",
      matn: [
        "Endi hammasini birlashtiramiz. Mavzu: «Men nimaga ishonaman va nega» — 2 daqiqa. Bu sizning kodeksingiz asosidagi shaxsiy nutq bo‘ladi va uni har qanday tadbirda, intervyuda yoki jamoa oldida ishlatishingiz mumkin.",
        "Tayyorgarlik rejasi: 1-kun — yozish (ilmoq, asosiy fikr, 3 qism, hikoya, chaqiriq). 2-kun — ovoz chiqarib 3 marta, vaqt o‘lchab. 3-kun — videoga yozish va tahlil. 4-kun — bitta jonli tinglovchi oldida (oila a’zosi, do‘st, xodim).",
        "Tahlil uchun 5 savol: asosiy fikr aniq bo‘ldimi? Boshlanish e’tiborni tortdimi? Pauzalar bo‘ldimi? Ko‘z aloqasi qanday? Oxiri esda qoldimi? Har chiqishdan keyin faqat bitta narsani yaxshilang.",
        "Doimiy rivojlanish: oyiga kamida bitta chiqish (jamoa yig‘ilishi, video, jonli efir). Telegram kanalingiz uchun haftada bitta 1 daqiqalik video — eng yaxshi mashg‘ulot va bir vaqtning o‘zida reklama."
      ],
      qadam: [
        "Nutqni yozing: ilmoq → asosiy fikr → 3 qism → hikoya → chaqiriq.",
        "3 marta ovoz chiqarib, 2 daqiqaga sig‘diring.",
        "Videoga yozing va 5 savol bo‘yicha tahlil qiling.",
        "Bitta jonli tinglovchi oldida aytib bering, fikrini so‘rang.",
        "Har hafta Telegram kanal uchun 1 daqiqalik video yozing."
      ],
      vaz: [
        { v: "Do‘stingizning to‘yida kutilmaganda tilak so‘rashdi.", yomon: "«Men gapira olmayman» yoki 10 daqiqalik chalkash nutq.", yaxshi: "Ilmoq (qisqa xotira) → bitta tilak → stakan ko‘tarish. 60 soniya." },
        { v: "Birinchi videongiz yoqmadi.", yomon: "«Menga bu to‘g‘ri kelmaydi» deb tashlash.", yaxshi: "Faqat bitta narsani yaxshilab, ikkinchisini yozish. 10-video birinchidan ancha yaxshi bo‘ladi." }
      ],
      test: [
        { s: "Chiqishdan keyin eng samarali yaxshilash usuli?", v: ["Hamma xatoni birdaniga tuzatish", "Har safar bitta narsani yaxshilash", "Hech narsani tahlil qilmaslik", "Faqat maqtovni eslash"], t: 1, iz: "Bitta yaxshilanish — doimiy o‘sish." },
        { s: "Tayyorgarlik rejasining to‘g‘ri tartibi?", v: ["Video → yozish → jonli", "Yozish → ovoz chiqarib → video → jonli tinglovchi", "Faqat jonli", "Faqat yozish"], t: 1, iz: "Bosqichma-bosqich — ishonch ham bosqichma-bosqich o‘sadi." },
        { s: "Notiqlikni o‘stirishning eng yaxshi yo‘li?", v: ["Ko‘p kitob o‘qish", "Muntazam chiqish qilish (masalan, haftalik video)", "Faqat kuzatish", "Kutib turish"], t: 1, iz: "Amaliyot — yagona yo‘l." },
        { s: "Kutilmagan tilak/nutq uchun formula?", v: ["Ilmoq → bitta asosiy fikr → yakun", "Uzun tarix", "Faqat hazil", "Rad etish"], t: 0, iz: "Qisqa tuzilma har qanday kutilmagan vaziyatni qutqaradi." }
      ],
      vazifa: "«Men nimaga ishonaman va nega» mavzusida 2 daqiqalik nutqingizni to‘liq yozing. Keyin uni videoga yozib, tahlilingizni shu yerga qo‘shing.",
      namuna: ["Oyiga kamida bitta ommaviy chiqish yoki video qilaman.", "Har chiqishdan keyin bitta narsani yaxshilayman."] }
    ] });

  YOLLAR.push({ id: "ish", n: "Ish va yetakchilik", ik: "brief", rang: "#E0A13A",
    izoh: "Va’da va ishonch, jamoani boshqarish, qaror qabul qilish va mijoz bilan ishlash.",
    darslar: [
    { id: "i1", n: "Va’da va ishonch", qisqa: "Kam va’da, ko‘p natija", daq: 7, kodeks: "ish",
      goya: "Ishonch — biznesning eng qimmat aktivi. U sekin to‘planadi va tez sarflanadi.",
      matn: [
        "Har bir bajarilgan va’da ishonch hisobingizga «depozit», har bir buzilgani — «yechib olish». Bitta buzilgan va’dani qoplash uchun o‘nta bajarilgani kerak bo‘ladi.",
        "Qoida: kam va’da bering, ko‘p bajaring. «Ertaga» o‘rniga «payshanbagacha» deng va chorshanba topshiring. Mijoz kutganidan oldin olgan narsa uni sodiq qiladi.",
        "Bajarolmasangiz — muddatdan OLDIN xabar bering. «Kechirasiz, kechikdi» va «Muddatdan oldin aytaman: bu ish 2 kun kechikadi, sababi …, yangi muddat …» — ikkinchisi ishonchni saqlaydi, hatto oshiradi.",
        "Pulda shaffoflik: narx, shartlar va qo‘shimcha to‘lovlar oldindan aytilsin. Keyin chiqqan «kutilmagan» to‘lov mijozni bir umrga yo‘qotadi. Tez foyda emas, uzoq muddatli ishonch."
      ],
      qadam: [
        "Va’dani faqat yozib qo‘yganingizdan keyin bering (Kun tartibi yoki Maqsad va ishlar).",
        "Muddatni realdan 20% ko‘proq ayting.",
        "Kechikish bo‘lsa — muddatdan oldin xabar: sabab + yangi muddat.",
        "Narx va shartlarni yozma yuboring.",
        "Har hafta tekshiring: kimga nima va’da berdim, bajarildimi?"
      ],
      vaz: [
        { v: "Mijozga raqam hujjatlarini ertaga berishni aytgandingiz, lekin ulgurmayapsiz.", yomon: "Indamay, mijoz o‘zi qo‘ng‘iroq qilguncha kutish.", yaxshi: "Bugun o‘zingiz yozing: «Hujjat 1 kun kechikadi, sababi operator. Payshanba soat 12 da tayyor bo‘ladi.»" },
        { v: "Katta mijoz imkonsiz muddat so‘rayapti.", yomon: "Uni yo‘qotmaslik uchun «bo‘ladi» deyish.", yaxshi: "«Sifatli qilish uchun 3 kun kerak. 2 kunda faqat birinchi qismini bera olaman.»" }
      ],
      test: [
        { s: "«Kam va’da, ko‘p natija» nimani anglatadi?", v: ["Hech qachon va’da bermaslik", "Muddatni zaxira bilan aytib, oldinroq bajarish", "Ko‘p va’da berish", "Faqat og‘zaki va’da"], t: 1, iz: "Kutilgandan oldin bajarish — ishonchni oshiradi." },
        { s: "Va’dani bajarolmasangiz qachon xabar berasiz?", v: ["Muddat o‘tgach", "Muddatdan oldin, sabab va yangi muddat bilan", "Umuman xabar bermayman", "Mijoz so‘raganda"], t: 1, iz: "Oldindan ogohlantirish ishonchni saqlaydi." },
        { s: "Ishonchni yo‘qotishning eng tez yo‘li?", v: ["Narxni oldindan aytish", "Keyin chiqadigan yashirin to‘lov", "Muddatni zaxira bilan aytish", "Yozma kelishuv"], t: 1, iz: "Shaffoflik — kodeksingizning ish bo‘limidagi asosiy qoida." },
        { s: "Va’dalarni nazorat qilishning yaxshi usuli?", v: ["Xotirada saqlash", "Yozib qo‘yish va haftalik tekshirish", "Xodimga topshirish", "Nazorat qilmaslik"], t: 1, iz: "Yozilmagan va’da unutiladi." }
      ],
      vazifa: "Hozir kimlarga qanday va’dalar berganingizni ro‘yxat qiling (kamida 5 ta). Har biri uchun muddat va holatini yozing. Kechikayotganlariga bugun xabar bering.",
      namuna: ["Va’dani faqat yozib qo‘ygach beraman.", "Kechikishni muddatdan oldin, yangi muddat bilan aytaman."] },

    { id: "i2", n: "Jamoani boshqarish", qisqa: "Adolat, aniqlik va namuna", daq: 8, kodeks: "ish",
      goya: "Jamoa sizning gapingizni emas, qilgan ishingizni takrorlaydi.",
      matn: [
        "Yetakchi — birinchi namuna. Siz kechiksangiz, xodim ham kechikadi. Siz mijozga qo‘pol bo‘lsangiz, jamoa ham shunday bo‘ladi. Qoidani avval o‘zingizga qo‘llang.",
        "Aniq topshiriq formulasi: Nima? (natija) — Qachongacha? (muddat) — Qanday sifatda? (namuna) — Kim javobgar? (bitta ism). «Mijozlarga qo‘ng‘iroq qil» emas, «Bugun 17:00 gacha ro‘yxatdagi 20 mijozga qo‘ng‘iroq, natijani jadvalga yoz».",
        "Do‘stona bo‘lish mumkin, lekin mas’uliyat aniq qoladi. Yaqinlik standartni pasaytirmasin: hamma uchun bir xil qoida — bu adolat.",
        "Haftalik 15 daqiqalik yakkama-yakka suhbat: nima yaxshi bo‘ldi, nima qiyin, qanday yordam kerak? Bu muammolarni kichikligida ushlaydi va odamni qadrlanayotganini his qildiradi."
      ],
      qadam: [
        "Har topshiriqni 4 savol bilan bering: nima, qachongacha, qanday sifatda, kim.",
        "Haftada bir marta har xodim bilan 15 daqiqa yakkama-yakka gaplashing.",
        "Yaxshi ishni darhol va aniq maqtang: «Mijozga shunday javob berganing zo‘r bo‘ldi».",
        "Qoidani avval o‘zingiz bajaring.",
        "Bir xil xato uchun hammaga bir xil munosabat."
      ],
      vaz: [
        { v: "Eng yaqin xodimingiz qoidani buzdi.", yomon: "«O‘zimizniki-ku» deb e’tiborsiz qoldirish.", yaxshi: "Boshqalarga qanday bo‘lsa, unga ham: alohida, fakt bilan, adolatli." },
        { v: "Topshiriq noto‘g‘ri bajarildi.", yomon: "«Nega tushunmading?!» deb jahl qilish.", yaxshi: "O‘zingizdan so‘rang: topshiriq aniq edimi? Keyingisini 4 savol bilan bering." }
      ],
      test: [
        { s: "Aniq topshiriqning 4 elementi?", v: ["Nima, qachongacha, qanday sifatda, kim", "Kim, nega, qayerda, qancha", "Faqat nima", "Faqat muddat"], t: 0, iz: "To‘rtta savol tushunmovchilikni yo‘qotadi." },
        { s: "Jamoaga eng kuchli ta’sir nima?", v: ["Uzun nutqlar", "Rahbarning shaxsiy namunasi", "Jarimalar", "Qoida varag‘i"], t: 1, iz: "Jamoa gapni emas, ishni takrorlaydi." },
        { s: "Yaqin xodim qoidani buzsa?", v: ["E’tibor bermaslik", "Hamma uchun bir xil munosabat", "Hamma oldida qattiq urishish", "Ishdan bo‘shatish"], t: 1, iz: "Bir xil qoida — adolat." },
        { s: "Haftalik yakkama-yakka suhbatning foydasi?", v: ["Vaqt yo‘qotish", "Muammolarni erta ushlash va odamni qadrlash", "Nazorat qilish uchun", "Foydasi yo‘q"], t: 1, iz: "Kichik suhbat katta muammoning oldini oladi." }
      ],
      vazifa: "Ertangi 3 ta topshiriqni 4 savol formulasi bilan yozing (nima, qachongacha, qanday sifatda, kim).",
      namuna: ["Har topshiriqni natija, muddat, sifat va javobgar bilan beraman.", "Qoidani avval o‘zim bajaraman."] },

    { id: "i3", n: "Qaror qabul qilish", qisqa: "Hissiyot emas, dalil", daq: 7, kodeks: "ish",
      goya: "Yaxshi qaror — yaxshi natija kafolati emas, lekin yaxshi jarayon uzoq muddatda yutadi.",
      matn: [
        "Hissiyot bilan qabul qilingan qarorning belgilari: shoshilish, «hozir bo‘lmasa kech», bosim, faqat bitta variant. Bunday paytda to‘xtang: «24 soat o‘ylab ko‘raman».",
        "10/10/10 usuli: bu qarordan 10 daqiqadan keyin, 10 oydan keyin va 10 yildan keyin qanday his qilaman? Ko‘p mayda janjallar 10 oyda ahamiyatsiz, ko‘p kichik odatlar esa 10 yilda hal qiluvchi.",
        "Qaytariladigan va qaytarilmaydigan qarorlar: qaytariladigan (yangi reklama sinash) — tez qiling. Qaytarilmaydigan (katta qarz, hamkorlik, xodimni ishdan bo‘shatish) — sekin, dalil bilan, maslahatlashib.",
        "Raqamga qarang: «Umumiy statistika» va «Kredit statistikasi» bo‘limlari shu uchun. «Menimcha bu reklama ishladi» emas — «bu reklamadan 12 ta mijoz, 3 tasi sotib oldi, ROI 2,4»."
      ],
      qadam: [
        "Katta qaror oldidan: kamida 2 ta variant va har birining narxi.",
        "Qaytarilmaydigan qaror — 24 soat va bitta ishonchli maslahatchi.",
        "10/10/10 savolini bering.",
        "Qarorni raqam bilan asoslang (statistika bo‘limlaridan).",
        "Qaror va sababini yozib qo‘ying — 3 oydan keyin natija bilan solishtiring."
      ],
      vaz: [
        { v: "Sotuvchi: «Bu raqamni hozir olmasangiz, ertaga boshqa olib ketadi».", yomon: "Bosim ostida darhol pul o‘tkazish.", yaxshi: "«Hujjatlarini tekshirib, 2 soatda javob beraman.» Bosim — signal." },
        { v: "Jahl bilan xodimni ishdan bo‘shatmoqchisiz.", yomon: "Darhol «ertadan kelma» deyish.", yaxshi: "24 soat, faktlar, suhbat, keyin qaror." }
      ],
      test: [
        { s: "Qaytarilmaydigan qarorni qanday qabul qilish kerak?", v: ["Tez, his bilan", "Sekin, dalil va maslahat bilan", "Tanga tashlab", "Boshqaga topshirib"], t: 1, iz: "Qaytarilmaydigan qaror ehtiyotkorlik talab qiladi." },
        { s: "10/10/10 usuli nima?", v: ["10 ta variantni ko‘rish", "Qaror oqibatini 10 daqiqa, 10 oy, 10 yil kesimida ko‘rish", "10 kishidan so‘rash", "10 soniyada qaror"], t: 1, iz: "Vaqt kesimi hissiyotni mantiqdan ajratadi." },
        { s: "«Hozir olmasangiz kech bo‘ladi» degan bosim nimani bildiradi?", v: ["Darhol olish kerak", "To‘xtab tekshirish kerakligini", "Narx arzon", "Hech narsani"], t: 1, iz: "Sun’iy shoshilinch — manipulyatsiya belgisi." },
        { s: "Qarorni yozib qo‘yishning foydasi?", v: ["Hech qanday", "Keyin natija bilan solishtirib, o‘rganish", "Boshqalarga ko‘rsatish", "Yuridik talab"], t: 1, iz: "Yozilgan qaror tajribaga aylanadi." }
      ],
      vazifa: "Hozir oldingizda turgan bitta muhim qarorni 10/10/10 va «2 variant + narxi» usulida yozib tahlil qiling.",
      namuna: ["Qaytarilmaydigan qarorni 24 soatsiz qabul qilmayman.", "Bosim bilan shoshiltirishsa — to‘xtab tekshiraman."] }
    ] });

  YOLLAR.push({ id: "uy", n: "Uyda va oilada", ik: "home", rang: "#E26D9A",
    izoh: "Ota-ona va yaqinlar bilan muloqot, uyda jahlni boshqarish, uy tartibi va kunlik odatlar.",
    darslar: [
    { id: "u1", n: "Oila bilan muloqot", qisqa: "Mehr — zaiflik emas", daq: 7, kodeks: "oila",
      goya: "Ko‘pchilik begonaga eng yaxshi, yaqiniga eng charchagan holatini ko‘rsatadi. Buni teskari qiling.",
      matn: [
        "Kun bo‘yi mijoz, xodim va hamkorga xushmuomala bo‘lib, uyga kuch qolmay kelamiz va eng qimmat odamlarga eng qisqa javobni beramiz. Oila bizning «qoldiq energiya»imizga loyiq emas.",
        "Ota-ona bilan: ularning mehnatini so‘z bilan ayting («Rahmat, siz uchun…»). Ular maslahat berganda — tinglang, minnatdorlik bildiring, qarorni esa xotirjam o‘zingiz qabul qiling: «Fikringiz uchun rahmat, o‘ylab ko‘raman». Hurmat va mustaqillik birga yashaydi.",
        "Mehr ko‘rsatish — kuch belgisi. Kuniga bitta iliq so‘z, haftada bitta birga vaqt (telefonsiz), bayram va muhim kunlarni eslash — munosabatning poydevori.",
        "Oila muammosi oila ichida qoladi. Do‘stlarga, ijtimoiy tarmoqqa olib chiqilgan har bir gap qaytib kelmaydi."
      ],
      qadam: [
        "Uyga kirishdan oldin 1 daqiqa mashinada/eshik oldida to‘xtab, ish rejimini o‘chiring.",
        "Har kuni oilaning bir a’zosiga bitta iliq so‘z yoki minnatdorlik ayting.",
        "Kechki ovqat — telefonsiz.",
        "Haftada bir marta ota-onangizga qo‘ng‘iroq yoki tashrif (Kun tartibiga yozing).",
        "Maslahatga: «Rahmat, o‘ylab ko‘raman» — bahs emas."
      ],
      vaz: [
        { v: "Charchab kelgansiz, onangiz kuni haqida gapira boshladi.", yomon: "Telefonga qarab «hm» deyish yoki «keyin, charchaganman».", yaxshi: "«10 daqiqa yuvinib olay, keyin choy ichib, hammasini eshitaman» — va eshitish." },
        { v: "Otangiz biznes qaroringizga qarshi.", yomon: "Bahslashib, ovozni ko‘tarish.", yaxshi: "Fikrini tinglash, rahmat aytish, dalillaringizni xotirjam ko‘rsatish; qaror — sizning mas’uliyatingiz." }
      ],
      test: [
        { s: "Ota-ona maslahatiga to‘g‘ri munosabat?", v: ["Bahslashish", "Tinglash, rahmat aytish, qarorni mas’uliyat bilan o‘zi qabul qilish", "E’tiborsiz qoldirish", "Har doim ko‘r-ko‘rona bajarish"], t: 1, iz: "Hurmat va mustaqil qaror birga bo‘la oladi." },
        { s: "Oilaviy muammo haqida kodeks nima deydi?", v: ["Do‘stlar bilan maslahatlashish", "Begonalarga tarqatmaslik", "Ijtimoiy tarmoqqa yozish", "Hammaga aytish"], t: 1, iz: "Oila muammosi oila ichida qoladi." },
        { s: "Uyga «ish rejimi»ni olib kirmaslik uchun?", v: ["Uyga kirishdan oldin 1 daqiqa to‘xtash", "Uyda ham ishlash", "Telefonni uyda ham qo‘ldan qo‘ymaslik", "Kech kelish"], t: 0, iz: "Kichik «o‘tish marosimi» rejimni almashtiradi." },
        { s: "Mehr ko‘rsatish haqida qaysi gap to‘g‘ri?", v: ["Zaiflik belgisi", "Kuch belgisi va munosabat poydevori", "Faqat bayramda kerak", "Erkaklarga kerak emas"], t: 1, iz: "Kodeksingiz: mehrni zaiflik deb bilmayman." }
      ],
      vazifa: "Bu hafta oila a’zolaringizning har biriga alohida bitta iliq so‘z yoki yordam qiling. Kimga nima qildingiz va qanday javob bo‘ldi — yozing.",
      namuna: ["Kechki ovqatda telefonni qo‘lga olmayman.", "Har hafta ota-onamni ko‘raman yoki qo‘ng‘iroq qilaman."] },

    { id: "u2", n: "Uyda jahlni boshqarish", qisqa: "Eng yaqinga eng yumshoq so‘z", daq: 7, kodeks: "oila",
      goya: "Jahl paytida aytilgan so‘z qaytib olinmaydi — u yaqinning qalbida yillab qoladi.",
      matn: [
        "Uydagi janjallarning ko‘pi muammo haqida emas, ohang haqida: «nima deding» emas, «qanday deding». Bir xil gapni xotirjam aytsangiz — suhbat, baqirib aytsangiz — janjal.",
        "«Men» gaplari: «Sen hech qachon yordam bermaysan» o‘rniga «Men charchaganimda yordam kerak bo‘ladi, ertalab idishlarni sen yuvsang bo‘ladimi?». «Men» gapi his-tuyg‘u va iltimos, «sen» gapi — ayblov.",
        "Tanaffus qoidasi: jahl kuchayganda «Men hozir jahldaman, 20 daqiqadan keyin gaplashamiz» deb chiqib turing — va albatta qaytib gaplashing. Bu qochish emas, munosabatni himoya qilish.",
        "Kechirim so‘rash — kattalik. «Kechir, qattiq gapirdim. Aslida men … demoqchi edim» — oilani mustahkamlaydigan eng kuchli gap."
      ],
      qadam: [
        "«Sen doim/hech qachon» o‘rniga «Men … his qilyapman, … qilsak bo‘ladimi?»",
        "Jahl kuchaysa — 20 daqiqa tanaffus va qaytib gaplashish.",
        "Bolalar yoki ota-ona oldida janjal qilmaslik.",
        "Qattiq gapirgan bo‘lsangiz — o‘sha kuni kechirim so‘rash.",
        "Uyda bitta kelishilgan «stop so‘z» — ikkalangiz ham to‘xtaysiz."
      ],
      vaz: [
        { v: "Uyda kelishilgan ish yana bajarilmagan.", yomon: "«Sen hech qachon hech narsa qilmaysan!»", yaxshi: "«Bu ish qilinmagani meni xafa qildi. Qaysi kun qilishni aniq kelishib olaylik.»" },
        { v: "Bahs qizib ketdi, ovozlar ko‘tarildi.", yomon: "Oxirigacha yutish uchun baqirish.", yaxshi: "«To‘xtaylik. 20 daqiqadan keyin xotirjam gaplashamiz.» — va qaytib gaplashish." }
      ],
      test: [
        { s: "«Men» gapiga misol qaysi?", v: ["Sen doim kech qolasan", "Men kutganimda xavotir olaman, kechiksang yozib qo‘ysang", "Sen hech narsani tushunmaysan", "Senga ishonib bo‘lmaydi"], t: 1, iz: "«Men» gapi — his-tuyg‘u + iltimos." },
        { s: "Tanaffus qoidasining sharti?", v: ["Chiqib ketib, qaytib gaplashmaslik", "Muayyan vaqtdan keyin albatta qaytib gaplashish", "Bir hafta gaplashmaslik", "Eshikni qarsillatib yopish"], t: 1, iz: "Qaytib gaplashmasa — bu qochish bo‘ladi." },
        { s: "Uydagi janjallarning ko‘p sababi?", v: ["Mazmun", "Ohang va gapirish uslubi", "Pul", "Ob-havo"], t: 1, iz: "«Qanday deding» ko‘pincha «nima deding»dan muhimroq." },
        { s: "Qattiq gapirib qo‘ysangiz?", v: ["Kutish, o‘zi unutadi", "O‘sha kuni kechirim so‘rash", "Aybni unga ag‘darish", "Sovg‘a olib kelish yetarli"], t: 1, iz: "Kechirim — kattalik belgisi." }
      ],
      vazifa: "Uyda tez-tez takrorlanadigan bitta tortishuv mavzusini yozing va uni «Men» gapi bilan qanday aytishingizni tayyorlang.",
      namuna: ["Uyda «sen doim» deb ayblamayman — «men» gapi bilan so‘rayman.", "Qattiq gapirsam, o‘sha kuni kechirim so‘rayman."] },

    { id: "u3", n: "Uy tartibi va kunlik odatlar", qisqa: "Ertalab va kechqurun — kunning qulfi", daq: 7, kodeks: "intizom",
      goya: "Kunni ertalab boshqarsangiz, kun sizni boshqarmaydi.",
      matn: [
        "Ertalabki birinchi soat — butun kunning ohangi. Telefon bilan boshlangan tong — boshqalarning rejasi bilan boshlangan tong. O‘zingizning rejangiz bilan boshlang.",
        "Ertalabki tartib (30–45 daqiqa): suv → harakat (10–20 daqiqa) → yuvinish va ozoda kiyinish → 5 daqiqa kun rejasini ko‘rish (Kun tartibi) → «Bugungi qoida»ni o‘qish. Telefon xabarlari — shundan keyin.",
        "Kechki tartib: 5 daqiqa kun xulosasi → ertangi 3 asosiy ish → ertangi kiyim va narsalarni tayyorlash → uxlashdan 30–60 daqiqa oldin ekran yo‘q → har kuni bir vaqtda uxlash.",
        "Uyda o‘z mas’uliyatingiz: o‘z narsangizni joyiga qo‘yish, va’da qilingan uy ishini bajarish. Tartibli uy — tartibli fikr. Bu kodeksingizdagi «uyda o‘z mas’uliyatimni bajaraman» qoidasining kundalik ko‘rinishi."
      ],
      qadam: [
        "Ertalabki tartibni Kun tartibida blok qilib qo‘ying (masalan 07:00–07:45).",
        "Telefonni yotoqxonadan tashqarida zaryadlang.",
        "Kechki 5 daqiqa: xulosa + ertangi 3 ish.",
        "Har kuni bir vaqtda turish (dam olish kunlari ham ±1 soat).",
        "Uyda o‘zingizga 1 doimiy mas’uliyat oling."
      ],
      vaz: [
        { v: "Uyg‘onib darhol telefonni olib, 40 daqiqa xabarlarni o‘qidingiz.", yomon: "Shoshib, kechikib, asabiy kun boshlash.", yaxshi: "Telefon boshqa xonada; avval suv, harakat, reja — xabarlar 30 daqiqadan keyin." },
        { v: "Kechqurun soat 1 gacha video ko‘rdingiz.", yomon: "Ertalab charchab, ertangi kunni ham yo‘qotish.", yaxshi: "Kechki tartib: 23:00 dan keyin ekran yo‘q, kitob yoki xulosa." }
      ],
      test: [
        { s: "Ertalab birinchi bo‘lib nima qilish tavsiya etiladi?", v: ["Xabarlarni o‘qish", "O‘z tartibingiz: suv, harakat, reja", "Yangiliklarni ko‘rish", "Ijtimoiy tarmoq"], t: 1, iz: "Kunni o‘z rejangiz bilan boshlang." },
        { s: "Uxlashdan oldin ekran haqida tavsiya?", v: ["Ekran uyquga yordam beradi", "30–60 daqiqa oldin ekranni to‘xtatish", "Farqi yo‘q", "Faqat yorug‘likni pasaytirish yetarli"], t: 1, iz: "Ekran uyqu sifatini pasaytiradi." },
        { s: "Telefonni qayerda zaryadlash yaxshi?", v: ["Yostiq yonida", "Yotoqxonadan tashqarida", "Qo‘lda", "Farqi yo‘q"], t: 1, iz: "Tashqarida bo‘lsa, ertalab birinchi ish telefon bo‘lmaydi." },
        { s: "Kechki tartibning qismi qaysi?", v: ["Ertangi 3 asosiy ishni yozish", "Kech ovqat va video", "Ish xabarlariga javob", "Hech narsa"], t: 0, iz: "Kechki 5 daqiqa ertangi kunni yengillashtiradi." }
      ],
      vazifa: "O‘zingizning ertalabki va kechki tartibingizni qadamma-qadam yozing va Kun tartibida blok qilib qo‘ying.",
      namuna: ["Ertalabki birinchi 30 daqiqa telefonsiz.", "Uxlashdan 1 soat oldin ekranni o‘chiraman."] }
    ] });

  YOLLAR.push({ id: "jamiyat", n: "Jamiyat va munosabatlar", ik: "users", rang: "#2FA4D8",
    izoh: "Ko‘chada o‘zini tutish, ayollar bilan hurmatli munosabat, do‘stlik va masofa.",
    darslar: [
    { id: "j1", n: "Jamoat joylarida va provokatsiya", qisqa: "Vazminlik — kuch", daq: 6, kodeks: "kocha",
      goya: "Ko‘chada g‘alaba — janjalda yutish emas, janjalga kirmaslik.",
      matn: [
        "Begonalar sizni bir necha soniyada baholaydi: yurish, ovoz, odob. Xotirjam, tartibli va odobli odamga odamlar o‘z-o‘zidan hurmat bilan qaraydi.",
        "Provokatsiya (yo‘lda qo‘pol haydovchi, navbatda turtgan odam, ko‘chadagi tortishuv) — sizni o‘z o‘yiniga tortish urinishi. Javob qaytarsangiz — u yutdi. Ko‘p hollarda eng yaxshi javob: e’tiborsizlik yoki bitta xotirjam gap.",
        "Xavfsizlik birinchi: yordam berish — fazilat, lekin o‘zingizni xavf ostiga qo‘ymang. Kerak bo‘lsa — 102, 103 ga qo‘ng‘iroq, boshqalarni yordamga chaqirish.",
        "Jamoat tartibi — o‘z-o‘zini hurmat: navbat, yo‘l qoidasi, chiqindini qutiga tashlash. Hech kim ko‘rmaganda ham."
      ],
      qadam: [
        "Yo‘lda kimdir qo‘pollik qilsa — signal chalmang, yo‘l bering.",
        "Ko‘chadagi bahsga: «Sizga omad» va chiqib ketish.",
        "Jamoat joyida ovozingizni pasaytiring, telefonni karnaysiz ishlating.",
        "Hech kim ko‘rmaganda ham qoidaga rioya qiling.",
        "Xavfli vaziyatda — avval xavfsizlik, keyin yordam."
      ],
      vaz: [
        { v: "Haydovchi sizni kesib o‘tib, so‘kindi.", yomon: "Quvib borib, to‘xtatib, janjal qilish.", yaxshi: "Masofani oshirish va yo‘lda davom etish. Kuningizni u odamga bermang." },
        { v: "Navbatda kimdir oldingizga o‘tib oldi.", yomon: "Baqirish yoki indamay ichdan qaynash.", yaxshi: "Xotirjam: «Kechirasiz, navbat shu yerdan boshlanadi.»" }
      ],
      test: [
        { s: "Provokatsiyaga eng yaxshi javob ko‘pincha?", v: ["Qattiqroq javob", "E’tiborsizlik yoki bitta xotirjam gap", "Kuch ishlatish", "Videoga olib tarqatish"], t: 1, iz: "Javob qaytarish — provokatorning maqsadi." },
        { s: "Ko‘chada yordam berish haqida to‘g‘ri gap?", v: ["Har qanday holatda aralashish", "Yordam berish, lekin o‘z xavfsizligini ham hisobga olish", "Hech qachon aralashmaslik", "Faqat tanishlarga"], t: 1, iz: "Kodeks: yordam beraman, lekin xavfsizlikni hisobga olaman." },
        { s: "Jamoat tartibi kim uchun?", v: ["Faqat nazorat bo‘lganda", "Hech kim ko‘rmaganda ham — o‘zini hurmat", "Faqat chet elda", "Faqat bolalar uchun"], t: 1, iz: "Haqiqiy tarbiya — hech kim ko‘rmaganda." },
        { s: "Yo‘lda qo‘pol haydovchiga?", v: ["Quvib yetish", "Masofani oshirib, davom etish", "Signal bilan javob", "Oldiga chiqib to‘xtash"], t: 1, iz: "Kuningizni begonaning jahliga bermang." }
      ],
      vazifa: "Oxirgi marta ko‘chada yoki jamoat joyida jahlingiz chiqqan vaziyatni yozing va endi qanday harakat qilishingizni belgilang.",
      namuna: ["Yo‘ldagi qo‘pollikka javob qaytarmayman — masofani oshiraman.", "Hech kim ko‘rmaganda ham jamoat tartibiga rioya qilaman."] },

    { id: "j2", n: "Ayollar bilan hurmatli munosabat", qisqa: "Qadr bilan, bosimsiz", daq: 8, kodeks: "ayol",
      goya: "Eng jozibali sifat — o‘ziga hurmat va boshqaga hurmat birga bo‘lgan xotirjamlik.",
      matn: [
        "Har bir ayol va qiz — avvalo inson. Uning fikri, tanlovi va chegarasi siznikidek muhim. Hurmat — munosabatning boshlanishi, uning «mukofoti» emas.",
        "Maqtanish ishonchsizlik belgisi. Pul, mashina, tanishlar bilan taassurot qoldirishga uringan odam — o‘zi yetarli emasligini his qiladi. Qiziqarli suhbat, tinglash va hazil — maqtanishdan ko‘ra kuchliroq.",
        "«Yo‘q» — yo‘q. Rad javobidan keyin qayta-qayta yozish, kutib turish, bosim — hurmatsizlik va qo‘rquv uyg‘otadi. Xotirjam qabul qiling: «Tushundim, omad sizga.» Bu sizning qadringizni oshiradi.",
        "Munosabatda: ochiq muloqot, sadoqat, ishonch. Rashk bilan telefonini tekshirish, kim bilan gaplashishini nazorat qilish — munosabatni emas, qo‘rquvni boshqarish. Va o‘zingizga nisbatan manipulyatsiya yoki yolg‘onga ham yo‘l qo‘ymang."
      ],
      qadam: [
        "Suhbatda savol bering va tinglang — o‘zingiz haqingizda gapirish 40% dan oshmasin.",
        "Imkoniyatlaringiz bilan maqtanmang — ular kerak bo‘lsa o‘zi ko‘rinadi.",
        "Rad javobini bir marta va xotirjam qabul qiling.",
        "Hissingizni ochiq ayting, lekin javobni majburlamang.",
        "Shubha bo‘lsa — nazorat emas, ochiq suhbat."
      ],
      vaz: [
        { v: "Taklifingizga muloyim rad javobi berildi.", yomon: "Ko‘p xabar yozish, «nega?», bosim.", yaxshi: "«Tushundim, rahmat. Omad sizga.» — va hurmat bilan to‘xtash." },
        { v: "Ichingizda rashk paydo bo‘ldi.", yomon: "Telefonini tekshirish, so‘roq qilish.", yaxshi: "Xotirjam: «Menda shunday his paydo bo‘ldi, gaplashib olsak bo‘ladimi?»" }
      ],
      test: [
        { s: "Rad javobiga to‘g‘ri munosabat?", v: ["Qayta-qayta urinish", "Xotirjam qabul qilish va bezovta qilmaslik", "Xafa bo‘lib, qo‘pol gapirish", "Boshqalar orqali bosim"], t: 1, iz: "Kodeks: rad javobini hurmat qilaman." },
        { s: "Maqtanish nimani bildiradi?", v: ["Ishonch", "Ko‘pincha ichki ishonchsizlikni", "Muvaffaqiyat", "Odob"], t: 1, iz: "Ishonchli odam o‘zini isbotlashga muhtoj emas." },
        { s: "Rashk paydo bo‘lsa?", v: ["Telefonini tekshirish", "Ochiq, xotirjam suhbat", "Nazoratni kuchaytirish", "Jim yurib, xafa bo‘lish"], t: 1, iz: "Nazorat emas — ochiq muloqot." },
        { s: "Munosabatda o‘zingizga nisbatan nimaga yo‘l qo‘ymaysiz?", v: ["Ochiq muloqotga", "Manipulyatsiya va yolg‘onga", "Hurmatga", "Fikr bildirishga"], t: 1, iz: "Hurmat ikki tomonlama." }
      ],
      vazifa: "Munosabatlarda (hozirgi yoki kelajakdagi) siz uchun 3 ta «bo‘lishi shart» va 3 ta «qabul qilmayman» qoidasini yozing.",
      namuna: ["Rad javobini bir marta va hurmat bilan qabul qilaman.", "Shubhani nazorat bilan emas, ochiq suhbat bilan hal qilaman."] },

    { id: "j3", n: "Do‘stlik va masofa", qisqa: "Kim bilan yursang — shu bo‘lasan", daq: 7, kodeks: "dost",
      goya: "Siz eng ko‘p vaqt o‘tkazadigan 5 odamning o‘rtachasisiz.",
      matn: [
        "Atrofingiz kelajagingizni belgilaydi: maqsadli odamlar orasida maqsad tabiiy bo‘ladi, shikoyatchilar orasida — shikoyat. Do‘stlarni yaxshi va yomon deb emas, «meni o‘stiradimi yoki pastga tortadimi?» deb baholang.",
        "Sodiqlik — har narsani qo‘llab-quvvatlash emas. Haqiqiy do‘st noto‘g‘ri ishda «to‘xta» deydi. «Do‘stim, bu noto‘g‘ri. Seni qo‘llayman, lekin bu ishingni emas.»",
        "Qarz — do‘stlikning eng katta sinovi. Qoida: faqat qaytmasa ham hayotingiz o‘zgarmaydigan summani bering; summa va muddat yozma; katta summada «bera olmayman» deyish do‘stlikni saqlaydi.",
        "Faqat manfaat uchun eslaydiganlar (faqat ish tushganda qo‘ng‘iroq) — tanish, do‘st emas. Ular bilan xushmuomala, lekin masofada bo‘ling. Vaqtingizni sizni ham eslaydiganlarga bering."
      ],
      qadam: [
        "Eng ko‘p vaqt o‘tkazadigan 5 odamni yozing: har biri sizni o‘stiradimi?",
        "O‘stiradigan odamlar bilan vaqtni ko‘paytiring (oyiga bir uchrashuv).",
        "Qarz bersangiz — summa va muddat yozma.",
        "Do‘stingizning yutug‘ini birinchi bo‘lib tabriklang.",
        "Do‘stni boshqalar oldida himoya qiling, xatosini esa alohida ayting."
      ],
      vaz: [
        { v: "Do‘stingiz noqonuniy «oson pul» ishiga sizni chaqiryapti.", yomon: "«Do‘stlik uchun» qo‘shilish.", yaxshi: "«Men bunga kirmayman va senga ham maslahat bermayman. Halol ishda doim yoningdaman.»" },
        { v: "Tanish faqat qarz kerak bo‘lganda qo‘ng‘iroq qiladi.", yomon: "Har safar uyalib berish.", yaxshi: "Xushmuomala rad: «Hozir moliyaviy rejam bunga imkon bermaydi.»" }
      ],
      test: [
        { s: "Do‘stni baholashning yaxshi mezoni?", v: ["Boyligi", "Meni o‘stiradimi yoki pastga tortadimi", "Mashhurligi", "Ko‘p hazil qilishi"], t: 1, iz: "Atrof kelajakni belgilaydi." },
        { s: "Haqiqiy sodiqlik nima?", v: ["Har qanday ishini qo‘llash", "Noto‘g‘ri ishda «to‘xta» deyish", "Doim rozi bo‘lish", "Uning dushmanlarini dushman deb bilish"], t: 1, iz: "Kodeks: sodiqman, lekin noto‘g‘ri ishini qo‘llamayman." },
        { s: "Do‘stga qarz berish qoidasi?", v: ["Har qancha so‘rasa", "Qaytmasa ham hayotim o‘zgarmaydigan summa, yozma muddat bilan", "Hech qachon", "Foiz bilan"], t: 1, iz: "Aniq kelishuv do‘stlikni saqlaydi." },
        { s: "Faqat manfaat uchun eslaydiganlarga?", v: ["Hammasini qilib berish", "Xushmuomala, lekin masofa", "Qo‘pol javob", "Hamma oldida fosh qilish"], t: 1, iz: "Vaqtingizni sizni ham eslaydiganlarga bering." }
      ],
      vazifa: "Eng ko‘p vaqt o‘tkazadigan 5 odamingizni yozing va har birining yoniga: «o‘stiradi / neytral / pastga tortadi». Bu oy kimga ko‘proq vaqt ajratasiz?",
      namuna: ["Qarzni faqat yozma va qaytmasa ham hayotim o‘zgarmaydigan summada beraman.", "Do‘stimning xatosini yolg‘iz aytaman, boshqalar oldida himoya qilaman."] }
    ] });

  YOLLAR.push({ id: "pul", n: "Pul va moliyaviy intizom", ik: "wallet", rang: "#3FA7A0",
    izoh: "Daromad taqsimoti, jamg‘arma, qarz qoidalari va pul bilan obro‘.",
    darslar: [
    { id: "pl1", n: "Pul tizimi", qisqa: "Avval o‘zingga to‘la", daq: 8, kodeks: "pul",
      goya: "Boylik qancha topganingizdan emas, qancha saqlab qolganingizdan quriladi.",
      matn: [
        "«Avval o‘zingga to‘la»: daromad kelishi bilan birinchi bo‘lib uning 10–20% ini alohida hisobga o‘tkazing — keyin xarajat qiling. Qolganidan saqlashga urinish ishlamaydi: «qolgan» hech qachon qolmaydi.",
        "Shaxsiy va biznes pulini ajrating. Biznes kassasidan shaxsiy xarajat — biznesning haqiqiy holatini ko‘rmaslikning eng tez yo‘li. O‘zingizga belgilangan «maosh» yozing (Umumiy statistikada kategoriya bilan).",
        "Xavfsizlik yostig‘i: kamida 3–6 oylik xarajatingizga teng zaxira. U bo‘lmasa, har qanday kutilmagan holat qarzga olib keladi va qarz qaror erkinligini yo‘qotadi.",
        "Kayfiyat xaridi: 24 soat qoidasi. Rejada bo‘lmagan katta xarid — bir kun kuting. Ertasi kuni ham kerak bo‘lsa — oling. Ko‘pincha kerak bo‘lmaydi."
      ],
      qadam: [
        "Har kirimdan 10–20% ni darhol jamg‘arma hisobiga o‘tkazing.",
        "Shaxsiy va biznes hisobini ajrating, o‘zingizga oylik belgilang.",
        "3–6 oylik zaxira maqsadini qo‘ying (Maqsad va ishlarga).",
        "Rejada yo‘q katta xarid — 24 soat kutish.",
        "Har oy oxirida: kirim, chiqim, jamg‘arma — 10 daqiqalik tahlil."
      ],
      vaz: [
        { v: "Oy yaxshi o‘tdi, katta foyda keldi.", yomon: "Darhol yangi telefon, kiyim, ziyofat.", yaxshi: "Avval 20% jamg‘armaga, keyin rejaga ko‘ra xarajat va bitta kichik mukofot." },
        { v: "Biznes kassasidan shaxsiy xarajat qilyapsiz.", yomon: "Hisobsiz olib, oy oxirida «pul qayerga ketdi?» deyish.", yaxshi: "Belgilangan oylik va har chiqimni kategoriya bilan yozish." }
      ],
      test: [
        { s: "«Avval o‘zingga to‘la» nimani anglatadi?", v: ["Avval o‘zingizga qimmat narsa olish", "Daromaddan birinchi bo‘lib jamg‘armaga ajratish", "Maoshni oldindan olish", "Qarzni kechiktirish"], t: 1, iz: "Jamg‘arma — birinchi «xarajat»." },
        { s: "Xavfsizlik yostig‘i qancha bo‘lishi tavsiya etiladi?", v: ["1 haftalik", "3–6 oylik xarajat", "1 yillik daromad", "Kerak emas"], t: 1, iz: "Zaxira — qaror erkinligi." },
        { s: "Rejada yo‘q katta xaridga qoida?", v: ["Darhol olish", "24 soat kutish", "Qarzga olish", "Do‘stdan so‘rash"], t: 1, iz: "Kayfiyat o‘tadi — ehtiyoj qoladi yoki yo‘qoladi." },
        { s: "Biznes va shaxsiy pul haqida to‘g‘ri gap?", v: ["Bir hamyon qulay", "Ajratish va o‘zingizga oylik belgilash", "Faqat naqd ishlatish", "Farqi yo‘q"], t: 1, iz: "Ajratilmagan pul haqiqiy holatni yashiradi." }
      ],
      vazifa: "O‘tgan oy daromadingizning qancha foizi jamg‘armaga ketdi? Endi har oy qancha foiz ajratishingizni va zaxira maqsadingizni (summa + muddat) yozing.",
      namuna: ["Har kirimning 15% ini birinchi bo‘lib jamg‘armaga o‘tkazaman.", "Rejada yo‘q katta xaridni 24 soat kutaman."] },

    { id: "pl2", n: "Pul va obro‘", qisqa: "Ko‘rsatish emas, qurish", daq: 6, kodeks: "pul",
      goya: "Haqiqiy boylik ko‘zga ko‘rinmaydi — u hisobda, bilimda va obro‘da.",
      matn: [
        "Pulni ko‘rsatish — uni sarflash. Qimmat narsa bilan taassurot qoldirishga urinish ko‘pincha boylikning emas, qarzning belgisi. Kodeks: pulim borligi uchun o‘zimni ko‘rsatmayman.",
        "Daromad — shaxsiy ma’lumot. Uni hammaga aytish hasad, qarz so‘rovlari va keraksiz e’tibor keltiradi. «Ishlar yaxshi, shukur» — yetarli javob.",
        "Hissiyot bilan qarz: do‘st yig‘lab so‘radi, uyaldingiz, berdingiz — va do‘stni ham, pulni ham yo‘qotdingiz. Qaror qoidasi: summa, muddat, yozma, va «qaytmasa-chi?» savoliga javob.",
        "Pul topishning chegarasi bor: vijdon va obro‘. Bir martalik nohalol foyda yillar davomida qurilgan nomni yo‘q qiladi. Biznesingizda (raqamlar, kredit) halol hujjat va shaffof narx — eng uzoq muddatli reklama."
      ],
      qadam: [
        "Daromad haqidagi savolga tayyor javob: «Ishlar yaxshi, shukur.»",
        "Qarz so‘rovi — darhol javob bermang: «Ertaga aytaman.»",
        "Har bir pul kelishuvini yozma qiling.",
        "Odamlarga ularning puliga qarab munosabat bildirmang.",
        "Foyda uchun hujjat yoki narxda aldashga «yo‘q»."
      ],
      vaz: [
        { v: "Davrada hamma daromadini aytyapti, sizdan ham so‘rashdi.", yomon: "Oshirib aytish yoki aniq raqam aytish.", yaxshi: "«Ishlar yaxshi, shukur. O‘zingizda qalay?»" },
        { v: "Qarindosh katta summa qarz so‘radi.", yomon: "Uyalib, hissiyot bilan darhol berish.", yaxshi: "«O‘ylab, ertaga aytaman.» Keyin hisob-kitob bilan qaror." }
      ],
      test: [
        { s: "Daromad haqida so‘rashsa?", v: ["Aniq raqamni aytaman", "Oshirib aytaman", "«Ishlar yaxshi, shukur»", "Xafa bo‘laman"], t: 2, iz: "Daromad — shaxsiy ma’lumot." },
        { s: "Qarz so‘rovida birinchi qadam?", v: ["Darhol berish", "Qaror uchun vaqt olish", "Darhol rad etish", "Foiz so‘rash"], t: 1, iz: "Hissiyot bilan emas, o‘ylab qaror." },
        { s: "Biznesdagi eng uzoq muddatli reklama?", v: ["Qimmat ofis", "Halollik va shaffof narx", "Katta mashina", "Ko‘p va’da"], t: 1, iz: "Obro‘ — eng qimmat aktiv." },
        { s: "Odamlarga munosabat nimaga qarab bo‘lmasligi kerak?", v: ["Xulqiga", "Puli va mavqeiga", "Va’dasiga", "Odobiga"], t: 1, iz: "Kodeks: boylik yoki kambag‘allikka qarab baholamayman." }
      ],
      vazifa: "Qarz so‘ralganda qo‘llaydigan shaxsiy qoidangizni yozing: qanday summagacha, qanday shartda, qanday holatda «yo‘q» deysiz.",
      namuna: ["Daromadimni oila doirasida qoldiraman.", "Qarz so‘rovida javobni ertaga beraman."] }
    ] });

  YOLLAR.push({ id: "salomatlik", n: "Sog‘liq, energiya va ko‘rinish", ik: "bolt", rang: "#F04E5E",
    izoh: "Uyqu, harakat, energiya; tashqi ko‘rinish va doimiy o‘rganish.",
    darslar: [
    { id: "s1", n: "Uyqu, harakat, energiya", qisqa: "Tana — biznesning dvigateli", daq: 7, kodeks: "salomatlik",
      goya: "Sog‘liqni qarzga olib ishlasangiz, keyin foizi bilan qaytarasiz.",
      matn: [
        "Uyqu — eng arzon samaradorlik dori. 7–8 soat uxlagan odam yaxshiroq qaror qabul qiladi, kamroq jahl qiladi va tezroq o‘rganadi. 5 soat uxlab ishlash — mast holda ishlashga o‘xshaydi.",
        "Harakat: haftada kamida 150 daqiqa (kuniga ~20–30 daqiqa) — piyoda yurish, zal, futbol. Ish orasida har 60–90 daqiqada 5 daqiqa turib yurish. Sport kayfiyatni ko‘taradi — buni Kun tartibidagi statistikangiz ham ko‘rsatadi.",
        "Energiya boshqaruvi: eng muhim ishni energiya cho‘qqisiga, mayda ishlarni pastki nuqtaga qo‘ying. Og‘ir tushlikdan keyin muhim uchrashuv qo‘ymang.",
        "Oddiy asoslar: suv (kuniga ~2 litr), kam shakar, uyqudan 3 soat oldin og‘ir ovqat yo‘q, yiliga bir marta tibbiy ko‘rik. Bular zerikarli, lekin ishlaydi."
      ],
      qadam: [
        "Uyqu vaqtini Kun tartibiga yozing va himoya qiling.",
        "Haftada 3 ta sport bloki (har biri 30–60 daqiqa).",
        "Har 90 daqiqa ishdan keyin 5 daqiqa yurish.",
        "«2 litr suv» odatini belgilab boring.",
        "Bu yil tibbiy ko‘rik sanasini belgilang."
      ],
      vaz: [
        { v: "Ish ko‘p, sport blokini o‘tkazib yubormoqchisiz.", yomon: "«Bu hafta vaqt yo‘q» — uchinchi hafta ketma-ket.", yaxshi: "Qisqartiring, lekin bekor qilmang: 60 o‘rniga 20 daqiqa. Zanjir uzilmasin." },
        { v: "Kechasi 2 gacha ishladingiz, ertalab muhim uchrashuv.", yomon: "Qahva bilan «tortib» ketish va asabiy uchrashuv.", yaxshi: "Muhim kun oldidan — erta uxlash. Ish ertalab tetik boshda tezroq bitadi." }
      ],
      test: [
        { s: "Tavsiya etilgan uyqu davomiyligi?", v: ["4–5 soat", "7–8 soat", "10–12 soat", "Farqi yo‘q"], t: 1, iz: "Kam uyqu qaror sifatini keskin pasaytiradi." },
        { s: "Haftalik minimal harakat?", v: ["30 daqiqa", "150 daqiqa", "10 soat", "Kerak emas"], t: 1, iz: "~150 daqiqa — sog‘liq uchun minimal tavsiya." },
        { s: "Sport blokiga vaqt yetmasa?", v: ["Bekor qilish", "Qisqartirib bo‘lsa ham bajarish", "Keyingi oyga surish", "Faqat dam olish kuni"], t: 1, iz: "Zanjirni uzmaslik davomiylikdan muhimroq." },
        { s: "Energiya boshqaruvining mohiyati?", v: ["Ko‘proq qahva", "Muhim ishni energiya cho‘qqisiga qo‘yish", "Kech ishlash", "Tushlikni tashlash"], t: 1, iz: "Vaqtni emas, energiyani rejalashtiring." }
      ],
      vazifa: "O‘tgan haftadagi uyqu soatlaringiz va sport kunlaringizni yozing. Keyingi hafta uchun aniq reja: qaysi kunlari, soat nechada, qanday sport?",
      namuna: ["Haftada 3 marta sport qilaman — qisqa bo‘lsa ham.", "Muhim kun oldidan 23:00 da uxlayman."] },

    { id: "s2", n: "Ko‘rinish va doimiy o‘rganish", qisqa: "Tashqi tartib — ichki tartib", daq: 6, kodeks: "salomatlik",
      goya: "Odamlar sizni ko‘rinishingizdan boshlab, bilimingiz bilan tugatib baholaydi.",
      matn: [
        "Tashqi ko‘rinish — qimmat kiyim emas, ozodalik va moslik: toza kiyim, toza poyabzal, tartibli soch va soqol, yoqimli hid. Vaziyatga mos: mijoz uchrashuvi, ofis, oila davrasi uchun turlicha.",
        "Sizning ko‘rinishingiz biznesingizning ham ko‘rinishi. «VIP» brendni olib yurgan odam o‘zi ham tartibli va ishonchli ko‘rinishi kerak.",
        "Doimiy o‘rganish: kuniga 20 daqiqa o‘qish yiliga ~12–15 kitob. Bu boshqalardan sezilarli ustunlik. Audio kitob — yo‘lda va sportda.",
        "O‘rganganini qo‘llash: har kitobdan bitta g‘oyani amalda sinang va yozing. Bilim emas, qo‘llangan bilim kuch. Shu akademiyadagi har dars ham aynan shu tamoyilda: o‘qish → test → amaliy vazifa → kodeksga qoida."
      ],
      qadam: [
        "Kechqurun ertangi kiyimni tayyorlab qo‘ying.",
        "Oyiga bir marta: soch, kiyim va poyabzal holatini tekshiring.",
        "Kuniga 20 daqiqa o‘qish blokini Kun tartibiga qo‘ying.",
        "Har kitobdan bitta g‘oyani amalda sinang va yozing.",
        "Yo‘lda — audio kitob yoki podkast."
      ],
      vaz: [
        { v: "Muhim mijoz bilan uchrashuvga shoshib, eski kiyimda chiqdingiz.", yomon: "«Muhimi gap» deb e’tiborsiz qoldirish.", yaxshi: "Kechqurun ertangi uchrashuvga mos kiyimni tayyorlab qo‘yish odati." },
        { v: "Kitob boshladingiz, lekin 20 sahifadan keyin tashladingiz.", yomon: "«Men kitob o‘qiydigan odam emasman.»", yaxshi: "Kuniga atigi 10 sahifa va qiziq mavzu tanlash; zanjir uzilmasin." }
      ],
      test: [
        { s: "Yaxshi tashqi ko‘rinishning asosi?", v: ["Qimmat brend", "Ozodalik va vaziyatga moslik", "Ko‘p aksessuar", "Har kuni yangi kiyim"], t: 1, iz: "Toza va mos — qimmatdan muhimroq." },
        { s: "Kuniga 20 daqiqa o‘qish yiliga taxminan?", v: ["1–2 kitob", "12–15 kitob", "100 kitob", "Ahamiyatsiz"], t: 1, iz: "Kichik kunlik odat katta natija beradi." },
        { s: "Bilimning haqiqiy kuchi qachon?", v: ["Ko‘p o‘qiganda", "Amalda qo‘llanganda", "Boshqalarga gapirib berganda", "Sertifikat olganda"], t: 1, iz: "Qo‘llangan bilim — kuch." },
        { s: "Ertalabki shoshilishni kamaytirish uchun?", v: ["Erta turish shart emas", "Kechqurun kiyimni tayyorlab qo‘yish", "Uchrashuvni bekor qilish", "Har qanday kiyimda chiqish"], t: 1, iz: "Kechki 5 daqiqa ertalabki 20 daqiqani tejaydi." }
      ],
      vazifa: "Bu oy o‘qiydigan bitta kitobni tanlang va Kun tartibiga har kuni 20 daqiqalik o‘qish blokini qo‘ying. Kitob nomi va nega aynan u?",
      namuna: ["Har kuni kamida 20 daqiqa o‘qiyman.", "Kechqurun ertangi kiyimni tayyorlab qo‘yaman."] }
    ] });

  /* ---------------- V321: qo‘shimcha kodeks bo‘limlari ---------------- */
  KODEKS.unshift({ id: "iymon", n: "Iymon va ibodat", ik: "moon", yangi: true, q: [
    "Besh mahal namozni vaqtida o‘qiyman — kunimni namoz atrofida quraman.",
    "Har ishni to‘g‘ri niyat bilan boshlayman.",
    "Halol bo‘lmagan foydani rizq emas, sinov deb bilaman.",
    "Har kuni Qur’ondan oz bo‘lsa ham o‘qiyman yoki tinglayman.",
    "Ota-onam, oilam va qo‘l ostimdagilar uchun mas’ul ekanimni unutmayman.",
    "Diniy masalada bilmaganimni ishonchli olimdan so‘rayman." ] });
  KODEKS.splice(KODEKS.findIndex(b => b.id === "salomatlik") + 1, 0, { id: "korinish", n: "Tashqi ko‘rinish va o‘zini tutish", ik: "shirt", yangi: true, q: [
    "Ozoda, dazmollangan va vaziyatga mos kiyinaman.",
    "Poyabzalim doim toza bo‘ladi.",
    "Soch, soqol va tirnoqlarim tartibli.",
    "Tik yuraman, boshimni ko‘tarib, telefonga qaramay yuraman.",
    "Qo‘lni mahkam, ko‘zga qarab siqaman.",
    "Qimmat emas, toza va o‘lchamimga mos kiyimni tanlayman." ] });

  /* Erkakning 4 ustuni — ustuvorlik tartibida */
  const USTUNLAR = [
    { id: "namoz", n: "5 mahal namoz vaqtida", iz: "Kun namoz atrofida quriladi", ik: "moon" },
    { id: "sport", n: "Tana — muntazam sport", iz: "Kuchli mo‘min — yaxshiroq mo‘min", ik: "bolt" },
    { id: "pul", n: "Moliyaviy kuch va erkinlik", iz: "Yuqori qo‘l pastki qo‘ldan yaxshi", ik: "wallet" },
    { id: "muomala", n: "Hammaga bir xil muomala", iz: "Kibrsizlik — haqiqiy kuch", ik: "users" } ];
  const NAMOZLAR = ["Bomdod", "Peshin", "Asr", "Shom", "Xufton"];

  /* ---------------- V321: yangi darslar ---------------- */
  YOLLAR.find(y => y.id === "pul").darslar.push(
    { id: "pl3", n: "Boylik qanday quriladi", qisqa: "Ish, biznes yoki aktiv", daq: 9, kodeks: "pul",
      goya: "Vaqtni pulga almashtirish — boshlanish. Boylik — siz uxlaganda ham pul keltiradigan tizim.",
      matn: [
        "Pul topishning to‘rt darajasi bor: 1) Yollanma ish — vaqtingizni sotasiz, daromad soatlarga bog‘liq. 2) O‘z ishingiz (usta, mutaxassis) — ko‘proq, lekin baribir siz ishlamasangiz to‘xtaydi. 3) Biznes — tizim va jamoa ishlaydi, siz boshqarasiz. 4) Aktivlar — mulk, ulush, ijaraga beriladigan narsa, halol investitsiya: pul o‘zi pul keltiradi.",
        "Ko‘pchilik 1–2 darajada qoladi, chunki daromadni hammasini iste’molga sarflaydi. Yuqoriga ko‘tarilish formulasi: tejash → ko‘nikmani qimmatlashtirish → tizim qurish → ortiqcha pulni aktivga aylantirish.",
        "Biznesda «pul keltiradigan joy»ni toping: qaysi mahsulot, mijoz va kanal eng ko‘p sof foyda bermoqda? 80/20 qoidasi: odatda foydaning 80% ini 20% ish beradi. Umumiy statistika bo‘limidagi «O‘sish markazi» aynan shuni ko‘rsatadi.",
        "Aktiv sotib olishdan oldin uchta savol: halolmi? tushunamanmi? yo‘qotsam ham oilam qiynalmaydimi? Bilmagan sohaga hissiyot bilan katta pul qo‘ymang. Ilm — eng xavfsiz investitsiya."
      ],
      qadam: [
        "O‘zingiz qaysi darajadasiz — yozing. Keyingi darajaga 1 qadam nima?",
        "Biznesingizda eng ko‘p sof foyda beradigan 20% ni toping va unga ko‘proq vaqt bering.",
        "Siz bo‘lmasangiz ham ishlaydigan bitta jarayonni yozma yo‘riqnoma qiling.",
        "Jamg‘armaning bir qismini halol aktivga yo‘naltirish rejasini tuzing.",
        "Har oy bitta moliya yoki biznes kitobi."
      ],
      vaz: [
        { v: "Daromad oshdi, lekin hammasi kiyim, mashina va mehmonga ketmoqda.", yomon: "Daromad bilan birga xarajatni ham oshirish.", yaxshi: "Daromad oshsa — avval jamg‘arma va aktiv ulushini oshirish." },
        { v: "Do‘st «kripto/sxema bilan 3 oyda 2 barobar» deyapti.", yomon: "Tushunmasdan katta summa qo‘yish.", yaxshi: "Halolmi? tushunamanmi? yo‘qotsam qiynalamanmi? — javob yo‘q bo‘lsa, yo‘q." }
      ],
      test: [
        { s: "Eng yuqori daraja qaysi?", v: ["Yollanma ish", "O‘z ishi", "Biznes tizimi", "Pul keltiradigan aktivlar"], t: 3, iz: "Aktiv — siz ishlamasangiz ham daromad beradi." },
        { s: "80/20 qoidasi biznesda nimani bildiradi?", v: ["80% xarajat", "Foydaning ko‘p qismini kichik qism ish beradi", "80 ta mijoz", "20% soliq"], t: 1, iz: "Eng foydali 20% ga e’tibor." },
        { s: "Daromad oshganda birinchi qadam?", v: ["Yangi mashina", "Jamg‘arma va aktiv ulushini oshirish", "Ko‘proq mehmon", "Kredit olish"], t: 1, iz: "Xarajat emas, aktiv o‘ssin." },
        { s: "Investitsiyadan oldingi 3 savol?", v: ["Tez bo‘ladimi, katta bo‘ladimi, hamma qiladimi", "Halolmi, tushunamanmi, yo‘qotsam qiynalamanmi", "Kim tavsiya qildi, qachon, qancha", "Savol kerak emas"], t: 1, iz: "Ehtiyotkorlik — boylikni saqlash." }
      ],
      vazifa: "O‘zingiz qaysi darajadasiz va 12 oyda keyingi darajaga chiqish uchun 3 ta aniq qadamni yozing.",
      namuna: ["Daromad oshsa, avval jamg‘arma ulushini oshiraman.", "Tushunmagan sohamga katta pul qo‘ymayman."] });

  const sal = YOLLAR.find(y => y.id === "salomatlik");
  sal.n = "Tana va zal"; sal.izoh = "Uyqu va energiya, zal dasturi, ovqatlanish va tiklanish.";
  const s2dars = sal.darslar.pop();
  sal.darslar.push(
    { id: "z1", n: "Zal dasturi: boshlovchi uchun", qisqa: "Haftada 3 kun, butun tana", daq: 10, kodeks: "salomatlik",
      goya: "Eng yaxshi dastur — siz 12 oy davomida tashlamay bajara oladigan dastur.",
      matn: [
        "Boshlovchi uchun eng samarali tizim — haftada 3 kun butun tanani ishlatish (Du–Ch–Ju yoki Se–Pa–Sh). Ikki mashg‘ulot almashadi: A va B. 1-hafta: A-B-A, 2-hafta: B-A-B.",
        "A kuni: Squat (o‘tirib-turish shtanga bilan) 3×8–10 · Yotib itarish (Bench press) 3×8–10 · Shtanga bilan egilib tortish (Row) 3×8–10 · Plank 3×30–45 soniya. B kuni: Rumin o‘lik tortishi (RDL) 3×8–10 · Tik turib yuqoriga itarish (Overhead press) 3×8–10 · Yuqori blok tortish yoki turnik 3×8–10 · Hamla (Lunge) 2×10 har oyoqqa.",
        "Har mashg‘ulot: 5–10 daqiqa isinish (yugurish yo‘lakchasi, yengil og‘irlik bilan 1–2 tayyorlov seti) → asosiy mashqlar (setlar orasida 1,5–2 daqiqa dam) → 5 daqiqa cho‘zilish. Jami 50–60 daqiqa.",
        "Progressiya — o‘sishning siri: barcha setlarda takrorlarning yuqori chegarasiga (10) yetsangiz, keyingi safar og‘irlikni 2,5 kg oshiring. Texnika og‘irlikdan muhim: birinchi 2–4 hafta yengil og‘irlikda harakatni o‘rganing, imkon bo‘lsa trenerdan bir-ikki marta texnikani ko‘rsatib berishini so‘rang. Og‘riq (bo‘g‘imda o‘tkir og‘riq) — to‘xtash signali."
      ],
      qadam: [
        "Zal kunlarini tanlang va Kun tartibiga doimiy blok qiling.",
        "Birinchi 2 hafta — yengil og‘irlik, faqat texnika.",
        "Jurnal: har mashq uchun og‘irlik × takror yozing (telefonda yoki daftarda).",
        "10 takrorga yetsangiz — keyingi safar +2,5 kg.",
        "Har 8–10 haftada bir hafta yengilroq (60–70% og‘irlik) — tiklanish haftasi."
      ],
      vaz: [
        { v: "Zalda nima qilishni bilmay, har safar boshqa mashq qilyapsiz.", yomon: "Tasodifiy mashqlar — 6 oyda sezilarli natija yo‘q.", yaxshi: "A/B dasturi va jurnal: har safar oldingisidan ozgina ko‘proq." },
        { v: "Birinchi kuni og‘ir ko‘tarib, 4 kun og‘riqdan yura olmadingiz.", yomon: "«Sport menga emas» deb tashlash.", yaxshi: "Yengil boshlash; mushak og‘rig‘i 2–3 haftada moslashadi." }
      ],
      test: [
        { s: "Boshlovchi uchun tavsiya etilgan tizim?", v: ["Har kuni bitta mushak", "Haftada 3 kun butun tana (A/B)", "Oyiga 2 marta", "Faqat kardio"], t: 1, iz: "Butun tana 3 kun — boshlovchi uchun eng samarali." },
        { s: "Og‘irlikni qachon oshirish kerak?", v: ["Har mashg‘ulotda", "Barcha setlarda takror chegarasining yuqorisiga yetganda", "Hech qachon", "Kayfiyat bo‘lganda"], t: 1, iz: "Progressiv yuklama — o‘sishning asosi." },
        { s: "Setlar orasidagi dam (asosiy mashqlarda)?", v: ["10 soniya", "1,5–2 daqiqa", "10 daqiqa", "Dam kerak emas"], t: 1, iz: "Yetarli dam — sifatli set." },
        { s: "Bo‘g‘imda o‘tkir og‘riq sezsangiz?", v: ["Davom etaman", "To‘xtayman va texnika yoki og‘irlikni tekshiraman", "Og‘irlikni oshiraman", "E’tibor bermayman"], t: 1, iz: "O‘tkir og‘riq — to‘xtash signali." }
      ],
      vazifa: "Zal kunlaringizni va birinchi A mashg‘uloti uchun boshlang‘ich og‘irliklarni yozing. Har mashq uchun maqsad: 4 haftadan keyin qancha?",
      namuna: ["Zalda doim jurnal yurituvchi dastur bilan ishlayman.", "Texnika og‘irlikdan muhim."] },

    { id: "z2", n: "Ovqatlanish va tiklanish", qisqa: "Mushak zalda emas, dasturxon va uyquda o‘sadi", daq: 8, kodeks: "salomatlik",
      goya: "Zal — signal, ovqat — qurilish materiali, uyqu — quruvchi.",
      matn: [
        "Oqsil — mushak uchun asosiy material. Mashq qiladigan odamga kuniga taxminan har kilogramm vazn uchun 1,6–2 gramm oqsil tavsiya etiladi (80 kg → 130–160 g). Manbalar: go‘sht, tovuq, baliq, tuxum, tvorog, qatiq, dukkaklilar. Har ovqatda kaftdek oqsil — oddiy qoida.",
        "Maqsadga ko‘ra kaloriya: ozish uchun kundalik ehtiyojdan 300–500 kkal kam (haftasiga ~0,3–0,5 kg), mushak qo‘shish uchun 200–300 kkal ko‘p. Keskin parhez ishlamaydi va mushakni yo‘qotadi.",
        "Oddiy tamoyillar: ko‘p sabzavot va meva, kam shakar va gazli ichimlik, xamir va yog‘li taomni me’yorda, kuniga ~2–2,5 litr suv. Kechki ovqat uyqudan 2–3 soat oldin.",
        "Tiklanish: 7–8 soat uyqu (mushak va gormonlar shu paytda tiklanadi), mashg‘ulotlar orasida kamida 1 kun dam. Qo‘shimchalar (protein kukuni, kreatin) — ixtiyoriy; asos — oddiy ovqat. Surunkali kasalligingiz bo‘lsa, parhezni shifokor bilan kelishing."
      ],
      qadam: [
        "Vazningizni yozing va kunlik oqsil maqsadini hisoblang (vazn × 1,6).",
        "Har ovqatda kaftdek oqsil manbai.",
        "Shirin ichimliklarni suvga almashtiring.",
        "Haftada bir marta ertalab nahorga tortiling va yozib boring.",
        "Uyqu 7–8 soat — Kun tartibida himoyalang."
      ],
      vaz: [
        { v: "Zalga muntazam borasiz, lekin 3 oyda o‘zgarish kam.", yomon: "Dasturni har hafta almashtirish.", yaxshi: "Ovqat va uyquni tekshirish: oqsil yetarlimi? 7 soat uxlayapsizmi?" },
        { v: "Tez ozish uchun kuniga bir marta ovqatlanmoqchisiz.", yomon: "Keskin parhez — charchoq, mushak yo‘qotish, keyin qaytish.", yaxshi: "300–500 kkal kamaytirish va oqsilni yuqori saqlash." }
      ],
      test: [
        { s: "Mashq qiluvchi uchun kunlik oqsil (taxminan)?", v: ["0,3 g/kg", "1,6–2 g/kg", "5 g/kg", "Kerak emas"], t: 1, iz: "80 kg odamga ~130–160 g." },
        { s: "Sog‘lom ozish tezligi?", v: ["Haftasiga 3–4 kg", "Haftasiga ~0,3–0,5 kg", "Oyiga 10 kg", "Tezlik muhim emas"], t: 1, iz: "Sekin ozish mushakni saqlaydi." },
        { s: "Mushak qachon tiklanadi va o‘sadi?", v: ["Faqat zalda", "Dam va uyqu paytida", "Ovqatsiz", "Hech qachon"], t: 1, iz: "Uyqu — quruvchi." },
        { s: "Qo‘shimchalar haqida to‘g‘ri gap?", v: ["Ularsiz natija yo‘q", "Ixtiyoriy — asos oddiy ovqat", "Har kuni 5 xil kerak", "Ovqat o‘rnini bosadi"], t: 1, iz: "Avval ovqat, uyqu, dastur." }
      ],
      vazifa: "Vazningiz va maqsadingizni yozing (ozish yoki mushak), kunlik oqsil maqsadingizni hisoblang va bir kunlik oddiy menyu tuzing.",
      namuna: ["Har ovqatda kaftdek oqsil yeyman.", "Shirin ichimlik o‘rniga suv ichaman."] });

  YOLLAR.push({ id: "korinish", n: "Tashqi ko‘rinish va o‘zini tutish", ik: "shirt", rang: "#5B8DEF",
    izoh: "Ko‘chada qanday kiyinish, qanday yurish va odamlar sizni nimaga qarab baholaydi.",
    darslar: [
    { id: "t1", n: "Qanday kiyinish", qisqa: "Qimmat emas — toza, mos, tartibli", daq: 8, kodeks: "korinish",
      goya: "Yaxshi kiyinish — e’tibor tortish emas, o‘zingizga va boshqalarga hurmat.",
      matn: [
        "Uchta qoida: 1) O‘lcham — kiyim tanaga mos: yelka choki yelka uchida, shim to‘pig‘ingizga tegib tursin, keng-kesik kiyim emas. Arzon, lekin mos kiyim qimmat, lekin mos bo‘lmaganidan yaxshi ko‘rinadi. 2) Tozalik — dazmollangan, dog‘siz. 3) Vaziyatga moslik.",
        "Asosiy garderob (kapsula): 2–3 ta oq va och havorang ko‘ylak; 2 ta oddiy rangli futbolka (oq, qora/to‘q ko‘k); to‘q ko‘k va kulrang klassik shim; 1 ta to‘q ko‘k jinsi; to‘q ko‘k yoki kulrang pidjak; qora va jigarrang charm poyabzal; toza oq krossovka; bitta sifatli kurtka/palto. Ranglar: to‘q ko‘k, kulrang, oq, qora, jigarrang, bej — hammasi bir-biriga mos keladi.",
        "Vaziyatga ko‘ra: biznes uchrashuv — ko‘ylak + klassik shim (+ pidjak), charm poyabzal; kundalik ish — polo yoki ko‘ylak, jinsi/chinos, toza krossovka yoki loafer; masjid/juma — ozoda, keng, yopiq kiyim; to‘y va tadbir — to‘liq kostyum. Sport kiyimi — faqat sport uchun.",
        "Detallar ko‘p narsani aytadi: poyabzal (toza va bo‘yalgan), kamar poyabzal rangiga mos, oddiy soat, yoqimli lekin o‘tkir bo‘lmagan atir. Katta logotipli, yorqin va baqiroq kiyim ko‘pincha ishonchsizlik signalini beradi."
      ],
      qadam: [
        "Shkafingizni ko‘rib chiqing: o‘lchamiga mos bo‘lmagan, eskirgan kiyimni ajrating.",
        "Kapsula ro‘yxatidan nimalar yetishmasligini yozing va bosqichma-bosqich oling.",
        "Kiyimni kechqurun tayyorlab, dazmollab qo‘ying.",
        "Haftada bir marta poyabzalni tozalang.",
        "Har bir uchrashuv oldidan: «Bu vaziyatga mosmi?» deb so‘rang."
      ],
      vaz: [
        { v: "Muhim hamkor bilan uchrashuvga sport kiyimida va kir krossovkada keldingiz.", yomon: "«Muhimi gap» deb o‘ylash.", yaxshi: "Ozoda ko‘ylak, klassik shim va toza charm poyabzal — birinchi 7 soniyada ishonch." },
        { v: "Qimmat brend kiyim oldingiz, lekin o‘lchami katta.", yomon: "Brend uchun keng kiyimda yurish.", yaxshi: "Tikuvchiga moslatish yoki o‘lchamiga mos oddiy kiyim." }
      ],
      test: [
        { s: "Kiyimda eng muhim omil?", v: ["Brend", "O‘lchamga moslik va tozalik", "Yorqin rang", "Narx"], t: 1, iz: "Mos va toza kiyim qimmatidan yaxshi ko‘rinadi." },
        { s: "Qaysi ranglar asosiy garderob uchun eng qulay?", v: ["Neon ranglar", "To‘q ko‘k, kulrang, oq, qora, jigarrang, bej", "Faqat qizil", "Rang-barang naqsh"], t: 1, iz: "Neytral ranglar hammasi bir-biriga mos." },
        { s: "Biznes uchrashuvga mos kiyim?", v: ["Sport kostyum", "Ko‘ylak, klassik shim, charm poyabzal", "Shorti", "Uy kiyimi"], t: 1, iz: "Vaziyatga moslik — hurmat." },
        { s: "Detallarda nimaga ko‘p e’tibor beriladi?", v: ["Poyabzalga", "Telefon g‘ilofiga", "Kalitga", "Hech narsaga"], t: 0, iz: "Poyabzal — tartib ko‘rsatkichi." }
      ],
      vazifa: "Shkafingizni tekshiring: nimalar o‘lchamiga mos emas, nimalar yetishmaydi? Kapsula garderobi uchun xarid ro‘yxatini yozing (eng muhimidan boshlab).",
      namuna: ["Kiyimni kechqurun tayyorlab, dazmollab qo‘yaman.", "Katta logotipli, baqiroq kiyim kiymayman."] },

    { id: "t2", n: "Qanday yurish va turish", qisqa: "Gavda — ichki holatning ko‘zgusi", daq: 7, kodeks: "korinish",
      goya: "Odamlar sizni gapirmasingizdan oldin yurishingizdan «o‘qiydi».",
      matn: [
        "Ishonchli gavda: bosh tik (iyak polga parallel), ko‘z oldinga — yerga emas; yelkalar orqaga va pastga; ko‘krak ochiq; qorin biroz tortilgan. Bu holat nafaqat ko‘rinishni, balki o‘z kayfiyatingizni ham yaxshilaydi.",
        "Yurish: o‘rtacha tezlikda, shoshilmasdan, lekin sudralmasdan; qadamlar teng; qo‘llar erkin harakatlanadi, cho‘ntakda emas. Telefonga qarab yurish — ham xavfli, ham e’tiborsizlik signali.",
        "O‘tirish: orqani suyab, oyoqlarni tartibli qo‘yib; stulda yoyilib yoki egilib o‘tirmang. Suhbatdoshga biroz oldinga engashish — qiziqish belgisi.",
        "Qo‘l siqish va salom: mahkam (lekin og‘ritmay), 2–3 soniya, ko‘zga qarab, jilmayib. Xonaga kirganda: eshikda 1 soniya to‘xtab, salom berish va odamlarga qarash. Ishonch shoshilmaslikda ko‘rinadi."
      ],
      qadam: [
        "Har kuni 2 daqiqa devorga orqa bilan tik turish mashqi (tovon, dumba, kurak, bosh devorga tegsin).",
        "Ko‘chada telefonni cho‘ntakda saqlang.",
        "Qo‘l siqishni yaqinlaringiz bilan mashq qiling: mahkam, 2–3 soniya, ko‘zga qarab.",
        "Zalda orqa va yelka mashqlari gavdani tiklaydi (Row, Face pull).",
        "Bir hafta o‘zingizni videoga yozib, yurishingizni kuzating."
      ],
      vaz: [
        { v: "Ofisga kirganda boshingiz egik, telefonga qarab kiryapsiz.", yomon: "Hech kimga qaramay o‘tib ketish.", yaxshi: "Telefon cho‘ntakda, bosh tik, «Assalomu alaykum» — ko‘zga qarab." },
        { v: "Muhim muzokarada stulda yoyilib o‘tiribsiz.", yomon: "E’tiborsizlik va kibr signali.", yaxshi: "Tik o‘tirish, biroz oldinga engashish — qiziqish va hurmat." }
      ],
      test: [
        { s: "Ishonchli gavdaning belgisi?", v: ["Bosh egik", "Bosh tik, yelkalar orqaga, ko‘z oldinga", "Qo‘l cho‘ntakda", "Telefonga qarab yurish"], t: 1, iz: "Gavda ichki holatni ko‘rsatadi va unga ta’sir qiladi." },
        { s: "To‘g‘ri qo‘l siqish?", v: ["Bo‘sh va qisqa", "Mahkam, 2–3 soniya, ko‘zga qarab", "Juda qattiq, og‘ritib", "Ko‘zni olib qochib"], t: 1, iz: "Mahkam va xotirjam." },
        { s: "Ko‘chada telefonga qarab yurish?", v: ["Zamonaviy", "Xavfli va e’tiborsizlik signali", "Ishonch belgisi", "Farqi yo‘q"], t: 1, iz: "Atrofga e’tibor — xavfsizlik va hurmat." },
        { s: "Gavdani tiklashga yordam beradigan mashq?", v: ["Faqat ko‘krak mashqi", "Orqa va yelka mashqlari (Row, Face pull)", "Faqat yugurish", "Mashq kerak emas"], t: 1, iz: "Orqa mushaklari yelkani orqaga tortadi." }
      ],
      vazifa: "Bir kun davomida yurishingiz va o‘tirishingizni kuzating (yoki videoga yozing). Nimani tuzatishingiz kerakligini yozing.",
      namuna: ["Ko‘chada telefonni cho‘ntakda saqlayman.", "Qo‘lni mahkam, ko‘zga qarab siqaman."] },

    { id: "t3", n: "Birinchi taassurot", qisqa: "Odamlar nimaga qaraydi", daq: 7, kodeks: "korinish",
      goya: "Birinchi taassurot 7 soniyada shakllanadi, uni o‘zgartirish esa oylab vaqt oladi.",
      matn: [
        "Odamlar sizni bir qarashda baholaydigan signallar (taxminan shu tartibda): yuz ifodasi va ko‘z (xotirjammi, jilmayadimi), gavda, kiyim tozaligi va mosligi, poyabzal, soch-soqol, qo‘l va tirnoqlar, hid, ovoz ohangi. Bularning hech biri qimmat emas — hammasi tartibga bog‘liq.",
        "Ichki holat ham ko‘rinadi: shoshilish, asabiylik, telefonni qo‘ldan qo‘ymaslik, ko‘zni olib qochish — «menda nazorat yo‘q» signali. Xotirjam harakat, sekinroq gapirish, pauza — «men o‘zimni boshqaraman».",
        "Muvaffaqiyatli odamning belgisi — boylikni ko‘rsatish emas, tartib. Haqiqatan katta biznesmenlar ko‘pincha oddiy, lekin juda ozoda va sifatli kiyinadi. Ko‘zga tashlanadigan hashamat ko‘pincha teskari taassurot beradi.",
        "Muntazamlik: bir marta yaxshi ko‘rinish emas, har kuni bir xil tartib. Odamlar sizni bir necha uchrashuvdan keyin «doim ozoda, doim o‘z vaqtida» deb eslay boshlaydi — bu obro‘."
      ],
      qadam: [
        "Haftalik parvarish: soch (2–3 haftada), soqol/yuz, tirnoq — Kun tartibiga yozing.",
        "Uchrashuvga 5–10 daqiqa oldin kelish.",
        "Uchrashuv oldidan ko‘zguda 10 soniya tekshiruv: yoqa, poyabzal, soch.",
        "Suhbatda telefonni ko‘rinmas joyga qo‘ying.",
        "Jilmayish va salomni birinchi bo‘lib bering."
      ],
      vaz: [
        { v: "Yangi mijoz bilan uchrashuvga 15 daqiqa kechikib, shoshib keldingiz.", yomon: "Hansirab, telefonda gaplashib kirish.", yaxshi: "Oldindan ogohlantirish, kirishdan oldin 30 soniya nafas rostlash, xotirjam salom." },
        { v: "Hashamatli soat va zanjir bilan mijozga taassurot qoldirmoqchisiz.", yomon: "Boylikni ko‘z-ko‘z qilish.", yaxshi: "Oddiy, ozoda, sifatli — ishonch tartibdan keladi." }
      ],
      test: [
        { s: "Birinchi taassurot qancha vaqtda shakllanadi?", v: ["7 soniyada", "1 soatda", "1 haftada", "Hech qachon"], t: 0, iz: "Birinchi soniyalar hal qiluvchi." },
        { s: "Qaysi biri «nazorat yo‘q» signali?", v: ["Xotirjam harakat", "Shoshilish va telefonni qo‘ldan qo‘ymaslik", "Pauza bilan gapirish", "Ko‘zga qarash"], t: 1, iz: "Shoshilish va telefon — asabiylik belgisi." },
        { s: "Haqiqiy muvaffaqiyat belgisi ko‘pincha?", v: ["Hashamatni ko‘rsatish", "Tartib va ozodalik", "Baland ovoz", "Ko‘p zargarlik"], t: 1, iz: "Tartib — ishonch." },
        { s: "Obro‘ qanday quriladi?", v: ["Bir marta yaxshi ko‘rinish bilan", "Har kuni bir xil tartib bilan", "Qimmat kiyim bilan", "Ko‘p gapirish bilan"], t: 1, iz: "Muntazamlik — obro‘." }
      ],
      vazifa: "Ko‘zguga qarab o‘zingizni begona odam ko‘zi bilan baholang: yuz, gavda, kiyim, poyabzal, soch, qo‘l. Har biri uchun 1–5 ball va bitta yaxshilash qadami yozing.",
      namuna: ["Uchrashuvga 10 daqiqa oldin kelaman.", "Boylikni ko‘rsatmayman — tartibni ko‘rsataman."] }
    ] });

  YOLLAR.push({ id: "tizim", n: "Rivojlanish tizimi", ik: "spark", rang: "#7C5CFA",
    izoh: "Odat qanday quriladi, kunlik me’yorlar (o‘qish, mashq, muomala) va o‘sishni ta’minlaydigan muhit.",
    darslar: [
    { id: "r1", n: "Odat qanday quriladi", qisqa: "Har kuni 1% yaxshiroq", daq: 8, kodeks: "intizom",
      goya: "Siz maqsadlaringiz darajasiga ko‘tarilmaysiz — tizimingiz darajasiga tushasiz.",
      matn: [
        "1% qoidasi: har kuni atigi 1% yaxshilansangiz, bir yilda 37 barobar yaxshi bo‘lasiz (1,01³⁶⁵ ≈ 37,8). Har kuni 1% yomonlashsangiz — deyarli nolga tushasiz (0,99³⁶⁵ ≈ 0,03). Kichik kundalik farq yillar davomida ulkan natija beradi. Kalkulyator bo‘limida buni o‘z raqamlaringiz bilan ko‘rasiz.",
        "Odat zanjiri: signal → istak → harakat → mukofot. Yaxshi odat uchun: signalni ko‘rinadigan qiling (kitob yostiq ustida), harakatni oson qiling (sport kiyimi tayyor), mukofotni darhol bering (belgilash, zanjir). Yomon odat uchun aksincha: ko‘rinmas, qiyin, mukofotsiz qiling.",
        "Odatni bog‘lash: yangi odatni eski odatga ulang. «Bomdoddan keyin 10 daqiqa Qur’on/kitob», «Tushlikdan keyin 10 daqiqa yurish», «Kechki ovqatdan keyin ertangi 3 ishni yozish». Namoz vaqtlari — eng yaxshi bog‘lash nuqtalari.",
        "Shaxsiyat: «Men kitob o‘qishga harakat qilyapman» emas — «Men kitob o‘qiydigan odamman». Har bir bajarilgan kichik ish shu shaxsiyatga ovoz. Ikki kun ketma-ket o‘tkazib yubormang: bir marta — tasodif, ikki marta — yangi odat boshlanishi."
      ],
      qadam: [
        "Bitta yangi odat tanlang va uni namoz yoki ovqat vaqtiga bog‘lang.",
        "Odatni 2 daqiqalik versiyadan boshlang (1 sahifa, 10 ta otjimaniya).",
        "Kun tartibidagi «Odatlar»ga qo‘shing va har kuni belgilang.",
        "Ikki kun ketma-ket o‘tkazib yubormaslik qoidasi.",
        "Yomon odatning signalini olib tashlang (masalan, telefonni yotoqdan uzoqda zaryadlash)."
      ],
      vaz: [
        { v: "Yangi yil bilan 10 ta yangi odat boshladingiz, 2 haftada hammasi to‘xtadi.", yomon: "«Menda iroda yo‘q» degan xulosa.", yaxshi: "Bitta odat, 2 daqiqalik versiya, 30 kun — keyin ikkinchisi." },
        { v: "Kitob o‘qishni rejaladingiz, lekin kechqurun telefon «yutib» qo‘yadi.", yomon: "Irodaga tayanish.", yaxshi: "Muhitni o‘zgartirish: kitob ko‘rinadigan joyda, telefon boshqa xonada." }
      ],
      test: [
        { s: "Har kuni 1% yaxshilanish bir yilda taxminan necha barobar?", v: ["3,65", "~37", "365", "1,01"], t: 1, iz: "1,01³⁶⁵ ≈ 37,8 — murakkab o‘sish." },
        { s: "Yangi odatni boshlashning eng yaxshi usuli?", v: ["Katta maqsad bilan", "2 daqiqalik oson versiya va mavjud odatga bog‘lash", "Bir vaqtda 10 ta odat", "Faqat motivatsiya bilan"], t: 1, iz: "Oson boshlash — davomiylik." },
        { s: "Yomon odatdan qutulish uchun?", v: ["Signalni ko‘rinmas va harakatni qiyin qilish", "Ko‘proq iroda", "Hech narsa qilmaslik", "Uyalish"], t: 0, iz: "Muhitni o‘zgartirish irodadan kuchli." },
        { s: "«Ikki kun ketma-ket o‘tkazmaslik» qoidasi nima uchun?", v: ["Jazo uchun", "Bir marta — tasodif, ikki marta — yangi (yomon) odat", "Kerak emas", "Faqat sport uchun"], t: 1, iz: "Zanjir tez tiklanishi kerak." }
      ],
      vazifa: "Bitta yangi odat tanlang: qaysi mavjud odatga bog‘laysiz, 2 daqiqalik versiyasi nima va 30 kundan keyin qanday ko‘rinishda bo‘lishi kerak?",
      namuna: ["Ikki kun ketma-ket odatimni o‘tkazib yubormayman.", "Yangi odatni namoz vaqtiga bog‘layman."] },

    { id: "r2", n: "Kunlik me’yorlar", qisqa: "Qancha o‘qish, qancha mashq, qancha uyqu", daq: 8, kodeks: "intizom",
      goya: "Rivojlanish — mo‘jiza emas, kundalik me’yorlar yig‘indisi.",
      matn: [
        "O‘qish: kuniga kamida 20–30 daqiqa (≈15–25 sahifa). Bu yiliga 15–25 kitob — aholining katta qismidan ko‘p. Nisbat: 40% kasbingiz/biznes, 30% shaxsiy rivojlanish va psixologiya, 20% din va tarix, 10% badiiy. Har kitobdan bitta g‘oyani amalda qo‘llang.",
        "Jismoniy faollik: haftada 3–4 marta 45–60 daqiqa kuch mashqi + kuniga 8–10 ming qadam. Uyqu: 7–8 soat. Suv: ~2 litr. Bular — energiya poydevori; ularsiz boshqa barcha rejalar zaif.",
        "Fikrlash va rejalash: kuniga 10 daqiqa reja va xulosa (Kun tartibi), haftasiga 30 daqiqa haftalik tahlil, oyiga 1 soat kodeks va maqsadlarni qayta ko‘rish. Ekran vaqtini ham o‘lchang: ijtimoiy tarmoqlarga kuniga 30–45 daqiqadan oshmasin.",
        "Muomala: haftasiga kamida bitta o‘zingizdan tajribaliroq odam bilan suhbat (maslahat, tajriba), oyiga bitta yangi foydali tanish, har kuni oilaga 30–60 daqiqa telefonsiz vaqt. Odam o‘sishi uchun yangi g‘oya, to‘g‘ri tanqid va yaxshi namuna kerak — bularni faqat odamlar beradi."
      ],
      qadam: [
        "Kun tartibiga: 20 daqiqa o‘qish, sport, 10 daqiqa xulosa bloklarini qo‘shing.",
        "Telefoningizda ekran vaqtini tekshiring va ijtimoiy tarmoqlarga limit qo‘ying.",
        "O‘qish ro‘yxatini tuzing: keyingi 3 oy uchun 5 ta kitob.",
        "Haftada bitta tajribali odam bilan uchrashuv yoki qo‘ng‘iroq.",
        "Kalkulyatorda o‘z me’yorlaringizni kiritib, 12 oylik natijani ko‘ring."
      ],
      vaz: [
        { v: "Kuniga 3 soat ijtimoiy tarmoq, kitobga «vaqt yo‘q».", yomon: "«Band odamman» deb o‘ylash.", yaxshi: "Ijtimoiy tarmoqdan 30 daqiqani olib kitobga berish — yiliga 15+ kitob." },
        { v: "Faqat o‘zingiz darajasidagi do‘stlar bilan vaqt o‘tkazasiz.", yomon: "Yangi g‘oya va o‘sish yo‘q.", yaxshi: "Haftada bir tajribaliroq odam bilan suhbat; savollaringizni oldindan tayyorlash." }
      ],
      test: [
        { s: "Kuniga 20–30 daqiqa o‘qish yiliga taxminan?", v: ["2–3 kitob", "15–25 kitob", "100 kitob", "1 kitob"], t: 1, iz: "Kichik me’yor — katta natija." },
        { s: "Tavsiya etilgan uyqu?", v: ["5 soat", "7–8 soat", "10–11 soat", "Farqi yo‘q"], t: 1, iz: "Energiya poydevori." },
        { s: "O‘sish uchun muomalaning eng foydali turi?", v: ["Faqat tengdoshlar bilan", "O‘zidan tajribaliroq odamlar bilan muntazam suhbat", "Hech kim bilan", "Faqat onlayn"], t: 1, iz: "Namuna va tanqid tajribali odamdan keladi." },
        { s: "Ijtimoiy tarmoq uchun oqilona kunlik limit?", v: ["3–4 soat", "30–45 daqiqa", "Cheklovsiz", "10 soat"], t: 1, iz: "Vaqtni o‘sishga yo‘naltiring." }
      ],
      vazifa: "Hozirgi kunlik me’yorlaringizni yozing (o‘qish, sport, uyqu, ekran vaqti, muomala) va har biri uchun yangi maqsadni belgilang.",
      namuna: ["Har kuni kamida 20 daqiqa o‘qiyman.", "Ijtimoiy tarmoqlarga kuniga 45 daqiqadan ko‘p vaqt bermayman."] },

    { id: "r3", n: "Muhit va odamlar", qisqa: "Muhit irodadan kuchli", daq: 7, kodeks: "dost",
      goya: "Muhitingizni o‘zgartirsangiz, kuch sarflamasdan o‘zgarasiz.",
      matn: [
        "Inson o‘z atrofiga moslashadi: kitob o‘qiydiganlar orasida kitob, sport qiladiganlar orasida sport, shikoyatchilar orasida shikoyat tabiiy bo‘lib qoladi. Payg‘ambarimiz (s.a.v.) yaxshi suhbatdoshni mushk sotuvchiga, yomonini temirchining bosqoniga o‘xshatganlar (Buxoriy, Muslim).",
        "Uch doira: 1) Ustozlar — sizdan oldinda, ulardan o‘rganasiz (haftada bir suhbat). 2) Hamrohlar — siz bilan bir yo‘lda, birga o‘sasiz (sport sherigi, biznes do‘st). 3) Shogirdlar — siz yordam berasiz; o‘rgatish o‘rganishning eng kuchli yo‘li.",
        "Raqamli muhit ham muhit: kimni kuzatyapsiz? Har bir obuna sizning fikringizga ta’sir qiladi. Bo‘sh, g‘iybat va hashamat ko‘rsatuvchi sahifalarni olib tashlab, foydali bilim beruvchilarni qo‘shing.",
        "Jismoniy muhit: ish stoli tartibli, uy tartibli, kitob ko‘rinadigan joyda, sport kiyimi tayyor, zararli narsalar ko‘rinmas joyda. Toza muhit — toza fikr."
      ],
      qadam: [
        "Uch doirangizni yozing: ustozlar, hamrohlar, shogirdlar — kimlar?",
        "Ijtimoiy tarmoqlarda 10 ta keraksiz obunani bekor qiling, 3 ta foydali qo‘shing.",
        "Bitta sport yoki o‘qish hamrohini toping.",
        "Ish stolingizni bugun tartibga keltiring.",
        "Oyiga bir marta bilim yoki biznes tadbiriga boring."
      ],
      vaz: [
        { v: "Kechqurungi davra har doim g‘iybat va behuda gap bilan o‘tadi.", yomon: "Har kuni o‘sha davrada 3–4 soat.", yaxshi: "Vaqtni kamaytirish va foydali davra topish (sport, ilm, biznes)." },
        { v: "Ustoz topa olmayapsiz.", yomon: "«Menga hech kim yordam bermaydi».", yaxshi: "Kitoblar va ma’ruzalar — masofadagi ustozlar; mahalliy tadbirlar; aniq savol bilan murojaat." }
      ],
      test: [
        { s: "Hadisda yaxshi suhbatdosh nimaga o‘xshatilgan?", v: ["Temirchiga", "Mushk sotuvchiga", "Savdogarga", "Dehqonga"], t: 1, iz: "Yaxshi davra — xushbo‘y ta’sir." },
        { s: "O‘rganishning eng kuchli yo‘li?", v: ["Faqat o‘qish", "Boshqalarga o‘rgatish", "Faqat tinglash", "Kuzatish"], t: 1, iz: "O‘rgatgan odam ikki marta o‘rganadi." },
        { s: "Raqamli muhitni yaxshilash?", v: ["Ko‘proq obuna", "Keraksizni o‘chirib, foydalini qo‘shish", "Hech narsa", "Faqat yangiliklar"], t: 1, iz: "Kimni kuzatsangiz — shunga o‘xshaysiz." },
        { s: "Nega muhit irodadan kuchli?", v: ["Iroda cheksiz", "Muhit har kuni avtomatik ta’sir qiladi, iroda esa charchaydi", "Muhit ahamiyatsiz", "Faqat bolalar uchun"], t: 1, iz: "To‘g‘ri muhit — kuchsiz g‘alaba." }
      ],
      vazifa: "Uch doirangizni (ustoz, hamroh, shogird) yozing. Kim yetishmayapti va uni qanday topasiz?",
      namuna: ["Haftada bir marta o‘zimdan tajribali odam bilan suhbatlashaman.", "Ijtimoiy tarmoqda faqat foydali sahifalarni kuzataman."] },
    s2dars
    ] });

  /* ---------------- yordamchi funksiyalar ---------------- */
  const OTISH = 75;   /* testdan o‘tish chegarasi, % */
  const XP = { dars: 100, alo: 30, vazifa: 30, qoida: 10, kun: 5 };
  const DARAJALAR = [
    { xp: 0, n: "Boshlovchi" }, { xp: 300, n: "Izlanuvchi" }, { xp: 800, n: "Intizomli" },
    { xp: 1600, n: "Ustoz yo‘lida" }, { xp: 2800, n: "Kodeks egasi" }, { xp: 4500, n: "Namuna inson" } ];

  /* javob variantlari tartibini barqaror aralashtiramiz (to‘g‘ri javob doim bir joyda turmasin) */
  const urug = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  YOLLAR.forEach(y => y.darslar.forEach(d => d.test.forEach((q, qi) => {
    let r = urug(d.id + ":" + qi); const ix = q.v.map((_, i) => i);
    for (let i = ix.length - 1; i > 0; i--) { r = (Math.imul(r, 1103515245) + 12345) >>> 0; const j = r % (i + 1); [ix[i], ix[j]] = [ix[j], ix[i]]; }
    q.v = ix.map(i => q.v[i]); q.t = ix.indexOf(q.t);
  })));

  const DARSLAR = [];
  YOLLAR.forEach((y, yi) => y.darslar.forEach((d, di) => { DARSLAR.push(Object.assign({ yol: y.id, yi, di, tartib: DARSLAR.length }, d)); }));
  const darsOl = (id) => DARSLAR.find(d => d.id === id) || null;

  /* barcha asosiy qoidalar (kunlik qoida uchun) */
  const QOIDALAR = [];
  KODEKS.forEach(b => b.q.forEach((t, i) => QOIDALAR.push({ id: b.id + "_" + i, bolim: b.id, bn: b.n, t })));
  TAMOYIL5.forEach((t, i) => QOIDALAR.push({ id: "tamoyil_" + i, bolim: "tamoyil", bn: "Hayotiy tamoyil", t }));
  MULOQOT7.forEach((t, i) => QOIDALAR.push({ id: "m7_" + i, bolim: "muloqot7", bn: "Muloqot qoidasi", t }));

  /* sana bo‘yicha barqaror (har kuni boshqa, hamma joyda bir xil) qoida */
  function kunQoidasi(sana, qoshimcha) {
    const ro = QOIDALAR.concat((qoshimcha || []).map(x => ({ id: "o_" + x.id, bolim: x.bolim, bn: "O‘zim yozgan qoida", t: x.t })));
    const kun = Math.floor(Date.parse(String(sana) + "T00:00:00Z") / 864e5) || 0;
    return ro[((kun * 37) % ro.length + ro.length) % ro.length];
  }

  /* test baholash — serverda ham, brauzerda ham bir xil */
  function baholash(darsId, javoblar) {
    const d = darsOl(darsId); if (!d) return null;
    const j = Array.isArray(javoblar) ? javoblar : [];
    const tafsil = d.test.map((q, i) => ({ i, tanlov: Number.isInteger(j[i]) ? j[i] : -1, togri: q.t, ok: j[i] === q.t }));
    const togri = tafsil.filter(x => x.ok).length, foiz = Math.round(togri / d.test.length * 100);
    return { togri, jami: d.test.length, foiz, otdi: foiz >= OTISH, tafsil };
  }

  /* qaysi darslar ochiq: ketma-ket — oldingisidan o‘tgan bo‘lsa keyingisi ochiladi */
  function ochiqlar(holat) {
    const h = holat || {}, r = {};
    let ochiq = true;
    DARSLAR.forEach(d => { r[d.id] = ochiq || !!(h[d.id] && h[d.id].otdi); if (!(h[d.id] && h[d.id].otdi)) ochiq = false; });
    return r;
  }
  function daraja(xp) {
    let i = 0; DARAJALAR.forEach((x, k) => { if (xp >= x.xp) i = k; });
    const kel = DARAJALAR[i + 1];
    return { i, n: DARAJALAR[i].n, xp, keyingi: kel ? kel.xp : null, keyingiN: kel ? kel.n : null, foiz: kel ? Math.round((xp - DARAJALAR[i].xp) / (kel.xp - DARAJALAR[i].xp) * 100) : 100 };
  }

  return { USTUNLAR, NAMOZLAR, POZITSIYA, KODEKS, MULOQOT7, JAVOBLAR, TAMOYIL5, YOLLAR, DARSLAR, QOIDALAR, OTISH, XP, DARAJALAR,
    darsOl, kunQoidasi, baholash, ochiqlar, daraja };
});
