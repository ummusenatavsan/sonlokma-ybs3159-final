-- Aşama 04 taslağı. Yalnız izole PostgreSQL doğrulamasında kullanılır.
begin;
create schema crm;
create domain crm.kurus as bigint check (value >= 0);

create table crm.rule_versions (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  version integer not null,
  effective_at timestamptz not null,
  published_at timestamptz,
  unique(code,version)
);

create table crm.source_batches (
  id uuid primary key default gen_random_uuid(),
  source_key text not null,
  fingerprint text not null,
  synthetic boolean not null,
  coverage_start timestamptz,
  coverage_end timestamptz,
  seed bigint,
  imported_at timestamptz not null default now(),
  unique(source_key,fingerprint),
  check(coverage_end is null or coverage_start is null or coverage_end >= coverage_start)
);

create table crm.source_id_map (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references crm.source_batches(id) on delete restrict,
  source_entity text not null,
  source_id text not null,
  target_entity text not null,
  target_id uuid not null,
  unique(batch_id,source_entity,source_id)
);
create index source_id_map_batch_id_ix on crm.source_id_map (batch_id);

create table crm.data_quality_issues (
  id uuid primary key default gen_random_uuid(),
  source_key_id uuid references crm.source_id_map(id) on delete restrict,
  code text not null,
  explanation text not null,
  detected_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index data_quality_issues_source_key_id_ix on crm.data_quality_issues (source_key_id);

create table crm.staff_profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid,
  display_name text not null,
  active boolean not null default true,
  archived_at timestamptz,
  unique(auth_user_id)
);

create table crm.roles (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  label text not null,
  unique(code),
  check(code in ('ADMIN','MARKETING','SUPPORT'))
);

create table crm.permissions (
  id uuid primary key default gen_random_uuid(),
  resource text not null,
  action text not null,
  unique(resource,action)
);

create table crm.staff_roles (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references crm.staff_profiles(id) on delete restrict,
  role_id uuid not null references crm.roles(id) on delete restrict,
  effective_at timestamptz not null default now(),
  revoked_at timestamptz,
  check(revoked_at is null or revoked_at >= effective_at)
);
create index staff_roles_staff_id_ix on crm.staff_roles (staff_id);
create index staff_roles_role_id_ix on crm.staff_roles (role_id);

create table crm.role_permissions (
  id uuid primary key default gen_random_uuid(),
  role_id uuid not null references crm.roles(id) on delete restrict,
  permission_id uuid not null references crm.permissions(id) on delete restrict,
  unique(role_id,permission_id)
);
create index role_permissions_role_id_ix on crm.role_permissions (role_id);
create index role_permissions_permission_id_ix on crm.role_permissions (permission_id);

create table crm.audit_logs (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid references crm.staff_profiles(id) on delete restrict,
  actor_kind text not null,
  action text not null,
  target_entity text not null,
  target_id uuid not null,
  request_id uuid,
  occurred_at timestamptz not null default now(),
  rule_version_id uuid references crm.rule_versions(id) on delete restrict,
  outcome text not null
);
create index audit_logs_staff_id_ix on crm.audit_logs (staff_id);
create index audit_logs_rule_version_id_ix on crm.audit_logs (rule_version_id);

create table crm.students (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid,
  display_name text not null,
  created_at timestamptz not null,
  acquisition_channel text,
  account_status text not null,
  archived_at timestamptz,
  unique(auth_user_id)
);

create table crm.volunteers (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid,
  display_name text not null,
  email text,
  created_at timestamptz not null,
  archived_at timestamptz,
  unique(auth_user_id)
);

create table crm.student_verification_events (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references crm.students(id) on delete restrict,
  status text not null,
  occurred_at timestamptz,
  recorded_at timestamptz not null default now(),
  reviewer_staff_id uuid references crm.staff_profiles(id) on delete restrict,
  evidence_ref text,
  check(status in ('verified','pending','rejected','revoked')),
  check(occurred_at is null or occurred_at <= recorded_at)
);
create index student_verification_events_student_id_ix on crm.student_verification_events (student_id);
create index student_verification_events_reviewer_staff_id_ix on crm.student_verification_events (reviewer_staff_id);

create table crm.volunteer_verification_events (
  id uuid primary key default gen_random_uuid(),
  volunteer_id uuid not null references crm.volunteers(id) on delete restrict,
  status text not null,
  occurred_at timestamptz,
  recorded_at timestamptz not null default now(),
  check(status in ('verified','pending','revoked')),
  check(occurred_at is null or occurred_at <= recorded_at)
);
create index volunteer_verification_events_volunteer_id_ix on crm.volunteer_verification_events (volunteer_id);

create table crm.student_activity_events (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references crm.students(id) on delete restrict,
  event_type text not null,
  occurred_at timestamptz not null,
  channel text
);
create index student_activity_events_student_id_ix on crm.student_activity_events (student_id);

create table crm.communication_consents (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references crm.students(id) on delete restrict,
  volunteer_id uuid references crm.volunteers(id) on delete restrict,
  channel text not null,
  check(num_nonnulls(student_id,volunteer_id)=1),
  unique(student_id,channel),
  unique(volunteer_id,channel)
);
create index communication_consents_student_id_ix on crm.communication_consents (student_id);
create index communication_consents_volunteer_id_ix on crm.communication_consents (volunteer_id);

create table crm.consent_events (
  id uuid primary key default gen_random_uuid(),
  consent_id uuid not null references crm.communication_consents(id) on delete restrict,
  status text not null,
  occurred_at timestamptz not null,
  evidence_ref text,
  check(status in ('granted','denied','withdrawn'))
);
create index consent_events_consent_id_ix on crm.consent_events (consent_id);

create table crm.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  joined_at timestamptz,
  address text,
  latitude numeric,
  longitude numeric,
  contact_phone text,
  contact_email text,
  partnership_status text not null,
  rating_catalog numeric,
  rating_source text,
  rating_verified_at timestamptz,
  trust_baseline numeric,
  archived_at timestamptz,
  check(latitude between -90 and 90),
  check(longitude between -180 and 180),
  check((latitude is null)=(longitude is null)),
  check(rating_catalog between 0 and 5),
  check(trust_baseline between 0 and 100)
);

create table crm.business_memberships (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references crm.businesses(id) on delete restrict,
  auth_user_id uuid not null,
  archived_at timestamptz,
  unique(business_id,auth_user_id)
);
create index business_memberships_business_id_ix on crm.business_memberships (business_id);

create table crm.packages (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references crm.businesses(id) on delete restrict,
  name text not null,
  category text not null,
  description text,
  image_path text,
  possible_allergens text,
  allergens_verified boolean not null default false,
  archived_at timestamptz,
  unique(id,business_id)
);
create index packages_business_id_ix on crm.packages (business_id);

create table crm.package_contents (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references crm.packages(id) on delete restrict,
  ordinal integer not null,
  label text not null,
  unique(package_id,ordinal),
  check(ordinal>0)
);
create index package_contents_package_id_ix on crm.package_contents (package_id);

create table crm.package_price_history (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references crm.packages(id) on delete restrict,
  kind text not null,
  amount_kurus crm.kurus not null,
  effective_at timestamptz,
  observed_at timestamptz not null,
  evidence_ref text,
  verified_at timestamptz,
  unique(package_id,kind,effective_at),
  check(kind in ('sale','reference'))
);
create index package_price_history_package_id_ix on crm.package_price_history (package_id);

create table crm.business_badge_history (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references crm.businesses(id) on delete restrict,
  badge_code text not null,
  effective_at timestamptz,
  recorded_at timestamptz not null default now(),
  rule_version_id uuid references crm.rule_versions(id) on delete restrict,
  origin text not null,
  check(badge_code in ('ogrenci-dostu','guvenilir-esnaf','sifir-atik-elcisi'))
);
create index business_badge_history_business_id_ix on crm.business_badge_history (business_id);
create index business_badge_history_rule_version_id_ix on crm.business_badge_history (rule_version_id);

create table crm.student_badge_history (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references crm.students(id) on delete restrict,
  previous_badge_code text,
  badge_code text not null,
  delivered_count integer not null,
  effective_at timestamptz,
  recorded_at timestamptz not null default now(),
  rule_version_id uuid references crm.rule_versions(id) on delete restrict,
  origin text not null,
  check(delivered_count>=0),
  check(badge_code in ('yeni-kurtarici','bilincli-tuketici','dayanisma-dostu','sonlokma-elcisi')),
  check(previous_badge_code is null or previous_badge_code in ('yeni-kurtarici','bilincli-tuketici','dayanisma-dostu','sonlokma-elcisi'))
);
create index student_badge_history_student_id_ix on crm.student_badge_history (student_id);
create index student_badge_history_rule_version_id_ix on crm.student_badge_history (rule_version_id);

create table crm.pickup_windows (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references crm.businesses(id) on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  verified_at timestamptz,
  unique(id,business_id),
  check(ends_at>starts_at)
);
create index pickup_windows_business_id_ix on crm.pickup_windows (business_id);

create table crm.daily_package_availability (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references crm.packages(id) on delete restrict,
  pickup_window_id uuid not null references crm.pickup_windows(id) on delete restrict,
  business_id uuid not null references crm.businesses(id) on delete restrict,
  offer_quantity integer not null,
  available_until timestamptz,
  published_at timestamptz,
  withdrawn_at timestamptz,
  unique(package_id,pickup_window_id),
  check(offer_quantity>=0),
  foreign key(package_id,business_id) references crm.packages(id,business_id),
  foreign key(pickup_window_id,business_id) references crm.pickup_windows(id,business_id)
);
create index daily_package_availability_package_id_ix on crm.daily_package_availability (package_id);
create index daily_package_availability_pickup_window_id_ix on crm.daily_package_availability (pickup_window_id);
create index daily_package_availability_business_id_ix on crm.daily_package_availability (business_id);

create table crm.reservations (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references crm.students(id) on delete restrict,
  business_id uuid not null references crm.businesses(id) on delete restrict,
  pickup_window_id uuid references crm.pickup_windows(id) on delete restrict,
  kind text not null,
  booked_at timestamptz not null,
  scheduled_at_source timestamptz,
  current_status text not null,
  source_eligibility_status text,
  archived_at timestamptz,
  unique(id,business_id,kind),
  unique(id,student_id),
  unique(id,student_id,kind),
  check(kind in ('standard','suspended')),
  check(current_status in ('reserved','delivered','canceled','no_show')),
  foreign key(pickup_window_id,business_id) references crm.pickup_windows(id,business_id)
);
create index reservations_student_id_ix on crm.reservations (student_id);
create index reservations_business_id_ix on crm.reservations (business_id);
create index reservations_pickup_window_id_ix on crm.reservations (pickup_window_id);

create table crm.reservation_items (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references crm.reservations(id) on delete restrict,
  package_id uuid not null references crm.packages(id) on delete restrict,
  business_id uuid not null references crm.businesses(id) on delete restrict,
  kind text not null,
  ordered_quantity integer not null,
  delivered_quantity integer not null default 0,
  unit_price_kurus crm.kurus not null,
  source_unit_price_kurus crm.kurus,
  reference_unit_price_kurus crm.kurus,
  reference_price_verified_at timestamptz,
  unique(id,kind),
  unique(id,kind,package_id),
  check(ordered_quantity>0 and delivered_quantity between 0 and ordered_quantity),
  check(kind <> 'suspended' or unit_price_kurus=0),
  foreign key(reservation_id,business_id,kind) references crm.reservations(id,business_id,kind),
  foreign key(package_id,business_id) references crm.packages(id,business_id)
);
create index reservation_items_reservation_id_ix on crm.reservation_items (reservation_id);
create index reservation_items_package_id_ix on crm.reservation_items (package_id);
create index reservation_items_business_id_ix on crm.reservation_items (business_id);

create table crm.reservation_status_events (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references crm.reservations(id) on delete restrict,
  status text not null,
  occurred_at timestamptz,
  recorded_at timestamptz not null default now(),
  reason text,
  actor_kind text,
  staff_id uuid references crm.staff_profiles(id) on delete restrict,
  check(status in ('reserved','delivered','canceled','no_show'))
);
create index reservation_status_events_reservation_id_ix on crm.reservation_status_events (reservation_id);
create index reservation_status_events_staff_id_ix on crm.reservation_status_events (staff_id);

create table crm.payment_records (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references crm.reservations(id) on delete restrict,
  business_id uuid not null references crm.businesses(id) on delete restrict,
  kind text not null default 'standard',
  external_reference text,
  amount_kurus crm.kurus not null,
  status text not null,
  occurred_at timestamptz,
  mode text not null,
  check(kind='standard'),
  foreign key(reservation_id,business_id,kind) references crm.reservations(id,business_id,kind)
);
create index payment_records_reservation_id_ix on crm.payment_records (reservation_id);
create index payment_records_business_id_ix on crm.payment_records (business_id);

create table crm.business_settlements (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references crm.businesses(id) on delete restrict,
  external_reference text,
  status text not null,
  transferred_at timestamptz,
  mode text not null,
  check(status <> 'transferred' or (transferred_at is not null and external_reference is not null))
);
create index business_settlements_business_id_ix on crm.business_settlements (business_id);

create table crm.business_settlement_items (
  id uuid primary key default gen_random_uuid(),
  settlement_id uuid not null references crm.business_settlements(id) on delete restrict,
  business_id uuid not null references crm.businesses(id) on delete restrict,
  kind text not null default 'standard' check (kind='standard'),
  reservation_id uuid not null references crm.reservations(id) on delete restrict,
  gross_kurus crm.kurus not null,
  commission_kurus crm.kurus not null,
  rule_version_id uuid not null references crm.rule_versions(id) on delete restrict,
  unique(reservation_id),
  check(commission_kurus<=gross_kurus)
);
create index business_settlement_items_settlement_id_ix on crm.business_settlement_items (settlement_id);
create index business_settlement_items_reservation_id_ix on crm.business_settlement_items (reservation_id);
create index business_settlement_items_rule_version_id_ix on crm.business_settlement_items (rule_version_id);

create table crm.customer_interactions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references crm.students(id) on delete restrict,
  business_id uuid references crm.businesses(id) on delete restrict,
  channel text not null,
  interaction_type text not null,
  occurred_at timestamptz not null
);
create index customer_interactions_student_id_ix on crm.customer_interactions (student_id);
create index customer_interactions_business_id_ix on crm.customer_interactions (business_id);

create table crm.campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  channel text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  budget_kurus crm.kurus,
  status text not null,
  check(ends_at>=starts_at)
);

create table crm.campaign_audiences (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references crm.campaigns(id) on delete restrict,
  student_id uuid not null references crm.students(id) on delete restrict,
  consent_event_id uuid references crm.consent_events(id) on delete restrict,
  selected_at timestamptz not null,
  unique(campaign_id,student_id)
);
create index campaign_audiences_campaign_id_ix on crm.campaign_audiences (campaign_id);
create index campaign_audiences_student_id_ix on crm.campaign_audiences (student_id);
create index campaign_audiences_consent_event_id_ix on crm.campaign_audiences (consent_event_id);

create table crm.campaign_events (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references crm.campaigns(id) on delete restrict,
  student_id uuid references crm.students(id) on delete restrict,
  reservation_id uuid references crm.reservations(id) on delete restrict,
  kind text not null,
  occurred_at timestamptz not null,
  count integer not null default 1,
  mode text not null,
  evidence_ref text,
  check(count>0)
);
create index campaign_events_campaign_id_ix on crm.campaign_events (campaign_id);
create index campaign_events_student_id_ix on crm.campaign_events (student_id);
create index campaign_events_reservation_id_ix on crm.campaign_events (reservation_id);

create table crm.campaign_costs (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references crm.campaigns(id) on delete restrict,
  occurred_at timestamptz not null,
  amount_kurus crm.kurus not null,
  evidence_ref text,
  mode text not null
);
create index campaign_costs_campaign_id_ix on crm.campaign_costs (campaign_id);

create table crm.campaign_attributions (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references crm.reservations(id) on delete restrict,
  touch_event_id uuid not null references crm.campaign_events(id) on delete restrict,
  consent_event_id uuid not null references crm.consent_events(id) on delete restrict,
  rule_version_id uuid not null references crm.rule_versions(id) on delete restrict,
  attributed_at timestamptz not null,
  unique(reservation_id)
);
create index campaign_attributions_reservation_id_ix on crm.campaign_attributions (reservation_id);
create index campaign_attributions_touch_event_id_ix on crm.campaign_attributions (touch_event_id);
create index campaign_attributions_consent_event_id_ix on crm.campaign_attributions (consent_event_id);
create index campaign_attributions_rule_version_id_ix on crm.campaign_attributions (rule_version_id);

create table crm.promotion_codes (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid references crm.campaigns(id) on delete restrict,
  code text not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  percent numeric,
  unique(code),
  check(percent between 0 and 100),
  check(ends_at is null or ends_at>=starts_at)
);
create index promotion_codes_campaign_id_ix on crm.promotion_codes (campaign_id);

create table crm.promotion_redemptions (
  id uuid primary key default gen_random_uuid(),
  promotion_id uuid not null references crm.promotion_codes(id) on delete restrict,
  reservation_id uuid not null references crm.reservations(id) on delete restrict,
  used_at timestamptz not null,
  discount_kurus crm.kurus not null,
  unique(promotion_id,reservation_id)
);
create index promotion_redemptions_promotion_id_ix on crm.promotion_redemptions (promotion_id);
create index promotion_redemptions_reservation_id_ix on crm.promotion_redemptions (reservation_id);

create table crm.support_tickets (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references crm.students(id) on delete restrict,
  volunteer_id uuid references crm.volunteers(id) on delete restrict,
  business_id uuid references crm.businesses(id) on delete restrict,
  reservation_id uuid references crm.reservations(id) on delete restrict,
  category text not null,
  priority text not null,
  opened_at timestamptz not null,
  current_status text not null,
  archived_at timestamptz,
  check(num_nonnulls(student_id,volunteer_id)=1),
  check(current_status in ('open','in_progress','resolved','closed'))
);
create index support_tickets_student_id_ix on crm.support_tickets (student_id);
create index support_tickets_volunteer_id_ix on crm.support_tickets (volunteer_id);
create index support_tickets_business_id_ix on crm.support_tickets (business_id);
create index support_tickets_reservation_id_ix on crm.support_tickets (reservation_id);

create table crm.support_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references crm.support_tickets(id) on delete restrict,
  staff_id uuid references crm.staff_profiles(id) on delete restrict,
  actor_kind text not null,
  is_public boolean not null default false,
  message text not null,
  occurred_at timestamptz not null,
  check(actor_kind <> 'staff' or staff_id is not null)
);
create index support_messages_ticket_id_ix on crm.support_messages (ticket_id);
create index support_messages_staff_id_ix on crm.support_messages (staff_id);

create table crm.support_status_events (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references crm.support_tickets(id) on delete restrict,
  status text not null,
  occurred_at timestamptz not null,
  staff_id uuid references crm.staff_profiles(id) on delete restrict,
  check(status in ('open','in_progress','resolved','closed'))
);
create index support_status_events_ticket_id_ix on crm.support_status_events (ticket_id);
create index support_status_events_staff_id_ix on crm.support_status_events (staff_id);

create table crm.support_assignments (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references crm.support_tickets(id) on delete restrict,
  staff_id uuid not null references crm.staff_profiles(id) on delete restrict,
  assigned_at timestamptz not null,
  ended_at timestamptz,
  check(ended_at is null or ended_at>=assigned_at)
);
create index support_assignments_ticket_id_ix on crm.support_assignments (ticket_id);
create index support_assignments_staff_id_ix on crm.support_assignments (staff_id);

create table crm.support_sla_policies (
  id uuid primary key default gen_random_uuid(),
  rule_version_id uuid not null references crm.rule_versions(id) on delete restrict,
  priority text not null,
  first_reply_minutes integer not null,
  resolution_minutes integer,
  clock_basis text,
  unique(rule_version_id,priority),
  check(first_reply_minutes>0),
  check(resolution_minutes>0)
);
create index support_sla_policies_rule_version_id_ix on crm.support_sla_policies (rule_version_id);

create table crm.support_sla_commitments (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references crm.support_tickets(id) on delete restrict,
  policy_id uuid not null references crm.support_sla_policies(id) on delete restrict,
  first_reply_due_at timestamptz,
  resolution_due_at timestamptz,
  unique(ticket_id)
);
create index support_sla_commitments_ticket_id_ix on crm.support_sla_commitments (ticket_id);
create index support_sla_commitments_policy_id_ix on crm.support_sla_commitments (policy_id);

create table crm.complaint_reviews (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references crm.support_tickets(id) on delete restrict,
  business_id uuid not null references crm.businesses(id) on delete restrict,
  incident_key text not null,
  category text not null,
  status text not null,
  reviewed_at timestamptz,
  reviewer_staff_id uuid references crm.staff_profiles(id) on delete restrict,
  reversed_at timestamptz,
  rule_version_id uuid references crm.rule_versions(id) on delete restrict,
  unique(business_id,incident_key),
  check(status in ('pending','verified','rejected','reversed')),
  check(status <> 'verified' or (reviewed_at is not null and reviewer_staff_id is not null and rule_version_id is not null))
);
create index complaint_reviews_ticket_id_ix on crm.complaint_reviews (ticket_id);
create index complaint_reviews_business_id_ix on crm.complaint_reviews (business_id);
create index complaint_reviews_reviewer_staff_id_ix on crm.complaint_reviews (reviewer_staff_id);
create index complaint_reviews_rule_version_id_ix on crm.complaint_reviews (rule_version_id);

create table crm.business_trust_events (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references crm.businesses(id) on delete restrict,
  complaint_review_id uuid not null references crm.complaint_reviews(id) on delete restrict,
  event_kind text not null,
  delta numeric not null,
  occurred_at timestamptz not null,
  unique(complaint_review_id,event_kind),
  check((event_kind='deduction' and delta<0) or (event_kind='reversal' and delta>0))
);
create index business_trust_events_business_id_ix on crm.business_trust_events (business_id);
create index business_trust_events_complaint_review_id_ix on crm.business_trust_events (complaint_review_id);

create table crm.compensation_coupons (
  id uuid primary key default gen_random_uuid(),
  complaint_review_id uuid not null references crm.complaint_reviews(id) on delete restrict,
  promotion_id uuid references crm.promotion_codes(id) on delete restrict,
  percent numeric not null,
  status text not null,
  approved_by uuid references crm.staff_profiles(id) on delete restrict,
  approved_at timestamptz,
  unique(complaint_review_id),
  unique(promotion_id),
  check(percent>0 and percent<=100),
  check(status <> 'approved' or (approved_by is not null and approved_at is not null))
);
create index compensation_coupons_complaint_review_id_ix on crm.compensation_coupons (complaint_review_id);
create index compensation_coupons_promotion_id_ix on crm.compensation_coupons (promotion_id);
create index compensation_coupons_approved_by_ix on crm.compensation_coupons (approved_by);

create table crm.satisfaction_responses (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references crm.support_tickets(id) on delete restrict,
  score integer not null,
  received_at timestamptz not null,
  unique(ticket_id),
  check(score between 1 and 5)
);
create index satisfaction_responses_ticket_id_ix on crm.satisfaction_responses (ticket_id);

create table crm.suspended_contributions (
  id uuid primary key default gen_random_uuid(),
  volunteer_id uuid not null references crm.volunteers(id) on delete restrict,
  package_id uuid not null references crm.packages(id) on delete restrict,
  created_at timestamptz not null,
  unit_contribution_kurus crm.kurus not null,
  mode text not null,
  legacy_backfill boolean not null default false,
  unique(id,package_id)
);
create index suspended_contributions_volunteer_id_ix on crm.suspended_contributions (volunteer_id);
create index suspended_contributions_package_id_ix on crm.suspended_contributions (package_id);

create table crm.contribution_payment_records (
  id uuid primary key default gen_random_uuid(),
  contribution_id uuid not null references crm.suspended_contributions(id) on delete restrict,
  external_reference text,
  amount_kurus crm.kurus not null,
  status text not null,
  occurred_at timestamptz,
  mode text not null,
  check(status not in ('paid','simulated_paid') or occurred_at is not null)
);
create index contribution_payment_records_contribution_id_ix on crm.contribution_payment_records (contribution_id);

create table crm.suspended_package_units (
  id uuid primary key default gen_random_uuid(),
  contribution_id uuid not null references crm.suspended_contributions(id) on delete restrict,
  package_id uuid not null references crm.packages(id) on delete restrict,
  ordinal integer not null,
  pickup_window_id uuid references crm.pickup_windows(id) on delete restrict,
  state text not null,
  unique(contribution_id,ordinal),
  unique(id,package_id),
  check(ordinal>0),
  check(state in ('pending','published','allocated','delivered','withdrawn')),
  foreign key(contribution_id,package_id) references crm.suspended_contributions(id,package_id)
);
create index suspended_package_units_contribution_id_ix on crm.suspended_package_units (contribution_id);
create index suspended_package_units_package_id_ix on crm.suspended_package_units (package_id);
create index suspended_package_units_pickup_window_id_ix on crm.suspended_package_units (pickup_window_id);

create table crm.suspended_package_allocations (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references crm.suspended_package_units(id) on delete restrict,
  reservation_item_id uuid not null references crm.reservation_items(id) on delete restrict,
  package_id uuid not null references crm.packages(id) on delete restrict,
  kind text not null default 'suspended',
  allocated_at timestamptz not null,
  ended_at timestamptz,
  outcome text,
  legacy_unverified boolean not null default false,
  eligibility_delivered_count integer,
  rule_version_id uuid references crm.rule_versions(id) on delete restrict,
  unique(unit_id,reservation_item_id),
  check(kind='suspended'),
  check(ended_at is null or ended_at>=allocated_at),
  check((ended_at is null)=(outcome is null)),
  check(outcome in ('delivered','no_show','canceled')),
  check(eligibility_delivered_count>=0),
  foreign key(unit_id,package_id) references crm.suspended_package_units(id,package_id),
  foreign key(reservation_item_id,kind,package_id) references crm.reservation_items(id,kind,package_id)
);
create index suspended_package_allocations_unit_id_ix on crm.suspended_package_allocations (unit_id);
create index suspended_package_allocations_reservation_item_id_ix on crm.suspended_package_allocations (reservation_item_id);
create index suspended_package_allocations_package_id_ix on crm.suspended_package_allocations (package_id);
create index suspended_package_allocations_rule_version_id_ix on crm.suspended_package_allocations (rule_version_id);

create table crm.suspended_package_events (
  id uuid primary key default gen_random_uuid(),
  contribution_id uuid not null references crm.suspended_contributions(id) on delete restrict,
  unit_id uuid references crm.suspended_package_units(id) on delete restrict,
  allocation_id uuid references crm.suspended_package_allocations(id) on delete restrict,
  event_kind text not null,
  occurred_at timestamptz,
  recorded_at timestamptz not null default now(),
  food_safe boolean,
  available boolean,
  pickup_window_id uuid references crm.pickup_windows(id) on delete restrict,
  evaluated_at timestamptz,
  check(event_kind <> 'republished' or (unit_id is not null and allocation_id is not null and food_safe is true and available is true and pickup_window_id is not null and evaluated_at is not null))
);
create index suspended_package_events_contribution_id_ix on crm.suspended_package_events (contribution_id);
create index suspended_package_events_unit_id_ix on crm.suspended_package_events (unit_id);
create index suspended_package_events_allocation_id_ix on crm.suspended_package_events (allocation_id);
create index suspended_package_events_pickup_window_id_ix on crm.suspended_package_events (pickup_window_id);

create table crm.allocation_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references crm.students(id) on delete restrict,
  request_key text not null,
  unit_id uuid not null references crm.suspended_package_units(id) on delete restrict,
  allocation_id uuid references crm.suspended_package_allocations(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique(student_id,request_key),
  unique(allocation_id)
);
create index allocation_requests_student_id_ix on crm.allocation_requests (student_id);
create index allocation_requests_unit_id_ix on crm.allocation_requests (unit_id);
create index allocation_requests_allocation_id_ix on crm.allocation_requests (allocation_id);

-- A partial unique index is also the last line of defense under concurrent requests.
create unique index one_active_role_membership on crm.staff_roles (staff_id, role_id) where revoked_at is null;
create unique index one_current_support_assignment on crm.support_assignments (ticket_id) where ended_at is null;
create unique index one_active_or_delivered_unit on crm.suspended_package_allocations (unit_id)
  where ended_at is null or outcome = 'delivered';
create unique index one_republish_per_ended_allocation on crm.suspended_package_events (allocation_id)
  where event_kind = 'republished';
create unique index volunteer_email_key on crm.volunteers (lower(email)) where email is not null;
create unique index student_provider_event_key on crm.payment_records (mode, external_reference) where external_reference is not null;
create unique index contribution_provider_event_key on crm.contribution_payment_records (mode, external_reference) where external_reference is not null;
create index reservations_student_date on crm.reservations (student_id, booked_at);
create index reservations_business_date on crm.reservations (business_id, booked_at);
create index reservations_type_state_date on crm.reservations (kind, current_status, booked_at);
create index support_queue_date on crm.support_tickets (current_status, opened_at);
create index campaign_events_time on crm.campaign_events (campaign_id, occurred_at);
create index donation_payments_time on crm.contribution_payment_records (occurred_at) where status in ('paid','simulated_paid');
create index source_map_target on crm.source_id_map (target_entity,target_id);
create index reservation_event_time on crm.reservation_status_events (reservation_id, occurred_at, id);
create index support_event_time on crm.support_status_events (ticket_id, occurred_at, id);
create index consent_events_time on crm.consent_events (consent_id, occurred_at, id);
create index suspended_events_time on crm.suspended_package_events (contribution_id, occurred_at, id);

alter table crm.business_settlements add unique (id, business_id);
alter table crm.business_settlement_items
  add foreign key (settlement_id,business_id) references crm.business_settlements(id,business_id),
  add foreign key (reservation_id,business_id,kind) references crm.reservations(id,business_id,kind);
alter table crm.suspended_package_units add unique (id, contribution_id);
alter table crm.suspended_package_allocations add unique (id,unit_id);
alter table crm.suspended_package_events
  add foreign key (unit_id,contribution_id) references crm.suspended_package_units(id,contribution_id),
  add foreign key (allocation_id,unit_id) references crm.suspended_package_allocations(id,unit_id),
  add check (allocation_id is null or unit_id is not null);
alter table crm.complaint_reviews add unique(id,business_id);
alter table crm.business_trust_events add foreign key (complaint_review_id,business_id) references crm.complaint_reviews(id,business_id);
alter table crm.campaign_events add foreign key(reservation_id,student_id) references crm.reservations(id,student_id);
alter table crm.support_tickets add foreign key (reservation_id,student_id) references crm.reservations(id,student_id);

-- Closed by default. A trusted server boundary is specified separately before any grant.
revoke all on schema crm from public;
revoke all on all tables in schema crm from public;
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname='crm' loop
    execute format('alter table crm.%I enable row level security', t.tablename);
  end loop;
  if exists (select from pg_roles where rolname='anon') then
    execute 'revoke all on schema crm from anon';
    execute 'revoke all on all tables in schema crm from anon';
  end if;
  if exists (select from pg_roles where rolname='authenticated') then
    execute 'revoke all on schema crm from authenticated';
    execute 'revoke all on all tables in schema crm from authenticated';
  end if;
end $$;
commit;
