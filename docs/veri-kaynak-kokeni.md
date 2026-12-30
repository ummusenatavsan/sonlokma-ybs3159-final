# Veri kaynak kökeni

Tek JSON çıktısının `tables` alanı ilişkisel satırları, `provenance` alanı UUID bazında kökeni, `derived` alanı hesaplanan sonuçları taşır. Ayrı modül dosyaları yoktur. `source_id_map` orijinal dosya, kaynak tablo ve kimliği hedef UUID’ye bağlar. Kaynak kayda geri dönmek için ham dosya ve eşleme birlikte kullanılır.

| Köken | Anlam |
|---|---|
| original | Arşiv kaydı veya gözlenmiş alanın şemaya aktarımı. Her iki arşiv de sentetiktir. |
| generated | Aşama 05 kurgusal senaryo. |
| derived | Kaynak eşlemesi, birim açılımı, rozet geçişi veya normalizasyon gibi türetim. |
| historical_unverified | Kanıtı/tarihi eksik arşiv anlık görüntüsü ya da legacy askıda bağlantısı. |

Tarihsel 29 askıda rezervasyonu mevcut UUID ile kullanıldı. Ham pozitif fiyat `source_unit_price_kurus`, öğrenci fiyatı 0 kuruş. 83 arşiv uzantısı bir kez eklendi. Öğrenci doğrulama anı ve rozet kazanma zamanı geçmişte bilinmiyorsa NULL kaldı. Kaynak dosya SHA-256 sabitleri üretim başlamadan eşleştiriliyor. 69 ham kampanya olayı `raw_attribution`, yeni izinli atıflar ayrı tabloda.

Standart arşiv 31 Ekim 2026 gün sonuna, askıda arşiv 24 Aralık 2026 12.00’a kadar. Kasım ve Aralık ayındaki yeni standart işlemler demo kapsamıdır. Kaynak kapsamı metadata içinde ayrı tutulur. Arayüz, doğrudan bu veriyi veya rol özel alanları import etmez. [Sunucu veri sözleşmesi](../src/data/seedContracts.ts)

