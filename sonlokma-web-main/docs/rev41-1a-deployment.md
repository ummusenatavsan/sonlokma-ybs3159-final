# REV-41.1A — Güvenli dağıtım hazırlığı

## Derleme

Yerel paket için `node scripts/build-frontend.mjs`, paket taraması için `node scripts/audit-secrets.mjs --publish` çalıştırılır. Netlify, `netlify.toml` üzerinden aynı derlemeyi Node 24 ile çalıştırır ve yalnız `deployment/` dizinini sunar. Paket Git’e eklenmez. `scripts/frontend-manifest.txt` tarayıcıya giden altı sayfayı ve kullandıkları dosyaları belirler. Yerel yönetici paneli, testler, PDF’ler, migration, SQL, Edge Function, yedek ve yerel araçlar bu paketin dışındadır.

Paket varsayılan olarak demo modunda çalışır. Geliştirme üzerinde mevcut hesapla giriş ayrıca onaylanırsa Netlify Build değişkenlerinde `SONLOKMA_ENABLE_SIGNIN=true` ve **SonLokma-Dev** için `SUPABASE_PUBLISHABLE_KEY` ayarlanabilir. Derleme yalnız `sb_publishable_` biçimini kabul eder ve geliştirme proje URL’sine sabitlenir. Yeni kayıt ve belge deneme kısayolu yayın paketinde kapalıdır. Supabase hizmet rolü, gizli API anahtarı, SMTP, Resend ve e-posta çalışanı anahtarları Netlify’a taşınmaz. [Supabase API anahtarları](https://supabase.com/docs/guides/getting-started/api-keys)

## Ziyaretçi erişimi

İndeksleme engeli tüm statik yanıtlar için `X-Robots-Tag: noindex, nofollow, noarchive` başlığıyla yapılandırılmıştır. `robots.txt` arama motorunun bu başlığı okuyabilmesine izin verir. Asıl erişim kontrolü Netlify Project visibility ayarındaki **Private → Production and previews** seçeneğidir. Takım üyeleri veya davetli kullanıcılar planın izin verdiği ölçüde Netlify hesabıyla oturum açar. Netlify’da bu erişim koruması ayarlandıktan sonra `SONLOKMA_PRIVATE_ACCESS_READY=true` eklenir. Bu değişken operatör onayıdır. Site erişimini kendi başına korumaz. Değişken eksikse derleme hata verir. Plan veya kurulum akışı ilk dağıtımdan önce erişimi kapatmaya izin vermiyorsa dağıtım bekletilir. [Netlify proje görünürlüğü](https://docs.netlify.com/manage/security/secure-access-to-sites/project-visibility/) · [Netlify erişim kapsamı](https://www.netlify.com/knowledge-base/how-to-password-protect-a-netlify-site-or-deploy-previews/)

İlk yetkili dağıtımdan sonra oturumsuz bir pencerede ana sayfa, alt sayfa, statik dosya ve önizleme URL’si erişim kontrolüyle karşılaşmalıdır. Yetkili oturumla sayfalar açılmalı, güvenlik başlıkları yanıt üzerinde görülmelidir. Geliştirme CSP’si yerel betik ve fontlara, mevcut HTML/harita için satır içi stillere ve yalnız SonLokma-Dev API bağlantısına izin verir. [Netlify özel yanıt başlıkları](https://docs.netlify.com/manage/routing/headers/)

## GitHub’a bağlantı sırası

1. Bu raporu ve ilk commit kapsamını onaylayın.
2. GitHub hesabınızda boş ve **Private** bir depo oluşturun. README, lisans veya .gitignore ile başlatma seçeneğini kapalı bırakın. [GitHub içe aktarma adımları](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github?platform=windows)
3. Depo bağlantısını paylaşın. İlk commit için `scripts/frontend-manifest.txt` listesini, iki derleme/tarama betiğini, `netlify.toml`, `.gitignore` ve dağıtım belgelerini tek tek hazırlayacağız. `git status` ve `git diff --cached --name-only` ile listeyi doğrulamadan gönderim yapılmaz. Codex’in yerel Git referansları bu akışta bulunmaz.
4. Ayrı Netlify onayından sonra önce özel proje erişimini ayarlayın. GitHub uygulamasına yalnız bu depo için erişim verin. GitHub’dan içe aktarma otomatik derleme başlatabileceği için derleme kapısı kapalı başlamalıdır. [Netlify dağıtım ayarları](https://docs.netlify.com/deploy/deploy-overview/)

Uzak Supabase üzerinde salt okunur kontrolde `EMAIL_ENABLED=false`, `STUDENT_SYNTHETIC_PDF_ENABLED=false` doğrulandı ve sentetik hesap kapsamı kaydı listelenmedi. Öğrenci belge işlevinin mevcut kodu yalnızca sunucunun ürettiği sentetik örneği işler. Auth, PostgreSQL, Private Storage ve Edge Functions dağıtımları değişmedi.

## Doğrulama

- Yerel Git’in başlangıç dalında commit, index kaydı ve uzak bağlantı yok. Git nesne taraması 2.128 okunabilir blob, commit veya etiket nesnesini kapsadı. `git fsck`, Git nesnesi olarak okunmayan dört geçici dosya bildirdi. Bunlar ilk commit kapsamına alınmaz. Çalışma ağacı ve yayın paketinin metin taramasında olası anahtar eşleşmesi çıkmadı. Tarama, arşivlerin içini veya ikili dosyalardaki verileri ayrıştırmadı.
- Yerel yedeğin içerik listesi ve SHA‑256 özeti doğrulandı. Windows erişim kontrolünde yedek klasöründe ve iki dosyasında mevcut kullanıcı dışında erişim kuralı görülmedi. Yedek, site kökünün dışındadır.
- Derleme 65 dosya üretti. 179 yerel sayfa ve katalog bağlantısı ile özel dosya dışlamaları doğrulandı. Ziyaretçi erişimi onayı eksikken ve sunucu anahtarı tarayıcı değişkenine girildiğinde deneme derlemesi durdu.
- Mevcut üyelik regresyon testi Chrome’da geçti. Uzak Netlify yanıt başlıkları ve ziyaretçi erişimi ilk onaylı özel dağıtımda test edilecek.
