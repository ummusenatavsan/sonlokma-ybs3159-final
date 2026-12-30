# Aşama 18 · Web sitesi ve CRM entegrasyonu

**Durum** · 042300 ve tek izole askıda stok uzak ortamda doğrulandı. İki test öğrencisi eşleştirildi. Test öğrencisinin bir adet 0 TL askıda rezervasyonu Supabase üzerinden salt okunur doğrulandı. Web 5180 ve Sunum CRM 5174 hazır. Netlify yayını ve Aşama 19 yapılmadı.

## Mevcut bağlantı

| Alan | Doğrulanan durum |
| --- | --- |
| Proje | Yayımlanmış web yapılandırması ve CRM Sunum ortamı aynı SonLokma-Sunum Supabase alan adını kullanıyor. |
| Öğrenci | `public.student_profiles.profile_id` ve Auth UUID ortak kimlik. Doğrulama durumu öğrenci profilinde, karar kanıtı `verification_requests` tablosunda. 041300 yalnız uygun rezervasyonla gelen maskeli öğrenci kaydını taşıyordu. |
| Rezervasyon | Web `student_checkout_v1` uç noktasına istek UUID'si gönderiyor. Yedekte aynı öğrenci ve istek kimliği için benzersizlik kısıtı var. `student_orders` rezervasyon fiyatı ve durum zamanlarını tutuyor. Teslim kaydı tek başına ödeme kanıtı sayılmaz. |
| Askıda | Fırsatlar `student_donation_v1` üzerinden liste ve rezervasyon alıyor. Satır kilidi ve `(donation_id, unit_no)` benzersizliği aynı birimin çift tahsisini engelleyen mevcut mekanizmalar. Önceki RPC e-posta teyidi ile rozet kontrolü yapıyor. Öğrenci doğrulamasının onay durumunu ayrıca denetlemiyor. |
| Destek | İletişim formu `contact-message` Edge Function'ını çağırıyor. Tarayıcı isteğinde rezervasyon kimliği yok. Yedekteki `crm_private.case_orders` personel–sipariş bağı tutuyor. Bu tablo bir destek talebi kuyruğu değil. |
| Değerlendirme | `review_signals` işletme UUID'si ve kaynak değerlendirme UUID'si içeriyor. İncelenen sözleşmede bir değerlendirmeyi onaylı test kullanıcısına bağlayan yeterli kanıt bulunmadı. |

[Yayımlanmış web yapılandırması](https://sonlokma.netlify.app/js/config.js) · [Rezervasyon istemcisi](https://sonlokma.netlify.app/js/orders.js) · [Askıda paket istemcisi](https://sonlokma.netlify.app/js/donation.js) · [İletişim formu istemcisi](https://sonlokma.netlify.app/js/script.js)

## Hazırlanan entegrasyon

- [042000 SQL paketi](../supabase/hosted/20261224042000_sunum_web_prototype_reads.sql) mevcut ADMIN okuma RPC'sini genişletir. Mevcut `donation_test_students` listesi üzerinden rezervasyonu olmayan test öğrencilerini de okur. UUID'den türetilen sabit maskeli kimlik kullanır. İsim, e-posta, OTP, dosya yolu ve Auth bilgisi döndürmez. Katalog eşleştirmesinde işletme, ürün ve envanter kimlikleri birlikte doğrulanır. 041300'ün mevcut demo sipariş kapsamı korunur.
- [Sunum veri uyarlayıcısı](../server/sunumReads.ts) web rezervasyonunu kaynak kimliğiyle birleştirir ve arşiv çakışmasını reddeder. Web rezervasyon tutarı ve planlanan teslim zamanı operasyonda görünür. İlgili tutar tahsilat, standart hacim veya komisyona girmez. Tarihsel ödeme ve %15 kuralı korunur. Askıda rezervasyon fiyatı 0 TL'dir.
- Test stoklarındaki simüle katkılar, katkı ve birim kimliğiyle gösterilir. Kaynak sipariş ve askıda tahsis aynı claim UUID'sine bağlıysa tek rezervasyon oluşur. Test kohortu dışındaki kişi kimlikleri taşınmaz. Bunların işgal ettiği birimler tekrar müsait gösterilmez.
- Paket, yedekteki mevcut askıda RPC tanımını bekler. Tanım farklıysa bütün işlem durur. Aynı RPC'ye onaylı öğrenci şartı ve liste yanıtına `priceKurus: 0` eklenir. Mevcut kilit, benzersizlik, kotalar ve rozet kontrolü korunur. Uygulama mevcut siteyi yeniden dağıtmaz.
- Pazarlama ayrı bir tamamlanmış takvim ayı web özeti alır. Bu özet beşten az ayrı test öğrencisi olduğunda grup toplamını yayımlamaz. Teslim sayısı hem kendisi hem tümleyicisi yeterli olduğunda gösterilir. Müşteri Hizmetleri mevcut atanmış talep kapsamını korur. Yeni web destek akışı bağlanana kadar bu role web rezervasyonu açılmaz.
- Yönetici Öğrenciler, Rezervasyonlar ve Askıda Paket sayfaları açık ve görünürken HTTP üzerinden 45 saniyede bir yenilenir. Sekmeye dönüldüğünde yeniden okur. Tarihsel ve web kaynakları rezervasyon ve öğrenci detaylarında belirtilir. Realtime ve demo geri dönüşü eklenmedi.

## Web kaynakları gereken işler

`references/website/` tasarım, CSS ve medya kopyasıdır. Dağıtım deposu çalışma alanında bulunamadı. SonLokma Netlify dağıtımına bağlı site kök klasörü gerekiyor. Bu klasörde Fırsatlar ve İletişim sayfaları, `js/script.js`, `js/donation.js`, `js/orders.js`, `netlify.toml` ve varsa Netlify Functions bulunmalı. Supabase Edge Function ayrı depodaysa `supabase/functions/contact-message/` ile değerlendirme sinyallerinin üretildiği işlev veya migration kaynakları da gerekiyor.

- Yayımlanmış askıda listeyi ücretsiz olarak tanımlıyor ve ürün detayında normal fiyatı gizliyor. Sayısal **0 TL** etiketinin eklenmesi için web istemcisinin `priceKurus` alanını göstermesi gerekiyor. [Fırsatlar sayfası](https://sonlokma.netlify.app/firsatlar)
- Destek için mevcut işleve, oturumlu test öğrencisinin kendi rezervasyon kimliğini doğrulayan kayıt yolu eklenmeli. Talep ve atama aynı işlemde oluşturulmalı. Var olan ileti formu ve e-posta davranışı korunmalı. Bu testte gerçek e-posta gönderimi kullanılmamalı. [İletişim sayfası](https://sonlokma.netlify.app/iletisim)
- Değerlendirmeler, doğrulanmış test rezervasyonu ile işletme ve değerlendirme UUID'leri güvenli şekilde bağlanabildiğinde aktarılmalı. Ham yorum veya kişisel alan CRM'e taşınmamalı.

## Test rezervasyonu akışı

1. Uygulamadan önce uzak şemayı salt okunur karşılaştır. Beklenen mevcut askıda RPC tanımını, test öğrenci ve envanter üyeliğini ve işletme–ürün eşleşmesini doğrula. Tek SQL işlemi için yedek ve geri alma denetimi yap. Onaydan sonra yalnız 042000 uygulanır.
2. Mevcut test listesinde olan doğrulanmış bir sentetik öğrenci ve yalnız test için ayrılmış, görünür, geçerli teslim aralığı olan envanter kullan. Bunlar yoksa canlı stoktan test yapma. Ayrı onaya uygun test verisi planı gerekir.
3. Web Fırsatlar'da standart paketi bir kez ayırt. Para tahsil etme ve ödeme sağlayıcısı kullanma. Gözlenen rezervasyon kodunu, fiyatı ve teslim zamanını not et. Aynı istek UUID'siyle yinelenen isteğin tek rezervasyon döndürdüğünü kontrollü test ortamında doğrula.
4. 5174 Sunum modunda Yönetici olarak Rezervasyonlar listesini aç. Web prototipi kaynak etiketi, öğrenci, işletme, paket, zaman, tutar ve durumun eşleştiğini kontrol et. Finans KPI'larının artmadığını doğrula. Pazarlama'nın satır erişimi olmamalı. Müşteri Hizmetleri yalnız yetkili dosyaya bağlı kaydı görebilmeli.
5. Ayrı test stoğunda onaylı ve Dayanışma Dostu seviyesindeki iki test öğrenci aynı askıda birimi eşzamanlı ayırmayı dener. Bir tahsis kabul edilmeli. Onaysız öğrencinin erişimi reddedilmeli. CRM 0 TL ve tek rezervasyon göstermeli. Bu adımı canlı e-posta veya OTP akışına girerek yürütme.

## Doğrulama ve onay sınırı

- **PASS** · Web ana sayfası, Fırsatlar, Paket, İletişim ve yayımlanmış istemci yapılandırması salt okunur incelendi. CRM ve web proje alan adı eşleşti.
- **PASS** · Yerel TypeScript, build ve BFF rol erişim testleri.
- **PASS** · Gömülü PostgreSQL'de 042000 ile rezervasyonsuz test öğrenci, doğrulama durumu, 0 TL askıda liste, rozet olsa bile onaysız öğrenci reddi, sipariş ve tahsis tekilliği, Yönetici dışı satır erişim reddi, değişmeyen tarihsel hacim ve arşiv eşitliği doğrulandı.
- Önceki yedekte test envanteri listesinde 308 satır, test öğrenci listesinde 0 satır bulundu. Bunlar güncel uzak sayı değildir. Uzak testten önce belirlenen sentetik öğrenci UUID'sinin ve stok üyeliğinin mevcut durumu salt okunur doğrulanmalı. Gerekiyorsa seçilen test öğrencisinin kaydı ayrıca onaylanır.
- **PASS** · 5174 önizlemesi HTTP 200, oturumsuz oturum ucu HTTP 401 döndürdü.
- **NOT RUN** · Uzak 042000, canlı Auth ve web rezervasyon turu, gerçek eşzamanlı iki istemci testi, destek ve değerlendirme aktarımı. Gerçek kişisel veri, ödeme veya e-posta kullanılmadı.
- Geri alma, ayrı onayla mevcut `sonlokma_sunum_snapshot` ve `student_donation_v1` tanımlarını geri yükleyip yalnız yeni Pazarlama web özeti RPC'sini kaldırır. Arşiv, tablo ve işlem kayıtlarına yazılmaz.

### 042000 uzak uygulama sonucu

- **PASS** · Manuel yedeğin SHA-256 değeri ve tam okunabilirliği, onaylı migration parmak izi ve hedef sözleşme doğrulandı. Askıda RPC'nin uzak tanımı yedekteki tanımla eşleşti. Yalnız 042000 tek işlemde uygulandı.
- **PASS** · Arşiv değişmedi. 800 öğrenci, 2.500 rezervasyon ve 208 personel eşleştirmesi korundu. Müşteri Hizmetleri kapsamı 200 talep ve 126 ilk yanıt olarak doğrulandı. Yönetici, Pazarlama ve Müşteri Hizmetleri için uzak SQL izin kontrolleri geçti.
- Canlı test listesinde 308 test stok kaydı ve 0 test öğrencisi bulundu. Yönetici web projeksiyonu öğrenci, rezervasyon, katkı ve tahsis için sıfır satır döndürdü. Bunlar yetkili projeksiyonun sayılarıdır. Web sitesinin tamamına ait sayılar değildir.
- **PASS** · 5174 HTTP 200 döndürdü. Yeni Pazarlama web özeti için oturumsuz BFF ve PostgREST istekleri HTTP 401 ile reddedildi.
- **NOT RUN** · Web'de rezervasyon oluşturma, veri taşıyan oturumlu web turu ve eşzamanlı ayırtma. Web dosyaları dağıtılmadı, önceki migration veya aktarım tekrarlanmadı. Aşama 19'a geçilmedi.

### Web kaynaklarıyla entegrasyon

- Çalışma kopyası `sonlokma-web-main/` içinde. Özgün kopyanın rezervasyon, askıda ve ana istemci betikleriyle CSS dosyası Netlify'daki başlangıç sürümüyle byte düzeyinde eşleşti. HTML'de Netlify bağlantı dönüşümü ve öznitelik sırası farkı görüldü. Örneğin yerel `index.html` üst menü hedefi dağıtımda `/`. Dört sayfanın betik ve form tanımları eşleşti. Tüm dağıtımın birebir kaynak eşitliği doğrulanmadı. Yayımdaki siteye değişiklik yapılmadı. [Yayımdaki SonLokma](https://sonlokma.netlify.app/)
- 042000 önceki işlem kaydında kesinleşmişti. Yeni Pazarlama web ayı RPC'sinin uzak oturumsuz isteğe HTTP 401 döndürmesi yeniden kontrol edildi. Migration tekrarlanmadı. Öğrenci/rezervasyon okumaları 042000 ve görünür sekmede HTTP yenilemesiyle hazır. Son uzak sayımda test öğrenci listesi boş olduğundan test kaydı henüz görünmüyor.
- Fırsatlar askıda kartı ve detayında 0 TL gösterilir. Uzak 042000, onaylı öğrenci ve Dayanışma Dostu veya üstü rozet şartını mevcut kilitli RPC'de uygular. Ödeme veya OTP akışına dokunulmadı.
- [042100 destek ve değerlendirme paketi](../supabase/hosted/20261224042100_sunum_web_order_feedback.sql) hazır. Sipariş Detayı üzerinden yalnız o rezervasyona sahip, test listesinde bulunan öğrenci ve test stok eşleşmesiyle kullanılabilir. Destek konusu sabit kategoriden seçilir ve tek aktif Müşteri Hizmetleri hesabının kuyruğuna girer. Bir rezervasyonda tek talep vardır. İletişim formunun mevcut e-posta işlevi çağrılmaz veya değiştirilmez. Serbest metin ve iletişim bilgisi tutulmaz.
- Anonim değerlendirme yalnız teslim edilmiş ve iptal edilmemiş test rezervasyonunda mevcut `record_review_signal_v1` altyapısına eklenir. Rezervasyondan türetilen sabit değerlendirme kimliği yinelenmeyi önler. Yönetici İşletme 360° sayfası seçili dönemdeki olumlu, nötr ve olumsuz sayıları gösterir. Değerlendirme güven puanı, telafi veya finans hareketi oluşturmaz. Pazarlama ve Müşteri Hizmetleri işletme değerlendirmelerine erişemez. CRM desteği kendi atandığı talepleri ve ilişkili sınırlı rezervasyon kanıtını görür.
- Test hazırlığı için mevcut 308 stok kaydından yalnız geçerli ve gerçekten test amaçlı ayrılmış bir envanter seçilmeli. Yetkili sentetik öğrenci Auth UUID'si belirlenip mevcut test listesine alınması ayrıca onaylanmalı. Gerçek e-posta, OTP, belge veya ödeme gerektiren akış kullanılmamalı. Önceki test akışındaki stok ve rol kontrolleri geçerli.
- **PASS** · CRM TypeScript, build, BFF rol erişimi, yerel SQL öğrenci/rezervasyon akışı, mükerrer destek ve değerlendirme reddi, yanlış öğrenci ve rol reddi, 0 TL, arşiv ve finans bütünlüğü. Web betikleri sözdizimi kontrolünden geçti. Yerel web paketi taramasında olası gizli anahtar eşleşmesi bulunmadı.
- **Önizlemeler** · [Web 5180](http://127.0.0.1:5180/) ve [CRM 5174](http://127.0.0.1:5174/) HTTP 200. Web build'i Windows'ta yayın dizinini yeniden adlandırırken EPERM döndürdü. Yerel önizleme aynı yayın listesini doğrudan kopyalayarak ve üyeliği kapalı örnek yapılandırmayla hazırlandı. Bu paket canlı hesap veya SQL işlemi, OTP ya da e-posta başlatmaz. Netlify build ve yayın **NOT RUN**.
- **NOT RUN** · 042100 uzak uygulaması, Netlify yayını, gerçek test öğrencisi kaydı, web rezervasyonu, gönderim ve tarayıcıda uçtan uca oturumlu test. Aşama 19'a geçilmedi.

### 042100 uygulaması ve test hesapları onay planı

- **PASS** · Manuel yedek SHA-256 ve tam okuma, onaylı migration parmak izi, 042000 ve mevcut değerlendirme kaynağı doğrulandı. Yalnız 042100 tek işlemde kesinleşti. Sentetik arşiv ve 208 atama korundu. Önceki migration ve aktarım tekrarlanmadı.
- **PASS** · Uzak üç rol SQL testi, anonim RPC erişim reddi, özel destek tablosu RLS ve rezervasyon başına tek talep kısıtı doğrulandı. Müşteri Hizmetleri'nin 200 talebi ve 126 ilk yanıt zamanı korundu. Yönetici ve Müşteri Hizmetleri web kuyruğu sıfır teslim edilebilir kayıt, Yönetici değerlendirme okuması sıfır sinyal döndürdü. Dolu kuyruğa aktarım, anonim sinyalin İşletme 360° görünümü ve mükerrer gönderim yerel gerçek SQL koduyla geçti. Canlı test öğrencisi veya işlem kaydı olmadığı için dolu uzak uçtan uca test yapılmadı.
- **Test stoku** · Uzak okuma test öğrenci listesinde 0, test stok listesinde 308 kayıt gösterdi. Sorgu anında `P011`, `P004`, `P006`, `P005`, `P008` için gelecekte kapanan stok bulundu. Gösterilen pencereler 29 Aralık 2026 saat 22.00 Türkiye saatinde kapanıyordu. Testten hemen önce güncel stok ve web RPC'sinin gerçekten aynı envanteri seçtiği yeniden kontrol edilmeli. Test listesinde aktif askıda teklif bulunmadı.
- **Auth onayı için** · İki hesap yalnız SonLokma-Sunum Dashboard'unun Auth ekleme ekranından, kullanıcının güvenli arayüzde belirlediği güçlü şifrelerle oluşturulur. Teslim edilemeyen sentetik adresler kullanılır. Davet, parola sıfırlama ve web kayıt formu kullanılmaz. E-posta otomatik onayı yalnız sentetik test hesabı için kullanılır. CRM personeli veya gerçek öğrenci hesabı kullanılmaz.
- **Profil ve test listesi onayı için** · Yalnız yeni iki Auth UUID'si kabul edilir. Personel ve mevcut web profil çakışması reddedilir. Öğrenci alan adı denetimi nedeniyle benzetim alan adı işlemi sınırlı ve açıkça onaylı olmalıdır. Test öğrencileri normal kayıt e-postası akışına sokulmaz. Kayıttan önce karşılama ve sipariş göndericilerinin sentetik adresi dışladığı uzak tanımlarda doğrulanır. Profil ekleme sırasında yalnız karşılama kaydı tetikleyicisine yönelik işlem içi önlem ve sıfır yeni e-posta kuyruğu denetimi gerekir. Bu koruma olmadan uygulama durur. Doğrulanmış profil durumu, izinli test listesi ve gerekiyorsa Dayanışma Dostu test yetkisi yalnız iki hesaba verilir. Gerçek teslim geçmişi türetilmez.
- **Askıda test onayı için** · İki uygun test öğrenci ve normal kullanıcılarla paylaşılmayan bir test stoku doğrulandıktan sonra tek bir simüle, e-postasız askıda birim hazırlanır. Test dışı kullanıcıdan alınabilir bir stokta eşzamanlı deneme yapılmaz. Canlı stok uygunluğu veya izolasyon kanıtı eksikse işlem ertelenir. Ödeme ve OTP çağrısı yapılmaz.
- **PASS** · Windows web build'inde dizin taşıma yerine hazırlanmış dosyaların kopyalanması kullanıldı. Temiz ilk build ve mevcut önizleme çıktısı üzerine ikinci yerel build geçti. Yayın dosyası taramasında olası gizli anahtar eşleşmesi yok. [Web 5180](http://127.0.0.1:5180/), Fırsatlar ve [CRM 5174](http://127.0.0.1:5174/) HTTP 200 döndürdü.
- **NOT RUN** · Yeni Auth hesabı, test listesi yazması, askıda test birimi, gerçek web rezervasyonu, oturumlu uzak destek ve değerlendirme gönderimi, Netlify yayını. Aşama 19'a geçilmedi.

### Onaylı sentetik öğrenci kurulumu

- Authentication yönetim ekranı ve yerel UID penceresi açıldı. Test Öğrenci 01 için `ogrenci-01@sonlokma-sunum.invalid`, Test Öğrenci 02 için `ogrenci-02@sonlokma-sunum.invalid` kullanılır. Parola yalnız Supabase formunda belirlenir. Davet gönderilmez. Auth UUID'leri yerel pencereye rol sırasıyla girilir.
- Eşleştirme betiği iki ayrı doğrulanmış Auth kimliğini ve beklenen adresleri doğrular. Personel, mevcut profil ve önceki e-posta/sipariş kayıtlarıyla çakışmada durur. Sadece bu iki test profilini oluşturur, test listesine ekler ve CRM Yönetici okumasında iki maskeli kimliği sınar. Geçici sentetik alan adı işlem sonunda kaldırılır. Karşılama bildirim tetikleyicisi yalnız profil eklemelerinin işlem kilidi altında geçici olarak durdurulur ve aynı işlem içinde geri açılır. E-posta kuyruğu veya karşılama olayı oluşursa işlem geri alınır. Kullanıcının Dashboard'da açtığı Auth hesapları bu işlemden ayrıdır.
- Var olan Dayanışma Dostu ödül kaydı bir kupon da açar. Ayrıca 042000 listeleme yolu, test stoklarını normal uygun kullanıcılardan ayırmaz. [042200 izolasyon adayı](../supabase/hosted/20261224042200_sunum_isolated_askida_test.sql), iki doğrulanmış test hesabına yalnız askıda ayırtma yetkisi verir. Mevcut rozet, kupon ve teslim geçmişlerine kayıt eklemez. Tek işaretli teklifi hem listede hem doğrudan UUID ile ayırtmada diğer kullanıcılara kapatır. Normal öğrencilerin mevcut rozet kuralları korunur. Uzak aday uygulanmadı ve test birimi oluşturulmadı.
- 5180 test yapılandırması ancak eşleştirme kesinleşince iki Auth UID ile etkinleşir. Üretim yapılandırması değişmez. Test önizlemesi yeni kayıt, parola kurtarma, OTP, e-posta, ödeme ve rezervasyon yazmalarını kapatır. Standart stok, en son uzak okumadaki test adaylarından seçilir ve denemeden önce güncel süre/kapasite yeniden kontrol edilir.
- **BEKLİYOR** · Kullanıcı tarafından Auth hesabı açma ve UID girişi. 5180 ve 5174 HTTP 200 döndürdü. Uzak rezervasyon, test birimi, yayın ve Aşama 19 işlemleri yapılmadı.
- **PASS** · Gömülü PostgreSQL'de 042200 adayı, iki onaylı test kimliğinin kupon olmadan işaretli birimi listelemesini ve rozetli normal öğrencinin aynı birimi hem listede hem doğrudan ayırtmada kullanamamasını doğruladı. Yerel web build ve yayın dosyası taraması geçti. Uzak 042200 ve gerçek izole birim kurulumu ayrı onay bekliyor.

### Farklı e-posta adresiyle oluşturulan Auth hesapları

- İlk eşleştirme, beklenen iki doğrulanmış sentetik kimlik kontrolünde durdu. Profil, test listesi, personel veya e-posta kuyruğuna yazma yapılmadı. Uzak 042200 için verilen onay geçerli. İlk bağlantı denemelerinde PostgreSQL parolası reddedildi.
- Açılan 042200 penceresinde mevcut iki Auth UID isteğe bağlı girilir. Sorgu, yalnız hesabın varlığı, sentetik alan adı, hedef adres uyumu, doğrulama, profil çakışması ve hedef adresin boşluğu gibi bayraklar döndürür. Parola yalnız PostgreSQL istemine girilir. Parola yeniden reddedilirse seçim pencere açıkken korunur.
- Adres uyumsuzluğu için iki UID'nin sentetik, personel dışı, web profiliyle çakışmayan hesaplar olduğu ve hedef adreslerin boş olduğu doğrulanır. Ardından açık onayla yalnız bu iki UUID üzerinde Supabase Auth yönetici güncellemesiyle `email` ve `email_confirm` ayarlanır. Hedefler `ogrenci-01@sonlokma-sunum.invalid` ve `ogrenci-02@sonlokma-sunum.invalid`. Parolalar ve UUID'ler korunur. Auth kayıtlarına doğrudan SQL güncellemesi, davet, kurtarma ve hesap silme yapılmaz. [Supabase Auth yönetici güncellemesi](https://supabase.com/docs/reference/javascript/auth-admin-updateuserbyid)
- İki adres doğrulandıktan sonra mevcut UID eşleştirme penceresi yeniden açılır. Askıda birim betiği hazırdır ve 042200 ile iki doğrulanmış test öğrencisinin tamamlanmasına bağlıdır. Birimi ve özel işareti aynı işlemde oluşturur. Mevcut bağış akışı, OTP ve e-posta işlevleri çağrılmaz. İki test hesabının 0 TL listelemesi doğrulanmadan işlem kesinleşmez. Rezervasyon çağrısı çalıştırılmaz.
- **PASS** · Salt okunur uzak sorguda iki UID de etkin, doğrulanmış ve ayrılmış sentetik alan adlı Auth hesabı olarak bulundu. İkisinde de web profili, personel profili veya test üyeliği yok. Beklenen adresler kullanılabilir ve mevcut adresler bu hedeflerden farklı. Adres düzeltme betiği hazır, çalıştırılmadı.
- **PASS** · Yedek, migration parmak izi ve hedef uyumluluğu doğrulanarak yalnız 042200 tek işlemde uygulandı. Özel işaret tablosunda RLS ve doğrudan kullanıcı erişim reddi, mevcut ayırtma RPC izinleri ve oturumsuz erişim reddi doğrulandı. Arşiv ve 208 atama korundu. İzole birim sayısı sıfır. Normal rozetli hesabın işaretli birimi listeleyememesi ve doğrudan ayırtamaması yerel regresyonda geçmişti. Uzak oturumlu iki test hesabının liste doğrulaması adres düzeltmesi ve eşleştirme sonrasına bağlıdır.

### Mevcut test hesaplarıyla kuruluma devam

- PowerShell penceresi iki doğrulanmış UID ile yeniden açıldı. Adres değişikliği için pencere açık onay ve güvenli Auth yönetici anahtarı isteminde ilerler. Öğrenci eşleştirmesi ve tek izole birim için PostgreSQL parolası yalnız yerel istemde girilir. Yeni hesap ve yeni UID gerekmez.
- **PASS** · Beş PowerShell betiğinin sözdizimi kontrolü geçti. Web 5180 ve CRM 5174 HTTP 200 döndürdü.
- **BEKLİYOR** · Son kontrolde pencere adres düzeltme onayını bekliyordu. İki test üyeliği, Dayanışma Dostu test yetkisi, izole birim ve öğrenci oturumları henüz doğrulanmadı. 042200 tekrarlanmadı.

### Mevcut sentetik adresleri koruyan eşleştirme

- Auth yönetici güncellemesi kaldırıldı. Yerel eşleştirme, önceki salt okunur kontrolden gelen iki sabit UID'yi kullanır. PostgreSQL doğrulaması hesapların etkin, doğrulanmış ve ayrılmış sentetik alan adında olmasını gerektirir. Personel, öğrenci profili, test listesi, sipariş ve e-posta kaydı çakışmalarında işlem durur. Auth adresi ve parola değiştirilmez.
- Geçici alan adı kayıtları işlem içinde kaldırılır. Karşılama tetikleyicisi yalnız iki test profili eklenirken işlem kilidi altında durdurulur ve işlem bitmeden geri açılır. E-posta ve bildirim kuyruğu yeniden kontrol edilir. OTP akışı çağrılmaz.
- Dört PowerShell dosyasının sözdizimi kontrol edildi. Pencere açıldı. İlk uzak doğrulama, üyelik ve izole birim sonucu PostgreSQL parola girişini bekliyor.

### İzole askıda test paketi ve kimlik kontrolü

- **PASS** · Öğrenci eşleştirmesi COMMITTED. CRM Yönetici okuması iki maskeli doğrulanmış öğrenci döndürdü. E-posta olay sayısı 0. Test stok sorgusu uygun adaylar döndürdü.
- **FAIL** · İzole birim işlemi liste doğrulamasında geri alındı. Betik stok seçimini, birim yazımını ve izolasyon işaretini liste kontrolünden önce yapıyor. 042200 listeleme ve rezervasyon RPC'si ise test listesine üyeliğin yanında ilk planlanan iki sabit e-posta adresini de gerektiriyor. Mevcut sentetik adresler korunduğu için bu test yetkisi devreye girmiyor. RPC listeye giren askıda birim fiyatını 0 kuruş olarak üretiyor.
- **ONAY BEKLİYOR** · 042300 adayı yalnız mevcut askıda RPC'sinin test kimliği koşulunu, önceden eşleştirilmiş iki sabit UUID ile değiştirir. Üyelik, öğrenci doğrulaması, sentetik adres, hesap durumu, normal rozet, fiyat, stok ve izolasyon kontrolleri korunur. Önceki migration dosyaları tekrar çalıştırılmadı. Uzak değişiklik ve paket testi yapılmadı.

### 042300 yeniden uygulama hazırlığı

- İlk 042300 çalıştırması, PostgreSQL format işlevinin PL/pgSQL gövdesindeki %rowtype ifadesini biçim belirteci olarak yorumlaması nedeniyle EXECUTE adımında durdu. Paket ekleme dosyasına geçilmedi.
- Düzeltilen 042300, yalnız iki belirteci SQL literal olarak güvenli biçimde değiştiriyor. Tam dosya, uzak 17.12 ile aynı ana sürümdeki yerel PostgreSQL 17.5 üzerinde çalıştı. İki test öğrencisinin 0 TL listelemesi ve dört farklı yetkisiz durumun liste ve doğrudan erişim kontrolleri geçti.
- Yeniden uygulama öncesinde aynı uzak işlem içinde eski 042200 RPC gövdesi ve boş izolasyon tablosu doğrulanır. PostgreSQL parola girişi öncesinde uzak doğrulama beklemededir.

### Test rezervasyonu önizlemesi

- **PASS** · Uygulama kaydında COMMITTED, iki test öğrencisi için 0 TL listeleme ve normal rozetli öğrencinin liste/doğrudan erişim reddi var. Tek paket P011, kapanış 29 Aralık 2026 19.00 UTC. Bunlar uygulama işleminden alınan sonuçlar.
- **BEKLİYOR** · Yeni bağlantı BEGIN READ ONLY ile 042300 RPC gövdesini, iki test öğrencisini, tek izole birimi ve standart test stoklarının güncel müsaitliğini kontrol eder. Yerel parola penceresi açıldı. Tek izole birim hâlâ alınabiliyorsa yalnız bu birimin UUID’si 5180 yapılandırmasına eklenir. İzin, doğrulanmış test oturumuyla ve sunucu tarafındaki 042300 kontrolüyle sınırlıdır.
- Standart checkout açık bırakılmadı. Mevcut sunucu fonksiyonu SKU, işletme ve teslim saatinden stok satırı seçiyor. Test stok tablosuyla eşleşmeyi zorunlu kılmıyor ve yazma çağrısı doğrudan bir stok UUID’si almıyor. Standart test için test hesabı ve stok kapsamını sunucuda zorunlu kılan ayrı onaylı değişiklik gerekir.
- **PASS** · Web 5180 ve CRM 5174 HTTP 200. PowerShell ve JavaScript sözdizimi kontrolleri geçti. Müşteri işlemi, Netlify yayını ve Aşama 19 denenmedi.

### 5180 Vite import düzeltmesi

- Kaynakta ve dağıtımda bulunmayan öğrenci belgesi geliştirme modülüne başvuru ortak script dosyasından kaldırıldı. Build zaten bu özel modülü dağıtım listesinden hariç tutuyordu. Test öğrenci yapılandırması gerçek PDF yüklemesini açamaz.
- Web build 104 dosyayla tamamlandı. Yerel test yapılandırması yeniden uygulandı ve iki hesap ile tek izole paket ayarı korundu. Ana sayfa, ortak script ve Fırsatlar HTTP 200 döndürdü. Tarayıcıda ana sayfa, öğrenci giriş formu ve Fırsatlar oturumsuz açıldı. Oturumlu 0 TL kart kontrolü test hesabıyla giriş bekliyor.
- 5180 yeni Vite sürecinde yeniden başlatıldı. Web ve CRM HTTP 200. Yeni salt okunur uzak kontrolde P011 izole birimi için 1 kullanılabilir birim doğrulandı.

### CRM 5174 beyaz ekran düzeltmesi

- Ana HTML yükleniyordu ancak React, React DOM ve React Router için Vite tarafından verilen optimize edilmiş modül adresleri HTTP 504 dönüyordu. CRM bağımlılık önbelleği çalışma moduna göre ayrıldı ve 5174 Sunum modunda zorunlu yeniden optimizasyonla başlatıldı.
- Tarayıcıda /giris Yönetici seçili olarak açıldı. Ana rota oturum olmadığında /giris adresine yönlendi. Kontrol sırasında konsolda hata görülmedi. Web 5180 ayrı süreçte kaldı.
- İzole askıda rezervasyonunu iki onaylı test hesabıyla sınırlı, salt okunur işlemde doğrulayan PostgreSQL penceresi açıldı. Sorgu bir askıda tahsisi ve ona bağlı, iptal edilmemiş bir 0 TL sipariş döndürdü. İşlem salt okunur olarak kapatıldı.

### Web–Supabase–CRM testi ve teslim teyidi

- **PASS** · Proje sahibi 5180 üzerinden 0 TL askıda paketi ayırdı ve CRM'de FA7064AB kaydını gördü. Askıda rezervasyon sayısı 294'ten 295'e çıktı. Önceki bağımsız salt okunur sorgu tek askıda tahsisini ve ona bağlı iptal edilmemiş 0 TL siparişi doğruladı.
- **Teslim bulgusu** · Askıda rezervasyon RPC'si tahsisi, sipariş tetikleyicisi ise randevuyu yazar. CRM adaptörü planlanan saati ayrı taşır ve Teslim edildi durumunu Supabase delivered_at alanından üretir. CRM Sunum yolunda yerel demo durum güncellemesi kullanılmaz.
- Web Sunum SQL kaynağında iki simüle teslim yolu var. Dakikalık sunum işi zamanı gelen demo siparişini planlanan saate damgalayarak sonuçlandırır. İşletme RPC'sindeki demo dalı da kod doğrulamasından önce aynı damgayı yazabilir. Web sipariş okuması ayrıca zaman gelince teslim saatini planlanan saatten türetebilir. Bu son kestirme tek başına CRM durumunu açıklamaz. Uzak satır ve zamanlanmış iş doğrulaması için salt okunur parola penceresi açıldı.
- **Finans** · Bu askıda siparişin öğrenci tutarı 0 TL. CRM'in rezervasyon hesapları askıda kaydı brüt işlem tutarı, işletme payı ve %15 standart komisyon matrahından dışlıyor. Teslim işareti operasyonel teslim sayısını ve teslim temelli rozet/performans hesaplarını etkileyebilir. Simüle gönüllü katkısı ayrı izlenir.

#### Aşama 19 için hazırlanacak teslim sözleşmesi

- Planlanan teslim saati geldiğinde kayıt teslim alınabilir duruma geçer. Web okuma katmanı planlanan saati teslim kanıtına dönüştürmez. Cron işi ve işletme RPC'sinin simüle kısa yolunun yeni web prototip siparişlerini otomatik sonuçlandırması engellenir.
- Yalnız siparişin doğrulanmış işletmesi, siparişe ait teslim alma kodunu onayladığında sunucu gerçek işlem saatini yazar. Aynı transaction içinde sipariş, varsa askıda tahsisi ve denetim olayı kaydedilir. Denetim olayı yöntem, aktör, zaman ve sipariş bağlantısını tutar. Kod saklanmaz veya loglanmaz. Süresi geçmiş, iptal edilmiş, yanlış kodlu ve ikinci denemeyle tamamlanmaya çalışılan teslimler mevcut güvenlik sınırları içinde reddedilir.
- CRM teslim durumu ve teslim temelli KPI'lar teyit kanıtı olan web kayıtlarını kullanır. Önceden otomatik damgalanmış kayıtlar tarihte korunur ve teyitsiz simülasyon olarak ayrıştırılır. Teyitsiz teslim ödeme kanıtı sayılmaz. Standart satışın finansal etkisi ayrı işletmede ödeme teyidine bağlıdır. Askıda öğrenci fiyatı ve komisyonu 0 kalır.
- Kabul senaryoları: saat geçiyor ve onay yok, doğru kodla tek teslim, yanlış kod, başka işletme, tekrar/eşzamanlı istek, mevcut simüle kayıt, askıda sıfır komisyon ve ödeme teyitsiz standart sipariş. Bu aşamada rezervasyon değiştirilmedi ve migration uygulanmadı.

- **Uzak teslim kanıtı** · FA7064AB için tek satır bulundu. İstanbul saatiyle oluşturma 21.57.50, planlanan saat ve yazılan teslim 21.59.00. Sipariş demo, pickup_simulated=true ve askıda tahsisi aynı teslim damgasına sahip. Zamanlanmış simülasyon etkin. İşletme RPC'sinin simüle kısa yolu da uzak ortamda mevcut. İlgili teslim denetim kaydı bulunmadı. Simüle yazım kesin, çağıran yolun cron veya işletme kısayolu olduğu satırdan kesin ayrıştırılamıyor. Brüt ve net sipariş tutarları 0 kuruş. Sorgu salt okunurdu.
