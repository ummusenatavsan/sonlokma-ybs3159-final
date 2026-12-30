# Aşama 19C · Standart rezervasyon testi

P001 Rustik Lokma formunda paket hakkı isteği, 5180 önizleme filtresinin izin listesinde yer almayan package_rights_v1 çağrısında kesiliyordu. Salt okunur RPC izin listesine eklendi. RPC ve 042400 izole rezervasyonu aynı günlük, haftalık ve işletme kota hesabını kullanır. İzole form kişisel kota yanıtı, geçerli teslim zamanı ve hesaplanabilir tutar olmadan gönderime açılmaz. Her test rezervasyonu bir paketle sınırlıdır.

**PASS** · Mevcut test oturumunda paket hakkı geldi. P001, 1 adet ve 30 Aralık 15.08 seçimiyle işletmede ödenecek tutar 75,00 TL göründü ve Rezervasyon Oluştur etkinleşti. Form gönderilmedi. Uzak SQL, hesaplar, belge doğrulama kuralları ve normal öğrenci kotaları değişmedi.

**Bekliyor** · Rezervasyonun kullanıcı tarafından oluşturulması ve CRM yansımasının doğrulanması.

## Kapanış

Proje sahibinin bildirimiyle standart ve askıda rezervasyonların web üzerinden oluşturulup Supabase aracılığıyla CRM’e yansıdığı kabul edildi. Askıda FA7064AB için 0 TL kayıt daha önce salt okunur olarak ayrıca doğrulandı. Standart rezervasyonun numarası ve yeni bir bağımsız uzak sorgu bu aşamada kayda alınmadı.

Proje sahibinin kararıyla kalan uçtan uca testler yapılmadı. Bunlar işletme koduyla teslim, hatalı kod ve eşzamanlı teslim denemesi, işletmede ödeme simülasyonu sonrası komisyon ve işletme payı, yeni rozet eşiği, gönüllüden yeni katkı ve üç rolle tam tarayıcı turudur. Yerel 19B testleri ayrı raporlanmıştır. Mevcut kayıtlar korunarak Aşama 20’ye geçildi.
