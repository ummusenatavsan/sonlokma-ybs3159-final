# ER diyagramı

Diyagramlar fiziksel tablolardaki tekil FK’leri gösterir. Bileşik kapsam FK’leri ve kısmi benzersizlikler [veri sözlüğünde](veri-sozlugu.md). Noktasız bağımsız yapılar diğer diyagramlarda görünür.

## Temel

```mermaid
erDiagram
    rule_versions {
        uuid id PK

    }
    source_batches {
        uuid id PK

    }
    source_id_map {
        uuid id PK
        uuid batch_id FK
    }
    data_quality_issues {
        uuid id PK
        uuid source_key_id FK
    }
    source_batches ||--o{ source_id_map : batch_id
    source_id_map |o--o{ data_quality_issues : source_key_id
```

## Kimlik ve erişim

```mermaid
erDiagram
    staff_profiles {
        uuid id PK

    }
    roles {
        uuid id PK

    }
    permissions {
        uuid id PK

    }
    staff_roles {
        uuid id PK
        uuid staff_id FK
        uuid role_id FK
    }
    role_permissions {
        uuid id PK
        uuid role_id FK
        uuid permission_id FK
    }
    audit_logs {
        uuid id PK
        uuid staff_id FK
        uuid rule_version_id FK
    }
    students {
        uuid id PK

    }
    volunteers {
        uuid id PK

    }
    student_verification_events {
        uuid id PK
        uuid student_id FK
        uuid reviewer_staff_id FK
    }
    volunteer_verification_events {
        uuid id PK
        uuid volunteer_id FK
    }
    student_activity_events {
        uuid id PK
        uuid student_id FK
    }
    communication_consents {
        uuid id PK
        uuid student_id FK
        uuid volunteer_id FK
    }
    consent_events {
        uuid id PK
        uuid consent_id FK
    }
    staff_profiles ||--o{ staff_roles : staff_id
    roles ||--o{ staff_roles : role_id
    roles ||--o{ role_permissions : role_id
    permissions ||--o{ role_permissions : permission_id
    staff_profiles |o--o{ audit_logs : staff_id
    rule_versions |o--o{ audit_logs : rule_version_id
    students ||--o{ student_verification_events : student_id
    staff_profiles |o--o{ student_verification_events : reviewer_staff_id
    volunteers ||--o{ volunteer_verification_events : volunteer_id
    students ||--o{ student_activity_events : student_id
    students |o--o{ communication_consents : student_id
    volunteers |o--o{ communication_consents : volunteer_id
    communication_consents ||--o{ consent_events : consent_id
```

## Katalog ve işlem

```mermaid
erDiagram
    businesses {
        uuid id PK

    }
    business_memberships {
        uuid id PK
        uuid business_id FK
    }
    packages {
        uuid id PK
        uuid business_id FK
    }
    package_contents {
        uuid id PK
        uuid package_id FK
    }
    package_price_history {
        uuid id PK
        uuid package_id FK
    }
    business_badge_history {
        uuid id PK
        uuid business_id FK
        uuid rule_version_id FK
    }
    student_badge_history {
        uuid id PK
        uuid student_id FK
        uuid rule_version_id FK
    }
    pickup_windows {
        uuid id PK
        uuid business_id FK
    }
    daily_package_availability {
        uuid id PK
        uuid package_id FK
        uuid pickup_window_id FK
        uuid business_id FK
    }
    reservations {
        uuid id PK
        uuid student_id FK
        uuid business_id FK
        uuid pickup_window_id FK
    }
    reservation_items {
        uuid id PK
        uuid reservation_id FK
        uuid package_id FK
        uuid business_id FK
    }
    reservation_status_events {
        uuid id PK
        uuid reservation_id FK
        uuid staff_id FK
    }
    payment_records {
        uuid id PK
        uuid reservation_id FK
        uuid business_id FK
    }
    business_settlements {
        uuid id PK
        uuid business_id FK
    }
    business_settlement_items {
        uuid id PK
        uuid settlement_id FK
        uuid reservation_id FK
        uuid rule_version_id FK
    }
    customer_interactions {
        uuid id PK
        uuid student_id FK
        uuid business_id FK
    }
    businesses ||--o{ business_memberships : business_id
    businesses ||--o{ packages : business_id
    packages ||--o{ package_contents : package_id
    packages ||--o{ package_price_history : package_id
    businesses ||--o{ business_badge_history : business_id
    rule_versions |o--o{ business_badge_history : rule_version_id
    students ||--o{ student_badge_history : student_id
    rule_versions |o--o{ student_badge_history : rule_version_id
    businesses ||--o{ pickup_windows : business_id
    packages ||--o{ daily_package_availability : package_id
    pickup_windows ||--o{ daily_package_availability : pickup_window_id
    businesses ||--o{ daily_package_availability : business_id
    students ||--o{ reservations : student_id
    businesses ||--o{ reservations : business_id
    pickup_windows |o--o{ reservations : pickup_window_id
    reservations ||--o{ reservation_items : reservation_id
    packages ||--o{ reservation_items : package_id
    businesses ||--o{ reservation_items : business_id
    reservations ||--o{ reservation_status_events : reservation_id
    staff_profiles |o--o{ reservation_status_events : staff_id
    reservations ||--o{ payment_records : reservation_id
    businesses ||--o{ payment_records : business_id
    businesses ||--o{ business_settlements : business_id
    business_settlements ||--o{ business_settlement_items : settlement_id
    reservations ||--o| business_settlement_items : reservation_id
    rule_versions ||--o{ business_settlement_items : rule_version_id
    students ||--o{ customer_interactions : student_id
    businesses |o--o{ customer_interactions : business_id
```

## Pazarlama

```mermaid
erDiagram
    campaigns {
        uuid id PK

    }
    campaign_audiences {
        uuid id PK
        uuid campaign_id FK
        uuid student_id FK
        uuid consent_event_id FK
    }
    campaign_events {
        uuid id PK
        uuid campaign_id FK
        uuid student_id FK
        uuid reservation_id FK
    }
    campaign_costs {
        uuid id PK
        uuid campaign_id FK
    }
    campaign_attributions {
        uuid id PK
        uuid reservation_id FK
        uuid touch_event_id FK
        uuid consent_event_id FK
        uuid rule_version_id FK
    }
    promotion_codes {
        uuid id PK
        uuid campaign_id FK
    }
    promotion_redemptions {
        uuid id PK
        uuid promotion_id FK
        uuid reservation_id FK
    }
    campaign_effect_studies {
        uuid id PK
        uuid campaign_id FK
    }
    campaigns ||--o{ campaign_effect_studies : campaign_id
    campaigns ||--o{ campaign_audiences : campaign_id
    students ||--o{ campaign_audiences : student_id
    consent_events |o--o{ campaign_audiences : consent_event_id
    campaigns ||--o{ campaign_events : campaign_id
    students |o--o{ campaign_events : student_id
    reservations |o--o{ campaign_events : reservation_id
    campaigns ||--o{ campaign_costs : campaign_id
    reservations ||--o| campaign_attributions : reservation_id
    campaign_events ||--o{ campaign_attributions : touch_event_id
    consent_events ||--o{ campaign_attributions : consent_event_id
    rule_versions ||--o{ campaign_attributions : rule_version_id
    campaigns |o--o{ promotion_codes : campaign_id
    promotion_codes ||--o{ promotion_redemptions : promotion_id
    reservations ||--o{ promotion_redemptions : reservation_id
```

## Destek

```mermaid
erDiagram
    support_tickets {
        uuid id PK
        uuid student_id FK
        uuid volunteer_id FK
        uuid business_id FK
        uuid reservation_id FK
    }
    support_messages {
        uuid id PK
        uuid ticket_id FK
        uuid staff_id FK
    }
    support_status_events {
        uuid id PK
        uuid ticket_id FK
        uuid staff_id FK
    }
    support_assignments {
        uuid id PK
        uuid ticket_id FK
        uuid staff_id FK
    }
    support_sla_policies {
        uuid id PK
        uuid rule_version_id FK
    }
    support_sla_commitments {
        uuid id PK
        uuid ticket_id FK
        uuid policy_id FK
    }
    complaint_reviews {
        uuid id PK
        uuid ticket_id FK
        uuid business_id FK
        uuid reviewer_staff_id FK
        uuid rule_version_id FK
    }
    business_trust_events {
        uuid id PK
        uuid business_id FK
        uuid complaint_review_id FK
    }
    compensation_coupons {
        uuid id PK
        uuid complaint_review_id FK
        uuid promotion_id FK
        uuid approved_by FK
    }
    satisfaction_responses {
        uuid id PK
        uuid ticket_id FK
    }
    students |o--o{ support_tickets : student_id
    volunteers |o--o{ support_tickets : volunteer_id
    businesses |o--o{ support_tickets : business_id
    reservations |o--o{ support_tickets : reservation_id
    support_tickets ||--o{ support_messages : ticket_id
    staff_profiles |o--o{ support_messages : staff_id
    support_tickets ||--o{ support_status_events : ticket_id
    staff_profiles |o--o{ support_status_events : staff_id
    support_tickets ||--o{ support_assignments : ticket_id
    staff_profiles ||--o{ support_assignments : staff_id
    rule_versions ||--o{ support_sla_policies : rule_version_id
    support_tickets ||--o| support_sla_commitments : ticket_id
    support_sla_policies ||--o{ support_sla_commitments : policy_id
    support_tickets ||--o{ complaint_reviews : ticket_id
    businesses ||--o{ complaint_reviews : business_id
    staff_profiles |o--o{ complaint_reviews : reviewer_staff_id
    rule_versions |o--o{ complaint_reviews : rule_version_id
    businesses ||--o{ business_trust_events : business_id
    complaint_reviews ||--o{ business_trust_events : complaint_review_id
    complaint_reviews ||--o| compensation_coupons : complaint_review_id
    promotion_codes |o--o| compensation_coupons : promotion_id
    staff_profiles |o--o{ compensation_coupons : approved_by
    support_tickets ||--o| satisfaction_responses : ticket_id
```

## Dayanışma

```mermaid
erDiagram
    suspended_contributions {
        uuid id PK
        uuid volunteer_id FK
        uuid package_id FK
    }
    contribution_payment_records {
        uuid id PK
        uuid contribution_id FK
    }
    suspended_package_units {
        uuid id PK
        uuid contribution_id FK
        uuid package_id FK
        uuid pickup_window_id FK
    }
    suspended_package_allocations {
        uuid id PK
        uuid unit_id FK
        uuid reservation_item_id FK
        uuid package_id FK
        uuid rule_version_id FK
    }
    suspended_package_events {
        uuid id PK
        uuid contribution_id FK
        uuid unit_id FK
        uuid allocation_id FK
        uuid pickup_window_id FK
    }
    allocation_requests {
        uuid id PK
        uuid student_id FK
        uuid unit_id FK
        uuid allocation_id FK
    }
    volunteers ||--o{ suspended_contributions : volunteer_id
    packages ||--o{ suspended_contributions : package_id
    suspended_contributions ||--o{ contribution_payment_records : contribution_id
    suspended_contributions ||--o{ suspended_package_units : contribution_id
    packages ||--o{ suspended_package_units : package_id
    pickup_windows |o--o{ suspended_package_units : pickup_window_id
    suspended_package_units ||--o{ suspended_package_allocations : unit_id
    reservation_items ||--o{ suspended_package_allocations : reservation_item_id
    packages ||--o{ suspended_package_allocations : package_id
    rule_versions |o--o{ suspended_package_allocations : rule_version_id
    suspended_contributions ||--o{ suspended_package_events : contribution_id
    suspended_package_units |o--o{ suspended_package_events : unit_id
    suspended_package_allocations |o--o{ suspended_package_events : allocation_id
    pickup_windows |o--o{ suspended_package_events : pickup_window_id
    students ||--o{ allocation_requests : student_id
    suspended_package_units ||--o{ allocation_requests : unit_id
    suspended_package_allocations |o--o| allocation_requests : allocation_id
```

