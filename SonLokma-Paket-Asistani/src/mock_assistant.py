"""
SonLokma Paket Asistanı - Dinamik Örnek Asistan Motoru (Mock Engine)
Aşama 1 için API anahtarı olmadan yerel olarak akıllı seçim yapan motor.

Önemli Kurallar:
1. Yalnızca bütçe ve saate uyan (filtrelenmiş) paketler arasından seçim yapar.
2. Sabit bir paket döndürmez; duruma göre en mantıklı paketi seçer.
3. Veride olmayan hiçbir iddiayı (örn: 'en taze', 'organik', 'fırından yeni çıkmış') öne sürmez.
4. Öğrencinin özel tercihi paketlerde yoksa (örn: 'tatlı'), bunu dürüstçe söyler; karşılanmış gibi davranmaz.
"""

from typing import List, Dict, Any, Optional
from models import Package


def get_mock_recommendation(
    eligible_packages: List[Package],
    user_preference: str = "",
    selected_time: str = ""
) -> Dict[str, Any]:
    """
    Uygun paketler ve kullanıcının isteği doğrultusunda dinamik ve dürüst bir örnek öneri üretir.
    """
    # Durum 1: Hiç uygun paket yoksa
    if not eligible_packages:
        return {
            "success": False,
            "onerilen_paket": None,
            "gerekce": "Girdiğiniz bütçe ve seçtiğiniz teslim saatine uyan herhangi bir gün sonu paketi bulunamadı.",
            "teslim_bilgisi": "Farklı bir teslim saati seçebilir veya bütçenizi güncelleyebilirsiniz.",
            "is_mock": True
        }

    pref_clean = user_preference.strip().lower() if user_preference else ""
    
    selected_pkg: Optional[Package] = None
    matched_reason: str = ""
    unmatched_preference_note: str = ""

    # Durum 2: Kullanıcı özel bir tercih belirtmişse eşleştirme yapalım
    if pref_clean:
        # Uygun paketler içinde kullanıcının tercihiyle örtüşen kelime arıyoruz
        scored_packages = []
        for pkg in eligible_packages:
            score = 0
            matched_words = []
            for kw in pkg.keywords:
                if kw in pref_clean:
                    score += 1
                    matched_words.append(kw)
            
            # İçerik içinde doğrudan geçen kelimeler (örn: ayran, sandviç, makarna, simit)
            for word in pkg.contents.lower().split():
                if len(word) > 2 and word in pref_clean and word not in matched_words:
                    score += 2
                    matched_words.append(word)
                    
            scored_packages.append((score, pkg, matched_words))
        
        # En çok kelime eşleşmesi alan paketi seçelim
        scored_packages.sort(key=lambda x: x[0], reverse=True)
        best_score, best_pkg, best_words = scored_packages[0]
        
        if best_score > 0:
            # Eşleşme bulundu
            selected_pkg = best_pkg
            matched_reason = (
                f"Belirttiğiniz '{user_preference.strip()}' tercihinize istinaden, "
                f"içeriğindeki {selected_pkg.contents} ile bu talebi doğrudan karşılamaktadır."
            )
        else:
            # Kullanıcının tercihi (örn: 'tatlı', 'pizza', 'çorba') hiçbir pakette yok
            # En uygun (en ekonomik veya tek olan) paketi seçip dürüstçe açıklıyoruz
            selected_pkg = min(eligible_packages, key=lambda p: p.price)
            unmatched_preference_note = (
                f"Belirttiğiniz '{user_preference.strip()}' tercihi mevcut paket içeriklerinde bulunmamaktadır. "
            )
            matched_reason = (
                f"{unmatched_preference_note}Kriterlerinize uyan alternatifler arasından "
                f"{selected_pkg.name} ({selected_pkg.contents}), {selected_pkg.price:.0f} TL fiyatıyla "
                f"en ekonomik seçenek olduğu için önerilmiştir."
            )
    else:
        # Durum 3: Kullanıcı özel tercih yazmamışsa, en ekonomik veya dengeli paketi önerelim
        # Eğer tek paket varsa doğrudan o, birden fazla varsa fiyata göre en uygun olanı seçelim
        selected_pkg = min(eligible_packages, key=lambda p: p.price)
        matched_reason = (
            f"Bütçenize ve saat {selected_time} teslimine uygun olan bu seçenek, "
            f"{selected_pkg.price:.0f} TL'lik fiyatı ve {selected_pkg.contents} içeriği ile "
            f"kriterlerinizi eksiksiz karşılamaktadır."
        )

    return {
        "success": True,
        "onerilen_paket": selected_pkg.name,
        "paket_icerigi": selected_pkg.contents,
        "fiyat": f"{selected_pkg.price:.0f} TL",
        "gerekce": matched_reason,
        "teslim_bilgisi": f"{selected_pkg.start_time} - {selected_pkg.end_time} saatleri arasında işletmeden teslim alabilirsiniz.",
        "is_mock": True
    }
