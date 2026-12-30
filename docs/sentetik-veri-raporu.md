# Sentetik veri raporu

Tek veri çıktısı [genişletilmiş JSON](../data/generated/sonlokma-crm-expanded.json). Yapı, 57 tabloluk şemadaki 50 dolu tabloyu aynı paket içinde taşır. Yakın bağlam [dağılımlar](veri-dagilimlari.md), [KPI yeterliliği](veri-yeterlilik-raporu.md) ve [parametreler](veri-uretim-parametreleri.md) ile birlikte okunur.

Mevcut 240 öğrenci ve 803 benzersiz rezervasyon üzerine 560 öğrenci ve 1.697 rezervasyon eklendi. 11 katalog işletmesi ve 11 paket korunuyor. Toplam 32.210 ilişkisel satır, 2.500 rezervasyon kalemi ve 2.509 fiziksel paket teslimi var.

## Finans

| Ölçüm | Kuruş | TL |
| --- | --- | --- |
| Standart teslim hacmi | 19574300 | 195.743,00 |
| Platform komisyonu | 2936154 | 29.361,54 |
| Hesaplanan işletme payı | 16638146 | 166.381,46 |
| Simüle gönüllü katkısı | 2673000 | 26.730,00 |
| Askıda komisyon | 0 | 0,00 |

Komisyon teslim edilen pozitif ücretli standart rezervasyonun kalem hacminden, rezervasyon düzeyinde %15 ve demo yarım kuruşta yukarı yöntemiyle hesaplandı. İşletme payı gerçekleşen ödeme aktarımı değildir. Eski işlem fiyatları korundu. Yeni standart fiyat katalog tabanlı, 40 promosyon kullanımında %10 demo indirim fiyat ve simüle ödeme ile birlikte güncellendi.

## Tablo sayıları

| Tablo | Satır |
| --- | --- |
| source_batches | 3 |
| rule_versions | 6 |
| businesses | 11 |
| source_id_map | 3352 |
| business_badge_history | 22 |
| packages | 11 |
| package_contents | 31 |
| package_price_history | 11 |
| students | 800 |
| student_verification_events | 800 |
| student_badge_history | 478 |
| communication_consents | 1600 |
| consent_events | 1600 |
| volunteers | 100 |
| volunteer_verification_events | 100 |
| reservations | 2500 |
| reservation_status_events | 4975 |
| reservation_items | 2500 |
| data_quality_issues | 31 |
| suspended_contributions | 300 |
| contribution_payment_records | 300 |
| suspended_package_units | 306 |
| suspended_package_allocations | 300 |
| suspended_package_events | 1496 |
| customer_interactions | 800 |
| support_tickets | 200 |
| support_status_events | 483 |
| campaigns | 8 |
| campaign_events | 1800 |
| roles | 3 |
| staff_profiles | 6 |
| staff_roles | 6 |
| support_sla_policies | 2 |
| student_activity_events | 1054 |
| pickup_windows | 1707 |
| daily_package_availability | 1707 |
| payment_records | 1497 |
| allocation_requests | 182 |
| campaign_costs | 4 |
| promotion_codes | 4 |
| campaign_audiences | 423 |
| campaign_attributions | 111 |
| promotion_redemptions | 40 |
| support_assignments | 140 |
| support_sla_commitments | 140 |
| support_messages | 126 |
| complaint_reviews | 26 |
| business_trust_events | 26 |
| compensation_coupons | 26 |
| satisfaction_responses | 56 |

Boş şema tabloları: permissions, role_permissions, audit_logs, business_memberships, business_settlements, business_settlement_items ve campaign_effect_studies. Yetki kurulumu Aşama 06A, kontrollü artımsallık ve gerçekleşmiş aktarım kanıtı ayrı kapsam.
