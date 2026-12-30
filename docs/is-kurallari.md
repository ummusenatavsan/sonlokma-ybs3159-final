# İş kuralları ve sentetik veri doğrulaması

## Hacimler ve tarih kapsamı

Sayım JSON dizilerinden, ilişkiler ID’lerden, para hesapları rezervasyon ve kalem birleşiminden yapıldı. Tarih karşılaştırmaları ISO 8601 ofsetleriyle, rapor günleri Europe/Istanbul saat dilimiyle ele alındı.

| Ana kaynak | Kayıt | Gözlem |
|---|---:|---|
| Öğrenciler | 240 | 212 doğrulanmış, 28 beklemede. Oluşturma 1 Ocak–16 Ekim 2026. |
| İşletmeler / paketler | 11 / 11 | Katalog ve CRM izdüşümleri aynı varlıkları temsil eder. |
| Rezervasyon / kalem | 720 / 720 | 691 standart, 29 askıda. Toplam 627 teslim, 56 gelmedi, 34 iptal, 3 ayrılmış. |
| Etkileşimler | 100 | 9 Ocak–23 Ekim. |
| Destek talepleri | 60 | 24 Ocak–26 Ekim açılış. 45 çözüldü, 15 açık. |
| Kampanyalar / olaylar | 4 / 69 | Kampanya kapsamı İstanbul saatinde Şubat–Eylül. Olayların tamamı rezervasyon atfı. |
| İletişim izinleri | 480 | Uygulama ve e-posta, öğrenci başına iki kayıt. |

Ana set seed 20261120, bildirilen dönem 1 Ocak–31 Ekim 2026. Standart rezervasyon fiilen 9 Ocak–31 Ekim, geçmiş askıda rezervasyonları 21 Ocak–23 Ekim. Rezervasyon açılışları öğrenci oluşturma zamanından önce değil.

| Askıda kaynak | Kayıt | Gözlem |
|---|---:|---|
| Gönüllü | 48 | 44 doğrulanmış, 4 beklemede. Katkılar doğrulanmış gönüllü kayıtlarına bağlı. |
| Katkı | 120 | 29 tarihsel eşleme, 91 yeni katkı. Toplam 126 finanse edilen paket. 95 teslim, 7 gelmedi, 7 iptal, 8 yayında, 3 ayrılmış katkı. |
| Katkı olayı | 581 | 120 oluşturma, 120 simüle ödeme, 120 yayın, 112 tahsis, 95 teslim, 7 gelmedi, 7 iptal. |
| Yeni rezervasyon / kalem | 83 / 83 | 70 teslim, 5 gelmedi, 5 iptal, 3 ayrılmış. Sekiz yayındaki katkının rezervasyon bağlantısı henüz yok. |

Askıda set seed 20261224. Katkı ve olaylar 21 Ocak–24 Aralık. Yeni rezervasyonların açılışı 1 Kasım–24 Aralık, fiili yeni teslimler 1 Kasım–23 Aralık. Veri anı 24 Aralık 2026 12.00 İstanbul saati. O günün akşamına planlı kayıt gelecekteki teslimi temsil eder. Hesaplarda tarih parametresi kullanılır. Önerilen ilk karşılaştırma ortak 1 Ocak–31 Ekim gözlem penceresidir. Kasım–Aralık askıda uzantısı bağımsız kapsam etiketi taşır. Bu aylarda standart satış ölçümü gözlenmedi.

## İlişkiler ve kontrol sonuçları

- Öğrenci → rezervasyon → kalem → paket → işletme. Rezervasyon ve paketin işletmesi eşleşiyor. Öğrenci → etkileşim, talep ve izin. Talep → rezervasyon. Kampanya → kampanya olayı → öğrenci ve rezervasyon.
- Gönüllü → katkı → olay. Katkı → işletme, paket ve tahsis edildiğinde rezervasyon. 112 dolu rezervasyon bağlantısı benzersiz. Katkı ile rezervasyonun tür, durum, işletme, paket ve kalem adedi eşleşiyor.
- İncelenen listelerde birincil anahtar tekrarına ve kontrol edilen yabancı anahtarlarda yetim bağlantıya rastlanmadı. Talep ve kampanya olaylarındaki öğrenci rezervasyonla uyumlu. Kampanya olay tarihleri kampanya sınırları içinde. Mevcut iki kaynağın birleşiminde 803 rezervasyon ve 803 kalem beklenir. Aşama 05 için onaylanan toplam hedef 800 öğrenci ve 2.500 rezervasyondur. Bu hedefler mevcut kayıt sayısı değildir.
- Planlanan saatten önce gerçekleşmiş 172 standart ve 4 askıda teslim var. Hiçbir teslim rezervasyon açılışından önce değil. `scheduledAt` tek bir randevu saati mi, pencere sınırı mı açıklanmadığı için erken teslim otomatik hata veya zamanında teslim KPI’sı olarak sınıflandırılmadı.
- Her teslimli kalemin teslim adedi ayırtılan adetle eşleşiyor. Teslim dışı kalemlerin teslim adedi sıfır. Eski 29 askıda kaleminde pozitif işlem fiyatı bulunuyor. Örneğin REZ-0040 / KLM-0040 için 7.000 kuruş. Askıda türünden türetilen öğrenci fiyatı sıfır olmalı. Kaynak değer soy ağacında saklanır.

## Finans ve müşteri ölçümü

Geçerli ticari işlem, teslim edilmiş pozitif fiyatlı standart rezervasyondur. Hacim, işlem anındaki birim fiyat × teslim adedi toplamıdır. Komisyon, bu tutarın %15’i ve rezervasyon düzeyinde en yakın kuruşa yuvarlanır. İşletme payı hacim eksi komisyon. Para birimi TRY, saklama birimi tam sayı kuruş. Yarım kuruş bağ kuralı ve telafinin net hacme yansıması açık karar olarak izlenir. İptal, gelmedi, ayrılmış ve askıda işlemler ticari hacim ve komisyon dışında. Şikâyet, rezervasyon iptali ve finansal telafi ayrı olaylardır. Kaynakta doğrulanmış telafi/iade defteri yok.

602 geçerli standart rezervasyon üzerinden 6.245.500 kuruş hacim, 936.825 kuruş komisyon ve 5.308.675 kuruş işletme payı yeniden hesaplandı. Ortalama 10.374,58 kuruş, yuvarlanmış gösterim 103,75 TL. Askıda katkılarının 1.079.000 kuruşu simüle edilmiş ödemedir. 100 paket fiziksel teslim edildi, 70’i yeni kayıt. İptal ve gelmedi katkıları simüle ödenmiş durumunu koruyor. Kaynak geçmişi iade, mutabakat veya yeniden yayın olaylarını modellemiyor. Teslim alınmayan askıda paket, gıda güvenliği, teslim süresi ve müsaitlik koşullarının tamamı sağlanıyorsa yeniden yayınlanır. İlk tahsisin gelmedi kaydı ve katkı bağı korunur. Yeniden yayın yeni katkı tahsilatı veya personel ataması oluşturmaz. İptal sonrası yeniden yayın ve mali mutabakat ayrı açık konulardır.

Aktif öğrenci, dönemde en az bir geçerli ücretli teslimi olan benzersiz ID. Yeni öğrenci, ilk geçerli ücretli teslimi o dönemde olan ID. Tekrar oranı, dönemde en az iki geçerli işlemi olanların dönemde en az bir geçerli işlemi olanlara oranı. Payda sıfırsa veri yok durumu gösterilir. Öğrenci pasifleşme eşiği son geçerli ücretli teslimden itibaren 60 gündür. Gönüllü pasifleşme eşiği son geçerli katkı ödemesinden itibaren 90 gündür. Geçerli geçmişi hiç olmayan hesaplar ayrı izlenir. RFM’de R analiz gününden son geçerli teslim gününe, F seçilen dönemde benzersiz geçerli rezervasyonlara, M dönem içi ücretli net harcamaya dayanır. Ana JSON’un 31 Ekim referansı, eşikleri ve hesaplanmış değerleri tarihsel örnektir. Askıda teslim, RFM dışında ve sosyal etki ile fiziksel rozet sayımında izlenir.

## Rozetler ve tahsis

| Eski ID | Güncel rozet | Onaylı teslim adedi | Görsel |
|---|---|---:|---|
| yeni-kurtarici | Yeni Kurtarıcı | 0–2 | yeni-kurtarici.webp |
| surdurulebilir-ogrenci | Bilinçli Tüketici | 3–7 | bilincli-tuketici.webp |
| bandirma-lezzet-avcisi | Dayanışma Dostu | 8–14 | dayanisma-dostu.webp |
| bandirma-kurtarici-efsanesi | SonLokma Elçisi | 15+ | sonlokma-elcisi.webp |

Öğrenci rozeti kümülatif fiziksel teslim adedinden, askıda ve standart alt sayaçlarıyla türetilir. Ana kaynak sayaçları ana set teslim adetleriyle eşleşiyor. Eski rozet ID’leri merkezi eşlemeyle korunur. Onaylı eşikler sürümlenir.

İşletme rozetlerinde öncelik Sıfır Atık Elçisi (%97 ve üstü güven, 4,7 ve üstü katalog puanı), Güvenilir Esnaf (%94 ve üstü güven), Öğrenci Dostu (%94 altı veya yeni katılmış ve doğrulanmış işletme). JSON dağılımı 4/5/2 ve mevcut puanlar bu sırayla uyumlu. Doğrulama, ortaklık, puan ve canlı site rozeti ayrı anlam taşır. Hesaplanabilir gerçek güven skoru için eksiksiz ve zamanında teslim tanımı eksik.

Askıda paket öğrenciye 0 TL’ye sunulur. En az Dayanışma Dostu seviyesinde ve doğrulanmış öğrenciler arasından ilk başarılı rezervasyon kazanır. Manuel atama yok. Yeni 83 rezervasyonun kayıt anındaki teslim sayacı önceki fiziksel teslimlerden tekrar hesaplandığında birebir eşleşti, aralık 8–15. Öğrencilerin güncel durumları doğrulanmış, ancak doğrulamanın hangi tarihte tamamlandığını ispatlayan öğrenci olayı yok. Eski 29 kaydın 28’i onaylı 8 teslim eşiğinin altında, biri eşiği karşılıyor. Hepsi tarihsel uygunluğu doğrulanmamış olarak kalır. Sentetik geçmiş, yarışan istekleri veya atomik ilk gelen garantisini göstermez.

## Destek ve kampanya

İlk insan yanıtı hedefi acil taleplerde 2 saat, normal taleplerde 24 saattir. Otomatik bildirim ilk yanıt sayılmaz. Çözüm hedefleri, diğer öncelikler ve kaynak öncelik eşlemesi açık konudur. Kampanya atıf penceresi 7 gündür ve geçerli atıf için olay ve izin kanıtı gerekir. [Onaylanan iş kuralları](onaylanan-is-kurallari.md)

## Birleştirme ve erişim planı

Ana set tek kez okunur. Gönüllü, katkı ve olay ayrı varlık olarak alınır. Yalnız 83 yeni rezervasyon ve 83 yeni kalem eklenir. 29 tarihsel bağlantı mevcut REZ kimliklerini işaret eder. Önceden eşlenen kimliği yeniden eklemeyen idempotent aktarım önerilir. Kaynak kimliği, köken, sentetik bayrağı, zaman ofseti ve tarihsel uygunluk tutulur. Sapmalar kalite raporuna yazılır. Özetler ortak veri modelinden yeniden hesaplanır.

İleride katkıya ait kapasite, yayın durumu, doğrulama ve eşik aynı transaction içinde kontrol edilir. Koşullu güncelleme veya kilit ile uygun kapasite düşürülür, rezervasyon ve olay birlikte yazılır. Tekrarlanan istek idempotent işlenir. Bir katkının çok adetli ama tek rezervasyona bağlı tarihsel örnekleri ile fiziksel kapasitenin atomik birimi netleştirilecek.

ADMIN, MARKETING ve SUPPORT yetkisi sunucu ve veritabanında doğrulanır. Öğrenci, işletme ve gönüllü kimlikleri personelden ayrılır. Gönüllü e-posta OTP ile giriş yapar. CRM’de OTP kodu gösterilmez veya saklanmaz. Sentetik katkı ve doğrulama kayıtları gerçek ödeme veya gönderim kanıtı olarak kullanılamaz. İletişim izni kanal ve durum üzerinden değerlendirilir. Dönüşüm paydası, kampanya erişimi/gönderimi ve maliyet kaynakta bulunmadığı için dönüşüm oranı ve ROI hesapları açık bekler.
