# REV-41.1 — UI/UX takip listesi

| Açık konu | Son durum | Kapanış ölçütü |
| --- | --- | --- |
| Fiziksel mobil klavye | Chrome’da dar görünüm benzetildi. Fiziksel iOS ve Android cihaz testi açık. | Klavye açıkken sabit başlık, odaklanan alan ve düğmeler görünür kalır. |
| Öğrenci kayıt akışının canlı tarayıcı testi | Önceki uçtan uca test sentetik PDF ve MFA ile geçti. Son arayüz düzeltmelerinin ardından bu akış Chrome’da sentetik SDK ile test edildi. | Son arayüzle ayrı bir yetkili testte giriş, sentetik belge seçimi, MFA’lı inceleme ve sonuç kuyruğu birlikte doğrulanır. |
| Üniversite kataloğu ve kayıt kapsamı | 203 üniversite aranabiliyor. Doğrulanmış okul e-postası yalnız Bandırma Onyedi Eylül Üniversitesi için hazır. | Ek öğrenci alan adları resmî kaynak ve proje sorumlusu tarafından teyit edilir, ardından izin listesine kontrollü eklenir. |
| Yöneticiye erişim | Önceki raporda açık kalan yönetici giriş seçeneği ortak üyelik arayüzünde bulunmuyor. Yönetici paneli mevcut yerel akışından erişiliyor. | Yetkili erişim kanalı netleştirilir ve MFA ile doğrulanır. |
| Barındırılan öğrenci formu | Geliştirme paketinde sentetik belge indirme ve test düğmesi kapalı, hesap açma da devre dışı. | Erişim koruması sonrası barındırılan formun kayıt durumu tutarlı biçimde açıklanır ve yalnız sentetik senaryolar ayrı onayla denenir. |

## Planlanan revizyonlar

| Revizyon | Açık iş | Kapanış ölçütü |
| --- | --- | --- |
| REV-41.1B.02 | Şifre sıfırlama ekranı ve Supabase Auth dönüş işleyicisi yerelde geliştirildi, arayüz onaylandı. | Canlı Netlify HTTPS kurtarması yayın onayı, gerçek e-posta teslimi ayrı gönderim onayı bekliyor. [Uygulama ve test kaydı](auth-flow.md#rev-411b02--basit-şifre-sıfırlama) |
| REV-41.4 | Admin Panelinin güvenli HTTPS dağıtımı | Panel yetkili yönetici ekibine açık, özel bir HTTPS dağıtımında çalışır. Oturumsuz ve yetkisiz erişimin engellendiği, admin rolü ve MFA AAL2’nin zorunlu olduğu, RLS ve Private Storage kontrollerinin çalıştığı sentetik testlerle doğrulanır. |
