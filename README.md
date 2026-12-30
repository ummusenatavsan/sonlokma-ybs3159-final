# SonLokma

Bandırma’daki öğrenciler için gün sonu gıda pazaryeri. İşletmeler satış fazlası ürünleri indirimli paketler halinde sunar. Öğrenciler içerikleri, olası alerjenleri ve fiyatları karşılaştırabilir. Askıda Paket akışı, bir öğrencinin paketi ücretsiz teslim almasını destekler.

**[Tanıtım filmi ve uygulama demosu · 2 dk 11 sn](docs/SonLokma.mp4)** · [CO-STAR istem kitapçığı](docs/istem-kitapcigi.md) · [CRM kullanıcı kılavuzu](docs/crm-kullanici-kilavuzu.md)

![SonLokma web ana sayfası](docs/img/web.jpg)

## Ekip

| Ekip üyesi | Sorumluluk |
| --- | --- |
| Ümmü Sena Tavşan | Web sitesi tasarımı |
| Sude Afacan | Tanıtım filmi ve yapay zekâ uygulaması |
| Belinay Şahin | CRM |
| İpek Topal | CRM |

## Erişim

[Web kataloğu](https://sonlokma-sunum.netlify.app) için Netlify erişimi, [CRM](https://sonlokma-crm.onrender.com) için yetkili personel hesabı gerekebilir. Bu adresler önceki sunum sürümüne aittir. Aşağıdaki bütünleşik demo yerelde çalışır ve yalnızca sentetik proje verileri kullanır. Gerçek müşteri, ödeme veya sipariş bilgisi girmeyin.

## Yerelde çalıştırma

Node.js 24, npm ve Tkinter içeren Python 3.12 veya 3.13 kullanın. Komutları deponun kök dizininde çalıştırın. Windows için ilk terminalde bağımlılıkları kurun ve sunucuyu başlatın.

```powershell
npm ci
python -m venv .venv
.venv/Scripts/python.exe -m pip install -r SonLokma-Paket-Asistani/requirements.txt
node scripts/setup-demo.mjs
npm run dev:demo
```

macOS ve Linux üzerinde Python komutu için `python3`, sanal ortamda ise `.venv/bin/python` kullanın. Demo hesaplarını ilk kurulumda bir kez üretin. Sonraki açılışlarda `npm run dev:demo` yeterlidir. Port 5173 boş olmalıdır.

1. [Yerel CRM](http://127.0.0.1:5173/) ekranında **Yönetici** rolünü seçin. Kurulum terminalindeki ADMIN satırının örnek e-postası ve rastgele üretilen parolasıyla girin. Parolalar depoya dahil edilmez.
2. [Web ana sayfasını](http://127.0.0.1:5173/sonlokma-web-main/index.html) açın. [Fırsatlar](http://127.0.0.1:5173/sonlokma-web-main/firsatlar.html) sayfasında **Rustik Lokma** seçin ve **Asistana gönder** düğmesine basın.
3. İkinci terminalde proje kökünden masaüstü uygulamasını açın.

```powershell
.venv/Scripts/python.exe SonLokma-Paket-Asistani/src/app.py --demo
```

4. Web seçimi listenin başında görünür. Bütçeye **100**, saate **19:00** girin. Tercihi boş bırakıp öneri isteyin. Anahtarsız örnek modunda en düşük fiyatlı uygun seçenek **Kahvaltı Lokması · 65 TL** olur.
5. CRM’de **Genel Bakış** üst satırında web seçimiyle öneriyi karşılaştırın. Ekran yaklaşık 2,5 saniyede yenilenir. Yeni bir web seçimi için asistanı kapatıp yeniden açın.

### Veri akışı ve sınırlar

Demo sunucusu web kataloğundaki 11 paketin adını ve fiyatını sentetik CRM kayıtlarıyla doğrular. Yerel `/api/demo/packages` uç noktası kataloğu ve son seçimi paylaşır. Masaüstü uygulaması yalnızca önerilen paket kimliğini geri gönderir. Tek kullanıcılı demo, seçimi ve öneriyi bellekte tutar. Sunucu yeniden başlatılınca ikisi de sıfırlanır. Demo teslim aralığı tüm paketler için 18.00–20.00 olarak sabitlenmiştir. Bu seçimler satış, stok, rezervasyon ya da komisyon kaydı oluşturmaz.

**Yapay zekâ** için Ayarlar bölümünde kendi Gemini anahtarınızı girerseniz model uygun paketler arasından öneri üretir. Tercih, bütçe, saat ve uygun paket bilgileri Gemini’ye iletilir. Gerçek kişisel veri yazmayın. Demo modu anahtarı yalnızca o oturumda kullanır. Anahtar yoksa veya servis yanıt vermezse yerel kural motoru **Örnek Yanıt** gösterir. Gemini yanıtları testlerde taklit edilmiştir.

**Canlı kurulum** için [yayın kılavuzuna](docs/yayinlama-kilavuzu.md) bakın. Supabase üyelik ve işlem akışları ayrıca yapılandırılır. Yerel demo için .env gerekmez. Gerçek ortamda örnek dosyaların yerel kopyalarını kullanın. E-posta gönderiminde SONLOKMA_MAIL_FROM yalnızca sunucu ortamında tanımlanır. Anahtarları, kullanıcı profillerini ve demo çıktılarını paylaşmayın.

## Ekranlar

| Mobil web | Fırsatlar ve paket seçimi |
| --- | --- |
| <img src="docs/img/mobil.jpg" width="220" alt="Mobil ana sayfa"> | <img src="docs/img/firsatlar.jpg" width="640" alt="Fırsatlar ve asistan seçimi"> |

### Yönetici paneli

![CRM Genel Bakış](docs/img/crm.jpg)

### Masaüstü Paket Asistanı

![Lokma Dostu ve filtrelenmiş paketler](docs/img/asistan.png)

## Teknolojiler ve kaynaklar

| Dizin | İçerik |
| --- | --- |
| [sonlokma-web-main](sonlokma-web-main/) | HTML, CSS, JavaScript, Leaflet, web kataloğu ve ayrı web Supabase geçmişi |
| [src](src/) | React, TypeScript, Vite ile CRM arayüzü |
| [server](server/) | Node.js API, rol denetimleri, analitik ve yerel demo bağlantısı |
| [SonLokma-Paket-Asistani](SonLokma-Paket-Asistani/) | Python, Tkinter, Pillow, Requests ve Gemini REST |
| [supabase](supabase/) | PostgreSQL şeması, migration dosyaları, Auth ve RPC |
| [scripts/data](scripts/data/) ve [data](data/) | Sentetik veri üretimi, kaynak veri, üretilmiş tablolar ve denetimler |
| [docs](docs/) | [Mimari](docs/mimari.md), [veri modeli](docs/veri-modeli.md), [ER diyagramı](docs/er-diyagrami.md), [sentetik veri raporu](docs/sentetik-veri-raporu.md) ve önceki aşama raporları |

## Doğrulama

```powershell
npm run build
node scripts/data/validate-seed.mjs
node scripts/test-demo-auth.mjs
node scripts/test-packages.mjs
.venv/Scripts/python.exe SonLokma-Paket-Asistani/tests/test_logic.py
.venv/Scripts/python.exe SonLokma-Paket-Asistani/tests/test_gemini_service.py
```

Sentetik veriyi yeniden üretme betiği `scripts/data/generate-seed.mjs` dosyasıdır. İlk çalıştırmada hazır veri setini kullanın. Tarihsel raporlar önceki sürümleri anlatır. Final demosu için bu sayfadaki adımlar geçerlidir.
