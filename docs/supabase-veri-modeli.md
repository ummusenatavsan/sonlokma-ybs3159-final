# Supabase veri modeli

Mevcut `crm` şeması personel, öğrenci, gönüllü ve işletmeleri ayrı tutar. Reservasyon kalemi, olay, ödeme, hesaplanan pay ve gerçek transfer ayrı olgulardır. Pazarlama atıf ve destek kanıt tabloları, askıda fiziksel birim, tahsis ve ödeme bağları korunur.

Yeni yabancı anahtarlar personel ve öğrenci Auth kimliklerini bağlar. Her personelin en fazla bir güncel rolü vardır. Kullanıcıya açık erişim yalnız belirli `public.sonlokma_*` RPC'lerindedir. Operasyon ve audit kısıtları şemada kalır.

Geçmiş öğrenci analitiği için `student_analysis_observations`, öğrenciye, kural sürümüne ve varsa rozet kanıtına referans verir. Gözlem ve kayıt zamanı ayrıdır. RFM ve yaşam döngüsü bu gözlemler biriktiğinde kesime göre okunabilir. Kampanya, kanal ve atıf için mevcut olay, rıza ve atıf kayıtlarının birlikte projeksiyonu ayrı uygulama işidir.

Parasal işlem tutarları kuruş ve zamanlar timestamptz'dir. Uygulama dönemi İstanbul saatine göre işler. Yeni kayıtlarda kanıt zamanı zorunludur. Bilinmeyen geçmiş tarihler null kalabilir.
