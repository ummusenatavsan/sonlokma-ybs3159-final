# Kurulum ve yayınlama kılavuzu

## Teslimde kullanılan yayınlar

| Bileşen | Yayındaki hedef |
| --- | --- |
| Web | [sonlokma-sunum.netlify.app](https://sonlokma-sunum.netlify.app) · Netlify Free, Private |
| CRM | [sonlokma-crm.onrender.com](https://sonlokma-crm.onrender.com) · Render Free, HTTPS |
| CRM kaynağı | [ipek-0/sonlokma](https://github.com/ipek-0/sonlokma) · Private, main |
| Veritabanı | Mevcut SonLokma-Sunum Supabase projesi |

Netlify Production ve Deploy Preview Private. Kullanıcı Netlify üzerinden yetkili olmalıdır. Yayın yalnız katalog ve görselleri sunar. Hesap, rezervasyon, katkı, belge ve iletişim yazmaları kapalıdır. CRM’de veriler personel yetkileriyle korunur. Netlify erişim ayarı CRM adresini kapsamaz.

## Yerel çalışma

Node.js 24 ile npm ci çalıştırın. Supabase olmadan README’deki yerel demo kurulumunu kullanın. Yetkili CRM Sunum bağlantısı için .env.example dosyasını .env.sunum.local olarak kopyalayın. CRM_DATA_MODE=supabase, CRM_SUPABASE_CONTRACT=sunum, CRM_ALLOW_REMOTE=true ve CRM_APP_ORIGIN=http://127.0.0.1:5174 değerlerini tanımlayın. Mevcut Supabase URL’sini ve publishable anahtarını yerel ortamda ayarlayın.

CRM Sunum komutu

```sh
npm run dev -- --mode sunum --host 127.0.0.1 --port 5174 --strictPort
```

Web kaynakları sonlokma-web-main klasöründedir. Önizleme veya build ayarlarına gerçek kişisel veri ya da özel test hesaplarını sürüm kontrolüne eklemeyin.

## Yetkili bakım için yayın adımları

1. Web için aynı Netlify projesinde Production ve Deploy Preview erişimlerini Private olarak koruyun. Manuel paket kökünde index.html ve güvenlik başlıklarını taşıyan _headers bulunur. Git tabanlı aday build, sonlokma-web-main altında node scripts/build-frontend.mjs --netlify komutuyla deployment klasörünü üretir. Node 24, Supabase proje referansı ve publishable anahtar kullanılır. Private erişim doğrulandıktan sonra SONLOKMA_PRIVATE_ACCESS_READY=true kullanılır.
2. CRM’in Private GitHub deposunda onaylanan main sürümünü kullanın. Render Dockerfile ile Node.js 24 derler ve server/start.mjs sürecini çalıştırır. CRM_DATA_MODE=supabase, CRM_SUPABASE_CONTRACT=sunum, CRM_ALLOW_REMOTE=true, SUPABASE_URL ve SUPABASE_PUBLISHABLE_KEY değerlerini Render ortamında tutun. Varsayılan HTTPS adresi Render’ın RENDER_EXTERNAL_URL değişkeninden alınır.
3. Yalnız yetkili bakım onayıyla dağıtıma geçin. Render Free ilk istekte açılmayı bekletebilir. Personel oturumları bellektedir ve süreç yeniden başlatıldığında yeniden giriş gerekir. Gerçek ödeme, OTP, e-posta, yeni veritabanı veya migration bu yayın adımlarının parçası değildir.

[Render yapılandırma ayrıntıları](crm-render-yayin.md) · [Final doğrulama kapsamı](asama-20-final-raporu.md)
