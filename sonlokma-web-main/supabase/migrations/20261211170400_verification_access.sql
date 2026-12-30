-- Yönetici okuma politikaları ve yeni karar uçları aynı sunucu denetimini kullanır.
create or replace function sonlokma_private.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'aal' = 'aal2', false) and exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

alter table public.verification_requests
  add column decision_reason text check (decision_reason is null or char_length(btrim(decision_reason)) between 1 and 400),
  add column document_scan_status text not null default 'not_scanned'
    check (document_scan_status in ('not_scanned', 'clean', 'blocked')),
  add constraint verification_scan_requires_document
    check (document_scan_status = 'not_scanned' or (student_id is not null and document_path is not null));

alter table public.business_profiles
  add column decision_revision integer not null default 0 check (decision_revision >= 0),
  add column qualification_confirmed_at timestamptz;

create or replace function sonlokma_private.is_approved_business(business_uuid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.business_profiles
    where id = business_uuid and not is_demo and verification_status = 'approved'
      and qualification_confirmed_at is not null
  );
$$;

alter table public.audit_logs
  add column previous_status text,
  add column new_status text,
  add column decision_reason text check (decision_reason is null or char_length(btrim(decision_reason)) between 1 and 400);

create index verification_review_queue_idx on public.verification_requests(created_at, id)
  where student_status = 'pending' and document_scan_status = 'clean';
