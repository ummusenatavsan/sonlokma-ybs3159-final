# KPI sözlüğü

K01–K08 Genel Bakış’ın zorunlu sekiz göstergesidir. GB Genel Bakış, ÖĞ Öğrenciler, İS İşletmeler, RE Rezervasyonlar, PA Pazarlama, MH Müşteri Hizmetleri, AP Askıda Paket, AN Analitik. A/M/S sırasıyla ADMIN, MARKETING ve SUPPORT. Alan kapsamı [yetki matrisine](yetki-matrisi.md) tabidir. “Ana JSON” [ana veri setini](../data/SonLokma_Web_Veri_Seti.json), “askıda” [askıda veri setini](../data/SonLokma_Askida_Paket_Sentetik_Veri.json) ifade eder.

- **Zaman.** Europe/Istanbul, başlangıç dahil ve bitişten sonraki yerel gün hariç. Teslim deliveredAt, ayırtma bookedAt, ödeme paidAt, çözüm resolvedAt, doğrulama ve yanıt kendi olay anı. Anlık metrik bitiş kesimindeki durumdur ve başlangıçtan önceki kayıtları kapsar. Rezervasyon/tahsis kohortu bookedAt ile kurulur, kesime kadar sonuçlanır. Kampanya temas kohortu reachedAt ile kurulur ve onaylı 7 günlük atıf penceresi tamamlanınca ölçülür.
- **Kapsam.** Ana veri 31 Ekim 2026, askıda 24 Aralık 12.00 yerel saat kesimli. Karma raporda 1 Ocak–31 Ekim örnek ortak pencere, sonraki askıda verisi kendi sayfasında etiketiyle görünür. Kapsam dışında satış sıfır varsayılmaz. Kısmi gün/ay açıkça etiketlenir.
- **Karşılaştırma.** A önceki bitişik eş uzunlukta yerel gün, eş filtre/kapsam/izleme süresi. B aynı önceki dönemin kapanış anı. C önceki kohortla eş M+n ve eş olgunluk. Oran farkı yüzde puan, diğerleri mutlak ve önceki pozitifse yüzde fark. Önceki sıfırda yalnız mutlak fark. Eksik gözlemde karşılaştırma N/A.
- **Yuvarlama.** Adet tam sayı. TL kuruş / 100 ve 2 ondalık, oran % ve 2 ondalık, saat 1 ondalık. Komisyon işlem başına %15 ile en yakın kuruş, yarım kuruşta yukarı geçici karar. AOV yalnız son aşamada yuvarlanır. Sabit ücret yok. Telafi defteri sağlanana kadar hacim, teslimdeki ücretin toplamıdır.
- **Eksik veri.** Doğrulanmış boş kapsamda sayım/toplam 0. Kapsam veya gerekli alan bilinmiyorsa N/A ve neden; satırlar sessizce sıfırlanmaz. Oran/ortalama paydası sıfırsa N/A. Payda — olan ölçüler payı verir.
- **Benzersizlik.** Öğrenci ID, rezervasyon ID ve fiziksel kalem adedi farklı ölçüler. K04 kayıt açılışı yerine ilk geçerli ücretli teslimdir. Geçmiş tam gözlenmiyorsa “İlk gözlenen” etiketi. G02 edinim ayrımı yalnız dönem ve öğrenci boyutlarıyla uygulanır. Bu koşulda K03 − K04, ilk ücretli teslimi dönemden önce olan aktif öğrencileri verir. İşletme ve kategori filtresi bu edinim grafiğine uygulanmaz.
- **RFM.** R = kesim günü − son geçerli ücretli teslim günü; F = dönem benzersiz V rezervasyonu; M = aynı setin ücretli harcaması. Analiz sonu dinamik, eşik sürümü görünür. Depolanmış 31 Ekim değerleri tarihsel. Hiç ücretli teslimi olmayana ayrı grup, rozet fiziksel teslim hesabıdır. Kaynak eşikleri R 14/30/60/120 gün ters puanlı, F 1/2/3/5/8 ve M 10.000/25.000/45.000/70.000 kuruş sınırlarıdır; sabit eşik sürümü onaylanır.

## K01 · Toplam işlem hacmi

- Modül / soru: GB, İS, AN. Teslim edilen standart paketler ne kadar ücretli hacim üretti?
- Formül: pay. Pay: Σ rezervasyon bazında Σ birim fiyat × teslim adedi. Payda: —.
- Kaynak ve alanlar: Ana JSON reservations(id,studentId,businessId,type,status,deliveredAt), reservationItems(reservationId,packageId,deliveredQuantity,unitPriceAtBookingKurus).
- Dahil: Teslimli pozitif ücretli standart işlemler. Hariç: Askıda, ücretsiz, ayrılmış, iptal ve gelmedi.
- Tarih / kıyas: Teslim / A. Birim / yuvarlama: TRY, yukarıdaki ortak kural.
- Eksik veri / payda: Ortak kapsam kuralı. Payda uygulanmaz. Yetki: A.
- Doğrulama: 62.455,00 TL.

## K02 · Platform komisyon geliri

- Modül / soru: GB, İS, AN. Platformun komisyonu ne kadar?
- Formül: pay. Pay: Σ rezervasyon bazında roundHalfUp(hacim × 15 / 100). Payda: —.
- Kaynak ve alanlar: Ana JSON reservations(id,studentId,businessId,type,status,deliveredAt), reservationItems(reservationId,packageId,deliveredQuantity,unitPriceAtBookingKurus).
- Dahil: Teslimli pozitif ücretli standart işlemler. Hariç: Askıda, ücretsiz, ayrılmış, iptal ve gelmedi.
- Tarih / kıyas: Teslim / A. Birim / yuvarlama: TRY, yukarıdaki ortak kural.
- Eksik veri / payda: Ortak kapsam kuralı. Payda uygulanmaz. Yetki: A.
- Doğrulama: 9.368,25 TL.

## K03 · Aktif öğrenci sayısı

- Modül / soru: GB, ÖĞ, AN. Kaç benzersiz öğrenci ücretli paket aldı?
- Formül: pay. Pay: En az bir V olan benzersiz öğrenci ID sayısı. Payda: —.
- Kaynak ve alanlar: Ana JSON reservations(id,studentId,businessId,type,status,deliveredAt), reservationItems(reservationId,packageId,deliveredQuantity,unitPriceAtBookingKurus).
- Dahil: Teslimli pozitif ücretli standart işlemler. Hariç: Askıda, ücretsiz, ayrılmış, iptal ve gelmedi.
- Tarih / kıyas: Teslim / A. Birim / yuvarlama: öğrenci, yukarıdaki ortak kural.
- Eksik veri / payda: Ortak kapsam kuralı. Payda uygulanmaz. Yetki: A/M/S-özet.
- Doğrulama: 172 öğrenci.

## K04 · Yeni öğrenci sayısı

- Modül / soru: GB, ÖĞ, AN. Kaç öğrenci ilk ücretli teslimini aldı?
- Formül: pay. Pay: Tüm gözlenen geçmişte ilk V teslimi döneme düşen benzersiz öğrenci ID sayısı. Önce ilk teslimi bul, sonra kapsam boyutuyla eşleştir. Eşit an varsa ID sırası. Payda: —.
- Kaynak ve alanlar: Ana JSON reservations(id,studentId,businessId,type,status,deliveredAt), reservationItems(reservationId,packageId,deliveredQuantity,unitPriceAtBookingKurus).
- Dahil: Teslimli pozitif ücretli standart işlemler. Hariç: Askıda, ücretsiz, ayrılmış, iptal ve gelmedi.
- Tarih / kıyas: Teslim / A. Birim / yuvarlama: öğrenci, yukarıdaki ortak kural.
- Eksik veri / payda: Ortak kapsam kuralı. Payda uygulanmaz. Yetki: A/M-özet.
- Doğrulama: Tüm ana dönem, eksiksiz gözlenen geçmiş varsayımıyla 172.

## K05 · Kurtarılan paket sayısı

- Modül / soru: GB, İS, AN. Kaç fiziksel paket el değiştirdi?
- Formül: pay. Pay: Σ deliveredQuantity, standart ve askıda alt kırılımları. Payda: —.
- Kaynak ve alanlar: Her iki setin rezervasyon ve kalemleri (id,reservationId,type,status,deliveredAt,quantity,deliveredQuantity).
- Dahil: Teslimli standart ve askıda. Hariç: Teslim dışı ve mükerrer legacy.
- Tarih / kıyas: Teslim / A. Birim / yuvarlama: paket, yukarıdaki ortak kural.
- Eksik veri / payda: Ortak kapsam kuralı. Payda uygulanmaz. Yetki: A/M/S-özet.
- Doğrulama: Ana dönemde 720 standart + 30 legacy askıda = 750, uzantı dahil 820.

## K06 · Ortalama ücretli sipariş tutarı

- Modül / soru: GB, AN. Geçerli rezervasyon başına ortalama tutar ne?
- Formül: pay / payda. Pay: K01. Payda: Benzersiz geçerli rezervasyon ID sayısı.
- Kaynak ve alanlar: Ana JSON reservations(id,studentId,businessId,type,status,deliveredAt), reservationItems(reservationId,packageId,deliveredQuantity,unitPriceAtBookingKurus).
- Dahil: Teslimli pozitif ücretli standart işlemler. Hariç: Askıda, ücretsiz, ayrılmış, iptal ve gelmedi.
- Tarih / kıyas: Teslim / A. Birim / yuvarlama: TRY, yukarıdaki ortak kural.
- Eksik veri / payda: Ortak kapsam kuralı. Sıfır payda N/A. Yetki: A.
- Doğrulama: 62.455 / 602 = 103,75 TL.

## K07 · Tekrar satın alma oranı

- Modül / soru: GB, ÖĞ, AN. Aktif öğrencilerin kaçı dönem içinde en az iki kez işlem yaptı?
- Formül: 100 × pay / payda. Pay: Dönem V sayısı ≥2 olan benzersiz öğrenci. Payda: K03.
- Kaynak ve alanlar: Ana JSON reservations(id,studentId,businessId,type,status,deliveredAt), reservationItems(reservationId,packageId,deliveredQuantity,unitPriceAtBookingKurus).
- Dahil: Teslimli pozitif ücretli standart işlemler. Hariç: Askıda, ücretsiz, ayrılmış, iptal ve gelmedi.
- Tarih / kıyas: Teslim / A. Birim / yuvarlama: %, yukarıdaki ortak kural.
- Eksik veri / payda: Ortak kapsam kuralı. Sıfır payda N/A. Yetki: A/M-özet.
- Doğrulama: 114 / 172 = %66,28.

## K08 · Açık destek talebi sayısı

- Modül / soru: GB, MH. Dönem sonunda çözüm bekleyen kaç dosya var?
- Formül: pay. Pay: Bitiş kesiminden önce açılmış ve o andaki son durumu open/inProgress olan benzersiz talep sayısı, yeniden açılanlar dahil. Payda: —.
- Kaynak ve alanlar: Ana JSON tickets(id,openedAt,resolvedAt,status,history.at,history.status,priority,reservationId).
- Dahil: Ölçüye uyan talep olayları ve kesimdeki durum. Hariç: Kesim sonrası veya koşul dışı durum.
- Tarih / kıyas: Anlık / B. Birim / yuvarlama: talep, yukarıdaki ortak kural.
- Eksik veri / payda: Ortak kapsam kuralı. Payda uygulanmaz. Yetki: A/S-kuyruk.
- Doğrulama: Ana dönem sonunda 15.

## K09 · Ücretli öğrenci harcaması

- Modül / soru: ÖĞ. Öğrenci ücretli teslimlere ne ödedi?
- Formül: pay. Pay: Öğrenci ID bazında K01. Payda: —.
- Kaynak ve alanlar: Ana JSON reservations(id,studentId,businessId,type,status,deliveredAt), reservationItems(reservationId,packageId,deliveredQuantity,unitPriceAtBookingKurus).
- Dahil: Teslimli pozitif ücretli standart işlemler. Hariç: Askıda, ücretsiz, ayrılmış, iptal ve gelmedi.
- Tarih / kıyas: Teslim / A. Birim / yuvarlama: TRY, yukarıdaki ortak kural.
- Eksik veri / payda: Ortak kapsam kuralı. Payda uygulanmaz. Yetki: A/S-vaka.
- Doğrulama: 75 ve 80 TL ücretli teslim, bir askıda teslim → 155 TL.

## K10 · Doğrulanabilir öğrenci tasarrufu

- Modül / soru: ÖĞ. Karşılaştırılabilir fiyat farkı ne kadar?
- Formül: pay. Pay: Σ (doğrulanmış işlem anı referans fiyatı − ücretli birim fiyat) × teslim adedi, işaretli fark. Payda: —.
- Kaynak ve alanlar: Ana JSON reservations(id,studentId,businessId,type,status,deliveredAt), reservationItems(reservationId,packageId,deliveredQuantity,unitPriceAtBookingKurus); Doğrulanmış işlem anı referenceUnitPriceKurus.
- Dahil: Teslimli pozitif ücretli standart işlemler. Hariç: Askıda, ücretsiz, ayrılmış, iptal ve gelmedi.
- Tarih / kıyas: Teslim / A. Birim / yuvarlama: TRY, yukarıdaki ortak kural.
- Eksik veri / payda: Gerekli kanıt yoksa N/A. Payda uygulanmaz. Yetki: A/S-vaka.
- Doğrulama: 120 TL referans ve 80 TL ücret → 40 TL. Ana JSON’da referans eksik.

## K11 · Rozet kademesindeki öğrenci sayısı

- Modül / soru: ÖĞ. Öğrenciler hangi fiziksel teslim kademesinde?
- Formül: pay. Pay: Kesimdeki öğrenci başına kümülatif K05 ile onaylı 0–2, 3–7, 8–14 ve 15+ teslim eşikleri, kademe bazında benzersiz öğrenci sayısı. Teslimi sıfır olan kayıtlı öğrenci dahil. Payda: —.
- Kaynak ve alanlar: Her iki setin rezervasyon ve kalemleri (id,reservationId,type,status,deliveredAt,quantity,deliveredQuantity); students.id,createdAt ve kesimdeki kayıtlı öğrenci listesi.
- Dahil: Teslimli standart ve askıda. Hariç: Teslim dışı ve mükerrer legacy.
- Tarih / kıyas: Anlık / B. Birim / yuvarlama: öğrenci, yukarıdaki ortak kural.
- Eksik veri / payda: Ortak kapsam kuralı. Payda uygulanmaz. Yetki: A/M-özet/S-vaka.
- Doğrulama: 7’den 8’e geçişte öğrenci bir kez yeni kademede sayılır.

## K12 · Teslimat başarı oranı

- Modül / soru: İS, RE, AN. Sonuçlanmış rezervasyonların kaçı teslim edildi?
- Formül: 100 × pay / payda. Pay: Kohortta kesim anında delivered olan benzersiz rezervasyon. Payda: Kohorttaki delivered/canceled/noShow sayısı.
- Kaynak ve alanlar: Her iki setin rezervasyonları (id,bookedAt,type,status,deliveredAt,canceledAt), kalem ve paket (reservationId,packageId,category); ileride nihai durum olayı.
- Dahil: Seçili türde ayırtılan rezervasyonlar. Hariç: Kesim sonrası, mükerrer legacy; K12 ayrıca reserved.
- Tarih / kıyas: Rezervasyon kohortu / A. Birim / yuvarlama: %, yukarıdaki ortak kural.
- Eksik veri / payda: Ortak kapsam kuralı. Sıfır payda N/A. Yetki: A/M-özet/S-operasyon.
- Doğrulama: Ana set 627 / 717 = %87,45.

## K13 · Rezervasyon talebi

- Modül / soru: RE, GB. Hangi gün, saatte ve kategoriye kaç rezervasyon yapıldı?
- Formül: pay. Pay: Benzersiz rezervasyon ID sayısı, her kategori hücresinde ayrı deduplikasyon; kategori toplamı genel benzersiz toplamı aşabilir. Payda: —.
- Kaynak ve alanlar: Her iki setin rezervasyonları (id,bookedAt,type,status,deliveredAt,canceledAt), kalem ve paket (reservationId,packageId,category); ileride nihai durum olayı.
- Dahil: Seçili türde ayırtılan rezervasyonlar. Hariç: Kesim sonrası, mükerrer legacy; K12 ayrıca reserved.
- Tarih / kıyas: Ayırtma / A. Birim / yuvarlama: rezervasyon, yukarıdaki ortak kural.
- Eksik veri / payda: Ortak kapsam kuralı. Payda uygulanmaz. Yetki: A/M-özet/S-operasyon.
- Doğrulama: Ana set 720, birleşik 803.

## K14 · Doğrulanmış şikâyet sayısı

- Modül / soru: İS, MH, AN. Kaç ayrı olay teyit edildi?
- Formül: pay. Pay: En az bir geçerli onayı bulunan ve kesime kadar geri alınmamış benzersiz olay ID sayısı. Payda: —.
- Kaynak ve alanlar: Ana JSON tickets(id,openedAt,resolvedAt,status,history.at,history.status,priority,reservationId); complaintEvents.id,verifiedAt,reversedAt,businessId.
- Dahil: Ölçüye uyan talep olayları ve kesimdeki durum. Hariç: Kesim sonrası veya koşul dışı durum.
- Tarih / kıyas: Doğrulama / A. Birim / yuvarlama: olay, yukarıdaki ortak kural.
- Eksik veri / payda: Gerekli kanıt yoksa N/A. Payda uygulanmaz. Yetki: A/S-vaka.
- Doğrulama: Aynı olaya bağlı iki talep → bir olay.

## K15 · Zamanında teslim oranı

- Modül / soru: İS. Geçerli pencere içindeki teslim oranı nedir?
- Formül: 100 × pay / payda. Pay: Teyitli pencere başlangıcı ve bitişi (onaylı tolerans dahil) içinde teslim edilen rezervasyonlar. Payda: Teyitli pencere ve teslim zamanı olan teslimli rezervasyonlar.
- Kaynak ve alanlar: Her iki setin rezervasyon ve kalemleri (id,reservationId,type,status,deliveredAt,quantity,deliveredQuantity); windowStartAt,windowEndAt,toleranceMinutes.
- Dahil: Teslimli standart ve askıda. Hariç: Teslim dışı ve mükerrer legacy.
- Tarih / kıyas: Teslim / A. Birim / yuvarlama: %, yukarıdaki ortak kural.
- Eksik veri / payda: Gerekli kanıt yoksa N/A. Sıfır payda N/A. Yetki: A/S-operasyon.
- Doğrulama: 10 ölçülebilir teslimden 8’i pencere içinde → %80, toplam teslim kapsamını da ver.

## K16 · Atfedilen geçerli rezervasyon

- Modül / soru: PA. Kampanyaya kaç teslim atfedildi?
- Formül: pay. Pay: Tek atıf kuralıyle kampanyaya bağlanan benzersiz V rezervasyonları. Payda: —.
- Kaynak ve alanlar: Ana campaigns(id,channel,startedAt,endedAt), campaignEvents(campaignId,studentId,reservationId,occurredAt,type), consents(studentId,channel,permissionStatus,updatedAt) + Ana JSON reservations(id,studentId,businessId,type,status,deliveredAt), reservationItems(reservationId,packageId,deliveredQuantity,unitPriceAtBookingKurus); İzinli temas kanıtı ve ücretli işlem V alanları.
- Dahil: İzinli geçerli temas ve ücretli dönüşüm + Teslimli pozitif ücretli standart işlemler. Hariç: İzinsiz, pencere dışı, geçersiz veya mükerrer dönüşüm + Askıda, ücretsiz, ayrılmış, iptal ve gelmedi.
- Tarih / kıyas: Teslim / A. Birim / yuvarlama: rezervasyon, yukarıdaki ortak kural.
- Eksik veri / payda: Gerekli kanıt yoksa N/A. Payda uygulanmaz. Yetki: A/M.
- Doğrulama: Bir teslim iki kampanyaya aday → en son uygun temasa bir atıf. 69 kaynak olayı ham atıftır.

## K17 · Kampanya dönüşüm oranı

- Modül / soru: PA. Erişilen öğrencilerin kaçı ücretli teslim gerçekleştirdi?
- Formül: 100 × pay / payda. Pay: Atıf penceresinde V dönüşümü olan benzersiz erişilen öğrenciler. Payda: Doğrulanmış, izinli erişilen benzersiz öğrenciler.
- Kaynak ve alanlar: Ana campaigns(id,channel,startedAt,endedAt), campaignEvents(campaignId,studentId,reservationId,occurredAt,type), consents(studentId,channel,permissionStatus,updatedAt) + Ana JSON reservations(id,studentId,businessId,type,status,deliveredAt), reservationItems(reservationId,packageId,deliveredQuantity,unitPriceAtBookingKurus); reachedAt,studentId,campaignId ve ücretli işlem V alanları.
- Dahil: İzinli geçerli temas ve ücretli dönüşüm + Teslimli pozitif ücretli standart işlemler. Hariç: İzinsiz, pencere dışı, geçersiz veya mükerrer dönüşüm + Askıda, ücretsiz, ayrılmış, iptal ve gelmedi.
- Tarih / kıyas: Kampanya temas kohortu / A. Birim / yuvarlama: %, yukarıdaki ortak kural.
- Eksik veri / payda: Gerekli kanıt yoksa N/A. Sıfır payda N/A. Yetki: A/M.
- Doğrulama: 20 / 100 = %20.


## K18 · Edinim başına kampanya maliyeti

- Modül / soru: PA. Her yeni ücretli öğrenci için maliyet nedir?
- Formül: pay / payda. Pay: Aynı kohort kapsamına doğrulanmış kampanya maliyeti. Payda: K04 tanımına uyan ve kampanyaya atfedilen benzersiz yeni öğrenci.
- Kaynak ve alanlar: Ana campaigns(id,channel,startedAt,endedAt), campaignEvents(campaignId,studentId,reservationId,occurredAt,type), consents(studentId,channel,permissionStatus,updatedAt); Kampanya maliyet defteri ve K04 atıf bağlantısı.
- Dahil: İzinli geçerli temas ve ücretli dönüşüm. Hariç: İzinsiz, pencere dışı, geçersiz veya mükerrer dönüşüm.
- Tarih / kıyas: Kampanya temas kohortu / A. Birim / yuvarlama: TRY, yukarıdaki ortak kural.
- Eksik veri / payda: Gerekli kanıt yoksa N/A. Sıfır payda N/A. Yetki: A/M-kampanya.
- Doğrulama: 1.000 TL / 20 = 50 TL.

## K19 · Kampanya ROI

- Modül / soru: PA, AN. Pazarlama yatırımı platforma ne getirdi?
- Formül: 100 × pay / payda. Pay: Doğrulanmış artımsal platform katkı marjı (platform geliri eksi değişken maliyet, kampanya maliyeti hariç) − kampanya maliyeti. Payda: Doğrulanmış kampanya maliyeti.
- Kaynak ve alanlar: Ana campaigns(id,channel,startedAt,endedAt), campaignEvents(campaignId,studentId,reservationId,occurredAt,type), consents(studentId,channel,permissionStatus,updatedAt); Kontrollü artımsallık ve maliyet/marj defteri.
- Dahil: İzinli geçerli temas ve ücretli dönüşüm. Hariç: İzinsiz, pencere dışı, geçersiz veya mükerrer dönüşüm.
- Tarih / kıyas: Kampanya temas kohortu / A. Birim / yuvarlama: %, yukarıdaki ortak kural.
- Eksik veri / payda: Gerekli kanıt yoksa N/A. Sıfır payda N/A. Yetki: A/M-özet.
- Doğrulama: 1.500 TL artımsal marj, 1.000 TL maliyet → %50.

## K20 · Ortalama ilk yanıt süresi

- Modül / soru: MH. İlk insan yanıtına ne kadar bekleniyor?
- Formül: pay / payda. Pay: Σ ilk insan yanıtı zamanı − açılış zamanı. Payda: İlk insan yanıtı gözlenen benzersiz talep sayısı.
- Kaynak ve alanlar: Ana JSON tickets(id,openedAt,resolvedAt,status,history.at,history.status,priority,reservationId); ticketEvents.ticketId,actorType,type,at.
- Dahil: Ölçüye uyan talep olayları ve kesimdeki durum. Hariç: Kesim sonrası veya koşul dışı durum.
- Tarih / kıyas: Yanıt / A. Birim / yuvarlama: saat, yukarıdaki ortak kural.
- Eksik veri / payda: Gerekli kanıt yoksa N/A. Sıfır payda N/A. Yetki: A/S-kuyruk.
- Doğrulama: 2 ve 4 saat → 3 saat, yanıtsız ayrıca.

## K21 · Ortalama çözüm süresi

- Modül / soru: MH. Talep açılıştan çözüme ne kadar sürüyor?
- Formül: pay / payda. Pay: Σ kesimde geçerli son çözüm zamanı − ilk açılış zamanı. Payda: Son geçerli çözümü dönemde olan benzersiz talep sayısı.
- Kaynak ve alanlar: Ana JSON tickets(id,openedAt,resolvedAt,status,history.at,history.status,priority,reservationId).
- Dahil: Ölçüye uyan talep olayları ve kesimdeki durum. Hariç: Kesim sonrası veya koşul dışı durum.
- Tarih / kıyas: Çözüm / A. Birim / yuvarlama: saat, yukarıdaki ortak kural.
- Eksik veri / payda: Ortak kapsam kuralı. Sıfır payda N/A. Yetki: A/S-kuyruk.
- Doğrulama: 4 ve 8 saat → 6 saat. Yeniden açılıp kapanmamış olan dışarıda.

## K22 · SLA hedef uyumu

- Modül / soru: MH. Ölçülebilir hizmet işlerinin kaçı hedefe uydu?
- Formül: 100 × pay / payda. Pay: İlk yanıt ve çözüm için ayrı, hedef anına kadar gerçekleşen kayıtlar. Payda: Hedef son tarihi döneme düşen, kesimde değerlendirmeye olgun ve geçerli hedefi olan kayıtlar. Süresi geçmiş yanıtsızlar dahil.
- Kaynak ve alanlar: Ana JSON tickets(id,openedAt,resolvedAt,status,history.at,history.status,priority,reservationId); slaPolicyVersion,dueAt,firstReplyAt,resolvedAt.
- Dahil: Ölçüye uyan talep olayları ve kesimdeki durum. Hariç: Kesim sonrası veya koşul dışı durum.
- Tarih / kıyas: Son tarih kohortu / A. Birim / yuvarlama: %, yukarıdaki ortak kural.
- Eksik veri / payda: Gerekli kanıt yoksa N/A. Sıfır payda N/A. Yetki: A/S-kuyruk.
- Doğrulama: 8 zamanında / 10 hedef = %80.

K22 ilk yanıt bileşeninde onaylı hedefler acil 2 saat ve normal 24 saattir. İlk insan yanıtı esas alınır. Diğer öncelikler, çözüm hedefleri, kaynak öncelik eşlemesi ve SLA takvimi açık kalır. Gerekli politika ve olay kanıtı yoksa ilgili ölçüm N/A’dır.

## K23 · Toplam gönüllü sayısı

- Modül / soru: AP. Kesime kadar kaç gönüllü kaydı açıldı?
- Formül: pay. Pay: createdAt kesim öncesi benzersiz gönüllü sayısı, doğrulama durumu kırılımı. Payda: —.
- Kaynak ve alanlar: Askıda donors(id,createdAt,verificationStatus), donations(id,donorId,businessId,quantity,contributionKurus,paymentStatus,paidAt,publishedAt,status,reservationId), donationEvents(donationId,type,at).
- Dahil: Doğrulanmış ödeme, ayrı kapsamda simulated_paid. K23 tüm kayıtlar; K27 yalnız published ve boş kapasite. Hariç: Ödeme gerektiren ölçülerde bekleyen ödeme; kesim sonrası veya mükerrer. Sonradan iptal/gelmedi ödenen katkıyı kendiliğinden düşürmez.
- Tarih / kıyas: Anlık / B. Birim / yuvarlama: gönüllü, yukarıdaki ortak kural.
- Eksik veri / payda: Ortak kapsam kuralı. Payda uygulanmaz. Yetki: A/M-özet.
- Doğrulama: 48 toplam, 44 doğrulanmış.

## K24 · Aktif gönüllü sayısı

- Modül / soru: AP. Dönemde kaç gönüllü katkı ödedi?
- Formül: pay. Pay: Geçerli ödeme olayı olan benzersiz donorId. Payda: —.
- Kaynak ve alanlar: Askıda donors(id,createdAt,verificationStatus), donations(id,donorId,businessId,quantity,contributionKurus,paymentStatus,paidAt,publishedAt,status,reservationId), donationEvents(donationId,type,at).
- Dahil: Doğrulanmış ödeme, ayrı kapsamda simulated_paid. K23 tüm kayıtlar; K27 yalnız published ve boş kapasite. Hariç: Ödeme gerektiren ölçülerde bekleyen ödeme; kesim sonrası veya mükerrer. Sonradan iptal/gelmedi ödenen katkıyı kendiliğinden düşürmez.
- Tarih / kıyas: Ödeme / A. Birim / yuvarlama: gönüllü, yukarıdaki ortak kural.
- Eksik veri / payda: Ortak kapsam kuralı. Payda uygulanmaz. Yetki: A/M-özet.
- Doğrulama: 42 sentetik aktif.

Gönüllü 360° pasifleşme filtresi, kesimde son geçerli katkı ödemesinden en az 90 gün geçen gönüllüleri gösterir. Hiç katkı ödemesi olmayanlar ayrı gruptur. Bu durum K24’ün dönem içi ödeme tanımını değiştirmez.

## K25 · Tekrar katkı veren gönüllü sayısı

- Modül / soru: AP. Dönemde kaç gönüllü en az iki katkı ödedi?
- Formül: pay. Pay: Dönemde ≥2 benzersiz ücretli katkısı olan benzersiz donorId. Payda: —.
- Kaynak ve alanlar: Askıda donors(id,createdAt,verificationStatus), donations(id,donorId,businessId,quantity,contributionKurus,paymentStatus,paidAt,publishedAt,status,reservationId), donationEvents(donationId,type,at).
- Dahil: Doğrulanmış ödeme, ayrı kapsamda simulated_paid. K23 tüm kayıtlar; K27 yalnız published ve boş kapasite. Hariç: Ödeme gerektiren ölçülerde bekleyen ödeme; kesim sonrası veya mükerrer. Sonradan iptal/gelmedi ödenen katkıyı kendiliğinden düşürmez.
- Tarih / kıyas: Ödeme / A. Birim / yuvarlama: gönüllü, yukarıdaki ortak kural.
- Eksik veri / payda: Ortak kapsam kuralı. Payda uygulanmaz. Yetki: A/M-özet.
- Doğrulama: 30 gönüllü; oran istenirse 30/42, teslim değil ödeme temelli.

## K26 · Toplam katkı tutarı

- Modül / soru: AP. Gönüllüler ne kadar katkı finanse etti?
- Formül: pay. Pay: Σ contributionKurus, işletme ve ödeme modu kırılımları, öğrenci fiyatı ayrı. Payda: —.
- Kaynak ve alanlar: Askıda donors(id,createdAt,verificationStatus), donations(id,donorId,businessId,quantity,contributionKurus,paymentStatus,paidAt,publishedAt,status,reservationId), donationEvents(donationId,type,at).
- Dahil: Doğrulanmış ödeme, ayrı kapsamda simulated_paid. K23 tüm kayıtlar; K27 yalnız published ve boş kapasite. Hariç: Ödeme gerektiren ölçülerde bekleyen ödeme; kesim sonrası veya mükerrer. Sonradan iptal/gelmedi ödenen katkıyı kendiliğinden düşürmez.
- Tarih / kıyas: Ödeme / A. Birim / yuvarlama: TRY, yukarıdaki ortak kural.
- Eksik veri / payda: Ortak kapsam kuralı. Payda uygulanmaz. Yetki: A/M-kimliksiz toplam.
- Doğrulama: 10.790 TL simüle katkı.

## K27 · Yayındaki askıda paket sayısı

- Modül / soru: AP. Kesimde kaç 0 TL paket tahsis bekliyor?
- Formül: pay. Pay: Kesimde yayımlanmış ve ayrılmamış kapasite toplamı. Kaynakta published durumundaki contribution quantity. Payda: —.
- Kaynak ve alanlar: Askıda donors(id,createdAt,verificationStatus), donations(id,donorId,businessId,quantity,contributionKurus,paymentStatus,paidAt,publishedAt,status,reservationId), donationEvents(donationId,type,at).
- Dahil: Doğrulanmış ödeme, ayrı kapsamda simulated_paid. K23 tüm kayıtlar; K27 yalnız published ve boş kapasite. Hariç: Ödeme gerektiren ölçülerde bekleyen ödeme; kesim sonrası veya mükerrer. Sonradan iptal/gelmedi ödenen katkıyı kendiliğinden düşürmez.
- Tarih / kıyas: Anlık / B. Birim / yuvarlama: paket, yukarıdaki ortak kural.
- Eksik veri / payda: Ortak kapsam kuralı. Payda uygulanmaz. Yetki: A/M-özet/S-operasyon.
- Doğrulama: Sekiz yayındaki tek adet katkı → 8.

## K28 · Teslim edilen askıda paket sayısı

- Modül / soru: AP, AN. Kaç ücretsiz paket öğrenciye ulaştı?
- Formül: pay. Pay: K05 yalnız askıda. Rezervasyon ve kalem ID üzerinden tekil birleştir. Payda: —.
- Kaynak ve alanlar: Her iki setin rezervasyon ve kalemleri (id,reservationId,type,status,deliveredAt,quantity,deliveredQuantity).
- Dahil: Teslimli standart ve askıda. Hariç: Teslim dışı ve mükerrer legacy.
- Tarih / kıyas: Teslim / A. Birim / yuvarlama: paket, yukarıdaki ortak kural.
- Eksik veri / payda: Ortak kapsam kuralı. Payda uygulanmaz. Yetki: A/M-özet/S-operasyon.
- Doğrulama: 30 legacy + 70 yeni = 100.

## K29 · Pasifleşme riski taşıyan öğrenci

- Modül / soru: ÖĞ, AN. Ücretli teslimi olan kimler önerilen bekleme eşiğini aştı?
- Formül: pay. Pay: Kesimde son ücretli tesliminden ≥60 yerel takvim günü geçen benzersiz ID. 60 gün onaylı eşik. Payda: —.
- Kaynak ve alanlar: Ana JSON reservations(id,studentId,businessId,type,status,deliveredAt), reservationItems(reservationId,packageId,deliveredQuantity,unitPriceAtBookingKurus).
- Dahil: Teslimli pozitif ücretli standart işlemler. Hariç: Askıda, ücretsiz, ayrılmış, iptal ve gelmedi.
- Tarih / kıyas: Anlık / B. Birim / yuvarlama: öğrenci, yukarıdaki ortak kural.
- Eksik veri / payda: Ortak kapsam kuralı. Payda uygulanmaz. Yetki: A/M-maskeli.
- Doğrulama: Son ücretli teslimden 60 gün geçmiş → risk, hiç ücretli teslim yok → ayrı grup.

## K30 · Öğrenci kohort elde tutma oranı

- Modül / soru: AN. İlk satın alma kohortunun kaçı sonraki ay döndü?
- Formül: 100 × pay / payda. Pay: Aynı ilk teslim ayı grubundan takip ayında ≥1 ücretli teslimi olan benzersiz öğrenci. Payda: Sabit ilk teslim ayı kohortundaki öğrenci sayısı.
- Kaynak ve alanlar: Ana JSON reservations(id,studentId,businessId,type,status,deliveredAt), reservationItems(reservationId,packageId,deliveredQuantity,unitPriceAtBookingKurus).
- Dahil: Teslimli pozitif ücretli standart işlemler. Hariç: Askıda, ücretsiz, ayrılmış, iptal ve gelmedi.
- Tarih / kıyas: Kohort ayı ve takip ayı / C. Birim / yuvarlama: %, yukarıdaki ortak kural.
- Eksik veri / payda: Ortak kapsam kuralı. Sıfır payda N/A. Yetki: A/M-özet.
- Doğrulama: 10/40 = %25; M0 %100, henüz gözlenmemiş ay için değer yok.

## K31 · Askıda paket teslimat oranı

- Modül / soru: AP. Sonuçlanan tahsis kapasitesinin kaçı teslim edildi?
- Formül: 100 × pay / payda. Pay: Seçilen rezervasyon kohortundaki teslim edilen askıda paket adedi. Payda: Aynı kohortta delivered/canceled/noShow sonucuna ulaşan tahsislerin ayırtılan paket adedi.
- Kaynak ve alanlar: Askıda donors(id,createdAt,verificationStatus), donations(id,donorId,businessId,quantity,contributionKurus,paymentStatus,paidAt,publishedAt,status,reservationId), donationEvents(donationId,type,at) + Her iki setin rezervasyon ve kalemleri (id,reservationId,type,status,deliveredAt,quantity,deliveredQuantity); Her iki setin bookedAt ve kalem ilişkisi.
- Dahil: Doğrulanmış ödeme, ayrı kapsamda simulated_paid. K23 tüm kayıtlar; K27 yalnız published ve boş kapasite + Teslimli standart ve askıda. Hariç: Ödeme gerektiren ölçülerde bekleyen ödeme; kesim sonrası veya mükerrer. Sonradan iptal/gelmedi ödenen katkıyı kendiliğinden düşürmez + Teslim dışı ve mükerrer legacy. Ayrılmış ve tahsissiz yayın payda dışı.
- Tarih / kıyas: Tahsis kohortu / A. Birim / yuvarlama: %, yukarıdaki ortak kural.
- Eksik veri / payda: Ortak kapsam kuralı. Sıfır payda N/A. Yetki: A/M-özet/S-operasyon.
- Doğrulama: Bir tam kapsam kohortunda 2 teslim, 1 iptal ve 1 ayrılmış tek adet kayıt → 2/3 = %66,67.

Yeniden yayımlanan birim eski gelmedi tahsisini değiştirmez. Yeni tahsis ayrı rezervasyon olayıdır. K33’te aynı katkı ikinci kez finanse edilmiş sayılmaz ve K28’de yalnız gerçekleşen fiziksel teslim sayılır.

## K32 · Gönüllü kohort elde tutma oranı

- Modül / soru: AP. İlk katkı ayı grubunun kaçı sonra tekrar katkı verdi?
- Formül: 100 × pay / payda. Pay: İlk ödeme ayı kohortundan takip ayında geçerli ödeme yapan benzersiz gönüllüler. Payda: Sabit ilk ödeme ayı kohortundaki gönüllüler.
- Kaynak ve alanlar: Askıda donors(id,createdAt,verificationStatus), donations(id,donorId,businessId,quantity,contributionKurus,paymentStatus,paidAt,publishedAt,status,reservationId), donationEvents(donationId,type,at).
- Dahil: Doğrulanmış ödeme, ayrı kapsamda simulated_paid. K23 tüm kayıtlar; K27 yalnız published ve boş kapasite. Hariç: Ödeme gerektiren ölçülerde bekleyen ödeme; kesim sonrası veya mükerrer. Sonradan iptal/gelmedi ödenen katkıyı kendiliğinden düşürmez.
- Tarih / kıyas: Kohort ayı ve takip ayı / C. Birim / yuvarlama: %, yukarıdaki ortak kural.
- Eksik veri / payda: Ortak kapsam kuralı. Sıfır payda N/A. Yetki: A/M-özet.
- Doğrulama: 5 / 20 = %25. Kesimi aşan ay gözlenmedi.

## K33 · Finanse edilen askıda paket adedi

- Modül / soru: AP, GB. Geçerli katkı ödemesi kaç paketi finanse etti?
- Formül: pay. Pay: Σ quantity, tekil katkılar. Payda: —.
- Kaynak ve alanlar: Askıda donors(id,createdAt,verificationStatus), donations(id,donorId,businessId,quantity,contributionKurus,paymentStatus,paidAt,publishedAt,status,reservationId), donationEvents(donationId,type,at).
- Dahil: Doğrulanmış ödeme, ayrı kapsamda simulated_paid. K23 tüm kayıtlar; K27 yalnız published ve boş kapasite. Hariç: Ödeme gerektiren ölçülerde bekleyen ödeme; kesim sonrası veya mükerrer. Sonradan iptal/gelmedi ödenen katkıyı kendiliğinden düşürmez.
- Tarih / kıyas: Ödeme / A. Birim / yuvarlama: paket, yukarıdaki ortak kural.
- Eksik veri / payda: Ortak kapsam kuralı. Payda uygulanmaz. Yetki: A/M-özet.
- Doğrulama: 126 paket.

## K34 · Yayımlanan / tahsis edilen askıda paket adedi

- Modül / soru: AP, GB. Aynı fonlanan paket grubunun kaçı yayın ve tahsise geçti?
- Formül: pay. Pay: Her aşama için kesime dek olay kanıtı olan tekil paket kapasitesi. Tarihsel dosyada tek rezervasyonlu katkının quantity değeri olayla eşlenir. Payda: —.
- Kaynak ve alanlar: Askıda donors(id,createdAt,verificationStatus), donations(id,donorId,businessId,quantity,contributionKurus,paymentStatus,paidAt,publishedAt,status,reservationId), donationEvents(donationId,type,at).
- Dahil: Doğrulanmış ödeme, ayrı kapsamda simulated_paid. K23 tüm kayıtlar; K27 yalnız published ve boş kapasite. Hariç: Ödeme gerektiren ölçülerde bekleyen ödeme; kesim sonrası veya mükerrer. Sonradan iptal/gelmedi ödenen katkıyı kendiliğinden düşürmez.
- Tarih / kıyas: Ödeme kohortu / A. Birim / yuvarlama: paket, yukarıdaki ortak kural.
- Eksik veri / payda: Ortak kapsam kuralı. Payda uygulanmaz. Yetki: A/M-özet.
- Doğrulama: 2 adet katkı bir kez yayınlanıp ayrılırsa iki aşamada 2’şer sayılır.



## Aşama 07 · Dashboard kapsamı v1

Arşiv ana verisinin 31 Ekim sınırı, Aşama 06 doğrulanmış genişletilmiş setine uygulanmaz. Genişletilmiş demo finansı ve operasyonu 24 Aralık 2026 saat 12.00 İstanbul kesimine kadar gözlenir.

| Kimlik | Gösterge | Pay, kesim ve kapsam |
| --- | --- | --- |
| K35 | İşlemdeki talep | K08 stokunun in_progress alt kümesi. Kapanış kesimi, yetkili kişisel kuyruk. |
| K36 | Acil açık talep | K08 stokunda urgent öncelikli kayıtlar. Kapanış kesimi, yetkili kişisel kuyruk. |
| K37 | İlk yanıt bekleyen | Etkin kuyrukta kamuya açık personel yanıtı kesime kadar gerçekleşmemiş açık/işlemde kayıt. Etkin kayıtlardan birinde geçmiş kapsama kanıtı eksikse N/A. |
| K38 | İlk yanıt SLA ihlali | Vadesi seçili döneme düşen ve kesime kadar olgun, acil/normal kanıtlı hedeflerden geç cevaplanan veya vadesi geçmiş yanıtsız olanlar. Hedefli kohort yoksa N/A. |

K35–K38 destek Genel Bakış alt göstergeleridir ve K01–K34 kimliklerini değiştirmez. Yalnız kişisel kuyruk çıktısında etkinleştirilir. İlk insan yanıtı ve çözüm süresi ayrıdır.

## Aşama 08 · Öğrenci modülü v1

| Kimlik | Tanım | Kapsam, kesim ve boş sonuç |
| --- | --- | --- |
| K39 | Kesime kadar kayıtlı benzersiz öğrenci | ADMIN evren, MARKETING izinli toplu segment, SUPPORT vaka bağlantılı öğrenci. Gözlenen boş kapsam 0. |
| K40 | Kesime kadar geçerli ücretli teslimi olmayan öğrenci | K39 kapsamındaki, pozitif tutarlı standart teslimi gözlenmeyen benzersiz öğrenci. ADMIN ve toplu MARKETING. Gözlenen boş kapsam 0. |
| K41 | Askıda öğrenci ön koşulları | Fiziksel teslim adedi ≥8 ve doğrulama durumu verified olan benzersiz öğrenci. ADMIN ve izinli toplu MARKETING. Fırsat müsaitliği ve tahsis sonucu kapsam dışı. |
| K42 | Askıda rozet eşiği | Fiziksel teslim adedi ≥8 olan benzersiz öğrenci. ADMIN. Doğrulamadan bağımsız eşik göstergesi. |
| K43 | Yetkili kuyruktaki doğrulanmış öğrenci | Aktif kişisel vaka bağlantılı öğrenci evreninde observed verified olan benzersiz ID. SUPPORT. |

K03 ve K07 seçili teslim dönemine bağlıdır. K29 ve yaşam döngüsü bir kapanış anıdır. 45–59 günlük risk segmenti demo varsayımıdır. 60+ gün onaylı eşiktir. Hesap durumu bu sınıflandırmayla otomatik değiştirilmez.

## Aşama 09 · İşletme modülü v1

| Kimlik | Tanım |
| --- | --- |
| K44 | İşletme sayısı. Kesimde yetkili ve filtrelenmiş benzersiz işletmeler. |
| K45 | Rezervasyon alan işletme. Seçili ayırtma döneminde en az bir yetkili benzersiz rezervasyonu olan işletmeler. İş ortaklığı doğrulaması değildir. |
| K46 | İptal oranı. Ayırtma kohortunda kesime kadar iptal / tüm benzersiz rezervasyon. Payda 0 ise ölçüm yok. |
| K47 | Hesaplanan işletme payı. Teslim zamanına göre K01 − K02, yalnız ADMIN. Aktarım ölçüsü değildir. |

K05, K12, K14 ve K15 tanımları sürer. Ölçülebilir teslim penceresi kanıtı olmayan kayıt zamanında veya gecikmiş sayılmaz.

## Aşama 11 · Pazarlama özeti ve demo ölçüleri

- İzinli hedef kitle, seçili kampanyaların doğrulanmış kanal izni bulunan benzersiz öğrencilerinin birleşimidir. Birim öğrencidir. İzin kanıtı yoksa ölçüm yoktur.
- Kanıtlı ücretli teslim K16 tanımını ve teslim tarihini kullanır.
- Onaylı veya planlı, görünür kampanyaların `approved` ve `scheduled` durumlarını sayar. Birim kampanyadır. Eşleşen kayıt yoksa sıfırdır.
- Kampanyaya atfedilen ilk ücretli öğrenci, ilk pozitif standart teslimi kanıtlı kampanya temasına bağlanan benzersiz öğrencidir. Bu demo ölçüsü K04 kayıt kohortundan bağımsızdır.
- Uygulama CTR tıklama / gösterim, e-posta oranı tıklama / gönderim olarak hesaplanır. Eksik veya sıfır payda ölçüm yoktur.
- ADMIN demo CPA ve ROAS için [KPI doğrulamasına](kampanya-kpi-dogrulama.md) bakın. Gerçek ROI için K19 geçerlidir.
## Aşama 12 · Destek ekranı ölçüleri

Açılış kohortunda toplam vaka, aktif vaka, ilk yanıtı olmayan aktif vaka, medyan ilk insan yanıtı ve medyan son çözüm gösterilir. SLA başarısı K22 son tarih kohortunda ölçülür. İlk yanıt hedefi yaklaşan aktif vaka, hedefe en çok iki saat kalan yanıtsız vakadır. Vadesi aşılmış aktif vaka, geç yanıt almış vakadan ayrı tutulur. Memnuniyet paydası seçili kohortun çözümlenmiş vakalarıdır. Ayrıntılar [destek KPI doğrulamasında](destek-kpi-dogrulama.md) yer alır.
## Aşama 14 · RFM yüksek değer göstergesi

Yönetici görünümünde yüksek değerli müşteri, seçili dönemde F puanı en az 4 ve M puanı en az 4 olan puanlanmış öğrencidir. Tanım demo analitik tercihidir. Öğrenci rozeti ve 60 günlük pasiflik eşiği ayrı kalır. [RFM sözleşmesi](rfm-puanlama-sozlesmesi.md)