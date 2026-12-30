-- SonLokma-Sunum. Alıcı ve sipariş sahibi sunucuda eşleştirilir.
begin;
do $$ begin
 if to_regprocedure('sonlokma_private.presentation_orders(uuid)') is null then raise exception 'sunum_required'; end if;
end $$;
create table sonlokma_private.order_mail_checks (
 account_id uuid primary key references auth.users(id) on delete cascade,
 email_hash bytea not null, proof bytea not null, issued timestamptz not null, tries int not null
);
alter table sonlokma_private.order_mail_checks enable row level security;
revoke all on sonlokma_private.order_mail_checks from public,anon,authenticated,service_role;

create function public.order_mail_check(member_id uuid, booking uuid, action_name text, supplied text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 recipient text; fingerprint bytea; pin text; marker sonlokma_private.order_mail_checks%rowtype;
 outcome boolean;
begin
 select u.email into recipient from auth.users u
 join sonlokma_private.student_orders o on o.student_id=u.id
 join sonlokma_private.site_mail_start s on o.booked_at>=s.since_at
 where u.id=member_id and o.id=booking and not u.is_anonymous and u.deleted_at is null
 and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<now())
 and coalesce(u.raw_app_meta_data->>'presentation','false')='false'
 and lower(u.email) !~ '@(example[.](com|net|org)|[^@]*[.](invalid|test|localhost|example))$'
 and o.claim_id is null and o.is_demo and o.canceled_at is null and o.delivered_at is null
 and o.pickup_at>now() for update of u;
 if recipient is null then return '{"status":"unavailable"}'; end if;
 select accepted into outcome from sonlokma_private.site_receipts where order_id=booking;
 if found then return jsonb_build_object('status',case when outcome then 'accepted'
   when outcome is false then 'failed' else 'processing' end); end if;
 if exists(select from sonlokma_private.verified_mailboxes where account_id=member_id) then
   return '{"status":"queued"}';
 end if;
 fingerprint:=sha256(convert_to(recipient,'UTF8'));
 select * into marker from sonlokma_private.order_mail_checks where account_id=member_id;
 if action_name='send' then
   if marker.issued>now()-interval '2 minutes' then return '{"status":"wait"}'; end if;
   pin:=lpad((('x'||left(gen_random_uuid()::text,8))::bit(32)::bigint%1000000)::text,6,'0');
   insert into sonlokma_private.order_mail_checks values(member_id,fingerprint,
     sha256(convert_to(member_id::text||pin,'UTF8')),now(),0)
   on conflict(account_id) do update set email_hash=excluded.email_hash,proof=excluded.proof,issued=excluded.issued,tries=0;
   return jsonb_build_object('status','send','email',recipient,'code',pin,'key',gen_random_uuid());
 end if;
 if marker.email_hash=fingerprint and marker.issued>now()-interval '5 minutes' and marker.tries<5 then
   if action_name='verify' then
     if supplied ~ '^[0-9]{6}$' and marker.proof=sha256(convert_to(member_id::text||supplied,'UTF8')) then
       delete from sonlokma_private.order_mail_checks where account_id=member_id;
       insert into sonlokma_private.verified_mailboxes(account_id) values(member_id) on conflict do nothing;
       return '{"status":"queued"}';
     end if;
     update sonlokma_private.order_mail_checks set tries=tries+1 where account_id=member_id;
     return '{"status":"invalid"}';
   end if;
   return '{"status":"pending"}';
 end if;
 return '{"status":"required"}';
end $$;
revoke all on function public.order_mail_check(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.order_mail_check(uuid,uuid,text,text) to service_role;

-- Karantinadaki PDF, doğrulanmış posta kutusu veya temiz belge sayılmaz.
create or replace function sonlokma_private.check_student_email_on_submission()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not exists (
   select from public.student_profiles s where s.profile_id=new.student_id
   and sonlokma_private.matches_student_domain(s.profile_id,s.institution_name)
   and (exists(select from sonlokma_private.verified_mailboxes v where v.account_id=s.profile_id)
     or (new.document_scan_status='not_scanned' and new.student_status='pending'
       and new.document_path=new.student_id::text||'/'||new.id::text||'.pdf'
       and exists(select from storage.objects o where o.bucket_id='student-verification-documents'
         and o.name=new.document_path and o.metadata->>'mimetype'='application/pdf'
         and (o.metadata->>'size')::bigint between 1 and 5000000)))
 ) then raise exception using errcode='23514',message='student_email_domain_mismatch'; end if;
 return new;
end $$;
commit;
