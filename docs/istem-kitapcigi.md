# SonLokma – CO-STAR İstem Kitapçığı

## Bandırma’da gün sonu paketleri

Bir öğrenci akşam 19.00’da teslim alabileceği, bütçesine uygun bir paket arıyor. Bu kitapçık, öğrencinin ilk gördüğü ekrandan işletme ve CRM kayıtlarına kadar aynı süreci farklı görevler üzerinden ele alıyor.

**İstemleri nasıl okumalı?**
W01–W11, ekip tarafından sağlanan Word örneğinin güncel proje dosyalarına uyarlanmış sürümleridir. Her istem bağlamı, amacı, üslubu, tonu, hedef kitleyi ve beklenen çıktıyı tanımlar. 

**Hafta 11   /   Müşteri İlişkileri Yönetimi**
CRM00 ortak proje talimatıdır. CRM01–CRM16, Hafta 11 atölyesindeki 16 istemin SonLokma uyarlamasıdır. RFM karşılaştırması iki ayrı sınıflandırmanın aynı öğrenciye nasıl uygulandığını gösterir. Testler beklenen sonuçları tarif eder.

**Kaynak ve kapsam**
Paket Asistanı’nın sistem metni ve kullanıcı şablonu uygulamadaki kayıtlara dayanır. E01–E07, proje belgelerinden sonradan hazırlanan örneklerdir. İlk kitapçıktaki görsel istemleri ve I01–I10 metinleri arşiv bölümünde korunmuştur. Bölüm sırası kullanım tarihlerini göstermez.

## Web istemlerinin ortak kuralları

**Proje sınırı**
W01–W11 içindeki göreli yolları sonlokma-web-main klasöründen çöz. Başlamadan önce ilgili HTML, CSS ve JavaScript dosyalarını oku. Önce mevcut davranışı, sonra hedeflenen değişikliği yaz. Kapsam dışındaki sayfaları ve CRM kodunu değiştirme.

**Kaynaklar arasındaki farklar**
İlk tasarımdan sonra değişen bağlantıları güncel HTML dosyalarından kontrol et. Projede harita Fırsatlar sayfasının içindedir. Bu yüzden harita.html yerine firsatlar.html#harita yolunu kullan. Mobil alt menünün kaldırıldığı revizyonu ve güncel üst menüyü esas al. Alt bilgide mevcut sekiz politika düğmesini koru.

**Beceri ve araç seçimi**
W01–W05 için marka, tipografi ve duyarlı yerleşim kurallarını incele. W06–W10 için veri bağlama, form durumları ve klavye yönetimine odaklan. W11 için tarayıcı testlerini ve erişilebilirlik kontrollerini kullan. Yalnızca erişebildiğin araçları raporla. Her aracın hangi kararı etkilediğini bir cümleyle belirt.

**Marka ve erişilebilirlik**
Renk, yazı tipi ve boşluklar için css/tokens.css dosyasındaki değişkenleri kullan. Logoyu ve maskotu koru. Etkileşimli öğelere görünür odak ver. Kullanıcı hareketi azaltmayı seçtiğinde dekoratif hareketi durdur. Hata veya seçim durumunu yalnızca renkle anlatma.

**Demo sınırları**
Örnek işlemleri yerel demoda ve yalnız sentetik verilerle dene. Gerçek kimlik belgesi, kart, parola veya iletişim bilgisi ekleme. Yayındaki katalogda işlem yapılamıyorsa kullanıcıya görüntüleyebileceği seçenekleri açıkla.

**Teslim biçimi**
Her istemin sonunda değişen dosyaları ve gerekçeyi yaz. Ardından test adımlarını, beklenen sonucu, gözlemi ve varsa kanıtı listele. Her maddeye geçti, başarısız veya doğrulanamadı durumlarından birini ver. Çalıştırılmamış testlerin nedenini belirt.

## W01 – Tasarım sistemi ve sayfa iskeleti

**C – Context / Bağlam**
SonLokma’nın ziyaretçi sitesi Bandırma’da gün sonunda indirimli paket arayan öğrencilere hizmet veriyor. Ön yüz mimarı olarak sonlokma-web-main içinde çalış. Önce css/tokens.css, css/style.css, js/script.js ve index.html dosyalarını incele. Ortak bileşenlerin hangi sayfalarda tekrarlandığını çıkar.

**O – Objective / Amaç**
Ana sayfa, Hakkımızda, Fırsatlar, Paket Ayırt, Hesabım, İletişim ve sipariş sonucu sayfaları için bir şablon haritası oluştur. Her sayfada dil, benzersiz başlık, ana içeriğe geçiş, gezinme, main ve footer sırasını tanımla. İçerik genişliğini 1200 piksel ile sınırla. Boşluklarda 8 pikselin katlarını esas al.

**S – Style / Üslup**
Başlıklarda Baloo 2, gövdede Nunito Sans kullan. Krem #FFF5E8 zeminde mürdüm #4A2848 metin kullan. Ana eylemi mercan #C4422A ile vurgula. Turuncu #FF8F3D ve sarı #FFC93D için okunabilirlik ölçümü yap.

**T – Tone / Ton**
Öğrenciye kısa fiillerle yol göster. “Fırsatları Keşfet” gibi bağlantının hedefini anlatan ifadeler seç.

**A – Audience / Hedef kitle**
Telefonda tek elle gezinen öğrencileri ve ortak bileşenleri sürdürecek geliştiricileri düşün.

**R – Response / Çıktı**
Önce sayfa ve ortak bileşen tablosunu ver. Ardından her değişken için mevcut değer, kullanım yeri ve gerekiyorsa önerilen düzeltmeyi göster. Son olarak örnek bir iskelet ile dosya bazlı değişiklik listesini sun.

**Beceri kullanımı**
frontend-design ve sonlokma-brand-identity ile renk ve yazı tipi kararlarını, responsive-web-design ile içerik genişliğini denetle.

**Özel kısıtlar**
Çok sayfalı HTML yapısını koru. CRM’nin React bileşenlerini buraya taşıma. Harita için firsatlar.html#harita bağlantısını kullan. Bu aşamada oturum veya sipariş davranışını değiştirme.

**Örnek test**
Ana sayfada tarayıcı yakınlaştırmasını %200 yap. Başlığı ve ana eylemi kesen bir kapsayıcı varsa seçiciyi, hesaplanan genişliği ve önerilen düzeltmeyi kaydet.

**Kabul kriterleri**
320 pikselde yatay kaydırma oluşmasın. 1440 pikselde içerik genişliği sınırı korunsun. Her belgede lang="tr", tek main ve içeriğe özgü h1 bulunsun. Normal metin için ölçtüğün kontrastı 4,5:1 eşiğiyle karşılaştır.

## W02 – Üst menü, yönlendirme ve orijinal logo

**C – Context / Bağlam**
Bir öğrenci Fırsatlar sayfasına doğrudan bağlantıyla geldiğinde nerede olduğunu ve nasıl ana sayfaya döneceğini anlamalı. index.html ile firsatlar.html içindeki header yapılarını karşılaştır. assets/image/logo/SonLokma_Yazisiz.png dosyasının ölçülerini doğrula.

**O – Objective / Amaç**
Logo bağlantısını index.html adresine bağla ve erişilebilir adını “SonLokma — Ana Sayfa” yap. Ana Sayfa, Hakkımızda, Fırsatlar ve İletişim bağlantılarını sırala. Askıda Paket ile Paket Ayırt hedeflerinin farklı işlem başlattığını görünür kıl. Giriş yapmış ve misafir kullanıcı için hesap alanının durumlarını tanımla.

**S – Style / Üslup**
Logonun doğal oranını koru. Görsel yüklenmeden önce yerini ayır. Aktif sayfayı renk ve alt çizgiyle göster. Klavye odağını aktif sayfa stilinden ayırt edilebilir yap.

**T – Tone / Ton**
Kullanıcıya ne olacağını söyle. “Paket Ayırt” eylemini satın alma tamamlanmış gibi ifade etme.

**A – Audience / Hedef kitle**
İlk ziyaretinde menüyü tarayan öğrenci ile hesabına dönmek isteyen işletme temsilcisini ayrı ayrı ele al.

**R – Response / Çıktı**
Menü etiketi, hedef, oturum koşulu ve aktif durumdan oluşan bir tablo üret. İki sayfanın header farklarını ve değiştirilecek HTML ile CSS seçicilerini listele. Menü sırasını klavyeyle gösteren bir test akışı ekle.

**Beceri kullanımı**
frontend-development ile bağlantı hedeflerini, sonlokma-brand-identity ile logonun açık ve koyu yüzeylerdeki kullanımını kontrol et.

**Özel kısıtlar**
Orijinal logoyu yeniden çizme, renklendirme veya kırpma. Aynı satıra sığmayan bağlantıları gizleme. Mobil menü davranışını W03 ile birlikte değerlendir.

**Örnek test**
Fırsatlar sayfasını doğrudan aç. Tab ile logoya ilerle, Enter ile ana sayfaya geç ve tarayıcıdan geri dön. Her adım için adresi ve etkin menü öğesini kaydet.

**Kabul kriterleri**
Logo her sayfadan ana sayfaya dönsün. Fırsatlar açıkken yalnız ilgili sayfa bağlantısı aria-current="page" taşısın. Askıda Paket bağlantısı paket.html#askida-paket hedefine ulaşsın. Yakınlaştırmada logo ve hesap düğmesi çakışmasın.

## W03 – Mobil menü ve klavye odağı

**C – Context / Bağlam**
Word örneğindeki mobil revizyonda sabit alt menü kaldırılıyor. Küçük ekranda üst menü, hamburger düğmesi ve içerik arasındaki geçişi incele. Özellikle menü açıkken telefonu döndüren kullanıcıyı düşün.

**O – Objective / Amaç**
Bir düğmeyle açılıp kapanan gezinme alanı kur. Düğmenin aria-controls değeri menünün kimliğiyle eşleşsin. Açılışta aria-expanded değerini güncelle. Bağlantı seçildiğinde menüyü kapat. Escape ile kapatıldığında odağı açan düğmeye döndür. Masaüstü düzenine geçince varsa kaydırma kilidini temizle.

**S – Style / Üslup**
Kontroller için en az 44 × 44 piksel dokunma alanı hedefle. Uzun Türkçe etiketleri kesmeden satıra geçir. Hareket azaltma tercihinde kayma animasyonunu kaldır.

**T – Tone / Ton**
Düğmenin erişilebilir adını durumuna göre “Menüyü aç” ve “Menüyü kapat” olarak değiştir.

**A – Audience / Hedef kitle**
Klavye, dokunma veya ekran okuyucu kullanan öğrencileri kapsa. Yatay ekranda düşük görünüm yüksekliğini hesaba kat.

**R – Response / Çıktı**
Kapalı, açık, bağlantı seçildi ve masaüstüne geçildi durumları için odak, görünürlük ve kaydırma davranışını tabloya dök. js/script.js içinde olay dinleyicilerinin nerede bağlandığını belirt.

**Beceri kullanımı**
mobile-first-ui-ux ile dokunma alanlarını, web-testing ile odak sırasını ve ekran döndürüldüğünde değişen menü durumunu incele.

**Özel kısıtlar**
İkinci bir sabit alt menü ekleme. Kapalı menü bağlantılarını Tab sırasından çıkar. Tam ekran modal kullanırsan arka plandaki kontrolleri geçici olarak etkileşime kapat.

**Örnek test**
Menü açıkken ekranı yatay konuma getir. Son bağlantıya ulaş, menüyü kapat ve içeriği kaydır. Kapanışta görünmeyen bir katman dokunmaları engelliyorsa ilgili öğeyi belirt.

**Kabul kriterleri**
390 pikselde aç, son bağlantıya kadar ilerle, Escape ile kapat ve yeniden aç. 1024 piksele genişletip tekrar daralt. Menü tek dokunuşla açılmalı, içerik kayabilmeli ve aynı bağlantı iki kez tetiklenmemeli.

## W04 – Ana sayfa açılışı ve eylem düğmeleri

**C – Context / Bağlam**
Ana sayfayı ilk kez açan bir öğrenci indirimli paketleri incelemek veya başka bir öğrenciye destek olmak istiyor. index.html içindeki pack-hero alanını, js/home-pack.js dosyasını ve kullanılan görselleri incele.

**O – Objective / Amaç**
Başlıkta gün sonu paketinin faydasını bir cümleyle anlat. “Fırsatları Keşfet” düğmesini firsatlar.html adresine, “Askıda Paket Bırak” düğmesini paket.html#askida-paket adresine bağla. Hikâye geçişini #hikaye-baslik ile ilişkilendir. Medya gecikse bile iki eylemi kullanılabilir tut.

**S – Style / Üslup**
Masaüstünde metin ile ürün kutusu için ayrı alanlar ayır. Mobilde başlığı, kısa açıklamayı ve eylemleri okuma sırasıyla yerleştir. Görsel üzerindeki yazıların en açık ve en koyu karedeki kontrastını ölç.

**T – Tone / Ton**
İndirimli öğün arayan öğrenciye samimi hitap et. Kesin tasarruf yüzdesi, stok veya teslim garantisi verme.

**A – Audience / Hedef kitle**
Küçük ekran, yavaş bağlantı ve hareket hassasiyeti olan ziyaretçilerin aynı içeriğe ulaşmasını sağla.

**R – Response / Çıktı**
İki başlık önerisi ver ve daha anlaşılır olanı gerekçelendir. 390 ve 1440 piksel için yerleşim sırasını tarif et. Kaynak yüklenmediğinde gösterilecek görünümü ve test adımlarını ekle.

**Beceri kullanımı**
frontend-design ile başlık hiyerarşisini, responsive-web-design ile farklı ekranlarda kutu görselinin kırpılmasını denetle.

**Özel kısıtlar**
Ana başlığı görsel içine gömme. Video kullanılıyorsa sesi otomatik başlatma. Hareket azaltıldığında veya oynatma engellendiğinde sabit görsel sun. Diğer sayfalara büyük açılış alanını kopyalama.

**Örnek test**
Açılışı önce çevrim içi, sonra yalnız görsel isteği engellenmiş halde kaydet. İki durumda ilk görünen eylemin metnini ve ekranın üst kenarına uzaklığını karşılaştır.

**Kabul kriterleri**
Medya isteğini engelleyerek sayfayı yenile. Başlık ve iki eylem erişilebilir kalsın. Klavyeyle her hedefe ulaş ve geri dön. Görsel yüklenince düğmelerin konum değiştirmediğini önce ve sonra ölç.

## W05 – Hikâye bölümü ve ikincil eylem

**C – Context / Bağlam**
Ana sayfadaki ilk çağrıdan sonra öğrenci SonLokma’nın neden kurulduğunu merak ediyor. Mevcut home-story alanını ve hakkimizda.html içeriğini karşılaştır. Aynı paragrafı iki yerde tekrarlamadan kısa bir geçiş tasarla.

**O – Objective / Amaç**
“Her lokma, yeni bir fırsat.” başlığını h2 olarak kullan. Gün sonunda elinde ürün kalan bir fırınla bütçesine uygun öğün arayan öğrenciyi iki kısa paragrafta buluştur. Askıda destek ile indirimli alışverişi ayrı cümlelerde açıkla. “Hikâyemizi Keşfet” bağlantısıyla ayrıntıya geç.

**S – Style / Üslup**
Masaüstünde görsel ve metni 5/7 sütun oranında yerleştir. 768 piksel altında 4:5 oranlı görsel üstte, metin ve bağlantı altta olsun. Görselin anlamlı kısmını kırpma. Bölümün adını aria-labelledby ile hikaye-baslik öğesine bağla.

**T – Tone / Ton**
Sıcak, saygılı ve somut yaz. Öğrencinin maddi durumuna ilişkin varsayım kurma. Örnek hikâyeyi gerçekleşmiş bir müşteri yorumu gibi sunma.

**A – Audience / Hedef kitle**
Sistemi ilk kez gören öğrenci ile ürünlerini nasıl değerlendirebileceğini merak eden işletme sahibini birlikte düşün.

**R – Response / Çıktı**
En fazla 80 kelimelik bölüm metni, görsel için bağlama uygun alternatif metin ve eylem etiketini ver. Ardından başlık hiyerarşisini ve bağlantı hedefini gösteren HTML parçasını sun.

**Beceri kullanımı**
sonlokma-brand-identity ile hikâyenin dilini, mobile-first-ui-ux ile görsel ve metnin okuma sırasını değerlendir.

**Özel kısıtlar**
Doğrulanmamış ortaklık, kurtarılan öğün sayısı veya çevresel kazanım ekleme. İkincil düğmenin ana sayfadaki birincil eylemle görsel olarak yarışmasını önle.

**Örnek test**
Başlık listesini ekran okuyucuda aç. Ana başlıktan hikâye başlığına geç ve bağlantıyı etkinleştir. Hedef sayfada önceki metni tamamlayan ilk bilgiyi raporla.

**Kabul kriterleri**
Hikâye bağlantısına klavyeyle geçildiğinde başlık sabit menünün altında kalmasın. Görsel kapalıyken anlam korunsun. 767 ve 768 pikselde metin sırası doğru olsun. Hakkımızda bağlantısı gerçek dosyaya açılsın.

## W06 – Fırsat kartları ve paket detay penceresi

**C – Context / Bağlam**
Katalogdaki 11 paket arasından bütçesine uygun bir seçenek arayan öğrenci, kartta gördüğü bilgiyi ayrıntı penceresinde doğrulamak istiyor. firsatlar.html ve data/urunler.json içindeki P001 kaydını örnek al.

**O – Objective / Amaç**
Kategori seçildiğinde kartları filtrele ve sonuç sayısını bildir. Kart üzerindeki ad, görsel, fiyat ve işletmeyi kayıt kimliğine bağla. Ayrıntıda içerikleri, olası alerjenleri ve doğrulama notunu ayrı göster. Filtre değiştiğinde eski paketin bilgilerini temizle. Pencere kapanınca seçilen karta dön.

**S – Style / Üslup**
4:3 görsellerin genişlik ve yüksekliğini ayır. Fiyatı hızlı taranacak biçimde, uyarıyı okunabilir gövde boyutunda göster. Dar ekranda kapatma düğmesi ve başlık görünür kalsın.

**T – Tone / Ton**
İçerik belirsizse bunu açıkça söyle. “Alerjen bilgisini işletmeyle doğrula” ifadesini ürün güvenliği garantisine çevirmeden kullan.

**A – Audience / Hedef kitle**
Bütçeyi karşılaştıran, alerjen bilgisini arayan veya ekran okuyucuyla kartlar arasında gezen öğrencileri kapsa.

**R – Response / Çıktı**
Kart ve pencere için JSON alanlarını yan yana eşleştir. P001 üzerinden açma, kapatma, filtreleme ve paketi seçme akışını yaz. Boş sonuç, kırık görsel ve eksik fiyat durumları için birer örnek metin ekle.

**Beceri kullanımı**
frontend-development ile kayıt eşlemesini, web-testing ile filtre sonrası klavye odağını denetle.

**Özel kısıtlar**
Fiyatı kod içine sabitleme. Eksik fiyata sıfır atama. İndirim karşılaştırması için kaynağı olmayan eski fiyat üretme. Ürünün başlığını işletme kimliği yerine kullanma.

**Örnek test**
Fırın Paketleri filtresini seç, Rustik Lokma’yı aç ve kapat. Filtreyi değiştirip yeni kartı aç. İlk ve ikinci pencerenin ürün kimliği, başlık ve fiyat alanlarını karşılaştır.

**Kabul kriterleri**
Mevcut veriyle Rustik Lokma 75 TL ve B001 işletmesiyle eşleşsin. Detayda rustik ekmek, zeytinli ekmek ve grissini görünsün. Escape sonrası odak karta dönsün. İkinci ürün açıldığında önceki alerjen bilgisi kalmasın.

## W07 – Harita, işletme listesi ve konum izni

**C – Context / Bağlam**
Bandırma’daki bir öğrenci seçtiği paketi nereden alacağını görmek istiyor. firsatlar.html#harita bölümünü ve Leaflet kullanımını incele. İşletme ile ürünleri isletmeId üzerinden bağla. Harita yüklenmeden de kullanılabilecek bir liste kur.

**O – Objective / Amaç**
Listeden işletme seçildiğinde aynı kimliğe ait işaretçiyi vurgula. İşaretçiye tıklanınca ilgili kartı görünür yap. Filtre değişirse listede ve haritada aynı işletmeleri göster. Konum iznini yalnızca öğrenci “Konumumu göster” eylemini seçince iste. İzin reddinde Bandırma görünümünü koru.

**S – Style / Üslup**
1024 piksel ve üzerinde listeye yaklaşık %35, haritaya %65 alan ayır. Daha dar ekranlarda tek sütun kullan. Seçili işletmeyi renk, simge ve metinle belirt. Hareket azaltıldığında animasyonlu yakınlaştırmayı kapat.

**T – Tone / Ton**
“Konumunu paylaşmadan işletmelere bakabilirsin” gibi seçenek sunan bir dil kullan. Kullanıcıyı yeniden izin vermeye zorlama.

**A – Audience / Hedef kitle**
Konumunu paylaşmayan, yavaş bağlantı kullanan veya haritada klavye ile gezinen öğrencileri düşün.

**R – Response / Çıktı**
Liste, işaretçi ve ayrıntı penceresi arasındaki olayları tabloya dök. P001 seçiminin B001 işletmesine nasıl ulaştığını göster. Konum reddi ve harita katmanı hatası için iki ayrı test yaz.

**Beceri kullanımı**
responsive-web-design ile sütun geçişini, web-testing ile işaretçi ve liste arasındaki kimlik eşleşmesini kontrol et.

**Özel kısıtlar**
Konumu kalıcı olarak saklama. Kaynakta bulunmayan mesafe veya yürüyüş süresi ekleme. İşaretçi seçildiğinde kullanıcıyı kendiliğinden rezervasyona gönderme.

**Örnek test**
B001 seçiliyken onu dışlayan bir filtre uygula. Önceki işletmenin işaretçisi, liste vurgusu ve açık pencere birlikte temizlensin. Filtreyi kaldırıp işletmeyi yeniden seç.

**Kabul kriterleri**
Konum izni verilmeden tarayıcı izin penceresi açılmasın. Harita katmanı engellendiğinde listeden ayrıntıya erişilebilsin. 1023 ve 1024 pikselde kontroller görünür kalsın. Tab ile harita dışına çıkılabilsin.

## W08 – Paket ayırtma ve Askıda Paket

**C – Context / Bağlam**
Bir öğrenci kendi adına paket ayırırken başka bir ziyaretçi bir öğrenciye katkıda bulunmak istiyor. paket.html, js/orders.js ve js/donation.js üzerinden bu iki işlemin başlangıcını, önizlemesini ve sonuçlarını ayrı incele.

**O – Objective / Amaç**
Paket kimliğini gelen bağlantıdan al ve katalogla doğrula. İşletme değiştiğinde geçersiz paketi temizle. Adedi pozitif tam sayıyla sınırla. Birim fiyatı ve toplamı her değişimde güncelle. Önizlemede işlem türü, ürün, adet ve tutarı göster. Düzenlemeye dönüldüğünde geçerli seçimleri koru.

**S – Style / Üslup**
Paket Ayırt ve Askıda Paket seçeneklerinin hangisinin etkin olduğunu metinle göster. Form hatalarını alanın altına yerleştir. Mobilde uzun özetin sonundaki düzeltme ve onay düğmelerini erişilebilir tut.

**T – Tone / Ton**
Paketin kimin için ayrıldığını her adımda açıkla. Demo sonucunda “Örnek işlem tamamlandı” gibi bir ifade kullan.

**A – Audience / Hedef kitle**
Kendi teslim saatini planlayan öğrenci ile destek bırakmak isteyen gönüllünün ihtiyaçlarını ayır.

**R – Response / Çıktı**
İki akış için giriş, form, önizleme, onay ve hata durumlarını çiz. Sentetik örnekte P001 için iki adet seçildiğinde 2 × 75 TL = 150 TL hesabını göster. Çift tıklama ve geri dönüş için test ver.

**Beceri kullanımı**
frontend-development ile tutar ve durum geçişlerini, web-testing ile tekrarlanan onay isteklerini incele.

**Özel kısıtlar**
Salt okunur katalogda işlem başlatma. Gerçek ödeme veya kart bilgisi isteme. Askıda katkı kaydını fiziksel teslim olarak sayma. Onay süresince ikinci gönderimi engelle.

**Örnek test**
Önizlemede iki paketi tek pakete düşür. Toplamın 150 TL’den 75 TL’ye güncellendiğini ve eski tutarın onaya taşınmadığını kontrol et. İşlemi tamamlamadan geri dön.

**Kabul kriterleri**
Sıfır, negatif ve kesirli adetler reddedilsin. Eksik fiyatla onaya geçilemesin. #askida-paket doğru bölümü açsın. Önizleme kapandığında odak tetikleyiciye dönsün. İki hızlı tıklamayla tek işlem oluşsun.

## W09 – Üyelik, giriş ve öğrenci doğrulaması

**C – Context / Bağlam**
Öğrenci ile işletme aynı üyelik penceresini kullanıyor. js/member-registration.js, js/university-picker.js ve hesabim.html üzerinden giriş, kayıt ve doğrulama durumlarını incele. Web üyeliği ile CRM personel oturumunu ayrı tut.

**O – Objective / Amaç**
Öğrenci kaydında ilk adımın zorunlu alanlarını doğrula, ardından kurum seçimi ve doğrulama adımına geç. Geri dönüldüğünde uygun alanları koru. İşletme tipine geçildiğinde öğrenciye özgü verileri temizle. Parola eşleşmesi, gösterme ve gizleme kontrollerini mevcut kurallara bağla.

**S – Style / Üslup**
Masaüstünde ortalanmış, küçük ekranda tam genişlikte erişilebilir pencere kullan. Her alanı görünür etiketle bağla. İlk hataya odaklan ve hata açıklamasını ekran okuyucunun erişebileceği şekilde ilişkilendir.

**T – Tone / Ton**
“E-posta adresini kontrol et” gibi çözüm öneren metinler yaz. Başarısız girişte hesap varlığını açıklamayan ortak mesaj kullan.

**A – Audience / Hedef kitle**
İlk kez kaydolan öğrenci, kurumsal bilgilerini giren işletme ve oturumunu yeniden açan üyeyi ayrı düşün.

**R – Response / Çıktı**
Rol ve adım bazında alan, zorunluluk, hata mesajı ve sonraki adımı gösteren tablo hazırla. Örnek bir öğrenci girişiyle başarısız doğrulama ve yeniden deneme adımlarını göster.

**Beceri kullanımı**
mobile-first-ui-ux ile mobil klavye açıldığında alanların görünürlüğünü, web-testing ile rol değişimlerini denetle.

**Özel kısıtlar**
Yalnızca sentetik kimlik ve örnek belge kullan. Parolayı, doğrulama kodunu veya belge içeriğini günlüklere yazma. Ön yüz doğrulamasını sunucu onayı gibi sunma.

**Örnek test**
Öğrenci kaydında ikinci adıma ulaş, geri dön ve işletmeyi seç. Gizli öğrenci alanlarının gönderilecek veride bulunmadığını alan adlarıyla göster. Değerleri rapora koyma.

**Kabul kriterleri**
Eksik alanla ilerleme engellensin. Geri ve ileri geçişleri yinelenen kayıt oluşturmasın. Rol değişiminde ilgisiz zorunlu alanlar kaydı engellemesin. Escape ile kapanıştan sonra odak giriş düğmesine dönsün.

## W10 – Alt bilgi ve politika pencereleri

**C – Context / Bağlam**
Öğrenci paket ayırmadan önce teslim veya iptal koşullarına bakmak istiyor. index.html altındaki footer-policy düğmelerini ve politika-penceresi bileşenini incele. Ortak alt bilgi kullanan sayfalardaki farkları çıkar.

**O – Objective / Amaç**
Logo, hızlı bağlantılar, iletişim ve politikaları gruplandır. Güvenlik, sürdürülebilirlik, gizlilik, koşullar, sıkça sorulan sorular, askıda paket, iade ve teslim başlıklarını mevcut data-policy değerleriyle eşleştir. Düğme seçildiğinde tek bir pencerede doğru başlığı ve içeriği göster.

**S – Style / Üslup**
Geniş ekranda dört, tablette iki ve telefonda tek sütunu dene. Koyu zeminde orijinal logo ve odak halkası okunur kalsın. Uzun metinde pencere içeriğini kaydırılabilir yap.

**T – Tone / Ton**
Öğrencinin aradığı cevabı ilk paragrafta ver. Belgeye dayanmayan süre, ücret veya kesin iade taahhüdü ekleme.

**A – Audience / Hedef kitle**
İletişim arayan ziyaretçi ile işlemi sırasında koşulları inceleyen öğrenciye hızlı bir dönüş yolu sun.

**R – Response / Çıktı**
Sekiz düğme için kaynak anahtarı, başlık, açılış ve kapanış sonrası odak noktası tablosu üret. Bozuk hedefleri ve içeriği bulunamayan düğmeleri ayrıca belirt.

**Beceri kullanımı**
frontend-design ile sütunları ve logo kontrastını, web-testing ile pencerenin yeniden açılışını kontrol et.

**Özel kısıtlar**
Yeni politika metni uydurma. Doğrulanmamış sosyal medya adreslerini yayına alma. İçerik yüklenmeden önce boş pencere açma. Her açılışta ikinci bir olay dinleyicisi oluşturma.

**Örnek test**
Önce gizlilik penceresini açıp sonuna kadar kaydır. Kapatıp teslim başlığını seç. Yeni metin en baştan başlamalı ve önceki başlığın adı ekran okuyucuda kalmamalı.

**Kabul kriterleri**
Her düğmeyi sırayla aç. Pencere adı ve içerik aynı konuya ait olsun. Kapatma düğmesi ve Escape odağı doğru bağlantıya geri taşısın. 320 pikselde uzun bağlantılar taşmasın. Kapanışta arka plan yeniden kayabilsin.

## W11 – Kalite ve erişilebilirlik denetimi

**C – Context / Bağlam**
Teslim öncesinde bir öğrencinin ana sayfadan teklif bulup paket detayına ulaşmasını, haritayı kullanmasını ve işlem önizlemesine geçmesini denetle. Ziyaretçi kataloğu ile yerel işlem demosunda kullanılabilen özellikleri baştan ayır.

**O – Objective / Amaç**
320, 390, 768, 1024 ve 1440 piksel genişliklerde aynı yolu izle. Yalnız klavyeyle menüyü, kartları ve pencereleri dene. Konum iznini reddet, medya yüklemesini engelle ve boş filtre sonucunu kontrol et. Son olarak hareket azaltma açıkken akışı yinele.

**S – Style / Üslup**
Her bulguyu sayfa, ekran genişliği, adımlar, beklenen davranış, gözlem ve kanıtla kaydet. İşlemi durduran sorunları önce sırala. Görsel farklar için aynı ekran ölçüsünde önce ve sonra görüntüsü kullan.

**T – Tone / Ton**
“Navigasyon bozuk” gibi genel ifadeler yerine hangi adımda hangi kontrolün erişilemediğini yaz. Tekrarlanamayan durumu açıkça belirt.

**A – Audience / Hedef kitle**
Düzeltmeyi uygulayacak geliştirici ile teslimi inceleyen öğretim elemanının aynı yolu izleyebilmesini sağla.

**R – Response / Çıktı**
Kapsam tablosu, öncelikli bulgular, dosya ve satır bilgisi, yeniden test sonuçları ve hâlâ doğrulanamayan maddeler ver. Her bulguyu W01–W10 içindeki ilgili kabul ölçütüyle ilişkilendir.

**Beceri kullanımı**
web-testing ile akışları tekrarla. responsive-web-design ile yalnızca belirli genişliklerde oluşan hataların hangi CSS kuralından kaynaklandığını incele.

**Özel kısıtlar**
Canlı sitede sipariş oluşturma veya gerçek üyelik açma. Araçla taranan sayfaları elle denenenlerden ayır. Görsel kanıtı olmayan sonucu ekran görüntüsüyle doğrulandı diye işaretleme.

**Örnek test**
Harita katmanını engelle. Fırsatlar listesinden P001 kaydına ulaş ve ürün ayrıntısını aç. Harita hatasının ürün seçimini durdurup durdurmadığını adım adım kaydet.

**Kabul kriterleri**
Her genişlik için bir sonuç kaydı bulunsun. Kırık hedefler ve konsol hataları ayrı listelensin. Pencere kapanınca odağın nereye döndüğü yazılsın. Her düzeltmeden sonra aynı adımlar tekrar çalıştırılsın.

## CRM00 – SonLokma Intelligence için proje talimatı

**C – Context / Bağlam**
Bandırma’daki işletmeler satılmayan yiyecekleri gün sonunda indirimli paketlere dönüştürür. Öğrenciler paket ayırtır, gönüllüler Askıda Paket’e katkı yapar. SonLokma Intelligence, bu ilişkileri ve destek taleplerini aynı müşteri ilişkileri yönetimi (CRM) uygulamasında izler. Hafta 11’deki restoran örneğini bu pazaryerine uyarla.

**O – Objective / Amaç**
Önce hedefi, kapsamı, üç kritik iş kuralını ve ilk teslimi özetle. Ardından CRM01–CRM16 görevlerini mevcut React ve TypeScript uygulamasında sırayla ele al. İşleyen modülleri koru. Her aşamada önce plan ve kabul ölçütlerini yaz. Bir sonraki aşamaya hangi kayıtların ve hesapların aktarılacağını açıkla.

**S – Style / Üslup**
docs/kpi-sozlugu.md, docs/yetki-matrisi.md ve docs/veri-modeli.md belgelerini kod ve veriyle karşılaştır. Bir terimin dersteki anlamı ile projedeki karşılığını yan yana ver. Çelişki varsa hangi kaynağın hangi sürümü anlattığını belirt.

**T – Tone / Ton**
Birinci sınıf YBS öğrencisinin izleyebileceği sade Türkçe kullan. Kısaltmaları ilk geçtiği yerde aç. Her ölçümün hangi kararı etkilediğini örnekle.

**A – Audience / Hedef kitle**
Yönetici (ADMIN), pazarlama (MARKETING) ve destek (SUPPORT) çalışanları ile hesapları denetleyecek ders ekibi.

**R – Response / Çıktı**
Kapsam notu, rol tablosu, iş kuralları ve her aşamanın çıktılarını listele. Değişen dosyaları, test kanıtlarını, varsayımları ve açık konuları ayrı kaydet. Bu bölümdeki görevler ders materyalinden uyarlanmıştır. Sonuçlar çalıştırılacak testlerin beklentileridir.

**Örnek uygulama**
Bir öğrenci iki paket alırsa tek rezervasyon ve iki fiziksel paket say. Ücretsiz askıda teslimi ücretli satışa katma. İşletmenin teslim hacmini platform komisyonundan ayrı göster.

**Ortak sınırlar**
Yalnız sentetik kayıt kullan. Gerçek ödeme, SMS veya e-posta gönderme. Her raporda İstanbul saatini, dönem sınırını, tekilleştirme anahtarını, kuruş hesabını ve payda sıfır olduğunda gösterilecek ifadeyi belirt.

## CRM01 – Uygulama iskeleti ve gezinme

**C – Context / Bağlam**
Mevcut CRM, src/modules altında sekiz iş alanı içeriyor. Yerel demoyu açan bir personelin doğru başlangıç sayfasına ulaşması ve veri gelmediğinde ne yapacağını bilmesi gerekiyor.

**O – Objective / Amaç**
Önce kısa bir rota planı sun ve geliştirmeye geçmeden planın onayını bekle. Genel Bakış, Öğrenciler, İşletmeler, Rezervasyonlar, Askıda Paket, Destek, Pazarlama ve Analitik arasında çalışan gezinmeyi kur. Rol ve görevleri mevcut yetki matrisi ile eşleştir. Masaüstü sol menüsü ile mobil menü aynı izinleri uygulasın.

**S – Style / Üslup**
Her rota için görünen başlık, izinli rol, veri kaynağı ve ilk eylemi yaz. Yükleniyor, hiç kayıt yok, filtre sonucu boş, erişim reddedildi ve bağlantı hatası durumlarını birbirinden ayır.

**T – Tone / Ton**
“Bu tarihlerde teslim kaydı yok. Tarih aralığını genişlet.” gibi kullanıcının sonraki adımını anlatan metinler seç.

**A – Audience / Hedef kitle**
CRM’ye ilk kez giriş yapan yönetici ve telefondan destek kuyruğunu kontrol eden personel.

**R – Response / Çıktı**
Tek bir çalıştırılabilir React projesi, ekran listesi ve klavyeyle gezinme senaryosu ver. Temiz kurulumda npm ci, ilk kullanımda node scripts/setup-demo.mjs ve sonraki açılışlarda npm run dev:demo adımlarını açıkla. Parolaları rapora alma.

**Test senaryosu**
Yönetici olarak Öğrenciler’den bir profile gir, geri dön ve filtre durumunu kontrol et. Mobil menüyü Escape ile kapat. Destek rolüne geçip yetkisi dışındaki bir rotanın adresini doğrudan açmayı dene.

**Kabul kriterleri**
İzinli ekranlar sayfa yenilendiğinde de açılsın. Kısıtlı ekranda sunucu veri göndermesin. Menü kapanınca odak düğmeye dönsün. Filtreyi temizlemek kayıtları geri getirsin.

## CRM02 – Gereksinimler ve sekiz göstergenin sözlüğü

**C – Context / Bağlam**
İşletme satış hacmini, platform komisyonunu ve öğrencinin ödediği tutarı aynı başlıkta göstermek yanlış kararlar doğurabilir. docs/kpi-sozlugu.md içindeki gösterge kodlarını koruyarak dersin sekiz iş sorusunu SonLokma’ya eşleştir.

**O – Objective / Amaç**
Teslim hacmini K01, geçerli siparişi benzersiz ücretli standart rezervasyon, aktif öğrenciyi K03, yeni öğrenciyi K04, ortalama sipariş tutarını K06 ve tekrar oranını K07 ile açıkla. Açık destek talebi için K08’i kullan. Ortalama çözüm süresini durum geçmişinden türet. Net satış istenirse iade ve indirim kanıtını ayrıca göster.

**S – Style / Üslup**
Her satırda soru, birim, tablo ve alan, tarih, pay, payda, kapsam dışı durumlar, yuvarlama ve örnek olsun. Dönem başlangıcını dahil, sonraki dönemin başlangıcını hariç tut. Tutarları kuruşla topla ve son adımda TL’ye çevir.

**T – Tone / Ton**
“Yeni öğrenci” ifadesinin ilk geçerli ücretli teslimi anlattığını belirt. Tam geçmiş yoksa “ilk gözlenen” de.

**A – Audience / Hedef kitle**
Hangi öğrencilerin geri döndüğünü ve destek yükünü değerlendiren yöneticiler ile veri analistleri.

**R – Response / Çıktı**
Sekiz satırlık sözlük ve kayıt düzeyinde iki örnek üret. Aktif öğrenci dönem içinde en az bir, tekrar eden öğrenci en az iki geçerli rezervasyonu olan kişidir. Tekrar oranını aktif öğrenci sayısına bölerek hesapla. İlk çözüm zamanı bulunmayan kaydı çözüm ortalamasından çıkar.

**Test senaryosu**
Ekim’de bir öğrenci 75 ve 90 TL’lik iki teslim alsın. İkinci öğrencinin tek rezervasyonu iptal edilsin. İlk öğrencinin Eylül’de de geçerli teslimi olduğunu varsay.

**Kabul kriterleri**
Hacim 165 TL, sipariş sayısı 2, ortalama 82,50 TL, aktif öğrenci 1, yeni öğrenci 0 ve tekrar oranı %100 olmalı. Açık talepleri dönem sonundaki durumla say. Geçerli sipariş yoksa ortalamayı hesaplanamadı olarak göster.

## CRM03 – CRM tasarım sistemi

**C – Context / Bağlam**
SonLokma Intelligence’da aynı personel gün içinde yoğun tablolar, özet kartları ve uzun destek formları arasında geçiş yapıyor. docs/tasarim-sistemi.md ve assets/brand içindeki özgün varlıkları incele.

**O – Objective / Amaç**
Genel Bakış ile Destek ekranını ortak bir tasarım sistemiyle düzenle. Gezinme, başlık hiyerarşisi, satır yüksekliği, boşluk, kart, form, durum göstergesi ve hata metni için tekrar kullanılabilir kurallar tanımla. CRM01’deki rotaları ve yetki davranışını koru.

**S – Style / Üslup**
Mürdüm menü, krem çalışma zemini, açık kartlar, sarı aktif rota ve mercan birincil eylem kullan. Turuncu veri serisini uyarı rengiyle karıştırma. Sayıları sağa hizala. Tutarları Türkçe sayı biçimiyle, zamanları yerel saatle göster.

**T – Tone / Ton**
Uyarıda hangi kaydın etkilendiğini ve hangi adımın mümkün olduğunu söyle. Gecikmeyi çalışana kişisel kusur yüklemeden açıkla.

**A – Audience / Hedef kitle**
Yoğun vardiyada hızlı tarama yapan destek personeli ve günlük eğilimleri karşılaştıran yönetici.

**R – Response / Çıktı**
Güncellenmiş arayüz önerisi, tasarım değişkenleri tablosu, docs/tasarim-sistemi.md için değişiklik özeti ve 390 ile 1440 pikselde kontrol planı ver. Her kararı bir kullanım ihtiyacıyla ilişkilendir.

**Test senaryosu**
Destek listesini dar ekranda aç. Uzun işletme adı ve yüksek öncelikli taleple satırı sınayıp tarih, durum ve eylemin erişilebilirliğini kontrol et. Yalnız Tab ve Enter kullanarak filtreyi değiştir.

**Kabul kriterleri**
Klavye odağı görünür kalsın. Normal metinde en az 4,5:1 kontrast hedefle. Durumlar renk olmadan anlaşılabilsin. Form etiketleri hata mesajlarına bağlansın. Önceki ekranlara dönüş ve mobil menü çalışsın.

## CRM04 – İlişkisel veri modeli ve kayıt düzeyi

**C – Context / Bağlam**
Ders örneğinde sipariş ve masa rezervasyonu iki ayrı süreçtir. SonLokma’da paket ayırtma, teslim ve iptal aynı rezervasyonun farklı aşamalarıdır. Aynı olayı iki kez saymamak için önce bir satırın neyi temsil ettiğini açıkla.

**O – Objective / Amaç**
On çekirdek tabloyu incele. students öğrenciyi, businesses işletmeyi, packages paketi, reservations ayırtma kaydını, reservation_items kalemi, customer_interactions teması, support_tickets talebi, campaigns kampanyayı, campaign_events olayı ve communication_consents kanal iznini temsil etsin. Durum, ödeme ve askıda tahsis geçmişini ilişkili tablolarla tamamla.

**S – Style / Üslup**
Her tablo için birincil anahtar (PK), yabancı anahtar (FK), zorunlu alanlar, geçerli durumlar ve ilişki çokluğunu göster. students.id ile reservations.student_id, reservations.id ile reservation_items.reservation_id, packages.id ile reservation_items.package_id bağlantılarını çiz.

**T – Tone / Ton**
Tablo adlarını kaynakla aynı tut. Teknik terimi ilk geçtiği yerde kısa bir işletme örneğiyle açıkla.

**A – Audience / Hedef kitle**
PostgreSQL şemasını yöneten geliştiriciler ve satırların neden çoğaldığını araştıran analistler.

**R – Response / Çıktı**
docs/veri-modeli.md için tablo sözlüğü, Mermaid ilişki diyagramı ve iki örnek kayıt zinciri üret. Ürün fiyat geçmişini kalemdeki unit_price_kurus değerinden ayır. Bir öğrencinin iznini kampanya olayının gerçekleştiği zaman açısından incele.

**Test senaryosu**
Bir rezervasyona iki kalem ve üç durum olayı bağla. Doğrudan birleştirmede oluşan altı satırı göster. Kalemleri önce rezervasyon bazında topla, sonra ilgili son durumu seç.

**Kabul kriterleri**
Sonuç bir rezervasyon, iki kalem ve üç tarihsel olay olarak korunmalı. İptal, iade, teslim ve askıda katkı birbirinden ayırt edilmeli. Şemada doğrudan karşılığı olmayan süreç için öneri etiketi kullan.

## CRM05 – Davranışa dayalı sentetik veri üretimi

**C – Context / Bağlam**
data/generated/metadata.json dosyasında başlangıç değeri 20261224, analiz kesimi 24 Aralık 2026 saat 12.00’dır. Dersle karşılaştırma için 1 Ocak–31 Ekim 2026 aralığını ayrıca raporla. Tam veri setiyle bu pencerenin sayılarını karıştırma.

**O – Objective / Amaç**
scripts/data/generate-seed.mjs üzerinden 800 öğrenci ve 2.500 rezervasyon hedefini incele. Önce tek seferlik, seyrek, düzenli, sadık ve pasifleşen öğrenci davranışlarını tanımla. Ardından tarih, kategori, fiyat, tekrar aralığı ve iptalleri bu davranışlardan üret. 11 işletme ve 11 paketle tutarlı kal.

**S – Style / Üslup**
Ay bazında hedef ve gerçekleşeni ayrı sütunlara yaz. Sınav, tatil ve hafta içi etkilerini varsayım olarak işaretle. Dersin yaklaşık 1.200 masa rezervasyonu hedefi yerine paket rezervasyonlarının standart ve askıda kırılımını raporla.

**T – Tone / Ton**
Hedefe uymayan sonucu olduğu gibi göster. Artan hacim görmek için her ayı bir öncekinden yüksek olmaya zorlama.

**A – Audience / Hedef kitle**
Demo verisini yeniden üretecek geliştiriciler ve analitik örneklerin gerçekçiliğini değerlendiren ders ekibi.

**R – Response / Çıktı**
Üretim kodu, başlangıç değeri, parametre listesi, anonim örnek kayıtlar ve aylık dağılım raporu ver. %3–6 iptal ve 350–450 TL ortalama sipariş aralıklarını dersin restoran örneğine ait karşılaştırma değerleri olarak göster. SonLokma tutarlarını paket fiyatları ve teslim adetlerinden türet.

**Test senaryosu**
Aynı parametrelerle iki ayrı geçici çıktı üret. Kimlik, tarih ve parasal toplamları karşılaştır. Bir öğrencinin ilk teslimi ile son kampanya etkileşimini zaman sırasıyla izle.

**Kabul kriterleri**
Tam veri hedefleri ve dönem sayımları ayrı görünsün. Yalnızca sentetik iletişim bilgileri kullanılsın. Sabit başlangıç değeriyle aynı kayıtlar oluşsun. Hedef sapmalarının nedeni yazılsın.

## CRM06 – Bağımsız veri kalitesi denetimi

**C – Context / Bağlam**
Veriyi üretmeyen bir denetçi rolüyle çalış. İlk turda dosyaları salt okunur tut. data/generated/sonlokma-crm-expanded.json verisini sözlük, şema ve CRM05 hedefleriyle karşılaştır. Üreticinin kendi özetini bağımsız hesap yerine kullanma.

**O – Objective / Amaç**
On altı kontrol kur. 01 öğrenci sayısı, 02 benzersiz rezervasyon hacmi, 03 standart ve askıda dağılımı, 04 PK tekilliği, 05 zorunlu alanlar, 06 FK bütünlüğü, 07 veri türleri, 08 geçerli durumlar, 09 dönem sınırları, 10 olay sırası, 11 miktar ve fiyat, 12 kalem toplamı, 13 ortalama sipariş tutarı, 14 iptal oranı, 15 aylık hacim ve davranış çeşitliliği, 16 sentetik kimlik ve iletişim alanları.

**S – Style / Üslup**
Her kontrol için veri kapsamı, sorgu veya test, beklenen değer, tolerans, gerçekleşen değer ve sorunlu kayıt kimliği yaz. Kesin hedefleri yaklaşık dağılımlardan ayır. Fiyatı kuruş cinsinden kontrol et.

**T – Tone / Ton**
Veri hatası, iş kuralı belirsizliği ve hedef sapmasını ayrı adlandır. Kanıt bulunmayan bir kuralı başarısız test gibi sunma.

**A – Audience / Hedef kitle**
Üretim betiğini inceleyen ekip ile hatayı tekrar üretmek isteyen bağımsız değerlendirici.

**R – Response / Çıktı**
Numaralı test tablosu ve çalıştırma adımları sun. node scripts/data/validate-seed.mjs çıktısını kendi hesaplarınla karşılaştır. Her sorun için anonim örnek, etkilediği gösterge ve düzeltme önerisi ekle.

**Test senaryosu**
Geçici bir kopyada bir kalemin reservation_id değerini bulunmayan bir kimliğe bağla. Kontrol 06’nın hatayı bulmasını ve ilgili tutarın hangi raporu etkilediğini göstermesini bekle.

**Kabul kriterleri**
16 satırın her biri PASS, FAIL veya NOT RUN sonucu taşısın. Kaynak veri ilk turda aynı kalsın. İkinci turdaki düzeltmeyi aynı kontrolle yeniden doğrula. Çalıştırılmamış teste gerekçe ekle.

## CRM07 – Yönetici paneli ve ortak filtreler

**C – Context / Bağlam**
Yönetici, Ekim’deki teslim hacmi artışının daha fazla öğrenciden mi yoksa daha yüksek sepet tutarından mı geldiğini anlamak istiyor. src/modules/overview ve CRM02’deki sözlüğü kullan.

**O – Objective / Amaç**
Sekiz kart üret. Ücretli teslim hacmi, geçerli sipariş sayısı, aktif ve yeni öğrenciler, ortalama sipariş tutarı, tekrar oranı, açık destek sayısı ve ortalama çözüm süresi. Beş grafik ekle. Günlük hacim, sipariş eğilimi, yeni ve geri dönenler, destek durumları ve sipariş tutarı dağılımı.

**S – Style / Üslup**
Tarih filtresini tek kaynaktan yönet. Önceki eş uzunluktaki dönem tam gözleniyorsa değişimi göster. Edinim grafiğine uygulanmayan işletme veya kategori filtrelerini grafiğin yanında belirt. Açık talep sayısına dönem sonu kesiti etiketi koy.

**T – Tone / Ton**
Her kartın yardım metninde “Hangi kayıtlar dahil?” sorusunu tek cümleyle yanıtla. Değişimin nedenini kanıt olmadan kesinleştirme.

**A – Audience / Hedef kitle**
Günlük operasyonu yöneten ADMIN ve bir karttaki tutarı oluşturan rezervasyonlara ulaşmak isteyen denetçi.

**R – Response / Çıktı**
Çalışan panel önerisi, kaynak ve formül açıklamaları, filtre testleri ve elle doğrulanmış örnek hesap ver. Bir karta tıklandığında aynı filtredeki kayıtları gösterecek geçişi açıkla.

**Test senaryosu**
Ekim’de 200 ve 300 TL’lik iki geçerli teslim, 100 TL’lik bir iptal ve Eylül’de 150 TL’lik bir teslim kullan. Ekim ortalamasını hesapla. Ayrı bir test kopyasında iptali geçerli bir teslimle değiştir ve panelin güncellenmesini izle.

**Kabul kriterleri**
İlk durumda 500 / 2 = 250 TL, ikinci durumda 600 / 3 = 200 TL görünmeli. Boş dönemde adet sıfır, paydasız ortalama hesaplanamadı olmalı. Kayıt listesi ve kart toplamı aynı filtrede eşleşmeli.

## CRM08 – Öğrenci kayıtları ve güvenli dışa aktarma

**C – Context / Bağlam**
SonLokma’da müşterinin karşılığı öğrencidir. Gönüllü, işletme ve personel kimlikleri ayrı tutulur. src/modules/students içindeki arama, filtre ve profil işlemlerini docs/yetki-matrisi.md ile karşılaştır.

**O – Objective / Amaç**
Öğrenci arama, durum filtresi, ekleme, düzenleme ve arşivleme akışlarını aynı veri kaynağına bağla. Bir kayıt oluşturulduktan sonra id alanını sabit tut. Arşivlemede geçmiş teslimleri, talepleri ve izin olaylarını koru. Formda eksik ve geçersiz alanları gönderimden önce göster.

**S – Style / Üslup**
Her rol için görüntülenebilir alanları, düzenleme yetkisini ve dışa aktarım kapsamını ayrı yaz. ADMIN için maskeli rapor, MARKETING için toplu segment, SUPPORT için yalnız ilişkili destek vakası sınırını uygula.

**T – Tone / Ton**
“Kayıt bulunamadı” ile “Bu kaydı görüntüleme yetkin yok” mesajlarını uygun bağlamda kullan. Yetkisiz kullanıcıya bir kişinin kayıtlı olduğunu açıklama.

**A – Audience / Hedef kitle**
Öğrenci profilini yöneten yönetici, kampanya kitlesini inceleyen pazarlama personeli ve vaka sorumlusu.

**R – Response / Çıktı**
Çalışan liste taslağı, form kuralları ve yalnız filtrelenmiş, yetkili alanlardan oluşan CSV örneği ver. Sütunları sunucudaki izin listesiyle karşılaştır. Arşivden önce ve sonra geçmiş rezervasyon sayısını raporla.

**Test senaryosu**
Sentetik Ö-801 kaydı ekle. Sipariş vermeden profili aç, görünen adı değiştir ve arşivle. Daha sonra geçmişi olan ikinci bir deneme öğrencisini arşivle. Dışa aktarımı üç rolle dene.

**Kabul kriterleri**
Yeni öğrencinin harcaması 0 TL, son teslimi “Henüz yok” olmalı. Arşivlenmiş profil varsayılan listeden kalkmalı. Geçmiş satışlar değişmemeli. Destek rolü CSV alamamalı ve pazarlama çıktısına öğrenci bazında iletişim bilgisi girmemeli.

## CRM09 – Öğrenci 360° profili

**C – Context / Bağlam**
Bir öğrenci “Dünkü paketim teslim edilmedi” diye destek talebi açıyor. Temsilci, aynı adı taşıyan başka bir öğrenciyle kayıtları karıştırmadan rezervasyonu, işletmeyi ve önceki görüşmeleri görmeli.

**O – Objective / Amaç**
students.id üzerinden reservations, customer_interactions, support_tickets ve campaign_events kayıtlarını bir araya getir. Rezervasyonla bağlantılı durum olaylarını reservation_id ile ilişkilendir. Ücretli sipariş sayısını, doğrulanmış harcamayı ve son geçerli teslim tarihini hesapla. RFM puanı varsa kesim tarihiyle göster.

**S – Style / Üslup**
Zaman çizelgesinde tarih, olay türü, kaynak kaydı, işletme ve izin verilen özet bulunsun. Aynı anda oluşan olayları sabit bir kuralla sırala. Bir rezervasyondaki çok sayıda olayın parasal toplamı çoğaltmasını önle.

**T – Tone / Ton**
“Son teslim”, “Son temas” ve “Açık destek talebi” etiketlerini ayır. Puan verilmeyen vakaya memnuniyet değeri atama.

**A – Audience / Hedef kitle**
Vaka kapsamı ile sınırlı destek temsilcisi ve öğrenci geçmişini denetleyen yönetici.

**R – Response / Çıktı**
Profil başlığı, zaman çizelgesi, kayıt bağlantıları ve rol bazlı görünürlük tablosu ver. Kaynak sorgularını ve boş profil mesajını açıkla. Kişisel alanları dışarı taşımadan iki profil arasında karşılaştırma yap.

**Test senaryosu**
Aynı görünen ada sahip Ö-01 ve Ö-02 oluştur. Ö-01’e iki ücretli teslim ve bir talep, Ö-02’ye yalnızca bir kampanya olayı bağla. İki sekme arasında hızlıca geç. Son olarak hiç olayı olmayan Ö-03’ü aç.

**Kabul kriterleri**
Ö-01’in talebi yalnız kendi profilinde görünmeli. Ö-02’nin harcaması sıfır olmalı. Eski profil yanıtı yeni ekranı değiştirmemeli. Ö-03’e uydurma bir son sipariş, memnuniyet puanı veya RFM kodu atanmamalı.

## CRM10 – Paket fiyatı ve rezervasyon yaşam döngüsü

**C – Context / Bağlam**
Bir işletme paket fiyatını değiştirdiğinde geçmişte ayrılan paketlerin tutarı sabit kalmalı. src/modules/reservations, reservation_items ve reservation_status_events kayıtlarını birlikte incele.

**O – Objective / Amaç**
Paket seçimi, rezervasyon açılışı, teslim, teslim öncesi iptal ve teslim sonrası düzeltme yollarını çiz. ordered_quantity ile delivered_quantity alanlarını ayrı tut. Geçmiş tutarı unit_price_kurus ile hesapla. Geçerli ödeme, indirim ve iade kanıtlarını ilgili kurala göre işle.

**S – Style / Üslup**
Her geçiş için önceki durum, işlem sahibi, yeni olay, stok etkisi, öğrenci harcaması ve K01 etkisini tabloya koy. Tekrarlanan bir olayın ikinci mali etki üretmesini önle.

**T – Tone / Ton**
Teslim edilmemiş, iptal edilmiş ve iade edilmiş kayıtların farkını personele açıkça anlat. Onaylanmayan bir düzeltmeyi tamamlanmış olarak gösterme.

**A – Audience / Hedef kitle**
Paketleri takip eden işletme sorumlusu, rezervasyon görevlisi ve günlük teslim hacmini doğrulayan yönetici.

**R – Response / Çıktı**
İki kalemli test, değişen fiyat örneği, durum geçmişi ve panel ile profil karşılaştırması sun. Canlı akış iki kalemi desteklemiyorsa örneği geçici veri üzerinde hesapla ve bu sınırı yaz.

**Test senaryosu**
Örnek işletmede birim fiyatı 75 TL olan iki paket ve 90 TL olan bir paket kullan. Tam teslim 240 TL olsun. İlk paketin katalog fiyatını 85 TL yap. Ayrı bir kopyada teslim öncesi iptali iki kez işle. Teslimden sonra doğrudan iptal engelleniyorsa yetkili düzeltme yolunu göster.

**Kabul kriterleri**
Geçmiş teslim 240 TL, geçerli sipariş sayısı 1 ve fiziksel adet 3 kalmalı. İptal edilen kopya satışa girmemeli. Aynı iade ikinci kez düşülmemeli. Desteklenmeyen geçiş kaydı değiştirmeden reddedilmeli.

## CRM11 – Destek talepleri ve hizmet süreleri

**C – Context / Bağlam**
Öğrenci teslim noktasına gittiğinde paketin hazır olmadığını bildiriyor. Destek temsilcisi talebi doğru işletme ve rezervasyonla eşleştirip ilk insan yanıtını ve çözümü ayrı izlemeli.

**O – Objective / Amaç**
Talebi Açık, İşlemde, Çözüldü ve Kapandı durumlarında izle. Açılış zamanı, öncelik, sorumlu, atama geçmişi, ilk insan yanıtı ve çözüm olayını kaydet. Hizmet düzeyi hedefi (SLA) için acil kayıtta 2 saat, normal kayıtta 24 saat kullan. Otomatik bildirimi insan yanıtı kabul etme.

**S – Style / Üslup**
support_tickets, support_messages, support_assignments ve support_status_events tablolarından zaman çizelgesi kur. Geçen süreyi kesintisiz saatle hesapla. Çözüm hedefi tanımlanmamışsa süreyi raporla ve hedef alanını belirsiz bırak.

**T – Tone / Ton**
Gecikmeyi neden ve sonraki adımla anlat. Talebin kapatılmasından memnuniyet puanı çıkarma. Yalnızca satisfaction_responses kaydı varsa değerlendirme göster.

**A – Audience / Hedef kitle**
Açık kuyruğu yöneten destek görevlileri ve dönem sonu birikimini denetleyen yönetici.

**R – Response / Çıktı**
Durum geçiş tablosu, sorumlu bazında liste, hedef aşımı örneği ve K08 mutabakatı ver. Çözüm ortalamasında yalnız geçerli çözüm zamanı bulunan kayıtları kullan. Yeniden açılma davranışını açıkla.

**Test senaryosu**
Acil talep 10.00’da açılsın, 10.01’de otomatik yanıt ve 12.15’te ilk insan yanıtı gelsin. 15.00’te çözülsün, 16.00’da yeniden açılsın. İlk çözüm ve ikinci açılışı ayrı olaylar olarak göster.

**Kabul kriterleri**
İlk yanıt süresi 135 dakika, aşım 15 dakika ve ilk çözüm süresi 5 saat olmalı. 15.30 kesitinde açık sayısı 0, 16.30 kesitinde 1 olmalı. Çözülmeyen kayıt ortalamayı sıfırla aşağı çekmemeli.

## CRM12 – Kampanya etkisi ve iletişim izinleri

**C – Context / Bağlam**
Dersin altı kampanyalık karşılaştırması için SonLokma verisindeki sekiz kampanyadan başlangıç tarihine ve eşitlikte kimliğe göre ilk altısını seç. Diğer iki kaydı koru. Dönem filtresini ve seçilen kimlikleri raporda göster.

**O – Objective / Amaç**
Her kampanya için hedeflenen, izinli, ulaşılan, etkileşen ve dönüşen benzersiz öğrencileri say. Kanal iznini temas anındaki consent_events kaydıyla doğrula. Yeni hedef listesi üretirken güncel izni tekrar denetle. Aynı öğrencinin tekrarlanan tıklamalarını kişi sayısına ekleme.

**S – Style / Üslup**
server/marketing.ts içindeki sıralamayı uygula. Temas rezervasyondan, rezervasyon teslimden sonra olamaz. Temastan teslime en fazla 7 gün geçsin. Çakışmada campaign_attributions içindeki geçerli bağı kullan. Kanıtsız veya çelişkili atfı inceleme listesine al.

**T – Tone / Ton**
Kampanyaya bağlanabilen işlemi nedensel satış artışı gibi anlatma. Veri eksikliği ile sıfır dönüşümü ayrı göster.

**A – Audience / Hedef kitle**
Pazarlama uzmanı ve kampanya maliyetini denetlemeye yetkili yönetici.

**R – Response / Çıktı**
Altı kampanya için karşılaştırma tablosu, izin kontrolü ve adım bazında oranlar üret. Dönüşüm oranını benzersiz dönüşen / benzersiz ulaşılan olarak etiketle. Maliyet veya atfedilen parasal sonuç bilinmiyorsa yatırım getirisini hesaplanamadı göster.

**Test senaryosu**
100 izinli öğrenciye ulaşılsın, 30’u etkileşsin ve 12’si geçerli teslim alsın. Temastan tam 7 gün sonra teslim ile 7 gün 1 dakika sonra teslimi sınır testi olarak karşılaştır. İzni geri alınmış bir öğrenciyi yeni listeye eklemeyi dene.

**Kabul kriterleri**
Dönüşüm %12 ve etkileşim %30 olmalı. Diğer koşullar sağlanırsa tam 7 gün dahil, bir dakika fazlası hariç kalmalı. Tek rezervasyon iki kampanyaya yazılmamalı. Gerçek ileti gönderilmemeli.

## CRM13 – RFM puanları ve segment haritası

**C – Context / Bağlam**
RFM, son alışverişin yakınlığını (R), sıklığını (F) ve parasal değerini (M) ölçer. SonLokma’da yalnızca geçerli ücretli standart teslimleri kullan. Kesim tarihini ve gözlem aralığını rapor başında göster.

**O – Objective / Amaç**
R için son teslimden geçen İstanbul takvim gününü, F için benzersiz rezervasyonu, M için doğrulanmış öğrenci harcamasını hesapla. docs/rfm-puanlama-sozlesmesi.md içindeki demo-rfm-1 eşiklerini uygula. Gün azaldıkça R puanı yükselsin. Hiç teslimi olmayanla geçmişte teslimi olup dönem içinde işlem yapmayanı ayır.

**S – Style / Üslup**
5’ten 1’e R aralıkları 0–14, 15–30, 31–60, 61–120 ve 121+ gündür. F için 8+, 5–7, 3–4, 2, 1 kullan. M için 700, 450, 250 ve 100 TL alt sınırlarını yüksekten düşüğe uygula. Kalan pozitif tutar 1 puandır.

**T – Tone / Ton**
Segmenti kural tabanlı bir sınıflandırma olarak açıkla. M değerini yalnızca yetkili görünümde sun. Öğrenciyi damgalayan mesajlar üretme.

**A – Audience / Hedef kitle**
Segment seçen pazarlama çalışanları, parasal değerleri inceleyen yönetici ve iki puanlama haritasını karşılaştıran ders ekibi.

**R – Response / Çıktı**
R sağa, F yukarı artan tıklanabilir 5 × 5 harita ve seçili bölgenin öğrenci listesini ver. Projenin sekiz segmentini varsayılan tut. Sonraki sayfadaki on bölgeli ders görünümünü karşılaştırma seçeneği olarak sun. M puanı bölgeyi değiştirmesin.

**Test senaryosu**
14 ve 15 gün, 7 ve 8 rezervasyon, 699,99 ve 700 TL çiftlerini sına. Ayrıca son teslimi 5 gün önce olan, iki alışverişte 165 TL ödeyen öğrencinin kodunu hesapla.

**Kabul kriterleri**
Sınır çiftleri sırasıyla 5→4, 4→5 ve 4→5 puan vermeli. Örnek öğrenci 522 koduyla Potansiyel sadık segmentine girmeli. Her geçerli R/F hücresi yalnızca bir bölgeye bağlanmalı.

## CRM13 – İki segment haritasının karşılaştırması

**Harita nasıl okunur?**
Her satır bir F puanıdır. Aynı satırda soldan sağa R1, R2, R3, R4 ve R5 hücreleri bulunur. Aşağıdaki harfler bölge adlarının kısa gösterimidir. Her görünümde bitişik ve aynı harfi taşıyan hücreleri tek bölge olarak çiz. Harflerin yanına erişilebilir bölge adını ekle.

**SonLokma   /   Sekiz bölge**

| | R1 | R2 | R3 | R4 | R5 |
|---|---|---|---|---|---|
| F5 | A | A | B | C | C |
| F4 | A | A | B | C | C |
| F3 | A | A | B | B | B |
| F2 | D | E | F | G | G |
| F1 | D | E | F | H | H |

A • Risk altında     B • Sadık müşteriler     C • Şampiyonlar     D • Kaybedilmiş müşteriler

E • Uyuyan müşteriler     F • İlgi gerektiren     G • Potansiyel sadık     H • Yeni müşteriler

**Hafta 11   /   On bölge**

| | R1 | R2 | R3 | R4 | R5 |
|---|---|---|---|---|---|
| F5 | A | A | B | B | C |
| F4 | D | D | B | B | C |
| F3 | D | D | E | F | F |
| F2 | G | G | H | F | F |
| F1 | G | G | H | I | J |

A • Kaybetmemeliyiz     B • Sadık müşteriler     C • Şampiyonlar     D • Risk altında

E • İlgi bekliyor     F • Potansiyel sadıklar     G • Uykuda     H • Uyumak üzere

I • Umut vadeden     J • Yeni müşteriler

**Karşılaştırma testi**
R4 ve F4 hücresindeki öğrenci SonLokma’da Şampiyonlar, ders haritasında Sadık müşteriler bölgesindedir. Görünüm değiştiğinde kişinin RFM kodu ve harcaması değişmesin. Her haritada 25 hücreyi tek tek denetle. Segmentlerdeki benzersiz öğrenci toplamı, puanlanmış öğrenci sayısına eşit olsun.

## CRM14 – Kohort analizi ve öğrencilerin geri dönüşü

**C – Context / Bağlam**
Bir öğrencinin ilk gözlenen ücretli standart tesliminin gerçekleştiği ay, ait olduğu başlangıç grubunu yani kohortunu belirler. Kayıt tarihi veya ilk askıda teslim başlangıç sayılmaz.

**O – Objective / Amaç**
docs/kohort-hesaplama-sozlesmesi.md üzerinden başlangıç ayını A0, sonraki ayları A1 ve A2 olarak hesapla. Ders gösteriminde bunların M0, M1 ve M2’ye karşılık geldiğini belirt. Her takip ayında teslim alan benzersiz üyeleri başlangıçtaki sabit üye sayısına böl.

**S – Style / Üslup**
Satırlarda ilk teslim ayı, sütunlarda geçen ay, hücrelerde kişi sayısı, payda ve yüzde bulunan ısı haritası hazırla. Renklerin yanında metin göster. Kategori ve işletmeyi ilk teslim üzerinden sabitle. Sonraki aylardaki kategori değişikliği öğrenciyi başka kohorta taşımasın.

**T – Tone / Ton**
“Gözlenmedi”, “Kısmi” ve “%0” ifadelerini örnekle açıkla. Takip verisi olmayan öğrenciyi kaybedilmiş sayma.

**A – Audience / Hedef kitle**
İlk teslimden sonraki ikinci alışverişi teşvik etmek isteyen pazarlama ekibi ve gözlem süresini denetleyen analist.

**R – Response / Çıktı**
Aylık gözlem takvimi, kohort sorgusu, ısı haritası ve bir hücrenin kayıt düzeyinde hesabını üret. Bir kişiyi aynı ayda en fazla bir kez say. Başlangıç ayı öncesi geçmiş eksikse “ilk gözlenen” ibaresini koru.

**Test senaryosu**
Haziran’da 200 öğrenci başlasın. Temmuz’da 76 farklı öğrenci teslim alsın ve bunlardan biri üç ayrı sipariş versin. Ağustos tam gözlensin fakat geri dönen olmasın. Eylül’de veri 15’inde kesilsin.

**Kabul kriterleri**
Haziran A0 hücresi 200/200 ve %100, Temmuz A1 hücresi 76/200 ve %38, Ağustos A2 hücresi 0/200 ve %0 olmalı. Eylül kısmi, Ekim gözlenmedi olarak işaretlenmeli. Payda hiçbir ayda küçülmemeli.

## CRM15 – Modüller arası tutarlılık ve kalıcılık

**C – Context / Bağlam**
Öğrenci, rezervasyon, destek ve analitik ekranlarının aynı kaydı farklı zamanlarda okuması toplamları ayrıştırabilir. Yerel demo verisiyle Supabase kurulumunu ayırarak her ortamda hangi değişikliklerin kalıcı olduğunu belirle.

**O – Objective / Amaç**
Yazma öncesi yetkiyi, kimliği, alan türlerini ve ilişkileri doğrula. Başarılı teslim sonrasında profil, Genel Bakış, RFM ve kohort hesaplarının yenilenmesini sağla. Yazma başarısızsa geçici arayüz değerini geri al. Sayfa yenileme ve sunucu yeniden başlatmayı ayrı ayrı test et.

**S – Style / Üslup**
Her modül için tek yetkili veri kaynağını, güncelleme olayını, türetilen alanları ve yeniden hesaplama anını göster. Kalıcılık desteklenmiyorsa yalnızca sentetik kayıtları içeren sürümlü bir JSON dışa ve içe aktarma akışı öner.

**T – Tone / Ton**
Hangi verinin tarayıcıda, sunucuda veya veritabanında kaldığını açıkça söyle. Tasarlanan yedekleme ile gerçekten sınanan geri yüklemeyi ayır.

**A – Audience / Hedef kitle**
Demo kurulumundan sorumlu ekip, veriyi geri yükleyen geliştirici ve gösterge tutarlılığını inceleyen yönetici.

**R – Response / Çıktı**
Ortam bazında kalıcılık matrisi, şema sürümü ve kayıt sayılarını içeren yedek tanımı, geri alma adımları ve önce/sonra tablosu ver. İçe aktarmadan önce dosyayı geçici alanda kontrol et. Anahtar, parola ve oturum verilerini dışarıda tut.

**Test senaryosu**
Yeni bir sentetik öğrenci oluştur. 75 TL’lik ilk standart teslimini gerçekleştir. Profil ve panel farkını kaydet. Yenile, ardından temiz test ortamında yedeği geri yükle. İkinci denemede öğrenci bağlantısı eksik bir kalem içeren örnek dosya kullan.

**Kabul kriterleri**
İlk senaryoda tek öğrenci, tek geçerli rezervasyon ve 75 TL ek hacim kalmalı. Hatalı yedek asıl kayıtları değiştirmeden reddedilmeli. Uygulanamayan geri yükleme testi NOT RUN ve gerekçesiyle gösterilmeli.

## CRM16 – Uçtan uca sürüm denetimi

**C – Context / Bağlam**
Bağımsız bir test oturumunda yalnızca aşağıdaki küçük Ekim örneğini kullan. Bu dört kayıt gerçek demo toplamlarına eklenmesin. Test verisini ve sonucu uygulamanın hesaplarından ayrı hazırla.

**O – Objective / Amaç**
Ö-01 için Ekim’de 200 ve 300 TL’lik iki tamamlanmış ücretli standart teslim, Ö-02 için Ekim’de 100 TL’lik bir iptal ve Ö-03 için Eylül’de 150 TL’lik bir teslim oluştur. Başka ücret, indirim veya iade bulunmasın. Ekim filtresinin sonucunu önce elle çıkar.

**S – Style / Üslup**
Test tablosunda kimlik, ön koşul, rol, adımlar, beklenen, gerçekleşen, kanıt ve sonuç alanları bulunsun. PASS başarılı, FAIL başarısız, NOT RUN çalıştırılmadı anlamına gelsin. Her başarısızlıkta ilk farklılaşan kaydı göster.

**T – Tone / Ton**
Başarıyı kanıta bağla. Uygulamadaki bir değeri kendi doğrulamasına kaynak yapma. Eksik izin, veri veya ortamı açıkça yaz.

**A – Audience / Hedef kitle**
Final sürümünü kontrol eden ders ekibi ve bulguyu yeniden üretip düzeltecek geliştiriciler.

**R – Response / Çıktı**
Ekim mutabakatı, rol ve filtre testleri, boş dönem, hatalı giriş, öğrenci yalıtımı, iptal, destek, kampanya izni ve yedekten dönüş sonuçlarını ver. npm run build, node scripts/test-demo-auth.mjs ve node scripts/test-packages.mjs çıktılarının hangi kontrolleri kapsadığını yaz.

**Test senaryosu**
Ö-02’nin iptalini ayrı test kopyasında 100 TL’lik geçerli teslimle değiştir. Ö-01 profilinin sabit kaldığını kontrol et. Sonra ilk veri setine dön. Tespit edilen hatayı aynı adımlarla yeniden çalıştır ve ilk sonuçla son sonucu ayrı sakla.

**Kabul kriterleri**
İlk Ekim örneğinde 500 TL hacim, 2 geçerli sipariş, 250 TL ortalama, 1 aktif öğrenci ve %100 tekrar olmalı. İkinci durumda 600 TL hacim, 3 sipariş, 200 TL ortalama, 2 aktif öğrenci ve %50 tekrar beklenir. Çalıştırılmayan test başarı sayılmamalı.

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

**Örnek durum**
Bir öğrenci akşam 19.00’da teslim alabileceği 100 TL altı bir paket arıyor. Bir fırın ise gün sonunda kalan ürünlerini önceden tahmin edemiyor. Bu iki ihtiyacı eşleştirmek için hangi verinin görüşmeden, hangisinin işlem kaydından gelmesi gerektiğini ayır.

**Uygulama adımları**
Öğrenciye “Son bir haftada akşam yemeği seçimini en çok ne etkiledi?” diye sor. İşletmeye “Satılmayan ürün miktarını hangi saatte tahmin edebiliyorsunuz?” sorusunu yönelt. Yanıtları fiyat, saat ve erişim temalarına göre kodla. Yanıt alınmadıysa örnek sonuç oluşturma.

**Özel kısıtlar**
Türkiye ortalamasını Bandırma ölçümü gibi kullanma. Aynı raporun farklı haberlerdeki tekrarlarını bağımsız kanıt sayma. Katılımcı adlarını toplama. Pilot ölçümleri başlamadan sonuç veya başarı yüzdesi yazma.

**Kabul kriterleri**
Her sayısal iddia için yayın tarihi ve tablo ya da sayfa bilgisi ver. Paketleri görüntüleyen tekil öğrencilerden kaçının rezervasyona geçtiğini ölçmek için pay ve paydayı tanımla. Gösterim verisi yoksa oranı hesaplanamadı olarak işaretle.

## E02 – PostgreSQL şeması ve veri erişimi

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

**Örnek durum**
Aynı askıda paket için iki ayrı oturumun birkaç milisaniye arayla talepte bulunduğunu varsay. Önce server/suspendedAllocation.ts içindeki uygunluk kararını, ardından veriyi kalıcılaştıran SQL işlemini incele. Her aşamada kontrol edilen alanı belirt.

**Uygulama adımları**
Bir test kaydıyla iki bağımsız işlem başlat. İkisi de ilk okumada uygunluk görebilsin. İlk işlem tamamlandıktan sonra ikincinin nerede durduğunu göster. İlk işlem geri alınırsa ikinci isteğin davranışını ayrıca dene. Son durumda kalan hak sayısı ve tahsis kayıtlarını karşılaştır.

**Özel kısıtlar**
Yalnızca geçici test veritabanı kullan. Kullanıcının kendi kaydını görmesi ile başkasının kaydını değiştirmesi için ayrı testler yaz. Servis anahtarını tarayıcı örneğine veya çıktıya ekleme.

**Kabul kriterleri**
Tek hak için en fazla bir etkin tahsis oluşsun. Başarısız girişim bakiye değiştirmesin. Yetkisiz rol kayıt okuyamasın. Şemada eşzamanlılık güvencesi bulamazsan ilgili tabloyu, riski ve gerekli test kanıtını açıkça listele.

## E03 – Sentetik veri üretimi ve doğrulama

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

**Örnek durum**
Başlangıçta 240 öğrenci ve 803 rezervasyon var. İlk adımda 560 yeni öğrenci ile 1.697 yeni rezervasyonun mevcut kimliklerle çakışmadığını doğrula. Katalogdaki işletme ve paket sayısını üretim öncesi ve sonrasında karşılaştır.

**Uygulama adımları**
Örnek bir öğrenci için rezervasyon, kalem, teslim ve varsa ödeme kayıtlarını kimlik üzerinden izle. İkinci örnekte iptalden sonra teslim kaydı üretildiğinde doğrulayıcının ne raporlayacağını göster. Aynı başlangıç değeriyle üretimi iki ayrı geçici klasörde yinele.

**Özel kısıtlar**
Kaynak JSON dosyalarını değiştirme. E-posta örneklerinde example.invalid alanını kullan. Aynı kişiye ait olayların zaman sırasını koru. Paket adedi ile benzersiz rezervasyon sayısını tek ölçüye indirgeme.

**Kabul kriterleri**
240 + 560 = 800 ve 803 + 1.697 = 2.500 eşitliklerini çıktıdan denetle. Yinelenen anahtarları, sahipsiz kalemleri ve negatif tutarları say. Üretimler farklıysa değişen ilk tabloyu ve farkın nedenini göster.

## E04 – CRM ve sunucu yetkileri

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

**Örnek durum**
Bir destek çalışanı geciken teslimatı incelerken pazarlama çalışanı aynı öğrenci grubuna kampanya hazırlıyor. ADMIN, SUPPORT ve MARKETING için hangi alanların görüntülenebildiğini docs/yetki-matrisi.md ile gerçek sunucu yanıtını karşılaştırarak belirle.

**Uygulama adımları**
Önce yetkili bir destek kaydını aç, ardından aynı rolün kapsamı dışındaki bir kaydı yerel testte iste. Pazarlama görünümünde iletişim izni olmayan öğrenciyi dene. Kullanıcı oturumu sona erince açık kalan ekranda önceki verinin temizlenip temizlenmediğini kontrol et.

**Özel kısıtlar**
Ekranda düğmenin gizlenmesini tek başına yeterli kanıt sayma. Dışa aktarılan alanları da kontrol et. Deneme hesaplarının parolalarını rapora veya ekran görüntüsüne dahil etme.

**Kabul kriterleri**
Her rol için en az bir izinli ve bir reddedilen senaryo bulunsun. Reddedilen yanıtta kişisel alan bulunmasın. Pasif hesap yeni oturum açamasın. Ekran ve sunucu farklı karar veriyorsa ilgili modül ile izin kuralını belirt.

## E05 – CRM analitiği ve karar desteği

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

**Örnek durum**
Örnek kesim günü 30 Haziran olsun. Bir öğrenci aynı yıl 10 ve 25 Haziran’da 75 ve 90 TL tutarında iki ayrı ücretli standart teslim almış olsun. 27 Haziran’da bir askıda teslim ve 28 Haziran’da bir iptal ekle. Ek indirim olmadığını varsay.

**Uygulama adımları**
docs/rfm-puanlama-sozlesmesi.md kurallarını uygula. İstanbul takvimine göre son ücretli teslimden geçen gün sayısını, benzersiz rezervasyon sayısını ve parasal değeri elle hesapla. Ardından Haziran kohortuna giren kişinin Temmuz gözlemi henüz yoksa tabloyu nasıl göstereceğini açıkla.

**Özel kısıtlar**
Herhangi bir segment etiketi vermeden önce eşik tablosunu kontrol et. Askıda teslimi sosyal etki hesabında ayrı izle. What-if denemesinde yalnız tek parametre değişsin ve bütün tutarlar aynı birimde kalsın.

**Kabul kriterleri**
Örnek için R = 5 gün, F = 2, M = 16.500 kuruş elde edilmeli. Temmuz hücresi gözlenmedi olarak işaretlenmeli. Senaryo kapanınca gerçek kayıt sayıları ve temel göstergeler korunmalı.

## E06 – Tanıtım filmi ve kurgu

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

**Örnek durum**
Bir öğrenci gün sonunda bütçesine uygun paket arıyor. İlk planda ürünü seçiyor, ardından teslim konumuna bakıyor. Askıda Paket bölümüne geçerken bunun farklı bir destek akışı olduğunu anlat. Asistan önerisi ile CRM’de görülen kaydı aynı örnek üzerinden ilişkilendir.

**Uygulama adımları**
İlk 12 saniyede öğrenci ihtiyacını bir cümleyle kur. Sonraki 27 saniyede fırsat listesinden Rustik Lokma’ya geç. 01:11–01:30 arasında 100 TL bütçe ve 19.00 girişini yakın planda göster. Son 30 saniyenin 24 saniyesini CRM’e, 6 saniyesini kapanışa ayır.

**Özel kısıtlar**
Ekranlarda tanıtım amacıyla hazırlanan verileri kullan. Parola alanlarını ve kişisel sekmeleri kadraj dışında bırak. Altyazıları fiyatların veya teslim bilgilerinin üzerine bindirme. Arayüz görüntülerine gerçekleşmemiş bir işlem sonucu ekleme.

**Kabul kriterleri**
Sahne süreleri 12 + 27 + 12 + 10 + 10 + 19 + 24 + 6 = 120 saniye olmalı. Ses kapalıyken ana akış izlenebilmeli. Her planda kaynak görsel, eylem ve ekranda kalacak kısa metin belirtilmeli.

## E07 – Lokma Dostu öneri denetimi

**C – Context / Bağlam**
Masaüstü uygulaması öğrencinin bütçesini ve teslim saatini önce filter_engine.py ile denetliyor. gemini_service.py yalnızca uygun paketleri modele gönderiyor. Öğrencinin serbest metin tercihinin bu sıralamayı değiştirmediğini incele.

**O – Objective / Amaç**
İki örnek kayıt kur. A paketi 75 TL ve 18.00–19.00 arasında, B paketi 90 TL ve 19.00–20.00 arasında uygun olsun. Bütçeyi 100 TL, teslim saatini 19.00 seç. Önce tercihi boş bırak. Ardından yalnız B paketinin açıklamasında bulunan bir içeriği iste. Her durumda modele hangi kayıtların gönderildiğini ve dönen öneriyi ayrı ayrı değerlendir.

**S – Style / Üslup**
Her koşul için bütçe, saat, uygun paketler, model yanıtı ve arayüz sonucunu tek satırda göster. Önerinin gerekçesini yalnızca sağlanan paket alanlarına dayandır.

**T – Tone / Ton**
Kısa ve destekleyici konuş. Uygun paket yoksa öğrencinin bütçeyi veya saati değiştirerek tekrar deneyebileceğini belirt.

**A – Audience / Hedef kitle**
Öneriye güvenmek isteyen öğrenci ile otomatik filtreyi ve model yanıtını ayrı sınayan test ekibi.

**R – Response / Çıktı**
onerilen_paket, gerekce ve teslim_bilgisi alanlarını içeren bir örnek JSON ver. Ardından en az dört test girdisi için beklenen sonucu ve reddedilen yanıtın nedenini yaz.

**Özel kısıtlar**
Canlı çağrı yapmadan örnek yanıtlarla çalış. Liste dışında bir isim, yanlış biçimli JSON ve boş yanıt dene. Anahtarı veya kullanıcı tercihini hata günlüğüne yazma.

**Kabul kriterleri**
19.00 sınırında iki paket de uygun olsun. Tercih boşsa A önerilsin. 74 TL ile hiçbir kayıt modele gönderilmesin. 19.01’de A listeden çıksın. Model listede olmayan C paketini döndürürse arayüz bunu geçerli öneri olarak göstermesin.

## Arşiv – Özgün hazırlık notu

Hafta 9 hazırlık belgesi. İstemler Hafta 10 ve sonraki geliştirme aşamalarında çalıştırılacaktır. Kaynak: Hafta 9 Case Study, s.4–25; SonLokma Veri Kataloğu, s.1–5. Beş sayfa ve galeri yerine harita uyarlaması, 11 paket/dört kategori, pilot fiyat kullanımı ve ChatGPT tercihi öğretmenin örneğinden sapmalardır; onay gerektirir. Backend ve EXE daha sonraki kapsamdır. Kontrast ekran görüntüsündeki mürdüm/krem oranı 11,53:1; eski belgede 11,54 yazıyor, ekran görüntüsü esas alınır.

**Okuma notu**
Bu bölümdeki tasarım hedefleri ilk planı yansıtır. Güncel dosya yolları ve renk değişkenleri için W01–W11 bölümünü kullan.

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

| ID / file under assets/images/urunler/ | DISH (append to STYLE LOCK) |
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
