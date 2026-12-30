"""
SonLokma Paket Asistanı - Yerel Yapılandırma Yöneticisi
API anahtarını kullanıcının yerel Windows profilinde (%LOCALAPPDATA%\\SonLokma\\config.json) saklar ve okur.
Uygulama nereden çalıştırılırsa çalıştırılsın (proje ana klasörü, src veya .exe) sabit bir yerel konum kullanılır.
Anahtar asla koda, git geçmişine veya konsol çıktılarına yazılmaz.
"""

import json
import os
from typing import Optional, Tuple

CONFIG_FILE_NAME = "config.json"


def get_config_dir() -> str:
    """
    İşletim sistemine uygun yerel uygulama veri klasörünü döner.
    Windows için: %LOCALAPPDATA%\\SonLokma
    Diğer sistemler için: ~/.sonlokma
    """
    local_app_data = os.environ.get("LOCALAPPDATA")
    if local_app_data:
        return os.path.join(local_app_data, "SonLokma")
    return os.path.join(os.path.expanduser("~"), ".sonlokma")


def get_config_path() -> str:
    """Yerel config.json dosyasının mutlak yolunu döner."""
    return os.path.join(get_config_dir(), CONFIG_FILE_NAME)


def _get_legacy_config_path() -> str:
    """Eski proje kök dizinindeki config.json yolunu döner (Geriye dönük uyumluluk/geçiş için)."""
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    return os.path.join(base_dir, CONFIG_FILE_NAME)


def load_api_key(custom_path: Optional[str] = None) -> str:
    """
    Kullanıcının yerel bilgisayarına kaydedilmiş Gemini API anahtarını okur.
    Öncelikle %LOCALAPPDATA%\\SonLokma\\config.json konumundan okur.
    Orada yoksa ve eski proje kök dizininde anahtar varsa otomatik olarak yeni konuma taşır.
    Dosya yoksa veya anahtar boşsa "" döner.
    """
    config_path = custom_path if custom_path else get_config_path()

    # 1. Öncelikli Konum (%LOCALAPPDATA%\\SonLokma\\config.json veya custom_path)
    if os.path.exists(config_path):
        try:
            with open(config_path, "r", encoding="utf-8") as f:
                data = json.load(f)
                key = data.get("gemini_api_key", "").strip()
                if key:
                    return key
        except Exception:
            pass

    # 2. Geriye Dönük Uyumluluk (Yalnızca varsayılan konum sorgulanıyorsa)
    if custom_path is None:
        legacy_path = _get_legacy_config_path()
        if os.path.exists(legacy_path):
            try:
                with open(legacy_path, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    legacy_key = data.get("gemini_api_key", "").strip()
                    if legacy_key:
                        # Otomatik olarak yeni kalıcı konuma kopyala
                        save_api_key(legacy_key)
                        return legacy_key
            except Exception:
                pass

    return ""


def save_api_key(api_key: str, custom_path: Optional[str] = None) -> Tuple[bool, str]:
    """
    Girilen Gemini API anahtarını yerel %LOCALAPPDATA%\\SonLokma\\config.json dosyasına kaydeder.
    Klasör mevcut değilse otomatik olarak oluşturur.
    Dönüş: (başarılı_mı: bool, hata_mesajı: str)
    """
    config_path = custom_path if custom_path else get_config_path()
    config_dir = os.path.dirname(config_path)

    try:
        os.makedirs(config_dir, exist_ok=True)
    except PermissionError:
        return False, f"Klasör oluşturma izni engellendi: {config_dir}"
    except Exception as e:
        return False, f"Klasör oluşturulamadı ({config_dir}): {str(e)}"

    try:
        data = {}
        if os.path.exists(config_path):
            try:
                with open(config_path, "r", encoding="utf-8") as f:
                    data = json.load(f)
            except Exception:
                data = {}

        data["gemini_api_key"] = api_key.strip()

        with open(config_path, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2, ensure_ascii=False)

        return True, ""
    except PermissionError:
        return False, f"Dosyaya yazma yetkisi reddedildi: {config_path}"
    except Exception as e:
        return False, f"Dosya kaydedilemedi: {str(e)}"
