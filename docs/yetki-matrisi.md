# CRM personel yetki matrisi

Bu, sonraki erişim kontrolü için Aşama 02 iş tasarımıdır. Sunucu uçları ve veritabanı politikaları eylem ve satır kapsamını denetler. CRM personel hesabı öğrenci, işletme veya gönüllü web rolüne dönüşmez. Aktif olmayan personel ve tanımsız izin varsayılan olarak reddedilir. Aynı rolün yetkisi kendi çalışma kapsamıyla sınırlıdır.

| Modül | Rol | Okuma | Oluşturma | Düzenleme | Silme/arşiv | Dışa aktarma | Onaylama |
|---|---|---|---|---|---|---|---|
| Genel Bakış | ADMIN | Tüm operasyon/finans KPI | — | — | — | Yetkili toplu | — |
| Genel Bakış | MARKETING | Edinim, davranış, izinli ve sosyal özet | — | — | — | Kimliksiz toplu | — |
| Genel Bakış | SUPPORT | Destek kuyruğu, ilgili teslim özeti | — | — | — | — | — |
| Öğrenciler | ADMIN | 360°, izin ve doğrulama durumu | Yetkili demo profil | Profil, doğrulama olayı | Arşiv, geçmiş korunur | Maskeli işletim raporu | Doğrulama ve düzeltme |
| Öğrenciler | MARKETING | Maskeli segment ve kanal izni | — | — | — | Toplu segment | — |
| Öğrenciler | SUPPORT | İlişkili vakada gerekli 360° | — | Destek notu üzerinden | — | — | — |
| İşletmeler | ADMIN | 360°, komisyon ve sağlık | İşletme ilişki taslağı | CRM profil ve katalog ilişki alanı | Arşiv, geçmiş korunur | İşletme performansı | Rozet/kurallı durum düzeltmesi |
| İşletmeler | MARKETING | Toplu performans, kategori ve rozet | — | — | — | Toplu rapor | — |
| İşletmeler | SUPPORT | İlişkili vaka işletmesi ve operasyon kanıtı | — | Destek notu üzerinden | — | — | — |
| Rezervasyonlar | ADMIN | Standart/askıda geçmiş ve kalem | Standart demo rezervasyon | İzinli durum geçişi, gerekçeli düzeltme | — | Maskeli işlem dökümü | Terminal durum düzeltmesi |
| Rezervasyonlar | MARKETING | Toplu durum ve atfedilen maskeli işlem | — | — | — | Toplu atıf | — |
| Rezervasyonlar | SUPPORT | İlişkili dosyanın işlem özeti | İptal önerisi | Öneri, terminal durumu doğrudan değiştiremez | — | — | — |
| Pazarlama | ADMIN | Tüm taslak, atıf ve maliyet | Taslak | Taslak/kural sürümü | Kullanılmamış taslağı arşiv | Toplu edinim ve maliyet | Kampanya, hedef ve kural |
| Pazarlama | MARKETING | Görev kapsamı, maskeli izinli kitle | Kampanya ve hedef taslağı | Kendi kapsamındaki taslak ve maliyet önerisi | Kendi kullanılmamış taslağını arşiv | Toplu sonuç, kişi listesi yok | — |
| Pazarlama | SUPPORT | — | — | — | — | — | — |
| Müşteri Hizmetleri | ADMIN | Talepler, denetim ve telafi | Talep, düzeltme olayı | Atama, öncelik ve yetkili durum | Tarihçeyi koruyan arşiv | Maskeli operasyon raporu | Şikâyet, puan ve telafi işlemi |
| Müşteri Hizmetleri | MARKETING | — | — | — | — | — | — |
| Müşteri Hizmetleri | SUPPORT | Kendi/yetkili kuyruk ve bağlı kayıtlar | Talep/yanıt/telafi önerisi | Yetkili durum, öncelik, not ve sıra | — | — | — |
| Askıda Paket | ADMIN | Gönüllü 360°, katkı ve olay | Operasyon inceleme olayı | Gerekçeli yayın incelemesi ve olay düzeltmesi | — | Maskeli katkı mutabakatı | İstisna ve yayın incelemesi, tahsis yok |
| Askıda Paket | MARKETING | Kimliksiz katkı ve kohort | — | — | — | Yalnız toplu | — |
| Askıda Paket | SUPPORT | İlişkili dosyada maskeli gönüllü ve tahsis | Destek notu/öneri | Kendi destek notu ve izinli kuyruk | — | — | — |
| Analitik | ADMIN | Yetkili finans, operasyon ve senaryolar | Senaryo taslağı | Kendi varsayımı ve onaylı sürüm önerisi | Kendi taslağını arşiv | Yetkili toplulaştırma | Senaryo/kural sürümü, operasyon başlatmaz |
| Analitik | MARKETING | RFM, kohort ve izinli segment | Segment/aksiyon taslağı | Kendi taslağı | Kendi taslağını arşiv | Toplu rapor | — |
| Analitik | SUPPORT | İlişkili operasyon ve sorun eğilimi | — | — | — | — | — |

**Uygulama koşulları.** “—” yasak. Üretim kayıtlarına fiziksel silme yok. Onaylar gerekçe, aktör, tarih ve sürümle izlenir. Mümkün olduğunda öneren ve onaylayan ayrı personel hesaplarıdır; tek ADMIN bulunan demoda kuralın simülasyon olduğu belirtilir. Aynı olayın yeniden gönderimi ikinci uygulama yaratmaz. OTP kodu, ödeme sırrı ve gereksiz kişisel veri hiçbir rolün CRM API, ekran, log ya da dışa aktarım çıktısına girmez. PII dışa aktarım politikası belirlenene kadar maskeli/kimliksiz kapsam esas alınır.

**Yetki kabulü.** MARKETING, öğrenci ve gönüllü e-posta alanlarını doğrudan URL veya dışa aktarım üzerinden alamaz. SUPPORT, kuyruğu dışındaki talebi açamaz, telafiyi onaylayamaz ve kampanya taslağı oluşturamaz. ADMIN dahil hiç kimse personel arayüzünden askıda öğrenci atayamaz. Olumsuz testler ekran, sunucu eylemi ve veri erişimi için ayrı yapılır. Aşama 01’in rol tipi, gerçek kimlik doğrulama veya yetki denetimi olarak sunulmaz.

