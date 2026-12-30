-- Bu uç yalnız sunucunun taramayı tamamladığı PDF nesneleri için çağrılır.
create function public.submit_scanned_student_verification(student_uuid uuid, request_uuid uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  current_status public.student_verification_status;
  object_name text := student_uuid::text || '/' || request_uuid::text || '.pdf';
begin
  if request_uuid is null or not exists (
    select 1 from auth.users where id = student_uuid and email_confirmed_at is not null and not is_anonymous
  ) then
    raise exception using errcode = '42501', message = 'verified_student_required';
  end if;

  select verification_status into current_status from public.student_profiles
  where profile_id = student_uuid for update;
  if not found then
    raise exception using errcode = '42501', message = 'verified_student_required';
  end if;
  if exists (
    select 1 from public.verification_requests where id = request_uuid and student_id = student_uuid
      and document_path = object_name and document_scan_status = 'clean'
  ) then
    return request_uuid;
  end if;
  if current_status not in ('not_submitted', 'rejected', 'resubmit_required') then
    raise exception using errcode = '23514', message = 'student_submission_status_conflict';
  end if;
  if not exists (
    select 1 from storage.objects
    where bucket_id = 'student-verification-documents' and name = object_name
  ) then
    raise exception using errcode = '23514', message = 'scanned_document_missing';
  end if;

  insert into public.verification_requests (id, student_id, student_status, document_path, document_scan_status)
  values (request_uuid, student_uuid, 'pending', object_name, 'clean');
  update public.student_profiles set verification_status = 'pending' where profile_id = student_uuid;
  insert into public.notifications (recipient_id, event_type, event_key, title)
  values (student_uuid, 'verification_submitted', request_uuid::text || ':submitted', 'Belge incelemeye alındı');
  return request_uuid;
end;
$$;

create function public.review_student_verification(
  request_uuid uuid, decision public.student_verification_status, reason text default null
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  submission public.verification_requests%rowtype;
  review_reason text := nullif(btrim(reason, E' \t\r\n'), '');
  event_name text := 'verification_' || decision::text;
begin
  if not sonlokma_private.is_admin() then
    raise exception using errcode = '42501', message = 'admin_mfa_required';
  end if;
  if decision is null or decision not in ('approved', 'rejected', 'resubmit_required')
     or (decision <> 'approved' and review_reason is null)
     or char_length(review_reason) > 400 then
    raise exception using errcode = '22023', message = 'invalid_student_decision';
  end if;

  select * into submission from public.verification_requests
  where id = request_uuid and student_id is not null for update;
  if not found or submission.student_status <> 'pending' or submission.document_scan_status <> 'clean' then
    raise exception using errcode = '23514', message = 'student_review_status_conflict';
  end if;

  update public.student_profiles set verification_status = decision
  where profile_id = submission.student_id and verification_status = 'pending';
  if not found then
    raise exception using errcode = '23514', message = 'student_review_status_conflict';
  end if;
  update public.verification_requests
  set student_status = decision, reviewed_by = auth.uid(), reviewed_at = statement_timestamp(),
    decision_reason = review_reason
  where id = request_uuid;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, previous_status, new_status, decision_reason)
  values (auth.uid(), event_name, 'verification_requests', request_uuid, 'pending', decision::text, review_reason);
  insert into public.notifications (recipient_id, event_type, event_key, title)
  values (submission.student_id, event_name, request_uuid::text || ':' || decision::text,
    case decision when 'approved' then 'Öğrenci hesabınız doğrulandı'
      when 'rejected' then 'Öğrenci belgeniz onaylanmadı' else 'Yeni öğrenci belgesi gerekiyor' end);
end;
$$;

create function public.review_business_account(
  business_uuid uuid, expected_revision integer, decision public.business_verification_status,
  reason text default null, qualifications_checked boolean default false
)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  business public.business_profiles%rowtype;
  review_reason text := nullif(btrim(reason, E' \t\r\n'), '');
  event_name text := 'business_' || decision::text;
  new_revision integer;
begin
  if not sonlokma_private.is_admin() then
    raise exception using errcode = '42501', message = 'admin_mfa_required';
  end if;
  if decision is null or char_length(review_reason) > 400
     or (decision in ('rejected', 'suspended') and review_reason is null)
     or (decision = 'approved' and qualifications_checked is distinct from true) then
    raise exception using errcode = '22023', message = 'invalid_business_decision';
  end if;
  select * into business from public.business_profiles where id = business_uuid and not is_demo for update;
  if not found or business.decision_revision is distinct from expected_revision
     or not (
       (business.verification_status = 'pending' and decision in ('approved', 'rejected'))
       or (business.verification_status = 'approved' and decision = 'suspended')
       or (business.verification_status in ('rejected', 'suspended') and decision = 'pending')
     ) then
    raise exception using errcode = '23514', message = 'business_review_status_conflict';
  end if;
  if decision = 'approved' and not exists (
    select 1 from auth.users where id = business.owner_id and email_confirmed_at is not null and not is_anonymous
  ) then
    raise exception using errcode = '23514', message = 'business_email_unverified';
  end if;

  update public.business_profiles
  set verification_status = decision, decision_revision = decision_revision + 1,
    qualification_confirmed_at = case when decision = 'approved' then statement_timestamp() else null end
  where id = business_uuid returning decision_revision into new_revision;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, previous_status, new_status, decision_reason)
  values (auth.uid(), event_name, 'business_profiles', business_uuid, business.verification_status::text,
    decision::text, review_reason);
  if decision in ('approved', 'rejected') then
    insert into public.notifications (recipient_id, event_type, event_key, title)
    values (business.owner_id, event_name, business_uuid::text || ':' || new_revision::text,
      case when decision = 'approved' then 'İşletme hesabınız onaylandı' else 'İşletme başvurunuz onaylanmadı' end);
  end if;
  return new_revision;
end;
$$;

create function public.admin_verification_overview()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not sonlokma_private.is_admin() then
    raise exception using errcode = '42501', message = 'admin_mfa_required';
  end if;
  return jsonb_build_object(
    'students_total', (select count(*) from public.student_profiles),
    'students_approved', (select count(*) from public.student_profiles where verification_status = 'approved'),
    'student_requests_pending', (select count(*) from public.verification_requests where student_status = 'pending'),
    'student_requests_rejected', (select count(*) from public.verification_requests where student_status = 'rejected'),
    'businesses_total', (select count(*) from public.business_profiles where not is_demo),
    'businesses_approved', (select count(*) from public.business_profiles where not is_demo and verification_status = 'approved'),
    'businesses_pending', (select count(*) from public.business_profiles where not is_demo and verification_status = 'pending')
  );
end;
$$;

revoke all on function public.submit_scanned_student_verification(uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function public.review_student_verification(uuid, public.student_verification_status, text) from public, anon, authenticated, service_role;
revoke all on function public.review_business_account(uuid, integer, public.business_verification_status, text, boolean) from public, anon, authenticated, service_role;
revoke all on function public.admin_verification_overview() from public, anon, authenticated, service_role;
grant execute on function public.submit_scanned_student_verification(uuid, uuid) to service_role;
grant execute on function public.review_student_verification(uuid, public.student_verification_status, text) to authenticated;
grant execute on function public.review_business_account(uuid, integer, public.business_verification_status, text, boolean) to authenticated;
grant execute on function public.admin_verification_overview() to authenticated;

create function sonlokma_private.check_product_publication()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.is_published then
    perform 1 from public.business_profiles
    where id = new.business_id and verification_status = 'approved'
      and qualification_confirmed_at is not null and not is_demo
    for share;
    if not found then
      raise exception using errcode = '23514', message = 'business_publication_not_allowed';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function sonlokma_private.check_product_publication() from public, anon, authenticated;
create trigger sonlokma_check_product_publication
before insert or update of business_id, is_published on public.products
for each row execute function sonlokma_private.check_product_publication();

create function sonlokma_private.notify_registration()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_table_name = 'student_profiles' then
    insert into public.notifications (recipient_id, event_type, event_key, title)
    values (new.profile_id, 'student_registered', 'student:' || new.profile_id::text, 'Öğrenci hesabınız oluşturuldu')
    on conflict (recipient_id, event_key) do nothing;
  elsif not new.is_demo then
    insert into public.notifications (recipient_id, event_type, event_key, title)
    values (new.owner_id, 'business_registered', 'business:' || new.id::text, 'İşletme başvurunuz oluşturuldu')
    on conflict (recipient_id, event_key) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function sonlokma_private.notify_registration() from public, anon, authenticated;
create trigger sonlokma_student_registered after insert on public.student_profiles
for each row execute function sonlokma_private.notify_registration();
create trigger sonlokma_business_registered after insert on public.business_profiles
for each row execute function sonlokma_private.notify_registration();
