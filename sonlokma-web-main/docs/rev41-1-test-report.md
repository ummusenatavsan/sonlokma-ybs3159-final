# REV-41.1 test raporu

## İlk adım — Üyelik penceresinin kaydırması ve Türkçe etiketleri

Altı sayfadaki ortak üyelik penceresinde başlık ve kapatma düğmesi üst alana alındı. Form ayrı kaydırma alanında durur. Dar ekranda pencere, tarayıcının görünür alanına göre boyutlanır. Kaydırma çubuğu, odak boşlukları, renkler ve yazı tipleri mevcut SonLokma tasarım değerlerini kullanır. Başlık, alan etiketi, kısa durum başlığı ve düğme metinleri doğrudan Türkçe yazıldı. Uzun açıklamalar ve hata mesajları doğal cümle düzeninde kaldı. [HTML dialog standardı](https://html.spec.whatwg.org/multipage/interactive-elements.html#the-dialog-element) · [Chrome duyarlı yerleşim rehberi](https://developer.chrome.com/docs/modern-web-guidance/guides/css/css-layout)

`node supabase/tests/rev40-admin-browser.mjs --membership` Chrome’da sentetik tarayıcı verileriyle çalıştırıldı.

| Genişlik | Test yüksekliği | Sonuç |
| --- | --- | --- |
| 320, 375, 767 px | 380 px | Kaydırma bölgesi hareket etti, başlık sabit kaldı, yatay taşma yok |
| 768, 1024, 1440 px | 530 px | Aynı kaydırma ve taşma kontrolleri geçti |

Öğrenci ve işletme formu mevcut kayıt işlevlerine bağlanmaya devam etti. Escape pencereyi kapattı ve odak açan kontrole döndü. Dar yükseklik tarayıcıda benzetildi. Fiziksel mobil klavye test edilmedi.

Bu adımda yönetici giriş seçeneği, ulusal üniversite listesi ve aranabilir seçim, PDF sürükle bırak alanı ve ayrı hukuki onay satırları henüz değiştirilmedi. Uzak veritabanı, belge kabulü ve e-posta ayarları değiştirilmedi. Gerçek hesap ve belge kullanılmadı.

## Ek düzeltmeler — Hukuki satırlar ve sentetik PDF

- Girişte 375 ve 1440 px, kayıtta 320, 375, 767, 768, 1024 ve 1440 px genişliklerinde maskot, başlık ve kapatma kontrolü formdan ayrı kaldı. Kaydırma yalnız içerik alanında gerçekleşti.
- Öğrenci ve işletme formlarında Kullanım Koşulları kabulü ve KVKK Aydınlatma Metni okuma bildirimi ayrı kutular halinde gösterildi. İki bağlantı mevcut ilgili modalı açtı, kutuları değiştirmedi ve form verilerini korudu. Kullanım Koşulları mevcut kayıt sözleşmesi üzerinden kaydedilir. KVKK kutusu arayüz bildirimi olarak kullanılır ve açık rıza veya ayrı sunucu kaydı üretmez.
- Chrome’da sürükle bırak ve gerçek dosya girdisiyle sentetik PDF seçildi. Yanlış dosya türü ve 5 MB üzerindeki dosya reddedildi. Dosyayı kaldırma ve değiştirme denendi. Tarayıcı sadece yayımlanan örnekle eşleşen PDF’yi kabul eder. Sunucu istemciden belge baytları almaz ve özel kovaya kendi ürettiği sentetik eşdeğeri yazar. [MDN dosya seçimi ve sürükle bırak](https://developer.mozilla.org/en-US/docs/Web/API/HTML_Drag_and_Drop_API/File_drag_and_drop)
- SonLokma-Dev otomatik entegrasyon testi sentetik öğrencinin PDF başvurusunu MFA’lı yöneticiye ulaştırdı. Yetkili inceleme, PDF önizlemesi ve onay geçti. Sonuç e-postası kuyrukta oluştu. E-posta gönderilmedi. Otomatik testin hesap ve dosyaları temizlendi.
- Kullanıcının incelemesi için ayrı bir geçici, doğrulanmış sentetik öğrenci hesabı açıldı. Belge kapısı yalnız bu hesabın sentetik örnek istemine açık. Test hesabının erişim dosyası yerel önizleme dizininin dışında tutulur. Dosya silindiğinde veya 30 dakika dolduğunda yerel test süreci sentetik kapıyı kapatıp hesabı ve ilişkili test verisini temizler. Kullanıcı incelemesinin tamamlanması ayrıca doğrulanacak.

## Zorunlu düzeltmeler — Sayaç, kaydırma, üniversiteler ve PDF durumları

- Şifre sayacı ayrı bir canlı durum metni olarak üretiliyordu. Metin ve ilgili stil kaldırıldı. Beş koşulun doğrulaması, işaretleri ve renk güncellemeleri devam ediyor.
- Modal kabuğu dikey Flexbox olarak düzenlendi. Krem zeminli başlık küçülmüyor. Sadece `min-block-size: 0` değerli form gövdesi dikey kaydırılıyor. Arka plan kaydırma kilidi, görünür mobil alan ölçümü ve Escape davranışı korundu. Mevcut onay kutularının tasarımı korundu.
- Yerel katalogda 203 benzersiz üniversite var. YÖK’ün 12 Aralık 2026’da okunan güncel listelerinde 129 devlet ve 74 vakıf üniversitesi yer aldı. Şehir ve resmî internet adresi tüm kayıtlarda mevcut. e-Devlet’te 201 kayıt aynı normalize edilmiş adla bulundu, istenen dokuz arama örneği eşleşti. Güncel YÖK kartları kapsam için esas alındı. YÖK Atlas bu oturumda ayrıntılı liste döndürmedi. Öğrenci e-posta alan adları yalnız Supabase `student_email_domains` üzerinden doğrulanır. Şu anda yalnız Bandırma Onyedi Eylül Üniversitesi’nin öğrenci alan adı için bu doğrulama hazırdır. Diğer üniversiteler aramadan seçilebilir, ancak kayıt aşamasında destek durumları açıklanır. [YÖK devlet üniversiteleri](https://www.yok.gov.tr/tr/university?type=1) · [YÖK vakıf üniversiteleri](https://www.yok.gov.tr/tr/university?type=2) · [e-Devlet üniversite listesi](https://www.turkiye.gov.tr/universite-hizmet-listesi)
- Native dosya girdisi gizlendi. Özel düğme işletim sistemi seçicisini açar. Seçim öncesinde değiştirme ve kaldırma görünmez. Seçim sonrası ad, boyut, durum ve iki eylem gösterilir. Kaldırma ilk durumu geri getirir. Sentetik PDF kontrolü, 5 MB sınırı ve özel depolama korundu.
- Chrome’da 320, 375, 768, 1024 ve 1440 px için giriş, öğrenci kayıt bilgileri, öğrenci belge aşaması ve işletme kayıt görünümü sınandı. Sayfa arka planı kaymadı. `Ba`, `İstanbul`, `istanbul`, `Ankara`, boş arama, sonuçsuz arama, klavye seçimi ve Escape geçti. Özel Dosya Seç düğmesinin seçici olayı, sürükle bırak, yanlış biçim, 5 MB sınırı ve kaldırınca ilk duruma dönüş sınandı.
- Gerçek belge, otomatik e-posta, migration ve dağıtım işlemi yapılmadı. Bu adımın Chrome testleri sentetik SDK ile çalıştı. Fiziksel mobil klavye açılışı ve bu arayüz değişikliğinden sonra uzak sunucuya gönderim yeniden sınanmadı.

## REV-41.1B — Onaylanan arayüz ve şifre kurtarma

- Chrome’da 320–1440 px aralığında giriş ve kayıt sekmeleri, öğrenci ve işletme formları, klavye odağı, üniversite araması ve belge seçme kontrolleri geçti. Yinelenen Kaydol düğmesi ve geliştirme kontrollerinin modalda bulunmadığı doğrulandı. Geçersiz PDF reddedildi.
- Yerel kurtarma testi gerçek Supabase SDK’sını sentetik HTTP yanıtlarıyla çalıştırdı. Eşit kullanıcı mesajı, PKCE kod değişimi, geçersiz ve tekrar kullanılan bağlantıların reddi, parola kuralları ve giriş ekranına dönüş geçti. Yönetici MFA regresyonu sentetik yanıtlarla geçti.
- Gerçek e-posta teslimi ve canlı Netlify HTTPS kurtarma testi açık kalır. Yerel tarayıcı testleri ve yönetici dosyaları yayın manifestinin dışındadır. [UI/UX takip listesi](ui-backlog.md)
- Yerel commit öncesi Git nesneleri, çalışma ağacı ve 65 dosyalık yayın paketi tarandı. Olası gizli anahtar eşleşmesi yok. Yayın dizini sentetik test araçları, PDF, yönetici dosyaları ve `.env` içermiyor. SonLokma-Dev salt okunur kontrolde `EMAIL_ENABLED=false` ve sentetik belge kapısı kapalı olarak doğrulandı.
