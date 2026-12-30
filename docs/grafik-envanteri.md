# Grafik envanteri ve etkileşim sözleşmesi

Her grafikte başlık iş sorusunu karşılar; erişilebilir tablo aynı ölçüm, veri kesimi ve filtreyi kullanır. Hover yalnız ilgili noktayı/hücreyi vurgular ve satırdaki tooltip alanlarını açar. Klavye odağı aynı bilgiyi açar, Enter veya dokunma tıklamayla aynı seçimi uygular, Escape tooltip’i kapatır. Seri renk dışında metin/desen/işaretle ayrılır. Grafik başlığı, açıklayıcı birim ve veri tablosu erişilebilir ad taşır. Etkileşim eklenmeyen öğe tıklanabilir gibi gösterilmez.

Tıklama, aşağıdaki seçim boyutlarını uyumlu grafiklere çapraz filtre olarak iletir ve seçimi görünür yapar. Uyum, boyutun kaynak ve yetki kapsamına göre tanımlanır; örneğin kategori filtresi açık destek stokuna otomatik yayılamaz. Grafikler aynı ekranda filtreyi alır, kendisine döngüsel filtre yayınlamaz. Detayları Gör sağ panel/ilgili modüle gider, tarih ve seçim korunur, geri dönüşte odak açan kontrole döner. Toplama ayrıntı yetkisi yoksa maskeli/toplu detay, kapsamı olmayan role grafik veya düğme gösterilmez.

Boş durum sözleşmesi **E**: gözlenen filtre sonucu yoksa “Bu filtrelerle kayıt yok”, gözlenmemiş dönem veya eksik alan varsa “Ölçüm için veri yok” ve neden, sorgu hatasında tekrar dene. Gerçek sıfır bir değer olarak gösterilir. **A**: hesaplanmamış gelecek kohort hücresi “Gözlenmedi”, gözlenen sıfır %0. **M**: model veya senaryo girdisi yoksa sonucu çizme, eksik veri ve varsayımı göster.

Kaynaklar [KPI sözlüğündeki](kpi-sozlugu.md) V ticari rezervasyon ve kalem, P fiziksel teslim kalemi, R rezervasyon kohortu, T destek ve geçmiş, C kampanya olayı, D katkı ve katkı olayı, S öğrenci varlıklarına karşılık gelir.

## G01 · GB

- Soru ve tür: Ticari hacim ve komisyon ne zaman değişti? İki hizalı çizgi, ortak zaman ve ayrı ölçek.
- Ölçüm / boyut / kaynak: K01/K02 / ay, hafta / V.
- Tooltip ve hover/odak: dönem, hacim, komisyon, önceki değer. Yalnız etkin işaret vurgulanır.
- Tıklama ve çapraz filtre: dönem; yalnız uyumlu sorgulara aktarılır.
- Drill-down: ay → hafta → gün. Detayları Gör: İşletme, paket ve finans hareketleri.
- Boş veri ve erişilebilirlik: E; klavye ile seçilebilir görünüm ve aynı filtrelenmiş erişilebilir tablo.

## G02 · GB

- Soru ve tür: Aktif öğrencilerin kaçı yeni, kaçı geri dönen? Yığılmış sütun.
- Ölçüm / boyut / kaynak: K04, K03−K04 / ay, edinim grubu / V. İşletme ve kategori, edinim sınıflamasını filtrelemez.
- Tooltip ve hover/odak: öğrenci, yüzde, grup. Yalnız etkin işaret vurgulanır.
- Tıklama ve çapraz filtre: ay ve edinim grubu; yalnız uyumlu sorgulara aktarılır.
- Drill-down: ay → öğrenci listesi. Detayları Gör: İlk ücretli teslimi gösteren maskeli kayıtlar.
- Boş veri ve erişilebilirlik: E; klavye ile seçilebilir görünüm ve aynı filtrelenmiş erişilebilir tablo.

## G03 · GB

- Soru ve tür: Hangi kategori daha çok rezervasyon talebi çekiyor? Yatay çubuk.
- Ölçüm / boyut / kaynak: K13 / paket kategorisi / R.
- Tooltip ve hover/odak: kategori, benzersiz rezervasyon, tür. Yalnız etkin işaret vurgulanır.
- Tıklama ve çapraz filtre: kategori; yalnız uyumlu sorgulara aktarılır.
- Drill-down: kategori → paket. Detayları Gör: Paket ve rezervasyon özeti, çift kategori açıklaması.
- Boş veri ve erişilebilirlik: E; klavye ile seçilebilir görünüm ve aynı filtrelenmiş erişilebilir tablo.

## G04 · GB

- Soru ve tür: Ayırtılan işlemlerin hangi sonuçları var? Dallanmış rezervasyon hunisi.
- Ölçüm / boyut / kaynak: K13, K12, durum adetleri / ayırtma kohortu ve dal / R.
- Tooltip ve hover/odak: kohort, durum, sayı, yüzde, kesim. Yalnız etkin işaret vurgulanır.
- Tıklama ve çapraz filtre: dal ve kohort; yalnız uyumlu sorgulara aktarılır.
- Drill-down: kohort → durum → kayıt. Detayları Gör: Ayırtıldı kökü, terminal teslim/iptal/noShow ve açık dalı. Görüntüleme/checkout verisi yok.
- Boş veri ve erişilebilirlik: E; klavye ile seçilebilir görünüm ve aynı filtrelenmiş erişilebilir tablo.

## G05 · GB

- Soru ve tür: Aynı fonlanan kapasitenin ne kadarı teslimata ilerliyor? Aşama çubukları.
- Ölçüm / boyut / kaynak: K33/K34 ve kohort K28 / ödeme kohortu, aşama / D/P.
- Tooltip ve hover/odak: finanse/yayın/tahsis/teslim adetleri, kesim, simülasyon. Yalnız etkin işaret vurgulanır.
- Tıklama ve çapraz filtre: ödeme kohortu ve aşama; yalnız uyumlu sorgulara aktarılır.
- Drill-down: aşama → katkı olayları. Detayları Gör: Aynı kohort korunur, iptal/gelmedi ve açık kapasite ayrı. Koşulları sağlayan gelmedi paketinin yeniden yayın olayı görünür, finanse edilen kapasite tekrar sayılmaz.
- Boş veri ve erişilebilirlik: E; klavye ile seçilebilir görünüm ve aynı filtrelenmiş erişilebilir tablo.

## G06 · ÖĞ

- Soru ve tür: Öğrenci rozetleri hangi kademelerde birikiyor? Sıralı çubuk.
- Ölçüm / boyut / kaynak: K11 / rozet kademesi, kesim / S/P.
- Tooltip ve hover/odak: kademe, öğrenci sayısı, eşik sürümü. Yalnız etkin işaret vurgulanır.
- Tıklama ve çapraz filtre: kademe; yalnız uyumlu sorgulara aktarılır.
- Drill-down: kademe → yetkili öğrenci listesi. Detayları Gör: İlerleme ve standart/askıda sayaçları. Onaylı sınırlar 0–2, 3–7, 8–14 ve 15+ fiziksel teslim.
- Boş veri ve erişilebilirlik: E; klavye ile seçilebilir görünüm ve aynı filtrelenmiş erişilebilir tablo.

## G07 · ÖĞ

- Soru ve tür: Öğrenci hangi kategoriden paket alıyor? Yatay grup çubuğu.
- Ölçüm / boyut / kaynak: K05 öğrenci özelinde / öğrenci, kategori, tür / P ve paket.
- Tooltip ve hover/odak: kategori ve tür başına paket adedi. Yalnız etkin işaret vurgulanır.
- Tıklama ve çapraz filtre: kategori veya tür; yalnız uyumlu sorgulara aktarılır.
- Drill-down: kategori → paket → kalem. Detayları Gör: 360° geçmişi ve fiyat bilgisi yetkiye göre.
- Boş veri ve erişilebilirlik: E; klavye ile seçilebilir görünüm ve aynı filtrelenmiş erişilebilir tablo.

## G08 · İS

- Soru ve tür: İşletmelerin teslim başarısı ve paket adedi nasıl farklılaşıyor? Nokta grafiği, ayrı hacim sütunu.
- Ölçüm / boyut / kaynak: K12, K05, K14 bağlamı / işletme, hafta / R/P/T.
- Tooltip ve hover/odak: oran, pay/payda, adet, doğrulanmış olay sayısı veya N/A. Yalnız etkin işaret vurgulanır.
- Tıklama ve çapraz filtre: işletme; yalnız uyumlu sorgulara aktarılır.
- Drill-down: işletme → hafta → işlemler. Detayları Gör: Performans, sağlık işareti ve kanıt kapsamı.
- Boş veri ve erişilebilirlik: E; klavye ile seçilebilir görünüm ve aynı filtrelenmiş erişilebilir tablo.

## G09 · RE

- Soru ve tür: Talep hangi gün ve saat yoğun? Isı haritası.
- Ölçüm / boyut / kaynak: K13 / hafta günü ve yerel saat, tür / R.
- Tooltip ve hover/odak: zaman dilimi, kayıt adedi, gözlenen gün sayısı. Yalnız etkin işaret vurgulanır.
- Tıklama ve çapraz filtre: gün×saat hücresi; yalnız uyumlu sorgulara aktarılır.
- Drill-down: hücre → gün → rezervasyon. Detayları Gör: Rezervasyon Detaylarını Gör; fiyat, kalem, durum olayları.
- Boş veri ve erişilebilirlik: E; klavye ile seçilebilir görünüm ve aynı filtrelenmiş erişilebilir tablo.

## G10 · PA

- Soru ve tür: Kanalın erişimden teslim dönüşümüne kaybı nerede? Aşama çubukları ve kanal seçimi.
- Ölçüm / boyut / kaynak: İzinli hedef, erişilen, etkileşen, K16/K17; maliyet K18/K19 detayda / kampanya, kanal, temas kohortu / C/V.
- Tooltip ve hover/odak: aşama, tekil kişi, payda, onaylı 7 günlük atıf penceresi, maliyet durumu. Yalnız etkin işaret vurgulanır.
- Tıklama ve çapraz filtre: kanal ve kampanya; yalnız uyumlu sorgulara aktarılır.
- Drill-down: kampanya → aşama → izinli maskeli özet. Detayları Gör: Ham atıf 69 olayı ayrıca; erişim yoksa huni çizilmez.
- Boş veri ve erişilebilirlik: E; klavye ile seçilebilir görünüm ve aynı filtrelenmiş erişilebilir tablo.

## G11 · MH

- Soru ve tür: Çözüm süreleri önceliklere göre nasıl değişiyor? Nokta ve yatay hedef işareti.
- Ölçüm / boyut / kaynak: K21, K20 ve K22 detayda / öncelik, kategori, ekip / T ve SLA olayları.
- Tooltip ve hover/odak: ortalama, n, ilk yanıt ve hedef kapsaması. İlk yanıt hedefi acil 2 saat, normal 24 saat. Çözüm hedefleri bu değerlerden türetilmez. Yalnız etkin işaret vurgulanır.
- Tıklama ve çapraz filtre: öncelik ve kategori; yalnız uyumlu sorgulara aktarılır.
- Drill-down: kategori → talep kuyruğu. Detayları Gör: Talep/kanban listesi; SLA eksikse hedef çizgisi yok.
- Boş veri ve erişilebilirlik: E; klavye ile seçilebilir görünüm ve aynı filtrelenmiş erişilebilir tablo.

## G12 · AP

- Soru ve tür: Hangi işletmelere ne kadar katkı yöneliyor? Yatay sıralı çubuk.
- Ölçüm / boyut / kaynak: K26 ve K33 ayrıntıda / işletme, ödeme modu / D.
- Tooltip ve hover/odak: işletme, tutar, adet, simülasyon. Yalnız etkin işaret vurgulanır.
- Tıklama ve çapraz filtre: işletme; yalnız uyumlu sorgulara aktarılır.
- Drill-down: işletme → paket → yetkili katkı. Detayları Gör: Katkı olayları, öğrenci ücreti ve komisyon ayrı.
- Boş veri ve erişilebilirlik: E; klavye ile seçilebilir görünüm ve aynı filtrelenmiş erişilebilir tablo.

## G13 · AP

- Soru ve tür: Gönüllüler hangi aylarda yeniden katkı yapıyor? Kohort ısı haritası.
- Ölçüm / boyut / kaynak: K32 / ilk ödeme ayı, M+n / D.
- Tooltip ve hover/odak: kohort, tekrar eden ID sayısı, baz, oran. Yalnız etkin işaret vurgulanır.
- Tıklama ve çapraz filtre: kohort hücresi; yalnız uyumlu sorgulara aktarılır.
- Drill-down: kohort → ödeme geçmişi. Detayları Gör: Yalnız yetkili gönüllü 360° ve 90 günlük pasifleşme durumu. Diğer roller toplu görünüm.
- Boş veri ve erişilebilirlik: E ve A; klavye ile seçilebilir görünüm ve aynı filtrelenmiş erişilebilir tablo.

## G14 · AN

- Soru ve tür: RFM hücrelerinde hangi satın alma davranışları birikiyor? R×F matris, M filtresi.
- Ölçüm / boyut / kaynak: RFM ve K29 / R ve F skoru, M aralığı, dinamik kesim / V.
- Tooltip ve hover/odak: eşik sürümü, R/F aralığı, M özeti, n. Yalnız etkin işaret vurgulanır.
- Tıklama ve çapraz filtre: hücre ve M aralığı; yalnız uyumlu sorgulara aktarılır.
- Drill-down: hücre → segment → yetkili kayıt. Detayları Gör: Hücre etiketi, izinli hedef kitle ve aksiyon taslağı. 60 günlük öğrenci pasifleşme eşiği RFM skorundan ayrı gösterilir.
- Boş veri ve erişilebilirlik: E; klavye ile seçilebilir görünüm ve aynı filtrelenmiş erişilebilir tablo.

## G15 · AN

- Soru ve tür: İlk ücretli teslim grupları hangi aylarda dönüyor? Kohort ısı haritası.
- Ölçüm / boyut / kaynak: K30 / ilk teslim ayı ve M+n / V.
- Tooltip ve hover/odak: baz, dönen, oran, gözlenme durumu. Yalnız etkin işaret vurgulanır.
- Tıklama ve çapraz filtre: kohort hücresi; yalnız uyumlu sorgulara aktarılır.
- Drill-down: ay → kohort → yetkili kayıt. Detayları Gör: Sabit kohort ve dönüş kayıtları.
- Boş veri ve erişilebilirlik: E ve A; klavye ile seçilebilir görünüm ve aynı filtrelenmiş erişilebilir tablo.

## G16 · AN

- Soru ve tür: Önümüzdeki dönemin talep bandı nedir? Geçmiş çizgi + tahmin bandı.
- Ölçüm / boyut / kaynak: K13 ve zaman sıralı tahmin / gün, kategori, işletme, eğitim/kesim / R + takvim + model çıktısı.
- Tooltip ve hover/odak: gerçek, tahmin, aralık, sürüm, MAE. Yalnız etkin işaret vurgulanır.
- Tıklama ve çapraz filtre: kategori ve zaman aralığı; yalnız uyumlu sorgulara aktarılır.
- Drill-down: gün → eğitim kapsamı ve hata. Detayları Gör: Model tabanı, gecikme, varsayımlar ve gözlem kapsaması.
- Boş veri ve erişilebilirlik: E ve M; klavye ile seçilebilir görünüm ve aynı filtrelenmiş erişilebilir tablo.

## G17 · AN

- Soru ve tür: Komisyon, fiyat veya hacim değişirse ne olur? Baz ve senaryo karşılaştırma çubukları.
- Ölçüm / boyut / kaynak: K01/K02 taban, senaryo farkı / senaryo ve metrik / V + açık senaryo girdileri.
- Tooltip ve hover/odak: gerçekleşen taban, varsayım, senaryo, fark. Yalnız etkin işaret vurgulanır.
- Tıklama ve çapraz filtre: senaryo karşılaştırması içinde; yalnız uyumlu sorgulara aktarılır, diğer gerçek verileri filtrelemez ve değiştirmez.
- Drill-down: senaryo → parametre ve hesap. Detayları Gör: Girdi özeti, işlem yuvarlama ve veri kesimi; canlı işlemi değiştirmez.
- Boş veri ve erişilebilirlik: E ve M; klavye ile seçilebilir görünüm ve aynı filtrelenmiş erişilebilir tablo.

## G18 · AN

- Soru ve tür: Hangi işletme ve kategori fiziksel etkiye katkı yaptı? Etkileşimli pivot ve hücre çubukları.
- Ölçüm / boyut / kaynak: K05/K28, K12 ve K01 seçilebilir / dönem, işletme, kategori, paket, tür / P/R/V.
- Tooltip ve hover/odak: gözlem, birim, gerekiyorsa pay/payda ve kapsam. Yalnız etkin işaret vurgulanır.
- Tıklama ve çapraz filtre: etkin pivot boyut değeri; yalnız uyumlu sorgulara aktarılır.
- Drill-down: ay → hafta → gün; kategori → paket. Detayları Gör: Yetkili kaynak satırlar veya toplu tablo; kg/CO₂ kanıt yoksa N/A.
- Boş veri ve erişilebilirlik: E; klavye ile seçilebilir görünüm ve aynı filtrelenmiş erişilebilir tablo.

## Tekrar kontrolü

Genel Bakış’ta tarih trendi, öğrenci edinimi, kategori talebi, rezervasyon yaşam döngüsü ve askıda akışı beş ayrı soruyu karşılar. İşletmeler oranı işletme/haftaya, Rezervasyonlar talebi gün×saate, Askıda Paket katkıyı işletmeye ve gönüllü kohortuna, Analitik sosyal etkiyi pivot boyutlarına açar. Ayrı bir aylık rezervasyon trendi veya aynı kategori talep çubuğunun modül kopyası eklenmedi. G04 rezervasyon kohortu, G05 finanse edilen paket kohortu ve G10 kampanya temas kohortu kullanır; birimleri ve paydaları ayrı gösterilir.


## Aşama 07 · Destek dashboard’u v1

| Kimlik | İş sorusu ve gösterim | Kapsam ve etkileşim |
| --- | --- | --- |
| G19 | Açık kuyruk hangi önceliklerde yoğunlaşıyor? Yatay çubuk. | Yetkili kişisel kuyruk ve kapanış kesimi. Tooltip öncelik/adet, detayda toplu kategori kırılımı. |
| G20 | Yetkili dosyaların ilişkili rezervasyonları nasıl sonuçlandı? Dallanmış durum özeti. | Aynı yetkili kuyruk, rezervasyon ID’siyle tekilleştirme ve ayırtma kohortu. Tooltip, seçim, büyütme ve erişilebilir tablo. |

Bu iki grafik G01–G18'in kimliklerini değiştirmez. G01 Aşama 07 ortak TL ölçeği kararının gerekçesi [mimari belgededir](dashboard-mimarisi.md).

## Aşama 08 · Öğrenci modülü v1

G06 aynı K11 iş sorusunu orantılı rozet halkası ve orijinal görsel lejantıyla sunar. Seçim rozet grubunu filtreler. G07 katalog kategorilerini kapanıştaki yaşam döngüsü segmentlerine göre, seçili dönemde teslim edilmiş ücretli fiziksel paket adediyle karşılaştırır. G21, 0–44, 45–59, 60+ gün ve hiç ücretli teslim almamış grupların kapanıştaki dağılımıdır. Grafikler toplu veri tablosu ve rol uygun olduğunda filtreli listeye geçiş sunar.

## Aşama 09 · İşletme modülü v1

G08 aynı K05 ve K12 iş sorusunu balon grafiğiyle gösterir. X fiziksel paket, Y teslim başarı oranı, alan ADMIN için standart hacim, diğer roller için yetkili rezervasyon sayısıdır. Renk hesaplanan demo rozetidir. G22 işletmelere göre ayırtma kohortunda ayrışan sonuçların karşılaştırmasıdır. Adet/işletme içi oran geçişi ve N/A teslim zamanı dalı bulunur. İşletme 360° güven grafiği kaynak başlangıcı ve tarihli doğrulanmış hareketleri basamak olarak gösterir.

## Aşama 10 · Rezervasyon modülü v1

G09 yerel saat hücresini ayırtma veya gözlenen teslim olayından üretir. Rezervasyon türü trendi dönem tanesindeki standart ve askıda rezervasyonları, sonuç karşılaştırması tür içi durum yüzdelerini gösterir. İptal Pareto’su yalnız iptal kayıtlarını neden ve taraf olarak ayrı analiz eder. Eksik neden Bilinmiyor, ara kesitte zamanı doğrulanamayan durum ayrı kategoridir.


## Aşama 11 · G10 uygulaması

Kampanya karşılaştırması erişim, dönüşüm, teslim ve edinime göre sıralanır. Yönetici verimlilik grafiği dönüşüm oranı ve demo ROAS eksenlerinde teslim sayısına göre balon alanı kullanır. Huni yalnız aynı öğrenci kohortunda kanıtlı ardışık olaylar bulunduğunda görünür. Uygulama ayrıntıları [pazarlama mimarisinde](pazarlama-modulu-mimarisi.md) yer alır.

## Aşama 12 · G11 uygulaması

İlk yanıt SLA dağılımı acil ve normal için yığılmış karşılaştırma, veri tablosu ve yetkili kuyruk filtresi sunar. Şikâyet grafiği doğrulama durumunu ve kural puanını ayırır. Yönetici iş yükü ile memnuniyet dağılımı kendi ölçü birimlerini kullanır. [Müşteri Hizmetleri mimarisi](musteri-hizmetleri-mimarisi.md)