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

**[▶ Tanıtım filmi · 2:11](https://github.com/ummusenatavsan/sonlokma-ybs3159-final/releases/download/v1.0.0/SonLokma_Tanitim.mp4)　 · 　[Demo kurulumu](#kurulum)　 · 　[CO-STAR kitapçığı](docs/istem-kitapcigi.pdf)　 · 　[Teslim dosyaları](https://github.com/ummusenatavsan/sonlokma-ybs3159-final/releases/tag/v1.0.0)**

[Erişim](#erişim) · [Ekranlar](#ekranlar) · [Mimari](#mimari) · [Teknolojiler](#teknolojiler) · [Testler](#testler) · [Belgeler](#belgeler) · [Ekip](#ekip)

<img src="docs/img/web.jpg" width="100%" alt="SonLokma ana sayfasında fırsatları keşfetme ve askıda paket bırakma seçenekleri">

</div>

> [!NOTE]
> **YBS3159 final projesi** · Yerel demo yalnızca sentetik verilerle çalışır. Gerçek sipariş, para transferi veya ödeme işlemi yapılmaz.

## Erişim

| Uygulama | Bağlantı | Erişim koşulu |
| --- | --- | --- |
| Web kataloğu | [Netlify sunumu ↗](https://sonlokma-sunum.netlify.app) | Yetkili Netlify hesabı |
| SonLokma CRM | [Yönetici paneli ↗](https://sonlokma-crm.onrender.com) | Personel hesabı |
| Web + Paket Asistanı + CRM | [Yerel demo](#kurulum) | Kurulumda oluşturulan demo hesabı. API anahtarı gerekmez. |

Canlı adresler sunum sürümüne aittir. Üç uygulama arasındaki veri akışını denemek için yerel demoyu kullanın. [Tanıtım filminde](docs/SonLokma.mp4) 00:51’den itibaren aynı akışı ekranlar üzerinden izleyebilirsiniz.

## Ekranlar

### Web kataloğu

Öğrenciler fırın, öğün ve tatlı paketlerini liste veya harita üzerinden keşfeder. Paket kartında fiyatı, içeriği ve olası alerjenleri inceleyebilirler.

[![Fırsatlar sayfasında paket kategorileri, ürünler ve asistana gönderme alanı](docs/img/firsatlar.jpg)](docs/img/firsatlar.jpg)

### Mobil web

| Ana sayfa | Fırsatlar | Bir kutunun yolculuğu |
| :---: | :---: | :---: |
| [![Mobil ana sayfa](docs/img/mobil.jpg)](docs/img/mobil.jpg) | [![Mobil paket seçimi](docs/img/mobil-firsatlar.jpg)](docs/img/mobil-firsatlar.jpg) | [![Mobil marka hikâyesi](docs/img/mobil-hikaye.jpg)](docs/img/mobil-hikaye.jpg) |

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

Yerel demoda web, masaüstü ve CRM aynı paket kimliklerini kullanır. Sunucu başlangıçta 11 ürünün adını ve fiyatını CRM kayıtlarıyla karşılaştırır.

```mermaid
flowchart TD
    W["Web kataloğu"] -->|Seçilen paket| API["Yerel Node.js API"]
    DB[("Sentetik CRM verisi")] -->|Ürün ve fiyat kontrolü| API
    API -->|Katalog ve web seçimi| A["Paket Asistanı"]
    A -->|Uygun paketler| M["Gemini veya yerel kural motoru"]
    M -->|Gerekçeli öneri| A
    A -->|Önerilen paket kimliği| API
    API -->|Seçim ve öneri| C["CRM Genel Bakış"]
    classDef plum fill:#4A2848,color:#FFF5E8,stroke:#4A2848
    classDef cream fill:#FFF5E8,color:#4A2848,stroke:#C4422A
    class API,C plum
    class W,DB,A,M cream
```

**Yerel demo** tek kullanıcı içindir. `/api/demo/packages` son seçimi ve öneriyi bellekte tutar. Sunucu yeniden başlayınca ikisi de sıfırlanır. Teslim aralığı demo boyunca 18.00–20.00 olarak sabittir.

**Supabase sunumu** üyelik, personel oturumu ve işlem kayıtları için ayrı yapılandırma kullanır. [Yayın kılavuzu](docs/yayinlama-kilavuzu.md) ve [veri modeli](docs/supabase-veri-modeli.md) bu kurulumu açıklar.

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
| Final teslimi | [Tanıtım videosu](docs/SonLokma.mp4) · [İstem kitapçığı PDF](docs/istem-kitapcigi.pdf) · [Markdown](docs/istem-kitapcigi.md) |
| Kullanım | [CRM kılavuzu](docs/crm-kullanici-kilavuzu.md) · [Paket Asistanı](SonLokma-Paket-Asistani/README.md) |
| Sistem tasarımı | [Mimari](docs/mimari.md) · [ER diyagramı](docs/er-diyagrami.md) · [İş kuralları](docs/is-kurallari.md) |
| Veri | [Veri sözlüğü](docs/veri-sozlugu.md) · [Sentetik veri raporu](docs/sentetik-veri-raporu.md) · [Üretim betiği](scripts/data/generate-seed.mjs) |
| Analitik | [RFM segmentleri](docs/rfm-segment-kurallari.md) · [Kohort analizi](docs/kohort-hesaplama-sozlesmesi.md) · [Senaryolar](docs/senaryo-formulleri.md) |
| Güvenlik | [Rol ve yetkiler](docs/yetki-matrisi.md) · [RLS politikaları](docs/rls-politika-matrisi.md) · [Yayın kılavuzu](docs/yayinlama-kilavuzu.md) |

## Ekip

| Ekip üyesi | Sorumluluk |
| --- | --- |
| **Ümmü Sena Tavşan** | Web sitesi tasarımı |
| **Sude Afacan** | Tanıtım filmi ve yapay zekâ uygulaması |
| **Belinay Şahin** | CRM |
| **İpek Topal** | CRM |

<div align="center">

<img src="assets/brand/kutu-slogan.webp" alt="SonLokma kutusu" width="230">

**SonLokma · Bandırma · YBS3159**

[Başa dön ↑](#günün-sonunda-güzel-bir-fırsat)

</div>
