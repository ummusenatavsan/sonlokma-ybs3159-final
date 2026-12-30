# SonLokma CRM ilişkisel veri modeli

Aşama 04 PostgreSQL taslağı 57 tablo ve iki güvenlik çağıranına bağlı görünüm içerir. Tablolar `crm` şemasındadır. Canlı servis ve kullanıcı hesapları bu aşamada bağlanmaz. [Veri sözlüğü](veri-sozlugu.md) alanları, [ER diyagramı](er-diyagrami.md) bağlantıları, [veri ilişkileri](veri-iliskileri.md) tane düzeyi ve davranışları açıklar.

| Alan | Model |
|---|---|
| Temel | Kural sürümü, dosya ve dönem kökeni, kaynak ID eşlemesi, kalite bulgusu. |
| Kimlik ve erişim | Ayrı personel profili, roller/izinler, öğrenci ve gönüllü hesapları, doğrulama/aktivite ve izin defterleri. Gönüllü ve öğrenci kanal izinleri aynı tabloda birbirini dışlayan gerçek FK’ler kullanır. |
| Katalog ve işlem | İşletme üyeliği, katalog, bileşen, fiyat ve rozet geçmişi, teslim penceresi, web teklif kapasitesi, işlem başlığı/kalemi, durum ve ödeme olayları, aktarım kalemleri. |
| Pazarlama | Kampanya, izinli kitle, temas, tekil atıf, maliyet, kontrollü ölçüm, promosyon ve kullanım. |
| Destek | Vaka, ileti, geçiş, atama, SLA politika/hedefi, doğrulama, güven hareketi, tek telafi ve yanıt. |
| Askıda | Katkı ve katkı ödemesi, fiziksel paket birimi, olay, tahsis denemesi/sonucu ve idempotency. |

3NF hedefiyle finansal aktarım kalemleri, izin ve doğrulama olayları, başlık/kalem ve ödeme ayrılır. İşlem fiyatı ve doğrulanmış referans fiyatı iş anına ait olgulardır. Güncel fiyat geçmiş kaydı değiştirmez. Bileşik FK’ler için paketin işletmesi ve rezervasyon türü gibi kapsam sütunları kontrollü olarak tekrar edilir. `current_status` ve birim `state` işlem sırasında kilitlenen izdüşümlerdir, durum olayıyla aynı transaction içinde güncellenir. Tarihsel kesit olayı esas alır. Kimlik tablosunda fakülte, bölüm, sınıf ve kimlik belge numarası bulunmaz.

15% komisyon yalnız teslimli pozitif ücretli standart rezervasyonda çalışır. Sabit ücret yoktur. Aktarılan tutar, gerçekleşmiş rezervasyon hacmi ve bağış finansmanı ayrıdır. Kaynakta gerçekleşmiş aktarım yoksa aktarım satırı oluşturulmaz. Notlar ve ileti akışı kişisel veri içerebilir. Analitik katman bunları seçmez.

Orijinal 11 işletme ve 11 paket korunur. Paket müsaitliği yalnız web rezervasyon teklifini destekler. Gösterilen katalog puanı `rating_source` ve varsa doğrulama anıyla yorumlanır. Güven başlangıcı ve doğrulanmış şikâyet hareketleri ayrı tutulur. Birleşik ya da ikinci sağlık skoru oluşturulmaz.

Fiziksel rozetler 0–2/3–7/8–14/15+ ve askıda dahil kümülatif teslimden türetilir. RFM ücretli işlemlere dayanır. Rozet geçmişi önceki/yeni rozet, teslim sayısı, olay ve kural sürümünü taşır. Mevcut rozet anlık görüntüsü, bilinmeyen tarihi veya önceki rozeti icat etmeden taşınır. 60/90 gün pasifleşme analitik özelliktir ve hesap durumuna yazılmaz.

[Yetki planı](yetkilendirme-mimarisi.md) ve [askıda işlem planı](askida-tahsis-mimarisi.md) gelecekteki servis yazımlarının kabul koşullarını belirler. Mevcut analiz dönemleri ile Aşama 05 hedef dönemi farklıdır. Hedef bitiş parametreyle seçilecektir.
