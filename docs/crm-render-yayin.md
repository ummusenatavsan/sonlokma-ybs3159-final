# CRM Render yayını

Render Free Web Service, HTTPS ve tek Node.js 24 örneğiyle akademik gösterim için uygundur. Kullanılabilir ücretsiz süre aylık 750 örnek-saat olarak çalışma alanında paylaşılır. Hizmet 15 dakika boşta kalınca durur ve ilk istekte yaklaşık bir dakikada açılır. Yeniden başlatma personel oturumunu kapatabilir. Supabase verileri ve rezervasyonlar Render dosya sisteminde tutulmaz. Boşta durmayan Starter seçeneği aylık 7 USD’den başlar. Güncel koşullar için https://render.com/docs/free ve https://render.com/pricing adreslerine bakın.

## Dağıtım

1. Aday ZIP'i ayıklayın. İçeriğini yeni bir özel GitHub deposunun köküne yükleyin. Dockerfile, package.json, src, server ve assets aynı kökte bulunmalıdır. Dolu ortam dosyaları, yedekler ve test kimlikleri depoya eklenmez.
2. Render Dashboard’da New → Web Service seçin. GitHub hesabınızı bağlayıp bu depoyu ve dağıtım dalını seçin.
3. Runtime Docker, Instance Type Free, Root Directory boş, Dockerfile Path ./Dockerfile ve Auto-Deploy Off ayarlarını kullanın. Tek örnekle çalıştırın. Dockerfile derlemede npm ci ve npm run build, çalıştırmada node server/start.mjs kullanır. Yerelde Docker kurmak gerekmez.
4. Render Environment alanına yalnız aşağıdaki değerleri girin. Publishable anahtarı mevcut SonLokma-Sunum projesinden alın.
5. Deploy Web Service ilk dağıtımı hemen başlatır. Hazırlık bu düğmeden önce sona erer. Proje sahibi yayın onayını verdikten sonra düğmeye basılır.
6. Dağıtım tamamlanırsa Render’ın HTTPS adresinde giriş ekranını açın. Oturumsuz modül erişiminin girişe döndüğünü kontrol edin ve mevcut üç test personeliyle yalnız yetki kapsamlarına girildiğini doğrulayın. İlk açılışı sunumdan önce yapın.

| Değişken | Değer |
| --- | --- |
| CRM_DATA_MODE | supabase |
| CRM_SUPABASE_CONTRACT | sunum |
| CRM_ALLOW_REMOTE | true |
| SUPABASE_URL | https://noadlfacwtrboclbwtil.supabase.co |
| SUPABASE_PUBLISHABLE_KEY | Mevcut sb_publishable_ anahtarı |
| CRM_APP_ORIGIN | Varsayılan Render adresi için boş. Sunucu Render’ın RENDER_EXTERNAL_URL değerini kullanır. Özel alan adında tam HTTPS origin girilir. |

Dockerfile varsayılan olarak 0.0.0.0:8080 dinler ve Render’dan PORT gelirse onu kullanır. Docker Command alanı boş kalabilir. Yeni Render veritabanı veya disk gerekmiyor. Render public Web Service adresinde giriş sayfası erişilebilir, CRM verileri mevcut personel oturumu ve Supabase yetkileriyle korumalıdır. Netlify Private ayarı CRM adresine uygulanmaz. Render Free erişimi özel ağla sınırlayan Private Service ile aynı hizmet türü değildir.

Teslimde kullanılan canlı CRM https://sonlokma-crm.onrender.com ve özel kaynak deposu https://github.com/ipek-0/sonlokma adreslerindedir. İlk dağıtım adımları bakım referansıdır.
