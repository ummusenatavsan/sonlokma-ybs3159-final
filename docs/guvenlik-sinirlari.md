# Demo güvenlik sınırları

Demo API Vite geliştirme sürecinde loopback Host ve bağlantı adresiyle sınırlandırılır. Statik build ve preview demo servisini içermez. Genişletilmiş veri, demo hesap ve denetim dosyaları Vite dosya sunumundan hariç tutulur. Demo üretim güvenliği, kurumsal kimlik, parola kurtarma veya veritabanı oturum kalıcılığı sağlamaz.

Üretim geçişinde HTTPS, Secure çerez, gerçek kimlik ve kurtarma yaşam döngüsü, dağıtık deneme limiti, kalıcı oturum iptali ve denetim koruması tamamlanmalıdır. Kayıt sahibi ve görev kapsamı, kolon projeksiyonları, eylem politikaları ve veri tabanı RLS bağımsız doğrulanmalıdır. Kampanya, vaka yazma, onay ve dışa aktarım işlemleri ayrı yetki ve durum kontrolleriyle devreye alınır. Canlı Supabase, OTP, ödeme, e-posta ve migration çalıştırılmadı.

