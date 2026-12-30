"""
SonLokma Paket Asistanı - Veri Modelleri
Bandırma pilot senaryosuna uygun genişletilmiş gün sonu paket tanımları
(Sabah, Öğle, İkindi ve Akşam teslimatları + Alerjen şeffaflığı)
"""

from dataclasses import dataclass, field
from typing import List


@dataclass
class Package:
    """Tek bir gün sonu paketini temsil eden veri sınıfı."""
    id: str
    name: str             # Paket adı
    category: str         # Kategori (Fırın, Pastane, Kafe, Restoran)
    contents: str         # Paket içeriği
    price: float          # İndirimli gün sonu satış fiyatı (TL)
    start_time: str       # Teslim başlangıç saati (24 saat formatı, Örn: "08:00")
    end_time: str         # Teslim bitiş saati (24 saat formatı, Örn: "10:00")
    keywords: List[str] = field(default_factory=list)  # Tercih eşleştirme anahtar kelimeleri
    allergens: str = ""   # Zorunlu alerjen bilgilendirmesi


SAMPLE_PACKAGES: List[Package] = [
    Package(
        id="sabah-firin-01",
        name="Sabah Fırın Paketi",
        category="Fırın & Kahvaltılık",
        contents="1 çıtır simit ve 1 peynirli poğaça",
        price=50.0,
        start_time="08:00",
        end_time="10:30",
        keywords=["simit", "poğaça", "sabah", "kahvaltı", "unlu", "ekonomik", "peynirli"],
        allergens="Gluten, Susam, Süt ürünü"
    ),
    Package(
        id="sabah-kafe-02",
        name="Kampüs Kahvaltı Kutusu",
        category="Kafe & Kahvaltılık",
        contents="1 kaşarlı açma, 1 haşlanmış yumurta ve 1 çay",
        price=65.0,
        start_time="08:30",
        end_time="11:00",
        keywords=["açma", "yumurta", "çay", "içecek", "içecekli", "sabah", "kahvaltı"],
        allergens="Gluten, Süt ürünü, Yumurta"
    ),
    Package(
        id="ogle-kafe-01",
        name="Öğle Kafe Paketi",
        category="Kafe & Sandviç",
        contents="1 tavuklu soğuk sandviç ve 1 ayran",
        price=80.0,
        start_time="12:00",
        end_time="14:30",
        keywords=["sandviç", "ayran", "öğle", "öğlen", "içecek", "içecekli", "soğuk", "hafif"],
        allergens="Gluten, Süt ürünü, Hardal"
    ),
    Package(
        id="ogle-firin-02",
        name="Öğle Börek & Ayran Menüsü",
        category="Fırın & Unlu Mamuller",
        contents="1 porsiyon ıspanaklı kol böreği ve 1 ayran",
        price=75.0,
        start_time="12:00",
        end_time="14:30",
        keywords=["börek", "ıspanaklı", "ayran", "içecek", "içecekli", "öğle", "unlu"],
        allergens="Gluten, Süt ürünü, Yumurta"
    ),
    Package(
        id="ikindi-pastane-01",
        name="İkindi Tatlı Molası",
        category="Pastane & Tatlı",
        contents="2 dilim mozaik pasta ve 1 filtre kahve",
        price=85.0,
        start_time="15:00",
        end_time="17:30",
        keywords=["tatlı", "pasta", "mozaik", "kahve", "içecek", "içecekli", "ikindi", "çikolata"],
        allergens="Gluten, Süt ürünü, Yumurta, Fındık"
    ),
    Package(
        id="ikindi-firin-02",
        name="Çay Saati Tuzlu Paketi",
        category="Pastane & Fırın",
        contents="4 adet dereotlu kurabiye ve 2 adet mini pizza",
        price=60.0,
        start_time="15:30",
        end_time="18:00",
        keywords=["kurabiye", "tuzlu", "mini pizza", "atıştırmalık", "ikindi", "unlu"],
        allergens="Gluten, Süt ürünü, Yumurta"
    ),
    Package(
        id="firin-01",
        name="Gün Sonu Fırın Paketi",
        category="Fırın & Unlu Mamuller",
        contents="2 poğaça, 1 simit ve 1 sade açma",
        price=65.0,
        start_time="18:30",
        end_time="19:30",
        keywords=["poğaça", "simit", "açma", "hamur", "unlu", "ekonomik", "akşamüstü"],
        allergens="Gluten, Susam, Süt ürünü"
    ),
    Package(
        id="kafe-01",
        name="Akşam Kafe Sandviç Paketi",
        category="Kafe & Sandviç",
        contents="1 beyaz peynirli sandviç ve 1 ayran",
        price=90.0,
        start_time="18:30",
        end_time="19:45",
        keywords=["sandviç", "ayran", "içecek", "içecekli", "soğuk", "hafif", "akşam"],
        allergens="Gluten, Süt ürünü"
    ),
    Package(
        id="restoran-01",
        name="Restoran Sıcak Makarna Paketi",
        category="Restoran & Sıcak Yemek",
        contents="1 porsiyon domates soslu penne makarna",
        price=95.0,
        start_time="19:00",
        end_time="20:30",
        keywords=["makarna", "sıcak", "sıcak yemek", "yemek", "akşam", "doyurucu", "ana yemek"],
        allergens="Gluten, Süt ürünü"
    ),
    Package(
        id="restoran-02",
        name="Öğrenci Dostu Ev Yemeği Paketi",
        category="Restoran & Sıcak Yemek",
        contents="1 porsiyon tavuklu pilav ve 1 ayran",
        price=110.0,
        start_time="19:30",
        end_time="21:00",
        keywords=["pilav", "tavuk", "sıcak", "sıcak yemek", "yemek", "ayran", "içecek", "içecekli", "doyurucu"],
        allergens="Süt ürünü"
    ),
    Package(
        id="pastane-gece-02",
        name="Gece Kapanış Sürpriz Tatlı Kutusu",
        category="Pastane & Tatlı",
        contents="1 porsiyon sütlaç ve 2 adet ekler",
        price=70.0,
        start_time="20:00",
        end_time="21:30",
        keywords=["tatlı", "sütlaç", "ekler", "gece", "akşam", "sütlü"],
        allergens="Gluten, Süt ürünü, Yumurta"
    ),
]