# SonLokma Intelligence tasarım sistemi

SonLokma Intelligence, öğrenci sitesindeki marka renklerini ve orijinal varlıkları CRM’nin açık çalışma yüzeylerine taşır. Mürdüm navigasyon çalışma alanını çerçeveler. Krem zemin ile beyaza yakın kartlar veri alanlarını ayırır. Sarı aktif rota ve ilk KPI vurgusunda, mercan birincil eylem ve dikkat gerektiren noktalarda kullanılır. Turuncu veri serisi sözleşmesinde ayrılmıştır. Web yerleşimi CRM’ye taşınmaz.

## Tokenlar

[Merkezi CSS tokenları](../src/styles/tokens.css) marka renklerini #4A2848, #FFF5E8, #FF8F3D, #FFC93D, #C4422A olarak korur. Başarı, uyarı, hata ve bilgi için ayrı ön plan/arka plan çiftleri vardır. Durum metni ve ikonu birlikte kullanılır. Kenarlık, klavye odağı ve seriler için ayrı roller bulunur.

| Rol | Boyut | Ağırlık | Font |
|---|---:|---:|---|
| Sayfa | 28 px | 700 | Baloo 2 |
| Bölüm | 20 px | 700 | Baloo 2 |
| Kart | 14 px | 700 | Nunito Sans |
| KPI değeri | 32 px | 800 | Nunito Sans, tabular-nums |
| Menü | 14 px | 600 | Nunito Sans |
| Gövde | 14 px | 400 | Nunito Sans |
| Tablo | 13 px | 500 | Nunito Sans, tabular-nums |
| Grafik etiketi | 12 px | 500 | Nunito Sans |
| Tooltip | 12 px | 500 | Nunito Sans |
| Yardım | 12 px | 400 | Nunito Sans |
| Buton | 14 px | 700 | Nunito Sans |

Fontsource varlıkları yerelden paketlenir. Latin ve Latin genişletilmiş kapsam Türkçe harfleri içerir. Fallback ve swap etkindir. Aynı ölçek mobilde korunur, etiketler satır kırar.

## Yerleşim ve hareket

Masaüstü sidebar 240 px, daraltılmış 76 px, üst bar en az 64 px. Ortak 12 kolon. Masaüstü dış boşluk 24 px, 1100 px ve altında 16 px, 480 px ve altında 12 px. Kart iç boşluğu 20 px, dar mobilde 16 px. Kart köşesi 16 px, düğme 12 px, minimum hedef 44 px. 768 px altı mobil modal menü. KPI düzeni genişte dört, tablette ve çoğu mobilde iki, 350 px altında tek kolon. Grafikler 8/4, 4/4/4 ve tam genişlikte bento alanları kullanır. Dar ekranda grafikler alt alta geçer.

K01 odak kartı mürdüm yüzey kullanır, sekiz KPI yüksekliği ortak. G01 geniş finans alanında, G02 yanında, G03–G05 kısa analiz sırasında. Diğer modüllerde grafik başlığı, ölçüm birimi, veri alanı ve iş listesi/profil alanları aynı bileşenlerden oluşur. Header uygulama adı için kalıcı üst bar, tarih/filtre, kullanıcı ve işlemler için koşullu alan sunar. Modülün birincil başlığı ortak PageHeader’dadır.

180 ms geçiş, menü genişliği, etkin seçim, buton rengi ve dialog görünümünde kullanılır. Uygun işaretçide düğme yükselmesi 1 px. Hareket azaltma süresi 0 ms ve düğme yükselmesi devre dışı. Skeleton sabit yüzeylerden oluşur. Native modal, kapatma ve odak dönme davranışını korur.

## Varlıklar

Masaüstünde orijinal logo, daraltılmış menüde orijinal maskot, mobilde orijinal logo. Logo Genel Bakış bağlantısıdır. Rozetlerin üç boyutu 32/56/96 px, kare ve contain. Ürün görseli 4:3, contain. Varlıklar [önizlemede](http://127.0.0.1:5173/_tasarim) gösterilir. İlgili kayıt bulunmadan rozet kazanımı ima edilmez.

