"""
SonLokma Paket Asistanı - Aşama 2 Gemini Entegrasyon Testleri
API anahtarı yönetimi, CO-STAR talimatı ve kod düzeyinde halüsinasyon koruması testleri.
"""

import sys
import os
import unittest
from unittest.mock import patch, MagicMock

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "src")))

from models import SAMPLE_PACKAGES, Package
from config_manager import load_api_key, save_api_key, get_config_path
from gemini_service import get_system_instruction, build_user_prompt, call_gemini_api


class TestGeminiIntegration(unittest.TestCase):

    def test_costar_system_instruction_loaded(self):
        """CO-STAR Sistem talimatının prompts dosyasından eksiksiz okunduğunu doğrula."""
        instruction = get_system_instruction()
        self.assertIn("# CONTEXT", instruction)
        self.assertIn("Lokma Dostu", instruction)
        self.assertIn("# OBJECTIVE", instruction)
        self.assertIn("# STYLE", instruction)
        self.assertIn("# TONE", instruction)
        self.assertIn("# AUDIENCE", instruction)
        self.assertIn("# RESPONSE", instruction)
        self.assertIn("onerilen_paket", instruction)
        print("[PASS] CO-STAR Sistem talimatı başarıyla doğrulandı.")

    def test_user_prompt_contains_only_eligible_packages(self):
        """Kullanıcı isteminin yalnızca uygun paketleri içerdiğini doğrula."""
        # Yalnızca 1 paketi uygun listeye verelim
        eligible = [SAMPLE_PACKAGES[0]]  # Sabah Fırın Paketi
        prompt = build_user_prompt(eligible, budget=60.0, selected_time="09:00", user_preference="Çıtır olsun")
        self.assertIn("Sabah Fırın Paketi", prompt)
        self.assertNotIn("Restoran Sıcak Makarna Paketi", prompt)
        self.assertIn("60 TL", prompt)
        self.assertIn("Çıtır olsun", prompt)
        print("[PASS] Kullanıcı istemi yalnızca uygun paketleri içeriyor.")

    def test_config_manager_save_and_load(self):
        """API anahtarı kaydetme ve okuma testini yap (izole geçici dosya ile)."""
        import tempfile
        with tempfile.TemporaryDirectory() as tmp_dir:
            temp_config = os.path.join(tmp_dir, "config.json")
            test_key = "AIzaSyTestKey123456789"
            saved, err = save_api_key(test_key, custom_path=temp_config)
            self.assertTrue(saved)
            self.assertEqual(err, "")
            loaded = load_api_key(custom_path=temp_config)
            self.assertEqual(loaded, test_key)
        print("[PASS] Yerel config.json anahtar yönetimi doğrulandı.")

    @patch("requests.post")
    def test_gemini_hallucination_rejected(self, mock_post):
        """Model listede olmayan bir paket uydurursa kodun bunu reddettiğini doğrula."""
        mock_response = MagicMock()
        mock_response.status_code = 200
        # Model 'Pizza paketi' diye uydurma bir şey döndürsün
        mock_response.json.return_value = {
            "candidates": [{
                "content": {
                    "parts": [{
                        "text": '{"onerilen_paket": "Pizza paketi", "gerekce": "Lezzetli bir dilim.", "teslim_bilgisi": "Hemen al."}'
                    }]
                }
            }]
        }
        mock_post.return_value = mock_response

        eligible = [SAMPLE_PACKAGES[0]]  # Sabah Fırın Paketi
        success, result, err = call_gemini_api(
            eligible_packages=eligible,
            budget=60.0,
            selected_time="09:00",
            user_preference="",
            api_key="valid_fake_key"
        )

        # Uydurma paket listede olmadığı için reddedilmeli!
        self.assertFalse(success)
        self.assertIn("uygun listede yer almayan", err)
        print("[PASS] Kod düzeyinde halüsinasyon kalkanı doğrulandı (uydurma paket reddedildi).")

    @patch("requests.post")
    def test_gemini_valid_recommendation_grounded(self, mock_post):
        """Model uygun listeden paket seçtiğinde verilerin uygulamadan alındığını doğrula."""
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {
            "candidates": [{
                "content": {
                    "parts": [{
                        "text": '{"onerilen_paket": "Sabah Fırın Paketi", "gerekce": "Bütçenize tam uygun ve doyurucu.", "teslim_bilgisi": "08:00 - 10:30"}'
                    }]
                }
            }]
        }
        mock_post.return_value = mock_response

        eligible = [SAMPLE_PACKAGES[0]]
        success, result, err = call_gemini_api(
            eligible_packages=eligible,
            budget=60.0,
            selected_time="09:00",
            user_preference="",
            api_key="valid_fake_key"
        )

        self.assertTrue(success)
        self.assertEqual(result["onerilen_paket"], "Sabah Fırın Paketi")
        # Fiyat ve içerik modelden değil, UYGULAMANIN KENDİ PAKET NESNESİNDEN gelir:
        self.assertEqual(result["fiyat"], "50 TL")
        self.assertEqual(result["paket_icerigi"], "1 çıtır simit ve 1 peynirli poğaça")
        self.assertTrue(result["is_gemini"])
        print("[PASS] Canlı Gemini önerisi ve yerel veri eşleştirmesi doğrulandı.")


if __name__ == "__main__":
    unittest.main()
