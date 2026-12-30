<div align="center">

<img src="assets/brand/logo.webp" width="188" alt="SonLokma">

# Günün sonunda güzel bir fırsat

**Bandırma’da gün sonu paketlerini öğrencilerle buluşturan gıda pazaryeri**

Yerel işletmeler satış fazlası ürünlerini indirimli paketlere dönüştürür. Öğrenciler bütçelerine ve teslim saatine uygun paketi bulur. Askıda Paket ile bir başka öğrencinin öğününe de destek olabilirler.

![React](https://img.shields.io/badge/React-19-4A2848?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-4A2848?logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-24-397653?logo=nodedotjs&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-397653?logo=supabase&logoColor=white)
![Python](https://img.shields.io/badge/Python-Tkinter-C4422A?logo=python&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini-REST_API-C4422A?logo=googlegemini&logoColor=white)

**[▶ Tanıtım filmi · 2:00](docs/SonLokma.mp4)　 · 　[Demoyu çalıştır](#kurulum)　 · 　[CO-STAR istem kitapçığı](docs/istem-kitapcigi.md)**

[Bağlantılar](#bağlantılar) · [Proje](#proje) · [Ekranlar](#ekranlar) · [Mimari](#mimari) · [Teknolojiler](#teknolojiler) · [Testler](#testler) · [Belgeler](#belgeler) · [Ekip](#ekip-null)

<img src="docs/img/web.jpg" width="100%" alt="SonLokma ana sayfasında fırsatları keşfetme ve askıda paket bırakma seçenekleri">

</div>

> [!NOTE]
> **YBS3159 final projesi** · Yerel demo yalnızca sentetik verilerle çalışır. Gerçek sipariş, para transferi veya ödeme işlemi yapılmaz.

## Bağlantılar

| Ne | Adres |
| --- | --- |
| Ziyaretçi sitesi · masaüstü ve mobil | [sonlokma.netlify.app](https://sonlokma.netlify.app/) |
| SonLokma CRM | [sonlokma-crm.onrender.com/giris](https://sonlokma-crm.onrender.com/giris) · Personel girişi gerekir |
| Lokma Dostu · masaüstü uygulaması | [Paket Asistanı](SonLokma-Paket-Asistani/) · [Kurulum](#kurulum) |
| Birlikte çalışan yerel demo | [Web kataloğu](http://127.0.0.1:5173/sonlokma-web-main/index.html) · [CRM girişi](http://127.0.0.1:5173/) · Önce [demo sunucusunu başlatın](#kurulum) |

[Tanıtım filminde](docs/SonLokma.mp4) 00:39’da Rustik Lokma paketinin içeriğini, 00:51’de Bandırma haritasını, 01:01’de Askıda Paket’i, 01:11’de Lokma Dostu’nu ve 01:30’da CRM ekranlarını görebilirsiniz.

## Proje

Bandırma’da bir fırının kapanış saatinde elinde kalan ürünler, bir öğrencinin akşam öğününe dönüşebilir. **SonLokma**, işletmenin paket içeriğini ve indirimli fiyatını öğrenciye gösterir. Öğrenci bütçesine ve teslim saatine göre bir paket seçer. **Askıda Paket** seçeneğiyle bir başka öğrencinin paketine katkıda bulunabilir.

| Parça | Ne yapar? | Nerede? |
| --- | --- | --- |
| **Ziyaretçi sitesi** | Masaüstü ve telefonda ürünleri, fiyatları, olası alerjenleri ve Bandırma haritasını gösterir. | [Web sayfaları](sonlokma-web-main/) · [Katalog](sonlokma-web-main/data/urunler.json) |
| **Rezervasyon ve Askıda Paket** | Paket uygunluğunu, siparişleri ve askıda paketlerin tahsis durumunu takip eder. | [Sipariş akışı](sonlokma-web-main/js/orders.js) · [Tahsis kuralları](server/suspendedAllocation.ts) |
| **Lokma Dostu** | Bütçe ve saate uyan paketleri süzer, tercihe göre gerekçeli bir öneri sunar. | [Masaüstü uygulaması](SonLokma-Paket-Asistani/src/app.py) · [Gemini servisi](SonLokma-Paket-Asistani/src/gemini_service.py) |
| **SonLokma CRM** | Yönetici, pazarlama ve destek ekiplerine rollerine uygun müşteri, işletme, kampanya ve teslimat görünümleri sunar. | [CRM modülleri](src/modules/) · [Yetki matrisi](docs/yetki-matrisi.md) |
| **Sunucu ve veri katmanı** | Yerel demoda web seçimi ile asistan önerisini paylaşır. Supabase kurulumunda oturumları ve veri erişimini denetler. | [Node.js API](server/) · [PostgreSQL](supabase/) · [Sentetik veri](scripts/data/) |

## Ekranlar

### Web sitesi · Masaüstü

Ana sayfadan fırsatlara geçin, ürün kartını açın ve paketi sunan işletmeyi haritada bulun. Görselleri tam boyutta incelemek için üzerlerine tıklayabilirsiniz.

| Ana sayfa | Fırsatlar |
| :---: | :---: |
| [![Ana sayfada paket keşfi](docs/img/web.jpg)](docs/img/web.jpg) | [![Fırsatlar ve kategori filtreleri](docs/img/firsatlar.jpg)](docs/img/firsatlar.jpg) |
| **Rustik Lokma · Paket detayı** | **Bandırma · İşletme haritası** |
| [![Paket içeriği, alerjenler ve fiyatı](docs/img/web-detay.jpg)](docs/img/web-detay.jpg) | [![Haritadaki işletme konumları](docs/img/web-harita.jpg)](docs/img/web-harita.jpg) |

### Web sitesi · Mobil

| Ana sayfa | Fırsatlar | Paket detayı | İşletme haritası |
| :---: | :---: | :---: | :---: |
| [![Mobil ana sayfa](docs/img/mobil.jpg)](docs/img/mobil.jpg) | [![Mobil fırsatlar](docs/img/mobil-firsatlar.jpg)](docs/img/mobil-firsatlar.jpg) | [![Mobil Rustik Lokma detayı](docs/img/mobil-detay.jpg)](docs/img/mobil-detay.jpg) | [![Mobil Bandırma haritası](docs/img/mobil-harita.jpg)](docs/img/mobil-harita.jpg) |

<details>
<summary><strong>Bir Kutunun Yolculuğu · Masaüstü ve mobil görünümü karşılaştır</strong></summary>

| Masaüstü | Mobil |
| :---: | :---: |
| [![Masaüstünde marka hikâyesi](docs/img/web-hikaye.jpg)](docs/img/web-hikaye.jpg) | <img src="docs/img/mobil-hikaye.jpg" alt="Mobilde marka hikâyesi" width="220"> |

</details>

### Lokma Dostu · Masaüstü Paket Asistanı

Bir öğrenci webde **75 TL’lik Rustik Lokma** paketini seçiyor. Bütçesini **100 TL**, teslim saatini **19.00** olarak giriyor. Özel bir tercih belirtmediği için anahtarsız demo, uygun seçenekler arasından **65 TL’lik Kahvaltı Lokması** paketini öneriyor. Öğrenci ilk seçimiyle öneri arasındaki **10 TL** farkı görebiliyor.

[![Lokma Dostu’nun bütçe, saat, içerik ve gerekçeli paket önerisi](docs/img/asistan.png)](docs/img/asistan.png)

<details>
<summary><strong>Gemini ve anahtarsız örnek yanıt nasıl çalışır?</strong></summary>

Python önce bütçe ve teslim saati koşullarını uygular. Kullanıcı Ayarlar’dan kendi Gemini anahtarını girerse uygulama uygun paketleri, bütçeyi, saati ve tercihi modele iletir. Dönen paket adı uygun listeyle karşılaştırılır. Anahtar yoksa veya hizmet yanıt vermezse yerel kural motoru **Örnek Yanıt** üretir.

Demo modunda anahtar yalnızca o oturumda kullanılır. Tercih alanına kişisel bilgi yazmayın. [Sistem istemini inceleyin](SonLokma-Paket-Asistani/prompts/CO_STAR_SISTEM_TALIMATI.md).

</details>

### SonLokma CRM

Yönetici, **Genel Bakış** ekranının üst satırında web seçimini ve asistan önerisini karşılaştırır. Öneri, satış ve komisyon hesaplarına katılmaz. Alt bölümdeki göstergeler sentetik işlem kayıtlarından hesaplanır.

[![Yönetici panelinde web seçimi, öneri, finansal performans ve işlem hacmi](docs/img/crm.jpg)](docs/img/crm.jpg)

| Rezervasyon ve teslim | Askıda Paket |
| :---: | :---: |
| [![Rezervasyon yoğunluğu ve sonuçları](docs/img/rezervasyonlar.jpg)](docs/img/rezervasyonlar.jpg) | [![Askıda paket katkıları ve tahsisleri](docs/img/askida-paket.jpg)](docs/img/askida-paket.jpg) |
| **Müşteri analitiği** | **Pazarlama** |
| [![RFM matrisi ve öğrenci segmentleri](docs/img/analitik.jpg)](docs/img/analitik.jpg) | [![Kampanyaların erişim ve dönüşüm sonuçları](docs/img/pazarlama.jpg)](docs/img/pazarlama.jpg) |

**Sentetik veri seti** · 800 öğrenci · 11 işletme · 2.500 rezervasyon · 306 askıda paket birimi

Yönetici, pazarlama ve destek ekiplerinin görebildiği veriler [yetki matrisinde](docs/yetki-matrisi.md) tanımlıdır. [KPI sözlüğü](docs/kpi-sozlugu.md) her göstergenin hangi tarih ve işlem kapsamına göre hesaplandığını açıklar.

## Mimari

### Yerel demo · Webden CRM’e

Üç uygulama aynı paket kimliklerini kullanır. [Node.js sunucusu](server/packageDemo.ts) başlarken katalogdaki 11 paketin adını ve satış fiyatını sentetik CRM kayıtlarıyla karşılaştırır. Eşleşmeyen bir paket varsa demo başlatılmaz.

```mermaid
sequenceDiagram
    participant W as Web kataloğu
    participant N as Node.js API
    participant A as Lokma Dostu
    participant C as CRM Genel Bakış
    W->>N: Rustik Lokma seçimi (P001)
    N-->>W: Seçim kaydedildi
    A->>N: Açılışta kataloğu ve seçimi getir
    N-->>A: 11 paket ve seçili P001
    A->>A: Bütçe ve saat filtresi uygula
    alt Gemini anahtarı ve geçerli yanıt var
        A->>A: Modelin seçimini uygun listede doğrula
    else Anahtarsız örnek modu veya servis hatası
        A->>A: Yerel kurallarla paket öner
    end
    A->>N: Önerilen paket kimliği (örneğin P003)
    C->>N: Seçimi ve öneriyi oku
    N-->>C: Rustik Lokma ve Kahvaltı Lokması
```

| Adım | Veri ve işlem | Kaynak |
| --- | --- | --- |
| **1 · Seçim** | Web, `POST /api/demo/packages` ile paket kimliğini gönderir. Yeni seçim önceki öneriyi temizler. | [Web bağlantısı](sonlokma-web-main/js/demo.js) |
| **2 · Filtreleme** | Asistan açılışta `GET /api/demo/packages` çağrısıyla listeyi okur. Seçili paket ilk sıraya alınır. Bütçe ve saat koşulları tüm paketlere uygulanır. | [Bağlantı](SonLokma-Paket-Asistani/src/bridge.py) · [Filtreler](SonLokma-Paket-Asistani/src/filter_engine.py) |
| **3 · Öneri** | Asistan, önerilen paketin kimliğini sunucuya gönderir. Öğrencinin tercih metni ve Gemini anahtarı CRM’e aktarılmaz. | [Öneri motoru](SonLokma-Paket-Asistani/src/mock_assistant.py) |
| **4 · İzleme** | Yönetici ekranı yaklaşık 2,5 saniyede bir güncellenir. Seçim ve öneri satış, stok veya komisyon kaydı oluşturmaz. | [Genel Bakış](src/modules/overview/OverviewPage.tsx) |

Yerel sunucu yalnızca aynı bilgisayardan gelen demo isteklerini kabul eder. Son seçim ve öneri tek kullanıcı için bellekte tutulur. Sunucu yeniden başlatıldığında sıfırlanır. Demo teslim aralığı 18.00–20.00’dır.

### Supabase sunumu · Oturum ve veri erişimi

```mermaid
flowchart TD
    W["Web sitesi · Netlify"] -->|Yetkili işlem akışı| RPC["Web RPC işlevleri"]
    W --> AUTH["Supabase Auth"]
    UI["React CRM · Render"] -->|Personel oturumu| API["Node.js API"]
    API --> AUTH
    API -->|Rol kontrolü| R["CRM RPC işlevleri"]
    RPC --> DB[("PostgreSQL")]
    R --> DB
    DB -->|İzinli kayıtlar| V["CRM raporları"]
    V --> Y["Yönetici · Genel Bakış"]
    V --> P["Pazarlama · Toplu sonuçlar"]
    V --> D["Destek · İzinli talepler"]
    classDef plum fill:#4A2848,color:#FFF5E8,stroke:#4A2848
    classDef cream fill:#FFF5E8,color:#4A2848,stroke:#C4422A
    class DB,API,AUTH plum
    class W,UI,RPC,R,V,Y,P,D cream
```

Netlify sunumu salt okunur katalog olarak yapılandırılmıştır. Şemadaki web işlemleri, üyelik ve işlem yetkileri açılan kurulumlarda kullanılabilir. CRM, [personel oturumunu](server/supabaseAuth.ts) sunucuda doğrular. Tarihsel sentetik kayıtlarla web olayları kaynaklarına göre ayrılır. Standart siparişlerde teslim ve simüle ödeme teyidi finansal göstergelere yansır.

[Mimari belgesi](docs/mimari.md) · [Veri modeli](docs/supabase-veri-modeli.md) · [Satır düzeyinde erişim kuralları](docs/rls-politika-matrisi.md) · [Yayın kılavuzu](docs/yayinlama-kilavuzu.md)

## Teknolojiler

| Katman | Teknoloji | Kaynak |
| --- | --- | --- |
| Web ve mobil görünüm | HTML5, CSS, JavaScript, Leaflet | [Web sitesi](sonlokma-web-main/) |
| CRM | React 19, TypeScript, Vite 8 | [Arayüz](src/) |
| Sunucu | Node.js 24, rol denetimleri, analitik | [API](server/) |
| Veritabanı | PostgreSQL, Supabase Auth, RPC | [CRM şeması](supabase/) · [Web şeması](sonlokma-web-main/supabase/) |
| Masaüstü | Python, Tkinter, Pillow, Requests, Gemini | [Paket Asistanı](SonLokma-Paket-Asistani/) |
| Veri üretimi | JavaScript, JSON | [Üretim betikleri](scripts/data/) · [Veri seti](data/) |

## Kurulum

Node.js 24, npm ve Tkinter içeren Python 3.12 veya 3.13 gerekir. Yerel demo için Supabase hesabı veya `.env` dosyası gerekmez.

```bash
git clone https://github.com/ummusenatavsan/sonlokma-ybs3159-final.git
cd sonlokma-ybs3159-final
npm ci
```

ZIP indirdiyseniz arşivi açın ve `package.json` bulunan klasörde `npm ci` çalıştırın.

**1. Masaüstü bağımlılıklarını kurun.**

Windows PowerShell

```powershell
python -m venv .venv
.venv/Scripts/python.exe -m pip install -r SonLokma-Paket-Asistani/requirements.txt
```

<details>
<summary>macOS ve Linux komutları</summary>

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r SonLokma-Paket-Asistani/requirements.txt
```

Sonraki adımlarda `.venv/Scripts/python.exe` yerine `.venv/bin/python` kullanın.

</details>

**2. İlk açılışta demo hesaplarını oluşturun ve sunucuyu başlatın.**

```bash
node scripts/setup-demo.mjs
npm run dev:demo
```

İlk komutu yalnızca bir kez çalıştırın. Terminaldeki **ADMIN** satırında üretilen e-posta ve rastgele parolayı saklayın. Sonraki açılışlarda `npm run dev:demo` yeterlidir. 5173 numaralı port boş olmalıdır.

**3. Üç uygulamayı birlikte deneyin.**

1. [Yerel CRM](http://127.0.0.1:5173/) ekranında **Yönetici** rolüyle oturum açın.
2. [Web ana sayfası](http://127.0.0.1:5173/sonlokma-web-main/index.html) üzerinden [Fırsatlar](http://127.0.0.1:5173/sonlokma-web-main/firsatlar.html) sayfasına geçin. **Rustik Lokma** seçip **Asistana gönder** düğmesine basın.
3. İlk terminali açık tutun. İkinci terminalde proje kökünden asistanı çalıştırın.

```powershell
.venv/Scripts/python.exe SonLokma-Paket-Asistani/src/app.py --demo
```

4. Bütçeye **100**, saate **19:00** girin. Tercihi boş bırakıp öneri isteyin.
5. CRM’de **Genel Bakış** ekranında Rustik Lokma ve Kahvaltı Lokması’nı karşılaştırın. Ekran yaklaşık 2,5 saniyede bir yenilenir. Yeni bir web seçimini almak için asistanı yeniden açın.

> [!IMPORTANT]
> Parolalar, API anahtarları, yerel ayarlar ve gerçek müşteri verileri depoya eklenmemelidir. Sunucu kurulumu için [CRM](.env.example) ve [web](sonlokma-web-main/.env.example) örneklerini kullanın. E-posta gönderimi için `SONLOKMA_MAIL_FROM` yalnızca sunucuda tanımlanır.

## Testler

| Kontrol | Komut |
| --- | --- |
| TypeScript ve üretim derlemesi | `npm run build` |
| Sentetik veri tutarlılığı | `node scripts/data/validate-seed.mjs` |
| Oturum, roller ve veri erişimi | `node scripts/test-demo-auth.mjs` |
| Web seçimi ve asistan önerisi | `node scripts/test-packages.mjs` |
| Bütçe ve saat filtreleri | `.venv/Scripts/python.exe SonLokma-Paket-Asistani/tests/test_logic.py` |
| Gemini yanıtlarının doğrulanması | `.venv/Scripts/python.exe SonLokma-Paket-Asistani/tests/test_gemini_service.py` |

Gemini servis testlerinde örnek API yanıtları kullanılır. Canlı model erişimi ayrıca yapılandırılmalıdır.

## Belgeler

| Konu | Kaynaklar |
| --- | --- |
| Proje anlatımı | [Tanıtım videosu](docs/SonLokma.mp4) · [CO-STAR istem kitapçığı](docs/istem-kitapcigi.md) |
| Kullanım | [CRM kılavuzu](docs/crm-kullanici-kilavuzu.md) · [Paket Asistanı](SonLokma-Paket-Asistani/README.md) |
| Sistem tasarımı | [Mimari](docs/mimari.md) · [ER diyagramı](docs/er-diyagrami.md) · [İş kuralları](docs/is-kurallari.md) |
| Veri | [Veri sözlüğü](docs/veri-sozlugu.md) · [Sentetik veri raporu](docs/sentetik-veri-raporu.md) · [Üretim betiği](scripts/data/generate-seed.mjs) |
| Analitik | [RFM segmentleri](docs/rfm-segment-kurallari.md) · [Kohort analizi](docs/kohort-hesaplama-sozlesmesi.md) · [Senaryolar](docs/senaryo-formulleri.md) |
| Güvenlik | [Rol ve yetkiler](docs/yetki-matrisi.md) · [RLS politikaları](docs/rls-politika-matrisi.md) · [Yayın kılavuzu](docs/yayinlama-kilavuzu.md) |

## Ekip null

| Üye | Görev dağılımı |
| --- | --- |
| **Ümmü Sena TAVŞAN** | **Web sitesi tasarımı** · Ana sayfa, fırsatlar, ürün detayları ve harita ekranlarının masaüstü ve mobil tasarımı. Web arayüzüne yönelik CO-STAR istemlerinin düzenlenmesi. |
| **Sude AFACAN** | **Tanıtım filmi ve yapay zekâ uygulaması** · Filmin hazırlanması, Lokma Dostu masaüstü arayüzü, bütçe ve teslim saati filtreleri, Gemini destekli paket önerileri ve anahtarsız örnek yanıt akışı. |
| **Belinay ŞAHİN** | CRM geliştirme, Deep Research ve CO-STAR istemlerinin düzenlenmesi. |
| **İpek TOPAL** | CRM geliştirme, Deep Research ve CO-STAR istemlerinin düzenlenmesi. |

<div align="center">

<img src="assets/brand/kutu-slogan.webp" alt="SonLokma kutusu" width="230">

**SonLokma · null · Bandırma · YBS3159**

[Başa dön ↑](#günün-sonunda-güzel-bir-fırsat)

</div>
