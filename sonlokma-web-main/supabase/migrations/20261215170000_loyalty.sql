-- Öğrenci başına bir kazanım. İptal kullanım geçmişini silmez.
create table sonlokma_private.reward_levels(
 tier smallint primary key, minimum int unique not null, badge text unique not null,
 title text not null, code text unique not null, percent smallint not null check(percent between 1 and 100)
);
insert into sonlokma_private.reward_levels values
 (1,0,'yeni-kurtarici','Yeni Kurtarıcı','HOSGELDIN10',10),
 (2,3,'bilincli-tuketici','Bilinçli Tüketici','KURTARICI15',15),
 (3,7,'dayanisma-dostu','Dayanışma Dostu','KAMPUS20',20),
 (4,15,'sonlokma-elcisi','SonLokma Elçisi','LIDER25',25);

create table sonlokma_private.student_rewards(
 student uuid references public.student_profiles(profile_id) on delete cascade,
 tier smallint references sonlokma_private.reward_levels,
 earned_at timestamptz not null, issued_at timestamptz not null default clock_timestamp(),
 primary key(student,tier)
);
alter table sonlokma_private.student_orders
 add column reward_tier smallint,
 add column discount_kurus bigint not null default 0,
 add column net_kurus bigint generated always as (quantity::bigint*unit_price_kurus-discount_kurus) stored,
 add foreign key(student_id,reward_tier) references sonlokma_private.student_rewards(student,tier),
 add check(discount_kurus between 0 and total_kurus and
   ((reward_tier is null and discount_kurus=0) or (reward_tier is not null and claim_id is null and discount_kurus>0)));
create unique index one_reward_use on sonlokma_private.student_orders(student_id,reward_tier)
 where canceled_at is null and reward_tier is not null;

create function sonlokma_private.award_levels(who uuid) returns void
language plpgsql set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended(who::text,470));
 with deliveries as (
   select delivered_at,sum(quantity) over(order by delivered_at,id) packages
   from sonlokma_private.student_orders where student_id=who and delivered_at is not null and canceled_at is null
 ), awards as (
   insert into sonlokma_private.student_rewards(student,tier,earned_at)
   select who,l.tier,case when l.minimum=0 then s.created_at else d.stamp end
   from public.student_profiles s cross join sonlokma_private.reward_levels l
   left join lateral (select min(delivered_at) stamp from deliveries where packages>=l.minimum) d on true
   where s.profile_id=who and (l.minimum=0 or d.stamp is not null)
   on conflict do nothing returning tier
 )
 insert into public.notifications(recipient_id,event_type,event_key,title)
 select who,'badge_earned','badge_'||l.badge,l.title||' rozetini kazandın! %'||l.percent||' indirim kuponun Kuponlarım bölümünde.'
 from awards join sonlokma_private.reward_levels l using(tier)
 on conflict do nothing;
end $$;

create function sonlokma_private.refresh_rewards() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='student_profiles' then perform sonlokma_private.award_levels(new.profile_id);
 else perform sonlokma_private.award_levels(new.student_id); end if;
 return new;
end $$;
create trigger initial_reward after insert on public.student_profiles
 for each row execute function sonlokma_private.refresh_rewards();
create trigger delivery_rewards after insert or update of delivered_at on sonlokma_private.student_orders
 for each row when(new.delivered_at is not null) execute function sonlokma_private.refresh_rewards();
do $$ declare s uuid; begin
 for s in select profile_id from public.student_profiles loop perform sonlokma_private.award_levels(s); end loop;
end $$;

create function public.my_rewards_v1() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('tier',r.tier,'code',l.code,'percent',l.percent,
   'earnedAt',r.earned_at,'issuedAt',r.issued_at,'usedAt',o.booked_at,'orderId',o.id) order by r.tier),'[]'::jsonb)
 from sonlokma_private.student_rewards r join sonlokma_private.reward_levels l using(tier)
 left join sonlokma_private.student_orders o on o.student_id=r.student and o.reward_tier=r.tier and o.canceled_at is null
 where r.student=auth.uid()
$$;

-- REV-46.2 adedi, fiyatı, saati ve hakkı doğrulamaya devam eder.
alter function public.student_checkout_v1(text,text,int,int,timestamptz,uuid) set schema sonlokma_private;
revoke all on function sonlokma_private.student_checkout_v1(text,text,int,int,timestamptz,uuid)
 from public,anon,authenticated,service_role;
create function public.student_checkout_v1(sku text,shop_key text,units int,expected_price int,pickup timestamptz,
 request_key uuid default null,coupon_code text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); result jsonb; reward smallint; pct int; gross bigint; discount bigint:=0;
 prior sonlokma_private.student_orders%rowtype;
begin
 if who is null then return '{"status":"restricted"}'; end if;
 if request_key is not null then
   perform pg_advisory_xact_lock(hashtextextended(who::text||request_key::text,462));
   select * into prior from sonlokma_private.student_orders where student_id=who and request_id=request_key;
 end if;
 if coupon_code is not null then
   select r.tier,l.percent into reward,pct from sonlokma_private.student_rewards r
   join sonlokma_private.reward_levels l using(tier)
   where r.student=who and l.code=upper(btrim(coupon_code) collate "C") for update of r;
   if not found then return '{"status":"coupon"}'; end if;
   if prior.id is null and exists(select from sonlokma_private.student_orders
     where student_id=who and reward_tier=reward and canceled_at is null)
     then return '{"status":"coupon"}'; end if;
 end if;
 if prior.id is not null and prior.reward_tier is distinct from reward then return '{"status":"conflict"}'; end if;
 result:=sonlokma_private.student_checkout_v1(sku,shop_key,units,expected_price,pickup,request_key);
 if result->>'status' not in ('ready','created') then return result; end if;
 gross:=units::bigint*expected_price;
 if reward is not null then
   discount:=round(gross::numeric*pct/100);
   if discount=0 then raise exception 'invalid_discount'; end if;
   if request_key is not null and prior.id is null then
     update sonlokma_private.student_orders set reward_tier=reward,discount_kurus=discount
       where id=(result->>'id')::uuid and student_id=who and claim_id is null;
     if not found then raise exception 'invalid_redemption'; end if;
   end if;
 end if;
 return result||jsonb_build_object('totalKurus',gross-discount,'couponDiscountKurus',discount);
end $$;
revoke all on function public.my_rewards_v1(),public.student_checkout_v1(text,text,int,int,timestamptz,uuid,text)
 from public,anon,service_role;
grant execute on function public.my_rewards_v1(),public.student_checkout_v1(text,text,int,int,timestamptz,uuid,text) to authenticated;

create or replace function public.my_orders_v1(selection uuid default null) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
   'id',o.id,'number',o.number,'productId',o.catalog_product,'catalogBusinessId',o.catalog_shop,
   'studentView',o.student_id=auth.uid(),
   'businessId',o.business_id,'business',o.shop_name,'packageName',o.package_name,
   'type',case when o.claim_id is null then 'paket-ayirt' else 'askida-paket' end,
   'quantity',o.quantity,'totalKurus',o.net_kurus,'originalTotalKurus',o.total_kurus,
   'couponDiscountKurus',o.discount_kurus,'orderedAt',o.booked_at,'pickupAt',o.pickup_at,
   'deliveredAt',o.delivered_at,'status',case when o.canceled_at is not null then 'cancelled' when o.delivered_at is not null then 'picked_up'
      when o.student_id=auth.uid() then 'active' else 'awaiting_pickup' end
 ) || case when o.student_id=auth.uid() and o.delivered_at is null and o.canceled_at is null then jsonb_build_object('pickupCode',o.pickup_code)
     else '{}'::jsonb end order by o.booked_at desc),'[]'::jsonb)
 from sonlokma_private.student_orders o join public.business_profiles b on b.id=o.business_id
 join auth.users u on u.id=auth.uid() and not u.is_anonymous
 where (selection is null or o.id=selection) and
 ((o.student_id=auth.uid() and exists(select from public.student_profiles s where s.profile_id=o.student_id
   and s.verification_status='approved')) or
  (b.owner_id=auth.uid() and b.verification_status='approved' and not b.is_demo))
$$;

create or replace view sonlokma_private.student_purchase_rfm as
 select student_id,is_demo,max(booked_at) last_purchase_at,count(*) frequency,sum(net_kurus) monetary_kurus
 from sonlokma_private.student_orders where claim_id is null and delivered_at is not null group by student_id,is_demo;
create or replace view sonlokma_private.order_performance as
 select business_id,is_demo,claim_id is not null as sponsored,booked_at,delivered_at,canceled_at,quantity,
 case when delivered_at is null then 0 else quantity end as rescued_packages,total_kurus
 from sonlokma_private.student_orders;
revoke all on sonlokma_private.student_purchase_rfm,sonlokma_private.order_performance from public,anon,authenticated,service_role;

-- Ortak CRM sipariş biçimi. Askıda Paket öğrenci satın alma verisine aktarılmaz.
create or replace view sonlokma_private.purchase_records as
select id,is_demo,catalog_shop as "businessId",student_id as "studentId",'paket-ayirt'::text as type,
  canceled_at as "canceledAt", canceled_by as "canceledBy",
  case when canceled_at is not null then 'cancelled' when delivered_at is null then 'active' else 'picked_up' end as status,
  booked_at as "bookedAt",pickup_at as "pickupAt",delivered_at as "deliveredAt",
  jsonb_build_array(jsonb_build_object('id',id,'businessId',catalog_shop,'productId',catalog_product,
    'quantity',quantity,'unitPriceAtBookingKurus',unit_price_kurus)) as items,
 total_kurus as "originalTotalKurus",discount_kurus as "couponDiscountKurus",net_kurus as "totalKurus",
 reward_tier as "rewardTier",case when reward_tier is not null then booked_at end as "couponUsedAt"
from sonlokma_private.student_orders where claim_id is null;

create or replace view sonlokma_private.order_test_messages as
select o.id,o.number,o.catalog_shop as "businessId",o.catalog_product as "productId",o.package_name as "packageName",
  o.quantity,o.net_kurus as "totalKurus",o.pickup_at as "pickupAt",o.pickup_code as "pickupCode",
  o.is_demo,coalesce(nullif(p.display_name,''),'Öğrenci') as name,o.discount_kurus as "couponDiscountKurus"
from sonlokma_private.order_email_tests e join sonlokma_private.student_orders o on o.id=e.order_id
join public.profiles p on p.id=o.student_id
where o.claim_id is null and o.delivered_at is null and o.canceled_at is null and o.is_demo;

-- Sonuçlanmamış siparişler ve öğrenci kaynaklı iptaller paydaya girmez.
create table sonlokma_private.trust_policy(
 singleton boolean primary key default true check(singleton),
 minimum_orders integer check(minimum_orders>0),
 include_simulations boolean not null default false
);
insert into sonlokma_private.trust_policy default values;
create table sonlokma_private.trust_history(
 revision bigint generated always as identity primary key,
 business_id uuid not null references public.business_profiles,
 changed_at timestamptz not null default clock_timestamp(),
 badges text[] not null, evaluated bigint not null, delivered bigint not null,
 minimum_orders int, is_demo boolean not null
);
create index trust_latest on sonlokma_private.trust_history(business_id,revision desc);
create index trust_orders on sonlokma_private.student_orders(business_id,is_demo)
 where delivered_at is not null or canceled_by='business';

create view sonlokma_private.business_trust as
select b.id business_id,b.owner_id,k.catalog_id,policy.minimum_orders,policy.include_simulations,
 stats.evaluated,stats.delivered,100::numeric*stats.delivered/nullif(stats.evaluated,0) as rate,
 case when not sonlokma_private.is_approved_business(b.id) then array[]::text[]
  when stats.evaluated>=policy.minimum_orders and stats.delivered*100>=94*stats.evaluated
  then array['ogrenci-dostu','guvenilir-esnaf'] else array['ogrenci-dostu'] end badges
 -- REV-48 öncesinde doğrulanmış Google verisi yok. Katalog puanı kullanılmaz.
from public.business_profiles b cross join sonlokma_private.trust_policy policy
left join sonlokma_private.package_shop_keys k on k.shop=b.id
cross join lateral (
 select count(*) evaluated,count(o.delivered_at) delivered
 from sonlokma_private.student_orders o where o.business_id=b.id
 and (not o.is_demo or policy.include_simulations) and (o.delivered_at is not null or o.canceled_by='business')
) stats where not b.is_demo;

create function sonlokma_private.track_trust(shop uuid) returns void language plpgsql set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended(shop::text,471));
 insert into sonlokma_private.trust_history(business_id,badges,evaluated,delivered,minimum_orders,is_demo)
 select shop,badges,evaluated,delivered,minimum_orders,include_simulations
 from sonlokma_private.business_trust t where business_id=shop and badges is distinct from
 (select h.badges from sonlokma_private.trust_history h where h.business_id=shop order by revision desc limit 1);
end $$;
create function sonlokma_private.refresh_trust() returns trigger language plpgsql security definer set search_path='' as $$
declare shop uuid; owner_key uuid;
begin
 if tg_table_name='student_orders' then perform sonlokma_private.track_trust(new.business_id);
 elsif tg_table_name='business_profiles' then perform sonlokma_private.track_trust(new.id);
 else
   if tg_table_name='verified_mailboxes' then owner_key:=coalesce(new.account_id,old.account_id); end if;
   for shop in select id from public.business_profiles where owner_key is null or owner_id=owner_key order by id
   loop perform sonlokma_private.track_trust(shop); end loop;
 end if;
 return null;
end $$;
create trigger order_trust after insert or update of delivered_at,canceled_at on sonlokma_private.student_orders
 for each row when(new.delivered_at is not null or new.canceled_by='business') execute function sonlokma_private.refresh_trust();
create trigger membership_trust after insert or update of owner_id,verification_status,qualification_confirmed_at,is_demo
 on public.business_profiles for each row execute function sonlokma_private.refresh_trust();
create trigger mailbox_trust after insert or delete on sonlokma_private.verified_mailboxes
 for each row execute function sonlokma_private.refresh_trust();
create trigger policy_trust after update on sonlokma_private.trust_policy
 for each statement execute function sonlokma_private.refresh_trust();
do $$ declare b uuid; begin
 for b in select id from public.business_profiles order by id loop perform sonlokma_private.track_trust(b); end loop;
end $$;

create function public.shop_trust_v1(shop uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('catalogId',catalog_id,'badges',badges,'minimum',minimum_orders,'evaluated',evaluated,'rate',trunc(rate,2),
   'meets97',coalesce(evaluated>=minimum_orders and delivered*100>=97*evaluated,false))
 from sonlokma_private.business_trust where owner_id=auth.uid() and business_id=shop
$$;
create function public.catalog_badges_v1() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_object_agg(catalog_id,badges),'{}'::jsonb) from sonlokma_private.business_trust
 where catalog_id is not null and cardinality(badges)>0
$$;

alter table sonlokma_private.reward_levels enable row level security;
alter table sonlokma_private.student_rewards enable row level security;
alter table sonlokma_private.trust_policy enable row level security;
alter table sonlokma_private.trust_history enable row level security;
revoke all on sonlokma_private.reward_levels,sonlokma_private.student_rewards,sonlokma_private.trust_history,
 sonlokma_private.trust_policy,sonlokma_private.business_trust from public,anon,authenticated,service_role;
revoke all on function sonlokma_private.award_levels(uuid),sonlokma_private.refresh_rewards(),
 sonlokma_private.track_trust(uuid),sonlokma_private.refresh_trust(),
 public.shop_trust_v1(uuid),public.catalog_badges_v1() from public,anon,authenticated,service_role;
grant execute on function public.shop_trust_v1(uuid) to authenticated;
grant execute on function public.catalog_badges_v1() to anon,authenticated;

-- Geri yüklenen haklar da ilk kullanım ve iptal tarihleriyle izlenir.
create view sonlokma_private.reward_records as
select r.student as "studentId",l.badge as "badgeId",r.tier,
 max(r.tier) over(partition by r.student) as "currentTier",
 r.earned_at as "earnedAt",r.issued_at as "couponIssuedAt",l.code,l.percent,
 o.id as "orderId",o.booked_at as "couponUsedAt",o.canceled_at as "restoredAt",
 o.total_kurus as "originalTotalKurus",o.discount_kurus as "couponDiscountKurus",o.net_kurus as "totalKurus",
 coalesce(o.is_demo,true) is_demo
from sonlokma_private.student_rewards r join sonlokma_private.reward_levels l using(tier)
left join sonlokma_private.student_orders o on o.student_id=r.student and o.reward_tier=r.tier;
revoke all on sonlokma_private.reward_records from public,anon,authenticated,service_role;
