-- Yalnızca SonLokma-Sunum. Başlangıç eşiği ayrı etkinleştirme adımında belirlenir.
begin;
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
create table if not exists sonlokma_private.site_mail_start (
 singleton boolean primary key check(singleton), since_at timestamptz not null
);
create table if not exists sonlokma_private.site_receipts (
 order_id uuid primary key references sonlokma_private.student_orders(id) on delete cascade,
 claimed_at timestamptz not null default now(), accepted boolean
);
alter table sonlokma_private.site_mail_start enable row level security;
alter table sonlokma_private.site_receipts enable row level security;
revoke all on sonlokma_private.site_mail_start,sonlokma_private.site_receipts from public,anon,authenticated,service_role;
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
where e.gmail_welcome and e.event_type in ('student_registered','business_registered')
 and ((e.status='pending' and e.next_retry_at<=now()) or (e.status='processing' and e.lease_until<=now()))
union all
select o.id,true,o.booked_at,u.email
from sonlokma_private.student_orders o join recipients u on u.id=o.student_id
join sonlokma_private.site_mail_start s on o.booked_at>=s.since_at
where o.claim_id is null and o.is_demo and o.canceled_at is null and o.delivered_at is null
 and o.pickup_at>now() and not exists(select from sonlokma_private.site_receipts r where r.order_id=o.id);
revoke all on sonlokma_private.site_mail_candidates from public,anon,authenticated,service_role;

create or replace function public.claim_site_mail() returns jsonb
language plpgsql security definer set search_path='' as $$
declare candidate record; payload jsonb;
begin
 if not pg_try_advisory_xact_lock(5012026) then return null; end if;
 select * into candidate from sonlokma_private.site_mail_candidates order by stamp,id limit 1;
 if not found then return null; end if;
 if not candidate.receipt then return public.claim_gmail_welcome(candidate.id); end if;
 select jsonb_build_object('event','order_confirmation','key',o.id,'email',c.email,
   'recipientOwnershipVerified',true,
   'business',jsonb_build_object('id',o.catalog_shop,'ad',o.shop_name,'adres','Sunum konumu',
     'urunIdleri',jsonb_build_array(o.catalog_product)),
   'order',jsonb_build_object('id',o.id,'is_demo',true,'status','simulation','type','paket-ayirt',
     'name','Öğrenci','number',o.number,'recipientEmail',c.email,'businessId',o.catalog_shop,
     'productId',o.catalog_product,'packageName',o.package_name,'quantity',o.quantity,
     'totalKurus',o.net_kurus,'couponDiscountKurus',o.discount_kurus,'pickupAt',o.pickup_at,
     'pickup',jsonb_build_object('source','server','code',o.pickup_code)))
 into payload from sonlokma_private.student_orders o join sonlokma_private.site_mail_candidates c
 on c.receipt and o.id=c.id where o.id=candidate.id for update of o skip locked;
 if payload is null then return null; end if;
 insert into sonlokma_private.site_receipts(order_id) values(candidate.id) on conflict do nothing;
 if not found then return null; end if;
 return payload;
end $$;
create or replace function public.finish_site_receipt(receipt uuid,accepted boolean) returns void
language sql security definer set search_path='' as $$
 update sonlokma_private.site_receipts r set accepted=$2 where order_id=$1 and r.accepted is null;
$$;
revoke all on function public.claim_site_mail(), public.finish_site_receipt(uuid,boolean) from public,anon,authenticated;
grant execute on function public.claim_site_mail(), public.finish_site_receipt(uuid,boolean) to service_role;
do $$
begin
 if not exists(select from vault.secrets where name='sonlokma_email_worker_secret') then
   perform vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'sonlokma_email_worker_secret');
 end if;
 perform cron.schedule('sonlokma-site-gmail','* * * * *',$task$
  select net.http_post(url:='https://noadlfacwtrboclbwtil.supabase.co/functions/v1/send-notification',
    headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||
      (select decrypted_secret from vault.decrypted_secrets where name='sonlokma_email_worker_secret')),
    body:='{}'::jsonb, timeout_milliseconds:=60000)
  where exists(select from sonlokma_private.site_mail_candidates)
 $task$);
end $$;
commit;
