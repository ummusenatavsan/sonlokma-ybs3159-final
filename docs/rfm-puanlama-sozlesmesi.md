# RFM puanlama sözleşmesi

Sürüm demo-rfm-1. R, kesim ile son ücretli standart teslim arasındaki İstanbul takvim günüdür. F, seçili aralıkta kesime kadar teslim edilen benzersiz pozitif standart rezervasyondur. M, bu rezervasyonların öğrenci parasal değerinin kuruş toplamıdır. Eşleşen daha düşük tek geçerli ödeme varsa ödeme değeri kullanılır. Aksi halde doğrulanmış indirim teslimli fiyat tabanından düşülür. Kanıtsız indirim veya birden çok ödeme satırı toplanmaz. Tarihsel vaka için ayrı doğrulanmış net ödeme yoksa ilişkilendirilebilen fiyat tabanı kullanılır. Aşama 06 türetilmiş referansında brüt taban olduğundan bazı M değerleri değişebilir. F, R ve öğrenci kapsamı korunur.

| Puan | R gün | F | M TL |
| --- | --- | --- | --- |
| 5 | 0–14 | 8+ | 700+ |
| 4 | 15–30 | 5–7 | 450–699,99 |
| 3 | 31–60 | 3–4 | 250–449,99 |
| 2 | 61–120 | 2 | 100–249,99 |
| 1 | 121+ | 1 | 0 üstü–99,99 |

544 kodu R5/F4/M4 ve toplam 13 puandır. Ücretsiz, askıda, iptal, gelmedi ve teslim kanıtı olmayan rezervasyonlar dışarıda kalır. Gözlemde işlem yoksa puan yoktur. Hiç ücretli teslimi olmayanlar, daha eski ücretli teslimi olup seçili gözlemde işlemi olmayanlardan ayrılır.
