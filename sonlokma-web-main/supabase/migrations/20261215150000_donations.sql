-- REV-46.1: Ayrı test kapsamı. Gerçek ödeme, teslimat ve CRM aktarımı kapalı.
create table sonlokma_private.donors (
 id uuid primary key default gen_random_uuid(),
 email text unique not null check(email=lower(btrim(email))),
 verified_at timestamptz not null default clock_timestamp(),
 is_demo boolean not null default true check(is_demo)
);
create table sonlokma_private.donor_verifications (
 id uuid primary key,
 email text not null,
 code_mac text check(length(code_mac)=64),
 cart jsonb not null,
 sent_at timestamptz not null default clock_timestamp(),
 attempts int not null default 0 check(attempts between 0 and 5),
 donor_id uuid references sonlokma_private.donors,
 verified_at timestamptz,
 grant_mac text unique,
 check((verified_at is null and donor_id is null and grant_mac is null)
    or (verified_at is not null and donor_id is not null and grant_mac is not null and code_mac is null))
);
create index donor_challenges on sonlokma_private.donor_verifications(email,sent_at desc);
create table sonlokma_private.donor_rates (
 key text primary key, started timestamptz not null, hits integer not null
);
create table sonlokma_private.donations (
 id uuid primary key default gen_random_uuid(),
 number text unique not null default ('SL-'||upper(left(replace(gen_random_uuid()::text,'-',''),12))),
 verification_id uuid unique not null references sonlokma_private.donor_verifications,
 donor_id uuid not null references sonlokma_private.donors,
 product_id uuid not null references public.products,
 business_id uuid not null references public.business_profiles,
 inventory_id uuid not null references public.inventory,
 catalog_product text not null, catalog_shop text not null,
 quantity int not null check(quantity>0),
 unit_price_kurus int not null check(unit_price_kurus>=0),
 total_kurus bigint generated always as (quantity::bigint*unit_price_kurus) stored,
 booked_at timestamptz not null default clock_timestamp(), pickup_at timestamptz not null,
 status text not null default 'simulated' check(status='simulated'),
 is_demo boolean not null default true check(is_demo),
 mail_status text not null default 'sending' check(mail_status in ('sending','sent','failed'))
);
create index donations_by_donor on sonlokma_private.donations(donor_id,booked_at);
create table sonlokma_private.donation_claims (
 id uuid primary key default gen_random_uuid(),
 donation_id uuid not null references sonlokma_private.donations,
 unit_no int not null check(unit_no>0),
 student_id uuid not null references public.student_profiles(profile_id),
 claimed_at timestamptz not null default clock_timestamp(),
 delivered_at timestamptz,
 status text not null default 'reserved' check(status in ('reserved','delivered')),
 check((status='delivered')=(delivered_at is not null)),
 unique(donation_id,unit_no)
);
-- Sadece deneme için açıkça tanımlanan öğrenciler ve stok satırları.
create table sonlokma_private.donation_test_students(student_id uuid primary key references public.student_profiles);
create table sonlokma_private.donation_test_slots(
 inventory_id uuid primary key references public.inventory, catalog_product text not null
);
do $$ declare t text; begin
 foreach t in array array['donors','donor_verifications','donor_rates','donations','donation_claims',
 'donation_test_students','donation_test_slots'] loop
   execute format('alter table sonlokma_private.%I enable row level security',t);
   execute format('revoke all on sonlokma_private.%I from public,anon,authenticated,service_role',t);
 end loop;
end $$;

create function sonlokma_private.donor_rate(k text, ceiling int) returns boolean
language sql volatile set search_path='' as $$
 insert into sonlokma_private.donor_rates as r values(k,clock_timestamp(),1)
 on conflict(key) do update set
 hits=case when r.started<=excluded.started-interval '1 hour' then 1 else r.hits+1 end,
 started=case when r.started<=excluded.started-interval '1 hour' then excluded.started else r.started end
 returning hits<=ceiling
$$;
revoke all on function sonlokma_private.donor_rate(text,int) from public,anon,authenticated,service_role;

-- Tek yetkili çağıran Edge Function. Kod ve oturum izni HMAC olarak gelir.
create function public.donation_test_v1(op text, args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 v sonlokma_private.donor_verifications%rowtype;
 d sonlokma_private.donations%rowtype;
 email_key text:=args->>'email';
 sid uuid:=(args->>'id')::uuid;
 cart jsonb:=args->'cart';
 donor uuid; item record; stamp timestamptz; fresh boolean:=false;
begin
 if op='send' then
   if not sonlokma_private.donor_rate('send:'||(args->>'source'),20) then
      return '{"status":"rate"}'; end if;
   perform pg_advisory_xact_lock(hashtextextended(email_key,461));
   stamp:=clock_timestamp();
   select * into v from sonlokma_private.donor_verifications where email=email_key
     order by sent_at desc limit 1 for update;
   if found and v.sent_at>stamp-interval '60 seconds' then
     return jsonb_build_object('status','wait','seconds',ceil(extract(epoch from v.sent_at+interval '60 seconds'-stamp))); end if;
   if not sonlokma_private.donor_rate('address:'||(args->>'address'),6) then
      return '{"status":"rate"}'; end if;
   update sonlokma_private.donor_verifications set code_mac=null where email=email_key and code_mac is not null;
   insert into sonlokma_private.donor_verifications(id,email,code_mac,cart)
     values(sid,email_key,args->>'mac',cart);
   return '{"status":"sent"}';
 elsif op='mail' then
   update sonlokma_private.donations set mail_status=args->>'status' where id=sid and mail_status='sending';
   return '{"status":"ok"}';
 elsif op='verify' then
   if not sonlokma_private.donor_rate('attempt:'||(args->>'source'),60) then return '{"status":"rate"}'; end if;
 elsif op not in ('check','complete') then return '{"status":"invalid"}';
 end if;
 select * into v from sonlokma_private.donor_verifications where id=sid for update;
 stamp:=clock_timestamp();
 if not found then return '{"status":"invalid"}'; end if;
 if op='verify' then
   if v.attempts>=5 then return '{"status":"locked"}'; end if;
   if v.code_mac is null then return '{"status":"used"}'; end if;
   if stamp>=v.sent_at+interval '5 minutes' then return '{"status":"expired"}'; end if;
   if v.code_mac is distinct from (args->>'mac') then
     update sonlokma_private.donor_verifications set attempts=attempts+1 where id=sid;
     return jsonb_build_object('status',case when v.attempts=4 then 'locked' else 'wrong' end);
   end if;
   insert into sonlokma_private.donors(email) values(v.email)
     on conflict(email) do update set email=excluded.email returning id into donor;
   update sonlokma_private.donor_verifications set donor_id=donor,code_mac=null,
     verified_at=stamp,grant_mac=args->>'grant' where id=sid;
   return '{"status":"verified"}';
 end if;
 if v.verified_at is null or v.grant_mac is distinct from (args->>'grant')
    or v.cart is distinct from cart or stamp>=v.verified_at+interval '20 minutes' then
    return '{"status":"invalid"}'; end if;
 select * into d from sonlokma_private.donations where verification_id=sid;
 if not found then
   select i.id,p.business_id,p.id as pid,p.unit_price_kurus into item
     from sonlokma_private.donation_test_slots s join public.inventory i on i.id=s.inventory_id
     join public.products p on p.id=i.product_id
     join sonlokma_private.package_shop_keys k on k.shop=p.business_id
     where s.catalog_product=cart->>'productId' and k.catalog_id=cart->>'businessId'
       and p.unit_price_kurus=(cart->>'price')::integer and p.is_published
       and sonlokma_private.is_approved_business(p.business_id)
       and (cart->>'pickupAt')::timestamptz between greatest(i.pickup_starts_at,stamp) and i.pickup_ends_at
       and i.stock_total-i.stock_reserved>=(cart->>'quantity')::int
     order by i.id limit 1 for update of i,p;
   if not found then return '{"status":"unavailable"}'; end if;
   if op='check' then return '{"status":"ready"}'; end if;
   update public.inventory set stock_reserved=stock_reserved+(cart->>'quantity')::int
     where id=item.id and stock_total-stock_reserved>=(cart->>'quantity')::int;
   if not found then return '{"status":"unavailable"}'; end if;
   insert into sonlokma_private.donations(verification_id,donor_id,product_id,business_id,inventory_id,
     catalog_product,catalog_shop,quantity,unit_price_kurus,pickup_at)
     values(sid,v.donor_id,item.pid,item.business_id,item.id,cart->>'productId',cart->>'businessId',
       (cart->>'quantity')::int,item.unit_price_kurus,(cart->>'pickupAt')::timestamptz) returning * into d;
   fresh:=true;
 end if;
 return jsonb_build_object('status','completed','id',d.id,'number',d.number,'totalKurus',d.total_kurus,
    'mailStatus',d.mail_status,'recipient',case when fresh then v.email end);
end $$;
revoke all on function public.donation_test_v1(text,jsonb) from public,anon,authenticated;
grant execute on function public.donation_test_v1(text,jsonb) to service_role;

-- REV-46.2 teslimatı claim.id üzerinden işleyebilir. Kişisel alanlar öğrenciye dönmez.
create function public.student_donation_v1(selection uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); d sonlokma_private.donations%rowtype;
  allocation uuid:=gen_random_uuid(); n int;
begin
 if not exists(select 1 from public.student_profiles s join auth.users u on u.id=s.profile_id
   join sonlokma_private.donation_test_students t on t.student_id=s.profile_id
   where s.profile_id=actor and not u.is_anonymous and s.verification_status='approved') then
   return '{"status":"restricted"}'; end if;
 if selection is null then
   return jsonb_build_object('status','list','items',coalesce((select jsonb_agg(jsonb_build_object(
     'id',x.id,'productId',x.catalog_product,'pickupAt',x.pickup_at) order by x.pickup_at)
     from sonlokma_private.donations x where x.pickup_at>clock_timestamp()
      and x.quantity>(select count(*) from sonlokma_private.donation_claims where donation_id=x.id)
      and sonlokma_private.is_approved_business(x.business_id)),'[]'::jsonb));
 end if;
 select * into d from sonlokma_private.donations where id=selection for update;
 if not found or d.pickup_at<=clock_timestamp() or not sonlokma_private.is_approved_business(d.business_id)
   then return '{"status":"unavailable"}'; end if;
 select count(*)+1 into n from sonlokma_private.donation_claims where donation_id=d.id;
 if n>d.quantity then return '{"status":"unavailable"}'; end if;
 perform sonlokma_private.apply_package_order(actor,allocation,d.business_id,1,'claim');
 insert into sonlokma_private.donation_claims(id,donation_id,unit_no,student_id) values(allocation,d.id,n,actor);
 return jsonb_build_object('status','reserved','claimId',allocation);
exception when raise_exception then
 if sqlerrm in ('day_limit','week_limit','shop_limit','claim_limit','order_limit') then
   return jsonb_build_object('status',sqlerrm); end if;
 raise;
end $$;
revoke all on function public.student_donation_v1(uuid) from public,anon,service_role;
grant execute on function public.student_donation_v1(uuid) to authenticated;

create view sonlokma_private.donation_metrics as
 select d.id,d.donor_id,d.number,d.product_id,d.business_id,d.catalog_product,d.catalog_shop,
   d.booked_at,d.quantity,d.unit_price_kurus,d.total_kurus,d.status,d.is_demo,
   d.quantity-count(c.id) as waiting,count(c.id) filter(where c.status='reserved') as reserved,
   count(c.id) filter(where c.status='delivered') as delivered
 from sonlokma_private.donations d left join sonlokma_private.donation_claims c on c.donation_id=d.id group by d.id;
create view sonlokma_private.donor_rfm as
 select v.id as donor_id,v.is_demo,v.verified_at,max(d.booked_at) as last_donation_at,
   count(d.id) as frequency,coalesce(sum(d.total_kurus),0) as monetary_kurus
 from sonlokma_private.donors v left join sonlokma_private.donations d on d.donor_id=v.id group by v.id;
revoke all on sonlokma_private.donation_metrics,sonlokma_private.donor_rfm from public,anon,authenticated,service_role;

-- Payda, en az bir bağış yapan gönüllülerdir. Oranlar 0–1 aralığındadır.
create view sonlokma_private.donation_summary as
 with volunteers as (
   select is_demo,count(*) as verified_donors,avg(frequency) filter(where frequency>0) as average_frequency,
     (count(*) filter(where frequency>1))::numeric/nullif(count(*) filter(where frequency>0),0) as repeat_ratio
   from sonlokma_private.donor_rfm group by is_demo
 ), transactions as (
   select is_demo,count(*) as donation_count,sum(quantity) as packages,sum(total_kurus) as amount_kurus,
     sum(delivered)::numeric/nullif(sum(quantity),0) as delivery_ratio
   from sonlokma_private.donation_metrics group by is_demo
 ), beneficiaries as (
   select d.is_demo,count(distinct c.student_id) as students,
     count(distinct c.student_id) filter(where c.status='delivered') as served_students
   from sonlokma_private.donation_claims c join sonlokma_private.donations d on d.id=c.donation_id group by d.is_demo
 )
 select * from volunteers left join transactions using(is_demo) left join beneficiaries using(is_demo);
revoke all on sonlokma_private.donation_summary from public,anon,authenticated,service_role;
