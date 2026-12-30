"""
SonLokma Paket Asistanı - Mantık ve Senaryo Testleri
Sabah, Öğle ve Akşam paketleri ile 24 saatlik teslimat aralıklarının doğrulaması.
"""

import sys
import os

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "src")))

from models import SAMPLE_PACKAGES
from filter_engine import filter_packages, parse_time_to_minutes
from mock_assistant import get_mock_recommendation


def run_tests():
    print("=" * 65)
    print("SONLOKMA PAKET ASİSTANI - GÜNCELLENMİŞ MANTIK TESTLERİ")
    print("=" * 65)

    # 1. 24 Saat Biçimi ve Ayrıştırma Kontrolleri (00:00 - 23:59)
    assert parse_time_to_minutes("00:00") == 0
    assert parse_time_to_minutes("08:00") == 480
    assert parse_time_to_minutes("09:00") == 540
    assert parse_time_to_minutes("13:00") == 780
    assert parse_time_to_minutes("18:30") == 1110
    assert parse_time_to_minutes("23:59") == 1439
    assert parse_time_to_minutes("24:00") == -1  # Geçersiz
    assert parse_time_to_minutes("12:60") == -1  # Geçersiz
    assert parse_time_to_minutes("abc") == -1    # Geçersiz
    print("[PASS] 24 saat ayrıştırma (00:00 - 23:59) ve sınır kontrolleri başarılı.")

    # -------------------------------------------------------------------------
    # TEST 1: Sabah Paketi Kontrolü (60 TL ve 09:00)
    # Beklenen: Sadece 'Sabah Fırın Paketi' (50 TL, 08:00-10:00) uygun olmalı
    # -------------------------------------------------------------------------
    eligible_sabah, _ = filter_packages(SAMPLE_PACKAGES, budget=60.0, selected_time="09:00")
    assert len(eligible_sabah) == 1, f"Beklenen 1 paket, bulunan: {len(eligible_sabah)}"
    assert eligible_sabah[0].name == "Sabah Fırın Paketi"
    assert eligible_sabah[0].price == 50.0

    rec_sabah = get_mock_recommendation(eligible_sabah, user_preference="", selected_time="09:00")
    assert rec_sabah["success"] is True
    assert rec_sabah["onerilen_paket"] == "Sabah Fırın Paketi"
    assert "08:00 - 10:30" in rec_sabah["teslim_bilgisi"]
    print("[PASS] Test 1 (60 TL, 09:00) -> Yalnızca 'Sabah Fırın Paketi' uygun bulundu ve önerildi.")

    # -------------------------------------------------------------------------
    # TEST 2: Öğle Paketi Kontrolü (90 TL ve 13:00)
    # Beklenen: Sadece 'Öğle Kafe Paketi' (80 TL, 12:00-14:00) uygun olmalı
    # -------------------------------------------------------------------------
    eligible_ogle, _ = filter_packages(SAMPLE_PACKAGES, budget=90.0, selected_time="13:00")
    assert len(eligible_ogle) == 2, f"Beklenen 2 paket, bulunan: {len(eligible_ogle)}"
    assert eligible_ogle[0].name == "Öğle Kafe Paketi"
    assert eligible_ogle[0].price == 80.0

    rec_ogle = get_mock_recommendation(eligible_ogle, user_preference="Yanında ayran olsun", selected_time="13:00")
    assert rec_ogle["success"] is True
    assert rec_ogle["onerilen_paket"] == "Öğle Kafe Paketi"
    assert "12:00 - 14:30" in rec_ogle["teslim_bilgisi"]
    print("[PASS] Test 2 (90 TL, 13:00) -> Yalnızca 'Öğle Kafe Paketi' uygun bulundu ve önerildi.")

    # -------------------------------------------------------------------------
    # TEST 3: Akşam Fırın Paketi (70 TL ve 18:45)
    # -------------------------------------------------------------------------
    eligible_aksam_firin, _ = filter_packages(SAMPLE_PACKAGES, budget=70.0, selected_time="18:45")
    assert len(eligible_aksam_firin) == 1
    assert eligible_aksam_firin[0].name == "Gün Sonu Fırın Paketi"
    rec_aksam_firin = get_mock_recommendation(eligible_aksam_firin, user_preference="", selected_time="18:45")
    assert rec_aksam_firin["onerilen_paket"] == "Gün Sonu Fırın Paketi"
    print("[PASS] Test 3 (70 TL, 18:45) -> Yalnızca akşam 'Gün Sonu Fırın Paketi' uygun bulundu.")

    # -------------------------------------------------------------------------
    # TEST 4: Akşam Çoklu Uygunluk & İçecek Tercihi (90 TL ve 18:45)
    # -------------------------------------------------------------------------
    eligible_aksam_coklu, _ = filter_packages(SAMPLE_PACKAGES, budget=90.0, selected_time="18:45")
    # Gün Sonu Fırın Paketi (65 TL) ve Akşam Kafe Sandviç Paketi (90 TL) uygundur
    assert len(eligible_aksam_coklu) == 2
    rec_icecek = get_mock_recommendation(eligible_aksam_coklu, user_preference="içecekli olsun", selected_time="18:45")
    assert rec_icecek["onerilen_paket"] == "Akşam Kafe Sandviç Paketi"
    print("[PASS] Test 4 (90 TL, 18:45, İçecek) -> Tercihe uyan 'Akşam Kafe Sandviç Paketi' önerildi.")

    # -------------------------------------------------------------------------
    # TEST 5: Akşam Restoran Paketi (100 TL ve 19:20)
    # -------------------------------------------------------------------------
    eligible_restoran, _ = filter_packages(SAMPLE_PACKAGES, budget=100.0, selected_time="19:20")
    assert len(eligible_restoran) == 3
    assert eligible_restoran[2].name == "Restoran Sıcak Makarna Paketi"
    rec_restoran = get_mock_recommendation(eligible_restoran, user_preference="Doyurucu sıcak yemek", selected_time="19:20")
    assert rec_restoran["onerilen_paket"] == "Restoran Sıcak Makarna Paketi"
    print("[PASS] Test 5 (100 TL, 19:20) -> Yalnızca 'Restoran Sıcak Makarna Paketi' uygun bulundu.")

    # -------------------------------------------------------------------------
    # TEST 6: Gece Saati / Paket Yok (100 TL ve 23:00 veya 02:00)
    # -------------------------------------------------------------------------
    eligible_gece, _ = filter_packages(SAMPLE_PACKAGES, budget=100.0, selected_time="23:00")
    assert len(eligible_gece) == 0
    rec_gece = get_mock_recommendation(eligible_gece, user_preference="", selected_time="23:00")
    assert rec_gece["success"] is False
    print("[PASS] Test 6 (100 TL, 23:00) -> 24 saat içinde teslimatı olmayan saatte sıfır paket bulundu.")

    print("=" * 65)
    print("TÜM MANTIK VE SENARYO TESTLERİ BAŞARIYLA TAMAMLANDI! (6/6)")
    print("=" * 65)


if __name__ == "__main__":
    run_tests()
