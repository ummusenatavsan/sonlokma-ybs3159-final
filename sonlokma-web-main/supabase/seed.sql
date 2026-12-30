-- SonLokma geliştirme örnekleri. İşletme veya ürün kaydı doğrulaması sayılmaz.
-- Temsili harita konumu, puan, teslim saati, stok ve kullanıcı bilgisi eklenmez.
insert into public.categories (slug, name)
values
  ('firin', 'Fırın Paketleri'),
  ('ogun', 'Öğün Paketleri'),
  ('tatli', 'Tatlı Paketleri')
on conflict (slug) do nothing;

insert into public.business_profiles (fixture_code, name, category_id, is_demo)
select source.code, source.name, category.id, true
from (values
  ('B001', 'KÖRFEZ ARTİZAN FIRIN', 'firin'),
  ('B002', 'TRAKYA BÖREK VE PİDE SALONU', 'firin'),
  ('B003', 'MARMARA TAŞ FIRIN', 'firin'),
  ('B004', 'EGE ESİNTİSİ MEZE EVİ', 'ogun'),
  ('B005', 'BANDIRMA SOFRA EV YEMEKLERİ', 'ogun'),
  ('B006', 'FİTBİTE KITCHEN BANDIRMA', 'ogun'),
  ('B007', 'CAMPUS CORNER BITE', 'ogun'),
  ('B008', 'ROAST AND BITE BANDIRMA', 'tatli'),
  ('B009', 'TARİHİ BANDIRMA TATLICISI', 'tatli'),
  ('B010', 'ONYEDİ EYLÜL PASTANESİ', 'tatli'),
  ('B011', 'LİMAN COFFEE', 'tatli')
) as source(code, name, category_slug)
join public.categories category on category.slug = source.category_slug
on conflict (fixture_code) do nothing;

insert into public.products (
  fixture_code, business_id, category_id, name, short_description, description,
  ingredients, unit_price_kurus, image_path, image_alt, allergen_note, is_demo
)
select source.code, business.id, category.id, source.name, source.short_description,
  source.description, source.ingredients, source.price, source.image_path,
  source.image_alt, source.allergen_note, true
from (values
  ('P001', 'B001', 'firin', 'Rustik Lokma', 'Geleneksel ekmek çeşitleri ve çıtır grissinilerle hazırlanan fırın paketi.', 'Bu pakette rustik ekmek, zeytinli ekmek ve grissini yer alır. Paket içeriği işletmenin gün sonunda ayırdığı ürünlere göre değişebilir.', array['Rustik ekmek', 'zeytinli ekmek', 'grissini']::text[], 7500, 'assets/image/urunler/01-artisan-ekmek-paketi.webp', 'Rustik ekmek, zeytinli ekmek ve grissini içeren temsili SonLokma kutusu.', 'Alerjen bilgisi işletme tarafından doğrulanmalıdır.'),
  ('P002', 'B002', 'firin', 'Çıtır Lokma', 'Kat kat börekler ve tuzlu hamur işlerinin lezzetli buluşması.', 'Bu pakette ispanaklı börek ve kapalı hamur işi yer alır. Paket içeriği işletmenin gün sonunda ayırdığı ürünlere göre değişebilir.', array['Ispanaklı börek', 'kapalı hamur işi']::text[], 7000, 'assets/image/urunler/03-ispanakli-borek-paketi.webp', 'Ispanaklı börek ve kapalı hamur işi içeren temsili SonLokma kutusu.', 'Alerjen bilgisi işletme tarafından doğrulanmalıdır.'),
  ('P003', 'B003', 'firin', 'Kahvaltı Lokması', 'Simit, poğaça ve açmanın bir araya geldiği klasik fırın lezzetleri.', 'Bu pakette susamlı simit, poğaça ve açma yer alır. Paket içeriği işletmenin gün sonunda ayırdığı ürünlere göre değişebilir.', array['Susamlı simit', 'poğaça', 'açma']::text[], 6500, 'assets/image/urunler/09-kahvaltilik-firin-paketi.webp', 'Susamlı simit, poğaça ve açma içeren temsili SonLokma kutusu.', 'Alerjen bilgisi işletme tarafından doğrulanmalıdır.'),
  ('P004', 'B004', 'ogun', 'Anadolu Lokması', 'Geleneksel mezelerin ve Anadolu mutfağının sevilen lezzetlerinin bir araya geldiği paket.', 'Bu pakette humus, yoğurtlu meze, yaprak sarma ve mercimek köftesi yer alır. Paket içeriği işletmenin gün sonunda ayırdığı ürünlere göre değişebilir.', array['Humus', 'yoğurtlu meze', 'yaprak sarma', 'mercimek köftesi']::text[], 8500, 'assets/image/urunler/02-meze-paketi.webp', 'Humus, yoğurtlu meze, yaprak sarma ve mercimek köftesi içeren temsili SonLokma kutusu.', 'Alerjen bilgisi işletme tarafından doğrulanmalıdır.'),
  ('P005', 'B005', 'ogun', 'Ev Lokması', 'Ana yemek, pilav ve çorbayı bir araya getiren ev yemeği tadında bir öğün paketi.', 'Bu pakette tavuklu sebze yemeği, pirinç pilavı ve çorba yer alır. Paket içeriği işletmenin gün sonunda ayırdığı ürünlere göre değişebilir.', array['Tavuklu sebze yemeği', 'pirinç pilavı', 'çorba']::text[], 11000, 'assets/image/urunler/06-tavuk-pilav-corba-paketi.webp', 'Tavuklu sebze yemeği, pirinç pilavı ve çorba içeren temsili SonLokma kutusu.', 'Alerjen bilgisi işletme tarafından doğrulanmalıdır.'),
  ('P006', 'B006', 'ogun', 'Izgara Lokması', 'Izgara tavuk, renkli salata ve lavaşın bir araya geldiği öğün seçeneği.', 'Bu pakette izgara tavuk, karışık salata, lavaş ve sos yer alır. Paket içeriği işletmenin gün sonunda ayırdığı ürünlere göre değişebilir.', array['Izgara tavuk', 'karışık salata', 'lavaş', 'sos']::text[], 10500, 'assets/image/urunler/08-izgara-tavuk-salata-paketi.webp', 'Izgara tavuk, karışık salata, lavaş ve sos içeren temsili SonLokma kutusu.', 'Alerjen bilgisi işletme tarafından doğrulanmalıdır.'),
  ('P010', 'B007', 'ogun', 'Kampüs Lokması', 'Sandviç ve kurabiyenin bir araya geldiği kampüste keyifli bir mola seçeneği.', 'Bu pakette peynirli ve sebzeli sandviç ve yulaflı kurabiye yer alır. Paket içeriği işletmenin gün sonunda ayırdığı ürünlere göre değişebilir.', array['Peynirli ve sebzeli sandviç', 'yulaflı kurabiye']::text[], 8000, 'assets/image/urunler/05-sandvic-kurabiye-paketi.webp', 'Peynirli ve sebzeli sandviç ve yulaflı kurabiye içeren temsili SonLokma kutusu.', 'Alerjen bilgisi işletme tarafından doğrulanmalıdır.'),
  ('P007', 'B008', 'tatli', 'Mutlu Lokma', 'Kat kat kruvasanlar ve kremalı kekle tatlanan keyifli bir mola paketi.', 'Bu pakette kruvasan ve kremalı cevizli kek yer alır. Paket içeriği işletmenin gün sonunda ayırdığı ürünlere göre değişebilir.', array['Kruvasan', 'kremalı cevizli kek']::text[], 8500, 'assets/image/urunler/04-kruvasan-kek-paketi.webp', 'Kruvasan ve kremalı cevizli kek içeren temsili SonLokma kutusu.', 'Alerjen bilgisi işletme tarafından doğrulanmalıdır.'),
  ('P008', 'B009', 'tatli', 'Geleneksel Tatlı Lokma', 'Fırın sütlaç ve baklavayla geleneksel tatlıların bir araya geldiği paket.', 'Bu pakette fırın sütlaç ve baklava yer alır. Paket içeriği işletmenin gün sonunda ayırdığı ürünlere göre değişebilir.', array['Fırın sütlaç', 'baklava']::text[], 9000, 'assets/image/urunler/07-sutlac-baklava-paketi.webp', 'Fırın sütlaç ve baklava içeren temsili SonLokma kutusu.', 'Alerjen bilgisi işletme tarafından doğrulanmalıdır.'),
  ('P009', 'B010', 'tatli', 'Tatlı Sürpriz', 'Çikolatalı pasta, ekler ve kurabiyelerle hazırlanan renkli pastane paketi.', 'Bu pakette çikolatalı pasta, ekler, reçelli kurabiye ve karışık kurabiyeler yer alır. Paket içeriği işletmenin gün sonunda ayırdığı ürünlere göre değişebilir.', array['Çikolatalı pasta', 'ekler', 'reçelli kurabiye', 'karışık kurabiyeler']::text[], 9500, 'assets/image/urunler/10-karisik-tatli-paketi.webp', 'Çikolatalı pasta, ekler, reçelli kurabiye ve karışık kurabiyeler içeren temsili SonLokma kutusu.', 'Alerjen bilgisi işletme tarafından doğrulanmalıdır.'),
  ('P011', 'B011', 'tatli', 'Basque Cheesecake ve Fındıklı Brownie', 'Basque cheesecake ve fındıklı brownie ile hazırlanan tatlı paketi.', 'Bu pakette basque cheesecake ve fındıklı brownie yer alır. Paket içeriği işletmenin gün sonunda ayırdığı ürünlere göre değişebilir.', array['Basque cheesecake', 'fındıklı brownie']::text[], 10000, 'assets/image/urunler/11-cheesecake-findikli-brownie.webp', 'Basque cheesecake ve fındıklı brownie içeren temsili SonLokma kutusu.', 'Alerjen bilgisi işletme tarafından doğrulanmalıdır.')
) as source(code, business_code, category_slug, name, short_description, description,
  ingredients, price, image_path, image_alt, allergen_note)
join public.business_profiles business on business.fixture_code = source.business_code and business.is_demo
join public.categories category on category.slug = source.category_slug
on conflict (fixture_code) do nothing;

-- Kaynak metin olduğu gibi korunur. Olası alerjenler teyit edilmiş tarif bilgisi değildir.
insert into public.product_allergens (product_id, label, disclosure_status)
select product.id, source.label, 'possible'
from (values
  ('P001', 'Buğday (gluten); tarife göre susam, süt'),
  ('P002', 'Buğday (gluten), süt, yumurta'),
  ('P003', 'Buğday (gluten), susam, süt, yumurta'),
  ('P004', 'Susam, süt, bulgur (buğday/gluten)'),
  ('P005', 'Tarife göre gluten, süt, kereviz'),
  ('P006', 'Gluten; tarife göre süt, yumurta, hardal'),
  ('P010', 'Gluten, süt; tarife göre yumurta, sert kabuklu yemişler'),
  ('P007', 'Buğday (gluten), süt, yumurta, sert kabuklu yemişler'),
  ('P008', 'Süt, buğday (gluten), sert kabuklu yemişler; tarife göre yumurta'),
  ('P009', 'Buğday (gluten), süt, yumurta, sert kabuklu yemişler; tarife göre soya'),
  ('P011', 'Fındık, süt, yumurta, buğday (gluten); diğer içerikler ve çapraz temas doğrulanmalıdır')
) as source(code, label)
join public.products product on product.fixture_code = source.code and product.is_demo
on conflict (product_id, label) do nothing;
