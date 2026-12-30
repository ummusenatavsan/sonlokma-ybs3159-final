-- SonLokma-Sunum only. In psql use ON_ERROR_STOP and supply student_01/student_02
-- from the previously verified local pairing. No seed, account, or historic update.
begin;
set local lock_timeout='5s';
set local sonlokma.test_student_01=:'student_01';
set local sonlokma.test_student_02=:'student_02';

do $guard$
declare a uuid:=current_setting('sonlokma.test_student_01')::uuid;
 b uuid:=current_setting('sonlokma.test_student_02')::uuid;
begin
 if a=b or (select count(*) from sonlokma_private.donation_test_students t
   join public.student_profiles s on s.profile_id=t.student_id
   join auth.users u on u.id=t.student_id
   where t.student_id in (a,b) and s.verification_status='approved'
   and u.email_confirmed_at is not null and not u.is_anonymous and u.deleted_at is null
   and (u.banned_until is null or u.banned_until<=now())
   and lower(u.email) ~ '@(example[.](com|org|net)|[^@]*[.](invalid|test|example|localhost))$')<>2
   or not exists(select 1 from pg_proc where oid=to_regprocedure('public.student_donation_v1(uuid,timestamptz)')
     and strpos(prosrc,a::text)>0 and strpos(prosrc,b::text)>0
     and strpos(prosrc,'sunum_isolated_donation')>0)
   or to_regprocedure('sonlokma_private.run_pickup_simulation()') is null
   or to_regprocedure('public.sonlokma_sunum_snapshot()') is null
 then raise exception 'Unexpected Sunum integration state'; end if;
end $guard$;

create table sonlokma_private.sunum_19b_students(
 id uuid primary key references sonlokma_private.donation_test_students(student_id)
);
insert into sonlokma_private.sunum_19b_students values
 (current_setting('sonlokma.test_student_01')::uuid),(current_setting('sonlokma.test_student_02')::uuid);
create table sonlokma_private.sunum_19b_checkout(
 order_id uuid primary key references sonlokma_private.student_orders(id),
 inventory_id uuid not null unique references sonlokma_private.donation_test_slots(inventory_id)
);
create table sonlokma_private.sunum_19b_donations(
 donation_id uuid primary key references sonlokma_private.donations(id),
 actor uuid not null references sonlokma_private.sunum_19b_students(id),
 request_id uuid not null,
 unique(actor,request_id)
);
create table sonlokma_private.sunum_19b_delivery(
 order_id uuid primary key references sonlokma_private.student_orders(id),
 confirmed_at timestamptz not null,
 business_owner uuid not null,
 simulated_store_payment_kurus bigint check(simulated_store_payment_kurus>=0)
);
do $privacy$
declare name text;
begin
 foreach name in array array['sunum_19b_students','sunum_19b_checkout','sunum_19b_donations','sunum_19b_delivery'] loop
  execute format('alter table sonlokma_private.%I enable row level security',name);
  execute format('revoke all on sonlokma_private.%I from public,anon,authenticated,service_role',name);
 end loop;
end $privacy$;

create function sonlokma_private.sunum_19b_student(actor uuid) returns boolean
language sql stable set search_path='' as $$
 select exists(select 1 from sonlokma_private.sunum_19b_students t
  join public.student_profiles s on s.profile_id=t.id join auth.users u on u.id=t.id
  where t.id=actor and s.verification_status='approved' and u.email_confirmed_at is not null
  and not u.is_anonymous and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
  and lower(u.email) ~ '@(example[.](com|org|net)|[^@]*[.](invalid|test|example|localhost))$')
$$;

-- An isolated, single-use test unit per allowlisted inventory window.
-- The catalog window is a reference. Shared stock counters are never changed.
create function sonlokma_private.sunum_19b_slot(sku text, shop_key text, pickup timestamptz)
returns table(inventory_id uuid,product_id uuid,business_id uuid,package_name text,shop_name text,
 unit_price_kurus int,closes_at timestamptz)
language sql stable set search_path='' as $$
 select i.id,p.id,b.id,p.name,b.name,p.unit_price_kurus,i.pickup_ends_at
 from sonlokma_private.donation_test_slots s
 join public.inventory i on i.id=s.inventory_id join public.products p on p.id=i.product_id
 join sonlokma_private.package_product_keys k on k.product=p.id and k.catalog_id=s.catalog_product
 join sonlokma_private.package_shop_keys h on h.shop=p.business_id
 join public.business_profiles b on b.id=p.business_id
 where k.catalog_id=sku and h.catalog_id=shop_key and p.is_published and not p.is_demo
 and sonlokma_private.is_approved_business(b.id) and p.unit_price_kurus>0
 and i.pickup_ends_at>statement_timestamp()
 and (pickup is null or pickup between i.pickup_starts_at and i.pickup_ends_at)
 and i.stock_total>i.stock_reserved
 order by i.pickup_ends_at,i.id limit 1
$$;

-- A dedicated order marker suppresses only this fixture's existing mail test queue.
alter table sonlokma_private.student_orders add column sunum_19b_test boolean not null default false;
create or replace function sonlokma_private.queue_order_test() returns trigger
language plpgsql set search_path='' as $$
begin
 if not new.sunum_19b_test then
  insert into sonlokma_private.order_email_tests(order_id) values(new.id);
 end if;
 return new;
end $$;

create function public.sonlokma_sunum_reserve_test_v1(
 sku text, shop_key text, units int, expected_price int, pickup timestamptz, request_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); item record; previous sonlokma_private.student_orders%rowtype;
 booking uuid:=gen_random_uuid();
begin
 if not sonlokma_private.sunum_19b_student(actor) then return '{"status":"restricted"}'; end if;
 if units is distinct from 1 or request_key is null or pickup is null or not isfinite(pickup)
   or pickup<>date_trunc('minute',pickup) or expected_price is null
 then return '{"status":"invalid"}'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text||request_key::text,462));
 select * into previous from sonlokma_private.student_orders where student_id=actor and request_id=request_key;
 if found then
  if not previous.sunum_19b_test or (previous.catalog_product,previous.catalog_shop,previous.quantity,previous.unit_price_kurus,previous.pickup_at)
    is distinct from (sku,shop_key,units,expected_price,pickup) then return '{"status":"conflict"}'; end if;
  if previous.canceled_at is not null then return '{"status":"cancelled"}'; end if;
  return jsonb_build_object('status','created','id',previous.id);
 end if;
 select * into item from sonlokma_private.sunum_19b_slot(sku,shop_key,pickup);
 if not found or pickup<=clock_timestamp() then return '{"status":"unavailable"}'; end if;
 perform pg_advisory_xact_lock(hashtextextended(item.inventory_id::text,19302));
 if exists(select 1 from sonlokma_private.sunum_19b_checkout x where x.inventory_id=item.inventory_id)
 then return '{"status":"unavailable"}'; end if;
 if expected_price<>item.unit_price_kurus then return '{"status":"price"}'; end if;
 perform sonlokma_private.apply_package_order(actor,booking,item.business_id,1,'purchase');
 insert into sonlokma_private.student_orders(id,student_id,business_id,product_id,inventory_id,catalog_product,
   catalog_shop,package_name,shop_name,request_id,quantity,unit_price_kurus,pickup_at,sunum_19b_test)
 values(booking,actor,item.business_id,item.product_id,item.inventory_id,sku,shop_key,item.package_name,item.shop_name,
   request_key,1,item.unit_price_kurus,pickup,true);
 insert into sonlokma_private.sunum_19b_checkout values(booking,item.inventory_id);
 return jsonb_build_object('status','created','id',booking);
exception when raise_exception then
 if sqlerrm in ('order_limit','week_limit','day_limit','shop_limit') then return jsonb_build_object('status',sqlerrm); end if;
 raise;
end $$;

-- The verified test identities use the dedicated stock path, including when
-- calling the generic web RPC directly.
do $checkout$
declare source text:=replace(pg_get_functiondef('public.student_checkout_v1(text,text,int,int,timestamptz,uuid,text)'::regprocedure),chr(13),'');
begin
 if source !~* E'\n[[:blank:]]*begin[[:blank:]]*\n' then raise exception 'Unexpected standard checkout contract'; end if;
 execute regexp_replace(source,E'\n[[:blank:]]*begin[[:blank:]]*\n',
   E'\nbegin\n if exists(select 1 from sonlokma_private.sunum_19b_students where id=auth.uid()) then return ''{"status":"restricted"}''; end if;\n','i');
end $checkout$;

-- Generic cancellation restores shared stock. Isolated single-use orders
-- never subtract from that stock, so they must not enter that routine.
do $cancel$
declare source text:=pg_get_functiondef('public.cancel_order_v1(uuid,text)'::regprocedure);
 needle text:='if not found or o.claim_id is not null';
begin
 if strpos(source,needle)=0 then raise exception 'Unexpected cancellation contract'; end if;
 execute replace(source,needle,'if not found or o.sunum_19b_test or o.claim_id is not null');
end $cancel$;

-- Only the same two synthetic actors can simulate a contribution. A single available
-- test gift is allowed across both generations. The old singleton marker is retained.
create function public.sonlokma_sunum_gift_test_v1(sku text, shop_key text, request_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor_id uuid:=auth.uid(); item record; existing record; contributor uuid;
 challenge uuid:=gen_random_uuid(); gift uuid:=gen_random_uuid();
begin
 if not sonlokma_private.sunum_19b_student(actor_id) then return '{"status":"restricted"}'; end if;
 if request_key is null then return '{"status":"invalid"}'; end if;
 perform pg_advisory_xact_lock(1842200);
 select d.id,d.catalog_product,d.catalog_shop into existing from sonlokma_private.sunum_19b_donations t
 join sonlokma_private.donations d on d.id=t.donation_id where t.actor=actor_id and t.request_id=request_key;
 if found then
  if (existing.catalog_product,existing.catalog_shop) is distinct from (sku,shop_key) then return '{"status":"conflict"}'; end if;
  return jsonb_build_object('status','simulated','id',existing.id);
 end if;
 if exists(select 1 from sonlokma_private.donations d join public.inventory i on i.id=d.inventory_id
   where least(d.pickup_at,i.pickup_ends_at)>clock_timestamp()
   and (exists(select 1 from sonlokma_private.sunum_isolated_donation z where z.donation_id=d.id)
        or exists(select 1 from sonlokma_private.sunum_19b_donations z where z.donation_id=d.id))
   and (select count(*) from sonlokma_private.donation_claims c where c.donation_id=d.id)<d.quantity)
 then return '{"status":"existing_offer"}'; end if;
 select * into item from sonlokma_private.sunum_19b_slot(sku,shop_key,null);
 if not found or date_trunc('minute',item.closes_at)<=clock_timestamp() then return '{"status":"unavailable"}'; end if;
 insert into sonlokma_private.donors(email,is_demo) values('askida-19b@sonlokma-sunum.invalid',true)
 on conflict(email) do nothing;
 select id into strict contributor from sonlokma_private.donors where email='askida-19b@sonlokma-sunum.invalid' and is_demo;
 insert into sonlokma_private.donor_verifications(id,email,cart,sent_at)
 values(challenge,'askida-19b@sonlokma-sunum.invalid','{}','epoch');
 insert into sonlokma_private.donations(id,verification_id,donor_id,product_id,business_id,inventory_id,
   catalog_product,catalog_shop,quantity,unit_price_kurus,pickup_at,is_demo,status,mail_status)
 values(gift,challenge,contributor,item.product_id,item.business_id,item.inventory_id,sku,shop_key,1,0,
   date_trunc('minute',item.closes_at),true,'simulated','failed');
 insert into sonlokma_private.sunum_19b_donations values(gift,actor_id,request_key);
 return jsonb_build_object('status','simulated','id',gift);
end $$;

-- Keep the atomic allocation path and the existing normal badge requirement.
do $isolation$
declare source text:=pg_get_functiondef('public.student_donation_v1(uuid,timestamptz)'::regprocedure);
 old_list text:='exists(select 1 from sonlokma_private.sunum_isolated_donation z where z.donation_id=x.id)';
 old_claim text:='exists(select 1 from sonlokma_private.sunum_isolated_donation z where z.donation_id=selection)';
begin
 if strpos(source,old_list)=0 or strpos(source,old_claim)=0 then raise exception 'Unexpected donation isolation contract'; end if;
 execute replace(replace(source,old_list,'('||old_list||
  ' or exists(select 1 from sonlokma_private.sunum_19b_donations z where z.donation_id=x.id))'),
  old_claim,'('||old_claim||
  ' or exists(select 1 from sonlokma_private.sunum_19b_donations z where z.donation_id=selection))');
end $isolation$;

create function public.sonlokma_sunum_claim_test_v1(selection uuid,pickup timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not sonlokma_private.sunum_19b_student(auth.uid()) or not (
  exists(select 1 from sonlokma_private.sunum_isolated_donation z where z.donation_id=selection)
  or exists(select 1 from sonlokma_private.sunum_19b_donations z where z.donation_id=selection))
 then return '{"status":"restricted"}'; end if;
 return public.student_donation_v1(selection,pickup);
end $$;

-- Stop the legacy writer as well as its scheduled invocation.
create or replace function sonlokma_private.run_pickup_simulation() returns void
language plpgsql security definer set search_path='' set timezone='Europe/Istanbul' as $$
begin return; end $$;
do $cron$
declare job bigint;
begin
 if to_regclass('cron.job') is not null then
  for job in select jobid from cron.job where jobname='sunum-pickup-simulation'
  loop perform cron.unschedule(job); end loop;
 end if;
end $cron$;

-- Preserve the business's existing delivery RPC signature for older clients.
-- Only new evidence from the confirming business can reach the delivery write.
create function public.sonlokma_sunum_confirm_pickup_v1(selection uuid, entered_code text, simulate_store_payment boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare o sonlokma_private.student_orders%rowtype; stamp timestamptz:=clock_timestamp(); actor uuid:=auth.uid();
begin
 select r.* into o from sonlokma_private.student_orders r
 join public.business_profiles b on b.id=r.business_id
 join auth.users u on u.id=b.owner_id
 where r.id=selection and b.owner_id=actor and not u.is_anonymous and u.deleted_at is null
 and (u.banned_until is null or u.banned_until<=now()) and b.verification_status='approved' and not b.is_demo
 for update of r for share of b;
 if not found then return '{"status":"restricted"}'; end if;
 stamp:=clock_timestamp();
 if o.canceled_at is not null then return '{"status":"cancelled"}'; end if;
 if o.delivered_at is not null then return '{"status":"used"}'; end if;
 if stamp<o.pickup_at then return '{"status":"early"}'; end if;
 if not exists(select 1 from public.inventory i where i.id=o.inventory_id and stamp<=i.pickup_ends_at)
  then return '{"status":"expired"}'; end if;
 if o.retry_at>stamp then return '{"status":"limited"}'; end if;
 if entered_code is distinct from o.pickup_code then
  update sonlokma_private.student_orders set failed=(failed+1)%5,
   retry_at=case when failed=4 then stamp+interval '5 minutes' end where id=o.id;
  return jsonb_build_object('status',case when o.failed=4 then 'limited' else 'wrong' end);
 end if;
 if simulate_store_payment is true and (o.claim_id is not null or not o.sunum_19b_test
  or not sonlokma_private.sunum_19b_student(o.student_id)) then return '{"status":"payment_scope"}'; end if;
 perform sonlokma_private.finish_pickup(o.id,stamp,false);
 insert into sonlokma_private.sunum_19b_delivery values(o.id,stamp,actor,
  case when simulate_store_payment is true then o.net_kurus end);
 perform sonlokma_private.award_levels(o.student_id);
 return '{"status":"picked_up"}';
end $$;
create or replace function public.deliver_order_v1(selection uuid, entered_code text) returns jsonb
language sql security definer set search_path='' as $$
 select public.sonlokma_sunum_confirm_pickup_v1(selection,entered_code,false)
$$;

-- Keep prior rewards. New awards use only this auditable delivery ledger.
-- No notification writes are made by this path.
do $rewards$
begin
 if (select count(*) from sonlokma_private.reward_levels where (tier,badge) in
  ((1,'yeni-kurtarici'),(2,'bilincli-tuketici'),(3,'dayanisma-dostu'),(4,'sonlokma-elcisi')))<>4
 then raise exception 'Unexpected badge catalog'; end if;
end $rewards$;
update sonlokma_private.reward_levels set minimum=8 where tier=3 and minimum=7;
create or replace function sonlokma_private.award_levels(who uuid) returns void
language plpgsql set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended(who::text,470));
 with deliveries as (
  select d.confirmed_at,sum(o.quantity) over(order by d.confirmed_at,o.id) as packages
  from sonlokma_private.sunum_19b_delivery d join sonlokma_private.student_orders o on o.id=d.order_id
  where o.student_id=who and o.canceled_at is null and not o.pickup_simulated and o.delivered_at=d.confirmed_at
 )
 insert into sonlokma_private.student_rewards(student,tier,earned_at)
 select who,l.tier,case when l.minimum=0 then s.created_at else earned.stamp end
 from public.student_profiles s cross join sonlokma_private.reward_levels l
 left join lateral (select min(confirmed_at) as stamp from deliveries where packages>=l.minimum) earned on true
 where s.profile_id=who and (l.minimum=0 or earned.stamp is not null)
 on conflict do nothing;
end $$;
drop trigger if exists order_rewards on sonlokma_private.student_orders;
drop trigger if exists delivery_rewards on sonlokma_private.student_orders;

-- Preserve the deployed portal's response shape and hide legacy simulated delivery as a distinct status.
do $portal$
declare source text:=pg_get_functiondef('sonlokma_private.presentation_orders(uuid)'::regprocedure);
 old_time text:='case when r.is_demo and r.canceled_at is null and r.pickup_at<=statement_timestamp()
     then coalesce(r.delivered_at,r.pickup_at) else r.delivered_at end as effective_delivery';
 old_status text:='when o.effective_delivery is not null then ''picked_up''';
begin
 source:=replace(source,chr(13),'');
 if strpos(source,old_time)=0 or strpos(source,old_status)=0 or strpos(source,'''studentView'',o.student_id=auth.uid(),')=0
 then raise exception 'Unexpected portal delivery contract'; end if;
 execute replace(replace(replace(source,old_time,'r.delivered_at as effective_delivery'),old_status,
  'when o.pickup_simulated then ''simulated_pickup'' '||old_status),
  '''studentView'',o.student_id=auth.uid(),',
  '''studentView'',o.student_id=auth.uid(),''canSimulateStorePayment'',o.student_id<>auth.uid() and o.sunum_19b_test,');
end $portal$;

-- Extend the existing role-checked CRM payload in place. Historic archive stays untouched.
do $snapshot$
declare source text:=pg_get_functiondef('public.sonlokma_sunum_snapshot()'::regprocedure);
 order_fields text:='o.claim_id,case when test.student_id';
 gift_fields text:='g.booked_at,g.pickup_at,least';
begin
 if strpos(source,order_fields)=0 or strpos(source,gift_fields)=0 then raise exception 'Unexpected CRM snapshot contract'; end if;
 execute replace(replace(source,order_fields,
  'o.claim_id,o.pickup_simulated,(select e.confirmed_at from sonlokma_private.sunum_19b_delivery e where e.order_id=o.id) as pickup_confirmed_at,'
  ||'(select e.simulated_store_payment_kurus from sonlokma_private.sunum_19b_delivery e where e.order_id=o.id) as store_payment_kurus,'
  ||'case when test.student_id'),
  gift_fields,'exists(select 1 from sonlokma_private.sunum_19b_donations d19 where d19.donation_id=g.id) as no_payment_simulation,'
  ||gift_fields);
end $snapshot$;

-- Support must not infer a confirmed delivery from an older simulation.
do $support$
declare source text:=pg_get_functiondef('public.sonlokma_sunum_web_feedback()'::regprocedure);
begin
 if strpos(source,'o.booked_at,o.delivered_at,o.canceled_at')=0 then raise exception 'Unexpected support snapshot contract'; end if;
 execute replace(source,'o.booked_at,o.delivered_at,o.canceled_at',
   'o.booked_at,case when not o.pickup_simulated then o.delivered_at end as delivered_at,o.canceled_at');
end $support$;

revoke all on function sonlokma_private.sunum_19b_student(uuid),sonlokma_private.sunum_19b_slot(text,text,timestamptz)
 from public,anon,authenticated,service_role;
revoke all on function public.sonlokma_sunum_reserve_test_v1(text,text,int,int,timestamptz,uuid),
 public.sonlokma_sunum_gift_test_v1(text,text,uuid),public.sonlokma_sunum_confirm_pickup_v1(uuid,text,boolean),
 public.sonlokma_sunum_claim_test_v1(uuid,timestamptz)
 from public,anon,authenticated,service_role;
grant execute on function public.sonlokma_sunum_reserve_test_v1(text,text,int,int,timestamptz,uuid),
 public.sonlokma_sunum_gift_test_v1(text,text,uuid),public.sonlokma_sunum_confirm_pickup_v1(uuid,text,boolean),
 public.sonlokma_sunum_claim_test_v1(uuid,timestamptz)
 to authenticated;
commit;
