-- Yalnızca Sunum. Auth otomatik onayı posta kutusu sahipliği sağlamaz.
begin;
-- Kayıt başına tek, kişisel veri içermeyen karşılama iletisi.
-- Kuyruk, hesabın güncel adresiyle olay kaydındaki adresi eşleştirir.
create or replace view sonlokma_private.site_mail_candidates as
with recipients as (
 select u.id,u.email,v.account_id is not null as verified from auth.users u
 left join sonlokma_private.verified_mailboxes v on v.account_id=u.id
 where u.deleted_at is null and u.email_confirmed_at is not null and not u.is_anonymous
 and (u.banned_until is null or u.banned_until < now())
 and coalesce(u.raw_app_meta_data->>'presentation','false')='false'
 and lower(u.email) !~ '@(example[.](com|net|org)|[^@]*[.](invalid|test|localhost|example))$'
)
select e.id,false as receipt,e.created_at as stamp,u.email
from public.email_events e join recipients u on u.id=e.related_user_id and u.email=e.recipient_email
join sonlokma_private.site_mail_start s on e.created_at>=s.since_at
where ((e.gmail_welcome and e.event_type in ('student_registered','business_registered'))
 or (u.verified and e.event_type in ('verification_approved','verification_rejected','verification_resubmit_required')
 and exists(select from public.verification_requests r where r.id=e.related_request_id and r.student_id=u.id
 and 'verification_'||r.student_status::text=e.event_type)))
 and ((e.status='pending' and e.next_retry_at<=now()) or (e.status='processing' and e.lease_until<=now()))
union all
select o.id,true,o.booked_at,u.email
from sonlokma_private.student_orders o join recipients u on u.id=o.student_id
join sonlokma_private.site_mail_start s on o.booked_at>=s.since_at
where u.verified and o.claim_id is null and o.is_demo and o.canceled_at is null and o.delivered_at is null
 and o.pickup_at>now() and not exists(select from sonlokma_private.site_receipts r where r.order_id=o.id);
revoke all on sonlokma_private.site_mail_candidates from public,anon,authenticated,service_role;

-- Kayıt sırasında yalnızca test örneği kabul eden sunucu işlevi bu kovaya yazabilir.
-- Üç sabit dosyanın tam içerik özeti yüklemeden önce ayrıca doğrulanır.
create or replace function sonlokma_private.check_student_email_on_submission()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if not exists (
    select 1 from public.student_profiles s
    where s.profile_id=new.student_id
      and sonlokma_private.matches_student_domain(s.profile_id,s.institution_name)
      and (exists(select from sonlokma_private.verified_mailboxes v where v.account_id=s.profile_id)
        or (new.document_scan_status='clean' and exists(
          select 1 from storage.objects o
          where o.bucket_id='student-verification-documents' and o.name=new.document_path
          and (o.metadata->>'mimetype', o.metadata->>'size', split_part(o.name,'.',2)) in (
            ('application/pdf','600','pdf'), ('image/jpeg','13944','jpg'), ('image/png','3836','png')
          )
        )))
  ) then
    raise exception using errcode='23514', message='student_email_domain_mismatch';
  end if;
  return new;
end;
$$;
revoke all on function sonlokma_private.check_student_email_on_submission() from public,anon,authenticated,service_role;
commit;
