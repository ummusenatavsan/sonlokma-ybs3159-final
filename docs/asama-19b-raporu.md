# Aşama 19B · Teslim, rezervasyon ve iş kuralları

**Durum** · Aşama 19B tamamlandı. 042400 SonLokma-Sunum ortamında kesinleşti ve yeni salt okunur bağlantıyla doğrulandı. 5180 izole test işlemleri etkin ve CRM 5174 açık. Aşama 19C kullanıcıyla yürütülecek standart rezervasyon testiyle başladı. Netlify yayını yapılmadı.

## Teslim ve rezervasyon

- Zamanı gelen açık rezervasyon teslim alınabilir görünür. Web sipariş okuması, planlanan saati teslim saati olarak kullanmaz. Sunum otomatik teslim işlevi etkisizleştirilir, ilgili cron işi kaldırılır. İşletme RPC'sindeki demo kod atlama dalı çıkarılır.
- Yetkili işletme sahibi siparişe ait teslim koduyla işlemi tamamlar. Erken, süresi dolmuş, iptal edilmiş, başka işletmeye ait veya daha önce teslim edilmiş sipariş reddedilir. Hatalı kod mevcut deneme sınırına girer. Satır kilidi altında teslim, askıda tahsis güncellemesi ve kanıt aynı işlemde yazılır.
- Önceki simülasyon satırları korunur. Web ve CRM bunları gerçek teslim teyidinden ayrı gösterir. CRM rezervasyon ayrıntısında varsa eski simülasyon saati gösterilir.
- İki mevcut test öğrencisi ayrı RPC ile mevcut doğrulanmış katalog ve test stok aralığına bağlı, bir adetlik standart test rezervasyonu yapabilir. İzole kapasite özel tabloda tutulur ve paylaşılan stok sayacı değişmez. Genel checkout bu iki kimliği özel RPC'ye bırakır. Genel iptalden stok iadesi izole birimlere uygulanmaz. Aynı istek anahtarının tekrarında mevcut rezervasyon döner.
- Bu kapsamda izole standart yazma ve yeni katkı istemcisi, uzak migration doğrulanana kadar yerel önizlemede kapalı tutulur. Daha önceki 042300 askıda izolasyon yetkisi korunur.

## Finans, rozet ve askıda katkı

- Teslim kodu geçerliyse ve işletme ödeme simülasyonunu aynı teslim işleminde işaretlerse, izole standart sipariş tutarı CRM finansına girer. Ödeme simülasyonu seçilmeden teslim de tamamlanabilir. Bu durumda gelir üretilmez.
- Komisyon kuruş üzerinden %15 ve en yakın kuruşa yuvarlanır. İşletme payı tutardan komisyonun çıkarılmasıyla hesaplanır. Örneğin 333 kuruşun komisyonu 50, hesaplanan işletme payı 283 kuruştur. Tutarlar para transferi anlamına gelmez. Askıda fiyatı ve komisyonu sıfırdır.
- Yeni rozet hesabı sunucudaki teyit kayıtlarına dayanır ve standart ile askıda fiziksel adetlerini birlikte sayar. Eşikler 0, 3, 8 ve 15 pakettir. Mevcut kazanımlar silinmez. Önceki kayıtlardan bağımsız teslim kanıtı olmayanlar yeni kazanımların sayacına eklenmez. Rozet kazanımı e-posta bildirimi yazmaz.
- Mevcut iki sentetik hesap izole gönüllü simülasyonunu başlatabilir. Tek aktif test paketi, onaylı katalog ve test stok aralığı üzerinden 0 TL yayımlanır. Katkı CRM'e sıfır tutarlı simülasyon olarak yansır. İstek tekrarı yeni katkı oluşturmaz. Mevcut normal öğrenci rozeti, ilk uygun öğrenciye atomik tahsis ve tekillik kısıtı korunur. Ödeme, OTP ve e-posta servisi çağrılmaz.
- CRM Yönetici Sunum projeksiyonu teslim kanıtını ve simüle ödemeyi ortak rezervasyon, öğrenci, işletme, askıda paket, Genel Bakış ve analitik hesaplarına taşır. Destek okumasında eski simüle teslim ayrıştırılır. Pazarlama'nın mevcut anonim tarihsel özet sözleşmesi ve rol sınırları korunur.

## Test özeti

| Kontrol | Sonuç |
| --- | --- |
| Web paketleme, JavaScript sözdizimi, CRM TypeScript ve Sunum build | PASS |
| 5180 Fırsatlar ve 5174 giriş HTTP | PASS |
| Tam 042400 SQL, PostgreSQL 17.5 yerel özellik fikstürü | PASS |
| Kimlik izolasyonu, aynı istek tekrarı, ikinci stok talebi, ortak stok ve e-posta kuyruğunun değişmemesi | PASS |
| Otomatik teslimin devre dışı kalması, yanlış kod, yetkisiz işletme, doğru kod, mükerrer teslim, ödeme kanıtı | PASS |
| Simüle katkı, iki test öğrencisinin 0 TL erişimi, normal rozetli öğrencinin izolasyonu, ikinci tahsis reddi | PASS |
| Gerçek zamanlı eşzamanlılık ve uzak uçtan uca işletme teslimi | NOT RUN |
| SonLokma-Sunum hedefinde son şema uyumu, cron ve geri dönüş kontrolü | NOT RUN · Uygulama onayı sonrası salt okunur doğrulama gerekli. |

## Uzak uygulama kapısı

[042400 paketi](../supabase/hosted/20261224042400_sunum_confirmed_pickup.sql) psql için yalnızca daha önce doğrulanan iki UID'yi parametre olarak kabul eder. Baştan sona tek transaction ve hata halinde durdurma ile uygulanır. Yedek ve beklenen RPC gövdeleri uzak hedefte yazma öncesi doğrulanacaktır. Uygulama sonrası entegrasyon ve yetki kontrolleri geçmeden yerel önizlemenin yeni yazma bayrağı açılmaz. Önceki migration veya arşiv tekrar çalıştırılmaz.
Sunum köprüsü regresyon testi de geçti. Arşiv ve çapraz rol retleri korundu, 333 kuruş teyitli örnekte 50 kuruş komisyon ve 283 kuruş işletme payı doğrulandı.

### Onaylı uzak uygulama

Proje sahibi yalnız 042400 uygulamasını onayladı. PowerShell penceresi güncel yedek için açıldı. Yedek dört şemayı kapsar, içindekiler listesi ve tam arşiv okuması kontrol edilir, SHA-256 kayda alınır. İkinci parola isteminden sonra 042300 gövdesi ve FA7064AB temel durumu doğrulanır. Yalnız 042400 ve son koşullar tek işlem içinde yürütülür. Önizleme yazmaları ancak kesinleşme sonrası açılır. Bu doğrulama yeni rezervasyon, katkı veya teslim oluşturmaz.

İlk uzak denemede güncel yedek doğrulandı ve 042300 taban kontrolü geçti. 042400, uzak standart checkout tanımının satır biçimini kabul etmeyen uyumluluk kontrolünde durdu. ON_ERROR_STOP ve tek transaction nedeniyle o denemenin değişiklikleri geri alındı. Bu kontrol Windows satır sonları ve girinti için düzeltildi. Tam 042400 yerel PostgreSQL 17.5 üzerinde tekrar geçti. Aynı doğrulanmış yedekle PowerShell ikinci uygulama için açıldı. Yeni uzak sonuç parola girişini bekliyor.

### Kesinleşen 042400 uygulaması

İkinci uzak çalıştırma 042300 temel doğrulamasını ve 042400 son kontrolünü geçti. COMMITTED ve PREVIEW_ENABLED kaydedildi. İşlem sonrası koşullar eski sipariş damgalarının ve sentetik arşivin aynı kaldığını, üç personel rolünün korunduğunu, zamanlanmış otomatik teslim işinin kaldırıldığını ve yeni izole işlem tablolarının boş olduğunu doğruladı. Web 5180 ve CRM 5174 HTTP 200 döndürdü. Yeni rezervasyon veya katkı oluşturulmadı.

**Bağımsız salt okunur doğrulama** · Üç yeni işlem tablosu kalıcı. Cron işi kaldırılmış, simülasyon yazıcısı etkisiz ve teslim kodu kontrolü mevcut. Standart ve katkı RPC izinleri ile iki izole öğrenci doğrulandı. FA7064AB korundu. Yeni test siparişi ve katkı sayıları sıfır. P001 için 30 Aralık 2026 08.00–22.00 İstanbul saati test stok aralığı sorguda müsait. 19C'nin ilk kullanıcı adımı P001 standart rezervasyonudur.
