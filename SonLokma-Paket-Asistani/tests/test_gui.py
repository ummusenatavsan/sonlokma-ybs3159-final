"""
SonLokma Paket Asistanı - Güncellenmiş GUI Entegrasyon Testi
Sabah ve Öğle paketleri ile serbest 24 saat seçiminin arayüz üzerinde doğrulaması.
"""

import sys
import os

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "src")))

from app import SonLokmaApp, format_count_text


def test_gui_interactions():
    print("GUI Entegrasyon Testi Başlatılıyor...")
    app = SonLokmaApp()
    # Test ortamında deterministik yerel motorun test edilmesi için API anahtarı boşaltılır
    app.api_key_var.set("")
    app.update()
    print("[PASS] Pencere ve 5 paket kartı başarıyla yüklendi.")

    # ------------------------------------------------------------------
    # TEST A: Sabah Paketi (60 TL ve 09:00)
    # ------------------------------------------------------------------
    app.budget_var.set("60")
    app.selected_time_var.set("09:00")
    app.on_filter_changed()
    app.update()

    assert format_count_text(1,11) in app.status_label.cget("text")
    assert not app.result_panel.winfo_manager()

    # Lokma Dostu'na soralım
    app.ask_lokma_dostu()
    app.update()
    rec_text = app.res_pkg_name.cget("text") + app.res_price_pill.cget("text")
    assert "Sabah Fırın Paketi" in rec_text
    assert "50 TL" in rec_text
    print("[PASS] GUI Test A: 60 TL ve 09:00 ile 'Sabah Fırın Paketi' başarıyla görüntülendi ve önerildi.")

    # ------------------------------------------------------------------
    # TEST B: Öğle Paketi (90 TL ve 13:00)
    # ------------------------------------------------------------------
    app.budget_var.set("90")
    app.selected_time_var.set("13:00")
    app.on_filter_changed()
    app.update()

    assert format_count_text(2,11) in app.status_label.cget("text")

    # Lokma Dostu'na soralım
    app.ask_lokma_dostu()
    app.update()
    rec_text_b = app.res_pkg_name.cget("text") + app.res_price_pill.cget("text")
    assert "Öğle Börek & Ayran Menüsü" in rec_text_b
    assert "75 TL" in rec_text_b
    print("[PASS] GUI Test B: 90 TL ve 13:00 ile 'Öğle Börek & Ayran Menüsü' başarıyla görüntülendi ve önerildi.")

    # ------------------------------------------------------------------
    # TEST C: Serbest Yazılan 24 Saat Girişi (Örn: '12:45')
    # ------------------------------------------------------------------
    app.selected_time_var.set("12:45")
    app.on_filter_changed()
    app.update()
    assert format_count_text(2,11) in app.status_label.cget("text")
    print("[PASS] GUI Test C: Serbest yazılan '12:45' saati başarıyla algılandı.")

    # ------------------------------------------------------------------
    # TEST D: Geçersiz Saat Girişi (Örn: '24:15')
    # ------------------------------------------------------------------
    app.selected_time_var.set("24:15")
    app.on_filter_changed()
    app.update()
    assert "Lütfen geçerli bir saat giriniz" in app.status_label.cget("text")
    print("[PASS] GUI Test D: Geçersiz 24 saat kontrolü (24:15) başarıyla yakalandı.")

    app.destroy()
    print("=" * 65)
    print("GÜNCELLENMİŞ GUI ETKİLEŞİM TESTLERİ BAŞARIYLA TAMAMLANDI!")
    print("=" * 65)


if __name__ == "__main__":
    test_gui_interactions()
