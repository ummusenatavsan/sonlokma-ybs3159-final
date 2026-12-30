"""
SonLokma Paket Asistanı - Aşama 3 Dayanıklılık ve Hata Yönetimi Testleri
Kota (HTTP 429) taklidi, yeniden deneme mekanizması, önbellek ve bayat istek koruması.
"""

import sys
import os
import time
import unittest
from unittest.mock import patch, MagicMock

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "src")))

from models import SAMPLE_PACKAGES
from gemini_service import call_gemini_api
from app import SonLokmaApp


class TestResilienceAndErrorHandling(unittest.TestCase):

    @patch("requests.post")
    def test_429_quota_retry_succeeds(self, mock_post):
        """
        429 Taklit Testi 1:
        İlk çağrıda HTTP 429 kota hatası döner.
        Sistem kısa bekleme ile 1 kez tekrar dener ve 2. denemede 200 dönerse başarıyla tamamlanır.
        """
        mock_429 = MagicMock()
        mock_429.status_code = 429

        mock_200 = MagicMock()
        mock_200.status_code = 200
        mock_200.json.return_value = {
            "candidates": [{
                "content": {
                    "parts": [{
                        "text": '{"onerilen_paket": "Akşam Kafe Sandviç Paketi", "gerekce": "Ayran tercihiniz için en uygun paket.", "teslim_bilgisi": "18:30 - 19:15"}'
                    }]
                }
            }]
        }

        # Sırasıyla: 1. çağrı 429, 2. çağrı 200
        mock_post.side_effect = [mock_429, mock_200]

        eligible = [SAMPLE_PACKAGES[6], SAMPLE_PACKAGES[7]]  # Fırın ve Kafe
        start_time = time.time()
        success, result, err = call_gemini_api(
            eligible_packages=eligible,
            budget=90.0,
            selected_time="18:45",
            user_preference="Yanında ayran olsun",
            api_key="mock_key",
            retry_delay_seconds=0.1  # Test hızlandırmak için 0.1 sn
        )
        elapsed = time.time() - start_time

        # 2 kez post yapılmış olmalı (1 asıl + 1 tekrar)
        self.assertEqual(mock_post.call_count, 2)
        self.assertTrue(success)
        self.assertEqual(result["onerilen_paket"], "Akşam Kafe Sandviç Paketi")
        self.assertGreaterEqual(elapsed, 0.08)
        print("[PASS] 429 Taklit Testi 1: İlk istek 429 dönünce otomatik yeniden denendi ve 2. denemede başarı sağlandı.")

    @patch("requests.post")
    def test_429_quota_retry_fails_cleanly(self, mock_post):
        """
        429 Taklit Testi 2:
        Hem ilk çağrıda hem de yeniden denemede HTTP 429 döner.
        Sistem kotayı zorlamayı bırakır, anlaşılır Türkçe hata mesajıyla örneğe düşer.
        """
        mock_429 = MagicMock()
        mock_429.status_code = 429
        mock_post.side_effect = [mock_429, mock_429]

        eligible = [SAMPLE_PACKAGES[0]]
        success, result, err = call_gemini_api(
            eligible_packages=eligible,
            budget=60.0,
            selected_time="09:00",
            user_preference="",
            api_key="mock_key",
            retry_delay_seconds=0.05
        )

        self.assertEqual(mock_post.call_count, 2)
        self.assertFalse(success)
        self.assertIn("kotası aşıldı (429", err)
        print("[PASS] 429 Taklit Testi 2: Kota hatası sürdüğünde 1 tekrarın ardından temizce fallback mesajı üretildi.")

    @patch("requests.post")
    def test_connection_error_and_timeout_handled(self, mock_post):
        """Ağ kopması ve zaman aşımı durumunda kullanıcıya dostça Türkçe mesaj döndürülür."""
        import requests

        # 1. ConnectionError
        mock_post.side_effect = requests.exceptions.ConnectionError("Bağlantı koptu")
        success, result, err = call_gemini_api(
            eligible_packages=[SAMPLE_PACKAGES[0]],
            budget=60.0,
            selected_time="09:00",
            user_preference="",
            api_key="mock_key"
        )
        self.assertFalse(success)
        self.assertIn("İnternet bağlantısı kesildi", err)

        # 2. Timeout
        mock_post.side_effect = requests.exceptions.Timeout("Zaman aşımı")
        success, result, err = call_gemini_api(
            eligible_packages=[SAMPLE_PACKAGES[0]],
            budget=60.0,
            selected_time="09:00",
            user_preference="",
            api_key="mock_key"
        )
        self.assertFalse(success)
        self.assertIn("zaman aşımına uğradı", err)
        print("[PASS] Ağ kopması ve zaman aşımı durumları panikletmeyen Türkçe mesajla yakalandı.")

    def test_caching_identical_inputs(self):
        """Aynı bütçe, saat ve tercihte API tekrar çağrılmaz; önbellekteki yanıt kullanılır."""
        app = SonLokmaApp()
        app.update()

        # Önbelleğe örnek başarılı yanıt koyalım
        cache_key = (90.0, "18:45", "içecekli olsun")
        mock_gemini_result = {
            "onerilen_paket": "Akşam Kafe Sandviç Paketi",
            "paket_icerigi": "1 sandviç ve 1 ayran",
            "fiyat": "90 TL",
            "gerekce": "Önbellekten gelen hızlı gerekçe.",
            "teslim_bilgisi": "18:30 - 19:15",
            "is_gemini": True
        }
        app._gemini_cache[cache_key] = mock_gemini_result

        # Uygulama girdilerini eşitleyelim
        app.budget_var.set("90")
        app.selected_time_var.set("18:45")
        app.preference_var.set("içecekli olsun")

        # Butona basalım
        with patch("gemini_service.call_gemini_api") as mock_api_call:
            app.ask_lokma_dostu()
            app.update()

            # API fonksiyonu ASLA çağrılmamalıdır (0 kez)
            self.assertEqual(mock_api_call.call_count, 0)
            app.after(1000, app.quit)
            app.mainloop()
            rec_text = app.res_rationale_lbl.cget("text")
            self.assertIn("Önbellekten gelen hızlı gerekçe", rec_text)
            self.assertEqual(app.mock_badge.cget("text"), "✨ Gemini Yanıtı")

        app.destroy()
        print("[PASS] Önbellekleme (Caching): Aynı girdilerde API'ye gitmeden anında son yanıt kullanıldı.")

    def test_stale_request_discarded_when_criteria_change(self):
        """Öğrenci yanıtı beklerken bütçe veya saat değiştirirse, eski yanıt ekrana basılmaz."""
        app = SonLokmaApp()
        app.update()

        # 1. Başlangıçta 90 TL ve 18:45
        app.budget_var.set("90")
        app.selected_time_var.set("18:45")
        initial_req_id = app._active_request_id

        # 2. Arka plan çağrısının sonucunu simüle edeceğimiz bir fonksiyon
        stale_result = {
            "onerilen_paket": "Akşam Kafe Sandviç Paketi",
            "paket_icerigi": "1 sandviç ve 1 ayran",
            "fiyat": "90 TL",
            "gerekce": "Bu eski istekten dönen yanıt.",
            "teslim_bilgisi": "18:30 - 19:15",
            "is_gemini": True
        }

        # Öğrenci istek sürerken saati '12:00' yaptı (kriter değişti!)
        app.selected_time_var.set("12:00")
        app.update()

        # Bu sırada arka plan thread'i tamamlandı ve initial_req_id ile callback çağırdı:
        app._on_gemini_response_received(
            request_id=initial_req_id,
            cache_key=(90.0, "18:45", ""),
            success=True,
            gemini_result=stale_result,
            err_msg="",
            eligible_packages=[],
            budget=90.0,
            selected_time="18:45",
            user_preference=""
        )
        app.update()

        # Ekranda eski Akşam Kafe Sandviç Paketi YER ALMAMALI; kriter değiştiği için temizlenmiş olmalı
        rec_text = app.res_rationale_lbl.cget("text")
        self.assertNotIn("Bu eski istekten dönen yanıt", rec_text)
        self.assertFalse(app.result_panel.winfo_manager())
        # Buton kilitli kalmamış, tekrar aktif olmalı
        self.assertEqual(app.ask_btn.cget("state"), "normal")

        app.destroy()
        print("[PASS] Bayat İstek Koruması (Stale Protection): Kriter değiştiğinde eski yanıt ekrana yazılmadı.")

    def test_button_reenabled_on_error(self):
        """Hata durumunda da butonun tekrar 'normal' duruma geldiğini doğrula."""
        app = SonLokmaApp()
        app.update()

        req_id = app._active_request_id
        # Hata callback'i simüle edelim
        app._on_gemini_response_received(
            request_id=req_id,
            cache_key=(90.0, "18:45", ""),
            success=False,
            gemini_result={},
            err_msg="Kota aşıldı",
            eligible_packages=[SAMPLE_PACKAGES[0]],
            budget=60.0,
            selected_time="09:00",
            user_preference=""
        )
        app.update()

        self.assertEqual(app.ask_btn.cget("state"), "normal")
        self.assertEqual(app.ask_btn.cget("text"), "✅ Öneri Hazırlandı!")
        self.assertEqual(app.mock_badge.cget("text"), "⚡ Örnek Yanıt")

        app.destroy()
        print("[PASS] Düğme Kilidi Çözümü: Hata sonrasında buton yeniden tıklanabilir duruma geldi.")


if __name__ == "__main__":
    unittest.main()
