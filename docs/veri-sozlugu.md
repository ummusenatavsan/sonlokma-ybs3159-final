# PostgreSQL veri sözlüğü

`crm` şeması, 57 tablo. Her tabloda `id uuid NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()` vardır. FK alanı UUID, silme davranışı RESTRICT veya NO ACTION, varsayılan yok. Tüm basit FK sütunları indekslidir. UNIQUE ve PK kendi indeksini sağlar. Ek indeksler [bütünlük kurallarında](veri-butunlugu-kurallari.md). `crm.kurus` negatif olmayan bigint. Alan tablosunda “—” varsayılan yok demektir.

Kaynak kodları: A ana JSON (`catalog` açıkça belirtilmedikçe `demoCrm`), D askıda JSON, F dosya metaverisi, I onaylı kural/yapı türetimi, B hedef kimliğe eşleme, S05 eksik olup Aşama 05’te yalnız izinli sentetik senaryoda üretilebilecek veri, O kaynakta yok ve gerçek olay/iş kararı gelene kadar NULL veya satır yok. PII kodları: K doğrudan kimlik veya dar erişimli içerik, P takma adlandırılmış kişi bağı, S korumalı teknik/evidans ilişkisi, F finans, İ işletim. Her alan tablo yetki kapsamını devralır, K/P/S alanları ayrıca [alan politikası](yetkilendirme-mimarisi.md) ile daralır.

## Temel

### `rule_versions`

Kural sürümü. Erişim A/aktarımı yapan servis.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| code | text | Hayır | — | I merkezi karar | İ |
| version | integer | Hayır | — | I sürüm | İ |
| effective_at | timestamptz | Hayır | — | S05 veya O | İ |
| published_at | timestamptz | Evet | — | S05 veya O | İ |

Kısıtlar: unique(code,version)

### `source_batches`

Dosya ve gözlem kapsamı. Erişim A/aktarımı yapan servis.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| source_key | text | Hayır | — | F dosya | İ |
| fingerprint | text | Hayır | — | F SHA-256 | İ |
| synthetic | boolean | Hayır | — | F metadata/demoCrm.metadata.synthetic | İ |
| coverage_start | timestamptz | Evet | — | F metadata.periodStart | İ |
| coverage_end | timestamptz | Evet | — | F metadata.periodEnd/metadata.asOf | İ |
| seed | bigint | Evet | — | F metadata.seed | İ |
| imported_at | timestamptz | Hayır | now() | I | İ |

Kısıtlar: unique(source_key,fingerprint) · check(coverage_end is null or coverage_start is null or coverage_end >= coverage_start)

### `source_id_map`

Kaynak ve hedef kimliği. Erişim A/aktarımı yapan servis.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| batch_id | uuid FK → source_batches | Hayır | — | B veya S05 | İ |
| source_entity | text | Hayır | — | F JSON dizi | İ |
| source_id | text | Hayır | — | F id | S |
| target_entity | text | Hayır | — | S05 veya O | İ |
| target_id | uuid | Hayır | — | S05 veya O | İ |

Kısıtlar: unique(batch_id,source_entity,source_id)

### `data_quality_issues`

Kaynak sapması. Erişim A/aktarımı yapan servis.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| source_key_id | uuid FK → source_id_map | Evet | — | B veya S05 | İ |
| code | text | Hayır | — | I doğrulama | İ |
| explanation | text | Hayır | — | I doğrulama | S |
| detected_at | timestamptz | Hayır | now() | I | İ |
| resolved_at | timestamptz | Evet | — | S05 veya O | İ |

Kısıtlar: Ortak PK/FK kuralları.

## Kimlik ve erişim

### `staff_profiles`

CRM personel hesabı. Erişim A yönetim; servis denetimi.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | P |
| auth_user_id | uuid | Evet | — | O | K |
| display_name | text | Hayır | — | S05 veya O | K |
| active | boolean | Hayır | true | I | P |
| archived_at | timestamptz | Evet | — | S05 veya O | P |

Kısıtlar: unique(auth_user_id)

### `roles`

Üç CRM rolü. Erişim A yönetim; servis denetimi.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| code | text | Hayır | — | I AGENTS | İ |
| label | text | Hayır | — | I yetki matrisi | İ |

Kısıtlar: unique(code) · check(code in ('ADMIN','MARKETING','SUPPORT'))

### `permissions`

Atomik eylem ve kaynak. Erişim A yönetim; servis denetimi.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| resource | text | Hayır | — | I yetki matrisi | İ |
| action | text | Hayır | — | I yetki matrisi | İ |

Kısıtlar: unique(resource,action)

### `staff_roles`

Personel rol üyeliği. Erişim A yönetim; servis denetimi.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| staff_id | uuid FK → staff_profiles | Hayır | — | B veya S05 | P |
| role_id | uuid FK → roles | Hayır | — | B veya S05 | İ |
| effective_at | timestamptz | Hayır | now() | I | İ |
| revoked_at | timestamptz | Evet | — | S05 veya O | İ |

Kısıtlar: check(revoked_at is null or revoked_at >= effective_at)

### `role_permissions`

Rol izin üyeliği. Erişim A yönetim; servis denetimi.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| role_id | uuid FK → roles | Hayır | — | B veya S05 | İ |
| permission_id | uuid FK → permissions | Hayır | — | B veya S05 | İ |

Kısıtlar: unique(role_id,permission_id)

### `audit_logs`

Minimum denetim izi. Erişim A yönetim; servis denetimi.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| staff_id | uuid FK → staff_profiles | Evet | — | B veya S05 | P |
| actor_kind | text | Hayır | — | S05 veya O | İ |
| action | text | Hayır | — | S05 veya O | İ |
| target_entity | text | Hayır | — | S05 veya O | İ |
| target_id | uuid | Hayır | — | S05 veya O | İ |
| request_id | uuid | Evet | — | S05 veya O | İ |
| occurred_at | timestamptz | Hayır | now() | I | İ |
| rule_version_id | uuid FK → rule_versions | Evet | — | B veya S05 | İ |
| outcome | text | Hayır | — | S05 veya O | İ |

Kısıtlar: Ortak PK/FK kuralları.

### `students`

Öğrenci hesabı. Erişim A; S ilişkili vaka; M sadece izinli maskeli kapsam; web kendi hesabı.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | P |
| auth_user_id | uuid | Evet | — | O | K |
| display_name | text | Hayır | — | A students.displayName | K |
| created_at | timestamptz | Hayır | — | A students.createdAt | P |
| acquisition_channel | text | Evet | — | A students.acquisitionChannel | P |
| account_status | text | Hayır | — | A students.status | P |
| archived_at | timestamptz | Evet | — | S05 veya O | P |

Kısıtlar: unique(auth_user_id)

### `volunteers`

Gönüllü e-posta hesabı. Erişim A; S ilişkili vaka; M sadece izinli maskeli kapsam; web kendi hesabı.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | P |
| auth_user_id | uuid | Evet | — | O | K |
| display_name | text | Hayır | — | D donors.displayName | K |
| email | text | Evet | — | D donors.email | K |
| created_at | timestamptz | Hayır | — | D donors.createdAt | P |
| archived_at | timestamptz | Evet | — | S05 veya O | P |

Kısıtlar: unique(auth_user_id)

### `student_verification_events`

Öğrenci doğrulama geçmişi. Erişim A; S ilişkili vaka; M sadece izinli maskeli kapsam; web kendi hesabı.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| student_id | uuid FK → students | Hayır | — | B veya S05 | P |
| status | text | Hayır | — | A students.verificationStatus | İ |
| occurred_at | timestamptz | Evet | — | S05 veya O | İ |
| recorded_at | timestamptz | Hayır | now() | I | İ |
| reviewer_staff_id | uuid FK → staff_profiles | Evet | — | B veya S05 | P |
| evidence_ref | text | Evet | — | O | K |

Kısıtlar: check(status in ('verified','pending','rejected','revoked')) · check(occurred_at is null or occurred_at <= recorded_at)

### `volunteer_verification_events`

Gönüllü OTP doğrulama sonucu. Erişim A; S ilişkili vaka; M sadece izinli maskeli kapsam; web kendi hesabı.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| volunteer_id | uuid FK → volunteers | Hayır | — | B veya S05 | P |
| status | text | Hayır | — | D donors.verificationStatus | İ |
| occurred_at | timestamptz | Evet | — | D donors.emailVerifiedAt | İ |
| recorded_at | timestamptz | Hayır | now() | I | İ |

Kısıtlar: check(status in ('verified','pending','revoked')) · check(occurred_at is null or occurred_at <= recorded_at)

### `student_activity_events`

İşlem dışı izinli aktivite. Erişim A; S ilişkili vaka; M sadece izinli maskeli kapsam; web kendi hesabı.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| student_id | uuid FK → students | Hayır | — | B veya S05 | P |
| event_type | text | Hayır | — | S05 veya O | İ |
| occurred_at | timestamptz | Hayır | — | S05 veya O | İ |
| channel | text | Evet | — | S05 veya O | İ |

Kısıtlar: Ortak PK/FK kuralları.

### `communication_consents`

Öğrenci veya gönüllü kanal izni. Erişim A; S ilişkili vaka; M sadece izinli maskeli kapsam; web kendi hesabı.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| student_id | uuid FK → students | Evet | — | A consents.studentId | P |
| volunteer_id | uuid FK → volunteers | Evet | — | B veya S05 | P |
| channel | text | Hayır | — | A consents.channel | İ |

Kısıtlar: check(num_nonnulls(student_id,volunteer_id)=1) · unique(student_id,channel) · unique(volunteer_id,channel)

### `consent_events`

Zaman İzi olan izin olayı. Erişim A; S ilişkili vaka; M sadece izinli maskeli kapsam; web kendi hesabı.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| consent_id | uuid FK → communication_consents | Hayır | — | B veya S05 | İ |
| status | text | Hayır | — | A consents.permissionStatus | İ |
| occurred_at | timestamptz | Hayır | — | A consents.updatedAt | İ |
| evidence_ref | text | Evet | — | O | K |

Kısıtlar: check(status in ('granted','denied','withdrawn'))

## Katalog ve işlem

### `businesses`

İşletme ve katalog puanı. Erişim A; S ilişkili operasyon; M toplu; web izinli katalog/kendi işlem.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| name | text | Hayır | — | A catalog.businesses.name | İ |
| joined_at | timestamptz | Evet | — | A businesses.createdAt | İ |
| address | text | Evet | — | A catalog.businesses.address | K |
| latitude | numeric | Evet | — | A catalog.businesses.latitude | K |
| longitude | numeric | Evet | — | A catalog.businesses.longitude | K |
| contact_phone | text | Evet | — | A catalog.businesses.phone | K |
| contact_email | text | Evet | — | O | K |
| partnership_status | text | Hayır | — | A catalog.businesses.partnershipVerified | İ |
| rating_catalog | numeric | Evet | — | A catalog.businesses.mapRatingCatalog | İ |
| rating_source | text | Evet | — | A catalog.businesses.ratingStatus | İ |
| rating_verified_at | timestamptz | Evet | — | O | İ |
| trust_baseline | numeric | Evet | — | A catalog.businesses.trustScorePercent | İ |
| archived_at | timestamptz | Evet | — | S05 veya O | İ |

Kısıtlar: check(latitude between -90 and 90) · check(longitude between -180 and 180) · check((latitude is null)=(longitude is null)) · check(rating_catalog between 0 and 5) · check(trust_baseline between 0 and 100)

### `business_memberships`

İşletme web kimlikleri. Erişim A; S ilişkili operasyon; M toplu; web izinli katalog/kendi işlem.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| business_id | uuid FK → businesses | Hayır | — | B veya S05 | İ |
| auth_user_id | uuid | Hayır | — | O | K |
| archived_at | timestamptz | Evet | — | S05 veya O | İ |

Kısıtlar: unique(business_id,auth_user_id)

### `packages`

İşletme paketi. Erişim A; S ilişkili operasyon; M toplu; web izinli katalog/kendi işlem.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| business_id | uuid FK → businesses | Hayır | — | A packages.businessId | İ |
| name | text | Hayır | — | A catalog.packages.name | İ |
| category | text | Hayır | — | A catalog.packages.category | İ |
| description | text | Evet | — | A catalog.packages.description | İ |
| image_path | text | Evet | — | A catalog.packages.imagePath | İ |
| possible_allergens | text | Evet | — | A catalog.packages.possibleAllergens | İ |
| allergens_verified | boolean | Hayır | false | A catalog.packages.allergensVerified | İ |
| archived_at | timestamptz | Evet | — | S05 veya O | İ |

Kısıtlar: unique(id,business_id)

### `package_contents`

Paket bileşenleri. Erişim A; S ilişkili operasyon; M toplu; web izinli katalog/kendi işlem.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| package_id | uuid FK → packages | Hayır | — | B veya S05 | İ |
| ordinal | integer | Hayır | — | A catalog.packages.contents.sıra | İ |
| label | text | Hayır | — | A catalog.packages.contents[] | İ |

Kısıtlar: unique(package_id,ordinal) · check(ordinal>0)

### `package_price_history`

Paket fiyatı ve fiyat başlangıcı. Erişim A; S ilişkili operasyon; M toplu; web izinli katalog/kendi işlem.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| package_id | uuid FK → packages | Hayır | — | B veya S05 | İ |
| kind | text | Hayır | — | A sale | İ |
| amount_kurus | crm.kurus | Hayır | — | A catalog.packages.priceKurus | F |
| effective_at | timestamptz | Evet | — | S05 veya O | İ |
| observed_at | timestamptz | Hayır | — | S05 veya O | İ |
| evidence_ref | text | Evet | — | O | K |
| verified_at | timestamptz | Evet | — | O | İ |

Kısıtlar: unique(package_id,kind,effective_at) · check(kind in ('sale','reference'))

### `business_badge_history`

İşletme rozet geçmişi. Erişim A; S ilişkili operasyon; M toplu; web izinli katalog/kendi işlem.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| business_id | uuid FK → businesses | Hayır | — | B veya S05 | İ |
| badge_code | text | Hayır | — | A catalog.businesses.badgeId | İ |
| effective_at | timestamptz | Evet | — | S05 veya O | İ |
| recorded_at | timestamptz | Hayır | now() | I | İ |
| rule_version_id | uuid FK → rule_versions | Evet | — | B veya S05 | İ |
| origin | text | Hayır | — | A catalog | İ |

Kısıtlar: check(badge_code in ('ogrenci-dostu','guvenilir-esnaf','sifir-atik-elcisi'))

### `student_badge_history`

Öğrenci rozet geçişi. Erişim A; S ilişkili operasyon; M toplu; web izinli katalog/kendi işlem.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| student_id | uuid FK → students | Hayır | — | B veya S05 | P |
| previous_badge_code | text | Evet | — | S05 veya O | İ |
| badge_code | text | Hayır | — | A students.studentBadgeId | İ |
| delivered_count | integer | Hayır | — | A students.rescuedPackageCount | İ |
| effective_at | timestamptz | Evet | — | S05 veya O | İ |
| recorded_at | timestamptz | Hayır | now() | I | İ |
| rule_version_id | uuid FK → rule_versions | Evet | — | B veya S05 | İ |
| origin | text | Hayır | — | A snapshot | İ |

Kısıtlar: check(delivered_count>=0) · check(badge_code in ('yeni-kurtarici','bilincli-tuketici','dayanisma-dostu','sonlokma-elcisi')) · check(previous_badge_code is null or previous_badge_code in ('yeni-kurtarici','bilincli-tuketici','dayanisma-dostu','sonlokma-elcisi'))

### `pickup_windows`

Teslim aralığı. Erişim A; S ilişkili operasyon; M toplu; web izinli katalog/kendi işlem.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| business_id | uuid FK → businesses | Hayır | — | B veya S05 | İ |
| starts_at | timestamptz | Hayır | — | S05 veya O | İ |
| ends_at | timestamptz | Hayır | — | S05 veya O | İ |
| verified_at | timestamptz | Evet | — | O | İ |

Kısıtlar: unique(id,business_id) · check(ends_at>starts_at)

### `daily_package_availability`

Web teklif kapasitesi. Erişim A; S ilişkili operasyon; M toplu; web izinli katalog/kendi işlem.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| package_id | uuid FK → packages | Hayır | — | B veya S05 | İ |
| pickup_window_id | uuid FK → pickup_windows | Hayır | — | B veya S05 | İ |
| business_id | uuid FK → businesses | Hayır | — | B veya S05 | İ |
| offer_quantity | integer | Hayır | — | S05 veya O | İ |
| available_until | timestamptz | Evet | — | S05 veya O | İ |
| published_at | timestamptz | Evet | — | S05 veya O | İ |
| withdrawn_at | timestamptz | Evet | — | S05 veya O | İ |

Kısıtlar: unique(package_id,pickup_window_id) · check(offer_quantity>=0) · foreign key(package_id,business_id) references crm.packages(id,business_id) · foreign key(pickup_window_id,business_id) references crm.pickup_windows(id,business_id)

### `reservations`

Rezervasyon başlığı. Erişim A; S ilişkili operasyon; M toplu; web izinli katalog/kendi işlem.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| student_id | uuid FK → students | Hayır | — | A/D reservations.studentId | P |
| business_id | uuid FK → businesses | Hayır | — | A/D reservations.businessId | İ |
| pickup_window_id | uuid FK → pickup_windows | Evet | — | B veya S05 | İ |
| kind | text | Hayır | — | A/D reservations.type | İ |
| booked_at | timestamptz | Hayır | — | A/D reservations.bookedAt | İ |
| scheduled_at_source | timestamptz | Evet | — | A/D reservations.scheduledAt | İ |
| current_status | text | Hayır | — | A/D reservations.status | İ |
| source_eligibility_status | text | Evet | — | A/D bağ ve uygunluk kanıtı | İ |
| archived_at | timestamptz | Evet | — | S05 veya O | İ |

Kısıtlar: unique(id,business_id,kind) · unique(id,student_id) · unique(id,student_id,kind) · check(kind in ('standard','suspended')) · check(current_status in ('reserved','delivered','canceled','no_show')) · foreign key(pickup_window_id,business_id) references crm.pickup_windows(id,business_id) · Ertelenmiş kalem varlığı ve durum/adet doğrulaması

### `reservation_items`

Rezervasyon kalemi ve fiyat anlık görüntüsü. Erişim A; S ilişkili operasyon; M toplu; web izinli katalog/kendi işlem.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| reservation_id | uuid FK → reservations | Hayır | — | A/D reservationItems.reservationId | İ |
| package_id | uuid FK → packages | Hayır | — | A/D reservationItems.packageId | İ |
| business_id | uuid FK → businesses | Hayır | — | A/D rezervasyon bağı | İ |
| kind | text | Hayır | — | A/D rezervasyon bağı | İ |
| ordered_quantity | integer | Hayır | — | A/D reservationItems.quantity | İ |
| delivered_quantity | integer | Hayır | 0 | A/D reservationItems.deliveredQuantity | İ |
| unit_price_kurus | crm.kurus | Hayır | — | A/D reservationItems.unitPriceAtBookingKurus+askıda 0 | F |
| source_unit_price_kurus | crm.kurus | Evet | — | A/D reservationItems.unitPriceAtBookingKurus | F |
| reference_unit_price_kurus | crm.kurus | Evet | — | S05 veya O | F |
| reference_price_verified_at | timestamptz | Evet | — | O | İ |

Kısıtlar: unique(id,kind) · unique(id,kind,package_id) · check(ordered_quantity>0 and delivered_quantity between 0 and ordered_quantity) · check(kind <> 'suspended' or unit_price_kurus=0) · foreign key(reservation_id,business_id,kind) references crm.reservations(id,business_id,kind) · foreign key(package_id,business_id) references crm.packages(id,business_id) · Ertelenmiş kalem varlığı ve durum/adet doğrulaması

### `reservation_status_events`

Rezervasyon durum defteri. Erişim A; S ilişkili operasyon; M toplu; web izinli katalog/kendi işlem.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| reservation_id | uuid FK → reservations | Hayır | — | A/D reservations.id | İ |
| status | text | Hayır | — | A/D reservations.status/booked | İ |
| occurred_at | timestamptz | Evet | — | A/D reservations.bookedAt/deliveredAt/canceledAt | İ |
| recorded_at | timestamptz | Hayır | now() | I | İ |
| reason | text | Evet | — | S05 veya O | S |
| actor_kind | text | Evet | — | A/D reservations.canceledBy | İ |
| staff_id | uuid FK → staff_profiles | Evet | — | B veya S05 | P |

Kısıtlar: check(status in ('reserved','delivered','canceled','no_show'))

### `payment_records`

Standart öğrenci ödeme hareketi. Erişim A; S ilişkili operasyon; M toplu; web izinli katalog/kendi işlem.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| reservation_id | uuid FK → reservations | Hayır | — | B veya S05 | İ |
| business_id | uuid FK → businesses | Hayır | — | B veya S05 | İ |
| kind | text | Hayır | 'standard' | I | İ |
| external_reference | text | Evet | — | O | S |
| amount_kurus | crm.kurus | Hayır | — | S05 veya O | F |
| status | text | Hayır | — | S05 veya O | İ |
| occurred_at | timestamptz | Evet | — | S05 veya O | İ |
| mode | text | Hayır | — | S05 veya O | İ |

Kısıtlar: check(kind='standard') · foreign key(reservation_id,business_id,kind) references crm.reservations(id,business_id,kind)

### `business_settlements`

İşletmeye ödeme aktarımı kaydı. Erişim A; S ilişkili operasyon; M toplu; web izinli katalog/kendi işlem.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| business_id | uuid FK → businesses | Hayır | — | B veya S05 | İ |
| external_reference | text | Evet | — | O | S |
| status | text | Hayır | — | S05 veya O | İ |
| transferred_at | timestamptz | Evet | — | S05 veya O | İ |
| mode | text | Hayır | — | S05 veya O | İ |

Kısıtlar: check(status <> 'transferred' or (transferred_at is not null and external_reference is not null)) · UNIQUE (id,business_id)

### `business_settlement_items`

Aktarım başına işlem payı. Erişim A; S ilişkili operasyon; M toplu; web izinli katalog/kendi işlem.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| settlement_id | uuid FK → business_settlements | Hayır | — | B veya S05 | F |
| reservation_id | uuid FK → reservations | Hayır | — | B veya S05 | İ |
| gross_kurus | crm.kurus | Hayır | — | S05 veya O | F |
| commission_kurus | crm.kurus | Hayır | — | S05 veya O | F |
| rule_version_id | uuid FK → rule_versions | Hayır | — | B veya S05 | İ |
| business_id | uuid FK → businesses | Hayır | — | B veya S05 | İ |
| kind | text | Hayır | 'standard' | I | İ |

Kısıtlar: unique(reservation_id) · check(commission_kurus<=gross_kurus) · FK (settlement_id,business_id) → settlements; FK (reservation_id,business_id,kind) → reservations

### `customer_interactions`

Öğrenci temas kaydı. Erişim A; S ilişkili operasyon; M toplu; web izinli katalog/kendi işlem.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| student_id | uuid FK → students | Hayır | — | A interactions.studentId | P |
| business_id | uuid FK → businesses | Evet | — | A interactions.businessId | İ |
| channel | text | Hayır | — | A interactions.channel | İ |
| interaction_type | text | Hayır | — | A interactions.type | İ |
| occurred_at | timestamptz | Hayır | — | A interactions.occurredAt | İ |

Kısıtlar: Ortak PK/FK kuralları.

## Pazarlama

### `campaigns`

Kampanya ve bütçe. Erişim A; M yetkili kampanya/toplu; S erişmez.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| name | text | Hayır | — | A campaigns.name | İ |
| channel | text | Hayır | — | A campaigns.channel | İ |
| starts_at | timestamptz | Hayır | — | A campaigns.startedAt | İ |
| ends_at | timestamptz | Hayır | — | A campaigns.endedAt | İ |
| budget_kurus | crm.kurus | Evet | — | S05 veya O | F |
| status | text | Hayır | — | S05 veya O | İ |

Kısıtlar: check(ends_at>=starts_at)

### `campaign_audiences`

İzinli hedef kitle. Erişim A; M yetkili kampanya/toplu; S erişmez.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| campaign_id | uuid FK → campaigns | Hayır | — | B veya S05 | İ |
| student_id | uuid FK → students | Hayır | — | B veya S05 | P |
| consent_event_id | uuid FK → consent_events | Evet | — | B veya S05 | İ |
| selected_at | timestamptz | Hayır | — | S05 veya O | İ |

Kısıtlar: unique(campaign_id,student_id)

### `campaign_events`

Temas veya ham kaynak atfı olayı. Erişim A; M yetkili kampanya/toplu; S erişmez.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| campaign_id | uuid FK → campaigns | Hayır | — | A campaignEvents.campaignId | İ |
| student_id | uuid FK → students | Evet | — | A campaignEvents.studentId | P |
| reservation_id | uuid FK → reservations | Evet | — | A campaignEvents.reservationId | İ |
| kind | text | Hayır | — | A campaignEvents.type | İ |
| occurred_at | timestamptz | Hayır | — | A campaignEvents.occurredAt | İ |
| count | integer | Hayır | 1 | I | İ |
| mode | text | Hayır | — | A synthetic | İ |
| evidence_ref | text | Evet | — | O | K |

Kısıtlar: check(count>0) · FK (reservation_id,student_id)

### `campaign_costs`

Kampanya maliyet hareketi. Erişim A; M yetkili kampanya/toplu; S erişmez.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| campaign_id | uuid FK → campaigns | Hayır | — | B veya S05 | İ |
| occurred_at | timestamptz | Hayır | — | S05 veya O | İ |
| amount_kurus | crm.kurus | Hayır | — | S05 veya O | F |
| evidence_ref | text | Evet | — | O | K |
| mode | text | Hayır | — | S05 veya O | İ |
| cost_kind | text | Evet | — | S05 veya O | F |

Kısıtlar: cost_kind advertising/other veya bilinmiyor.

### `campaign_attributions`

Tekil doğrulanmış ücretli dönüşüm. Erişim A; M yetkili kampanya/toplu; S erişmez.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| reservation_id | uuid FK → reservations | Hayır | — | B veya S05 | İ |
| touch_event_id | uuid FK → campaign_events | Hayır | — | B veya S05 | İ |
| consent_event_id | uuid FK → consent_events | Hayır | — | B veya S05 | İ |
| rule_version_id | uuid FK → rule_versions | Hayır | — | B veya S05 | İ |
| attributed_at | timestamptz | Hayır | — | S05 veya O | İ |

Kısıtlar: unique(reservation_id)

### `promotion_codes`

Promosyon tanımı. Erişim A; M yetkili kampanya/toplu; S erişmez.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| campaign_id | uuid FK → campaigns | Evet | — | B veya S05 | İ |
| code | text | Hayır | — | S05 veya O | İ |
| starts_at | timestamptz | Hayır | — | S05 veya O | İ |
| ends_at | timestamptz | Evet | — | S05 veya O | İ |
| percent | numeric | Evet | — | S05 veya O | İ |

Kısıtlar: unique(code) · check(percent between 0 and 100) · check(ends_at is null or ends_at>=starts_at)

### `promotion_redemptions`

Rezervasyona promosyon kullanımı. Erişim A; M yetkili kampanya/toplu; S erişmez.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| promotion_id | uuid FK → promotion_codes | Hayır | — | B veya S05 | İ |
| reservation_id | uuid FK → reservations | Hayır | — | B veya S05 | İ |
| used_at | timestamptz | Hayır | — | S05 veya O | İ |
| discount_kurus | crm.kurus | Hayır | — | S05 veya O | F |

Kısıtlar: unique(promotion_id,reservation_id)

## Destek

### `support_tickets`

Öğrenci veya gönüllü destek vakası. Erişim A; S yetkili kuyruk; M erişmez.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| student_id | uuid FK → students | Evet | — | A tickets.studentId | P |
| volunteer_id | uuid FK → volunteers | Evet | — | B veya S05 | P |
| business_id | uuid FK → businesses | Evet | — | A bağlı rezervasyondan | İ |
| reservation_id | uuid FK → reservations | Evet | — | A tickets.reservationId | İ |
| category | text | Hayır | — | A tickets.category | İ |
| priority | text | Hayır | — | A tickets.priority | İ |
| opened_at | timestamptz | Hayır | — | A tickets.openedAt | İ |
| current_status | text | Hayır | — | A tickets.status | İ |
| archived_at | timestamptz | Evet | — | S05 veya O | İ |

Kısıtlar: check(num_nonnulls(student_id,volunteer_id)=1) · check(current_status in ('open','in_progress','resolved','closed')) · FK (reservation_id,student_id); gönüllü bağının tahsis üzerinden denetimi servis aşamasında

### `support_messages`

İnsan ve otomatik yanıt ayrımı. Erişim A; S yetkili kuyruk; M erişmez.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| ticket_id | uuid FK → support_tickets | Hayır | — | B veya S05 | İ |
| staff_id | uuid FK → staff_profiles | Evet | — | B veya S05 | P |
| actor_kind | text | Hayır | — | S05 veya O | İ |
| is_public | boolean | Hayır | false | I | İ |
| message | text | Hayır | — | S05 veya O | K |
| occurred_at | timestamptz | Hayır | — | S05 veya O | İ |

Kısıtlar: check(actor_kind <> 'staff' or staff_id is not null)

### `support_status_events`

Destek geçiş geçmişi. Erişim A; S yetkili kuyruk; M erişmez.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| ticket_id | uuid FK → support_tickets | Hayır | — | B veya S05 | İ |
| status | text | Hayır | — | A tickets.history.status | İ |
| occurred_at | timestamptz | Hayır | — | A tickets.history.at | İ |
| staff_id | uuid FK → staff_profiles | Evet | — | B veya S05 | P |

Kısıtlar: check(status in ('open','in_progress','resolved','closed'))

### `support_assignments`

Sorumlu personel atama geçmişi. Erişim A; S yetkili kuyruk; M erişmez.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| ticket_id | uuid FK → support_tickets | Hayır | — | B veya S05 | İ |
| staff_id | uuid FK → staff_profiles | Hayır | — | B veya S05 | P |
| assigned_at | timestamptz | Hayır | — | S05 veya O | İ |
| ended_at | timestamptz | Evet | — | O | İ |

Kısıtlar: check(ended_at is null or ended_at>=assigned_at)

### `support_sla_policies`

Öncelik ve sürüme bağlı hedef. Erişim A; S yetkili kuyruk; M erişmez.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| rule_version_id | uuid FK → rule_versions | Hayır | — | B veya S05 | İ |
| priority | text | Hayır | — | I onaylanan is kurallari | İ |
| first_reply_minutes | integer | Hayır | — | I 120/1440 | İ |
| resolution_minutes | integer | Evet | — | O | İ |
| clock_basis | text | Evet | — | O | İ |

Kısıtlar: unique(rule_version_id,priority) · check(first_reply_minutes>0) · check(resolution_minutes>0)

### `support_sla_commitments`

Talebe bağlanan hedef sürümü ve son anlar. Erişim A; S yetkili kuyruk; M erişmez.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| ticket_id | uuid FK → support_tickets | Hayır | — | B veya S05 | İ |
| policy_id | uuid FK → support_sla_policies | Hayır | — | B veya S05 | İ |
| first_reply_due_at | timestamptz | Evet | — | S05 veya O | İ |
| resolution_due_at | timestamptz | Evet | — | O | İ |

Kısıtlar: unique(ticket_id)

### `complaint_reviews`

Tekil şikâyet olayı ve doğrulama. Erişim A; S yetkili kuyruk; M erişmez.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| ticket_id | uuid FK → support_tickets | Hayır | — | B veya S05 | İ |
| business_id | uuid FK → businesses | Hayır | — | B veya S05 | İ |
| incident_key | text | Hayır | — | S05 veya O | S |
| category | text | Hayır | — | S05 veya O | İ |
| status | text | Hayır | — | S05 veya O | İ |
| reviewed_at | timestamptz | Evet | — | S05 veya O | İ |
| reviewer_staff_id | uuid FK → staff_profiles | Evet | — | B veya S05 | P |
| reversed_at | timestamptz | Evet | — | S05 veya O | İ |
| rule_version_id | uuid FK → rule_versions | Evet | — | B veya S05 | İ |

Kısıtlar: unique(business_id,incident_key) · check(status in ('pending','verified','rejected','reversed')) · check(status <> 'verified' or (reviewed_at is not null and reviewer_staff_id is not null and rule_version_id is not null)) · UNIQUE (id,business_id)

### `business_trust_events`

Güven puanı hareketi. Erişim A; S yetkili kuyruk; M erişmez.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| business_id | uuid FK → businesses | Hayır | — | B veya S05 | İ |
| complaint_review_id | uuid FK → complaint_reviews | Hayır | — | B veya S05 | İ |
| event_kind | text | Hayır | — | S05 veya O | İ |
| delta | numeric | Hayır | — | S05 veya O | İ |
| occurred_at | timestamptz | Hayır | — | S05 veya O | İ |

Kısıtlar: unique(complaint_review_id,event_kind) · check((event_kind='deduction' and delta<0) or (event_kind='reversal' and delta>0)) · FK (complaint_review_id,business_id); doğrulama trigger’ı

### `compensation_coupons`

Tekil şikâyet telafisi. Erişim A; S yetkili kuyruk; M erişmez.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| complaint_review_id | uuid FK → complaint_reviews | Hayır | — | B veya S05 | İ |
| promotion_id | uuid FK → promotion_codes | Evet | — | B veya S05 | İ |
| percent | numeric | Hayır | — | S05 veya O | İ |
| status | text | Hayır | — | S05 veya O | İ |
| approved_by | uuid FK → staff_profiles | Evet | — | B veya S05 | P |
| approved_at | timestamptz | Evet | — | S05 veya O | İ |

Kısıtlar: unique(complaint_review_id) · unique(promotion_id) · check(percent>0 and percent<=100) · check(status <> 'approved' or (approved_by is not null and approved_at is not null)) · Onay için doğrulanmış şikâyet trigger’ı

### `satisfaction_responses`

Kaynağı olan memnuniyet yanıtı. Erişim A; S yetkili kuyruk; M erişmez.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| ticket_id | uuid FK → support_tickets | Hayır | — | B veya S05 | İ |
| score | integer | Hayır | — | S05 veya O | İ |
| received_at | timestamptz | Hayır | — | S05 veya O | İ |

Kısıtlar: unique(ticket_id) · check(score between 1 and 5)

## Dayanışma

### `suspended_contributions`

Gönüllünün paket katkısı. Erişim A; S ilişkili vaka; M kimliksiz toplu; web kendi kapsamı.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| volunteer_id | uuid FK → volunteers | Hayır | — | D donations.donorId | P |
| package_id | uuid FK → packages | Hayır | — | D donations.packageId | İ |
| created_at | timestamptz | Hayır | — | D donations.createdAt | İ |
| unit_contribution_kurus | crm.kurus | Hayır | — | D donations.unitContributionKurus | F |
| mode | text | Hayır | — | D synthetic | İ |
| legacy_backfill | boolean | Hayır | false | D donations.legacyBackfill | İ |

Kısıtlar: unique(id,package_id)

### `contribution_payment_records`

Gönüllü ödeme hareketi. Erişim A; S ilişkili vaka; M kimliksiz toplu; web kendi kapsamı.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| contribution_id | uuid FK → suspended_contributions | Hayır | — | B veya S05 | İ |
| external_reference | text | Evet | — | O | S |
| amount_kurus | crm.kurus | Hayır | — | D donations.contributionKurus | F |
| status | text | Hayır | — | D donations.paymentStatus | İ |
| occurred_at | timestamptz | Evet | — | D donations.paidAt | İ |
| mode | text | Hayır | — | D synthetic | İ |

Kısıtlar: check(status not in ('paid','simulated_paid') or occurred_at is not null)

### `suspended_package_units`

Fiziksel paket başına kapasite. Erişim A; S ilişkili vaka; M kimliksiz toplu; web kendi kapsamı.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| contribution_id | uuid FK → suspended_contributions | Hayır | — | B veya S05 | İ |
| package_id | uuid FK → packages | Hayır | — | D donations.packageId | İ |
| ordinal | integer | Hayır | — | D donations.quantity ile açılım | İ |
| pickup_window_id | uuid FK → pickup_windows | Evet | — | B veya S05 | İ |
| state | text | Hayır | — | D donations.status türetimi | İ |

Kısıtlar: unique(contribution_id,ordinal) · unique(id,package_id) · check(ordinal>0) · check(state in ('pending','published','allocated','delivered','withdrawn')) · foreign key(contribution_id,package_id) references crm.suspended_contributions(id,package_id) · UNIQUE (id,contribution_id)

### `suspended_package_allocations`

Tekil birim tahsis geçmişi. Erişim A; S ilişkili vaka; M kimliksiz toplu; web kendi kapsamı.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| unit_id | uuid FK → suspended_package_units | Hayır | — | B veya S05 | İ |
| reservation_item_id | uuid FK → reservation_items | Hayır | — | D donations.reservationId+kalem | İ |
| package_id | uuid FK → packages | Hayır | — | D donations.packageId | İ |
| kind | text | Hayır | 'suspended' | D suspended | İ |
| allocated_at | timestamptz | Hayır | — | D reservations.bookedAt | İ |
| ended_at | timestamptz | Evet | — | D terminal durum kanıtı | İ |
| outcome | text | Evet | — | D reservations.status | İ |
| legacy_unverified | boolean | Hayır | false | D donations.legacyBackfill | İ |
| eligibility_delivered_count | integer | Evet | — | D newReservations.eligibilityDeliveredCountAtBooking | İ |
| rule_version_id | uuid FK → rule_versions | Evet | — | B veya S05 | İ |

Kısıtlar: unique(unit_id,reservation_item_id) · check(kind='suspended') · check(ended_at is null or ended_at>=allocated_at) · check((ended_at is null)=(outcome is null)) · check(outcome in ('delivered','no_show','canceled')) · check(eligibility_delivered_count>=0) · foreign key(unit_id,package_id) references crm.suspended_package_units(id,package_id) · foreign key(reservation_item_id,kind,package_id) references crm.reservation_items(id,kind,package_id) · UNIQUE (id,unit_id)

### `suspended_package_events`

Katkı ve birim olayları. Erişim A; S ilişkili vaka; M kimliksiz toplu; web kendi kapsamı.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| contribution_id | uuid FK → suspended_contributions | Hayır | — | D donationEvents.donationId | İ |
| unit_id | uuid FK → suspended_package_units | Evet | — | B veya S05 | İ |
| allocation_id | uuid FK → suspended_package_allocations | Evet | — | B veya S05 | İ |
| event_kind | text | Hayır | — | D donationEvents.type | İ |
| occurred_at | timestamptz | Evet | — | D donationEvents.at | İ |
| recorded_at | timestamptz | Hayır | now() | I | İ |
| food_safe | boolean | Evet | — | S05 veya O | İ |
| available | boolean | Evet | — | S05 veya O | İ |
| pickup_window_id | uuid FK → pickup_windows | Evet | — | B veya S05 | İ |
| evaluated_at | timestamptz | Evet | — | S05 veya O | İ |

Kısıtlar: check(event_kind <> 'republished' or (unit_id is not null and allocation_id is not null and food_safe is true and available is true and pickup_window_id is not null and evaluated_at is not null)) · FK (unit_id,contribution_id), FK (allocation_id,unit_id); allocation_id doluysa unit_id gerekli

### `allocation_requests`

Tahsis idempotency anahtarı. Erişim A; S ilişkili vaka; M kimliksiz toplu; web kendi kapsamı.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| student_id | uuid FK → students | Hayır | — | B veya S05 | P |
| request_key | text | Hayır | — | S05 veya O | S |
| unit_id | uuid FK → suspended_package_units | Hayır | — | B veya S05 | İ |
| allocation_id | uuid FK → suspended_package_allocations | Evet | — | B veya S05 | İ |
| created_at | timestamptz | Hayır | now() | I | İ |

Kısıtlar: unique(student_id,request_key) · unique(allocation_id)


## Kontrollü kampanya ölçümü

### `campaign_effect_studies`

Kampanya için ölçüm dönemi ve artımsal marj girdileri. Erişim A ve M yetkili toplu. Bu varlık kaynak arşivde yok. Yalnız doğrulanabilir çalışma veya ayrıca etiketlenmiş kontrollü eğitim senaryosuyla doldurulur.

| Alan | Tip ve anahtar | NULL | Varsayılan | Kaynak | Sınıf |
|---|---|---|---|---|---|
| id | uuid PK | Hayır | gen_random_uuid() | I | İ |
| campaign_id | uuid FK → campaigns | Hayır | — | B | İ |
| starts_at | timestamptz | Hayır | — | S05 veya O | İ |
| ends_at | timestamptz | Hayır | — | S05 veya O | İ |
| method | text | Hayır | — | S05 veya O | İ |
| evidence_ref | text | Hayır | — | S05 veya O | K |
| incremental_revenue_kurus | bigint | Hayır | — | S05 veya O | F |
| incremental_variable_cost_kurus | bigint | Hayır | — | S05 veya O | F |
| verified_at | timestamptz | Evet | — | O | İ |

Kısıtlar: UNIQUE (campaign_id,starts_at,ends_at,method); CHECK ends_at > starts_at. Artımsal fark işaretli kuruş olabilir. Kampanya FK indeksi mevcut.
