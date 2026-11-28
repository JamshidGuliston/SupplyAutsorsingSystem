# Mobil ilova — "Menyu" tabi (haqiqiy va taxminiy menyu)

**Sana:** 2026-11-28
**Loyiha:** SupplyAutsorsingSystem — Laravel server (`app/`) va `mobile/` (Chef Mobile App, React Native 0.74.5)
**Branch:** `feature/mobile-ui-redesign` (B dizayni shu branchda, hali `master` ga qo'shilmagan)
**Bog'liq hujjat:** [2026-11-26-mobile-ui-b-design.md](2026-11-26-mobile-ui-b-design.md) — B uslubi, tokenlar, primitiv komponentlar va texnik qoidalar shu yerda ham to'liq amal qiladi.
**Tasdiqlangan maket:** [2026-11-28-mobile-menu-mockups/01-menyu.html](2026-11-28-mobile-menu-mockups/01-menyu.html) — 4 ta telefon: dam olish kuni, ish kuni, ro'yxat oxiri, holatlar. Loyiha egasi ko'rib, "Xodimlar ovqati" va "Kun bo'yi jami" bloklari ham kerakligini tasdiqlagan.

**Maket va matn munosabati:** maketdagi joylashuv, ranglar va matnlar — majburiy. Maketdagi bog'cha, taom, mahsulot nomlari, sonlar va vaqtlar — **namuna**; ilova haqiqiy qiymatlarni serverdan oladi. Ziddiyat bo'lsa — ushbu matn ustun.

---

## 1. Maqsad va sabab

Oshpaz oshxonada telefonni ochib **bugun va keyingi ish kuni nima pishirishini** bilishi kerak. Hozir menyu faqat web oshpaz panelida (`resources/views/chef/home.blade.php`) va Telegram orqali **PDF/rasm** ko'rinishida bor: A4 eniga yotiq katta jadval, telefonda o'qib bo'lmaydi. Mobil ilovada esa menyu umuman yo'q.

Loyiha egasi so'zi bilan: oshpaz menyuni **oshxonada nima pishirishni bilish uchun o'qiydi** — shuning uchun telefonga moslangan **oddiy ro'yxat** kerak, rasmiy jadvalning nusxasi emas.

Ikki xil menyu bor:
- **Haqiqiy menyu** — ish kunining o'zida, texnolog kunni ochgandan keyin (`number_childrens` + `active_menus`).
- **Taxminiy menyu** — keyingi ish kuni uchun (`nextday_nambers` + `menu_compositions`), tepada **katta "TAXMINIY" yozuvi** bilan. Dam olish kunida ham (masalan shanba) dushanbaning taxminiy menyusi ko'rinib turishi kerak.

## 2. Maqsadlar, maqsad bo'lmaganlar, anti-maqsadlar

**Maqsadlar**
- Ilovada yangi **"Menyu"** tabi: ovqat vaqti → taomlar → mahsulotlar.
- Har bir mahsulotda **ikkita miqdor**: **1 bola uchun (gramm)** va **jami bolalar uchun (kg/l/…)** — web PDF'dagi "1 та бола учун гр" va "Жами миқдори" kabi.
- **Xodimlar ovqati** — alohida blok (1 xodim uchun va jami).
- **Kun bo'yi jami** — har bir mahsulotdan butun kunga qancha kerak (bolalar + xodimlar), ombordan olish uchun.
- Bir nechta yosh guruhi bo'lsa — guruhlar orasida almashtirish.
- Internet bo'lmasa — telefonda saqlangan oxirgi menyu, qachon yuklangani bilan.
- Raqamlar web PDF'dagi raqamlar bilan **bir xil** chiqadi.
- **Ertalabki yashirish oynasi:** ish kunlari **06:00–09:30** (Toshkent) ikkala menyu ham ko'rinmaydi (5.5).

**Maqsad bo'lmaganlar**
- Menyuni tahrirlash, tasdiqlash yoki ulashish (Telegram/PDF) — yo'q.
- Narx, summa, xarajat — ko'rsatilmaydi.
- Bayram kunlarini hisobga olish — yo'q (PDF kabi faqat shanba/yakshanba dam olish kuni).
- Mavjud PDF/rasm endpointlari, web panel va Telegram bot — **o'zgarmaydi**.
- "Bolalar soni" formasi va uning yozuvlari ("Ertangi menyu uchun") — **tegilmaydi** (egasi aytgan: bu "keyingi ish kuni uchun" degani, to'g'ri ishlayapti).

**Anti-maqsadlar** (texnik ishlasa ham muvaffaqiyatsizlik)
- Ilovadagi miqdor web PDF'dagidan farq qilsa — oshpaz noto'g'ri miqdorda pishiradi.
- Taxminiy menyu haqiqiy deb o'qilishi (yozuv kichik yoki ko'rinmas bo'lsa).
- Kechagi (eski) menyu "bugungi" deb ko'rsatilishi — internetsiz kesh holatida ham.
- Oshpazga narx/summa yoki boshqa bog'chaning ma'lumoti ochilishi.

## 3. Cheklovlar

- Mobil: [2026-11-26-mobile-ui-b-design.md](2026-11-26-mobile-ui-b-design.md) dagi barcha qoidalar: komponentlarda hex/fontSize/fontWeight yo'q (faqat tokenlar), emoji yo'q, **yangi npm paket yo'q**, versiyalar qotirilgan (`npm update` taqiqlangan), Toshkent vaqti `uzTime` yordamchilari orqali (Intl ishlatilmaydi), debug panel shakli `{__DEV__ && debugInfo && (`.
- Server: Laravel 8, ilova vaqt zonasi UTC, kunlik chegaralar Toshkent (UTC+5) bo'yicha. Mavjud chef API uslubi: `routes/api.php` → `Route::prefix('v1')` → `chef` guruhi (`auth:sanctum`), controller `app/Http/Controllers/Api/V1/Chef/*`, mantiq `app/Services/*` da (namuna: `ChildrenCountController` + `ChildrenCountService`).
- Server MySQL va PostgreSQL'da ishlashi kerak (`master` dagi PR #1 PostgreSQL mosligini qo'shgan).
- Server testlari `phpunit.xml` bo'yicha SQLite `:memory:` da ishlaydi, lekin hozir **toza bazaga migratsiyalar umuman o'tmaydi**:
  - `2022_01_11_080201_remove_age_name_id_colum_from_food_compositions.php` (17–18-qatorlar) — `up()` da ikkita `dropColumn`, SQLite xatosi: "SQLite doesn't support multiple calls to dropColumn / renameColumn in a single modification";
  - `2022_01_11_095738_add_product_name_id_to_menu_compositions_table.php` (17–18) — `product_name_id` va `age_range_id` ni qayta qo'shadi, ular `2021_11_27_170941_create_menu_compositions_table.php` da allaqachon bor → MySQL/PostgreSQL'da ham "duplicate column".
  Ikkalasi ham shu loyiha o'qiydigan asosiy jadval (`menu_compositions`) zanjirida. Testlar uchun migratsiya zanjirini toza bazada ishlaydigan qilish kerak — masalan, eski migratsiyalarga `Schema::hasColumn` himoyasi qo'shish yoki `dropColumn` larni alohida chaqiruvlarga bo'lish (production'da bu migratsiyalar qayta ishlamaydi, shuning uchun himoya qo'shish xavfsiz). **Testlarni hech qachon ishchi (dev/prod) bazaga qarshi ishga tushirmang** — `RefreshDatabase` uni o'chiradi.
- Ish boshlashdan oldin `origin/master` (PR #1 va #2, faqat server) `feature/mobile-ui-redesign` ga qo'shiladi, shunda server kodi joriy bo'ladi.

## 4. Yondashuvlar

1. **Serverda yangi menyu API, ilovada oddiy ro'yxat — TANLANDI.** Server tayyor tuzilmani (guruhlar → ovqat vaqtlari → taomlar → mahsulotlar, har birida gramm va jami) qaytaradi, ilova uni B uslubidagi kartalarda chizadi. Telefonda o'qiladi, kesh qilinadi, raqamlar serverda PDF formulalari bilan hisoblanadi.
2. **Web'dagi tayyor menyu rasmini ko'rsatish** (`/nextdaymenuPDF/{kid}/{aid}/image`) — server ishi kerak emas, lekin A4 yotiq jadval, 5–7 px harflar; telefonda o'qib bo'lmaydi. "Telefonga moslangan ro'yxat" talabiga zid — rad etildi.
3. **Serverda telefon uchun HTML sahifa + ilovada WebView** — yangi npm paket (react-native-webview) kerak, qotirilgan versiyalar qoidasiga zid; ko'rinish B dizayniga mos kelmaydi — rad etildi.

Loyiha egasi 1-yo'lni tanladi.

## 5. Server: ma'lumot va hisob

Yangi xizmat (masalan `app/Services/Menu/ChefMenuService.php`) mavjud PDF kodidagi so'rovlar va formulalarni **takrorlaydi**; PDF kodi (`TestController`) o'zgartirilmaydi. Manba sifatida o'qilsin:
- taxminiy: `TestController::nextdaymenuPDF` + `resources/views/pdffile/technolog/alltable.blade.php`;
- haqiqiy: `TestController::activmenuPDF` + `resources/views/pdffile/technolog/activmenu.blade.php`.

Oshpazning bog'chasi — `ChildrenCountService::resolveKindgarden` dagi kabi (`$user->kindgarden()->first()`); yo'q bo'lsa — mavjud `KindgardenNotAssignedException` (`kindgarden_not_assigned`). Har bir yosh guruhi — bog'chaning `age_range` lari ichidan, menyu qatori bor bo'lganlari.

### 5.1 Haqiqiy menyu (bugun)

- **Bugungi kun yozuvi** — `days` jadvalidan **sana bo'yicha** topiladi: `days.day_number` = bugungi kun, `months.month_en` (inglizcha oy nomi, `days.month_id` orqali) = bugungi oy, `years.year_name` (`days.year_id` orqali) = bugungi yil; bugungi sana — Toshkent bo'yicha. Eng katta `id` ga tayanilmaydi: texnologda o'tgan kunlarni qo'shadigan vositalar bor (`storeDay`, `importExcel`, `assignPastDays`), shunda eng katta `id` bugun bo'lmay qolishi mumkin.
- Bunday yozuv yo'q (texnolog bugun kunni hali ochmagan) → haqiqiy menyu yo'q, `day_opened: false`.
- Guruh qatori: `number_childrens` (`day_id` = bugungi kun, `kingar_name_id` = bog'cha, `king_age_name_id` = guruh) → `kingar_children_number`, `workers_count`, `kingar_menu_id`.
- Tarkib: `active_menus` (`day_id` = bugungi kun, `title_menu_id` = `kingar_menu_id`, `age_range_id` = guruh) + `meal_times`, `food`, `products` join (PDF'dagidek), **qo'shimcha** `sizes` join — birlik uchun (haqiqiy PDF'da birlik qatori yo'q, ilovaga kerak).
- Xodimlar taomlari: `titlemenu_food` (`day_id` = **bugungi kun id − 1**, `worker_age_id` = guruh, `titlemenu_id` = `kingar_menu_id`) — PDF'dagidek aynan shunday (raqamlar mos kelishi uchun).

### 5.2 Taxminiy menyu (keyingi ish kuni)

- Guruh qatori: `nextday_nambers` (`kingar_name_id` = bog'cha, `king_age_name_id` = guruh). Qator yo'q bo'lsa — taxminiy menyu yo'q.
- Tarkib: `menu_compositions` (`title_menu_id` = `kingar_menu_id`, `age_range_id` = guruh) + join'lar (PDF'dagidek).
- Xodimlar taomlari: `titlemenu_food` (`day_id` = `Day::orderBy('id','DESC')->first()->id`, `worker_age_id` = guruh, `titlemenu_id` = `kingar_menu_id`) — PDF'dagidek aynan shunday.
- **Sana** (hech qachon o'tgan sana chiqmaydi):
  - bugungi kun ochilgan (`day_opened` true) → bugundan keyingi birinchi ish kuni;
  - ochilmagan va bugun ish kuni (dushanba–juma) → **bugun** (texnolog kunni ochmaguncha `nextday_nambers` aynan bugungi kun uchun turadi);
  - ochilmagan va bugun shanba/yakshanba → keyingi dushanba.
  *Eslatma:* PDF sanani doim "bugundan keyingi ish kuni" deb chiqaradi — ertalab kun ochilmaguncha bu noto'g'ri. Ilova to'g'ri sanani ko'rsatadi (ataylab qilingan farq); miqdorlar PDF bilan bir xil.

### 5.3 Miqdorlar (PDF formulasi)

- Faqat `products.hide = 1` bo'lgan mahsulotlar (PDF faqat shularni ko'rsatadi).
- **1 bola uchun** = tarkibdagi `weight` (xom qiymat).
- **Jami (taom bo'yicha)** = `kingar_children_number × weight ÷ products.div`, birligi `sizes.size_name`.
- **1 xodim uchun** = xodim taomlaridagi (`titlemenu_food.food_id`) **faqat 3-ovqat vaqti** (`menu_meal_time_id = 3`, tushlik) taomlarining mahsulot `weight` lari yig'indisi — PDF'dagidek (`$nextdaymenuitem[3][$tr->food_id]`).
- **Jami (xodimlar)** = `workers_count × (1 xodim uchun) ÷ div`.
- **Kun bo'yi jami** (bitta mahsulot uchun) = PDF'ning oxirgi "Жами махсулот миқдори" qatori = `(Σ weight bolalar uchun × kingar_children_number + Σ xodim weight × workers_count) ÷ div` — **har bir guruh uchun hisoblanib, bog'chaning barcha guruhlari bo'yicha qo'shiladi** (qarang 9-bo'lim, qaror 1).
- **Yaxlitlash — har bir PDF bilan bir xil**, shunda qo'lda solishtirishda raqamlar mos keladi: taxminiy menyu jamilari **2 xona** (`alltable.blade.php` — `number_format(…, 2)`), haqiqiy menyu jamilari **3 xona** (`activmenu.blade.php` — `printf("%01.3f")`). Yaxlitlash serverda PDF bilan aynan bir xil usulda qilinadi: taxminiy — `round(…, 2)` (`number_format` bilan teng), haqiqiy — `sprintf('%.3f')` (`printf` bilan teng; `round()` 0,001 ga farq qilishi mumkin edi — yakuniy tekshiruvda topilgan); javobda har bir menyu kuni uchun `precision` (2 yoki 3) beriladi. "1 bola / 1 xodim" qiymatlari — xom `weight`, yaxlitlanmaydi.

### 5.4 Tartib

- Ovqat vaqtlari: `menu_meal_time_id` o'sish tartibida, nomi `meal_times.meal_time_name` (bazadagidek).
- Taomlar ovqat vaqti ichida: **`menu_food_id` o'sish tartibida** — ikkala menyu uchun ham. (Haqiqiy PDF shunday tartiblaydi — `TestController.php:468-469`; taxminiy PDF faqat ovqat vaqti bo'yicha tartiblaydi, ichidagi tartib bazaga bog'liq, shuning uchun aniq tartib tanlandi.) *Eslatma:* PDF so'rovlarida `select` ro'yxati yo'q, join qilingan jadvallarning `id` si qatorning `id` sini bosib ketadi — yangi so'rovlarda ustunlar aniq tanlansin.
- Mahsulotlar taom ichida va "Kun bo'yi jami" da: `products.sort` bo'yicha (PDF ustunlari tartibi).
- Guruhlar: `age_ranges.id` bo'yicha.

### 5.5 Ertalabki yashirish oynasi (loyiha egasi talabi)

Har bir ish kuni ertalab **06:00 dan 09:30 gacha** (Toshkent) admin bolalar kelishini kutadi, bolalar soni aniq bo'lgach bugungi kun uchun **haqiqiy** menyularni va keyingi ish kuni uchun **taxminiy** menyularni biriktiradi. Shu oraliqda menyular chala yoki o'zgarib turgan bo'ladi, shuning uchun:

- **Dushanba–juma, 06:00 ≤ vaqt < 09:30** — API `hidden: true`, `visible_from: "09:30"` qaytaradi, `actual` va `estimate` — `null` (ma'lumot umuman yuborilmaydi).
- Qolgan vaqtda (00:00–06:00, 09:30 dan keyin, shanba/yakshanba) — odatdagidek.
- Chegara konstantalari bitta joyda (masalan `MenuWindow` klassi, `ChildrenCountWindow` uslubida), ilovada ham bitta joyda — bir xil qiymatlar.
- Ilova ham oynani **o'zi tekshiradi** (Toshkent vaqti, `uzTime` orqali): oyna ichida keshdagi menyu ham ko'rsatilmaydi — internetsiz holatda kechagi menyu chiqib qolmasin.

## 6. Server: API

`GET /api/v1/chef/menu` — `chef` guruhida (`auth:sanctum`), yangi `MenuController` + xizmat. Javob (namuna):

```json
{
  "today": "2026-11-28",
  "kindgarden": { "id": 17, "name": "Ангрен 1-ДМТТ" },
  "hidden": false,
  "visible_from": null,
  "day_opened": false,
  "actual": null,
  "estimate": {
    "date": "2026-11-30",
    "precision": 2,
    "groups": [
      {
        "age_range": { "id": 4, "name": "3-7 ёш" },
        "menu_name": "5-кун",
        "children_count": 45,
        "workers_count": 6,
        "meals": [
          { "id": 1, "name": "Нонушта", "foods": [
            { "id": 31, "name": "Сутли гуруч бўтқа", "products": [
              { "id": 7, "name": "Гуруч", "unit": "кг", "per_child": 25, "total": 1.13 }
            ] }
          ] }
        ],
        "workers": {
          "foods": [ { "id": 52, "name": "Мастава" } ],
          "products": [ { "id": 7, "name": "Гуруч", "unit": "кг", "per_person": 20, "total": 0.12 } ]
        }
      }
    ],
    "day_total": [ { "id": 7, "name": "Гуруч", "unit": "кг", "total": 3.27 } ]
  }
}
```

- `today` — Toshkent sanasi (ilova telefon soatiga emas, shunga tayanadi).
- `hidden` / `visible_from` — 5.5 oynasi ichida `true` / `"09:30"`, `actual` va `estimate` esa `null`; aks holda `false` / `null`.
- `day_opened` — bugungi sana uchun `days` yozuvi bor (5.1).
- `actual` — 5.1 bo'yicha (`day_opened` true va bog'cha uchun `number_childrens` qatori bo'lsa), aks holda `null`. Shakli `estimate` bilan bir xil (`date` = bugun, `precision` = 3).
- `estimate` — 5.2 bo'yicha, qator yo'q bo'lsa `null`.
- `workers` — xodim taomi yoki `workers_count` yo'q bo'lsa `null`.
- Faqat oshpazning o'z bog'chasi; narx/summa maydonlari yo'q.

## 7. Ilova

### 7.1 Joylashuv
- Yangi **"Menyu"** tabi, tartib: **Bosh, Menyu, Davomat, Xabarlar, Profil** (`mobile/src/navigation/MainTabs.tsx`). Yangi ikonka `components/icons/` da (react-native-svg, mavjud ikonkalar uslubida).
- Ekran `HeroScreen` asosida (B uslubi): hero'da "Menyu" sarlavhasi va bog'cha nomi chipi, pastda varaq (sheet), pull-to-refresh.

### 7.2 Tarkib (maket 01-menyu.html)
- **Almashtirgich** (segment): ikkala menyu bo'lishi mumkin bo'lganda — "Haqiqiy · ‹kun›" va "Taxminiy · ‹kun›". ‹kun› — sana bugun bo'lsa "Bugun", ertaga bo'lsa "Ertaga", aks holda hafta kuni nomi ("Dushanba"). Standart tanlov: haqiqiy menyu bor bo'lsa — haqiqiy, aks holda — taxminiy.
- **Dam olish kuni** (`today` shanba/yakshanba va `day_opened` false): almashtirgich ko'rsatilmaydi, faqat taxminiy menyu (maket, 1-telefon).
- **Belgi kartasi:** taxminiy — katta sariq **"TAXMINIY MENYU"** + "‹Hafta kuni, kun-oy› uchun. Haqiqiy menyu shu kuni tasdiqlanadi."; haqiqiy — yashil **"HAQIQIY MENYU"** + sana.
- **Guruh tugmalari** — bog'chada 2+ guruh bo'lsa; bitta bo'lsa ko'rsatilmaydi.
- **Ma'lumot qatori:** guruh nomi (bitta guruh bo'lsa), "N bola", "M xodim".
- **Ovqat vaqti** sarlavhasi (marjon rang, katta harf) → har bir taom kartasi: taom nomi, ustun sarlavhalari "Mahsulot · 1 bola · Jami", mahsulot qatorlari. Hammasi ochiq holda (bosib ochish yo'q).
- **Xodimlar ovqati · M kishi** — tanlangan guruhning `workers` bloki (ustunlar "1 xodim · Jami"); `null` bo'lsa ko'rsatilmaydi.
- **Kun bo'yi jami · ombordan olish** — `day_total` (barcha guruhlar, bolalar + xodimlar). Sarlavha ostida "Barcha guruhlar, bolalar va xodimlar" izohi (guruh tugmasiga bog'liq emasligi bilinsin).

### 7.3 Holatlar
- **Ertalabki oyna (5.5):** almashtirgich va ro'yxat o'rniga bitta karta (maketdagi 4-telefon kartasi uslubida, soat ikonkasi): **"Menyular tayyorlanmoqda"** + "Bolalar soni aniqlangach, 09:30 dan keyin bugungi haqiqiy va keyingi ish kuni taxminiy menyusi shu yerda chiqadi." Bu holat boshqa barcha holatlardan ustun (kesh bo'lsa ham).
- **Yuklanmoqda (kesh yo'q):** skelet kartalar (B dizayn `Skeleton`).
- **Haqiqiy tanlangan, lekin yo'q:** `day_opened` false → "Bugungi menyu hali tayyor emas" + "Texnolog kunni ochgandan keyin shu yerda chiqadi. Hozircha taxminiy menyuni ko'rishingiz mumkin." (maket, 4-telefon). `day_opened` true, `actual` null → "Bugun bog'changiz uchun menyu yo'q."
- **Taxminiy yo'q:** "Keyingi ish kuni menyusi hali tuzilmagan" + "Texnolog menyuni tuzgach shu yerda chiqadi."
- **Ikkalasi ham yo'q va dam olish kuni:** faqat taxminiy holati.
- **Xato, kesh yo'q:** B dizayndagi "Ma'lumotni yuklab bo'lmadi" + "Qayta urinish" (`LoadFailed`), matn `userFacingError` orqali.
- **Xato, kesh bor:** kesh ko'rsatiladi, ustida ogohlantirish (warn) qatori: "Internet yo'q · ‹HH:MM› dagi menyu" (maket, 4-telefon, `OfflinePill` uslubi yoki `Banner` warn).

### 7.4 Raqamlar formati
- Jami: serverdan kelgan qiymat, **aynan `precision` xona** bilan, vergul ajratgich bilan (taxminiy: 1.13 → "1,13", 2 → "2,00"; haqiqiy: 0.76 → "0,760") + bo'shliq + `unit` (bazadagidek, masalan "кг"). Ilova qayta yaxlitlamaydi — PDF bilan bir xil ko'rinadi.
- 1 bola / 1 xodim: xom qiymat, oxiridagi nollarsiz (25 → "25", 0.5 → "0,5") + " g". Agar mahsulotning birligi gramm emas bo'lsa (`div = 1`, masalan "дона") — " g" o'rniga `unit`.

### 7.5 Kesh va yangilanish
- react-query (`useQuery`), mavjud `focusManager` (ilova faollashganda yangilanadi) va pull-to-refresh.
- Oxirgi muvaffaqiyatli javob MMKV'da saqlanadi (alohida instance, masalan id `menu`, kalit `menu.last.v1`: `{ data, fetchedAt }`), ilova qayta ochilganda darhol ko'rsatiladi, keyin yangilanadi.
- 09:30 da (oyna tugaganda) ekran ochiq bo'lsa — menyu o'zi qayta so'raladi (masalan, oyna tugash vaqtiga taymer yoki ilova faollashganda tekshiruv), oshpaz "pastga tortish"ni bilishi shart bo'lmasin.
- **Eski kesh himoyasi:** keshdagi `actual.date` bugungi Toshkent sanasiga teng bo'lmasa — haqiqiy menyu ko'rsatilmaydi ("hali tayyor emas" holati). Taxminiy menyu keshdan ko'rsatilsa, belgi kartasidagi sana doim ko'rinadi.
- Chiqishda (`clearSession`) kesh tozalanadi (keyingi hisob boshqa bog'cha menyusini ko'rmasin).
- "Bolalar soni" muvaffaqiyatli yuborilgach menyu so'rovi yangilanadi (taxminiy jami miqdorlari o'zgaradi).

## 8. Tekshiruv

- **Server:** yangi API uchun feature testlar (bog'cha, guruhlar, ovqat vaqti/taom/mahsulot tuzilmasi, xodimlar bloki, kun bo'yi jami, `day_opened` true/false, dam olish kuni sanasi, boshqa bog'cha ma'lumoti chiqmasligi, `hide=0` mahsulot chiqmasligi, **ertalabki oyna**: ish kuni 05:59 — ko'rinadi, 06:00 va 09:29 — `hidden`, 09:30 — ko'rinadi, shanba 07:00 — ko'rinadi). Miqdorlar qo'lda PDF formulasi bilan hisoblangan kutilgan qiymatlarga solishtiriladi. Testlar ishlashi uchun SQLite muammosi hal qilinishi kerak (3-bo'lim).
- **Ilova:** jest — format funksiyalari, "qaysi holat ko'rsatiladi" sof funksiyasi (dam olish kuni, `day_opened`, kesh sanasi), ekran testlari (asosiy holatlar), kesh saqlash/tozalash.
- **Qo'lda:** bitta bog'cha uchun ilovadagi raqamlarni web'dagi PDF bilan solishtirish (haqiqiy va taxminiy).

## 9. Mening qarorlarim (loyiha egasi tekshirsin)

1. **Kun bo'yi jami — butun bog'cha bo'yicha** (barcha guruhlar qo'shiladi), chunki oshpaz ombordan bir marta oladi. PDF esa har bir guruh uchun alohida.
2. **Taxminiy menyu sanasi** — bugungi kun ochilganmi va bugun ish kunimi, shunga qarab (5.2); hech qachon o'tgan sana chiqmaydi. PDF'dagi "doim bugundan keyingi ish kuni" ertalab noto'g'ri bo'lgani uchun takrorlanmadi.
3. **Bugungi kun sana bo'yicha topiladi**, eng katta `id` bo'yicha emas (5.1) — texnolog o'tgan kun qo'shsa ham haqiqiy menyu yo'qolmaydi. Xodim taomlari esa PDF qoidasi bilan (raqamlar mos kelishi uchun).
4. **Yaxlitlash har bir PDF bilan bir xil:** taxminiy — 2 xona ("1,13 кг"), haqiqiy — 3 xona ("0,760 кг"). Ikki tabda xona soni farq qiladi, lekin har biri o'z PDF'i bilan aynan mos.
5. **Taomlar tartibi** — ovqat vaqti ichida taom `id` si bo'yicha, ikkala menyuda ham (5.4).
6. **Tab panelda "yangi" belgisi qilinmaydi** — maketda namuna sifatida turgan; uni yashirish uchun "ko'rildi" holatini saqlash kerak bo'ladi, foydasi kam.
7. **Taomlar doim ochiq** (bosib ochish yo'q) — oshxonada bir qo'l bilan aylantirib o'qish oson.
8. **Ertalabki oyna faqat ish kunlari** (dushanba–juma) — shanba/yakshanba admin menyu biriktirmaydi, shuning uchun dushanbaning taxminiy menyusi dam olish kuni ertalab ham ko'rinib turadi. 00:00–06:00 da menyu ko'rinadi (loyiha egasi aytgan oraliq — 06:00–09:30).
9. Ish `feature/mobile-ui-redesign` da davom etadi, avval `origin/master` qo'shiladi.
10. **Test bazasini tiklash shu ishga kiradi** — eski ikki migratsiya toza bazada yiqiladi (3-bo'lim); ularsiz yangi API'ni test qilib bo'lmaydi.

## 10. Builderga qoldirilganlar

- Xizmat/controller/test fayl nomlari va ichki tuzilishi; so'rovlar sonini kamaytirish (N+1 dan qochish).
- SQLite migratsiya muammosini qanday hal qilish (migratsiyalarni bo'lib yozish yoki alohida test bazasi) — ishchi bazaga tegmasdan.
- Ikonka chizmasi, skelet shakli, aniq bo'shliqlar — maket va B tokenlari doirasida.
- Ilova ichki modullari (`api/menu.ts`, `lib/menuView.ts`, komponentlar) nomlari.
