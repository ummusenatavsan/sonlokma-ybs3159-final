# SonLokma CRM mimarisi

## Uygulama sınırları

Vite, TypeScript ve React tek sayfalı uygulamayı derler. React Router, tarayıcı geçmişini kullanan bağımsız rotaları ve paylaşılan `AppShell` düzenini kurar. Rota adı, ikon ve sayfa bileşeni [modül kaydında](../src/app/modules.ts) tanımlıdır. Menü ve router bu kaydı paylaşır. Logo `/` adresine döner ve geçersiz adreslerin kendi geri dönüş ekranı vardır.

| Rota | Modül | Bileşen |
|---|---|---|
| `/` | Genel Bakış | OverviewPage |
| `/ogrenciler` | Öğrenciler | StudentsPage |
| `/isletmeler` | İşletmeler | BusinessesPage |
| `/rezervasyonlar` | Rezervasyonlar | ReservationsPage |
| `/pazarlama` | Pazarlama | MarketingPage |
| `/musteri-hizmetleri` | Müşteri Hizmetleri | SupportPage |
| `/askida-paket` | Askıda Paket | SuspendedPackagesPage |
| `/analitik` | Analitik | AnalyticsPage |

## Sorumluluklar

| Konum | Sorumluluk |
|---|---|
| `src/app/` | Uygulama başlangıcı, rota kaydı, 404 sayfası. |
| `src/layouts/` | AppShell, Sidebar, Header. Mobil menü yerel dialog kullanır. Route değişiminde ana içerik odağı ve üst konum ayarlanır. |
| `src/modules/` | Sekiz bağımsız sayfa bileşeni. Veri parametreleri ileride modül sınırında alınacak. |
| `src/components/` | Paylaşılan modül boş durumu, kartlar, filtreler, tablo, rozet, durum ve geri bildirim bileşenleri. |
| `src/components/charts/` | Grafik başlığı, erişilebilir bölüm adı ve içerik yuvası. Grafik kütüphanesi veriyle birlikte seçilecek. |
| `src/domain/` | Personel rol sözleşmesi. Finans, rozet ve tahsis kuralları ileride saf hesaplar ve alan durumları olarak burada geliştirilecek. |
| `src/data/` | Bu aşamada orijinal marka kaynaklarının çözümlemesi. Sentetik adaptör ve ileride Supabase adaptörü aynı kullanım sözleşmesiyle sağlanabilir. |
| `src/styles/` | Marka paleti, font, aralık, ölçü ve durum renkleri için merkezi tokenlar. |

Filtre ve tarih aralığı bileşenleri kontrollüdür. Tablo, satır anahtarı ve sütun eşlemesi alır. `DetailDrawer` ve `ConfirmDialog`, Escape ve tarayıcının modal odak davranışını paylaşır. Veri veya işlem gerektiren bileşenler kullanıcıya henüz kontrol olarak sunulmaz. Kullanımı başlamayan `services/`, `hooks/`, `types/` ve `utils/` klasörleri çağıran kod oluştuğunda açılabilir.

## Gelecekteki veri ve yetki akışı

Rota bileşeni seçili filtreyi veri sorgusuna iletir. Veri adaptörü kimlik, zaman ve kaynak bilgisiyle alan modelini döndürür. Analitik hesaplar ortak dönem ve kapsam üzerinden çalışır. Sunum bileşenleri hesaplanmış değerleri veya açık yükleme, hata ve boş durumunu alır. JSON birleştirmesi Aşama 05’tedir.

`ADMIN`, `MARKETING` ve `SUPPORT` şimdilik tip düzeyinde tanımlıdır. Aşama 02’de eylem ve veri alanı matrisi belirlenir. Gelecekte sunucu izinleri ve veritabanı düzeyindeki politikalar işlemleri korur. İstemci görünürlüğü bu politikalardan türetilir. Öğrenci, işletme ve gönüllü kimlikleri ayrı tutulur. OTP, ödeme ve Supabase bağlayıcıları bu iskelette bulunmaz.

## Marka ve erişilebilirlik

Açık tema, yerel Baloo 2 ve Nunito Sans fontları ile özgün marka WebP dosyalarını kullanır. Tam logonun oranı korunur, daraltılmış menüde orijinal maskot marka işareti olarak kullanılır. Menüde aktif rota görünümü ve `aria-current`, klavye için atlama bağlantısı ve görünür odak, mobil dialog için başlık ve kapatma kontrolü vardır. 768 px eşiğinde masaüstü ve mobil menü değişir. Modül detayları için sağ panel bileşeni hazırdır.


## Aşama 03 arayüz ve grafik katmanı

SonLokma Intelligence, merkezi CSS tokenları ve 12 kolonlu bento düzeniyle sekiz rotanın ortak bileşenlerini günceller. ChartCard bir grafik kütüphanesine bağımlı değildir. Hazır durumda çizim/tablo yuvası, büyütme dialogu, detay eylemi ve boyut filtre seçimi bulunur. Nihai grafik kütüphanesi gerçek serilerin, eksen/işaret erişilebilirliğinin ve paket maliyetinin karşılaştırılacağı Aşama 07’ye bırakıldı. Bağımsız geliştirme fixture’ı import.meta.env.DEV ile üretimden çıkarılır.

Ayrıntılar [tasarım sistemi](tasarim-sistemi.md) ve [görselleştirme standartlarında](gorsellestirme-standartlari.md).
## Final yayın ve veri akışı

Web yayın adayı Netlify üzerinden salt okunur katalog sunar. Önceden doğrulanmış yerel web işlemlerinde Supabase Auth, öğrenci profili ve PostgreSQL RPC’leri rezervasyon ile askıda paket tahsisini birlikte yönetir. SonLokma-Sunum, kaydedilmiş web olaylarını ayrı kaynak işaretiyle CRM’e taşır. Tarihsel sentetik arşiv korunur.

CRM yayını, statik React çıktısını ve aynı origin’de Sunum API’sini Node.js ile sunar. API, Supabase Auth oturumunu ve personel rolünü doğrular. Yönetici ortak olay projeksiyonunu, Pazarlama anonim toplulaştırmaları ve Müşteri Hizmetleri izinli destek kayıtlarını kullanır. Teslim, planlanan saatten ayrı bir teyittir. Simüle işletme ödemesiyle birlikte teyit edilen standart işlemler CRM finansına girer.
