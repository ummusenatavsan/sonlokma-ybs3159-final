"""
SonLokma Paket Asistanı - Gemini Bağlantı ve Dayanıklılık Servisi (Aşama 3)
Google Gemini REST API ile güvenli iletişim kurar.
HTTP 429 (Kota) hatasında kısa bekleme ile otomatik 1 kez yeniden dener.
Zaman aşımı ve bağlantı kopmalarında anlaşılır Türkçe hata döner.
"""

import json
import os
import time
from typing import List, Dict, Any, Optional, Tuple
import requests

from models import Package

# Desteklenen güncel ve yüksek hızlı Gemini model kimlikleri (Öncelik sırasıyla)
# gemini-3.5-flash-lite ortalama 1.4 saniyede yanıt üretirken, 3.8 modelleri aşırı yoğunluk nedeniyle zaman aşımına uğramaktadır.
PRIMARY_MODEL = "gemini-3.5-flash-lite"
FALLBACK_MODELS = ["gemini-flash-lite-latest", "gemini-3.1-flash-lite"]

# Hızlı ve Duyarlı Zaman Aşımı Ayarları (Aşama 3)
# Kullanıcının 30 saniye beklemesini önlemek için:
# Bağlantı kurma (Connect Timeout): 5 saniye
# Modelin yanıtını bekleme (Read Timeout): 8 saniye (Model normalde ~1.4 sn sürer)
CONNECT_TIMEOUT = 5
READ_TIMEOUT = 8
REQUEST_TIMEOUT = (CONNECT_TIMEOUT, READ_TIMEOUT)

DEFAULT_SYSTEM_INSTRUCTION = """# CONTEXT
Sen SonLokma’nın paket asistanı Lokma Dostu’sun. Uygulama sana yalnızca öğrencinin bütçesine ve teslim saatine uyan paketleri verir.

# OBJECTIVE
Öğrencinin yazdığı tercihe göre verilen listeden bir paket öner ve nedenini açıkla. Tercihi karşılayan paket yoksa bunu açıkça söyle ve uygun bir alternatif sun. Tercih boşsa uygun paketler arasından en düşük fiyatlı olanı öner.

# STYLE
Kısa ve anlaşılır Türkçe yaz. Gerekçeyi verilen paket içeriğine dayandır.

# TONE
Sıcak, açık ve öğrenci dostu ol.

# AUDIENCE
Bandırma’da kendisine uygun gün sonu paketi arayan üniversite öğrencileri.

# RESPONSE
Yalnızca onerilen_paket, gerekce ve teslim_bilgisi alanlarını içeren JSON döndür. onerilen_paket alanında listedeki paket adını aynen kullan. Verilmeyen ürün, içerik, fiyat, saat veya işletme bilgisi ekleme."""


def get_system_instruction() -> str:
    """CO-STAR Sistem Talimatını prompts dosyasından okur."""
    try:
        base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
        prompt_path = os.path.join(base_dir, "prompts", "CO_STAR_SISTEM_TALIMATI.md")
        if os.path.exists(prompt_path):
            with open(prompt_path, "r", encoding="utf-8") as f:
                content = f.read().strip()
                if content:
                    return content
    except Exception:
        pass
    return DEFAULT_SYSTEM_INSTRUCTION


def build_user_prompt(
    eligible_packages: List[Package],
    budget: float,
    selected_time: str,
    user_preference: str
) -> str:
    """Gemini'ye iletilecek dinamik kullanıcı istemini hazırlar."""
    lines = ["UYGUN GÜN SONU PAKETLERİ (Yalnızca aşağıdaki listeden bir paket seçebilirsin):"]
    for p in eligible_packages:
        lines.append(
            f"- Paket Adı: {p.name} | Kategori: {p.category} | İçerik: {p.contents} | "
            f"Fiyat: {p.price:.0f} TL | Teslim Saat Aralığı: {p.start_time} - {p.end_time}"
        )
    
    lines.append("\nÖĞRENCİ KRİTERLERİ:")
    lines.append(f"- Öğrencinin Bütçesi: {budget:.0f} TL")
    lines.append(f"- Öğrencinin Teslim Alabileceği Saat: {selected_time}")
    pref_text = user_preference.strip() if user_preference.strip() else "(Özel bir tercih belirtilmedi)"
    lines.append(f"- Öğrencinin Özel Tercihi: \"{pref_text}\"")
    lines.append("\nLütfen sistem talimatındaki JSON formatında tek bir öneri döndür.")
    
    return "\n".join(lines)


def sanitize_error(text: str, api_key: str) -> str:
    """Hata mesajlarında API anahtarının görünmesini kesin olarak engeller."""
    if not api_key:
        return text
    return str(text).replace(api_key, "[API_ANAHTARI_GİZLENDİ]")


def call_gemini_api(
    eligible_packages: List[Package],
    budget: float,
    selected_time: str,
    user_preference: str,
    api_key: str,
    retry_delay_seconds: float = 2.0
) -> Tuple[bool, Dict[str, Any], str]:
    """
    Gemini API'ye güvenli istek atar ve gelen JSON'ı doğrular.
    
    Aşama 3 Dayanıklılık Kuralları:
    - HTTP 429 (Kota) hatasında kısa bekleme (retry_delay_seconds) ile otomatik 1 kez tekrar dener.
    - Ağ kopması ve zaman aşımında panikletmeyen net Türkçe hata bildirir.
    - Model uydurma paket ismi dönerse kod katmanında reddeder.
    """
    if not api_key:
        return False, {}, "API anahtarı bulunamadı. Lütfen sol panelden geçerli bir Gemini API anahtarı kaydediniz."
    
    if not eligible_packages:
        return False, {}, "Kriterlerinize uygun paket bulunamadı."

    system_instruction = get_system_instruction()
    user_prompt = build_user_prompt(eligible_packages, budget, selected_time, user_preference)

    headers = {
        "Content-Type": "application/json", "x-goog-api-key": api_key
    }
    
    payload = {
        "system_instruction": {
            "parts": [{"text": system_instruction}]
        },
        "contents": [
            {
                "parts": [{"text": user_prompt}]
            }
        ],
        "generationConfig": {
            "response_mime_type": "application/json",
            "temperature": 0.2
        }
    }

    candidate_models = [PRIMARY_MODEL] + FALLBACK_MODELS
    last_error = ""

    for model_name in candidate_models:
        endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent"
        try:
            response = requests.post(endpoint, json=payload, headers=headers, timeout=REQUEST_TIMEOUT)

            # ----------------- KOTA (HTTP 429) YENİDEN DENEME MEKANİZMASI (AŞAMA 3) -----------------
            if response.status_code == 429:
                # 1 Kez kısa bekleme ile yeniden dene
                if retry_delay_seconds > 0:
                    time.sleep(retry_delay_seconds)
                retry_response = requests.post(endpoint, json=payload, headers=headers, timeout=REQUEST_TIMEOUT)
                if retry_response.status_code == 200:
                    response = retry_response
                else:
                    return False, {}, "Gemini API kotası aşıldı (429 Too Many Requests). Yeniden denendi ancak kota sınırı devam ediyor."

            if response.status_code == 404:
                last_error = f"Model ({model_name}) 404 döndü"
                continue

            if response.status_code == 400:
                return False, {}, "Geçersiz istek veya hatalı API anahtarı. Lütfen anahtarınızı kontrol ediniz."

            if response.status_code != 200:
                last_error = f"HTTP {response.status_code}"
                continue

            res_data = response.json()
            candidates = res_data.get("candidates", [])
            if not candidates:
                return False, {}, "Gemini modelinden yanıt parçası dönmedi."

            raw_text = candidates[0].get("content", {}).get("parts", [{}])[0].get("text", "")
            if not raw_text:
                return False, {}, "Gemini model çıktısı boş döndü."

            parsed_json = json.loads(raw_text)
            
            onerilen_ad = parsed_json.get("onerilen_paket", "").strip()
            gerekce = parsed_json.get("gerekce", "").strip()
            teslim_bilgisi = parsed_json.get("teslim_bilgisi", "").strip()

            # ----------------- KOD DÜZEYİNDE HALÜSİNASYON KONTROLÜ -----------------
            matched_pkg: Optional[Package] = None
            for pkg in eligible_packages:
                if pkg.name.strip().lower() == onerilen_ad.lower():
                    matched_pkg = pkg
                    break
                if pkg.name.strip().lower() in onerilen_ad.lower() or onerilen_ad.lower() in pkg.name.strip().lower():
                    matched_pkg = pkg
                    break

            if not matched_pkg:
                return False, {}, f"Model uygun listede yer almayan bir paket önerdi ('{onerilen_ad}'). Güvenlik nedeniyle yerel öneriye geçildi."

            # Paket verileri doğrudan yerel doğrulanmış nesneden çekilir
            verified_result = {
                "onerilen_paket": matched_pkg.name,
                "paket_icerigi": matched_pkg.contents,
                "fiyat": f"{matched_pkg.price:.0f} TL",
                "gerekce": gerekce if gerekce else f"{matched_pkg.contents} içeriği ile tercihlerinize uygundur.",
                "teslim_bilgisi": f"{matched_pkg.start_time} - {matched_pkg.end_time} saatleri arasında işletmeden teslim alabilirsiniz.",
                "is_gemini": True,
                "model_used": model_name
            }

            return True, verified_result, ""

        except requests.exceptions.ConnectTimeout:
            return False, {}, "Sunucuya bağlanırken zaman aşımına uğradı (Bağlantı kurulamadı). Çevrimdışı örnek yanıt gösteriliyor."
        except (requests.exceptions.ReadTimeout, requests.exceptions.Timeout):
            return False, {}, "Model yanıtı beklenirken zaman aşımına uğradı (Sunucu yanıt vermedi). Çevrimdışı örnek yanıt gösteriliyor."
        except requests.exceptions.ConnectionError:
            return False, {}, "İnternet bağlantısı kesildi veya sunucuya ulaşılamadı. Çevrimdışı örnek yanıt gösteriliyor."
        except json.JSONDecodeError:
            last_error = "Model çıktısı geçerli JSON formatında değil."
            continue
        except Exception as e:
            last_error = sanitize_error(str(e), api_key)
            continue

    return False, {}, f"Gemini API yanıt vermedi ({last_error})."
