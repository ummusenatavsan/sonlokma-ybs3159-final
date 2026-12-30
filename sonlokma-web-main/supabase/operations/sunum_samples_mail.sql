-- SonLokma-Sunum: site_gmail.sql sonrasında, sadece sabit test belgeleri.
begin;
update storage.buckets set allowed_mime_types=array['application/pdf','image/jpeg','image/png']
where id='student-verification-documents' and not public;
do $$ begin
  if not exists(select from storage.buckets where id='student-verification-documents' and not public
    and file_size_limit<=5000000) then raise exception 'private_bucket_required'; end if;
end $$;
alter table public.verification_requests drop constraint verification_requests_check,
 add constraint verification_requests_check check (
 (student_id is not null and business_id is null and student_status is not null
 and student_status<>'not_submitted' and business_status is null
 and (document_path is null or document_path in
 (student_id::text||'/'||id::text||'.pdf',student_id::text||'/'||id::text||'.jpg',student_id::text||'/'||id::text||'.png')))
 or (student_id is null and business_id is not null and student_status is null
 and business_status is not null and document_path is null));

create or replace function public.submit_scanned_student_verification(student_uuid uuid, request_uuid uuid, file_ext text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  current_status public.student_verification_status;
  object_name text := student_uuid::text || '/' || request_uuid::text || '.' || file_ext;
begin
  if file_ext is null or file_ext not in ('pdf','jpg','png') or request_uuid is null or not exists (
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


revoke all on function public.submit_scanned_student_verification(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.submit_scanned_student_verification(uuid,uuid,text) to service_role;

-- Auth e-posta onayı açık olmalı. Otomatik onaylar ve eski hesaplar kapsam dışıdır.
create or replace function sonlokma_private.register_confirmed_mailbox() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if old.email_confirmed_at is null and new.email_confirmed_at is not null and new.email=old.email
 and old.confirmation_sent_at is not null and nullif(old.confirmation_token,'') is not null
 and not new.is_anonymous and new.deleted_at is null then
   insert into sonlokma_private.verified_mailboxes(account_id) values(new.id) on conflict do nothing;
 end if;
 return new;
end $$;
revoke all on function sonlokma_private.register_confirmed_mailbox() from public,anon,authenticated,service_role;
drop trigger if exists sonlokma_confirm_mailbox on auth.users;
create trigger sonlokma_confirm_mailbox after update of email_confirmed_at on auth.users
 for each row execute function sonlokma_private.register_confirmed_mailbox();

create or replace function sonlokma_private.enqueue_review_mail() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 insert into public.email_events(notification_id,event_type,related_user_id,related_request_id,recipient_email)
 select new.id,new.event_type,u.id,r.id,u.email
 from public.verification_requests r join auth.users u on u.id=r.student_id
 join sonlokma_private.verified_mailboxes m on m.account_id=u.id
 where new.recipient_id=u.id and u.email_confirmed_at is not null and not u.is_anonymous
 and r.reviewed_at is not null and r.reviewed_by is not null and r.document_scan_status='clean'
 and new.event_type='verification_'||r.student_status::text
 and new.event_key=r.id::text||':'||r.student_status::text on conflict do nothing;
 return new;
end $$;
revoke all on function sonlokma_private.enqueue_review_mail() from public,anon,authenticated,service_role;
drop trigger if exists sonlokma_review_mail on public.notifications;
create trigger sonlokma_review_mail after insert on public.notifications for each row
 when(new.event_type in ('verification_approved','verification_rejected','verification_resubmit_required'))
 execute function sonlokma_private.enqueue_review_mail();

create or replace view sonlokma_private.site_mail_candidates as
with recipients as (
 select u.id,u.email from auth.users u
 join sonlokma_private.verified_mailboxes v on v.account_id=u.id
 where u.deleted_at is null and u.email_confirmed_at is not null and not u.is_anonymous
 and (u.banned_until is null or u.banned_until < now())
 and coalesce(u.raw_app_meta_data->>'presentation','false')='false'
 and lower(u.email) !~ '@(example[.](com|net|org)|[^@]*[.](invalid|test|localhost|example))$'
)
select e.id,false as receipt,e.created_at as stamp,u.email
from public.email_events e join recipients u on u.id=e.related_user_id and u.email=e.recipient_email
join sonlokma_private.site_mail_start s on e.created_at>=s.since_at
where ((e.gmail_welcome and e.event_type in ('student_registered','business_registered'))
 or (e.event_type in ('verification_approved','verification_rejected','verification_resubmit_required')
 and exists(select from public.verification_requests r where r.id=e.related_request_id and r.student_id=u.id
 and 'verification_'||r.student_status::text=e.event_type)))
 and ((e.status='pending' and e.next_retry_at<=now()) or (e.status='processing' and e.lease_until<=now()))
union all
select o.id,true,o.booked_at,u.email
from sonlokma_private.student_orders o join recipients u on u.id=o.student_id
join sonlokma_private.site_mail_start s on o.booked_at>=s.since_at
where o.claim_id is null and o.is_demo and o.canceled_at is null and o.delivered_at is null
 and o.pickup_at>now() and not exists(select from sonlokma_private.site_receipts r where r.order_id=o.id);
revoke all on sonlokma_private.site_mail_candidates from public,anon,authenticated,service_role;


create or replace function public.claim_gmail_welcome(only_event uuid default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  selected_id uuid;
  recipient text;
  job jsonb;
begin
  update public.email_events set status='failed', last_error='smtp_unknown',
    lease_token=null, lease_until=null, next_retry_at=null, send_payload=null
    where (gmail_welcome or (only_event is not null and event_type in ('verification_approved','verification_rejected','verification_resubmit_required'))) and status='processing' and lease_until <= now()
      and (only_event is null or id=only_event);
  select id, recipient_email into selected_id, recipient from public.email_events
    where (gmail_welcome or (only_event is not null and event_type in ('verification_approved','verification_rejected','verification_resubmit_required'))) and status='pending' and next_retry_at <= now()
      and (only_event is null or id=only_event)
    order by next_retry_at, id limit 1 for update skip locked;
  if not found then return null; end if;
  job := public.claim_email_event(selected_id);
  if job is null then return null; end if;
  if recipient is null or recipient is distinct from job #>> '{source,email}' then
    perform public.finish_email_event(selected_id, (job->>'lease')::uuid, 'recipient_unavailable');
    return null;
  end if;
  -- Otomatik Auth onayı adres sahipliği kanıtı değildir.
  return jsonb_build_object('id', selected_id, 'lease', job->>'lease', 'key', job->>'key',
    'event', job->>'event', 'email', recipient);
end;
$$;

insert into sonlokma_private.site_mail_start(singleton,since_at) values(true,clock_timestamp()) on conflict do nothing;
commit;
