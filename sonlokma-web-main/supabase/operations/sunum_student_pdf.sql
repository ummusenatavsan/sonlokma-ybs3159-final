-- SonLokma-Sunum (noadlfacwtrboclbwtil). Sadece Edge Function erişebilir.
begin;
do $$ begin
  if to_regprocedure('sonlokma_private.presentation_orders(uuid)') is null or not exists (
    select from storage.buckets where id='student-verification-documents'
      and not public and file_size_limit=5000000
  ) then raise exception 'private_sunum_bucket_required'; end if;
end $$;
create or replace function public.queue_student_pdf(student_uuid uuid, request_uuid uuid, file_ext text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  current_status public.student_verification_status;
  object_name text := student_uuid::text || '/' || request_uuid::text || '.' || file_ext;
begin
  if file_ext is null or file_ext <> 'pdf' or request_uuid is null or not exists (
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
      and document_path = object_name and document_scan_status = 'not_scanned'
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
    raise exception using errcode = '23514', message = 'document_missing';
  end if;

  insert into public.verification_requests (id, student_id, student_status, document_path, document_scan_status)
  values (request_uuid, student_uuid, 'pending', object_name, 'not_scanned');
  update public.student_profiles set verification_status = 'pending' where profile_id = student_uuid;
  insert into public.notifications (recipient_id, event_type, event_key, title)
  values (student_uuid, 'verification_submitted', request_uuid::text || ':submitted', 'Öğrenci belgen alındı');
  return request_uuid;
end;
$$;


revoke all on function public.queue_student_pdf(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.queue_student_pdf(uuid,uuid,text) to service_role;

commit;
