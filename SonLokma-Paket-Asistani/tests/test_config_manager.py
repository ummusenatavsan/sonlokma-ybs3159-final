"""
SonLokma Paket Asistanı - Yapılandırma ve Anahtar Kalıcılık Testleri
%LOCALAPPDATA%\\SonLokma\\config.json yol bağımsızlığı, kalıcılık ve hata yönetimi testleri.
"""

import sys
import os
import unittest
import tempfile
import json
from unittest.mock import patch

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "src")))

from config_manager import get_config_dir, get_config_path, load_api_key, save_api_key


class TestConfigManager(unittest.TestCase):

    def test_localappdata_path_structure(self):
        """get_config_path'in LOCALAPPDATA altında 'SonLokma\\config.json' içerdiğini doğrula."""
        path = get_config_path()
        self.assertTrue(path.endswith(os.path.join("SonLokma", "config.json")))
        print(f"[PASS] Yapılandırma dosya yolu doğrulandı: ...\\SonLokma\\config.json")

    def test_save_and_load_persistence(self):
        """Farklı bir izole geçici dosyaya kaydedilen anahtarın eksiksiz geri okunduğunu doğrula."""
        with tempfile.TemporaryDirectory() as tmp_dir:
            temp_file = os.path.join(tmp_dir, "SonLokma", "config.json")
            sample_key = "TestPersistenceKey123"

            # 1. Kaydet
            success, err = save_api_key(sample_key, custom_path=temp_file)
            self.assertTrue(success)
            self.assertEqual(err, "")
            self.assertTrue(os.path.exists(temp_file))

            # 2. Yeniden Açılış Simülasyonu: Dosyadan tekrar oku
            loaded_key = load_api_key(custom_path=temp_file)
            self.assertEqual(loaded_key, sample_key)
            print("[PASS] Kaydetme ve yeniden açılışta otomatik yükleme doğrulandı.")

    def test_working_directory_independence(self):
        """Çalışma dizini değişse bile get_config_path'in sabit kaldığını doğrula."""
        initial_path = get_config_path()
        current_cwd = os.getcwd()

        try:
            # Çalışma dizinini 'src' klasörüne alalım
            src_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "src"))
            os.chdir(src_dir)
            path_from_src = get_config_path()
            self.assertEqual(initial_path, path_from_src)

            # Çalışma dizinini 'prompts' klasörüne alalım
            prompts_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "prompts"))
            os.chdir(prompts_dir)
            path_from_prompts = get_config_path()
            self.assertEqual(initial_path, path_from_prompts)
        finally:
            os.chdir(current_cwd)

        print("[PASS] Çalışma dizini bağımsızlığı (proje kökü, src veya prompts) doğrulandı.")

    def test_error_reported_on_write_failure(self):
        """Yazma hatasında anlaşılır bir hata mesajı döndüğünü doğrula."""
        # Geçersiz/erişilemez bir dosya yoluna kaydetmeyi deneyelim
        invalid_path = "/invalid_root_never_exist_12345/non_existent/config.json"
        if sys.platform == "win32":
            invalid_path = "Z:\\non_existent_drive_999\\SonLokma\\config.json"

        success, err = save_api_key("some_key", custom_path=invalid_path)
        self.assertFalse(success)
        self.assertNotEqual(err, "")
        print(f"[PASS] Başarısız kayıtta ekrana yansıtılacak hata mesajı üretildi: {err}")


if __name__ == "__main__":
    unittest.main()
