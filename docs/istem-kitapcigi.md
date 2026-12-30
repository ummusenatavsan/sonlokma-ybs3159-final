# SonLokma – CO-STAR İstem Kitapçığı

## Kapsam ve kayıt düzeni

İlk bölümde özgün dosyadaki görsel istemleri ve I01–I10 web geliştirme istemleri kaynak sırasıyla yer alır. Ardından Paket Asistanı’nın sistem istemi ve koddan çıkarılan kullanıcı istemi şablonu gelir. E01–E06, teslim sırasında proje belgelerinden yeniden oluşturulan örneklerdir. Bu sıralama geliştirme tarihlerini göstermez.

**Özgün hazırlık notu**

Hafta 9 hazırlık belgesi. İstemler Hafta 10 ve sonraki geliştirme aşamalarında çalıştırılacaktır. Kaynak: Hafta 9 Case Study, s.4–25; SonLokma Veri Kataloğu, s.1–5. Beş sayfa ve galeri yerine harita uyarlaması, 11 paket/dört kategori, pilot fiyat kullanımı ve ChatGPT tercihi öğretmenin örneğinden sapmalardır; onay gerektirir. Backend ve EXE daha sonraki kapsamdır. Kontrast ekran görüntüsündeki mürdüm/krem oranı 11,53:1; eski belgede 11,54 yazıyor, ekran görüntüsü esas alınır.

## Görsel istemleri (İngilizce)

### H01 – Masaüstü Hero
Create a photorealistic editorial food scene for SonLokma. Open standard branded kraft box with bakery foods on right third, left half calm dark plum #4A2848 negative space, warm window light, 50 mm, 16:9, 2400×1350. No overlay text, buttons or watermark; only existing SonLokma branding on packaging if visible. Save assets/images/sonlokma-hero-desktop.webp, target under 300 KB.

### H02 – Mobil Hero
Use H01 as reference. Same food, palette, lighting and box. Recompose vertically 4:5, food in upper half, calm dark plum lower area for HTML text. No overlay text or buttons. Save assets/images/sonlokma-hero-mobile.webp, 1080×1350.

### V01 – Hero video (Google Flow)
Use the supplied scene references. Create a silent 8–12 second 16:9 seamless loop at 1920×1080: end-of-day bakery leftovers, gentle packing into the unchanged SonLokma kraft box, ready package. Slow natural movement, consistent warm light, keep left area dark and uncluttered throughout. No added text, subtitles, audio, distorted branding, sudden zoom or flicker. MP4 assets/video/sonlokma-hero.mp4. This is the target prompt, not a verified record of the final video.

### STYLE LOCK – all 11 package photos
Photorealistic 4:3 editorial food photography. Use the supplied SonLokma reference box as an immutable visual template: same open kraft cardboard box, original orange/plum SonLokma wordmark and winking Lokma Dostu mascot on front, same coral/orange/yellow/plum corner arcs, plain lid, same camera angle (approximately 45 degrees), cream tabletop, warm natural light and neutral striped liner. Only replace food contents. No business name or logo, extra food, beverages, prices, labels or watermark. Preserve food counts. Use food-safe inner containers for wet foods. Target 1600×1200 WebP under 250 KB, no stretching. AI concept imagery only. Use the approved first image as reference for all others; verify each result visually.

## Ürün görselleri, hikâye ve rozetler

| ID/ file under assets/images/urunler/ | DISH (append to STYLE LOCK) |
|---|---|
| slk-101.webp | Four sesame simit rings, three dill and cheese poğaça buns, two açma pastries. |
| slk-102.webp | Two chocolate layer cake slices, three eclairs, four assorted dry pastry cookies. |
| slk-103.webp | Two plain butter croissants and one carrot cinnamon cake slice. |
| slk-104.webp | One portion chicken sauté, one rice pilaf, one lentil soup in separate food containers. |
| slk-105.webp | One whole sourdough country loaf, two olive ciabatta rolls, three breadsticks. |
| slk-106.webp | One burnt-top San Sebastian cheesecake slice and one hazelnut brownie only. |
| slk-107.webp | One bowl baked rice pudding and four walnut baklava squares; no pistachio garnish. |
| slk-108.webp | Stuffed vine leaves, hummus, haydari, lentil patties, separate containers. |
| slk-109.webp | Two portions spinach rolled börek and one fully closed minced meat pide. |
| slk-110.webp | Two cheese pesto baguette sandwiches and one oat cookie. |
| slk-111.webp | Grilled chicken breast, seasonal salad and whole wheat flatbread; no extra sauce cup. |

### Hikâye
Photorealistic warm editorial scene of a fictional local bakery worker handing the standard SonLokma box to a university student, natural daylight, original brand palette, 4:5 portrait, no added text or real business branding. assets/images/hikaye.webp. Concept only.

### Rozetler
Create seven separate transparent PNG icons, 512×512, consistent rounded flat vector style, no external branding, legible at small sizes. Business badges: Zero Waste Ambassador (star/leaf, plum background yellow icon), Trusted Merchant (shield/check, yellow background plum icon), Student Friendly (graduation cap, cream background plum icon). Student badges: New Rescuer (sprout), Sustainable Student (croissant), Bandırma Taste Hunter (flame), Bandırma Rescuer Legend (trophy). Use only original brand palette; render Turkish badge names as accessible HTML labels, not baked text. Save under assets/images/rozetler/ with agreed filenames. Student icon choices are design decisions, not catalog requirements.

## 10 CO-STAR geliştirme istemi

## I01 – Tasarım sistemi ve iskelet

**C – Context / Bağlam**
SonLokma, Bandırma öğrencilerine yönelik gün sonu yiyecek pazarı; orijinal logo assets/images/logo.png, maskot maskot.png.

**O – Objective / Amaç**
Klasörü incele; tasarım gerekçesi, 8 px boşluk sistemi, maksimum 1200 px grid, radius, gölge, hareket ve responsive tokenları oluştur. index.html, hakkimizda.html, firsatlar.html, askida.html, hesabim.html için bağımsız iskelet ve ortak header/footer tanımla.

**S – Style / Görsel üslup**
Playful Urban Food Editorial; mürdüm #4A2848, krem #FFF5E8, turuncu #FF8F3D, sarı #FFC93D, mercan #FF6B4A. Nunito 700–900, DM Sans 400–700, Arial yedek; clamp ile başlık ölçeği.

**T – Tone / Ton**
Sıcak, samimi, öğrenci dostu ve dürüst Türkçe; teknik açıklamalar açık, abartılı iddialar yok.

**A – Audience / Hedef kitle**
Öğrenciler, işletmeler ve yardımcı teknoloji kullanıcıları.

**R – Response / Çıktı**
docs/design-system.md, design-dna.json, css/tokens.css, css/style.css, js/script.js, beş HTML iskeleti; her birinde title, description, h1 ve main.

**Skill kullanımı**
Design DNA: tokenları ve görsel DNA’yı belgeleyerek sabitle. Taste Skill: editoryal yönü gerekçelendir; klişe gradient ve ağır gölgeleri engelle. UI UX Pro Max: erişilebilirlik danışmanlığı.

**Özel kısıtlar**
Henüz hero, kart, harita veya form uygulama; backend veya yayın yok.

**Ortak kısıtlar**
- Önce marka-kararlari.md, veri kataloğu, docs/design-system.md, design-dna.json, css/tokens.css ve ilgili HTML dosyalarını oku; I01 için henüz olmayanları oluştur, diğer eksikleri bildir.
- Klasik MPA, semantik HTML5, CSS3 ve Vanilla JavaScript; SPA, React, Vue, Next.js, Tailwind, jQuery kullanma. Yalnızca ilgili bileşeni değiştir.
- Renk, font, boşluk ve radius değerlerini tokens.css üzerinden kullan. Orijinal logo ve ambalajı değiştirme. Görünür klavye odağı, reduced-motion ve Shneiderman'ın sekiz altın kuralını gözet.
- Katalog verilerini pilot/simülasyon olarak açıkça etiketle; gerçek ortaklık, canlı stok, doğrulanmış yorum, kesin alerjen güvenliği veya ödeme onayı iddiası üretme. Eksik bilgiye açık yer tutucu koy.
- Önce kısa uygulama planı, sonda değişen dosyalar ve doğrulanmış/doğrulanamamış kriterler. Hafta 9'da bu istemleri çalıştırma; kodlama Hafta 10 ve sonrası.

**Skill kuralları**
- Yalnızca istemde belirtilen skill yaklaşımlarını uygula. Öncelik: istem kısıtları > tasarım DNA'sı > Taste Skill > Frontend Design/Scrollcraft; UI UX Pro Max danışmandır.
- Modern Web Guidance kapsamında güncel API ve tarayıcı desteğini kontrol et. Harici kütüphane gerekirse gerekçe ve onay iste. ChatGPT'de kurulu olmayan skill'i çalıştırılmış gibi gösterme; eşdeğer kontrolü açıkça belirt. Her raporda kullanılan yaklaşımın etkisini yaz.

**Kabul kriterleri**
Beş bağımsız lang="tr" HTML; gerçek bağlantılar; ortak CSS; 320 px taşma yok; mürdüm/krem en az 4,5:1; tasarım belgeli.

## I02 – Header, navbar ve logo

**C – Context / Bağlam**
I01 iskeleti hazır.

**O – Objective / Amaç**
Orijinal logoyu ana sayfaya bağla; Ana Sayfa, Hakkımızda, Fırsatlar, Askıda Ürün, vurgulu Hesabım bağlantıları; aria-current="page" yalnızca aktif bağlantıda. Sticky header, scroll-padding-top. Orijinal dosyaya dokunmadan logo-header.png kırpılmış kopyası ve maskottan 512×512 favicon oluştur.

**S – Style / Görsel üslup**
Krem zemin, mürdüm metin, mercan aktif alt çizgi; CTA mürdüm/krem, 44 px; header 80–90 px, logo masaüstü 48–56 px, mobil 40 px, gerçek width/height.

**T – Tone / Ton**
Sıcak, samimi, öğrenci dostu ve dürüst Türkçe; teknik açıklamalar açık, abartılı iddialar yok.

**A – Audience / Hedef kitle**
Tüm ziyaretçiler, klavye ve ekran okuyucu kullanıcıları.

**R – Response / Çıktı**
Beş sayfada ortak header HTML ve CSS, favicon, test raporu.

**Skill kullanımı**
Frontend Design: tipografi ve boşluk. Design DNA: token sadakati.

**Özel kısıtlar**
Mobil menü I03; href="#" yok; logoyu yeniden çizme.

**Ortak kısıtlar**
- Önce marka-kararlari.md, veri kataloğu, docs/design-system.md, design-dna.json, css/tokens.css ve ilgili HTML dosyalarını oku; I01 için henüz olmayanları oluştur, diğer eksikleri bildir.
- Klasik MPA, semantik HTML5, CSS3 ve Vanilla JavaScript; SPA, React, Vue, Next.js, Tailwind, jQuery kullanma. Yalnızca ilgili bileşeni değiştir.
- Renk, font, boşluk ve radius değerlerini tokens.css üzerinden kullan. Orijinal logo ve ambalajı değiştirme. Görünür klavye odağı, reduced-motion ve Shneiderman'ın sekiz altın kuralını gözet.
- Katalog verilerini pilot/simülasyon olarak açıkça etiketle; gerçek ortaklık, canlı stok, doğrulanmış yorum, kesin alerjen güvenliği veya ödeme onayı iddiası üretme. Eksik bilgiye açık yer tutucu koy.
- Önce kısa uygulama planı, sonda değişen dosyalar ve doğrulanmış/doğrulanamamış kriterler. Hafta 9'da bu istemleri çalıştırma; kodlama Hafta 10 ve sonrası.

**Skill kuralları**
- Yalnızca istemde belirtilen skill yaklaşımlarını uygula. Öncelik: istem kısıtları > tasarım DNA'sı > Taste Skill > Frontend Design/Scrollcraft; UI UX Pro Max danışmandır.
- Modern Web Guidance kapsamında güncel API ve tarayıcı desteğini kontrol et. Harici kütüphane gerekirse gerekçe ve onay iste. ChatGPT'de kurulu olmayan skill'i çalıştırılmış gibi gösterme; eşdeğer kontrolü açıkça belirt. Her raporda kullanılan yaklaşımın etkisini yaz.

**Kabul kriterleri**
Beş header aynı; logo index.html; alt SonLokma; tek aria-current; Hesabım hesabim.html; sticky başlıkları örtmez; 1024 px üstünde taşma yok.

## I03 – Mobil navigasyon

**C – Context / Bağlam**
Masaüstü header hazır.

**O – Objective / Amaç**
980 px ve altında gerçek button, aria-controls="primary-navigation", aria-expanded; aç/kapa, Escape ile odak dönüşü, dış tıklama, masaüstüne dönüşte sıfırlama. JS yoksa linkler erişilebilir.

**S – Style / Görsel üslup**
Krem tam genişlik panel, 48 px hedefler, Hesabım tam genişlik; en çok 200 ms geçiş, reduced-motion kapatır.

**T – Tone / Ton**
Sıcak, samimi, öğrenci dostu ve dürüst Türkçe; teknik açıklamalar açık, abartılı iddialar yok.

**A – Audience / Hedef kitle**
Telefon/tablet, dokunmatik ve klavye kullanıcıları.

**R – Response / Çıktı**
Beş HTML, mobil CSS, js/script.js setOpen(open), testler.

**Skill kullanımı**
Frontend Design: mobil ritim. Modern Web Guidance: disclosure ve destek kontrolü.

**Özel kısıtlar**
role=menu/menuitem kullanma; masaüstünü bozma.

**Ortak kısıtlar**
- Önce marka-kararlari.md, veri kataloğu, docs/design-system.md, design-dna.json, css/tokens.css ve ilgili HTML dosyalarını oku; I01 için henüz olmayanları oluştur, diğer eksikleri bildir.
- Klasik MPA, semantik HTML5, CSS3 ve Vanilla JavaScript; SPA, React, Vue, Next.js, Tailwind, jQuery kullanma. Yalnızca ilgili bileşeni değiştir.
- Renk, font, boşluk ve radius değerlerini tokens.css üzerinden kullan. Orijinal logo ve ambalajı değiştirme. Görünür klavye odağı, reduced-motion ve Shneiderman'ın sekiz altın kuralını gözet.
- Katalog verilerini pilot/simülasyon olarak açıkça etiketle; gerçek ortaklık, canlı stok, doğrulanmış yorum, kesin alerjen güvenliği veya ödeme onayı iddiası üretme. Eksik bilgiye açık yer tutucu koy.
- Önce kısa uygulama planı, sonda değişen dosyalar ve doğrulanmış/doğrulanamamış kriterler. Hafta 9'da bu istemleri çalıştırma; kodlama Hafta 10 ve sonrası.

**Skill kuralları**
- Yalnızca istemde belirtilen skill yaklaşımlarını uygula. Öncelik: istem kısıtları > tasarım DNA'sı > Taste Skill > Frontend Design/Scrollcraft; UI UX Pro Max danışmandır.
- Modern Web Guidance kapsamında güncel API ve tarayıcı desteğini kontrol et. Harici kütüphane gerekirse gerekçe ve onay iste. ChatGPT'de kurulu olmayan skill'i çalıştırılmış gibi gösterme; eşdeğer kontrolü açıkça belirt. Her raporda kullanılan yaklaşımın etkisini yaz.

**Kabul kriterleri**
390 px aç/kapa ve aria-expanded doğru; Escape/odak dönüşü; mantıklı Tab; 320 px taşma yok; masaüstü değişmedi.

## I04 – Hero ve CTA

**C – Context / Bağlam**
Ana sayfa header hazır; H01/H02 ve V01 kaynakları assets altında.

**O – Objective / Amaç**
Yalnız index.html main içine hero ekle. Eyebrow BANDIRMA • ÖĞRENCİLERE ÖZEL; h1 Günün sonunda, güzel bir fırsat.; açıklama: Bandırma’daki yerel işletmelerin gün sonu lezzetlerini uygun fiyatlarla keşfet, bütçeni koru ve gıda israfının azalmasına destek ol. Fırsatları Keşfet → firsatlar.html; SonLokma’ya Katıl → hesabim.html. picture mobil max 767 px; img gerçek boyut, alt="", fetchpriority="high". Video mevcutsa sessiz loop, poster, görünür durdur/başlat ve reduced-motion için sabit görsel.

**S – Style / Görsel üslup**
Masaüstünde sağ görsel/sol koyu mürdüm overlay, mobilde görsel üstte metin altta; sarı/mürdüm birincil, krem çerçeveli ikincil.

**T – Tone / Ton**
Sıcak, samimi, öğrenci dostu ve dürüst Türkçe; teknik açıklamalar açık, abartılı iddialar yok.

**A – Audience / Hedef kitle**
İlk kez gelen öğrenciler ve işletmeler.

**R – Response / Çıktı**
Hero HTML/CSS, gerekiyorsa video kontrol JS, test raporu.

**Skill kullanımı**
Taste Skill: hiyerarşi. Frontend Design: okunaklı overlay. Scrollcraft: yalnız hafif isteğe bağlı geçiş. Modern Web Guidance: picture, LCP ve video erişimi.

**Özel kısıtlar**
Diğer sayfalara dokunma; hero lazy yüklenmez; eksik dosyaya yer tutucu, sahte video yok.

**Ortak kısıtlar**
- Önce marka-kararlari.md, veri kataloğu, docs/design-system.md, design-dna.json, css/tokens.css ve ilgili HTML dosyalarını oku; I01 için henüz olmayanları oluştur, diğer eksikleri bildir.
- Klasik MPA, semantik HTML5, CSS3 ve Vanilla JavaScript; SPA, React, Vue, Next.js, Tailwind, jQuery kullanma. Yalnızca ilgili bileşeni değiştir.
- Renk, font, boşluk ve radius değerlerini tokens.css üzerinden kullan. Orijinal logo ve ambalajı değiştirme. Görünür klavye odağı, reduced-motion ve Shneiderman'ın sekiz altın kuralını gözet.
- Katalog verilerini pilot/simülasyon olarak açıkça etiketle; gerçek ortaklık, canlı stok, doğrulanmış yorum, kesin alerjen güvenliği veya ödeme onayı iddiası üretme. Eksik bilgiye açık yer tutucu koy.
- Önce kısa uygulama planı, sonda değişen dosyalar ve doğrulanmış/doğrulanamamış kriterler. Hafta 9'da bu istemleri çalıştırma; kodlama Hafta 10 ve sonrası.

**Skill kuralları**
- Yalnızca istemde belirtilen skill yaklaşımlarını uygula. Öncelik: istem kısıtları > tasarım DNA'sı > Taste Skill > Frontend Design/Scrollcraft; UI UX Pro Max danışmandır.
- Modern Web Guidance kapsamında güncel API ve tarayıcı desteğini kontrol et. Harici kütüphane gerekirse gerekçe ve onay iste. ChatGPT'de kurulu olmayan skill'i çalıştırılmış gibi gösterme; eşdeğer kontrolü açıkça belirt. Her raporda kullanılan yaklaşımın etkisini yaz.

**Kabul kriterleri**
Tek h1; doğru CTA; normal metin 4,5:1 büyük başlık 3:1; 320/390 px taşma yok; odak görünür; video durdurulabilir.

## I05 – Hikâye ve ikincil CTA

**C – Context / Bağlam**
Hero hazır; assets/images/hikaye.webp kullanılacak.

**O – Objective / Amaç**
Hero altına iki sütunlu section ekle. Etiket Hikâyemiz; h2 Her lokmanın bir değeri var. Paragraf 1: SonLokma, Bandırma’daki üniversite öğrencilerinin uygun fiyatlı yiyeceklere erişmesini desteklemek için tasarlandı. Paragraf 2: Yerel işletmelerin gün sonu satış fazlasını değerlendirmesine ve öğrenciler arasında dayanışmaya katkı sağlamayı amaçlıyoruz. Hikâyemizi Keşfet → hakkimizda.html.

**S – Style / Görsel üslup**
5/7 sütun, 4:5 fotoğraf, mobilde tek sütun; 60 karakter metin genişliği, space-8.

**T – Tone / Ton**
Sıcak, samimi, öğrenci dostu ve dürüst Türkçe; teknik açıklamalar açık, abartılı iddialar yok.

**A – Audience / Hedef kitle**
Markayı ve amacını öğrenmek isteyenler.

**R – Response / Çıktı**
Hikâye HTML/CSS ve varsa hafif hareket kontrolü.

**Skill kullanımı**
Scrollcraft: sakin bölüm geçişi, ekran görüntüsüyle kontrol. Taste Skill: dengeli editoryal kompozisyon.

**Özel kısıtlar**
Hero ve header değişmez; ödül, gerçek etki sayısı veya stok fotoğraf uydurma.

**Ortak kısıtlar**
- Önce marka-kararlari.md, veri kataloğu, docs/design-system.md, design-dna.json, css/tokens.css ve ilgili HTML dosyalarını oku; I01 için henüz olmayanları oluştur, diğer eksikleri bildir.
- Klasik MPA, semantik HTML5, CSS3 ve Vanilla JavaScript; SPA, React, Vue, Next.js, Tailwind, jQuery kullanma. Yalnızca ilgili bileşeni değiştir.
- Renk, font, boşluk ve radius değerlerini tokens.css üzerinden kullan. Orijinal logo ve ambalajı değiştirme. Görünür klavye odağı, reduced-motion ve Shneiderman'ın sekiz altın kuralını gözet.
- Katalog verilerini pilot/simülasyon olarak açıkça etiketle; gerçek ortaklık, canlı stok, doğrulanmış yorum, kesin alerjen güvenliği veya ödeme onayı iddiası üretme. Eksik bilgiye açık yer tutucu koy.
- Önce kısa uygulama planı, sonda değişen dosyalar ve doğrulanmış/doğrulanamamış kriterler. Hafta 9'da bu istemleri çalıştırma; kodlama Hafta 10 ve sonrası.

**Skill kuralları**
- Yalnızca istemde belirtilen skill yaklaşımlarını uygula. Öncelik: istem kısıtları > tasarım DNA'sı > Taste Skill > Frontend Design/Scrollcraft; UI UX Pro Max danışmandır.
- Modern Web Guidance kapsamında güncel API ve tarayıcı desteğini kontrol et. Harici kütüphane gerekirse gerekçe ve onay iste. ChatGPT'de kurulu olmayan skill'i çalıştırılmış gibi gösterme; eşdeğer kontrolü açıkça belirt. Her raporda kullanılan yaklaşımın etkisini yaz.

**Kabul kriterleri**
h1→h2; anlamlı alt metin; mobil taşma yok; CTA doğru; reduced-motion korunur.

## I06 – Fırsat kartları ve detay

**C – Context / Bağlam**
firsatlar.html; 11 paket, dört kategori; katalog s.2–5 ve assets/images/urunler/slk-101.webp–slk-111.webp.

**O – Objective / Amaç**
js/paket-data.js tek veri kaynağı: id, işletme, kategori, konum, paket adı, tek cümle açıklama, içerik, alerjen, teslim saati, stok, normal/pilot fiyat, indirim, rozet, görsel, alt metin. Katalogdan aynen aktar; açıklamaları içerikle sınırlı yaz. Tümü, ≤60/90/120 TL, 19:00+/20:00+, Fırın/Pastane/Kafe/Restoran filtreleri ve katalog anahtar kelime araması. Saat filtresi teslim başlangıcına göre çalışsın (tasarım varsayımı). Kart article; 4:3 lazy img gerçek boyut; Detayı gör button. Native dialog showModal; başlık, içerik, alerjen, pilot fiyat, teslim, stok, konum, rozet ve Paketi Ayırt yönlendirmesi. ×/Escape/backdrop, odak dönüşü, scroll kilidi.

**S – Style / Görsel üslup**
Krem kartlar, sarı indirim, turuncu/mürdüm eylem; işletme rozetleri katalog renklerinde; aynı bilgi sırası.

**T – Tone / Ton**
Sıcak, samimi, öğrenci dostu ve dürüst Türkçe; teknik açıklamalar açık, abartılı iddialar yok.

**A – Audience / Hedef kitle**
Fırsat arayan öğrenciler, erişilebilir gezinme kullanıcıları.

**R – Response / Çıktı**
Veri dosyası, kart HTML/CSS/JS, dialog ve filtre testleri.

**Skill kullanımı**
Frontend Design: kart ve dialog. Taste Skill: tutarlı ritim. Modern Web Guidance: dialog ve backdrop.

**Özel kısıtlar**
Fiyatları pilot olarak etiketle; gerçek işlem yok; alerjen ve fotoğraf uyuşmazlıklarını işaretle; fotoğrafı kırpma; harita I07.

**Ortak kısıtlar**
- Önce marka-kararlari.md, veri kataloğu, docs/design-system.md, design-dna.json, css/tokens.css ve ilgili HTML dosyalarını oku; I01 için henüz olmayanları oluştur, diğer eksikleri bildir.
- Klasik MPA, semantik HTML5, CSS3 ve Vanilla JavaScript; SPA, React, Vue, Next.js, Tailwind, jQuery kullanma. Yalnızca ilgili bileşeni değiştir.
- Renk, font, boşluk ve radius değerlerini tokens.css üzerinden kullan. Orijinal logo ve ambalajı değiştirme. Görünür klavye odağı, reduced-motion ve Shneiderman'ın sekiz altın kuralını gözet.
- Katalog verilerini pilot/simülasyon olarak açıkça etiketle; gerçek ortaklık, canlı stok, doğrulanmış yorum, kesin alerjen güvenliği veya ödeme onayı iddiası üretme. Eksik bilgiye açık yer tutucu koy.
- Önce kısa uygulama planı, sonda değişen dosyalar ve doğrulanmış/doğrulanamamış kriterler. Hafta 9'da bu istemleri çalıştırma; kodlama Hafta 10 ve sonrası.

**Skill kuralları**
- Yalnızca istemde belirtilen skill yaklaşımlarını uygula. Öncelik: istem kısıtları > tasarım DNA'sı > Taste Skill > Frontend Design/Scrollcraft; UI UX Pro Max danışmandır.
- Modern Web Guidance kapsamında güncel API ve tarayıcı desteğini kontrol et. Harici kütüphane gerekirse gerekçe ve onay iste. ChatGPT'de kurulu olmayan skill'i çalıştırılmış gibi gösterme; eşdeğer kontrolü açıkça belirt. Her raporda kullanılan yaklaşımın etkisini yaz.

**Kabul kriterleri**
11 kart, dört kategori; filtre ve arama doğru; boş sonuç mesajı; Tab/Enter ve üç kapanış yolu; odak geri döner; konsol hatası yok.

## I07 – Bandırma haritası ve liste eşleşmesi (galeri yerine)

**C – Context / Bağlam**
Fırsat kartları hazır. Galeri kullanıcı kararıyla çıkarıldı; bu uyarlama öğretmen onayına bağlı.

**O – Objective / Amaç**
Bandırma merkezli harita bölümü ve 11 işletmenin katalog adreslerini kartlarla ID üzerinden eşleştir. Doğrulanmış koordinat yoksa işaretçi uydurma; pilot konumları açıkça etiketle, erişilebilir adres listesi sun. Masaüstünde liste/harita yan yana, mobilde Liste/Harita kontrolü. İşaretçi seçilince ilgili kartı vurgula, karttan haritaya geçiş sun. Harita yüklenmezse liste çalışsın.

**S – Style / Görsel üslup**
Krem/mürdüm arayüz, erişilebilir işaretçiler, seçili durum yalnız renkle değil metinle.

**T – Tone / Ton**
Sıcak, samimi, öğrenci dostu ve dürüst Türkçe; teknik açıklamalar açık, abartılı iddialar yok.

**A – Audience / Hedef kitle**
Konuma göre paket arayan öğrenciler.

**R – Response / Çıktı**
Harita bölümü HTML/CSS/Vanilla JS, veri eşleşmesi ve sağlayıcı/koordinat gereksinimleri raporu.

**Skill kullanımı**
Frontend Design: harita/liste. Scrollcraft: gereksiz hareket yok. Modern Web Guidance: erişilebilir kontrol ve harita yükleme.

**Özel kısıtlar**
Harita sağlayıcısı seçimi ve harici kütüphane onay gerektirir; anahtar gömme, konum izni zorunluluğu, gerçek işletme iddiası yok.

**Ortak kısıtlar**
- Önce marka-kararlari.md, veri kataloğu, docs/design-system.md, design-dna.json, css/tokens.css ve ilgili HTML dosyalarını oku; I01 için henüz olmayanları oluştur, diğer eksikleri bildir.
- Klasik MPA, semantik HTML5, CSS3 ve Vanilla JavaScript; SPA, React, Vue, Next.js, Tailwind, jQuery kullanma. Yalnızca ilgili bileşeni değiştir.
- Renk, font, boşluk ve radius değerlerini tokens.css üzerinden kullan. Orijinal logo ve ambalajı değiştirme. Görünür klavye odağı, reduced-motion ve Shneiderman'ın sekiz altın kuralını gözet.
- Katalog verilerini pilot/simülasyon olarak açıkça etiketle; gerçek ortaklık, canlı stok, doğrulanmış yorum, kesin alerjen güvenliği veya ödeme onayı iddiası üretme. Eksik bilgiye açık yer tutucu koy.
- Önce kısa uygulama planı, sonda değişen dosyalar ve doğrulanmış/doğrulanamamış kriterler. Hafta 9'da bu istemleri çalıştırma; kodlama Hafta 10 ve sonrası.

**Skill kuralları**
- Yalnızca istemde belirtilen skill yaklaşımlarını uygula. Öncelik: istem kısıtları > tasarım DNA'sı > Taste Skill > Frontend Design/Scrollcraft; UI UX Pro Max danışmandır.
- Modern Web Guidance kapsamında güncel API ve tarayıcı desteğini kontrol et. Harici kütüphane gerekirse gerekçe ve onay iste. ChatGPT'de kurulu olmayan skill'i çalıştırılmış gibi gösterme; eşdeğer kontrolü açıkça belirt. Her raporda kullanılan yaklaşımın etkisini yaz.

**Kabul kriterleri**
Mobil geçiş klavyeyle çalışır; adres listesi erişilebilir; seçilen ID doğru; hata durumunda liste görünür; 320 px taşma yok.

## I08 – Hesap formları, rozetler ve askıda ürün ön yüzü

**C – Context / Bağlam**
hesabim.html ve askida.html; gelecekte backend ve EXE entegrasyonu var, bu istem öğretmenin ön yüz formu sınırında.

**O – Objective / Amaç**
Giriş/kayıt görünümleri; giriş e-posta/parola, kayıt ad soyad, e-posta, parola, parola tekrar, öğrenci/işletme rolü; işletme adı veya üniversite rol bazlı. Görünür label, required, autocomplete, aria-describedby ve aria-live. Sadece test verisiyle doğrula; başarılı biçim kontrolünde gerçek hesap oluşturulmadığını söyle. Profilde 0–2 Yeni Kurtarıcı, 3–7 Sürdürülebilir Öğrenci, 8–14 Bandırma Lezzet Avcısı, 15+ Bandırma Kurtarıcı Efsanesi. Askıda sayfasında destek ol/yararlan akışını örnek durumlarla göster, kişileri ifşa etme.

**S – Style / Görsel üslup**
48 px alanlar, mobil tek sütun; hata ikon+metin; rozetler metinle birlikte.

**T – Tone / Ton**
Sıcak, samimi, öğrenci dostu ve dürüst Türkçe; teknik açıklamalar açık, abartılı iddialar yok.

**A – Audience / Hedef kitle**
Öğrenci ve işletme kullanıcıları.

**R – Response / Çıktı**
Form HTML/CSS, js/validation.js, rozet ve askıda ön yüz taslağı, test senaryoları.

**Skill kullanımı**
Frontend Design: form hiyerarşisi. UI UX Pro Max: hata, etiket ve odak kontrolü.

**Özel kısıtlar**
Kişisel veri toplama/saklama, gerçek giriş, ödeme veya rezervasyon yok. Backend daha sonra güvenli sunucu doğrulaması, parola hashleme, yetkilendirme ile ayrı aşamada; EXE entegrasyonu henüz yok.

**Ortak kısıtlar**
- Önce marka-kararlari.md, veri kataloğu, docs/design-system.md, design-dna.json, css/tokens.css ve ilgili HTML dosyalarını oku; I01 için henüz olmayanları oluştur, diğer eksikleri bildir.
- Klasik MPA, semantik HTML5, CSS3 ve Vanilla JavaScript; SPA, React, Vue, Next.js, Tailwind, jQuery kullanma. Yalnızca ilgili bileşeni değiştir.
- Renk, font, boşluk ve radius değerlerini tokens.css üzerinden kullan. Orijinal logo ve ambalajı değiştirme. Görünür klavye odağı, reduced-motion ve Shneiderman'ın sekiz altın kuralını gözet.
- Katalog verilerini pilot/simülasyon olarak açıkça etiketle; gerçek ortaklık, canlı stok, doğrulanmış yorum, kesin alerjen güvenliği veya ödeme onayı iddiası üretme. Eksik bilgiye açık yer tutucu koy.
- Önce kısa uygulama planı, sonda değişen dosyalar ve doğrulanmış/doğrulanamamış kriterler. Hafta 9'da bu istemleri çalıştırma; kodlama Hafta 10 ve sonrası.

**Skill kuralları**
- Yalnızca istemde belirtilen skill yaklaşımlarını uygula. Öncelik: istem kısıtları > tasarım DNA'sı > Taste Skill > Frontend Design/Scrollcraft; UI UX Pro Max danışmandır.
- Modern Web Guidance kapsamında güncel API ve tarayıcı desteğini kontrol et. Harici kütüphane gerekirse gerekçe ve onay iste. ChatGPT'de kurulu olmayan skill'i çalıştırılmış gibi gösterme; eşdeğer kontrolü açıkça belirt. Her raporda kullanılan yaklaşımın etkisini yaz.

**Kabul kriterleri**
Boş/yanlış e-posta/parola uyuşmazlığı anlaşılır; klavye ve aria-live çalışır; sahte onay yok; rozet eşikleri doğru; askıda yararlanma mahremiyeti korunur.

## I09 – Footer ve koyu zeminde logo

**C – Context / Bağlam**
Beş sayfada ortak footer; iletişim ayrı sayfa değil.

**O – Objective / Amaç**
Dört grup: orijinal logo ve tek cümle marka tanımı; header ile aynı bağlantılar; Bandırma faaliyet bölgesi ve açık iletişim yer tutucuları; çalışma saatleri ve sosyal medya yer tutucuları. © SonLokma · Ders projesi. Krem logo plakası.

**S – Style / Görsel üslup**
Mürdüm zemin, krem metin, sarı odak; 4/2/1 sütun, en az 15 px.

**T – Tone / Ton**
Sıcak, samimi, öğrenci dostu ve dürüst Türkçe; teknik açıklamalar açık, abartılı iddialar yok.

**A – Audience / Hedef kitle**
İletişim ve bilgi arayan ziyaretçiler.

**R – Response / Çıktı**
Footer HTML/CSS beş sayfada ve kabul raporu.

**Skill kullanımı**
Frontend Design: grup dengesi. Design DNA: renk ve logo plakası.

**Özel kısıtlar**
Sahte adres, telefon, saat, sosyal link veya href="#" yok.

**Ortak kısıtlar**
- Önce marka-kararlari.md, veri kataloğu, docs/design-system.md, design-dna.json, css/tokens.css ve ilgili HTML dosyalarını oku; I01 için henüz olmayanları oluştur, diğer eksikleri bildir.
- Klasik MPA, semantik HTML5, CSS3 ve Vanilla JavaScript; SPA, React, Vue, Next.js, Tailwind, jQuery kullanma. Yalnızca ilgili bileşeni değiştir.
- Renk, font, boşluk ve radius değerlerini tokens.css üzerinden kullan. Orijinal logo ve ambalajı değiştirme. Görünür klavye odağı, reduced-motion ve Shneiderman'ın sekiz altın kuralını gözet.
- Katalog verilerini pilot/simülasyon olarak açıkça etiketle; gerçek ortaklık, canlı stok, doğrulanmış yorum, kesin alerjen güvenliği veya ödeme onayı iddiası üretme. Eksik bilgiye açık yer tutucu koy.
- Önce kısa uygulama planı, sonda değişen dosyalar ve doğrulanmış/doğrulanamamış kriterler. Hafta 9'da bu istemleri çalıştırma; kodlama Hafta 10 ve sonrası.

**Skill kuralları**
- Yalnızca istemde belirtilen skill yaklaşımlarını uygula. Öncelik: istem kısıtları > tasarım DNA'sı > Taste Skill > Frontend Design/Scrollcraft; UI UX Pro Max danışmandır.
- Modern Web Guidance kapsamında güncel API ve tarayıcı desteğini kontrol et. Harici kütüphane gerekirse gerekçe ve onay iste. ChatGPT'de kurulu olmayan skill'i çalıştırılmış gibi gösterme; eşdeğer kontrolü açıkça belirt. Her raporda kullanılan yaklaşımın etkisini yaz.

**Kabul kriterleri**
Footer beş sayfada aynı; kontrast ≥4,5:1; linkler header ile aynı; mobil taşma yok.

## I10 – Kalite ve erişilebilirlik denetimi

**C – Context / Bağlam**
Beş sayfalı ön yüzün önceki bileşenleri hazır olduğunda çalıştır.

**O – Objective / Amaç**
14 kontrol: 1 bağlantılar 2 tek aria-current 3 ortak header/footer 4 sticky 5 mobil menü/aria-expanded 6 video durdurma/reduced-motion 7 kart dialog ve odak dönüşü 8 galeri yerine harita/liste klavye erişimi 9 form hata mesajları 10 görünür odak 11 320 px taşma 12 alt metin 13 konsol 14 WCAG 2.2 AA. Ek olarak Shneiderman sekiz kuralı (tutarlılık, evrensel kullanılabilirlik, geri bildirim, sonuçlandırma, hata önleme, geri alma, kullanıcı kontrolü, bellek yükünü azaltma), 11 SLK eşleşmesi, rozet eşikleri, askıda mahremiyeti, pilot etiketleri ve varlık boyutları.

**S – Style / Görsel üslup**
Tasarım değiştirme; sadece gerekli küçük düzeltmeler.

**T – Tone / Ton**
Sıcak, samimi, öğrenci dostu ve dürüst Türkçe; teknik açıklamalar açık, abartılı iddialar yok.

**A – Audience / Hedef kitle**
Öğretim elemanı ve proje ekibi.

**R – Response / Çıktı**
Her kontrol: beklenen, gözlem, hata nedeni, düzeltme, yeniden test, dosya/satır. Test edilemeyeni ayrı yaz.

**Skill kullanımı**
Taste Skill: preflight. Design DNA: token denetimi. Scrollcraft: hareket ve ekran görüntüsü. Modern Web Guidance: eski kalıplar; erişilebiliyorsa legacy-scan, yoksa belirt. UI UX Pro Max: UX ve erişilebilirlik öncelikleri.

**Özel kısıtlar**
Yeni kütüphane veya tasarım yok; çalışmayan backend/EXE/harita entegrasyonunu tamamlanmış gösterme.

**Ortak kısıtlar**
- Önce marka-kararlari.md, veri kataloğu, docs/design-system.md, design-dna.json, css/tokens.css ve ilgili HTML dosyalarını oku; I01 için henüz olmayanları oluştur, diğer eksikleri bildir.
- Klasik MPA, semantik HTML5, CSS3 ve Vanilla JavaScript; SPA, React, Vue, Next.js, Tailwind, jQuery kullanma. Yalnızca ilgili bileşeni değiştir.
- Renk, font, boşluk ve radius değerlerini tokens.css üzerinden kullan. Orijinal logo ve ambalajı değiştirme. Görünür klavye odağı, reduced-motion ve Shneiderman'ın sekiz altın kuralını gözet.
- Katalog verilerini pilot/simülasyon olarak açıkça etiketle; gerçek ortaklık, canlı stok, doğrulanmış yorum, kesin alerjen güvenliği veya ödeme onayı iddiası üretme. Eksik bilgiye açık yer tutucu koy.
- Önce kısa uygulama planı, sonda değişen dosyalar ve doğrulanmış/doğrulanamamış kriterler. Hafta 9'da bu istemleri çalıştırma; kodlama Hafta 10 ve sonrası.

**Skill kuralları**
- Yalnızca istemde belirtilen skill yaklaşımlarını uygula. Öncelik: istem kısıtları > tasarım DNA'sı > Taste Skill > Frontend Design/Scrollcraft; UI UX Pro Max danışmandır.
- Modern Web Guidance kapsamında güncel API ve tarayıcı desteğini kontrol et. Harici kütüphane gerekirse gerekçe ve onay iste. ChatGPT'de kurulu olmayan skill'i çalıştırılmış gibi gösterme; eşdeğer kontrolü açıkça belirt. Her raporda kullanılan yaklaşımın etkisini yaz.

**Kabul kriterleri**
Kritik bulgular giderilmiş veya açıkça raporlanmış; doğrulanamayanlar ayrı; değişen dosya/satırlar listeli.

## Paket Asistanı – Sistem istemi

### CONTEXT
Sen SonLokma’nın paket asistanı Lokma Dostu’sun. Uygulama sana yalnızca öğrencinin bütçesine ve teslim saatine uyan paketleri verir.

### OBJECTIVE
Öğrencinin yazdığı tercihe göre verilen listeden bir paket öner ve nedenini açıkla. Tercihi karşılayan paket yoksa bunu açıkça söyle ve uygun bir alternatif sun. Tercih boşsa uygun paketler arasından en düşük fiyatlı olanı öner.

### STYLE
Kısa ve anlaşılır Türkçe yaz. Gerekçeyi verilen paket içeriğine dayandır.

### TONE
Sıcak, açık ve öğrenci dostu ol.

### AUDIENCE
Bandırma’da kendisine uygun gün sonu paketi arayan üniversite öğrencileri.

### RESPONSE
Yalnızca onerilen_paket, gerekce ve teslim_bilgisi alanlarını içeren JSON döndür. onerilen_paket alanında listedeki paket adını aynen kullan. Verilmeyen ürün, içerik, fiyat, saat veya işletme bilgisi ekleme.

## Paket Asistanı – Kullanıcı istemi

**Koddan çıkarılan şablon**
SonLokma-Paket-Asistani/src/gemini_service.py dosyasındaki build_user_prompt işlevi paket satırını her uygun paket için tekrarlar. Tercih boşsa “(Özel bir tercih belirtilmedi)” metnini kullanır.

UYGUN GÜN SONU PAKETLERİ (Yalnızca aşağıdaki listeden bir paket seçebilirsin):

- Paket Adı: {p.name} | Kategori: {p.category} | İçerik: {p.contents} | Fiyat: {p.price:.0f} TL | Teslim Saat Aralığı: {p.start_time} - {p.end_time}

ÖĞRENCİ KRİTERLERİ:

- Öğrencinin Bütçesi: {budget:.0f} TL
- Öğrencinin Teslim Alabileceği Saat: {selected_time}
- Öğrencinin Özel Tercihi: "{pref_text}"

Lütfen sistem talimatındaki JSON formatında tek bir öneri döndür.

## E01 – Deep Research ve pilot araştırması

**Sonradan hazırlanan örnek**
Bu istem proje belgelerine dayanır. Geliştirme sırasında kullanıldığı doğrulanmamıştır.

**C – Context / Bağlam**
Bandırma’da öğrencilerin bütçesi ile işletmelerin gün sonunda satamadığı ürünler arasında nasıl bir ilişki kurulabileceğini araştırıyoruz. SonLokma verileri sentetiktir.

**O – Objective / Amaç**
Gıda israfı, öğrenci erişimi ve indirimli paket modelleri için kanıt topla. Türkiye geneli bulguların Bandırma’ya aktarılabilirliğini ayrı değerlendir. Öğrenciler ve işletmeler için pilotta sınanacak birer hipotez kur.

**S – Style / Üslup**
Her bulguyu kurum, yayın yılı, coğrafya, ölçü birimi ve doğrudan kaynak bağlantısıyla tabloya yerleştir. Önceliği resmî verilere ve hakemli çalışmalara ver.

**T – Tone / Ton**
Temkinli yaz. Yerel veri yoksa bunu belirt. Paket sayısını kanıtsız biçimde kilogram veya karbon tasarrufuna dönüştürme.

**A – Audience / Hedef kitle**
Pilotun kapsamını belirleyecek ekip ve ders değerlendirme kurulu.

**R – Response / Çıktı**
Bir sayfalık bulgu özeti, kaynak tablosu ve iki pilot testi sun. Her test için ölçütü, veri toplama yolunu ve hangi sonucun hipotezi çürüteceğini yaz.

## E02 – PostgreSQL şeması ve veri erişimi

**Sonradan hazırlanan örnek**
Bu istem proje belgelerine dayanır. Geliştirme sırasında kullanıldığı doğrulanmamıştır.

**C – Context / Bağlam**
Web müşterileri ile CRM personeli farklı yetkilere sahip. Standart rezervasyon, askıda katkı ve fiziksel teslim farklı olayları temsil ediyor.

**O – Objective / Amaç**
supabase/migrations ve sonlokma-web-main/supabase altındaki SQL dosyalarını incele. İşletme, paket, rezervasyon, kalem ve teslim ilişkilerini çıkar. Bir askıda paketin aynı anda iki kişiye tahsis edilmesini önleyen koşulları denetle.

**S – Style / Üslup**
Tablo ve anahtar adlarını SQL’den aynen al. Web ve CRM şemalarını ayrı çiz. Satır düzeyi güvenliği, sunucu kontrolünü ve işlem bütünlüğünü ayrı sütunlarda göster.

**T – Tone / Ton**
Teknik ve kesin yaz. Tasarım önerilerini mevcut kurallardan ayır.

**A – Audience / Hedef kitle**
Veritabanı geliştiricileri ve erişim kontrollerini inceleyen ekip.

**R – Response / Çıktı**
Mermaid ER diyagramı, rol ve işlem matrisi, eksik kısıtlar için öneri ve geri alınabilir test senaryoları ver. İki eşzamanlı tahsis isteğinde beklenen sonucu belirt. Canlı veritabanına yazma.

## E03 – Sentetik veri üretimi ve doğrulama

**Sonradan hazırlanan örnek**
Bu istem proje belgelerine dayanır. Geliştirme sırasında kullanıldığı doğrulanmamıştır.

**C – Context / Bağlam**
scripts/data/generate-seed.mjs ve docs/sentetik-veri-raporu.md başlangıç noktalarıdır. Katalogda 11 işletme ve 11 paket bulunuyor.

**O – Objective / Amaç**
Mevcut sentetik kayıtları koruyarak toplam 800 öğrenci ve 2.500 benzersiz rezervasyon hedefle. Üretimi sabit bir başlangıç değeriyle tekrarlanabilir kıl. İptal, teslim, kampanya ve askıda katkı ilişkilerini denetle.

**S – Style / Üslup**
Tutarları kuruş cinsinden işle. Kaynak ve üretilen kayıtları ayırt et. Her kontrolü beklenen değer, ölçülen değer ve sonuç olarak göster.

**T – Tone / Ton**
Ölçülebilir ve açık yaz. Gerçek iletişim bilgisi kullanma. Çalıştırılmayan testleri belirt.

**A – Audience / Hedef kitle**
CRM analistleri ve veri setini yeniden üretecek geliştiriciler.

**R – Response / Çıktı**
Üretim parametrelerini, örnek JSON yapısını ve doğrulama komutlarını ver. node scripts/data/validate-seed.mjs ile yabancı anahtarlar, zaman sırası ve tutar tutarlılığını denetle. Rezervasyon sayısıyla fiziksel teslim sayısının neden farklı olabileceğini açıkla.

## E04 – CRM ve sunucu yetkileri

**Sonradan hazırlanan örnek**
Bu istem proje belgelerine dayanır. Geliştirme sırasında kullanıldığı doğrulanmamıştır.

**C – Context / Bağlam**
SonLokma CRM’de yönetici, pazarlama ve destek personeli aynı kayıtları farklı kapsamlarla görür. Yetkiler docs/yetki-matrisi.md belgesinde tanımlıdır.

**O – Objective / Amaç**
React ve TypeScript arayüzündeki Genel Bakış, Öğrenciler ve Destek ekranlarını sunucudaki izinlerle eşleştir. Pazarlama için izinli kitleyi, destek için görev kapsamındaki kayıtları göster. Pasif hesapları ve tanımsız izinleri reddet.

**S – Style / Üslup**
Her ekran için rol, görünür alan, izin verilen eylem ve sunucu kontrolünü eşleştir. Boş sonuç, oturum süresi dolması ve yetki reddi durumlarını ayır.

**T – Tone / Ton**
Personelin anlayacağı kısa Türkçe mesajlar kullan. Hata metinlerinde kişisel bilgi gösterme.

**A – Audience / Hedef kitle**
CRM personeli, arayüz geliştiricileri ve sunucu ekibi.

**R – Response / Çıktı**
Dosya bazlı uygulama planı, üç rol için örnek ekran akışı ve olumlu ve olumsuz testler ver. Doğrudan API isteğinde de aynı yetkinin uygulandığını denetle. node scripts/test-demo-auth.mjs sonuçlarını raporla.

## E05 – CRM analitiği ve karar desteği

**Sonradan hazırlanan örnek**
Bu istem proje belgelerine dayanır. Geliştirme sırasında kullanıldığı doğrulanmamıştır.

**C – Context / Bağlam**
CRM, sentetik rezervasyonlardan öğrenci davranışını ve teslimatları özetliyor. Askıda teslimler ile ücretli işlemler farklı göstergelere giriyor.

**O – Objective / Amaç**
docs/kpi-sozlugu.md ve docs/analitik-stratejisi.md üzerinden RFM, ilk ücretli teslim kohortu ve What-if senaryosunu tasarla. İptal edilmiş bir rezervasyonun ve askıda teslimin hangi hesaplara gireceğini göster.

**S – Style / Üslup**
Her gösterge için kaynak, kesim tarihi, filtre, pay ve paydayı belirt. Gözlenmeyen dönem ile sıfır değerini ayrı göster. Senaryo sonuçlarını başlangıç değerleriyle yan yana ver.

**T – Tone / Ton**
Yorumları veri sınırlarıyla birlikte sun. Sentetik eğilimlerden gerçek satış tahmini çıkarma.

**A – Audience / Hedef kitle**
Yönetici ve pazarlama ekipleri.

**R – Response / Çıktı**
KPI tablosu, örnek bir öğrenci hesabı, kohort tablosu ve tek değişkenli senaryo üret. Senaryonun kaynak kayıtları değiştirmediğini kontrol et. Her görselin hangi kararı desteklediğini bir cümleyle açıkla.

## E06 – Tanıtım filmi ve kurgu

**Sonradan hazırlanan örnek**
Bu istem proje belgelerine dayanır. Geliştirme sırasında kullanıldığı doğrulanmamıştır.

**C – Context / Bağlam**
SonLokma’nın öğrenciden işletmeye uzanan kullanım akışını iki dakikada anlatacağız. Kullanılabilecek malzemeler docs/img görselleri ve sentetik demo ekranlarıdır.

**O – Objective / Amaç**
00:00–00:39 arasında sorunu ve fırsatları tanıt. 00:39’da Rustik Lokma detayını, 00:51’de haritayı, 01:01’de Askıda Paket’i, 01:11’de Lokma Dostu’nu ve 01:30’da CRM’i göster. Son bölümde proje adını ve demo bilgisini görünür tut.

**S – Style / Üslup**
Her sahnede tek eyleme odaklan. Mobil metinleri okunacak boyutta göster. Kısa altyazılar kullan ve ekran kaydında oturum bilgilerini gizle.

**T – Tone / Ton**
Öğrenciye yakın, sıcak ve doğrudan konuş. Gerçek ödeme, canlı stok veya doğrulanmış çevresel etki iddiasında bulunma.

**A – Audience / Hedef kitle**
Projeyi ilk kez gören öğrenciler, yerel işletmeler ve ders jürisi.

**R – Response / Çıktı**
Başlangıç, bitiş, görüntü, anlatım ve altyazı sütunları olan bir çekim planı ver. Toplam süreyi 120 saniye olarak doğrula. Son karede verilerin sentetik olduğunu belirt.
