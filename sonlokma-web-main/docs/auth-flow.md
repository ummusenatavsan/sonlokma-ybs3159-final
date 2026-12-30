# REV-38 üyelik akışı

## Profil oluşturma

Supabase Auth e-posta ve şifreyi yönetir. E-posta doğrulandıktan sonra oturum sahibi `complete_account_registration` işlevini kendi JWT’siyle çağırır. İşlev kimliği `auth.uid()` üzerinden alır ve e-posta doğrulamasını `auth.users` kaydından kontrol eder. Öğrenci veya işletme seçimini yalnız ilk profil için kabul eder. `admin` seçeneği reddedilir ve mevcut rol değiştirilemez.

Profil ve bağlı öğrenci veya işletme kaydı aynı işlemde oluşturulur. Öğrenci `not_submitted`, işletme `pending` durumuyla başlar. İşlev bu iki durum için istemciden parametre kabul etmez. Başarılı ilk işlemde yalnızca profil referansını içeren denetim olayı yazılır. Aynı türde yinelenen kayıt mevcut alanları değiştirmez.

Kullanım Koşulları kaydı sürüm ve sunucu zamanıyla tutulur. İlk sürüm mevcut koşulların tarihi olan `2026-12-11`. Kişisel veriler aydınlatması ve varsa ayrı açık rıza bu kayıtla birleştirilmez.

## Sonraki arayüz adımı

1. Ortak modal, girişte e-posta ve şifre ister. Hesap türü yalnız kayıtta seçilir.
2. Doğrulama e-postasından dönüşte oturum ve profil durumu kontrol edilir. Eksik profilde kullanıcı yalnız gerekli hesap alanlarını tamamlar. Geçici kayıt alanları ayrı tarayıcı veya cihazda bulunmuyorsa kullanıcı yeniden doldurabilir. Şifre ve şifre tekrarı üyelik alanlarına taşınmaz.
3. Şifre sıfırlama dönüşünde doğrulanmış kurtarma oturumu varsa yeni şifre formu açılır. Korumalı hesap ekranındaki yetki ve doğrulama durumu, istemci metadatasından değil PostgreSQL profilinden gelir.
4. Tarayıcı SDK’sı PKCE, oturum geri yükleme ve çıkış davranışlarıyla test edilir. Oturum verileri ve hatalar günlüklerde yer almaz. Korumalı işlemler sunucu yetkisi ve satır politikaları gerektirir.

## REV-40.1 öğrenci üyeliği

İlk yerel migration, kayıt formuna adı ve öğrenci e-posta alan adı birlikte sunulan, salt okunur bir üniversite listesi ekler. Başlangıçta üniversitenin resmî kılavuzundaki `ogr.bandirma.edu.tr` yer alır. Başka üniversiteler yalnız doğrulanmış kurumsal kaynakla eklenebilir. Sunucu, oturum sahibinin doğrulanmış Supabase Auth adresindeki alan adını seçilen kurumla tam olarak karşılaştırır. [Üniversitenin öğrenci kılavuzu](https://www.bandirma.edu.tr/Content/Web/Yuklemeler/Duyuru/Dosya/75198/be6b428d-6254-397e-c24d-08e732c62c33.pdf#page=2)

Üyelik ekranı belge seçimini tek akışın parçası olarak sunacak. E-posta onayı oturum oluşturmadıysa kullanıcıya devam etme ekranı gösterilecek. Belge ve parola oturum öncesinde tarayıcı depolarına yazılmaz. Belgeyi yeniden seçmek gerekirse doğrulama sonrası aynı akışın devamında istenir. Öğrenci profili tek başına tamamlanmış bir başvuru olarak sunulmaz. [Öğrenci doğrulama akışı](student-verification-flow.md)

Üniversite listesi ve yönetici inceleme işlevleri SonLokma-Dev'e uygulandı. Ortak yerel modalın HTTP geliştirme önizlemesi `http://127.0.0.1:5500` adresinde doğrulanmış Supabase oturumuyla çalışır. `file://` önizlemesi ve etkinleştirilmemiş dağıtımlar demo olarak açılır. Diğer barındırılan önizlemelerde üyelik bağlantısı açıkça `membershipEnabled` ile açılır.

Doğrulanmış oturumla kayıt bilgileri mevcut `complete_account_registration` işlevine aktarılır. Öğrenci başvurusu ancak sentetik PDF hizmeti başarı döndürdüğünde beklemede gösterilir. İşletme hesabı kendi profil kuralına göre denetim bekler.

Herkese açık doğrulama e-postası için `membershipSignupEnabled` varsayılan olarak kapalıdır. Açmadan önce özel SMTP, doğrulanmış gönderici alan adı ve Supabase yönlendirme izin listesinde, sitenin aynı kökenindeki HTTPS `signupRedirectUrl` yapılandırılmalıdır. E-posta doğrulamadan sonra kullanıcı mevcut modalda şifresiyle giriş yapıp süreci tamamlar. Tarayıcı, parolayı ve sentetik belgeyi kalıcı depoya yazmaz. [Supabase Auth e-posta akışı](https://supabase.com/docs/guides/auth/passwords)

## Geliştirme Auth ayarları

- Parola alt sınırı 8 karakter. Supabase Auth sunucusunda küçük harf, büyük harf, rakam ve simge koşulları etkinleştirilecek. E-posta doğrulaması ayrı kalacak.
- Geliştirme dönüş adresi olarak `http://127.0.0.1:5500/hesap.html` öneriliyor. İzin listesine yalnız kesin adres eklenir. Mevcut adresler doğrulanmadan liste yeniden yazılmaz.
- Genel üyelik yayına alınmadan önce işletmeci ve veri sorumlusu bilgileri, aydınlatma, e-posta sağlayıcısı, erişim ve kötüye kullanım kontrolleri tamamlanmalı. Supabase’in varsayılan SMTP hizmeti ekipteki adreslerle ve sağlayıcının gönderim limitiyle sınırlı. [Supabase SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
- Testlerde sentetik hesaplar ve kontrollü test teslimatı kullanılacak. Geçersiz e-posta gönderimleri, parola sıfırlama ve doğrulama akışlarının başarı kaydı olarak raporlanmaz.

## REV-41.1B.02 — Basit Şifre Sıfırlama

Ortak giriş penceresindeki **Şifremi Unuttum** bağlantısı e-posta formunu açar. Yerel yönetici girişindeki bağlantı aynı formu açar. `resetPasswordForEmail()` mevcut Supabase Auth şablonunu kullanır. Geçerli biçimdeki e-posta adresleri için aynı koşullu mesaj gösterilir.

| Ortam | Supabase Auth dönüş adresi |
| --- | --- |
| Netlify ana dağıtımı | `https://sonlokma.netlify.app/` |
| Yerel geliştirme | `http://127.0.0.1:5500/` |

İki kesin dönüş adresi REV-41.1A sırasında izin listesine alınmıştı. Kullanıcı bağlantıyı istekte bulunduğu tarayıcıda açar. Bir saatlik yerel saklama süresi yalnız PKCE doğrulayıcısı içindir. Bağlantının geçerliliğini Supabase belirler. Dönüşte tek kullanımlık kod URL’den temizlenir. Yeni şifre formu ancak `exchangeCodeForSession()` temin ettiği oturumun türü `recovery` ise ve `getUser()` aynı kullanıcıyı doğrularsa açılır. Oturum yalnız bellekte kullanılır. `updateUser()` tamamlandığında kurtarma oturumu kapatılır ve giriş formuna dönülür. Yönetici girişi mevcut MFA kontrolünden geçmeye devam eder. [Supabase PKCE akışı](https://supabase.com/docs/guides/auth/sessions/pkce-flow)

- **Yerel Chrome testi** — Gerçek Supabase SDK’sı ve sentetik HTTP yanıtlarıyla bilinen ve bilinmeyen adreslere aynı mesajın gösterilmesi, PKCE kod değişimi, geçersiz/süresi dolmuş/tekrar kullanılan bağlantılar, beş parola kriteri, şifre tekrarı, güncelleme, oturumun temizlenmesi ve 320–1440 px modal yerleşimi doğrulandı.
- **Regresyon** — Öğrenci ve işletme formları, sentetik PDF kontrolleri ve sentetik yönetici MFA akışı geçti.
- **E-posta sınırı** — Supabase’in varsayılan Auth posta servisi yalnızca proje ekibinin yetkili adreslerine gönderir. Limit proje başına saatte iki iletidir ve teslim garantisi yoktur. Gerçek gönderim, uzak parola değişikliği ve Netlify dönüş testi yapılmadı. SMTP, Resend ve `EMAIL_ENABLED` ayarları değiştirilmedi. [Supabase varsayılan posta hizmeti](https://supabase.com/docs/guides/auth/auth-smtp)
