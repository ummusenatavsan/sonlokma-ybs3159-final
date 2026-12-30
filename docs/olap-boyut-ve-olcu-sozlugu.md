# OLAP boyut ve ölçü sözlüğü

Tüm olgular için İstanbul saatiyle yıl, çeyrek, ay, pazartesi başlangıçlı hafta, gün, haftanın günü ve saat boyutları vardır. Rezervasyon oluşturma, standart finanstaki gerçekleşme, askıda ödeme ve destekte açılış zamanı kendi olgusunu tarihler. Askıda durum bilgisi kesimde gözlenen son olaya aittir.

| Olgu | Ek boyutlar | Ölçüler |
| --- | --- | --- |
| Rezervasyon | İşletme, kategori, paket, tür, sonuç | Rezervasyon, teslim, fiziksel paket, iptal, gelmedi, teslim ve iptal oranı, benzersiz öğrenci |
| Standart finans | İşletme, kategori, paket | Hacim, komisyon, işletme payı, ortalama ücretli işlem, benzersiz öğrenci |
| Askıda | İşletme, kategori, paket, durum | Finanse edilen fiziksel paket, gönüllü katkısı, teslim edilen fiziksel paket |
| Destek | Kategori, öncelik, durum | Vaka, gözlenen ilk yanıt SLA oranı |

Oran ve ortalama pay ve paydadan yeniden hesaplanır. Benzersiz öğrenci ve gönüllü katkısı toplamları hücrelerin aritmetik toplamından farklı olabilir.

