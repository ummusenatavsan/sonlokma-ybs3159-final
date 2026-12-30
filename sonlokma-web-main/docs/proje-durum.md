# SonLokma — Proje kararları ve hazırlık durumu
Sürüm: 1.7 | 3 Aralık 2026

## Marka ve referans
SonLokma, Bandırma'daki öğrenciler için yerel işletmelerin gün sonunda kalan, tüketime uygun yiyecek paketlerini indirimli sunmayı amaçlayan dijital gıda platformudur. Slogan: “Günün sonunda, güzel bir fırsat.” Lokma Dostu maskotu, sıcak, samimi, enerjik ve güven veren marka dili; Keşfet → Ayırt → Teslim al. Referans: https://molo-bandirma.netlify.app/ ve Hafta 9 Case Study (19 Kasım 2026), Marka Evreni belgesi. MOLO yerleşim yaklaşımı referans, kendi marka ve hizmetlerimiz esas.

| Token | Web değeri |
|---|---|
| Ana vurgu | #C4422A |
| Yumuşak vurgu | #FF8F3D |
| Açık zemin | #FFF5E8 |
| Koyu metin | #4A2848 |
| İkincil | #FFC93D |

Marka evrenindeki mercan #FF6B4A yerine web erişilebilirliği amacıyla koyu mercan seçildi; Ortak alanlarda yazısız orijinal maskot kullanılır. Yazılı ve yazısız logo dosyaları korunur. Baloo 2 / Nunito Sans; mevcut `css/tokens.css` korunacak. Son kontrast, font Türkçe karakter ve tasarım sistemi testleri geliştirme aşamasında.

## Alınan kararlar
- Beş sayfa: Ana Sayfa, Hakkımızda, Fırsatlar ve Harita, Paket Ayırt ve Askıda Paket, İletişim. Fırsatlar varsayılan olarak Liste Görünümü ile açılır. Harita bağlantısı `firsatlar.html#harita`. Galeri yok.
- 3 kategori: Fırın 3, Öğün 4, Tatlı 4; 11 ürün ve 11 işletme. Sayım yalnız “Ürünler”. 11 ürünün temsili fiyatları belirlenmiştir; P011 LİMAN COFFEE 100 ₺.
- Öğrenci ve işletme üyeliği ortak modal; gönüllü üyeliksiz. İki aşamalı öğrenci kayıt prototipi. Gerçek hassas veri, ödeme ve rezervasyon yok.
- REV-03 ile sonlokma-hikaye.webm ana sayfa videosu. İstem 04’ün videosu arşivde. İki statik hero tasarımı masaüstü/mobil hazır. Hakkımızda iki görselin responsive kaynakları hazır.
- HTML/CSS/Vanilla JS MPA; Codex ile geliştirme. AI stok asistanı ve işletme yönetimi ileri sürüm.

## Case 9 uyum ve sapma kaydı
| Kriter | Durum |
|---|---|
| Ders planındaki altı sayfa | REV-01 ile beş sayfa; Harita, Fırsatlar içinde. Ders onayı teyit edilmedi. |
| Orijinal logo, 5 renk, font çifti | Plan ve logo hazır; token dosyası bu pakette yok |
| Hero metni ve iki CTA | Hazır |
| 3×3 ürün | Kullanıcı kararı 3/4/4; ders onayı gerekli |
| 9 ürün görseli | 11 WebP hazır |
| En az 6 galeri görseli | Kullanıcı kapsam dışı bıraktı; ders onayı gerekli |
| Hakkımızda 1 görsel | 2 ayrı görsel, her biri 2 responsive kaynak |
| Hero 16:9 / 4:5 | İki çift hazır |
| Hero video | REV-03: 13,83 sn, 720p, 24 fps, sessiz, 1,35 MB. 10 sn ve 1080p ders ölçütlerinden farklı. Chrome’da döngü doğrulandı. |
| Örnek istemde logo/yazı yasağı | Marka ambalaj logosu ve statik görselde fiziksel indirim kartı korunuyor; HTML hero metni ayrı |
| Claude ve 6 skill | Codex tercihi; ders onayı ve skill hazırlığı bekliyor |
| 10 CO-STAR + medya istemleri | Sonraki aşama; I07 harita olarak uyarlanacak |

## Sonraki aşamalar
1. Adres/konum verilerini doğrulama.
2. `docs/design-system.md`, `design-dna.json` ve `css/tokens.css` son kontrolü.
3. `istemler.md`: 10 CO-STAR istemi + görsel/video istemleri; Fırsatlar içindeki harita ve beş sayfalı kapsam.
4. Codex SKILL.md hazırlığı ve test; sonra HTML/CSS/JS geliştirme.
5. Erişilebilirlik, mobil, medya, bağlantılar, formlar ve demo sınırları kabul testleri.

## Kaynak önceliği
Kullanıcının son kararları > güncel v1.7 belgeleri > v1.6 ve önceki belgeler. Case 9 ve Marka Evreni kaynak olarak korunur; farklılıklar yukarıda açıkça belirtilmiştir. v1.7 güncellemesi yalnız fiyatla ilgili Markdown belgelerini içerir; medya, site ve token dosyaları değiştirilmemiştir.

## REV-41.1B güncel durum

- Ortak giriş ve kayıt modalının güncel tasarımı, şifre sıfırlama ekranı ve Supabase Auth dönüş akışı kullanıcı tarafından onaylandı. REV‑41.1B yerel geliştirme ve test aşaması tamamlandı.
- Gerçek e-posta teslimi ve Netlify HTTPS kurtarma testi açıktır. [UI/UX takip listesi](ui-backlog.md) · [REV‑41.1 test raporu](rev41-1-test-report.md)
- Sonraki revizyonlar ayrı onayla yerelde geliştirilir, test edilir ve yerel commit ile kaydedilir. REV‑41.2, REV‑41.3 ve REV‑41.4 tamamlandığında toplu GitHub push ve Netlify dağıtımı ayrıca değerlendirilir.
