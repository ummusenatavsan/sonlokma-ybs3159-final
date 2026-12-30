"""
SonLokma Paket Asistanı - Filtreleme Motoru
Bütçe ve saat kurallarını matematiksel olarak hesaplayan çekirdek kod.
Yapay zeka çağrısına gerek kalmadan kesin uygunluğu belirler.
"""

from typing import List, Tuple, Dict
from models import Package


def parse_time_to_minutes(time_str: str) -> int:
    """
    '18:30' veya '18.30' formatındaki saat dizgisini
    gece yarısından itibaren geçen dakika cinsine çevirir.
    Örnek: '18:30' -> 18 * 60 + 30 = 1110 dakika.
    """
    if not time_str:
        return -1
    
    # Hem nokta hem iki nokta ayracını destekleyelim
    cleaned = time_str.strip().replace(".", ":")
    parts = cleaned.split(":")
    if len(parts) != 2:
        return -1
    
    try:
        hours = int(parts[0])
        minutes = int(parts[1])
        if 0 <= hours <= 23 and 0 <= minutes <= 59:
            return hours * 60 + minutes
        return -1
    except ValueError:
        return -1


def check_package_eligibility(package: Package, budget: float, selected_time: str) -> Tuple[bool, str]:
    """
    Paketin öğrencinin girdiği bütçe ve saate uygun olup olmadığını denetler.
    
    Kurallar:
    1. Paket fiyatı bütçeyi aşmamalı (fiyat <= bütçe).
    2. Seçilen teslim saati paketin teslim aralığında olmalı (başlangıç <= saat <= bitiş).
    
    Dönüş:
    (True, "Uygun") veya (False, "Uymama gerekçesi")
    """
    # 1. Bütçe kontrolü
    if package.price > budget:
        fark = package.price - budget
        return False, f"Bütçeyi {fark:.0f} TL aşıyor (Fiyat: {package.price:.0f} TL)"
    
    # 2. Saat kontrolü
    selected_min = parse_time_to_minutes(selected_time)
    start_min = parse_time_to_minutes(package.start_time)
    end_min = parse_time_to_minutes(package.end_time)
    
    if selected_min == -1:
        return False, "Geçersiz teslim saati"
    
    if selected_min < start_min or selected_min > end_min:
        return False, f"Teslim aralığı dışı ({package.start_time} - {package.end_time})"
    
    return True, "Şartlara Uygun"


def filter_packages(packages: List[Package], budget: float, selected_time: str) -> Tuple[List[Package], Dict[str, str]]:
    """
    Tüm paketleri tarar; uygun olanları ve uymayanların gerekçelerini döner.
    """
    eligible: List[Package] = []
    reasons: Dict[str, str] = {}
    
    for pkg in packages:
        is_ok, reason = check_package_eligibility(pkg, budget, selected_time)
        reasons[pkg.id] = reason
        if is_ok:
            eligible.append(pkg)
            
    return eligible, reasons
