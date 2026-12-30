# RLS ve izin matrisi

| Yüzey | SELECT | INSERT | UPDATE | DELETE |
| --- | --- | --- | --- | --- |
| `crm` tabloları | anon ve authenticated kapalı | Kapalı | Kapalı | Kapalı |
| Destek RPC | ADMIN ve ataması geçerli SUPPORT | Tekil ve audit kayıtlı yanıt | Kapalı | Kapalı |
| Personel yönetimi RPC | Güncel personel kendi oturum özeti | Rol geçmişi, yalnız ADMIN | Başka bağlı hesabın rol ve durumu, yalnız ADMIN | Kapalı |
| Standart iptal RPC | Girdi bazlı kilitli terminal kontrolü | Durum ve audit olayı, yalnız ADMIN | Ödemesi olmayan ayrılmış standart rezervasyon | Kapalı |
| Genel Bakış projeksiyonu | Yalnız ADMIN ve sınırlı alanlar | Kapalı | Kapalı | Kapalı |
| Askıda tahsis | Özel fonksiyon, istemci erişimine kapalı | Atomik | Atomik | Kapalı |

RLS tüm CRM tablolarında etkin. Üstüne şema ve tablo grant'leri kapalı tutulur. Dış RPC'ler güvenilen fonksiyon sahipliği, sabit arama yolu, güncel `auth.uid()` ve kesin amaçlı SQL kullanır. Normal akışta service-role anahtarı kullanılmaz. Audit güncellemeleri ve silmeleri istemciye kapalıdır.

## Aşama 17A.1 kapsamı

| RPC | ADMIN | MARKETING | SUPPORT |
| --- | --- | --- | --- |
| `sonlokma_module_facts` | Modül bazında izinli kayıt | Yalnız kendi kampanya planları, kimliksiz katalog | Atandığı destek vakası ve bağlı kayıtlar, parasal alanlar hariç |
| `sonlokma_marketing_overview` | — | Sabit ay, küçük grup ve tümleyici baskılama | — |
| `sonlokma_campaign_operation` | Yetkili oluşturma, düzenleme, onay ve ret | Yalnız kendi taslağı, düzenleme ve onaya gönderme | — |
| `sonlokma_support_operation` | Şikâyet, telafi ve durum kararları | — | Yetkili vakada durum ve telafi önerisi |
| `sonlokma_publish_suspended` | Kanıtlı fiziksel birim yayını | — | — |

Anon ve PUBLIC için işlev çağrıları kapalıdır. Tablolara doğrudan izin eklenmedi. MARKETING esnek OLAP ve kişisel analitik için doğrudan proje kapsamı da reddedilir. [Modül matrisi](supabase-modul-baglanti-matrisi.md)
